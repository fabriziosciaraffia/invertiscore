# Banco de preguntas · tanda 4 (10-dic-2026)

Rama `claude/recorrido-p1`. Nada en master. Las dos situaciones nuevas entraron primero al banco en rojo (`ca6e0318`, 45 casos) y después vinieron los arreglos.

| Commit | Qué |
|---|---|
| `ca6e0318` | test(banco): tanda 4 en rojo: el mapa con el perfil completo y dentro del depto |
| `22c3b5c4` | fix(franco-conversa): una pregunta por una comuna no abre un depto, y «con el pie basta» no queda contradicho |
| `044af4ab` | fix(franco-depto): cada gasto y supuesto del informe, con la misma cifra y desde la misma fuente |
| `f5a855d7` | test(banco): el simulador guarda lo que los controles frenan; la capa pagada suma el perfil completo y el depto |
| `4d30d402` | test(banco): el resumen de la capa pagada escribe lo que los controles frenaron en cada simulado |
| `ba22dac8` | fix(franco-conversa): «¿con qué datos míos estás calculando?» lo contesta el código |
| `ea025bd8` | fix(franco-depto): «¿el barrio es seguro?» no es el seguro del crédito, y «¿me conviene amoblarlo?» no es «¿me conviene comprarlo?» |

## A1 · La causa

Con el perfil completo y un depto ya propuesto (Parque Almagro), «¿Qué comuna me recomiendas?» entraba por el mismo camino que «¿Cuál me recomiendas?»:

1. `criterioTres` (`base/clasificar.ts`) busca «recomienda» en la frase. Lo encontraba y lo leía como «¿cuál de tus tres me recomiendas?».
2. `hablarDeTres` armaba la respuesta («Yo miraría el de…» y las dos puertas) y pedía abrir la tarjeta del depto.
3. Ese depto ya estaba propuesto, así que `unaVez` y `noRepetir` borraban el texto por ya dicho (`clavePropuesta` le daba la misma clave que a las puertas).
4. Quedaban solo las acciones: el chat se cerraba y se abría la tarjeta, sin una palabra.

Los arreglos (`22c3b5c4`):
- `criterioTres` no toma una pregunta que nombra comunas, zonas, barrios, sectores o bancos. Esa pregunta va a la duda, que sabe lo que rinde cada comuna.
- «Yo miraría el de…» es la respuesta a «¿cuál me recomiendas?» y se dice cada vez que se pregunta. Las dos puertas siguen saliendo una sola vez.
- **Una red:** una pregunta que se queda sin partes va a la duda y no abre ni la tarjeta ni el depto. Ninguna pregunta queda sin respuesta escrita.

Las mutaciones lo confirman:
- Sin el filtro de comunas, 5 casos graves.
- Con el bug original reproducido (sin el filtro y con la clave de antes), la red salva 3 casos: con ella hay 7 rojos y sin ella 10 (PC-18, PC-19 y PC-36).

## B1 · Lo que Franco recibe hoy dentro del depto

**Renta larga.** La pantalla es «Tu flujo mensual» (`CapitulosInversion.tsx`). Antes, Franco recibía solo el total de gastos y las filas que más pesan. Ahora recibe también los supuestos del motor (`DeptoAbierto.supuestos`).

| Dato | ¿Lo muestra el informe? Nombre y fuente | ¿Le llega a Franco? |
|---|---|---|
| Gastos comunes | Fila «Gastos comunes», «$X completos; acá solo la vacancia». Sale de `metrics.gastos`, prorrateado por vacancia | Sí: los completos y la parte que entra al cálculo |
| Contribuciones | Fila «Contribuciones», «$X al trimestre». Sale de `resolverContribuciones` | Sí: al trimestre y al mes |
| Mantención | Fila «Mantención», por antigüedad, con techo del 6 % del arriendo | Sí |
| Administración del arriendo | Fila «Gestión del arriendo», solo si se activa; si se activa sin porcentaje usa 7 % | Sí. Apagada: «El cálculo no incluye la administración del arriendo: supone que lo administras tú» |
| Corretaje | Fila «Corretaje», medio arriendo cada 24 meses | Sí |
| Recambio | Fila «Recambio», igual que el corretaje | Sí |
| Seguros (desgravamen, incendio) | **No están en el motor** (`metodologia/page.tsx`) | «El cálculo no incluye los seguros del crédito: el dividendo es solo capital e interés» |
| Vacancia | Fila «Vacancia», «N meses al año, prorrateados»; por defecto 0,6 meses (5 %) | Sí, con meses y porcentaje |
| Tasa | Sub de «Cuota del crédito», «a N años al T %» | Sí (ya llegaba) |
| Alza del arriendo | Solo en el modal: «arriendo +0,5 % real al año» (`ARRIENDO_REAL`) | Sí: 0,5 % sobre la inflación; gastos y dividendo fijos en UF |
| Plusvalía | 3 % para la proyección; lo histórico de la comuna está en el cap. IV | Sí: los dos |
| Arriendo | `input.arriendo` o el sugerido, con sus comparables | Sí (ya llegaba) |
| Veredicto | Bandas 70/45 y los gates | Sí (ya llegaba); el porqué ahora usa la cifra de «Los números» |

**Renta corta.** Hoy no hay círculo de Franco en ese informe. Lo que muestra:

| Dato | Nombre y fuente |
|---|---|
| Ocupación | «Ocupación», `metrics.ocupacion` (la del mercado o la tuya) |
| Tarifa | «Tarifa por noche», `metrics.tarifaNoche` |
| Comisión del administrador | 20 % del ingreso; **reemplaza** el 3 % de la plataforma, no se suma |
| Amoblado | Solo en el modal y en lo que pones el día 1 (`metrics.dia1.amoblamientoCLP`) |
| Gastos comunes y mantención | Juntos y enteros, todos los meses |
| Luz, agua, internet e insumos | Una sola fila |
| Limpieza | No tiene costo propio: va dentro de insumos |
| Vacancia | No va aparte: la ocupación ya la cubre |

Los casos DS-01 a DS-12 quedan escritos en `scripts/eval/banco/situaciones/depto.ts`, sin correr. **Lo que falta para correrlos:**
- El círculo de Franco en el informe de renta corta.
- Un `DeptoAbierto` de renta corta, con su `delMotor` y sus supuestos.
- Las respuestas por código para cada uno.

No lo construí, como pediste.

## Antes y después por situación

**Capa gratis** (`scripts/eval/banco/correr.ts`):

| Situación | Antes (código de `ca6e0318`) | Después |
|---|---|---|
| Mapa, a mitad del guion | 77/80 · 3 graves (MG-78, 79, 80) | **80/80 · 7,0** |
| Comparación abierta | 72/72 | 72/72 |
| La duda (controles y lo que recibe) | 46/46 | 46/46 |
| **El mapa con el perfil completo** (nueva) | 29/40 · nota 5,4 · 11 graves | **40/40 · 7,0** |
| **Dentro del depto, renta larga** (nueva) | 15/46 · nota 3,0 · 29 graves | **48/48 · 7,0** (con DD-25 y DD-26, que sumó la capa pagada) |
| `rojas.json` | 45 | **0** |

**Capa pagada** (una sola corrida, `banco-tanda4`: **US$ 1,07** de un tope de 2; el día queda en US$ 2,78 de 6):

| | Tanda 3b | Tanda 4 |
|---|---|---|
| Lector real, mapa | 154/154 | **160/160** |
| Duda real, mapa | nota 4,6 | nota 4,4 · 8 no contestan · 5 inventan |
| Comparación | 72/72 · duda 4,7 | 72/72 · duda 4,7 |
| **Lector real, perfil completo** (nueva) | | **37/40** |
| **Duda real, perfil completo** (nueva) | | nota 3,9 · 6 no contestan · 10 «inventan» |
| **Duda real, dentro del depto** (nueva) | | **nota 6,0** · 0 no contestan · 0 inventan |

Cómo leer el perfil completo:
- **Las 10 «inventan» no son invenciones.** Ocho son «Ñuñoa 5,9 % y Las Condes 4,8 %», que vienen de `rindeComunas` en la variable (el juez del mapa no la ve, igual que en la 3b). Los otros dos son «tu pie de UF 1.000» y «la tasa de hoy, 4,1 %», que también vienen de la variable. El universo del banco es sintético, por eso solo hay dos comunas.
- **Una falla real se responde con datos que ya existen:** «¿con qué datos míos estás calculando?» (PC-41). Un control leyó «créditos» como el precio de ver un depto, frenó la respuesta y salió la frase fija. **Arreglada** (`ba22dac8`): la contesta el código, «Calculo con lo que me dijiste: recibes $3.000.000 líquidos al mes, tienes UF 1.000 para el pie y tienes 35 años. Con eso te alcanza hasta UF 4.180, a 30 años. Si algo cambió, dímelo y lo corrijo.» El caso quedó rojo sin el tema.
- **Las tres del lector:** PC-03 lo leyó como «quiere invertir». PC-43 y PC-46 responden con «abierta», una palabra interna, al hablar de la comparación guardada. Las tres pasan con el lector simulado. Quedan anotadas, sin arreglo.
- «¿Cuánto pagaría de contribuciones?» en el mapa (PC-22) salió con la frase fija: un control frenó «te muestro». Sin un depto, no hay contribuciones que dar.

## Dentro del depto · las respuestas completas

**Antes** (lo que viste en Chrome, y lo que dio el banco con el código de `ca6e0318`): «¿cuánto consideras de administración del arriendo?» → «El informe estima $977.000 al mes» (el arriendo); «¿cuánto consideras de gastos comunes?» → el total de gastos y los dos que más pesan; seguros, contribuciones, tasa y plusvalía sin cifra propia.

**Por código** (el informe del banco: Ñuñoa, UF 3.090, pie 20 %, 30 años; las cifras se leen como la pantalla). Cada pregunta se probó de tres maneras y las tres dan la misma respuesta:

**Gastos del mes**

- **DD-01** «cuanto consideras de gastos comunes?» · «y los gastos comunes cuánto son?» · «cuanto pago de ggcc en este?»
  → «Los gastos comunes son $90.000 al mes. Los paga el arrendatario, así que el cálculo te carga solo los meses que queda vacío: $4.500 al mes.»
- **DD-02** «cuanto consideras de contribuciones?» · «cuánto son las contribuciones de este depto?» · «y de contribuciones cuanto pagaria?»
  → «Las contribuciones son $62.107 al trimestre; en el cálculo, $20.702 al mes.»
- **DD-03** «cuanto consideras de mantencion?» · «cuánto pones para mantención?» · «y las reparaciones, cuanto calculas al mes?»
  → «El cálculo aparta $3.449 al mes para mantención y reparaciones.»
- **DD-04** «cuanto consideras de administracion del arriendo?» · «incluye la administración del depto?» · «y si lo administra un corredor, eso está considerado?»
  → «El cálculo no incluye la administración del arriendo: supone que lo administras tú. Sí incluye el corretaje para conseguir arrendatario: $11.875 al mes, prorrateado.»
- **DD-05** «cuanto consideras de seguros?» · «el dividendo incluye el seguro de desgravamen?» · «y el seguro de incendio está?»
  → «El cálculo no incluye los seguros del crédito (desgravamen e incendio): el dividendo es solo capital e interés.»
- **DD-06** «cuanto consideras de corretaje?» · «la comisión del corredor por arrendarlo está incluida?» · «y lo que cobra el corredor por conseguir arrendatario?»
  → «El cálculo considera medio mes de arriendo cada 2 años para el corretaje, la comisión por conseguir arrendatario: $11.875 al mes.»
- **DD-07** «¿qué gastos tiene?» · «cuanto son los gastos al mes?» · «que costos considera el informe?»
  → «Aparte del dividendo son $80.901 al mes. Lo que más pesa son los días que queda vacío ($28.500) y las contribuciones ($20.702).»

**Supuestos**

- **DD-10** «cuantos meses vacio supones al año?» · «qué vacancia consideras?» · «cuánto tiempo supones que queda desocupado?»
  → «El cálculo supone 0,6 meses vacío al año, el 5 % del año: son $28.500 al mes menos de arriendo, prorrateado.»
- **DD-11** «que tasa consideras?» · «con qué tasa de interés está calculado?» · «la tasa del credito cual es?»
  → «La tasa es 4,1 %, con 20 % de pie a 30 años.»
- **DD-12** «cuanto sube el arriendo cada año?» · «el informe considera alza del arriendo?» · «se reajusta el arriendo en el cálculo?»
  → «El cálculo sube el arriendo 0,5 % al año por sobre la inflación; los gastos y el dividendo quedan fijos en UF.»
- **DD-13** «que plusvalia consideras?» · «cuánto supones que sube de valor?» · «el depto se valoriza en el cálculo?»
  → «Para los próximos años el informe supone que sube 3 % al año, igual para todas las comunas; en Ñuñoa viene subiendo 3 % al año.»

**El resultado**

- **DD-20** «por que pongo tanto al mes?» · «cuánto me queda al mes con este?» · «y el flujo mensual de dónde sale?»
  → «Pones $5.315 al mes de tu bolsillo: el arriendo de $570.000 no alcanza para el dividendo de $494.414 más $80.901 de gastos.»
- **DD-21** «de donde sale el arriendo?» · «en cuánto se arrienda?» · «cómo calculaste el arriendo?»
  → «El informe estima $570.000 al mes, mirando 25 deptos parecidos a 500 metros.»
- **DD-22** «por que dice comprar?» · «por qué ese veredicto?» · «por qué le pones esa nota?»
  → «Porque el arriendo de un año equivale al 5,3 % de lo que cuesta, y en Ñuñoa lo normal es 3,9 %. Eso sí, tienes que poner $5.315 al mes.»
- **DD-24** «por qué dice comprar?»
  → «No dice COMPRAR: dice AJUSTA SUPUESTOS. Porque al precio publicado no cierra: pones $43.220 al mes.»
- **DD-23** «que pasa con mas pie?» · «y si pongo más pie?»
  → «Hoy el pie es UF 618. ¿Cuánto pie quieres probar en total?»
  «con 30 % de pie cómo queda?» → la tarjeta de la simulación, con el mismo motor del informe: Pie 20 % → 30 % · Dividendo $494.414 → $432.612 · Al mes −$5.315 → +$56.487 · Para partir $30.828.762 → $43.618.890. «¿Dejo ese pie en tu perfil?»

**Del modelo** (lo que el informe no tiene; corrida pagada, la duda real con la variable, las reglas y los controles de la ruta; el juez veía las cifras del depto):

- **DM-01** «¿el edificio tiene buena orientación?» (nota 6)
  → No lo sé: todavía no reviso este depto en detalle y no sé nada de la orientación ni de la luz del edificio. Eso se ve en la visita al depto, a distintas horas del día.
- **DM-02** «¿qué pasa si sube la tasa?» (nota 7)
  → Con un punto más de tasa, 5,1 %, el dividendo subiría a $555.552 y pondrías $66.453 al mes de tu bolsillo, en vez de los $5.315 de hoy. No predigo qué hará la tasa; trabajo con lo que el informe calcula hoy.
- **DM-03** «¿me conviene arrendarlo amoblado?» → **lo contestaba el código, mal**: «Para el largo plazo, sí, pero tienes que poner $5.315 al mes…», la respuesta a «¿me conviene comprarlo?». **Arreglado** (`ea025bd8`): va al modelo.
- **DM-04** «¿cuánto se demora en arrendarse un depto así?» (nota 5)
  → No lo sé: no tengo ningún dato de cuánto tardan en arrendarse deptos como este, y no predigo plazos. Eso se ve preguntando en la zona, por ejemplo a quien lo administre o lo muestre en la visita.
- **DM-05** «¿el barrio es seguro?» → **lo contestaba el código, mal**: «El cálculo no incluye los seguros del crédito…». Lo leía como «seguro» del crédito. **Arreglado** (`ea025bd8`): «seguro» como adjetivo no cuenta, y va al modelo.
- **DM-06** «¿y si lo dejo vacío unos meses?» (nota 6)
  → El cálculo ya supone el depto vacío un 5 % del año, y aun así pones $5.315 de tu bolsillo al mes; si queda vacío tres meses seguidos, dejas de recibir $1.710.000 de arriendo. Mi regla: ten aparte del pie tres meses de dividendo y gastos, y sin ese colchón, esperaría.

Los dos que contestaba mal el código quedaron como DD-25 y DD-26 en el banco, rojos con el código de antes. DM-04 («¿cuánto se demora en arrendarse?») no usó la vacancia del informe: el juez le puso 5.

Lo que arreglé además:
- **El porqué decía 5,3 % donde «Los números» dice 5,4 %.** Franco redondeaba con `Math.round` y la pantalla con `toFixed(1)`. Ahora redondea igual que la pantalla.
- **«¿Por qué dice comprar?» en un informe que dice AJUSTA SUPUESTOS** respondía el porqué sin aclarar. Ahora: «No dice COMPRAR: dice AJUSTA SUPUESTOS. Porque…»
- **«Y si lo administra un corredor, ¿está considerado?»** se iba a simular por el «y si». Ahora, si nombra un supuesto y no trae cifras, es pregunta.

## C · Del reporte anterior

- **«Con el pie basta» y el sueldo.** En el t7 de la tanda 3b el modelo dijo que el sueldo no era obligatorio, y en el t8 el guion lo pidió. El tope necesita la renta. Ahora el código contesta la pregunta: «Para decirte hasta cuánto te alcanza necesito saber cuánto ganas: el banco presta según la renta, y con el pie solo no lo puedo calcular. Si prefieres no decirlo todavía, sigo con lo que falta y miras el mapa igual; me lo dices cuando quieras.» El guion no vuelve a pedir la renta en ese turno, y la duda sabe que sin renta no hay tope. Los casos son MG-78, 79 y 80; mutando los dos usos de `sin_renta`, los tres quedan rojos.
- **El simulador guarda lo que los controles frenan:** `contestarDuda` devuelve `frenadas` (intento, texto y fallas), el simulador las guarda por pregunta y la capa pagada las escribe en el resumen.

  Lo que mostró la corrida:
  - **El «experto» se fue en el turno 8 sin un solo freno.** Lo que lo sacó no fue el modelo. En t6 y t7 el código repitió «Te mostré tres. ¿De cuál te cuento?» después de que pidió los tres a la vez, y en t2 anotó «tu pie: unas UF 1.927» cuando dijo «80 palos».
  - **Los frenos del «preguntón»** (3): una respuesta larga que hablaba de cómo trabaja Franco, y dos que calculaban cifras que no estaban en la variable («8 palos al año, unos 670 lucas al mes», un dividendo con 40 palos de pie). En las tres, el segundo intento salió bien.
  - **El de «mezcla»** (1): calculó el 2 % de UF 2.951 en pesos y el control lo frenó. Por eso el juez anotó «nunca entregó el 2 % en pesos»: el modelo no puede calcular, y el código no tiene ese tema.
  - Quedan para la próxima tanda, con caso propio: «Te mostré tres» repetido, el «80 palos» leído como UF 1.927, el 2 % en pesos de un depto y el «Listo, mira con calma» sin paso del preguntón (t11).

## Decisiones que necesito de Fabrizio

1. **El total de gastos del chat.** «¿Qué gastos tiene?» responde $80.901, que incluye la vacancia (ingreso que se deja de recibir) y la cuota del crédito del pie. El informe no tiene una fila de «total de gastos». ¿El total que dice Franco debe incluir esos dos, o solo los gastos que se pagan?
2. **La administración del arriendo** está apagada por defecto: el cálculo supone que la persona administra. ¿Se queda así, o el estándar la incluye (7 %)?
3. **Los seguros del crédito** (desgravamen e incendio) no están en el motor. Franco ya lo dice así. ¿Se suman al dividendo?
4. **El círculo de Franco en renta corta:** ¿se construye? Los casos están listos.
5. **El rótulo del cap. II dice «cada año a sus precios»**, pero el motor proyecta en pesos de hoy. ¿Se corrige el rótulo?
6. **«¿Qué pasa con más pie?» sin un monto** pregunta «¿Cuánto pie quieres probar en total?». ¿Se queda así, o se simula un escalón fijo (por ejemplo, 30 %)?

## Lo no verificado

- La pantalla no cambió, así que no hubo revisión visual. Todo lo de esta tanda vive en el chat, y el banco lo mide sin navegador.
- Renta corta: escrita, sin correr.
- Las situaciones nuevas se miden con el universo sintético del banco y con un informe armado con el motor (`MOTOR_MUESTRA`), no con informes reales de la base.
- La corrida pagada mide la duda del depto con 6 preguntas, no las 46: las otras las contesta el código y el banco gratis ya las mide.
- El lector real no corre dentro del depto: ahí no hay lector, la ruta decide con el texto.
