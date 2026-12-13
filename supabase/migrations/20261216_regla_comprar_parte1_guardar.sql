-- regla_comprar_parte1_guardar · APLICADA en producción el 13-dic-2026 (la aplicó Claude; versión de la base en supabase_migrations).
-- Este archivo reproduce lo aplicado: cada función es, carácter por carácter, pg_get_functiondef de la base (verificado el
-- 13-dic-2026 con md5 de prosrc y de la definición completa). Diseño: docs/motor/regla-comprar-diseno.md. No reaplicar.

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
CREATE OR REPLACE FUNCTION public.guardar_nivel_noche(p_fecha date, p_conservar_dias integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
CREATE OR REPLACE FUNCTION public.cerrar_bajas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
notify pgrst, 'reload schema';
