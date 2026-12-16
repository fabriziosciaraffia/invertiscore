# Regla de Comprar — tanda 7 (15-dic-2026): el informe, el cobro, el pop-up y Franco en el depto

Lugares 12 y 13 de `regla-comprar-diseno.md` §D y §E, láminas 20 (Comprar) y 20a (Ajustar), más los ajustes a y b de la tanda 6.
**Con el interruptor en prueba y el candado puesto** (`ENCENDIDA_PARA_TODOS = false`): solo las cuentas de prueba ven algo distinto.
**No hace falta SQL**: se leyó el catálogo. `results.regla` vive dentro del jsonb `results`, y las columnas de la noche que se leen
(`nivel_activo`, `nivel_sin_margen`, `rebaja_comprar_pct`, `rebaja_sobre_15`, `activo_version`, `g_empate`, `g_pesimista`, `activo_*`,
`tir_*`) ya existen en `avisos_evaluados`. Lo mismo `activo_caps_celda` y `sii_freno_comuna`.

## Ajustes de la tanda 6

- **a · El inmediato**: el verbo concuerda con el primer número. Las combinaciones son:
  - «Apareció 1 que te conviene»
  - «Apareció 1 que te conviene y 1 para negociar»
  - «Apareció 1 que te conviene y 3 para negociar»
  - «Aparecieron 2 que te convienen y 1 para negociar»
  - «Apareció 1 para negociar»
  - «Aparecieron 3 para negociar»

  Está en `correos.ts › asuntoInmediatoRegla`.
- **b · La franja con Ajustar**: cuando la lista trae un Ajustar de la regla, la franja dice «Hoy convienen N deptos en Gran Santiago.», con N = solo los Comprar de la noche. Está en:
  - `puerta-correos.ts › lineaConvienen(n, total, conAjustar)` y `traeAjustar`;
  - el semanal, el del día y el inmediato;
  - el dashboard y «Estás dentro».

## El informe con la regla

- **Al crearlo** (`api/lo-que-sigue/guia/analizar`), solo con la regla encendida para la persona, se guarda `results.regla`. Esto lo hace `regla-comprar/informe-servidor.ts › reglaParaInforme`.
  - Si el precio y el arriendo son los de la noche y la versión del cálculo es la de hoy, se usa el nivel de la noche.
  - Si cambiaron, se recalcula con los insumos de la noche (la tasa, la UF, la celda, el freno y el radio que leyó el cron).
  - El motor no se toca: el informe es `{ ...runAnalysis(...), regla }`.
- **Al abrirlo**, la regla se lee de la fila GUARDADA, no del resultado recalculado. Además, solo se muestra si el interruptor sigue encendido para el dueño.
  - **Los informes de antes**, que no tienen `results.regla`, abren como hoy y no se recalculan.
  - **Los del asistente**, que no tienen aviso, siguen con el motor.
- **La portada** (`PortadaInforme` + `informe.ts › portadaRegla`) tiene este orden:
  - la línea «Ñuñoa · Renta larga · F-48210»;
  - el chip «✓ COMPRAR» en azul, «− AJUSTAR» en ciruela o «✕ NO CONVIENE»;
  - el titular, la cifra grande y «Compra/Negocia/No lo compres. Esto es lo que pesa:»;
  - tres filas, con ↑ en azul y ↓ en ciruela, y la cifra a la derecha;
  - la segunda capa, «Con tu crédito: pie 20 % a 30 años», con «Ganancia de tu plata (TIR)» y «Franco Score N de 100».

  No hay rojo, los montos van a miles y todo usa Inter, salvo el titular, que lleva la fuente de la portada. Con la regla:
  - no se dibuja la recomendación del motor;
  - no se dibujan los hallazgos;
  - no se dibuja la cifra suelta ni las cuotas de la portada del motor.

### Textos

| Caso | Titular | Cifra grande | Subtítulo |
|---|---|---|---|
| Comprar | Conviene: deja ganancia aunque el depto suba poco de valor. | $78.000 que pones al mes (o «que te sobran») | Compra. Esto es lo que pesa: |
| Ajustar | Conviene si lo consigues en UF 2.760. | 8 % menos que el precio publicado | Negocia. Esto es lo que pesa: |
| Por poco | Conviene por poco: si el arriendo sale algo más bajo, deja de convenir. Con holgura, conviene desde UF X. | — | — |
| **No conviene (propuesta)** | No conviene: para dejar ganancia tendría que subir más de lo esperable. | lo que pones al mes (o te sobran) | No lo compres. Esto es lo que pesa: |

Filas de No conviene (propuesta, mismo molde): «Al precio publicado, la ganancia queda corta si el depto sube 0,8 % al año.» ↓ · «Para convenir tendría que subir 3,3 % al año.» (o «Ni con 15 % menos llega a convenir.») ↓ · el arriendo contra la cuota.

**El subtítulo de No conviene cambió.** La propuesta anterior era «Busca otro. Esto es lo que pesa:». Pero «Busca otro» es la etiqueta vieja del veredicto, y el tier ETIQUETA la prohíbe fuera de la fuente única. Por eso quedó «No lo compres.», sin rojo, en el mismo molde.

Un Ajustar que necesita **más de 15 %** de rebaja se muestra como No conviene, sin precio objetivo.

**La primera fila** usa lo esperable de la comuna: 1 % más el freno de su comuna, no 1 % fijo.

### Cuando cambió un dato

| Situación | Texto |
|---|---|
| La persona cambió el arriendo | «Con el arriendo que pusiste, conviene desde UF X.» |
| La persona cambió el precio | «Con UF X, conviene.» |
| Aviso antes de cobrar | «Cambió desde que lo viste: ahora conviene desde UF X.» |

En ninguno de estos textos el nivel aparece como verbo.

## El cobro y el pop-up

- **El cobro** (diseño §E) compara nivel con nivel.
  - Lo mostrado es el nivel. Sale del correo o de la guía, si tienen la marca «activo», o si no del de la noche (`mostrado-servidor.ts › mostradoDeNivel`).
  - Lo de hoy es el nivel calculado con el mismo cuerpo del informe.
  - Nunca se compara una regla contra la otra (`deOtraRegla`).
  - Lo mostrado sigue saliendo del servidor.
- **El pop-up** con la regla:
  - el chip no lleva puntaje y va seguido de «conviene / conviene desde UF X / no conviene»;
  - desaparece «Con pie 10 % cambia a…»;
  - al cambiar el pie o el plazo solo se recalcula «Con pie 10 % a 30 años, pones $45.000 al mes.» (o «te sobran»);
  - «Analizar» no se bloquea esperando un veredicto, porque el veredicto no cambia.

## Franco en el depto y «Lo que ve Franco»

- Con un informe que tiene la regla, Franco dice «El informe dice que conviene / conviene desde UF X / no conviene.».
- **El puntaje lo da solo si la persona pregunta por su crédito o por el puntaje**: «Con tu crédito, pie 20 % a 30 años, el Franco Score es 71 de 100.».
- El prompt de las dudas lleva las dos líneas.
- Se agregaron seis casos al banco: `CASOS_DEPTO_REGLA`, RD-01 a RD-06.
- **«Lo que ve Franco»** lee el nivel solo con la regla encendida para todos (`reglaEnLosMensajes`). Con el candado puesto no cambia nada, y `VERSION_LECTURA` no se movió: no se rehace ninguna lectura y no hay corrida pagada. Cuando se encienda, el nivel entra en las lecturas nuevas.

## Lo que todavía sale del motor en un informe con la regla

El capítulo «A qué precio cerrar» y la línea «Así no cierra al precio pedido», bajo «Las cifras», todavía salen del motor (se ve en `t7-ajustar`). Se reporta, no se tocó: es interior del informe y no estaba en las láminas.

## La versión del cálculo

**Los niveles que están hoy en la base son de otra versión del cálculo.** El informe usa el nivel de la noche solo cuando `activo_version` es la de hoy (`activo-2026-12-15`). Mientras la noche no corra con esta versión, todo informe recalcula su nivel con los insumos de la noche. El resultado es el mismo cálculo, solo que en vivo.

## Medición: ¿el nivel en vivo sirve para un informe del asistente?

Las dos cuentas de QA (qa-puertac y qa-invierte) tienen **10 informes, todos hechos desde un aviso y ninguno del asistente**. Ocho de ellos tienen cálculo de la noche. Para medir, cada uno se calculó como si fuera del asistente: desde el cuerpo del informe, con `insumosDeCuerpo` (solo lectura). Se comparó contra el nivel que le da el camino del aviso.

| Cuerpo del informe | Mismo nivel que el aviso | g de empate |
|---|---|---|
| **con la coordenada del depto** (hay radio) | **8 de 8** | igual en 5; en 3, a menos de 0,1 punto |
| **sin coordenada** (el asistente sin dirección) | 8 de 8 en el nivel crudo, pero **3 de 8 pasan de Ajustar a No conviene** al mostrarse | se aleja hasta 3,1 puntos |

**Con la coordenada, el nivel en vivo es comparable.** Sin ella, el valor del medio pierde el radio y queda con «menor: precio». El nivel se vuelve más exigente y la rebaja sube de 15 %. Si algún día el asistente usa la regla, necesita la coordenada del depto (la dirección). Mientras tanto se queda con el motor, como se decidió.

Para el contexto: el motor dio COMPRAR en los 8, y la regla da Comprar en 4 y Ajustar en 4.

## El Golden con el interruptor encendido

Corre en el tier REGLA-GOLDEN (`scripts/eval/golden/regla-golden-catch-test.ts`), en el QUICK. Cuesta 0 tokens y lee la celda, el freno y el radio.

| Caso | Motor | Con la regla |
|---|---|---|
| GS-1 | COMPRAR 87 | Comprar |
| GS-2 | COMPRAR 70 | **Comprar** (fijado: la regla no castiga el flujo) |
| GS-3 | AJUSTA 63 | No conviene (Ajustar con más de 15 %) |
| GS-4 | BUSCAR 35 | No conviene |
| GS-5 | AJUSTA 61 | No conviene (Ajustar con más de 15 %) |
| GS-6 | BUSCAR 27 | No conviene |
| GS-7 | BUSCAR 31 | No conviene |
| GS-PC1 | BUSCAR 44 | No conviene (sin el margen, Ajustar) |
| GS-PC2 | COMPRAR 78 | Comprar |
| GS-PJ | AJUSTA 70 | No conviene (Ajustar con más de 15 %) |

**El diseño esperaba GS-3 en Comprar y GS-PC1 en «Ajustar, más de 15 %».** Esa tabla es anterior al margen de 10 % en el arriendo (tanda 6), y medía con la tasa y los insumos de ese día. Medido hoy, eso no se cumple. Por eso el tier fija **la regla y no esos dos niveles**:
- el motor queda intacto, byte a byte;
- el veredicto del informe es el nivel visible;
- el chip y la segunda capa con el Franco Score son los del motor;
- el g pesimista lleva el freno de su comuna;
- el nivel sale del g de empate;
- GS-2 sigue en Comprar poniendo plata al mes.

### Acta del 16-dic-2026: GS-3 y GS-PC1 quedan fijados

Fabrizio aceptó GS-3 y GS-PC1 como No conviene con el margen (revisado por Claude contra la base). La tabla del diseño era anterior al margen. **REGLA-GOLDEN los fija así** (punto 5 del tier, `ESPERADO_REGLA`); si cualquiera de los dos no se calcula, el tier también sale en rojo.

| Caso | Esperaba el diseño | Valor esperado nuevo | g de empate (sin margen) | Esperable / normal |
|---|---|---|---:|---:|
| **GS-3** (Recoleta, UF 2.600, tasa 6,2 %) | Comprar | **Ajustar con más de 15 %, se muestra No conviene**; sin margen, Ajustar | 2,49 (1,92) | 0,84 / 2,84 |
| **GS-PC1** (Santiago, UF 4.000, tasa 4,7 %) | Ajustar, más de 15 % | **No conviene**; sin margen, Ajustar | 3,27 (2,13) | 0,39 / 2,39 |

Por qué cambiaron:
- **GS-3**: con el arriendo 10 % más bajo, necesita que el valor suba 2,49 % al año para empatar. Queda entre lo esperable y lo normal, así que es Ajustar, pero ni con una rebaja de 15 % llega a Comprar: no tiene precio objetivo y se muestra No conviene. El diseño lo daba Comprar con los insumos de antes del margen.
- **GS-PC1**: el margen sube su g de empate de 2,13 % a 3,27 %, por encima de lo normal en Santiago (2,39 %, la comuna con el freno más fuerte). Es el margen lo que lo saca de Ajustar.

Verificado en rojo con tres mutaciones del código de la regla: sin margen en el arriendo, la rebaja hasta 40 % y el g normal en 4 (con 3,5 el normal de Santiago queda en 2,89, todavía bajo los 3,27 de GS-PC1, y la mutación no lo movía: no prueba nada). Si la regla, el margen o el freno cambian por decisión de producto, esta acta se reescribe con los valores nuevos; no se afloja.

## Guardas: las reescritas, con su acta, y en rojo

Cada mutación rompe una línea del código que la guarda vigila, corre el tier y exige rojo. Después restaura el archivo desde la copia en memoria. **Las 30 salieron en rojo.**

En la primera vuelta, tres salieron en verde y se arreglaron:
- **b**: EXPLORAR-CORREOS no probaba la frase con Ajustar. Ahora sí.
- **19d**: un Ajustar con más de 15 % y un precio objetivo presente no se probaba. Ahora sí.
- **FRANCO-DEPTO 16**: tenía una falla de vecindad que venía de antes. El `[^]*?` cruzaba a la salida siguiente, y una salida sin `cerca` tomaba prestado el de la de abajo. Ahora la captura no cruza a otra llamada (`(?!sellarVerificado\()`).

| Guarda | Mutación | Rojo |
|---|---|---|
| REGLA-COMPRAR 18b (a) | el verbo no concuerda con el primer número | sí |
| EXPLORAR-CORREOS 1 (b) | la franja con Ajustar dice «Estos son N de los» | sí |
| EXPLORAR-CORREOS 1 (b) | el semanal no le pasa `conAjustar` a la franja | sí |
| REGLA-COMPRAR 19a | el titular de Comprar | sí |
| REGLA-COMPRAR 19d | un Ajustar con más de 15 % se muestra Ajustar | sí |
| REGLA-COMPRAR 19h | una fila de otra versión usa el nivel guardado | sí |
| REGLA-COMPRAR 19h | con la regla apagada igual calcula | sí |
| REGLA-COMPRAR 19i | la ruta no guarda `results.regla` | sí |
| REGLA-COMPRAR 19g | el pop-up con la regla dice «Con pie 10 % cambia a…» | sí |
| REGLA-COMPRAR 19i | el informe lee la regla sin mirar el interruptor | sí |
| REGLA-COMPRAR 19i | con la regla, el informe dibuja la recomendación del motor | sí |
| REGLA-COMPRAR 19j | Franco da el puntaje con otra frase | sí |
| REGLA-COMPRAR 19j | Franco dice el puntaje sin que se lo pregunten | sí |
| REGLA-COMPRAR 19k | «Lo que ve Franco» lee el nivel en prueba | sí |
| REGLA-COMPRAR 18 (reescrita) | el cobro compara una regla contra la otra | sí |
| OBRA-NUEVA 8 (reescrita) | las cuotas pierden su marca | sí |
| OBRA-NUEVA 8 (reescrita) | con cuotas repite la cifra suelta | sí |
| CORREOS-RECORRIDO 5 (reescrita) | la semanal monta el aviso con una regla cualquiera | sí |
| CORREOS-RECORRIDO 5 (reescrita) | la guía monta el aviso con una regla cualquiera | sí |
| PUERTA-B-MOCKUPS 3 (reescrita) | sin la regla tampoco bloquea mientras recalcula | sí |
| FRANCO-DEPTO 16 (reescrita) | una salida sin `cerca` | sí |
| INFORME-EN-CAMINO 3 (reescrita) | con la regla la ruta devuelve otro veredicto | sí |
| INFORME-EN-CAMINO 3 (reescrita) | con la regla el pop-up cuenta el puntaje visto | sí |
| COBRO-MOSTRADO 3 (reescrita) | con la regla no lee el nivel de la noche | sí |
| COBRO-MOSTRADO 3 (reescrita) | el correo se coteja sin la regla | sí |
| COBRO-MOSTRADO 4 (reescrita) | Explorar no lee la frase del cambio | sí |
| REGLA-GOLDEN 3 | el g pesimista sin el freno | sí |
| REGLA-GOLDEN 2 | un Ajustar con más de 15 % se muestra Ajustar | sí |
| REGLA-GOLDEN 4 | la regla castiga a GS-2 | sí |
| REGLA-COMPRAR 19 (b · traeAjustar) | (cubierta por las dos de EXPLORAR-CORREOS) | sí |

**Cómo se reescribió cada guarda.** Las guardas que fijaban la forma del código de antes aceptan ahora SOLO la rama nueva de la regla, como prefijo opcional exacto. La rama de siempre se sigue exigiendo igual. Cada una lleva su acta del 15-dic-2026.

**Lo que se arregló en el código, no en la guarda.** Tres casos:
- **PUBLICACION-PORTADA**: la portada de la regla se movió después de la lectura de la publicación.
- **HERO-REDISEÑO**: el rótulo de la línea va en su propia clase.
- **INFORME-TIPOGRAFÍA**: el chip de la regla perdió el `letter-spacing`.

Además, el chip del pop-up con la regla dice «Comprar / Ajustar / No conviene» con `etiqueta`, sin `puntaje={null}`. Eso deja en verde a EXPLORAR-NEGOCIAR sin tocarla.

---

## Correcciones de la revisión (15-dic-2026, Claude en Chrome)

1. **Portada en Inter.** El titular con la regla lleva la clase `doc-regla-titular` y va en `--font-ui`; el chip también (heredaba IBM Plex de `doc-hero-pill`). Medido en el navegador: toda la portada con la regla renderiza «Inter Franco».
2. **«74 de 100» en una línea.** `white-space: nowrap` en la cifra de las cajas y, bajo 400 px, 20 px de letra y 12 px de relleno. A 360 px el valor mide 113 px en una caja de 117 px.
3. **No conviene.**
   - Subtítulo: «No conviene. Esto es lo que pesa:».
   - La cifra grande es la razón: «Tendría que subir X % al año», con la línea chica «lo esperable en [comuna] es Y %». Sobre 15 %, «Ni con 15 % menos llega a convenir», con la línea chica «Tendría que subir X % al año; lo esperable en [comuna] es Y %». Sin empate, «Ni subiendo mucho de valor llega a convenir».
   - **Propuesta para la fila que repetía la cifra:** sale. Las tres filas son: (1) «Si sube lo esperable, el depto gana al año (sin crédito):» con la TIR del depto, (2) el precio contra sus vecinos y su arriendo, con el valor del medio, y (3) lo del mes. Ninguna repite un número de arriba.
   - **El color del chip** es Signal Red `#C8323C`, el mismo de No conviene en el mapa (`colores-pin.ts` › `no`, `--chip-v-b` en claro). En la portada sale de `--verdict` con `data-verdict="BUSCAR OTRA"`: medido `rgb(200, 50, 60)`.
   - El «%» va pegado a su número (`conPctPegado`): a 360 px, «Tendría que subir 4» quedaba arriba y «% al año» abajo.
4. **La frase del motor bajo la portada.** Era el `<span class="sr-only">` del titular del motor (invisible, pero lo leen los lectores de pantalla y el texto de la página). Con la regla no se dibuja.
5. **Sin la caja del Franco Score en No conviene.** `capa.score` es null y la portada dibuja una sola caja, a lo ancho.
6. **Lo esperable sale de la comuna.** `reglaDelAviso` usa el `g_pesimista` de la noche o, si falta, 1 % más el freno de la comuna (`sii_freno_comuna`). Medido en la base: Santiago 0,39 (freno −0,61; 5.190 avisos), Independencia 0,70, Ñuñoa 1,00. Caso nuevo `t7-freno`: un Comprar real de Santiago, cuya primera fila dice «sube solo 0,4 % al año».
7. **Datos coherentes.** Los casos de `/dev/regla-comprar?caso=t7-…` son avisos reales de la noche (`muestras-t7.json`, sacados con `reglaDelAviso` a pie 20 % y 30 años, sin su id), y el informe de abajo es el motor recalculado con el precio, el arriendo, el tamaño, la comuna y la tasa de ese aviso. El No conviene de antes ($49.000 de sobra, TIR −7,5 %, puntaje 74) ahora es un depto de UF 5.891 con arriendo de $782.000: pones $316.000, la TIR de tu plata es −0,5 % y el puntaje no se muestra.
8. **Pop-up con la regla.**
   - Lo del mes va en la línea del chip: «Te sobran al mes +$88.000» o «Pones al mes $45.000», a miles y sin rojo. Sale la línea aparte «Con pie 10 % a 30 años, pones…», que repetía la cifra.
   - «Retorno bruto» pasa a «Rinde al año (bruto)»; el dividendo, a miles.
   - El chip se queda visible al cambiar el pie o el plazo; mientras recalcula no dice cifra.
   - **Reporte, sin cambiar:** el botón «Ver este depto» está en producción desde el **17-nov-2026** (3c241db3, a master en 72d2c51c). El botón principal del pop-up es rojo desde que el aviso usa el modal del asistente, el **13-oct-2026** (6a859f42, a master en b951c53b); el rojo del modal es del 27-sep-2026 (ceebbe81). El texto «lo que Franco notó en el depto» **no está en producción**: vino en aaf77c19 (08-dic-2026, «Franco en el depto») y vive en esta rama, en `recorrido-p1` y en `franco-en-el-depto-p1`. En producción el pop-up dice «Los detalles incluyen el enlace a la publicación.»

Guardas: §19 (d) y (g) reescritas con su acta; nuevas (l) Inter, una línea, sin la frase del motor, la caja del Score y el «%» pegado; (m) lo esperable por comuna; (n) los casos de prueba reales. Reescritas con acta además: REGLA-GOLDEN 2 (con No conviene la segunda capa no lleva el Score) y PUERTA-B-MOCKUPS 3 (los derivados pasan por la regla). **25 mutaciones, todas en rojo.**

## Punto 9 · lo que todavía sale del motor dentro de un informe con la regla (solo lectura)

Leído en `/dev/regla-comprar?caso=t7-ajustar` y `t7-no`, a 360 px.

| # | Dónde | Texto exacto (caso) | ¿Contradice a la portada? | Propuesta |
|---|---|---|---|---|
| 1 | «Las cifras que tienes que ver» › TIR a 10 años | «TIR a 10 años 7,8% · Lo que rinde tu plata al año… Bajo 6%, conviene más otra inversión.» (t7-no) | **Sí.** La portada dice «Ganancia de tu plata (TIR) −0,5 %»: el motor proyecta 3 % al año y la regla, lo esperable de la comuna (1 %). Y «bajo 6 %, conviene más otra inversión» es otro criterio de convenir. | Con la regla, la tarjeta muestra la TIR de la regla (la de la portada) y su glosa dice «si sube lo esperable en [comuna], Y %». Sale «Bajo 6 %…». |
| 2 | Capítulo «A qué precio cerrar» (fila y ventana) | «Precio recomendado UF 4.141 · −15,5% · Pie 25 % · ✓ Comprar» (t7-ajustar; la portada dice UF 4.396, −10 %). En No conviene: «Precio sin recomendación». | **Sí.** Otro precio, otra rebaja, el chip del motor con su veredicto y una receta de pie. | Con la regla, el capítulo dice el precio objetivo de la regla («Conviene desde UF 4.396, 10 % menos») y sale la combinación de pie; en No conviene, «Ni con 15 % menos llega a convenir». La escalera de negociación del motor queda solo sin la regla. |
| 3 | «A qué precio cerrar» › Hasta dónde | «Sobre UF 7.313 la TIR a 10 años baja del 6 %: ahí conviene más otro tipo de inversión. Y el flujo mensual es positivo recién en UF 3.859…» | **Sí** (otro umbral de convenir). | Sale con la regla; el flujo positivo se puede quedar como dato. |
| 4 | Capítulo «Plusvalía» | «Plusvalía 3,0% anual · … Para proyectar a diez años, Franco usa 3% al año para todas las comunas… Lo que subió Ñuñoa pesa en tu veredicto.» | **Sí.** La regla decide con lo esperable de la comuna (1 % + freno), no con 3 %. | Con la regla, la frase dice «Para decidir, Franco mira si conviene subiendo lo esperable en [comuna] (Y %); el 3 % es solo la proyección del resultado a 10 años». |
| 5 | «Tu resultado a 10 años» y el pie de «Ubicación» | «Resultado $139,2 MM»; «tu proyección usa 3%» | Parcial: es una proyección con 3 %, no un veredicto, pero se lee junto a una portada que dice que la ganancia queda corta. | Mantener, rotulado «si sube 3 % al año» (un escenario); o mostrarlo con lo esperable de la comuna. Decisión de Fabrizio. |
| 6 | «Cuánto renta» › cap rate | «El promedio de [comuna] rinde 5,0%» | No (es un dato). | Se queda. |
| 7 | Panel (lista de análisis) y la imagen para compartir (`/api/og`) | El veredicto y el puntaje del motor de la fila (`analisis.veredicto`, `score`) | **Sí**, fuera del informe: un informe que abre «No conviene» puede figurar «Comprar · 74» en el panel. | Que el panel y la imagen lean `results.regla` (nivel sin puntaje), como el informe. |
| 8 | Documento PDF (`/analisis/[id]/documento`) | Veredicto, titular y puntaje del motor | **Sí.** | Lo mismo que el informe: la portada de la regla. |
| 9 | La frase del titular del motor (punto 4) | — | Corregido en esta pasada. | — |

No se construyó nada de esta lista.

---

# Tanda 7, segunda parte (15-dic-2026): el interior del informe con la regla

Con la regla, nada dentro del informe ni alrededor contradice a la portada. Los informes ya creados y los del asistente no cambian: sin
`results.regla`, todo lo de siempre. Lo fija el tier REGLA-COMPRAR §20.

**Ajuste de la portada (aprobada):** la fila va sin los dos puntos: «Si sube lo esperable, el depto gana al año (sin crédito)».

## 1 · Las dos TIR: la tabla «Si el depto sube de valor» (lámina 19b)

La TIR suelta a 10 años y su «bajo 6 % conviene más otra inversión» salen de «Las cifras que tienes que ver». En su lugar, la tabla:

| Cuánto sube | Del depto | De tu plata |
|---|---|---|
| Sube 1 % al año · *lo esperable en Ñuñoa* | 2,7 % | −0,5 % |
| Sube 3 % al año | 4,7 % | 5,9 % |
| Sube 5 % al año | 6,7 % | 10,9 % |

*(t7-no.)* Nota: «Del depto: sin crédito. De tu plata: con pie 20 % a 30 años.» Se calcula al crear el informe con la misma función que
usa Franco (`tirConG`, `informe-servidor.ts`), con el pie y el plazo del informe, y se guarda en `results.regla.tabla`.

## 2 · La caja de la portada y la tabla: el mismo número

La caja «Ganancia de tu plata (TIR)» lleva la línea chica **«si sube lo esperable»**. La fila de lo esperable de la tabla **reusa**
`tirDepto` y `tirPlata` de la portada (no los recalcula), así que dicen el mismo número; también el mismo signo menos («−0,5 %»).

**Cuando lo esperable no es 1, 3 ni 5 % (propuesta, construida):** entra como **cuarta fila, en su orden**, marcada «lo esperable en
[comuna]», con las mismas cifras que la caja. Santiago (t7-freno, lo esperable 0,4 %):

| Cuánto sube | Del depto | De tu plata |
|---|---|---|
| Sube 0,4 % al año · *lo esperable en Santiago* | 5,5 % | 8,4 % |
| Sube 1 % al año | 6,1 % | 10,0 % |
| Sube 3 % al año | 8,1 % | 14,8 % |
| Sube 5 % al año | 10,1 % | 18,9 % |

Así hay una sola cifra para lo esperable, la de la caja, y la tabla sigue con sus tres escenarios fijos.

## 3 · «A qué precio cerrar»: el texto exacto de cada nivel

Sin «pie 25 %», sin el «✓ Comprar» del motor y sin el umbral de «Hasta dónde». El valor de la fila y el cuerpo de la ventana:

| Nivel | Valor de la fila | Ventana |
|---|---|---|
| Comprar | Conviene al precio publicado | «Conviene a UF 4.401, el precio publicado: deja ganancia aunque el depto suba solo 1 % al año.» «No necesita rebaja para convenir.» |
| Ajustar | Conviene desde UF 4.396 | «Conviene desde UF 4.396, 10 % menos que el precio publicado (UF 4.901).» «A ese precio, si sube lo esperable en Ñuñoa (1 % al año), el depto gana 5,4 % al año sin crédito.» |
| Ajustar por poco | Conviene desde UF X | «Al precio publicado (UF Y) conviene por poco: si el arriendo sale algo más bajo, deja de convenir.» «Con holgura, conviene desde UF X, P % menos.» |
| No conviene (más de 15 %) | Sin precio objetivo | «Ni con 15 % menos llega a convenir: no hay un precio objetivo.» «Para convenir tendría que subir S al año; lo esperable en [comuna] es G.» |
| No conviene | Sin precio objetivo | «No hay un precio objetivo: para convenir tendría que subir 4 % al año, y lo esperable en Ñuñoa es 1 %.» (sin empate: «No hay un precio objetivo: ni subiendo mucho de valor llega a convenir.») |

El capítulo I deja de decir el veredicto del motor: con la regla no van «el caso ya es COMPRAR» ni «Cuánto aguanta… cambie el veredicto».

## 4 · «Plusvalía»: lo que hace la regla

- Fila: «Plusvalía · Lo esperable 1 % al año» · «Ñuñoa 2015–2025 · escenario a 10 años 3 %», sin rojo.
- Gráfico: «Cuánto subió Ñuñoa, contra el 3 % del escenario a 10 años».
- **Lo que entra al informe.** «Para decidir si conviene, Franco usa lo esperable en Ñuñoa: 1 % al año. El 3 % es solo el escenario de
  «Tu resultado a 10 años»: proyecta sobre lo que vale el depto en el mercado, no sobre lo que pagaste.»
- Qué significa: «Ñuñoa subió 3,0 % real al año entre 2015 y 2025. Franco no decide con ese ritmo: decide con lo esperable, 1 % al año.»

## 5 · «Tu resultado a 10 años», un escenario rotulado

«Tu resultado a 10 años · Si sube 3 % al año $167,3 MM · tu parte al vender el año 10 · ×1,85 sobre lo puesto», sin la TIR del motor
(a 3 % no coincide con la fila de 3 % de la tabla: t7-no da 7,8 % contra 5,9 %). En «Cómo se calcula» sale la TIR y «Es la cifra que usa
la TIR» pasa a «Escenario: si sube 3 % al año.». La zona y la ventana de comparables dicen «el escenario a 10 años usa 3 %».

## 6 · El panel, las tarjetas, la imagen para compartir y la vista previa

- **Panel** (`/dashboard`): cada informe con la regla dice su nivel («Comprar», «Ajustar», «No conviene») y una raya en «Puntaje»; el
  filtro nombra los niveles igual. Lo lee de `results.regla` con la regla encendida para la persona (`regla-comprar/panel-servidor.ts`).
  Los conteos y el filtro los hace Postgres: **migración `20261216_panel_nivel_regla.sql`, aplicada por Claude el 16-dic-2026** (versión
  `20261216102108`; antes y después, las mismas 1.689 filas y la misma huella, `security_invoker` intacto). El archivo se llamó
  `20261218_…` hasta el 16-dic: la fecha iba adelantada y se corrigió a la real (ver «Fechas de las migraciones», abajo).
- **La línea «tu informe»** de las tarjetas ya analizadas (mapa, lista, selección, Guardados): «✕ No conviene · en tu cuenta desde el
  15-dic», sin puntaje y sin «hoy la noche da…» (la noche que reciben es la del motor).
- **La imagen para compartir** (`/api/og`): «EL VEREDICTO DE FRANCO», el nivel en grande (rojo solo No conviene) y el titular de la
  portada; sin «Franco Score». **La vista previa del enlace**: el titular, sin «Franco Score: N/100».
- **El PDF de renta larga no existe desde T5** (03-sep-2026): `/analisis/[id]/documento` redirige al informe y `/api/analisis/[id]/pdf`
  responde 410. No hay PDF que cambiar ni que mostrar; cuando vuelva, nace sobre la portada de la regla.
- Con No conviene no hay puntaje en ninguna parte: ni en la portada, ni en el panel, ni en las tarjetas, ni en la imagen, ni en la vista previa.

## 7 · «Así no cierra al precio pedido»

Con la regla no se dibuja (era la frase del motor bajo la portada, ya quitada). En el interior de los seis casos t7 no queda ningún
«pedido», «pide» ni «pides» (leído con el texto entero de la página y de cada ventana).

## 8 · Lo que queda del motor dentro de un informe con la regla (solo lectura, después de construir)

Leído en `/dev/regla-comprar?caso=t7-comprar`, `t7-ajustar` y `t7-no`, a 360 px, con cada ventana abierta.

| # | Dónde | Texto | ¿Contradice? |
|---|---|---|---|
| 1 | Portada de Comprar y Ajustar | «Franco Score 66 de 100» | No: portada aprobada; con No conviene no va. |
| 2 | «Las cifras que tienes que ver» y sus ventanas | Cap rate bruto/neto, Cash on cash, Flujo mensual, Cobertura de cuota | No: son datos (su vocabulario va con su rediseño). |
| 3 | «Cuánto renta» | «…para llegar a la rentabilidad de Santiago (5,0%) hace falta que el arriendo suba un 36%…; la palanca está en el precio (capítulo III).» | No: es el cap rate contra la comuna, y el capítulo III ya dice el precio de la regla. |
| 4 | «Tu resultado a 10 años» | «Valor de venta estimado · 3% real al año desde la compra»; «…si Ñuñoa no rinde el 3%…»; «Motor Franco · proyección a 3% anual» | No: escenario rotulado («Si sube 3 % al año» en la fila y en la ventana). |
| 5 | «Plusvalía» (gráfico) | «3% real al año desde 2015», «+34% al 3%» | No: la línea del escenario, rotulada en el título. |
| 6 | «Ubicación» y comparables | «la comuna se valorizó 3,0% real al año» | No: es historia de la zona; el pie dice «el escenario a 10 años usa 3 %». |
| 7 | «Cómo se calcula» | «Motor Franco · UF … · proyección a 10 años»; «Si vendes el año 10, te queda … Escenario: si sube 3 % al año.» | No: escenario rotulado. |

La lista queda **solo con datos y escenarios rotulados**: nada dice otro veredicto, otro precio ni otro criterio de convenir.

## Guardas (§20) y pruebas en rojo

El §20 fija la tabla (lámina, mismo número que la caja, la cuarta fila, la función de la regla), la línea «si sube lo esperable», la
fila sin dos puntos, los textos de «A qué precio cerrar» por nivel (y sin pie, «✓», «Hasta dónde» ni «pedido»), el capítulo I sin el
veredicto del motor, la plusvalía, el escenario rotulado en el V, la planilla, la zona y los comparables, el «%» pegado a su número, el
panel (nivel, raya, filtro, vista), las tarjetas, la imagen, la vista previa y que todo eso se apague con la regla apagada para el dueño.
**40 mutaciones del §20 + las 23 de la primera parte (63): todas en rojo** (`mut9.cjs`, restaura cada archivo desde su copia en memoria).
Una reescrita, con acta en el código: §19 (n) — el informe de cada caso ahora se arma en `muestra-t7.ts` (lo comparten la página, el
panel de muestra y la imagen), no en `tanda7.tsx`.

## Capturas (`docs/motor/capturas-tanda-7/`)

- El informe entero a 360 × 740: `t7-comprar-informe-entero-360.png`, `t7-ajustar-…`, `t7-no-…` (y `t7-freno-…`, Santiago).
- Las ventanas que cambiaron: `t7-*-cap-III-360.png`, `-cap-IV-`, `-cap-V-`, `-cap-calculo-`; la tabla: `t7-*-tabla-360x740.png` / `-390x844`.
- El panel: `t7-panel-360.png`, `t7-panel-1366.png` (`/dev/regla-comprar?caso=t7-panel`).
- La imagen para compartir: `t7-comprar-imagen-compartir.png`, `t7-ajustar-…`, `t7-no-…` (la misma pieza que `/api/og`, dibujada con
  satori: en Windows, `next dev` no carga la fuente de `@vercel/og`; en el preview, `/dev/regla-comprar/og?caso=…`).

## Fechas de las migraciones (16-dic-2026)

Fabrizio pidió la fecha real en `panel_nivel_regla` y revisar las demás. La fecha real es la de `supabase_migrations.schema_migrations`
(cuándo se aplicó), y el orden del nombre es el orden en que se vuelven a correr. Lo que encontré:

| Archivo | Se aplicó | Quién lo escribió | Hecho |
|---|---|---|---|
| `20261218_panel_nivel_regla.sql` | 16-dic 10:21 | esta rama | **renombrado a `20261216_…`** (no comparte funciones con nadie: el orden no cambia nada) |
| `20261216_regla_comprar_*` (6 archivos) | 13-dic 16:04 a 16:15 | esta rama | **sin renombrar**: ver abajo |
| `20261217_regla_comprar_margen.sql` | 15-dic 15:03 | margen (en master) | sin renombrar: está en master |
| `20261214_avisos_precio_bajo_radio.sql` | 11-dic 22:50 | recorrido | sin renombrar: no es de esta rama |
| `20261215_alternativas_precio_bajo_radio.sql` | 12-dic 14:49 | recorrido | sin renombrar: no es de esta rama |

**Por qué los seis de la regla no se renombran solos.** `20261214_avisos_precio_bajo_radio` y `20261215_alternativas_precio_bajo_radio`
definen las mismas funciones que la regla (`explorar_mapa`, `explorar_mapa_todos`, `explorar_pines`, `explorar_negociar`,
`explorar_universo_liviano`, `deptos_candidatos`, `deptos_conteo`, `asesoria_candidatos`, `invierte_alternativas`) y se aplicaron
ANTES. Con `20261213_regla_…`, la regla quedaría ordenada antes que ellas y, al volver a correr las migraciones, la versión sin regla
pisaría a la de la regla. Arreglarlo bien es renombrar el conjunto entero con la versión completa de `schema_migrations`
(`20261211225020_avisos_precio_bajo_radio.sql`, …, `20261213160427_regla_comprar_parte1_guardar.sql`, …,
`20261215150317_regla_comprar_margen.sql`), que deja el orden igual al real. Toca archivos de master y del recorrido: se propone, no se hace.
