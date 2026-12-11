# El motor, tema 1: avisos mal publicados. Diseño (11-dic-2026)

> Diseño, no el cambio. Nada de esto está aplicado: ni la migración, ni la vista, ni el código. Todo se midió con SELECT y
> EXPLAIN sobre la base de producción (proyecto `mxcdyfslbgbipdistmhq`) el 11-dic-2026. El diagnóstico está en
> `docs/motor/avisos-mal-publicados-fase0.md`.

## 0. Lo que decidió Fabrizio

| # | Decisión |
|---|---|
| 1 | La referencia es **el radio**: `avisos_evaluados.venta` (`precioM2UF`, `n`), las ventas parecidas del radio que el motor ya usa. |
| 2 | El corte: el precio/m² del aviso **bajo 0,6×** el del radio, **con 10 o más comparables** de venta. |
| 3 | El aviso marcado **sale del mapa, igual que el arriendo sospechoso**, con cualquier veredicto. No hay estado «Por verificar». Queda en una **lista interna** con su motivo y sus cifras (precio/m², el del radio y la razón) para revisarlo. |
| 4–8 | Para después, sin tocar: corregir la comuna con polígonos, sacar la comuna declarada de los comparables, leer fichas, precios altos y terrazas. |

**La regla, en una línea** (la llamo «precio bajo el radio»):

```
venta.n >= 10  y  venta.precioM2UF > 0  y  m² > 0  y  precio_uf < 0,6 × venta.precioM2UF × m²
```

Se escribe como multiplicación y no como división (`precio_uf / m² < 0,6 × radio`) para que un m² en cero nunca divida.
Con `m² > 0` las dos formas son la misma.

## 1. Dónde va la marca

**Recomendación: el mismo predicado escrito en cada función SQL que hoy filtra `ae.arriendo_sospechoso is not true`, en la
línea siguiente.** Sin columna nueva, sin tocar la noche.

```sql
and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
```

Por qué así y no de otra forma:

| Opción | Veredicto | Motivo |
|---|---|---|
| Columna generada en `avisos_evaluados` | **No se puede** | El m² no está en `avisos_evaluados`: vive en `scraped_properties.superficie_m2`. Una columna generada solo ve su propia fila, y Postgres 17 no tiene columnas virtuales. |
| Columna que escribe la noche (`precio_bajo_radio boolean`) | **No** | Obliga a cambiar `evaluar-aviso.ts` y el cron, y la decisión fue no tocar la evaluación nocturna. Además la marca quedaría congelada hasta la siguiente corrida. |
| Función SQL auxiliar `precio_bajo_radio(ae, sp)` | **No** | Con `set search_path` (la regla del repo para funciones nuevas) no se inlinea: corre fila por fila y el planificador estima a ciegas. Sin `set search_path` rompe la regla de los advisors. |
| Filtro en TypeScript después de la RPC | **No** | Los conteos («convienen N», `deptos_conteo`) se hacen en SQL; filtrar en TS dejaría el número y el mapa en desacuerdo. Y hoy ningún filtro del arriendo sospechoso vive en TS: hay que esconderlo en el mismo lugar. |
| **Predicado en línea en cada función** | **Sí** | Es exactamente el patrón del arriendo sospechoso, así que se esconde en los mismos lugares por construcción. Se calcula de lo que la noche ya escribe (`venta`, `precio_uf`) y del m² del aviso, así que se actualiza solo cuando la noche reevalúa. Mismo plan, mismo número de páginas leídas (§5). |

El costo de repetir un predicado en trece funciones es que alguna quede sin él. Eso lo cubre la prueba del §6.1: toda función
que filtra el arriendo sospechoso tiene que filtrar también el precio bajo el radio, con el texto exacto.

**Espejo en TypeScript** (para los casos de borde del §3, no para el mapa): `src/lib/avisos/precio-bajo-radio.ts`.

```ts
// El aviso publicado muy bajo el precio de las ventas de su radio (decisión de Fabrizio, 11-dic-2026). Espejo EXACTO del
// predicado SQL de la migración 20261214_avisos_precio_bajo_radio: el tier PRECIO-BAJO-RADIO exige que las dos constantes
// coincidan con los literales del SQL.
export const PRECIO_BAJO_RADIO_FACTOR = 0.6;
export const PRECIO_BAJO_RADIO_MIN_N = 10;

export interface VentaRadio { precioM2UF?: number | null; n?: number | null }

/** Las cifras de la marca, o null si el aviso no la lleva (sin radio, con menos de 10 ventas o sobre el corte). */
export function precioBajoRadio(precioUF: number, m2: number, venta: VentaRadio | null | undefined):
  { precioM2UF: number; radioM2UF: number; razon: number; n: number } | null {
  const n = Number(venta?.n ?? 0), radio = Number(venta?.precioM2UF ?? 0);
  if (!(n >= PRECIO_BAJO_RADIO_MIN_N) || !(radio > 0) || !(m2 > 0) || !(precioUF > 0)) return null;
  if (!(precioUF < PRECIO_BAJO_RADIO_FACTOR * radio * m2)) return null;
  return { precioM2UF: precioUF / m2, radioM2UF: radio, razon: precioUF / m2 / radio, n };
}
```

**La noche no cambia.** Nada de esto escribe en `avisos_evaluados` ni en `scraped_properties`.

## 2. Dónde se esconde hoy el arriendo sospechoso (y dónde irá la marca nueva)

El filtro vive **solo en SQL**: ninguna línea de TypeScript mira `arriendo_sospechoso`. Son trece funciones vivas, todas con
los alias `sp` y `ae` y con el filtro exactamente una vez. Las leí del catálogo (`pg_get_functiondef`), no de las migraciones:
los catch-tests de hoy leen migraciones viejas (ver §6.1).

| Superficie | Función TS (archivo) | RPC | Última definición en el repo |
|---|---|---|---|
| **Mapa** (/explorar, vista de 30 años) | `todosDeLaNoche` (`src/lib/explorar/portal-servidor.ts:83`) vía `nocheExplorar` (`portal-cache.ts`) | `explorar_mapa_todos` | `20261125_explorar_mapa_todos_tramos.sql` |
| Mapa, «se puede negociar» | `negociablesDeLaNoche` (`portal-servidor.ts:108`) | `explorar_negociar` | `20261102_planes_a_medida_ter.sql` |
| Mapa, plazo menor a 30 | `universoDeLaNoche` (`portal-servidor.ts:59`) | `explorar_mapa` | `20261102_planes_a_medida.sql` |
| Mapa, otras combinaciones de filtros | `universoYCapaCalculados` (`portal-servidor.ts:199`) y `pinesCalculados` (`src/lib/explorar/servidor.ts:217`) | `explorar_universo_liviano` | `20261102_planes_a_medida.sql` |
| Pines del flujo anterior y mapa del dashboard | `pinesDeLaNoche` (`servidor.ts:106`), `mapa-casa-servidor.ts:71` | `explorar_pines` (y `explorar_conteo`, que es `count(*)` de ella y no lo llama nadie) | `20261102_planes_a_medida_bis.sql` |
| **«Convienen N»** del mapa (landing, /deptos) | `guardarConvienenMapa` (`src/lib/explorar/convienen-guardado.ts:40`), lo llama el cron al terminar la noche | `explorar_mapa` / `explorar_mapa_todos` | (las de arriba) |
| «Convienen N» en /explorar | `cifras-noche.ts:25`, cuenta el universo que se dibuja | (el del mapa) | |
| **Cuentas de /deptos** y resumen de la noche | `contarEnVivo` (`src/lib/deptos/servidor.ts:68`), `guardarConteosDeLaNoche` (:104), `rangoConMasPublicados` (:141), `calcularResumenDeLaNoche` (:174) | `deptos_conteo` | `20261102_planes_a_medida.sql` |
| «Sin oferta» del dashboard | `src/lib/casa/sin-oferta-servidor.ts:32` | `deptos_conteo` | |
| **Lista** de /deptos | `primerosDeptos` (`deptos/servidor.ts:248`) | `deptos_candidatos` | `20261102_planes_a_medida_bis.sql` |
| Invierte: el más barato | `perfil-servidor.ts:196` | `deptos_candidatos` | |
| **Selección semanal** (correo) | `prepararSeleccion` → `leerCandidatos` (`src/lib/guia/semanal-servidor.ts:167`) | `semanal_candidatos` | `20261102_planes_a_medida_bis.sql` |
| Semanal de renta corta | `prepararSeleccionStr` (`semanal-str-servidor.ts:299`) | `semanal_candidatos_str` | `20261102_planes_a_medida_bis.sql` |
| Aviso inmediato | `prepararSeleccion` con `nuevosDesde` (`semanal-servidor.ts:163`) | `inmediato_candidatos` | `20261026_inmediato_planes.sql` |
| Aviso inmediato, renta corta | `semanal-str-servidor.ts:296` | `inmediato_candidatos_str` | `20261026_pauta_arreglos.sql` |
| Guía de búsqueda | `candidatosGuia` (`src/lib/guia/guia-servidor.ts:135`) | `guia_candidatos` | `20261102_planes_a_medida_bis.sql` |
| **Sus 3** (asesoría) y **lo que Franco propone** | `universoAsesoria` (`src/lib/asesoria/servidor.ts:37`) → `elegirTres`; Franco: `universoRapido` (`franco-conversa/datos-servidor.ts:51`) → `base/decidir.ts:267` | `asesoria_candidatos` | `20261127_asesoria_plazos_cortos_2_funcion.sql` |
| **Páginas de comunas** | `fetchAllRows` (`src/lib/data/comunas-seo.ts:365`) | **ninguna** | — |

**Páginas de comunas: no aplica.** `/comunas/[slug]` no lee `avisos_evaluados` ni ninguna de estas funciones: calcula sus
cifras directo de `scraped_properties` con `ventaPlausible` (`comunas-seo.ts:477`), y hoy tampoco esconde el arriendo
sospechoso. Su único lazo es el enlace «Ver los deptos» a /deptos, que sí queda filtrado. Llevar la marca ahí es otro cambio
(recalcular las medianas de comuna sin los avisos marcados) y no lo propongo en este paso.

**Funciones que NO filtran el arriendo sospechoso** y quedan como están:

- `aviso_de_codigo`: resuelve un código F-…; ver §3.
- `explorar_filas_para_sonda`: recibe ids que ya salieron del universo filtrado.
- `relleno_publicadores_candidatos`: la cola interna del relleno de publicadores, no muestra nada.
- `invierte_alternativas`: no mira el arriendo sospechoso, pero **ya tiene su propia marca de precio bajo**, más estricta y
  sin mínimo de comparables: `ev.precio_uf / c_sp.superficie_m2 < 0.65 * (ev.venta->>'precioM2UF')`
  (`20261127_alternativas_pin_sospechoso.sql:108`). **Pregunta para Fabrizio** (§8): dejar los dos cortes o alinearla a
  0,6 con 10 ventas. No la incluyo en la migración.
- Sobrecargas viejas en `language sql` de `deptos_candidatos` (7 argumentos) y `deptos_conteo` (5 argumentos): siguen en la
  base, ningún archivo de `src` las llama. Las dejo como están; borrarlas es un cambio aparte.

## 3. Casos de borde

Hoy hay **94 avisos marcados** en `avisos_evaluados` (93 activos de la última semana; la cifra se mueve unas unidades entre
corridas porque la noche reevalúa). Cuántos tiene ya alguien, contados el 11-dic-2026:

| Dónde | Avisos marcados | De cuentas de prueba |
|---|---:|---:|
| Mis deptos (`explorar_guardados`) | 1 | 1 |
| Sus 3 de la asesoría (`inv_perfiles.elegidos`) | 2 perfiles | 2 |
| Invierte, deptos elegidos (`inv_deptos`) | 3 | 3 |
| Invierte, orden firmada (`inv_ordenes`) | 1–2 | marcadas `es_prueba` |
| Invierte, inscripciones (`invierte_inscripciones`) | 2 | (no se contó por cuenta) |

Ninguna persona real tiene hoy un aviso marcado en sus deptos ni en una orden. Igual hay que decidir qué pasa cuando ocurra.

| Caso | Qué pasa hoy con un arriendo sospechoso (y pasaría con la marca, sin tocar TS) | Propuesta |
|---|---|---|
| **Sus 3** (asesoría) | `mi-perfil-servidor.ts:77` cruza `elegidos` con `universoAsesoria`: el aviso desaparece de sus deptos en 10 minutos como mucho (caché) y los 3 nuevos no lo traen. | **Nada.** Ya se comporta como el mapa. |
| **Lo que Franco propone** | Sale de `universoAsesoria`: queda fuera solo. | **Nada.** |
| **Mis deptos** | `guardadosParaCasa` (`guardados-servidor.ts:28`) lee el veredicto directo de `avisos_evaluados`: se sigue viendo, con «Comprar» si lo tiene. | **Se queda en Mis deptos** (lo guardó la persona), **pero sin el veredicto**: con `precioBajoRadio` se muestra «Precio por revisar» en vez de «Comprar». No es un estado del mapa, solo evita afirmar un veredicto sobre un precio que creemos mal escrito. Cambio de TS, para el goal de implementación. |
| **Informe comprado** | El informe vive en `analisis` y no vuelve a leer `avisos_evaluados`. | **Nada.** Lo pagado no se toca. |
| **«Analizar este»** (guía) | `leerAvisoGuia` (`analizar-servidor.ts:46`) solo exige venta, activo y con coordenadas: analiza y cobra. | **Pregunta para Fabrizio** (§8): dejarlo así (lo eligió la persona y el informe dice su propia cifra), o avisar antes de cobrar. Mi recomendación: dejarlo así; desde el mapa ya no se llega a él. |
| **Invierte con Franco, depto elegido u orden firmada** | `depto-servidor.ts`, `ficha-depto-servidor.ts`, `lectura-franco-servidor.ts`, `vigilancia-servidor.ts` leen directo: todo sigue igual. Las opciones previas se revalidan solo por `veredicto_20` y el tope (`perfil-servidor.ts:300`). | **Nada en la pantalla de la persona.** Una orden firmada no se cae por una marca automática. Lo que sí: la lista interna (§4) marca cuáles tienen inscripción, depto u orden, para que Claude los revise primero y Fabrizio decida caso a caso. |
| **Código F-…** («muéstrame el F-48213») | `aviso_de_codigo` (`20261213_codigos_deptos.sql:233`) da `publicado` si el aviso está activo y evaluado. `resolverCodigos` lo da por «existe» y `pinesDelServidor` lo dibuja con su `veredicto_20` crudo: **aparece como pin «Comprar» aunque el mapa lo esconda**. | **Pregunta para Fabrizio** (§8). Mi recomendación: el pedido explícito se respeta (se muestra el depto, que la persona ya tiene), pero el pin va sin «Comprar», con `precioBajoRadio`, igual que en Mis deptos. La alternativa es responder «ese depto no está en el mapa». |
| **Comparar en Franco** | `columnasDelServidor` (`comparar-mapa-servidor.ts:56`) toma el veredicto directo y lo clasifica «comprar». | Igual que el código: sin «Comprar» si lleva la marca. |
| **Enlace compartido** | Con veredicto, si no está en el universo filtrado queda «no da» (`compartir-servidor.ts:84`). Pero con tope usa `negociar_20` crudo (:89) y puede decir «negociado». | Aplicar `precioBajoRadio` en la rama del tope. Cambio chico de TS. |
| **Selección semanal ya armada** | `itemsVigentes` / `avisosCaidos` (`semanal-servidor.ts:460-716`) solo revisan que la fila exista y no esté despublicada: una selección armada antes de la marca la sigue mostrando. | Sumar `precioBajoRadio` a ese chequeo (sale como «ya no está»). Cambio chico de TS. |
| **Pegar el enlace del aviso y analizar a mano** | **No existe ese flujo.** El wizard es de ingreso manual: la persona escribe precio y m², y el informe usa sus cifras, no `avisos_evaluados`. | **Nada.** Si la persona escribe un precio que está bajo el radio, el informe lo dice con su propia cifra de precio contra la zona. |

Los cambios de TypeScript de esta tabla son para el goal de implementación. La migración del §5 sola ya cumple la decisión 3:
saca el aviso del mapa, de la lista, de las cuentas, del semanal, de sus 3 y de lo que Franco propone.

## 4. La lista interna

Una vista de solo lectura, **cerrada a `anon` y `authenticated`**: solo el service role la ve. Con `security_invoker` para no
caer en el advisor de vistas que corren como su dueño. Trae el motivo y las cifras que pidió Fabrizio, y dónde ya lo tiene
alguien, para revisar primero lo que toca a una persona.

```sql
create or replace view public.avisos_precio_bajo_radio
with (security_invoker = true) as
select
  ae.aviso_id,
  sp.comuna,
  coalesce(sp.condicion, 'usado') as condicion,
  round(ae.precio_uf)::int as precio_uf,
  sp.superficie_m2 as m2,
  round(ae.precio_uf / sp.superficie_m2, 1) as precio_m2_uf,
  round((ae.venta->>'precioM2UF')::numeric, 1) as radio_m2_uf,
  round(ae.precio_uf / sp.superficie_m2 / (ae.venta->>'precioM2UF')::numeric, 2) as razon,
  (ae.venta->>'n')::int as comparables,
  (ae.venta->>'radio')::int as radio_m,
  'precio/m² bajo 0,6× el de las ventas de su radio' as motivo,
  ae.veredicto_20, ae.veredicto_30, ae.score_20,
  ae.arriendo_sospechoso,
  pa.estado as publicacion,
  sp.is_active, sp.scraped_at,
  exists (select 1 from inv_ordenes o where o.aviso_id = ae.aviso_id::text) as con_orden,
  exists (select 1 from inv_deptos d where d.aviso_id = ae.aviso_id::text) as en_invierte,
  exists (select 1 from invierte_inscripciones i where i.aviso_id = ae.aviso_id::text) as con_inscripcion,
  exists (select 1 from explorar_guardados g where g.aviso_id = ae.aviso_id) as guardado,
  ae.evaluado_at
from avisos_evaluados ae
join scraped_properties sp on sp.id = ae.aviso_id
left join publicacion_avisos pa on pa.aviso_id = ae.aviso_id
where coalesce((ae.venta->>'n')::numeric, 0) >= 10
  and (ae.venta->>'precioM2UF')::numeric > 0
  and sp.superficie_m2 > 0
  and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2;

revoke all on public.avisos_precio_bajo_radio from anon, authenticated;
comment on view public.avisos_precio_bajo_radio is
  'Avisos que el mapa esconde por precio bajo el radio (decisión de Fabrizio, 11-dic-2026). Solo service role. Mismo predicado que las funciones de 20261214_avisos_precio_bajo_radio.';
```

Tipos leídos del catálogo el 11-dic-2026: `inv_ordenes.aviso_id`, `inv_deptos.aviso_id` e
`invierte_inscripciones.aviso_id` son `text`; `explorar_guardados.aviso_id` y `publicacion_avisos.aviso_id` son `uuid`. Por eso
las tres primeras comparan con `ae.aviso_id::text`.

Cómo la revisa Claude: `select * from avisos_precio_bajo_radio where is_active order by con_orden desc, en_invierte desc,
razon`. Si después se quiere en `/admin/operacion`, es un componente que lee esta vista con el service role. No lo propongo
en este paso.

## 5. La migración (sin aplicar)

Archivo propuesto: `supabase/migrations/20261214_avisos_precio_bajo_radio.sql` (la última del repo es
`20261213_codigos_deptos.sql`). Cada función es su definición viva de hoy, leída con `pg_get_functiondef` el 11-dic-2026,
**con una sola línea agregada**: el predicado, justo después de `ae.arriendo_sospechoso is not true`. No cambia nada más: ni
los argumentos, ni el retorno, ni los `set`. Por eso no hace falta repetir los `revoke`/`grant`: `create or replace` conserva
los permisos.

### 5.1 Encabezado de la migración

```sql
-- ─────────────────────────────────────────────────────────────────────────────
-- AVISOS CON PRECIO BAJO EL RADIO (decisión de Fabrizio, 11-dic-2026; diseño en docs/motor/avisos-mal-publicados-diseno.md).
-- El aviso cuyo precio/m² queda bajo 0,6× el de las ventas parecidas de su radio (avisos_evaluados.venta, con 10 o más
-- comparables) sale del mapa, de la lista, de las cuentas, del semanal, del aviso inmediato, de la guía, de sus 3 y de lo que
-- Franco propone, igual que el arriendo sospechoso. Mismo predicado en las trece funciones que hoy filtran
-- `ae.arriendo_sospechoso is not true`, en la línea siguiente. Se calcula de lo que la noche ya escribe: la noche no cambia.
-- `is not true` y no `not (...)`: un aviso sin radio (venta NULL) da NULL y tiene que quedarse.
--
-- MEDIDO (11-dic-2026, EXPLAIN (ANALYZE, BUFFERS) sobre producción, 26 comunas, desde = now() - 7 días, dorms 0-4, sin tope):
--   deptos_conteo, la consulta de hoy:            128 ms · 17.431 páginas · Hash Join + Hash Anti Join
--   deptos_conteo, la consulta con el predicado:  163 ms · 17.431 páginas · el MISMO plan; el predicado va como Join Filter
--                                                 (75 filas fuera). Los 35 ms son leer el jsonb `venta` de ~20 mil filas.
--   deptos_conteo, la función de hoy:             110 ms · 18.390 páginas (plpgsql + force_custom_plan)
--   Las trece ya son plpgsql. Once tienen force_custom_plan. inmediato_candidatos e inmediato_candidatos_str no lo tienen y no
--   lo necesitan: arman su consulta con `return query execute`, que planifica con los valores en cada llamada.
--
-- SALIDA IDÉNTICA SALVO LOS MARCADOS (verificado el 11-dic-2026 con SELECT, para explorar_mapa_todos pie 20): hoy 18.851 filas.
--   Lo que sale es exactamente el conjunto marcado dentro de ese universo: 76 avisos (71 COMPRAR, 0 negociables, 5 del resto).
--   Ninguna fila cambia de contenido: el predicado solo quita filas.
--   Al aplicar, repetir la verificación con la función nueva en pg_temp (procedimiento en el diseño, §5.3).
-- ─────────────────────────────────────────────────────────────────────────────
```

### 5.2 Las trece funciones

La línea agregada está marcada con `-- ← precio bajo el radio` solo en este documento. **En la migración va sin ese
comentario**, para que el texto de la función sea el de hoy más la línea, y nada más.

```sql
CREATE OR REPLACE FUNCTION public.asesoria_candidatos(p_comunas text[], p_desde timestamp without time zone, p_tope numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_array(
        sp.id, sp.comuna, round(sp.lat::numeric, 6), round(sp.lng::numeric, 6),
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
        round(ae.precio_uf)::int, ae.score_20, nullif(ae.arriendo->>'monto', '')::numeric::integer,
        ae.flujo_20, ae.flujo_20_25, ae.flujo_20_20, ae.flujo_20_15,
        ae.veredicto_20_25 is not distinct from 'COMPRAR',
        ae.veredicto_20_20 is not distinct from 'COMPRAR',
        ae.veredicto_20_15 is not distinct from 'COMPRAR')
      order by ae.score_20 desc nulls last, sp.id), '[]'::jsonb)
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.condicion is distinct from 'nuevo'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= p_desde
      and (p_comunas is null or cardinality(p_comunas) = 0 or sp.comuna = any(p_comunas))
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
      and pa.estado is distinct from 'despublicado'
      and ae.veredicto_20 = 'COMPRAR'
      and (p_tope is null or ae.precio_uf <= p_tope)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.deptos_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, max_filas integer, plazo integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer, flujo integer, pub_estado text, pub_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
    case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
    sp.banos, coalesce(sp.condicion, 'usado'),
    sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
    ae.gastos_comunes, ae.mediana_comuna,
    case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end) else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end) else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end,
    pa.estado, pa.chequeado_at
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  left join publicacion_avisos pa on pa.aviso_id = sp.id
  where sp.is_active = true
    and sp.type = 'venta'
    and sp.lat is not null and sp.lng is not null
    and sp.scraped_at >= desde
    and sp.comuna = any(comunas)
    and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
    and ae.precio_uf between uf_min and uf_max
    and ae.arriendo is not null
    and ae.arriendo_sospechoso is not true
    and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
    and (pa.estado is distinct from 'despublicado')
    and (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) = 'COMPRAR'
  order by (case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end) else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end) desc nulls last, sp.id
  limit max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.deptos_conteo(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, plazo integer)
 RETURNS TABLE(comuna text, total integer, comprar_20 integer, comprar_30 integer, sin_estandar integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.comuna, count(*)::int,
    count(*) filter (where (case when plazo = 30 then ae.veredicto_20 else ae.veredicto_20_25 end) = 'COMPRAR')::int,
    count(*) filter (where (case when plazo = 30 then ae.veredicto_30 else ae.veredicto_30_25 end) = 'COMPRAR')::int,
    count(*) filter (where (case when plazo = 30 then ae.veredicto_20 else ae.veredicto_20_25 end) is null)::int
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  where sp.is_active = true
    and sp.type = 'venta'
    and sp.lat is not null and sp.lng is not null
    and sp.scraped_at >= desde
    and sp.comuna = any(comunas)
    and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
    and ae.precio_uf between uf_min and uf_max
    and ae.arriendo is not null
    and ae.arriendo_sospechoso is not true
    and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
    and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
  group by sp.comuna;
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_mapa(comunas text[], desde timestamp without time zone, pie integer, plazo integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return (
  select coalesce(jsonb_agg(jsonb_build_array(u.id, u.comuna, u.lat, u.lng, u.m2, u.dormitorios, u.banos, u.precio, u.score, u.flujo, u.arriendo, u.condicion, u.alta)
    order by u.score desc nulls last, u.id), '[]'::jsonb)
  from (
    select sp.id, sp.comuna, round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, round(ae.precio_uf)::int as precio,
      case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
           else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end as score,
      case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end)
           else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end as flujo,
      nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= desde
      and sp.comuna = any(comunas)
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
      and (pa.estado is distinct from 'despublicado')
      and (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
                else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) = 'COMPRAR'
  ) u
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_mapa_todos(comunas text[], desde timestamp without time zone, pie integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
declare
  v_uf numeric;
  cortes_arriendo constant numeric[] := array[250000,300000,350000,400000,450000,500000,550000,600000,700000,800000,900000,1000000,1200000,1400000,1600000,1800000,2000000,2500000,3000000,3500000,4000000,5000000,6000000];
  cortes_cap constant numeric[] := array[2.5,2.75,3,3.25,3.5,3.75,4,4.25,4.5,4.75,5,5.25,5.5,5.75,6,6.25,6.5,6.75,7,7.25,7.5,7.75,8];
  cortes_flujo constant numeric[] := array[-1500000,-1000000,-750000,-500000,-400000,-300000,-250000,-200000,-150000,-100000,-75000,-50000,-25000,0,25000,50000,75000,100000,150000,200000,300000,500000,1000000];
begin
  select value::text::numeric into v_uf from config where key = 'uf_value';
  return (
    with recursive cadena as (
      select g.nuevo_id as id, g.viejo_id as ancestro, array[g.nuevo_id, g.viejo_id] as visto
      from avisos_gemelos g
      union all
      select c.id, g.viejo_id, c.visto || g.viejo_id
      from cadena c join avisos_gemelos g on g.nuevo_id = c.ancestro
      where not (g.viejo_id = any(c.visto)) and cardinality(c.visto) < 30
    ),
    alta_cadena as (
      select c.id, min(v.created_at) as alta
      from cadena c join scraped_properties v on v.id = c.ancestro
      group by c.id
    )
    select coalesce(jsonb_agg(jsonb_build_array(
        u.id, u.comuna, u.lat, u.lng, u.m2, u.dormitorios, u.banos, u.precio, u.v,
        case when u.v = 2 then null else u.score end,
        case when u.v = 2 then null else u.flujo end,
        case when u.v = 2 then null else u.arriendo end,
        u.alta,
        case when u.v = 2 then null else u.nd end,
        case when u.v = 2 then null else u.np end,
        width_bucket(u.arriendo, cortes_arriendo),
        case when v_uf > 0 and u.precio > 0 then width_bucket(round(u.arriendo * 12 / (u.precio * v_uf) * 100, 2), cortes_cap) end,
        width_bucket(u.flujo, cortes_flujo))
      order by u.v, u.score desc nulls last, u.id), '[]'::jsonb)
    from (
      select sp.id, sp.comuna,
        round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
        sp.banos, round(ae.precio_uf)::int as precio,
        case
          when (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) = 'COMPRAR' then 0
          when (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) = 'AJUSTA SUPUESTOS'
               and (case when pie = 30 then ae.negociar_30 else ae.negociar_20 end) is not null then 1
          else 2 end as v,
        case when pie = 30 then ae.score_30 else ae.score_20 end as score,
        case when pie = 30 then ae.flujo_30 else ae.flujo_20 end as flujo,
        nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
        floor(extract(epoch from least(sp.created_at, coalesce(ac.alta, sp.created_at))))::bigint as alta,
        ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'d')::numeric as nd,
        ((case when pie = 30 then ae.negociar_30 else ae.negociar_20 end)->>'p')::numeric::integer as np
      from scraped_properties sp
      join avisos_evaluados ae on ae.aviso_id = sp.id
      left join publicacion_avisos pa on pa.aviso_id = sp.id
      left join alta_cadena ac on ac.id = sp.id
      where sp.is_active = true
        and sp.type = 'venta'
        and sp.condicion is distinct from 'nuevo'
        and sp.lat is not null and sp.lng is not null
        and sp.scraped_at >= desde
        and sp.comuna = any(comunas)
        and ae.arriendo is not null
        and ae.arriendo_sospechoso is not true
        and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
        and pa.estado is distinct from 'despublicado'
        and (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) is not null
    ) u
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_negociar(comunas text[], desde timestamp without time zone, pie integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
declare
  resultado jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_array(u.id, u.comuna, u.lat, u.lng, u.m2, u.dormitorios, u.banos, u.precio, u.score, u.flujo,
      u.arriendo, u.condicion, u.alta, (u.neg->>'d')::numeric, (u.neg->>'p')::numeric::integer, (u.neg->>'s')::numeric::integer,
      (u.neg->>'f')::numeric::integer)
    order by (u.neg->>'d')::numeric, u.id), '[]'::jsonb)
  into resultado
  from (
    select sp.id, sp.comuna, round(sp.lat::numeric, 6) as lat, round(sp.lng::numeric, 6) as lng, round(sp.superficie_m2)::int as m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, round(ae.precio_uf)::int as precio,
      case when pie = 30 then ae.score_30 else ae.score_20 end as score,
      case when pie = 30 then ae.flujo_30 else ae.flujo_20 end as flujo,
      nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta,
      case when pie = 30 then ae.negociar_30 else ae.negociar_20 end as neg
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= desde
      and sp.comuna = any(comunas)
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
      and (pa.estado is distinct from 'despublicado')
      and (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end) = 'AJUSTA SUPUESTOS'
      and (case when pie = 30 then ae.negociar_30 else ae.negociar_20 end) is not null
  ) u;
  return resultado;
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_pines(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, pie integer, plazo integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, precio_uf numeric, veredicto text, score integer, flujo integer, arriendo integer, pub_estado text, pub_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
    case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
    sp.banos, ae.precio_uf,
    case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
         else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
         else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end,
    case when plazo = 30 then (case when pie = 30 then ae.flujo_30 else ae.flujo_20 end)
         else (case when pie = 30 then ae.flujo_30_25 else ae.flujo_20_25 end) end,
    nullif(ae.arriendo->>'monto', '')::numeric::integer,
    pa.estado, pa.chequeado_at
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  left join publicacion_avisos pa on pa.aviso_id = sp.id
  where sp.is_active = true
    and sp.type = 'venta'
    and sp.lat is not null and sp.lng is not null
    and sp.scraped_at >= desde
    and sp.comuna = any(comunas)
    and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
    and ae.precio_uf between uf_min and uf_max
    and ae.arriendo is not null
    and ae.arriendo_sospechoso is not true
    and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
    and (pa.estado is distinct from 'despublicado')
    and (case when plazo = 30 then (case when pie = 30 then ae.veredicto_30 else ae.veredicto_20 end)
              else (case when pie = 30 then ae.veredicto_30_25 else ae.veredicto_20_25 end) end) = 'COMPRAR'
  order by (case when plazo = 30 then (case when pie = 30 then ae.score_30 else ae.score_20 end)
                 else (case when pie = 30 then ae.score_30_25 else ae.score_20_25 end) end) desc nulls last, sp.id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.explorar_universo_liviano(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, clave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return (
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', u.id, 'comuna', u.comuna, 'lat', u.lat, 'lng', u.lng, 'superficie_m2', u.superficie_m2, 'dormitorios', u.dormitorios,
    'banos', u.banos, 'precio_uf', u.precio_uf, 'arriendo_monto', u.arriendo_monto, 'evaluado_at', u.evaluado_at, 'combo', u.combo,
    'pub_estado', u.pub_estado, 'pub_at', u.pub_at, 'condicion', u.condicion, 'alta', u.alta
  ) order by u.id), '[]'::jsonb)
  from (
    select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, ae.precio_uf, nullif(ae.arriendo->>'monto', '')::numeric::integer as arriendo_monto,
      ae.evaluado_at, ae.combos -> clave as combo, pa.estado as pub_estado, pa.chequeado_at as pub_at,
      sp.condicion, floor(extract(epoch from sp.created_at))::bigint as alta
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    left join publicacion_avisos pa on pa.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= desde
      and sp.comuna = any(comunas)
      and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
      and ae.precio_uf between uf_min and uf_max
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
      and (pa.estado is distinct from 'despublicado')
  ) u
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.guia_candidatos(center_lat double precision, center_lng double precision, radius_meters integer, prop_dorms integer, m2_min numeric, m2_max numeric, uf_min numeric, uf_max numeric, desde timestamp without time zone, max_filas integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, distance_meters double precision, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, contribuciones integer, mediana_comuna jsonb, publicado_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2, sp.dormitorios, sp.banos, coalesce(sp.condicion, 'usado'),
    sp.direccion, sp.fecha_entrega, sp.url,
    st_distance(sp.location, st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography) as distance_meters,
    ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta, ae.gastos_comunes, ae.contribuciones,
    ae.mediana_comuna,
    (select pa.chequeado_at from publicacion_avisos pa where pa.aviso_id = sp.id and pa.estado = 'publicado')
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  where sp.is_active = true
    and sp.type = 'venta'
    and sp.location is not null
    and sp.scraped_at >= desde
    and sp.dormitorios = prop_dorms
    and sp.superficie_m2 between m2_min and m2_max
    and ae.precio_uf between uf_min and uf_max
    and ae.arriendo is not null
    and ae.arriendo_sospechoso is not true
    and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
    and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
    and st_dwithin(sp.location, st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography, radius_meters)
  order by distance_meters, sp.id
  limit max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.inmediato_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, nuevos_desde timestamp without time zone, max_filas integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  return query execute $q$
    select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
      sp.banos, coalesce(sp.condicion, 'usado'),
      sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
      ae.gastos_comunes, ae.mediana_comuna, greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0))
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.created_at >= $5
      and sp.comuna = any($1)
      and (sp.dormitorios = any($2) or (0 = any($2) and public.es_estudio(sp.dormitorios, sp.titulo)))
      and ae.precio_uf between $3 and $4
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
      and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
    order by greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) desc, sp.id
    limit $6
  $q$ using comunas, dorms, uf_min, uf_max, nuevos_desde, max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.inmediato_candidatos_str(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, nuevos_desde timestamp without time zone, por_celda integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  return query execute $q$
    select x.id, x.comuna, x.lat, x.lng, x.superficie_m2, x.dormitorios, x.banos, x.condicion, x.direccion, x.fecha_entrega,
      x.url, x.precio_uf, x.antiguedad_anios, x.antiguedad_origen, x.arriendo, x.venta, x.gastos_comunes, x.mediana_comuna,
      x.score_cron
    from (
      select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
        case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
        sp.banos, coalesce(sp.condicion, 'usado') as condicion,
        sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
        ae.gastos_comunes, ae.mediana_comuna, greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) as score_cron,
        row_number() over (
          partition by sp.comuna, case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end
          order by ae.precio_uf asc, sp.id
        ) as rn
      from scraped_properties sp
      join avisos_evaluados ae on ae.aviso_id = sp.id
      where sp.is_active = true
        and sp.type = 'venta'
        and sp.lat is not null and sp.lng is not null
        and sp.created_at >= $5
        and sp.comuna = any($1)
        and (sp.dormitorios = any($2) or (0 = any($2) and public.es_estudio(sp.dormitorios, sp.titulo)))
        and ae.precio_uf between $3 and $4
        and ae.arriendo is not null
        and ae.arriendo_sospechoso is not true
        and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
        and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
    ) x
    where x.rn <= $6
    order by x.precio_uf asc, x.id
  $q$ using comunas, dorms, uf_min, uf_max, nuevos_desde, por_celda;
end;
$function$;

CREATE OR REPLACE FUNCTION public.semanal_candidatos(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, max_filas integer, plazo integer DEFAULT 30)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
    case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end,
    sp.banos, coalesce(sp.condicion, 'usado'),
    sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
    ae.gastos_comunes, ae.mediana_comuna,
    case when plazo <= 27
      then greatest(coalesce(ae.score_20_25, 0), coalesce(ae.score_30_25, 0))
      else greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) end
  from scraped_properties sp
  join avisos_evaluados ae on ae.aviso_id = sp.id
  where sp.is_active = true
    and sp.type = 'venta'
    and sp.lat is not null and sp.lng is not null
    and sp.scraped_at >= desde
    and sp.comuna = any(comunas)
    and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
    and ae.precio_uf between uf_min and uf_max
    and ae.arriendo is not null
    and ae.arriendo_sospechoso is not true
    and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
    and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
  order by case when plazo <= 27
      then greatest(coalesce(ae.score_20_25, 0), coalesce(ae.score_30_25, 0))
      else greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) end desc, sp.id
  limit max_filas;
end;
$function$;

CREATE OR REPLACE FUNCTION public.semanal_candidatos_str(comunas text[], dorms integer[], uf_min numeric, uf_max numeric, desde timestamp without time zone, por_celda integer)
 RETURNS TABLE(id uuid, comuna text, lat numeric, lng numeric, superficie_m2 numeric, dormitorios integer, banos integer, condicion text, direccion text, fecha_entrega text, url text, precio_uf numeric, antiguedad_anios integer, antiguedad_origen text, arriendo jsonb, venta jsonb, gastos_comunes integer, mediana_comuna jsonb, score_cron integer)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
 SET plan_cache_mode TO 'force_custom_plan'
AS $function$
#variable_conflict use_variable
begin
  return query
  select x.id, x.comuna, x.lat, x.lng, x.superficie_m2, x.dormitorios, x.banos, x.condicion, x.direccion, x.fecha_entrega,
    x.url, x.precio_uf, x.antiguedad_anios, x.antiguedad_origen, x.arriendo, x.venta, x.gastos_comunes, x.mediana_comuna,
    x.score_cron
  from (
    select sp.id, sp.comuna, sp.lat, sp.lng, sp.superficie_m2,
      case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end as dormitorios,
      sp.banos, coalesce(sp.condicion, 'usado') as condicion,
      sp.direccion, sp.fecha_entrega, sp.url, ae.precio_uf, ae.antiguedad_anios, ae.antiguedad_origen, ae.arriendo, ae.venta,
      ae.gastos_comunes, ae.mediana_comuna, greatest(coalesce(ae.score_20, 0), coalesce(ae.score_30, 0)) as score_cron,
      row_number() over (
        partition by sp.comuna, case when public.es_estudio(sp.dormitorios, sp.titulo) then 0 else sp.dormitorios end
        order by ae.precio_uf asc, sp.id
      ) as rn
    from scraped_properties sp
    join avisos_evaluados ae on ae.aviso_id = sp.id
    where sp.is_active = true
      and sp.type = 'venta'
      and sp.lat is not null and sp.lng is not null
      and sp.scraped_at >= desde
      and sp.comuna = any(comunas)
      and (sp.dormitorios = any(dorms) or (0 = any(dorms) and public.es_estudio(sp.dormitorios, sp.titulo)))
      and ae.precio_uf between uf_min and uf_max
      and ae.arriendo is not null
      and ae.arriendo_sospechoso is not true
      and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0 and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true  -- ← precio bajo el radio
      and not exists (select 1 from publicacion_avisos pd where pd.aviso_id = sp.id and pd.estado = 'despublicado')
  ) x
  where x.rn <= por_celda
  order by x.precio_uf asc, x.id;
end;
$function$;
```

**Un detalle de `semanal_candidatos_str` e `inmediato_candidatos_str`**: eligen los más baratos de cada comuna y tipología
(`row_number() ... order by ae.precio_uf asc`). Un aviso con el precio mal escrito es justo el «más barato» y hoy le quita el
cupo a uno de verdad. El predicado va dentro de la subconsulta, antes del `row_number`, así que el cupo pasa al siguiente.
Por eso no va afuera.

### 5.3 Cómo se aplica y se verifica (lo hace Claude)

1. **Guardar las definiciones de hoy** de las trece: `select proname, pg_get_functiondef(oid) from pg_proc where ...`.
2. **Probar la versión nueva en `pg_temp` antes de reemplazar nada.** Por cada función: el mismo `create function` con
   `pg_temp.` en vez de `public.`. Después, con los argumentos reales de cada llamador (las 26 comunas del mapa,
   `desde = now() - interval '7 days'`, pie 20 y 30, plazo 30 y 25):
   ```sql
   -- lo que la nueva saca tiene que ser exactamente lo marcado; lo que deja, idéntico a hoy
   with hoy as (select * from public.deptos_conteo(<args>)), nueva as (select * from pg_temp.deptos_conteo(<args>))
   select (select count(*) from (table nueva except table hoy) x) as filas_nuevas_que_no_estaban;  -- en un conteo: ninguna
   -- para las jsonb (explorar_mapa_todos, explorar_mapa, explorar_negociar, explorar_universo_liviano, asesoria_candidatos):
   with hoy as (select e from jsonb_array_elements(public.explorar_mapa_todos(<args>)) e),
        nueva as (select e from jsonb_array_elements(pg_temp.explorar_mapa_todos(<args>)) e)
   select (select count(*) from (table nueva except table hoy) a) as cambiadas,          -- tiene que dar 0
          (select count(*) from (table hoy except table nueva) b) as salen,              -- tiene que dar el conteo de la marca
          (select count(*) from (table hoy except table nueva) b
             where (b.e->>0)::uuid not in (select aviso_id from public.avisos_precio_bajo_radio)) as salen_sin_marca;  -- 0
   ```
   Para las funciones con `limit` (`deptos_candidatos`, `semanal_candidatos`, `guia_candidatos`, `inmediato_*`) la comparación
   es con un `max_filas` grande, para que el tope no meta ruido. En las `_str`, lo que entra al cupo cambia a propósito (el
   detalle de §5.2): ahí se verifica que lo que sale es lo marcado y que cada aviso que entra es el siguiente más barato de
   su celda.
3. **EXPLAIN (ANALYZE, BUFFERS) de cada `pg_temp` contra la de hoy**, con los mismos argumentos: mismo plan y mismas páginas.
   Si alguna cambia de plan, se detiene y se mide antes de seguir. La cifra queda en el encabezado de la migración.
4. Aplicar la migración (Claude, con la regla de la memoria: `apply_migration` en producción lo aplica Fabrizio o quien él
   diga) y después la vista del §4.
5. **Comprobar en el catálogo** que cada una de las trece trae el predicado una vez:
   ```sql
   select p.proname, (length(p.prosrc) - length(replace(p.prosrc, 'ae.precio_uf < 0.6 * (ae.venta->>''precioM2UF'')::numeric * sp.superficie_m2) is not true', ''))) / length('ae.precio_uf < 0.6 * (ae.venta->>''precioM2UF'')::numeric * sp.superficie_m2) is not true') as veces
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.prosrc ilike '%arriendo_sospechoso is not true%' order by 1;
   -- trece filas plpgsql con veces = 1 (y las dos sobrecargas sql viejas con 0)
   ```
6. **Los cachés.** El mapa sale de `nocheExplorar`, un `unstable_cache` atado al sello de la noche (`sello-noche.ts`): el mapa
   y «convienen N» (guardado por el cron en `config` con `guardarConvienenMapa`, y `deptos_resumen_noche` con
   `guardarResumenDeLaNoche`) **cambian con la próxima noche**, no al aplicar. /deptos refresca sus cuentas en 10 minutos
   (`revalidate: 600`) y sus 3 en 10 minutos (caché de `universoAsesoria`). Si se quiere el número nuevo el mismo día, se
   vuelve a llamar a `guardarConvienenMapa` y `guardarResumenDeLaNoche` con el service role; si no, se espera la noche.
   Mientras tanto el número guardado y el mapa siguen de acuerdo entre sí, porque los dos son de la noche.

## 6. Cómo se prueba

### 6.1 Tier nuevo del golden: PRECIO-BAJO-RADIO (`scripts/eval/golden/precio-bajo-radio-catch-test.ts`, en el QUICK)

Los catch-tests de hoy que afirman `ae.arriendo_sospechoso is not true` leen migraciones **viejas**
(`explorar-catch-test.ts:125` lee `20261023_explorar.sql`, `explorar-portal-catch-test.ts:524` lee
`20261028_explorar_portal.sql`, `guia-busqueda-catch-test.ts:596` lee `20261001_guia_publicados.sql` y
`semanal-str-catch-test.ts:119` lee `20261014_semanal_renta_corta.sql`), y siete de las trece funciones no tienen ninguna
aserción. Si alguien borrara hoy el filtro en `20261102_planes_a_medida.sql`, ninguno se pondría rojo. El tier nuevo no
repite ese error: **lee la última definición de cada función**.

| # | Invariante | Cómo |
|---|---|---|
| 1 | Toda función que filtra el arriendo sospechoso filtra también el precio bajo el radio | Recorre `supabase/migrations/*.sql` en orden, se queda con la **última** `create or replace function public.<nombre>(` de cada función, corta su cuerpo hasta `$function$;` y exige: si trae `ae.arriendo_sospechoso is not true`, trae también el predicado exacto, **una sola vez**, en la línea siguiente. |
| 2 | Las trece están | Piso de cobertura: la lista literal de las trece tiene que salir del recorrido del #1 con el predicado. Si el extractor no encuentra una, **falla** (no es un cero silencioso: CLAUDE.md § Testing, «un cero que no distingue NO CORRIÓ»). |
| 3 | El `is not true` está | El predicado exacto incluye `) is not true`. Un `not (...)` dejaría fuera los avisos sin radio (la trampa del NULL). |
| 4 | Espejo SQL ≡ TS | Lee `PRECIO_BAJO_RADIO_FACTOR` y `PRECIO_BAJO_RADIO_MIN_N` del módulo y exige que el `0.6` y el `>= 10` del SQL sean esos números. Dos literales que se dicen espejo no están atados por nada si no hay una línea que los compare. |
| 5 | La función pura | Fixture sobre `precioBajoRadio`: n = 9 → null; n = 10 y razón 0,59 → marca; razón 0,60 exacta → null (es «bajo», no «hasta»); `venta` null → null; m² 0 → null; `precioM2UF` 0 → null. |
| 6 | En las `_str`, el predicado va antes del cupo | En el cuerpo de `semanal_candidatos_str` e `inmediato_candidatos_str`, el predicado aparece antes de `) x` (dentro de la subconsulta del `row_number`). |
| 7 | La vista no se abre | La migración de la vista trae `security_invoker = true` y `revoke all ... from anon, authenticated`. |

**Verificación en rojo por mutación** (CLAUDE.md § Testing: sin esto no hay guard), con el tier corriendo de verdad:

| Mutación | Tiene que salir rojo |
|---|---|
| Borrar el predicado de una sola función (probar con `explorar_mapa_todos` y con `inmediato_candidatos`) | #1 |
| Una migración posterior que redefine `deptos_conteo` sin el predicado | #1 (lee la última definición, no la primera) |
| `0.6` → `0.65` en una función | #1 y #4 |
| `>= 10` → `>= 5` | #1 y #4 |
| `) is not true` → `not (...)` | #1 y #3 |
| `PRECIO_BAJO_RADIO_FACTOR = 0.65` en TS | #4 |
| `<` → `<=` en `precioBajoRadio` | #5 |
| Mover el predicado afuera de la subconsulta en `semanal_candidatos_str` | #6 |
| Borrar el `revoke` de la vista | #7 |
| Renombrar una de las trece (el extractor no la encuentra) | #2 |

La mutación se hace **en una copia de la migración** (el tier recibe la carpeta como argumento), no editando la de verdad
ni asignándole a un export (en este repo tsx/esbuild ignora la asignación en silencio).

**Sonda viva, fuera del QUICK** (`scripts/eval/golden/precio-bajo-radio-sonda.ts`, a mano después de aplicar): la consulta
del paso 5 del §5.3 contra el catálogo, más `select count(*) from avisos_precio_bajo_radio` con la anon key, que **tiene que
fallar o dar cero** (con la RLS de las tablas debajo, dar cero no prueba nada: la sonda intenta además el `select` directo a
la vista y exige el error de permiso).

### 6.2 Golden Set antes y después

- **Antes de tocar nada**: el QUICK completo sobre la rama (`node --env-file=.env.local --import tsx
  scripts/eval/golden/runner.ts --quick`) y anotar las fallas duras de hoy, si las hay.
- **Después**, en la rama con la migración, el tier nuevo y los cambios de TS: el mismo QUICK. Tiene que dar las mismas
  fallas que antes más cero; el tier PRECIO-BAJO-RADIO, verde.
- Los cuatro catch-tests viejos (`explorar`, `explorar-portal`, `guia-busqueda`, `semanal-str`) siguen verdes: leen
  migraciones que no se tocan.
- La FULL no hace falta: el cambio no toca el motor ni los prompts. Ningún informe cambia de cifra.

### 6.3 El banco (`scripts/eval/banco`)

El banco mide las respuestas de Franco en el chat con un **universo sintético** (`universo.ts`, sin base de datos), así que la
migración no le cambia nada: `node --import tsx scripts/eval/banco/correr.ts --gate` tiene que dar lo mismo antes y después
(hoy `rojas.json` está vacío).

Lo que sí se suma, **si Fabrizio elige la propuesta del código F-… y la de comparar** (§3):

- `situaciones/codigos.ts`: un caso «¿y el F-…?» de un depto con la marca. La ficha simulada lo trae con
  `precioBajoRadio` ≠ null y `espera` exige que Franco muestre el depto **sin «Comprar»** (o «no está en el mapa», según lo
  que se decida).
- `situaciones/comparacion.ts`: comparar dos deptos, uno con la marca: no se clasifica «comprar».
- Para eso el universo sintético necesita un candidato con la marca: un depto con `n: 12` y un precio bajo 0,6× el radio.
  Hoy `Candidato` no trae `venta`; el campo se agrega solo si se implementa ese caso.

Cada caso nuevo se verifica en rojo igual: quitar la rama de `precioBajoRadio` en el código y exigir que el juez lo marque.

## 7. Efecto medido (11-dic-2026)

Universo del mapa: usados activos, vistos en los últimos 7 días, con arriendo, sin arriendo sospechoso y sin despublicar,
26 comunas. Es lo que devuelve `explorar_mapa_todos` (pie 20): **18.851 avisos**. La obra nueva no entra a esa función.

### 7.1 Cuántos salen del mapa, por veredicto

| Veredicto (pie 20, 30 años) | Hoy | Salen | Quedan |
|---|---:|---:|---:|
| COMPRAR | 4.324 | **71** | 4.253 |
| AJUSTA SUPUESTOS | 5.586 | 1 | 5.585 |
| BUSCAR OTRA | 8.941 | 4 | 8.937 |
| **Total** | **18.851** | **76** | **18.775** |
| Obra nueva (todos los veredictos, fuera de esta función) | 15 | 0 | 15 |
| COMPRAR con pie 30 | 5.805 | 71 | 5.734 |

Ninguno de los «se puede negociar» (AJUSTA SUPUESTOS con `negociar_20`) lleva la marca.

Fuera de la ventana del mapa, la marca alcanza a **94 avisos** en todo `avisos_evaluados`, **93** de ellos activos y vistos
en la semana. De esos, **17** ya están escondidos por arriendo sospechoso: lo nuevo son ~76. **0** son obra nueva. Y **417**
avisos de la semana no tienen 10 comparables de venta en el radio: a esos la regla no los toca (decisión 2).

### 7.2 «Convienen N»

El número que muestran la landing y /deptos (`guardarConvienenMapa`, pie 20 y 30 años) es el COMPRAR del mapa:
**4.324 → 4.253 (−71, −1,6 %)**.

| Comuna | Hoy | Después | Diferencia | Salen con cualquier veredicto |
|---|---:|---:|---:|---:|
| Santiago | 1.688 | 1.677 | −11 | 11 |
| Ñuñoa | 116 | 107 | −9 | 11 |
| La Florida | 168 | 162 | −6 | 6 |
| Vitacura | 124 | 118 | −6 | 7 |
| La Cisterna | 99 | 94 | −5 | 5 |
| Maipú | 78 | 73 | −5 | 5 |
| Estación Central | 559 | 555 | −4 | 4 |
| Independencia | 318 | 315 | −3 | 3 |
| Las Condes | 203 | 200 | −3 | 5 |
| Macul | 91 | 88 | −3 | 3 |
| Peñalolén | 24 | 21 | −3 | 3 |
| San Bernardo | 34 | 31 | −3 | 3 |
| San Joaquín | 50 | 47 | −3 | 3 |
| Providencia | 106 | 104 | −2 | 2 |
| San Miguel | 216 | 214 | −2 | 2 |
| Conchalí | 36 | 35 | −1 | 1 |
| La Reina | 7 | 6 | −1 | 1 |
| Renca | 18 | 17 | −1 | 1 |
| Cerrillos | 8 | 8 | 0 | 0 |
| Huechuraba | 4 | 4 | 0 | 0 |
| Lo Barnechea | 45 | 45 | 0 | 0 |
| Pudahuel | 31 | 31 | 0 | 0 |
| Puente Alto | 35 | 35 | 0 | 0 |
| Quilicura | 27 | 27 | 0 | 0 |
| Quinta Normal | 159 | 159 | 0 | 0 |
| Recoleta | 80 | 80 | 0 | 0 |
| **Total** | **4.324** | **4.253** | **−71** | **76** |

Peñalolén pierde el 12,5 % de sus «convienen» (24 → 21) y Ñuñoa el 7,8 % (116 → 107). En el resto la baja está bajo el 5 %.
Según el diagnóstico (fase 0, §2d y §5), de los marcados con 0,6× y 10 ventas, alrededor del 56 % son errores de
publicación comprobados y el resto no se pudo determinar sin leer la ficha. Entre los 16 revisados a mano no hubo ninguna
oferta de verdad.

### 7.3 Costo

El mismo plan y las mismas páginas leídas (§5.1). La consulta de `deptos_conteo` pasa de 128 a 163 ms (+35 ms, leer el jsonb
`venta`). El mapa se arma una vez por noche (`nocheExplorar`), así que el costo no lo paga quien abre el mapa.

## 8. Lo que queda para Fabrizio

1. **`invierte_alternativas`** ya esconde el precio bajo 0,65× el del radio, sin mínimo de ventas. ¿Se deja así o se alinea
   a 0,6 con 10 ventas, para que haya un solo corte?
2. **Código F-… y comparar en Franco** de un aviso marcado: ¿se muestra sin «Comprar» (mi recomendación) o se responde «ese
   depto no está en el mapa»?
3. **«Analizar este»** de un aviso marcado: ¿se deja analizar y cobrar (mi recomendación: sí, desde el mapa ya no se llega),
   o se avisa antes?
4. **Mis deptos**: ¿«Precio por revisar» en vez del veredicto (mi recomendación) o se deja como está?
5. **La lista interna en /admin**: por ahora es la vista, que lee Claude. ¿Se quiere en `/admin/operacion`?

Nada de esto frena la migración: con ella sola, el aviso marcado sale del mapa, de la lista, de las cuentas, de «convienen»,
del semanal, del aviso inmediato, de la guía, de sus 3 y de lo que Franco propone, que es lo que se decidió.
