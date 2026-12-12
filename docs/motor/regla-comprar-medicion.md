# La regla nueva de Comprar · medición (sin construir)

> Rama `claude/regla-comprar-medicion` (sale de `claude/recorrido-p1`). Medición pedida por Fabrizio el 12-dic-2026: la regla del
> activo (`nivel_activo`, `g_empate` en `avisos_evaluados`, cron `activo-avisos`) como veredicto del mapa, con lo que se pone al mes
> en el perfil (láminas 19, 19a y 19b). Nada de este documento cambia código, motor ni base.

## Resumen (5 líneas)

1. **Con la regla, el mapa pasa de 4.217 a 3.936 Comprar (−6,7 %)** y cambia el veredicto de 4.524 de los 18.681 usados (24,2 %): Santiago pierde 705 y Ñuñoa, Providencia, Las Condes y Vitacura ganan entre 74 y 157 cada una. *(Verificado.)*
2. **El flujo en el perfil casi no apaga nada:** el 79,5 % de los Comprar de la regla se paga solo con pie 20 %, y quien acepta poner $100.000 al mes ve en color el 92,8 %. *(Verificado.)*
3. **El informe y el mapa dirían otra cosa en 4.521 avisos (24,2 %) si el informe sigue como hoy:** todos caerían en el aviso de cambio antes de cobrar. La salida es que el informe abra con el veredicto de la regla y deje el financiamiento como segunda capa. *(Verificado lo medido; la propuesta es supuesta.)*
4. **La TIR de la plata propia (pie 20 %) supera a la del depto sin crédito en 3,7 puntos en el pesimista y nunca baja de 5 % en un Comprar de la regla.** La del depto queda bajo 5 % en 39 de 300, porque la regla la mide contra 4,64 % y no contra 5 %. *(Verificado en una muestra de 300.)*
5. **Ordenar por el puntaje de hoy deja los mismos 3 primeros en las 25 comunas; la holgura de la regla, solo 47 %.** Recomiendo el puntaje como orden, sin mostrarlo. **Ojo, fuera de este encargo: la lectura de avisos de venta no escribe desde el 08-dic** (abajo). *(Verificado.)*

> **Antes de leer las cifras: la lectura de avisos de venta no escribe desde el 08-dic-2026** (`backfill-toctoc` y `scrape-nuevos`,
> cuatro fallas seguidas por «Map: token vacío»; `cron_estado`). Todos los usados activos tienen `scraped_at` del 08-dic. Esta
> medición es sobre los datos de esa noche, y **la ventana de 7 días del mapa vence el 15-dic**: si la lectura no vuelve, el mapa queda
> vacío. La estabilidad del punto 1 desde el 09-dic es la de datos congelados. *(Verificado leyendo `cron_estado` y `scraped_properties`.)*

## FASE 0 · Quién lee el veredicto o el puntaje

Fuente: «noche» = columna de `avisos_evaluados` escrita por el cron `evaluar-avisos` (`veredicto_20`, `score_20`, `veredicto_30`,
las `_25`, `_20_20`, `_20_15`), casi siempre a través de una función SQL. «En vivo» = el motor corre en la solicitud.
Todo lo de esta tabla está **verificado** leyendo el código de esta rama (14ea7075).

### Los de la enumeración

| Lugar | De dónde lo lee | Qué tendría que cambiar |
|---|---|---|
| Mapa (pines, capas, conteo «convienen») | Noche: `explorar_mapa_todos`, `explorar_mapa`, `explorar_pines`, `explorar_universo_liviano` (`portal-servidor.ts`, `servidor.ts`); el conteo de la noche lo guarda el cron `evaluar-avisos` (`convienen-guardado.ts`) | Las funciones pasan a filtrar y colorear por `nivel_activo`; el gris por aporte del perfil es nuevo (hoy no existe); quitar el puntaje del pin y de la leyenda |
| Tarjeta del pin | Noche (las mismas funciones) y **en vivo** cuando la persona cambia pie o plazo: `/api/explorar/recalcular` (sonda del motor) | La tarjeta muestra Comprar sin puntaje y el costo mensual siempre; la sonda en vivo tendría que devolver el nivel de la regla, no el veredicto del motor |
| Comparación del mapa | Noche o en vivo según la fuente (`franco-conversa/comparar-mapa-servidor.ts`: `veredicto_${suf}` / recálculo) | La fila «Veredicto» deja el «· 85»; la frase de quién gana (`quienGana`) ordena hoy por clase y por score |
| Franco en el mapa | Noche: `asesoria_candidatos` (`asesoria/servidor.ts`, `franco-conversa/datos-servidor.ts`) | La función filtra `veredicto_20 = 'COMPRAR'` (y `_25`, `_20_20`, `_20_15`): pasa a `nivel_activo`; la TIR aparece como «Ganancia al año (TIR)» donde Franco la explica |
| Franco en el depto | En vivo: lee los `results` del informe (`franco-conversa/depto/depto-abierto.ts`) | Sigue al informe (punto 4) |
| Sus 3 | Noche: `asesoria_candidatos` (`/api/asesoria/tres`) | Igual que Franco en el mapa; ordena por score: decidir el orden sin puntaje |
| Guardados | Noche: `veredicto_20`, `score_20`, `flujo_20` (`explorar/guardados-servidor.ts`) | La fila y la comparación dicen «Comprar · 84»: sin puntaje; el gris por aporte |
| Semanal | Noche: `semanal_candidatos`, `semanal_candidatos_str` (ordenan por `score_20`/`score_30`); los ítems guardan veredicto y score; correo `email/correo-semanal.ts` | Orden y filtro por la regla; el correo dice el veredicto y el flujo |
| Aviso inmediato | Noche: `inmediato_candidatos`, `inmediato_candidatos_str`; correo `email/correo-inmediato.ts` | Igual que el semanal |
| Guía | Noche: `guia_candidatos` (`guia/guia-servidor.ts`); «Analizar este» en vivo | Filtro por la regla; el cobro (abajo) |
| Invierte con Franco | Noche: `veredicto_20`/`score_20` en `invierte-v2/perfil-servidor.ts`, `depto-servidor.ts`, `vigilancia-servidor.ts`, `lectura-franco-servidor.ts`, `invierte/invierte-servidor.ts`; `invierte_alternativas` (`ev.veredicto_20 = 'COMPRAR'`) y `deptos_candidatos` | Las alternativas y la vigilancia pasan a la regla; decidir si la vigilancia avisa por cambio de nivel |
| Informe | En vivo: el motor con el financiamiento de la persona (`results.veredicto`, `francoScore`) | Punto 4: que no contradiga al mapa |
| Cobro | Mezcla: lo mostrado (noche o pantalla) contra el veredicto de hoy con el mismo cuerpo, en vivo (`guia/cobro-mostrado.ts`, `analizar-una-vez.ts`, `semanal-str.ts`) | Si el mapa pasa a la regla y el informe no, el aviso de cambio y la devolución saltarían en masa (punto 4) |

### Los que la enumeración no nombra (entran al inventario el 12-dic-2026, OK de Fabrizio)

| Lugar | De dónde lo lee | Qué tendría que cambiar |
|---|---|---|
| **/deptos y la primera selección** (puerta B: `PrimeraSeleccion.tsx`, `/api/deptos/alta`, `/correo`, `/entrar`, `/google`, `/respuesta`, `auth/callback`) | Noche: `deptos_candidatos`, `deptos_conteo` (`deptos/servidor.ts`); `deptos/primeros-servidor.ts` ordena por score | Filtro, conteo y orden por la regla |
| **Landing** (el número del hero, «cuántos convienen») | Noche: el conteo que guarda el cron (`landing-vivo.ts` › `convienen-guardado.ts`) | El número cambia con la regla |
| **El inicio del dashboard** («sin oferta», mapa de la casa) | Noche: `deptos_conteo` (`casa/sin-oferta-servidor.ts`), `explorar/servidor.ts` (`casa/mapa-casa-servidor.ts`) | Conteo por la regla |
| **El enlace compartido de un depto** (`/explorar` con enlace, vista previa) | Noche, con caché de diez minutos (`explorar/compartir-servidor.ts`, `compartido-hoja.tsx`, `compartido-caido.tsx`) | La hoja dice el veredicto y el puntaje |
| **La capa Negociar** | Noche: `explorar_negociar` (`veredicto_20`/`_30`, `score`) | Punto 6: qué es Ajustar con precio objetivo |
| **Avísame / cuenta / abierto del mapa** (`/api/explorar/avisame`, `/cuenta`, `/abierto`) | Noche, por `portal-servidor.ts` | Siguen al mapa |
| **Publicadores** (`/admin/invierte`, cron `relleno-publicadores`) | Noche: `recontar_publicadores` y `relleno_publicadores_candidatos` cuentan y ordenan «los que convienen» por `veredicto_20`/`score_20` | **Cifra viva: sigue al mapa.** `publicadores.avisos_convienen` se recuenta y se pisa cada vez; el relleno ordena su cola con `veredicto_20 = 'COMPRAR'` y `score_20`. Las dos funciones pasan a `nivel_activo` |
| **El cierre de bajas** (cron `evaluar-avisos`, `backfill-toctoc`, `scrape-unidades-nuevas`) | Noche: `cerrar_bajas` copia `veredicto_20`, `score_20` y `veredicto_30` a `bajas_avisos` y borra la fila de `avisos_evaluados` | **Registro histórico: no se toca.** Guarda qué decía Franco del aviso el día que se dio de baja. Si se quiere el mismo registro con la regla, se suma `nivel_activo` como columna nueva sin cambiar las de hoy (SQL aparte, no se propone ahora) |

El informe de cada persona (dashboard, PDF, correo «tu análisis está listo») lee el veredicto del informe, no el del mapa: va con el
punto 4.

## Cómo se midió

- **El universo:** los usados son exactamente los que dibuja el mapa, leídos de la misma función (`explorar_mapa_todos`, con pie 20 y con pie 30, todas las comunas y la ventana semanal): 18.681 avisos, ya sin arriendo sospechoso, sin precio bajo el radio y sin despublicados. Los nuevos no están en el mapa (la función pide `condicion` distinta de `nuevo`), así que se leen aparte con los mismos filtros, sin la ventana: son 1.348. *(Verificado.)*
- **La regla:** `nivel_activo` tal como la escribió el cron `activo-avisos` el 12-dic a las 05:55 UTC (versión `activo-2026-12-02`, cola en cero). *(Verificado.)*
- **El informe:** el motor corrió en esta máquina, en vivo, con la misma cadena que el cron y que «Analizar este» (`avisoYCandidato` › `contextoDeFila` › `respuestasDeAviso` › `payloadDeAviso` › `runAnalysis`), con la UF y la tasa de hoy (UF 41.526, 4,14 %). Coincide con el veredicto de la noche en el 99,2 % de los avisos con pie 20 y en el 98,7 % con pie 30. *(Verificado.)* Que el informe de una persona use exactamente este cuerpo, con su financiamiento por defecto, es *supuesto*: es el de «Analizar este» y el de la guía, pero no el del wizard de punta a punta.
- **Los scripts**, todos de lectura, están en `scripts/analisis/regla-comprar/`: `01-universo.ts` (lecturas paginadas o por listas de 100 ids), `02-tablas.ts`, `03-motor.ts` (sin base, salvo leer filas), `04-golden.ts` y `05-tablas-motor.ts`. Ninguno escribe en una tabla, ninguno llama a la API de Anthropic y ninguno lee fichas.
- **Corte de los datos:** la lectura de avisos de venta del 08-dic (aviso de arriba).

## 1 · Cambios de veredicto

#### 1 · usados · pie 20 (18.681 avisos; cambian 4.524, 24,2 %)
| veredicto del mapa \ regla | Comprar | Ajustar | No conviene | sin nivel | total |
| --- | --- | --- | --- | --- | --- |
| COMPRAR | 3.307 | 910 | 0 | 0 | 4.217 |
| AJUSTA SUPUESTOS | 628 | 4.670 | 270 | 0 | 5.568 |
| BUSCAR OTRA | 1 | 2.715 | 6.180 | 0 | 8.896 |
| total | 3.936 | 8.295 | 6.450 | 0 | 18.681 |

#### 1 · usados · pie 30 (18.681 avisos; cambian 4.338, 23,2 %)
| veredicto del mapa \ regla | Comprar | Ajustar | No conviene | sin nivel | total |
| --- | --- | --- | --- | --- | --- |
| COMPRAR | 3.778 | 1.914 | 2 | 0 | 5.694 |
| AJUSTA SUPUESTOS | 158 | 4.416 | 299 | 0 | 4.873 |
| BUSCAR OTRA | 0 | 1.965 | 6.149 | 0 | 8.114 |
| total | 3.936 | 8.295 | 6.450 | 0 | 18.681 |

#### 1 · nuevos · pie 20 (1.348 avisos; cambian 362, 26,9 %)
| veredicto del mapa \ regla | Comprar | Ajustar | No conviene | sin nivel | total |
| --- | --- | --- | --- | --- | --- |
| COMPRAR | 14 | 3 | 1 | 0 | 18 |
| AJUSTA SUPUESTOS | 22 | 346 | 320 | 0 | 688 |
| BUSCAR OTRA | 0 | 16 | 626 | 0 | 642 |
| total | 36 | 365 | 947 | 0 | 1.348 |

Ningún aviso del universo queda sin nivel: la cola del cron está en cero. *(Verificado.)* Con pie 30, el veredicto de hoy tiene 5.694 Comprar, porque el pie más alto mejora el flujo. La regla no mira el pie, así que sus 3.936 son los mismos con pie 20 y con pie 30.

#### 1 · Por comuna (usados del mapa, pie 20)
| comuna | avisos | Comprar hoy | Comprar regla | diferencia | en los dos | salen | entran |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Santiago | 4.948 | 1.675 | 970 | -705 | 970 | 705 | 0 |
| Estación Central | 1.439 | 555 | 481 | -74 | 477 | 78 | 4 |
| Las Condes | 2.244 | 198 | 303 | 105 | 194 | 4 | 109 |
| Independencia | 821 | 315 | 271 | -44 | 270 | 45 | 1 |
| Ñuñoa | 1.933 | 107 | 264 | 157 | 107 | 0 | 157 |
| San Miguel | 1.125 | 214 | 215 | 1 | 195 | 19 | 20 |
| Providencia | 1.111 | 103 | 209 | 106 | 99 | 4 | 110 |
| La Florida | 842 | 162 | 193 | 31 | 155 | 7 | 38 |
| Vitacura | 1.031 | 118 | 192 | 74 | 115 | 3 | 77 |
| Quinta Normal | 384 | 159 | 159 | 0 | 156 | 3 | 3 |
| La Cisterna | 499 | 94 | 125 | 31 | 93 | 1 | 32 |
| Lo Barnechea | 428 | 45 | 89 | 44 | 45 | 0 | 44 |
| Recoleta | 263 | 80 | 79 | -1 | 77 | 3 | 2 |
| Macul | 555 | 88 | 73 | -15 | 69 | 19 | 4 |
| Maipú | 169 | 73 | 70 | -3 | 70 | 3 | 0 |
| San Joaquín | 190 | 47 | 52 | 5 | 45 | 2 | 7 |
| Puente Alto | 74 | 35 | 37 | 2 | 35 | 0 | 2 |
| Pudahuel | 67 | 31 | 29 | -2 | 29 | 2 | 0 |
| Conchalí | 60 | 35 | 28 | -7 | 28 | 7 | 0 |
| Quilicura | 41 | 27 | 23 | -4 | 23 | 4 | 0 |
| Peñalolén | 100 | 21 | 21 | 0 | 21 | 0 | 0 |
| Renca | 29 | 17 | 16 | -1 | 16 | 1 | 0 |
| Huechuraba | 164 | 4 | 13 | 9 | 4 | 0 | 9 |
| Cerrillos | 41 | 8 | 12 | 4 | 8 | 0 | 4 |
| La Reina | 123 | 6 | 12 | 6 | 6 | 0 | 6 |

**Lectura:** la regla saca Comprar donde el depto se paga solo con crédito, pero su venta al año 10 no sostiene la TIR (Santiago −705, Estación Central −74, Independencia −44, con un freno de Santiago de −0,61 puntos). Los suma donde el arriendo no paga el dividendo pero el activo rinde (Ñuñoa +157, Providencia +106, Las Condes +105, Vitacura +74, Lo Barnechea +44). *(Verificado lo contado; la causa es una lectura de las columnas `valor_medio_testigo` y `g_pesimista`.)*

#### 1 · Estabilidad noche a noche (activo_comparacion_diaria; todos los avisos de venta activos con evaluación, no solo el mapa)
| noche | avisos | distintos del mapa | usado|Comprar | usado|Ajustar | usado|No conviene | nuevo|Comprar | nuevo|Ajustar | nuevo|No conviene |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-02 | 21.290 | 5.265 | 4.404 | 8.742 | 6.593 | 47 | 418 | 1.086 |
| 2026-12-03 | 21.041 | 5.190 | 4.321 (-83) | 8.637 (-105) | 6.542 (-51) | 47 (+0) | 411 (-7) | 1.083 (-3) |
| 2026-12-04 | 21.150 | 5.163 | 4.302 (-19) | 8.676 (+39) | 6.658 (+116) | 47 (+0) | 404 (-7) | 1.063 (-20) |
| 2026-12-05 | 21.146 | 5.165 | 4.286 (-16) | 8.660 (-16) | 6.691 (+33) | 47 (+0) | 402 (-2) | 1.060 (-3) |
| 2026-12-06 | 21.140 | 5.160 | 4.279 (-7) | 8.675 (+15) | 6.683 (-8) | 47 (+0) | 402 (+0) | 1.054 (-6) |
| 2026-12-07 | 21.123 | 5.163 | 4.277 (-2) | 8.671 (-4) | 6.681 (-2) | 47 (+0) | 399 (-3) | 1.048 (-6) |
| 2026-12-08 | 21.111 | 5.158 | 4.274 (-3) | 8.670 (-1) | 6.676 (-5) | 47 (+0) | 398 (-1) | 1.046 (-2) |
| 2026-12-09 | 21.075 | 5.156 | 4.265 (-9) | 8.666 (-4) | 6.676 (+0) | 47 (+0) | 398 (+0) | 1.023 (-23) |
| 2026-12-10 | 21.047 | 5.135 | 4.262 (-3) | 8.669 (+3) | 6.676 (+0) | 47 (+0) | 398 (+0) | 995 (-28) |
| 2026-12-11 | 21.020 | 5.130 | 4.262 (+0) | 8.669 (+0) | 6.676 (+0) | 46 (-1) | 383 (-15) | 984 (-11) |
| 2026-12-12 | 21.004 | 5.128 | 4.256 (-6) | 8.669 (+0) | 6.676 (+0) | 43 (-3) | 379 (-4) | 981 (-3) |

**Cómo leer la estabilidad.** La tabla guarda conteos por nivel, no el nivel de cada aviso noche a noche, así que lo que se ve es cuánto se mueve cada conteo, no cuántos avisos cambiaron de nivel. *(Verificado: `activo_comparacion_diaria` no guarda avisos.)*
- Del 02 al 03-dic se mueve 1 a 2 %, la primera noche con la cola.
- Del 04 al 08-dic se mueve menos de 0,4 % por noche.
- Desde el 09-dic los usados no se mueven porque no entran datos nuevos (el aviso de arriba): esas noches no prueban estabilidad.

Medir cuántos avisos cambian de nivel uno a uno pide guardar el nivel por noche, y eso no existe hoy.

## 2 · El flujo en el perfil

#### 2 · pie 20 %, 30 años: Comprar de la regla (usados del mapa) = 3.936; se pagan solos 3.129 (79,5 %)
| quiere poner hasta | en color | % | en gris | % |
| --- | --- | --- | --- | --- |
| $0 | 3.129 | 79,5 % | 807 | 20,5 % |
| $25.000 | 3.317 | 84,3 % | 619 | 15,7 % |
| $50.000 | 3.460 | 87,9 % | 476 | 12,1 % |
| $75.000 | 3.563 | 90,5 % | 373 | 9,5 % |
| $100.000 | 3.653 | 92,8 % | 283 | 7,2 % |
| $150.000 | 3.785 | 96,2 % | 151 | 3,8 % |
| $200.000 | 3.860 | 98,1 % | 76 | 1,9 % |
| $300.000 | 3.915 | 99,5 % | 21 | 0,5 % |

Lo que se pone al mes (todos los Comprar, 0 si se paga solo): p25 $0 · mediana $0 · p75 $0. Solo los que ponen algo (807): p25 $27.726 · mediana $67.293 · p75 $125.875.

#### 2 · pie 30 %, 30 años: Comprar de la regla (usados del mapa) = 3.936; se pagan solos 3.781 (96,1 %)
| quiere poner hasta | en color | % | en gris | % |
| --- | --- | --- | --- | --- |
| $0 | 3.781 | 96,1 % | 155 | 3,9 % |
| $25.000 | 3.873 | 98,4 % | 63 | 1,6 % |
| $50.000 | 3.910 | 99,3 % | 26 | 0,7 % |
| $75.000 | 3.923 | 99,7 % | 13 | 0,3 % |
| $100.000 | 3.929 | 99,8 % | 7 | 0,2 % |
| $150.000 | 3.936 | 100,0 % | 0 | 0,0 % |
| $200.000 | 3.936 | 100,0 % | 0 | 0,0 % |
| $300.000 | 3.936 | 100,0 % | 0 | 0,0 % |

Lo que se pone al mes (todos los Comprar, 0 si se paga solo): p25 $0 · mediana $0 · p75 $0. Solo los que ponen algo (155): p25 $8.601 · mediana $20.859 · p75 $36.274.

«Se pagan solos» es flujo de la noche ≥ 0; «lo que se pone al mes» es −flujo cuando es negativo. Los cortes son los de `aporte.ts`. *(Verificado.)* Los nuevos tienen 36 Comprar de la regla y se pueden contar igual; el mapa no los dibuja.

## 3 · Cuál TIR va en la tabla de Franco

#### 3 · Las dos TIR (muestra de 300 Comprar de la regla, semilla 20261212; mediana, p10 a p90)
| g (escenario) | TIR del depto sin crédito | TIR de la plata propia (pie 20 %, 30 años) | plata propia − sin crédito, en puntos: mediana · p10 · p90 |
| --- | --- | --- | --- |
| 1 % | 5,88 % (4,89 a 8,37) | 9,54 % (6,68 a 15,74) | 3,67 · 1,77 · 7,46 |
| 3 % | 7,88 % (6,91 a 10,39) | 14,48 % (11,97 a 19,86) | 6,54 · 5,01 · 9,78 |
| 5 % | 9,90 % (8,89 a 12,42) | 18,66 % (16,35 a 23,60) | 8,80 · 7,39 · 11,56 |

En el pesimista (g = 1 %), la de la plata propia queda bajo 5 % en 0 de 300 (0,0 %) y negativa en 0. La del depto sin crédito queda bajo 5 % en 39.

- **Qué se calculó:** la TIR a 10 años con `regla-activo` › `tirConG`, la misma función del cron. La venta es el valor del medio guardado × (1 + g)^10, con los gastos de compra y venta de la regla. «Sin crédito» es el motor con pie 100 %; «plata propia» es el motor con pie 20 % a 30 años y la tasa de hoy. *(Verificado.)*
- **g sin freno:** los tres escenarios usan g = 1, 3 y 5 % sin el freno de la comuna, como se pidió. La regla usa 1 % + freno como pesimista.
- **Por qué hay 39 bajo 5 % siendo Comprar:** la regla exige llegar a la tasa del mapa + 0,5 (4,64 %), no a 5 %, y con el freno de la comuna el pesimista baja de 1 %. Por eso un Comprar puede tener la TIR sin crédito entre 4,64 y 5 % con g = 1 %. *(Verificado: la definición está en `regla-activo.ts`.)*

**Recomendación:** en la tabla de Franco, «Ganancia al año (TIR)» va como la del depto sin crédito. Es la que decide el veredicto, no depende del pie de cada persona y no infla el número con el apalancamiento: la de la plata propia es 3,7 a 8,8 puntos más alta según el escenario, y la prende el crédito, no el depto. La de la plata propia puede ir en el informe, junto al financiamiento de la persona.

## 4 · El informe contra el mapa

#### 4 · Informe en vivo (pie 20, 30 años) contra la regla: dirían otra cosa 4.521 de 18.681 (24,2 %)
| mapa con la regla \ informe | COMPRAR | AJUSTA SUPUESTOS | BUSCAR OTRA |
| --- | --- | --- | --- |
| Comprar | 3.271 | 663 | 2 |
| Ajustar | 853 | 4.694 | 2.748 |
| No conviene | 0 | 255 | 6.195 |

#### 4 · Informe en vivo (pie 30, 30 años) contra la regla: dirían otra cosa 4.328 de 18.681 (23,2 %)
| mapa con la regla \ informe | COMPRAR | AJUSTA SUPUESTOS | BUSCAR OTRA |
| --- | --- | --- | --- |
| Comprar | 3.756 | 180 | 0 |
| Ajustar | 1.813 | 4.422 | 2.060 |
| No conviene | 1 | 274 | 6.175 |

**La regla de no cobrar** (`guia/cobro-mostrado.ts`) toma por distinto cualquier otro veredicto, en cualquier dirección. Si el mapa pasa a la regla y el informe sigue como hoy:
- 4.521 avisos con pie 20 (24,2 %) y 4.328 con pie 30 (23,2 %) caen en el aviso de cambio antes de cobrar, o en la devolución si se crea sin aviso. *(Verificado, sobre todos los usados del mapa.)* Cuántos de ellos llegaría a analizar alguien no se sabe.
- **El caso más delicado:** 663 avisos que el mapa mostraría como Comprar y el informe diría Ajusta supuestos, más 2 que diría Buscar otra (pie 20).

**Propuesta, sin construir, para que no se contradigan:**
1. **El informe abre con el veredicto del depto, que es el de la regla** (`nivel_activo` calculado en vivo con `calcularActivo`, la misma función del cron) y su TIR sin crédito. Con eso dice lo mismo que el mapa, salvo cuando los datos cambiaron desde la noche: la misma situación que hoy cubre el aviso de cambio.
2. **El financiamiento pasa a ser la segunda capa:** «Con tu pie y tu plazo pones $X al mes» contra lo que la persona dijo en su perfil, el mismo gris que el mapa, y el Franco Score como lectura del depto con tu crédito, no como veredicto.
3. **El cobro compara regla contra regla.** Lo mostrado (`Mostrado.veredicto`) sería el nivel de la regla, y el veredicto de hoy, el nivel recalculado. El puntaje deja de contar, como hoy.
4. **El costo:** `calcularActivo` corre el motor una vez más por informe (sin deuda); la bisección del g repite solo la proyección y la salida, no el motor; un Ajustar suma hasta 7 corridas para la rebaja. Aquí, el aviso completo con tres corridas tomó ~60 ms; en Vercel es *supuesto* que sigue bajo un segundo. Además necesita el cap de la celda y el radio, que hoy lee el cron (el cap lee los usados de 180 días: habría que guardarlo por celda).

## 5 · Los frenos

#### 5 · Los cuatro brazos del gate 1 en los Comprar de la regla (3.936, pie 20 %, 30 años, motor en vivo)
| brazo | disparan | % | solo ese brazo |
| --- | --- | --- | --- |
| flujo negativo sobre la mitad del dividendo | 0 | 0,0 % | 0 |
| retorno sobre el pie bajo −30 % | 0 | 0,0 % | 0 |
| tasa de equilibrio imposible | 0 | 0,0 % | 0 |
| sobreprecio comunal con flujo negativo | 6 | 0,2 % | 6 |

Al menos un brazo: 6 (0,2 %). Con pie 30: 0.

Los seis tienen solo el sobreprecio comunal con flujo negativo; ninguno dispara el flujo severo ni el retorno sobre el pie. *(Verificado.)* **Lectura:** hoy el gate 1 casi no toca a los Comprar de la regla. Si una de sus ramas tiene que contar como señal grave, la única que aparece es el sobreprecio comunal, y el anexo 7 ya la había sacado de la recomendación (C2 «sin la señal grave del sobreprecio»).

## 6 · Ajustar con precio objetivo y la capa Negociar

#### 6 · Ajustar de la regla (usados del mapa): 8.295; con precio objetivo (rebaja ≤ 15 %) 6.210 (74,9 %); rebaja sobre 15 % 2.085. Rebaja objetivo: p25 4,9 % · mediana 8,7 % · p75 12,0 %.

La capa Negociar de hoy (Ajusta supuestos con negociado, pie 20): 2.837. De los Ajustar con objetivo, 2.098 están hoy en Negociar. Descuento de Negociar menos rebaja de la regla, en puntos: p10 -8,0 · mediana -1,8 · p90 4,1.

Dónde caen los de Negociar con la regla:
| nivel de la regla | de Negociar | nota |
| --- | --- | --- |
| Comprar | 577 |  |
| Ajustar | 2.239 | 2.098 con objetivo |
| No conviene | 21 |  |
| sin nivel | 0 |  |

- **Qué es la rebaja de la regla:** el precio con el que el activo llega a Comprar con el g pesimista.
- **Qué es el descuento de Negociar:** el que lleva el veredicto de hoy (con crédito y puntaje) a Comprar.
- Por eso no son la misma cifra: la mediana de la diferencia es −1,8 puntos, o sea que Negociar pide un poco menos de rebaja. *(Verificado.)*
- **Cómo calzan:**
  - de los 2.837 de la capa Negociar de hoy, 2.098 siguen como Ajustar con precio objetivo;
  - 577 pasan directo a Comprar;
  - 141 quedan como Ajustar con rebaja sobre 15 %;
  - 21 pasan a No conviene.
- **Alcance:** la regla da precio objetivo a 6.210 Ajustar, más del doble que la capa de hoy. *(Verificado.)*

## 7 · Golden Set

Tasa 4,14 %, umbral 4,64 %; UF y fecha del Golden.

| caso | comuna | condición | veredicto de hoy | valor base | g de empate | g pesimista · normal | regla | cambia | rebaja para Comprar | flujo pie 20 % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GS-1 | Ñuñoa | usado | COMPRAR · 87 | UF 4.388 (radio) | -6,09 % | 1,00 · 3,00 % | Comprar | no | — | 270.806 |
| GS-2 | Las Condes | usado | COMPRAR · 70 | UF 2.866 (radio) | 0,58 % | 1,00 · 3,00 % | Comprar | no | — | -48.166 |
| GS-3 | Recoleta | usado | AJUSTA SUPUESTOS · 63 | UF 2.600 (precio) | -0,16 % | 0,84 · 2,84 % | Comprar | **sí** | — | 79.081 |
| GS-4 | Macul | usado | BUSCAR OTRA · 35 | UF 2.999 (ingreso) | 5,38 % | 0,85 · 2,85 % | No conviene | no | — | -257.230 |
| GS-5 | Peñalolén | usado | AJUSTA SUPUESTOS · 61 | UF 3.000 (precio) | 1,16 % | 1,00 · 3,00 % | Ajustar | no | 3,3 % | -25.385 |
| GS-6 | Ñuñoa | usado | BUSCAR OTRA · 27 | UF 4.758 (ingreso) | 4,07 % | 1,00 · 3,00 % | No conviene | no | — | -355.199 |
| GS-7 | Santiago | usado | BUSCAR OTRA · 31 | UF 2.139 (ingreso) | 6,81 % | 0,39 · 2,39 % | No conviene | no | — | -210.889 |
| GS-PC1 | Santiago | usado | BUSCAR OTRA · 44 | UF 4.000 (menor: precio) | 1,58 % | 0,39 · 2,39 % | Ajustar | **sí** | más de 15 % | -114.299 |
| GS-PC2 | Santiago | usado | COMPRAR · 78 | UF 4.000 (menor: precio) | -2,07 % | 0,39 · 2,39 % | Comprar | no | — | 366.952 |
| GS-PJ | Santiago | usado | AJUSTA SUPUESTOS · 70 | UF 2.080 (menor: precio) | 0,53 % | 0,39 · 2,39 % | Ajustar | no | 3,0 % | 26.446 |
| BE-caprate | San Miguel | usado | COMPRAR · 86 | UF 2.600 (menor: precio) | -3,25 % | 1,00 · 3,00 % | Comprar | no | — | 342.795 |
| BE-patrimonio | Macul | usado | BUSCAR OTRA · 34 | UF 2.866 (menor: ingreso) | 6,79 % | 0,85 · 2,85 % | No conviene | no | — | -325.170 |
| BE-sensibilidad | Recoleta | usado | COMPRAR · 75 | UF 2.700 (menor: precio) | -0,34 % | 0,84 · 2,84 % | Comprar | no | — | 97.692 |

**Cambian de veredicto con la regla:** *(verificado, con las funciones de producción y el freno de hoy en `sii_freno_comuna`)*
- **GS-3** (Recoleta) pasa de Ajusta supuestos a **Comprar**: su g de empate (−0,16 %) queda bajo el pesimista de Recoleta (0,84 %).
- **GS-PC1** (Santiago) pasa de Buscar otra a **Ajustar**, con una rebaja para Comprar de más de 15 %, así que sin precio objetivo.

**El que no debe cambiar: GS-2** (Las Condes, Comprar · 70, pone $48.166 al mes) **sigue Comprar.** Es el caso de un Comprar que no se paga solo: la regla no lo castiga por el flujo y el perfil lo pondría en gris a quien quiera poner menos de $50.000. Los otros diez casos conservan su nivel.

**Frente al anexo 9 (02-dic)** cambian dos cosas:
- Los frenos se recalcularon: Recoleta pasa a −0,16, Macul a −0,15 y Santiago a −0,61, donde antes eran 0, 0 y −0,79.
- GS-PJ sigue en Ajustar, pero su rebaja para Comprar baja de 5,5 % a 3,0 %.

## 8 · Diez fichas

Las cifras que mostraría la tarjeta de la lámina 19, con pie 20 % y 30 años, del motor en vivo (semilla fija por grupo). *Supuesto:* que la tarjeta muestra estas cifras con estos nombres. No tengo la lámina; los rótulos siguen el pedido:
- «Rinde al año (bruto)» = arriendo × 12 / precio.
- «Costo mensual» = egresos del mes del motor: dividendo, gastos comunes, contribuciones, mantención y vacancia.
- «Lo que pones» = el flujo.


| grupo | aviso | comuna | tipología | precio | mapa hoy → regla | arriendo | rinde al año (bruto) | costo mensual | lo que pones | precio objetivo | g de empate · pesimista |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ajustar → Comprar | F-59269 | Las Condes | 2D · 62 m² | UF 7.501 | AJUSTA SUPUESTOS · 70 → Comprar | $1.429.000 | 5,5 % | $1.468.323 (dividendo $1.209.901, GGCC $136.000) | Pones $39.323 al mes | — | 0,87 % · 1,00 % |
| Ajustar → Comprar | F-20402 | Las Condes | 4D · 130 m² | UF 8.901 | AJUSTA SUPUESTOS · 65 → Comprar | $1.578.000 | 5,1 % | $1.755.876 (dividendo $1.435.741, GGCC $286.000) | Pones $177.876 al mes | — | 0,91 % · 1,00 % |
| Ajustar → Comprar | F-24021 | Ñuñoa | 2D · 84 m² | UF 5.401 | AJUSTA SUPUESTOS · 62 → Comprar | $867.000 | 4,6 % | $1.034.869 (dividendo $871.124, GGCC $151.000) | Pones $167.869 al mes | — | 0,57 % · 1,00 % |
| Comprar → Ajustar | F-90135 | Santiago | 2D · 71 m² | UF 3.150 | COMPRAR · 72 → Ajustar | $570.000 | 5,2 % | $593.946 (dividendo $508.156, GGCC $128.000) | Pones $23.946 al mes | conviene desde UF 3.062 (−2,8 %) | 0,74 % · 0,39 % |
| Comprar → Ajustar | F-23548 | Santiago | 1D · 30 m² | UF 1.824 | COMPRAR · 71 → Ajustar | $327.000 | 5,2 % | $329.004 (dividendo $294.252, GGCC $54.000) | Pones $2.004 al mes | conviene desde UF 1.646 (−9,8 %) | 0,99 % · 0,39 % |
| Comprar → Ajustar | F-21880 | Santiago | 1D · 60 m² | UF 2.580 | COMPRAR · 73 → Ajustar | $471.000 | 5,3 % | $478.829 (dividendo $416.205, GGCC $108.000) | Pones $7.829 al mes | conviene desde UF 2.495 (−3,3 %) | 0,81 % · 0,39 % |
| Comprar que pone más de $100.000 | F-97783 | Vitacura | 2D · 290 m² | UF 21.003 | AJUSTA SUPUESTOS · 72 → Comprar | $4.009.000 | 5,5 % | $4.272.147 (dividendo $3.387.705, GGCC $638.000) | Pones $263.147 al mes | — | 0,14 % · 1,00 % |
| Comprar que pone más de $100.000 | F-65568 | Vitacura | 2D · 156 m² | UF 12.402 | AJUSTA SUPUESTOS · 68 → Comprar | $2.296.000 | 5,3 % | $2.481.437 (dividendo $2.000.359, GGCC $343.000) | Pones $185.437 al mes | — | 0,44 % · 1,00 % |
| nuevo | sin código (obra nueva) | Vitacura | 3D · 126 m² | UF 15.764 | AJUSTA SUPUESTOS · 65 → Comprar | $2.666.670 | 4,9 % | $3.013.373 (dividendo $2.542.641, GGCC $277.000) | Pones $346.703 al mes | — | 0,72 % · 1,00 % |
| nuevo | sin código (obra nueva) | Vitacura | 3D · 161 m² | UF 14.900 | AJUSTA SUPUESTOS · 69 → Comprar | $2.671.820 | 5,2 % | $2.976.208 (dividendo $2.403.283, GGCC $0) | Pones $304.388 al mes | — | 0,28 % · 1,00 % |

- **Los grupos se pisan:** los dos «Comprar que pone más de $100.000» salieron de Ajusta supuestos, y dos de los «Ajustar → Comprar» también ponen más de $100.000. Es la forma del cambio: lo que entra a Comprar con la regla es, sobre todo, el depto caro de las comunas del oriente.
- **El g de los Comprar → Ajustar** queda sobre el pesimista de Santiago (0,39 %), aunque bajo el 1 % sin freno: los saca el freno de la comuna.
- **Las dos fichas de obra nueva:** no tienen código F porque la obra nueva no está en el mapa, y una no trae gastos comunes en el aviso.

## A · El número de la landing

#### A · La landing: guardado por la noche 4.217 (2026-12-12T08:20:21.223Z); Comprar del mapa hoy (contado aquí) 4.217; con la regla 3.936 (-281, -6,7 %).

La regla no depende del pie, así que el número es el mismo con pie 20 y con pie 30. Si el número de la landing tuviera que contar solo los que se ven en color con el perfil por defecto, dependería de ese perfil: con $0, por ejemplo, serían 3.129. *(Verificado lo contado.)*

## B · El orden

#### B · Los 3 primeros por comuna (25 comunas con Comprar; los 3 de hoy = Comprar del mapa por puntaje)
| orden sobre los Comprar de la regla | coinciden con los 3 de hoy | de | % | comunas con los mismos 3 |
| --- | --- | --- | --- | --- |
| puntaje de hoy | 75 | 75 | 100,0 % | 25 |
| holgura de la regla | 35 | 75 | 46,7 % | 2 |
| lo que se pone al mes | 29 | 75 | 38,7 % | 1 |

- **Los 3 de hoy:** los Comprar del mapa por puntaje, que es lo que hacen `deptos_candidatos` y `asesoria_candidatos`.
- **La holgura:** el g pesimista menos el g de empate de cada aviso.
- **Lo que se pone al mes:** el flujo con pie 20 %, de más a menos.

*(Verificado.)* Con el puntaje coinciden los 75 lugares porque los tres primeros de hoy de cada comuna también son Comprar con la regla.

**Recomendación: el puntaje de hoy como orden, sin mostrarlo.**
- No mueve a nadie de los primeros lugares.
- Ya mezcla flujo, rentabilidad y riesgo.
- Ordenar por holgura premia los deptos de comunas sin freno y con g de empate muy negativo, que suelen ser los que se pagan solos, y cambia más de la mitad de los primeros lugares.

Si Fabrizio prefiere que el orden salga de la regla, la holgura es la que tiene más sentido; lo que se pone al mes ya lo filtra el perfil.

## C · Los enlaces compartidos

#### C · Enlaces compartidos firmados: 30 firmas de 11 avisos; 7 avisos siguen en el mapa; de ellos cambian de veredicto con la regla 3 (3 firmas).

- **Qué se cuenta:** solo los enlaces firmados (`firmas_compartido`; la firma no vence). Un enlace sin firma no queda registrado y no se puede contar.
- **Qué es «vivo»:** que el aviso siga en el mapa de hoy.
- **Qué no se leyó:** ningún dato de personas, solo `aviso_id`.

*(Verificado.)*

## Lo verificado y lo supuesto

- **Verificado** (leído de la base o calculado con el código de producción el 12-dic-2026): los puntos 1, 2, 3, 4, 5, 6, 7, A, B y C, y el control del motor en vivo contra la noche.
- **Supuesto:**
  - que el informe de una persona usa el mismo cuerpo que «Analizar este»;
  - los rótulos y las cifras de la tarjeta de la lámina 19;
  - el tiempo de `calcularActivo` en Vercel;
  - que el número de la landing sigue contando todos los Comprar y no solo los que se ven en color.
- **No medido:**
  - cuántos avisos cambian de nivel noche a noche uno por uno (no se guarda);
  - la estabilidad después del 08-dic (datos congelados);
  - los nuevos en el punto 3.

## Decisiones para Fabrizio

1. **¿Qué TIR va en la tabla de Franco?** Recomiendo la del depto sin crédito.
2. **¿Cómo se ordena el mapa, /deptos y sus 3?** Recomiendo el puntaje de hoy, sin mostrarlo.
3. **¿El informe abre con el veredicto de la regla y deja el financiamiento como segunda capa?** Recomiendo que sí, con el cobro comparando regla contra regla.
4. **¿El número de la landing cuenta todos los Comprar o solo los que se ven en color?** Recomiendo todos: es una cifra del mercado, no de la persona.
5. **¿El sobreprecio comunal con flujo negativo cuenta como señal grave?** Recomiendo que no: toca 6 avisos y el anexo 7 ya lo dejó fuera.
6. **¿Se guarda el nivel de cada aviso por noche** para medir la estabilidad uno a uno? Recomiendo que sí, en una tabla aparte, antes de prender la regla.
7. **¿El cierre de bajas suma `nivel_activo` a su registro?** Recomiendo que sí, como columna nueva, cuando se prenda la regla.
