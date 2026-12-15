-- ─────────────────────────────────────────────────────────────────────────────
-- EL MARGEN DE SEGURIDAD EN EL ARRIENDO (15-dic-2026, decisión de Fabrizio; FASE 0 en docs/motor/regla-comprar-margen-fase0.md, acta
-- en docs/motor/regla-comprar-margen.md). Para ser Comprar, un depto tiene que seguir conviniendo con el arriendo 10 % más bajo que el
-- estimado. Desde la versión activo-2026-12-15 del cron activo-avisos:
--   · nivel_activo, g_empate, rebaja_comprar_pct y rebaja_sobre_15 se calculan CON el margen (los lectores SQL no cambian una línea);
--   · valor_medio_uf, valor_medio_testigo y las TIR (tir_sin_deuda_g*, tir_pie20_g*) siguen SIN margen: son las cifras de pantalla;
--   · tres columnas nuevas dicen lo de sin margen y el margen usado.
-- La fila del día compara solo los avisos de la versión de hoy y cuenta aparte los de otra (otra_version), y el nivel de la noche
-- guarda también el de sin margen.
-- Solo agrega columnas nulas y reescribe guardar_nivel_noche con una columna más. Sin la migración, el cron nuevo cierra sin trabajo
-- (su sonda lee nivel_sin_margen) y el de hoy sigue igual: el orden seguro es migración primero, código después.
-- guardar_nivel_noche: misma consulta que la de 20261216_regla_comprar_parte1_guardar.sql con una columna más; p_fecha no filtra
-- ninguna tabla grande por rango (solo es el valor que se inserta y el corte de la ventana de activo_nivel_noche), así que sigue en
-- plpgsql simple, sin plan a medida, como la original.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

alter table public.avisos_evaluados
  add column if not exists nivel_sin_margen text,
  add column if not exists g_empate_sin_margen numeric(6,2),
  add column if not exists margen_arriendo_pct numeric(4,1);

alter table public.avisos_evaluados
  drop constraint if exists avisos_evaluados_nivel_sin_margen_check;
alter table public.avisos_evaluados
  add constraint avisos_evaluados_nivel_sin_margen_check
  check (nivel_sin_margen is null or nivel_sin_margen in ('Comprar', 'Ajustar', 'No conviene'));

alter table public.activo_nivel_noche
  add column if not exists nivel_sin_margen text check (nivel_sin_margen in ('Comprar', 'Ajustar', 'No conviene'));

alter table public.activo_comparacion_diaria
  add column if not exists otra_version int;   -- avisos con nivel de otra versión al escribir la fila: fuera de la comparación

commit;

CREATE OR REPLACE FUNCTION public.guardar_nivel_noche(p_fecha date, p_conservar_dias integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n integer;
begin
  insert into activo_nivel_noche (fecha, aviso_id, condicion, nivel, g_empate, rebaja_comprar_pct, version, nivel_sin_margen)
  select p_fecha, ae.aviso_id, ae.condicion, ae.nivel_activo, ae.g_empate, ae.rebaja_comprar_pct, ae.activo_version, ae.nivel_sin_margen
  from avisos_evaluados ae
  join scraped_properties sp on sp.id = ae.aviso_id
  where sp.is_active = true and sp.type = 'venta' and ae.activo_version is not null
  on conflict (fecha, aviso_id) do update set
    condicion = excluded.condicion, nivel = excluded.nivel, g_empate = excluded.g_empate,
    rebaja_comprar_pct = excluded.rebaja_comprar_pct, version = excluded.version, nivel_sin_margen = excluded.nivel_sin_margen;
  get diagnostics n = row_count;
  delete from activo_nivel_noche where fecha < p_fecha - p_conservar_dias;
  return n;
end;
$function$;
revoke all on function public.guardar_nivel_noche(date, integer) from public, anon, authenticated;
grant execute on function public.guardar_nivel_noche(date, integer) to service_role;
