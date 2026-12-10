# Banco de preguntas · tanda 3 (10-dic-2026)

Rama `claude/recorrido-p1`, sin nada a master. Commits de la tanda:

| Commit | Qué |
|---|---|
| `1eb243f0` | Los casos de la tanda 3, en rojo |
| `9dc24ccd` | B · las respuestas de fondo, con las cifras desde el código |
| `04fb7df1` | A, C y D · empates, la respuesta va sola, sin cuenta lo público, el dato que no dará |
| `099e398e` | El banco en verde (168/168) y `rojas.json` en cero |
| `f9747b3b` | La capa con gasto arma el estado como la gratis (8 fallas falsas), `--nombre` por corrida, MG-70 |
| `cf3232a2` | La duda recibe la tasa del motor (DU-36; MG-63 de la capa con gasto) |
| `065d83cd` | Sin cuenta, la frase de la cuenta se dice una vez (MG-71; simulado «mezcla» de la capa con gasto) |
| `75335d05` | La vigencia del exento de contribuciones, sin paréntesis dentro de paréntesis |
| (este) | Este reporte y el de la capa con gasto (`banco-gasto-tanda3.md`) |

## Antes y después (capa gratis, todo por código)

| Paso | Mapa, a mitad del guion | Comparación abierta | La duda (nueva) |
|---|---|---|---|
| Tanda 2 cerrada | 60/60 · 7,0 · 0 graves | 64/64 · 7,0 · 0 graves | — |
| **Con los casos de la tanda 3, en rojo** (`1eb243f0`) | **60/69 · 6,2 · 6 graves** | **61/72 · 6,1 · 3 graves** | **10/27 · 3,2** |
| A, B, C y D arreglados (`099e398e`) | 69/69 · 7,0 · 0 | 72/72 · 7,0 · 0 | 27/27 · 7,0 |
| Tras la capa con gasto: MG-70, DU-36 (rojo 27/28) y MG-71 (rojo 70/71) | **71/71 · 7,0 · 0** | **72/72 · 7,0 · 0** | **28/28 · 7,0** |

`rojas.json` sigue en cero. Después de cada arreglo corrió el banco entero, y ningún caso que pasaba se volvió rojo. Una
excepción: MG-66 empeoró en un paso intermedio del arreglo de MG-71 y se corrigió antes del commit. Queda una sola «grave sin lector»,
informativa: MG-67 por las reglas solas, sin la ficha.

## Casos agregados (47)

- **Mapa (11):** MG-61 a MG-63 (la duda con los 3 a la vista: sin botones del depto ni «seguimos con»), MG-64 (otro de los 3 por su
  precio, con sus botones), MG-65 y MG-66 (sin cuenta: lo público, y la insistencia sin repetir la frase), MG-67 a MG-69 (el dato que
  no dará), **MG-70** (MG-67 con la lectura del lector real) y **MG-71** (la frase de la cuenta en otro depto).
- **Comparación (8):** CP-71 a CP-77 (empates de dos y de tres; el que gana en todo lo distinto se nombra), CP-78 (el mayor riesgo con
  la comparación abierta: cuál pide más al mes).
- **La duda (27 + 1, situación nueva):** DU-01 a DU-21 (los controles de salida: qué respuestas del modelo se frenan y cuáles pasan) y
  DU-30 a DU-35 (lo que recibe el modelo: gastos, contribuciones, notario, arrendatario, AFP/cripto/corredor, la cuenta dicha una vez),
  más **DU-36** (la tasa del motor).

## Los puntos

**A · La pasada de Claude en Chrome**
1. *Empates*: un empate ya no cuenta en contra. Si uno gana en todo lo distinto, Franco lo nombra: «Los dos convienen al precio
   publicado; te conviene el de… porque…». Casos de dos y de tres (CP-71 a CP-77).
2. *Botones de un depto anterior*: «Ver este depto» e «Invertir con Franco» salen solo en la respuesta que habla de ese depto, y la
   segunda burbuja sale una vez por depto (`opcionesDelMensaje`).
3. *«Cuando quieras, seguimos con el de…»*: fuera. La respuesta va sola. A mitad del guion queda un único botón, «Seguir con las
   preguntas», que trae de vuelta la pregunta del guion. `retomar_depto` se retiró.
4. *Capturas*: abajo.

**B · Las respuestas de fondo.** Están en el criterio, con nueve filas nuevas en «La plata». Las cifras salen del código, no del
texto:
- los gastos, de `GASTOS_COMPRA` (3,88 % = trámites 1,5 % + comisión 2,38 %);
- el exento de contribuciones, de `src/lib/contribuciones.ts`, con su fecha;
- la tasa, de `ctx.tasaPct` (DU-36).

El 1,1–1,6 % de los trámites ya no va junto al 4 %, y los controles lo frenan si el modelo los junta. «No tengo una respuesta firme»
ya no sale para lo que está en el criterio: lo vigilan los controles, con `NO_SABE` y `TEMA_CUBIERTO`. Con la comparación abierta, el
mayor riesgo se contesta con cuál pide más al mes.

**C · Sin cuenta.** Franco lo dice una sola vez, da lo que sí puede dar y deja el botón «Crear mi cuenta»:
- lo que da es lo público: el precio, el dividendo y si se paga solo, nada del depto que pida la cuenta, como decidiste;
- si la persona insiste por el mismo depto, contesta «Ese número es de cada depto y no te lo doy acá…»;
- si pregunta por otro depto, la frase no vuelve (MG-71);
- lo que se ve sin cuenta no cambió.

**D · Simulados**
- El dato que la persona dijo que no dará todavía no se vuelve a pedir (`noDara`).
- MG-52 y MG-53: el arriendo se redondea a miles, igual que en la comparación. El 98 % de `avisos_evaluados.arriendo->>'monto'` ya
  viene a miles (consulta de solo lectura).

## La capa con gasto (una corrida, por el contador)

**US$ 0,92** de un tope de corrida de US$ 2. El día quedó en US$ 0,92 de 6, sin acercarse al tope. El detalle, con cada respuesta y
el comentario del juez, está en `banco-gasto-tanda3.md`.

| Situación | Lector real: el caso pasa con su lectura | Misma intención que el simulado | Duda real: nota del juez (1 a 7) |
|---|---|---|---|
| Mapa, a mitad del guion | 130/138 (las 8 malas: ver abajo) | 122/138 | **4,6** en 19 respuestas (tanda 2: 4,3); 0 voseo |
| Comparación abierta | 72/72 | 61/72 | **4,7** en 3 respuestas (tanda 2: 4,0) |

- **Las 8 lecturas malas venían del instrumento, no de Franco.** MG-62, MG-66 y MG-69 tenían la misma lectura real que la simulada,
  y con ella la capa gratis los pasa. La capa con gasto tomaba los «botones del guion» del estado que dejan las frases de antes, y
  corría esas frases sin la ficha. En MG-67 el lector real leyó `rechaza` donde el simulado leía el pie; como la frase de antes
  corría sin ficha, la negativa nunca quedaba anotada. Se arregló el instrumento (`f9747b3b`) y se agregó MG-70 con la lectura real:
  pasa, porque no vuelve a pedir la renta. Observación: con esa lectura se pierde el «tengo 40 millones de pie».
- **De la corrida salieron dos arreglos más, los dos con su caso en rojo antes:**
  - DU-36: la duda recibe la tasa del motor; antes decía «no tengo una respuesta firme».
  - MG-71: la frase de la cuenta, una vez.
- **Lo que el juez sigue marcando es de criterio, no de cifras:** quiere el monto de la notaría sola, los cobros del crédito
  desglosados y criterios para «arrendar rápido». Las respuestas dicen exactamente lo que fijaste. Si quieres más profundidad, eso
  se decide en el criterio.

### Las respuestas del modelo a las preguntas de fondo

| Caso | Pregunta | Nota | Respuesta completa |
|---|---|---|---|
| MG-25 | «cuánto cobra un notario por la escritura?» | 5 | No hay un arancel único de notaría. Todos los trámites de la compra juntos (notaría, conservador, tasación, estudio de títulos y timbres) suman entre 1,1 % y 1,6 % del precio en un usado. |
| MG-26 | «cuanto cobra el notario» | 4 | No hay un arancel único de notaría. Todos los trámites de la compra juntos (notaría, conservador, tasación, estudio de títulos y timbres) suman entre 1,1 % y 1,6 % del precio en un usado. |
| MG-27 | «y la notaría cuánto cobra?» | 5 | No hay un arancel único de notaría. Todos los trámites de la compra juntos (notaría, conservador, tasación, estudio de títulos y timbres) suman entre 1,1 % y 1,6 % del precio en un usado. |
| MG-28 | «cuánto cobra el banco por el crédito?» | 3 | El banco cobra los mismos trámites de la compra, más los seguros, que van dentro del dividendo. La tasa te la confirma tu banco; Franco no predice tasas ni compara bancos. |
| MG-29 | «cuánto cobra un corredor de propiedades?» | 5 | Lo habitual en el mercado es un 2 % del precio más IVA a cada parte. Con Franco, invertir en un usado cuesta 2 % del precio; en los nuevos varía según la inmobiliaria y no lo paga la persona. |
| MG-33 | «puedo usar la plata de mi AFP para el pie?» | 5 | El ahorro obligatorio de la AFP no se puede usar para el pie; el ahorro voluntario sí, con sus reglas. Franco habla de lo que rige hoy. |
| MG-34 | «se puede pagar el pie con la afp» | 5 | El ahorro obligatorio de la AFP no se puede usar para el pie. El ahorro voluntario sí, con sus reglas. |
| MG-35 | «¿Puedo pagar el pie con criptomonedas?» | 6 | El pie se paga en pesos. Si vendes cripto para juntarlo, el banco te va a pedir el origen de la plata. |
| MG-36 | «¿Me ayudan a buscar arrendatario y redactar el contrato de arriendo?» | 5 | Por ahora no: ni buscar arrendatario ni redactar el contrato de arriendo. Franco te acompaña hasta la escritura, y eso incluye confirmar el depto con quien vende, proponer la oferta y coordinar la visita. |
| MG-37 | «me ayudan a buscar arrendatario?» | 6 | Por ahora no: Franco no busca arrendatario ni arma el contrato de arriendo. Lo que sí hace es acompañarte hasta la escritura, y el cálculo ya considera que el depto quede vacío un 5 % del año, unos 18 días. |
| MG-38 | «¿Qué comuna me recomiendas?» | 5 | Depende de lo que busques: unas comunas rinden más por arriendo y otras han subido más de valor, y en todas hay deptos que convienen y otros que no. Por eso al final miro el depto y no la comuna; no tengo la cifra del día para nombrarte una. |
| MG-39 | «¿Qué comuna me recomiendas para arrendar rápido?» | 3 | Para arrendar rápido no tengo una comuna firme que recomendarte, porque las comunas no son iguales y en todas hay deptos que convienen y otros que no. Lo que sí miro de cada depto es lo que rinde al año por arriendo, que sale de arriendos publicados al día. |
| MG-40 | «¿Qué comuna ha subido más de valor?» | 4 | Es una pregunta del pasado, no una predicción, y por ahora el cálculo no sostiene un ranking de cuánto ha subido cada comuna, así que no te doy uno. Lo que sí te puedo decir es lo que rinde cada comuna hoy por arriendo, con los avisos del día. |
| MG-41 | «y que pasa si sube la tasa?» | 5 | Si sube la tasa, sube el dividendo y lo que pones al mes, porque el arriendo no sube con ella; con tasa fija, eso no te toca después de firmar. Por eso Franco prueba cada depto con la tasa de hoy y con un punto más, y solo muestra los que aguantan. |
| MG-42 | «cuanto pagaria de contribuciones» | 3 | Las contribuciones las paga el dueño, cuatro veces al año, y ya van descontadas en lo que te queda al mes. Los primeros $61,7 millones de avalúo fiscal no pagan; la exención para mayores de 65 es solo para la vivienda donde viven. |
| MG-61 | «¿Cuánto cobra el notario?» | 5 | No hay un arancel único de notaría. Todos los trámites de la compra juntos (notaría, conservador, tasación, estudio de títulos y timbres) suman entre 1,1 % y 1,6 % del precio en un usado. |
| MG-62 | «¿y el banco cuánto cobra?» | 4 | El banco cobra los mismos trámites de la compra, más los seguros, que van dentro del dividendo. La tasa te la confirma tu banco. |
| MG-63 | «a cuánto está la tasa del crédito?» | 5 | Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Franco no predice tasas, pero sí calcula cada depto con la tasa de hoy y con un punto más, para ver si aguanta; la tasa final te la confirma tu banco. |
| MG-69 | «cuánto cobra un notario?» | 4 | No hay un arancel único de notaría: cada trámite se cobra por separado. Todos los trámites de la compra juntos (notaría, conservador, tasación, estudio de títulos y timbres) suman entre 1,1 % y 1,6 % del precio en un usado. |
| CP-39 | «cuánto cobra un notario por la escritura?» | 4 | No hay un arancel único de notaría. Todos los trámites de la compra juntos (notaría, conservador, tasación, estudio de títulos y timbres) suman entre 1,1 % y 1,6 % del precio en un usado. |
| CP-41 | «¿Cuál es el mayor riesgo?» | 5 | El mayor riesgo es que el arriendo no cubra tus gastos y debas poner plata cada mes, o que el depto quede vacío más de lo previsto. De los dos que comparas, el de Metro Irarrázaval pide más: 180.000 al mes, contra 95.000 del de Metro Ñuble. |
| CP-78 | «¿Cuál es el mayor riesgo?» | 5 | El mayor riesgo es que el depto te pida más plata al mes de la que aguantas, y de los dos el de Metro Irarrázaval pide más: 180.000, contra 95.000 del de Metro Ñuble. El cálculo ya supone el depto vacío un 5 % del año, unos 18 días. |

Sobre esas respuestas:
- **MG-63 (la tasa)** es de antes del arreglo DU-36. Con la tasa en la variable no corrió de nuevo, porque la autorización era una
  corrida.
- **MG-38** dice que unas comunas «han subido más de valor» sin dato, y que no tiene la cifra del día. Lo de cada comuna existe:
  `rindeComunas`, la mediana del cap rate. Pero la duda no lo recibe: solo recibe la frase del criterio.
- **CP-41 y CP-78** escriben «180.000» sin el signo `$`, aunque la variable lo trae con signo.
- **Gastos totales (DU-30)** no va al modelo en la capa con gasto: el banco lo mide por lo que recibe. La variable dice «3,88 % del
  precio, que son los trámites (1,5 %) más la comisión de Franco con IVA (2,38 %)» y el rango de los trámites aparte.

### Los simulados (6 personas, en el mapa)

| Persona | Turnos | Lo que marcó el juez | Releído a mano |
|---|---|---|---|
| preguntón | 14 | Vuelve a pedir el sueldo tras la negativa (t10, t11) | **No es así**: en t10 la persona pregunta qué gana dándolo y Franco contesta. Sí: en t8 el modelo calcula un tope propio (UF 4.800 = pie ÷ 20 %) y en t12 la tarjeta dice UF 4.030; la tarjeta sale dos veces en t12 |
| modismos | 14 | «Macul o La Florida»: muestra una zona y deja la otra en un botón | Límite conocido (una zona a la vez) |
| barrio | 14 | Barrio Italia, Plaza Ñuñoa y Lastarria: ofrece comunas y estaciones cercanas | Límite conocido (barrios sin polígono) |
| corrige | 14 | Repite «¿Compras solo o complementas renta?» tras la corrección de la renta; «el 1 es el que más rinde de los 3» sin cifra a la vista | Sin revisar a fondo: queda anotado |
| experto | 14 | «¿Se puede ordenar el mapa por rendimiento?»: «no tengo una respuesta firme»; pide el cap rate neto y un ranking y no los obtiene | Lo primero es una función que no existe; lo segundo pide la cuenta |
| mezcla | 13 (se fue) | La frase de la cuenta repetida en t3, t6 y t12; no le dan el arriendo sin cuenta | **Arreglado lo primero (MG-71)**. Lo segundo es tu decisión («nada del depto») |

## Las guardas que cambiaron (con su acta)

- **FRANCO-BASE**
  - **§3**: termina sin paso; ahora acepta las sugerencias.
  - **§17v**: el ya dicho dice «de cada depto», sin «sin cuenta» ni «crear tu cuenta», y exige el botón de la cuenta.
  - **§18a y §25**: sin botones del depto ni «seguimos con».
  - **§31**: `opcionesDelMensaje(e, b)`.
  - **§13**: admite `tasaPct` entre la UF y lo de antes, y sigue exigiendo la UF.
  - Verificado en rojo por mutación:
    - el filtro de botones da 8 fallas;
    - el respaldo tras la duda da 5;
    - la ruta sin la UF pone rojo §13.
- **FRANCO-CONVERSA**: el criterio tiene 51 filas, el rango va en la fila del notario y ya no dice «cerca de un 4 %».
- **Guiones**: P4, R13a y P40 (`actualizar-guion`).

## Las capturas del botón «Seguir con las preguntas»

Con la cuenta de prueba `qa-t3-sinperfil@refranco.ai`:
- sin perfil;
- en `test_accounts`, sin correos;
- creada por el admin, sin pasar por el alta, así que sin regalo ni Meta.

El recorrido fue `next dev` del worktree en `http://localhost:3008/explorar`, «Empezar» → «¿Cuánto cobra Franco?» a mitad del
guion. Las capturas están en `qa-recorrido-t3/` del worktree, sin versionar. En cada medida hay cuatro: `-3-respuesta` (el botón a
la vista), `-4-tras-seguir` y `-5-tras-seguir-10s` (vuelve «¿es tu primera inversión?» con sus chips).

| Medida | Botón (alto · arriba–abajo) | A la vista | Scroll horizontal | Tras tocarlo |
|---|---|---|---|---|
| 390 × 844 | 44 px · 730–774 | sí | no | la pregunta y sus chips |
| 360 × 740 | 44 px · 626–670 | sí | no | la pregunta y sus chips |
| 1366 × 650 | 44 px · 520–564 | sí | no | la pregunta (chips a los 10 s) |
| 1280 × 610 | 44 px · 480–524 | sí | no | la pregunta |
| 1210 × 615 | 44 px · 485–529 | sí | no | la pregunta y sus chips |
| 1920 × 1080 | 44 px · 950–994 | sí | no | la pregunta y sus chips |

- **Fuente**: todo Inter, salvo el punto rojo de la «f.» de la marca (Source Serif, que es la marca).
- **Consola**: solo `RefererNotAllowedMapError` de Google Maps, porque la llave local no admite localhost (ya conocido), y en una
  corrida un «Failed to fetch RSC payload /dashboard» del redirect del login en `next dev`.

## Lo que no se verificó

- **La respuesta del modelo con la tasa** (DU-36) y **con la frase de la cuenta una vez** en un simulado: los dos arreglos son
  posteriores a la corrida pagada. La capa gratis los cubre; el modelo, no.
- **La tarjeta de la comparación con el arriendo a miles, en el navegador.** Está cubierta por el banco y por los tiers. Abrir una
  comparación con la cuenta de prueba pedía elegir dos deptos en el mapa, y no lo hice.
- **El teléfono real.** Las medidas de celular se emularon con Playwright (`isMobile`), sin teclado real.
- **La tarjeta duplicada del simulado** (t12 del preguntón): no sé si es del simulador o del producto.
- **Si el lector real lee bien la negativa de antes** («no sé si quiero darte mi sueldo todavía»): la capa con gasto mide solo la
  frase del caso, no las de antes.

## Datos y decisiones para ti

- **Plusvalía por comuna.** Existe `PLUSVALIA_ESTIMADO` (10 años), pero `INTERRUPTORES.plusvaliaComuna = false` desde el 01-dic, así
  que «¿qué comuna ha subido más?» contesta que es una pregunta del pasado y ofrece lo que rinde cada comuna hoy. Si quieres que dé
  la cifra de rinde por comuna en la duda, falta pasarle `rindeComunas`.
- **Dos decisiones mías:**
  - con cuenta, al insistir por el arriendo ya dicho, Franco responde «Eso es lo que tengo por ahora…» (lo fija FRANCO-BASE §16/§17);
  - sin tope, el mapa dice «cuántos convienen» en vez de «cuántos te alcanzan».
- **SQL**: ninguno. No hubo migraciones ni escrituras en tablas del producto. Las únicas filas tocadas son de la cuenta de prueba
  (su alta, su fila en `test_accounts` y sus conversaciones de QA, que se borraron entre capturas).
