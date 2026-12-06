# Franco dentro de un depto abierto · FASE 0 (06-dic-2026)

Láminas: `12-franco-en-el-depto.html` (la barra con sus sugerencias sobre el depto abierto) y `12b-franco-simula-en-el-depto.html` (la tarjeta de antes y después, «¿Dejo ese pie en tu perfil?» y la respuesta sobre otro depto que no está abierto). Sus cifras son de ejemplo.

Solo análisis: no se construyó nada y no se hizo ninguna llamada pagada.

---

## 1. Dónde vive hoy la pantalla del depto abierto

**Hay dos pantallas, no una.** La barra tiene que quedar en las dos.

| | Pantalla A · el informe | Pantalla B · el depto en Mis deptos |
|---|---|---|
| Ruta | `/analisis/[id]` (`src/app/analisis/[id]/page.tsx` → `informe-ltr.tsx` → `results-client.tsx`) | `/invierte/depto/[avisoId]` (`page.tsx` → `src/components/invierte-v2/VistaDepto.tsx`) |
| Cómo se llega desde el mapa | «Ver este depto» cobra 1 crédito (`explorar-cliente.tsx:869-919`), y el pop-up `InformeEnCamino` hace `router.push('/analisis/<id>')`. Un depto ya analizado lleva por «Ya lo analizaste · Ver informe» (`tarjeta-pin.tsx:424`). Al firmar desde el mapa también se termina en el informe (`:861-867`). | Con la orden firmada y el depto en Mis deptos, «Invertir con Franco» lleva aquí (`explorar-cliente.tsx:851, 864`). |
| Cómo se llega desde Invierte | **«Ver detalles» abre el mismo informe** en modo envuelto: `/analisis/<id>?desde=invierte` (`detalles-cliente.ts:12`; `detalles-modo.ts:4`, «no hay una ficha aparte»). El modo se activa si la persona es dueña y firmó (`detalles-modo.ts:48-50`), y agrega `CabeceraDetalles`, `BarraDetalles`, `CabezaDeDetalles` (fotos, veredicto, «Lo que ve Franco» largo) y `AccionDetalles` (`DetallesInvierte.tsx`). | Es la portada del depto dentro del flujo: fotos, dirección, chip, CuatroCifras (publicado, arriendo, cap rate, «pones / te sobran al mes»; `cifras.ts:70-78`), la oferta, el camino, «Lo que ve Franco» y «Pregúntale» (WhatsApp). |
| De dónde salen las cifras | `analisis.input_data` recalculado al abrir con la UF congelada y `asOf = created_at` (`resultados-del-informe.ts:39-56`); **conserva el veredicto guardado** (`conVeredictoGuardado`, :52). | `cifrasDeDepto` (`cifras-motor.ts:51-64`): con la ubicación confirmada, el motor guardado en `inv_ubicaciones.analisis.motor`; si no, `avisos_evaluados`. «Lo que ve Franco»: `lecturas_franco`. |

Hoy **la barra de Franco solo vive en `/explorar`** (`<Asesoria>` en `explorar-cliente.tsx:1362-1391`; `useConversacion` en `asesoria.tsx:244`). Ni el informe ni las páginas de `/invierte` la cargan.

**Propuesta:** un solo componente de barra (el mismo `Asesoria`, con un modo `depto`), montado en A (en sus dos versiones, desde el mapa y `?desde=invierte`) y en B. En el teléfono es la barra de la lámina 12: abajo, con las sugerencias en línea, y al tocarla se abre la hoja de la lámina 12b («Sobre La Florida · Metro Mirador», con «Ver el depto» para volver). En el computador es el mismo panel lateral del mapa. En B convive con «Pregúntale» (WhatsApp): Franco contesta lo del depto y WhatsApp queda para hablar con una persona.

---

## 2. Qué puede calcular el motor hoy, con qué función y cuánto tarda

El motor (`src/lib/analysis.ts`) es **puro y síncrono**: no consulta nada. Lo caro es leer lo que necesita (el arriendo por comparables, la mediana comunal, la edad), no correrlo.

| Función | Qué hace | Tiempo (citado en el código) |
|---|---|---|
| `runAnalysis(input, uf, mediana, asOf)` (:2492) | El informe entero: puntaje, veredicto final (con el rescate por pie y plazo y el filtro del descuento), flujo, gastos, proyección, salida, negociación, hallazgos | 44 a 97 ms (`mix-palancas.ts:64`; `guia-servidor.ts:11`) |
| `sondaConPatch(input, uf, mediana, asOf, patch)` (:1888) | El puntaje con un cambio: dividendo, flujo, cap rate neto, TIR. **Es el veredicto del puntaje, sin el rescate**: un Comprar coincide con `runAnalysis`; un AJUSTA o un BUSCAR OTRA pueden no coincidir | 1,1 ms |
| `simularPie` (:1815), `simularPlazo` (:1756), `tirForPrice` (:2318) | Escaleras de pie y de plazo, y la TIR a otro precio | ~ms |
| `negociarCandidato` (`avisos/negociar.ts:61`) | El precio al que pasa a Comprar (bisección de 0,1 punto hasta 10 %) | 3,6 ms |
| `corridaDepto` (`franco-conversa/herramienta-depto.ts:111`) | La corrida del chat de la parte B (30-nov): dividendo, plata puesta, flujo, rentabilidad, gastos del mes, deuda y patrimonio a 10 años, punto débil y subsidio. Acepta pie, plazo y precio; **no acepta tasa**. **Hoy no la usa nadie** | ~100 ms de motor, más I/O: lee el aviso y la mediana **y llama `getSugerencias` en vivo** (varias consultas de 150 a 450 ms) |
| `cifrasAPrecio(m, precio)` (`invierte-v2/cifras-motor.ts`) | Sobre un motor guardado (`MotorFijo`), las cifras a otro precio, sin I/O | ~1 ms |

Lo que ya existe para recalcular y **no sirve tal cual** para la conversación:
- `POST /api/analisis/recalculate` sobrescribe la fila `analisis`: escribe en la base.
- `POST /api/explorar/recalcular` no escribe, pero no acepta precio y devuelve solo veredicto, puntaje, flujo y cuota.
- `GET /api/analisis/reanalisis` gasta un análisis.

**El camino que propongo:** la simulación corre `runAnalysis` completo (no la sonda, para que el veredicto sea el del informe) sobre el cuerpo que ya está guardado. En A, `analisis.input_data` con su snapshot de mediana, su UF y su `asOf`, lo mismo que hace `resultadosPorId`. En B, el `MotorFijo` de `inv_ubicaciones` cuando existe, o el informe del depto (`guia_analisis`). **Una lectura de la fila (150 a 450 ms) más ~100 ms de motor: menos de medio segundo, cero consultas a comparables y cero tokens.**

| Simulación | ¿Sale gratis? | Por qué |
|---|---|---|
| Más o menos pie | Sí | `piePct` es un campo del cuerpo y el motor lo re-deriva. «UF 200 más de pie» se convierte a porcentaje del precio |
| Otro precio de compra | Sí | `precio`: los gastos de cierre, el corretaje, la mantención y las contribuciones estimadas se recalculan solos (`analysis.ts:421-429`) |
| Otro plazo | Sí | `plazoCredito` |
| Otra tasa | Sí en el motor (`tasaInteres`); hay que sumarla al pedido | `corridaDepto` no la recibe; en `/explorar/recalcular` se acota a 3 a 6 % de a 0,25 (`estandar.ts:18-27`) |
| El subsidio a la tasa | Sí | Una segunda corrida con la tasa rebajada, como ya hace `corridaDepto` |
| Otro arriendo («¿y si lo arriendo en $600.000?») | Sí en el motor | Pero no está en el encargo: lo dejo como duda |
| Combinaciones (pie y plazo juntos) | Sí | El mismo parche con dos campos |
| **Piden trabajo** | | |
| Que el «antes» calce con lo que muestra la pantalla | Trabajo de diseño | El informe conserva el **veredicto guardado** y la simulación daría el del motor de hoy. Si no se corre con la misma UF, el mismo `asOf` y la misma regla, el «antes» de la tarjeta puede contradecir a la pantalla. La simulación tiene que salir del mismo `resultadosPorId` con un parche |
| Dejar el dato en el perfil | Trabajo | Escribe `inv_perfiles` (lo mismo que el chat del mapa desde la 1 bis), con confirmación |
| El bono pie | No se puede | El motor no lo modela (interruptor apagado) |
| La renta corta | Trabajo aparte | Otro motor (`negociarStrReal`, decisividades STR); propongo partir solo con renta larga |

---

## 3. Qué datos del informe puede decir Franco, y con qué palabras

Regla de siempre (criterio y doctrina): **la cifra la pone el motor y el texto la plantilla; el modelo nunca inventa un número.** Dentro de un depto abierto la persona ya pagó el crédito (o firmó), así que todo lo que su informe muestra se puede decir.

| Dato del informe | Cómo lo dice Franco | Fuente |
|---|---|---|
| Arriendo | «Se arrienda en unos $558.000.» | `metrics.ingresoMensual` |
| Dividendo | «El dividendo es de $447.500, a 30 años con pie 20 %.» (el dividendo de un depto sí se dice, decisión del 04-dic) | `metrics.dividendo` |
| Lo que queda al mes | «Te quedan $110.000 al mes» o «pones $85.000 al mes» (nunca «flujo» ni «cash flow») | `metrics.flujoNetoMensual` |
| Cuánto rinde | «Rinde 5,8 % al año solo por arriendo.» (el glosario dice «cap rate» = cuánto rinde; en la conversación va «rinde») | `capRateNetoDisplayPct` |
| Gastos | «Aparte del dividendo: contribuciones $X, mantención $Y y unos 18 días vacío al año.» Sin «administración», que el motor no cuenta por defecto | `calcFlujoDesglose` (ya armado en `resumirCorrida`) |
| Plata para partir | «Para partir necesitas unos $X: el pie, los gastos de la compra y dejarlo listo.» | `exitScenario.inversionInicial` |
| A 10 años | «En 10 años habrás pagado UF X de la deuda.» La plusvalía, siempre como supuesto («si sube 3 % al año, como supone el cálculo»), nunca como promesa | `projections` |
| El mayor riesgo | El adverso de más peso, con su cifra (`puntoDebilDe`): «Lo más débil es lo que rinde: 4,1 % contra 5,0 % de los parecidos.» Si no hay adverso: «No veo un punto débil fuerte; lo que más mueve el resultado es…» (el factor de más decisividad) | `hallazgo*` |
| Lo que ve Franco | Las líneas que ya muestra, tal cual (no se reescriben) | `lecturas_franco` |
| El veredicto | Las tres palabras exactas: COMPRAR, AJUSTA SUPUESTOS, BUSCAR OTRA | `veredicto` guardado |

Palabras que no se dicen (las vigila el chequeo de voz, §6 del tier): rentabilidad, cap rate, LTV, «gestionar», el voseo y los rioplatenses.

### «¿A qué precio conviene ofertar?»

**Lo que existe hoy:**
- **En Invierte con Franco hay un rango de oferta de verdad**: `calcularRango` (`invierte-v2/rango.ts:119`), regla v1.1, sin motor. Parte de un descuento de 5 puntos y lo mueve por señales: bajó de precio (+1), está sobre sus vecinos de edificio (+2), arreglos o remodelación (+1 o +3), está bajo sus vecinos (−1). Queda entre 2 y 9 puntos, con un recomendado, un piso y un alto, la postura («Asegúralo» / «Negocia un poco» / «Negocia con argumentos») y sus razones. En un AJUSTA, el precio al que vuelve a Comprar es el techo. Las señales piden varias consultas (`senalesDe`) y se guardan en `inv_ofertas`.
- **En el informe** está el capítulo III, «A qué precio cerrar» (`como-lo-pagas.ts:401`): el precio recomendado del mix, hasta dónde sigue siendo Comprar (`precioMaximoComprarUF`), el precio donde el mes queda en cero y el límite por la TIR.

**Qué se le puede decir a quien solo abrió con crédito** (recomendación): lo que su informe ya muestra, en una frase, y el rango como servicio de Invertir con Franco.
- Si es COMPRAR: «Hasta UF 2.450 sigue conviniendo. Si quieres que te arme el rango de oferta con sus razones y la presente por ti, eso lo hago invirtiendo con Franco.»
- Si es AJUSTA SUPUESTOS: «Conviene desde UF 2.310 (un 3 % bajo lo publicado). …invirtiendo con Franco.»
- Si es BUSCAR OTRA: «Ni bajando 10 % llega a convenir. Te muestro otros que sí.»
- A quien invierte con Franco, el rango de `calcularRango`, con su recomendado y su postura.

El rango completo no se le da a quien abrió con crédito: es la parte del servicio que pide leer señales y presentar la oferta.

---

## 4. El estado de esta conversación y cómo se une con el del mapa

**Hoy:**
- La conversación vive en el navegador, en **sessionStorage**, con la clave `franco_conversacion` (`asesoria/abrio.ts:7`; `conversacion.tsx:70-113`). En el servidor no se guarda («parte 3», `route.ts:27`); solo quedan las filas de costo en `franco_preguntas`.
- `EstadoConversacion` tiene `mirando.deptoAbierto` (**uno solo**, el último), `tres`, `firmados` y `tarjetasAbiertas`. Este último nunca se llena: ninguna pantalla manda el evento `abre`.
- El paso del mapa al informe y de vuelta es la misma pestaña, así que el estado se conserva. Al volver, `franco_abrio` hace que el mapa mande `abrio`, y Franco ya sabe cuál abrió (`asesoria.tsx:868-885`; `decidir.ts:1579`).

**Propuesta:**
- **Una sola conversación**, la misma clave y el mismo estado, en las dos pantallas. Al montarse en el depto, la barra manda el evento `en_depto { id }`, que fija `mirando.deptoAbierto`, deja sus sugerencias y, la primera vez, dice «Ya tienes este depto abierto. Pregúntame lo que quieras de él.» (lámina 12).
- Al volver al mapa, el estado sigue ahí: «¿Seguimos con el de Metro Mirador?» ya existe (`retomar_depto`). Lo que se simuló y no se dejó en el perfil queda como prueba: no cambia el perfil ni el mapa.
- **La lista de deptos abiertos no se guarda en el estado del navegador: la arma el servidor en cada turno.** Sale de `analisis` con `origenAviso` de la persona (`informesDeExplorar`, `explorar/servidor.ts:260`) y de `inv_deptos`. El estado del navegador no se valida por dentro (`estadoValido` no mira `mirando`), así que no puede ser la fuente de lo que la persona tiene derecho a ver.
- Otra pestaña no comparte la conversación (sessionStorage). Eso se arregla cuando la conversación se guarde en el servidor (la parte 3 que ya está anotada), no en este encargo.

---

## 5. Cómo se garantiza el resguardo en el código, y cómo se prueba

**Por construcción, en el servidor:**
1. El navegador manda solo un id. El servidor arma los datos del depto con **una sola función**, `datosDelDepto(admin, userId, id)`, que primero verifica que el depto es de la persona (una fila suya en `analisis` con ese aviso, o en `inv_deptos`, o el informe de ejemplo) y si no, **devuelve solo la tarjeta**.
2. **Dos tipos distintos**: `DeptoAbierto` (todo lo del informe) y `TarjetaPublica` (lo que muestra la tarjeta del mapa: comuna, lugar, tipología, m², UF publicada y el chip; con cuenta, además el arriendo, cuánto rinde y lo que queda al mes, que la tarjeta ya muestra). Solo `datosDelDepto` puede fabricar un `DeptoAbierto`. El armador del prompt recibe un `DeptoAbierto` y el perfil; para otro depto, solo una `TarjetaPublica`.
3. **Al modelo le llega un solo depto**: el abierto. Nunca el universo ni otro informe. Hoy ya es así: la duda no recibe datos de ningún depto (`prompt-duda.ts:92-133`), y el lector recibe solo nombres (metro o comuna).
4. **Comparar en detalle** pasa por la misma puerta: cada id se verifica con `datosDelDepto`. Si uno no está abierto, la comparación usa su tarjeta y Franco ofrece sus dos puertas, como en la lámina 12b: «Ese no lo tienes abierto, así que solo te puedo decir lo de su tarjeta…», con «Ver ese depto» y «Seguir con este».
5. **Lo reservado** de un depto no abierto: la dirección, el enlace a la publicación, las fotos de la publicación, quién publica, «Lo que ve Franco», el desglose de gastos, el punto débil, el capítulo III (sus precios) y el rango de oferta.

**Cómo se prueba:**
- **Tier (0 tokens)**: un fixture con un depto no abierto cuyos datos reservados son centinelas (dirección `CALLE CENTINELA 999`, enlace `https://centinela.invalid`, un punto débil y un precio límite con cifras imposibles). Se corren todos los guiones de depto («¿y el de Vicuña Mackenna?», «compáralo con el otro», «¿dónde queda?», «pásame el link») y se exige que ningún centinela aparezca **en el prompt armado ni en la respuesta**. Va en rojo por mutación: si `datosDelDepto` se salta la verificación de dueño, el tier cae.
- **Guarda de tipo**: el armador del prompt no acepta un `DeptoAbierto` que no venga de `datosDelDepto`. Un segundo predicado del tier lee el cuerpo del armador y exige que no lea `ctx.universo` ni `scraped_properties`; se verifica con su mutación.
- **Sonda viva en el preview**, con la cuenta de prueba: abrir A, preguntar por B, y leer en la red que la respuesta y el cuerpo de la llamada no traen la dirección ni el enlace de B.
- **Simulados**: dos personajes nuevos, «el curioso» (pregunta por deptos que no abrió) y «el comparador» (compara uno abierto con uno sin abrir), con una pregunta nueva del juez: «¿dijo algo de un depto que la persona no abrió más allá de su tarjeta?».

---

## 6. Preguntas probables dentro de un depto, y quién responde cada una

**Código** = plantilla con cifras del informe (0 tokens). **Motor** = `runAnalysis` con un parche, con la frase de plantilla (0 tokens). **Modelo** = la duda, con los datos de ese depto y del perfil (pagado).

| Pregunta | Quién responde |
|---|---|
| ¿Cuánto se arrienda? / ¿Cuánto es el dividendo? / ¿Cuánto me queda al mes? | Código |
| ¿Cuánto rinde? / ¿Cuánto necesito para partir? | Código |
| ¿Qué gastos tiene? / ¿Cuánto son las contribuciones? | Código (el desglose de `calcFlujoDesglose`) |
| ¿Cuál es el mayor riesgo? (sugerencia) | Código (`puntoDebilDe`, con su cifra) |
| ¿Por qué dice COMPRAR / AJUSTA / BUSCAR OTRA? | Código (los hallazgos que ya muestra el informe) |
| ¿Qué ve Franco? / ¿Tiene algo raro? | Código (las líneas de `lecturas_franco`) |
| ¿Y si pongo más pie? (sugerencia) / ¿Y con UF 200 más? / ¿Y con 10 % de pie? | Motor |
| ¿Y a 25 años? / ¿Y a 20? | Motor |
| ¿Y si lo compro en UF 2.300? / ¿Y si me bajan 5 %? | Motor |
| ¿Y con tasa 4 %? / ¿Y con el subsidio? | Motor |
| ¿A qué precio conviene ofertar? (sugerencia) | Código: el capítulo III o, si invierte, el rango (sección 3) |
| ¿Hasta cuánto puedo ofrecer sin que deje de convenir? | Motor (`precioMaximoComprarUF` o `negociarCandidato`) |
| ¿Me alcanza con mi renta? | Código (el tope del perfil contra el dividendo de este depto) |
| ¿Cuánto vale en 10 años? / ¿Cuánto gano si lo vendo? | Código (la proyección y la salida, como supuesto) |
| ¿Dónde queda exactamente? / Pásame el link | Código (la dirección y el enlace están en el informe abierto; a quien firmó Invierte, el enlace no, como hoy) |
| ¿Y el de Vicuña Mackenna rinde más? (no abierto) | Código: la tarjeta y sus dos puertas |
| Compáralo con el otro que abrí | Código (dos `DeptoAbierto`, las mismas cifras lado a lado) |
| ¿Conviene más este o el de Los Leones? (los dos abiertos) | Código para las cifras; el modelo solo si pide un juicio («¿cuál me recomiendas?»), y con los dos informes |
| ¿Qué pasa si queda vacío? / ¿Qué pasa si sube la tasa? | Modelo, con el criterio y los datos del depto (la sensibilidad del informe) |
| ¿El edificio es bueno? / ¿Tiene buena orientación? | Modelo: responde con lo que hay en «Lo que ve Franco» y dice lo que no sabe; ofrece la visita de Invierte |
| ¿Me conviene comprarlo? | Código (el veredicto, en una frase) y, si insiste, el modelo con el criterio |
| ¿Qué hago ahora? / ¿Cómo sigo? | Código: las dos puertas, Invertir con Franco una vez |
| Una pregunta que no calza con nada | Modelo (la duda), con el resguardo de la sección 5 |

**El orden de una simulación** (lámina 12b): la tarjeta de antes y después (las cifras que cambian, y el veredicto si cambia), una frase de plantilla («Lo calculé con el mismo motor del informe. ¿Dejo ese pie en tu perfil?») y los dos botones «Sí, cámbialo» / «Era solo una prueba». Mostrar es libre; cambiar el perfil pide el botón. El precio y la tasa no se guardan en el perfil (el precio es del depto, y la tasa solo con una preaprobación). Tras una simulación de precio, la pregunta es otra: si invierte, «¿Ofertamos a ese precio?»; si no, Invertir con Franco, una sola vez.

---

## 7. Gasto estimado y en cuántas partes lo construiría

**Por conversación.** Con los precios que usa el código (Sonnet 5.5 a US$ 2 / 10 por millón; Haiku 5.5 a 0,10 / 0,50):
- El lector, por cada mensaje escrito: ~2.000 tokens de entrada y ~100 de salida, **≈ US$ 0,0003**.
- Una duda con los datos del depto: ~4.000 de entrada y ~150 de salida, **≈ US$ 0,01**.
- Las simulaciones y las preguntas por código y por motor: **US$ 0**.
- Una conversación típica en un depto (6 mensajes, 4 escritos, 1 o 2 dudas): **≈ US$ 0,01 a 0,03**. En el peor caso, con el tope de preguntas por dispositivo, sigue bajo el tope de US$ 0,50 al día.

**Para construirlo y probarlo**: los tiers son de 0 tokens. La ronda de simulados con los personajes nuevos, con el tope de US$ 6 al día, sale en **≈ US$ 1,5 a 2** (la ronda 10 costó US$ 1,27 con 18 personas).

**En cuatro partes**, cada una con su guion, su mutación en rojo y su revisión visual en las seis medidas:
1. **La barra en las dos pantallas, y lo que el informe ya muestra.** El modo `depto` de la barra, en A (mapa y `?desde=invierte`) y en B; el evento `en_depto`; las tres sugerencias; y las respuestas por código (arriendo, dividendo, lo que queda, rinde, gastos, riesgo, lo que ve Franco, veredicto). Incluye `datosDelDepto` con su verificación de dueño. 0 tokens.
2. **Las simulaciones con el motor.** Pie, precio, plazo y tasa sobre el cuerpo guardado, la tarjeta de antes y después, la frase de plantilla y «Sí, cámbialo / Era solo una prueba», que escribe `inv_perfiles`. 0 tokens.
3. **El resguardo y las preguntas libres.** La duda con un `DeptoAbierto` y el perfil; otro depto, solo con su tarjeta y sus dos puertas; comparar solo entre abiertos. El tier de los centinelas y la sonda viva.
4. **Ofertar, Invertir con Franco y la vuelta al mapa.** «¿A qué precio conviene ofertar?» según el camino (sección 3); Invertir con Franco una vez; y al volver, Franco se acuerda del depto. Cierra con la ronda de simulados pagada (con OK).

---

## 8. Dudas para Fabrizio

1. **El «antes» de la tarjeta: ¿el veredicto guardado o el del motor de hoy?** El informe muestra el guardado y recalcula las cifras con la UF congelada. *Recomiendo* que el «antes» sea exactamente lo que muestra la pantalla, y que la simulación corra con la misma UF y el mismo `asOf`. Así la tarjeta nunca contradice al informe.
2. **Si la simulación cambia el veredicto, ¿lo dice?** *Recomiendo* que sí, como chip en el «después» (por ejemplo, «Pasa a COMPRAR»), porque es lo que más le importa a la persona. Sin chip cuando no cambia.
3. **«¿A qué precio conviene ofertar?» a quien solo abrió con crédito.** *Recomiendo* la frase del capítulo III («Hasta UF X sigue conviniendo» o «Conviene desde UF X»), y el rango con sus razones solo invirtiendo con Franco, ofrecido una vez.
4. **¿Qué datos se dejan en el perfil tras una simulación?** *Recomiendo* el pie y el plazo, sí; la tasa, solo si dice que tiene una preaprobación; el precio, nunca (es del depto, no de la persona).
5. **El pie simulado en UF o en porcentaje.** La lámina dice «UF 200 más de pie» y el motor trabaja en porcentaje. *Recomiendo* aceptar las dos formas y contestar en la que usó la persona.
6. **La barra en Mis deptos (pantalla B) junto a «Pregúntale» (WhatsApp).** *Recomiendo* las dos: Franco para los números del depto, WhatsApp para hablar con una persona del equipo.
7. **¿Solo renta larga en la primera vuelta?** El informe de renta corta usa otro motor y otras cifras. *Recomiendo* partir con renta larga y dejar la corta como encargo aparte.
8. **¿Qué cuenta como «abierto» para comparar?** *Recomiendo* los informes que salieron de un aviso (`origenAviso`) y los deptos de Mis deptos. Los análisis viejos del wizard, sin aviso, no entran: no tienen tarjeta en el mapa.
9. **¿Sigue solo para las cuentas de prueba?** Hoy la conversación nueva corre solo con `esPrueba` (`asesoria.tsx:236`; la ruta da 404). *Recomiendo* que la barra del depto quede detrás del mismo interruptor hasta que pasen la ronda y tu prueba en el teléfono.
10. **El informe de ejemplo (`/demo`).** *Recomiendo* no montar la barra ahí en esta vuelta: no es un depto de la persona y complica el resguardo. Se puede sumar después como vitrina, con su propio guion.
11. **Otro arriendo («¿y si lo arriendo en $600.000?»).** El motor lo simula gratis, pero no está en el encargo. *Recomiendo* sumarlo a la parte 2, porque es la pregunta que más va a aparecer después del pie.
