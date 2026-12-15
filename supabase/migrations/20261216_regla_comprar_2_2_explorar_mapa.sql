-- regla_comprar_2_2_explorar_mapa · APLICADA en producción el 13-dic-2026 (la aplicó Claude; versión de la base en supabase_migrations).
-- Este archivo reproduce lo aplicado: cada función es, carácter por carácter, pg_get_functiondef de la base (verificado el
-- 13-dic-2026 con md5 de prosrc y de la definición completa). Diseño: docs/motor/regla-comprar-diseno.md. No reaplicar.

-- 2.2 · explorar_mapa (los Comprar a 25 años). Llamador: portal-servidor.ts › universoDeLaNoche.
begin;
drop function public.explorar_mapa(text[], timestamp without time zone, integer, integer);
CREATE OR REPLACE FUNCTION public.explorar_mapa(comunas text[], desde timestamp without time zone, pie integer, plazo integer, regla boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return (
  select coalesce(jsonb_agg(jsonb_build_array(u.id, u.comuna, u.lat, u.lng, u.m2, u.dormitorios, u.banos, u.precio, u.score, u.flujo, u.arriendo, u.condicion, u.alta)
    order by u.score desc nulls last, u.id), '[]'::jsonb)
  from (
    select sp.id, sp.comuna, round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, round(ae.precio_uf)::int as precio,
      case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
           else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end as score,
      case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end)
           else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end as flujo,
      nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= desde
      and sp.comuna = any(comunas)
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
      and (pa.estado is distinct from 'despublicado')
      and (case when regla and sp.condicion is distinct from 'nuevo'
                then (case ae.nivel_activo when 'Comprar' then 'COMPRAR' when 'Ajustar' then 'AJUSTA SUPUESTOS' when 'No conviene' then 'BUSCAR OTRA' end)
                else (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
                           else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) end) = 'COMPRAR'
  ) u
  );
end;
$function$;
revoke all on function public.explorar_mapa(text[], timestamp without time zone, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.explorar_mapa(text[], timestamp without time zone, integer, integer, boolean) to service_role;
commit;
notify pgrst, 'reload schema';
