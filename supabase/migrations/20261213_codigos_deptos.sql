-- 20261213_codigos_deptos.sql · El identificador de deptos (F-48213). Fase 0 aprobada por Fabrizio el 09-dic-2026
-- (docs/franco-operador/identificador-fase0.md, sus seis propuestas). La revisa y la aplica Claude: el agente NO la aplica.
--
-- Solo crea tablas y funciones nuevas. No toca scraped_properties ni avisos_evaluados ni la evaluación nocturna: las LEE.
-- Uso interno, como publicadores: RLS sin políticas y sin grants; solo el service role lee y escribe.
--
-- Decisiones (09-dic-2026):
--   · «F-» más cinco dígitos al azar (10000–99999), sin orden ni datos adentro. Seis dígitos pasado el 80 % de los de cinco.
--   · Fijo y sin reutilizar: un código no se borra ni cambia de número (disparador), y un absorbido sigue respondiendo.
--   · Mismo depto si otro aviso activo de la misma clave (edificio + m² + dormitorios + baños) difiere en precio 3 % o menos.
--   · Un aviso igual dado de baja hace 180 días o menos: es el mismo depto republicado y conserva el código.
--   · Solo los usados que evalúa la noche (avisos_evaluados con condicion = 'usado').
--
-- Medición (11-dic-2026), la carga entera simulada en tablas temporales con estas mismas funciones en pg_temp, sobre los
-- datos de hoy (nada escrito en la base):
--   · 19.812 usados evaluados → 19.485 códigos. 327 avisos quedan en el código de otro aviso activo (278 códigos con más
--     de un aviso: 247 pares, 21 de tres, 7 de cuatro, 1 de cinco y 2 de ocho). Republicados: 0 (en la carga no hay
--     códigos de baja todavía; la regla de los 180 días empieza a contar desde que existe el código).
--   · Todos de cinco dígitos, ningún par de números seguidos. La carga entera tarda ~50 s en una sola llamada.
--   · El disparador bloquea renumerar, borrar, cambiar la clave y deshacer una fusión; aviso_de_codigo resuelve el
--     absorbido a su sobreviviente, marca publicado = false un código sin aviso activo y no devuelve fila si no existe.
-- Plan (regla del 02-nov-2026): asignar_codigos_deptos recorre los avisos de a uno y cada consulta interior va por
--   deptos_codigos_clave / deptos_avisos_codigo y la clave primaria de scraped_properties; force_custom_plan por la regla.

-- ── Tablas ────────────────────────────────────────────────────────────────────────────────────────────────────────────
create table public.deptos_codigos (
  codigo        integer primary key check (codigo between 10000 and 999999),
  creado_at     timestamptz not null default now(),
  -- La clave con que nació (edificio + superficie + dormitorios + baños): para reconocer al mismo depto en otro aviso.
  comuna        text not null,
  lat5          numeric(9,5) not null,
  lng5          numeric(9,5) not null,
  m2            integer not null,
  dormitorios   integer,
  banos         integer,
  -- Si se descubrió que era el mismo depto que otro: el código que sobrevive. Una vez puesto no se cambia.
  fusionado_en  integer references public.deptos_codigos(codigo),
  check (fusionado_en is distinct from codigo)
);
create index deptos_codigos_clave on public.deptos_codigos (comuna, lat5, lng5, m2, dormitorios, banos);

create table public.deptos_avisos (
  aviso_id     uuid primary key,  -- el id de scraped_properties (sin FK: no se toca esa tabla ni se le toma un lock)
  codigo       integer not null references public.deptos_codigos(codigo),
  asignado_at  timestamptz not null default now(),
  motivo       text not null check (motivo in ('nuevo', 'republicado', 'otro_aviso_mismo_depto', 'fusion', 'manual'))
);
create index deptos_avisos_codigo on public.deptos_avisos (codigo);

alter table public.deptos_codigos enable row level security;
alter table public.deptos_avisos enable row level security;
revoke all on public.deptos_codigos from anon, authenticated;
revoke all on public.deptos_avisos from anon, authenticated;

-- ── Un código no se borra, no cambia de número y su fusión no se deshace ───────────────────────────────────────────────
create or replace function public.deptos_codigos_inmutable() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then raise exception 'un código de depto no se borra (F-%)', old.codigo; end if;
  if new.codigo <> old.codigo then raise exception 'un código de depto no cambia de número (F-%)', old.codigo; end if;
  if old.fusionado_en is not null and new.fusionado_en is distinct from old.fusionado_en then
    raise exception 'la fusión del F-% no se deshace ni se mueve', old.codigo;
  end if;
  if new.comuna <> old.comuna or new.lat5 <> old.lat5 or new.lng5 <> old.lng5 or new.m2 <> old.m2
     or new.dormitorios is distinct from old.dormitorios or new.banos is distinct from old.banos then
    raise exception 'la clave con que nació el F-% no cambia', old.codigo;
  end if;
  return new;
end $$;
create trigger deptos_codigos_inmutable before update or delete on public.deptos_codigos
  for each row execute function public.deptos_codigos_inmutable();
-- truncate también borraría: se prohíbe igual.
create or replace function public.deptos_codigos_sin_truncate() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin raise exception 'los códigos de depto no se borran'; end $$;
create trigger deptos_codigos_sin_truncate before truncate on public.deptos_codigos
  for each statement execute function public.deptos_codigos_sin_truncate();

-- ── Un código libre al azar ────────────────────────────────────────────────────────────────────────────────────────────
-- Cinco dígitos hasta que se use el 80 % (72.000 de 90.000), después seis. Nunca vecino (±1) de uno creado en las últimas
-- 24 horas, para que dos deptos que entran juntos no queden con números seguidos.
create or replace function public.nuevo_codigo_depto() returns integer
language plpgsql set search_path = public, pg_temp as $$
declare
  digitos integer := case when (select count(*) from deptos_codigos where codigo < 100000) >= 72000 then 6 else 5 end;
  base integer := case when digitos = 6 then 100000 else 10000 end;
  c integer;
begin
  loop
    c := base + floor(random() * 9 * base)::integer;
    continue when exists (select 1 from deptos_codigos where codigo = c);
    continue when exists (select 1 from deptos_codigos where codigo in (c - 1, c + 1) and creado_at > now() - interval '1 day');
    return c;
  end loop;
end $$;

-- ── La asignación (cada noche, y la primera carga en tandas) ───────────────────────────────────────────────────────────
-- Lee avisos_evaluados y scraped_properties; escribe solo en deptos_codigos y deptos_avisos. Una corrida a la vez.
create or replace function public.asignar_codigos_deptos(limite integer default 1000, ventana_dias integer default 180, tolerancia numeric default 0.03)
returns table (nuevos integer, republicados integer, mismo_depto integer, pendientes integer)
language plpgsql set search_path = public, pg_temp set plan_cache_mode = force_custom_plan as $$
#variable_conflict use_variable
declare
  a record;
  cod integer;
  n_nuevo integer := 0; n_rep integer := 0; n_mismo integer := 0;
begin
  if not pg_try_advisory_xact_lock(hashtext('asignar_codigos_deptos')) then
    nuevos := 0; republicados := 0; mismo_depto := 0; pendientes := null; return next; return;
  end if;
  for a in
    select sp.id, sp.comuna, round(sp.lat, 5) as lat5, round(sp.lng, 5) as lng5, round(sp.superficie_m2)::integer as m2,
           sp.dormitorios, sp.banos, ae.precio_uf
    from avisos_evaluados ae
    join scraped_properties sp on sp.id = ae.aviso_id
    where ae.condicion = 'usado' and sp.is_active and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null and sp.superficie_m2 is not null and sp.comuna is not null
      and ae.precio_uf is not null
      and not exists (select 1 from deptos_avisos da where da.aviso_id = sp.id)
    order by sp.created_at, sp.id
    limit limite
  loop
    -- 1 · El mismo depto en otro aviso activo, con precio parecido (propuesta 1: 3 %). Con el nuevo, el más caro y el más
    --     barato del código no pueden separarse más de 3 %: sin esto se encadenan (UF 2.617 → 2.650 → 2.700 → 2.745 terminaban en
    --     un solo código con 4,9 % de punta a punta; medido el 11-dic-2026, 14 códigos así).
    select dc.codigo into cod
    from deptos_codigos dc
    join deptos_avisos da2 on da2.codigo = dc.codigo
    join scraped_properties s2 on s2.id = da2.aviso_id and s2.is_active
    join avisos_evaluados e2 on e2.aviso_id = s2.id
    where dc.fusionado_en is null and dc.comuna = a.comuna and dc.lat5 = a.lat5 and dc.lng5 = a.lng5 and dc.m2 = a.m2
      and dc.dormitorios is not distinct from a.dormitorios and dc.banos is not distinct from a.banos
    group by dc.codigo, dc.creado_at
    having greatest(max(e2.precio_uf), a.precio_uf) - least(min(e2.precio_uf), a.precio_uf) <= tolerancia * least(min(e2.precio_uf), a.precio_uf)
    order by max(abs(e2.precio_uf - a.precio_uf)), dc.creado_at limit 1;
    if cod is not null then
      insert into deptos_avisos (aviso_id, codigo, motivo) values (a.id, cod, 'otro_aviso_mismo_depto');
      n_mismo := n_mismo + 1; continue;
    end if;
    -- 2 · Republicado (propuesta 2: 180 días): un código de la misma clave sin ningún aviso activo, visto por última vez
    --     dentro de la ventana. Si hay varios, el visto más recientemente.
    select dc.codigo into cod
    from deptos_codigos dc
    join lateral (select max(s4.scraped_at) as visto, bool_or(s4.is_active) as activo
                  from deptos_avisos d4 join scraped_properties s4 on s4.id = d4.aviso_id where d4.codigo = dc.codigo) v on true
    where dc.fusionado_en is null and dc.comuna = a.comuna and dc.lat5 = a.lat5 and dc.lng5 = a.lng5 and dc.m2 = a.m2
      and dc.dormitorios is not distinct from a.dormitorios and dc.banos is not distinct from a.banos
      and v.activo is not true and v.visto >= now() - make_interval(days => ventana_dias)
    order by v.visto desc limit 1;
    if cod is not null then
      insert into deptos_avisos (aviso_id, codigo, motivo) values (a.id, cod, 'republicado');
      n_rep := n_rep + 1; continue;
    end if;
    -- 3 · Depto nuevo: código nuevo.
    cod := nuevo_codigo_depto();
    insert into deptos_codigos (codigo, comuna, lat5, lng5, m2, dormitorios, banos)
      values (cod, a.comuna, a.lat5, a.lng5, a.m2, a.dormitorios, a.banos);
    insert into deptos_avisos (aviso_id, codigo, motivo) values (a.id, cod, 'nuevo');
    n_nuevo := n_nuevo + 1;
  end loop;
  nuevos := n_nuevo; republicados := n_rep; mismo_depto := n_mismo;
  select count(*) into pendientes
  from avisos_evaluados ae join scraped_properties sp on sp.id = ae.aviso_id
  where ae.condicion = 'usado' and sp.is_active and sp.lat is not null and sp.superficie_m2 is not null
    and not exists (select 1 from deptos_avisos da where da.aviso_id = sp.id);
  return next;
end $$;

-- ── Fusionar: se descubrió que dos códigos eran el mismo depto (propuesta 4) ───────────────────────────────────────────
-- Sobrevive el que se indica (normalmente el más antiguo); el absorbido queda apuntando a él y sigue respondiendo.
create or replace function public.fusionar_codigos_deptos(absorbido integer, sobreviviente integer) returns void
language plpgsql set search_path = public, pg_temp as $$
#variable_conflict use_variable
begin
  if absorbido = sobreviviente then raise exception 'un código no se fusiona consigo mismo'; end if;
  if exists (select 1 from deptos_codigos where codigo = sobreviviente and fusionado_en is not null) then
    raise exception 'el F-% ya fue absorbido: fusiona con su destino', sobreviviente;
  end if;
  update deptos_codigos set fusionado_en = sobreviviente where codigo = absorbido and fusionado_en is null;
  if not found then raise exception 'el F-% no existe o ya estaba fusionado', absorbido; end if;
  -- Los avisos del absorbido pasan al sobreviviente. Si otro código ya apuntaba al absorbido, sigue apuntándole (el
  -- disparador no deja mover una fusión): aviso_de_codigo sigue la cadena.
  update deptos_avisos set codigo = sobreviviente, motivo = 'fusion' where codigo = absorbido;
end $$;

-- ── Resolver un código: con su fusión, al aviso de hoy (lo usan el chat y las pantallas) ───────────────────────────────
-- Sin fila: el código no existe. publicado = false: el depto ya no tiene aviso evaluado y activo.
create or replace function public.aviso_de_codigo(c integer)
returns table (codigo integer, aviso_id uuid, fusionado_de integer, publicado boolean)
language plpgsql set search_path = public, pg_temp set plan_cache_mode = force_custom_plan as $$
#variable_conflict use_variable
declare destino integer := c; sig integer; vuelta integer := 0;
begin
  if not exists (select 1 from deptos_codigos dc where dc.codigo = c) then return; end if;
  loop
    select dc.fusionado_en into sig from deptos_codigos dc where dc.codigo = destino;
    exit when sig is null or vuelta >= 10;
    destino := sig; vuelta := vuelta + 1;
  end loop;
  return query
    select destino, da.aviso_id, case when destino <> c then c end,
           (sp.is_active and exists (select 1 from avisos_evaluados ae where ae.aviso_id = sp.id))
    from deptos_avisos da join scraped_properties sp on sp.id = da.aviso_id
    where da.codigo = destino
    order by (sp.is_active and exists (select 1 from avisos_evaluados ae where ae.aviso_id = sp.id)) desc, sp.scraped_at desc
    limit 1;
  if not found then
    codigo := destino; aviso_id := null; fusionado_de := case when destino <> c then c end; publicado := false; return next;
  end if;
end $$;

revoke all on function public.asignar_codigos_deptos(integer, integer, numeric) from public, anon, authenticated;
revoke all on function public.nuevo_codigo_depto() from public, anon, authenticated;
revoke all on function public.fusionar_codigos_deptos(integer, integer) from public, anon, authenticated;
revoke all on function public.aviso_de_codigo(integer) from public, anon, authenticated;
revoke all on function public.deptos_codigos_inmutable() from public, anon, authenticated;
revoke all on function public.deptos_codigos_sin_truncate() from public, anon, authenticated;

-- ── La carga inicial ───────────────────────────────────────────────────────────────────────────────────────────────────
-- Se corre aparte, después de aplicar, en tandas hasta que `pendientes` llegue a 0 (cada llamada es una transacción):
--   select * from public.asignar_codigos_deptos(25000);   -- una vez, desde el editor SQL (sin el corte de 8 s de PostgREST)
-- Medido en la simulación: 19.812 avisos en 48 s (~2,4 ms por aviso). Por eso el valor por defecto es 1.000 (≈ 2,5 s): la
-- llamada de cada noche por PostgREST queda lejos de los 8 s de statement_timeout del service role.
