# Regla de Comprar · el margen de seguridad de 10 % en el arriendo · acta

15-dic-2026. Construcción de lo que Fabrizio y Claude aprobaron sobre la FASE 0
(`docs/motor/regla-comprar-margen-fase0.md`, en la rama `claude/regla-comprar-diseno`). Esta rama
(`claude/regla-comprar-margen`, desde master) lleva solo el cálculo, el cron y la migración, para que pueda ir a master
sola. Los textos de Franco van en `claude/regla-comprar-diseno`, detrás del interruptor.

## Decisiones

1. **Variante A.** El arriendo × 0,9 entra a todo lo que decide: el flujo de la TIR y el valor por ingreso, y con ellos el
   valor del medio de esa corrida, el g de empate, el nivel y la rebaja a Comprar. Las cifras de pantalla (valor del medio,
   TIR del depto con g 1, 3 y 5 %, «De tu plata») siguen con el arriendo estimado.
2. **Una rebaja de menos de 1 % cuenta como Comprar.** `REBAJA_MIN_AJUSTAR_PCT = 1` en `regla-activo.ts`, junto al margen
   (`MARGEN_ARRIENDO_PCT = 10`). 0,9 % es Comprar; 1,0 % es Ajustar. El Comprar por esta regla queda sin rebaja.
3. **Columnas.** `nivel_activo`, `g_empate`, `rebaja_comprar_pct` y `rebaja_sobre_15` pasan a ser las del margen (los
   lectores SQL no cambian una línea). Nuevas: `nivel_sin_margen`, `g_empate_sin_margen`, `margen_arriendo_pct`. La fila del
   día (`activo_comparacion_diaria`) compara solo los avisos de la versión de hoy y cuenta aparte los de otra
   (`otra_version`).
4. **Textos** aprobados como se propusieron, incluida la frase en «Qué es convenir» y en «¿Cómo se calcula?» del mapa.
5. **Las 7 noches de `activo_nivel_noche` que piden el encendido se cuentan desde la primera noche con la versión
   `activo-2026-12-15`** (la del margen). La noche del 15-dic (21.163 filas, versión `activo-2026-12-02`) no cuenta.

## Qué cambia en el código

- `src/lib/activo/regla-activo.ts`: `VERSION_ACTIVO = "activo-2026-12-15"`; `MARGEN_ARRIENDO_PCT`,
  `REBAJA_MIN_AJUSTAR_PCT`; `conMargen` (baja solo el arriendo); `conRebajaMinima`; `calcularActivo` decide dos veces
  (sin margen, sin rebaja; con margen, con rebaja) y toma de la primera las cifras de pantalla y el nivel sin margen, y de
  la segunda el g de empate, el nivel y la rebaja. `filaActivo` y `filaSinNivel` escriben las tres columnas nuevas.
- `src/app/api/cron/activo-avisos/route.ts`: la sonda pide `nivel_sin_margen`. **Sin la migración la corrida cierra sin
  trabajo**, nunca escribe una fila a medias. Orden seguro: migración primero, código después.
- `src/lib/activo/cola-activo.ts`: `filaDelDia` deja fuera de avisos, niveles y transiciones los avisos de otra versión y
  los cuenta en `otra_version`.
- `supabase/migrations/20261217_regla_comprar_margen.sql`: las columnas y `guardar_nivel_noche` entera con
  `nivel_sin_margen`.

## Cuántos quedan (medido sobre la FASE 0, 18.656 usados del mapa)

Con la regla del 1 %, los 173 Ajustar con rebaja de menos de 1 % (todos eran Comprar sin margen: 40 de 0,2 %, 52 de 0,5 %,
39 de 0,7 % y 42 de 0,9 %) vuelven a Comprar.

| Nivel | Hoy | Margen (A) | Margen (A) + rebaja < 1 % es Comprar |
|---|---:|---:|---:|
| Comprar | 3.777 | 2.086 | **2.259** |
| Ajustar, rebaja de 1 a 15 % | 6.172 | 4.594 | **4.421** |
| Ajustar, rebaja sobre 15 % | 2.116 | 2.610 | 2.610 |
| No conviene | 6.591 | 9.366 | 9.366 |

De los 3.777 Comprar de hoy, 2.259 siguen Comprar y 1.518 bajan a Ajustar con precio objetivo.

## El tiempo por aviso y la mañana de 12 corridas

Medido en local el 15-dic-2026, solo lectura: 396 usados con cálculo (uno de cada nueve de la tabla, ordenados por id), los
insumos de la mañana (tasa, UF, caps, freno, radio), de a uno y sin paralelo. Cada vuelta calcula el nivel, las TIR y «De tu
plata», como el cron. Tres vueltas alternadas de la versión de master y de la nueva:

| Vuelta | master (ms por aviso) | con el margen (ms por aviso) |
|---|---:|---:|
| 1 | 411 | 448 |
| 2 | 489 | 556 |
| 3 | 365 | 597 |
| Promedio | 422 | 534 |

- **Sube cerca de 30 %** (+27 % en el promedio; entre +9 % y +64 % según la vuelta: el notebook no da tiempos estables). No
  se duplica porque la corrida sin margen ya no busca la rebaja, y la rebaja (hasta 7 corridas del motor) es lo más caro.
- **Control**: el nivel sin margen, el g sin margen, el valor del medio y la TIR con 1 % de la versión nueva son idénticos a
  los de master en los **396 de 396**.
- En la muestra: 54 Comprar siguen Comprar, 32 bajan a Ajustar y 63 Ajustar pasan a No conviene.

**¿Cabe el recálculo de los ~21.000 en una mañana de 12 corridas? No, con poco margen de error.** El 15-dic, en Vercel, las
corridas que no terminaron por cola calcularon 1.917 y 1.991 avisos en sus 10 minutos (~1.950). Con 30 % más de tiempo son
**~1.500 por corrida, ~18.000 en las 12**: quedan **~3.000 en cola** al cerrar la de las 12:55 (con +35 %, ~3.900). Ese
día la última corrida cierra como falla, avisa en el acto («la última corrida del día terminó con N avisos en cola») y el
nivel de la noche no se guarda; la mañana siguiente termina la cola en las primeras dos corridas y guarda la noche. Es solo
el día del cambio de versión: un día normal entran a la cola solo los avisos reevaluados en la noche (unos cientos) y uno
con tasa nueva entra entero, y eso **sí** pasa con 12 corridas sin margen (23.400 de capacidad) pero ya no con margen
(~18.000).

Subir la concurrencia no ayuda: el cálculo es de CPU (1.950 avisos en 600 s con 12 en paralelo son ~0,31 s por aviso, del
mismo orden que en local de a uno), así que más avisos en paralelo en la misma función no dan más avisos por minuto.

Propuestas, sin cambiar el horario (decide Fabrizio):

1. **Aceptar dos mañanas** el día del cambio de versión y el día que cambie la tasa, y que la alerta de la última corrida de
   ese día se lea como esperada. Es lo más simple; el costo es una alerta y que el nivel de la noche de ese día no se guarde.
2. **Cuatro corridas más** (13:10 a 13:55 UTC, 16 en total, ~24.000): cabe en un día aun con tasa nueva. Mueve
   `ULTIMA_CORRIDA_UTC` a las 13:55 y el horario de `vercel.json`; las 13:00 no chocan con update-market (10:00),
   evaluar-avisos (04:20 y 08:20) ni el lector (01:00 a 02:50).
3. **Corridas a mano** el día del cambio, después de las 12:55: cualquiera que parta después cuenta como «la última» y, si
   deja la cola en cero, guarda el nivel de la noche. Necesita a alguien con `CRON_SECRET`.

Recomiendo la **2**: el cambio de tasa del Banco Central es de todos los meses y con el margen ya no cabe en una mañana.

**Decidido (15-dic-2026, Fabrizio): la 2.** `vercel.json` corre activo-avisos `10,25,40,55 10,11,12,13` (16 corridas, de 10:10 a
13:55 UTC) y `ULTIMA_CORRIDA_UTC` pasa a 13:55: la que cierra con cola y avisa en el acto es la de las 13:55, y la de las
12:55 queda como una de media mañana. Las horas 13 no chocan con evaluar-avisos (04:20 y 08:20), update-market (10:00) ni el
lector (01:00 a 02:50); el único cron de vercel.json que corre a las 13 y no corría con activo-avisos de 10 a 12 es
recordatorio-pack, a las 13:00, en otro minuto. Los demás que coinciden en minuto a las 13 (correo-del-dia, relleno-publicadores,
reconcile-subscriptions, semanal-*) ya coincidían de 10 a 12. El tier §6 y §8 lo fijan leyendo todo `vercel.json`: cinco
mutaciones en rojo (vuelta a 12 corridas, la última en 12:55, la de las 13:55 que no cuenta como última, un cron nuevo al minuto
de una corrida de las 13 y una corrida suelta a las 20).

## Pruebas

Tier **ACTIVO-AVISOS** §9 (nuevo) y actas en §4 y §6. Quince mutaciones, las quince en rojo:

| Mutación | La caza |
|---|---|
| el nivel se decide sin el margen (`decidir(x, true)`) | §9 cableado de calcularActivo |
| el valor del medio de pantalla sale de la corrida con margen | §9 cifras de pantalla |
| 1,0 % cuenta como Comprar (`<=`) | §9 borde 1,0 % |
| la rebaja mínima en 0,5 | §9 constante |
| el margen sube el arriendo | §9 conMargen |
| margen 0 | §9 constante |
| la fila guarda el nivel con margen como sin margen | §9 la fila |
| la versión no sube | §9 versión |
| el g de empate que decide es el sin margen | §9 cableado |
| el nivel sale de la corrida sin margen | §9 cableado |
| la rebaja se busca sin el margen | §9 decidir |
| la otra versión entra a la comparación del día | §6 |
| la sonda sin las columnas nuevas | §9 sonda |
| `guardar_nivel_noche` no actualiza el sin margen | §9 migración |
| la fila del día sin `otra_version` en la migración | §9 migración |

Actas en el tier: §4 (la rebaja se busca en `decidir()`, con `conRebaja`) y §6 (el aviso de otra versión sale de la
comparación: `avisos` 2 y no 3, y las transiciones de usados sin el «Ajustar → Ajustar» de otra versión).

## Qué va a master y cuándo

1. **La migración** (`20261217_regla_comprar_margen.sql`): la aplica Claude cuando la apruebe. Solo agrega columnas nulas y
   reescribe `guardar_nivel_noche` con una columna más; el cron de hoy sigue igual con ella aplicada.
2. **Esta rama** (regla, cron, tier): con el visto bueno de Fabrizio, después de la migración y antes de las 10:10 UTC de la
   mañana en que se quiera recalcular.
3. **Los textos** (rama de diseño): con la regla, cuando se encienda.

Mientras la cola recalcula, el mapa con la regla (solo cuentas de prueba: el interruptor está en «prueba») mezcla niveles de
las dos versiones; la mañana siguiente, con la cola en cero, queda entero en la versión nueva.
