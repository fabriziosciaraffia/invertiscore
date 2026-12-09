# Merge de `claude/franco-en-el-depto-p1` a master · preparación (07-dic-2026; al día el 08-dic-2026)

Nada de esto sube a master sin el OK de Fabrizio para estos commits exactos. Este documento dice qué cambia, qué tiene que existir en
producción y cómo se vuelve atrás. El merge sale en **modo lista**: la barra de Franco dentro del depto solo la ven los dispositivos
habilitados en /admin/asesoria (y las cuentas de prueba), igual que el chat del mapa.

## 1. Rebase sobre master
- `origin/master` = **ee317a40** (leído con `git fetch` el 07-dic). La rama está **0 commits atrás** y 25 adelante (más los de este
  cierre): el merge es un avance rápido, sin conflictos. Se repite el `fetch` justo antes del push, por si master avanza.
- Toca 56 archivos (~5.500 líneas): 21 de `src/` fuera de la carpeta del depto, el resto en `src/lib/franco-conversa/depto/`, la barra,
  tiers, guiones y documentos.

## 2. Interruptores y config (leídos de producción el 07-dic, sin escribir nada)

| Clave | Hoy en producción | Qué hace | ¿Hay que tocarla? |
|---|---|---|---|
| `config.asesoria_modo` | `lista` | **El interruptor de la barra**: `barraDeptoVa` exige `acceso.habilitada && acceso.prueba`, el mismo del chat del mapa; la ruta `/api/asesoria/conversar` responde 404 a los demás | No |
| `asesoria_acceso` | 12 dispositivos | Quién ve la barra (y el chat) | No |
| `config.invierte_v2_modo` | `lista` | Quién ve Mis deptos (sección 4, punto 1) | No |
| `franco_preguntas` | existe | La anotación de cada duda del depto (`fila = depto:<clave>`) y el tope de costo por dispositivo | No |
| Variable `ANTHROPIC_API_KEY` | en Production | La duda del depto (Sonnet) y el lector de la simulación | No |
| Variable `ASESORIA_PREVIEW` | solo en Preview | Abre el chat en los previews | **No cargarla en Production** |

**SQL pendiente: ninguno para el merge.** La rama trae una migración, `20261208_franco_conversaciones_y_turnos` (las tablas
`franco_conversaciones` y `franco_turnos`, sus índices únicos por depto y la función `franco_conversaciones_vencer`), que **Claude ya
aplicó en producción el 08-dic-2026** (versión `20261208210545` en `list_migrations`): el archivo va en la rama como registro. Lo demás
que lee ya existía. Las filas de prueba de Mis deptos por etapa (`franco-en-el-depto-parte3-filas-prueba.sql`) son datos de QA en la
cuenta qa-puertac y no condicionan el merge.

**Crons que cambian con el merge** (`vercel.json`): uno **nuevo**, `franco-vencer` (09:15 UTC, todos los días), que borra las
conversaciones cuyo último turno tiene más de 90 días, salvo las revisadas o marcadas como prueba; y `invierte-vigilar` suma las
revisiones de informes comprados que quedaron para el día siguiente por el tope de 20 al día (`completarPendientes`). Los dos corren
**fuera del modo lista**: el primero no borra nada hasta que una conversación cumpla 90 días (la más antigua es del 08-dic-2026).

## 3. Todo detrás del modo lista
- La barra se dibuja en dos lugares, y en los dos detrás de `barraDeptoVa(user.id)`: el informe de renta larga (`informe-ltr.tsx`, solo
  al dueño, fuera del demo) y la página de Mis deptos (`/invierte/depto/[avisoId]`, salvo en un depto que no avanzó).
- Sin sesión, `barraDeptoVa` devuelve `false`. Si la lectura del acceso falla, también.
- La ruta responde 404 a quien no está en la lista, así que tampoco se puede llamar a mano.
- Lo del mapa que cambia (la vuelta al depto, «¿Seguimos con el de …?») vive en la conversación, que también está detrás del modo lista.

## 4. Lo que cambia fuera de la barra
1. **Mis deptos usa la corrida del informe** (`115d9dd1`; `informe-del-depto-servidor.ts`). Cuando la persona tiene un informe de renta
   larga de ese aviso, la página del depto y la base de Invierte toman el arriendo, lo que rinde y lo que queda al mes de la corrida de
   ese informe (la misma UF congelada, la misma mediana y la misma fecha con que lo dibuja `/analisis/[id]`), para que las dos pantallas
   digan lo mismo. El precio publicado no cambia. Sin informe, queda lo de siempre. **Esto NO depende del interruptor de la asesoría:**
   lo ve todo el que entra a Mis deptos, que hoy está en lista (`invierte_v2_modo = lista`). Solo lee; si la lectura falla, la ficha
   queda como antes. Para eso `resultadosDelInforme` devuelve además la mediana y la fecha con que recalculó (sin cambiar lo demás).
2. **La franja del informe** («Ver mi depto», «Invierte con Franco») no cambia en código. Lo que cambió es que el panel cerrado ya no la
   tapa: en el computador queda el botón redondo abajo a la derecha, del tamaño del del mapa, y en celular la barra de siempre, que deja
   su alto reservado al final de la página.
3. **La página que se corre con el panel** (`.fd-corre`, `barra-depto.css`). Con el panel abierto en el computador, si el panel queda
   sobre el contenido, el contenido se corre a la izquierda lo justo (`correrContenido`); la cabecera sigue de borde a borde. Entre 768 y
   1499 px, el tablero de Mis deptos pasa a una columna mientras el panel está abierto. Todo con la clase `fd-panel-abierto` en `body`,
   que solo pone la barra (o sea, detrás del modo lista).
4. **Las guardas de FRANCO-BASE** (`e4b9a24d`): el tier de la conversación del mapa admite que `contestarDuda` reciba las reglas y los
   controles del depto, sin soltar los del mapa. `turno-duda.ts` acepta `reglas`, `controles` y `sinRespuesta` opcionales; sin ellos se
   comporta igual que en master.
5. **La base de la conversación** (`base/estado.ts`, `decidir.ts`, `conversar.ts`, `plantillas.ts`, `perfil-guardado.ts`, `tope.ts`):
   campos nuevos del estado (el depto simulado, el par comparado, la vuelta al depto, `decisionDicha`), los mensajes de simulación y de
   comparación, y la vuelta al depto en el mapa. Todo detrás del modo lista, porque solo los habilitados conversan.
6. **El contador de gasto** (`scripts/eval/gasto/gasto.mjs`): reserva la caché ya escrita de la corrida a precio de lectura. Es tooling
   de las pruebas; no corre en producción.
7. **⚠ EL TOPE CON PREAPROBACIÓN (ronda final de la parte 4b) CAMBIA ALGO FUERA DEL MODO LISTA.** No depende de la asesoría ni de la
   barra: lo ve todo el que tenga una preaprobación vigente, en Invierte (hoy en lista) y en Mi perfil.
   - **Qué estaba mal:** con una preaprobación y un pie escrito, `hastaCuanto` (`src/lib/invierte-v2/perfil.ts`) tomaba el «Sí, tengo
     el pie» como «el pie alcanza para lo que el banco aprobó» y devolvía monto ÷ 0,8, sin mirar cuánto pie había. Con UF 5.000
     aprobadas y UF 796 de pie daba **UF 6.250**, cuando el pie solo alcanza para **UF 3.330** (796 ÷ 23,88 %, el pie más los gastos).
   - **Qué cambia:** con pie escrito, el tope es el menor entre lo que alcanza el pie y lo que alcanza el crédito aprobado más el pie
     ((pie + monto) ÷ 1,0388). «Sí» **sin** pie escrito (la pregunta de Invierte «¿Tienes ese pie?» → «Sí») sigue siendo monto ÷ 0,8.
     `topeConAprobada` (`puente-perfil.ts`) redondea hacia abajo a la decena, igual que el mapa.
   - **Dónde se ve:** la base de Invierte (`capacidadBase`, ya leía la aprobada), **Mi perfil** (`mi-perfil-servidor.ts`, que ahora lee la
     preaprobación vigente y calcula en vivo en vez de mostrar el `tope_uf` guardado) y el resultado de Invierte al aprobar el documento
     (`hastaCuanto`). El chat y el mapa ya daban 3.330 en el caso de Fabrizio.
   - **A quién le cambia el número (leído en producción el 07-dic, solo lectura):** de todos los perfiles, **uno solo** tiene una
     preaprobación vigente, y es de una cuenta de prueba (`d8c34e34-…`, `prueba = true`): 6.250 → 3.330. **Cero perfiles de personas
     reales cambian.** No se escribe nada en la base: el `tope_uf` guardado de esa cuenta sigue en 6.250 hasta su próximo guardado, y
     Mi perfil y la base ya no lo leen cuando hay una aprobada vigente.
   - **Límite conocido:** el mapa (`capacidad(chips)`) y el chat cuentan con la renta, no con el monto aprobado. Coinciden con la base y
     Mi perfil cuando lo que limita es el pie (el caso de Fabrizio). Si lo que limitara fuera el crédito aprobado, podrían diferir.
   - Lo fijan FRANCO-DEPTO §11.9, INVIERTE-V2-E2 (la aprobada con «si» y pie escrito) y PUENTE-PERFIL 1.2 (el redondeo a la decena).
8. **La cabeza de la página del depto sin fotos** (`invierte-v2.css` y `barra-depto.css`). Una foto que todavía busca una imagen que
   cargue queda escondida (`data-buscando`) pero seguía contando como foto: la grilla guardaba su columna de 300 px y, a 1920, la
   información quedaba en 300 px con seis cifras cortadas. Las reglas «sin fotos» cuentan ahora solo las fotos visibles. Toca también el
   depto elegido del resultado de Invierte (`.iv2-res-nuevo .iv2-res-elegido`). **No depende del modo lista de la asesoría**: lo ve
   todo el que entra a Mis deptos o al resultado de Invierte (hoy en lista). Lo fija FRANCO-DEPTO §11.10.
9. **Las frases de la ronda final** (A1-A8): `dudas-codigo.ts` (nuevo), `responder.ts`, `comparar.ts`, `depto-abierto.ts`,
   `prompt-duda-depto.ts` y la ruta de la conversación. Todo detrás del modo lista. El estado de la conversación suma tres campos
   opcionales (`deptoPar.tarjeta`, `temasDichos`, `decidirPedido`), validados en `conversar.ts`; un estado guardado sin ellos sigue
   siendo válido.

10. **⚠ LAS COMPRAS SIN ENLACE (08-dic-2026, textos aprobados por Fabrizio) CAMBIAN ALGO FUERA DEL MODO LISTA.** No dependen de la
    asesoría: las ve todo el que compra un informe desde el mapa, el semanal o la guía.
    - **Qué cambia:** `COMPRAS_SIN_ENLACE = true` (`publicacion-portada.ts`). Un informe comprado desde un aviso, de renta larga **y de
      renta corta**, sale sin «Ver la publicación» y trae en su lugar las fotos y «Lo que Franco notó en el depto» (la revisión de la
      compra, `revisarAlComprar`, por el carril de Invierte, con su tope de 60 por hora y 20 al día; nunca el cupo de 30 del mapa).
    - **Los textos** que prometían el enlace dicen ahora lo que trae el informe: la línea del pop-up de analizar (`aviso-analizar.ts`, y la
      de renta corta en sus dos casos), la hoja de registro del mapa (`abierto.ts`), el rótulo de la sección (`lectura-franco.ts` ›
      `rotuloDepto`; el resultado de Invierte conserva «Lo que ve Franco») y la línea de `wizard-v4.css`, que ya no se corta con puntos.
    - **El «no da»** (pop-up, semanal y la selección en casa) dice la calle o el sector y el metro (`donde-aviso-servidor.ts`, solo lectura
      de `scraped_properties` y del metro cercano) en vez del enlace a la publicación.
    - **Los informes antiguos conservan su enlace**: la marca `sinEnlace` va solo en lo que se compra desde ahora (`origenAviso`), y
      `sinEnlaceDelInforme` lee esa marca, no la fecha. Verificado con dos informes antiguos de la cuenta de QA (siguen con «Ver la
      publicación»).
    - **Renta corta con fotos y revisión** (`informe-str.tsx`, `results-client.tsx`): como renta larga, solo al dueño del informe, fuera
      del demo. La instrucción de la revisión es la misma de renta larga (ver «Lo no verificado» en el reporte).
    - Lo fija FRANCO-DEPTO §21 (p6).
11. **Una conversación por depto** (`memoria-servidor.ts`, `conversacion/route.ts`, `recuerdo.ts`, `abrio.ts`): cada depto guarda su
    hilo aparte del mapa (antes era uno solo por persona). Usa los índices únicos `franco_conv_depto_cuenta` y `franco_conv_depto_disp`,
    que ya existen en producción; **no hay SQL nuevo**. Dos turnos seguidos ya no se pierden: `guardarTurno` reintenta ante el choque de
    número (23505) y relee el último. Una conversación que escribe una cuenta de prueba queda con `es_prueba = true`. Detrás del modo lista.
12. **«Elegir otro en el mapa» y la vuelta** (`asesoria.tsx`, `explorar-cliente.tsx`, `conversar/route.ts`, `datos-servidor.ts`): la hoja
    del mapa dice «Elige uno para compararlo con el de X», con «Volver al de X»; «Comparar con el de X» vuelve al depto con la comparación
    al final. Un depto que no es Comprar (Ajustar, No conviene) se compara con lo que dice su tarjeta del mapa: la evaluación de la noche
    a pie 20 % y 30 años (`pinFueraDelUniverso`, solo lectura). En el teléfono, con la tarjeta de un pin abierta, la barra de la asesoría
    se aparta. Detrás del modo lista.
13. **La foto del informe** (`invierte-v2.css` › `.fr-informe-fotos`): en el computador, 450 × 300 (antes llegaba a 640 px de ancho y
    las flechas quedaban fuera de la foto). Solo se ve en los informes con fotos (punto 10).
14. **La pasada de Claude sobre a1815666 (09-dic-2026).** Detrás del modo lista: ir al mapa y pedir parecidos por código (sin el modelo),
    los parecidos sin repetir (`parecidosVistos` en el estado, validado en `conversar.ts`), el botón del mapa en lo que escribe el modelo
    (`conBotonDelMapa`), el mapa eligiendo centrado en el depto con su pin «Tu depto» y el filtro de sus dormitorios (no toca la dirección
    ni los filtros guardados), «Volver al de X» fijo en la cabecera de la hoja, lo que se escribe mientras elige lo contesta el depto de
    origen (antes el guion del mapa, que pedía el líquido a quien ya tenía perfil), y el nombre del depto con la calle o el metro.
    **⚠ Fuera del modo lista** (lo ve todo el que usa el mapa o compra):
    - **El mapa en renta corta** dice el estado de renta corta: los informes salen de `semanal_str_analisis` (`informesStrDeExplorar`,
      solo lectura, se suma a `cuentaPortal`). Antes, un depto comprado en renta larga salía con «Ya lo tienes» también en renta corta.
    - **«Rinde X % al año»** en vez de «Cap rate bruto» en la tarjeta del mapa, su panel de filtros, «¿Cómo se calcula?», la hoja de
      registro, Mi perfil, la comparación de guardados del dashboard y los parecidos de Invierte. El informe conserva el término de mercado.
    - **Textos aprobados**: «No sabemos la antigüedad; Franco supuso 25 años.» (todo informe salido de un aviso sin año), «Ver todo lo que
      Franco notó» (Invierte), «Ubicación aproximada», «Cambios del depto» y «Según quien lo vende» (la página del depto en Invierte) y el
      preencabezado del correo de cambios, que ahora repite el asunto (o «Cambiaron N deptos que elegiste.»).
    - **El visor de fotos**: en el computador, las flechas y el contador van sobre la foto (el marco toma su ancho, también vertical).
    - Lo fija FRANCO-DEPTO §22 (p7), con una mutación en rojo por punto.
15. **Compras de prueba verificadas (09-dic-2026, hechas por Claude con la cuenta de Fabrizio y su autorización):** renta larga
    **ac67a922** (San Miguel, Ajustar) y renta corta **58cc1c26** (Santiago, Comprar). Las dos con `sinEnlace`, sin url, con fotos y la
    revisión, sin enlace externo en la página, y la revisión se reusó sin costo.
16. **Sin «abierto» ni «tarjeta» (09-dic-2026, Fabrizio: «"no lo tienes abierto" no se entiende»).** De un depto sin informe Franco
    dice «todavía no tienes el informe», y lo que muestra de él es «lo que se ve en el mapa»; la instrucción del modelo del depto lo dice
    y ya no titula sus bloques «ABIERTO». **Tres de esos textos son de la conversación del mapa, que ya está en master, y cambian fuera
    del modo lista:** «Tócalo para verlo» (antes «Toca su tarjeta para verlo»), «Toca Ver este depto para verlo» (antes «…para abrirlo»)
    y la nota «1 crédito · lo compras al verlo» (antes «se compra al abrir»); más una línea de la instrucción de la duda del mapa. Lo fija
    el §23 del tier FRANCO-DEPTO.
    De paso, la revisión en el preview encontró que, eligiendo en el mapa, tocar un parecido del carrusel lo contestaba el guion del mapa
    («Para decirte cuáles te alcanzan…»): ahora el toque, como lo escrito, va al depto de origen (detrás del modo lista; §22 · 4).

## 5. Cómo se vuelve atrás
De lo más rápido a lo más lento:
1. **Sacar la barra sin deploy**: `config.asesoria_modo = 'apagada'` desde /admin/asesoria (tarda como mucho 60 s). Desaparecen la barra
   y el chat del mapa para los 12 dispositivos. **No deshace los puntos 1, 7 y 8 de la sección 4** (Mis deptos con la corrida del
   informe, el tope con preaprobación y la cabeza sin fotos): esos dependen de Invierte y de Mi perfil, no de la asesoría.
   **Tampoco deshace el punto 10** (las compras sin enlace): para eso, `COMPRAS_SIN_ENLACE = false` en `publicacion-portada.ts` (un
   commit y su deploy). Lo ya comprado sin enlace queda sin enlace; las compras siguientes vuelven a traerlo.
2. **Volver al deployment anterior en Vercel** (promover el de **ee317a40**): instantáneo, no toca git, y deshace también la sección 4.
3. **Revertir en git**: un `git revert` del rango en una rama, con su push a master avisado antes.
La rama no escribe en la base salvo el perfil de la conversación (`inv_perfiles`, ya en master) cuando la persona dice «Sí, cámbialo»:
esas filas son válidas aunque se vuelva atrás.

## 6. Los commits, en orden (de `origin/master` = ee317a40 hacia arriba)
```
19c47f9d feat(franco-depto): datosDelDepto verifica el dueño y Franco responde del depto por código, sin el modelo
d53e3cb5 feat(franco-depto): la barra de Franco en el informe y en Mis deptos, la misma conversación del mapa
7566a4d3 test(franco-depto): tier FRANCO-DEPTO en el QUICK (guiones, centinela de dueño, cifras contra la pantalla, cero modelo) y su acta
62286f43 fix(franco-depto): la barra no separa sinPortal de la publicación en el informe, y el script de diagnóstico queda fuera del repo
fb81261a feat(franco-depto): simular con el motor del informe (pie, precio, plazo, tasa, subsidio, arriendo) y las correcciones de la parte 1
ae69e405 feat(franco-depto): la tarjeta de la simulación (lámina 12b), el campo guiado de monto y la barra que cabe sobre el aviso de cookies
d188d683 test(franco-depto): §7 simular con el motor (guiones por tipo y por caso raro, cifras contra la pantalla y el motor directo, el perfil a salvo) y el acta de la parte 2
ca465feb fix(franco-depto): el lector de la simulación declarado en RETIRO-IA, el anexo §7 sin sufijo de tier propio y el ejemplo del plazo a 20 años
f4a577ec fix(franco-depto 2b): ninguna negativa sin salida, arriendo en monto y en %, pie desde 10 %, casos raros sin botón absurdo, puntaje fuera de la tarjeta y palabras simples
da902dbb fix(franco-depto 2b): el panel en el computador empieza debajo del header
1314212c docs(franco-depto 2b): acta de la parte 2b y el panel bajo el header en la revisión visual fija
115d9dd1 fix(invierte-v2): Mis deptos y la base usan las cifras de la corrida del informe del mismo aviso
135c2bc2 feat(franco-depto): parte 3 — la duda libre con resguardo, otro depto solo con su tarjeta y comparar entre abiertos
d60eebc6 docs(franco-depto): acta de la parte 3 y el SQL de las filas de prueba de Mis deptos por etapa (lo aplica Fabrizio)
0d2f4fc7 docs(claude-md): revisión visual fija — ninguna tarjeta cortada con la barra plegada
e4b9a24d test(franco-base): las guardas de la duda admiten la del depto (sus reglas y controles) sin soltar las del mapa
6e582638 feat(franco-depto): parte 4 — comparar con botones y el par, Deshacer y el perfil con palabras, la duda sin muletillas, ofertar y la vuelta al mapa
8a7486e7 test(franco-depto): tier de la parte 4 (§9: comparar, perfil, duda, ofertar, vuelta, panel) y guardas de las partes 2 y 3 al día
7d88bbc0 docs(franco-depto): SQL de las filas de prueba corregido (depto 074f3973 con informe, nota del trigger)
ec7964aa docs(franco-depto): acta de la parte 4 (frases exactas, lo que no quedó y lo que no se verificó)
612db81e fix(franco-depto): el panel del computador del tamaño de la hoja del mapa, la cabecera de borde a borde y «¿Con cuál?» sin opción destacada
90a405ea feat(franco-depto): el rango del arriendo que se simula sale de los comparables del informe
95588507 fix(franco-depto): sin un dato, Franco dice lo que sí puede decir de ese depto; la visita del depto firmado la coordina él
ba372273 fix(gasto): el contador reserva la caché ya escrita de la corrida a precio de lectura (4 minutos)
0ac74c13 test(franco-depto): §10 de la parte 4b (panel, opciones, rango del arriendo, salida honesta) y guardas al día
```
Y los del cierre de la parte 4b, encima de esos:
```
00ba2824 fix(franco-depto): «Rinde X %» sin doble espacio cuando la cifra de Mis deptos trae un espacio duro
e84b3e83 test(franco-depto): usuarios simulados dentro del depto (adaptador sobre el camino de la ruta) y el acta de la parte 4b
cad19981 docs(franco-depto): preparación del merge (qué cambia fuera de la barra, interruptores, cómo se vuelve atrás y los commits)
f328544d fix(franco-depto): el adaptador de simulados pasa a datosDelDepto el cliente de service role ligado a su constructor (CONFIG-PUBLICA §6)
0f1a676e docs(franco-depto): la lista de commits del merge con los del cierre de la parte 4b
```
Y los de la ronda final de la parte 4b (frases A1-A8, el tope con preaprobación, C9 y C10):
```
26d8b883 fix(invierte-v2): el tope con preaprobación mira el pie y el monto a la vez, y Mi perfil lo calcula con la aprobada vigente
1b66a815 fix(invierte-v2): la cabeza del depto sin fotos no corta cifras cuando la foto todavía busca una imagen
7427da57 feat(franco-depto): ronda final de frases — conviene por el veredicto, dos preguntas, el par después de comparar, decidir en simple, sin repetir lo dicho, la visita y el riesgo en primera persona
981ec648 test(franco-depto): §11 de la ronda final (A1-A8, el tope con preaprobación y la cabeza sin fotos) y guardas de las partes 3 y 4 al día
5b57cb36 docs(franco-depto): acta de la ronda final y el documento de merge (el tope con preaprobación cambia algo fuera del modo lista)
14170519 docs(franco-depto): la lista de commits del merge con los de la ronda final
186152cb fix(franco-depto): en la duda, un monto negativo va en palabras («pondrías $186.485 al mes»), nunca con el signo metido en la frase
```
Y los del rediseño del 08-dic-2026 (A-H, F, las dos puertas):
```
1d13652b docs(franco-depto): la lista de commits del merge con el control de los montos negativos
dc8cd00e feat(franco-depto): el círculo con su frase, la hoja del mapa y la bienvenida con etiquetas (rediseño A y B)
d9b09228 fix(franco-depto): la revisión visual de A y B — al recargar, las sugerencias de la bienvenida; la tipología en Mis deptos; una sola bienvenida
843643f7 feat(franco-en-el-depto): C · las respuestas del archivo aprobado: el dato y qué significa, la razón en la misma frase, el riesgo por caso
79663d87 feat(franco-en-el-depto): D · la situación es la fuente del paso
69c9dc69 feat(franco-depto): comparar con carrusel — tres parecidos del mapa, «Elegir otro en el mapa» con la vuelta al depto, y el de afuera solo con su tarjeta (rediseño E)
5e95d9fb fix(franco-depto): revisión visual de E — «Compáralo con parecidos» trae los del mapa, saludo al pasar de un depto a otro, la hoja no se corre por dentro
f6d4e0fa feat(franco-depto): el informe comprado muestra las fotos y «Lo que ve Franco», con la revisión al comprar y su tope del día, y Franco no nombra la fuente (rediseño G)
b35c73f1 feat(franco-depto): H · sin enlace a la publicación; «¿Dónde queda?» con la calle o el sector y el metro
78083cba docs(franco-depto): la matriz por situación con E, G y H
0e9deff7 fix(franco-depto): el QUICK en verde tras el rediseño — nombres del veredicto sin literales, lecturas acotadas y guardas con su acta
5363c6fe fix(franco-depto): el riesgo del depto caro con la frase exacta del 78 %
6373a965 feat(franco-depto): dos puertas al comparar con un depto sin abrir (lámina 13e)
6d598579 feat(franco-depto): F · Franco recuerda entre visitas
ae3da45d feat(gasto): la reserva de una llamada con fotos usa la entrada contada por la API
dc852e70 test(franco-depto): §17 (F) y §18 (las dos puertas), y las actas del 78 % y de `listo`
f310a6de docs(franco-depto): fase 0 de F, G y H con lo decidido y la tabla del enlace; la matriz con «vuelve otro día»
3c171a3e fix(franco-depto): gates en verde — conversar declarada como llamadora del interruptor de Invierte y el tipo del conteo exacto del contador
```
Y los de la pasada de Claude, la vuelta del mapa y las compras sin enlace (08-dic-2026, segunda tanda):
```
aaf77c19 feat(franco-depto): la pasada de Claude, «Franco te lleva y te trae» y las compras sin enlace (textos aprobados)
bfa601a4 test(franco-depto): §19-§21 de la pasada de Claude, la vuelta del mapa y las compras sin enlace, y guardas al día con su acta
99e234a2 docs(franco-depto): la matriz de la vuelta y el documento de merge al día (compras sin enlace, migración ya aplicada, crons)
fc96d3c1 fix(compras): el semanal sin el import de PUBLICACION_PORTADA que quedó sin uso al sacar el enlace (lint del build)
(este)   docs(franco-depto): la lista de commits del merge con el arreglo del lint
```
Y los de la pasada de Claude sobre a1815666 (09-dic-2026, tercera tanda; sección 4, puntos 14 y 15):
```
3fdd0e33 feat(textos): los textos aprobados de la pasada de Claude, «Rinde X % al año» en vez de «Cap rate bruto» y el visor con flechas sobre la foto
5b464b0a feat(explorar): los informes de renta corta de la cuenta, para que el mapa en renta corta diga su propio estado
fa0fbfb9 feat(franco-depto): la pasada de Claude sobre a1815666 — el mapa y los parecidos por código, el mapa eligiendo centrado con «Tu depto», la vuelta fija y el nombre por calle o metro
8740c5a5 test(franco-depto): §22 de la pasada de Claude sobre a1815666 (una mutación en rojo por punto) y las guardas al día con su acta
fd010c82 docs(franco-depto): la matriz de «ir al mapa y pedir parecidos» y el documento de merge al día (compras verificadas)
ea010028 test(golden): el QUICK en verde tras la pasada sobre a1815666 — las compras sin enlace aparte en PUBLICACION-PORTADA y nueve guardas al día con su acta
d22a5528 docs(franco-depto): la lista de commits del merge con el arreglo del QUICK
1d67709c fix(franco-depto): sin «abierto» ni «tarjeta» — «todavía no tienes el informe» y «lo que se ve en el mapa» (§23 y su documento)
(este)   fix(franco-depto): eligiendo en el mapa, tocar un parecido lo contesta el depto de origen, no el guion del mapa
```
**Ojo: el último cambia tres textos de la conversación del mapa, que ya está en master** (sección 4, punto 16).
**Ojo: `3fdd0e33` y `5b464b0a` cambian cosas fuera del modo lista** (sección 4, punto 14: textos, «Rinde», el visor y el mapa en renta corta).

**Ojo: `26d8b883` y `1b66a815` cambian cosas fuera del modo lista de la asesoría** (sección 4, puntos 7 y 8).
**Ojo: `aaf77c19` cambia algo fuera del modo lista** (sección 4, punto 10: las compras sin enlace), **`6d598579` trae la migración ya aplicada y el cron `franco-vencer`**, y **`f6d4e0fa` suma trabajo al cron `invierte-vigilar`** (sección 2).
La corrección de esta lista va en un último commit de documentación, el que queda en la punta de la rama.

**Ojo: `0d2f4fc7` cambia CLAUDE.md** (la revisión visual fija con la barra plegada). Va en la lista para que Fabrizio lo vea antes del
merge, como pide la regla de master.

## 7. Antes del push a master
Los gates del cierre en un árbol limpio sobre la punta: `tsc`, `next lint` entero, `typecheck:scripts`, `npm run build`, el QUICK
completo (deja la marca del candado) y `gate:invierte-b4` (la rama toca `src/lib/invierte-v2`). Después del push, el deploy de
producción hasta READY y el QUICK sobre master.
