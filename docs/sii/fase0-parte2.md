# SII · FASE 0, segunda parte: catastro y ventas

Fecha: 01-dic-2026. Solo análisis y propuesta: **no se cargó nada en la base**. Los archivos del SII se quedaron en el computador, fuera del repo.

Fuentes medidas:
- Detalle Catastral y rol de cobro de la RM, segundo semestre 2026: 52 comunas.
- Ventas F2890 con corte al 30-10-2026, solo RM: 3.970.081 filas.
- Avisos de venta activos (32.396) y sus evaluaciones (21.554), leídos el 01-dic-2026 con GET al API, solo lectura.

Este documento es interno. Ningún texto público dice de dónde vienen estos datos (decisión de Fabrizio).

Scripts (en `scripts/sii/`, ver `README.md`): `catastro.py`, `ventas.py`, `edificios.py` y `exportar-avisos.mjs`. Las rutas a los archivos del SII entran por argumento; nada queda dentro del repo.

**Resumen**
- El catastro RM tiene **3,73 millones de roles** y **4,98 millones de líneas de construcción** (879 MB descomprimido). Calza exacto con la estructura pública y **no trae dueños ni RUT**.
- **El 95,8 % de las ventas cruza con el catastro** por comuna + manzana + predio; en las comunas urbanas, entre 96 % y 99,6 %. Santiago Oeste y Sur cruzan con su propio código (96,7 % y 98,2 %), que viene adentro del archivo de 13101.
- Quedan **890.643 ventas limpias de deptos** de 1.159.165.
- **El cierre va 22 % bajo el aviso** en deptos usados (mediana de 78 celdas comuna × tramo, 24 meses) y **16 % bajo** en nuevos (56 celdas).
- **El 100 % de los deptos del catastro trae año de construcción.** Hoy 16.650 avisos usan los 25 años supuestos; con la unión propuesta, unos **9 a 13 mil** podrían tener el año real (estimado; se valida con los 3.352 que ya tienen el año de la ficha).
- La unión con los avisos requiere coordenadas para unos **20 mil edificios** (2.152 en Ñuñoa). Recomiendo **geocodificar una vez cada edificio, con resguardos contra centroides**. Costo estimado: **USD 50 a 150 y menos de un día**.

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
- Un depto es un rol **habitacional**, **sin marca de casa** en la dirección (CASA, CS, CSA, CA), y que cumple una de dos:
  - tiene marca de depto (DP, DPA, DPC, DPTO, DEP, DTO, «D 14»…), o
  - está en un condominio (tiene rol de bien común) de **3 pisos o más**.
- Resultado: **1.016.439 deptos**. De ellos, 974.647 tienen marca de depto y 41.792 entran solo por el condominio. Quedan fuera 120.491 habitacionales en condominio, que son casas en condominio o de 1 a 2 pisos.
- Revisé a mano una muestra de 25 de los dudosos: hay deptos con grafías raras («DPC 1306», «DEP 210», «EDIF 9 PISO 5 51») y casas («CASA 55», «CSA»).
- **Año:** 1.016.438 deptos (100 %) tienen año de construcción en su línea habitacional. **Superficie:** 1.015.877 tienen superficie habitacional, con mediana de 51 m².
- **Edificio = rol de bien común** (predio 9xxxx) al que apunta cada depto: **13.666 edificios**. Otros 37.391 deptos no tienen bien común; agrupados por manzana y dirección son 6.379 edificios más. En total, **20.045**.
- **El año es del edificio:** en 12.677 de los 13.666 edificios todos los deptos tienen el mismo año; solo 413 tienen años que difieren en más de 2.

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
| Depto | **1.159.165** |
| Casa u otro habitacional | 1.178.142 |
| Estacionamiento | 756.712 |
| Bodega | 484.845 |
| Otro destino | 225.735 |

Estacionamientos y bodegas quedan fuera del precio: el precio de cierre se calcula **solo con el rol del depto**, dividido por su superficie habitacional.

- **Escrituras con estacionamiento o bodega:** de las ventas limpias de deptos de los últimos 24 meses (86.053), **41.605** vienen con estacionamiento o bodega en la misma escritura. En **4.393** esas unidades van en cero, o sea que el monto del depto las incluye.
- **Sensibilidad:** sacar esas 4.393 casi no mueve el resultado (punto 5).

## 4. Limpieza

Verificado. Las reglas se aplican en este orden sobre las 1.159.165 ventas de deptos; cada cifra es lo que descarta esa regla sobre lo que quedaba.

| Regla | Descarta |
|---|---:|
| Fecha de inscripción inválida o fuera de 1998-2026 | 2.279 |
| Sin monto (ni pesos ni UF) | 190.545 |
| Monto en cero | 12.275 |
| Mismo rol con varias filas el mismo día (cuotas o derechos) | 12.886 |
| Sin superficie habitacional en el catastro | 422 |
| Superficie fuera de 15-400 m² | 585 |
| Monto fuera de rango (< UF 300 o > UF 60.000) | 20.964 |
| UF/m² fuera de 10-300 | 26.366 |
| **Venta 2024+ bajo 0,7 × el avalúo fiscal vigente** | 2.200 |
| **Quedan** | **890.643 (76,8 %)** |

- **El filtro del avalúo:**
  - La venta dividida por el avalúo vigente, en deptos 2024+, tiene mediana 1,90 (p5 0,95; p2 0,73; p1 0,59).
  - Bajo 0,7 queda el 2 % más bajo: ahí caen las ventas entre relacionados y los actos que no son compraventa.
  - Solo se aplica a ventas de 2024 en adelante, porque el avalúo es el de hoy (2026-2) y una venta de 2012 no se puede medir contra él.
- **Herencias y permutas** no traen marca en el F2890. Las que tienen monto bajo caen en los filtros de rango y de avalúo; las que no traen monto caen en «sin monto».
- **Pesos a UF:** el 2008 en adelante viene mayormente en UF. Las ventas en pesos se pasan a UF con el valor de la UF de cada año (*supuesto*: un valor por año, error de ±3 %).

## 5. Precio de cierre contra precio de aviso

Verificado, con estas definiciones:
- **Cierre:** UF/m² de deptos con inscripción en los últimos 12 y 24 meses antes del corte (30-10-2026).
- **Aviso:** mediana de UF/m² de los avisos activos al 01-dic-2026 (superficie 15-400 m², UF/m² 10-300). Los avisos en pesos se pasan con la UF que usó la evaluación de la noche ($41.435).
- **Comparación justa:** reventas contra avisos de usados, y primeras ventas contra avisos de nuevos.
- **Tramos:** <40, 40-60, 60-80, 80-120 y 120+ m².
- **Muestra chica:** menos de 30 reventas o menos de 20 avisos en la celda.

**Resultado (mediana de las celdas con muestra suficiente):**

| Comparación (24 meses) | Celdas | Diferencia mediana |
|---|---:|---:|
| Reventa contra aviso usado | 78 | **−21,9 %** (p25 −26,7 · p75 −17,1) |
| Primera venta contra aviso nuevo | 56 | **−15,6 %** |
| Reventa contra usado, sin los montos que incluyen estacionamiento o bodega | 77 | −22,7 % |
| Primera venta contra nuevo, sin esos montos | 55 | −15,9 % |
| Reventa contra usado, solo escrituras sin estacionamiento ni bodega | 65 | −31,3 % |

**Cómo leerlo (supuesto):**
- La diferencia **no es solo la negociación.** Compara lo que se vendió con lo que **todavía está en oferta**, y lo que no se vende tiende a quedar publicado y a estar más caro. Mide el descuento contra el stock en oferta, que es lo que ve quien compra.
- Las escrituras sin estacionamiento ni bodega dan −31 % porque son deptos más chicos o antiguos (efecto de mezcla), no porque se negocie más.
- En La Florida <40 m², Cerrillos y Quilicura las diferencias son muy grandes: ahí la mezcla de tipologías (vivienda social contra estudio nuevo) pesa más que el precio.

**Tabla por comuna y tramo** (UF/m² de mediana; «Diferencia» = reventa 24 m contra aviso usado):

| Comuna | Tramo m² | Ventas 12 m | UF/m² 12 m | Ventas 24 m | UF/m² 24 m | Reventas 24 m | UF/m² reventa | Avisos usados | UF/m² aviso usado | Diferencia | Muestra |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Cerrillos | 40-60 | 636 | 53,9 | 1.594 | 50,2 | 265 | 25,0 | 21 | 50,7 | -50,7 % | ok |
| Cerrillos | 60-80 | 123 | 45,8 | 458 | 43,1 | 72 | 29,9 | 20 | 35,5 | -15,6 % | ok |
| Cerrillos | 80-120 | 4 | 31,4 | 9 | 38,6 | 9 | 38,6 | 3 | 50,0 | -22,7 % | chica |
| Cerrillos | <40 | 406 | 76,2 | 885 | 71,2 | 18 | 28,5 | 20 | 76,7 | -62,9 % | chica |
| Cerro Navia | 40-60 | 78 | 24,3 | 128 | 24,0 | 124 | 24,1 | 13 | 27,0 | -11,0 % | chica |
| Cerro Navia | 60-80 | 3 | 25,0 | 11 | 19,7 | 7 | 19,8 | 3 | 23,0 | -13,7 % | chica |
| Colina | 120+ | 13 | 82,5 | 26 | 59,5 | 9 | 58,3 | 19 | 70,0 | -16,8 % | chica |
| Colina | 80-120 | 3 | 77,3 | 4 | 71,0 | 4 | 71,0 | 12 | 79,9 | -11,2 % | chica |
| Colina | <40 | 2 | 23,0 | 7 | 21,1 | 7 | 21,1 | 1 | 87,9 | -76,0 % | chica |
| Conchali | 40-60 | 102 | 26,7 | 236 | 29,8 | 191 | 27,1 | 39 | 37,3 | -27,4 % | ok |
| Conchali | 60-80 | 37 | 24,6 | 67 | 25,4 | 67 | 25,4 | 19 | 35,3 | -28,0 % | chica |
| Conchali | <40 | 3 | 32,4 | 144 | 56,8 | 5 | 56,8 | 17 | 73,4 | -22,6 % | chica |
| El Bosque | 40-60 | 145 | 23,8 | 314 | 23,6 | 313 | 23,6 | 25 | 28,2 | -16,1 % | ok |
| El Bosque | 60-80 | 6 | 20,0 | 14 | 23,4 | 14 | 23,4 | 12 | 25,0 | -6,2 % | chica |
| El Bosque | <40 | 37 | 23,4 | 68 | 22,8 | 68 | 22,8 | 1 | 25,4 | -10,4 % | chica |
| Estacion Central | 40-60 | 497 | 41,8 | 1.215 | 46,4 | 534 | 31,7 | 684 | 46,4 | -31,7 % | ok |
| Estacion Central | 60-80 | 57 | 30,1 | 104 | 32,1 | 98 | 31,4 | 66 | 41,5 | -24,4 % | ok |
| Estacion Central | 80-120 | 16 | 21,4 | 54 | 27,7 | 32 | 22,4 | 20 | 23,3 | -3,8 % | ok |
| Estacion Central | <40 | 659 | 49,7 | 1.642 | 58,4 | 703 | 38,0 | 1.000 | 51,2 | -25,9 % | ok |
| Huechuraba | 120+ | 17 | 53,9 | 27 | 52,0 | 27 | 52,0 | 44 | 60,8 | -14,3 % | chica |
| Huechuraba | 40-60 | 72 | 68,7 | 404 | 60,3 | 66 | 25,4 | 12 | 77,9 | -67,4 % | chica |
| Huechuraba | 60-80 | 72 | 58,4 | 361 | 56,5 | 79 | 53,4 | 44 | 74,0 | -27,8 % | ok |
| Huechuraba | 80-120 | 114 | 55,9 | 249 | 59,0 | 170 | 53,6 | 94 | 60,4 | -11,2 % | ok |
| Huechuraba | <40 | 2 | 90,3 | 75 | 87,1 | 3 | 84,2 | 3 | 91,3 | -7,8 % | chica |
| Independencia | 40-60 | 453 | 53,8 | 976 | 55,9 | 403 | 34,4 | 428 | 47,1 | -26,8 % | ok |
| Independencia | 60-80 | 79 | 33,2 | 217 | 43,8 | 123 | 27,6 | 98 | 46,4 | -40,5 % | ok |
| Independencia | 80-120 | 3 | 24,0 | 7 | 23,1 | 7 | 23,1 | 3 | 33,3 | -30,7 % | chica |
| Independencia | <40 | 508 | 68,3 | 1.222 | 64,4 | 439 | 38,6 | 461 | 51,7 | -25,4 % | ok |
| La Cisterna | 40-60 | 835 | 57,6 | 1.743 | 55,6 | 564 | 35,7 | 340 | 50,7 | -29,6 % | ok |
| La Cisterna | 60-80 | 73 | 48,9 | 131 | 47,8 | 72 | 34,5 | 47 | 49,1 | -29,7 % | ok |
| La Cisterna | <40 | 709 | 73,2 | 1.355 | 71,8 | 234 | 65,6 | 201 | 62,3 | 5,3 % | ok |
| La Florida | 40-60 | 1.844 | 65,6 | 3.580 | 64,6 | 842 | 38,5 | 429 | 61,0 | -36,9 % | ok |
| La Florida | 60-80 | 430 | 49,9 | 924 | 53,3 | 494 | 39,0 | 275 | 49,7 | -21,5 % | ok |
| La Florida | 80-120 | 53 | 56,5 | 114 | 56,7 | 58 | 43,4 | 58 | 51,7 | -16,1 % | ok |
| La Florida | <40 | 1.608 | 95,4 | 3.596 | 88,4 | 436 | 41,4 | 248 | 76,4 | -45,9 % | ok |
| La Granja | 40-60 | 521 | 30,6 | 703 | 26,4 | 185 | 22,1 | 25 | 31,3 | -29,4 % | ok |
| La Granja | 60-80 | 24 | 21,7 | 55 | 21,6 | 11 | 21,6 | 1 | 29,2 | -26,0 % | chica |
| La Granja | <40 | 51 | 56,2 | 59 | 56,2 | 14 | 28,1 | 3 | 58,5 | -52,0 % | chica |
| La Pintana | 40-60 | 229 | 24,1 | 421 | 23,3 | 252 | 21,7 | 13 | 25,4 | -14,5 % | chica |
| La Pintana | 60-80 | 46 | 37,5 | 168 | 16,7 | 13 | 15,7 | 5 | 20,8 | -24,4 % | chica |
| La Pintana | <40 | 21 | 21,1 | 50 | 25,0 | 50 | 25,0 | 1 | 22,8 | 9,7 % | chica |
| La Reina | 120+ | 16 | 75,3 | 28 | 75,3 | 17 | 71,4 | 43 | 84,5 | -15,5 % | chica |
| La Reina | 40-60 | 53 | 80,4 | 103 | 82,7 | 61 | 64,2 | 22 | 89,1 | -28,0 % | ok |
| La Reina | 60-80 | 68 | 70,7 | 147 | 70,6 | 110 | 61,8 | 47 | 79,3 | -22,0 % | ok |
| La Reina | 80-120 | 59 | 71,8 | 113 | 71,3 | 80 | 65,0 | 54 | 83,3 | -21,9 % | ok |
| La Reina | <40 | 15 | 92,3 | 36 | 93,2 | 15 | 75,2 | 2 | 114,4 | -34,3 % | chica |
| Lampa | 40-60 | 9 | 25,1 | 25 | 25,1 | 25 | 25,1 | 7 | 37,1 | -32,3 % | chica |
| Lampa | 60-80 | 2 | 31,7 | 4 | 39,7 | 4 | 39,7 | 1 | 35,0 | 13,4 % | chica |
| Las Condes | 120+ | 604 | 77,9 | 1.286 | 79,3 | 1.064 | 74,8 | 1.435 | 85,2 | -12,2 % | ok |
| Las Condes | 40-60 | 415 | 101,9 | 1.028 | 104,0 | 727 | 95,0 | 208 | 122,2 | -22,3 % | ok |
| Las Condes | 60-80 | 610 | 88,3 | 1.448 | 89,6 | 1.149 | 82,6 | 346 | 102,9 | -19,7 % | ok |
| Las Condes | 80-120 | 774 | 77,1 | 1.663 | 77,3 | 1.424 | 74,1 | 685 | 92,5 | -19,9 % | ok |
| Las Condes | <40 | 282 | 116,1 | 623 | 114,9 | 426 | 112,2 | 73 | 138,5 | -19,0 % | ok |
| Lo Barnechea | 120+ | 205 | 92,9 | 508 | 91,8 | 426 | 89,3 | 520 | 96,8 | -7,8 % | ok |
| Lo Barnechea | 40-60 | 54 | 90,8 | 159 | 91,3 | 124 | 94,0 | 17 | 117,5 | -20,0 % | chica |
| Lo Barnechea | 60-80 | 90 | 88,3 | 208 | 90,1 | 159 | 86,2 | 58 | 103,7 | -16,9 % | ok |
| Lo Barnechea | 80-120 | 187 | 91,4 | 389 | 90,7 | 299 | 87,3 | 154 | 97,2 | -10,1 % | ok |
| Lo Barnechea | <40 | 23 | 114,1 | 45 | 112,5 | 32 | 107,1 | 1 | 100,0 | 7,1 % | chica |
| Lo Espejo | 40-60 | 120 | 24,0 | 235 | 23,8 | 235 | 23,8 | 6 | 27,7 | -14,1 % | chica |
| Lo Espejo | 60-80 | 19 | 18,1 | 35 | 17,1 | 35 | 17,1 | 2 | 25,8 | -33,5 % | chica |
| Lo Prado | 40-60 | 182 | 21,4 | 515 | 21,6 | 272 | 25,0 | 13 | 31,9 | -21,5 % | chica |
| Lo Prado | 60-80 | 23 | 25,0 | 48 | 23,4 | 44 | 25,0 | 9 | 29,7 | -15,6 % | chica |
| Macul | 40-60 | 880 | 64,0 | 1.744 | 63,9 | 476 | 46,6 | 247 | 61,5 | -24,3 % | ok |
| Macul | 60-80 | 387 | 61,1 | 756 | 55,9 | 399 | 42,0 | 239 | 57,1 | -26,5 % | ok |
| Macul | 80-120 | 17 | 47,2 | 33 | 51,6 | 24 | 45,0 | 34 | 56,2 | -19,9 % | chica |
| Macul | <40 | 543 | 86,0 | 1.034 | 81,5 | 179 | 57,7 | 135 | 71,4 | -19,2 % | ok |
| Maipu | 40-60 | 514 | 25,7 | 1.058 | 25,7 | 947 | 25,0 | 151 | 36,2 | -30,9 % | ok |
| Maipu | 60-80 | 121 | 47,6 | 277 | 48,1 | 163 | 36,2 | 77 | 46,9 | -22,7 % | ok |
| Maipu | 80-120 | 5 | 31,6 | 14 | 31,6 | 14 | 31,6 | 20 | 31,8 | -0,6 % | chica |
| Maipu | <40 | 18 | 33,2 | 40 | 30,9 | 40 | 30,9 | 10 | 65,3 | -52,7 % | chica |
| Nunoa | 120+ | 13 | 62,4 | 22 | 64,7 | 20 | 62,8 | 48 | 70,7 | -11,2 % | chica |
| Nunoa | 40-60 | 1.579 | 77,2 | 3.662 | 78,2 | 1.082 | 67,7 | 638 | 86,9 | -22,0 % | ok |
| Nunoa | 60-80 | 1.014 | 65,7 | 2.139 | 66,2 | 1.610 | 62,1 | 682 | 80,3 | -22,7 % | ok |
| Nunoa | 80-120 | 459 | 61,7 | 1.060 | 62,9 | 869 | 58,5 | 469 | 76,5 | -23,5 % | ok |
| Nunoa | <40 | 1.499 | 96,7 | 3.995 | 92,7 | 567 | 79,4 | 405 | 95,0 | -16,4 % | ok |
| Padre Hurtado | 40-60 | 49 | 42,1 | 271 | 40,0 | 10 | 33,2 | 5 | 34,1 | -2,7 % | chica |
| Padre Hurtado | 60-80 | 85 | 40,0 | 251 | 40,0 | 4 | 42,7 | 9 | 42,1 | 1,5 % | chica |
| Pedro Aguirre Cerda | 40-60 | 23 | 24,4 | 108 | 29,2 | 39 | 23,9 | 13 | 30,7 | -22,1 % | chica |
| Pedro Aguirre Cerda | 60-80 | 2 | 28,7 | 8 | 21,7 | 8 | 21,7 | 6 | 28,8 | -24,5 % | chica |
| Penaflor | 40-60 | 43 | 22,5 | 112 | 20,9 | 112 | 20,9 | 8 | 16,3 | 27,9 % | chica |
| Penalolen | 120+ | 28 | 57,1 | 62 | 57,5 | 32 | 57,1 | 50 | 65,0 | -12,1 % | ok |
| Penalolen | 40-60 | 222 | 31,5 | 709 | 25,5 | 238 | 29,0 | 25 | 35,4 | -18,2 % | ok |
| Penalolen | 60-80 | 51 | 42,0 | 200 | 39,8 | 41 | 40,0 | 30 | 58,3 | -31,4 % | ok |
| Penalolen | 80-120 | 70 | 69,3 | 160 | 69,1 | 47 | 59,8 | 50 | 72,6 | -17,6 % | ok |
| Providencia | 120+ | 179 | 67,6 | 368 | 65,9 | 343 | 64,4 | 322 | 75,1 | -14,3 % | ok |
| Providencia | 40-60 | 396 | 84,2 | 967 | 86,0 | 717 | 79,0 | 165 | 101,5 | -22,2 % | ok |
| Providencia | 60-80 | 598 | 76,4 | 1.247 | 77,0 | 975 | 71,6 | 310 | 94,1 | -24,0 % | ok |
| Providencia | 80-120 | 635 | 73,3 | 1.288 | 74,7 | 1.056 | 69,0 | 508 | 89,4 | -22,8 % | ok |
| Providencia | <40 | 188 | 94,2 | 512 | 95,1 | 414 | 92,5 | 67 | 115,4 | -19,9 % | ok |
| Pudahuel | 120+ |  |  | 2 | 57,4 | 2 | 57,4 | 1 | 11,7 | 391,1 % | chica |
| Pudahuel | 40-60 | 321 | 26,0 | 715 | 28,5 | 422 | 28,2 | 57 | 36,9 | -23,7 % | ok |
| Pudahuel | 60-80 | 68 | 28,6 | 118 | 37,0 | 83 | 36,8 | 22 | 45,6 | -19,3 % | ok |
| Pudahuel | 80-120 | 4 | 37,1 | 4 | 37,1 | 4 | 37,1 | 2 | 47,1 | -21,4 % | chica |
| Puente Alto | 40-60 | 495 | 28,6 | 1.924 | 22,5 | 777 | 22,3 | 53 | 28,5 | -21,8 % | ok |
| Puente Alto | 60-80 | 107 | 49,0 | 457 | 18,8 | 66 | 40,9 | 46 | 41,3 | -1,0 % | ok |
| Puente Alto | 80-120 | 22 | 47,2 | 30 | 43,9 | 15 | 33,7 | 6 | 39,4 | -14,6 % | chica |
| Puente Alto | <40 | 32 | 22,4 | 83 | 22,0 | 83 | 22,0 | 7 | 23,5 | -6,3 % | chica |
| Quilicura | 40-60 | 602 | 28,0 | 1.271 | 27,5 | 911 | 25,6 | 47 | 32,8 | -22,0 % | ok |
| Quilicura | 60-80 | 193 | 34,4 | 334 | 34,4 | 84 | 16,3 | 8 | 40,4 | -59,5 % | chica |
| Quilicura | 80-120 | 3 | 31,5 | 8 | 48,8 | 5 | 31,8 | 4 | 57,3 | -44,5 % | chica |
| Quilicura | <40 | 90 | 27,1 | 194 | 27,0 | 151 | 25,6 | 4 | 55,6 | -53,9 % | chica |
| Quinta Normal | 40-60 | 418 | 36,1 | 1.427 | 48,9 | 971 | 42,6 | 345 | 40,5 | 5,1 % | ok |
| Quinta Normal | 60-80 | 13 | 27,7 | 27 | 25,6 | 26 | 26,7 | 21 | 35,7 | -25,4 % | chica |
| Quinta Normal | 80-120 | 5 | 48,6 | 5 | 48,6 | 5 | 48,6 | 2 | 26,9 | 80,7 % | chica |
| Quinta Normal | <40 | 140 | 65,7 | 511 | 60,2 | 266 | 48,5 | 118 | 54,5 | -11,0 % | ok |
| Recoleta | 120+ | 1 | 45,4 | 2 | 42,8 | 2 | 42,8 | 9 | 37,3 | 14,9 % | chica |
| Recoleta | 40-60 | 252 | 34,6 | 481 | 32,3 | 363 | 26,6 | 121 | 50,0 | -46,8 % | ok |
| Recoleta | 60-80 | 68 | 32,5 | 147 | 34,1 | 137 | 33,3 | 122 | 48,9 | -31,8 % | ok |
| Recoleta | 80-120 | 14 | 25,4 | 20 | 30,6 | 20 | 30,6 | 27 | 44,0 | -30,6 % | chica |
| Recoleta | <40 | 67 | 46,4 | 147 | 51,8 | 99 | 42,8 | 53 | 54,5 | -21,5 % | ok |
| Renca | 40-60 | 323 | 22,0 | 616 | 26,7 | 371 | 27,3 | 28 | 35,3 | -22,6 % | ok |
| Renca | 60-80 | 4 | 25,0 | 15 | 25,7 | 14 | 25,0 | 7 | 40,6 | -38,3 % | chica |
| Renca | 80-120 | 1 | 20,2 | 2 | 23,4 | 2 | 23,4 | 1 | 23,0 | 1,4 % | chica |
| Renca | <40 | 36 | 30,6 | 122 | 30,8 | 117 | 30,4 | 8 | 55,4 | -45,2 % | chica |
| San Bernardo | 40-60 | 513 | 26,1 | 1.178 | 25,9 | 783 | 23,8 | 65 | 39,6 | -39,9 % | ok |
| San Bernardo | 60-80 | 61 | 43,3 | 135 | 44,3 | 70 | 36,6 | 36 | 46,5 | -21,2 % | ok |
| San Bernardo | 80-120 | 11 | 32,8 | 19 | 31,6 | 14 | 28,0 | 5 | 36,5 | -23,2 % | chica |
| San Bernardo | <40 | 85 | 26,9 | 207 | 26,4 | 155 | 24,4 | 18 | 62,8 | -61,2 % | chica |
| San Joaquin | 40-60 | 417 | 60,3 | 734 | 56,8 | 212 | 36,7 | 131 | 52,1 | -29,6 % | ok |
| San Joaquin | 60-80 | 93 | 48,7 | 183 | 45,8 | 72 | 28,8 | 47 | 44,6 | -35,3 % | ok |
| San Joaquin | 80-120 | 2 | 23,9 | 8 | 27,1 | 8 | 27,1 | 3 | 53,9 | -49,6 % | chica |
| San Joaquin | <40 | 193 | 77,1 | 326 | 72,1 | 91 | 56,1 | 55 | 67,1 | -16,5 % | ok |
| San Miguel | 120+ | 22 | 70,5 | 23 | 70,5 | 4 | 55,8 | 8 | 50,4 | 10,6 % | chica |
| San Miguel | 40-60 | 651 | 52,6 | 1.210 | 50,7 | 815 | 44,8 | 607 | 54,3 | -17,6 % | ok |
| San Miguel | 60-80 | 292 | 45,6 | 591 | 45,6 | 469 | 42,5 | 292 | 53,8 | -20,9 % | ok |
| San Miguel | 80-120 | 127 | 52,9 | 231 | 51,1 | 183 | 46,9 | 115 | 56,0 | -16,2 % | ok |
| San Miguel | <40 | 325 | 57,7 | 625 | 59,2 | 366 | 56,1 | 351 | 65,0 | -13,8 % | ok |
| San Ramon | 40-60 | 25 | 23,9 | 98 | 20,7 | 52 | 23,4 | 11 | 29,2 | -20,0 % | chica |
| San Ramon | <40 | 16 | 20,5 | 43 | 25,0 | 43 | 25,0 | 1 | 25,5 | -1,9 % | chica |
| Santiago | 120+ | 16 | 28,1 | 36 | 28,1 | 36 | 28,1 | 95 | 40,0 | -29,8 % | ok |
| Santiago | 40-60 | 2.027 | 47,5 | 4.655 | 50,0 | 2.925 | 41,3 | 2.430 | 52,6 | -21,6 % | ok |
| Santiago | 60-80 | 522 | 38,8 | 1.117 | 38,8 | 1.046 | 38,3 | 743 | 48,3 | -20,7 % | ok |
| Santiago | 80-120 | 106 | 34,2 | 261 | 33,9 | 257 | 33,8 | 193 | 44,8 | -24,5 % | ok |
| Santiago | <40 | 3.597 | 65,1 | 8.812 | 72,9 | 3.998 | 47,5 | 2.767 | 60,0 | -20,8 % | ok |
| Talagante | 40-60 | 25 | 21,7 | 36 | 21,7 | 32 | 21,5 | 7 | 34,2 | -37,2 % | chica |
| Talagante | <40 | 2 | 25,3 | 3 | 27,6 | 3 | 27,6 | 1 | 34,2 | -19,2 % | chica |
| Vitacura | 120+ | 429 | 94,2 | 949 | 95,3 | 705 | 87,8 | 907 | 95,1 | -7,6 % | ok |
| Vitacura | 40-60 | 50 | 123,8 | 136 | 125,1 | 40 | 108,4 | 19 | 124,0 | -12,6 % | chica |
| Vitacura | 60-80 | 131 | 102,3 | 271 | 103,2 | 179 | 93,3 | 54 | 123,2 | -24,2 % | ok |
| Vitacura | 80-120 | 340 | 96,2 | 677 | 96,1 | 483 | 87,7 | 239 | 111,6 | -21,5 % | ok |
| Vitacura | <40 | 5 | 102,6 | 9 | 102,6 | 9 | 102,6 | 4 | 183,7 | -44,2 % | chica |

## 6. Primera venta, reventa y plusvalía (solo deptos, ventas limpias)

**Definiciones (supuestos):**
- **Primera venta:** la primera transferencia observada del rol, inscrita a más tardar 3 años después del año de construcción, en edificios de 2000 en adelante. El archivo parte en 1998, así que antes no se puede saber cuál fue la primera.
- **Reventa:** cualquier venta posterior del mismo rol, o la primera observada si el edificio es anterior a 1997 o la venta es más de 3 años después de construido.
- **Plusvalía:** pares de ventas consecutivas del mismo depto, separadas por **4 a 6 años** («5 años») o **9 a 11 años** («10 años»). Se mide en **UF, o sea real** (sobre la inflación), y se informa la mediana de la variación anual compuesta.
- Ningún ajuste por remodelación ni por si una de las dos ventas incluía el estacionamiento.

**Verificado:**
- Ventas limpias de deptos: **485.408 primeras ventas**, **399.212 reventas** y 6.023 sin clasificar.
- Deptos (roles): 540.629 con una venta y **153.472 con dos o más**. **88.009** tienen la primera venta observada y al menos una reventa.

**Plusvalía en la RM:**

| Horizonte | Tipo de par | Pares | Variación total (mediana) | % anual real (mediana) |
|---|---|---:|---:|---:|
| 5 años | reventa → reventa | 16.558 | +21,8 % | **4,06 %** |
| 5 años | primera venta → reventa | 17.840 | +15,6 % | **2,98 %** |
| 10 años | reventa → reventa | 7.974 | +44,7 % | **3,75 %** |
| 10 años | primera venta → reventa | 8.209 | +35,5 % | **3,11 %** |

**Lectura (supuesto):** el depto nuevo rinde alrededor de **1 punto anual menos** que el usado en los primeros 5 años. Es el «premio de nuevo» que se pierde al revender (punto e del encargo). A 10 años la brecha baja a 0,6 puntos.

**Por comuna** («—» = menos de 30 pares):

| Comuna | Pares 5 a (rev→rev) | % anual 5 a | Pares 10 a (rev→rev) | % anual 10 a | Pares 5 a (1ª→rev) | % anual 5 a | Pares 10 a (1ª→rev) | % anual 10 a |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Las Condes | 3.238 | 4,01 | 1.619 | 3,92 | 1.737 | 2,71 | 701 | 3,14 |
| Santiago Centro | 2.277 | 3,30 | 1.105 | 2,44 | 3.343 | 4,95 | 2.021 | 3,28 |
| Providencia | 2.181 | 4,33 | 1.267 | 4,30 | 838 | 2,69 | 384 | 3,33 |
| Nunoa | 1.621 | 5,00 | 832 | 4,64 | 2.282 | 3,61 | 891 | 4,42 |
| Vitacura | 1.038 | 3,99 | 487 | 4,08 | 580 | 2,18 | 227 | 3,38 |
| La Florida | 572 | 4,02 | 248 | 3,43 | 673 | 2,03 | 348 | 2,86 |
| Santiago Oeste | 522 | 3,41 | 254 | 2,80 | 367 | 2,17 | 186 | 2,76 |
| Santiago Sur | 414 | 3,42 | 153 | 3,49 | 1.233 | 2,90 | 496 | 2,35 |
| San Miguel | 413 | 3,50 | 208 | 3,50 | 1.205 | 1,40 | 482 | 2,13 |
| Lo Barnechea | 385 | 3,10 | 159 | 3,27 | 523 | 2,41 | 154 | 2,16 |
| Maipu | 369 | 5,46 | 185 | 4,23 | 204 | 2,23 | 118 | 3,04 |
| Macul | 368 | 4,79 | 138 | 3,92 | 692 | 2,68 | 272 | 3,22 |
| Recoleta | 255 | 3,97 | 95 | 2,79 | 221 | 3,45 | 168 | 3,49 |
| Estacion Central | 223 | 2,11 | 86 | 1,99 | 824 | 1,99 | 272 | 0,37 |
| Puente Alto | 221 | 4,71 | 68 | 5,32 | 66 | 2,47 | 36 | 4,18 |
| Quilicura | 208 | 6,93 | 82 | 3,15 | 126 | 5,25 | 128 | 4,58 |
| Independencia | 203 | 1,02 | 90 | 2,71 | 1.051 | 1,04 | 339 | 1,07 |
| San Bernardo | 191 | 5,54 | 65 | 4,42 | 53 | -0,64 | 22 | — |
| Quinta Normal | 161 | 2,45 | 62 | 3,24 | 458 | 3,19 | 240 | 2,17 |
| Huechuraba | 154 | 3,70 | 52 | 4,03 | 205 | 3,55 | 77 | 3,68 |
| La Reina | 149 | 4,53 | 81 | 5,97 | 90 | 2,59 | 26 | — |
| Penalolen | 144 | 3,93 | 72 | 3,75 | 85 | 2,58 | 47 | 2,39 |
| La Cisterna | 134 | 3,40 | 82 | 2,63 | 316 | 1,90 | 177 | 3,27 |
| Pudahuel | 120 | 4,53 | 65 | 4,92 | 165 | 4,92 | 133 | 4,90 |
| Conchali | 118 | 3,20 | 50 | 3,10 | 77 | 2,31 | 58 | 3,74 |
| Cerrillos | 102 | 4,70 | 51 | 4,79 | 33 | -0,96 | 13 | — |
| Lo Prado | 99 | 4,25 | 63 | 4,63 | 3 | — | 2 | — |
| El Bosque | 89 | 6,28 | 30 | 5,39 | 65 | 4,02 | 43 | 3,37 |
| Renca | 86 | 5,98 | 29 | — | 43 | 2,05 | 16 | — |
| Colina | 85 | 8,60 | 21 | — | 2 | — | 2 | — |
| San Joaquin | 79 | 3,61 | 49 | 2,76 | 154 | 2,36 | 78 | 1,63 |
| Lo Espejo | 69 | 5,44 | 23 | — | 4 | — | 0 | — |
| La Pintana | 66 | 4,59 | 19 | — | 11 | — | 5 | — |
| Penaflor | 40 | 5,03 | 10 | — | 0 | — | 0 | — |
| Pedro Aguirre Cerda | 36 | 7,95 | 22 | — | 2 | — | 3 | — |
| La Granja | 25 | — | 17 | — | 32 | 2,95 | 18 | — |
| San Ramon | 25 | — | 11 | — | 0 | — | 1 | — |
| Cerro Navia | 24 | — | 9 | — | 29 | — | 14 | — |
| Melipilla | 21 | — | 7 | — | 2 | — | 0 | — |
| Talagante | 14 | — | 4 | — | 6 | — | 4 | — |
| Paine | 10 | — | 2 | — | 0 | — | 0 | — |
| El Monte | 5 | — | 1 | — | 0 | — | 0 | — |
| Lampa | 4 | — | 0 | — | 25 | — | 6 | — |
| Calera De Tango | 0 | — | 1 | — | 0 | — | 0 | — |
| Buin | 0 | — | 0 | — | 11 | — | 1 | — |
| Pirque | 0 | — | 0 | — | 2 | — | 0 | — |
| Padre Hurtado | 0 | — | 0 | — | 2 | — | 0 | — |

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
| Deptos | 106.025 | 1.016.439 |
| Edificios por bien común | 1.454 | 13.666 |
| Edificios sin bien común (manzana + dirección) | 698 | 6.379 |
| **Edificios en total** | **2.152** | **20.045** |
| Direcciones distintas (edificio × número de calle) | 3.401 | 40.304 |
| Edificios con más de una dirección (torres con otro número) | 450 | 5.196 |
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
| Volumen | Del orden de una consulta por manzana (decenas de miles) | 20.045 si basta una dirección por edificio; 40.304 si van todas |
| Costo | Sin precio; el costo es legal y de mantención | *Supuesto, verificar el precio vigente:* ~USD 5 por mil después de 10 mil gratis al mes → **USD 50 (20 mil) a USD 150 (40 mil)** |
| Tiempo | Desconocido | Menos de una hora de llamadas; más la limpieza de abreviaturas y la revisión, **1 a 2 días** |
| Actualización | Cada semestre, por rol | Solo los edificios nuevos de cada semestre (cientos) |

**Recomendación:** geocodificar una vez cada edificio, con estos resguardos para no repetir el incidente de los centroides:
1. Se aceptan solo resultados **a la puerta o interpolados en la cuadra**. Nada que sea un resultado parcial, una comuna o una calle sin número.
2. **El número del resultado tiene que ser el de la dirección**, y el punto tiene que caer dentro de su comuna.
3. **Si más de 3 direcciones distintas caen en el mismo punto, ninguna se acepta** (es la firma del centroide). Lo mismo si un punto queda a menos de 200 m del centro de la comuna con varias direcciones.
4. La coordenada se guarda **en la tabla de edificios, con su origen y su precisión**. Nunca se escribe en `scraped_properties`.
5. **Unión:** el aviso se une al edificio más cercano a menos de 35 m en la misma comuna. Si hay dos edificios con años que difieren en más de 2 dentro de ese radio, no se une.
6. **Antes de prenderla, prueba en Ñuñoa** (2.152 edificios, 3.401 direcciones, dentro del cupo gratis) contra sus avisos con año de la ficha. Se prende para la RM solo si el año coincide (±2) en el 90 % o más.

La cartografía del SII queda como mejora futura si llega la autorización escrita y con ella un acceso a los polígonos.

## 9. Tablas propuestas (no aplicadas)

Cambios respecto del reporte anterior:
- No se cargan las líneas de construcción ni todos los roles: **solo deptos, edificios y ventas de deptos**.
- Cada tabla lleva **`origen`** para poder apagar lo del SII.
- La unión con los avisos va en una tabla aparte, sin tocar `scraped_properties`.

**Para apagarlo:** una llave `config.sii_activo` (`'true'`/`'false'`). Los lectores filtran por `origen` cuando esté en `'false'`, o se borra todo con `delete ... where origen = 'sii'`.

**Tamaño estimado (supuesto, por el ancho de fila medido en memoria y un índice por tabla):**
- `sii_deptos`: 1,02 millones de filas, ~150 MB.
- `sii_ventas_deptos`: 890 mil limpias más las descartadas marcadas, ~1,16 millones de filas, ~200 MB. Solo 2010 en adelante serían 789 mil limpias.
- `sii_edificios`: 20 mil filas, ~5 MB.
- `aviso_edificio_sii`: hasta 32 mil filas, ~3 MB.
- **Total: ~350 MB** sobre los 779 MB que pesa hoy la base. Cargando solo las ventas limpias de 2015 en adelante (583 mil), baja a ~250 MB.

**Actualización:**
- Catastro: cada semestre, con su columna `semestre`. Se reemplazan deptos y edificios y se conservan las coordenadas de los edificios que siguen existiendo.
- F2890: en cada corte se reemplaza entero, porque no trae una clave estable por venta.

**Privacidad:** el catastro y el F2890 no traen dueños ni RUT, así que no hay columnas que excluir por eso. La dirección de cada depto queda solo en `sii_deptos`, con RLS sin políticas; hacia afuera se usa solo lo agregado por edificio.

Las funciones de lectura que se escriban después siguen la regla de las funciones con parámetros (plpgsql con plan a medida y medición antes de mergear). Aquí solo van las tablas.

```sql
-- SII FASE 0 parte 2: tablas propuestas. NO APLICADAS.
-- Origen de los datos: catastro del semestre y F2890 por corte. Uso interno; RLS sin políticas.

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
  constraint sii_edificios_llave unique nulls not distinct (semestre, comuna_cod, bc_manzana, bc_predio, manzana, dir_edificio)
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
  descarte text check (descarte in ('fecha', 'sin_monto', 'cero', 'cuota', 'sin_superficie',
                                    'superficie', 'rango_monto', 'rango_uf_m2', 'bajo_avaluo'))
);
create index sii_ventas_deptos_rol on public.sii_ventas_deptos (comuna_cod, manzana, predio);
create index sii_ventas_deptos_fecha on public.sii_ventas_deptos (fecha_inscripcion) where descarte is null;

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
- el cruce por comuna y período, los tipos de venta y cada regla de limpieza;
- los precios de cierre contra aviso por celda y su sensibilidad al estacionamiento;
- los conteos de primera venta, reventa y pares de plusvalía;
- los edificios de Ñuñoa y de la RM; los avisos con 25 años supuestos y con año de la ficha;
- que el avalúo exento no sirve para saber si un depto es DFL-2.

**Supuesto:**
- la regla de qué es un depto (revisada con una muestra de 25, no exhaustiva);
- la definición de primera venta y reventa;
- la UF anual para pasar los montos en pesos;
- el umbral de 0,7 × el avalúo;
- que lo que no cruza en las comunas rurales es la serie agrícola;
- la lectura del descuento como «contra el stock en oferta»;
- el rango de 9 a 13 mil avisos con año real;
- el precio de la geocodificación (verificar el vigente);
- los tamaños en la base.

**No se pudo responder:**
- **DFL-2:** no hay ningún campo que lo marque, ni en el catastro ni en el F2890.
- **La tasa real de unión** de avisos con edificios: requiere geocodificar, que esta fase no permitía.
- **Ventas entre relacionados con monto normal y herencias con monto:** no tienen marca y no se pueden separar.
- **Plusvalía de deptos en las comunas con pocos pares** (marcadas «—»).
