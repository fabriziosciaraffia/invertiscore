-- El lector por paginas abiertas, segunda parte (13-dic-2026). Fuente: docs/lectura/lector-paginas-abiertas-diseno.md §8b
-- (rama claude/lector-abierto, 927328de), sin cambios. El lector NO esta encendido: nada llama a esto todavia.

-- 1. El indice por numero (la version anterior fallaba con 2 filas cuyo source_id termina en un hash numerico largo).
create index if not exists idx_scraped_numero_fuente
  on public.scraped_properties (type, ((substring(source_id from '(?:^toctoc:|/)([0-9]{1,18})$'))::bigint))
  where source = 'toctoc' and source_id ~ '(?:^toctoc:|/)[0-9]{1,18}$';

-- 2. La busqueda por numero (repite la expresion del indice)
create or replace function public.lector_filas_por_numero(p_type text, p_numeros bigint[])
returns table (
  id uuid, numero bigint, source_id text, type text, condicion text, comuna text, precio numeric, moneda text,
  superficie_m2 numeric, dormitorios integer, banos integer, lat numeric, lng numeric,
  is_active boolean, scraped_at timestamp
)
language plpgsql stable
set search_path = public, pg_temp
set plan_cache_mode = force_custom_plan
as $$
#variable_conflict use_column
begin
  return query
  select sp.id, (substring(sp.source_id from '(?:^toctoc:|/)([0-9]{1,18})$'))::bigint, sp.source_id, sp.type, sp.condicion,
         sp.comuna, sp.precio, sp.moneda, sp.superficie_m2, sp.dormitorios, sp.banos, sp.lat, sp.lng, sp.is_active,
         sp.scraped_at
    from scraped_properties sp
   where sp.source = 'toctoc'
     and sp.source_id ~ '(?:^toctoc:|/)[0-9]{1,18}$'
     and sp.type = p_type
     and (substring(sp.source_id from '(?:^toctoc:|/)([0-9]{1,18})$'))::bigint = any(p_numeros);
end $$;
revoke execute on function public.lector_filas_por_numero(text, bigint[]) from public, anon, authenticated;

-- 3. El historial de lecturas: una fila por aviso y por dia en que se vio, con el precio tal como viene en el listado.
create table if not exists public.lectura_historial (
  op            text     not null check (op in ('venta','arriendo')),
  numero        bigint   not null,
  dia           date     not null,
  visto_at      timestamptz not null,
  precio_uf     numeric(12,2),
  precio_pesos  bigint,
  superficie_m2 numeric(8,2),
  ruta          text     not null,
  primary key (op, numero, dia)
);
alter table public.lectura_historial enable row level security;
revoke all on public.lectura_historial from anon, authenticated;

create or replace function public.lector_historial(p jsonb)
returns integer language plpgsql
set search_path = public, pg_temp
as $$
declare n integer;
begin
  insert into lectura_historial (op, numero, dia, visto_at, precio_uf, precio_pesos, superficie_m2, ruta)
  select x->>'op', (x->>'numero')::bigint, ((x->>'visto_at')::timestamptz at time zone 'America/Santiago')::date,
         (x->>'visto_at')::timestamptz, (x->>'precio_uf')::numeric, (x->>'precio_pesos')::bigint,
         (x->>'superficie_m2')::numeric, x->>'ruta'
    from jsonb_array_elements(p) x
  on conflict (op, numero, dia) do update
     set visto_at = excluded.visto_at, precio_uf = excluded.precio_uf, precio_pesos = excluded.precio_pesos,
         superficie_m2 = excluded.superficie_m2, ruta = excluded.ruta;
  get diagnostics n = row_count;
  delete from lectura_historial where dia < (now() at time zone 'America/Santiago')::date - interval '24 months';
  return n;
end $$;
revoke execute on function public.lector_historial(jsonb) from public, anon, authenticated;

-- 4. La marca de precio aproximado
alter table public.scraped_properties
  add column if not exists precio_aproximado boolean not null default false;
comment on column public.scraped_properties.precio_aproximado is
  'true = el precio salio del listado (el «$» o la UF x la UF del dia), no de la ficha. Lo pone el lector por paginas abiertas en los arriendos nuevos (13-dic-2026).';
