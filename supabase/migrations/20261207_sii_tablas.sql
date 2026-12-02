-- ─────────────────────────────────────────────────────────────────────────────
-- DATOS DEL SII: DEPTOS, EDIFICIOS, VENTAS Y LA UNIÓN CON LOS AVISOS (02-dic-2026; carga aprobada por Fabrizio). PARA QUE LO
-- APLIQUE CLAUDE; no lo aplica el agente. No toca scraped_properties ni scraped_properties_precios.
--
-- Origen: el catastro del semestre (2026-2) y las ventas F2890 por corte (30-10-2026), solo RM y solo deptos. Uso interno: ningún
-- texto público dice de dónde vienen (decisión de Fabrizio). RLS sin políticas y sin grants, como las demás tablas internas: solo el
-- servidor (service role) las lee y escribe. Detalle del método en docs/sii/fase0-parte2.md y fase0-parte3.md.
--
-- Para apagarlo: config.sii_activo = 'false' (nace así). Los lectores no leen estas tablas si está en 'false'; para borrarlo todo,
-- delete ... where origen = 'sii' en las cuatro.
--
-- Llaves deterministas (el cargador, scripts/sii/cargar.py, hace upsert por ellas y se puede repetir sin duplicar):
--   · sii_edificios.clave = '<comuna>|BC<comuna>-<manzana>-<predio>' (el rol de bien común del condominio) o, sin bien común,
--     '<comuna>|M<manzana>|<calle y número>'.
--   · sii_deptos: (semestre, comuna, manzana, predio).
--   · sii_ventas_deptos.clave = sha1 de corte|comuna|manzana|predio|inscripción|escritura|pesos|UF|n (n = orden entre filas
--     idénticas del archivo, que existen).
--
-- Tamaño estimado (medido en memoria al preparar la carga; ver el informe): ~1,01 millones de deptos, ~20 mil edificios,
-- ~1,16 millones de ventas de deptos (todas, con su motivo; ~830 mil limpias). Unos 500 MB con índices.
--
-- Sin funciones: las consultas típicas (ventas limpias de un edificio; de una comuna en 24 meses) van por los índices de abajo.
-- Si después se escribe una función con parámetros sobre estas tablas, sigue la regla del 02-nov-2026 (plpgsql con plan a medida y
-- medición antes de mergear).
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.sii_edificios (
  clave text primary key,
  origen text not null default 'sii' check (origen in ('sii')),
  semestre text not null,                          -- '2026-2'
  comuna_cod int not null,                         -- código SII (13134 y 13135 con su propio código)
  bc_manzana int,                                  -- rol de bien común; null si el edificio no tiene
  bc_predio int,
  manzana int not null,
  dir_edificio text not null,                      -- calle + número, sin la unidad
  anio_construccion smallint,                      -- el año más frecuente entre sus deptos
  anio_min smallint,
  anio_max smallint,
  n_deptos int not null,
  sup_mediana_m2 numeric(7,1),
  vivienda_subsidiada boolean not null default false,  -- alguna primera venta con motivo 'subsidiada'
  lat numeric(9,6),
  lng numeric(9,6),
  geo_origen text check (geo_origen in ('geocoder', 'cartografia', 'manual')),
  geo_precision text check (geo_precision in ('puerta', 'interpolado')),
  geo_regla text,                                  -- p. ej. 'puerta+numero+comuna, sin punto compartido (2026-12-02)'
  geo_at timestamptz,
  cargado_at timestamptz not null default now()
);
create index if not exists sii_edificios_comuna on public.sii_edificios (comuna_cod);

create table if not exists public.sii_deptos (
  origen text not null default 'sii' check (origen in ('sii')),
  semestre text not null,
  comuna_cod int not null,
  manzana int not null,
  predio int not null,
  edificio_clave text references public.sii_edificios (clave) on delete set null,
  direccion text not null,
  sup_m2 numeric(7,1),
  anio smallint,
  material text,
  calidad smallint,
  pisos smallint,
  avaluo_total_clp bigint,
  avaluo_exento_clp bigint,                        -- la exención habitacional general; NO indica DFL-2
  contribucion_semestral_clp bigint,
  cargado_at timestamptz not null default now(),
  primary key (semestre, comuna_cod, manzana, predio)
);
create index if not exists sii_deptos_edificio on public.sii_deptos (edificio_clave);

create table if not exists public.sii_ventas_deptos (
  clave text primary key,
  origen text not null default 'sii' check (origen in ('sii')),
  corte date not null,                             -- 2026-10-30
  comuna_cod int not null,
  manzana int not null,
  predio int not null,
  edificio_clave text references public.sii_edificios (clave) on delete set null,
  fecha_inscripcion date,
  fecha_escritura date,
  monto_pesos bigint,
  monto_uf numeric(14,2),
  uf_equiv numeric(14,2),                          -- monto en UF (directo o pasado desde pesos con la UF del año)
  sup_m2 numeric(7,1),
  uf_m2 numeric(10,2),
  clase text check (clase in ('primera_venta', 'reventa', 'sin_clasificar')),
  con_estac_bodega boolean not null default false,
  monto_incluye_estac_bodega boolean not null default false,
  -- Cómo se decidió (para revisar y cambiar umbrales sin volver a leer el archivo):
  pares_nivel text check (pares_nivel in ('grupo del edificio', 'edificio', 'manzana', 'sin pares')),
  pares_n int,
  pares_mediana_uf_m2 numeric(10,2),
  ratio_pares numeric(10,3),                       -- uf_m2 / mediana de sus pares (±6 meses)
  ratio_avaluo numeric(10,3),                      -- uf_equiv / avalúo vigente en UF
  edificio_mixto boolean not null default false,   -- primeras ventas en dos grupos de precio (vivienda subsidiada mezclada)
  -- null = limpia; si no, el motivo de mayor prioridad (orden de scripts/sii/limpieza.py › MOTIVOS):
  motivo text check (motivo in ('fecha', 'sin_monto', 'cero', 'duplicado', 'cuota', 'monto_de_escritura', 'simbolico',
                                'superficie', 'alto_absoluto', 'pares_bajo', 'pares_alto', 'bajo_avaluo', 'subsidiada',
                                'reventa_rapida')),
  motivos_todos text[] not null default '{}',      -- todas las reglas que la tocan por sí solas
  reglas_version text not null,                    -- '2026-12-01e'
  cargado_at timestamptz not null default now()
);
create index if not exists sii_ventas_rol on public.sii_ventas_deptos (comuna_cod, manzana, predio);
create index if not exists sii_ventas_edificio_limpias on public.sii_ventas_deptos (edificio_clave, fecha_inscripcion) where motivo is null;
create index if not exists sii_ventas_comuna_limpias on public.sii_ventas_deptos (comuna_cod, fecha_inscripcion) where motivo is null;

create table if not exists public.aviso_edificio_sii (
  aviso_id uuid primary key references public.scraped_properties (id) on delete cascade,
  origen text not null default 'sii' check (origen in ('sii')),
  edificio_clave text not null references public.sii_edificios (clave) on delete cascade,
  distancia_m numeric(6,1) not null,
  regla text not null,                             -- 'cercano_35m_sin_ambiguedad_2anios'
  unido_at timestamptz not null default now()
);
create index if not exists aviso_edificio_sii_edificio on public.aviso_edificio_sii (edificio_clave);

alter table public.sii_edificios enable row level security;
alter table public.sii_deptos enable row level security;
alter table public.sii_ventas_deptos enable row level security;
alter table public.aviso_edificio_sii enable row level security;
revoke all on public.sii_edificios, public.sii_deptos, public.sii_ventas_deptos, public.aviso_edificio_sii from anon, authenticated;

insert into public.config (key, value) values ('sii_activo', 'false')
  on conflict (key) do nothing;
