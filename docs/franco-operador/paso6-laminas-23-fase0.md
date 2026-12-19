# Láminas 23 · FASE 0 (solo lectura, 19-dic-2026)

Rama `claude/recorrido-p1`. Las tres láminas están en `docs/franco-operador/laminas-23/`:

- `23-lo-que-haria-franco.png`
- `23a-lo-que-te-preocupa.png`
- `23b-tu-camino.png`

**Antes que nada:** el texto del encargo, el que «las describe completas», **no me llegó**. Solo recibí las imágenes y la nota sobre «Tu pie» → «Tu pie al contado». Esta FASE 0 está hecha sobre las imágenes. Donde el encargo diga otra cosa, manda el encargo, y lo que sigue se corrige con él. **Te pido que me lo pases antes de construir.**

No escribí nada en la base ni en el código: solo SELECT y lectura de archivos.

## 1 · Qué piden las láminas, pieza por pieza, contra lo que existe hoy

| Pieza de la lámina | Hoy | Qué falta |
|---|---|---|
| **«Lo que haría Franco»** (23): la recomendación en una frase («un depto de un dormitorio en Ñuñoa o Macul que se pague casi solo») y «Por qué» con tres viñetas con cifras | No existe en la página. Lo más cercano son «los 3» (`tres`) y las frases del círculo (`mensajeDeTema`) | Una función pura nueva (`loQueHariaFranco(m)`) que elija la tipología, el lugar y el «se pague solo / casi solo» desde el universo que ya carga la página, y arme las tres razones |
| Viñeta «Un dormitorio. En esas comunas rinden 5,4 % al año; los de dos, 4,6 %» | El rinde por depto existe (`rindePct` en el universo y en `zona.ts`). El rinde por **tipología y comuna** no existe | Agrupar por dormitorios sobre los que convienen en sus comunas, con la misma definición de rinde del mapa (ver pregunta 3) |
| Viñeta «Ñuñoa o Macul. Son las que elegiste, y ahí hay 38 que convienen dentro de tu tope» | `dentro` ya cuenta los que convienen dentro del tope en sus comunas | Solo el texto nuevo |
| Viñeta «Que se pague casi solo. Dijiste que pondrías hasta $110.000 al mes; 31 de esos 38 te exigen menos» | El filtro por aporte existe (los 3 ya lo respetan, MP-02) | Contar cuántos de los «dentro» exigen menos que el aporte |
| **Tarjeta del tope** (23): «Te alcanza para deptos de hasta UF 3.010 · Revisé 19.800 deptos. Te alcanzan y convienen 214. · Ver cómo se calcula», con el fondo degradado de la marca | Existe con otra segunda línea («Hoy hay N deptos que convienen en… dentro de ese monto.») | Cambiar la línea a «Revisé X deptos. Te alcanzan y convienen N.». Hay que decidir de dónde sale «19.800» (pregunta 4) |
| **Botón negro** «Ver los deptos que me alcanzan» | Existe, igual | — |
| **«LO QUE BUSCAS ✓ Completo»** (23 y 23b): Para qué inviertes · Tu camino · Dónde buscas · Lo que te preocupa | Existe «TU PERFIL» con seis filas: experiencia, dónde, recibe, pie, aporte y preaprobación | Se parte en dos secciones: «Lo que buscas» (cuatro filas, dos de ellas nuevas) y «Tus números» |
| Fila **«Para qué inviertes · Renta extra»** | `inv_perfiles.objetivo` existe (arriendo, plusvalía, ambas, no_se). La conversación nueva **no lo pregunta**: lo guarda como «ambas» y pendiente | Textos nuevos para los valores («Renta extra» no es un texto que exista hoy), una hoja para cambiarlo, y decidir qué se muestra si está pendiente (pregunta 5) |
| Fila **«Tu camino · Nuevo, entrega inmediata»** y su detalle (23b): «Lo recomienda Franco. Tu renta alcanza… te falta pie… Con el pie en cuotas entras ahora…» · «Prefiero otro camino» | `inv_perfiles.camino` existe, pero hoy es una constante («usado» en las 6 filas). **El motor del tope solo conoce el usado**: `CAMINOS` en `src/lib/tope/regla.ts` tiene una sola entrada y su comentario dice «un camino nuevo tendrá su propia regla de pie» | Es la pieza grande: ver §2 |
| Fila **«Lo que te preocupa · Poner plata al mes»** con su detalle (23a): «Es la duda más común… Qué cambia: parto por los que te exigen menos al mes, y nunca te muestro uno que pase de lo que dijiste que pondrías.» · «Cambiar» | `inv_perfiles.preocupaciones` existe (`no_arriende`, `poner_plata`, `elegir_mal`, `tramite`; textos en `invierte-v2/perfil.ts`). En la base hay 3 marcas en 6 perfiles. La conversación nueva **no lo pregunta** | Fila, hoja y textos de «Qué cambia» por cada preocupación. Hay que decidir si es una o varias (en la base es un arreglo; la lámina muestra una) |
| **«TUS NÚMEROS» · «Con esto calculo hasta cuánto te alcanza.»**: Recibes al mes · Tu pie · Si el arriendo no cubre, pones · Preaprobación | Las cuatro filas existen dentro de «TU PERFIL» | Solo se mueven de sección y se les pone el subtítulo |
| Con camino nuevo (23b): **«Tu pie al contado»** y **«Para un nuevo, pie en cuotas · Hasta $250.000 al mes»** | No existe. `Capacidad.cuotaPieCLP` existe como dato («Lo que podría poner al mes para el pie… No calcula ningún tope de nuevos: se guarda para el cruce») | La fila nueva y su hoja; «Tu pie» pasa a «Tu pie al contado» solo con camino nuevo (tu nota) |
| **«PARA AFINAR (OPCIONAL)»**: deudas, complementar renta, edad | Existe, igual | — |
| Burbuja de Franco (23b): «¿Y si junto el pie para un usado? Te comparo los dos.» | Las frases del círculo existen (`useFraseBloque`, temas pie, plan, banco y tres) | Un tema nuevo («camino») y su guion en la conversación: comparar el usado con el nuevo |
| «Tu experiencia» | Es una fila de «TU PERFIL» hoy | **No aparece en las láminas.** ¿Sale de la página o va en otra parte? (pregunta 6) |
| «Tu camino al crédito» (los 4 pasos) y «los 3» | Existen debajo de «Para afinar» | Las láminas no llegan hasta ahí. Supongo que quedan (pregunta 6) |

## 2 · El camino nuevo: lo que hay que saber antes de prometerlo

1. **El motor no lo calcula.**
   - El tope de hoy es el del usado: 20 % de pie al contado más 3,88 % de gastos.
   - Para el nuevo con pie en cuotas falta su regla. Cuánto pie se paga antes de la entrega y en cuántas cuotas, si el crédito cambia, y con qué gastos (`GASTOS_COMPRA.nuevo` ya existe).
   - Sin esa regla, la frase de la 23b («Con el pie en cuotas entras ahora») no tiene un número detrás.
2. **Casi no hay nuevos que convengan.** Medido hoy en `avisos_evaluados`, con «conviene» = Comprar con pie 20 % y 30 años:
   - **usados:** 20.328 evaluados, **4.684** convienen;
   - **nuevos:** 1.312 evaluados, **21** convienen, y de esos solo **12** son de **entrega inmediata** (765 nuevos tienen entrega inmediata y 122 no traen fecha).
   - Recomendar «Nuevo, entrega inmediata» hoy lleva a una docena de deptos en todo Santiago, y en Ñuñoa o Macul, probablemente a ninguno.
   - Además, el motor los evalúa con pie al contado, no en cuotas, así que esa docena tampoco es la cifra correcta para el camino nuevo.
3. **El mapa no muestra los nuevos.** `PROYECTOS_VISIBLE = false` (`src/lib/explorar/mapa-todos.ts`), y la conversación recibe `nuevos: []` (`conversar-servidor.ts:30`). El propio código lo dice: «sin ellos, "sin pie" lo dice sin ofrecer nada que no existe». Un camino «nuevo» en Mi perfil mandaría a la persona a un mapa que no tiene esos deptos.
4. **Propuesta:** construir primero todo lo de las láminas que no depende del camino nuevo (§3, partes A a C). El camino nuevo va como **parte aparte**, con su propia FASE 0 del motor: la regla del pie en cuotas, cómo se evalúa un nuevo con esa regla y si el mapa los muestra. Mientras tanto, la fila «Tu camino» puede mostrar solo «Usado» o no dibujarse. **Lo decides tú.**

## 3 · Propuesta de partes

- **A · «Lo que haría Franco».** La recomendación, sus tres razones y el nuevo texto de la tarjeta del tope. Va con una función pura y sus casos en el banco, como MP-15: la misma persona recibe la misma recomendación en Mi perfil y en el chat.
- **B · «Lo que buscas» y «Tus números».** Las dos secciones nuevas; «Para qué inviertes» y «Lo que te preocupa» con sus hojas y su «Qué cambia»; las filas de hoy, movidas.
- **C · Que «Lo que te preocupa» cambie algo de verdad.** La lámina promete «parto por los que te exigen menos al mes, y nunca te muestro uno que pase de lo que dijiste que pondrías». La segunda mitad ya se cumple (el aporte filtra los 3). La primera, el orden, hoy no la lee nadie con `preocupaciones`. Mismo cuidado con «Para qué inviertes»: si la fila dice «Qué cambia», tiene que cambiar algo.
- **D · El camino nuevo** (después de su FASE 0, §2): la fila «Tu camino» con su detalle, «Tu pie al contado», «Para un nuevo, pie en cuotas», la burbuja «¿Y si junto el pie para un usado?» y la comparación en el chat.

## 4 · Preguntas para ti

1. **El texto del encargo:** pásamelo. Esta FASE 0 se hizo solo con las imágenes.
2. **El camino nuevo:** ¿va como parte aparte (D, con su FASE 0 del motor), o lo quieres ya, con lo que hay (21 nuevos que convienen, 12 con entrega inmediata, el mapa sin nuevos)?
3. **«Rinden 5,4 % al año; los de dos, 4,6 %»:** ¿es el promedio de los que convienen en sus comunas, el de todos los evaluados ahí, o la mediana? Propongo la **mediana de los que convienen dentro de su tope**, para que la cifra hable de lo que le van a mostrar.
4. **«Revisé 19.800 deptos»:** ¿es el universo del día (los usados evaluados con arriendo de fiar, hoy ~20.300), los de sus comunas, o todos los avisos leídos? Propongo el **universo del día**, que es el que se revisa de verdad para su tope.
5. **«Para qué inviertes» y «Lo que te preocupa»:** la conversación nueva no los pregunta.
   - ¿Los agrega al guion?
   - ¿O la fila dice «Falta» con su hoja, como hoy dice «Agregar» en Afinar?
   - ¿Y qué texto lleva cada objetivo? La lámina dice «Renta extra»; hoy las opciones son «Que se pague solo / Que gane valor / Las dos / No sé».
6. **«Tu experiencia», «Tu camino al crédito» y «los 3»** no salen en las láminas. ¿La experiencia sale de la página? ¿Los otros quedan debajo de «Para afinar», como hoy?
7. **«Lo recomienda Franco» en «Tu camino»:** ¿la recomendación la calcula Franco con una regla (por ejemplo, «la renta alcanza y el pie no» → nuevo), o la persona elige y Franco solo la acompaña?
