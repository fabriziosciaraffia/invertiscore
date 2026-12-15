# Paso 6 · fase 0 · la pasada de vocabulario y de diseño (solo lectura)

15-dic-2026 · rama `claude/recorrido-p1`. **No se construyó nada.** Es la lista para el visto bueno de Fabrizio.

Cómo se armó: se barrió el código de `src/` (esta rama, que contiene lo que ya está en producción). La letra, los botones y «Regístrate gratis» se **midieron en el navegador** con `getComputedStyle`, en el dev local (`http://localhost:3011`) y con la sesión de qa-puertac. Quedan fuera /admin, /dev y los comentarios.

## Dos cosas que cambian el alcance

1. **La letra de base del sitio no es Inter.** `src/app/layout.tsx:113` le pone `font-body` (IBM Plex Sans) al `<body>`, así que toda pantalla que no fije `--font-ui` en su raíz sale en IBM Plex. Medido en el pie legal y en «Cookies» de /deptos y /demo, y en el selector de ejemplos de /demo. **Propuesta:** el `<body>` en Inter. Es una sola línea que arregla la mayoría de los casos sueltos, pero toca todo el sitio y necesita su propia revisión visual.
2. **El rojo como botón principal está escrito como regla en dos lugares**: `src/lib/invierte-v2/cifras.ts:63` («en Invierte el rojo es solo el botón principal») y `wizard-v4.css:109` («el único rojo»). La regla nueva del botón negro contradice ambas; hay que reescribirlas, con su acta, junto con los guards que las fijen.

## Pantalla por pantalla (texto de hoy → propuesta)

### Landing `/`
| Dónde | Hoy | Propuesta |
|---|---|---|
| `landing-v14/landing.css`: mono en 105, 110, 160, 189, 201, 214, 235, 470, 484, 497, 519, 558, 569, 588; serif en 179, 316, 429, 460, 480, 543, 549 | etiquetas en JetBrains Mono, títulos en Source Serif | todo en Inter |
| `entrada/hero-entrada.css:34` | el botón del hero se pone rojo con hover o foco | se queda negro |

### /explorar: mapa, tarjeta del pin, lista y pop-up «¿Ver este depto?»
| Dónde | Hoy | Propuesta |
|---|---|---|
| Ordenar de la lista (`explorar/portal.ts:84`) | «Cap rate» | «Rinde al año (bruto)» |
| `portal.ts:591` `PORTAL_COPY.capRate` | «Cap rate» (no se muestra) | borrar |
| Tarjeta y panel (`mapa-todos.ts:187`, `:79`) | «Rinde» / «Rinde al año» | «Rinde al año (bruto)» |
| Pop-up «¿Ver este depto?» (`guia/aviso-analizar.ts:128`) | «Retorno bruto · X anual» | «Rinde al año (bruto) · X» |
| Cambio de pie o plazo en el pop-up (`explorar/explorar.ts:228`) | «Flujo mensual −$X de tu bolsillo.» / «Flujo mensual +$X te queda.» | «Pones $X al mes.» / «Te quedan $X al mes.» |
| Hoja de registro desde un depto (`explorar/abierto.ts:91`) | «…y lo que Franco notó en el depto.» | «…y lo que se ve en sus fotos y su publicación.» |
| Pop-up «¿Ver este depto?» (`aviso-analizar.ts:52, 55, 57`) | «…cuánto rinde y lo que Franco notó en el depto» | «…cuánto rinde y lo que revisamos en sus fotos y su publicación» |
| Enlace compartido, sin cuenta (`abierto.ts:256`) | «Regístrate gratis para ver este depto» | puede quedar, porque solo sale sin sesión; o «Crea tu cuenta gratis y míralo» |
| Flujo negativo (`explorar.css:147`, `:578` `.ex-neg`; se usa en `tarjeta-pin.tsx:421`, `lista-portal.tsx:148`, `compartido-hoja.tsx:89` y `compartido-caido.tsx:60`) | monto en rojo | en tinta: la etiqueta «Pones al mes» ya dice el signo |
| Montos sin redondear (`tarjeta-pin.tsx:418` arriendo y `:421` flujo, `lista-portal.tsx:148`, `compartido-hoja.tsx:89`, `compartido-caido.tsx:60`; helpers `miles` de `tarjeta-pin.tsx:53` y `flujoTexto` de `explorar.ts:172`) | «$412.350» | a miles, con los helpers que ya usan Mi perfil y Mis deptos (`aMilesFlujo`, `arriendoDicho`) |
| Botón principal del pop-up «¿Ver este depto?» (`ModalPlausibilidad.tsx:328`, `.wz-cta`) | rojo | negro (`.wz-cta-tinta` ya existe) |
| Botón del enlace compartido (`explorar.css:328` `.ex-cta-triada`) | degradado azul-ciruela-rojo | negro |
| La «i» de «¿Cómo se calcula?» en el teléfono (`explorar.css:40`) | Georgia / Source Serif cursiva | Inter |

### Chat de Franco (en /explorar)
| Dónde | Hoy | Propuesta |
|---|---|---|
| `franco-conversa/base/decidir.ts:386`, `:487` | «es el que menos te pide al mes» | «es con el que menos pones al mes» |
| `decidir.ts:1127` | «es de los que menos te piden al mes» | «es de los que menos te hacen poner al mes» |
| `plantillas.ts:133, 134, 137, 142, 147` | «los usados no te alcanzan porque piden el pie al contado» | «…porque en un usado el pie se paga al contado» |
| Tarjeta del chat (`asesoria/recorrido.ts:490`) | «Arriendo y flujo al mes» · «Arriendo $X · Flujo −$Y» | «Arriendo y lo que pones al mes» · «Arriendo $X · Pones $Y» |
| `explorar/asesoria/tres.tsx:50` (+ `asesoria.css:221`) | monto sin redondear y en rojo | a miles y en tinta |
| Tarjeta del tope en el chat (`plantillas.ts:128-130`; captura `capturas-afinar/20-hallazgo-chat-uf-0-360.jpg`) | con el tope en cero: «Te alcanza para deptos de hasta UF 0» | **hallazgo de este turno, del mismo tipo que el punto 5:** «Con tus deudas de hoy, no te alcanza para un crédito.» Lo mismo puede pasar en `no_alcanza` y en `comparar-zonas` |
| «Dale» | ningún texto a la vista (solo en las listas de palabras que se reconocen) | — |

### Mi perfil `/explorar/perfil`
- El rótulo visible ya dice «Lo que vas a necesitar para el banco» (punto 3). Queda una constante muerta, `MI_PERFIL_COPY.banco` = «Lo que suele pedir el banco» (`asesoria/mi-perfil.ts:136`), que nadie renderiza: **propongo borrarla**.
- Los montos van a miles y no aparecen «pide» ni «codeudor». `.mp-error` va en rojo, pero es un error de formulario: está permitido.

### /deptos (medido con sesión de qa-puertac: Ñuñoa · 3 dormitorios · UF 4.000 a 6.000)
| Dónde | Hoy (medido) | Propuesta |
|---|---|---|
| h1 `.dp-titulo` (`deptos.css:8`; también `/i/[codigo]`) | «Accede antes que el resto…» en **Source Serif 4** | Inter |
| Número grande `.dp-cifra` (`deptos.css:51`) | «16» en **Source Serif 4** | Inter |
| Título de la banda `.dp-banda-t` (`deptos.css:74`) | «Regístrate gratis y revísalos ahora mismo.» en **Source Serif 4** | Inter |
| **Banda de registro con sesión iniciada** (`deptos-cliente.tsx:478-489`; textos en `deptos/respuesta.ts:163, 165`) | con sesión sale igual: «Regístrate gratis y revísalos ahora mismo.», «Entrar con Google», el correo prellenado y «Quiero verlos» | con sesión, sin la banda: título «Te avisamos cuando haya nuevos» y un solo botón negro, «Ver mis deptos» |
| `.sel-neg` (`deptos.css:162`, en `PrimeraSeleccion.tsx:314`; ese componente también está en el dashboard y en `HojaPrimeraSeleccion`) | flujo en rojo y sin redondear | en tinta y a miles |
| `PrimeraSeleccion.tsx:312` (`guia/copy.ts:38`) | «Flujo mensual» | «Te sobran al mes» o «Pones al mes», según el signo |
| `.dp-regalo` (`deptos.css:119`) | tarjeta con fondo rojo | por decidir: es la oferta del regalo, uno de los usos que la regla del rojo permite |
| `.dp-boton` (`deptos.css:94`) | «Quiero verlos», blanco sobre la banda oscura | negro, o que la banda deje de ser oscura |

### Pop-up de compra (medido en `/dev/popups`)
- La letra es Inter en todo, salvo el chip «✓ Comprar · 88», que sale en IBM Plex.
- **El botón principal, «Aprovechar · 3 por $14.990», es rojo** (`rgb(200,50,60)`). Hay que decidir: la regla del rojo lo permite para la acción principal y para la oferta, pero la regla nueva dice que el botón principal es negro.

### Dashboard
| Dónde | Hoy | Propuesta |
|---|---|---|
| `dashboard/archive.tsx:184`, `:500` | flujo negativo en rojo y sin redondear (`fmtCLPSigned`) | en tinta y a miles |
| `bienvenida.tsx:103` | botón principal rojo | negro |
| `bienvenida.tsx:75` | h1 en serif | Inter |
| `oferta-casa.tsx:22` (`casa.css:21, 25`) + `mapa-casa.tsx:72` (`casa.css:90`, botón con foto) + la selección | **posible doble botón principal**: la tarjeta roja de la oferta y el botón con foto del mapa | uno solo; falta medirlo con una cuenta en ese estado |
| `casa-copy.ts:43-44` | «Ver este depto» / «Ver este depto · usa tu regalo» | ver la sección de «Ver este depto», más abajo |
| Comparar guardados (`explorar/guardados.ts:98`) | «Flujo mensual» | «Te sobran o pones al mes» |
| `/comparar` (`lo-que-sigue/copy.ts:181`; los encabezados de `comparar-vista.tsx:73` van en mono) | «Flujo mensual» | lo mismo, y los encabezados en Inter |

### Mis deptos
- `mis-deptos/comparar-mis.ts:25` dice «Ver el depto», junto a «Ver el informe». Los montos ya van a miles y ninguno sale en rojo.

### Invierte con Franco `/invierte/…`
| Dónde | Hoy | Propuesta |
|---|---|---|
| `.inv-principal` (`components/invierte/invierte.css:55-56`; 19 pantallas) | botón principal rojo | negro |
| `invierte-v2/cifras.ts:50`, `alternativas.ts:71`, `depto-flujo.ts:59`, `ResponderContraoferta.tsx:116` | «Cap rate» | «Rinde al año (bruto)» |
| `b4.ts:261` (h1 de la contraoferta) · `depto-flujo.ts:193, 196, 198` | «Piden UF X» · etiqueta «Piden» | «Su contraoferta: UF X» · «Contraoferta» |
| `depto-flujo.ts:328` | «Quien vende pide otro precio» | «Quien vende contraofertó» |
| `visita.ts:128` | «Ya visitaste: piden UF X» | «Ya visitaste · contraoferta UF X» |
| `b4.ts:232` | «Quien vende pide UF X, fuera de plazo» | «Quien vende contraofertó UF X, fuera de plazo» |
| `cambios.ts:178` | «ahora deja / pide $X al mes» | «ahora te sobran / pones $X al mes» |
| `detalles-modo.ts:96` | «te pide $X menos al mes» | «pones $X menos al mes» |
| `opciones.ts:48`, `:156` | «El que menos te pide al mes» | «Con el que pones menos al mes» |
| `opciones.ts:252` (`/invierte/opciones`) | «Esto cambia con un **codeudor** o con menos cuotas al mes.» | «Esto cambia si complementas renta o con menos cuotas al mes.» |
| `lectura-franco.ts:97` (`LoQueVeFranco.tsx`, `TarjetaDepto.tsx:67`) | «Lo que ve Franco» | «Lo que vimos en sus fotos» |
| `lectura-franco.ts:100` (h2 en `/invierte/depto`) · `LoQueVeFrancoDepto.tsx:12` | «Lo que Franco notó en el depto» · «Ver todo lo que Franco notó» | «Lo que vimos en el depto» · «Ver todo lo que vimos» |
| `cifras.ts:40` `clpCifra`, `opciones.ts:271` | montos redondeados al peso | a miles |

### Correos (los 46 de `/dev/correos`, medidos)
- **44 de 46 llevan el título en Source Serif 4**: `FUENTE_TITULO` en `email/plantilla-clara.ts:22`, y además `correo-inmediato.ts:59` y `correo-semanal.ts:244, 265, 410`. **Propuesta:** `FUENTE_UI` (Inter). Los dos que faltan («aviso pedido» y la banda del semanal) no tienen titular. El preheader oculto sale con la letra por defecto, pero no se ve.
- Semanal:
  - el botón `botonRojo` (`correo-semanal.ts:229-236`) pasa a negro (el de tinta ya existe en `plantilla-clara.ts:95`);
  - el flujo (`correo-semanal.ts:206`) va en rojo y sin redondear: pasa a tinta y a miles.
- Los botones de oferta (`invierte-v2/b4-correo.ts:30, 31, 33, 34, 41`) dicen «Ver el depto», y el semanal (`correo-semanal.ts:69`) dice «Ver este depto».

### Otras pantallas
- **`/semanal`** (`semanal-lista.tsx`):
  - «Flujo mensual» en rojo (425-427);
  - título en serif (451);
  - CTA en rojo (475).
- **`/payments/return`** (`GuiaBusqueda.tsx`):
  - título en serif (234);
  - «Flujo mensual» en rojo y sin redondear (274-276);
  - «Ver este depto» (294).
- **`/comunas/[slug]`**:
  - `page.tsx:431, 445`: «no constituye **asesoría de inversión**» → «no es una recomendación de compra».
  - `VeredictoCuota.tsx:306`: «el 2D **pide** X bajo la mediana» → «el 2D se publica X bajo la mediana».
  - `.cm-negativo` en rojo (`comunas.css:37, 52, 58, 104, 114`).
- **Wizard `/analisis/nuevo-v4`**:
  - `screensActo2.tsx:102`: «Precio pedido» → «Precio publicado».
  - `:103`: «El precio que pide el vendedor…» → «El precio al que está publicado…».
  - `wizardV4Nodes.ts:294`: «¿Cuánto piden por él?» → «¿En cuánto está publicado?».
  - `plausibilidad.ts:432`: «Revisa el precio pedido.» → «Revisa el precio.».
  - `screenResumen.tsx:1247, 1250`: «Retorno bruto» → «Rinde al año (bruto)».
  - `.wz-cta` rojo (`wizard-v4.css:110`, `InformeEnCamino.tsx:217`) → negro.
- **`/metodologia`**:
  - `page.tsx:50`: «un camino a Comprar que pide demasiado» → «…que exige demasiado».
  - `metodologia.ts:32`: «Flujo mensual: …» → «Lo que te queda o pones al mes: …».
  - `:53`: «pide más de X% de descuento» → «necesita más de X% de descuento».
- **`/faq`**:
  - `faq-data.ts:55`: «cash-on-cash» → «lo que rinde la plata que pones».
  - `:95`: «el flujo mensual» → «lo que te queda o pones al mes».
- **`/about` y `/aprende`**: CTA en rojo (`about/page.tsx:41`, `aprende/page.tsx:63`), con mono e IBM Plex.
- **Otras**:
  - `global-error.tsx:45`: botón rojo.
  - `perfil/page.tsx:255, 304`: cifras en mono y en rojo.
  - `chrome/AppFooter.tsx:59`: el pie global en mono.
- **«pedir» con otro sentido, que se queda**: «pide tu código», «pide uno nuevo», «ofertar o pedir visita», «pedir rebaja», «¿Qué me va a pedir el banco?», «los bancos suelen pedir 2 años», «la inmobiliaria pide registrarte».

## El informe (va con su rediseño: solo se lista, no se toca)
- **Medido en `/demo`**:
  - 120 textos en Inter.
  - En Source Serif 4: «Para Comprar: pie de 30%…» y el resaltado «descuento de 2%, fácil de negociar».
  - En IBM Plex: el selector «Ejemplo en renta larga / corta», «Analizar otro depto» y el pie legal.
- **«Cap rate», «Cash on cash» y «Flujo mensual»**:
  - los documentos `DocumentoLTR`, `DocumentoSTR` y `DocumentoAmbas`;
  - `LosNumeros`, `ModalCalculo` y `ModalCalculoStr`;
  - `GenericFindingCard` y `SeisCifrasStr`;
  - «Tu flujo mensual» en los dos `CapitulosInversion`;
  - las glosas, los tooltips y el anexo;
  - el motor: `analysis.ts`, `cap-rate-hallazgo.ts`, `short-term-score.ts` y `comparativa-findings.ts`.
- **«pide» / «precio pedido»**:
  - `como-lo-pagas.ts` («El vendedor pide»);
  - `titular-motor.ts` y `lo-que-haria-yo.ts`;
  - `HeroLTR`, `HeroStrDictamen`, `PopupAjustes` y `CapitulosInversionStr`;
  - `cap-rate-hallazgo`, `distancia-veredicto-hallazgo`, `salida-por-mix` y `analysis.ts`;
  - la comparativa: `comparativa-findings`, `comparativa-hero-copy` y `comparativa-chart-notas`.
- **Letra que no es Inter**:
  - 29 usos en `components/analysis`;
  - 89 en `components/comparativa`;
  - además `analisis/[id]`, `renta-corta`, `share`, `WalletStatusCTA` y `SharedConversionCTA`.
- **Rojo**:
  - `.neg` de los documentos, `HeroComparativa`, `TablaSideBySide:164` y `WalletStatusCTA`;
  - el botón rojo de `TicketPack` (`.lqs-rojo`);
  - los títulos en serif de `lo-que-sigue.css:43-44`.
- **Lenguaje interno**: `RevisionInforme.tsx`, «Lo que Franco notó en el depto».
- **«asesor financiero» en el pie legal**: `DocumentoLTR:553`, `DocumentoSTR:579` y `DocumentoAmbas:608`.

## «Ver este depto» frente a «Ver el depto»
- **«Ver este depto»**: unas 20 constantes.
  - El mapa: `explorar.ts:234`, `portal.ts:587` y `:634`, `mapa-todos.ts:196` y `:198`, `comparar-mapa.ts:93`.
  - El pop-up: `aviso-analizar.ts:31`, `:45` y `:47`.
  - La compra: `compra-desde-depto.ts:124` y `precio-publicado.ts:17`.
  - El chat: `decidir.ts:1110`, `puertas.ts:9`, `plantillas.ts:299` y `depto/comparar.ts:28`.
  - El dashboard, la guía y el semanal.
- **«Ver el depto»**: tres lugares.
  - `VOLVER_COPY.depto`, en la barra del informe y en `/invierte/depto`.
  - `COMPARAR_MIS_COPY.verDepto`, en Mis deptos.
  - Los 5 botones de oferta de `b4-correo.ts`.
- **Propuesta**: «Ver este depto» donde abrirlo gasta un crédito, porque ahí se está decidiendo; «Ver el depto» donde ya está pagado o ya es tuyo (la barra del informe, Mis deptos y los correos de oferta). Si se prefiere una sola, «Ver este depto».

## Conteo (textos a la vista fuera del informe, sin repetir constantes)
| Categoría | Hallazgos |
|---|---|
| «pide» por lo que cuesta o exige un depto | 22 |
| «Cap rate», «Retorno bruto», «Cash on cash», «Flujo mensual» y «Flujo» | 19 |
| Montos en rojo | 11 lugares |
| Montos sin redondear a miles | ~14 usos, 5 helpers |
| Botón principal que no es negro | 14 (el de Invierte cubre 19 pantallas) |
| Posible doble botón principal | el dashboard (falta medirlo con una cuenta en ese estado) |
| Letra que no es Inter | la base del body, ~20 lugares y 44 correos |
| «Regístrate gratis» con sesión en /deptos | 1 lugar (2 textos), **medido** |
| Lenguaje interno | 7 |
| «codeudor» | 1 |
| «asesoría de inversión» | 2 (/comunas) |
| «Dale» | 0 a la vista |

## Lo que no se midió
- El dashboard con la oferta y el mapa a la vez: falta una cuenta de QA en ese estado.
- Invierte en el navegador: la letra y los botones salen del código (`.inv-principal` es `#C8323C`).
