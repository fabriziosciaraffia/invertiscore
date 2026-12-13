-- regla_comprar_2_3_a_2_5_pines_negociar_universo · APLICADA en producción el 13-dic-2026 (la aplicó Claude; versión de la base en supabase_migrations).
-- Este archivo reproduce lo aplicado: cada función es, carácter por carácter, pg_get_functiondef de la base (verificado el
-- 13-dic-2026 con md5 de prosrc y de la definición completa). Diseño: docs/motor/regla-comprar-diseno.md. No reaplicar.

-- 2.3 · explorar_pines (pines con filtros). Llamador: explorar/servidor.ts.
begin;
drop function public.explorar_pines(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer);
CREATE OR REPLACE FUNCTION public.explorar_pines(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, plazo integer, regla boolean DEFAULT false)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, precio_uf numeric, veredicto text, score integer, flujo integer, arriendo integer, pub_estado text, pub_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
    case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
    sp.banos, ae.precio_uf,
    r.vered,
    case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
         else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end)
         else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end,
    nullif(ae.arriendo->>'monto', '')::numeric::integer,
    pa.estado, pa.chequeado_at
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  left join publicacion_avisos pa on pa.aviso_id = sp.id
  cross join lateral (
    select case when regla and sp.condicion is distinct from 'nuevo'
                then (case ae.nivel_activo when 'Comprar' then 'COMPRAR' when 'Ajustar' then 'AJUSTA SUPUESTOS' when 'No conviene' then 'BUSCAR OTRA' end)
                else (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
                           else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) end as vered
  ) r
  where sp.is_active = true
    and sp.type = 'venta'
    and sp.lat is not null and sp.lng is not null
    and sp.scraped_at >= desde
    and sp.comuna = any(comunas)
    and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
    and ae.precio_uf between uf_min and uf_max
    and ae.arriendo is not null
    and ae.arriendo_sospechoso is not true
    and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
    and (pa.estado is distinct from 'despublicado')
    and r.vered = 'COMPRAR'
  order by (case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
                 else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end) desc nulls last, sp.id;
end;
$function$;
revoke all on function public.explorar_pines(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.explorar_pines(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer, boolean) to service_role;
commit;

-- 2.4 · explorar_negociar (la capa Ajustar con «Conviene desde», a 25 años). Llamador: portal-servidor.ts › negociablesDeLaNoche.
--       Con la regla: d = rebaja_comprar_pct, p = precio × (1 − d/100) redondeado como precioRecomendadoUF; s y f (puntaje y flujo al
--       precio negociado) no existen en la regla y salen null: la tarjeta de un Ajustar no los muestra (§D).
begin;
drop function public.explorar_negociar(text[], timestamp without time zone, integer);
CREATE OR REPLACE FUNCTION public.explorar_negociar(comunas text[], desde timestamp without time zone, pie integer, regla boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
declare
  resultado jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_array(u.id, u.comuna, u.lat, u.lng, u.m2, u.dormitorios, u.banos, u.precio, u.score, u.flujo,
      u.arriendo, u.condicion, u.alta, u.nd, u.np, u.ns, u.nf)
    order by u.nd, u.id), '[]'::jsonb)
  into resultado
  from (
    select sp.id, sp.comuna, round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, round(ae.precio_uf)::int as precio,
      case when pie = 30 then ae.score_30 else ae.score_20 end as score,
      case when pie = 30 then ae.flujo_30 else ae.flujo_20 end as flujo,
      nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta,
      r.nd, r.np, r.ns, r.nf, r.vered, r.con_neg
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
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
             else ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'p')::numeric::integer end as np,
        case when regla and sp.condicion is distinct from 'nuevo'
             then null::integer
             else ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'s')::numeric::integer end as ns,
        case when regla and sp.condicion is distinct from 'nuevo'
             then null::integer
             else ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'f')::numeric::integer end as nf
    ) r
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= desde
      and sp.comuna = any(comunas)
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
      and (pa.estado is distinct from 'despublicado')
      and r.vered = 'AJUSTA SUPUESTOS'
      and r.con_neg
  ) u;
  return resultado;
end;
$function$;
revoke all on function public.explorar_negociar(text[], timestamp without time zone, integer, boolean) from public, anon, authenticated;
grant execute on function public.explorar_negociar(text[], timestamp without time zone, integer, boolean) to service_role;
commit;

-- 2.5 · explorar_universo_liviano (el universo para combinaciones a medida: pie, plazo o tasa de la persona; la clase la decide la app
--       con `combo`). Con la regla, cada objeto suma 'nivel' y 'reb' (null en los nuevos); apagada, el objeto es el de hoy, byte a byte.
--       Llamadores: portal-servidor.ts y explorar/servidor.ts.
begin;
drop function public.explorar_universo_liviano(text[], integer[], numeric, numeric, timestamp without time zone, text);
CREATE OR REPLACE FUNCTION public.explorar_universo_liviano(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, clave text, regla boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return (
  select coalesce(jsonb_agg(
    case when regla
      then jsonb_build_object(
        'id', u.id, 'comuna', u.comuna, 'lat', u.lat, 'lng', u.lng, 'superficie_m2', u.superficie_m2, 'dormitorios', u.dormitorios,
        'banos', u.banos, 'precio_uf', u.precio_uf, 'arriendo_monto', u.arriendo_monto, 'evaluado_at', u.evaluado_at, 'combo', u.combo,
        'pub_estado', u.pub_estado, 'pub_at', u.pub_at, 'condicion', u.condicion, 'alta', u.alta)
        || jsonb_build_object('nivel', case when u.condicion is distinct from 'nuevo' then u.nivel end,
                              'reb', case when u.condicion is distinct from 'nuevo' then u.reb end)
      else jsonb_build_object(
        'id', u.id, 'comuna', u.comuna, 'lat', u.lat, 'lng', u.lng, 'superficie_m2', u.superficie_m2, 'dormitorios', u.dormitorios,
        'banos', u.banos, 'precio_uf', u.precio_uf, 'arriendo_monto', u.arriendo_monto, 'evaluado_at', u.evaluado_at, 'combo', u.combo,
        'pub_estado', u.pub_estado, 'pub_at', u.pub_at, 'condicion', u.condicion, 'alta', u.alta)
    end order by u.id), '[]'::jsonb)
  from (
    select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, ae.precio_uf, nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo_monto,
      ae.evaluado_at, ae.combos -> clave as combo, pa.estado as pub_estado, pa.chequeado_at as pub_at,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta,
      ae.nivel_activo as nivel, ae.rebaja_comprar_pct as reb
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= desde
      and sp.comuna = any(comunas)
      and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
      and ae.precio_uf between uf_min and uf_max
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
      and (pa.estado is distinct from 'despublicado')
  ) u
  );
end;
$function$;
revoke all on function public.explorar_universo_liviano(text[], integer[], numeric, numeric, timestamp without time zone, text, boolean) from public, anon, authenticated;
grant execute on function public.explorar_universo_liviano(text[], integer[], numeric, numeric, timestamp without time zone, text, boolean) to service_role;
commit;
notify pgrst, 'reload schema';
