-- FRANCO CONVERSA (entrega 2, 01-dic-2026): cada pregunta al chat de la asesoría, para los topes por dispositivo y para revisar una vez
-- por semana las que Franco no supo responder. Sin datos de la persona: la sesión y la IP van en hash (nunca la cuenta), y el texto
-- se guarda SOLO cuando no hubo respuesta firme, ya sin correos, RUT ni teléfonos (prompt.ts › sinDatos). Solo el servidor la lee y
-- escribe (RLS sin políticas y sin grants, como las demás tablas internas).
create table if not exists public.franco_preguntas (
  id bigint generated always as identity primary key,
  creada_at timestamptz not null default now(),
  sesion_hash text,
  ip_hash text,
  paso text,
  fila text,
  sin_respuesta boolean not null default false,
  pregunta text,
  costo_usd numeric(10, 5),
  ms integer,
  es_prueba boolean not null default true
);
alter table public.franco_preguntas enable row level security;
revoke all on public.franco_preguntas from anon, authenticated;
create index if not exists franco_preguntas_sesion on public.franco_preguntas (sesion_hash, creada_at desc);
create index if not exists franco_preguntas_ip on public.franco_preguntas (ip_hash, creada_at desc);
create index if not exists franco_preguntas_sin_respuesta on public.franco_preguntas (creada_at desc) where sin_respuesta;
