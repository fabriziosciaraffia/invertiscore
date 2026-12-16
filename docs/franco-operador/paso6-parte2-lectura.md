# Paso 6, segunda parte — lectura (solo lectura, 15-dic-2026)

> **Este documento no cambia nada.** Es lo que pidió Fabrizio para decidir la segunda parte: qué pasa si el body pasa a Inter, y la lista de botones rojos separada en dos.

## 1. Inter en el body: qué cambia

**Cómo está hoy.**
- `src/app/layout.tsx:113` pone `fuentes-franco font-body` en el `<body>`.
- En Tailwind, `font-body` y `font-sans` apuntan a `var(--font-body)` (`tailwind.config.ts:14` y `:18`). Esa variable es IBM Plex Sans (`src/app/fuentes.css:813`).
- `globals.css:239` y `:388` también usan `var(--font-body)`.
- Inter vive en `--font-ui` (`fuentes.css:814`). Las pantallas nuevas la piden en su raíz.

**Cambio recomendado: una línea.** En `fuentes.css:813`, `--font-body` pasa a valer lo mismo que `--font-ui`. Hay dos alternativas peores:
- Cambiar la clase del `<body>`: no alcanza a las 70 o más clases `font-body` y `font-sans` explícitas.
- Cambiar la configuración de Tailwind: deja `globals.css` en Plex.

Con la variable, todo lo que hoy dice «Plex» pasa a Inter de una vez. Hay que hacer además dos cosas:
- El pie diferido (`fuentes.css:809`, `footer[data-fuente-diferida]`) apunta al *fallback* de Plex. Hay que pasarlo al de Inter, o el pie se ve con otras métricas mientras carga.
- Si ya nadie usa Plex, se pueden dejar de descargar sus archivos (en `fuentes.css`). Es una ganancia de LCP, pero es un cambio aparte, que se mide.

**Las pantallas que NO cambian** (su raíz ya pide Inter):
- `/explorar` y la conversación de Franco, Mi perfil (`/explorar/perfil`), `/deptos`, la casa y Mis deptos;
- `/pricing`, el wizard (`/analisis/nuevo-v2`), la guía y lo-que-sigue, `/comunas`;
- el header, la landing, Invierte con Franco (`/invierte/*`), `/checkout`, `/payments/return`;
- `/login`, `/register`, `/recuperar`, `/restablecer` y `/entrar`.

**Las que cambian y hay que revisar en las seis medidas.** Hay 81 usos explícitos de `font-body` en `.tsx`.

| Superficie | Dónde está | Qué mirar |
|---|---|---|
| **El informe** | `results-client`, `components/analysis/*` (18 usos), `components/comparativa/*` (6) | Inter es más ancha que Plex. Las cifras de las tarjetas, las tablas y los chips pueden partirse o cortarse. Ojo: el informe por dentro va con su rediseño. |
| `/admin` | 29 usos | Es interno, pero tiene tablas densas. |
| `/dashboard` (el archivo de análisis) | 3 usos | La fila del teléfono, que es una línea con nombre, veredicto, flujo y fecha. |
| `/cuenta`, `/perfil` | | Los montos de los pagos y el saldo. |
| `/comparar`, `/share/comparativa/[token]` | | La tabla lado a lado. |
| `/faq`, `/about`, `/aprende`, `/contact`, `/privacy`, `/terms`, `/metodologia`, `/not-found` | | Texto largo: cambia el largo de línea y el alto de página. |
| `/demo` | | Es el informe de ejemplo: lo mismo que el informe. |
| `/semanal` | | Las tarjetas de la selección. |
| `/comunas` | En parte | Las piezas que no están bajo la raíz Inter. |
| El pie global | | Además del *fallback* diferido. |
| Documentos del informe (PDF) | | Si toman `--font-body` al imprimir. |

**Riesgos que mide la revisión.**
- Inter tiene la «x» más alta y es más ancha. Todo lo que hoy cabe justo (los montos grandes, «Rinde al año (bruto)» en un chip, las comunas largas) hay que verlo a 360 y a 390.
- Las guardas del QUICK que leen la clase `font-body` (tiers del informe y del chrome) van a dar rojo si se cambia la clase. Si se cambia solo la variable, no: por eso conviene la variable.

## 2. Botones rojos

Regla vigente: el rojo es para la acción principal, BUSCAR OTRA, los montos negativos y los errores de formulario.

### 2a. Acción principal de una pantalla

| Botón | Dónde |
|---|---|
| «Siguiente» / «Analizar» del wizard | `.wz-cta` (`formulario-v4/wizard-v4.css:110`), también en `InformeEnCamino` |
| Confirmar en la ventana de plausibilidad | `ModalPlausibilidad` |
| La acción de cada pantalla de Invierte con Franco | `.inv-principal` (`invierte.css:56`; firmar, seguir, ofertar, «Seguir con este») |
| «Analiza tu primer depto» | `bienvenida.tsx:103` (dashboard sin análisis) |
| La acción de la selección semanal | `semanal-lista.tsx:475` |
| El llamado de `/about` y `/aprende` | `about:41`, `aprende:63` |
| «Reintentar» del error global | `global-error` |
| Reintentar el informe | `ErrorInforme` |
| «Analiza otro depto» al final del informe | `NextAnalysisCTA` |
| El llamado del share público | `SharedConversionCTA` |
| La portada del informe | `PortadaInforme .doc-btn` |
| Aplicar en el pop-up de ajustes del informe | `PopupAjustes .pjx-btn` |
| El hover del llamado de la entrada | `hero-entrada` |
| El llamado con degradado del mapa | `.ex-cta-triada` (azul a rojo) |
| El botón del correo semanal | `botonRojo` (los correos no se tocan en este paso) |
| «Ver este depto» del pop-up | `AvisoAntesDeAnalizar` (sale en la captura `popup-con-saldo`) |

### 2b. Oferta de compra

| Botón | Dónde |
|---|---|
| «Aprovechar · 3 por $14.990» | El pop-up sin saldo |
| El ticket del pack | `TicketPack .lqs-rojo` |
| El regalo de `/deptos` | `.dp-regalo` |
| La oferta de la casa | `.ca-oferta` |

La decisión sobre los dos grupos es de Fabrizio, en la segunda parte.
