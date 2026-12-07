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

## D11
En el computador el panel reserva su ancho (`body.fd-panel-abierto { padding-right: 428px }`) y la página se reacomoda a la izquierda:
ningún botón queda debajo. Medido a 1366×650, 1280×610, 1210×615 y 1920×1080, sin scroll horizontal.

## G · Parte 4
- **G1.** «¿A qué precio conviene ofertar?» (sugerencia y tema; también «¿a qué precio lo compro?»). Con informe: la frase del capítulo
  III («Hasta UF X sigue conviniendo.», «Conviene desde UF X.», «Ni bajando 10 % llega a convenir.») más «Si quieres ofertar por él, yo
  gestiono la compra.» una vez. En Invierte con Franco: «Te recomiendo UF X, entre UF Y y UF Z: negocia un poco.» con dos razones; firmada:
  «Ya firmaste tu oferta por UF X.»; sin rango: «El rango para ofertar lo armo cuando el depto esté listo para ofertar; lo verás en su
  página.». Sin oferta: «Ese número todavía no lo tengo para este depto. Sí puedo decirte cuánto te queda al mes, qué gastos tiene o cuál es
  su mayor riesgo.»
- **G2.** Al volver al mapa: «¿Seguimos con el de San Miguel?» (más «Lo que simulaste ahí no cambió el mapa.» si simuló), una vez, con
  «Volver a él».
- **G3.** Propuesta de ronda en el reporte; no se corrió.
- **G4.** «Eso todavía no puedo responderlo aquí» ya no existe en `src/` (lo barre el tier).

## Lo que no quedó o no se verificó
- Deshacer una tasa que no existía antes la borra de la conversación (vuelve a la del motor).
- «Sí, cámbialo» crea la fila de `inv_perfiles` si no había; «Deshacer» devuelve el valor, pero la fila queda (con los valores por defecto
  de la conversación). Pasó con la cuenta qa-puertac el 07-dic.
- G2 usa un botón que navega; D11 reacomoda la página en vez de superponerse.
- Ninguna cuenta de prueba tiene más de diez informes salidos de un aviso: la matriz usa qa-puertac (cinco) y fixtures de once.
- En vivo, solo 3 de 8 dudas (corte del contador de gasto, US$ 0,05 de US$ 0,10); C8, C9, C10 y la regla nueva de decidir no se vieron con
  el modelo.
- Las filas de Mis deptos por etapa siguen sin aplicar (SQL `franco-en-el-depto-parte3-filas-prueba.sql`).
