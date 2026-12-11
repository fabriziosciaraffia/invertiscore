# Banco · tanda 7 (11-dic-2026)

Rama `claude/recorrido-p1`. Nada en master. Segunda prueba de Fabrizio en el iPhone: cuatro fallas, y tres puntos más.

Cada caso entró primero en rojo: con el código de antes, 22 casos del banco salen mal (10 graves) y con el de ahora todos pasan. Las
lecturas reales del lector quedaron guardadas (corrida «banco-tanda7», abajo) y cada caso corre con ellas.

## 1 · Las causas, con la lectura real de cada frase

Las frases se reprodujeron sobre **los estados guardados de la conversación del iPhone** (`franco_turnos`, turnos 180, 184, 194 y 196),
con el universo real, y después con el lector real en la corrida pagada.

### Punto 1 · «Compárala con Macul» entraba al modo comparar deptos

- **Lectura real:** ninguna. Era una sugerencia y no pasó por el lector, pero tampoco habría importado: la ruta llama a
  `planComparar` (comparar deptos) **antes** que al lector y a `decidir`. En el banco, con el lector real, «Compara Ñuñoa con Providencia»
  se lee `pregunta` (CZ-01) y «compárala con Providencia» `pide_ver · Providencia` (CZ-03).
- **Causa:** `planComparar` tomaba cualquier «compar…» sin un depto nombrado como «pedir dos deptos», y respondía «Toca el primer depto en
  el mapa.». `decidir` ya sabía comparar dos zonas (`compararZonas`), pero no llegaba a correr.
- **Arreglo** (`comparar-mapa-charla.ts`): con un lugar en la frase y sin hablar de deptos, `planComparar` se hace a un lado y decide
  `decidir`. Comparar deptos queda para cuando la frase habla de deptos («dos deptos», «este», «el de…», «uno»), nombra un depto, o viene
  del botón. «Comparar» a secas, con una zona a la vista y sin depto, pregunta: «¿Qué comparo?», con **Dos deptos** y **Dos comunas**. «Dos
  comunas» ofrece las tres más cercanas a la que mira («¿Con cuál comparo Ñuñoa?»). `clasificar` ahora lee «con» como separador de
  lugares («compara La Florida con Macul»).
- Antes (iPhone): «Toca el primer depto en el mapa.»
- Después (servidor local, cuenta de prueba): «En La Florida te alcanzan 10 de los 168 que convienen; el típico cuesta UF 1.395 y rinde
  7,3 % al año por arriendo, antes de gastos. En Macul te alcanzan 2 de los 91 que convienen. / ¿Cuál de las dos te muestro?», con «Ver
  La Florida» y «Ver Macul».
- **«La conclusión corta que ya existe» no existe en el código.** La comparación de dos zonas es lo de arriba: las dos lado a lado
  (cuántos te alcanzan, de cuántos convienen, el precio típico y lo que rinde) y «¿Cuál de las dos te muestro?». No hay una frase que
  diga cuál conviene más. No la inventé: si la quieres, es una regla nueva y hay que decidir qué la decide.

### Punto 4 · «Muéstrame todos en tobalaba» salía con el lente

- **Lectura real:** `pide_ver · lugar «Tobalaba»` (TE-04). En el banco, «muéstrame todos en Los Leones» se lee igual: `pide_ver · lugar
  «Los Leones»` (TE-01).
- **Causa:** con esa ficha, la ruta va al lugar y deja el lente puesto, porque la regla de «todos» (`VER_TODOS`) pide que la frase sea
  solo «muéstrame todos» (está anclada de principio a fin) y «todos en Tobalaba» no calza. En la 6b lo di por cubierto con «muéstrame
  todos» sin lugar, que sí calzaba: **probé la frase vecina, no la del iPhone.**
- **Arreglo** (`clasificar.ts`): «muéstrame / quiero ver todos (los que convienen) en / de / cerca de / por X», con X un lugar que Franco
  conoce, va a X y apaga el lente. La regla manda sobre el lugar de la ficha.
- Antes (iPhone): Tobalaba con los grises.
- Después (estado 194 real, con todas las fichas): «Te muestro todos los que convienen cerca de Tobalaba, te alcancen o no: 30, y te
  alcanzan 2. Tu perfil sigue guardado.», con «Solo los que me alcanzan».
- De paso: donde no conviene ninguno, ya no dice «te alcancen o no: 0». Muestra lo que hay (TE-04 en el universo del banco).

### Punto 5 (GRAVE) · «Muéstrame los 30» quedó sin respuesta escrita

- **Lectura real:** `pide_ver`, sin lugar y sin pregunta (LN-01 a LN-06; LN-05 se cortó por tiempo).
- **Causa, en dos partes:**
  1. Nada en el código leía «los 30». `clasificar` dejaba la frase como duda abierta; con la ficha `pide_ver`, que no trae pregunta,
     `clasificacionDeFicha` borraba esa duda. `decidir` quedaba sin nada que hacer y salía con `nada: true`: sin texto, sin botones, sin
     acciones. La pantalla dejó los botones del turno anterior («Seguir mirando»).
  2. La red de `decidir` («una pregunta nunca queda sin respuesta escrita») solo corría si la frase **parecía pregunta** (`ES_PREGUNTA`).
     «Muéstrame los 30» es una orden: no calzaba.
- **Por qué no lo cazó el chequeo «toda pregunta termina con una respuesta escrita».** El chequeo existe y es universal (banco,
  «no responde nada»), pero **ningún caso llegaba a ese estado con esa frase**. Los casos parecidos sí respondían algo en el banco: la línea
  de respaldo «Toca el que quieras ver, o pregúntame por cualquiera.». En el iPhone esa misma línea se había dicho el turno anterior, y
  `noRepetir` la sacó por repetida. Lo que quedó fue el silencio. El banco corría cada caso con la conversación recién empezada, así que el
  respaldo nunca estaba repetido y el silencio nunca aparecía.
- **Arreglo:**
  - `clasificar` lee «muéstrame / quiero ver los N», también con N en palabras («los seis»). Si N es la cuenta de los que convienen,
    los muestra todos, en color y con su línea. Si es la de los que le alcanzan, muestra esos. Si es otra cifra, lo dice y ofrece los dos
    grupos («no tengo un grupo de 15»). «Todos esos» y «todos ellos» también cuentan como «todos».
  - La red de `decidir` ahora corre también para una orden escrita que termina sin texto y sin botones: va a la duda, que siempre
    contesta.
  - Cuatro casos nuevos (NR-01 a NR-04) reproducen el mecanismo del iPhone: el respaldo ya dicho el turno anterior y una frase sin nada
    reconocible. Con la red vieja, los cuatro quedan en rojo grave.
- Antes (iPhone): nada escrito, solo «Seguir mirando».
- Después (estado 196 real, con todas las fichas): la misma línea del punto 4.

### Punto 6 · la frase repetida al aceptar la oferta

«Te muestro los 2.» salía de `mostrar` y «Te muestro los dos: toca uno…» de la línea de pocos deptos, una detrás de la otra. Ahora la
segunda manda y la primera se quita. Probando esto apareció otra falla: **aceptar la estación ofrecida donde no te alcanza ninguno decía «Te
muestro los 0.»** (RP-03). Ya no lo dice.

- Antes: «Te muestro los 2. Te muestro los dos: toca uno para verlo, o pregúntame por cualquiera.»
- Después (estado 180 real): «Te muestro los dos: toca uno para verlo, o pregúntame por cualquiera.»

### Punto 7 · el veredicto con el nombre de la pantalla

Tres lugares usaban el valor guardado (COMPRAR, AJUSTA SUPUESTOS, BUSCAR OTRA) en vez del nombre de la pantalla: el «¿por qué dice…?»
del depto (`responder.ts`), «El informe dice…» de las dudas por código (`dudas-codigo.ts`) y lo que recibe el modelo de la duda del depto
(`prompt-duda-depto.ts`). Ahora los tres dicen comprar, ajustar o buscar otro. El banco revisa en todo el chat que ninguna burbuja diga el
valor guardado (`palabra_interna`).

- Antes: «No dice COMPRAR: dice AJUSTA SUPUESTOS.»
- Después: «No dice comprar: dice ajustar.»

## 2 · Puntos 2 y 3 · el aviso de comparar

- **El aviso ya no tapa el cartel** (`explorar.css`). Con el aviso puesto, el cartel baja bajo la franja y se pliega a su título (sin la
  bajada ni el botón). En el teléfono la franja mide 56 px (la ✕ de 44 más el relleno), no los 52 de su `min-height`: el cartel queda a
  80 px, con 12 de aire. Medido: franja de 64 a 120 px y cartel desde 132, a 390 × 844 y a 360 × 740.
- **En el computador, con el panel de Franco abierto, la franja se metía bajo el panel y su ✕ no se veía** (a 1210 × 615, la franja
  llegaba a 865 px y el panel empieza en 794). Esto lo encontró la revisión visual, no la prueba de Fabrizio. Ahora la franja se centra en
  el mapa que queda a la vista: a 1210 × 615 termina en 649 px.
- **El modo comparar se apaga solo** (`asesoria.tsx`, `conversacion.tsx`, `explorar-cliente.tsx`): cualquier pedido escrito o tocado que
  no sea comparar lo apaga. Probado: «compara dos deptos» enciende el aviso; «Muéstrame Macul» lo apaga.
- Lo fija el tier COMPARAR-MAPA: la distancia entre el cartel y la franja, el pliegue, que la franja no quede bajo el panel en seis
  anchos de computador, y el cableado que lo apaga. Cada guarda se verificó en rojo mutando el código.

## 3 · La corrida pagada

Una sola corrida, «banco-tanda7», hecha con el contador (tope de la corrida US$ 2, tope diario 6): `con-gasto.ts --solo-lente`.

- **Gasto: US$ 0,011.**
- 96 lecturas: 92 a tiempo y 4 cortadas por tiempo (LF-37, LN-05, NR-02 y LO-03), donde la ruta sigue con las reglas.
- **96 de 96 casos pasan con la lectura real.**
- Las lecturas reemplazan a las de la 6b en `scripts/eval/banco/situaciones/perfil-lente-lecturas.ts`, ahora con todos los casos nuevos.
  Con ellas, revertir cualquiera de los arreglos deja casos en rojo: comparar zonas (3 graves), «todos en X» (3 graves), «los N» (5), la
  frase repetida (2) y la red (4 graves).

## 4 · Pruebas

- Banco: 91/91, 72/72, 46/46, 45/45, 92/92 y 57/57.
- Tiers en verde: FRANCO-BASE (87 guiones, con el nuevo T7a: «comparar» a secas, «Dos comunas» y «los N» con otra cifra), FRANCO-DEPTO
  (con una guarda nueva de «El informe dice…»), FRANCO-CONVERSA, FRANCO-CELULAR, BANCO y COMPARAR-MAPA.
- 15 mutaciones, todas en rojo. Dos de la primera tanda no cazaban (el veredicto en el «por qué» y la red de `decidir`): se agregaron los
  casos que las ejercen. «Dos deptos» lo contesta la ruta antes de `decidir`, así que FRANCO-BASE lo cuenta como chip de la pantalla (acta
  en el tier).

## 5 · Capturas

En `qa-operador/tanda7/` (cuenta de prueba, servidor local, sin modelo):

- `390x844-02-dos-comunas.png` y `360x740-02-dos-comunas.png`: la comparación de La Florida y Macul en el teléfono.
- `390x844-04-aviso-y-cartel.png` y `360x740-04-aviso-y-cartel.png`: el aviso de comparar arriba y el cartel plegado debajo.
- Las mismas a 1366 × 650, 1280 × 610, 1210 × 615 y 1920 × 1080, con el panel abierto.

## 6 · Lo no verificado

- **El teclado real del celular** no se emula. El iPhone es la prueba que falta.
- **El modelo de la duda del depto con el nombre de la pantalla** («Veredicto del informe, como lo muestra la pantalla: «ajustar»») no
  se probó con el modelo real: la corrida pagada fue la del lector del mapa (`--solo-lente`).
- Las cuatro lecturas cortadas por tiempo (LF-37, LN-05, NR-02 y LO-03) corren con las reglas, como la ruta.
- No hizo falta SQL.
