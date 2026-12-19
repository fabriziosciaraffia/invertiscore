> Reporte del punto 5 del encargo del 19-dic-2026 (solo lectura, no construido). Lo armó un agente de solo lectura y lo revisé contra el código: lo central se sostiene. Los números de línea de `decidir.ts` son de antes del commit 8e420859 (los 3 con el aporte): desde ese commit están unas 20 líneas más abajo (`respuestaSola` sigue en la 189; `pasoLibre` pasó de la 659 a la 682, y la salida por pedido, de la 1517 a la 1540). El simulador del agente (`p6/sim.ts`) quedó fuera del repo.

# Fase 0 · El guion que no vuelve a lo pendiente (solo lectura, 19-dic-2026)

Rama `claude/recorrido-p1`. Sin cambios en el repo. Las salidas de abajo salen de correr `decidir` con el `turno` del banco
(`scripts/eval/banco/turno.ts`, universo sintético, sin red ni modelo) desde un simulador en el scratchpad (`p6/sim.ts`).
Perfil «chico»: renta $1.800.000, edad 35, pie UF 400 (tope UF 1.670). Perfil «grande»: renta $3.000.000, pie UF 1.000 (tope UF 4.180).

## Cómo funciona hoy la regla del 9-dic

- Lo que existe es la **vara estricta** (decisión 1 del 09-dic, acta del 10-dic): a mitad del guion, la respuesta a otra cosa va sola y
  el único paso es el botón **«Seguir con las preguntas»**, con la pregunta del guion abierta detrás (`respuestaSola`, `decidir.ts:189-207`).
  La «regla D» (`retomarGuionUnaVez`, `decidir.ts:1924`) sigue en el código, pero `respuestaSola` le saca la parte y deja el botón.
- El único camino de vuelta al guion es ese botón (`opcion` › `seguir_guion`, `decidir.ts:1373-1379`) o seguir con `e.modo === "guion"`.
  Una vez en `modo = "libre"`, `pasoLibre` (`decidir.ts:659`) **nunca** llama a `pasoGuion` (solo lo hace si `e.modo === "guion"`, línea 670),
  y `opcionesDelMensaje` (`:2012`) solo repone el botón si el modo sigue en guion.
- Por eso el guion vuelve solo si **la pregunta pendiente sigue siendo `preguntaAbierta` de tipo dato y la persona toca el botón**. Si la
  respuesta abre otra pregunta, o la persona escribe en vez de tocar, lo pendiente se pierde: aporte, financiamiento, deudas y
  preaprobado quedan «Falta» y nada los vuelve a pedir (ni el reloj quieto: `decidir.ts:2141-2144` no actúa con pregunta de dato).

## 1 · Caminos donde Franco deja el guion y no lo retoma

| # | Pendiente | Qué hace la persona | Rama | Por qué no vuelve | Qué ve |
|---|---|---|---|---|---|
| A | aporte (y todo lo de después) | Pide un lugar donde con el estimado no le alcanza nada («Muéstrame en metro Manquehue»), y después **escribe** el dato que Franco pide («no tengo deudas») | `:1517` sale a libre (`salioPorPedido`); `pasoLibre` › `no_alcanza_estimado` + `pedir(deudas)` (`:721-731`); `respuestaSola` quita `pedir_deudas` y deja «Seguir con las preguntas» con `preguntaAbierta = deudas` (`:204-206`); el dato escrito entra por `aplicarDatos` (`:1531`) y sigue `pasoLibre` › `noAlcanzaAqui` | La pregunta pendiente del guion (aporte) fue reemplazada por la de deudas, el modo quedó libre y el dato escrito no pasa por el botón | T1: «Cerca de Manquehue, con el estimado no veo ninguno que te alcance. Para confirmarlo necesito un dato más.» + [Seguir con las preguntas]. T2: tarjeta afinada + «…ninguno te alcanza… ¿Te muestro dónde te alcanzan en todo el mapa?». T3 («ok»): «Cuando quieras, aquí estoy…». Faltan aporte, financiamiento, preaprobado, donde |
| A' | igual | Igual, pero toca **«No tengo»** en vez de escribir | `opcion` › `deudas:no` (`:1444-1446`) llama a `pasoLibre`, no al guion | Mismo motivo | Igual que A |
| B | aporte / financiamiento / deudas / preaprobado | Pide un lugar donde **sí** le alcanza («Muéstrame en Ñuñoa») | `:1517` libre; `mostrar` + `proponer_3`; `respuestaSola` sale en `:204` porque la respuesta dejó su propia pregunta con botones | `preguntaAbierta` pasa a `propuesta`; el botón «Seguir con las preguntas» no sale y ningún turno libre lo repone | «En Ñuñoa te alcanzan 15… ¿Te muestro los 3…?» y después sus 3, el recomendado y las dos puertas; lo pendiente no aparece más |
| C | aporte | «¿Hasta cuánto me alcanza?» | `c.pideTope` (`:1642-1656`) › `pasoLibre` › `proponer_2` | La propuesta reemplaza al dato; `pideTope` no marca salida del guion pero `pasoLibre` ya no vuelve | Tarjeta del estimado + «Te alcanzan 47… ¿Te los muestro?» |
| D | cualquiera | Hace una pregunta de tema (vuelve bien, con el botón) y **en el turno siguiente pide un lugar** en vez de tocarlo | T1 bien (`tema_comision` + botón); T2 cae en el camino B | El botón se ignoró una vez y ya no existe otro punto de retome | La conversación sigue libre para siempre |
| E | cualquiera | Toca un botón de la respuesta (p. ej. «Dónde me alcanza», «Ver X», «Muéstrame los 3») | `opcion` › `mostrar` + `pasoLibre` | Igual que B | Igual que B |

Lo mismo le pasa a **compra/renta2/edad** si la persona sale antes del pie, pero ahí no hay tope y el camino libre pide renta y pie
por su cuenta (`pasoLibre`, `:695-718`); no quedan perdidos de la misma forma. Lo crítico es **después del pie**.

Detalle de paso (camino A, T1): Franco dice «necesito un dato más» y no dice cuál; el `pedir_deudas` lo borra `respuestaSola` porque
`pedir_` está en `PARTE_GUION` (`:182`). La persona tiene que adivinar que es la deuda.

## Caminos que SÍ retoman (donde la regla funciona)

- Duda para el modelo («¿cuánto cobra un notario?») con un dato pendiente: respuesta sola + «Seguir con las preguntas»; al tocarlo vuelve
  la pregunta del aporte y el guion sigue (`modo` nunca dejó de ser guion).
- Tema por código («¿Cuánto cobras?»): igual.
- Camino A **tocando «Seguir con las preguntas»**: pregunta la deuda en modo guion y, al contestar, sigue con aporte → financiamiento →
  preaprobado (verificado: «Anotado: hasta $100.000 al mes.» → «¿Cuánto te financia el banco?…»).
- Pedido sin tope todavía (antes del pie): `retomarGuionUnaVez` deja la pregunta abierta con el botón.

## Cuándo NO hay que retomar (hoy bien y debe seguir así)

- Dijo que no al dato: `siNo` con `pa.tipo === "dato"` (`:1080`) anota `noDara` y `noAlDato` → «puerta_datos» / «no_al_estimado».
- «Solo quiero mirar» (`alcance:mirar`, `noAlDato`), `noLoDara` en `siguienteGuion` (`:878`).
- Pie 0 (camino sin pie, `:897`), preaprobación con monto (el guion termina, `:903`), y «Elegir en el mapa» en el paso dónde.

## 2 · Lo que cubre el banco

- `situaciones/mapa-guion.ts` corre cada caso **en cada paso** (`correr.ts:94` › `pasos`, incluye aporte, financiamiento, deudas y
  preaprobado), pero **un solo turno** (con `antes`). Mide que la respuesta vaya sola y que no se cuele el guion (`caso.ts:221-225`).
  Ninguno mira el turno siguiente ni si el pendiente vuelve.
- `situaciones/mi-perfil.ts` (MP-12, MP-13) mira que el aporte dicho llegue a la página; no mira el retome.
- Golden: `franco-base-comparar.ts` §31 D (acta 10-dic) y `franco-base-catch-test.ts` §8/§17/§18 fijan «respuesta sola + botón», también
  de un turno. **Ningún caso cubre el retome.**

Faltarían (situación nueva, multi-turno, «el guion que vuelve»):
- RG-01 aporte pendiente · «Muéstrame en metro Manquehue» → «no tengo deudas» → «ok»: en ≤ 2 turnos aparece «Seguir con las preguntas»
  y al tocarlo pregunta el aporte. Variante tocando «No tengo».
- RG-02 aporte pendiente · «Muéstrame en Ñuñoa» → «Muéstrame los 3»: con sus 3 a la vista (respuesta sin botones propios), vuelve el botón.
- RG-03 financiamiento · «¿Cuánto cobras?» → «Muéstrame en Ñuñoa» → «muéstrame los 3».
- RG-04 preaprobado · «¿Hasta cuánto me alcanza?» → «Muéstramelos».
- RG-05 (negativo) aporte · «prefiero no decirte eso» (lector: rechaza) → tres turnos sin «Seguir con las preguntas» (`sinBoton`).
- RG-06 (negativo) «Solo quiero mirar» → nunca vuelve.
- RG-07 (negativo) ignoró el botón del retome una vez → no se repite para esa pregunta.
- RG-08 coincidencia: tras RG-01 completo, el aporte llega a la fila (mismo chequeo que MP-12) y los 3 del chat respetan el aporte.

## 3 · Propuesta (mínima; no construida)

1. **Marca del pendiente.** Un campo `guionPendiente?: ClaveDato` en el estado. Se pone cuando el turno empieza en guion con una pregunta
   de dato y termina en libre sin que la persona haya dicho que no (`salioPorPedido` en `:1517`, `pideTope`, o `respuestaSola` saliendo en
   `:204` porque la respuesta trajo su propia pregunta). Se borra al volver a `modo = "guion"`, cuando `siguienteGuion` da null, o con
   `noDara`/`noAlDato`/«Solo quiero mirar»/pie 0/preaprobado.
2. **Punto de retome, uno solo** (`retomarPendiente`, al final de `decidir`, después del respaldo y antes de `unaVez`): si hay
   `guionPendiente`, el evento es de la persona (`dice`/`toca`), y el turno **terminó sin pregunta ni botones propios** (sus 3 a la vista,
   «toca uno», una despedida, la duda del modelo) o la persona acaba de dar el dato que Franco pidió fuera del guion (camino A), entonces:
   `preguntaAbierta = { tipo: "dato", clave: siguienteGuion(e) }` y el botón «Seguir con las preguntas». Si la respuesta dejó su propia
   pregunta con botones, esa manda y el retome espera al turno siguiente (vara estricta intacta: nunca la pregunta del guion en el mismo
   turno que una respuesta).
3. **Frase de reencauce** (solo cuando el turno no trae otra respuesta, p. ej. en lugar de «Cuando quieras, aquí estoy»):
   «Me quedan {n} preguntas para afinar lo que te alcanza.» + [Seguir con las preguntas]. Con respuesta, solo el botón. Copy a aprobar.
4. **Una vez por pregunta**: reusar `guionRetomado`; si ignora el botón y sigue pidiendo otras cosas, no se insiste (queda «Falta» en Mi
   perfil, que ya lo pide).
5. **De paso (camino A)**: «Para confirmarlo necesito un dato más» debería nombrar el dato («…necesito saber cuánto pagas al mes en otras
   deudas»), porque `respuestaSola` borra la pregunta y deja solo el botón.

**Cómo se probaría:** RG-01 a RG-08 en rojo antes del cambio (hoy RG-01..04 fallan: el botón no vuelve) y verdes después; las 98 MG
de un turno siguen verdes. Mutaciones: (a) no marcar `guionPendiente` en `:1517` → RG-01..04 rojos; (b) sacar la llamada a
`retomarPendiente` → rojos; (c) quitar la exclusión por `noDara` → RG-05 rojo; (d) quitar el «una vez» → RG-07 rojo; (e) retomar aunque
la respuesta tenga botones propios → MG con `dos_cosas`/`botones_del_guion` y RG-01 T2 rojos. Más un invariante en el tier FRANCO-BASE:
con `guionPendiente` y un turno sin botones propios, `opciones` es exactamente `[OPC_SEGUIR_GUION]`.
