-- Aplicada por Claude el 08-dic-2026 (versión 20261208210545, nombre franco_conversaciones_y_turnos), tal cual la FASE 0 de F.
-- FRANCO RECUERDA ENTRE VISITAS (rediseño del depto, 08-dic-2026). Cada conversación con Franco —la del mapa y la de un depto—,
-- turno a turno. Con cuenta se recuerda por cuenta; sin cuenta, por dispositivo (cookie franco_disp, guardada en hash).
-- El texto se guarda ya filtrado (sin correos, RUT ni teléfonos: prompt.ts › sinDatos corre antes de escribir).
-- Se borra a los 90 días del último turno, salvo las revisadas o convertidas en prueba.
-- Solo el servidor la lee y escribe: RLS sin políticas y sin grants, como las demás tablas internas.

create table if not exists public.franco_conversaciones (
  id uuid primary key default gen_random_uuid(),
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  -- Quién: la cuenta, o el dispositivo (sha256 de la cookie franco_disp) si no tiene cuenta. Al entrar, se llena user_id.
  user_id uuid references auth.users (id) on delete cascade,
  dispositivo_hash text,
  sesion_hash text,
  es_prueba boolean not null default false,
  origen text not null default 'mapa' check (origen in ('mapa', 'depto', 'prueba_gratis', 'prueba_pagada')),
  -- De qué depto se habla (origen = 'depto'): el informe (analisis.id) o el aviso (Mis deptos).
  depto_tipo text check (depto_tipo in ('analisis', 'aviso')),
  depto_id text,
  modo text not null default 'libre' check (modo in ('libre', 'guion')),
  peldano_max smallint not null default 1 check (peldano_max between 1 and 5),
  peldano_ultimo smallint not null default 1 check (peldano_ultimo between 1 and 5),
  corte text,
  creo_cuenta boolean not null default false,
  turnos integer not null default 0,
  turnos_modelo integer not null default 0,
  costo_usd numeric(10, 5) not null default 0,
  estado jsonb not null default '{}'::jsonb,
  -- Lo que Franco retoma al volver, anotado por el código, no por el modelo:
  -- {simulacion: {campo, valor, flujo}, comparado: {id, calle}, ultima: 'veredicto' | ..., at}.
  recuerdo jsonb not null default '{}'::jsonb,
  revision text check (revision in ('mala', 'buena')),
  revision_nota text,
  revisada_at timestamptz,
  prueba_id text,
  constraint franco_conversaciones_quien check (user_id is not null or dispositivo_hash is not null),
  constraint franco_conversaciones_depto check ((origen = 'depto') = (depto_tipo is not null and depto_id is not null))
);

create table if not exists public.franco_turnos (
  id bigint generated always as identity primary key,
  conversacion_id uuid not null references public.franco_conversaciones (id) on delete cascade,
  n integer not null,
  creado_at timestamptz not null default now(),
  quien text not null check (quien in ('persona', 'franco')),
  -- {tipo: 'dice' | 'toca' | 'mapa' | 'filtro' | 'abre' | 'quieto' | 'en_depto', ...}
  evento jsonb not null,
  -- Ya filtrado: sin correos, RUT ni teléfonos.
  texto text,
  clasificacion jsonb,
  decision jsonb,
  estado jsonb not null default '{}'::jsonb,
  acciones jsonb not null default '[]'::jsonb,
  modelo boolean not null default false,
  costo_usd numeric(10, 5),
  ms integer,
  unique (conversacion_id, n)
);

alter table public.franco_conversaciones enable row level security;
alter table public.franco_turnos enable row level security;
revoke all on public.franco_conversaciones from anon, authenticated;
revoke all on public.franco_turnos from anon, authenticated;

-- Una sola conversación viva por quien y depto (la que se retoma).
create unique index if not exists franco_conv_depto_cuenta on public.franco_conversaciones (user_id, depto_tipo, depto_id)
  where origen = 'depto' and user_id is not null;
create unique index if not exists franco_conv_depto_disp on public.franco_conversaciones (dispositivo_hash, depto_tipo, depto_id)
  where origen = 'depto' and user_id is null;
create index if not exists franco_conversaciones_fecha on public.franco_conversaciones (creada_at desc);
create index if not exists franco_conversaciones_vence on public.franco_conversaciones (actualizada_at);
create index if not exists franco_conversaciones_revision on public.franco_conversaciones (creada_at desc) where revision is not null;
create index if not exists franco_turnos_conversacion on public.franco_turnos (conversacion_id, n);

-- Plazo de guardado: 90 días desde el último turno, salvo las revisadas o convertidas en prueba. La llama el cron diario franco-vencer.
create or replace function public.franco_conversaciones_vencer()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare borradas integer;
begin
  delete from public.franco_conversaciones
  where actualizada_at < now() - interval '90 days' and revision is null and prueba_id is null;
  get diagnostics borradas = row_count;
  return borradas;
end;
$$;
revoke all on function public.franco_conversaciones_vencer() from public, anon, authenticated;
grant execute on function public.franco_conversaciones_vencer() to service_role;

-- Al entrar a la cuenta: la conversación del dispositivo pasa a la cuenta. Si la cuenta ya tenía una del mismo depto,
-- gana la de la cuenta y la del dispositivo se borra (sus turnos, en cascada).
create or replace function public.franco_conversaciones_adoptar(p_user uuid, p_disp text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare movidas integer;
begin
  delete from public.franco_conversaciones d
  where d.user_id is null and d.dispositivo_hash = p_disp and d.origen = 'depto'
    and exists (select 1 from public.franco_conversaciones c
                where c.user_id = p_user and c.origen = 'depto' and c.depto_tipo = d.depto_tipo and c.depto_id = d.depto_id);
  update public.franco_conversaciones set user_id = p_user, actualizada_at = now()
  where user_id is null and dispositivo_hash = p_disp;
  get diagnostics movidas = row_count;
  return movidas;
end;
$$;
revoke all on function public.franco_conversaciones_adoptar(uuid, text) from public, anon, authenticated;
grant execute on function public.franco_conversaciones_adoptar(uuid, text) to service_role;
