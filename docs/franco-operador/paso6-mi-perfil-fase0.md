# Paso 6 · Mi perfil de inversión, FASE 0 (láminas 22 a 22e, 18-dic-2026)

Solo lectura: no se construyó nada. Rama `claude/recorrido-p1`. Lo que sigue se leyó del código de la rama (con `archivo:línea`) y de la base (solo SELECT). La página vive en `/explorar/perfil`:
- `src/app/explorar/perfil/page.tsx`, la entrada;
- `vista-mi-perfil.tsx`, la vista;
- `src/lib/asesoria/mi-perfil-servidor.ts`, el servidor;
- `mi-perfil-cuentas.ts`, las cuentas puras;
- `mi-perfil-pagina.ts`, los textos.

La vigila el tier MI-PERFIL (`scripts/eval/golden/mi-perfil-catch-test.ts`).

**Hoy hay 6 filas en `inv_perfiles` y las 6 son de prueba** (`es_prueba`). Ninguna persona real tiene perfil todavía, así que cambiar reglas o el significado de una columna no deja a nadie a medio camino.

## 1. Cada dato de `inv_perfiles`: dónde se cambia hoy

Las columnas son las del catálogo (`information_schema.columns`). «Página» quiere decir `POST /api/asesoria/mi-perfil` (`src/app/api/asesoria/mi-perfil/route.ts:44-59`), que acepta una cosa a la vez (`pedidoMiPerfil`, `mi-perfil-cuentas.ts:173-184`).

| Dato (columna) | Desde la página | Solo desde otro lado |
|---|---|---|
| `experiencia` | — | El chat (guion, `decidir.ts:111`) y la asesoría vieja |
| `comunas` / `donde` | — | El chat (`perfilDeConversacion`, `perfil-guardado.ts:145-146`: la comuna que mira, una estación = metro, «todas» = convenga); la asesoría vieja; Invierte |
| `renta_liquida_clp` (y `no_dice_renta`) | — | El chat; Invierte. La hoja «Cambiar mis datos» lo manda a Franco (`vista-mi-perfil.tsx:144-147`) |
| `pie_uf` / `pie_tiene` / `tope_pie_uf` | — | El chat; Invierte |
| `aporte_mensual_clp` | **Sí**, hoja del aporte (`vista-mi-perfil.tsx:67-113`), de $0 a $300.000 | La asesoría vieja (slider `APORTES`, `aporte.ts:11`). **El chat nuevo no lo pregunta** (queda en `pendientes`, `perfil-guardado.ts:198`) |
| `preaprobado` / `monto_preaprobado_uf` | — | El chat (guion `preaprobado` y `preaprobadoUF`); Invierte. Los documentos (`inv_documentos`) mandan sobre lo dicho |
| `tipo_renta` | **Sí**, hoja «Cambiar mis datos» (`vista-mi-perfil.tsx:116-152`) | El chat |
| `otras_cuotas_clp` (deudas) | **Sí**, hoja de deudas (Afinar, `:206-226`) | El chat |
| `rango_edad` + `tope_supuestos.chips.montos.edad` | **Sí**, hoja de edad (Afinar) | El chat |
| Segunda renta (`tope_supuestos.renta2CLP`, `tipoRenta2`, `compra`) | **Sí**, hoja de complementar renta (`:230-274`) | El chat |
| Financiamiento (`tope_supuestos.financiamiento`) | — | Solo el chat |
| `plazo_anios` / `tope_supuestos.plazoElegido` | — | Lo deja una simulación del depto en el chat; `plazo_anios` es derivado |
| `objetivo` / `tipo_perfil` | — | Solo la asesoría vieja. El chat nuevo guarda «ambas» y lo deja pendiente |
| `tope_uf`, `tope_fuente`, `tope_renta_uf`, `tope_supuestos` | Derivados: se reescriben con cada guardado | — |
| `avisar_cuando_alcance` | — | El botón de Invierte (pregunta 5) |
| `interes_nuevos(_at)`, `lupa` | — | La asesoría vieja |
| `elegidos`, `preocupaciones`, `camino`, `origen`, `es_prueba` | — | Invierte y la asesoría; `camino` es una constante |

**Para la lámina 22:** de las seis filas de «TU PERFIL», **hoy solo el aporte tiene hoja**. Experiencia, Dónde buscas, Recibes al mes, Tu pie y Preaprobación necesitan hojas nuevas. Cada una pasaría por el mismo guardado de la conversación (`guardarPerfilConversacion`), como ya lo hacen deudas, edad y la segunda renta.

## 2. Completo o a medias, y lo mínimo para el tope

**Hoy no existe la idea de «completo».** Hay tres señales distintas:
- **La página:** `estado` puede ser `sin_tope | sin_pie | sin_credito | con_tope` (`mi-perfil-servidor.ts:35`, `:114-117`). Entra cualquier cuenta con una fila (`page.tsx`).
- **El chat:** el tope es «estimado» (renta y pie) o «afinado» (también edad y deudas) (`tope.ts:54`).
- **La fila:** `tope_supuestos.pendientes` = `["objetivo","aporte"]` cuando la fila nace del chat (`perfil-guardado.ts:198`, `:214`).

**Lo mínimo para el tope** (`calcularTope`, `tope.ts:31-65`): pie > 0 y renta, o pie > 0 y un monto preaprobado. **Pero la página no usa el monto preaprobado dicho en el chat.** `perfilTopeSembrado` (`perfil-guardado.ts:108-114`) deja fuera `preaprobadoUF`, el financiamiento y el plazo elegido. En la página, el tope sale de la preaprobación **solo** con una aprobada y vigente en `inv_documentos` (`mi-perfil-servidor.ts:81-85`).

### El «4 de 6» no se puede contar con lo que guarda la fila

Hay dos datos con valor por defecto, que no distinguen «no lo dijo» de «dijo esto»:
- `preaprobado` es NOT NULL con defecto `'no'`: un «Todavía no» no se distingue de «no lo preguntamos».
- `donde` es NOT NULL con defecto `'cerca'`, y el chat guarda «convenga» cuando no hay comuna (`perfil-guardado.ts:227`): «Me da igual» no se distingue de «no lo preguntamos».

Y un tercero con doble significado:
- `aporte_mensual_clp` NULL quiere decir dos cosas: «falta» (fila del chat, con `pendientes` que incluye «aporte») y «sin límite» (asesoría vieja: el alto «$300.000+» se guarda como NULL, `perfil.ts:61-62`).

**Propuesta:** una marca de lo respondido en `tope_supuestos.dicho` (`{ donde, preaprobado, aporte, … }`), escrita por el chat y por la página al guardar. Va en JSON, así que no necesita migración. Sin la marca:
- un dato con valor por defecto cuenta como «Falta»;
- un aporte NULL cuenta como «Falta», salvo que la fila sea de la asesoría vieja.

Como todas las filas de hoy son de prueba, esta segunda regla basta.

## 3. El círculo de Franco que se extiende con una frase

No es un componente aparte. Vive **dentro de `Asesoria`** (`src/app/explorar/asesoria/asesoria.tsx`):
- `textoBurbuja` (`:1012`);
- el temporizador que la extiende y la recoge (`:1017-1031`, `CIRCULO_MS` = 8 s, en `src/lib/asesoria/circulo.ts:13`);
- el botón `.as-burbuja` (`:1052-1054`);
- el círculo `.as-fab` (`:1048`).

Está atado al estado de la conversación del mapa. En Mi perfil, el círculo de hoy es un enlace pelado a `/explorar?asesoria=abrir` (`vista-mi-perfil.tsx:468`, `URL_ABRIR_CHAT` en `mi-perfil.ts:29`).

**¿Se puede usar? Sí, extrayendo la parte que se ve.** Sería un `CirculoFranco` con la frase, el reloj de 8 s y el CSS `.as-burbuja`/`.as-fab`, que el mapa siga usando igual (un catch-test que lo verifique). Mi perfil le pasaría la frase del bloque a la vista:
- un `IntersectionObserver` por bloque;
- una vez por bloque y por visita (en memoria, o `sessionStorage` por pestaña);
- se recoge al seguir bajando;
- no aparece con una hoja abierta (`hoja != null`).

**Lo que falta:** abrir el chat «con ese tema ya planteado». Hoy solo existen `?asesoria=abrir` (la conversación donde quedó) y `?asesoria=ajustar` (`asesoria.tsx:246-248`). Hace falta un parámetro nuevo (por ejemplo `?asesoria=tema&t=pie`) que la conversación resuelva sin el modelo: una plantilla o la pregunta escrita en el campo. **Si el tema se manda como mensaje al modelo, cada toque es una vuelta pagada.**

## 4. «Hoy no te alcanza»: lo que responde la regla sin llamadas nuevas

Todo es puro, sobre funciones que ya existen (`src/lib/tope/regla.ts`) y lo que la página ya lee: la fila, la UF, la tasa y el universo en memoria.

**Cuánto pie más.** Para llegar a un precio Y se necesita `max(Y × (pie % + gastos %), Y × (1 + gastos %) − crédito)`, menos el pie que ya tiene:
- el crédito sale de `creditoPorRentaRegla` (`regla.ts:70-78`);
- **ojo:** no se puede tomar `Tope.creditoUF`, que viene recortado cuando limita el pie (`tope.ts:63`);
- con una preaprobación aprobada, el crédito es el monto preaprobado;
- si lo que limita es la renta, más pie igual ayuda (tope por renta = (pie + crédito) ÷ (1 + gastos)), y la fórmula lo cubre.

**El tope sin deudas.** `calcularTope({ ...pt, deudasCLP: 0 })`, igual que hace hoy la tarjeta de deudas con `afinarDe` (`mi-perfil-cuentas.ts:209-224`). El supuesto sin el dato es 0 (`supuestos.ts`), así que «sin deudas» es lo mismo que «sin el dato».

**Complementar renta.** Se puede decir cuánta renta más haría falta. Es la cuota necesaria para el crédito que falta, dividida por 25 %, y eso es renta computable. Sirve solo si lo que limita es la renta o las deudas (`Tope.limita`, `tope.ts:58`), no si limita el pie.

**El precio más bajo entre los que convienen.** Sale del universo que la página ya tiene en memoria (`universoRapido()`, `mi-perfil-servidor.ts:106`): `min(precioUF)` de los candidatos con `comprar[plazo]` al plazo de la persona.
- Hay que decidir si va en sus comunas (si las tiene) o en todo el mapa. Propuesta: en sus comunas, y si ahí no hay ninguno, en todo el mapa, diciéndolo.
- **No necesita una consulta nueva.** `noConvieneHoy` y `dentroDelTope` ya recorren ese mismo universo.

**Cuándo se muestra.** Hoy, un tope > 0 sin ningún depto dentro cae en `con_tope` con «Contarle a Franco» y «Hoy no hay deptos que calcen» (`vista-mi-perfil.tsx:372-374`, `:390`). La lámina 22e reemplaza ese caso y además `sin_credito` y `sin_pie`. Los tres textos de hoy salen.

## 5. `avisar_cuando_alcance`

- **Quién la escribe:** solo `pedirAviso` (`src/lib/invierte-v2/perfil-servidor.ts:399-406`). La llama el botón «Avísenme cuando algo me alcance» del resultado de Invierte (`src/components/invierte-v2/ResultadoOpciones.tsx:123` → `/api/invierte-v2/avisar`). Marca `true` y crea una tarea interna `avisar_alcance` en `inv_tareas`.
- **Quién la lee:** solo el panel `/admin/invierte-v2/[userId]` (línea 194, «pidió aviso cuando algo le alcance»).
- **Lo que no existe:** ningún cron ni ningún correo la lee. **No se envía nada.** El comentario lo dice: «el envío del aviso es de otra etapa».
- **En la base:** 0 filas en `true` y 0 tareas `avisar_alcance`.

**Consecuencia para la lámina 22e:** «Te escribo cuando entre un depto que convenga dentro de tu tope» sería **una promesa sin quien la cumpla**. Hay dos caminos:
- (a) construir el envío. Lo natural es apoyarse en el aviso inmediato que ya existe (`perfil_busqueda`, `inmediato_baja_at`), con el tope como `precio_max_uf`;
- (b) que el botón solo anote, con un texto que no prometa un correo.

## 6. Si el aporte acepta más de $300.000

En la página hay tres cosas que lo frenan, y las tres se cambian a la vez:
- el tope de la vista, `APORTE_MAX = 300_000` (`vista-mi-perfil.tsx:29`, `:81`), y el aviso «Hasta $300.000 al mes.» (`mi-perfil-pagina.ts:123`);
- la validación del servidor, `aporteValido` (`mi-perfil-cuentas.ts:27-28`): un monto mayor da **400** en `POST /api/asesoria/mi-perfil`;
- el texto «De $0 a $300.000.» (`mi-perfil-pagina.ts:119`), que la lámina ya saca.

En el chat de Franco **no se rompe nada**: no lee `aporte_mensual_clp` (`sembrarDesdeFila` no lo siembra, `perfil-guardado.ts:62-77`) y elige los 3 sin límite de aporte (`decidir.ts:267`).

En la asesoría vieja, `?asesoria=ajustar`:
- `estadoDePerfil` devuelve el monto guardado (`perfil.ts:80`);
- si no es uno de los altos del slider (`APORTES`, `aporte.ts:11`), al volver a guardar `validarPedidoPerfil` lo rechaza con «aporte» (`perfil.ts:43`), y `/api/asesoria/aporte` también da 400 (`route.ts:23`);
- `palanca.ts:27` busca «el alto siguiente», y con más de $300.000 no hay ninguno.

`URL_AJUSTAR` ya no la enlaza nadie del código (grep): solo se llega escribiendo la dirección.

**La columna no se rompe:** es `integer`. Lo que hay que decidir es el doble sentido del NULL (pregunta 2).

## 7. Estados de carga y tiempos

**Estados de hoy:**
- **Al entrar:** ninguno. La página es `force-dynamic` y espera al servidor entero. No hay `loading.tsx` en `src/app/explorar/perfil/`, así que se ve la página anterior (o blanco) hasta que llega todo.
- **Al guardar:** el botón de la hoja se deshabilita («enviando», con un candado en una ref contra el doble clic). Cuando el POST responde, se llama a `router.refresh()` y **la hoja se cierra en el acto, sin esperar el recálculo**. Durante unos segundos la página muestra la cifra vieja, sin ningún «Calculando».

**Lo que pesa en el servidor:**
- `miPerfilDe` espera el universo **sin plazo máximo** (`mi-perfil-servidor.ts:106`).
- `universoRapido` se guarda 10 minutos por instancia (`datos-servidor.ts:43-58`). En frío, leerlo tardaba unos 5 s según su propio comentario; el chat se corta a los 2,5 s, pero la página no.
- Después hay dos lecturas cortas para los 3 (lugar y baños) y los cálculos puros, que son despreciables.

**Medido:** solo en el servidor de desarrollo local (`http://localhost:3012/explorar/perfil`, sesión de qa-puertac). El primer GET tardó **7.510 ms**, con 3,5 s de compilación incluidos, según el log de `next dev`.

**No quedó medido** lo caliente, el guardado ni producción. Detuve mi servidor de desarrollo: comparte la carpeta `.next` con el de la sesión principal (puerto 3011) y empezó a dar `ENOENT .next/types/package.json`. Si ese servidor muestra ese error, hay que reiniciarlo. Los logs de Vercel no traen duraciones y la consulta de 7 días se cortó por tiempo. **Antes de construir, queda medir en el preview con la cuenta de QA, en frío y en caliente, y el POST.**

## 8. La franja de claves, tarjetas y ubicación sobre el teclado (iPhone)

Lo que llevan hoy los campos de monto: `inputMode="numeric"`, `autoComplete="off"`, `enterKeyHint`, sin `name`, `type` de texto, dentro de un `<form>` (`vista-mi-perfil.tsx:99-107`, `:187-200`). Es el mismo campo del chat.

**Safari en iOS ignora `autocomplete="off"`** para su barra de autorrelleno (Contraseñas, Tarjetas, Contactos y Ubicación). La muestra cuando cree que el campo se puede rellenar, y mira el `<form>`, el `name`, el `id` y la etiqueta. Lo que se conoce que la reduce:
- **`autocomplete` con un significado preciso que no sea de contacto.** Para un monto, el token estándar es `autocomplete="transaction-amount"`. Para edad no hay token; `"off"` no sirve, y un valor desconocido como `"nope"` a veces sí.
- **Sacar el `<form>`** y enviar con el botón y la tecla Enter a mano. Safari asocia la barra al formulario.
- **Evitar en `id`, `name` y la etiqueta las palabras que activan sus heurísticas.** Por ejemplo «número», «tarjeta», «dirección», «comuna» o «ciudad», que pueden activar Ubicación. Los `id` de hoy (`mp-campo-aporte`, `mp-campo-deudas`) no las tienen.
- `type="text"` con `inputmode="numeric"` (como hoy) y no `type="number"`.

**Lo que no se puede probar aquí:** nada de esto. La barra es del teclado de iOS, y ni Playwright con WebKit ni la emulación de celular la dibujan. Propuesta: aplicar las tres primeras medidas a los campos de monto y revisarlo en el iPhone de Fabrizio, campo por campo. **Queda dicho que no está verificado.**

## El camino al crédito: cuándo está hecho cada paso (propuesta)

**1 · Tope estimado.** Hecho cuando hay tope > 0 con renta y pie (`calcularTope` no nulo y mayor que 0), o con una preaprobación aprobada y vigente. Texto: «Con tu renta y tu pie: UF X».

**2 · Tope afinado.** Hecho cuando `calcularTope(...).tipo === "afinado"`, es decir, con edad y deudas dichas (`tope.ts:54`), o con aprobada. Complementar renta es opcional y no cuenta.

**3 · Preaprobación del banco.** Hecho solo con una aprobada y vigente en `inv_documentos` (`aprobadaVigente`).
- Un «Sí» dicho en el chat sin documento: propongo que la fila diga «Sí» y que el paso 3 quede «Estás aquí», sin visto. El tope de la página no usa ese monto (pregunta 2).
- Si Fabrizio prefiere que el «Sí» dicho baste, `perfilTopeSembrado` tiene que empezar a llevar `preaprobadoUF`. Eso cambia también el tope del mapa y de Franco: es la misma función.

**4 · Carpeta lista.** **Hoy no hay de qué sacarlo.** `inv_documentos` solo guarda preaprobaciones (en la base: 1 aprobada y 1 por corregir, ambas `tipo = preaprobacion`). No existe una carpeta de liquidaciones, cotizaciones ni boletas. Propuesta: el paso 4 nunca está hecho por ahora; es informativo, con su enlace.

**«Estás aquí»** va en el primer paso no hecho. «Paso N de 4» cuenta ese paso. Con una aprobada, los pasos 1 a 3 están hechos y se está en el 4.

## Lo que no calza con el código

1. **«4 de 6» no se puede contar honestamente** con lo que guarda la fila, por los valores por defecto de `preaprobado` y `donde` y el NULL doble del aporte (pregunta 2). Hace falta la marca `tope_supuestos.dicho`.
2. **«Completar con Franco» abre en la primera pregunta que falta, pero el chat nunca pregunta el aporte** (el guion es `ORDEN_GUION`, `decidir.ts:111`, sin «aporte»). Tampoco hay parámetro para abrirlo en una pregunta dada (pregunta 3). Si el aporte falta, o se responde ahí mismo en la fila (la lámina lo permite) o el guion aprende a preguntarlo.
3. **«Avísame cuando me alcance»** promete un correo que hoy nadie envía (pregunta 5).
4. **«Con preaprobación… tu tope viene de lo que te preaprobó el banco»** es cierto en la página solo con una aprobada en documentos. Con un «Sí» dicho en el chat, el tope sale de la renta (pregunta 2 y paso 3).
5. **El tope de la página no usa el financiamiento ni el plazo elegido que el chat guardó** (`perfilTopeSembrado`). Es a propósito, para que sea la misma cifra que el mapa y Franco, pero no es `tope_uf`. Con financiamiento 85/90 dicho en el chat, la página calcula con 80.
6. **«Recibes al mes», «Tu pie», «Experiencia», «Dónde buscas» y «Preaprobación»** no tienen hoja hoy (pregunta 1): son cinco hojas nuevas. **El tipo de renta no aparece en la lista nueva**: hoy solo se cambia en «Cambiar mis datos», que sale junto con «Cómo se calculó». Hay que decidir si va dentro de la hoja de «Recibes al mes».
7. **«Tu tope no cambia» sin razón existe hoy** (`mi-perfil-pagina.ts:141`, `e.k === "igual"`). La razón se puede derivar sin llamadas: el pie es lo que limita (`limita === "pie"`); la edad da el plazo máximo (`plazoDeEdad(edad) >= 30`); las cuotas caben en el margen (el tope lo pone el 25 % del dividendo, no la carga del 40 %; `limitanDeudas` es falso).
8. **«Invierte con Franco ya no es una forma de crearlo»**, pero el código todavía la crea: `confirmarPerfil` hace upsert en `inv_perfiles` (`invierte-v2/perfil-servidor.ts:154`) desde `/invierte/perfil`, y el `origen` por defecto de la columna es `'invierte'`. La página no nombra el origen, así que ahí no hay que tocar nada. Cerrar esa puerta es otro encargo.
9. **«Lo que vas a necesitar para el banco»** existe solo como sección de texto (`mi-perfil-pagina.ts:97-98`), no como página ni hoja. El enlace del paso 4 necesita un destino: propongo una hoja con ese mismo texto por tipo de renta.
10. **«Verlos en el mapa» con los N deptos de más** se puede hacer: el mapa acepta `ufMin` y `ufMax` (`portal.ts:42`, `:175`, `d`/`h`). Sería `urlDePortal({ ufMin: tope, ufMax: topeNuevo, plazo, solo: 1 })`. Hay que cuidar que `ufMin` incluye el borde: usar tope + 1. Ojo con otra diferencia: el conteo de hoy (`dentroDelTope`) **no filtra por sus comunas**, y el mapa con `c=` sí.
11. **Vocabulario:**
    - la fila de los 3 dice hoy «Pondrías $X» y «Te deja $X» (`mi-perfil-pagina.ts:84`); la lámina pide «Pones al mes» y «Te sobran al mes», como el resto de la app (tier VOCABULARIO), y está bien;
    - «Pondrías» sale entero, como pide el mensaje;
    - «Falta» en ciruela no choca con la regla del rojo, y ningún monto va en rojo.
12. **El aporte NULL de la asesoría vieja quiere decir «sin límite»** (el alto «$300.000+»). Con la lámina, esa fila diría «Falta». No hay personas reales con perfil, así que basta decidirlo.

## Plan de construcción por partes (después de la revisión)

**A · Lo puro**, en `mi-perfil-cuentas.ts` y uno nuevo `mi-perfil-estado.ts`:
- el estado de la página: completo, a medias (N de 6), con preaprobación, no alcanza cerca o lejos;
- lo que falta y los caminos de 22e: pie de más, sin deudas y renta de más, solo los que de verdad llegan al precio Y;
- la razón de «no cambia»;
- los pasos del camino al crédito;
- la marca `tope_supuestos.dicho`.

Sin cambios en la base.

**B · Las hojas nuevas** (experiencia, dónde, renta, pie y preaprobación) por `POST /api/asesoria/mi-perfil` → `guardarPerfilConversacion`. Más el aporte sin el tope de $300.000 si así se decide, con «Nada: que se pague solo».

**C · La vista nueva**, en el orden A a I de la lámina:
- la lista única con su fila abierta de a una;
- la tarjeta del tope con «Ver cómo se calcula» en una hoja;
- 22c y 22e;
- el esqueleto (`loading.tsx`) y «Calculando tu tope…» en la fila hasta que `router.refresh` termine, con la hoja cerrándose después.

**D · El círculo:** extraer `CirculoFranco` de `asesoria.tsx` sin cambiar el mapa, y agregar las frases por bloque en Mi perfil y el parámetro de tema en el chat, sin modelo.

**E · «Avísame cuando me alcance»:** según lo que decida Fabrizio en la pregunta 5.

**F · Los campos de monto** sin la barra de autorrelleno (pregunta 8), con la revisión en el iPhone real.

## Pruebas en rojo, por estado

Van en el tier MI-PERFIL, dibujando `VistaMiPerfil` en el servidor con filas de muestra, más la página `/dev/mi-perfil` para las capturas a 390. Cada una se verifica primero en rojo contra la vista de hoy, y por mutación:

- **Completo:** «Completo» con su visto; seis filas con valor y flecha; la tarjeta del tope sin el aporte; «Ver cómo se calcula»; un solo botón negro; ni «Pondrías» ni «De $0 a $300.000».
- **A medias:** la tarjeta gris «Te faltan N datos…»; «Completar con Franco» abre en la primera que falta; las filas sin dato dicen «Falta» en ciruela; «N de 6» igual a lo que falta.
- **Con preaprobación** (aprobada vigente): sin el bloque «Para afinar»; los pasos 1 a 3 con visto y «Estás aquí» en el 4; el texto de la preaprobación «con ella».
- **No alcanza, cerca** (diferencia menor al 30 % del tope): el título con «, y estás cerca»; solo los caminos que llegan al precio Y; «Avísame cuando me alcance».
- **No alcanza, lejos:** el título sin «cerca»; los mismos caminos verificados contra la regla.
- **Aporte en cero:** «Nada: que se pague solo» y la línea de los 3 con «sin poner nada al mes».
- **Transversales:** ningún «Tu tope no cambia» sin razón; la tarjeta H no aparece con N = 0; «Lo que hoy no te conviene» no existe; las frases del círculo nunca aparecen con una hoja abierta.
