-- regla_comprar_2_1_explorar_mapa_todos · APLICADA en producción el 13-dic-2026 (la aplicó Claude; versión de la base en supabase_migrations).
-- Este archivo reproduce lo aplicado: cada función es, carácter por carácter, pg_get_functiondef de la base (verificado el
-- 13-dic-2026 con md5 de prosrc y de la definición completa). Diseño: docs/motor/regla-comprar-diseno.md. No reaplicar.

-- 2.1 · explorar_mapa_todos (el mapa con los tres colores, a 30 años). Llamador: explorar/portal-servidor.ts › todosDeLaNoche.
begin;
drop function public.explorar_mapa_todos(text[], timestamp without time zone, integer);
CREATE OR REPLACE FUNCTION public.explorar_mapa_todos(comunas text[], desde timestamp without time zone, pie integer, regla boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
declare
  v_uf numeric;
  cortes_arriendo constant numeric[] := array[250000,300000,350000,400000,450000,500000,550000,600000,700000,800000,900000,1000000,1200000,1400000,1600000,1800000,2000000,2500000,3000000,3500000,4000000,5000000,6000000];
  cortes_cap constant numeric[] := array[2.5,2.75,3,3.25,3.5,3.75,4,4.25,4.5,4.75,5,5.25,5.5,5.75,6,6.25,6.5,6.75,7,7.25,7.5,7.75,8];
  cortes_flujo constant numeric[] := array[-1500000,-1000000,-750000,-500000,-400000,-300000,-250000,-200000,-150000,-100000,-75000,-50000,-25000,0,25000,50000,75000,100000,150000,200000,300000,500000,1000000];
begin
  select value::text::numeric into v_uf from config where key = 'uf_value';
  return (
    with recursive cadena as (
      select g.nuevo_id as id, g.viejo_id as ancestro, array[g.nuevo_id, g.viejo_id] as visto
      from avisos_gemelos g
      union all
      select c.id, g.viejo_id, c.visto || g.viejo_id
      from cadena c join avisos_gemelos g on g.nuevo_id = c.ancestro
      where not (g.viejo_id = any(c.visto)) and cardinality(c.visto) < 30
    ),
    alta_cadena as (
      select c.id, min(v.created_at) as alta
      from cadena c join scraped_properties v on v.id = c.ancestro
      group by c.id
    )
    select coalesce(jsonb_agg(jsonb_build_array(
        u.id, u.comuna, u.lat, u.lng, u.m2, u.dormitorios, u.banos, u.precio, u.v,
        case when u.v = 2 then null else u.score end,
        case when u.v = 2 then null else u.flujo end,
        case when u.v = 2 then null else u.arriendo end,
        u.alta,
        case when u.v = 2 then null else u.nd end,
        case when u.v = 2 then null else u.np end,
        width_bucket(u.arriendo, cortes_arriendo),
        case when v_uf > 0 and u.precio > 0 then width_bucket(round(u.arriendo * 12 / (u.precio * v_uf) * 100, 2), cortes_cap) end,
        width_bucket(u.flujo, cortes_flujo))
      order by u.v, u.score desc nulls last, u.id), '[]'::jsonb)
    from (
      select sp.id, sp.comuna,
        round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
        sp.banos, round(ae.precio_uf)::int as precio,
        case
          when r.vered = 'COMPRAR' then 0
          when r.vered = 'AJUSTA SUPUESTOS' and r.con_neg then 1
          else 2 end as v,
        case when pie = 30 then ae.score_30 else ae.score_20 end as score,
        case when pie = 30 then ae.flujo_30 else ae.flujo_20 end as flujo,
        nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
        floor(extract(epoch from least(sp.created_at, coalesce(ac.alta, sp.created_at))))::bigint as alta,
        r.nd,
        r.np
      from scraped_properties sp
      join avisos_evaluados ae on ae.aviso_id = sp.id
      left join publicacion_avisos pa on pa.aviso_id = sp.id
      left join alta_cadena ac on ac.id = sp.id
      -- REGLA: el veredicto y el «Conviene desde» salen de la regla (usados) o de la evaluación de hoy.
      cross join lateral (
        select
          case when regla and sp.condicion is distinct from 'nuevo'
               then (case ae.nivel_activo when 'Comprar' then 'COMPRAR' when 'Ajustar' then 'AJUSTA SUPUESTOS' when 'No conviene' then 'BUSCAR OTRA' end)
               else (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) end as vered,
          case when regla and sp.condicion is distinct from 'nuevo'
               then ae.rebaja_comprar_pct is not null
               else (case when pie = 30 then ae.negociar_30 else ae.negociar_20 end) is not null end as con_neg,
          case when regla and sp.condicion is distinct from 'nuevo'
               then ae.rebaja_comprar_pct
               else ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'d')::numeric end as nd,
          case when regla and sp.condicion is distinct from 'nuevo'
               then round(ae.precio_uf * (1 - ae.rebaja_comprar_pct / 100))::integer
               else ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'p')::numeric::integer end as np
      ) r
      where sp.is_active = true
        and sp.type = 'venta'
        and sp.condicion is distinct from 'nuevo'
        and sp.lat is not null and sp.lng is not null
        and sp.scraped_at >= desde
        and sp.comuna = any(comunas)
        and ae.arriendo is not null
        and ae.arriendo_sospechoso is not true
        and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
        and pa.estado is distinct from 'despublicado'
        and r.vered is not null
    ) u
  );
end;
$function$;
revoke all on function public.explorar_mapa_todos(text[], timestamp without time zone, integer, boolean) from public, anon, authenticated;
grant execute on function public.explorar_mapa_todos(text[], timestamp without time zone, integer, boolean) to service_role;
commit;
notify pgrst, 'reload schema';
