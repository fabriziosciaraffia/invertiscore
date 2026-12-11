# El identificador de deptos · FASE 0 (solo análisis)

> Pedido por Fabrizio el 8-dic-2026; encargado como parte 2 del recorrido de la página el 9-dic-2026. **No se construye nada hasta
> que Fabrizio apruebe este documento.** Todo lo medido abajo salió de consultas de solo lectura del 9-dic-2026; ninguna escribe.

> **Estado (11-dic-2026):** aprobado, con la decisión 1 cambiada (abajo). La migración `20261213_codigos_deptos.sql` está aplicada y la
> carga hecha (19.812 códigos para 19.812 avisos). El código se ve en las pantallas y Franco lo entiende desde la rama
> `claude/recorrido-p1`; el cron `codigos-deptos` (04:50 y 08:50 UTC) parte con el merge.

## Decisiones de Fabrizio (11-dic-2026)

- **Decisión 1, cambiada: un código por aviso activo.** Dos avisos activos nunca comparten código, aunque tengan el mismo edificio,
  superficie, dormitorios, baños y precio. Motivo: los grupos medidos (8 avisos de 50 m² en un edificio de Estación Central) eran
  unidades distintas, y un código repetido en dos pines anula el identificador. Es además lo reversible: un código no se separa nunca,
  dos se pueden fusionar después (`fusionar_codigos_deptos`, la única vía para que dos activos queden en un código). Lo sostienen el
  disparador `deptos_avisos_un_activo` y el control `codigos_con_dos_activos()`, que el cron revisa en cada corrida. La propuesta del
  3 % de abajo queda descartada.
- **Decisión 2:** sin excepción en el tier BANCO: la rama no sube hasta que el banco y el QUICK pasen enteros.
- **Decisión 3:** la asignación va en su propio cron (`/api/cron/codigos-deptos`), activo desde el merge.
- Las propuestas 2 a 6 de abajo quedan como estaban (180 días, solo usados evaluados, el absorbido responde, sin la palabra
  «código», informes a mano sin código).

## Decisiones pendientes (para Fabrizio) — texto original del 9-dic-2026

1. **Dos avisos activos del mismo edificio, con la misma superficie, dormitorios y baños, y precios distintos: ¿son el mismo depto o dos?**
   Hoy hay **1.392 grupos así (3.316 avisos)**. En 497 el precio es idéntico, en 686 difiere menos de 3 % y en 345 difiere más de 10 %.
   Sin el piso (el listado no lo trae: **0 de 24.729 avisos lo tienen**) no hay forma de saberlo con certeza.
   *Propuesta:* mismo depto si el precio difiere 3 % o menos (el típico caso: dos corredoras con el mismo depto); dos deptos si difiere más.
2. **¿Cuánto tiempo después de darse de baja un aviso, uno igual se toma como el mismo depto republicado?**
   **4.741 de los 24.729 avisos activos (19 %)** tienen un gemelo dado de baja (mismo edificio, superficie, dormitorios y baños).
   *Propuesta:* 180 días. Pasado eso, es una reventa o una unidad igual del mismo edificio, y lleva código nuevo.
3. **¿Quién recibe código?** *Propuesta:* solo los deptos que Franco muestra, es decir, los usados evaluados por la noche (**19.811 hoy**). Obra nueva y avisos sin evaluar, no.
4. **Cuando se descubre que dos códigos eran el mismo depto**: ¿el código absorbido sigue respondiendo? *Propuesta:* sí, para siempre, y Franco dice «el F-48213 ahora es el F-51007, La Moneda, UF 1.327». Nunca se entrega a otro depto.
5. **La palabra «código».** En el producto ya hay «código» para los referidos (`/i/CÓDIGO`, `enlace-compartido.ts › codigo`). *Propuesta:* en pantalla no se le pone nombre: se escribe «La Moneda · F-48213», y en el chat «el de La Moneda (F-48213)». Internamente, `codigo_depto`.
6. **Informes hechos a mano, sin aviso**: no tienen depto en la base, así que *propuesta:* sin código. Los informes antiguos que vienen de un aviso muestran el código de ese aviso, si lo tiene.

## Lo que pide Fabrizio (ya decidido)

- Formato **F-** más cinco dígitos, solo números, sin ceros a la izquierda (10000–99999), aleatorio y sin datos adentro.
- Fijo y sin reutilizar: un código nunca pasa a otro depto, aunque se venda o se despublique. Agotados los de cinco dígitos, los nuevos pasan a seis sin tocar los anteriores.
- Siempre junto al lugar: «La Moneda · F-48213». Franco: «el de La Moneda (F-48213)».
- Si la persona escribe un código, Franco confirma con lugar y precio: «el F-48213, La Moneda, UF 1.327».

## 1. Qué identidad de depto existe hoy

**No hay una identidad de depto: solo de aviso.**

| Lo que hay | Qué identifica | Qué tan firme |
|---|---|---|
| `scraped_properties.id` (uuid) y `(source, source_id)` único | **El aviso**. Un cambio de precio conserva el id (`scraped_properties_precios` guarda la historia). | Firme para el aviso; se pierde cuando el depto se republica (aviso nuevo, id nuevo). |
| `claveEdificio` (`src/lib/guia/ficha-anio.ts`): `comuna|lat 5 decimales|lng 5 decimales` | **El edificio** (sirve para compartir el año entre avisos, `anios_edificio`). | Bueno: las coordenadas vienen del listado, por edificio. **16.289 puntos** para 24.729 avisos activos. |
| `claveAviso` (`src/lib/avisos/plausible.ts`): comuna, m², dormitorios, baños, precio y punto | **El duplicado exacto** (la noche evalúa uno solo). | Exacto pero estrecho: un precio distinto ya es otra clave. |
| El piso | — | **No existe**: 0 de 24.729 avisos activos lo traen. |

**La mejor aproximación de «depto»**: el edificio (`claveEdificio`) más la superficie redondeada, los dormitorios y los baños. Con ella:

- 24.729 avisos activos (usados con coordenadas) forman **22.805 claves**; **1.392 claves tienen más de un aviso activo** (3.316 avisos, el mayor con 20). Esos son los ambiguos de la decisión 1.
- **4.741 avisos activos** comparten clave con uno dado de baja; en 4.077 el de baja es anterior. Ahí la clave sola no distingue entre «el mismo depto republicado» y «otra unidad igual del edificio»: lo decide la ventana de la decisión 2.
- Ritmo: entran **~1.000 avisos usados por semana** (628 a 1.177 en las últimas 8 semanas, ~950 claves distintas).

**Cuántos quedarían mal (estimación, sin piso no hay verdad para medir):**

- **Fusión falsa** (dos deptos con un código): una unidad igual del mismo edificio que aparece dentro de la ventana después de que se vendió otra. Cota alta: los 4.741 con gemelo de baja; con la ventana de 180 días y edificios de muchas unidades iguales, es probable que sean unos cientos.
- **Separación falsa** (un depto con dos códigos): la misma unidad republicada con otra superficie (una corredora escribe 52 m² y otra 53) o con el punto movido. No se puede medir sin la ficha; se corrige con la fusión (abajo).

**Qué pasa cuando se descubre el error:**

- **Dos códigos eran el mismo depto** → se fusionan. Sobrevive el más antiguo; el otro queda marcado `fusionado_en` y sigue respondiendo con su nuevo destino. Lo guardado, lo compartido y los informes que lo nombran no se rompen.
- **Un código cubría dos deptos** → el código se queda con el aviso más antiguo y el otro recibe uno nuevo. El código viejo no se mueve.

## 2. Dónde se ve (boceto a 390 px)

Siempre «lugar · código», con el código en el gris de las cifras secundarias (`--franco-text-muted`), en Inter, sin chip propio.

```
┌──────────────────────────────────────┐   TARJETA DEL MAPA
│ LA FLORIDA                           │
│ Metro Macul · F-48213                │  ← la línea del lugar suma el código
│ 2D1B · 63 m²            ⤴  ♡         │
│ ✓ Comprar · 92                       │
│ Publicado UF 1.664 · Rinde 9,5 %     │
└──────────────────────────────────────┘

┌────────────────┬────────────────┐       COLUMNAS DE LA COMPARACIÓN (vista y tabla del chat)
│ Macul          │ Santa Ana      │
│ F-48213        │ F-51007        │  ← segunda línea de la cabecera; resuelve dos «La Moneda, UF …»
│ 2D1B · 63 m²   │ 1D1B · 30 m²   │
└────────────────┴────────────────┘
```

- **Mis deptos (`/invierte`)**: bajo el nombre del depto, «La Moneda · F-48213».
- **Informe** (cuando viene de un aviso): en la cabecera, junto a la dirección o al lugar.
- **Página del depto**: bajo el título, igual que la tarjeta.
- **Correos** (semanal, aviso inmediato, Invierte): «La Moneda · F-48213» donde hoy va el lugar. Ningún enlace lleva el código: siguen usando el id del aviso (o `/invierte`, como manda `destinoInvierte`).
- En la comparación, el código **también resuelve los nombres repetidos**: hoy `nombresComparar` desempata con «, UF …», y con el código ya no hace falta.

## 3. Pedir por código en el chat (por código, sin modelo)

Se reconoce antes del lector, en el mismo bloque donde hoy va comparar (`route.ts`, antes de `leerFrase`):

- Patrón: `F-48213`, `f48213`, `F 48213` (5 o 6 dígitos). Sin la F no se toma: «48213» puede ser un monto.
- «compara el F-48213 con el F-51007» → resuelve los dos y abre la comparación (el comando `comparar` que ya existe, con los avisos activos de cada código).
- «muéstrame el F-48213» / «¿y el F-48213?» → abre su tarjeta. Franco: «El F-48213, La Moneda, UF 1.327.»
- Código que no existe → «No encuentro el F-48213. Revisa el número.»
- Código de un depto sin aviso publicado → «El F-48213 (La Moneda) ya no está publicado.»
- Código fusionado → «El F-48213 ahora es el F-51007, La Moneda, UF 1.327.»
- La confirmación con lugar y precio va **siempre**, para que un dígito mal escrito se note.

## 4. Datos: dónde vive el código y cómo se asigna

- **Dos tablas nuevas**: `deptos_codigos` (el código y la clave con que nació) y `deptos_avisos` (qué avisos son de qué código).
- **Uso interno**, como `publicadores`: RLS sin políticas, sin grants a `anon` ni `authenticated`. Lo lee el servidor y lo pinta la pantalla.
- **No se toca `scraped_properties` ni la evaluación nocturna**: solo se leen.
- **La asignación** es un paso aparte, un cron nuevo que corre después de la noche. Llama a `asignar_codigos_deptos()`, que lee `avisos_evaluados` y `scraped_properties` y escribe solo en las tablas nuevas.
- **La primera carga** es la misma función con un tope por corrida, en tandas hasta cubrir los ~19.800 de hoy.
- **Que no se repita**: la clave primaria sobre `codigo`, más un trigger que prohíbe borrar un código o cambiarlo.
- **Que no sean seguidos**: cada código nuevo se sortea entre los libres, y se descarta si el anterior o el siguiente se creó en las últimas 24 horas.
- **Paso a seis dígitos**: cuando los de cinco usados pasan de 72.000 (80 % de 90.000). Al ritmo de hoy (~800 deptos nuevos por semana), eso es en **un año y medio aprox.**
- **Antes de mergear**, por la regla del 02-nov-2026: `EXPLAIN (ANALYZE, BUFFERS)` de la función contra la consulta con los argumentos reales. La cifra va en el encabezado de la migración.

### SQL propuesto (lo revisa y lo aplica Claude; NO está aplicado)

```sql
-- 2026XXXX_codigos_deptos.sql · El identificador de deptos (F-48213). Solo crea tablas y funciones nuevas: no toca
-- scraped_properties ni la evaluación nocturna (las lee). Medición del plan: PENDIENTE (regla del 02-nov-2026).

create table public.deptos_codigos (
  codigo        integer primary key check (codigo >= 10000),
  creado_at     timestamptz not null default now(),
  -- La clave con que nació (edificio + superficie + dormitorios + baños): para reconocer republicaciones.
  comuna        text not null,
  lat5          numeric(9,5) not null,
  lng5          numeric(9,5) not null,
  m2            integer not null,
  dormitorios   integer,
  banos         integer,
  -- Si se descubrió que era el mismo depto que otro: el código que sobrevive. Nunca se borra.
  fusionado_en  integer references public.deptos_codigos(codigo)
);
create index deptos_codigos_clave on public.deptos_codigos (comuna, lat5, lng5, m2, dormitorios, banos);

create table public.deptos_avisos (
  aviso_id     uuid primary key,
  codigo       integer not null references public.deptos_codigos(codigo),
  asignado_at  timestamptz not null default now(),
  motivo       text not null check (motivo in ('nuevo', 'republicado', 'otro_aviso_mismo_depto', 'manual'))
);
create index deptos_avisos_codigo on public.deptos_avisos (codigo);

alter table public.deptos_codigos enable row level security;
alter table public.deptos_avisos enable row level security;
revoke all on public.deptos_codigos from anon, authenticated;
revoke all on public.deptos_avisos from anon, authenticated;

-- Un código no se borra ni cambia de número.
create or replace function public.deptos_codigos_inmutable() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then raise exception 'un código de depto no se borra'; end if;
  if new.codigo <> old.codigo then raise exception 'un código de depto no cambia de número'; end if;
  return new;
end $$;
create trigger deptos_codigos_inmutable before update or delete on public.deptos_codigos
  for each row execute function public.deptos_codigos_inmutable();

-- Un código libre al azar: 5 dígitos hasta que se use el 80 %, después 6. Nunca vecino de uno creado en las últimas 24 horas.
create or replace function public.nuevo_codigo_depto() returns integer
language plpgsql set search_path = public, pg_temp as $$
declare
  digitos integer := case when (select count(*) from deptos_codigos where codigo < 100000) >= 72000 then 6 else 5 end;
  base integer;
  c integer;
begin
  loop
    base := (10 ^ (digitos - 1))::integer;
    c := base + floor(random() * 9 * base)::integer;
    continue when exists (select 1 from deptos_codigos where codigo = c);
    continue when exists (select 1 from deptos_codigos where codigo in (c - 1, c + 1) and creado_at > now() - interval '1 day');
    return c;
  end loop;
end $$;

-- La asignación de cada noche (y la primera carga, en tandas). Lee avisos_evaluados y scraped_properties; escribe solo aquí.
-- `ventana_dias`: hasta cuándo un aviso igual de baja se toma como el mismo depto republicado (decisión 2).
-- `tolerancia`: diferencia de precio para tomar dos avisos activos como el mismo depto (decisión 1).
create or replace function public.asignar_codigos_deptos(limite integer default 5000, ventana_dias integer default 180, tolerancia numeric default 0.03)
returns table (nuevos integer, republicados integer, mismo_depto integer)
language plpgsql set search_path = public, pg_temp set plan_cache_mode = force_custom_plan as $$
#variable_conflict use_variable
declare
  a record;
  cod integer;
  n_nuevo integer := 0; n_rep integer := 0; n_mismo integer := 0;
begin
  -- Una corrida a la vez.
  if not pg_try_advisory_xact_lock(hashtext('asignar_codigos_deptos')) then
    nuevos := 0; republicados := 0; mismo_depto := 0; return next; return;
  end if;
  for a in
    select sp.id, sp.comuna, round(sp.lat, 5) as lat5, round(sp.lng, 5) as lng5, round(sp.superficie_m2)::integer as m2,
           sp.dormitorios, sp.banos, ae.precio_uf
    from avisos_evaluados ae
    join scraped_properties sp on sp.id = ae.aviso_id
    left join deptos_avisos da on da.aviso_id = sp.id
    where da.aviso_id is null and sp.is_active and sp.type = 'venta'
      and sp.condicion is distinct from 'nuevo' and sp.lat is not null and sp.lng is not null and sp.superficie_m2 is not null
    order by sp.created_at, sp.id
    limit limite
  loop
    cod := null;
    -- 1 · El mismo depto en otro aviso activo, con precio parecido (decisión 1).
    select dc.codigo into cod
    from deptos_codigos dc
    join deptos_avisos da2 on da2.codigo = dc.codigo
    join scraped_properties s2 on s2.id = da2.aviso_id and s2.is_active
    join avisos_evaluados e2 on e2.aviso_id = s2.id
    where dc.fusionado_en is null and dc.comuna = a.comuna and dc.lat5 = a.lat5 and dc.lng5 = a.lng5 and dc.m2 = a.m2
      and dc.dormitorios is not distinct from a.dormitorios and dc.banos is not distinct from a.banos
      and abs(e2.precio_uf - a.precio_uf) <= tolerancia * a.precio_uf
    order by dc.creado_at limit 1;
    if cod is not null then
      insert into deptos_avisos (aviso_id, codigo, motivo) values (a.id, cod, 'otro_aviso_mismo_depto');
      n_mismo := n_mismo + 1; continue;
    end if;
    -- 2 · Republicado: un código de la misma clave cuyos avisos están todos de baja, el último dentro de la ventana (decisión 2).
    select dc.codigo into cod
    from deptos_codigos dc
    where dc.fusionado_en is null and dc.comuna = a.comuna and dc.lat5 = a.lat5 and dc.lng5 = a.lng5 and dc.m2 = a.m2
      and dc.dormitorios is not distinct from a.dormitorios and dc.banos is not distinct from a.banos
      and not exists (select 1 from deptos_avisos d3 join scraped_properties s3 on s3.id = d3.aviso_id where d3.codigo = dc.codigo and s3.is_active)
      and exists (select 1 from deptos_avisos d4 join scraped_properties s4 on s4.id = d4.aviso_id
                  where d4.codigo = dc.codigo and s4.scraped_at >= now() - make_interval(days => ventana_dias))
    order by dc.creado_at desc limit 1;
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
  return next;
end $$;
revoke all on function public.asignar_codigos_deptos(integer, integer, numeric) from public, anon, authenticated;
revoke all on function public.nuevo_codigo_depto() from public, anon, authenticated;

-- Resolver un código (con su fusión) al aviso publicado de hoy: lo usa el chat y la pantalla.
create or replace function public.aviso_de_codigo(c integer)
returns table (codigo integer, aviso_id uuid, fusionado_de integer)
language plpgsql set search_path = public, pg_temp set plan_cache_mode = force_custom_plan as $$
#variable_conflict use_variable
declare destino integer := c; vuelta integer := 0;
begin
  while vuelta < 5 and exists (select 1 from deptos_codigos where deptos_codigos.codigo = destino and fusionado_en is not null) loop
    select fusionado_en into destino from deptos_codigos where deptos_codigos.codigo = destino;
    vuelta := vuelta + 1;
  end loop;
  return query
    select destino, da.aviso_id, case when destino <> c then c end
    from deptos_avisos da join scraped_properties sp on sp.id = da.aviso_id
    where da.codigo = destino
    order by sp.is_active desc, sp.scraped_at desc limit 1;
end $$;
revoke all on function public.aviso_de_codigo(integer) from public, anon, authenticated;
```

## 5. Riesgos

- **Colisiones**: no pasan. La clave primaria las impide y el trigger impide borrar o renumerar. El sorteo reintenta si el número está tomado, y con 80 % de uso pasa a seis dígitos, así que el reintento no se vuelve lento.
- **Un depto que cambia de aviso** (republicado, otra corredora): lo cubren los pasos 1 y 2 de la asignación. Lo que no cubren (superficie distinta, punto movido) termina como separación falsa y se arregla con la fusión.
- **Enlaces compartidos**: siguen usando el id del aviso (`?a=` en `enlace-compartido.ts`). El código es para leer y para escribir en el chat; no entra a las URLs. Un enlace viejo sigue andando.
- **Informes antiguos**: muestran el código de su aviso si lo tiene. No se reescribe ningún `results` guardado: el código se lee al dibujar.
- **Informes hechos a mano, sin aviso**: sin código (decisión 6).
- **Lo que Franco dijo antes**: un hilo guardado con «el de La Moneda» no cambia. Lo nuevo sale con el código.
- **Que se sepa cuántos hay**: el sorteo no revela ni el total ni el orden. La única pista es el paso a seis dígitos, que dice que se pasó el 80 % de los de cinco.
- **Un dígito mal escrito**: lo detecta la confirmación con lugar y precio. Si coincide con otro código real, la persona ve otro lugar y otro precio.

## 6. Qué se construiría después de aprobar

1. La migración de arriba, con la medición del plan y la verificación en `pg_temp`.
2. El cron `codigos-deptos`, después de la noche, y la primera carga en tandas.
3. El código en la tarjeta, la comparación (vista y tabla del chat), Mis deptos, el informe, la página del depto y los correos.
4. Pedir por código en el chat, antes del lector.
5. Un tier nuevo con mutaciones en rojo: formato, que no se repite ni se mueve, que no aparece sin lugar, la resolución en el chat sin modelo y la fusión.
