# SII · FASE 0, segunda parte: catastro y ventas

> **Actualizado en [fase0-parte3.md](fase0-parte3.md):** las cifras de esta parte son de las reglas de limpieza `2026-12-01`; la parte 3 agrega vivienda subsidiada, monto de escritura y otros ajustes (reglas `2026-12-01e`), y sus cifras reemplazan a estas.

Fecha: 01-dic-2026. Solo análisis y propuesta: **no se cargó nada en la base**. Los archivos del SII se quedaron en el computador, fuera del repo.

Fuentes medidas:
- Detalle Catastral y rol de cobro de la RM, segundo semestre 2026: 52 comunas.
- Ventas F2890 con corte al 30-10-2026, solo RM: 3.970.081 filas.
- Avisos de venta activos (32.396) y sus evaluaciones (21.554), leídos el 01-dic-2026, solo lectura.

Este documento es interno. Ningún texto público dice de dónde vienen estos datos (decisión de Fabrizio).

Scripts (en `scripts/sii/`, ver `README.md`): `catastro.py`, `ventas.py` (cruce y precios), `limpieza.py` (reglas y umbrales), `edificios.py` y `exportar-avisos.mjs`. Las rutas a los archivos del SII entran por argumento; nada queda dentro del repo.

**Resumen**
- El catastro RM tiene **3,73 millones de roles** y **4,98 millones de líneas de construcción** (879 MB descomprimido). Calza exacto con la estructura pública y **no trae dueños ni RUT**.
- **El 95,8 % de las ventas cruza con el catastro** por comuna + manzana + predio; en las comunas urbanas, entre 96 % y 99,6 %. Santiago Oeste y Sur cruzan con su propio código (96,7 % y 98,2 %), que viene adentro del archivo de 13101.
- **Limpieza (punto 4, lo central de esta fase):** cada venta de depto queda con su **motivo de descarte**; ninguna se borra en silencio.
  - De 1.155.061 ventas de deptos quedan **858.274 limpias (74,3 %)**.
  - Las ventas fuera de mercado se detectan contra **sus pares** (mismo edificio, ±6 meses), con el **avalúo fiscal** como testigo desde 2020.
  - En tres rondas de revisión a mano en Ñuñoa, la última dio **26 o 27 de 30 descartadas bien descartadas y 30 de 30 aceptadas bien aceptadas**.
- **El cierre va 21 % bajo el aviso** en deptos usados (mediana de 78 celdas comuna × tramo, 24 meses) y **16 % bajo** en nuevos (56 celdas).
- **El 100 % de los deptos del catastro trae año de construcción.** Hoy 16.650 avisos usan los 25 años supuestos; con la unión propuesta, unos **9 a 13 mil** podrían tener el año real (estimado; se valida con los 3.352 que ya tienen el año de la ficha).
- La unión con los avisos requiere coordenadas para unos **20 mil edificios** (2.150 en Ñuñoa). Recomiendo **geocodificar una vez cada edificio, con resguardos contra centroides**. Costo estimado: **USD 50 a 150 y menos de un día**.

---

## 1. Peso y tamaño del catastro RM

| | Verificado |
|---|---|
| Zips del catastro | 52 · 70 MB comprimidos · **879 MB** descomprimidos |
| Roles no agrícolas (archivo N) | **3.727.627** |
| Líneas de construcción no agrícolas (NL) | **4.975.542** |
| Roles agrícolas (A) / líneas agrícolas (AL) | 46.122 / 65.234 (comunas rurales) |
| Rol de cobro (ROLSEM) | 52 archivos · 422 MB · 3.748.278 filas de ancho fijo (117 caracteres) |

- **Estructura:** todas las filas de N tienen los 19 campos de la estructura pública y todas las de NL, los 11 (más el separador final). Ninguna fila se sale.
- **Sin dueños ni RUT:**
  - En N y NL el único texto libre es la dirección del rol. Cero celdas con forma de RUT.
  - En el rol de cobro, las letras están solo en la dirección (posiciones 18-57) y en la serie y destino (116-117). Cero filas con forma de RUT y cero fuera del ancho fijo.
  - **No hubo nada que dejar de copiar.**
- **El rol de cobro repite lo que ya trae N** (dirección, rol, avalúo, contribución, destino) en otro formato. No hace falta para la carga.
- **Santiago:** 13134 y 13135 no tienen archivo propio, pero **el archivo de 13101 trae sus roles con su código**: 276.770 de 13101, 83.032 de 13135 y 64.529 de 13134.
- **Destino principal de los roles:** H habitacional 2.488.861 · Z estacionamiento 605.459 · L bodega 398.822 · C comercio 75.859 · O oficina 61.362 · W sitio eriazo 43.248 · resto menor.

**Deptos (verificado, con una regla mía):**
- Un depto es un rol **habitacional**, **sin marca de casa, box, bodega ni estacionamiento** en la dirección (CASA, CS, CSA, CA, BX, BD, EST), y que cumple una de dos:
  - tiene marca de depto (DP, DPA, DPC, DPTO, DEP, DTO, «D 14»…), o
  - está en un condominio (tiene rol de bien común) de **3 pisos o más**.
- Resultado: **1.013.041 deptos**. De ellos, 971.563 tienen marca de depto y 41.478 entran solo por el condominio. Quedan fuera 123.887 habitacionales en condominio.
- Revisé a mano una muestra de 25 de los dudosos: hay deptos con grafías raras («DPC 1306», «DEP 210», «EDIF 9 PISO 5 51») y casas («CASA 55», «CSA»). La revisión de ventas encontró además un box con destino habitacional («BX 2»), y por eso BX, BD y EST quedaron fuera.
- **Año:** 1.013.040 deptos (100 %) tienen año de construcción en su línea habitacional. **Superficie:** 1.012.654 tienen superficie habitacional, con mediana de 51 m².
- **Edificio = rol de bien común** (predio 9xxxx) al que apunta cada depto: **13.603 edificios**. Otros 37.389 deptos no tienen bien común; agrupados por manzana y dirección son 6.377 edificios más. En total, **19.980**.
- **El año es del edificio:** en 12.617 de los 13.603 edificios todos los deptos tienen el mismo año; solo 412 tienen años que difieren en más de 2.
- **DFL-2:** el avalúo exento es mayor a cero en el 100 % de los deptos. Es la exención habitacional general y **no sirve para saber si un depto es DFL-2**.

## 2. Cruce de ventas con el catastro (comuna + manzana + predio)

Verificado: cruzan **3.804.599 de 3.970.081 ventas (95,8 %)**.

- **Por período de inscripción:** ≤2004 93,4 % · 2005-09 94,9 % · 2010-14 96,1 % · 2015-19 96,9 % · 2020-26 96,8 %. Lo que no cruza es sobre todo rol que ya no existe (fusiones, subdivisiones, loteos), y por eso cruza menos lo más antiguo.
- **Por comuna:**
  - Las urbanas van entre **96,0 % (Huechuraba) y 99,6 % (Lo Espejo, San Ramón)**. Ñuñoa 98,2 %, Santiago Centro 98,3 %, Providencia 97,5 %, Las Condes 98,1 %.
  - Las rurales van mucho más bajo: San Pedro 31,2 %, Alhué 52,2 %, María Pinto 58,4 %, Til Til 62,1 %, Melipilla 68,9 %, Colina 74,5 %. *Supuesto:* gran parte es la serie agrícola (archivos A), que no sumé al cruce porque no tiene deptos.
- **Santiago Oeste y Sur:**
  - Con su propio código cruzan **96,7 % y 98,2 %**.
  - Contra 13101, Oeste calza 23,5 % y Sur 0 %. Ese 23,5 % son choques de números (la misma manzana y predio en otra comuna), no calces reales. **Hay que usar su código, no 13101.**
- **Diez ejemplos que no cruzan:** Colina 1370-25 (2007) · Buin 3523-71 (2019) · Santiago Centro 204-284 (2008) · Colina 831-17 (2008) · Lo Barnechea 3814-224 (2010) · La Florida 3175-21 (2008) · Macul 9106-305 (2026) · Las Condes 1533-98 (2011) · Lampa 908-96 (2001) · Curacaví 411-60 (2011). Casi todos son de antes de 2012; el de Macul de 2026 parece un rol recién creado que todavía no llega al catastro del semestre.

## 3. Cuántas ventas son deptos

Verificado, de las ventas que cruzan:

| Tipo | Ventas |
|---|---:|
| Depto | **1.155.061** |
| Casa u otro habitacional | 1.182.246 |
| Estacionamiento | 756.712 |
| Bodega | 484.845 |
| Otro destino | 225.735 |

Estacionamientos y bodegas quedan fuera del precio: el precio de cierre se calcula **solo con el rol del depto**, dividido por su superficie habitacional.

- **Escrituras con estacionamiento o bodega:** de las ventas limpias de deptos de los últimos 24 meses (83.911), **40.802** vienen con estacionamiento o bodega en la misma escritura. En **4.283** esas unidades van en cero, o sea que el monto del depto las incluye.
- Cada venta queda marcada (`con_estac_bodega`, `monto_incluye_estac_bodega`). Sacar esas 4.283 casi no mueve el resultado (punto 5).

## 4. Limpieza: ventas que no son de mercado

El F2890 no dice el tipo de acto. Traspasos entre familiares, herencias, aportes a sociedades y ventas entre relacionados se detectan **por el precio**. **Cada venta queda con su motivo** (`motivo` en `ventas_deptos_con_motivo.pkl`, y en la tabla propuesta). Además, `toca_<regla>` dice si cada regla por sí sola la descartaría. Así se pueden revisar y cambiar los umbrales después; todos están juntos al inicio de `scripts/sii/limpieza.py`.

### Las reglas, en orden de prioridad

| Motivo | Regla |
|---|---|
| `fecha` | Fecha de inscripción inválida o fuera de 1998-2026 |
| `sin_monto` | Sin monto en pesos ni en UF |
| `cero` | Monto en cero |
| `duplicado` | El mismo rol con varias filas el mismo día y **el mismo monto**: vale la primera y las demás son repetidas |
| `cuota` | El mismo rol con varias filas el mismo día y **montos distintos** (cuotas o derechos) |
| `simbolico` | Bajo **UF 150 o UF 4/m²**, siempre. Entre eso y UF 300 o UF 10/m² (zona gris), solo si no hay pares con que compararla; con pares, la deciden ellos |
| `superficie` | Sin superficie habitacional, o fuera de 15-400 m² |
| `alto_absoluto` | Sobre UF 60.000 o sobre UF 300/m² (ventas de varias unidades o de un edificio entero) |
| `pares_bajo` | UF/m² bajo **0,65 × la mediana de su edificio** (±6 meses, 5 pares o más), o bajo **0,5 × la de su manzana** si el edificio no tiene pares suficientes. **Desde 2020, solo si además queda bajo 1,2 × el avalúo** |
| `pares_alto` | UF/m² sobre **1,6 × su edificio** o **2,0 × su manzana**. **Desde 2020, solo si además queda sobre 2,6 × el avalúo** |
| `bajo_avaluo` | Venta de 2024 en adelante bajo **0,7 × el avalúo fiscal vigente** |
| `reventa_rapida` | El mismo rol revendido en **menos de un año** con un salto de más de 1,5 veces (o menos de 1/1,5). Se marca la venta que más se aleja de sus pares (o del avalúo); si no se puede saber, las dos |

**Detalles:**
- Los pares son las ventas que pasan las reglas duras y no están en la zona gris, así que una venta sucia no ensucia la referencia.
- El avalúo es el vigente (2026-2). Por eso solo sirve de testigo en ventas recientes: una venta de 2012 no se puede medir contra él.

### 1. Contra sus pares: la distribución y el umbral

Verificado. UF/m² de cada venta dividido por la mediana de sus pares, en las 754.967 ventas que tienen pares (85 % contra su edificio, 15 % contra su manzana):

| Percentil | p0,5 | p1 | p2 | p3 | p5 | p10 | p25 | p50 | p75 | p90 | p95 | p97 | p98 | p99 | p99,5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Venta / pares | 0,23 | 0,31 | 0,43 | 0,51 | 0,63 | 0,79 | 0,91 | 1,00 | 1,08 | 1,20 | 1,30 | 1,38 | 1,47 | 1,67 | 1,99 |

| Corte | <0,4 | <0,5 | <0,6 | <0,65 | <0,7 | <0,8 | >1,25 | >1,4 | >1,5 | >1,6 | >1,8 | >2,0 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ventas fuera | 1,71 % | 2,84 % | 4,42 % | 5,39 % | 6,57 % | 10,73 % | 6,77 % | 2,77 % | 1,75 % | 1,23 % | 0,73 % | 0,48 % |

**La cola baja es mucho más gruesa que la alta**, como anticipó Fabrizio:
- el 5,4 % queda bajo 0,65 de sus pares y solo el 1,2 % sobre 1,6;
- en el histograma (log₂, ancho 0,25), el cuerpo está entre 0,84 y 1,19 (568 mil ventas);
- abajo hay un escalón largo: 54.944 entre 0,71 y 0,84, 17.838 entre 0,59 y 0,71, 10.512 entre 0,50 y 0,59, y unas 15 mil más bajo 0,50;
- arriba cae rápido: 12.064 entre 1,41 y 1,68 y unas 7.400 sobre 1,68.

**Umbral propuesto:**
- **Contra el edificio, 0,65 y 1,6.** El 0,65 está justo donde termina el cuerpo y empieza la cola. El 1,6 deja fuera solo lo que se separa de la campana.
- **Contra la manzana, 0,5 y 2,0.** La manzana mezcla edificios de otra edad: en la primera revisión, 3 de 5 «altos» contra la manzana eran de mercado.
- **Desde 2020, el avalúo confirma.** En la segunda revisión, los «altos» con una venta normal contra el avalúo (1,5 a 2,4) eran de mercado, y un «bajo» era un depto de 100 m² en un edificio de deptos chicos.

### 2. Contra el avalúo fiscal

Verificado. Ventas de deptos de 2024 en adelante con monto válido: 131.440.

| Bajo el avalúo vigente | Ventas | % |
|---|---:|---:|
| Bajo 100 % | 11.688 | 8,89 % |
| Bajo 90 % | 6.519 | 4,96 % |
| Bajo 80 % | 4.901 | 3,73 % |
| Bajo 70 % | 3.521 | 2,68 % |
| Bajo 60 % | 2.559 | 1,95 % |
| Bajo 50 % | 1.820 | 1,38 % |

- La mediana de venta/avalúo es 1,9: un depto se vende típicamente al doble de su avalúo. Quedar bajo el avalúo ya es raro (9 %). Bajo el 70 %, es casi seguro fuera de mercado.
- **Las dos reglas se confirman entre sí:** de las 1.961 ventas bajo 70 % del avalúo que tienen pares, **1.638 también caen bajo 0,65 × sus pares**.

### 3. Repetidas, simbólicas y reventas rápidas

Verificado:
- **Mismo rol, varias filas el mismo día:** 1.655 son filas repetidas con el mismo monto (queda una) y 10.694 son cuotas o derechos (montos distintos).
- **Montos en cero o simbólicos:** 12.173 en cero; 37.451 simbólicos.
- **La zona gris:** 37.541 ventas entre UF 150 y UF 300 (o entre UF 4 y UF 10/m²).
  - 28.570 no tienen pares y quedan como simbólicas.
  - 6.883 quedan bajo sus pares.
  - **1.235 calzan con sus pares y se aceptan:** son ventas baratas pero de mercado (deptos antiguos y chicos en comunas de precios bajos).
- **Reventas en menos de un año con salto:** 3.472 marcadas.

### 4. Cuánto descarta cada regla

Verificado, sobre las 1.155.061 ventas de deptos que cruzan. «Asignado» es el motivo que queda; «por sí sola» es cuántas tocaría esa regla aunque otra ya la hubiera descartado.

| Motivo | Asignado | Por sí sola |
|---|---:|---:|
| `fecha` | 2.269 | 2.269 |
| `sin_monto` | 189.329 | 189.548 |
| `cero` | 12.173 | 13.617 |
| `duplicado` | 1.655 | 2.192 |
| `cuota` | 10.694 | 11.174 |
| `simbolico` | 37.451 | 38.697 |
| `superficie` | 769 | 1.273 |
| `alto_absoluto` | 1.489 | 1.657 |
| `pares_bajo` | 31.036 | 31.036 |
| `pares_alto` | 5.447 | 5.447 |
| `bajo_avaluo` | 1.003 | 3.918 |
| `reventa_rapida` | 3.472 | 3.472 |
| **Limpias** | **858.274 (74,3 %)** | |

Sin contar `sin_monto` (que no es fuera de mercado, sino falta de dato), **las reglas de precio descartan el 11 % de las ventas con monto**.

**Por comuna** (cuántas descarta cada regla y cuántas quedan limpias). Aquí «Santiago» es el código 13101; Santiago Oeste y Santiago Sur van en sus propias filas. En la tabla de cierre del punto 5, en cambio, Santiago junta las tres, porque los avisos no las separan.

| Comuna | Ventas | Sin monto | cero | duplicado | cuota | simbolico | superficie | alto_absoluto | pares_bajo | pares_alto | bajo_avaluo | reventa_rapida | Fecha | Limpias | % limpias |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Santiago | 172.210 | 32.479 | 3.203 | 260 | 1.609 | 1.443 | 176 | 175 | 5.072 | 1.564 | 120 | 440 | 103 | 125.566 | 72,9 % |
| Las Condes | 126.788 | 33.985 | 537 | 196 | 1.396 | 1.076 | 119 | 113 | 4.125 | 387 | 117 | 279 | 240 | 84.218 | 66,4 % |
| Nunoa | 123.790 | 18.416 | 436 | 253 | 991 | 2.158 | 3 | 94 | 3.268 | 266 | 85 | 296 | 268 | 97.256 | 78,6 % |
| Providencia | 86.346 | 20.748 | 344 | 144 | 941 | 1.256 | 148 | 40 | 3.338 | 347 | 92 | 295 | 166 | 58.487 | 67,7 % |
| La Florida | 57.589 | 5.752 | 492 | 41 | 378 | 2.723 | 5 | 42 | 1.019 | 171 | 23 | 121 | 307 | 46.515 | 80,8 % |
| San Miguel | 57.519 | 7.180 | 729 | 22 | 100 | 565 | 1 | 69 | 901 | 210 | 41 | 114 | 61 | 47.526 | 82,6 % |
| Estacion Central | 48.423 | 1.791 | 980 | 41 | 247 | 1.583 | 0 | 80 | 705 | 403 | 206 | 105 | 40 | 42.242 | 87,2 % |
| Santiago Sur | 46.079 | 5.454 | 1.014 | 57 | 400 | 510 | 30 | 50 | 1.031 | 444 | 86 | 126 | 12 | 36.865 | 80,0 % |
| Santiago Oeste | 35.569 | 8.480 | 663 | 45 | 313 | 943 | 4 | 15 | 948 | 193 | 36 | 107 | 28 | 23.794 | 66,9 % |
| Vitacura | 34.415 | 7.668 | 148 | 82 | 453 | 249 | 96 | 22 | 833 | 94 | 35 | 73 | 30 | 24.632 | 71,6 % |
| Macul | 33.311 | 2.630 | 416 | 84 | 249 | 918 | 1 | 27 | 1.081 | 145 | 12 | 44 | 66 | 27.638 | 83,0 % |
| Independencia | 32.709 | 2.338 | 865 | 21 | 250 | 1.122 | 4 | 43 | 890 | 370 | 15 | 62 | 46 | 26.683 | 81,6 % |
| La Cisterna | 26.915 | 2.154 | 394 | 6 | 565 | 227 | 0 | 10 | 410 | 104 | 6 | 75 | 32 | 22.932 | 85,2 % |
| Quinta Normal | 24.717 | 3.232 | 340 | 45 | 261 | 171 | 0 | 20 | 641 | 173 | 6 | 115 | 18 | 19.695 | 79,7 % |
| Maipu | 23.084 | 4.690 | 97 | 9 | 270 | 1.405 | 0 | 14 | 882 | 52 | 14 | 109 | 50 | 15.492 | 67,1 % |
| Quilicura | 19.855 | 2.692 | 675 | 17 | 290 | 1.588 | 2 | 12 | 517 | 15 | 5 | 157 | 79 | 13.806 | 69,5 % |
| Recoleta | 18.907 | 4.506 | 236 | 40 | 334 | 1.108 | 12 | 10 | 646 | 90 | 14 | 79 | 41 | 11.791 | 62,4 % |
| Lo Barnechea | 18.519 | 2.768 | 88 | 46 | 232 | 299 | 141 | 21 | 351 | 49 | 19 | 36 | 43 | 14.426 | 77,9 % |
| Puente Alto | 18.395 | 3.823 | 96 | 31 | 170 | 2.390 | 6 | 29 | 315 | 19 | 9 | 119 | 27 | 11.361 | 61,8 % |
| San Bernardo | 15.122 | 2.410 | 10 | 90 | 120 | 1.877 | 6 | 31 | 447 | 27 | 2 | 90 | 173 | 9.839 | 65,1 % |
| Pudahuel | 14.047 | 2.634 | 12 | 12 | 145 | 933 | 1 | 12 | 523 | 14 | 22 | 63 | 38 | 9.638 | 68,6 % |
| Penalolen | 11.985 | 1.730 | 14 | 19 | 83 | 603 | 0 | 317 | 365 | 31 | 10 | 30 | 35 | 8.748 | 73,0 % |
| San Joaquin | 11.481 | 550 | 56 | 4 | 46 | 804 | 0 | 103 | 241 | 62 | 3 | 28 | 15 | 9.569 | 83,3 % |
| Cerrillos | 10.768 | 684 | 3 | 2 | 63 | 666 | 0 | 10 | 513 | 48 | 3 | 33 | 3 | 8.740 | 81,2 % |
| Renca | 9.867 | 899 | 28 | 3 | 100 | 909 | 0 | 9 | 182 | 8 | 0 | 60 | 14 | 7.655 | 77,6 % |
| Huechuraba | 9.134 | 1.450 | 29 | 20 | 111 | 135 | 0 | 10 | 197 | 9 | 5 | 11 | 19 | 7.138 | 78,1 % |
| El Bosque | 8.812 | 1.004 | 4 | 13 | 45 | 1.323 | 0 | 16 | 169 | 8 | 1 | 39 | 82 | 6.108 | 69,3 % |
| Conchali | 8.013 | 1.525 | 38 | 15 | 109 | 528 | 0 | 9 | 258 | 16 | 4 | 21 | 59 | 5.431 | 67,8 % |
| La Reina | 7.790 | 1.121 | 20 | 16 | 59 | 287 | 2 | 1 | 290 | 41 | 9 | 12 | 16 | 5.916 | 75,9 % |
| Lo Prado | 6.507 | 666 | 24 | 5 | 94 | 1.455 | 0 | 9 | 112 | 20 | 0 | 41 | 57 | 4.024 | 61,8 % |
| La Pintana | 6.453 | 728 | 0 | 1 | 52 | 1.358 | 0 | 12 | 150 | 14 | 0 | 49 | 4 | 4.085 | 63,3 % |
| La Granja | 4.763 | 378 | 14 | 3 | 16 | 782 | 0 | 6 | 105 | 11 | 0 | 20 | 19 | 3.409 | 71,6 % |
| Colina | 3.924 | 398 | 143 | 4 | 86 | 715 | 3 | 5 | 117 | 5 | 1 | 126 | 14 | 2.307 | 58,8 % |
| Cerro Navia | 3.656 | 157 | 0 | 1 | 8 | 308 | 0 | 0 | 17 | 4 | 0 | 10 | 4 | 3.147 | 86,1 % |
| Lo Espejo | 3.545 | 540 | 2 | 0 | 32 | 793 | 0 | 19 | 81 | 4 | 0 | 26 | 15 | 2.033 | 57,3 % |
| Pedro Aguirre Cerda | 3.536 | 427 | 2 | 2 | 18 | 887 | 0 | 15 | 31 | 1 | 0 | 15 | 14 | 2.124 | 60,1 % |
| San Ramon | 1.954 | 248 | 1 | 2 | 16 | 482 | 1 | 4 | 7 | 1 | 0 | 22 | 10 | 1.160 | 59,4 % |
| Padre Hurtado | 1.572 | 0 | 1 | 2 | 0 | 2 | 0 | 0 | 134 | 22 | 0 | 0 | 0 | 1.411 | 89,8 % |
| Penaflor | 1.499 | 354 | 10 | 0 | 2 | 192 | 5 | 5 | 25 | 0 | 0 | 11 | 2 | 893 | 59,6 % |
| Talagante | 1.367 | 296 | 2 | 0 | 14 | 209 | 0 | 2 | 18 | 2 | 1 | 8 | 3 | 812 | 59,4 % |
| Lampa | 1.314 | 5 | 1 | 1 | 5 | 40 | 0 | 0 | 18 | 0 | 0 | 0 | 1 | 1.243 | 94,6 % |
| Melipilla | 1.104 | 43 | 1 | 0 | 0 | 206 | 0 | 6 | 39 | 0 | 1 | 2 | 13 | 793 | 71,8 % |
| Buin | 555 | 25 | 3 | 0 | 15 | 12 | 2 | 0 | 1 | 1 | 0 | 0 | 0 | 496 | 89,4 % |
| Paine | 443 | 115 | 0 | 0 | 6 | 62 | 0 | 1 | 21 | 2 | 0 | 1 | 0 | 235 | 53,0 % |
| El Monte | 428 | 137 | 1 | 0 | 0 | 106 | 0 | 1 | 1 | 0 | 0 | 2 | 2 | 178 | 41,6 % |
| Curacavi | 189 | 1 | 0 | 0 | 0 | 11 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 176 | 93,1 % |
| Pirque | 40 | 3 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 29 | 72,5 % |
| Calera De Tango | 19 | 8 | 0 | 0 | 0 | 4 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 31,6 % |
| Isla De Maipo | 17 | 7 | 1 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 11,8 % |
| Til-Til | 6 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 16,7 % |
| Maria Pinto | 6 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 16,7 % |
| San Jose Maipo | 4 | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 50,0 % |
| Alhue | 1 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0,0 % |

**Ventas limpias de los últimos 24 meses por comuna y tramo** (`*` = menos de 30, muestra chica):

| Comuna | <40 | 40-60 | 60-80 | 80-120 | 120+ |
|---|---:|---:|---:|---:|---:|
| Nunoa | 3.993 | 3.627 | 2.079 | 1.038 | 21 * |
| Santiago | 5.310 | 2.710 | 742 | 178 | 31 |
| La Florida | 3.578 | 3.539 | 895 | 109 | 0 * |
| Las Condes | 597 | 1.000 | 1.379 | 1.592 | 1.255 |
| Providencia | 491 | 912 | 1.184 | 1.225 | 355 |
| Macul | 1.028 | 1.710 | 743 | 33 | 0 * |
| Santiago Sur | 2.101 | 975 | 122 | 32 | 1 * |
| La Cisterna | 1.346 | 1.710 | 130 | 2 * | 0 * |
| Estacion Central | 1.607 | 1.177 | 101 | 54 | 0 * |
| Cerrillos | 883 | 1.576 | 397 | 5 * | 0 * |
| San Miguel | 612 | 1.183 | 580 | 226 | 23 * |
| Puente Alto | 78 | 1.871 | 455 | 30 | 0 * |
| Santiago Oeste | 1.291 | 835 | 211 | 45 | 3 * |
| Independencia | 1.193 | 947 | 208 | 7 * | 0 * |
| Vitacura | 9 * | 128 | 266 | 664 | 922 |
| Quinta Normal | 499 | 1.314 | 26 * | 5 * | 0 * |
| Quilicura | 188 | 1.221 | 330 | 8 * | 0 * |
| San Bernardo | 193 | 1.113 | 133 | 18 * | 0 * |
| Maipu | 35 | 1.001 | 265 | 14 * | 6 * |
| Lo Barnechea | 44 | 154 | 202 | 376 | 498 |
| San Joaquin | 321 | 726 | 174 | 6 * | 0 * |
| Huechuraba | 76 | 401 | 363 | 244 | 29 * |
| Penalolen | 2 * | 689 | 199 | 162 | 61 |
| La Granja | 59 | 698 | 55 | 1 * | 0 * |
| Pudahuel | 45 | 641 | 115 | 4 * | 2 * |
| Recoleta | 142 | 470 | 145 | 19 * | 2 * |
| Renca | 118 | 604 | 15 * | 2 * | 0 * |
| La Pintana | 50 | 403 | 166 | 0 * | 0 * |
| Lo Prado | 11 * | 505 | 48 | 0 * | 0 * |
| Padre Hurtado | 37 | 265 | 219 | 0 * | 0 * |
| Conchali | 144 | 225 | 62 | 0 * | 0 * |
| La Reina | 35 | 100 | 142 | 110 | 28 * |
| Colina | 7 * | 313 | 40 | 4 * | 26 * |
| El Bosque | 64 | 302 | 13 * | 0 * | 0 * |
| Lo Espejo | 0 * | 229 | 34 | 0 * | 0 * |
| San Ramon | 42 | 99 | 4 * | 0 * | 0 * |
| Cerro Navia | 1 * | 125 | 11 * | 0 * | 0 * |
| Penaflor | 4 * | 110 | 0 * | 0 * | 0 * |
| Pedro Aguirre Cerda | 17 * | 87 | 8 * | 0 * | 0 * |
| Melipilla | 21 * | 34 | 2 * | 0 * | 0 * |
| Talagante | 3 * | 36 | 0 * | 0 * | 0 * |
| Paine | 0 * | 35 | 0 * | 0 * | 0 * |
| Lampa | 0 * | 25 * | 4 * | 5 * | 0 * |
| Buin | 0 * | 1 * | 12 * | 6 * | 9 * |
| El Monte | 0 * | 25 * | 0 * | 0 * | 0 * |
| Curacavi | 0 * | 5 * | 0 * | 0 * | 0 * |
| Pirque | 0 * | 2 * | 0 * | 0 * | 0 * |
| Isla De Maipo | 0 * | 0 * | 1 * | 0 * | 0 * |
| Til-Til | 0 * | 0 * | 1 * | 0 * | 0 * |
| San Jose Maipo | 0 * | 1 * | 0 * | 0 * | 0 * |
| Calera De Tango | 0 * | 0 * | 0 * | 0 * | 0 * |
| Maria Pinto | 0 * | 0 * | 0 * | 0 * | 0 * |

Las comunas del sector oriente y del centro tienen muestra en casi todos los tramos. Las del sur y el poniente tienen muestra solo en 40-60 m² (y a veces <40 o 60-80). Las rurales no tienen muestra útil en ningún tramo.

### 5. Revisión a mano en Ñuñoa (2015 en adelante)

Tres rondas de 30 descartadas (estratificadas por motivo) y 30 aceptadas al azar. Cada venta se miró con:
- la dirección del edificio, el monto, la superficie y el UF/m²;
- la mediana de sus pares y cuántos son;
- la venta contra el avalúo;
- la venta anterior y la siguiente del mismo depto.

| Ronda | Descartadas bien descartadas | Aceptadas bien aceptadas | Qué se corrigió después |
|---|---|---|---|
| 1 | ~25 de 30 | 29 de 30 | «Altos» contra la manzana que eran de mercado (3 de 5) → umbral más ancho contra la manzana. Una «cuota» que era una fila repetida con el mismo monto → regla `duplicado`. Un box con destino habitacional → fuera de los deptos |
| 2 | ~22-23 de 30 | 30 de 30 | «Altos» y «bajos» con venta normal contra el avalúo (Lincoyán 1050 a 3,2 veces su manzana pero 1,9 su avalúo; un depto de 100 m² en San Juan de Luz 4940) → desde 2020 el avalúo confirma. Reventas rápidas que marcaban la venta equivocada del par → se marca la que se aleja de sus pares o de su avalúo, solo entre las ventas sin otro motivo |
| **3 (reglas finales)** | **26-27 de 30 (~88 %)** | **30 de 30** | — |

**Lo que la regla final acierta (ronda 3):**
- **pares bajo, 9 de 9.** Por ejemplo, María Celeste 5125: 11,6 UF/m² contra 46 de sus pares y 0,43 del avalúo, y el mismo depto se vende a 61 ese mismo año. José Luis Araneda 330: 0,16 de sus pares y 0,28 del avalúo.
- **simbólico, 4 de 4;** **bajo avalúo, 4 de 4** (Amapolas 5565: 74,6 UF/m² en 2017 y 29,7 en 2026, a 0,66 del avalúo).
- **duplicado, cuota y alto absoluto,** todos bien. Los Jazmines 1621, UF 146.574 por 52 m², es la venta de un edificio entero.
- **pares alto, 3 de 5:** dos ventas de unidades múltiples (203 y 174 UF/m², a 4 veces el avalúo) y una de 2018 a 2,8 veces el avalúo.

**Lo que todavía falla:**
- Dos «altos» en edificios con **vivienda subsidiada mezclada**. San Eugenio 1551 aparece en las tres rondas: sus primeras ventas son de ~38 UF/m² y las de mercado ~90, así que la mediana del edificio no representa a ninguno de los dos grupos. E. Téllez 4840 es parecido.
- Una reventa rápida que marcó la venta equivocada del par.
- **Antes de 2020 no hay avalúo que confirme.** Un «alto» de 2016 en un edificio con pares sucios (José P. Alessandri 1993) se sigue descartando.

**Aceptadas, 30 de 30 razonables.** Las más bajas son de edificios entero baratos (Grecia BL 05 a 20,6 UF/m², Lo Encalada 2051 a 27), donde sus pares dicen lo mismo.

**Siguiente mejora (no aplicada):** separar en el edificio las primeras ventas de las reventas al calcular la mediana de pares, para los edificios con vivienda subsidiada.

## 5. Precio de cierre contra precio de aviso

Verificado, con estas definiciones:
- **Cierre:** UF/m² de deptos con ventas limpias inscritas en los últimos 12 y 24 meses antes del corte (30-10-2026).
- **Aviso:** mediana de UF/m² de los avisos activos al 01-dic-2026 (superficie 15-400 m², UF/m² 10-300). Los avisos en pesos se pasan con la UF que usó la evaluación de la noche ($41.435).
- **Comparación justa:** reventas contra avisos de usados, y primeras ventas contra avisos de nuevos.
- **Tramos:** <40, 40-60, 60-80, 80-120 y 120+ m².
- **Muestra chica:** menos de 30 reventas o menos de 20 avisos en la celda.

**Resultado (mediana de las celdas con muestra suficiente):**

| Comparación (24 meses) | Celdas | Diferencia mediana |
|---|---:|---:|
| Reventa contra aviso usado | 78 | **−21,1 %** (p25 −25,3 · p75 −16,1) |
| Primera venta contra aviso nuevo | 56 | **−15,9 %** |
| Reventa contra usado, sin los montos que incluyen estacionamiento o bodega | 77 | −21,6 % |
| Primera venta contra nuevo, sin esos montos | 55 | −16,0 % |
| Reventa contra usado, solo escrituras sin estacionamiento ni bodega | 63 | −30,0 % |

La limpieza nueva casi no movió el resultado (antes −21,9 % y −15,6 %): **las ventas fuera de mercado son demasiado pocas para mover una mediana de celda**, pero sí pesan en un depto o un edificio puntual.

**Cómo leerlo (supuesto):**
- La diferencia **no es solo la negociación.** Compara lo que se vendió con lo que **todavía está en oferta**, y lo que no se vende tiende a quedar publicado y a estar más caro. Mide el descuento contra el stock en oferta, que es lo que ve quien compra.
- Las escrituras sin estacionamiento ni bodega dan −30 % porque son deptos más chicos o antiguos (efecto de mezcla), no porque se negocie más.
- En La Florida <40 m², Cerrillos y Quilicura las diferencias son muy grandes: ahí la mezcla de tipologías (vivienda social contra estudio nuevo) pesa más que el precio.

**Tabla por comuna y tramo** (UF/m² de mediana; «Diferencia» = reventa 24 m contra aviso usado):

| Comuna | Tramo m² | Ventas 12 m | UF/m² 12 m | Ventas 24 m | UF/m² 24 m | Reventas 24 m | UF/m² reventa | Avisos usados | UF/m² aviso usado | Diferencia | Muestra |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Cerrillos | 40-60 | 630 | 54,3 | 1.576 | 50,8 | 259 | 25,0 | 21 | 50,7 | -50,7 % | ok |
| Cerrillos | 60-80 | 121 | 45,9 | 397 | 44,2 | 67 | 31,8 | 20 | 35,5 | -10,3 % | ok |
| Cerrillos | 80-120 | 2 | 41,7 | 5 | 44,7 | 5 | 44,7 | 3 | 50,0 | -10,6 % | chica |
| Cerrillos | <40 | 404 | 76,2 | 883 | 71,2 | 17 | 28,7 | 20 | 76,7 | -62,6 % | chica |
| Cerro Navia | 40-60 | 75 | 24,5 | 125 | 24,0 | 121 | 24,1 | 13 | 27,0 | -11,0 % | chica |
| Cerro Navia | 60-80 | 3 | 25,0 | 11 | 19,7 | 7 | 19,8 | 3 | 23,0 | -13,7 % | chica |
| Colina | 120+ | 13 | 82,5 | 26 | 59,5 | 9 | 58,3 | 19 | 70,0 | -16,8 % | chica |
| Colina | 80-120 | 3 | 77,3 | 4 | 71,0 | 4 | 71,0 | 12 | 79,9 | -11,2 % | chica |
| Colina | <40 | 2 | 23,0 | 7 | 21,1 | 7 | 21,1 | 1 | 87,9 | -76,0 % | chica |
| Conchali | 40-60 | 97 | 27,1 | 225 | 30,2 | 180 | 27,9 | 39 | 37,3 | -25,2 % | ok |
| Conchali | 60-80 | 33 | 24,6 | 62 | 25,4 | 62 | 25,4 | 19 | 35,3 | -27,9 % | chica |
| Conchali | <40 | 3 | 32,4 | 144 | 56,8 | 5 | 56,8 | 17 | 73,4 | -22,6 % | chica |
| El Bosque | 40-60 | 143 | 23,8 | 302 | 23,7 | 301 | 23,7 | 25 | 28,2 | -15,8 % | ok |
| El Bosque | 60-80 | 6 | 20,0 | 13 | 22,6 | 13 | 22,6 | 12 | 25,0 | -9,5 % | chica |
| El Bosque | <40 | 36 | 23,2 | 64 | 23,1 | 64 | 23,1 | 1 | 25,4 | -9,2 % | chica |
| Estacion Central | 40-60 | 472 | 43,7 | 1.177 | 46,6 | 517 | 32,9 | 684 | 46,4 | -29,1 % | ok |
| Estacion Central | 60-80 | 57 | 30,1 | 101 | 31,9 | 97 | 31,8 | 66 | 41,5 | -23,4 % | ok |
| Estacion Central | 80-120 | 16 | 21,4 | 54 | 27,7 | 32 | 22,4 | 20 | 23,3 | -3,8 % | ok |
| Estacion Central | <40 | 635 | 49,7 | 1.607 | 58,5 | 669 | 38,0 | 1.000 | 51,2 | -25,7 % | ok |
| Huechuraba | 120+ | 19 | 53,9 | 29 | 52,0 | 29 | 52,0 | 44 | 60,8 | -14,3 % | chica |
| Huechuraba | 40-60 | 72 | 68,7 | 401 | 60,6 | 62 | 25,4 | 12 | 77,9 | -67,4 % | chica |
| Huechuraba | 60-80 | 72 | 58,4 | 363 | 56,5 | 81 | 53,4 | 44 | 74,0 | -27,8 % | ok |
| Huechuraba | 80-120 | 111 | 56,8 | 244 | 59,5 | 165 | 54,2 | 94 | 60,4 | -10,3 % | ok |
| Huechuraba | <40 | 2 | 90,3 | 76 | 87,1 | 3 | 84,2 | 3 | 91,3 | -7,8 % | chica |
| Independencia | 40-60 | 439 | 54,3 | 947 | 56,5 | 372 | 35,5 | 428 | 47,1 | -24,7 % | ok |
| Independencia | 60-80 | 75 | 33,2 | 208 | 47,0 | 116 | 28,8 | 98 | 46,4 | -38,1 % | ok |
| Independencia | 80-120 | 3 | 24,0 | 7 | 23,1 | 7 | 23,1 | 3 | 33,3 | -30,7 % | chica |
| Independencia | <40 | 502 | 68,4 | 1.193 | 64,4 | 417 | 38,9 | 461 | 51,7 | -24,7 % | ok |
| La Cisterna | 40-60 | 824 | 57,7 | 1.710 | 56,0 | 531 | 36,7 | 340 | 50,7 | -27,5 % | ok |
| La Cisterna | 60-80 | 73 | 48,9 | 130 | 47,9 | 71 | 35,0 | 47 | 49,1 | -28,7 % | ok |
| La Cisterna | <40 | 706 | 73,2 | 1.346 | 71,8 | 229 | 66,3 | 201 | 62,3 | 6,4 % | ok |
| La Florida | 40-60 | 1.823 | 65,9 | 3.539 | 65,0 | 806 | 39,9 | 429 | 61,0 | -34,6 % | ok |
| La Florida | 60-80 | 411 | 51,2 | 895 | 54,4 | 466 | 39,7 | 275 | 49,7 | -20,1 % | ok |
| La Florida | 80-120 | 50 | 56,7 | 109 | 56,8 | 53 | 45,2 | 58 | 51,7 | -12,6 % | ok |
| La Florida | <40 | 1.600 | 95,5 | 3.578 | 88,4 | 421 | 41,4 | 248 | 76,4 | -45,9 % | ok |
| La Granja | 40-60 | 520 | 30,6 | 698 | 26,4 | 180 | 22,2 | 25 | 31,3 | -29,0 % | ok |
| La Granja | 60-80 | 24 | 21,7 | 55 | 21,6 | 11 | 21,6 | 1 | 29,2 | -26,0 % | chica |
| La Granja | <40 | 51 | 56,2 | 59 | 56,2 | 14 | 28,1 | 3 | 58,5 | -52,0 % | chica |
| La Pintana | 40-60 | 215 | 24,3 | 403 | 23,3 | 246 | 22,0 | 13 | 25,4 | -13,5 % | chica |
| La Pintana | 60-80 | 44 | 37,5 | 166 | 16,7 | 13 | 15,7 | 5 | 20,8 | -24,4 % | chica |
| La Pintana | <40 | 21 | 19,9 | 50 | 24,7 | 50 | 24,7 | 1 | 22,8 | 8,2 % | chica |
| La Reina | 120+ | 16 | 75,3 | 28 | 75,3 | 17 | 71,4 | 43 | 84,5 | -15,5 % | chica |
| La Reina | 40-60 | 52 | 80,9 | 100 | 83,5 | 58 | 64,7 | 22 | 89,1 | -27,4 % | ok |
| La Reina | 60-80 | 67 | 70,8 | 142 | 71,2 | 105 | 62,1 | 47 | 79,3 | -21,7 % | ok |
| La Reina | 80-120 | 58 | 72,1 | 110 | 71,8 | 77 | 65,2 | 54 | 83,3 | -21,7 % | ok |
| La Reina | <40 | 14 | 93,6 | 35 | 93,7 | 14 | 75,5 | 2 | 114,4 | -34,0 % | chica |
| Lampa | 40-60 | 9 | 25,1 | 25 | 25,1 | 25 | 25,1 | 7 | 37,1 | -32,3 % | chica |
| Lampa | 60-80 | 2 | 31,7 | 4 | 39,7 | 4 | 39,7 | 1 | 35,0 | 13,4 % | chica |
| Las Condes | 120+ | 591 | 77,9 | 1.255 | 80,0 | 1.036 | 75,0 | 1.435 | 85,2 | -11,9 % | ok |
| Las Condes | 40-60 | 400 | 102,9 | 1.000 | 104,7 | 699 | 95,2 | 208 | 122,2 | -22,1 % | ok |
| Las Condes | 60-80 | 580 | 88,6 | 1.379 | 90,6 | 1.087 | 83,8 | 346 | 102,9 | -18,6 % | ok |
| Las Condes | 80-120 | 741 | 77,7 | 1.592 | 77,7 | 1.354 | 74,6 | 685 | 92,5 | -19,3 % | ok |
| Las Condes | <40 | 273 | 117,0 | 597 | 115,4 | 400 | 112,8 | 73 | 138,5 | -18,6 % | ok |
| Lo Barnechea | 120+ | 201 | 93,1 | 498 | 92,1 | 416 | 89,4 | 520 | 96,8 | -7,6 % | ok |
| Lo Barnechea | 40-60 | 52 | 90,8 | 154 | 91,2 | 119 | 93,9 | 17 | 117,5 | -20,1 % | chica |
| Lo Barnechea | 60-80 | 87 | 88,6 | 202 | 90,6 | 153 | 86,3 | 58 | 103,7 | -16,8 % | ok |
| Lo Barnechea | 80-120 | 181 | 91,6 | 376 | 91,2 | 287 | 87,5 | 154 | 97,2 | -9,9 % | ok |
| Lo Barnechea | <40 | 22 | 116,0 | 44 | 113,2 | 31 | 107,9 | 1 | 100,0 | 7,9 % | chica |
| Lo Espejo | 40-60 | 118 | 24,1 | 229 | 23,9 | 229 | 23,9 | 6 | 27,7 | -13,7 % | chica |
| Lo Espejo | 60-80 | 18 | 18,1 | 34 | 17,3 | 34 | 17,3 | 2 | 25,8 | -32,9 % | chica |
| Lo Prado | 40-60 | 178 | 21,5 | 505 | 21,8 | 262 | 25,0 | 13 | 31,9 | -21,4 % | chica |
| Lo Prado | 60-80 | 23 | 25,0 | 48 | 23,4 | 44 | 25,0 | 9 | 29,7 | -15,6 % | chica |
| Macul | 40-60 | 854 | 64,3 | 1.710 | 64,0 | 452 | 47,3 | 247 | 61,5 | -23,1 % | ok |
| Macul | 60-80 | 377 | 63,5 | 743 | 57,1 | 386 | 42,6 | 239 | 57,1 | -25,4 % | ok |
| Macul | 80-120 | 17 | 47,2 | 33 | 51,6 | 24 | 45,0 | 34 | 56,2 | -19,9 % | chica |
| Macul | <40 | 541 | 86,2 | 1.028 | 81,6 | 172 | 58,7 | 135 | 71,4 | -17,9 % | ok |
| Maipu | 40-60 | 489 | 25,8 | 1.001 | 25,9 | 890 | 25,1 | 151 | 36,2 | -30,6 % | ok |
| Maipu | 60-80 | 117 | 48,1 | 265 | 48,8 | 151 | 37,3 | 77 | 46,9 | -20,3 % | ok |
| Maipu | 80-120 | 5 | 31,6 | 14 | 31,6 | 14 | 31,6 | 20 | 31,8 | -0,6 % | chica |
| Maipu | <40 | 16 | 37,6 | 35 | 31,9 | 35 | 31,9 | 10 | 65,3 | -51,1 % | chica |
| Nunoa | 120+ | 12 | 62,8 | 21 | 66,1 | 19 | 63,2 | 48 | 70,7 | -10,7 % | chica |
| Nunoa | 40-60 | 1.558 | 77,7 | 3.627 | 78,6 | 1.047 | 68,6 | 638 | 86,9 | -21,0 % | ok |
| Nunoa | 60-80 | 984 | 66,4 | 2.079 | 67,1 | 1.548 | 63,0 | 682 | 80,3 | -21,5 % | ok |
| Nunoa | 80-120 | 449 | 62,3 | 1.038 | 63,8 | 846 | 59,3 | 469 | 76,5 | -22,4 % | ok |
| Nunoa | <40 | 1.492 | 97,0 | 3.993 | 92,8 | 547 | 80,2 | 405 | 95,0 | -15,6 % | ok |
| Padre Hurtado | 40-60 | 48 | 42,1 | 265 | 40,0 | 9 | 33,6 | 5 | 34,1 | -1,4 % | chica |
| Padre Hurtado | 60-80 | 84 | 40,0 | 219 | 40,0 | 4 | 42,7 | 9 | 42,1 | 1,5 % | chica |
| Pedro Aguirre Cerda | 40-60 | 23 | 24,4 | 87 | 40,4 | 39 | 23,9 | 13 | 30,7 | -22,1 % | chica |
| Pedro Aguirre Cerda | 60-80 | 2 | 28,7 | 8 | 21,7 | 8 | 21,7 | 6 | 28,8 | -24,5 % | chica |
| Penaflor | 40-60 | 41 | 22,5 | 110 | 21,1 | 110 | 21,1 | 8 | 16,3 | 29,4 % | chica |
| Penalolen | 120+ | 28 | 57,1 | 61 | 57,6 | 31 | 57,4 | 50 | 65,0 | -11,7 % | ok |
| Penalolen | 40-60 | 214 | 32,2 | 689 | 25,9 | 218 | 30,5 | 25 | 35,4 | -14,0 % | ok |
| Penalolen | 60-80 | 51 | 42,0 | 199 | 40,0 | 41 | 40,0 | 30 | 58,3 | -31,4 % | ok |
| Penalolen | 80-120 | 71 | 69,5 | 162 | 69,1 | 49 | 59,8 | 50 | 72,6 | -17,6 % | ok |
| Providencia | 120+ | 173 | 68,4 | 355 | 66,7 | 330 | 65,0 | 322 | 75,1 | -13,5 % | ok |
| Providencia | 40-60 | 375 | 84,5 | 912 | 87,0 | 661 | 80,4 | 165 | 101,5 | -20,8 % | ok |
| Providencia | 60-80 | 574 | 77,3 | 1.184 | 78,2 | 914 | 72,7 | 310 | 94,1 | -22,7 % | ok |
| Providencia | 80-120 | 604 | 74,7 | 1.225 | 75,9 | 994 | 70,1 | 508 | 89,4 | -21,5 % | ok |
| Providencia | <40 | 180 | 94,7 | 491 | 95,1 | 394 | 92,9 | 67 | 115,4 | -19,5 % | ok |
| Pudahuel | 120+ |  |  | 2 | 57,4 | 2 | 57,4 | 1 | 11,7 | 391,1 % | chica |
| Pudahuel | 40-60 | 314 | 26,0 | 641 | 30,0 | 402 | 28,3 | 57 | 36,9 | -23,5 % | ok |
| Pudahuel | 60-80 | 68 | 28,6 | 115 | 37,8 | 81 | 37,2 | 22 | 45,6 | -18,4 % | ok |
| Pudahuel | 80-120 | 4 | 37,1 | 4 | 37,1 | 4 | 37,1 | 2 | 47,1 | -21,4 % | chica |
| Puente Alto | 40-60 | 480 | 29,2 | 1.871 | 22,5 | 742 | 22,4 | 53 | 28,5 | -21,5 % | ok |
| Puente Alto | 60-80 | 107 | 49,0 | 455 | 18,8 | 64 | 41,2 | 46 | 41,3 | -0,4 % | ok |
| Puente Alto | 80-120 | 22 | 47,2 | 30 | 43,9 | 15 | 33,7 | 6 | 39,4 | -14,6 % | chica |
| Puente Alto | <40 | 31 | 23,0 | 78 | 22,6 | 78 | 22,6 | 7 | 23,5 | -4,0 % | chica |
| Quilicura | 40-60 | 592 | 28,0 | 1.221 | 27,5 | 890 | 25,6 | 47 | 32,8 | -21,9 % | ok |
| Quilicura | 60-80 | 191 | 34,4 | 330 | 34,4 | 79 | 16,3 | 8 | 40,4 | -59,5 % | chica |
| Quilicura | 80-120 | 3 | 31,5 | 8 | 48,8 | 5 | 31,8 | 4 | 57,3 | -44,5 % | chica |
| Quilicura | <40 | 86 | 27,1 | 188 | 27,1 | 145 | 25,6 | 4 | 55,6 | -53,9 % | chica |
| Quinta Normal | 40-60 | 399 | 36,2 | 1.314 | 48,9 | 925 | 44,3 | 345 | 40,5 | 9,5 % | ok |
| Quinta Normal | 60-80 | 13 | 27,7 | 26 | 26,7 | 26 | 26,7 | 21 | 35,7 | -25,4 % | chica |
| Quinta Normal | 80-120 | 5 | 48,6 | 5 | 48,6 | 5 | 48,6 | 2 | 26,9 | 80,7 % | chica |
| Quinta Normal | <40 | 136 | 66,7 | 499 | 61,3 | 254 | 48,6 | 118 | 54,5 | -10,9 % | ok |
| Recoleta | 120+ | 1 | 45,4 | 2 | 42,8 | 2 | 42,8 | 9 | 37,3 | 14,9 % | chica |
| Recoleta | 40-60 | 246 | 35,6 | 470 | 32,8 | 351 | 27,1 | 121 | 50,0 | -45,8 % | ok |
| Recoleta | 60-80 | 68 | 32,5 | 145 | 34,5 | 135 | 33,5 | 122 | 48,9 | -31,4 % | ok |
| Recoleta | 80-120 | 13 | 24,2 | 19 | 30,8 | 19 | 30,8 | 27 | 44,0 | -30,0 % | chica |
| Recoleta | <40 | 63 | 47,2 | 142 | 51,9 | 94 | 43,9 | 53 | 54,5 | -19,4 % | ok |
| Renca | 40-60 | 317 | 22,0 | 604 | 26,9 | 359 | 27,5 | 28 | 35,3 | -22,1 % | ok |
| Renca | 60-80 | 4 | 25,0 | 15 | 25,7 | 14 | 25,0 | 7 | 40,6 | -38,3 % | chica |
| Renca | 80-120 | 1 | 20,2 | 2 | 23,4 | 2 | 23,4 | 1 | 23,0 | 1,4 % | chica |
| Renca | <40 | 36 | 30,6 | 118 | 30,8 | 113 | 30,8 | 8 | 55,4 | -44,5 % | chica |
| San Bernardo | 40-60 | 491 | 26,3 | 1.113 | 26,2 | 750 | 23,9 | 65 | 39,6 | -39,7 % | ok |
| San Bernardo | 60-80 | 59 | 43,4 | 133 | 44,3 | 68 | 36,9 | 36 | 46,5 | -20,6 % | ok |
| San Bernardo | 80-120 | 11 | 32,8 | 18 | 32,2 | 13 | 28,2 | 5 | 36,5 | -22,7 % | chica |
| San Bernardo | <40 | 79 | 27,3 | 193 | 26,9 | 142 | 24,8 | 18 | 62,8 | -60,6 % | chica |
| San Joaquin | 40-60 | 412 | 60,5 | 726 | 57,0 | 204 | 37,8 | 131 | 52,1 | -27,5 % | ok |
| San Joaquin | 60-80 | 89 | 50,2 | 174 | 46,4 | 63 | 29,6 | 47 | 44,6 | -33,5 % | ok |
| San Joaquin | 80-120 | 2 | 23,9 | 6 | 27,9 | 6 | 27,9 | 3 | 53,9 | -48,2 % | chica |
| San Joaquin | <40 | 192 | 77,3 | 321 | 72,3 | 86 | 56,6 | 55 | 67,1 | -15,7 % | ok |
| San Miguel | 120+ | 22 | 70,5 | 23 | 70,5 | 4 | 55,8 | 8 | 50,4 | 10,6 % | chica |
| San Miguel | 40-60 | 639 | 53,0 | 1.183 | 51,1 | 790 | 45,0 | 607 | 54,3 | -17,2 % | ok |
| San Miguel | 60-80 | 285 | 46,0 | 580 | 45,8 | 458 | 43,1 | 292 | 53,8 | -19,9 % | ok |
| San Miguel | 80-120 | 126 | 52,9 | 226 | 51,4 | 178 | 47,8 | 115 | 56,0 | -14,6 % | ok |
| San Miguel | <40 | 320 | 57,7 | 612 | 59,4 | 354 | 56,2 | 351 | 65,0 | -13,5 % | ok |
| San Ramon | 40-60 | 25 | 23,9 | 99 | 20,7 | 53 | 23,4 | 11 | 29,2 | -20,0 % | chica |
| San Ramon | <40 | 15 | 20,5 | 42 | 24,7 | 42 | 24,7 | 1 | 25,5 | -3,1 % | chica |
| Santiago | 120+ | 14 | 32,0 | 35 | 29,0 | 35 | 29,0 | 95 | 40,0 | -27,6 % | ok |
| Santiago | 40-60 | 1.990 | 48,1 | 4.520 | 50,5 | 2.850 | 41,8 | 2.430 | 52,6 | -20,5 % | ok |
| Santiago | 60-80 | 507 | 39,1 | 1.075 | 39,3 | 1.003 | 38,6 | 743 | 48,3 | -20,0 % | ok |
| Santiago | 80-120 | 103 | 34,5 | 255 | 34,2 | 251 | 34,0 | 193 | 44,8 | -24,0 % | ok |
| Santiago | <40 | 3.557 | 65,7 | 8.702 | 73,1 | 3.884 | 47,8 | 2.767 | 60,0 | -20,3 % | ok |
| Talagante | 40-60 | 25 | 21,7 | 36 | 21,7 | 32 | 21,5 | 7 | 34,2 | -37,2 % | chica |
| Talagante | <40 | 2 | 25,3 | 3 | 27,6 | 3 | 27,6 | 1 | 34,2 | -19,2 % | chica |
| Vitacura | 120+ | 411 | 94,6 | 922 | 95,5 | 680 | 88,0 | 907 | 95,1 | -7,5 % | ok |
| Vitacura | 40-60 | 48 | 128,1 | 128 | 125,9 | 33 | 109,3 | 19 | 124,0 | -11,8 % | chica |
| Vitacura | 60-80 | 128 | 102,4 | 266 | 103,5 | 174 | 93,5 | 54 | 123,2 | -24,1 % | ok |
| Vitacura | 80-120 | 336 | 96,2 | 664 | 96,3 | 471 | 88,1 | 239 | 111,6 | -21,1 % | ok |
| Vitacura | <40 | 5 | 102,6 | 9 | 102,6 | 9 | 102,6 | 4 | 183,7 | -44,2 % | chica |

## 6. Primera venta, reventa y plusvalía (solo deptos, ventas limpias)

**Definiciones (supuestos):**
- **Primera venta:** la primera transferencia observada del rol, inscrita a más tardar 3 años después del año de construcción, en edificios de 2000 en adelante. El archivo parte en 1998, así que antes no se puede saber cuál fue la primera. **Se clasifica antes de limpiar**: si la primera venta se descarta, la siguiente no pasa a ser «la primera».
- **Reventa:** cualquier venta posterior del mismo rol, o la primera observada si el edificio es anterior a 1997 o la venta es más de 3 años después de construido.
- **Plusvalía:** pares de ventas limpias consecutivas del mismo depto, separadas por **4 a 6 años** («5 años») o **9 a 11 años** («10 años»). Se mide en **UF, o sea real** (sobre la inflación), y se informa la mediana de la variación anual compuesta.
- Ningún ajuste por remodelación ni por si una de las dos ventas incluía el estacionamiento.

**Verificado:**
- Ventas limpias de deptos: **474.551 primeras ventas**, **378.169 reventas** y 5.554 sin clasificar.
- Deptos (roles): 539.213 con una venta limpia y **141.701 con dos o más**. **80.569** tienen la primera venta observada y al menos una reventa.

**Plusvalía en la RM:**

| Horizonte | Tipo de par | Pares | Variación total (mediana) | % anual real (mediana) |
|---|---|---:|---:|---:|
| 5 años | reventa → reventa | 15.056 | +22,4 % | **4,17 %** |
| 5 años | primera venta → reventa | 16.492 | +17,6 % | **3,36 %** |
| 10 años | reventa → reventa | 7.354 | +47,9 % | **3,99 %** |
| 10 años | primera venta → reventa | 7.672 | +38,7 % | **3,34 %** |

**Lectura (supuesto):** el depto nuevo rinde alrededor de **0,8 puntos anuales menos** que el usado en los primeros 5 años. Es el «premio de nuevo» que se pierde al revender (punto e del encargo). A 10 años la brecha es de 0,65 puntos.

**Por comuna** («—» = menos de 30 pares):

| Comuna | Pares 5 a (rev→rev) | % anual 5 a | Pares 10 a (rev→rev) | % anual 10 a | Pares 5 a (1ª→rev) | % anual 5 a | Pares 10 a (1ª→rev) | % anual 10 a |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Las Condes | 2.990 | 4,15 | 1.481 | 4,26 | 1.610 | 2,96 | 638 | 3,31 |
| Santiago | 2.012 | 3,58 | 1.007 | 2,71 | 3.010 | 5,46 | 1.849 | 3,61 |
| Providencia | 1.916 | 4,49 | 1.091 | 4,78 | 777 | 2,86 | 354 | 3,69 |
| Nunoa | 1.476 | 5,15 | 774 | 5,24 | 2.166 | 3,91 | 852 | 4,47 |
| Vitacura | 950 | 4,07 | 458 | 4,28 | 549 | 2,29 | 209 | 3,53 |
| La Florida | 519 | 4,05 | 242 | 3,59 | 634 | 2,33 | 341 | 2,93 |
| Santiago Oeste | 484 | 3,54 | 240 | 3,02 | 322 | 2,77 | 172 | 2,87 |
| San Miguel | 376 | 3,58 | 191 | 3,61 | 1.145 | 1,77 | 458 | 2,45 |
| Lo Barnechea | 372 | 3,15 | 148 | 3,33 | 507 | 2,46 | 149 | 2,37 |
| Santiago Sur | 372 | 3,54 | 146 | 3,70 | 1.137 | 3,28 | 453 | 2,73 |
| Macul | 333 | 4,86 | 129 | 3,95 | 644 | 3,13 | 271 | 3,25 |
| Maipu | 333 | 5,29 | 172 | 4,45 | 182 | 2,68 | 115 | 3,07 |
| Recoleta | 228 | 3,98 | 93 | 2,79 | 200 | 3,77 | 152 | 3,84 |
| Puente Alto | 207 | 4,69 | 67 | 5,26 | 60 | 2,69 | 35 | 4,41 |
| Estacion Central | 195 | 1,73 | 82 | 1,99 | 782 | 2,35 | 260 | 0,53 |
| Quilicura | 195 | 6,32 | 80 | 3,35 | 120 | 5,31 | 120 | 4,87 |
| San Bernardo | 193 | 5,67 | 63 | 4,46 | 52 | 0,04 | 22 | — |
| Independencia | 177 | 1,02 | 81 | 2,38 | 957 | 1,25 | 310 | 1,85 |
| Huechuraba | 154 | 3,94 | 51 | 4,17 | 196 | 3,63 | 72 | 3,86 |
| Quinta Normal | 144 | 2,98 | 65 | 2,26 | 394 | 3,66 | 213 | 3,14 |
| Penalolen | 142 | 4,21 | 73 | 4,96 | 78 | 3,02 | 44 | 2,23 |
| La Reina | 127 | 4,53 | 66 | 6,01 | 90 | 2,51 | 24 | — |
| La Cisterna | 124 | 4,22 | 71 | 2,58 | 277 | 2,76 | 175 | 3,43 |
| Pudahuel | 114 | 4,48 | 68 | 4,59 | 139 | 5,76 | 130 | 5,32 |
| Conchali | 104 | 4,07 | 49 | 3,40 | 71 | 2,59 | 61 | 3,88 |
| Lo Prado | 98 | 4,35 | 63 | 4,75 | 3 | — | 5 | — |
| Cerrillos | 98 | 4,24 | 52 | 5,14 | 28 | — | 13 | — |
| Colina | 83 | 7,63 | 21 | — | 2 | — | 1 | — |
| El Bosque | 81 | 5,51 | 32 | 5,32 | 62 | 4,23 | 37 | 3,85 |
| Renca | 79 | 5,75 | 29 | — | 41 | 2,05 | 13 | — |
| Lo Espejo | 68 | 4,65 | 24 | — | 4 | — | 0 | — |
| La Pintana | 60 | 4,45 | 21 | — | 10 | — | 4 | — |
| San Joaquin | 59 | 3,04 | 40 | 2,69 | 145 | 2,66 | 74 | 1,95 |
| Penaflor | 39 | 4,96 | 11 | — | 0 | — | 0 | — |
| Pedro Aguirre Cerda | 32 | 7,88 | 23 | — | 2 | — | 3 | — |
| La Granja | 25 | — | 17 | — | 25 | — | 18 | — |
| Cerro Navia | 24 | — | 8 | — | 27 | — | 14 | — |
| San Ramon | 21 | — | 11 | — | 0 | — | 1 | — |
| Melipilla | 20 | — | 7 | — | 2 | — | 0 | — |
| Talagante | 14 | — | 4 | — | 6 | — | 3 | — |
| Paine | 9 | — | 1 | — | 0 | — | 0 | — |
| El Monte | 5 | — | 1 | — | 0 | — | 0 | — |
| Lampa | 4 | — | 0 | — | 23 | — | 6 | — |
| Buin | 0 | — | 0 | — | 11 | — | 1 | — |
| Calera De Tango | 0 | — | 1 | — | 0 | — | 0 | — |
| Pirque | 0 | — | 0 | — | 2 | — | 0 | — |

## 7. Año de construcción para los avisos con 25 años supuestos

**Verificado:**
- **16.650 avisos** usan hoy los 25 años supuestos. Todos tienen coordenada y 16.645 están en una comuna con catastro.
- Por comuna: Santiago 3.918, Las Condes 2.215, Ñuñoa 1.948, Providencia 1.128, Vitacura 1.028, San Miguel 1.003, Estación Central 819, La Florida 750…
- **3.352 avisos** tienen el año leído de la ficha. Sirven para **validar** la unión antes de prenderla.

**Estimado (supuesto):** con la unión del punto 8, entre **9.000 y 13.000** de los 16.650 (55 % a 80 %) tendrían el año real. Supuestos detrás:
- que la geocodificación quede a la puerta en el 80 a 90 % de los edificios (las abreviaturas como «JD CANAS» o «D ALMEYDA» la complican);
- que la coordenada del aviso caiga a menos de 35 m de su edificio en el 70 a 90 % de los casos;
- que se descarten los casos ambiguos (dos edificios de años distintos a menos de 35 m).

La cifra real sale de una prueba en Ñuñoa contra los avisos con año de la ficha.

## 8. Unión de edificios con avisos

**Verificado:**
- El catastro trae la dirección del depto («R DE ARAYA 3280 DP 101») y ninguna coordenada.
- Los avisos traen coordenada (32.331 de los activos de la RM) y casi nunca dirección.
- La dirección del edificio sale de cortar la del depto en el número de calle.

| | Ñuñoa | RM |
|---|---:|---:|
| Deptos | 105.928 | 1.013.041 |
| Edificios por bien común | 1.452 | 13.603 |
| Edificios sin bien común (manzana + dirección) | 698 | 6.377 |
| **Edificios en total** | **2.150** | **19.980** |
| Direcciones distintas (edificio × número de calle) | 3.398 | 40.095 |
| Edificios con más de una dirección (torres con otro número) | 450 | 5.134 |
| Direcciones sin número de calle | 1 | 26 |

El corte de dirección tiene casos raros que habría que pulir antes de geocodificar (p. ej. «LOS JAZMINES BL 74 1462» queda en «LOS JAZMINES BL 74»).

**Avisos (verificado):**
- 32.331 avisos de venta activos de la RM caen en **16.881 puntos distintos**; 4.066 puntos tienen dos o más avisos.
- **115 puntos tienen 20 o más** avisos. El mayor tiene 183, en (−33,444444, −70,634054). *Supuesto:* la mayoría son proyectos de obra nueva con muchas unidades en el mismo punto, pero hay que revisarlos antes de unir, porque es la misma firma que dejó el incidente de los centroides.

### Las dos vías

| | Cartografía digital del SII | Geocodificar una vez cada edificio |
|---|---|---|
| Qué da | El polígono del predio por rol: la unión es exacta, sin leer direcciones | Un punto por dirección de edificio |
| Precisión | Muy alta (el aviso cae dentro del polígono o no) | Buena si el resultado es a la puerta; mala con abreviaturas sin pulir |
| Acceso | Servicio del mapa sin API publicada; los términos prohíben mecanismos automáticos. **No lo usé ni lo medí** | API comercial con contrato claro |
| Volumen | Del orden de una consulta por manzana (decenas de miles) | 19.980 si basta una dirección por edificio; 40.095 si van todas |
| Costo | Sin precio; el costo es legal y de mantención | *Supuesto, verificar el precio vigente:* ~USD 5 por mil después de 10 mil gratis al mes → **USD 50 (20 mil) a USD 150 (40 mil)** |
| Tiempo | Desconocido | Menos de una hora de llamadas; más la limpieza de abreviaturas y la revisión, **1 a 2 días** |
| Actualización | Cada semestre, por rol | Solo los edificios nuevos de cada semestre (cientos) |

**Recomendación:** geocodificar una vez cada edificio, con estos resguardos para no repetir el incidente de los centroides:
1. Se aceptan solo resultados **a la puerta o interpolados en la cuadra**. Nada que sea un resultado parcial, una comuna o una calle sin número.
2. **El número del resultado tiene que ser el de la dirección**, y el punto tiene que caer dentro de su comuna.
3. **Si más de 3 direcciones distintas caen en el mismo punto, ninguna se acepta** (es la firma del centroide). Lo mismo si un punto queda a menos de 200 m del centro de la comuna con varias direcciones.
4. La coordenada se guarda **en la tabla de edificios, con su origen y su precisión**. Nunca se escribe en `scraped_properties`.
5. **Unión:** el aviso se une al edificio más cercano a menos de 35 m en la misma comuna. Si hay dos edificios con años que difieren en más de 2 dentro de ese radio, no se une.
6. **Antes de prenderla, prueba en Ñuñoa** (2.150 edificios, 3.398 direcciones, dentro del cupo gratis) contra sus avisos con año de la ficha. Se prende para la RM solo si el año coincide (±2) en el 90 % o más.

La cartografía del SII queda como mejora futura si llega la autorización escrita y con ella un acceso a los polígonos.

## 9. Tablas propuestas (no aplicadas)

Cambios respecto del reporte anterior:
- No se cargan las líneas de construcción ni todos los roles: **solo deptos, edificios y ventas de deptos**.
- Cada tabla lleva **`origen`** para poder apagar lo del SII.
- **Las ventas se cargan todas, con su motivo de descarte y las cifras con que se decidió**, para poder revisarlas y cambiar los umbrales sin volver a leer el archivo.
- La unión con los avisos va en una tabla aparte, sin tocar `scraped_properties`.

**Para apagarlo:** una llave `config.sii_activo` (`'true'`/`'false'`). Los lectores filtran por `origen` cuando esté en `'false'`, o se borra todo con `delete ... where origen = 'sii'`.

**Tamaño estimado (supuesto, por el ancho de fila medido en memoria y los índices):**
- `sii_deptos`: 1,01 millones de filas, ~150 MB.
- `sii_ventas_deptos`: 1,16 millones de filas (858 mil limpias y el resto con su motivo), ~230 MB.
- `sii_edificios`: 20 mil filas, ~5 MB.
- `aviso_edificio_sii`: hasta 32 mil filas, ~3 MB.
- **Total: ~390 MB** sobre los 779 MB que pesa hoy la base. Cargando solo desde 2015 (560 mil limpias más sus descartadas), baja a ~270 MB.

**Actualización:**
- Catastro: cada semestre, con su columna `semestre`. Se reemplazan deptos y edificios y se conservan las coordenadas de los edificios que siguen existiendo.
- F2890: en cada corte se reemplaza entero, porque no trae una clave estable por venta, y se vuelve a correr la limpieza.

**Privacidad:** el catastro y el F2890 no traen dueños ni RUT, así que no hay columnas que excluir por eso. La dirección de cada depto queda solo en `sii_deptos`, con RLS sin políticas; hacia afuera se usa solo lo agregado por edificio.

Las funciones de lectura que se escriban después siguen la regla de las funciones con parámetros (plpgsql con plan a medida y medición antes de mergear). Aquí solo van las tablas.

```sql
-- SII FASE 0 parte 2: tablas propuestas. NO APLICADAS.
-- Origen: catastro del semestre y F2890 por corte. Uso interno; RLS sin políticas.

create table public.sii_edificios (
  id bigserial primary key,
  origen text not null default 'sii' check (origen in ('sii')),
  semestre text not null,                      -- '2026-2'
  comuna_cod int not null,                     -- código SII (13134 y 13135 con su propio código)
  bc_manzana int,                              -- rol de bien común; null si el edificio no tiene
  bc_predio int,
  manzana int not null,
  dir_edificio text not null,                  -- calle + número, sin la unidad
  anio_construccion smallint,                  -- el año más frecuente entre sus deptos
  anio_min smallint,
  anio_max smallint,
  n_deptos int not null,
  sup_mediana_m2 int,
  material text,
  calidad smallint,
  lat numeric(9,6),
  lng numeric(9,6),
  geo_origen text check (geo_origen in ('geocoder', 'cartografia', 'manual')),
  geo_precision text check (geo_precision in ('puerta', 'interpolado')),
  geo_at timestamptz,
  constraint sii_edificios_llave unique nulls not distinct
    (semestre, comuna_cod, bc_manzana, bc_predio, manzana, dir_edificio)
);
create index sii_edificios_comuna on public.sii_edificios (comuna_cod);

create table public.sii_deptos (
  origen text not null default 'sii' check (origen in ('sii')),
  semestre text not null,
  comuna_cod int not null,
  manzana int not null,
  predio int not null,
  edificio_id bigint references public.sii_edificios (id) on delete set null,
  direccion text not null,
  sup_m2 int,
  anio smallint,
  avaluo_total_clp bigint,
  avaluo_exento_clp bigint,                    -- la exención habitacional general, NO indica DFL-2
  contribucion_semestral_clp bigint,
  primary key (semestre, comuna_cod, manzana, predio)
);
create index sii_deptos_edificio on public.sii_deptos (edificio_id);

create table public.sii_ventas_deptos (
  id bigserial primary key,
  origen text not null default 'sii' check (origen in ('sii')),
  corte date not null,                         -- 2026-10-30
  comuna_cod int not null,
  manzana int not null,
  predio int not null,
  fecha_inscripcion date,
  fecha_escritura date,
  monto_pesos bigint,
  monto_uf numeric(14,2),
  uf_equiv numeric(14,2),                      -- monto en UF (directo o pasado desde pesos)
  sup_m2 int,
  uf_m2 numeric(8,2),
  clase text check (clase in ('primera_venta', 'reventa', 'sin_clasificar')),
  con_estac_bodega boolean not null default false,
  monto_incluye_estac_bodega boolean not null default false,
  -- Cómo se decidió (para revisar y cambiar umbrales sin volver a leer el archivo):
  pares_nivel text check (pares_nivel in ('edificio', 'manzana', 'sin_pares')),
  pares_n int,
  pares_mediana_uf_m2 numeric(8,2),
  ratio_pares numeric(8,3),                    -- uf_m2 / mediana de sus pares (±6 meses)
  ratio_avaluo numeric(8,3),                   -- uf_equiv / avalúo vigente en UF
  -- null = limpia; si no, el motivo de mayor prioridad:
  motivo text check (motivo in ('fecha', 'sin_monto', 'cero', 'duplicado', 'cuota', 'simbolico',
                                'superficie', 'alto_absoluto', 'pares_bajo', 'pares_alto',
                                'bajo_avaluo', 'reventa_rapida')),
  motivos_todos text[] not null default '{}',  -- todas las reglas que la tocan (toca_*)
  reglas_version text not null                 -- p. ej. '2026-12-01': los umbrales de limpieza.py
);
create index sii_ventas_deptos_rol on public.sii_ventas_deptos (comuna_cod, manzana, predio);
create index sii_ventas_deptos_limpias on public.sii_ventas_deptos (comuna_cod, fecha_inscripcion)
  where motivo is null;

create table public.aviso_edificio_sii (
  aviso_id uuid primary key references public.scraped_properties (id) on delete cascade,
  origen text not null default 'sii' check (origen in ('sii')),
  edificio_id bigint not null references public.sii_edificios (id) on delete cascade,
  distancia_m numeric(6,1) not null,
  regla text not null,                         -- 'cercano_35m_sin_ambiguedad'
  unido_at timestamptz not null default now()
);
create index aviso_edificio_sii_edificio on public.aviso_edificio_sii (edificio_id);

alter table public.sii_edificios enable row level security;
alter table public.sii_deptos enable row level security;
alter table public.sii_ventas_deptos enable row level security;
alter table public.aviso_edificio_sii enable row level security;
revoke all on public.sii_edificios, public.sii_deptos, public.sii_ventas_deptos,
  public.aviso_edificio_sii from anon, authenticated;

insert into public.config (key, value) values ('sii_activo', 'false')
  on conflict (key) do nothing;
```

Verificado en el catálogo: `config` tiene `key text not null`, `value text` y `updated_at`, así que el `insert` calza. `unique nulls not distinct` existe desde Postgres 15, y la base es 17.

## 10. Verificado, supuesto y lo que no se pudo responder

**Verificado** (con los archivos, los scripts y la lectura de la base):
- tamaños, roles, líneas y estructura del catastro; que no trae dueños ni RUT;
- que Santiago Oeste y Sur vienen adentro de 13101 con su propio código;
- el cruce por comuna y período y los tipos de venta;
- cada regla de limpieza, con lo que descarta en total y por comuna, la distribución contra los pares y contra el avalúo, y la revisión a mano de 180 ventas de Ñuñoa;
- los precios de cierre contra aviso por celda y su sensibilidad al estacionamiento;
- los conteos de primera venta, reventa y pares de plusvalía;
- los edificios de Ñuñoa y de la RM; los avisos con 25 años supuestos y con año de la ficha;
- que el avalúo exento no sirve para saber si un depto es DFL-2.

**Supuesto:**
- la regla de qué es un depto (revisada con muestras, no exhaustiva);
- los umbrales de limpieza (0,65 / 1,6 contra el edificio, 0,5 / 2,0 contra la manzana, 1,2 / 2,6 del avalúo, 0,7 del avalúo, salto de 1,5 en menos de un año): salen de la distribución y de la revisión, pero la revisión es de Ñuñoa y no de todas las comunas;
- la definición de primera venta y reventa;
- la UF anual para pasar los montos en pesos;
- que lo que no cruza en las comunas rurales es la serie agrícola;
- la lectura del descuento como «contra el stock en oferta»;
- el rango de 9 a 13 mil avisos con año real;
- el precio de la geocodificación (verificar el vigente);
- los tamaños en la base.

**No se pudo responder:**
- **DFL-2:** no hay ningún campo que lo marque, ni en el catastro ni en el F2890.
- **La tasa real de unión** de avisos con edificios: requiere geocodificar, que esta fase no permitía.
- **Ventas entre relacionados a precio de mercado:** si el precio es normal, ninguna regla puede verlas (y tampoco ensucian el precio).
- **Antes de 2020, un «alto» o un «bajo» contra pares sucios** no tiene testigo: el avalúo vigente no sirve para medir una venta antigua.
- **Plusvalía de deptos en las comunas con pocos pares** (marcadas «—»).
