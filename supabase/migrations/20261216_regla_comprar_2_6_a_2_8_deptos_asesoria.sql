-- regla_comprar_2_6_a_2_8_deptos_asesoria · APLICADA en producción el 13-dic-2026 (la aplicó Claude; versión de la base en supabase_migrations).
-- Este archivo reproduce lo aplicado: cada función es, carácter por carácter, pg_get_functiondef de la base (verificado el
-- 13-dic-2026 con md5 de prosrc y de la definición completa). Diseño: docs/motor/regla-comprar-diseno.md. No reaplicar.

-- 2.6 · deptos_candidatos (8 argumentos, la de hoy). Llamadores: deptos/servidor.ts, invierte-v2/perfil-servidor.ts.
begin;
drop function public.deptos_candidatos(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer, integer);
CREATE OR REPLACE FUNCTION public.deptos_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, max_filas integer, plazo integer, regla boolean DEFAULT false)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer, flujo integer, pub_estado text, pub_at timestamp with time zone)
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
    sp.banos, coalesce(sp.condicion, 'usado'),
    sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
    ae.gastos_comunes, ae.mediana_comuna,
    case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end) else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end) else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end,
    pa.estado, pa.chequeado_at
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
    and (case when regla and sp.condicion is distinct from 'nuevo'
              then (case ae.nivel_activo when 'Comprar' then 'COMPRAR' when 'Ajustar' then 'AJUSTA SUPUESTOS' when 'No conviene' then 'BUSCAR OTRA' end)
              else (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) end) = 'COMPRAR'
  order by (case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end) else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end) desc nulls last, sp.id
  limit max_filas;
end;
$function$;
revoke all on function public.deptos_candidatos(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.deptos_candidatos(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer, integer, boolean) to service_role;
commit;

-- 2.7 · deptos_conteo (6 argumentos, la de hoy). Llamadores: deptos/servidor.ts (3), casa/sin-oferta-servidor.ts (2).
--       Con la regla, comprar_20 = comprar_30 en los usados (la regla no mira el pie); los nuevos siguen contando como hoy.
begin;
drop function public.deptos_conteo(text[], integer[], numeric, numeric, timestamp without time zone, integer);
CREATE OR REPLACE FUNCTION public.deptos_conteo(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, plazo integer, regla boolean DEFAULT false)
 RETURNS TABLE(comuna text, total integer, comprar_20 integer, comprar_30 integer, sin_estandar integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.comuna, count(*)::int,
    count(*) filter (where r.v20 = 'COMPRAR')::int,
    count(*) filter (where r.v30 = 'COMPRAR')::int,
    count(*) filter (where r.v20 is null)::int
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  cross join lateral (
    select
      case when regla and sp.condicion is distinct from 'nuevo'
           then (case ae.nivel_activo when 'Comprar' then 'COMPRAR' when 'Ajustar' then 'AJUSTA SUPUESTOS' when 'No conviene' then 'BUSCAR OTRA' end)
           else (case when plazo = 30 then ae.veredicto_20 else ae.veredicto_20_25 end) end as v20,
      case when regla and sp.condicion is distinct from 'nuevo'
           then (case ae.nivel_activo when 'Comprar' then 'COMPRAR' when 'Ajustar' then 'AJUSTA SUPUESTOS' when 'No conviene' then 'BUSCAR OTRA' end)
           else (case when plazo = 30 then ae.veredicto_30 else ae.veredicto_30_25 end) end as v30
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
    and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
  group by sp.comuna;
end;
$function$;
revoke all on function public.deptos_conteo(text[], integer[], numeric, numeric, timestamp without time zone, integer, boolean) from public, anon, authenticated;
grant execute on function public.deptos_conteo(text[], integer[], numeric, numeric, timestamp without time zone, integer, boolean) to service_role;
commit;

-- 2.8 · asesoria_candidatos (Franco en el mapa y sus 3). Llamador: asesoria/servidor.ts. Solo usados. Con la regla, el filtro es el
--       nivel y las tres banderas (Comprar a 25 / 20 / 15 años) valen lo mismo que el filtro: la regla no mira el plazo; lo que sí
--       depende del plazo —el flujo— sigue en sus cuatro columnas y es lo que decide el gris (aporte.ts).
begin;
drop function public.asesoria_candidatos(text[], timestamp without time zone, numeric);
CREATE OR REPLACE FUNCTION public.asesoria_candidatos(p_comunas text[], p_desde timestamp without time zone, p_tope numeric DEFAULT NULL::numeric, p_regla boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_array(
        sp.id, sp.comuna, round(sp.lat::numeric, 6), round(sp.lng::numeric, 6),
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
        round(ae.precio_uf)::int, ae.score_20, nullif(ae.arriendo->>'monto', '')::numeric::integer,
        ae.flujo_20, ae.flujo_20_25, ae.flujo_20_20, ae.flujo_20_15,
        case when p_regla then ae.nivel_activo is not distinct from 'Comprar' else ae.veredicto_20_25 is not distinct from 'COMPRAR' end,
        case when p_regla then ae.nivel_activo is not distinct from 'Comprar' else ae.veredicto_20_20 is not distinct from 'COMPRAR' end,
        case when p_regla then ae.nivel_activo is not distinct from 'Comprar' else ae.veredicto_20_15 is not distinct from 'COMPRAR' end)
      order by ae.score_20 desc nulls last, sp.id), '[]'::jsonb)
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.condicion is distinct from 'nuevo'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= p_desde
      and (p_comunas is null or cardinality(p_comunas) = 0 or sp.comuna = any(p_comunas))
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
      and pa.estado is distinct from 'despublicado'
      and (case when p_regla then ae.nivel_activo = 'Comprar' else ae.veredicto_20 = 'COMPRAR' end)
      and (p_tope is null or ae.precio_uf <= p_tope)
  );
end;
$function$;
revoke all on function public.asesoria_candidatos(text[], timestamp without time zone, numeric, boolean) from public, anon, authenticated;
grant execute on function public.asesoria_candidatos(text[], timestamp without time zone, numeric, boolean) to service_role;
commit;
notify pgrst, 'reload schema';
