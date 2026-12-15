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
