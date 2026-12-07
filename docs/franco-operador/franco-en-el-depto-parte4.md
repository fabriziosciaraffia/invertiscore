# Franco dentro del depto · parte 4 (07-dic-2026)

Rama `claude/franco-en-el-depto-p1`. Las nueve correcciones de la parte 3 y la parte 4: ofertar, la vuelta al mapa y la propuesta de
usuarios simulados. El tier FRANCO-DEPTO fija todo en §9 (`scripts/eval/golden/franco-depto-p4.ts`); 43 de 43 mutaciones en rojo.

## A · Comparar
- **A1.** Hasta cuatro botones, los más recientes primero, con metro o calle, tipología y precio («Estación Central, metro Ecuador · 1D ·
  UF 1.236»). «¿Con cuál? Estos son los más recientes.» sale una vez; si hay más de cuatro, un quinto botón «Otro» pide «Dime la comuna o
  el precio del otro.». Si la respuesta deja más de cuatro: «De Estación Central, estos son los cuatro más recientes.», sin volver a
  preguntar. Un botón abre la clave que la conversación guardó para él (`deptoCmp.otros`), con la misma verificación de dueño.
- **A2.** El par recién comparado queda en `deptoPar`; «los dos», «entre estos» o «cuál» después de comparar van al par.
- **A3.** La comparación usa el precio de las cifras (el del informe). Si el publicado cambió: «El de Estación Central hoy se publica en
  UF X; las cifras son las del informe, con UF Y.»

## B · Perfil
- **B4.** Tras «Sí, cámbialo»: «Listo, dejé ese plazo en tu perfil.» con el botón «Deshacer» → «Listo, dejé tu perfil como estaba.».
  «Pon mi plazo en 20 años», «deja mi pie como estaba»: «¿Dejo el plazo en 20 años en tu perfil?» con «Sí, cámbialo» / «No, déjalo».
- **B5.** Si el tope se mueve: «Con ese plazo te alcanza hasta UF X, antes UF Y.» No se dice cuando el tope lo limita el pie (no cambia).
- **B6.** El perfil de Fabrizio no se tocó; lo revierte Claude.

## C · La duda
- **C7.** «La decisión es tuya» como máximo una vez y solo si pide que Franco decida (`pideDecidir` + `estado.decisionDicha`). Si insiste,
  la regla positiva: primero lo que más pesa a favor y en contra, con cifras; después de qué depende.
- **C8.** Cuando no sabe, el prompt dice dónde se ve («en la publicación (te dejo el botón «Ver la publicación»)», «en la visita, si
  inviertes conmigo»); el guard rechaza la respuesta que mezcla «no sé» con cifras de relleno. Arreglo de paso: `\b` no corta después de
  vocales con tilde, así que «sé» no calzaba; los regex van con `FIN = (?![a-záéíóúüñ])` dentro de `String.raw`.
- **C9.** El guard rechaza abrir con una negativa.
- **C10.** Primera persona; «esa alza»; «para partir necesitas».

## D11 (reemplazado por la parte 4b)
Ver «Parte 4b · el panel» abajo: el panel ya no reserva todo su ancho en cualquier página.

## G · Parte 4
- **G1.** «¿A qué precio conviene ofertar?» (sugerencia y tema; también «¿a qué precio lo compro?»). Con informe: la frase del capítulo
  III («Hasta UF X sigue conviniendo.», «Conviene desde UF X.», «Ni bajando 10 % llega a convenir.») más «Si quieres ofertar por él, yo
  gestiono la compra.» una vez. En Invierte con Franco: «Te recomiendo UF X, entre UF Y y UF Z: negocia un poco.» con dos razones; firmada:
  «Ya firmaste tu oferta por UF X.»; sin rango: «El rango para ofertar lo armo cuando el depto esté listo para ofertar; lo verás en su
  página.». Sin oferta: «Ese número todavía no lo tengo para este depto. Sí puedo decirte cuánto te queda al mes, qué gastos tiene o cuál es
  su mayor riesgo.»
- **G2.** Al volver al mapa: «¿Seguimos con el de San Miguel?» (más «Lo que simulaste ahí no cambió el mapa.» si simuló), una vez, con
  «Volver a él».
- **G3.** Ronda de cinco personas dentro del depto, corrida en la parte 4b (abajo).
- **G4.** «Eso todavía no puedo responderlo aquí» ya no existe en `src/` (lo barre el tier).

## Parte 4b (correcciones de Fabrizio sobre la pasada en computador; reemplazan A1 y A2 de su mensaje)
- **El panel.** En el computador es del mismo tamaño que la hoja del mapa (`.as-hoja`: 400 px, a 16 px del borde, alto de la ventana menos
  144) y cerrado queda el botón redondo abajo a la derecha (`.fd-fab`, como `.as-fab`). La cabecera sigue de borde a borde: si el panel
  queda sobre contenido, se corre solo el contenido (`.fd-corre`, `correrContenido` en `BarraDepto.tsx`); la cabecera no. En celular no
  cambió nada. Entre 768 y 1499 px, con el panel abierto, el tablero de Mis deptos pasa a una columna (cabeza, mapa a lo ancho si no hay
  fotos, pasos que pueden partirse en dos líneas): al correr el contenido a ~746 px se montaban los pasos y se cortaban las cifras.
- **«¿Con cuál?» (A3).** Las opciones para elegir van todas iguales, de borde, una por línea, sin ninguna destacada (`fd-eleccion`).
- **El rango del arriendo** sale de los comparables (`src/lib/franco-conversa/depto/rango-arriendo.ts`): P10 a P90 de los arriendos
  parecidos con 10 o más; los extremos con 5 a 9; con menos de 5, «No tengo suficientes arriendos de deptos parecidos…» y no se simula.
  Fuera del rango: «Los deptos parecidos de la zona se arriendan entre $X y $Y. El informe estima $Z para este.» y no se simula; dentro, se
  simula. «simulo» ya no se usa para hablar de un límite (lo barre el tier).
- **La salida honesta.** Cuando falta un dato, Franco dice qué sí puede decir con los datos que ese depto tiene de verdad (`loQueSi`): en un
  depto sin informe ni datos, «Sí puedo decirte cuál es su mayor riesgo, en cuánto se arrienda o cuánto rinde.» solo con lo que hay; sin
  «cuánto me queda» si no hay ese número, ni en las sugerencias.
- **C8 con el depto firmado.** «en la visita, que coordino yo» (no «si inviertes conmigo», que ya invirtió).
- **El contador de gasto** reservaba ~US$ 0,053 por llamada (toda la entrada a precio de escritura de caché) cuando desde la segunda
  llamada se gasta ~US$ 0,005: cortó en 3 de 8. Ahora recuerda la caché de la corrida 4 minutos y reserva lo ya escrito a precio de
  lectura (~US$ 0,013 desde la segunda). Las 8 dudas corrieron en US$ 0,0876 de US$ 0,10. Lo fija GASTO-TOPE §5.
- Todo en el tier FRANCO-DEPTO §10 (`franco-depto-p4.ts`), con las mutaciones en rojo.
- **La ronda de simulados dentro del depto** (`scripts/eval/franco-conversa/simulados-depto.ts`): cinco personas (decide-tu, simula,
  compara, oferta, sin-datos), juez Sonnet, US$ 0,2672 de US$ 0,80. Revisé cada marca del juez. Las verdaderas: (1) un mensaje con dos
  preguntas recibe una sola respuesta; (2) «cuál se arrienda más fácil» después de comparar contesta solo este depto; (3) la segunda vez
  que pide decidir abre con «No decido yo» y repite las cifras; (4) la salida «Sí puedo decirte…» ofrece lo que ya dijo; (5) la visita sin
  fecha no dice dónde va a aparecer. Quedan para el visto bueno de Fabrizio. Arreglado: «Rinde 6,6  %» con doble espacio (espacio duro de
  `pctCifra`), con prueba en rojo en §10.5.

## Parte 4b · ronda final (frases, el tope con preaprobación y dos detalles)
Las frases nuevas, exactas (`src/lib/franco-conversa/depto/dudas-codigo.ts`, `DUDA_COPY`, salvo donde se dice otro archivo):
- **A1 «¿Me conviene comprarlo?»** lo responde el código: «El informe dice COMPRAR, con 85 de 100.» y después «A favor pesa X; en contra,
  Y.» (o «Lo que más pesa a favor es X.» / «Lo que más pesa en contra es Y.» si falta uno). No va al modelo, así que no puede abrir
  negando. `ABRE_NEGANDO` caza además «No decido por ti», «No decido yo» y «No decido por usted».
- **«¿Bajarán las tasas?»** (y los arriendos o los precios): «Eso no lo sé: nadie sabe hoy si las tasas van a subir o bajar.» + «Lo que sí
  puedo es simular otra tasa y decirte cuánto cambia lo que te queda al mes.» (sin motor, lo que sí puede decir de ese depto).
- **A2 lo que pesa en contra** dice contra qué se compara (`depto-abierto.ts`): «cuánto sube de valor: en la comuna, 2,9 % al año, bajo el
  3 % que el informe supone para los próximos años» (ejemplo del tier; la cifra es la proyección del propio informe, `refPct`).
- **A3 dos preguntas en un mensaje**: las dos, en orden, cada una con su respuesta; si una no tiene dato, lo dice y responde la otra.
- **A4 después de comparar**: «cuál», «los dos», «ambos» y «cada uno» se refieren al par (`refiereAlPar`, también en la ruta). El dato que
  no existe: «Eso no lo tengo para ninguno de los dos: no sé qué tan rápido se arrienda cada uno.» + «Sí puedo compararte en cuánto se
  arrienda, cuánto rinde o cuánto te queda al mes en cada uno.» El dato de los dos, sin repetir la tarjeta: «Este rinde X al año; el de
  N, Y.», «Con este te quedan X al mes; con el de N, pones Y de tu bolsillo.», etc. Al aclarar sin pedir un dato: «Ya te los puse lado a
  lado. Dime qué quieres comparar: en cuánto se arrienda, cuánto rinde o cuánto te queda al mes.»
- **A5 la segunda vez que pide que Franco decida** (una frase, una cifra como mucho, y de qué depende):
  COMPRAR poniendo plata: «En simple: el arriendo paga casi todo y tú pones $X al mes, así que depende de si puedes poner eso todos los
  meses sin que te apriete.» · COMPRAR con sobra: «En simple: el arriendo paga el crédito y los gastos, así que depende sobre todo de que
  tengas la plata para partir.» · AJUSTA SUPUESTOS: «En simple: con lo que supone el informe los números no cierran solos, así que depende
  de que consigas un mejor precio o pongas más pie.» · BUSCAR OTRA: «En simple: los números de este no te favorecen, así que depende de que
  el precio baje bastante.»
- **A6 «Sí puedo decirte…»** descuenta lo que ya respondió en ese depto (también en la frase fija de la duda: «Para eso no tengo una
  respuesta firme.» + lo que queda). Si ya dijo todo: «Puedes preguntarme otra cosa de este depto, o seguir mirando en el mapa.»
- **A7 la visita sin fecha**, firmado: «La visita la coordino yo: cuando tenga fecha y hora, te aparece en «Lo que sigue», en esta página.»
  (desde el informe: «…, en la página de tu depto.») con el botón «Ver «Lo que sigue»». Sin firmar: «Las visitas las coordino yo cuando
  inviertes conmigo: con la orden firmada, la fecha te aparece en «Lo que sigue» de tu depto.»
- **A8 el riesgo sin nada en contra**: «No veo nada en contra que pese más que el resto.» (antes, «El análisis no marca…»).
- **B el tope con preaprobación**: ver el punto 7 de `merge-franco-en-el-depto.md` (cambia algo fuera del modo lista).
- **C9** la cabeza del depto sin fotos (punto 8 del documento de merge). **C10** la matriz ya no marca en rojo tocar la propuesta, guardar
  ni deshacer en el depto sin informe ni datos: ahí Franco no simula y la celda dice «no aplica».
- Todo en el tier FRANCO-DEPTO §11 (`franco-depto-p4b.ts`): 26 de 26 mutaciones en rojo (una por cada pieza de A1 a A8, B y C9).
- **En vivo, solo A1, A2, A4 y A5** (`qa-depto/p4b/dudas-vivo.ts`, sin commitear), Sonnet con la llave de pruebas por el contador:
  **US$ 0,0629 de US$ 0,10**, 9 preguntas, 3 al modelo. «¿Me conviene comprarlo?», «¿Bajarán las tasas?», la segunda vez que pide decidir,
  «¿Cuál se arrienda más rápido?» y «¿Y cuánto rinde cada uno?» las contesta el código. Al modelo: «Decide tú por mí, ¿lo compro?» (no abre
  negando; dice qué pesa a favor y en contra y de qué depende, en el segundo intento), «¿Qué tiene de malo este depto?» (lo que pones al mes,
  con contra qué: el arriendo no alcanza a cubrir el dividendo más los gastos) y «¿Cuál me recomiendas de los dos?» (las cifras de los dos
  y de qué depende, sin elegir). Un detalle de redacción: «con un punto más de tasa serían −$186.485» (el signo dentro de la frase).

## Lo que no quedó o no se verificó
- Deshacer una tasa que no existía antes la borra de la conversación (vuelve a la del motor).
- «Sí, cámbialo» crea la fila de `inv_perfiles` si no había; «Deshacer» devuelve el valor, pero la fila queda (con los valores por defecto
  de la conversación). Pasó con la cuenta qa-puertac el 07-dic.
- G2 usa un botón que navega.
- Ninguna cuenta de prueba tiene más de diez informes salidos de un aviso: la matriz usa qa-puertac (cinco) y fixtures de once.
- «¿Me conviene comprarlo?» y «¿Van a bajar las tasas?» en vivo terminan en la frase fija tras dos intentos (los controles rechazan lo que
  escribe el modelo): seguro, pero sin respuesta.
- Las filas de Mis deptos por etapa: aplicadas por Claude (bloque A) en qa-puertac; la pausa (bloque B) la aplica Claude después.
