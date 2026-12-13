-- ⚠ APLICADO EL 13-DIC-2026 (lo aplicó Claude) Y LLEVADO A supabase/migrations/20261216_regla_comprar_*.sql: esos archivos son la
--   fuente, iguales carácter por carácter a pg_get_functiondef de la base. Este archivo queda como la PROPUESTA del diseño: su 2.9 a
--   2.11 estaba atrás de la base (invierte_alternativas ya tenía v_desde y ventana_avisos_desde) y lleva comentarios «-- REGLA».
-- ─────────────────────────────────────────────────────────────────────────────
-- LA REGLA NUEVA DE COMPRAR · SQL PROPUESTO (13-dic-2026; docs/motor/regla-comprar-diseno.md §B y §C).
-- PROPUESTA PARA REVISAR: NO ESTÁ EN supabase/migrations A PROPÓSITO. La revisa y la aplica Claude, por partes (§H, tanda 0).
--
-- La forma: cada función que hoy filtra o clasifica por veredicto_20 / veredicto_30 (o sus sondas _25) recibe un parámetro nuevo,
-- AL FINAL y con DEFAULT FALSE (`regla` / `p_regla`). Con false hace exactamente lo de hoy: la rama nueva es
--     case when regla and <usado> then <nivel_activo traducido> else <la expresión de hoy, sin tocar> end
-- y con plan a medida (plan_cache_mode = force_custom_plan, ya puesto en todas) `regla` llega como constante: `false and x` se pliega
-- a false y el CASE se reduce a la expresión de hoy antes de planificar. Medido (§B): mismo plan y mismos buffers con false y con true.
--
-- El nivel se traduce al vocabulario guardado de hoy (COMPRAR / AJUSTA SUPUESTOS / BUSCAR OTRA) para que la forma de lo que devuelve
-- cada función no cambie: la app sigue leyendo las mismas posiciones y los mismos valores. Los nuevos NO pasan por la regla (decisión
-- 12): `sp.condicion is distinct from 'nuevo'` en la rama nueva; con la regla encendida, un nuevo se clasifica como hoy.
--
-- Cambiar la firma pide DROP + CREATE (create or replace no agrega parámetros). Cada bloque va en su propia transacción, re-otorga los
-- permisos de hoy (postgres y service_role; nada a anon ni authenticated) y avisa a PostgREST. Un llamador de hoy, que no manda el
-- parámetro, resuelve a la función nueva por el default: no hay ventana sin función.
--
-- Verificación antes de dar por aplicado cada bloque (CLAUDE.md, funciones SQL con parámetros): la función de HOY copiada como
-- pg_temp.<nombre>_hoy, y para los argumentos reales de cada llamador (§B, tabla de llamadores)
--     select public.<f>(args, false) is not distinct from pg_temp.<f>_hoy(args)          -- las que devuelven jsonb
--     (select * from public.<f>(args, false) except all select * from pg_temp.<f>_hoy(args)) + al revés = 0 filas   -- las de tabla
-- y EXPLAIN (ANALYZE, BUFFERS) de las dos con los mismos argumentos; la cifra va al encabezado de la migración definitiva.
--
-- Las funciones de la noche (explorar_filas_para_sonda, negociar_filas, estandar25_filas, rellenar_*), dashboard_stats, las de renta
-- corta (*_str) y las que no filtran por veredicto (guia_candidatos, semanal_candidatos, inmediato_candidatos: ordenan por puntaje y la
-- app decide con el motor) NO se tocan. Las sobrecargas viejas en `language sql` de deptos_candidatos (7 argumentos) y deptos_conteo
-- (5 argumentos) tampoco: siguen como hoy, sin la regla (retirarlas es otro encargo).
-- ─────────────────────────────────────────────────────────────────────────────


-- ═════════════════════════════════════════════════════════════════════════════
-- PARTE 1 · LO QUE FALTA GUARDAR (§C). Sin efecto en ninguna pantalla.
-- ═════════════════════════════════════════════════════════════════════════════
begin;

-- 1a. La TIR del depto (sin crédito) con g 3 % y 5 % (la de 1 % ya existe: tir_sin_deuda_g1). La escribe el cron activo-avisos con la
--     MISMA corrida sin deuda que ya hace (tres tirConG más, sin otra corrida del motor). Mismas unidades que tir_sin_deuda_g1 (%).
alter table public.avisos_evaluados
  add column if not exists tir_sin_deuda_g3 numeric(6,2),
  add column if not exists tir_sin_deuda_g5 numeric(6,2),
  -- La TIR de la plata propia con el financiamiento por defecto (pie 20 %, 30 años, la tasa de la noche), g 1, 3 y 5 %: la tabla de
  -- Franco sin perfil. Una corrida más del motor por aviso (con deuda), en el mismo cron.
  add column if not exists tir_pie20_g1 numeric(6,2),
  add column if not exists tir_pie20_g3 numeric(6,2),
  add column if not exists tir_pie20_g5 numeric(6,2),
  -- Los insumos con que se calculó el nivel (§E): el informe recalcula con ESTOS, no con los de la hora de la consulta. Medido el
  -- 13-dic-2026: con la tasa y la UF que update-market deja a las 10:00 UTC (después del cron de las 05:10), 9 de 300 avisos cambian
  -- de nivel; con las de la noche, 0 de 80.
  add column if not exists activo_tasa numeric(5,2),
  add column if not exists activo_uf numeric(10,2);

-- 1b. El nivel de cada aviso por noche (decisión 11). Lo escribe la ÚLTIMA corrida de activo-avisos de la noche, la que deja la cola en
--     cero, con guardar_nivel_noche(). ~21.000 filas por noche, ~130 bytes con su índice: ~2,7 MB por noche; con 30 días, ~80 MB (la base pesa 1,5 GB).
create table if not exists public.activo_nivel_noche (
  fecha date not null,
  aviso_id uuid not null,
  condicion text,
  nivel text check (nivel in ('Comprar', 'Ajustar', 'No conviene')),
  g_empate numeric(6,2),
  rebaja_comprar_pct numeric(5,1),
  version text not null,
  primary key (fecha, aviso_id)
);
alter table public.activo_nivel_noche enable row level security;
revoke all on public.activo_nivel_noche from anon, authenticated;

-- 1c. El cap bruto de cada celda comuna × dormitorios, como lo calcula el cron (caps-celda.ts › capDe). Lo escribe activo-avisos en
--     cada corrida (upsert del memo); lo lee el informe para calcular la regla en vivo con el mismo insumo que la noche (§E). ~45
--     comunas × 6 tipologías: unas 270 filas.
create table if not exists public.activo_caps_celda (
  comuna text not null,
  dormitorios int not null,
  cap numeric(6,3),                    -- % bruto anual; null si la cascada no alcanza el mínimo de avisos
  nivel text not null check (nivel in ('celda', 'comuna', 'sin')),
  ventana int,
  n_arriendo int not null,
  n_venta int not null,
  version text not null,
  calculado_at timestamptz not null default now(),
  primary key (comuna, dormitorios)
);
alter table public.activo_caps_celda enable row level security;
revoke all on public.activo_caps_celda from anon, authenticated;

-- 1d. El registro de bajas suma el nivel de la regla (decisión 11). Columnas nuevas; las de hoy no cambian.
alter table public.bajas_avisos
  add column if not exists nivel_activo text,
  add column if not exists g_empate numeric(6,2),
  add column if not exists activo_version text;

commit;

-- 1e. guardar_nivel_noche: copia el nivel vigente de los avisos de venta activos a la fecha dada y borra lo que pasa de la ventana.
--     Sin parámetros que filtren tablas grandes por rango: plpgsql simple, sin plan a medida.
create or replace function public.guardar_nivel_noche(p_fecha date, p_conservar_dias integer default 30)
returns integer
language plpgsql
set search_path = public, pg_temp
as $function$
declare n integer;
begin
  insert into activo_nivel_noche (fecha, aviso_id, condicion, nivel, g_empate, rebaja_comprar_pct, version)
  select p_fecha, ae.aviso_id, ae.condicion, ae.nivel_activo, ae.g_empate, ae.rebaja_comprar_pct, ae.activo_version
  from avisos_evaluados ae
  join scraped_properties sp on sp.id = ae.aviso_id
  where sp.is_active = true and sp.type = 'venta' and ae.activo_version is not null
  on conflict (fecha, aviso_id) do update set
    condicion = excluded.condicion, nivel = excluded.nivel, g_empate = excluded.g_empate,
    rebaja_comprar_pct = excluded.rebaja_comprar_pct, version = excluded.version;
  get diagnostics n = row_count;
  delete from activo_nivel_noche where fecha < p_fecha - p_conservar_dias;
  return n;
end;
$function$;
revoke all on function public.guardar_nivel_noche(date, integer) from public, anon, authenticated;
grant execute on function public.guardar_nivel_noche(date, integer) to service_role;

-- 1f. cerrar_bajas copia además el nivel. Misma firma (create or replace basta); SECURITY DEFINER como hoy.
create or replace function public.cerrar_bajas()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare n integer;
begin
  insert into bajas_avisos (aviso_id, comuna, condicion, visto_desde, visto_hasta, baja_at, precio_uf, veredicto_20, score_20, veredicto_30, motor_version,
                            nivel_activo, g_empate, activo_version)
  select ae.aviso_id, ae.comuna, ae.condicion, sp.created_at, sp.scraped_at, now(), ae.precio_uf, ae.veredicto_20, ae.score_20, ae.veredicto_30, ae.motor_version,
         ae.nivel_activo, ae.g_empate, ae.activo_version
  from avisos_evaluados ae
  join scraped_properties sp on sp.id = ae.aviso_id
  where sp.is_active = false
  on conflict (aviso_id) do update set
    visto_hasta = excluded.visto_hasta, baja_at = excluded.baja_at, precio_uf = excluded.precio_uf,
    veredicto_20 = excluded.veredicto_20, score_20 = excluded.score_20, veredicto_30 = excluded.veredicto_30,
    motor_version = excluded.motor_version,
    nivel_activo = excluded.nivel_activo, g_empate = excluded.g_empate, activo_version = excluded.activo_version;
  delete from avisos_evaluados ae
  using scraped_properties sp
  where sp.id = ae.aviso_id and sp.is_active = false;
  get diagnostics n = row_count;
  return n;
end;
$function$;


-- ═════════════════════════════════════════════════════════════════════════════
-- PARTE 2 · LAS FUNCIONES DEL MAPA Y SUS VECINAS, CON `regla boolean default false` (§B).
-- Cada una en su transacción. Lo que cambia respecto de hoy está marcado con «-- REGLA».
-- ═════════════════════════════════════════════════════════════════════════════

-- 2.1 · explorar_mapa_todos (el mapa con los tres colores, a 30 años). Llamador: explorar/portal-servidor.ts › todosDeLaNoche.
begin;
drop function public.explorar_mapa_todos(text[], timestamp without time zone, integer);
create function public.explorar_mapa_todos(comunas text[], desde timestamp without time zone, pie integer, regla boolean default false)
 returns jsonb
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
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
        and r.vered is not null                                                            -- REGLA (hoy: el veredicto de la noche is not null)
    ) u
  );
end;
$function$;
revoke all on function public.explorar_mapa_todos(text[], timestamp without time zone, integer, boolean) from public, anon, authenticated;
grant execute on function public.explorar_mapa_todos(text[], timestamp without time zone, integer, boolean) to service_role;
commit;

-- 2.2 · explorar_mapa (los Comprar a 25 años). Llamador: portal-servidor.ts › universoDeLaNoche.
begin;
drop function public.explorar_mapa(text[], timestamp without time zone, integer, integer);
create function public.explorar_mapa(comunas text[], desde timestamp without time zone, pie integer, plazo integer, regla boolean default false)
 returns jsonb
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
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
      and (case when regla and sp.condicion is distinct from 'nuevo'                                  -- REGLA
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

-- 2.3 · explorar_pines (pines con filtros). Llamador: explorar/servidor.ts.
begin;
drop function public.explorar_pines(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer);
create function public.explorar_pines(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, plazo integer, regla boolean default false)
 returns table(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, precio_uf numeric, veredicto text, score integer, flujo integer, arriendo integer, pub_estado text, pub_at timestamp with time zone)
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
#variable_conflict use_variable
begin
  return query
  select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
    case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
    sp.banos, ae.precio_uf,
    r.vered,                                                                                            -- REGLA
    case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
         else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end)
         else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end,
    nullif(ae.arriendo->>'monto', '')::numeric::integer,
    pa.estado, pa.chequeado_at
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  left join publicacion_avisos pa on pa.aviso_id = sp.id
  cross join lateral (                                                                                  -- REGLA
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
    and r.vered = 'COMPRAR'                                                                             -- REGLA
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
create function public.explorar_negociar(comunas text[], desde timestamp without time zone, pie integer, regla boolean default false)
 returns jsonb
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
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
    cross join lateral (                                                                                -- REGLA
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
      and r.vered = 'AJUSTA SUPUESTOS'                                                                  -- REGLA
      and r.con_neg                                                                                     -- REGLA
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
create function public.explorar_universo_liviano(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, clave text, regla boolean default false)
 returns jsonb
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
#variable_conflict use_variable
begin
  return (
  select coalesce(jsonb_agg(
    case when regla                                                                                     -- REGLA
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
      ae.nivel_activo as nivel, ae.rebaja_comprar_pct as reb                                            -- REGLA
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

-- 2.6 · deptos_candidatos (8 argumentos, la de hoy). Llamadores: deptos/servidor.ts, invierte-v2/perfil-servidor.ts.
begin;
drop function public.deptos_candidatos(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer, integer);
create function public.deptos_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, max_filas integer, plazo integer, regla boolean default false)
 returns table(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer, flujo integer, pub_estado text, pub_at timestamp with time zone)
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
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
    and (case when regla and sp.condicion is distinct from 'nuevo'                                      -- REGLA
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
create function public.deptos_conteo(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, plazo integer, regla boolean default false)
 returns table(comuna text, total integer, comprar_20 integer, comprar_30 integer, sin_estandar integer)
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
#variable_conflict use_variable
begin
  return query
  select sp.comuna, count(*)::int,
    count(*) filter (where r.v20 = 'COMPRAR')::int,
    count(*) filter (where r.v30 = 'COMPRAR')::int,
    count(*) filter (where r.v20 is null)::int
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  cross join lateral (                                                                                  -- REGLA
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
create function public.asesoria_candidatos(p_comunas text[], p_desde timestamp without time zone, p_tope numeric default null::numeric, p_regla boolean default false)
 returns jsonb
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
#variable_conflict use_variable
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_array(
        sp.id, sp.comuna, round(sp.lat::numeric, 6), round(sp.lng::numeric, 6),
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
        round(ae.precio_uf)::int, ae.score_20, nullif(ae.arriendo->>'monto', '')::numeric::integer,
        ae.flujo_20, ae.flujo_20_25, ae.flujo_20_20, ae.flujo_20_15,
        case when p_regla then ae.nivel_activo is not distinct from 'Comprar' else ae.veredicto_20_25 is not distinct from 'COMPRAR' end,   -- REGLA
        case when p_regla then ae.nivel_activo is not distinct from 'Comprar' else ae.veredicto_20_20 is not distinct from 'COMPRAR' end,   -- REGLA
        case when p_regla then ae.nivel_activo is not distinct from 'Comprar' else ae.veredicto_20_15 is not distinct from 'COMPRAR' end)   -- REGLA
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
      and (case when p_regla then ae.nivel_activo = 'Comprar' else ae.veredicto_20 = 'COMPRAR' end)      -- REGLA
      and (p_tope is null or ae.precio_uf <= p_tope)
  );
end;
$function$;
revoke all on function public.asesoria_candidatos(text[], timestamp without time zone, numeric, boolean) from public, anon, authenticated;
grant execute on function public.asesoria_candidatos(text[], timestamp without time zone, numeric, boolean) to service_role;
commit;

-- 2.9 · invierte_alternativas (Invierte con Franco: las alternativas al depto elegido, con el tope de la persona). Llamador:
--       invierte-v2/perfil-servidor.ts. Solo usados. Un único cambio en el FOR: el filtro de Comprar.
begin;
drop function public.invierte_alternativas(uuid, text, numeric, text[], uuid[], integer, integer);
create function public.invierte_alternativas(p_aviso uuid, p_modo text, p_tope numeric, p_comunas text[] default null::text[], p_excluir uuid[] default null::uuid[], p_max integer default 12, p_min_comp integer default 6, p_regla boolean default false)
 returns table(aviso_id uuid, comuna text, distancia_m integer, superficie_m2 numeric, dormitorios integer, precio_uf numeric, flujo integer, score integer, nivel text)
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
#variable_conflict use_variable
declare
  e record;
  c record;
  v_niveles text[];
  v_nivel text;
  v_revisados integer;
  v_aceptados integer;
  a_loc geography[];
  a_d integer[];
  a_b integer[];
  a_m2 numeric[];
  a_p numeric[];
  a_pub bigint[];
  i integer;
  v_dup boolean;
  c_pub bigint;
begin
  select sp.location, sp.superficie_m2 as m2, sp.dormitorios as d, sp.banos as b, sp.comuna, ae.precio_uf as p,
         (select ap.publicador_id from avisos_publicador ap where ap.aviso_id = sp.id limit 1) as pub
    into e
  from scraped_properties sp
  left join avisos_evaluados ae on ae.aviso_id = sp.id
  where sp.id = p_aviso;
  if e.location is null or e.m2 is null or e.m2 <= 0 or e.d is null then
    aviso_id := null; comuna := null; distancia_m := null; superficie_m2 := null; dormitorios := null; precio_uf := null;
    flujo := null; score := null; nivel := 'solo_elegido';
    return next;
    return;
  end if;

  v_niveles := case p_modo
                 when 'cerca' then array['cerca', 'tres_km', 'comuna']
                 when 'comuna' then array['comuna']
                 else array['perfil']
               end;

  foreach v_nivel in array v_niveles loop
    v_revisados := 0; v_aceptados := 0;
    a_loc := array[]::geography[]; a_d := array[]::integer[]; a_b := array[]::integer[];
    a_m2 := array[]::numeric[]; a_p := array[]::numeric[]; a_pub := array[]::bigint[];

    for c in
      select c_sp.id, c_sp.comuna as com, c_sp.location as loc, c_sp.superficie_m2 as m2, c_sp.dormitorios as d, c_sp.banos as b,
             ev.precio_uf as p, ev.flujo_20 as flujo, ev.score_20 as score, coalesce((ev.arriendo->>'radio')::int, 1000) as radio_arr,
             st_distance(c_sp.location, e.location)::int as dist
      from scraped_properties c_sp
      join avisos_evaluados ev on ev.aviso_id = c_sp.id
      where c_sp.is_active
        and coalesce(c_sp.condicion, 'usado') = 'usado'
        and c_sp.scraped_at >= now() - interval '7 days'
        and c_sp.id <> p_aviso
        and not (c_sp.id = any(coalesce(p_excluir, array[]::uuid[])))
        and (case when p_regla then ev.nivel_activo = 'Comprar' else ev.veredicto_20 = 'COMPRAR' end)    -- REGLA
        and ev.precio_uf <= p_tope
        and c_sp.superficie_m2 between e.m2 * 0.8 and e.m2 * 1.2
        and c_sp.dormitorios between e.d - 1 and e.d + 1
        and case v_nivel
              when 'cerca' then st_dwithin(c_sp.location, e.location, 1500)
              when 'tres_km' then st_dwithin(c_sp.location, e.location, 3000)
              when 'comuna' then c_sp.comuna = e.comuna
              else (p_comunas is null or cardinality(p_comunas) = 0 or c_sp.comuna = any(p_comunas))
            end
        and (coalesce((ev.venta->>'n')::numeric, 0) >= 10 and (ev.venta->>'precioM2UF')::numeric > 0 and c_sp.superficie_m2 > 0 and ev.precio_uf < 0.6 * (ev.venta->>'precioM2UF')::numeric * c_sp.superficie_m2) is not true
        and not (
              coalesce(c_sp.titulo, '') ~* '(dptos?|deptos?|departamentos?)\s+unidos'
           or coalesce(c_sp.titulo, '') ~* '(edificio completo|venta,?\s+(de\s+)?edificio)'
           or (coalesce(c_sp.titulo, '') ~* '\moficina\M' and coalesce(c_sp.titulo, '') !~* '(depto|dpto|departamento)')
           or coalesce(c_sp.titulo, '') ~* 'local comercial'
           or coalesce(c_sp.titulo, '') ~* '(venta de terreno|^\W*terreno)'
           or (coalesce(c_sp.titulo, '') ~* '\mcasa\M' and coalesce(c_sp.titulo, '') !~* '(tipo casa|casa tipo)')
        )
      order by (c_sp.dormitorios = e.d) desc,
               case when v_nivel = 'perfil' then 0
                    when st_distance(c_sp.location, e.location) <= 800 then 0
                    when st_distance(c_sp.location, e.location) <= 1500 then 1
                    when st_distance(c_sp.location, e.location) <= 3000 then 2
                    else 3 end,
               floor(abs(c_sp.superficie_m2 - e.m2) / e.m2 / 0.05),
               ev.flujo_20 desc nulls last,
               ev.score_20 desc nulls last,
               c_sp.id
    loop
      v_revisados := v_revisados + 1;
      exit when v_revisados > 600;

      c_pub := null;
      select ap.publicador_id into c_pub from avisos_publicador ap where ap.aviso_id = c.id limit 1;
      v_dup := st_dwithin(c.loc, e.location, 30) and c.d = e.d and c.b is not distinct from e.b and abs(c.m2 - e.m2) <= 1
               and e.p is not null and abs(c.p / e.p - 1) <= 0.03 and (c_pub is null or e.pub is null or c_pub <> e.pub);
      if not v_dup then
        for i in 1..coalesce(array_length(a_loc, 1), 0) loop
          if st_dwithin(c.loc, a_loc[i], 30) and c.d = a_d[i] and c.b is not distinct from a_b[i] and abs(c.m2 - a_m2[i]) <= 1
             and abs(c.p / a_p[i] - 1) <= 0.03 and (c_pub is null or a_pub[i] is null or c_pub <> a_pub[i]) then
            v_dup := true;
            exit;
          end if;
        end loop;
      end if;
      continue when v_dup;

      -- PIN SOSPECHOSO (20-nov-2026): un punto genérico conocido, o un punto que comparten avisos de venta activos de comunas distintas.
      continue when exists (select 1 from pines_genericos g
                            where st_dwithin(st_setsrid(st_makepoint(g.lng::float8, g.lat::float8), 4326)::geography, c.loc, 5));
      continue when exists (select 1 from scraped_properties o
                            where o.type = 'venta' and o.is_active and o.id <> c.id
                              and st_dwithin(o.location, c.loc, 1)
                              and o.comuna is not null and c.com is not null and o.comuna <> c.com);

      continue when (select count(*) from scraped_properties a
                     where a.type = 'arriendo' and a.is_active
                       and st_dwithin(a.location, c.loc, c.radio_arr)
                       and a.superficie_m2 between c.m2 * 0.8 and c.m2 * 1.2) < p_min_comp;

      aviso_id := c.id; comuna := c.com; distancia_m := c.dist; superficie_m2 := c.m2; dormitorios := c.d; precio_uf := c.p;
      flujo := c.flujo; score := c.score; nivel := v_nivel;
      return next;
      v_aceptados := v_aceptados + 1;
      a_loc := a_loc || c.loc; a_d := a_d || c.d; a_b := a_b || c.b; a_m2 := a_m2 || c.m2; a_p := a_p || c.p; a_pub := a_pub || c_pub;
      exit when v_aceptados >= p_max;
    end loop;

    if v_aceptados > 0 then
      return;
    end if;
  end loop;

  aviso_id := null; comuna := null; distancia_m := null; superficie_m2 := null; dormitorios := null; precio_uf := null;
  flujo := null; score := null; nivel := 'solo_elegido';
  return next;
end;
$function$;
revoke all on function public.invierte_alternativas(uuid, text, numeric, text[], uuid[], integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.invierte_alternativas(uuid, text, numeric, text[], uuid[], integer, integer, boolean) to service_role;
commit;

-- 2.10 · recontar_publicadores (cuántos de cada publicador convienen). Llamador: publicadores/publicadores-servidor.ts. Sin parámetros
--        de filtro: plpgsql simple como hoy. Con la regla, «convienen» cuenta como el mapa (usados por nivel, nuevos como hoy).
begin;
drop function public.recontar_publicadores();
create function public.recontar_publicadores(p_regla boolean default false)
 returns void
 language plpgsql
 set search_path to 'public', 'pg_temp'
as $function$
begin
  with c as (
    select ap.publicador_id as id,
           count(*) filter (where s.is_active) as activos,
           count(*) filter (where s.is_active and
             (case when p_regla and e.condicion is distinct from 'nuevo' then e.nivel_activo = 'Comprar'   -- REGLA
                   else e.veredicto_20 = 'COMPRAR' end)) as convienen
    from public.avisos_publicador ap
    join public.scraped_properties s on s.id = ap.aviso_id
    left join public.avisos_evaluados e on e.aviso_id = ap.aviso_id
    where ap.publicador_id is not null
    group by ap.publicador_id
  ), todos as (
    select p.id, coalesce(c.activos, 0)::int as activos, coalesce(c.convienen, 0)::int as convienen
    from public.publicadores p left join c on c.id = p.id
  )
  update public.publicadores p
     set avisos_activos = t.activos, avisos_convienen = t.convienen, recontado_at = now()
    from todos t
   where p.id = t.id
     and (p.avisos_activos is distinct from t.activos or p.avisos_convienen is distinct from t.convienen or p.recontado_at is null);
end
$function$;
revoke all on function public.recontar_publicadores(boolean) from public, anon, authenticated;
grant execute on function public.recontar_publicadores(boolean) to service_role;
commit;

-- 2.11 · relleno_publicadores_candidatos (la cola del relleno por Decodo). Llamador: publicadores/relleno-servidor.ts. El orden sigue
--        siendo el puntaje (decisión 7); con la regla cambia solo qué entra como «convienen».
begin;
drop function public.relleno_publicadores_candidatos(integer);
create function public.relleno_publicadores_candidatos(p_limite integer, p_regla boolean default false)
 returns table(aviso_id uuid, url text, comuna text, lat numeric, lng numeric, prioridad integer)
 language plpgsql
 stable
 set search_path to 'public', 'pg_temp'
 set plan_cache_mode to 'force_custom_plan'
as $function$
#variable_conflict use_column
begin
  return query
  with inv as (
    select distinct on (s.id) s.id, s.url, s.comuna, s.lat, s.lng, -1 as prio, 0 as orden
    from public.inv_deptos d
    join public.scraped_properties s
      on s.id = (case when d.aviso_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then d.aviso_id::uuid end)
    where d.estado in ('opcion', 'elegido')
      and not exists (select 1 from public.publicacion_detalle pd where pd.aviso_id = s.id and pd.leido_at > now() - interval '7 days')
  ), insc as (
    select s.id, s.url, s.comuna, s.lat, s.lng, 0 as prio, 0 as orden
    from public.invierte_inscripciones i
    join public.scraped_properties s
      on s.id = (case when i.aviso_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then i.aviso_id::uuid end)
    where not exists (select 1 from public.avisos_publicador ap where ap.aviso_id = s.id)
  ), conv as (
    select s.id, s.url, s.comuna, s.lat, s.lng, 1 as prio, -coalesce(e.score_20, 0) as orden
    from public.avisos_evaluados e
    join public.scraped_properties s on s.id = e.aviso_id
    where (case when p_regla and e.condicion is distinct from 'nuevo' then e.nivel_activo = 'Comprar'      -- REGLA
                else e.veredicto_20 = 'COMPRAR' end)
      and not exists (select 1 from public.avisos_publicador ap where ap.aviso_id = s.id)
  ), todos as (select * from inv union all select * from insc union all select * from conv)
  select t.id, t.url, t.comuna, t.lat, t.lng, t.prio
  from todos t
  where t.url is not null
    and not exists (select 1 from public.publicacion_avisos p where p.aviso_id = t.id and p.estado = 'despublicado')
    and not exists (select 1 from public.lecturas_relleno lr where lr.aviso_id = t.id and lr.leido_at > now() - interval '24 hours')
  order by t.prio, t.orden
  limit p_limite;
end
$function$;
revoke all on function public.relleno_publicadores_candidatos(integer, boolean) from public, anon, authenticated;
grant execute on function public.relleno_publicadores_candidatos(integer, boolean) to service_role;
commit;

notify pgrst, 'reload schema';


-- ═════════════════════════════════════════════════════════════════════════════
-- PARTE 3 · EL INTERRUPTOR (§A). NO SE APLICA CON LO DEMÁS: es el paso de encender.
-- Apagado = la fila no existe, o estado 'apagada'. Encender para cuentas de prueba / para todos, y apagar:
-- ═════════════════════════════════════════════════════════════════════════════
-- insert into public.config (key, value, updated_at) values ('regla_comprar', '{"estado":"prueba"}', now())
--   on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at;
-- update public.config set value = '{"estado":"encendida"}', updated_at = now() where key = 'regla_comprar';
-- update public.config set value = '{"estado":"apagada"}', updated_at = now() where key = 'regla_comprar';


-- ═════════════════════════════════════════════════════════════════════════════
-- PARTE 4 · LA PARIDAD CON EL INTERRUPTOR APAGADO (plantilla, para correr ANTES de cada drop/create, en la misma sesión).
-- Ejemplo con explorar_mapa_todos; las demás, igual con sus argumentos reales.
-- ═════════════════════════════════════════════════════════════════════════════
-- 1) En una sesión: create function pg_temp.explorar_mapa_todos_hoy(comunas text[], desde timestamp, pie integer) ... <cuerpo de hoy>
-- 2) Aplicar el bloque 2.1.
-- 3) select public.explorar_mapa_todos(c, d, p, false) is not distinct from pg_temp.explorar_mapa_todos_hoy(c, d, p)
--    para (todas las comunas, now() - 7 días, 20) y (…, 30) y para una sola comuna: tiene que dar true las tres veces.
-- 4) Con la regla: select count(*) filter (where (x->>8)::int = 0) from jsonb_array_elements(public.explorar_mapa_todos(c, d, 20, true)) x
--    tiene que ser el conteo directo de usados del mapa con nivel_activo = 'Comprar' (3.936 el 12-dic).
-- 5) EXPLAIN (ANALYZE, BUFFERS) de las dos llamadas; la cifra al encabezado de la migración.
