-- ─────────────────────────────────────────────────────────────────────────────
-- LA FILA DEL DÍA DE LA REGLA DEL ACTIVO, CON LA COLA (03-dic-2026; arreglo de capacidad del cron activo-avisos aprobado por
-- Fabrizio, la regla no cambia). La primera noche cortó por presupuesto con avisos en cola y su fila del día mezcló niveles al día
-- con niveles viejos. Desde ahora la fila dice:
--   · nivel_viejo: avisos con nivel calculado antes de su última evaluación (o de otra versión) al escribirla. Si no es 0, ese día
--     no cuenta para la estabilidad;
--   · cola: avisos que seguían en cola (con nivel viejo o todavía sin nivel);
--   · transiciones_usados / transiciones_nuevos: del veredicto del mapa (pie 20 %) al nivel, por separado.
-- Nulables: las filas del 02 y el 03-dic no las tienen. Sin datos nuevos ni cambios de permisos (la tabla sigue con RLS sin políticas).
-- Mientras no se aplique, el cron escribe la fila sin estas columnas (route.ts › escribirFilaDelDia).
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.activo_comparacion_diaria
  add column if not exists nivel_viejo int,              -- con nivel viejo al escribir la fila (0 = el día cuenta)
  add column if not exists cola int,                     -- en cola al escribir la fila
  add column if not exists transiciones_usados jsonb,    -- {'Comprar → Ajustar': n, …} solo usados
  add column if not exists transiciones_nuevos jsonb;    -- lo mismo, solo nuevos
