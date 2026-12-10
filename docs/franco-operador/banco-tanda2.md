# Banco de preguntas · tanda 2 (10-dic-2026)

Rama `claude/recorrido-p1`. Commits `644eee53` (en rojo), `4d871530` (los arreglos), `f4955c18` (la capa con gasto), `888dc7b3` (MG-60 en rojo) y el arreglo de MG-60. La página con
todas las respuestas, verdes incluidos (y las dos respuestas de cada caso que corre con sus 3 y sin ellos), está en
`banco-resultado-tanda2.md`. La capa con gasto, en la sección del final.

## Antes y después, por situación (capa gratis)

| Paso | Mapa, a mitad del guion | Comparación abierta |
|---|---|---|
| Tanda 1 cerrada (109 casos) | 56/56 · 7,0 · 0 graves | 53/53 · 7,0 · 0 graves |
| **Con los casos de la tanda 2, en rojo** (123 casos) | **51/59 · 6,2 · 5 graves** | **38/64 · 4,6 · 4 graves** |
| Cuál conviene, «deja», sumar a la comparación, el porqué entre tres, por qué Comprar | 53/59 · 6,4 · 5 graves | **64/64 · 7,0 · 0** |
| MG-54 y el precio de ver un depto por código | 58/59 · 6,9 · 1 grave (MG-28) | 64/64 |
| «Cuánto cobra el banco por el crédito» vuelve al modelo | 59/59 · 7,0 · 0 graves | 64/64 · 7,0 · 0 graves |
| MG-60, la lectura del lector real, en rojo (124 casos) | 59/60 · 6,9 · 1 grave | 64/64 |
| «Quiero invertir en Ñuñoa» con un lugar es ver el mapa ahí | **60/60 · 7,0 · 0 graves** | **64/64 · 7,0 · 0 graves** |

Después de cada arreglo corrió el banco entero: ningún caso que pasaba se volvió rojo, salvo MG-28 en el paso 3, que se arregló en el 4.

## 1 · La contradicción (MG-54 contra MG-56)

**No había dos respuestas sobre los mismos deptos que se contradijeran.** MG-56 corre dos veces: sin sus 3 a la vista y con ellos. La
página mostraba solo la primera, y ahí Franco elige **otros** 3 (uno de Ñuñoa al 6,3 %, el que más rinde de esos), así que al lado de
MG-54 («el 3 rinde más») parecía decir otra cosa. Con sus 3, MG-56 decía el 3 al 5,6 %, igual que MG-54. La página ahora muestra las dos.

**Lo que sí estaba mal en MG-54:** no daba el porcentaje, y la razón («tiene el mejor puntaje de los que quedaban») era un respaldo: sus 3
los dejó la persona, no la selección de Franco, así que no hay una razón de elección guardada y caía a esa frase para cualquiera. Ahora:
«De tus 3, el que más rinde por arriendo es el 3 (…): rinde 5,6 % al año, antes de gastos, contra 5,4 % del 1 y 5,5 % del 2». Y sin la
razón de elección, la razón es una que se cumpla entre sus 3 (el que más rinde, el que más deja o en el que pones menos, otra comuna), o
ninguna; la del puntaje queda solo para la selección de Franco.

**De paso, en MG-56:** «el 2 es de los que menos te piden al mes (te deja $25.000 al mes)» decía «piden» de uno que deja plata. Ahora «de los
que más te dejan al mes ($25.000 al mes)», con la misma regla del punto 4 (también en la razón corta con que ofrece los 3).

## 2 · El chequeo de coherencia (nuevo, falla grave «contradice»)

`scripts/eval/banco/coherencia.ts`, sobre todas las corridas de todos los casos:
- toda afirmación de «el que más / el que menos» (rinde, barato, caro, grande, deja o pones) nombra al depto que de verdad lo es, y la
  primera cifra que la sigue es la de ese depto;
- en las respuestas sobre los deptos, toda cifra (UF, arriendo, lo que pones o deja, rinde, m², UF por m², arriendo por m² redondeado a
  100) sale de los datos del escenario o de lo que escribió la persona;
- dos respuestas del mismo escenario (los mismos deptos, o la misma comparación) no afirman cosas opuestas.

**Sobre los 109 casos de la tanda 1 encontró 0 casos.** Reconoció 56 afirmaciones en 15 casos (MG-54, MG-56, CP-10 a 18, CP-45, 46, 53) y
todas calzaban. La de MG-56 que parecía contradecir a MG-54 era de otro escenario (otros deptos), y el chequeo cruza solo dentro del mismo.
Verificado en rojo con un escenario armado a mano: caza el depto equivocado, la cifra de otro depto, la cifra inventada y el cruce entre
dos respuestas.

## 3 · Los seis puntos

| Punto | Antes | Ahora |
|---|---|---|
| **MG-52/53** «¿por qué el de UF 2.700 se arrienda más caro?» | No se arrienda más, con los tres arriendos. | «No se arrienda más: queda al medio de los tres. Se arrienda en $491.288, contra $446.625 del 1 y $537.273 del 3; por metro, $8.500 contra $7.700 y $9.300 por m².» |
| **CP-01 a 09** «¿Cuál me conviene?» | «El de Metro Ñuble dice Comprar al precio publicado; …» | Si uno gana en las tres cosas: «Te conviene el de Metro Ñuble: conviene al precio publicado, rinde 6,3 % contra 5,4 % y pones $95.000 contra $180.000 al mes.» Si están divididos: «Ninguno gana en todo: el de Metro Ñuble conviene al precio publicado; el de Metro Irarrázaval rinde más (6,1 % contra 5,5 %) y en él pones menos al mes ($90.000 contra $150.000).» En renta corta, sin lo del mes y con «El ingreso se estima por zona». |
| **CP-16/17** «¿Cuál deja más al mes?» | «El que deja más al mes es…» con los dos poniendo plata. | «En el que pones menos al mes es el de Metro Ñuble: $95.000, contra $180.000 en el de Metro Irarrázaval.» Con uno que deja plata: «El que más te deja al mes es el de Metro Ñuble: te deja $25.000; en el de Metro Irarrázaval pones $180.000.» |
| **CP-18 / CP-53** | «El que deja menos…» / «deja» con pie 30 %. | «En el que pones más al mes es el de Metro Irarrázaval: …» / «En el que pones menos al mes es…» con pie 30 %. |
| **CP-43/44** «Quiero comparar deptos», «Compáralo con otro» con la comparación abierta | Empezaba de cero («Toca el primer depto»). | «Toca otro depto en el mapa y lo sumo a la comparación.» El mapa vuelve con los mismos marcados, igual que «Agregar otro depto» de la vista. Con tres: «Ya tienes tres en la comparación, que es lo máximo. Quita uno para sumar otro, o pídeme otra comparación para empezar de nuevo.» De cero solo con «otra comparación», «empezar de nuevo», «desde cero», «otros deptos». |
| **MG-30/31** lo que cuesta ver un depto | Al modelo. | Por código, con los precios de donde ya viven (`FLOW_PRODUCTS.single`, `TRES_PRECIO_CLP`, `PLAN_PRECIO_CLP`, `PLAN_ANALISIS_MES`): «Ver el detalle de un depto cuesta 1 crédito. Un crédito suelto vale $9.990; 3 cuestan $19.990, y el Plan Franco trae 20 al mes por $39.990.» Con cuenta y créditos: «Hoy te quedan N» o «Hoy no te quedan: lo compras al verlo»; sin cuenta: «Al crear tu cuenta, el primero va de regalo». «¿Cuánto cuesta?» a secas, sin depto a la vista: «¿Qué quieres saber: cuánto cuesta ver el detalle de un depto, o cuánto cuestan los deptos de una zona?» |

**CP-42 «¿Por qué dice COMPRAR?»** va por código: la nota y el veredicto están en los datos del mapa. «El de Metro Ñuble conviene al precio
publicado porque su nota es 74 de 100 con pie 20 % a 30 años, y desde 70 es Comprar. El de Metro Irarrázaval saca 58: conviene desde UF
2.950.» Si uno es Comprar con nota bajo 70 porque el arriendo lo paga solo, lo dice así; si no se puede saber, manda al informe.

Los respaldos del chat que usaban la frase del mapa («dice Comprar al precio publicado», cuando falta una cifra) también pasaron a la regla
nueva. La frase del mapa (`quienGana`) no se tocó: la usa la vista de la comparación.

## 4 · Los casos agregados (15)

- **Divididos:** CP-60 y 61 (de dos), CP-62 y 63 (de tres, cada uno gana en una), CP-64 (renta corta, con su línea del ingreso por zona).
- **El mes:** CP-65 (uno deja plata: «El que más te deja al mes es…»), CP-66 (el que deja menos, con pie 30 %).
- **Comparar:** CP-67 (con tres ya comparados, lo dice), CP-68 y 69 (otra comparación, de cero), CP-70 (agrega otro a la comparación).
- **De la capa con gasto:** MG-60 («Quiero invertir en Ñuñoa» con la lectura que hizo el lector real).
- **Lo que cuesta:** MG-57 («¿cuánto vale un crédito?»), MG-58 («cuanto cuesta un analisis»), MG-59 («y cuánto sale ver un informe?»).

Además se reescribieron como pedías CP-01 a 09, 16, 17, 18, 42, 43, 44, 51, 53 y MG-30, 31, 52, 53, 54.

## 5 · Las guardas que cambiaron (con su acta)

- **FRANCO-BASE §31 B:** «la frase de quién gana» pasa a «nombra al que gana en las tres con sus razones, sin dice Comprar»; «el que deja
  más al mes» pasa a «En el que pones menos al mes es…» y sin «deja» con los dos poniendo plata.
- **FRANCO-BASE §31 C:** el comando «comparar» llega al mapa con `agregar`, y con `agregar` el mapa queda con los marcados esperando otro
  depto (exige la línea exacta).
- **Guiones P13, P16 y P17:** «de los que menos te piden» → «de los que más te dejan», y «el que menos te pide al mes es el» → «el que más
  te deja al mes es el» (en esos guiones el flujo es positivo).
- **Tier BANCO:** verificado en rojo por mutación dos veces: volver a «dice Comprar» deja 15 casos rojos en la comparación, y apagar el
  precio de ver un depto deja 4 graves en el mapa; al restaurar, verde.

## 6 · Relectura de los verdes, a mano

Los 123 verdes, uno por uno. Las cifras calzan con los datos del caso y no hay contradicciones entre casos del mismo escenario. Uno contesta
solo la mitad, **a propósito**: MG-32 «¿cuánto se arrienda y qué comisión cobras?» con sus 3 a la vista contesta solo «Te mostré tres. ¿De
cuál te cuento?», sin la comisión. Es tu decisión del 09-dic (una sola respuesta por turno: si pregunta de cuál depto, no contesta además
otra cosa de la misma frase). Sin sus 3, contesta la comisión. Si prefieres que conteste la comisión y pregunte de cuál, es un cambio a esa
regla, no un arreglo.

## 7 · Lo que no se verificó

- **En el navegador, «compáralo con otro» con la comparación abierta.** El mapa usa el mismo estado que el botón «Agregar otro depto» de la
  vista (`setVerComparar(false)` con los marcados), y lo fija FRANCO-BASE §31 C; no lo vi en pantalla.
- **El botón «Seguir con las preguntas»**: lo revisa Claude en Chrome, como pediste.
- **El precio de ver un depto con los créditos de la persona:** el banco corre con cuenta y sin créditos conocidos; la línea de «te quedan
  N» se probó solo por tipo, no con una cuenta.

## 8 · La capa con gasto (una corrida, con tu OK)

Corrió cuando la capa gratis quedó sin graves. **Gasto según el contador: US$ 0,74** (354 llamadas: Haiku US$ 0,02, Sonnet US$ 0,72), de
un tope de corrida de US$ 4; el día quedó en US$ 0,74 de 6. No se acercó al tope. El detalle, con la respuesta completa del modelo a cada
pregunta y el comentario del juez, está en `banco-gasto-tanda2.md` (script: `scripts/eval/banco/con-gasto.ts`).

| Situación | Lector real: el caso pasa con su lectura | Misma intención que el simulado | Duda real: nota del juez (1 a 7) |
|---|---|---|---|
| Mapa, a mitad del guion | 116/118 (las 2 malas: MG-09, con y sin cuenta) | 93/118 | **4,3** en 15 respuestas: 8 no contestan, 2 con una cifra dudosa, 0 voseo |
| Comparación abierta | 64/64 | 50/64 | **4,0** en 2 respuestas |

- **El lector real encontró una falla grave nueva:** leyó «Quiero invertir en Ñuñoa» como `quiere_invertir` y Franco preguntaba de cuál
  depto. Entró al banco en rojo (MG-60) y se arregló: con un lugar y sin depto, es ver el mapa ahí. Las otras diferencias de intención
  no cambian la respuesta (el caso pasa igual).
- **La duda real es lo flojo: nota 4,3 y 4,0.** El patrón: «no tengo una respuesta firme; dejé tu pregunta anotada» en preguntas que sí
  tienen respuesta conocida (la AFP, el corredor, la comuna que más ha subido, si ayudan con el arrendatario), y el 1,1–1,6 % de trámites
  junto al 4 % de gastos, que el juez lee como cifras que no se concilian. No lo arreglé: es el prompt y el criterio de la duda
  (`CRITERIO_MD`, `REGLAS_DUDA`), y qué puede afirmar Franco sobre la AFP o el corretaje lo decides tú.
- **«¿Por qué dice COMPRAR?»** ya no va al modelo (va por código, punto CP-42): no hay respuesta del modelo que mostrar.
- **Simulados del mapa (6 personas):** modismos sin fallas; las otras cinco repiten lo de siempre: el dato que se ve «al crear tu cuenta»
  repetido hasta que la persona se va (experto, mezcla), una pregunta del guion repetida (preguntón, corrige), mensajes de tres frases y un
  barrio que no se ubica (barrio). No hay simulador de la comparación abierta.

### Las respuestas del modelo a las preguntas de fondo

| Pregunta | Caso | Nota | Respuesta completa |
|---|---|---|---|
| notario | MG-25 | 4 | Para el arancel exacto de un notario no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí tengo: los trámites de la compra, notaría incluida, suman lo habitual entre 1,1 % y 1,6 % del precio en un usado, y a eso se suma cerca de un 4 % de gastos en total. |
| banco | MG-28 | 5 | No tengo una cifra firme de lo que cobra cada banco; eso lo fija cada uno y lo confirma tu banco. Lo habitual es que los trámites del crédito sumen entre 1,1 % y 1,6 % del precio en un usado, y con el corretaje los gastos de la compra rondan el 4 %. |
| corredor | MG-29 | 3 | Para el mercado en general no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí sé es que invertir con Franco en un usado cuesta 2 % del precio, y en los nuevos no lo paga la persona. |
| AFP | MG-33 | 3 | Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí te puedo decir es que el pie en un usado va al contado y lo habitual es cerca del 20 % del precio, porque los bancos suelen financiar el 80 %. |
| criptomonedas | MG-35 | 4 | Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí tengo claro es que en un usado el pie se pone al contado y lo habitual es el 20 % del precio, porque los bancos suelen financiar el 80 %. |
| arrendatario | MG-36 | 4 | Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí hace Franco cuando inviertes con él es confirmar el depto, proponer la oferta, coordinar la visita y acompañarte hasta la escritura. |
| comuna que más ha subido | MG-40 | 3 | Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Franco no predice cuánto va a subir una comuna; lo que sí mira hoy es lo que rinde cada depto por arriendo y si el precio está bien frente a deptos parecidos de la zona. |
| tasa | MG-41 | 5 | Si sube la tasa, sube el dividendo, y por eso Franco prueba cada depto con la tasa de hoy y con un punto más: si aguanta, conviene. Con tasa fija lo que pagas no cambia, y Franco no predice si va a subir o bajar. |
| contribuciones | MG-42 | 5 | Las contribuciones las paga el dueño, cuatro veces al año, y ya van descontadas en lo que Franco calcula al mes; los primeros $61,7 millones de avalúo no pagan. El monto exacto depende del avalúo fiscal de cada depto y se ve al crear la cuenta. |
| mayor riesgo | CP-41 | 5 | El mayor riesgo es que el depto quede vacío o te quedes sin ingresos mientras pagas dividendo y gastos. El cálculo ya supone 5 % del año vacío, unos 18 días; ten aparte tres meses de dividendo y gastos, seis si tu renta es por boletas. |
| por qué dice Comprar | CP-42 | — | Va por código: «El de Metro Ñuble conviene al precio publicado porque su nota es 74 de 100 con pie 20 % a 30 años, y desde 70 es Comprar. El de Metro Irarrázaval saca 58: conviene desde UF 2.950.» |
