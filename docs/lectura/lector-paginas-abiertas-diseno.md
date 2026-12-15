# Lector por páginas abiertas: diseño (FASE 0)

> 13-dic-2026 · Rama `claude/lector-abierto` · **No está encendido.** Este documento y el simulacro de una noche
> (`scripts/lectura/simulacro-noche.ts`) son la FASE 0: el simulacro lee la base pero no escribe en ella. Deja en disco el
> archivo de lo que escribiría. El encendido lo decide Fabrizio.
> Plazo: lo leído el 8-dic sale del mapa el 29-dic, así que el lector tiene que estar escribiendo a más tardar el 20-dic.

## 1. Qué hace

Cada noche lee una parte de las páginas abiertas de listado (las rutas del sitemap) y, por cada aviso con número que encuentra:

- **Venta ya conocida**: escribe la fecha de lectura (`scraped_at`) y el precio de venta en pesos.
- **Arriendo ya conocido**: escribe solo la fecha. El precio de arriendo nunca.
- **Aviso nuevo** (tiene número y no hay fila con ese número): lo inserta solo si es una venta usada con superficie mayor que
  0 y con un precio que calza.

En siete noches pasa por todas las rutas útiles. Lo que no se vuelve a ver no se marca inactivo: sale del mapa solo, por la
regla de 21 días (`ventana_avisos_desde()`). La única excepción es la baja con las tres condiciones de §6.

## 2. Reglas de lectura (no cambian)

| Regla | Dónde vive |
|---|---|
| Solo rutas del sitemap. El calendario se armó con las rutas del sitemap que aportan avisos | `src/lib/avisos/lector-abierto/calendario.json` |
| `robots.txt` se lee al comienzo de **cada corrida** y se respeta (lo prohibido para `*`). Si no se puede leer, no se lee nada | `leerRobots`, `permitida` |
| Nunca `gw-lista-seo/properties` ni nada detrás del control contra robots | lo vigila el tier LECTOR-ABIERTO §5 |
| Se detiene ante el **primer** control: 403, 429, captcha o desafío. La corrida queda fallida y alerta (C1) | `Control`, `esControl` |
| No cambia IP, proxy ni cabeceras para seguir. **Sin proxy**: ni `PROXY_URL` ni Decodo | tier §5 |
| 8 segundos de pausa entre páginas, de a una | `--pausa 8000` |
| Sin sesión, sin login, sin cookies | tier §5 |
| Sin datos de personas: ni teléfonos, ni correos, ni el nombre de quien publica. Del listado sale solo el tipo (`b_`/`o_`/`r_`) | `publicadorDeUrl` |
| No gasta el cupo de 30 fichas por hora del mapa (no lee fichas) | — |

## 3. Calendario

- **380 rutas útiles**: las que aportaron al menos un aviso con número en la corrida en seco del 12 y 13-dic, contando las
  rutas generales antes que las específicas. Eran ~302 contando solo avisos ya en la base. Ahora se cuentan también los
  nuevos con número, que de otro modo nunca se leerían.
- **7 noches de 54 o 55 rutas**, armadas **por comuna**: todas las rutas de una comuna caen la misma noche, así que la
  baja de §6 compara siempre la misma ruta contra sí misma una semana después. Noche 1: Las Condes y seis comunas chicas; 2:
  Ñuñoa; 3: La Florida y Lo Barnechea; 4: Providencia y Macul; 5: Vitacura y La Cisterna; 6: Independencia y Santiago; 7:
  Estación Central y San Miguel.
- **Duración**: 55 × (8 s + ~2,5 s) ≈ 10 minutos por noche. Lo medido está en §9.
- **Horario propuesto (UTC)**: `*/10 1-2 * * *`, o sea 12 corridas entre las 01:00 y las 02:50 UTC (22:00–23:50 en Chile).
  Cada corrida lee como mucho 6 rutas (≈ 70 s, lejos de los 300 s de la función) y retoma donde quedó la anterior
  (`lectura_rutas.ultima_lectura` de la noche). Termina antes de `evaluar-avisos` (04:20 UTC), que evalúa esa misma madrugada
  lo nuevo y lo que cambió de precio.
- La noche del día se elige por el día de la semana (lunes = 1, …, domingo = 7). Al terminar una noche, el lector anota
  la hora en `config.lectura_avisos_grupos` (`{ "1": ISO, … }`). Con eso, la alerta C5 (un grupo con más de 8 días sin
  leer) ya funciona, porque está en master desde la Parte 2.

### backfill-toctoc y scrape-nuevos: PAUSADOS (13-dic-2026, en master)

- Fuera de `vercel.json` desde el 13-dic (decisión de Fabrizio), con su código y su entrada en `CRONS_PAUSADOS`
  (`cron-heartbeat.ts`); el tier AVISOS §7 exige que sigan fuera y con su código. Los dos fallaban desde el 09-dic con
  «Map: token vacio» (`toctoc.ts:304`): no se abría la sesión con la fuente. Su última corrida buena fue la del 08-dic.
- **Obra nueva (hallazgo, no se toca en este encargo)**: los 7.337 avisos de obra nueva activos con lectura de la semana del
  28-sep son **unidades** (`source_id` con «#»). Su `scraped_at` quedó en la última corrida del pase de unidades con el GraphQL
  viejo, el **01-oct-2026 a las 14:03 UTC**. Desde el commit 2ae0c586 (02-oct-2026), `scrape-unidades-nuevas` ya no hace el
  upsert que ponía `scraped_at`: cruza las unidades disponibles y las marca con `marcar_unidades_vistas`, que escribe
  `seen_pass_id = 'unidades@…'` y **no** `scraped_at` (`scrape-unidades-nuevas/route.ts:237`). Ese pase sigue sano (13-dic:
  128 proyectos sin falla) y 6.535 unidades tienen su marca de la semana del 07-dic. `scrape-nuevos` nunca tocó esas filas:
  refresca solo las filas-proyecto, y las desactiva cuando el proyecto tiene unidades «frescas» (`toctoc-unidades.ts:270`),
  que cuentan como frescas con `scraped_at` de hasta 365 días. Como el mapa y /deptos filtran por `scraped_at`, las unidades
  quedaron fuera desde ~08-oct (con la ventana de 7 días) y siguen fuera con la de 21.

## 4. Identidad

- **Por número**: la cola numérica del `source_id` **después de «/» o de «toctoc:»**, de 1 a 18 dígitos (`RE_NUMERO`), contra
  el `idProperty` del listado. Las unidades de obra nueva (`…/1431141#1203`), los `source_id` viejos con hash (`…/d93ea4d7…`) y
  las filas-proyecto `__max` no tienen número. Medido el 13-dic: 90.767 filas con número, 24.822 sin él, **las 33.384 activas
  usadas con número** y ninguna con «#» y número a la vez. La misma expresión va en el índice (§8).
- **El número 0 no se escribe**: ni como nuevo ni emparejado por coordenada o dirección. Es ~28 % de los ítems: 6.709
  avisos distintos en la corrida en seco.
- **Números repetidos en la base**: 1.501 de los vistos en la semana tienen más de una fila. Es la **re-publicación con otro
  título**: la fuente cambia el slug de la URL, cada slug nuevo creó una fila, y la vieja quedó inactiva (en la base, 5.304
  números de usados con 12.249 filas). **Nunca hay dos activas**: en 2.842 grupos hay una, siempre la más reciente, y en 2.462
  ninguna. Entre números reales (≥ 100.000) hay **0** con dos filas activas del mismo tipo, así que el lector escribe en una sola
  fila y el mapa no muestra dos veces el mismo aviso (no deduplica por número: `explorar_pines` y `deptos_conteo` dan una fila
  por `sp.id`, y `avisos_evaluados` una por fila; no hace falta porque no hay dos activas). Las 510 «colisiones» de activas que
  había con la regla vieja eran etiquetas de unidades de obra nueva (`#1203` de cuatro proyectos distintos): con `RE_NUMERO`
  ya no tienen número. Si alguna vez hubiera dos activas, el lector escribe la fecha en las dos y el precio en las dos.
- **Nuevo**: `source_id = 'toctoc:<idProperty>'`, para que la identidad por número lo encuentre la noche siguiente. La `url` es
  la `urlFicha` del listado, con hash y sin el número.

## 5. Reglas de escritura

| Caso | Escribe | No escribe |
|---|---|---|
| Venta conocida | `scraped_at` = hora de la lectura | superficie, dormitorios, baños, ubicación (se cuentan si difieren) |
| … su precio cambió **en UF** (más de 1 UF contra lo guardado, pasado a UF con la UF de su día) | `precio` = el «$» del listado, en pesos, si el «$» y la «UF» calzan ($30.000–$50.000 por UF) y la UF es plausible (`plausible.ts`) | |
| … solo se movieron los pesos (la UF publicada es la misma) | | el precio (B) |
| … cambio de más de **30 %** | | el precio: va a la lista para revisar (C) |
| … corrige un precio guardado en dólares o en UF como pesos (bajo $5 millones) | el precio, aunque pase el 30 % | |
| Arriendo conocido | `scraped_at` | el precio |
| Nuevo de venta usada | fila completa: `type venta`, `condicion usado`, `moneda CLP`, superficie, dormitorios, baños, coordenadas, comuna, título, url y `publicador_tipo` | |
| Nuevo de arriendo | fila completa con `precio` = el «$» del listado (sin «$», la UF × la UF del día) y **`precio_aproximado = true`** | |
| Nuevo sin superficie, sin coordenadas o de obra nueva (`r_`) | nada; se cuenta | |
| Precio raro (el «$» y la «UF» no calzan o no es plausible) | solo la fecha; se cuenta | el precio |
| Inactivo que sigue publicado | nada en el primer encendido; se cuenta (reactivación: §5c) | |
| **Todo aviso con número visto** | una fila en `lectura_historial` (§5b) | |

- **B · el precio en UF manda.** El listado publica la UF y los pesos salen de la UF del día: entre dos lecturas los pesos
  se mueven sin que cambie nada. El planificador pasa el precio guardado a UF con la UF del día en que se leyó
  (`uf_diaria`, como `uf-del-listado.ts`) y escribe solo si la diferencia es de 1 UF o más (la UF del listado puede venir
  cortada a entero). En la semana, **8.711 de los 10.080 cambios** eran solo de la UF y ya no se escriben.
- **`precioCambiado` de la noche no los toma** (`depurar.ts:107`, sin tocarlo): lo que no se escribe conserva sus pesos, y
  `precioCambiado` devuelve «sin cambio» cuando `precio_publicado` es igual al evaluado (línea 113), aunque la fecha nueva caiga
  en otro día de UF. Un cambio real escrito sí lo ve (los pesos cambian y la UF también). Lo fija el tier LECTOR-ABIERTO §2.
  Efecto lateral a saber: los pesos guardados de un aviso sin cambios envejecen con la UF (~0,3 % al mes). Afecta solo a una
  evaluación nueva de ese aviso (`precioUF = precio / UF de hoy`), no a las guardadas, que no se reevalúan.
- **C · el tope del 30 %.** Lo que pasa del tope va a la lista para revisar y no se escribe (10 en la semana). Las 77
  correcciones (dólares, UF como pesos y una UF × 1.000) se escriben igual.
- **El arriendo nuevo con el «$» (calibración del 13-dic).** Contra los 2.654 arriendos conocidos vistos en la semana (el precio
  exacto guardado el 08-dic):

  | Estimador | Sesgo (mediana) | Error absoluto: mediana · p90 | Exactos |
  |---|---:|---:|---:|
  | **«$» del listado** | **0,00 %** | **0,00 % · 7,3 %** | **1.595 (60 %)** |
  | UF del listado × UF del día | −0,36 % | 2,84 % · 8,7 % | 0 |
  | (UF + media UF) × UF del día | +3,79 % | 3,79 % · 11,0 % | 1 |

  Por grupo: los publicados en pesos (2.079, el «$» redondo a mil) tienen el «$» exacto (mediana 0 %) y la UF cortada que
  sesga −0,76 %; los publicados en UF (575) dan +0,07 % con el «$», que es la UF × la UF del día. **Sumar media UF empeora**
  (+3,8 %). El p90 de 7 % es en buena parte cambio real de precio entre el 08-dic (lo guardado) y el 12/13-dic (el listado).
  Por eso el arriendo nuevo entra con el «$» y no con la UF convertida; la UF × la UF del día queda solo para el que no trae «$»
  (6 en la semana no traen ninguno y quedan fuera).
- **La marca de aproximado**: una columna `precio_aproximado boolean not null default false` en `scraped_properties` (§8). Con
  default constante es un cambio de catálogo, sin reescribir la tabla, y nadie que lea la tabla se rompe. Se prefirió a una tabla
  aparte porque un filtro futuro («solo precios exactos») queda en la misma consulta.
- **Los comparables de arriendo de la noche lo toman sin romperse**: `properties_within_radius` (la función de la base) filtra
  por `is_active`, `location`, tipo, dormitorios, comuna y condición; `location` la llena el trigger `trigger_update_location`
  desde `lat`/`lng` en el insert. La comuna del listado es la misma grafía de la base (82.764 de 82.773 avisos conocidos
  iguales). Los filtros del radio en TypeScript (`aPesos`, `filterBySurface`, `filterOutliers`) lo dejan pasar entre vecinos
  normales: lo fija el tier LECTOR-ABIERTO §3. Un precio aproximado sí entra en `scraped_properties_precios` (el trigger de
  alta), como cualquier alta.
- El precio sigue en **pesos (CLP)**. El cambio de precio dispara `trigger_precio_cambio` → `registrar_precio_aviso`.
- **Cómo se evalúa un nuevo sin tocar la evaluación**: entra con `scraped_at` = ahora y sin fila en `avisos_evaluados`, así que
  `evaluar-avisos` (04:20 y 08:20 UTC) lo toma esa madrugada. La evaluación no se toca.

### 5b. El historial de lecturas (A)

Cada aviso con número que el lector ve deja una fila: operación, número, día y hora, precio en UF y en pesos **tal como vienen
en el listado**, superficie y ruta. Venta y arriendo, conocidos y nuevos, aunque el precio no se escriba en `scraped_properties`.
No reemplaza a `registrar_precio_aviso` (que guarda solo los cambios del precio escrito). Es la base para tener 12 a 24 meses de
arriendos propios.

- **Tabla** `lectura_historial` (§8), clave `(op, numero, dia)`: una fila por aviso y día.
- **Cuánto crece**: 17.320 filas por semana (la semana entera). Medido con `pg_column_size`: 72 bytes de datos con la ruta como
  `smallint` (132 con la ruta como texto) más 24 de cabecera y ~52 de la clave: **~150 bytes por fila, ~2,6 MB por semana, ~135
  MB por año**.
- **Cuánto se conserva**: **24 meses** (~270 MB). La corrida del lector borra una vez al día lo de más de 24 meses.

### 5c. La reactivación (D1: diseñada y apagada)

En el primer encendido, el planificador no les escribe nada a los inactivos que siguen publicados: los cuenta (`reactivables`;
1.469 filas en la semana, de 1.409 números). La reactivación queda para la **segunda etapa, después de la primera pasada completa
de 7 noches**: `reactivacionesDeLaNoche` (`plan.ts`) devolvería las filas a reactivar (`is_active = true` y la fecha) con el
**freno del 3 % al revés** (si una noche reactivaría más del 3 % de los activos, ≈ 1.000, no reactiva ninguna y alerta). Hoy
`REACTIVAR_ENCENDIDO = false` y el tier §7 exige que siga apagada. Por noche serían ~200 (la semana dividida en 7), bajo el
freno; la semana entera junta (1.469) lo pasaría, y por eso el freno se aplica por noche.

## 6. Bajas

Una baja (`is_active = false`) necesita **las tres condiciones juntas**:

1. la ruta donde el aviso se vio por última vez se leyó **entera**: total menor que 260 y trajo todos los que dice;
2. esa ruta **no traía avisos con número 0** (un 0 podría ser él mismo);
3. el aviso **no apareció en dos pasadas seguidas** de esa ruta. Con el calendario semanal, dos semanas.

Está implementado así (`bajasDeLaPasada`, `FALTAS_PARA_BAJA = 2`, tier LECTOR-ABIERTO §4 con mutaciones en rojo):

- el estado por aviso (`lectura_avisos_vistos`) guarda la ruta donde se vio por última vez y cuántas pasadas seguidas de
  esa ruta lleva sin aparecer;
- una falta cuenta solo si la ruta se leyó esa noche **y** cumple 1 y 2;
- verlo de nuevo, en cualquier ruta, deja las faltas en 0.

- **Freno global**: si una noche daría de baja más del **3 % de los activos** (≈ 1.000 de 33.384), no da de baja ninguno y
  alerta.
- **La primera pasada completa (las 7 noches) no da bajas**: solo anota faltas.
- Lo que no se ve y no cumple las tres condiciones **no se marca inactivo**: sale solo a los 21 días.
- Una baja sigue el camino de siempre: `cerrar_bajas()` lo mueve de `avisos_evaluados` a `bajas_avisos`.

## 7. Riesgo: la IP de Vercel

Todas las lecturas de prueba (la corrida en seco y los simulacros) salieron de una IP residencial. El lector correría en
Vercel (gru1, IP de datacenter), y la fuente podría bloquearla. Cambiar IP o proxy para seguir **no se permite**.
**La prueba (en master desde el 13-dic)**: `/api/cron/lector-abierto?seco=1`, con `CRON_SECRET`, lee `robots.txt` y **una**
ruta del calendario desde Vercel, no escribe en `scraped_properties` y deja una fila en `lecturas_lector` (`seco = true`). No
está en `vercel.json`. Si responde 403, 429 o un desafío, se detiene ahí y el lector no se enciende. Lo fija el tier
LECTOR-PRUEBA. El resultado está en §9.

## 8. SQL

### 8a. Ya aplicado (migración `lector_abierto_estado`, 13-dic-2026)

`lectura_rutas`, `lectura_avisos_vistos` y `lecturas_lector` (RLS sin políticas, sin grants a `anon`/`authenticated`) y las
funciones `lector_marcar_leidos(uuid[], timestamp)` y `lector_precios_venta(jsonb)`, sin ejecución pública. El índice
`idx_scraped_numero_fuente` de esa migración **falló** («value out of range for type bigint»): `(\d+)$` tomaba colas de hash
de más de 18 dígitos (2 filas inactivas) y no excluía nada.

### 8b. Falta (no aplicado; lo revisa y lo aplica Claude)

```sql
-- 20261214_lector_abierto_bis.sql
-- El índice por número, la búsqueda por número, el historial de lecturas y la marca de precio aproximado.
--
-- Medido el 13-dic-2026 (SELECT, sin índice): la búsqueda de 260 números de venta (una página) recorre la tabla entera,
-- 51.226 filas y 13.407 páginas, 1.060 ms. Con 1.248 páginas por semana son ~22 minutos de base solo en buscar.
-- Al aplicar: el mismo EXPLAIN (ANALYZE, BUFFERS) de lector_filas_por_numero con el índice va en este encabezado.
--
-- La expresión: la cola numérica del source_id después de «/» o de «toctoc:», de 1 a 18 dígitos. Es la de numeroDe
-- (src/lib/avisos/lector-abierto/plan.ts › RE_NUMERO). Deja fuera las unidades de obra nueva («…/1431141#1203»), los
-- source_id viejos que terminan en hash, las filas-proyecto «__max» y toda cola de más de 18 dígitos, así que el cast a
-- bigint no puede fallar: Postgres calcula la expresión de un índice parcial solo en las filas que cumplen el WHERE.
-- Contado el 13-dic: 90.767 filas con número, 24.822 sin él, las 33.384 activas usadas con número, ninguna con «#» y número.

-- 1. El índice por número.
create index if not exists idx_scraped_numero_fuente
  on public.scraped_properties (type, ((substring(source_id from '(?:^toctoc:|/)([0-9]{1,18})$'))::bigint))
  where source = 'toctoc' and source_id ~ '(?:^toctoc:|/)[0-9]{1,18}$';

-- 2. La búsqueda por número. Repite la expresión y el predicado del índice tal cual (si no, el planificador no lo usa).
--    plpgsql con plan a medida (regla del 02-nov-2026).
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
-- Los tipos de retorno son los de information_schema.columns (leídos el 13-dic). Al aplicar: EXPLAIN que use el índice.

-- 3. El historial de lecturas (A). Una fila por aviso con número y día; venta y arriendo, conocidos y nuevos, con lo que
--    trae el listado aunque no se escriba en scraped_properties. No reemplaza a registrar_precio_aviso.
--    ~17.320 filas por semana, ~150 bytes con su clave: ~2,6 MB por semana, ~135 MB por año. Se conservan 24 meses.
create table if not exists public.lectura_historial (
  op            text     not null check (op in ('venta','arriendo')),
  numero        bigint   not null,
  dia           date     not null,              -- día de Chile de la lectura
  visto_at      timestamptz not null,
  precio_uf     numeric(12,2),                  -- la «UF» del listado, tal cual (en arriendo suele venir cortada a entero)
  precio_pesos  bigint,                         -- el «$» del listado, tal cual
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
  -- Retención: 24 meses. Barato porque corre una vez por corrida y borra a lo más un día.
  delete from lectura_historial where dia < (now() at time zone 'America/Santiago')::date - interval '24 months';
  return n;
end $$;
revoke execute on function public.lector_historial(jsonb) from public, anon, authenticated;

-- 4. La marca de precio aproximado (el arriendo nuevo, que entra con el «$» del listado). Con default constante es un
--    cambio de catálogo: no reescribe la tabla ni la bloquea más que un instante. Nadie que lee la tabla se rompe;
--    properties_within_radius no la filtra (el arriendo aproximado sí cuenta como comparable) y lector_precios_venta no
--    la toca (solo escribe ventas).
alter table public.scraped_properties
  add column if not exists precio_aproximado boolean not null default false;
comment on column public.scraped_properties.precio_aproximado is
  'true = el precio salió del listado (el «$» o la UF × la UF del día), no de la ficha. Lo pone el lector por páginas abiertas en los arriendos nuevos (13-dic-2026).';
```

Los nuevos entran por el cliente de service role con `upsert(filas, { onConflict: 'source,source_id', ignoreDuplicates: true })`
(el único `(source, source_id)` ya existe); el insert dispara `trigger_update_location` (llena `location` desde `lat`/`lng`) y
`trigger_precio_alta`. Las bajas van por `update … set is_active = false where id = any(...)` después del freno. La
reactivación (segunda etapa) iría por una función hermana de `lector_marcar_leidos` que además escriba `is_active = true`,
solo sobre las filas que el planificador devuelve y después del freno al revés; no se propone el SQL hasta esa etapa.

## 9. Resultados del simulacro (13-dic-2026, con A–D)

Las mismas dos medidas, rehechas con el planificador nuevo. Nada se escribió en `scraped_properties`. Detalle en
`qa-lectura/simulacro/*/` (sin versionar) y la lista de los cambios de más de 10 % en `cambios-mas-de-10-semana-13-dic.tsv`.

| | Noche 1 en vivo (55 rutas, IP residencial) | Semana entera (1.248 páginas guardadas) |
|---|---:|---:|
| Páginas · respuestas distintas de 200 · controles | 55 · 0 · 0 | 1.248 · 0 · 0 |
| MB por la red · descomprimidos | 18,8 · 99,8 | — · 1.964 |
| Duración (8 s de pausa) | 12,2 min | — |
| Avisos con número vistos (= filas de historial) | 2.172 (0,24 MB) | 17.320 (2,6 MB) |
| Filas que reciben la fecha (venta · arriendo) | 1.852 (1.562 · 290) | 13.960 (11.306 · 2.654) |
| Ventas: el precio se escribe | 258 | 1.359 |
| … de ellas, correcciones (dólares, UF como pesos) | 26 | 77 |
| … cambio hasta 1 % · 1 a 10 % · 10 a 30 % | 23 · 196 · 13 | 90 · 1.023 · 169 |
| Ventas: solo se movió la UF, no se escribe (B) | 1.242 | 8.711 |
| Ventas: más de 30 %, a revisar (C) | 0 | 10 |
| Precio raro en el listado (solo fecha) | 13 | 112 |
| Nuevos: venta · arriendo (aproximado) | 66 · 79 | 598 · 856 |
| Fuera: sin número · sin superficie · arriendo sin precio · obra nueva | 976 · 33 · 1 · 4 | 6.709 · 454 · 6 · 25 |
| Inactivos que siguen publicados (reactivables, no se escriben) | 140 filas | 1.469 filas (1.409 números) |
| Freno al revés de la reactivación (3 % ≈ 1.000) | no salta | saltaría si fuera una sola noche |

**Bajas**: de las 380 rutas, 272 se leen enteras y **solo 18 cumplen además no traer avisos sin número**, con 46 avisos en
total. Contra la corrida en seco como pasada anterior, la noche 1 no anotó ninguna falta: sus 2 rutas aptas trajeron todo lo
que tenían. En la práctica, casi todo lo que deja de publicarse sale por los 21 días, no por la baja. El freno del 3 % (1.001
avisos) no saltaría.

**Los 90 en dólares** (`qa-lectura/precios-dolares-90.tsv`, uno por uno con el precio guardado y el que escribiría):

- 58 están guardados en dólares como pesos y se corrigen al «$» del listado;
- 18 están guardados en UF como pesos (UF 51.400 a 60.000, deptos de 330 a 495 m²) y también se corrigen;
- 1 está guardado como UF × 1.000 y se corrige;
- 13 no se tocan porque el listado mismo es raro: UF 60.090 a 69.980, sobre el tope de UF 60.000 de la noche; UF 5,1 o UF 4; o
  $171.000 millones. Esos siguen fuera de la evaluación como hoy.

## 10. El encendido (14-dic-2026, decisión de Fabrizio)

El cron `/api/cron/lector-noche` corre cada 10 minutos de 01:00 a 02:50 UTC (`*/10 1-2 * * *`, 12 corridas), lee hasta 6
rutas de la noche que toca con 8 s entre página y página, y escribe con `src/lib/avisos/lector-abierto/escribir.ts`. La noche 1
es la del lunes 14-dic en Chile (el 15-dic UTC); antes no lee nada. Reglas del primer encendido, sin excepciones:

- sin bajas: la primera pasada completa (7 noches) solo anota las faltas (`BAJAS_ENCENDIDAS = false`);
- la reactivación apagada (`REACTIVAR_ENCENDIDO = false`): los inactivos que reaparecen se cuentan;
- venta conocida: la fecha, y el precio solo si cambió en UF y el cambio es de 30 % o menos (o corrige uno guardado en dólares o
  en UF como pesos); lo que pasa del 30 % queda en `lecturas_lector.resumen.revisar`;
- arriendo conocido: solo la fecha; venta nueva: con número y superficie; arriendo nuevo: el «$» con `precio_aproximado`, o la
  UF por la UF del día; número 0: nunca; historial: una fila por aviso y por día;
- ante el primer 403, 429, captcha o desafío se detiene sin escribir nada de esa corrida, deja el fusible de 24 horas
  (`config.lector_abierto_fusible`) y avisa una vez. No cambia IP, proxy ni cabeceras.

**Para apagarlo sin deploy** (el cron sigue corriendo pero no lee nada):

```sql
insert into config (key, value) values ('lector_abierto_encendido', 'apagado')
on conflict (key) do update set value = excluded.value, updated_at = now();
```

**Para volver a encenderlo**, con un UPDATE y no con un borrado (15-dic-2026, decisión de Fabrizio: el borrado pide una
confirmación que vence, y el 15-dic dejó el lector apagado de 11:09 a 12:52 UTC):

```sql
update config set value = 'encendido', updated_at = now()
where key = 'lector_abierto_encendido';
```

El lector lee «encendido» como prendido, igual que la falta de fila (`apagado` en `noche.ts`).

**Para soltar un fusible antes de las 24 horas**, también con un UPDATE (15-dic-2026). Ojo: cualquier otro valor que no sea
JSON cuenta como «fusible ilegible» y lo deja puesto; solo «suelto» lo suelta (`fusibleVigente` en `noche.ts`):

```sql
update config set value = 'suelto', updated_at = now()
where key = 'lector_abierto_fusible';
```

Si hay un control nuevo, el lector vuelve a poner el fusible sobre esa misma fila.

Cada corrida que lee deja su fila en `lecturas_lector` (estado ok, control o error, con el resumen: cuentas, distintas de 200,
la lista para revisar). Lo fija el tier LECTOR-NOCHE.
