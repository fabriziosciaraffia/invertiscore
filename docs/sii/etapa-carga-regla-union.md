# SII · Carga, regla en paralelo (FASE 0) y una comuna más de unión

Fecha: 02-dic-2026. Uso interno: ningún texto público dice de dónde vienen estos datos. Sin la API de Anthropic.

| Parte | Estado |
|---|---|
| **A. Carga a la base** | **SQL y cargador listos, sin cargar.** Espera que Claude aplique `supabase/migrations/20261207_sii_tablas.sql` |
| **B. Regla en paralelo, FASE 0** | **Hecho:** costo por noche, columnas propuestas (SQL abajo, no aplicado), convivencia con `claude/franco-celular` y los totales con el freno gradual |
| **C. Unión, una comuna más** | **Hecho en Santiago:** las 30 parciales revisadas (28 bien, se aceptan); Santiago **no pasa** la validación del año (64,7 % a ±2). **No se puede extender a la RM todavía** |

---

## A · Carga a la base

### 1. El SQL (para que lo revise y lo aplique Claude)

Está en `supabase/migrations/20261207_sii_tablas.sql`, en la rama. Cambios respecto del punto 9 de la parte 2:
- **Llaves de texto deterministas**, para que la carga se pueda repetir sin duplicar:
  - `sii_edificios.clave` es el rol de bien común o, sin él, la manzana y la dirección;
  - `sii_ventas_deptos.clave` es un sha1 del contenido de la fila más su orden entre filas idénticas.
  Los deptos y las ventas apuntan al edificio por esa clave (antes era un `bigserial`).
- **Los motivos nuevos** en el `check` de `motivo`: `duplicado`, `cuota`, `monto_de_escritura` y `subsidiada`. También `pares_nivel = 'grupo del edificio'`, y las columnas `edificio_mixto` y `motivos_todos`.
- **Edificios:** `vivienda_subsidiada` (alguna primera venta subsidiada) y `geo_regla` (con qué resguardos se aceptó el punto).
- **Deptos:** `material`, `calidad` y `pisos`.
- **Índices** para las dos consultas típicas: ventas limpias de un edificio y de una comuna en un rango de fechas (parciales, `where motivo is null`).

Verificado en el catálogo antes de escribirlo: las cuatro tablas no existen, `config.key` es llave primaria (el `on conflict` del insert calza) y `config.sii_activo` no existe.

```sql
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
```

### 2. El cargador (preparado, sin correr contra la base)

`scripts/sii/cargar.py`:
- **`preparar`** arma las filas desde los archivos locales y las deja en el scratchpad, fuera del repo.
- **`cargar`** sube por tandas de 2.000 con upsert por la llave (`Prefer: resolution=merge-duplicates`). Guarda el avance tras cada tanda: si se corta, retoma donde quedó; si se repite, no duplica.

**Resguardos:**
- no corre sin `--sql-aplicado`, ni si alguna de las cuatro tablas no responde;
- no corre entre las 02:00 y las 11:59 UTC (los crons pesados de la noche, 23:00 a 08:59 en Chile), ni los lunes antes de las 13:30 UTC (el semanal); si la franja empieza en medio de la carga, se detiene y retoma después;
- solo escribe en las cuatro tablas del SII;
- las credenciales se leen al ejecutar.

**La preparación cuadra con las cifras de la limpieza** (verificado):

| Tabla | Filas | JSON |
|---|---:|---:|
| `sii_edificios` | 19.980 (3.634 con punto: 1.672 de Ñuñoa y 1.962 de Santiago; 380 con vivienda subsidiada) | 8,5 MB |
| `sii_deptos` | 1.013.041 | 322 MB |
| `sii_ventas_deptos` | 1.155.061 | 704 MB |
| `aviso_edificio_sii` | 1.596 (solo Ñuñoa; la unión de Santiago no pasa la validación, ver C) | 0,3 MB |

Ventas por motivo: limpia 827.825 · sin_monto 189.329 · simbolico 36.799 · subsidiada 35.828 · pares_bajo 29.189 · cero 12.173 · cuota 10.694 · reventa_rapida 3.634 · fecha 2.269 · pares_alto 2.127 · duplicado 1.655 · alto_absoluto 1.489 · bajo_avaluo 1.061 · superficie 775 · monto_de_escritura 214.

**Tamaño esperado en la base** (supuesto, se mide después de cargar): 500 a 650 MB con índices, sobre los 779 MB de hoy.

**Tiempo esperado:** ~1.090 tandas, unos 15 a 25 minutos.

### 3. Después de cargar
Pendiente: conteos por tabla y por motivo contra estas cifras, el tamaño real de la base y el tiempo de las consultas típicas (`EXPLAIN (ANALYZE, BUFFERS)`: ventas limpias de un edificio; de una comuna en 24 meses).

### 4. La unión
Se carga la de Ñuñoa (1.596 avisos, con su distancia y la regla `cercano_35m_sin_ambiguedad_2anios`). Nada escribe en `scraped_properties` ni en `scraped_properties_precios`.

---

## B · La regla en paralelo: FASE 0, sin construir

### La regla
- **g de empate por depto:** el crecimiento real anual que deja la TIR sin deuda a 10 años en la tasa del mapa + 0,5 (C2 margen 0,5).
- **Niveles:** Comprar si el g de empate es menor o igual al pesimista (1 % + freno); Ajustar hasta el normal (3 % + freno); No conviene sobre el normal.
- **Freno gradual:** mitad del diferencial negativo desde 2016 × pares / (pares + 300), con tope de 1 punto; nunca un diferencial positivo. Se recalcula con cada corte del SII.
- **Precio objetivo de un Ajustar:** solo si la rebaja que lo lleva a Comprar es de 15 % o menos.

### Totales con el freno gradual (verificado, mismo universo y g de empate del anexo 8)

| Regla | Comprar: usados · nuevos (proyectos) | Ajustar | No conviene | Comprar que se pagan solos | Pierden Comprar (Santiago) |
|---|---|---|---|---|---|
| **Freno gradual** | **4.055 · 105 (39)** | **8.331 · 1.093 (223)** | **6.558 · 3.511 (412)** | 3.267 (78,5 %) | 935 (698) |
| Freno a la mitad con corte de 300 (anexo 9) | 4.093 · 106 (40) | 8.266 · 1.100 (224) | 6.585 · 3.503 (413) | 3.249 (77,4 %) | 942 (822) |

**El freno gradual de cada comuna** (puntos que se suman al 1 % y al 3 %):

| Fila del JSON | Pares desde 2016 | Diferencial | Freno gradual |
|---|---:|---:|---:|
| Santiago (las tres) | 1.031 | −1,57 | −0,61 |
| Santiago Centro (13101) | 704 | −1,59 | −0,56 |
| Santiago Sur | 191 | −1,64 | −0,32 |
| Independencia | 99 | −2,44 | −0,30 |
| Estación Central | 115 | −1,98 | −0,27 |
| Santiago Oeste | 136 | −1,40 | −0,22 |
| Recoleta | 96 | −1,35 | −0,16 |
| Macul | 111 | −1,09 | −0,15 |
| Conchalí | 33 | −1,20 | −0,06 |
| Lo Barnechea | 152 | −0,29 | −0,05 |
| San Joaquín, Lampa, La Granja, La Cisterna | 3 a 47 | | −0,01 a −0,02 |

- **Cambian de nivel 576 avisos** frente al anexo 9.
  - **Santiago se suaviza:** 154 pasan de No conviene a Ajustar y 124 de Ajustar a Comprar.
  - **Estación Central, Independencia, Macul y Recoleta ahora tienen freno:** 90 + 55 + 13 + 2 pasan de Comprar a Ajustar, y 66 + 42 + 18 + 7 de Ajustar a No conviene.
- **Precio objetivo (rebaja ≤ 15 %):** de los 9.366 Ajustar del anexo 9, **6.939 (74,1 %)** tendrían precio objetivo (6.244 de 8.266 usados y 695 de 1.100 nuevos). Las rebajas se midieron con el freno a la mitad; con el freno gradual cambian solo en las comunas donde cambió el pesimista.

### Cómo calcularlo cada noche (propuesta; las cifras de tiempo, medidas en local)

**Lo que pide por aviso:**
1. **Una corrida del motor sin deuda** (pie 100 %). La noche ya corre el motor con pie 20 y 30 % y sondas: es una sonda más (`sondaConPatch` con `piePct: 100`).
2. **El valor del medio** (precio, ingreso y radio).
3. **El g de empate por bisección:** unas 20 TIR, cada una con `calcProjections` + `calcExitScenario`, sin base ni red.
   - **Medido en el anexo 8:** 23.653 avisos en ~10 minutos con 8 procesos = **~0,2 s por aviso en local**. En Vercel, ~3 veces más (lo medido en el prechequeo del semanal): **~0,6 s**.
4. **La rebaja, solo para los Ajustar y solo hasta 15 %:** una corrida con −15 %; si llega a Comprar, bisección de 6 pasos en [0, 15 %] (precisión 0,23 punto).
   - **7 corridas como mucho y 1 si no alcanza;** en promedio ~5,4, porque el 74 % alcanza.
   - **Medido en el anexo 9** con 10 corridas: 1,5 s por Ajustar en local. Con ≤ 7, **~1 s local, ~3 s en Vercel**.

**El costo de una noche** (supuesto con esas cifras): la tanda diaria es de unos cientos de avisos (la nota del cron). Para 400 avisos, con 4 en paralelo:
- g de empate: 400 × 0,6 s / 4 = **~1 minuto**;
- rebaja de unos 160 Ajustar: 160 × 3 s / 4 = **~2 minutos**.

**El relleno inicial** (los ~23.600 de hoy) se hace una vez en local, con un script como los del anexo: ~10 min el g de empate y ~20 min la rebaja, con 8 procesos.

**El freno no exige volver a correr el motor:** el g de empate no depende de él. Cuando entra un corte nuevo del SII:
- se recalcula la tabla del freno;
- el nivel se recalcula en SQL desde `g_empate`;
- solo hay que rehacer la rebaja de los Ajustar de las comunas cuyo pesimista cambió.

**Dónde va: un cron aparte, no dentro de la evaluación de hoy.**
- **Propuesta:** `/api/cron/activo-avisos`, a las 05:10 UTC (después de `evaluar-avisos` de las 04:20 y antes de la obra nueva de las 06:30), con su propio presupuesto.
  - Lee las filas de `avisos_evaluados` sin `activo_version`, con otra versión, o con el precio cambiado después de `activo_at`.
  - Escribe solo las columnas nuevas.
- **Por qué aparte:** `claude/franco-celular` (13 commits, sin master) no toca `evaluar-aviso.ts`. Toca **`fila-evaluada.ts`** (la línea que arma la fila completa de la noche) y `estandar-deptos.ts`, y agrega columnas a `avisos_evaluados` (`20261201190958_avisos_pie_15_10.sql`). Meter el g de empate en esa misma línea chocaría con ella. Un cron aparte no toca ninguno de esos archivos y su migración agrega columnas distintas, así que conviven en cualquier orden de merge.
  - La alternativa, sumarlo a `filaEvaluadaCompleta`, solo después de que `franco-celular` llegue a master, con una línea más en el mismo `return`.
- **Lo que falta para construirlo** (no es parte de esta FASE 0):
  - pasar `valorBase`, `tirConGastos` y `proyeccionConG` de `scripts/analisis/` a `src/lib/` como funciones puras;
  - llevar los **caps de celda** del anexo 2 (hoy en un archivo local de `out/`) a un archivo generado o a una tabla;
  - resolver el **valor del radio de los nuevos**, que hoy sale de un archivo del anexo 1 o de una consulta por aviso;
  - recordar que los nuevos siguen con el precio de lista de septiembre (anexo 7).

### Columnas nuevas (SQL propuesto, NO aplicado)

```sql
-- REGLA DEL ACTIVO EN PARALELO (propuesta FASE 0, 02-dic-2026; no aplicada). Cálculo sin mostrar: nada cambia en el mapa.
alter table public.avisos_evaluados
  add column if not exists g_empate numeric(6,2),            -- % real anual que deja la TIR sin deuda en tasa + 0,5
  add column if not exists tir_sin_deuda_g1 numeric(6,2),    -- TIR sin deuda a 10 años con g 1 % (control)
  add column if not exists valor_medio_uf numeric(12,0),
  add column if not exists valor_medio_testigo text,         -- 'precio' | 'ingreso' | 'radio' | 'menor: …'
  add column if not exists g_pesimista numeric(5,2),         -- 1 % + freno de la comuna al calcular
  add column if not exists g_normal numeric(5,2),            -- 3 % + freno
  add column if not exists nivel_activo text check (nivel_activo in ('Comprar', 'Ajustar', 'No conviene')),
  add column if not exists rebaja_comprar_pct numeric(5,1),  -- solo Ajustar con rebaja ≤ 15 %; null si no
  add column if not exists rebaja_sobre_15 boolean,          -- Ajustar cuya rebaja pasa de 15 % (sin precio objetivo)
  add column if not exists activo_version text,              -- versión de la regla y del freno
  add column if not exists activo_at timestamptz;

-- El freno por comuna, recalculado con cada corte del SII (la fila «Santiago» junta 13101, 13134 y 13135).
create table if not exists public.sii_freno_comuna (
  comuna text primary key,                                   -- como la escriben los avisos
  origen text not null default 'sii' check (origen in ('sii')),
  corte date not null,
  pares_desde_2016 int not null,
  diferencial_pct numeric(6,2) not null,                     -- mediana de la comuna − la de la RM, reventa a 5 años desde 2016
  freno_pct numeric(5,2) not null check (freno_pct <= 0 and freno_pct >= -1),
  calculado_at timestamptz not null default now()
);
alter table public.sii_freno_comuna enable row level security;
revoke all on public.sii_freno_comuna from anon, authenticated;
```

---

## C · La unión, una comuna más

### Las 190 parciales de Ñuñoa: revisión a mano de 30 (verificado)
- **28 de 30 están bien** (semilla 20261202). Por ejemplo, «J D CANAS 2951» → «José Domingo Cañas 2951»; «LS 3 ANTONIOS 536» → «Los Tres Antonios 536».
- **Las 2 malas cambian el nombre de la calle:** «EDO CASTILLO V 2436» → «Cinco 2436» y «JE CONCHA 150» → «Fernández Concha 150».
- **Se aceptan con esa regla:** la parcial vale si es a la puerta o en la cuadra, con el número y la comuna correctos.
- *Recomendación, no aplicada:* exigir además que una palabra de 4 letras o más del nombre de la calle aparezca en la respuesta habría sacado la primera mala.

**Ñuñoa con las parciales:**
- edificios con punto: **1.672 de 2.150 (77,8 %)**, antes 74,5 %;
- avisos unidos: **1.596 de 3.468 (46,0 %)**, antes 44,5 %;
- año a ±2: **36 de 39 (92,3 %)**;
- avisos con 25 años supuestos que quedan unidos: 1.060 de 1.948 (54,4 %);
- superficie del aviso / catastro (edificios de una tipología, 131): mediana 1,000;
- descuento en el mismo edificio: usados −14,6 % (922 avisos), nuevos −9,3 % (276).

### Santiago (verificado)
- **La comuna elegida:** la que tiene más avisos con año de ficha sin contar Ñuñoa, con 1.154. Junta 13101, 13134 y 13135, porque los avisos no las separan: 2.066 edificios y 4.325 direcciones.
- **Llamadas:** 4.288 nuevas. El registro total va en **7.575**, bajo el tope de 3.287 + 5.500 = 8.787. Cupo gratis del mes: 10.000.

| | Santiago | Ñuñoa |
|---|---:|---:|
| Direcciones aceptadas | 3.262 de 4.288 (242 parciales) | 2.330 de 3.287 (146 parciales) |
| **Edificios con punto** | **1.962 de 2.066 (95,0 %)** | 1.672 de 2.150 (77,8 %) |
| A la puerta exacta | 92,2 % | 75,3 % |
| **Avisos unidos** | **3.427 de 8.142 (42,1 %)** | 1.596 de 3.468 (46,0 %) |
| Usados unidos | 3.074 de 6.433 | 1.267 de 2.364 |
| Nuevos unidos | 353 de 1.709 | 329 de 1.104 |
| Ambiguos (otro edificio de año distinto a 35 m) | 2.016 | 412 |
| **Año a ±2 (avisos con año de ficha)** | **354 de 547 (64,7 %)** | 36 de 39 (92,3 %) |
| Avisos con 25 años supuestos que quedan unidos | 1.901 de 3.918 (48,5 %) | 1.060 de 1.948 (54,4 %) |
| Superficie aviso / catastro, edificios de una tipología | mediana 1,000 (351) | 1,000 (131) |
| Descuento en el mismo edificio, usados | −16,1 % (2.514 avisos, 456 edificios) | −14,6 % |
| Descuento en el mismo edificio, nuevos | −7,2 % (333, 19 edificios) | −9,3 % |

**Santiago no pasa la validación del año.** El diagnóstico (verificado):
- **No es que la unión elija el edificio equivocado entre varios.** De los 193 que fallan, 183 tenían un solo edificio a 35 m, solo 3 tenían a 35 m otro con el año de la ficha, y en **176 no hay ningún edificio a 60 m con ese año**.
- **No es la distancia:** aun a 5 m o menos el acierto es 79,6 % (196 avisos), contra 100 % en Ñuñoa. Hasta 10 m, 78,9 %; hasta 35 m, 64,7 %.
- **Falla en todas las edades** (48 % en los de antes de 1980, 68 % en los de 2010 en adelante) y para los dos lados: en 117 el catastro es más viejo que la ficha y en 76 más nuevo.
- *Supuesto, sin verificar:* en el centro, la coordenada del aviso a veces no cae sobre su edificio (proyectos que publican con la dirección de la sala de ventas o de la manzana), o la ficha dice el año de otra cosa (la remodelación, otra torre). Hay casos con el aviso a 0 m del punto geocodificado, y aun así el catastro dice 1951 y la ficha 2005.

### ¿Se puede extender a la RM?
**No todavía.**
- Ñuñoa pasa (92 %, pero con 39 casos) y Santiago no (65 %, con 547 casos).
- Antes de la RM hace falta entender Santiago: revisar a mano unos 30 de los que fallan, con la ficha y el catastro lado a lado, para saber si falla la coordenada del aviso o el año de la ficha. Con esa respuesta se decide una regla extra; por ejemplo, unir solo si el año de la ficha, cuando existe, calza con el del edificio.
- **La geocodificación en sí funcionó en las dos comunas** (78 % y 95 % de edificios con punto): lo que no alcanza es la unión con los avisos.

---

## Verificado y supuesto
**Verificado:**
- el SQL contra el catálogo y las cifras de la preparación de la carga;
- los totales con el freno gradual;
- los tiempos de los anexos 8 y 9;
- qué archivos toca `franco-celular`;
- la revisión de las parciales y las cifras de las dos comunas, con el diagnóstico de Santiago.

**Supuesto:**
- el tamaño en la base y el tiempo de carga;
- el factor 3 de Vercel contra local y la tanda de cientos de avisos por noche;
- la causa de la falla de Santiago.

**Pendiente:** la carga y sus mediciones (A.3), apenas se confirme que el SQL está aplicado.
