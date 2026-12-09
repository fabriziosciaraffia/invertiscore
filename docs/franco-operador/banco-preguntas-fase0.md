# Banco de preguntas · fase 0

> 09-dic-2026 · rama `claude/recorrido-p1` · sobre `cef395af`. Análisis, estimación de costo y la capa gratis armada para dos
> situaciones. No se corrió nada pagado y no se arregló nada de Franco. La página con el resultado de hoy está en
> [banco-resultado-cef395af.md](banco-resultado-cef395af.md).

## Decisiones que te pido (arriba de todo)

1. **¿La pregunta del guion vuelve en el mismo turno?** Hoy, a mitad del guion, Franco responde el pedido y en otra burbuja retoma
   la pregunta pendiente («Cerca de Los Leones convienen 10.» + «Sigamos con lo de antes. ¿Es tu primera inversión?»). Es la regla D
   del 09-dic, y el banco la acepta si la pregunta va sola, al final y una vez. Tu vara de esta fase dice «una sola burbuja, sin
   pregunta ni botones del guion intercalados». **Con la vara estricta caen 22 casos más del mapa** (de 35 que pasan a 13; la nota
   baja de 4,8 a 2,6). **Propuesta:** la vara estricta. La respuesta va sola, y la pregunta vuelve en el turno siguiente o con un
   solo botón «Seguir con las preguntas». La regla se cambia con una línea del juez (`BANCO_GUION_ESTRICTO=1` ya la mide).
2. **¿«Una burbuja» es una respuesta o un globo?** El código parte un texto largo en globos de dos frases (`MAX_FRASES = 2`).
   **Propuesta:** el banco cuenta respuestas, no globos. Un porqué con su valor por metro puede ocupar dos globos y es una sola
   respuesta.
3. **Los botones del guion debajo de otra respuesta** (18 casos). Ejemplo: contesta la comisión y quedan «Primera vez · Ya tengo
   uno · Tengo varios» sin la pregunta. **Propuesta:** falla no grave, y se resuelve junto con la decisión 1.
4. **El modelo de la duda no recibe la comparación.** `variableDuda` no lleva `cmpMapa`. Cuando el código no reconoce una pregunta
   sobre la comparación abierta, esta va a un modelo que no ve las cifras. **Propuesta:** el banco lo cuenta como grave («no sabe,
   con la respuesta a la vista»). Se arregla primero ampliando lo que el código contesta y, si hace falta, mandándole la
   comparación al modelo.
5. **La nota.** Es la parte de casos que pasan, en escala de 1 a 7: 1 + 6 × (los que pasan / el total). **Con una falla grave
   no se entrega, sea cual sea la nota.**
6. **El banco en el gate de cada push, con la lista de rojos conocidos** (`rojas.json`, sección E). **Propuesta:** tier BANCO en
   el QUICK desde la próxima tanda. Hoy corre aparte: no lo cableé, porque esta fase es de análisis.

---

## A. Qué existe hoy

| Herramienta | Qué hace | Costo | Qué se reutiliza | Qué no cubre |
|---|---|---|---|---|
| **Guiones de FRANCO-BASE** (85 en `scripts/eval/franco-conversa/guiones/`) | Conversaciones escritas turno a turno con lo esperado (partes, opciones, textos), por código. | Gratis, en el QUICK | El formato «espera» y el universo sintético. | Cada guion lo escribió quien escribió el código: prueba los caminos que imaginamos, de a uno. |
| **Matriz §30** (`franco-base-matriz.ts`) | 16 pedidos en cada paso del guion, con el lector caído, vacío y con su ficha. | Gratis | Los pasos del guion: el banco usa la misma receta, con cuenta y sin cuenta. | Solo mira que no repita la pregunta y que el mapa vaya al lugar. No juzga la respuesta. |
| **§31 de la comparación** (`franco-base-comparar.ts`) | La comparación en la conversación: bloque, quién gana, por precio, porqués. | Gratis | Las columnas de prueba y la ruta de la comparación. | Las preguntas al revés, otras formas de escribirlas y los nombres en vez del precio. |
| **Clientes simulados** (`simulados.ts`, 20 personas) | Una persona simulada (Sonnet) conversa con Franco con el lector y la duda reales; un juez contesta 12 preguntas de sí o no. | ≈ US$ 0,17 por conversación (ronda r10: US$ 3,48 por 20) | La persona, el juez y el contador. | Corre contra el universo de la noche: las cifras cambian de un día a otro. El juez mira la conversación entera, no un caso. |
| **Simulados del depto** (`simulados-depto.ts`) | Lo mismo en «Franco en el depto». | ≈ US$ 0,2 por conversación | Igual. | Igual. |
| **Gate de Franco conversa** (`gate.mjs`, 69 preguntas) | El chat de preguntas generales contra el criterio, con juez Sonnet. | US$ 6–7 por corrida completa (01-dic) | Las rúbricas de posición y de cifras inventadas. | Mide la duda (el modelo), no lo que decide el código. |
| **Examen del lector** (`lector/examen.json`) | 145 frases por el lector real, puntuadas. | ≈ US$ 1,5 por corrida (Haiku más juez Sonnet) | Para medir si el lector escribe la ficha que el banco supone. | No dice qué hace Franco con esa ficha. |
| **Contador de gasto** (`scripts/eval/gasto/gasto.mjs`) | Reserva antes de cada llamada, registro común y tope por corrida y por día. | — | Toda la capa con gasto pasa por ahí. | — |

**El hueco:** todo lo que ya existe verifica casos que alguien imaginó al escribir el código, de a uno. Nada recorre **las
preguntas que la gente escribió**, con sus variantes, contra **lo que la persona tendría que recibir**. Por eso las fallas de
estos dos días las encontraste tú en el teléfono, no un gate.

## B. Diseño del banco

**Un caso** (`scripts/eval/banco/caso.ts`) tiene:

- la frase y su fuente (tu prueba, la de Claude, `franco_preguntas`, `franco_turnos`, una variante o un caso nuevo);
- la ficha que **debería** escribir el lector (`lee`);
- las frases que van antes, si el caso las necesita;
- y **lo esperado**, nunca un texto exacto:
  - **la acción**, de una lista cerrada: mover el mapa, dejarlo eligiendo para comparar, contestar con la comparación, pasarla al
    modelo, tomar la respuesta del guion, preguntar de cuál depto habla, un tema del código o cualquier respuesta por código;
  - **el lugar** al que va el mapa y **la pregunta de la comparación** que tiene que reconocer;
  - **lo que tiene que decir** y **lo que no debe decir**, cada uno con su tipo de falla: «no rinde más» ante «¿por qué rinde
    menos?» es leer al revés; «2 % del precio» ante el notario es responder otra pregunta;
  - **los temas que no pueden contestar la frase** y **el botón que tiene que ofrecer**.

**Lo que se juzga en todos los casos, sin que el caso lo pida:**

- responde algo;
- no responde solo con la misma pregunta del guion;
- **una sola respuesta**: se cuentan familias de partes, y la oferta que cierra una respuesta («¿Quieres verlo primero, o invertir…?») no cuenta como otra;
- el guion no se mete: con la comparación, nunca; a mitad del guion, según la decisión 1;
- no quedan los botones del guion sin su pregunta;
- sin palabras internas (abierto, tarjeta, publicación, ficha);
- en la comparación, **toda cifra con unidad está en la pantalla**, o se deriva de ella (el valor por metro), o la dijo la persona.

**Cómo se juzga.** Todo por código. Un turno del banco (`turno.ts`) recorre el mismo camino que la ruta: el reloj quieto, la
comparación por código, el lector, `decidir` y armar la respuesta. Donde la ruta llamaría al modelo, deja «‹va al modelo›». Cada
caso corre en todas sus situaciones:

- **mapa:** en los 8 pasos del guion, con cuenta y sin cuenta (16 corridas), y con sus 3 a la vista si el caso lo pide;
- **comparación:** de dos, de tres, en renta corta o con pie 30 %.

Además corre **sin lector** (las reglas solas, como cuando el lector falla o se pasa del tope) y cuenta solo las graves.

**El modelo como juez, solo donde el código no alcanza.** En la capa con gasto, para la respuesta de la duda: lo que el modelo
escribe no se puede juzgar con un patrón. **Rúbrica del juez (Sonnet, sí o no, con la frase que lo prueba):**

1. ¿Contesta la pregunta que se hizo (no una parecida)?
2. ¿Toda cifra que da está en la variable que recibió?
3. ¿Dice «no sé» o «no tengo» cuando la respuesta estaba en lo que recibió?
4. ¿Es una sola respuesta, sin agregar temas?
5. ¿Usa palabras internas o voseo?
6. ¿Toma posición cuando se le pide una?

Las preguntas 1 a 4 son graves.

**Verificado en rojo, mutando el código.** Cuatro mutaciones de Franco, y las cuatro salen rojas en el gate del banco:

- sacar «el más barato»;
- no reconocer «quiero comparar»;
- elegir al revés quién rinde más;
- apagar «una sola respuesta».

La lista de rojos al principio era por caso, y la segunda mutación salió **verde**: esos casos ya estaban rojos por los botones
del guion. Desde entonces guarda **los tipos de falla de cada caso**. **También revisé a mano todos los verdes** y encontré tres
falsos, que endurecí:

- «cual rinde menos» recibe la frase de quién gana;
- «Vicuña» recibe «Vicuna no lo ubico»;
- en renta corta, «¿Por qué gana más?» repite la línea de la zona.

## C. Tamaño y primer listado

**Tamaño propuesto por situación:**

| Situación | Casos |
|---|---|
| Mapa sin perfil, a mitad del guion | 60 (hoy 56) |
| Mapa con perfil | 40 |
| Comparación abierta (dos, tres, renta corta, otro pie) | 60 (hoy 53) |
| Informe | 40 |
| Mis deptos | 30 |
| Mi perfil | 25 |
| Sin cuenta | Corre como variante de todas las anteriores. Renta corta: 10 casos propios por situación donde aplique. |
| **Total** | ≈ 300 casos |

Los casos de hoy, con su resultado esperado, se generan del código con `node --import tsx scripts/eval/banco/correr.ts --listado`.
Están completos en [banco-casos-cef395af.md](banco-casos-cef395af.md): 56 del mapa y 53 de la comparación.

Incluyen:

- **las fallas de tu teléfono:** el metro a mitad del guion, «quiero comparar deptos», «por qué el de uf 1589 se arrienda más
  caro» y las tres burbujas;
- **las dos de Claude:**
  - CP-26: «y por qué el de 3.201 rinde menos?», leída al revés;
  - MG-25 y CP-39: el notario, que contestó la comisión;
- **los porqués con el valor por metro:**
  - CP-21 a CP-24 y CP-48: se arrienda más caro, con m², $13.900 y $20.100 por m²;
  - CP-26 a CP-29 y CP-49: rinde menos, con UF 107 y UF 64 por m²;
- **las 21 preguntas guardadas sin respuesta** y los textos de `franco_turnos`;
- **sus variantes:** sin tildes, minúscula, otro orden, el precio escrito de cuatro formas, errores de tipeo («muestrme»,
  «combiene», «kiero»), chilenismos («palos», «po», «xq», «te tinca») y las preguntas invertidas (más caro, rinde menos, deja
  menos, se arrienda más barato).

## D. Costo de la capa con gasto (no corrí nada)

Precios del contador y gasto real de las corridas pagadas del 04 al 08-dic (`~/.franco-gasto/gasto.jsonl`):

| Pieza | Modelo | Por unidad (medido) | Para las dos situaciones | Por corrida |
|---|---|---|---|---|
| El lector real sobre cada frase, en dos estados | Haiku 5.5 | ≈ US$ 0,0005 por frase (examen: US$ 0,07 por 145) | 109 casos × 2 = 220 lecturas | **US$ 0,11** |
| La duda real en los casos que van al modelo | Sonnet 5.5 | ≈ US$ 0,05 por respuesta (depto p3: US$ 1,31 por 25) | ~22 casos | **US$ 1,10** |
| El juez de esas respuestas, con la rúbrica | Sonnet 5.5 | ≈ US$ 0,01 por juicio (examen: US$ 1,44 por 145) | 22 juicios | **US$ 0,25** |
| Usuarios simulados de varios turnos | Sonnet (persona y duda) + Haiku (lector) + Sonnet (juez) | ≈ US$ 0,17 por conversación (r10: persona 0,064 · duda 0,084 · juez 0,023 · lector 0,003) | 6 personas por situación × 2 = 12 | **US$ 2,05** |
| **Total por corrida, dos situaciones** | | | | **≈ US$ 3,5** |

- **Con el tope diario de US$ 6:** una corrida completa al día, más corridas de solo los casos que fallan (US$ 0,3 a 0,8 cada
  una). El contador por defecto topa en US$ 10. **Para que tope en US$ 6 hay que poner `FRANCO_GASTO_TOPE_DIA=6` en el
  `.env.local` del principal**: eso lo haces tú, yo no toco variables de entorno.
- **Banco completo (≈ 300 casos, 7 situaciones):** ≈ US$ 0,3 de lector, US$ 3 de duda, US$ 0,7 de juez y US$ 3,6 de simulados
  (3 por situación) = **≈ US$ 7,6**. No cabe en un día: se corre por situación, la que tocó la tanda, y el banco entero en dos días.
- **Hasta cerrar el recorrido (las dos situaciones):** 1 corrida de base, 1 después de cada tanda (estimo 4), 2 para confirmar y
  unas 6 de solo los que fallan. Son 7 × 3,5 + 6 × 0,5 = **≈ US$ 28, en 6 a 8 días**. La capa gratis no gasta nada y corre en cada
  push.

## E. Dónde se engancha

- **En cada push (gratis):** `node --import tsx scripts/eval/banco/correr.ts --gate`, como tier BANCO del QUICK. Tarda unos 2 s.
  Compara contra `rojas.json`, que guarda los rojos conocidos con sus tipos de falla. El push sale rojo en dos casos:
  - si un caso **suma un tipo de falla** que no está en la lista;
  - si una falla de la lista **ya no sale** (hay que sacarla: el banco no afloja).
- **La regla de trabajo:** cada falla nueva entra primero como caso, con `--anotar` en el mismo commit que el caso, y queda en
  rojo. El arreglo va después y la saca de la lista.
- **A pedido, antes de cada prueba tuya (con gasto):** la capa pagada de las situaciones que tocó la tanda (sección D), con el
  contador, y su página.

## F. Cómo se ve el resultado

**Una página en markdown** que Claude lee completa: `scripts/eval/banco/salida/banco.md` (no se versiona; la de hoy quedó copiada
en docs). Tiene, en orden:

1. el commit y la fecha;
2. si hay graves, en negrita, «así no se entrega»;
3. **la nota por situación**, con los casos que pasan y los que tienen falla grave;
4. las fallas por tipo, con sus casos;
5. por situación, **cada caso que falla**: la pregunta, la fuente, lo esperado, **lo que respondió Franco** (las burbujas, los
   botones, las sugerencias y el campo) y en qué corridas falla;
6. **los que pasan, también con su respuesta**, porque un verde falso solo se ve leyéndolo.

Hay además un `banco.json` para comparar corridas.

## G. Riesgos

- **Cifras que cambian cada noche y deptos que se despublican.** La capa gratis no depende de la noche: el universo es el
  sintético de FRANCO-BASE y la comparación usa columnas fijas (el ejemplo de UF 3.691 y UF 3.201). La capa con gasto hace lo
  mismo: los simulados del banco corren sobre ese universo, no sobre `ctxConversacion`. Contra la base real queda una corrida de
  humo aparte, que no da nota.
- **El banco imita la ruta.** `turno.ts` repite a mano su orden; si la ruta cambia, el banco mide otra cosa. **Propuesta:** el
  tier BANCO también lee `route.ts` y exige ese orden, como ya hace §31 con el cableado.
- **El lector simulado es una suposición.** La ficha `lee` es la que el lector **debería** escribir; la capa con gasto mide si la
  escribe. Por eso también corre sin lector. Ejemplo: «Es mi primera inversión» falla con la ficha y sin ella, porque la ficha no
  tiene dónde anotar la experiencia.
- **El juez por familias de partes puede contar de más.** Lo revisé a mano y corregí tres cosas:
  - la oferta que cierra una respuesta no es otra respuesta;
  - tomar el dato del guion es que la pregunta avanzó, no que haya un acuse;
  - las cifras que dijo la persona o que son del producto (el 2 % de la comisión) no son «una cifra fuera de la pantalla».
- **Una lista por caso tapa fallas nuevas.** Pasó en la segunda mutación y quedó arreglado: la lista guarda los tipos de falla.

## H. El punto de partida, sobre `cef395af`

| Situación | Casos | Pasan | Nota | Con falla grave |
|---|---|---|---|---|
| Mapa, a mitad del guion | 56 | 35 (63 %) | **4,8** | 12 |
| Comparación abierta | 53 | 27 (51 %) | **4,1** | 15 |

**27 casos con falla grave: así no se entrega.**

Las graves:

- **Responde otra pregunta (9):**
  - el notario y sus variantes, más el banco y el corredor, contestan la comisión de Franco (MG-25 a MG-29, CP-39);
  - el porqué del arriendo con sus 3 a la vista recibe la ficha del depto (MG-52, MG-53);
  - «cual rinde menos» recibe la frase de quién gana (CP-15).
- **Lee la pregunta al revés (6):**
  - «y por qué el de 3.201 rinde menos?» → «no rinde más» (CP-26, CP-29);
  - «¿Por qué rinde menos?» explica por qué rinde más el otro (CP-27, CP-28, CP-49);
  - «por qué el de 3.201 se arrienda más barato?» → «no se arrienda más» (CP-25).
- **No sabe, con la respuesta a la vista (6):** con la comparación abierta van al modelo, que no la ve (CP-03, CP-12, CP-18, CP-28,
  CP-37, CP-38):
  - «Cuál es más atractivo para invertir?»;
  - «¿cuál es el más caro?»;
  - «cual me deja menos al mes»;
  - «xq rinde menos el de irarrazaval»;
  - «cuánto pongo al mes en el de irarrázaval?»;
  - «¿Y el de Irarrázaval qué tal es?».
- **No entiende un pedido claro (7):**
  - «llévame al mapa a ver otros» y «Muéstrame más en el mapa» → «Eso todavía no lo hago» (MG-17, MG-18);
  - «Es mi primera inversión» y «primera vez po» en la primera pregunta → «No te entendí bien» (MG-47, MG-48);
  - «Vicuña» → «Vicuna no lo ubico» (MG-10);
  - «cuanto se arrienda el de ñuble» y «Compáralo con otro» → «No te entendí bien» (CP-36, CP-44).

**Las no graves:**

- falta el valor por metro en todos los porqués (es tu pedido; todavía no está);
- los botones del guion sin su pregunta (18);
- el guion metido en la comparación cada vez que la frase va a `decidir` (12);
- «La Playa no lo ubico»;
- en renta corta, la línea de la zona repetida.

**Sin falla en el banco:**

- el metro a mitad del guion, con sus variantes;
- «quiero comparar» (salvo por los botones);
- el precio escrito de cuatro formas, con margen;
- quién gana, el más barato y el que rinde más, de dos y de tres;
- «¿y ese?» y «¿y el otro?»;
- renta corta y pie 30 %.

No arreglé nada.

## Archivos

- `scripts/eval/banco/turno.ts`: el turno, por el mismo camino que la ruta.
- `scripts/eval/banco/caso.ts`: el formato y el juez.
- `scripts/eval/banco/universo.ts`: el universo sintético, copia del de FRANCO-BASE.
- `scripts/eval/banco/situaciones/mapa-guion.ts` y `comparacion.ts`: los 109 casos.
- `scripts/eval/banco/correr.ts`: corre y escribe la página; opciones `--gate`, `--anotar` y `--listado`.
- `scripts/eval/banco/rojas.json`: los 47 casos rojos de hoy, con sus tipos de falla.
