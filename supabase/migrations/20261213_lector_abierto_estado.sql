-- El lector por paginas abiertas (13-dic-2026): estado y bitacora. Solo el service role lee y escribe.
-- Fuente: docs/lectura/lector-paginas-abiertas-diseno.md §8 (rama claude/lector-abierto, af025286).
-- SIN el indice idx_scraped_numero_fuente: fallo al crearlo (2 filas inactivas cuyo source_id termina en mas de 18 digitos,
-- fuera de bigint). Queda pendiente con una expresion que las deje fuera.
-- El lector NO esta encendido: estas tablas y funciones no las llama nadie todavia.
create table if not exists public.lectura_rutas (
  ruta            text primary key,
  noche           smallint not null check (noche between 1 and 7),
  ultima_lectura  timestamptz,
  ultimo_status   integer,
  ultimo_total    integer,
  entera          boolean,
  con_cero        boolean,
  pasadas         integer not null default 0
);

create table if not exists public.lectura_avisos_vistos (
  op        text not null check (op in ('venta','arriendo')),
  numero    bigint not null,
  ruta      text not null references public.lectura_rutas(ruta),
  visto_at  timestamptz not null,
  faltas    smallint not null default 0,
  primary key (op, numero)
);

create table if not exists public.lecturas_lector (
  id           bigserial primary key,
  inicio       timestamptz not null default now(),
  fin          timestamptz,
  noche        smallint,
  seco         boolean not null default false,
  rutas        integer not null default 0,
  paginas      integer not null default 0,
  bytes_red    bigint not null default 0,
  control      text,
  estado       text not null default 'corriendo' check (estado in ('corriendo','ok','control','error')),
  resumen      jsonb
);

alter table public.lectura_rutas enable row level security;
alter table public.lectura_avisos_vistos enable row level security;
alter table public.lecturas_lector enable row level security;
revoke all on public.lectura_rutas, public.lectura_avisos_vistos, public.lecturas_lector from anon, authenticated;

create or replace function public.lector_marcar_leidos(p_ids uuid[], p_ahora timestamp)
returns integer language plpgsql set search_path = public, pg_temp as $$
declare n integer;
begin
  update scraped_properties set scraped_at = p_ahora
   where id = any(p_ids) and is_active and condicion = 'usado' and type in ('venta','arriendo');
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.lector_precios_venta(p jsonb)
returns integer language plpgsql set search_path = public, pg_temp as $$
declare n integer;
begin
  update scraped_properties s
     set precio = (x->>'precio')::numeric, moneda = 'CLP'
    from jsonb_array_elements(p) x
   where s.id = (x->>'id')::uuid and s.type = 'venta' and s.condicion = 'usado' and s.is_active
     and (x->>'precio')::numeric > 0;
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.lector_marcar_leidos(uuid[], timestamp) from public, anon, authenticated;
revoke execute on function public.lector_precios_venta(jsonb) from public, anon, authenticated;
