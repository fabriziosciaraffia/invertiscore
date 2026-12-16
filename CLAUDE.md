# Franco (refranco.ai)

> Reglas permanentes de este repo. Léelas al inicio de cada sesión antes de tocar nada.
> Dos bloques: **Producto** (qué es Franco, cómo se ve/escribe) y **Operaciones** (cómo trabajar en el repo).

---

# PRODUCTO

## Qué es
SaaS de análisis de inversión inmobiliaria para el mercado chileno de departamentos (Gran Santiago). El usuario ingresa los datos de un depto y recibe un **Franco Score (1-100)** con un veredicto claro — COMPRAR, AJUSTA SUPUESTOS o BUSCAR OTRA — más el análisis completo (IA, comparables, proyección de patrimonio, escenarios de salida). Tres modalidades: **LTR** (arriendo tradicional), **STR** (renta corta / Airbnb) y **AMBAS** (comparativa).

## Posicionamiento
Franco **no compite contra el corretaje como modelo** — compite contra la mediocridad y la improvisación del corretaje. Es pro-mercado, pro-inmobiliaria y **pro-corredor que genera valor real**. La honestidad precede cualquier transacción. El roadmap incluye una plataforma transaccional (buyer's agent, marketplace) como evolución futura.
**No escribir copy "anti-corredor" ni "no soy corredor".** (El brokerage es legítimo cuando entrega valor; Franco es anti-improvisación, no anti-corredor.)

## Stack
Next.js 14 + App Router + TypeScript + Tailwind + shadcn/ui + Supabase + Claude API (Anthropic). Vercel (auto-deploy desde `master`), Flow.cl (pagos), Resend (email transaccional), PostHog (analytics). Facturación: OpenFactura/Haulmer.

## Estructura de páginas (rutas reales en `src/app/`)
- Público: `/` (landing) · `/about` · `/aprende` · `/comunas` + `/comunas/[slug]` · `/contact` · `/demo` · `/faq` · `/pricing` · `/privacy` · `/terms` · `/proximamente`
- Auth: `/login` · `/register` · `/recuperar` · `/restablecer`
- App: `/dashboard` · `/analisis/nuevo` · `/analisis/nuevo-v2` (wizard nuevo) · `/analisis/nuevo/revisar` · `/analisis/[id]` (resultados) · `/analisis/comparativa` · `/analisis/renta-corta` + `/analisis/renta-corta/[id]` (STR/Airbnb) · `/explorar` (mapa de los que convienen, 23-oct-2026) · `/comparar` · `/checkout` · `/payments/return` · `/cuenta` · `/perfil` · `/mis-deptos` (los deptos de la persona y su comparación, detrás de `config.mis_deptos_modo`, 15-dic-2026) · `/admin`
- Share público: `/share/comparativa/[token]`
- **Invierte con Franco (comprador)**: `/invierte` es la **dirección única del flujo** (18-nov-2026, decisión de Fabrizio): decide según el estado de la persona (sin sesión pide entrar y vuelve; sin acceso, 404; con orden firmada, Partimos; en la etapa 2, el perfil o la base). **Todo correo o mensaje del flujo que no pida una acción puntual enlaza a `/invierte`, nunca a una pantalla específica** (`destino.ts` › `destinoInvierte`; lo vigila el tier INVIERTE-V2 §16). Pantallas: `/invierte/[avisoId]` (respaldo del contacto) · `/invierte/[avisoId]/firma` · `/invierte/partimos` · `/invierte/perfil`.

## Base de datos (Supabase)
- `analisis`: id, user_id, nombre, comuna, ciudad, input_data (jsonb), results (jsonb), is_premium (bool), pending_payment (bool), tipo_analisis, created_at — **fuente de verdad: columnas top-level (`row.X`), no `input_data`** (hay datos duplicados).
- `payments`: id, user_id, commerce_order (UNIQUE), flow_order (bigint), product, amount, status, flow_status, analysis_id, payment_data (jsonb)
- `user_credits`: user_id (PK), credits (contador legacy), subscription_status, is_unlimited, active_plan, billing_period, welcome_credit_used, grace_ends_at, subscription_ends_at, flow_customer_id
- `credit_grants`: ledger de créditos comprados (FIFO por expiración). id, user_id, amount, remaining, source, payment_id, granted_at, expires_at, consumed
- `documentos_tributarios`: boletas electrónicas (DTE 39). id, payment_id, user_id, tipo_dte, folio, monto_total/neto/iva, estado (pendiente|emitido|error|anulado), ambiente (dev|prod), token, autoservicio_url, openfactura_response (jsonb)
- `config`: key-value global · `scraped_properties`: propiedades scrapeadas · `test_accounts`: cuentas internas (filtro del panel admin) · `waitlist_zonas`: demanda por comuna fuera de cobertura
- **`market_data` NO EXISTE** — nunca se aplicó su migración y sus lectores caían a un seed que subestimaba el precio/m² entre 17% y 30%. Retirada del código el 03-ago-2026 junto con `market_stats` y `market_data_v2`. Si aparece en un comentario o en un plan, es un fantasma: la fuente viva de referencia por comuna es `scraped_properties`.
- **NULL en filtros de exclusión**: en SQL `columna <> 'x'` devuelve NULL —no `true`— cuando la columna es NULL, así que un `.neq('columna','x')` pelado en Supabase **descarta también las filas con NULL**. Para "todo lo que no sea x, incluidos los sin valor" va `.or('columna.is.null,columna.neq.x')`. Esto casi rompe la cancelación de suscripciones `past_due` en el fix del cron `expire-grace`: el `.neq` se habría comido las filas sin procedencia, que son la mayoría.
- **PostgREST capa cada respuesta en 1.000 filas sin avisar** (config del API, no del rol: `.limit(2000)` devuelve 1.000). Toda lectura de `scraped_properties` que pueda superar eso va paginada con `.range` y `.order("id")`, o cuenta con `{ count: "exact", head: true }`. Un `.limit(N)` grande sobre esa tabla es un bug aunque hoy no muerda: `market_stats` calculó medianas sobre 1.000 de 55.466 filas durante meses sin que nada lo dijera.
- **Funciones SQL con parámetros: plpgsql con plan a medida** (decisión de Fabrizio, 02-nov-2026). Toda función SQL nueva o modificada que reciba parámetros y filtre tablas grandes (`scraped_properties`, `avisos_evaluados` y lo que cruce con ellas) va en `language plpgsql` con `set plan_cache_mode = force_custom_plan` —y `#variable_conflict use_variable` si el SELECT nombra los parámetros sin calificar—, salvo que una medición muestre que el plan genérico rinde igual o mejor, como `properties_within_radius` (su plan genérico usa el índice espacial: 28 ms contra 57 ms a medida). Motivo: una función `language sql` con `set search_path` no se inlinea y Postgres 17 la planifica SIN los valores de sus parámetros; con un rango de precios o un `case when pie = 30` estima cien filas donde hay veinte mil y elige nested loops. `deptos_conteo` llegó a 2,8 s y 355 mil páginas contra 107 ms y 12.800 con plan a medida, y `semanal_candidatos` se cortó en producción por los 8 s de statement_timeout que service_role hereda de PostgREST. **Antes de mergear se mide función contra consulta** con `EXPLAIN (ANALYZE, BUFFERS)` y los argumentos reales del llamador, y la cifra queda en el encabezado de la migración, junto con la verificación de que la salida es idéntica (la versión nueva como función temporal en `pg_temp`, comparada con la de hoy). Referencia: migraciones `20261102_planes_a_medida`, `_bis` y `_ter`.
- **La ficha HTML de TocToc bloquea la IP a los ~36 GETs.** Ningún job la toca por la IP de las personas (el relleno de publicadores va por Decodo, abajo): el listado GetProps (paginado a 600, `estado` 1 = obra nueva / 2 = usado) trae todo lo que se persiste, y las unidades de obra nueva salen del GraphQL público de la ficha, no del HTML. Las rutas `geocode-toctoc`, `enrich-coords` y `geocode-pending` se borraron el 04-sep-2026 por eso.
  - **Única excepción (30-sep-2026; 01-oct-2026): el chequeo de publicación de la guía de búsqueda, que trae de paso el año de construcción** (`src/lib/guia/publicacion.ts`). La guía solo muestra avisos publicados: al armarla (al confirmarse el pago del pack) se lee la ficha de los mejores **de a uno**, hasta juntar tres publicados (`MAX_LECTURAS_GUIA` = 16 GETs como mucho), «Analizar este» la relee como red antes de cobrar, y «Quiero verlo» la chequea (con la memoria de 24 horas) antes de mandarle el aviso a la persona. Resguardos: (1) **dos GETs por chequeo, sin reintentos**, por el proxy con tiempo máximo y sin seguir redirecciones solas: toda ficha vieja responde 307 a la nueva (`/venta/departamento/<comuna>/<letra>_<id>`: `r_` obra nueva, `o_` particular, `b_` corredor) y la nueva dice 200 = publicado o 404 «Propiedad no disponible» = despublicado (medido el 01-oct-2026; la redirección sola no dice nada); una redirección a una búsqueda sin id = despublicado, 403/429 = bloqueo, otro = error, sin respuesta = tiempo; (2) **tope global por hora** por GET, para todas las lecturas, no por usuario (`TOPE_FICHAS_POR_HORA` = 30); (3) un chequeo **se recuerda 24 horas** (`publicacion_avisos`) y un despublicado queda marcado: sale de la guía y de `avisos_evaluados`, y el cron no lo vuelve a evaluar; (4) cada lectura queda con su código y su motivo (`lecturas_ficha`, `fichas_leidas`; pastilla «Fichas (24 h)» en /admin/operacion); un bloqueo queda en el registro y en el panel, y avisa solo si pasa un día sin una lectura buena (reglas de las alertas, 15-oct-2026: `src/lib/cron-alertas.ts`); un despublicado no. El año sale del 200 de la ficha nueva (características o descripción, «construido en el año 2012») y **se comparte con los otros avisos del mismo edificio** (`anios_edificio`). **Con año, el motor recibe la edad real, sin pasarla por las bandas del wizard** (03-nov-2026: un edificio de 1951 entra con 75 años y usa el tramo de más de 25; `aniosDelUsado`), y el informe la dice con el año y la fuente («Usado · 75 años, edificio de 1951», «según la ficha» o «según otro aviso del edificio»; `src/lib/guia/edad-edificio.ts`). Sin él, el informe sale con **25 años supuestos** y la nota dice por qué: «No sabemos la antigüedad; Franco supuso 25 años.» si la ficha se leyó y no lo trae, o «No pudimos leer la antigüedad; Franco supuso 25 años.» si no se pudo leer (tope, error, bloqueo o sin enlace). Lo fija el tier EDAD-EDIFICIO. El cron evalúa los usados sin año con esos mismos 25 años (`ANTIGUEDAD_SUPUESTA` en `src/lib/avisos/evaluar-aviso.ts`). Ningún otro cron ni backfill entra por la puerta de las personas: lo fija el tier GUIA-BUSQUEDA. Cada 200 de la ficha guarda además **quién publica** el aviso (abajo).
  - **Segunda excepción (12-nov-2026, decisión de Fabrizio): el relleno de publicadores, por Decodo** (`src/lib/publicadores/relleno.ts`, cron `relleno-publicadores` cada 10 minutos). Lee la ficha para saber quién publica cada depto: **primero los deptos con inscripciones en Invierte con Franco, después los que convienen** (Comprar con pie 20 % y 30 años), de mayor a menor puntaje. Resguardos: (1) **va por Decodo** (`DECODO_RELLENO_URL`, su propia credencial), **nunca por `PROXY_URL`**, que es la IP de las lecturas de las personas; sin la variable no lee nada; (2) **200 fichas por hora** como máximo (`RITMO_RELLENO_POR_HORA`), a cualquier hora, contadas en **su propia bitácora** (`lecturas_relleno`): el tope de 30 por hora de las personas no la ve ni la gasta; (3) **fusible**: un bloqueo (403/429/desafío), una respuesta rara (un 200 que no es la ficha), tres errores seguidos o cinco fichas seguidas sin publicador cortan la corrida y lo **detienen seis horas** (`config.relleno_publicadores_fusible`; la corrida queda fallida y va al resumen del día; /admin/invierte lo dice); (4) **la misma función que la guía** (`leerFicha` con `opts.tope`): dos GETs como mucho, sin reintentos, un despublicado sale de `avisos_evaluados` y el año se comparte con el edificio. Medido el 12-nov-2026: la ficha pesa ~208 KB, **~26 KB comprimida** (gzip, lo que viaja por el proxy): el relleno de los ~6.900 que convienen son **~0,25 GB** de tráfico (con la redirección y el saludo TLS, ~35 KB por ficha) y unas **35 horas** a 200 por hora. Lo fijan el tier GUIA-BUSQUEDA §3 (la excepción) y el tier PUBLICADORES §4 (Decodo, tope, fusible y orden).
  - **Tercera excepción (18-nov-2026, decisión de Fabrizio): el carril de Invierte con Franco** (`src/lib/invierte-v2/carril.ts` y `carril-servidor.ts`). Las lecturas del flujo nuevo —al firmar (el depto elegido, en segundo plano), al mostrarse el resultado (sus deptos sin la publicación leída, desde «Lo que ve Franco»; 20-nov-2026, decisión de Fabrizio), al elegir un depto, al abrir uno cuyos detalles no estaban preparados y la relectura de la mañana de los deptos elegidos (cron `invierte-vigilar`)— entran con `leerFicha` por la bajada de las personas, pero con **su propio tope de 60 pedidos por hora**, **su bitácora** (`lecturas_invierte`), **una relectura como mucho cada 24 horas** por depto y **un fusible** de seis horas ante un bloqueo o una respuesta rara (`config.invierte_carril_fusible`): **no gastan el cupo de 30 del mapa**. A diferencia de la guía, relee también los que la memoria da por despublicados, para saber si volvieron. Abrir lo ya preparado no lee nada. Lo fijan el tier GUIA-BUSQUEDA §3 (la excepción) y el tier INVIERTE-V2-E2 §8.
- **Quién publica cada aviso (12-nov-2026; `src/lib/publicadores/publicador.ts`).** El listado de cada noche trae **solo el tipo**, en la URL (`compracorredorasr` corredor, `compraparticularsr` dueño, `compranuevo` inmobiliaria): va a `scraped_properties.publicador_tipo`. La ficha trae el `client` (id en la fuente, nombre, logo) y **no** trae teléfono ni correo: el contacto está detrás del formulario de la fuente, con captcha, y **eso no se toca**. El perfil de la corredora en la fuente no existe (el enlace de la propia ficha da «¡UPS! … no está disponible», también en un navegador). Se guarda en `publicadores` (nombre, clase —franquicia, corredora, corredor independiente, inmobiliaria, dueño directo—, sitio/teléfono/correo solo si se publican de forma abierta, avisos activos y que convienen) y `avisos_publicador`. **Uso interno**: esas tablas tienen RLS sin políticas y sin grants; solo el servidor de la ficha, el relleno y `/admin/invierte` las tocan; nada viaja al navegador de los usuarios. De un dueño directo no se guarda el nombre. Lo fija el tier PUBLICADORES.
- **Las coordenadas vienen en el listado.** No existe geocodificación de avisos: `lat`/`lng` salen de la fila del GetProps ([2]/[3]) o del `latitud`/`longitud` de gw-lista-seo. El geocoder por dirección que hubo escribió centroides de comuna en 946 filas (migración `20260902_limpiar_coords_envenenadas`); si una fila no trae coordenada, entra sin ella y no se inventa.
- **Advisors de seguridad de Supabase: excepciones que NO se arreglan** (30-sep-2026, decididas por Fabrizio; no volver a investigarlas):
  - `spatial_ref_sys` sin RLS (nivel ERROR): es la tabla de sistemas de coordenadas de PostGIS, datos públicos y propiedad de la extensión; no admite RLS, y quitarle la lectura a los roles públicos arriesga `properties_within_radius` y toda función geográfica que corra como quien la llama.
  - Tablas con RLS y **sin políticas** (nivel INFO, ~13): es el diseño — solo el service role las lee y escribe. Un cliente con la anon key recibe cero filas sin error (ver memoria «RLS sin políticas»).
  - PostGIS y pg_trgm en `public` y `st_estimatedextent` ejecutable: de la extensión; moverla o revocarla arriesga el radio.
  - Sí se arreglaron: `search_path` fijo en las funciones propias (migración 20260930_search_path_funciones) y `es_test_account` sin ejecución anónima (20260930_es_test_account_sin_anon). Una función nueva va con `set search_path = public, pg_temp`.

## Modelo de acceso y precios
- Modelo de crédito: **1 análisis = 1 crédito**, sin distinción de tipo (LTR/STR/AMBAS).

### Niveles (lógica en `src/lib/access.ts` › `getUserAccessLevel`)
4 niveles: `guest | free | premium | subscriber` (admin → subscriber; el análisis demo → premium). **subscriber** = `hasSubscriptionAccess` (suscripción vigente, con gracia) o `is_unlimited`.
- **El informe no se bloquea por nivel** (05-nov-2026, auditoría de promesas parte 3). El simulador de renta larga (sliders + recalcular) y la Advanced Section ya no existen: el informe entero se ve igual para todos los niveles, y lo único que lo retiene es `pending_payment` (el análisis creado sin crédito, a la espera del pago). El nivel solo decide la telemetría, el modo del header y el redirect de los hijos AMBAS. `/api/analisis/recalculate` todavía rechaza guest/free, pero no lo llama nadie.

### Precios (fuente de verdad: `src/lib/flow-products.ts` = montos a Flow · `src/lib/planes.ts` = la oferta que muestra la UI · `src/lib/pricing.ts` = solo `SINGLE_PRICE` y `fmtCLP`)
- **Análisis individual (single): $9.990** — 1 crédito al ledger, **sin caducidad** (`expires_at` NULL, `noExpire: true` en `payments/confirm`). Coherente con el copy "análisis sin caducidad"; los que sí expiran al año son los lotes de plan. Como el FIFO ordena por `expires_at` con los NULL al final, el usuario gasta primero lo que vence.
- **Tres análisis: $19.990** (`tres_analisis`, quien ya tiene cuenta) y **$14.990** (`pack3`, el usuario nuevo en sus 24 horas). Sin caducidad.
- **Plan Franco: $39.990/mes — 20 análisis/mes** (19-oct-2026). Es `plan10_mensual` con `capacity: 20`: la key y `plan: "plan10"` se conservan porque están persistidas. Los análisis de cada mes vencen a los 12 meses.
- **Retirados de la venta** (`VENTA_RETIRADA` en `planes.ts`; las rutas de cobro los rechazan): Plan 50, Ilimitado y todos los `_annual`. Siguen en el catálogo de Flow y lo ya comprado se respeta. Email `fabriziosciaraffia@gmail.com` (ADMIN_EMAIL) ve todo desbloqueado.
- Orden de cobro al crear/desbloquear (`chargeAnalysisCredit`): ilimitado (gratis, el único) → welcome credit → ledger `credit_grants` → legacy `user_credits.credits` → si nada, cobra (Flow). **El Plan Franco descuenta de su saldo** como cualquier crédito: el suscriptor que agotó los 20 del ciclo recibe `no_credits` con `subscriptionActive: true`.
- **El regalo al registrarse (16-oct-2026) reemplaza al welcome credit.** Toda cuenta creada desde el 16-oct-2026, por cualquier puerta, nace con 1 análisis de regalo en el ledger (`credit_grants.source = regalo_alta`, vence a los 30 días) y con `welcome_credit_used = true`: no son dos gratis. Lo otorga UN solo lugar (`asegurarRegaloDeAlta`, `src/lib/regalo-alta-servidor.ts`), con tope de 1 por dispositivo cada 30 días (cookie `franco_disp` del middleware) y 500 en el día (05-nov-2026; antes 100. La IP se anota pero no topa: CGNAT). Un lote que falla lo reintenta solo el cron `reconciliar-pagos` (`reintentarRegalosEnFallo`), y quien queda sin regalo por un tope ve el motivo en pantalla y bajo «Sin análisis», con «Ver planes» (`SIN_REGALO_COPY`, `src/lib/regalo-alta.ts`). Las cuentas de antes conservan su bienvenida. El regalo de los 14 días del semanal pasó a ser el de **reactivación** (`regalo_reactivacion`: 4 semanas sin analizar, uno cada 90 días).
- **El financiamiento por defecto de todo el sitio (30-oct-2026): pie 20 %, 30 años y la tasa del motor** (`src/lib/deptos/estandar.ts` › `PLAZO_POR_DEFECTO`, una sola constante; `deptos_conteo` y `deptos_candidatos` reciben el plazo). Hasta entonces, el estándar de /deptos fue pie 20 % y 25 años (16-oct-2026): La evaluación de la noche sigue a 30 años en `veredicto_20`/`veredicto_30`; las columnas `*_20_25` / `*_30_25` de `avisos_evaluados` son el mismo aviso a 25 años (sonda, `src/lib/avisos/estandar-deptos.ts`): de ahí salía la respuesta al instante de /deptos hasta el 30-oct-2026; hoy la noche las sigue llenando para la opción de 25 años de Filtros, y /deptos lee las de 30.

## El informe de ejemplo (`/demo`)
Desde el 25-sep-2026 el ejemplo público es **`/demo`** (renta larga, fila `86bff34a-6856-4d2c-b747-0b18da224eb7`) y **`/demo/renta-corta`** (fila `642b58ed-f24c-4bf2-87dc-ee741e5d32ad`), definidos en `src/lib/demo.ts` (`DEMO_LTR_ID`, `DEMO_STR_ID`, `esDemo`). Son filas reales que el motor recalcula en cada visita; las páginas del informe les dan acceso completo a cualquiera, también por su URL `/analisis/...`, y los botones de borrar no se dibujan para ellas. La landing enlaza a `/demo` (`HeroMapa.tsx`).
**La fila vieja `6db7a9ac-f030-4ccf-b5a8-5232ae997fb1` ya NO es el ejemplo**: no tiene coordenadas (zone-insight responde 400 «Análisis sin coordenadas», sale sin mapa y con el arriendo «sin comparables cerca»), ningún enlace del código lleva a ella y ya no está protegida en los botones de borrar. **Ninguna revisión la usa como ejemplo** (25-nov-2026, decisión de Fabrizio): el informe de ejemplo se revisa en `/demo`.

## Facturación electrónica (OpenFactura / Haulmer)
Emisión de **boleta electrónica afecta (TipoDTE 39)** cuando Flow confirma un pago. Emisor: **Yape Digital SpA, RUT 78410649-7** (refranco.ai es la marca). Doc completo en `docs/facturacion-openfactura.md`.
- Helper aislado: `src/lib/openfactura/client.ts` (`emitirBoletaDTE`). Emisor fijo: `src/lib/openfactura/emisor.ts`. Tabla: `documentos_tributarios` (1:1 con `payments`).
- **Modo autoservicio**: el body lleva `customer` + `selfService` (issueBoleta + allowFactura), `documentReference.ID = flow_order` (fallback a hash del commerce_order). Devuelve FOLIO + PDF + XML + SELF_SERVICE (URL para ver/convertir a factura).
- Montos IVA incluido: `neto = round(total/1.19)`, `IVA = total − neto`.
- **Correo de la boleta**: lo envía Franco vía Resend (`sendBoletaEmail` en `src/lib/email.ts`) con PDF+XML adjuntos y subject único por folio. NO se usa `CorreoRecep`.
- **Emite en producción**: en Vercel están `OPENFACTURA_ENABLED=true` y `OPENFACTURA_ENV=prod`. El kill-switch sigue: `OPENFACTURA_ENABLED` debe ser exactamente `"true"` para emitir; cualquier otro valor = no-op. `OPENFACTURA_ENV` = `dev` (CAF simulado) | `prod`. Cableado en dos puntos: `payments/confirm` (compras `single`, `pack3`, `tres_analisis` y `unlock`) y `subscriptions/payment-callback` (cobros de suscripción — b229d39: monto validado, glosa de plan, idempotencia por `commerce_order`). Ambos en try/catch que nunca rompe el 200 a Flow.
- Admin: sección "Documentos tributarios" en `/admin` + endpoint de reintento `POST /api/admin/documentos/retry`.

## Branding e identidad
La identidad visual completa (paleta, tipografía, patrones, templates) vive en la skill **`franco-design-system`** — consultarla SIEMPRE para cualquier trabajo visual. **Donde la skill y este bloque no coinciden, manda este bloque** (contrato de diseño del 18-nov-2026). La skill vive fuera del repo (`~/.claude/skills/franco-design-system/SKILL.md`) y se alineó el mismo día: su bloque «Contrato vigente», arriba de todo, manda sobre los patrones que todavía nombran Serif o Mono. La voz de marca y el copy van en **`brand-voice-franco`**; UX/microcopy en **`ux-cx-franco`**; doctrina de output IA en **`analysis-voice-franco`**. No dupliques la paleta completa ni los pesos tipográficos acá; leé la skill antes de cualquier cambio de UI.
- **Nombre**: Franco. **Dominio**: refranco.ai.
- **Wordmark**: "re" Source Serif 4 Regular (ghost, opacity 28%) + "franco" Source Serif 4 Bold + ".ai" en IBM Plex Sans SemiBold, Signal Red.
- **Tagline (único vigente)**: REAL ESTATE EN SU ESTADO MÁS FRANCO
- **Objetivo del diseño** (contrato del 18-nov-2026, Fabrizio): moderno, simple y hecho para convertir. **Una acción principal por pantalla**; la mirada se guía con chips, tarjetas y fondos; textos cortos y directos, sin repetir ideas.
- **Cuando hay lámina, la lámina manda** en jerarquía, disposición y textos: qué va primero, qué es chip, qué es tarjeta, qué lleva fondo, cuál botón es el principal y cuál el secundario, y los textos tal como están escritos. Del repo se toman solo los colores y los componentes equivalentes. No se reemplaza un chip por una etiqueta de texto ni una tarjeta con fondo por una sin fondo.
- **Fuentes: una sola en toda la app, Inter** (`--font-ui`, la que renderizan hoy el header, la landing, el informe y el flujo de Invierte con Franco), también en títulos, etiquetas chicas y datos. La fuente del wordmark (Source Serif 4) queda **solo** para el wordmark, las piezas comerciales y la portada del informe. **La monoespaciada (JetBrains Mono) se elimina.** Desde el 16-dic-2026 el cuerpo de la app también es Inter (`--font-body` = `--font-ui`) y los títulos de la app dejaron la serifa (tier VOCABULARIO §11). La serifa sigue solo en la marca, la landing, los correos, el informe (portada y títulos de capítulo) y la comparativa compartida. **La monoespaciada todavía queda** en el tagline del pie, /faq, /aprende, /terms, /perfil y /comparar: es un encargo aparte, y nada nuevo nace con Mono.
- **Colores**: Ink `#0F0F0F`, los neutros fríos y la **tríada azul `#2B558F`, ciruela `#6E4560`, rojo `#C8323C`**. **Cero ámbar y cero verde** (el chip de estado va en azul claro, no en verde) — ver `franco-design-system` › «Color por veredicto».
- **Color semántico por veredicto y en visualización de datos**: la excepción (tríada `--verdict` / `--verdict-deep` de banda, plumones y barra de score; `--doc-good` / `--doc-warn` del Dial, Thermo y matriz) ya no vive acá: está en `franco-design-system` › «Color por veredicto». **No la "corrijas" a Ink.**
- **Neutros (light)**: la fuente de verdad es `src/app/globals.css`, bloque `[data-theme="light"]` — **no** los hexes citados en este archivo. Tras la migración "GALERÍA" los neutros son **fríos**: `--franco-bg` `#F6F6F7` · `--franco-border` `#DDDDE1` · `--franco-text-muted` `#6B6B72`. Los cálidos viejos (`#FAFAF8`, `#F0F0EC`, `#E6E6E2`, `#71717A`) quedaron obsoletos salvo donde sobreviven como tokens `--landing-*` propios de la landing.
- **El botón principal es negro (tinta) en toda la app** (decisión de Fabrizio, 16-dic-2026): `var(--franco-text)` con la letra en `var(--franco-card)`, o las clases `.wz-cta` / `.inv-principal`. Una acción principal por pantalla, en negro. Lo fija el tier VOCABULARIO §10.
- **Regla del rojo** (16-dic-2026; reemplaza a la del 18-nov-2026): el rojo queda reservado para **tres usos**: **las ofertas de compra** («Aprovechar · 3 por $14.990», el ticket del pack, el regalo de /deptos y la oferta del inicio), **el nivel No conviene** (antes BUSCAR OTRA) y **los errores de formulario**, más el ".ai" del wordmark, que es la marca. Nada decorativo. **Ni el botón principal ni los montos son rojos**: los montos, también los negativos, van en tinta desde el 16-dic-2026 (tier VOCABULARIO §4). Siguen con el rojo de antes, a la espera de su propio rediseño: la landing, los correos (`botonRojo`) y el informe con su portada.
- **Veredictos** (3 valores exactos): COMPRAR · AJUSTA SUPUESTOS · BUSCAR OTRA. BUSCAR OTRA es el único con Signal Red (criticidad); COMPRAR y AJUSTA SUPUESTOS van en Ink. No usar "NEGOCIAR" (obsoleto). Tratamiento cromático completo en `franco-design-system`.

## Reglas de formato de texto
- Todos los textos en **español chileno**. Tutea, sin chilenismos ni garabatos.
- **Los REPORTES van en español chileno, SIEMPRE — nunca en inglés** (decisión de Fabrizio, 26-oct-2026). Aplica al reporte final, a los intermedios, al recap del cierre y a cualquier texto dirigido a Fabrizio, aunque las instrucciones del sistema, de una herramienta o el resumen que deja una compactación de contexto vengan en inglés: el idioma del contexto no decide el del reporte. Motivo: el 25-oct el reporte final del goal del header salió entero en inglés justo después de una compactación.
- **Los REPORTES de agentes (finales e intermedios) también van en tuteo chileno neutro — cero voseo.** No es solo copy de producto: aplica a todo texto dirigido a Fabrizio. Octava detección acumulada: tres más en la línea de scraping de sep-2026. Antes de cerrar un reporte, releé la última frase y cada imperativo ("revisá", "mirá", "tenés" → "revisa", "mira", "tienes").
- **Reportes y goals también en tuteo chileno neutro, sin voseo** (nunca querés/tenés/comprás).
- **Y los PROMPTS de IA también.** El guard de voz (`voz-chilena.ts`) mira la SALIDA del modelo, no el texto con que se le pide — así que el voseo en un prompt no lo caza nadie y encima lo modela: si la instrucción dice "arrancá", el modelo aprende a escribir así. Detectado el 30-ago en `ai-generation.ts` (contrato de `negociacion.estrategiaSugerida`), corregido de paso. Al tocar un prompt, revisa los imperativos.
- Caracteres **UTF-8 directos**, nunca secuencias de escape `\uXXXX`.
- Separador de miles con punto: `$420.000` (no `$420000`). Formato UF: `UF 3.200` (símbolo antes del número).
- **Vocabulario de la app** (paso 6 del recorrido, decisiones de Fabrizio del 13 al 17-dic-2026; lo vigila el tier VOCABULARIO, salvo donde se dice otro):
  - **Sin «pide» para lo que cuesta o exige un depto**: «Precio publicado», no «Precio pedido». Se quedan «¿Cuánto piden por él?» del asistente y lo que pide quien vende en la contraoferta de Invierte.
  - **«Rinde al año (bruto)»** en vez de «Cap rate» y «Retorno bruto»: una sola constante (`src/lib/vocabulario.ts`).
  - **«Te sobran al mes» / «Pones al mes»** según el signo, en vez de «Flujo mensual», con el monto **a miles** (`$87.000`, no `$86.734`) y en tinta.
  - **«Ver este depto»** en el botón que gasta un crédito (abre el informe de un depto nuevo); **«Ver el depto»** donde ya está pagado (Mis deptos, los correos de Invierte, la vuelta desde Franco). VOCABULARIO §13.
  - **«Complementar renta»**, nunca «codeudor».
  - Ni «UF 0» con el tope en cero, ni lenguaje interno («Lo que ve Franco», «lo que Franco notó») en un texto para la persona.
  - El informe y su portada quedan fuera hasta su rediseño: ahí todavía dice «Cap rate» y «Flujo mensual».
- **No** mencionar Portal Inmobiliario ni TocToc como fuentes. Sí: Banco Central, SII, CMF (fuentes públicas).
- Cards con bordes finos (`border-franco-border`), `rounded-2xl`, `shadow-sm`. Tooltips en todas las métricas. Toggle CLP/UF que cambia TODOS los valores de la página.

---

# OPERACIONES

## Git — crítico
- **NUNCA hagas push sin OK explícito del usuario.** Aunque el cambio esté validado y tsc limpio, esperá la confirmación.
- **A master no sube nada sin avisarle antes a Fabrizio, ni siquiera un cambio de CLAUDE.md** (decisión de Fabrizio, 18-nov-2026). Antes de cada push a master se le dice exactamente qué commits van, con su contenido, y se espera su OK para ESOS commits. Un OK de merge cubre solo lo que se le mostró: ni una línea de CLAUDE.md, ni un acta, ni un arreglo de último minuto se suman sin volver a avisar. Motivo: el 18-nov-2026 un cambio de CLAUDE.md subió a master en el mismo movimiento que otro trabajo; lo había pedido él, pero dejó la regla para que nada llegue a master sin que lo sepa antes.
- **Staging selectivo**: nunca `git add .`. Agregá por path explícito.
- Commits en **bloques temáticos coherentes** (un tema por commit; cada commit buildable).
- Ramas siempre desde `origin/master`: `git checkout -b <rama> origin/master`.
- Push a master desde la rama feature: `git push origin <rama>:master` (fast-forward tras `git merge origin/master`).
- Si llegan commits a `origin/master` durante el trabajo: `git merge origin/master --no-edit`. Si hay **conflicto, detenete sin resolver** y reportá.
- **No commitees**: scripts de QA/diagnóstico (`scripts/of-*` y similares, untracked) ni `.claude/settings.local.json`.
- Se trabaja con **git worktrees** (uno por sesión/feature, más el principal); por eso verificá siempre `pwd` y la branch antes de cualquier operación git/npm.
- **Worktrees con junction a node_modules**: si se crea un junction/symlink de `node_modules` apuntando al repo principal (para evitar `npm ci` en el worktree), ANTES de `git worktree remove`:
  1. Matar cualquier dev server vivo del worktree (`next dev`, etc.) — el `TaskStop` mata el wrapper de bash, no el proceso node, y deja el dir 'busy'.
  2. Eliminar el junction de forma segura (sin seguir al target).
  Razón: el `rm -rf` interno de `git worktree remove` puede seguir el junction y borrar `node_modules` del repo principal. Si pasa, el daño típico es solo `node_modules/.bin` (shims) → se repara con `npm rebuild`.

## Cierre de goals — la rama llega ff-ready

Antes del push final, en el worktree:
1. `git fetch && git rebase origin/master`
2. Re-correr gates después del rebase: `node_modules/.bin/tsc --noEmit` + **`next lint` ENTERO, sin `--file`** (nunca npx) + `npm run typecheck:scripts` si se tocó `scripts/` o un tipo del motor

   **⛔ EL LINT DE CIERRE VA COMPLETO, Y NO ES CELO: es lo único que corre lo mismo que
   Vercel.** El 16-sep-2026 dos deploys seguidos fallaron con los gates en verde. El error
   —`'exceso' is assigned a value but never used`— estaba en un archivo que el commit SÍ
   tocaba y que yo NO incluí en mi lista de `--file`: la armé de memoria en vez de derivarla
   del diff, e incluí un archivo que ese commit ni tocaba. **`next lint --file <lista que
   escribo yo>` no es un gate: es tan bueno como mi memoria de lo que toqué.**
   El lint entero cuesta **3 segundos** —lo mismo que `tsc --noEmit`, medido— así que no hay
   nada que optimizar salteándolo.
3. **`npm run build` COMPLETO, sin excepción** (decisión de Fabrizio, 23-sep-2026), en un árbol
   limpio aparte —un `git worktree` nuevo sobre el commit a pushear, con su propio `npm ci` y
   el `.env.local` copiado—, nunca en el worktree que tiene un `next dev` vivo: el build le pisa
   el `.next`. `tsc` y `lint` no alcanzan: `next build` además **PRERENDERIZA** las páginas
   estáticas, o sea que EJECUTA código, y un error de ejecución no lo ve ningún chequeo estático.
   El 23-sep-2026 master se rompió así, con `tsc` y `next lint` en verde: `findingDisplay` leía
   `valor.sujetoPct` sin mirar, `/dev/finding-card` se prerenderiza con un hallazgo guardado en
   formato viejo, y el build cayó con `TypeError: reading 'toFixed'` (tres deploys en ERROR,
   producción quedó en el commit anterior). **Si el build local falla por env faltante, eso se
   arregla —copiando la variable al `.env.local` del árbol limpio, desde VS Code o el dashboard—,
   no se usa como permiso para saltearlo.**
   **Si la rama toca Invierte con Franco (`src/lib/invierte-v2`, sus pantallas, su admin o sus rutas), también
   `npm run gate:invierte-b4`** (24-nov-2026, decisión de Fabrizio): recorre B4 de punta a punta contra la base con la
   cuenta de QA y su depto de prueba —firmar, presentar, contraoferta, otro monto, aceptar, comunicada, retirar, vencer,
   la respuesta fuera de plazo—, sin correos y nunca en producción; borra todo lo que creó y verifica que no quedó nada.
   Se niega si encuentra restos de una corrida anterior (`npm run gate:invierte-b4 -- --limpiar` los borra).
   Motivo: el 23-nov-2026 la respuesta de quien vende no llegaba a B4 (la ruta del admin ya tenía otra acción
   «respuesta») y ninguna prueba entraba por el mismo camino que el panel.
4. **Primero los gates, se mira el resultado, y recién después el push** (decisión de Fabrizio, 24-nov-2026): nunca
   el push en el mismo comando que los gates. El 24-nov-2026 un QUICK rojo (CONFIG-PUBLICA) llegó a la rama porque el
   push iba encadenado detrás de los gates y salió antes de leerlos.
   `git push --force-with-lease origin <rama>` (solo la rama, nunca master)

   **⛔ EL CANDADO DEL PUSH (decisión de Fabrizio, 24-nov-2026): git rechaza el push a master o a una rama `claude/*` de
   un commit sin un QUICK verde sobre ESE commit.** El runner del golden deja la marca (`<git-common-dir>/quick-verde/<sha>`,
   común a todos los worktrees) solo si corrió el QUICK completo —exactamente `--quick`, sin `--seed` ni otra opción—,
   terminó en 0 fallas duras y el árbol no tenía cambios en archivos versionados (`scripts/eval/golden/marca-quick.ts`). El
   hook `scripts/hooks/pre-push` mira el commit que se sube (la punta de la rama): sin su marca, o con la marca de otro
   commit, el push no sale. Las demás ramas y el borrado de una rama remota pasan. Se instala con
   `node scripts/hooks/instalar.mjs` (copia el hook a `.git/hooks/pre-push`, en LF). El QUICK completo tarda hoy unos
   **2,5 minutos** (144 s medidos el 24-nov-2026 en un árbol limpio): eso suma cada push. Lo fija el tier PUSH-CANDADO,
   que lo prueba con `git push` de verdad contra un remoto temporal.
   **Fabrizio puede saltarlo con `git push --no-verify` en una urgencia. Un agente, nunca**: ni con `--no-verify`, ni
   escribiendo la marca a mano, ni copiándola de otro commit. Si el QUICK sale rojo, se arregla el rojo.
   Motivo: el 23 y el 24-nov-2026 se subió una rama antes del QUICK completo el mismo día en que eso se había anotado
   como regla; una nota en la memoria no lo impidió.
5. **Mirar el deploy después de CADA push hasta que quede READY** (decisión de Fabrizio,
   23-sep-2026): el preview de la rama, y cuando Fabrizio mergea, el de producción. Vercel MCP
   `list_deployments` por `sha` o `get_deployment` → `state: READY`. Si queda en ERROR, los logs
   del build (`list_deployment_events`) antes de tocar nada. Un push sin mirar su deploy no está
   cerrado: el 23-sep-2026 el primer preview rojo ya estaba ahí cuando se pusheó el segundo.
6. **Después de CADA fast-forward, el golden QUICK se corre sobre MASTER, no solo sobre la rama**
   (decisión de Fabrizio, 20-oct-2026): un árbol limpio en `origin/master` con su `npm ci` y
   `node --env-file=.env.local --import tsx scripts/eval/golden/runner.ts --quick`. **Si sale rojo, se
   arregla antes del siguiente goal**, el que lo dejó así o el que lo encuentra: código roto se arregla,
   gate desactualizado se reescribe con su acta, nunca aflojándolo. El 20-oct-2026 master llegó a 8 fallas
   duras de tres goals del mismo día (39535f66, 804fca08, 1c10d110) porque cada uno corrió solo su tier.

**Y antes de cerrar, medir el índice de memoria.** Corta en **23,4 KiB**, un KiB antes del límite real (24,4), que a `276 caracteres por goal son casi cuatro goals de aviso:

```bash
node -e "const s=require('fs').readFileSync(process.argv[1],'utf8');const k=s.length/1024;console.log(k.toFixed(1)+' KiB '+(k>23.4?'⛔ DRENÁ ANTES DE CERRAR':'ok'))" "$HOME/.claude/projects/C--Users-fabri-invertiscore/memory/MEMORY.md"
```

El aviso que el sistema ya da llega **después** de escribir, y cuando dice «over the limit» ya hay algo invisible. Éste llega cuando todavía se puede drenar sin apuro, y es un paso del cierre — no un hook que reacciona.

Si el rebase conflictúa: DETENTE y reporta. No resolver a ciegas sobre trabajo ajeno recién mergeado.

Motivo: master avanza en paralelo. Una rama que no rebasa obliga a ritual manual de dos pasos.

## Type-check, lint y scripts
- Type-check: `node_modules/.bin/tsc --noEmit` — **NO** `npx tsc`. El repo puede venir sin `node_modules` → `npm ci` primero.
- **`tsc --noEmit` NO CUBRE LO QUE `npm run build` CORRE, y eso deja pasar una clase entera de
  errores hasta Vercel con los gates locales en verde.** `npm run build` es `next build`, que
  ejecuta **ESLint** además del type-check; y el `tsconfig.json` de este repo tiene `strict`
  pero **no** `noUnusedLocals`, así que una variable sin usar es invisible para `tsc` y un
  **error** para `@typescript-eslint/no-unused-vars`. En el log de Vercel eso se lee como
  «Compiled successfully» seguido de un fallo en «Linting and checking validity of types»:
  compiló bien, **falló el lint**.
  Descubierto el 16-sep-2026 con dos deploys rotos y `tsc --noEmit` en exit 0. La lección no es
  el error puntual sino la categoría: **todo lo que ESLint marca como error y el compilador no
  —variables sin usar, imports muertos, reglas de hooks— llega a Vercel sin que ningún gate
  local chille, salvo que el lint corra entero.**
  Y NO se arregla prendiendo `noUnusedLocals`: taparía este caso y no la categoría, y mete
  ruido en un tsconfig compartido. Se arregla corriendo el lint que corre el build.
- **Type-check del tooling: `npm run typecheck:scripts`** (= `tsc --noEmit -p tsconfig.scripts.json`). El tsconfig del app **excluye `scripts/**`**, así que el gate normal NO ve la carpeta donde viven el golden y los smoke tests. Sin este gate un extractor puede leer un campo renombrado y la red de seguridad mide mal **en silencio** — pasó con el bundle del juez (4 campos rotos, 3 invisibles para `tsc`). Corre junto al type-check del app cuando se toque `scripts/` o un tipo compartido con el motor. `scripts/_archivo/` queda fuera a propósito.
- Lint por archivo: `npx next lint --file <archivo>`.
- **Lint en worktrees — el conflicto NO se reprodujo el 16-sep-2026.** Se corrió `next lint`
  ENTERO en un worktree, dos veces, y salió limpio en 3 segundos reproduciendo exactamente lo
  que reporta Vercel (los dos errores y las dos warnings preexistentes de `posthog`). O sea que
  lo de abajo describe un entorno que hoy no se da, y **no es razón para saltear el lint
  completo**. Se conserva por si vuelve, no como expectativa.
- **Lint en worktrees, si aparece:** `next lint` puede fallar con exit 1 y `Plugin "@next/next" was conflicted between ".eslintrc.json" and "..\..\..\.eslintrc.json"` — incluso sobre archivos intactos — porque ESLint sube el árbol y carga dos veces el `.eslintrc.json` del repo principal. Es entorno, no código: aíslalo corriendo lint sobre un archivo que no tocaste. Gate alternativo que sí corre: `node_modules/.bin/eslint --no-eslintrc --config .eslintrc.json --resolve-plugins-relative-to <repo-principal> --ext .ts,.tsx <archivos>`. En T5 (03-sep-2026) el conflicto NO apareció en una sesión entera usando `node <repo-principal>/node_modules/next/dist/bin/next lint --file …`; el arreglo de fondo (`"root": true` en `.eslintrc.json`) es config compartida y va en su propio cambio.
- `npm run build` puede fallar localmente por env faltante (p.ej. `FIRECRAWL_API_KEY`). **Eso se
  arregla, no es permiso para cambiarlo por `tsc`** (derogado el 23-sep-2026: la regla vieja
  decía «usá `tsc` para el chequeo local», y así llegó a master un error de prerender que ningún
  chequeo estático ve). Ver el paso 3 del cierre.
- Antes de cada commit: `tsc` limpio (exit 0) + lint. **El lint por archivo (`--file`) sirve
  para iterar rápido mientras escribís; el que decide es el ENTERO, y va sí o sí antes de
  pushear** (ver el gate de cierre). Si usás `--file`, derivá la lista del diff
  (`git diff --name-only`), nunca de memoria: así fue como se escaparon los dos deploys
  del 16-sep-2026.
- **Scripts de diagnóstico/QA** (`scripts/of-*`): facturación, créditos y pruebas de correo. Corren con `node --env-file=.env.local [--import tsx] scripts/of-*.mjs`. Untracked, NO se commitean.

## Testing
- **Un catch-test se verifica EN ROJO mutando el código que vigila, no leyendo el predicado.** Escribir el guard y releerlo no prueba nada: prueba que quien lo escribió cree que mide. La verificación es mecánica y son tres pasos — revierte la línea que el invariante protege, corre el tier, exige que salga rojo, y devuelve la línea. Sin ese paso no hay guard: hay intención.
  **Cuatro veces en el arco del pop-up (13-17 sep 2026) un catch-test estuvo VERDE sobre código roto**, y las cuatro se descubrieron por casualidad —mutando a mano o mirando el navegador—, nunca por el gate. Una auditoría posterior confirmó **102 predicados más que no miden lo que dicen, 94 de ellos en tiers que sí corren en el golden**. Los modos de falla, todos verificados por mutación:
  · **con un COMENTARIO** — el acta que explica la regla nombra el campo que el regex busca, así que la prosa satisface al guard. Borrar el render entero lo deja verde; editar un jsdoc lo pone rojo.
  · **con la FIRMA** — la captura arranca en `function f(r: X, esComprar: boolean)` y ahí está la palabra que el predicado pide.
  · **con un IMPORT** — `/hayAjustesQueMostrar/` sobre el hero lo satisface la línea 9. *Presencia ≠ cableado*: que un identificador aparezca no es que gobierne lo que dice gobernar.
  · **con una GRAFÍA** — prohibir `.map((vd)` se evade renombrando el parámetro a `w`. Un predicado puramente negativo no afirma que lo correcto exista.
  · **con una RAMA LAXA** — en `/A && \(<X|A &&/` la segunda rama es prefijo de la primera y la vuelve trivial. Y un `|` donde hacía falta un `&&` acepta que se cumpla la mitad.
  · **por VECINDAD** — `/A[^]{0,200}B/` en una función de 120 líneas, donde casi todo está a menos de 200 caracteres de casi todo.
  · **y al revés**: un predicado que exige ADYACENCIA muere en silencio cuando alguien mete una condición en el medio. Queda verde y vacío.
  Dos trampas del arnés, las dos medidas: si el extractor no encuentra su propiedad devuelve cadena vacía y el `&&` **deja pasar** (un cero de medición que no distingue «no corrió»); y en este repo **asignarle a un export para mutarlo se ignora en silencio** —tsx/esbuild los emite como getters sin setter—, así que un meta-runner escrito así da verde sin haber mutado nada.
- **Un guard que no corre en el runner se pudre.** `popup-ajustes-catch-test.ts` declaraba «corre dentro del QUICK» y nunca estuvo cableado: 20 invariantes sueltos desde el 13-sep. Y de los 28 catch-tests que solo corren a mano, **nueve están en rojo**: `zona-catch-test.ts` lleva 14 días protegiendo una regla que el repo derogó a propósito el 03-sep (`b822cf1b`). El costo no es solo dejar de cazar — es que después **ese rojo ya no se puede leer**: no se sabe si el producto se rompió o si la regla se derogó.
- **Un catch-test fija la REGLA, no la cifra.** Los que fijan valores recomputados de filas vivas del parque (`deltaPct === -22.5`, `if (umbral !== 3945)`) se ponen rojos solos cuando el motor evoluciona por decisión de producto. La forma sana está en el mismo repo: leer el tope de la constante del motor (`DIST_PIE_TOPE_PCT`) y exigir la relación (`umbral ≡ palanca precio`), no el número.
  **Y al reescribirlo, la regla se lee del módulo, no se supone.** Al sacar los pins de `decisividad-str` se iba a escribir «el 01 de la pirámide es el de mayor decisividad»: es FALSA. `orden-hallazgos.ts` promueve al adverso que pasa el piso por encima de un favorable MÁS decisivo, así que la regla verdadera es una disyunción de dos ramas. Un guard que afirma de más sobre el módulo que vigila es tan inútil como uno que no mide: da rojo sobre código sano.
- **Una fila viva puede no ejercitar la rama que el guard cree vigilar.** En las tres filas de `decisividad-str` el adverso más decisivo YA es el tope del ranking (`iAdv === 0`), así que la promoción del 01 **nunca corre**: borrarla entera dejaba las propiedades del orden en VERDE. Lo que la ejercita es un fixture de cuatro campos sobre la función pura (favorable 0,90 + adverso 0,87 ⇒ abre el adverso; con 0,80 ⇒ no). Mide qué rama corre antes de suponer que el guard la cubre — y cuando la rama no corre con datos reales, el fixture sintético sobre función pura no es un atajo: es lo único que la prueba.
- **Dos constantes que se declaran «espejo» no están atadas por nada.** `DECISIVIDAD_FLOOR` (`analysis.ts`) y `DECISIVIDAD_FLOOR_ORDEN` (`orden-hallazgos.ts`) son dos literales `0.85` en dos archivos, y si se separan el módulo calibra contra un piso y el orden promueve contra otro, en silencio, porque cada archivo sigue siendo coherente consigo mismo. Un `if (A !== B)` de una línea en el gate cuesta nada; el comentario «espejo de» no cuesta nada tampoco, y no sirve.
- **Al sacar pins, mira qué COBERTURA se va con ellos — no solo qué rigidez.** El `pisos` de `decisividad-str` fijaba cifras de filas vivas, pero además hacía `if (!f) F("está ausente")`. Al borrarlo, los 21 chequeos por factor y el invariante pirámide≡módulo quedaron todos detrás de un `if (!f) continue`: con `calcDecisividadesSTR` devolviendo `{}` el tier salía VERDE con la pirámide entera en decisividad 0. Es «un cero de medición que no distingue NO CORRIÓ» aplicado a un objeto completo, y lo agrava que `calibrar()` haga `f?.decisividad ?? 0`: la ausencia se emite como un 0 legítimo. El arreglo es un PISO DE COBERTURA — la lista de lo que siempre tiene que estar (los knobs que no dependen de datos vivos), separada de lo que puede faltar con razón (`sobreprecio` sin mediana, `capex` sin CapEx). Lo encontró una revisión adversarial del archivo ya reescrito, no las ocho mutaciones que se le habían corrido.
- **Reemplazado se retira, apagado se decide, nunca por inercia.** Una superficie sin lector no
  se borra por estar sin lector: primero hay que saber **por qué** lo perdió. Si su contenido se
  mudó a una superficie mejor, es una copia vieja y se retira. Si se apagó sin que nadie lo
  decidiera, puede ser trabajo terminado que nadie enchúfó, y eso se reconecta. Los tres casos
  del 17-sep-2026, que son la evidencia de que la distinción no es teórica:
  · **`sensibilidad` — REEMPLAZADO.** El `SensibilidadDial` ya vive en `CapitulosInversion.tsx`,
    el margen y su banda («colchón amplio/acotado») en el pop-up, y el pop-up además dice a qué
    veredicto CAE, cosa que el drawer nunca dijo. Se retira.
  · **`negociación` — REEMPLAZADO, por el capítulo y no por el pop-up.** `DrawerNegociacion`
    sigue montado en `CapitulosInversion.tsx`; lo muerto era la SEGUNDA montura. Se retira esa.
  · **`reestructuración` — APAGADO.** `EscaleraPie`, `EscaleraPlazo` y `referenciaTasa` no las
    dice ninguna superficie viva: el pop-up hace pie × plazo como GRILLA, que es otra cosa que
    una escalera contra el óptimo, y la tasa no está ahí en ninguna forma. El render se
    conserva; lo que sale es el CAMPO DE PROSA del prompt, que costaba dos bloques de 3-5
    frases para un texto sin superficie. **Lo que no se hace es lo contrario: sacar el render y
    dejar al modelo escribiendo.**
- **«Consumidores reales, no referencias» se aplica al SÍMBOLO, no al archivo.** Un archivo puede
  exportar una superficie muerta y otra viva, y el grep por archivo las confunde.
  `SUBTITULO_PLAN_SALIDA` estuvo a un paso de retirarse porque su único uso está en
  `AnalysisDrawer.tsx` —el archivo del drawer inalcanzable— y ese uso vive DENTRO de
  `DrawerNegociacion`, que el capítulo monta. Mismo error en `GenericFindingCard.tsx`: el
  componente es dev-only, pero `findingDisplay`, en el mismo archivo, alimenta el PDF STR y el
  anexo. Y mismo error al revés en `MiniCard.tsx`, que **no lo importa nadie**: el `<MiniCard>`
  que sí se renderiza es una función local de la landing, sin relación con el módulo.
- **Si un campo se audita, tiene que estar declarado en los DOS lados.** `francoCaveat` lo
  escribe el modelo en LTR y en STR y no lo renderiza nadie; STR lo tenía declarado audit-only
  en `PATHS_SIN_RENDER_STR` —con su razón: se mide, pero no paga reintento quirúrgico— y LTR no
  tenía lista. Del lado sin declaración el campo parece residuo, y alguien lo retira creyendo
  que limpia. Espejo agregado en `PATHS_SIN_RENDER_LTR` (`analysis.ts`).
- **Y esto NO es solo de los gates: un INSTRUMENTO DE DIAGNÓSTICO que mide la grafía y no el hecho hace el mismo daño, sin que ningún tier se ponga rojo.** Al drenar `MEMORY.md` (17-sep-2026) hizo falta saber qué memorias tenían la `description` desfasada —el cuerpo decía «cerrada» y la `description` seguía describiendo el problema abierto— y el detector fue un regex de palabras de estado sobre la prosa. **Dio 23, 25, 30 y 54 según la ventana de lectura, y al leer los 54 a mano quedaron 14 ciertas: 35 eran ruido.** Lo que contaba de más:
  · **la negación** — el cuerpo dice «DEUDA ANOTADA, **NO** RESUELTA» y el regex ve «RESUELTA»; «Mitigación ya mergeada (**no cierra el goal**)», igual;
  · **el enlace** — `[[apagado-ambas-cerrado]]` es el NOMBRE de otro archivo, y cuatro memorias se marcaron por citarlo;
  · **la parte por el todo** — «⛔ CERRADO» aplicado a UNO de tres huecos, en una entrada que dice que quedan dos;
  · **la metáfora** — «las puertas **cerradas**», «la grilla, **cerrada**», «transacciones **cerradas**».
  Acá no había gate que se pusiera rojo: el daño habría sido **escribir 40 `description` falsas**, y una `description` falsa es peor que una línea de más porque es lo que el recall usa para decidir relevancia. La regla es la misma que para un catch-test — **antes de ACTUAR sobre lo que cuenta un instrumento, verificá una muestra a mano**; si la muestra no aguanta, el número no es un número.
  **Y el mismo regex tenía un segundo error, de sintaxis y no de semántica**: `\[([^\]]+)\]` para leer etiquetas de markdown **se corta en el primer `]`**, así que las dos etiquetas que llevían `drawerSequence = ["zona"]` adentro quedaron fuera del censo. Eran 79, no 77. Un contador que no sabe contar el caso con corchetes tampoco sabe que se los perdió.
- **Los tests con shim de storage no modelan el debounce de 500ms.** Cualquier operación que borre y reescriba necesita verificación en navegador midiendo el instante intermedio.

## Revisión visual fija (regla permanente, decisión de Fabrizio, 18-nov-2026)
**Antes de pedirle a Fabrizio que revise cualquier pantalla nueva o cambiada, la revisa el agente en el navegador y le manda las capturas con el resultado de cada punto. Si algo falla, se corrige antes de avisar.** Motivo: la ventana de contacto de Invierte con Franco llegó al preview con barra de scroll y la letra chica cortada en un notebook común; la vio él, no el gate.
- **Medidas**: celular **390 × 844** y **360 × 740**; notebook **1366 × 768** y **1280 × 720** con la barra del navegador (≈650 y ≈610 px de alto útil); la pantalla de Fabrizio, **≈1.210 × 615 px útiles** (20-nov-2026); escritorio **1920 × 1080**.
- **Qué se revisa en cada una**:
  - **Ventanas y hojas caben enteras, sin barra de scroll propia.** Si el contenido es largo, el scroll va adentro y el botón principal queda siempre a la vista. Nada cortado abajo.
  - **Un panel lateral que se abre sobre la página (como el de Franco en el depto) empieza debajo del header** en las cuatro medidas de computador (1366 × 650, 1280 × 610, 1.210 × 615 y 1920 × 1080): no tapa el botón de la cuenta, y su alto se descuenta del header (decisión de Fabrizio, 06-dic-2026).
  - **Ninguna tarjeta cortada con la barra plegada** (pedido de Fabrizio, 06-dic-2026): una respuesta con tarjeta (simulación, comparación) abre sola la barra de Franco, y la tarjeta queda entera en el hilo —ni cortada arriba ni abajo— en las seis medidas. Se prueba escribiendo con la barra plegada y midiendo la tarjeta nueva, no una del historial.
  - La página **sin scroll horizontal** en ninguna medida.
  - **Las páginas pueden pasar hasta 100 px del alto útil en los notebooks** (1366 × 650, 1280 × 610 y 1.210 × 615) **si el botón principal sigue a la vista** sin bajar; las ventanas no (decisión de Fabrizio, 20-nov-2026, al medir el resultado de Invierte con Franco: a 1.210 × 615 pasa ~85 px y se acepta, sin sacar las fotos ni las líneas de «Lo que ve Franco»). Con la pantalla entera de 1366 × 768, el resultado cabe completo.
  - El botón principal se ve sin bajar en la primera pantalla, o queda claro que hay que bajar.
  - Los textos no se cortan ni se montan: títulos largos, nombres largos, montos grandes, comunas largas. **Con datos reales, no solo los de ejemplo.**
  - **Ninguna cifra se corta** (06-dic-2026, decisión de Fabrizio): en tarjetas y líneas con varias cifras («Arriendo $486.000 · Flujo +$113.232»), si no caben en una línea, la segunda cifra baja a otra línea; nunca puntos suspensivos sobre un monto. Se revisa **con sesión** (las cifras reales, no el borroso) a 390 y 360.
  - **Un solo tipo de letra**, el de la app (Inter). Sin monoespaciada ni la fuente del wordmark.
  - Si hay lámina: jerarquía, chips, tarjetas, fondos, botones y textos coinciden con la lámina.
  - Botones y casillas de **al menos 44 px de alto en celular**.
  - **Estados**: vacío, cargando, error, botón deshabilitado y botón mientras envía (que no se pueda apretar dos veces).
  - **El mapa (`/explorar`), en sus estados reales** (decisión de Fabrizio, 09-dic-2026): sin cuenta recién llegado (con el pop-up de bienvenida y después de cerrarlo), con cuenta sin perfil, con cuenta con perfil, con la conversación de Franco abierta y cerrada, y con la tarjeta de un depto abierta. **En ninguno puede quedar un botón tapado.** Motivo: en la prueba de la tanda 1 en su teléfono, la franja fija de Franco tapaba «Comparar 2».
  - **Cerrar y volver**: con la ✕, con Escape y tocando afuera, y la página de atrás queda como estaba.
  - Con el **teclado del celular** abierto, el campo que se escribe y el botón siguen a la vista.
  - Los enlaces no sacan a la persona del flujo sin avisar.
  - La **consola del navegador sin errores**.
- **El alto de ventanas y hojas queda además como prueba automática**: una sonda viva en las cinco medidas (como `popups-alto-webkit-sonda.ts` e `invierte-v2-alto-sonda.ts`, contra una página `/dev/…` con datos de muestra) y, en el tier del QUICK, lo que sostiene esa medida (las reglas de CSS que la hacen caber), verificado en rojo por mutación.
- **Lo que el navegador del agente no puede reproducir se dice, no se da por revisado**: el teclado real del celular no se emula; se revisa con la ventana visible reducida al alto que deja el teclado (≈ la mitad de la pantalla) y se avisa que falta el teléfono real.

## Entorno y seguridad
- Variables de entorno: editalas **solo** en VS Code (`.env.local`) o en el dashboard de Vercel. **Nunca en terminal.**
- **Nunca** pegues keys/secrets en el chat ni en logs — solo nombres de variables.
- Para verificar una variable sin exponer su valor: `Select-String -Path .env.local -Pattern "<NOMBRE>"`.
- **Facturación:** `OPENFACTURA_API_KEY`, `OPENFACTURA_ENV`, `OPENFACTURA_ENABLED` (ver `.env.example`). En prod la emisión está **prendida** (`OPENFACTURA_ENV=prod` + `OPENFACTURA_ENABLED=true` en Vercel); para apagarla basta cambiar `OPENFACTURA_ENABLED` en el dashboard.

## Workflow
- **El índice de memoria lleva NOMBRES, no resúmenes.** Una entrada de `MEMORY.md` es un puntero: etiqueta de **60 caracteres o menos**, y el detalle en el archivo. Si la etiqueta necesita explicar, el que está mal es el archivo — arreglá el archivo. Medido el 17-sep-2026: **39% de las etiquetas pasaban de 60** y ese solo exceso era el **23% del índice**; ocho transcribían entera la `description` del archivo al que apuntaban. Y no es estética: lo que pasa del corte de lectura **se descarta en silencio**, sin avisar — el 14-sep el 21% del índice era invisible, y lo invisible eran las dos PRIORITARIAS que después fueron goals.
- **Cerrar una cola es MOVERLA.** Si un goal cerró, caducó o refutó una entrada: actualizá la `description` del archivo —no solo el cuerpo— y mové su puntero a `CERRADOS.md` **en el mismo cambio**. Cerrar sin mover no es cerrar: deja el índice creciendo con cosas muertas y la `description` mintiendo, que es peor — la `description` es lo que el recall usa para decidir si una memoria es relevante.
  **Excepción, explícita y no por inercia:** una entrada cerrada se queda en el índice **solo si lo que sobrevive es una LECCIÓN todavía aplicable**, y entonces la etiqueta nombra a la lección, no al goal. Primer uso: `cola-salidas-ia-huerfanas-salida-por-mix`, que cerró como cola y quedó como ««consumidores reales» se aplica al símbolo, no al archivo».
  **Y no todo lo que dice «cerrada» lo está**: cerrado con merge pendiente NO es cerrado — es trabajo terminado esperando una acción, y se queda en el índice diciéndolo.
- **Diagnóstico read-only primero**: auditá el estado actual (queries SELECT, leer archivos) antes de escribir cualquier código. Nunca escribas sin entender el estado.
- **Un paso a la vez**: ejecutá, reportá el output, esperá antes de continuar. No encadenar acciones irreversibles.
- **Bloqueado por algo que solo Fabrizio puede hacer** (una llave, un pago, una decisión): el agente lo dice UNA vez, con
  exactamente qué necesita, y se detiene. No vuelve a revisar ni a repetir el mensaje hasta que llegue una respuesta. Si
  el control automático del goal insiste, responde una sola vez que está esperando a Fabrizio y no actúa más.
  Motivo (21-oct-2026): un goal esperando las llaves de sandbox de Flow repitió el mismo chequeo y el mismo mensaje
  decenas de veces sin que nada cambiara.
- **Validá empíricamente** (sandbox, mediciones reales) antes de optimizar. No confíes en supuestos ni en docs sin verificar.
- Mostrá el diff antes de que se apruebe un commit.
- **Los reportes de los agentes también van en tuteo chileno, sin voseo.** Aplica al texto que el agente escribe para el usuario, no solo al copy del producto (ya se coló voseo 5 veces — regla también en "Reglas de formato de texto").
- **QA vía browser: cada cifra reportada va con la URL exacta desde donde se leyó.** Sin URL la cifra no cuenta. Un mockup abierto en otra pestaña ya generó un bloqueante falso que costó un goal completo de diagnóstico.
- **Al mover un dato entre keys de storage: copiar primero, borrar después.** Nunca borrar y después escribir. El shim de los tests es instantáneo; el navegador real tiene debounce, y en esa ventana el dato no existe en ningún lado. Apareció dos veces: en `adoptarDraftInvitado` (invitado→registro) y en `adoptarEnEstaPestana` ("Retomar"). La segunda la cazó el paseo por el navegador, no los 25 tests.
- **Medir con la geometría del motor (sujeto ±20%), nunca con cortes fijos inventados para la medición** — un instrumento propio produce tablas de costo falsas. Al evaluar el filtro de dormitorios en obra nueva se midió con bandas fijas por tipología (3D = 65-85 m²) que no existen en el repo: en el cono oriente esa banda es la de un 2D y no cabe ni un 3D adentro (mínimo real 88,9 m² en Las Condes), así que el informe dio por perdidas cuatro celdas que con la ventana real del motor no pierden nada.
- **Toda cuenta que cree un QA nace en `test_accounts` antes de su primer correo** (decisión de Fabrizio, 26-oct-2026).
  Las de `fabriziosciaraffia+…@gmail.com` y `…@refranco.ai` las marca sola el trigger `marcar_cuenta_interna` de auth.users;
  cualquier otra dirección la inserta el script del QA **antes** de que la cuenta pueda recibir algo. Y ningún correo sale a
  una cuenta de prueba sin `recibe_correos`, ni nunca a una dirección de @refranco.ai que no sea un buzón de Franco
  (`src/lib/correo-destino.ts`, en el único punto de envío). Motivo: el 26-oct las cuentas de prueba eran 23 de los 33
  rebotes del dominio, y 15 cuentas internas sin marcar contaban como personas reales en todos los paneles.
- **Constraints y esquema se verifican LEYENDO el catálogo** (`pg_constraint`, `information_schema.columns`, `pg_indexes`), nunca insertando filas de prueba: dev y prod comparten base, así que una fila de prueba es una fila en producción.
- **QA en prod: confirmá que el deploy está READY antes de ejercitar el código nuevo.** Push, merge y "deployment created" NO significan desplegado — el build tarda minutos y hasta que termina prod sigue sirviendo el commit anterior. Verificá el estado del deployment (Vercel MCP `get_deployment` → `readyState: READY` + `ready`, o el dashboard) y compará ese timestamp contra la hora de tu prueba. Un `?dry=1` recién mergeado se ejercitó 87 segundos ANTES de que su deploy quedara listo: corrió el código viejo, que ignoró el parámetro y escribió fila + grant + boleta + email. Se diagnosticó como "el dry-run no corta las escrituras" cuando el dry-run nunca había corrido. **Corolario**: que los query params aparezcan en el panel de Vercel solo prueba que llegaron en la request, NO que el código los leyó.
- **La extensión Claude-in-Chrome puede fingir bugs de UI.** Síntoma: los clicks dejan de disparar handlers pero el foco y el tecleo siguen funcionando. Es la extensión, no la app — no persigas el bug en el código. Recovery: pestaña nueva o recargar la extensión.

## Skills y herramientas
- Antes de cualquier cambio de **UI o de prompts de IA**, leé las skills en `~/.claude/skills/`: `franco-design-system`, `analysis-voice-franco`, `brand-voice-franco`, `ux-cx-franco`, `testing-patterns-franco`. El skill activo de diseño es `franco-design-system` (no `design-system-franco`, que es backup).
- **Antes de cualquier trabajo visual en modo light, verificá los tokens contra `src/app/globals.css`** (`[data-theme="light"]`) — grep primero, teoría después. Los hexes de este archivo y de las skills pueden estar stale; el CSS no.
- Validación visual: hay **Playwright MCP** disponible (invocación: «usa playwright mcp para [acción]»; docs en `docs/playwright-mcp.md`).
