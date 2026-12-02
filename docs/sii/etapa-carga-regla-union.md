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


---

# Segunda vuelta (02-dic-2026): la carga hecha, el cron construido y Santiago diagnosticado

## A · La carga (verificado)

Claude aplicó `20261207_sii_tablas.sql`. Antes de cargar lo verifiqué en el catálogo: las cuatro tablas con RLS, sin políticas, sin lectura de `anon`, y `config.sii_activo = 'false'`.

**La corrida:** de 00:50 a 01:08 UTC, dentro de la ventana. Hubo dos tropiezos y los dos se retomaron sin duplicar:
- **un corte de conexión** a los 366.000 deptos (`ConnectionResetError`, que el cargador no reintentaba). Ahora reintenta cortes y tiempos agotados hasta 5 veces;
- **un desborde numérico** en las ventas: 8 valores derivados (`uf_m2` y `ratio_avaluo`) de 5 ventas, todas `alto_absoluto`, pasaban el máximo de su columna. El cargador los deja nulos; la venta, su monto y su motivo se cargan igual. No hizo falta cambiar el SQL.

**Conteos en la base contra mis cifras: iguales en todo.**

| Tabla | En la base | Esperado |
|---|---:|---:|
| `sii_edificios` | 19.980 (3.634 con punto, 380 con vivienda subsidiada) | igual |
| `sii_deptos` | 1.013.041 | igual |
| `sii_ventas_deptos` | 1.155.061 (827.825 limpias) | igual |
| `aviso_edificio_sii` | 1.596 | igual |

Ventas por motivo en la base: limpia 827.825 · sin_monto 189.329 · simbolico 36.799 · subsidiada 35.828 · pares_bajo 29.189 · cero 12.173 · cuota 10.694 · reventa_rapida 3.634 · fecha 2.269 · pares_alto 2.127 · duplicado 1.655 · alto_absoluto 1.489 · bajo_avaluo 1.061 · superficie 775 · monto_de_escritura 214. Igual a la limpieza, motivo por motivo.

**Tamaño real:** la base pasó de **779 MB a 1.456 MB** (+677 MB): ventas 473 MB, deptos 199 MB, edificios 4,4 MB, unión 0,4 MB. Dentro del rango estimado de 500 a 650 MB, un poco sobre él.

**Consultas típicas** (`EXPLAIN (ANALYZE, BUFFERS)`, en producción):

| Consulta | Filas | Tiempo | Plan |
|---|---:|---:|---|
| Ventas limpias de un edificio (el de Ñuñoa con más ventas) | 929 | **3,7 ms** | índice `sii_ventas_edificio_limpias`, 646 páginas |
| Ventas limpias de una comuna en 24 meses (Ñuñoa) | 10.596 | **13,2 ms** | índice `sii_ventas_comuna_limpias`, 2.671 páginas |

## B · El cron de la regla en paralelo (construido; no escribe hasta que se aplique su SQL)

**Qué se construyó:**
- `src/lib/activo/regla-activo.ts`: el cálculo (motor sin deuda, valor del medio, TIR con g, g de empate, nivel con freno gradual, rebaja solo hasta 15 %), llevado sin cambios de cálculo desde los scripts de los anexos;
- `src/lib/activo/caps-celda.ts`: el cap de cada celda comuna × dormitorios, el mismo del anexo 2, con los usados de los últimos 180 días (solo lectura);
- `src/lib/activo/fila-activo.ts`: la fila de la noche como aviso y candidato, y el radio;
- `src/app/api/cron/activo-avisos/route.ts`: el cron, cada día a las **05:10 UTC** (en `vercel.json` y en la lista de crons vigilados).

**Qué hace el cron:**
- toma los avisos de venta activos con evaluación y sin el cálculo de esta versión (o reevaluados después de él), con 4 en paralelo y 10 minutos de presupuesto;
- escribe **solo sus columnas** de `avisos_evaluados`, por `update`;
- deja **una fila por día** en `activo_comparacion_diaria`: cuántos avisos tienen un nivel distinto al veredicto del mapa (pie 20 %) y de dónde a dónde, para ver si es estable noche a noche;
- **sin el esquema** (antes de que Claude aplique el SQL de abajo) cierra sin trabajo y sin escribir;
- `?dry=1` calcula 5 y no escribe.

**No toca** `fila-evaluada.ts`, `evaluar-aviso.ts` ni `estandar-deptos.ts`, así que convive con `claude/franco-celular` en cualquier orden de merge. Nada cambia en el mapa ni en el informe.

**Verificado:**
- **Control contra el anexo 8**, con los mismos insumos (`40-control-activo.ts`, 300 avisos al azar): **g de empate igual en 300 de 300** (±0,01) y el mismo nivel en los 300.
- **Ensayo en seco**: la cadena completa del cron sobre filas reales, sin escribir (`41-ensayo-activo.ts`, 60 avisos al azar, 48 siguen activos).
  - El g de empate queda a 0,05 punto del anexo 8 en mediana (p90 0,47) y el nivel coincide en 44 de 48. La diferencia es esperable: el cron usa el arriendo guardado por la noche y el cap de hoy; el anexo, el arriendo en memoria y el cap del 07-nov.
  - **Tiempo por aviso en local: mediana 97 ms, p90 578 ms**, con los Ajustar y los nuevos más lentos. El cap de todas las celdas se arma una vez por corrida, en 6,8 s.
- **Tier ACTIVO-AVISOS en el QUICK** (`scripts/eval/golden/activo-avisos-catch-test.ts`). Fija:
  - la fórmula del freno, los niveles, la bisección y la rebaja hasta 15 %;
  - que el cron escriba solo sus columnas y su comparación, nunca en `scraped_properties`, y que sin esquema cierre sin trabajo.

  **Verificado en rojo con 9 mutaciones**, todas rojas, y verde al restaurar:

  | # | Mutación |
  |---|---|
  | 1 | el freno sin la mitad |
  | 2 | el freno con diferencial positivo |
  | 3 | Comprar con `<` en vez de `<=` |
  | 4 | la rebaja hasta 20 % |
  | 5 | el g de empate sin el nulo cuando no se alcanza |
  | 6 | una columna ajena en la fila |
  | 7 | `upsert` en vez de `update` |
  | 8 | sin esquema contado como falla |
  | 9 | una escritura en la librería de la fila |

**Lo que no se verificó:** una corrida real en Vercel, que espera el SQL. Cuando se aplique, la primera noche procesa el relleno de golpe: unos 21.500 avisos, más de lo que cabe en 10 minutos. Va avanzando de a varios miles por noche (supuesto con el tiempo medido: ~4 en paralelo × 600 s ÷ ~0,3-1 s por aviso en Vercel). **Alternativa:** correr el relleno una vez en local con un script como el del ensayo, con escritura.

### El SQL de las columnas, la tabla del freno y la comparación diaria (para que lo revise y lo aplique Claude)

Está en `supabase/migrations/20261208_activo_avisos.sql`. Verificado en el catálogo antes de escribirlo: `avisos_evaluados` tiene RLS sin políticas, así que las columnas nuevas no quedan a la vista de los clientes aunque `anon` tenga permiso de lectura. Las filas del freno las genera `scripts/sii/freno.py` desde el JSON de plusvalía; se vuelve a correr con cada corte del SII.

```sql
-- ─────────────────────────────────────────────────────────────────────────────
-- LA REGLA DEL ACTIVO EN PARALELO (02-dic-2026; aprobada por Fabrizio). PARA QUE LO APLIQUE CLAUDE antes de que el cron escriba;
-- no lo aplica el agente. Cálculo sin mostrar: nada cambia en el mapa ni en el informe. No toca scraped_properties ni
-- scraped_properties_precios.
--
-- · Columnas propias en avisos_evaluados: las escribe SOLO el cron /api/cron/activo-avisos (src/lib/activo/regla-activo.ts ›
--   COLUMNAS_ACTIVO), por update; ningún otro proceso las lee todavía. avisos_evaluados ya tiene RLS sin políticas: las columnas
--   nuevas no quedan a la vista de los clientes.
-- · sii_freno_comuna: el freno gradual por comuna (mitad del diferencial negativo desde 2016 × pares / (pares + 300), tope 1 punto;
--   nunca un diferencial positivo), recalculado con cada corte del SII por scripts/sii/freno.py. Las filas de abajo son las del
--   corte del 30-10-2026. Sin filas, el freno es 0 (para apagar lo del SII: delete ... where origen = 'sii').
-- · activo_comparacion_diaria: una fila por día con cuántos avisos tienen un nivel distinto al veredicto del mapa (pie 20 %), para
--   ver si la regla es estable noche a noche.
-- Mientras esto no esté aplicado, el cron cierra sin trabajo y sin escribir.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.avisos_evaluados
  add column if not exists g_empate numeric(6,2),            -- % real anual que deja la TIR sin deuda a 10 años en tasa + 0,5
  add column if not exists tir_sin_deuda_g1 numeric(6,2),    -- la TIR sin deuda con g 1 % (control)
  add column if not exists valor_medio_uf numeric(12,0),     -- el valor del medio (precio, ingreso, radio)
  add column if not exists valor_medio_testigo text,         -- 'precio' | 'ingreso' | 'radio' | 'menor: …' | 'sin valor'
  add column if not exists g_pesimista numeric(5,2),         -- 1 % + freno de la comuna al calcular
  add column if not exists g_normal numeric(5,2),            -- 3 % + freno
  add column if not exists nivel_activo text check (nivel_activo in ('Comprar', 'Ajustar', 'No conviene')),
  add column if not exists rebaja_comprar_pct numeric(5,1),  -- solo Ajustar con rebaja ≤ 15 % (el precio objetivo); null si no
  add column if not exists rebaja_sobre_15 boolean,          -- Ajustar cuya rebaja pasa de 15 % (sin precio objetivo)
  add column if not exists activo_version text,              -- versión de la regla ('activo-2026-12-02')
  add column if not exists activo_at timestamptz;

create table if not exists public.sii_freno_comuna (
  comuna text primary key,                                   -- como la escriben los avisos; «Santiago» junta 13101, 13134 y 13135
  origen text not null default 'sii' check (origen in ('sii')),
  corte date not null,
  pares_desde_2016 int not null,
  diferencial_pct numeric(6,2) not null,                     -- mediana de la comuna − la de la RM, reventa a 5 años desde 2016
  freno_pct numeric(5,2) not null check (freno_pct <= 0 and freno_pct >= -1),
  calculado_at timestamptz not null default now()
);

create table if not exists public.activo_comparacion_diaria (
  fecha date primary key,
  version text not null,
  avisos int not null,                                       -- avisos de venta activos con nivel calculado
  cambian int not null,                                      -- con un nivel distinto al veredicto del mapa (pie 20 %)
  por_nivel jsonb not null,                                  -- {'usado|Comprar': n, …}
  transiciones jsonb not null,                               -- {'Comprar → Ajustar': n, …} (mapa → regla)
  calculado_at timestamptz not null default now()
);

alter table public.sii_freno_comuna enable row level security;
alter table public.activo_comparacion_diaria enable row level security;
revoke all on public.sii_freno_comuna, public.activo_comparacion_diaria from anon, authenticated;

-- El freno del corte del 30-10-2026 (scripts/sii/freno.py).
insert into public.sii_freno_comuna (comuna, origen, corte, pares_desde_2016, diferencial_pct, freno_pct) values
  ('Las Condes', 'sii', '2026-10-30', 914, 0.02, 0.00),
  ('Providencia', 'sii', '2026-10-30', 521, 0.13, 0.00),
  ('Ñuñoa', 'sii', '2026-10-30', 476, 0.51, 0.00),
  ('Vitacura', 'sii', '2026-10-30', 296, 0.04, 0.00),
  ('La Florida', 'sii', '2026-10-30', 223, 0.56, 0.00),
  ('San Miguel', 'sii', '2026-10-30', 153, 0.17, 0.00),
  ('Lo Barnechea', 'sii', '2026-10-30', 152, -0.29, -0.05),
  ('Macul', 'sii', '2026-10-30', 111, -1.09, -0.15),
  ('Maipú', 'sii', '2026-10-30', 153, 0.96, 0.00),
  ('Recoleta', 'sii', '2026-10-30', 96, -1.35, -0.16),
  ('Puente Alto', 'sii', '2026-10-30', 137, 2.98, 0.00),
  ('Quilicura', 'sii', '2026-10-30', 128, 3.13, 0.00),
  ('Estación Central', 'sii', '2026-10-30', 115, -1.98, -0.27),
  ('San Bernardo', 'sii', '2026-10-30', 91, 4.80, 0.00),
  ('Independencia', 'sii', '2026-10-30', 99, -2.44, -0.30),
  ('Huechuraba', 'sii', '2026-10-30', 59, 0.27, 0.00),
  ('Quinta Normal', 'sii', '2026-10-30', 67, 0.94, 0.00),
  ('Peñalolén', 'sii', '2026-10-30', 41, 1.68, 0.00),
  ('La Reina', 'sii', '2026-10-30', 22, -0.01, -0.00),
  ('La Cisterna', 'sii', '2026-10-30', 47, -0.11, -0.01),
  ('Pudahuel', 'sii', '2026-10-30', 54, 1.25, 0.00),
  ('Conchalí', 'sii', '2026-10-30', 33, -1.20, -0.06),
  ('Lo Prado', 'sii', '2026-10-30', 44, 0.81, 0.00),
  ('Cerrillos', 'sii', '2026-10-30', 49, 0.70, 0.00),
  ('Renca', 'sii', '2026-10-30', 48, 0.82, 0.00),
  ('Colina', 'sii', '2026-10-30', 67, 5.87, 0.00),
  ('El Bosque', 'sii', '2026-10-30', 55, 4.82, 0.00),
  ('Lo Espejo', 'sii', '2026-10-30', 46, 2.26, 0.00),
  ('La Pintana', 'sii', '2026-10-30', 34, 3.52, 0.00),
  ('San Joaquín', 'sii', '2026-10-30', 23, -0.48, -0.02),
  ('Peñaflor', 'sii', '2026-10-30', 22, 1.41, 0.00),
  ('Pedro Aguirre Cerda', 'sii', '2026-10-30', 14, 4.92, 0.00),
  ('La Granja', 'sii', '2026-10-30', 12, -0.43, -0.01),
  ('Cerro Navia', 'sii', '2026-10-30', 12, 2.06, 0.00),
  ('Melipilla', 'sii', '2026-10-30', 14, 1.19, 0.00),
  ('San Ramón', 'sii', '2026-10-30', 9, 1.65, 0.00),
  ('Talagante', 'sii', '2026-10-30', 6, 4.99, 0.00),
  ('Paine', 'sii', '2026-10-30', 7, 5.81, 0.00),
  ('El Monte', 'sii', '2026-10-30', 6, 1.59, 0.00),
  ('Lampa', 'sii', '2026-10-30', 3, -2.88, -0.01),
  ('Santiago', 'sii', '2026-10-30', 1031, -1.57, -0.61)
on conflict (comuna) do update set corte = excluded.corte, pares_desde_2016 = excluded.pares_desde_2016,
  diferencial_pct = excluded.diferencial_pct, freno_pct = excluded.freno_pct, calculado_at = now();
```

## C · La unión en Santiago, sin gastar llamadas

### 1 · 30 fallas revisadas a mano (verificado)

Cada aviso al lado de su edificio del catastro: el título del aviso (la calle que nombra), el año de la ficha, la superficie, el edificio donde cae el pin (dirección, año, deptos, rango de superficie), y el edificio más cercano que sí tiene el año de la ficha.

| Causa | Casos | Cómo se ve |
|---|---:|---|
| **Año mal publicado** | **21** | El título nombra la calle del edificio del pin (Santa Victoria 387, San Diego 1473, Libertad, Arturo Prat 318, Av. España 397, Mario Kreutzberger 1520), la superficie calza, y la ficha dice otro año. Tres patrones: **la tabla de años comparte el año entre los avisos con el mismo pin**, así que un error se repite en todo el edificio (San Ignacio 633: catastro 2010, ficha 2018 en dos avisos; Av. M. A. Matta 52: 2014 contra 2008); **la ficha publica la remodelación** («depto remodelado», 1999 contra 2009); y **edificios de 2007-2016 publicados con años posteriores** (San Pablo 1457: catastro 2014, tres avisos con 2020) |
| **Pin mal puesto** | **7** | El título dice «Fray Camilo Henríquez» y el pin cae en Portugal 442, con el edificio de Fray Camilo Henríquez (del año de la ficha) a 88 m. El pin cae en una casona de 1953 con deptos de 87 a 288 m² y el aviso es de 40 m², con el edificio que calza a 78 m. «Eyzaguirre» con el pin en el edificio de enfrente, a 97 m |
| Sin determinar | 2 | Títulos genéricos y ningún edificio cercano que resuelva |

**Con esto, el acierto real de la unión por pin en Santiago es mucho mejor que el 64,7 % medido.** Si 21 de cada 30 fallas son del año y no del pin, la unión acierta en torno al **89 %** (64,7 % + 35,3 % × 21/30; supuesto que extrapola la muestra). **El año de la ficha no sirve como verdad en Santiago:** en esta muestra está mal en alrededor de una de cada cuatro fichas con año.

### 2 · Una unión que no dependa solo del pin (verificado)

Dentro de 150 m, el edificio cuya superficie (p10-p90 del edificio, ±15 %) y año (±2 si el aviso trae año de ficha; edificio de 2022 o después si es nuevo) calcen con el aviso; se acepta solo si hay un único candidato.

| | Ñuñoa | Santiago |
|---|---:|---:|
| Unidos por la alternativa | 518 de 3.468 (14,9 %) | 1.224 de 8.142 (15,0 %) |
| Sin candidato / con varios | 612 / 2.338 | 1.721 / 5.197 |
| Avisos con 25 años supuestos unidos | 116 de 1.948 (6,0 %) | 316 de 3.918 (8,1 %) |
| **Acierto eligiendo solo por superficie** (único candidato a 150 m, contra el año de la ficha) | 4 de 6 | **95 de 144 (66,0 %)** |
| Unión por pin (35 m), mismo control | 36 de 39 | 354 de 547 (64,7 %) |

**La alternativa no mejora a la del pin:** une un tercio de lo que une el pin y, eligiendo por superficie, acierta lo mismo contra un año que en Santiago está mal en una de cada cuatro fichas. La superficie no distingue edificios del centro, donde casi todos tienen deptos de 25 a 50 m². **Recomendación:** quedarse con la unión por pin y, donde haya año de ficha que no calce, no corregir el edificio sino desconfiar del año de la ficha.

### 3 · Pines lejos de cualquier edificio de deptos (verificado)

| | Ñuñoa | Santiago |
|---|---:|---:|
| Pines a más de 50 m de cualquier edificio de deptos con punto | 859 de 3.468 (24,8 %) | **1.675 de 8.142 (20,6 %)** |
| Usados / nuevos | 460 / 399 | 1.129 / 546 |
| A más de 100 m | 354 | 584 |
| Edificios de la comuna sin punto (cota: el edificio podría estar ahí) | 478 de 2.150 | 104 de 2.066 |

- **En Santiago, con el 95 % de los edificios de deptos geocodificados, uno de cada cinco pines cae a más de 50 m de cualquiera de ellos** (17,5 % de los usados). Son pines corridos o proyectos que todavía no están en el catastro (546 son nuevos).
- **Para los comparables por radio:** el radio más chico es de 500 m, así que un pin corrido 50 a 100 m cambia poco la muestra. Los 584 de Santiago a más de 100 m sí pueden meter o sacar comparables del borde.
- En Ñuñoa el 24,8 % es una cota alta: 478 edificios no tienen punto, y el pin puede estar sobre uno de ellos.

## Verificado y supuesto (esta vuelta)

**Verificado:**
- la carga y sus conteos, el tamaño y los tiempos de consulta;
- el control 300/300 y el ensayo en seco;
- las 9 mutaciones del tier;
- las 30 fallas revisadas, la unión alternativa y los pines lejanos.

**Supuesto:**
- el 89 % de acierto real del pin en Santiago (extrapola la muestra de 30);
- el tiempo del cron en Vercel;
- cuántas noches tarda el relleno.

**Pendiente:** que Claude aplique `20261208_activo_avisos.sql`. Hasta entonces el cron cierra sin trabajo.


# Tercera vuelta (02-dic-2026): el cron en producción, el relleno y el año de Santiago

## 1 · El merge y el cron en producción (verificado)

- `claude/sii-fase0-parte2` llegó a master en `2e9fff2b` (fast-forward desde `99422d1d`, solo los commits autorizados). Deploy de producción `dpl_GsgSpyRsMp3A72RfbNkY2HM7GxkM` en READY.
- `vercel crons ls` muestra `/api/cron/activo-avisos` a las `10 5 * * *` (05:10 UTC).
- Corrida en seco en producción (`?dry=1`): respondió bien, 5 avisos en 7,4 s; el aviso de muestra (`00025e7a`) dio la misma rebaja del anexo 9 (3,8 %).
- La vigía lo tiene: el cron está en `CRONS_VIGILADOS` (`src/lib/cron-heartbeat.ts`) del código desplegado, desde el 03-dic a las 05:10 UTC. **No miré el panel de /admin**: pide entrar como admin y no uso la cuenta de Fabrizio.
- Nada se muestra: ni el mapa, ni el informe, ni la conversación leen las columnas nuevas. `sii_activo` sigue en `false`.

## 2 · El relleno inicial (verificado)

Una vez, en local, con la misma cadena del cron (`scripts/analisis/motor-nuevos/42-relleno-activo.ts`), en 8 procesos desde las 12:00 UTC. Escribió solo las 11 columnas del cron en `avisos_evaluados` y la fila del día en `activo_comparacion_diaria`. Dos procesos se cortaron por un `fetch failed` de la red local; les agregué reintentos y los volví a correr enteros (escribir dos veces el mismo aviso deja el mismo valor). Unos 41 minutos los primeros seis y 22 minutos los dos repetidos.

| | Avisos |
|---|---:|
| Avisos de venta activos con evaluación | 21.527 |
| **Con nivel** | **21.290** |
| Sin nivel: sin arriendo guardado en la evaluación de la noche | 237 |
| Sin nivel: error al escribir (sueltos, se reintentan solos la próxima noche) | 2 |

**La fila de `activo_comparacion_diaria` (02-dic-2026):**

```json
{"fecha":"2026-12-02","version":"activo-2026-12-02","avisos":21290,"cambian":5265,
 "por_nivel":{"usado|Comprar":4404,"usado|Ajustar":8742,"usado|No conviene":6593,"nuevo|Comprar":47,"nuevo|Ajustar":418,"nuevo|No conviene":1086},
 "transiciones":{"Comprar → Comprar":3746,"Comprar → Ajustar":962,"Comprar → No conviene":1,
                 "Ajustar → Ajustar":5272,"Ajustar → Comprar":695,"Ajustar → No conviene":671,
                 "No conviene → No conviene":7007,"No conviene → Ajustar":2926,"No conviene → Comprar":10}}
```

(«Cambian» compara con el veredicto de hoy a pie 20 %: 5.265 de 21.290, el 24,7 %.)

### Los totales al lado del anexo 9

| Nivel | Relleno · usados | Anexo 9 (freno gradual) · usados | Relleno · nuevos | Anexo 9 (freno gradual) · nuevos |
|---|---:|---:|---:|---:|
| Comprar | 4.404 | 4.055 | 47 | 105 |
| Ajustar | 8.742 | 8.331 | 418 | 1.093 |
| No conviene | 6.593 | 6.558 | 1.086 | 3.511 |
| **Total** | **19.739** | **18.944** | **1.551** | **4.709** |

**Los usados se parecen; los nuevos son un tercio. La diferencia es casi toda de universo, no de la regla:**

| Universo | Avisos |
|---|---:|
| En los dos | 20.229 |
| Solo hoy (entraron desde el 01-dic) | 1.061 |
| Solo en el anexo 9 | 3.424 (3.226 nuevos, 197 usados) |

- **Los 3.226 nuevos que faltan son las unidades de obra nueva «reactivadas»** que el anexo 7 sumó desde `6-universo-completo.json`: unidades activas que la noche nunca evaluó. No están en `avisos_evaluados` ni en el listado de hoy con ese id, y el cron solo escribe en filas que la noche evaluó. **Es una diferencia de alcance del cron, no un error:** si se quieren esas unidades en la regla, primero tiene que evaluarlas la noche.
- Los 197 usados que faltan se dieron de baja desde el 01-dic, y entraron 1.061.

**En los 20.229 avisos de los dos, la regla da casi lo mismo:**

| | Comprar | Ajustar | No conviene |
|---|---:|---:|---:|
| Usados, nivel del anexo 9 | 3.976 | 8.259 | 6.511 |
| Usados, nivel del relleno | 4.079 | 8.336 | 6.331 |
| Nuevos, nivel del anexo 9 | 22 | 379 | 1.082 |
| Nuevos, nivel del relleno | 41 | 402 | 1.040 |

- **Cambian de nivel 1.207 de 20.229 (6,0 %).** El g de empate se movió poco: mediana 0,06 puntos, p75 0,20, p90 0,50; 12.427 quedan a ±0,1.
- **1.106 de los 1.207 cambian porque el g de empate se movió más de 0,1 punto**, no por el freno ni por los umbrales. Las causas, las mismas del ensayo: el arriendo es el guardado por la noche (el anexo lo calculaba en memoria), los caps de celda y la UF son los de hoy (el anexo usó los del 07-nov) y la noche reevaluó avisos entre el 01 y el 02-dic.
- Hacia dónde: No conviene → Ajustar 449, Ajustar → No conviene 270, Ajustar → Comprar 254, Comprar → Ajustar 175, No conviene → Comprar 51, Comprar → No conviene 8. Sube algo más de lo que baja: Comprar en usados pasa de 3.976 a 4.079 (+2,6 %).

**Conclusión:** la regla escrita por el cron reproduce el anexo 9 en los avisos que tiene. No hay que corregir nada antes de seguir; lo que queda abierto es si la obra nueva no evaluada debe entrar (decisión aparte).

## 3 · Santiago: el año (medición, sin construir y sin llamadas a Google)

### 3.1 · De 30 a todas las fallas

No hay 200: **las fallas de Santiago son 193** (todos los avisos unidos por pin cuyo año de la ficha no calza ±2 con el del catastro). Las clasifiqué con criterios (`scripts/sii/santiago_anio.py clasificar`): la calle del título contra la del edificio del pin, la superficie contra el rango del edificio, el año repetido entre avisos del mismo pin, un edificio cercano con el año de la ficha. Contra las 30 a mano el clasificador coincide en 22: nunca llama «pin» a lo que a mano fue «año», pero deja como «sin determinar» 5 que a mano fueron «año».

| Causa | Fallas | % |
|---|---:|---:|
| Año mal publicado | 99 | 51,3 % |
| Pin mal puesto | 29 | 15,0 % |
| Sin determinar | 65 | 33,7 % |

- **El acierto real de la unión por pin queda entre 82,8 % (todo lo sin determinar es pin) y 94,7 % (todo es año).** Repartiendo lo sin determinar como en las 30 a mano, **≈ 89 %: se confirma.**
- **Los errores del pin crecen con la distancia** (pin mal puesto sobre el total de fallas de cada tramo): ≤ 5 m 2 % de 40, 5-10 m 0 % de 8, 10-15 m 9 % de 34, 15-20 m 12 % de 34, 20-35 m 27 % de 77.

### 3.2 · La regla candidata: usar el año del catastro

Regla: si el pin cae a **U metros o menos** de un edificio del catastro y ese edificio tiene algún depto con la superficie del aviso (±5 %, mínimo ±2 m²), el aviso usa el año del catastro. Solo usados con pin (Santiago 6.237, Ñuñoa 2.259). «Cambia» = el aviso tenía 25 años supuestos o un año de la ficha a más de 2 años del catastro.

| Umbral | Aplica (Santiago / Ñuñoa) | Cambia el año | De supuesto a año del catastro | Ficha distinta corregida |
|---|---:|---:|---:|---:|
| 5 m | 1.872 (1.329 / 543) | 1.603 | 1.241 | 44 |
| **10 m** | **2.396 (1.774 / 622)** | **2.076 (1.474 / 602)** | **1.594** | **61** |
| 15 m | 2.958 | 2.581 | 1.968 | 101 |
| 20 m | 3.548 | 3.101 | 2.374 | 135 |
| 35 m | 4.723 | 4.188 | 3.210 | 183 |

**Cuántos cambian de nivel con la regla (umbral 10 m; `43-anio-catastro.ts`, la regla del activo dos veces por aviso, con la edad de hoy y con la del catastro):**

| | Calculables | Cambian de nivel | % |
|---|---:|---:|---:|
| Santiago | 1.095 | 24 | 2,2 % |
| Ñuñoa | 539 | 19 | 3,5 % |
| **Total** | **1.634** | **43** | **2,6 %** |

(De los 2.076 a los que cambia el año, 1.634 se pudieron calcular: el resto hoy no está activo o no tiene arriendo guardado.) Hacia dónde: No conviene → Ajustar 27, Ajustar → Comprar 8, Ajustar → No conviene 5, Comprar → Ajustar 3. **Mueve el nivel poco porque la regla del activo depende sobre todo del precio contra el valor del medio y del arriendo, no de la edad**; donde más pesa la edad es en el informe y en la proyección con depreciación.

**Propuesta de umbral: 10 m.** Hasta 10 m el pin mal puesto es 1 de 48 fallas; desde 10 m sube a 9-27 %. A 10 m la regla le pone año a 1.594 avisos que hoy van con 25 años supuestos.

### 3.3 · Los 584 pines de Santiago a más de 100 m de cualquier edificio

483 usados y 101 nuevos; distancia mediana 151 m, p90 889 m, máxima 11,4 km. Caen en 316 puntos distintos: **210 avisos comparten 14 puntos con 5 avisos o más.**

| Grupo | Avisos | Distancia mediana | Qué son |
|---|---:|---:|---|
| Pin genérico (punto compartido) | 207 | 142 m | El mismo punto para muchos avisos de calles distintas: el centro de un barrio o de una calle, no el edificio (115 usados) |
| Pin aproximado (100-200 m) | 141 | 133 m | Corridos una o dos cuadras; el título suele nombrar una calle cercana |
| Pin lejano sin explicación | 140 | 531 m | Bordes de la comuna (Metro Ñuble, Franklin) o lugares de otra comuna (Clínica Bupa, Recreo) |
| Edificio sin punto | 58 | 159 m | El título nombra la calle de un edificio del catastro que no tiene punto: el pin puede estar bien |
| Comuna mal puesta | 38 | 545 m | El aviso dice Santiago y el pin cae en otra comuna |

**Propuesta: marcar como «ubicación aproximada»** el pin genérico, la comuna mal puesta y todo lo que esté a más de 200 m: **400 avisos** (210 en puntos compartidos por 5 o más, 223 a más de 200 m; la comuna mal puesta cae casi entera en el segundo). No el grupo «edificio sin punto» ni el de 100-200 m con calle cercana: ahí el pin sirve para el radio de 500 m. Una marca así no se guarda en `scraped_properties`: iría en una tabla propia. **No la propongo todavía como SQL**: primero hay que decidir qué hace la marca (sacar el aviso de los comparables por radio, o solo no usarle el año del catastro).

## Verificado y supuesto (tercera vuelta)

**Verificado:** el merge y el cron registrado; la corrida en seco en producción; el relleno y su fila del día; la comparación aviso por aviso con el anexo 9; las 193 fallas clasificadas; los conteos de la regla por umbral y los cambios de nivel a 10 m; los grupos de pines lejanos.

**Supuesto:** el ≈ 89 % (reparte lo sin determinar como la muestra de 30); que los 2 «error al escribir» fueron sueltos.

**Pendiente:** la primera noche del cron en Vercel (03-dic, 05:10 UTC): cuánto tarda, cuántos procesa y si cierra bien.
