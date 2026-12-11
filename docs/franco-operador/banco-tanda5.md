# Banco de preguntas · tanda 5 (10-dic-2026)

Rama `claude/recorrido-p1`, nada a master. Sin gasto de API: todo corrió en la capa gratis (código y lector simulado).
Cada caso entró primero en rojo (`ad4d53f2`, 18 casos rojos anotados sobre el código de `4f68512d`) y después vinieron los arreglos.

| Commit | Qué |
|---|---|
| `ad4d53f2` | Los casos en rojo |
| `3fbd8f10` | Palos, millones y lucas son pesos |
| `be520541` | El total de gastos sin la cuota del pie; «¿más pie?» con botones |
| `5ebdc9d3` | «Te mostré tres. ¿De cuál te cuento?» no se repite |
| `1ff887f8` | El rótulo «en pesos de hoy» |

Banco al cierre: 301 casos, todos pasan, cero graves, `rojas.json` vacío.

| Situación | Casos | Pasan |
|---|---|---|
| Mapa, a mitad del guion | 91 | 91 |
| Comparación abierta | 72 | 72 |
| La duda | 46 | 46 |
| El mapa con el perfil completo | 43 | 43 |
| Dentro del depto | 49 | 49 |

Tiers: FRANCO-BASE, FRANCO-DEPTO, FRANCO-CONVERSA, FRANCO-CELULAR y BANCO en verde.

---

## Decisión 1 · El total de gastos

El total suma lo que es del depto, incluida la vacancia. El dividendo y la cuota del pie son financiamiento: van aparte y con nombre. Como el informe no tiene una fila de total, Franco dice de qué se compone, de lo que más pesa a lo que menos.

**Antes** (DD-07a): «Aparte del dividendo son $80.901 al mes. Lo que más pesa son los días que queda vacío ($28.500) y las contribuciones ($20.702).» Si había cuota del pie, entraba **dentro** de ese total.

**Ahora, tal como sale:**

- Sin cuota del pie: «Aparte del dividendo, son $80.901 al mes: los días que queda vacío ($28.500), las contribuciones ($20.702), la comisión por arrendarlo ($11.875), el cambio de arrendatario ($11.875), los gastos comunes ($4.500) y la mantención ($3.449).»
- Con cuota del pie (DD-07d, una pantalla nueva del banco con una cuota de $150.000): «Aparte del dividendo y de la cuota del pie ($150.000), son $80.901 al mes: los días que queda vacío ($28.500), …»
- «Lo que te queda al mes» también nombra la cuota del pie cuando la hay: «…el arriendo de $X paga el dividendo de $Y, la cuota del pie de $Z y $T de gastos.»

FRANCO-DEPTO §1 (los gastos) se reescribió con acta: antes exigía «Lo que más pesa…» con las dos filas mayores; ahora exige el total y **cada** fila con su cifra. La identidad del mes resta la cuota del pie por separado. La comprobé en rojo dejando fuera filas: FRANCO-DEPTO falló en las cuatro situaciones y el banco en los cuatro casos de gastos.

## Decisiones 2, 3 y 4 · Sin cambios

- **Administración del arriendo y seguros del crédito:** el cálculo no se tocó, y Franco sigue diciendo que el cálculo no los incluye.
- **El círculo de Franco en el informe de renta corta:** no se construye. Los 12 casos siguen escritos en `CASOS_DEPTO_STR` y la página los lista sin correrlos.

## Decisión 5 · El rótulo

Toca una sola pantalla (el drawer «Tu flujo mensual» del informe de renta larga, `CapitulosInversion.tsx:435`), así que lo cambié directo.

- **Antes:** «Motor Franco · UF 41.016 al 25 sept 2026 · gastos y contribuciones declarados por ti · cada año a sus precios»
- **Ahora:** «Motor Franco · UF 41.016 al 25 sept 2026 · gastos y contribuciones declarados por ti · en pesos de hoy»

Lo revisé en `/demo` con un servidor de desarrollo levantado sobre el worktree (http://localhost:3008/demo, drawer «Tu flujo mensual»):

- **1024 px:** el rótulo ocupa una línea.
- **390 × 844 y 360 × 740:** ocupa dos líneas, sin scroll horizontal (el ancho de la página es igual al de la ventana), y llega hasta 20 px antes del borde.
- **En todas:** usa la fuente Inter y la consola no muestra errores.

## Decisión 6 · «¿Qué pasa con más pie?» sin monto

**Antes:** «Hoy el pie es UF 618. ¿Cuánto pie quieres probar en total?», solo con el campo para escribir.

**Ahora:** «Hoy el pie es UF 618. ¿Lo pruebo con uno de estos o con otro monto que escribas?», con los botones **25 %** y **30 %** y el campo del pie abierto.

- Los botones son los dos escalones siguientes al pie de hoy, en la serie 25, 30, 35, 40 y 50 %. Con el 20 % habitual salen 25 % y 30 %.
- Al tocar «25 %», el motor del informe corre la simulación: «[CON PIE DE 25 %] Pie 20 % → 25 % · Dividendo $494.414 → $463.513 · Al mes −$5.315 → +$25.586 · Para partir $30.828.762 → $37.223.826». Escribir «40 millones» en el campo también simula.

## Del simulado «experto» · Palos, millones y lucas son pesos

Hice un barrido de 36 formas de decir plata, en el paso del pie y en el de la renta.

**Lo que se arregló:**

| La persona dice | Antes | Ahora |
|---|---|---|
| «tengo 80 palos para el pie» | «Tu pie: unas UF 2.015.» | «Tu pie: $80.000.000, unas UF 2.015.» |
| «80M» | no lo entendía (iba al modelo) | «Tu pie: $80.000.000, unas UF 2.015.» |
| «medio palo» (pie) | «Tu pie: unas UF 13.» | «Tu pie: $500.000, unas UF 13.» |
| «1800k» | no lo entendía | «Anoto $1.800.000.» |
| «un palo ochocientos» | «Anoto $1.000.000.» | «Anoto $1.800.000.» |
| «gano dos palos quinientos» | «Anoto $2.000.000.» | «Anoto $2.500.000.» |
| «un palo 200» | «Anoto $1.000.000.» | «Anoto $1.200.000.» |
| «…80 palos para pie y todo, me filtras por eso?» (cuando Franco preguntaba el sueldo) | «Anoto UF 2.015 como pie.» y además repetía la pregunta del sueldo | «Anoto $80.000.000 como pie.», y la respuesta va sola, con «Seguir con las preguntas» |

**Lo que ya estaba bien y quedó igual:** el monto anotado de «80 millones», «80 mill», «80 mm», «80 melones», «$80.000.000», «80.000.000», «un millón», «dos millones», «palo y medio», «1,5 palos», «500 lucas», «2.000 lucas», «2000 uf», «UF 2.000», «4,5 palos», «1.800 lucas» y «800 mil». Ahora el pie dicho en pesos se repite además en pesos.

- Al corregir un pie dicho en pesos, Franco lo dice igual: «Corrijo tu pie: $X, unas UF Y».
- La UF de la simulación del banco es la del depto de muestra. Por eso dice 2.015 donde el simulado dijo 1.927.

**Casos nuevos:** MG-81 a MG-91.

## Del simulado «experto» · «Te mostré tres. ¿De cuál te cuento?»

**Antes:** a «de los 3 cuál tiene mejor cap rate neto… y a cuánto arriendan cada uno», Franco respondió «Te mostré tres. ¿De cuál te cuento?». A «dame los 3 de una vez», repitió lo mismo.

**Ahora:** la pregunta va a la duda, con sus 3 en contexto, en dos casos:

- si la frase pide los tres («los 3», «los tres», «cada uno», «de una vez», «uno x uno», «todos»);
- si Franco ya preguntó «¿De cuál te cuento?» el turno anterior.

La primera vez, ante una pregunta que no dice de cuál, Franco todavía pregunta de cuál. PC-47 y PC-48 cubren los dos turnos del simulado. PC-49 cubre la repetición sola, y lo comprobé en rojo quitando la memoria del turno.

---

## Punto 7 · «¿Qué comuna me recomiendas?» (`c5af9b5e` en rojo, `aae47985` el arreglo)

**Antes:** la pregunta iba al modelo (la duda), con lo que rinde cada comuna en el contexto. Con el perfil completo y tres deptos a la vista, a veces abría la tarjeta del depto propuesto en vez de responder.

**Después:** la responde el código, con la misma mediana que recibía la duda (cap rate bruto de los deptos que convienen, por comuna; `rinde-comunas.ts`). Textos tal como salen en el banco (cifras de muestra):

- A mitad del guion (MG-38), con «Seguir con las preguntas»:
  «Las que más rinden hoy por arriendo son Estación Central (6,8 %), Santiago (6,4 %) y Independencia (6,2 %): la mediana de los deptos que convienen, al año y antes de gastos. Rinden más porque el precio de entrada es más bajo, y el cálculo usa el mismo tiempo vacío para todas las comunas. En todas hay deptos que convienen y otros que no: por eso miro depto por depto.»
- Con el perfil completo (PC-30, PC-31, PC-32, PC-44 y PC-18): la misma primera parte y después
  «Con tu perfil, donde más deptos te alcanzan y convienen es en Las Condes (22), Ñuñoa (15) y Providencia (10).»
  (y si no le alcanza ninguno: «Con tu perfil, hoy no te alcanza ninguno de los que convienen.»)

«Perfil completo» es el guion terminado y con tope; un tope a medias no cuenta. La cuenta usa el criterio del mapa: veredicto Comprar al plazo del tope y precio bajo el tope. Nunca dice «te recomiendo» una comuna. No entra por acá lo que pregunta cuánto subió una comuna (la plusvalía por comuna sigue apagada), «para arrendar rápido» (va a la duda) ni dos comunas nombradas (las compara el comparador).

Mutaciones: sin la llamada, 5 casos rojos; sin la parte del perfil, 5 casos rojos. Banco 301/301, FRANCO-BASE, FRANCO-DEPTO, FRANCO-CONVERSA, FRANCO-CELULAR y BANCO en verde.

**No verificado:** las cifras reales del día (el banco usa cifras de muestra porque su universo tiene solo dos comunas con mediana) y la pantalla del chat con este texto en el navegador. La frase «En todas hay deptos que convienen y otros que no: por eso miro depto por depto.» la agregué yo para el caso sin perfil; si sobra, sale.

## Punto 7 bis · El perfil guardado con tope (`c08bff1b` en rojo, el arreglo después)

**Qué pasó en el preview:** con una cuenta que tiene perfil guardado, «¿Qué comuna me recomiendas?» salió con la versión sin perfil, aunque Franco ya había dicho cuántos le alcanzaban.

**Por qué:** la condición era «guion terminado y con tope». El perfil guardado entra a la conversación una vez (`sembrarDesdeFila`) con experiencia, renta, tipo de renta, pie, edad y deudas, pero sin financiamiento, preaprobación ni dónde busca. Para la conversación faltaban preguntas, así que nunca contaba como terminado. Además, justo después de sembrar el perfil, la conversación todavía no tiene el tope calculado: lo calcula recién cuando la persona da un dato.

**Ahora:** si hay tope, la respuesta lleva la parte del perfil. Vale el tope que ya tiene la conversación o, si no lo tiene, el que sale de lo que sabe (la misma regla de la tarjeta). Ya no importa si las preguntas están terminadas. Sin tope sale la versión de siempre, con «En todas hay deptos que convienen y otros que no: por eso miro depto por depto.».

**Casos (estado nuevo «guardado» del banco, solo con cuenta):**
- PC-50: el perfil guardado recién sembrado, sin el tope calculado todavía.
- PC-51: el mismo perfil, con el tope ya calculado (UF 4.180) y las preguntas sin terminar, como la cuenta del preview.

Los dos salieron en rojo con el código anterior. Ahora responden:
«Las que más rinden hoy por arriendo son Estación Central (6,8 %), Santiago (6,4 %) y Independencia (6,2 %): la mediana de los deptos que convienen, al año y antes de gastos. Rinden más porque el precio de entrada es más bajo, y el cálculo usa el mismo tiempo vacío para todas las comunas. Con tu perfil, donde más deptos te alcanzan y convienen es en Las Condes (22), Ñuñoa (15) y Providencia (10).» (cifras de muestra del banco).

Mutaciones: con la condición vieja, 2 rojos (PC-50 y PC-51); sin calcular el tope cuando falta, 1 rojo (PC-50).

**No verificado:** no lo probé con una cuenta de prueba real en el preview. El estado se reprodujo en el banco con la misma función que usa la ruta (`sembrarDesdeFila`) y una fila de perfil de muestra. A mitad del guion, si la conversación ya tiene tope (MG-38 en los pasos de financiamiento y deudas), ahora también lleva la parte del perfil.

## Lo no verificado

- **El lector real (la capa con gasto) no corrió:** la tanda era sin gasto de API. Las formas de decir plata y «los 3» se probaron con las reglas y con el lector simulado. No sé si el lector real devuelve «80M» o «un palo ochocientos» con el valor correcto.
- **Lo que contesta el modelo** cuando «los 3» va a la duda (el cap rate neto y el arriendo de cada uno) tampoco se vio, por la misma razón. El banco solo comprueba que la pregunta llega a la duda y que no se repite «¿De cuál te cuento?».
- **«80m» pegado:** se lee como 80 millones, salvo que la frase hable de metros, m2, dormitorios, superficie, tamaño o piezas. «un depto de 80m» sin ninguna de esas palabras se leería como plata. No hay caso para eso.
- **El rótulo no tiene guarda automática.** Lo revisé en el navegador, en 1024, 390 y 360. No lo revisé en 1366 × 768, 1280 × 720, 1.210 × 615 ni 1920 × 1080, aunque es una sola línea dentro de un drawer que en 1024 ya cabe.
- **El botón «25 %»** se probó con un script contra el motor del informe, no desde el banco (el banco solo mira texto y botones de la primera respuesta).
- **No hay SQL** en esta tanda.
