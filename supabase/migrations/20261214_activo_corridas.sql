-- ─────────────────────────────────────────────────────────────────────────────
-- activo_corridas: una fila por corrida del cron activo-avisos (14-dic-2026, decisión de Fabrizio).
-- Hasta hoy el resultado del día (metrics_daily, cron-resultado) se sobrescribe en cada corrida, y con él se pierden la hora de fin
-- y los fallidos de las anteriores. El cron escribe aquí al cerrar (route.ts › registrarCorrida); sin la tabla sigue igual.
-- Solo la usa el service role: RLS encendida, sin políticas y sin grants a anon ni authenticated.
-- Volumen: 12 filas por día (~4.400 al año); no hace falta purga.
-- No toca ninguna tabla existente.
-- ─────────────────────────────────────────────────────────────────────────────
begin;

create table if not exists public.activo_corridas (
  id bigint generated always as identity primary key,
  inicio timestamptz not null,
  fin timestamptz not null,
  avisos int not null,                  -- avisos calculados y escritos en esta corrida
  fallidos int not null,                -- avisos que no se pudieron escribir (los reales, sin la marca del cierre)
  sin_calculo int not null,             -- de los escritos, los que salieron sin nivel (sin arriendo o sin superficie)
  pendientes int not null,              -- la cola al partir
  cola int,                             -- la cola que dejó (null si la corrida falló antes de contarla)
  ultima boolean not null,              -- si es la última corrida del día (12:55 UTC o después)
  resultado text not null check (resultado in ('ok', 'parcial', 'fallo')),
  motivo text,                          -- el error, o la nota «quedaron N avisos en cola para la siguiente corrida»
  termino text not null check (termino in ('cola-vacia', 'presupuesto', 'nada-que-hacer', 'error')),
  check (fin >= inicio)
);
create index if not exists activo_corridas_inicio_idx on public.activo_corridas (inicio desc);
alter table public.activo_corridas enable row level security;
revoke all on public.activo_corridas from anon, authenticated;

commit;
