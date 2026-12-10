# Banco de preguntas · tanda 1: arreglar contra el banco (10-dic-2026)

Rama `claude/recorrido-p1`. Capa gratis solamente: cero gasto de API. La página con todas las respuestas, verdes incluidos, está en
`banco-resultado-tanda1.md`.

## Antes y después, por situación (vara estricta)

| Punto | Mapa, a mitad del guion | Comparación abierta |
|---|---|---|
| Fase 0, con la vara de antes (`cef395af`) | 35/56 · nota 4,8 · 12 graves | 27/53 · nota 4,1 · 15 graves |
| **Vara estricta, antes de arreglar** | **13/56 · nota 2,4 · 12 graves** | **27/53 · nota 4,1 · 15 graves** |
| Causa 1 · la dirección, el nombre y el valor por metro | 13/56 | 47/53 · 6,3 · 1 grave |
| Causa 2 · la respuesta va sola | 43/56 · 5,6 · 12 graves | 52/53 · 6,9 · 1 grave |
| Causa 3 · de quién se habla cuando «cobra» | 48/56 · 6,1 · 7 graves | 53/53 · 7,0 · 0 |
| Causa 4 · ver el mapa sin decir un lugar | 50/56 · 6,4 · 5 graves | 53/53 |
| Causa 5 · la respuesta a un botón, escrita con otras palabras | 52/56 · 6,6 · 3 graves | 53/53 |
| Causa 6 · el lugar como lo escribió la persona | 54/56 · 6,8 · 2 graves | 53/53 |
| Causa 7 · el porqué sobre sus 3 | **56/56 · nota 7,0 · 0 graves** | **53/53 · nota 7,0 · 0 graves** |

Después de cada arreglo corrió el banco entero contra el resultado anterior: **ningún caso que pasaba se volvió rojo** en ningún paso.

## Las causas comunes (69 casos)

1. **Más/menos y caro/barato se leían al revés (20 casos: CP-03, 12, 15, 18, 21 a 29, 35 a 38, 48, 49, 52).** `preguntaCmp` reconocía la
   pregunta, pero no su sentido: «¿cuál rinde menos?», «¿cuál es el más caro?» y «¿por qué el de 3.201 se arrienda más barato?» caían
   en la versión «más». «En cuál pongo menos plata al mes» es la que más deja. Ahora cada pregunta trae su sentido, el porqué corrige la
   premisa en el sentido que se preguntó («no se arrienda menos: …») y un depto se reconoce también por su metro sin «Metro» («el de
   ñuble»). Los porqués llevan el valor por metro, como fijaste: el arriendo por tamaño y por metro, lo que rinde por el precio por metro
   y el arriendo por metro.
2. **La pregunta del guion volvía en el mismo turno (35 casos: MG-05 a 09, 12 a 15, 19 a 24, 30 a 43, 56; CP-40 a 44).** La regla D
   retomaba la pregunta al final de cualquier respuesta, y la duda traía su «Volvamos». Ahora la respuesta va sola: la pregunta queda
   abierta (si la persona escribe el dato, se toma) con un solo botón, «Seguir con las preguntas», que la trae de vuelta con sus botones
   o su campo. Si la respuesta deja su propia pregunta con sus botones («¿Te muestro dónde más conviene?»), esa manda.
3. **«Cobra» llevaba siempre a la comisión de Franco (6 casos: MG-25 a 29, CP-39).** La regla de la comisión tomaba cualquier «cuánto
   cobra», sin mirar de quién se habla. Si la frase nombra a otro que cobra (notario, banco, corredor, abogado, conservador, tasador…) y
   no a Franco, ahora va a la duda.
4. **Pedidos claros del mapa no se reconocían (2 casos: MG-17, MG-18).** «Volver al mapa» era una lista de frases fijas. Ahora un pedido
   de ver (llévame, muéstrame, abre) con «el mapa», o «muéstrame más / otros» sin un depto, es volver a todo el mapa.
5. **«Es mi primera inversión» no se leía (2 casos: MG-47, MG-48).** Una pregunta que solo tiene botones se tomaba solo con el texto
   exacto del botón. Ahora las palabras de cada botón de la experiencia también cuentan, si calzan con uno solo.
6. **Vicuña perdía la ñ (2 casos: MG-10, MG-16).** El nombre que Franco decía no ubicar se armaba desde la frase sin tildes. Ahora sale
   como lo escribió la persona; un nombre a medias que es el comienzo de una sola estación o comuna es esa («Vicuña» es Vicuña
   Mackenna), y la playa o la costa se contestan como fuera de Santiago.
7. **El porqué sobre sus 3 daba la ficha (2 casos: MG-52, MG-53).** «¿Por qué el de UF 2.700 se arrienda más caro?» con sus 3 a la vista
   no tenía camino propio. Ahora se contesta con el mismo porqué por metro de la comparación, con los deptos nombrados por su número.

Además, sin caso propio en el banco:

- **La duda recibe la comparación** (decisión 4): con la comparación abierta, la ruta le pasa al modelo las cifras de la tabla
  (`lineasComparacion`). El banco lo mide en su espejo de la ruta y el tier BANCO §4 fija que la ruta lo haga.
- **Una corrección de un dato no es otra respuesta**: con el pie en 0, «UF 300» lo corrige y la pregunta siguiente sale en el mismo
  turno (lo cazó el guion P6 de FRANCO-BASE, no el banco).

## Las guardas que cambiaron, con su acta

- **§31 D** (FRANCO-BASE): fijaba la regla D (retomar la pregunta una vez). Ahora fija la respuesta sola: ningún pedido trae la pregunta
  del guion ni sus botones; queda «Seguir con las preguntas» con la pregunta abierta (o la pregunta propia de la respuesta), el botón la
  trae, y las dos ramas tienen que correr (piso de cobertura).
- **§31 punto 9**: los textos exactos del porqué por metro, más «¿por qué rinde menos?» al revés.
- **La duda en el guion** (invariante de los turnos, §8, §17r, §18, guiones C2 y K20): la duda va sola con «Seguir con las preguntas»; tras
  varias dudas la pregunta no vuelve ni se pierde; con el pie en cero el botón no pregunta cuánto tiene hoy.
- **§13 y §17**: la llamada de la ruta a la duda puede llevar además la comparación.
- **Tier BANCO, nuevo en el QUICK**: nada cambia contra `rojas.json` (hoy vacío), cero graves en las dos situaciones, las dos situaciones
  corren enteras, y la ruta le pasa la comparación a la duda. Verificado en rojo con tres mutaciones (quitar «de quién se habla»,
  quitar la comparación de la ruta, apagar la respuesta sola).

## Lo que Franco no sabe (van al modelo; el criterio no los cubre)

El código las manda al modelo; el modelo contesta desde el criterio si lo cubre, o dice «Para eso no tengo una respuesta firme; dejé tu
pregunta anotada para el equipo.» Las que el criterio no cubre, para que las decidas:

| Pregunta | Casos | Qué dice hoy el criterio |
|---|---|---|
| ¿Cuánto cobra un notario por la escritura? | MG-25 a 27, CP-39 | Nada sobre notaría, conservador ni tasación. |
| ¿Cuánto cobra el banco por el crédito? | MG-28 | Los bancos no se recomiendan; nada sobre gastos del crédito ni seguros. |
| ¿Cuánto cobra un corredor de propiedades? | MG-29 | Nombra el corretaje como gasto al cambiar de arrendatario, sin cifra. |
| ¿Puedo usar la plata de mi AFP para el pie? | MG-33, MG-34 | Solo que el banco pide las cotizaciones de AFP. |
| ¿Puedo pagar el pie con criptomonedas? | MG-35 | Nada. |
| ¿Me ayudan a buscar arrendatario? | MG-36, MG-37 | Nada sobre el servicio; el contrato de arriendo sí: «Eso es de abogado». |
| ¿Qué comuna ha subido más de valor? | MG-40 | No predice; habla de plusvalía en general, sin datos por comuna. |
| ¿Qué pasa si sube la tasa? | MG-41 | No predice tasas; «trabaja con escenarios», sin el escenario. |
| ¿Cuánto pagaría de contribuciones? | MG-42 | Las nombra como gasto, sin cifra ni regla. |
| ¿Cuál es el mayor riesgo? (con la comparación) | CP-41 | Riesgo solo a propósito del bono pie; ahora el modelo tiene las cifras de la tabla. |

«¿Qué comuna me recomiendas?» (MG-38, MG-39) sí está en el criterio (D01).

## Lo que no se verificó

- **Lo que dice el modelo**: todo lo que va a la duda sale como «‹va al modelo›». Que conteste desde el criterio, que use la comparación
  y que diga «no tengo una respuesta firme» donde corresponde se mide en la capa con gasto, que espera tu OK.
- **La pantalla**: el botón «Seguir con las preguntas» es una opción más de la fila de opciones que ya existe (mismo componente, mismo
  estilo); no lo revisé en el navegador.
- **El lector real (Haiku)**: el banco usa la ficha que escribe cada caso o las reglas solas; las dos dan cero graves.
