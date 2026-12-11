-- ─────────────────────────────────────────────────────────────────────────────
-- AVISOS CON PRECIO BAJO EL RADIO (decisión de Fabrizio, 11-dic-2026; diseño en docs/motor/avisos-mal-publicados-diseno.md).
-- El aviso cuyo precio/m² queda bajo 0,6× el de las ventas parecidas de su radio (avisos_evaluados.venta, con 10 o más
-- comparables) sale del mapa, de la lista, de las cuentas, del semanal, del aviso inmediato, de la guía, de sus 3 y de lo que
-- Franco propone, igual que el arriendo sospechoso. Mismo predicado en las trece funciones que hoy filtran
-- `ae.arriendo_sospechoso is not true`, en la línea siguiente. Se calcula de lo que la noche ya escribe: la noche no cambia.
-- `is not true` y no `not (...)`: un aviso sin radio (venta NULL) da NULL y tiene que quedarse.
--
-- MEDIDO (11-dic-2026, EXPLAIN (ANALYZE, BUFFERS) sobre producción, 26 comunas, desde = now() - 7 días, dorms 0-4, sin tope):
--   deptos_conteo, la consulta de hoy:            128 ms · 17.431 páginas · Hash Join + Hash Anti Join
--   deptos_conteo, la consulta con el predicado:  163 ms · 17.431 páginas · el MISMO plan; el predicado va como Join Filter
--                                                 (75 filas fuera). Los 35 ms son leer el jsonb `venta` de ~20 mil filas.
--   deptos_conteo, la función de hoy:             110 ms · 18.390 páginas (plpgsql + force_custom_plan)
--   Las trece ya son plpgsql. Once tienen force_custom_plan. inmediato_candidatos e inmediato_candidatos_str no lo tienen y no
--   lo necesitan: arman su consulta con `return query execute`, que planifica con los valores en cada llamada.
--
-- SALIDA IDÉNTICA SALVO LOS MARCADOS (verificado el 11-dic-2026 con SELECT, para explorar_mapa_todos pie 20): hoy 18.851 filas.
--   Lo que sale es exactamente el conjunto marcado dentro de ese universo: 76 avisos (71 COMPRAR, 0 negociables, 5 del resto).
--   Ninguna fila cambia de contenido: el predicado solo quita filas.
--   Al aplicar, repetir la verificación con la función nueva en pg_temp (procedimiento en el diseño, §5.3).
-- ─────────────────────────────────────────────────────────────────────────────
-- APLICADA en producción el 11-dic-2026 (por Claude, con el OK de Fabrizio). Este archivo es el registro en el repo: las trece
-- funciones son byte a byte las del catálogo (md5 de pg_get_functiondef comparado el 11-dic-2026) y la vista, la de pg_get_viewdef.

CREATE OR REPLACE FUNCTION public.asesoria_candidatos(p_comunas text[], p_desde timestamp without time zone, p_tope numeric DEFAULT NULL::numeric)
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
        ae.veredicto_20_25 is not distinct from 'COMPRAR',
        ae.veredicto_20_20 is not distinct from 'COMPRAR',
        ae.veredicto_20_15 is not distinct from 'COMPRAR')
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
      and ae.veredicto_20 = 'COMPRAR'
      and (p_tope is null or ae.precio_uf <= p_tope)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.deptos_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, max_filas integer, plazo integer)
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
    and (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) = 'COMPRAR'
  order by (case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end) else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end) desc nulls last, sp.id
  limit max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.deptos_conteo(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, plazo integer)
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
    count(*) filter (where (case when plazo = 30 then ae.veredicto_20 else ae.veredicto_20_25 end) = 'COMPRAR')::int,
    count(*) filter (where (case when plazo = 30 then ae.veredicto_30 else ae.veredicto_30_25 end) = 'COMPRAR')::int,
    count(*) filter (where (case when plazo = 30 then ae.veredicto_20 else ae.veredicto_20_25 end) is null)::int
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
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

CREATE OR REPLACE FUNCTION public.explorar_mapa(comunas text[], desde timestamp without time zone, pie integer, plazo integer)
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
      and (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
                else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) = 'COMPRAR'
  ) u
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_mapa_todos(comunas text[], desde timestamp without time zone, pie integer)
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
          when (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) = 'COMPRAR' then 0
          when (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) = 'AJUSTA SUPUESTOS'
               and (case when pie = 30 then ae.negociar_30 else ae.negociar_20 end) is not null then 1
          else 2 end as v,
        case when pie = 30 then ae.score_30 else ae.score_20 end as score,
        case when pie = 30 then ae.flujo_30 else ae.flujo_20 end as flujo,
        nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
        floor(extract(epoch from least(sp.created_at, coalesce(ac.alta, sp.created_at))))::bigint as alta,
        ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'d')::numeric as nd,
        ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'p')::numeric::integer as np
      from scraped_properties sp
      join avisos_evaluados ae on ae.aviso_id = sp.id
      left join publicacion_avisos pa on pa.aviso_id = sp.id
      left join alta_cadena ac on ac.id = sp.id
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
        and (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) is not null
    ) u
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_negociar(comunas text[], desde timestamp without time zone, pie integer)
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
      u.arriendo, u.condicion, u.alta, (u.neg->>'d')::numeric, (u.neg->>'p')::numeric::integer, (u.neg->>'s')::numeric::integer,
      (u.neg->>'f')::numeric::integer)
    order by (u.neg->>'d')::numeric, u.id), '[]'::jsonb)
  into resultado
  from (
    select sp.id, sp.comuna, round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, round(ae.precio_uf)::int as precio,
      case when pie = 30 then ae.score_30 else ae.score_20 end as score,
      case when pie = 30 then ae.flujo_30 else ae.flujo_20 end as flujo,
      nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta,
      case when pie = 30 then ae.negociar_30 else ae.negociar_20 end as neg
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
      and (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) = 'AJUSTA SUPUESTOS'
      and (case when pie = 30 then ae.negociar_30 else ae.negociar_20 end) is not null
  ) u;
  return resultado;
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_pines(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, plazo integer)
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
    case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
         else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
         else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end)
         else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end,
    nullif(ae.arriendo->>'monto', '')::numeric::integer,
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
    and (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
              else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) = 'COMPRAR'
  order by (case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
                 else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end) desc nulls last, sp.id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_universo_liviano(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, clave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return (
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', u.id, 'comuna', u.comuna, 'lat', u.lat, 'lng', u.lng, 'superficie_m2', u.superficie_m2, 'dormitorios', u.dormitorios,
    'banos', u.banos, 'precio_uf', u.precio_uf, 'arriendo_monto', u.arriendo_monto, 'evaluado_at', u.evaluado_at, 'combo', u.combo,
    'pub_estado', u.pub_estado, 'pub_at', u.pub_at, 'condicion', u.condicion, 'alta', u.alta
  ) order by u.id), '[]'::jsonb)
  from (
    select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, ae.precio_uf, nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo_monto,
      ae.evaluado_at, ae.combos -> clave as combo, pa.estado as pub_estado, pa.chequeado_at as pub_at,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta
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

CREATE OR REPLACE FUNCTION public.guia_candidatos(center_lat double precision, center_lng double precision, radius_meters integer, prop_dorms integer, m2_min numeric, m2_max numeric, uf_min numeric, uf_max numeric, desde timestamp without time zone, max_filas integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, distance_meters double precision, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, contribuciones integer, mediana_comuna jsonb, publicado_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2, sp.dormitorios, sp.banos, coalesce(sp.condicion, 'usado'),
    sp.direccion, sp.fecha_entrega, sp.url,
    st_distance(sp.location, st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography) as distance_meters,
    ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta, ae.gastos_comunes, ae.contribuciones,
    ae.mediana_comuna,
    (select pa.chequeado_at from publicacion_avisos pa where pa.aviso_id = sp.id and pa.estado = 'publicado')
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  where sp.is_active = true
    and sp.type = 'venta'
    and sp.location is not null
    and sp.scraped_at >= desde
    and sp.dormitorios = prop_dorms
    and sp.superficie_m2 between m2_min and m2_max
    and ae.precio_uf between uf_min and uf_max
    and ae.arriendo is not null
    and ae.arriendo_sospechoso is not true
    and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
    and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
    and st_dwithin(sp.location, st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography, radius_meters)
  order by distance_meters, sp.id
  limit max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.inmediato_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, nuevos_desde timestamp without time zone, max_filas integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  return query execute $q$
    select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
      sp.banos, coalesce(sp.condicion, 'usado'),
      sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
      ae.gastos_comunes, ae.mediana_comuna, greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0))
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.created_at >= $5
      and sp.comuna = any($1)
      and (sp.dormitorios = any($2) or (0 = any($2) and public.es_estudio(sp.dormitorios, sp.titulo)))
      and ae.precio_uf between $3 and $4
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
      and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
    order by greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) desc, sp.id
    limit $6
  $q$ using comunas, dorms, uf_min, uf_max, nuevos_desde, max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.inmediato_candidatos_str(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, nuevos_desde timestamp without time zone, por_celda integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  return query execute $q$
    select x.id, x.comuna, x.lat, x.lng, x.superficie_m2, x.dormitorios, x.banos, x.condicion, x.direccion, x.fecha_entrega,
      x.url, x.precio_uf, x.antiguedad_anios, x.antiguedad_origen, x.arriendo, x.venta, x.gastos_comunes, x.mediana_comuna,
      x.score_cron
    from (
      select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
        sp.banos, coalesce(sp.condicion, 'usado') as condicion,
        sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
        ae.gastos_comunes, ae.mediana_comuna, greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) as score_cron,
        row_number() over (
          partition by sp.comuna, case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end
          order by ae.precio_uf asc, sp.id
        ) as rn
      from scraped_properties sp
      join avisos_evaluados ae on ae.aviso_id = sp.id
      where sp.is_active = true
        and sp.type = 'venta'
        and sp.lat is not null and sp.lng is not null
        and sp.created_at >= $5
        and sp.comuna = any($1)
        and (sp.dormitorios = any($2) or (0 = any($2) and public.es_estudio(sp.dormitorios, sp.titulo)))
        and ae.precio_uf between $3 and $4
        and ae.arriendo is not null
        and ae.arriendo_sospechoso is not true
        and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
        and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
    ) x
    where x.rn <= $6
    order by x.precio_uf asc, x.id
  $q$ using comunas, dorms, uf_min, uf_max, nuevos_desde, por_celda;
end;
$function$;

CREATE OR REPLACE FUNCTION public.semanal_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, max_filas integer, plazo integer DEFAULT 30)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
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
    case when plazo <= 27
      then greatest(coalesce(ae.score_20_25, 0), coalesce(ae.score_30_25, 0))
      else greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) end
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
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
  order by case when plazo <= 27
      then greatest(coalesce(ae.score_20_25, 0), coalesce(ae.score_30_25, 0))
      else greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) end desc, sp.id
  limit max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.semanal_candidatos_str(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, por_celda integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select x.id, x.comuna, x.lat, x.lng, x.superficie_m2, x.dormitorios, x.banos, x.condicion, x.direccion, x.fecha_entrega,
    x.url, x.precio_uf, x.antiguedad_anios, x.antiguedad_origen, x.arriendo, x.venta, x.gastos_comunes, x.mediana_comuna,
    x.score_cron
  from (
    select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, coalesce(sp.condicion, 'usado') as condicion,
      sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
      ae.gastos_comunes, ae.mediana_comuna, greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) as score_cron,
      row_number() over (
        partition by sp.comuna, case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end
        order by ae.precio_uf asc, sp.id
      ) as rn
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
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
  ) x
  where x.rn <= por_celda
  order by x.precio_uf asc, x.id;
end;
$function$;

-- La lista interna (solo service role).
create or replace view public.avisos_precio_bajo_radio
with (security_invoker = true) as
select
  ae.aviso_id,
  sp.comuna,
  coalesce(sp.condicion, 'usado') as condicion,
  round(ae.precio_uf)::int as precio_uf,
  sp.superficie_m2 as m2,
  round(ae.precio_uf / sp.superficie_m2, 1) as precio_m2_uf,
  round((ae.venta->>'precioM2UF')::numeric, 1) as radio_m2_uf,
  round(ae.precio_uf / sp.superficie_m2 / (ae.venta->>'precioM2UF')::numeric, 2) as razon,
  (ae.venta->>'n')::int as comparables,
  (ae.venta->>'radio')::int as radio_m,
  'precio/m² bajo 0,6× el de las ventas de su radio' as motivo,
  ae.veredicto_20, ae.veredicto_30, ae.score_20,
  ae.arriendo_sospechoso,
  pa.estado as publicacion,
  sp.is_active, sp.scraped_at,
  exists (select 1 from inv_ordenes o where o.aviso_id = ae.aviso_id::text) as con_orden,
  exists (select 1 from inv_deptos d where d.aviso_id = ae.aviso_id::text) as en_invierte,
  exists (select 1 from invierte_inscripciones i where i.aviso_id = ae.aviso_id::text) as con_inscripcion,
  exists (select 1 from explorar_guardados g where g.aviso_id = ae.aviso_id) as guardado,
  ae.evaluado_at
from avisos_evaluados ae
join scraped_properties sp on sp.id = ae.aviso_id
left join publicacion_avisos pa on pa.aviso_id = ae.aviso_id
where coalesce((ae.venta->>'n')::numeric, 0) >= 10
  and (ae.venta->>'precioM2UF')::numeric > 0
  and sp.superficie_m2 > 0
  and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2;

revoke all on public.avisos_precio_bajo_radio from anon, authenticated;
comment on view public.avisos_precio_bajo_radio is
  'Avisos que el mapa esconde por precio bajo el radio (decisión de Fabrizio, 11-dic-2026). Solo service role. Mismo predicado que las funciones de 20261214_avisos_precio_bajo_radio.';
