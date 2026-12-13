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

### backfill-toctoc y scrape-nuevos (propuesta; no se borra nada)

- **`backfill-toctoc`** (03:00 UTC) lee usados por `gw-lista-seo/properties`, la puerta que hoy está detrás del control y
  que el lector tiene prohibida. Falla cada noche. **Propuesta**: sacarlo de `vercel.json` (dejar de programarlo) el mismo día
  en que se encienda el lector y conservar el código. Si la puerta vuelve, se reprograma.
- **`scrape-nuevos`** (06:30 UTC) es obra nueva. Falla cada noche y el lector no la cubre (salta los `r_`).
  **Hallazgo aparte, anterior a esta rama**: de 7.542 avisos de obra nueva activos, **solo 15 están dentro de los 21 días**;
  7.337 se leyeron por última vez la semana del 28-sep. El mapa filtra obra nueva por `scraped_at`, igual que los usados
  (`explorar/servidor.ts:87`), así que la obra nueva ya estaba fuera del mapa con la ventana de 7 días. **Propuesta**: pausarlo
  también (deja de sumar fallas al resumen) y abrir aparte la decisión de cómo se refresca la obra nueva. No se toca acá.

## 4. Identidad

- **Por número**: la cola del `source_id` (`numeroDe`) contra el `idProperty` del listado. Hoy los `source_id` terminan en el
  número. Una fila sin número no se empareja.
- **El número 0 no se escribe**: ni como nuevo ni emparejado por coordenada o dirección. Es ~28 % de los ítems: 6.709
  avisos distintos en la corrida en seco.
- **Números repetidos en la base**: 1.501 números tienen más de una fila. El lector escribe solo en las activas. Si ninguna está
  activa, no escribe nada y la cuenta (§5).
- **Nuevo**: `source_id = 'toctoc:<idProperty>'`, para que la identidad por número lo encuentre la noche siguiente. La `url` es
  la `urlFicha` del listado, con hash y sin el número.

## 5. Reglas de escritura

| Caso | Escribe | No escribe |
|---|---|---|
| Venta conocida | `scraped_at` = hora de la lectura; `precio` = el «$» del listado, entero y en pesos, solo si el «$» y la «UF» calzan ($30.000–$50.000 por UF) y la UF es plausible con la regla de la noche (`plausible.ts`: UF 700–60.000, UF 20–300/m²) | superficie, dormitorios, baños, ubicación (se cuentan si difieren) |
| Arriendo conocido | `scraped_at` | el precio de arriendo, nunca (el listado trae la UF cortada a entero) |
| Nuevo de venta usada | fila completa con `type venta`, `condicion usado`, `moneda CLP`, superficie, dormitorios, baños, coordenadas, título, url y `publicador_tipo` | — |
| Nuevo sin superficie (`"0"`) | nada; se cuenta | |
| Nuevo de arriendo | nada; se cuenta. **Decisión para Fabrizio**: no hay precio que escribir. Ninguno se publica en pesos (0 de 862), así que la opción «solo los publicados en pesos» no rinde | |
| Nuevo de obra nueva (`r_`) | nada; se cuenta | |
| Precio raro (el «$» y la «UF» no calzan o no es plausible) | solo la fecha; se cuenta | el precio |

- El precio sigue en **pesos (CLP)**, como lo guarda la base: `precioCambiado` de la noche compara `precio_publicado` y
  `moneda_publicada`, y escribir en UF marcaría todas las filas como cambiadas.
- El cambio de precio dispara `trigger_precio_cambio` → `registrar_precio_aviso` (la historia de precios), que es lo que se
  quiere. El insert dispara `trigger_precio_alta`.
- **Cómo se evalúa un nuevo sin tocar la evaluación**: entra con `scraped_at` = ahora y sin fila en `avisos_evaluados`, así que
  `evaluar-avisos` (04:20 y 08:20 UTC) lo toma esa madrugada: evalúa lo nunca evaluado o con el precio cambiado, con
  `scraped_at` en sus 7 días. Lo mismo vale para una venta conocida con el precio corregido. La evaluación no se toca.
- **Reactivar (decisión para Fabrizio)**: 1.409 avisos que en la base solo tienen filas inactivas aparecen publicados en la corrida en
  seco. Volver a activarlos es escribir `is_active`, que va más allá de la fecha. **Así quedó el planificador, como
  recomendación**: no se les escribe nada (ni fecha ni precio) y se cuentan. Si Fabrizio quiere, se reactivan en una segunda etapa, con el mismo freno
  del 3 % al revés.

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

Todas las lecturas de prueba (la corrida en seco y este simulacro) salieron de una IP residencial. El lector correría en
Vercel (gru1, IP de datacenter), y la fuente podría bloquearla. Cambiar IP o proxy para seguir **no se permite**.
**Propuesta**: antes de encender, una ruta protegida de solo lectura (`/api/cron/lector-abierto?seco=1`, con `CRON_SECRET`) que
lea `robots.txt` y **una** ruta del calendario desde Vercel, sin escribir, y deje el código y el total en `lecturas_lector`. Si
responde 403, 429 o un desafío, el lector no se enciende y se vuelve a conversar.

## 8. SQL propuesto (lo revisa y lo aplica Claude)

Parte de la definición de hoy en la base (`scraped_properties`: id uuid, `source_id` text, único `(source, source_id)`).
**No está aplicado.**

```sql
-- 20261214_lector_abierto.sql
-- El lector por páginas abiertas: el índice por número y su estado. Solo el service role lee y escribe (RLS sin políticas).

-- 1. Identidad por número: la cola del source_id. Parcial a la fuente, para que pese poco.
create index if not exists idx_scraped_numero_fuente
  on public.scraped_properties (type, ((substring(source_id from '(\d+)$'))::bigint))
  where source = 'toctoc';

-- 2. Las rutas y cómo quedaron en su última pasada.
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

-- 3. Dónde se vio cada aviso por última vez y cuántas pasadas seguidas de esa ruta lleva sin aparecer.
create table if not exists public.lectura_avisos_vistos (
  op        text not null check (op in ('venta','arriendo')),
  numero    bigint not null,
  ruta      text not null references public.lectura_rutas(ruta),
  visto_at  timestamptz not null,
  faltas    smallint not null default 0,
  primary key (op, numero)
);

-- 4. La bitácora de cada corrida (también la del chequeo en seco desde Vercel).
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

-- 5. Escrituras en lote (una llamada por corrida en vez de miles). plpgsql con search_path fijo, sin ejecución pública.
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
```

Antes de aplicarlo: el `EXPLAIN (ANALYZE, BUFFERS)` de la búsqueda por número con el índice contra la de hoy, que queda en el
encabezado. Los inserts de nuevos van con `upsert(..., { onConflict: 'source,source_id', ignoreDuplicates: true })`. Las bajas
van por `update … set is_active = false where id = any(...)`, después del freno.

## 9. Resultados del simulacro (13-dic-2026)

Dos medidas con el mismo planificador. Las cifras de detalle están en `qa-lectura/simulacro/*/` (sin versionar).

| | Noche 1 en vivo (55 rutas) | Semana entera (la corrida en seco, 1.247 páginas) |
|---|---:|---:|
| Páginas · respuestas distintas de 200 · controles | 55 · 0 · 0 | 1.247 · 0 · 0 |
| MB por la red · descomprimidos | 18,8 · 99,7 | — · 1.964 |
| Duración (con 8 s de pausa) | 10,3 min (3,4 s por página en promedio; máx. 9,9 s) | — |
| Avisos con número vistos | 2.171 | 17.320 |
| Filas que reciben la fecha (venta · arriendo) | 1.852 (1.562 · 290) | 13.960 (11.306 · 2.654) |
| Ventas que reciben el precio (distinto del guardado) | 1.500 | 10.080 |
| … cambio de hasta 1 % · de 1 a 10 % · de más de 10 % | 1.268 · 191 · 15 | 8.808 · 1.016 · 179 |
| … corrige un precio guardado en dólares o en UF como pesos | 26 | 77 |
| Precio raro en el listado (solo fecha) | 13 | 112 |
| Nuevos que entrarían (venta usada) | 66 | 598 |
| Fuera: sin número · nuevo sin superficie · nuevo de arriendo · obra nueva | 974 · 32 · 80 · 4 | 6.709 · 454 · 862 · 25 |
| Inactivos que se ven publicados (no se les escribe) | 137 | 1.409 |
| Superficie · dormitorios · baños · ubicación que difieren (no se escriben) | 16 · 9 · 10 · 23 | 119 · 40 · 38 · 136 |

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
