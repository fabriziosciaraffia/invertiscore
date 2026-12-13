# Valor de los usados con ventas reales · FASE 0 (medición)

Medido el **13 y 14-dic-2026**. Solo lectura: no hay código en la app, no se escribió nada en la base y nada va a master. Uso interno: ningún texto público nombra el origen de las ventas, y `sii_activo` sigue en `false`.

Cada cifra lleva su marca:
- **[V] Verificado:** contado o medido directo sobre la base o el caché.
- **[I] Inferido:** sale de un cálculo con supuestos de método, dichos en el mismo punto.
- **[S] Supuesto:** no medido.

**Scripts** (en `scripts/analisis/valor-ventas/`):
- `01-bajar.py` baja los insumos por PostgREST, en lotes de 1.000 con paginación por llave y por comuna, a un caché local fuera del repo.
- `02-medir.py` calcula A, B, C, D y F.
- `02b-controles.py` corre los controles.
- `03-efecto.ts` calcula E con la misma cadena del cron `activo-avisos`, sin escribir.

**Insumos** [V]:
- 827.825 ventas limpias, de las que 380.094 son reventas.
- 19.980 edificios, de los que 3.634 tienen punto.
- 1.013.041 deptos del catastro.
- 19.793 avisos usados evaluados y activos.
- 18.625 avisos usados históricos de Santiago y Ñuñoa, con 502.469 registros de precio.

La última escritura es del **14-oct-2026** y la última inscripción del **21-oct-2026**. Tus conteos (15.818 y 36.648) cuadran con la **fecha de escritura** contada hasta hoy: con esa definición dan 15.813 y 36.537. El documento usa la escritura como fecha de la venta y la inscripción como el día en que la venta se conoce.

---

## Resumen

1. **Con ventas reales se erra menos que con el radio de avisos, y por mucho.** Lo medido en las mismas 2.271 ventas de Santiago y Ñuñoa (abr–oct 2026) [V]:

   | Método | Error mediano | Dentro del 10 % | Dentro del 20 % | Sesgo |
   |---|---:|---:|---:|---:|
   | Ventas reales | 12,6 % | 42 % | 68 % | +1,5 % |
   | Radio de avisos, como está hoy | 31,8 % | 15 % | 31 % | +30 % (sobrevalora) |
   | Radio de avisos con el sesgo corregido (calibrado en abr–jun, probado en jul–oct) | 16,0 % | 36 % | 59 % | — |

   Con el sesgo corregido, el radio sigue errando más que las ventas reales, que en esa misma prueba de jul–oct erran 12,4 % [I].
2. **El radio de hoy pone el valor ~13 % sobre lo que se cierra** (mediana en los 3.644 avisos unidos) [V]. El precio publicado queda **~19-23 % sobre el cierre** del mismo edificio [V]. No es un tema de superficie: el m² del aviso y el del catastro miden casi lo mismo (razón 1,03) [V].
3. **El puente es el cuello de botella.** Hoy se pueden unir **3.645 de 19.793 avisos (18 %)**, casi todos en Santiago y Ñuñoa, las dos comunas con edificios ubicados. La dirección no sirve de puente: **solo 328 avisos traen calle y número** [V]. Para el resto hay que ubicar unos **16.350 edificios** (punto A).
4. **Dónde erra más el método de ventas:** en el nivel de comuna y tipología (19,8 %) y en las comunas de menos ventas por edificio: La Pintana, Puente Alto, San Joaquín, Melipilla, Estación Central y Quinta Normal [V]. Con ventas del mismo edificio, Las Condes y Ñuñoa bajan al **10 %** [V].
5. **Efecto en los veredictos, sin cambiar nada** [V]: en los 3.645 avisos unidos, la regla nueva de Comprar cambia de nivel en **360 (9,9 %)**. Los Comprar bajan de **622 a 419**, y casi todos los cambios van hacia abajo. La regla de precio bajo casi no se mueve: deja fuera 14 avisos hoy y 8 con ventas.

---

## A · El puente aviso-edificio

### Lo que se une hoy [V]

| Comuna | Avisos | Edificios (con punto) | Pin ≤ 10 m | ≤ 30 m | ≤ 50 m | ≤ 30 m sin ambigüedad | Con calle y número | Por dirección (sin pin) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Santiago (las tres) | 5.011 | 2.066 (1.962) | 1.614 | 3.363 | 4.148 | 2.376 | 6 | 1 |
| Ñuñoa | 1.991 | 2.150 (1.672) | 685 | 1.219 | 1.622 | 1.041 | 8 | 0 |
| Estación Central | 1.443 | 563 (0) | — | — | — | — | 159 | 120 |
| Independencia | 824 | 259 (0) | — | — | — | — | 64 | 49 |
| Quinta Normal | 385 | 150 (0) | — | — | — | — | 41 | 35 |
| La Florida | 848 | 928 (0) | — | — | — | — | 11 | 8 |
| San Miguel, Macul, La Cisterna y San Joaquín | 2.429 | 1.629 (0) | — | — | — | — | 28 | 14 |
| Las 30 comunas restantes | 6.862 | 12.235 (0) | — | — | — | — | 11 | 0 |
| **Total** | **19.793** | **19.980 (3.634)** | 2.299 | 4.582 | 5.770 | **3.417** | 328 | **227** |

**Unidos: 3.645.** Son 3.417 por pin (el edificio más cercano a ≤ 30 m y ningún otro a ≤ 30 m), más 228 por dirección: el número exacto más una palabra de la calle, contra `dir_edificio` y las direcciones de `sii_deptos`, con un solo edificio posible. Los avisos con calle y número salen casi todos de un formato de publicación («Av. Ecuador 3866 (1 Est)»). Donde hay pin y dirección a la vez (3 casos), coinciden en 2.

Notas:
- La unión vigente en la base (`aviso_edificio_sii`, 1.596 filas, regla de 35 m con el año a ±2) es más estricta. Para esta medición se usó la regla de 30 m sin ambigüedad.
- Una unión a 50 m sumaría ~2.300 avisos más, pero con ambigüedad. No se usó.
- La dirección no puede ser el puente: el 94 % de los avisos no trae dirección, y de los que sí, la mayoría es solo «Departamento en <calle>».

### Lo que haría falta para los otros ~16.350 edificios

**Método:** el mismo de Ñuñoa (parte 3 de la FASE 0). Se geocodifica una vez cada edificio por su `dir_edificio`, con los resguardos contra el centroide:
- puerta o cuadra;
- número y comuna correctos;
- ningún punto compartido por más de 3 direcciones.

Después se valida la unión contra los avisos que traen el año de la ficha (el año a ±2). Santiago mostró que la validación del año puede fallar por la ficha y no por el pin, así que se valida por comuna.

**Fuente:**
- **Google Geocoding, con la llave del SII** que ya se usó (`GOOGLE_GEOCODING_KEY_SII`). Es lo único probado: Ñuñoa usó 3.287 llamadas para 2.150 edificios (≈ 1,5 por edificio).
- Alternativas no probadas [S]:
  - Nominatim/OSM: gratis, pero con pocos números de calle en Chile y una política de uso que limita las cargas masivas.
  - La cartografía del SII por rol: daría el predio exacto, pero no es una interfaz abierta y sus condiciones de uso habría que revisarlas.

**Costo, solo cotizado, sin correr nada** [S, con la lista de precios de Google conocida de 2025, que hay que verificar antes]:
- ~16.350 edificios × 1,5 ≈ **25.000 llamadas**.
- Google da ~10.000 llamadas gratis al mes; sobre eso cobra ~US$5 por cada 1.000.
- En un solo mes serían ≈ **US$75**. Repartido en tres meses dentro del tramo gratis, **US$0**.
- La llave ya llevaba 7.575 llamadas en diciembre.

**Cuánto tardaría** [I]:
- Las llamadas son minutos; la validación por comuna es lo largo. Ñuñoa tomó ~1 día de trabajo.
- Por orden de avisos, siete comunas reúnen ~8.900 avisos y ~7.150 edificios (≈ 11.000 llamadas): Las Condes, Estación Central, San Miguel, Providencia, Vitacura, La Florida e Independencia.
- Eso cabe en un mes y en **1 a 2 semanas** de trabajo. El resto de la RM, otras 2 o 3 semanas.

**Lo que se ganaría** [I]: en la prueba D, el 66 % de las ventas encuentra 3 o más ventas de su propio edificio en los 24 meses previos (nivel 1). Si la unión llegara al ~50 % de los avisos en todas las comunas, como en Santiago y Ñuñoa, ~6.500 de cada 19.800 avisos tendrían valor del mismo edificio.

---

## B · El valor con ventas reales

### La cascada [V el conteo, I el método]

Para cada aviso unido, en UF/m², con reventas limpias:
- **Exclusiones:** quedan fuera las que llevan el estacionamiento o la bodega dentro del monto (abajo) y las ventas con la misma unidad repetida en menos de 6 meses (la limpieza ya saca las reventas rápidas).
- **Ajuste de fecha:** cada venta se lleva a hoy con el índice de su comuna (abajo).
- **Los niveles:**
  - **N1:** mismo edificio, 24 meses, al menos 3 ventas.
  - **N2:** edificios parecidos cercanos (a 1.000 m o menos, mismo tramo de año y misma calidad del catastro), 24 meses, al menos 5 ventas. Solo existe donde hay edificios con punto.
  - **N3:** comuna y tipología (tramo de superficie: < 40, 40–55, 55–75, 75–100 y 100 o más m²), 24 meses, al menos 10.
  - **N4:** la comuna entera.
- **El valor** es la mediana.

| Nivel | Avisos unidos | Ventas que lo respaldan (mediana · p10) |
|---|---:|---:|
| N1 · mismo edificio | 2.533 | 9 · 3 |
| N2 · edificios parecidos cercanos | 1.042 | 136 · 37 |
| N3 · comuna y tipología | 70 | 232 · 184 |
| N4 · comuna | 0 | — |

Por comuna:
- **Santiago:** 1.776 en N1, 599 en N2 y 3 en N3.
- **Ñuñoa:** 580 en N1, 443 en N2 y 18 en N3.
- Las comunas unidas solo por dirección caen en N1 o N3, porque N2 necesita puntos.

### Estacionamiento y bodega dentro del monto [V]

- **En el total de reventas limpias:** de 380.094, 175.286 tienen estacionamiento o bodega, y en **87.732 el monto los incluye**.
- **En los últimos 24 meses son pocas:** 2.691 de 39.718 (7 %).
- **Cuánto inflan:** en el mismo edificio y el mismo año, el UF/m² con el monto que los incluye sale **+7,6 %** sobre el que no los incluye (mediana de 26.843 celdas; p25 −4,0 %, p75 +20,5 %).
- **Decisión de la medición:** se excluyen de la base y de la prueba en vez de deflactarlas. Con 7 % de las ventas recientes, sacarlas cuesta poco muestra.

### El rezago [V]

- **Lo que pasa:** las ventas de los últimos meses llegan incompletas. Por fecha de escritura: ~1.700 al mes hasta jul-2026, 1.443 en agosto, 844 en septiembre y 36 en octubre.
- **Lo que se hizo:**
  - El índice usa solo los pares cuya segunda venta se inscribió **más de 6 meses antes del corte**. Su último trimestre completo es el 2026T1.
  - De ahí a hoy el índice se deja **plano** [S]: no se extrapola la tendencia.
  - Las ventas de los últimos 6 meses sí entran como testigos de valor (un testigo de julio vale), pero no estiman tendencia.

### Cómo se lleva una venta de hace 18 meses a hoy [I]

- **El índice:** uno de ventas repetidas por comuna (Bailey-Muth-Nourse, trimestral desde 2008). Se arma con la misma unidad (comuna, manzana y predio) vendida dos veces, separadas por 6 meses a 15 años, con la superficie a ±5 % y sin el estacionamiento dentro del monto.
- **La regla:** la comuna con 300 pares o más usa su índice; la que tiene menos, el de la RM.
- **Total: 77.915 pares.** La RM: **−0,2 % en los últimos 12 meses** y −1,5 % al año en 5 años, en UF.

Pares por comuna (las que tienen índice propio):

| Comuna | Pares | Var. 12 m |
|---|---:|---:|
| Santiago Centro | 15.405 | −1,8 % |
| Ñuñoa | 5.821 | −2,5 % |
| Las Condes | 5.559 | +0,5 % |
| Providencia | 4.310 | +7,2 % |
| Santiago Sur | 4.189 | −7,4 % |
| Estación Central | 3.734 | −12,6 % |
| San Miguel | 3.418 | −0,9 % |
| Independencia | 3.252 | +7,1 % |
| La Florida | 3.088 | −3,6 % |
| Santiago Oeste | 2.421 | −10,1 % |
| Quinta Normal | 2.308 | −3,5 % |
| Macul | 2.252 | +3,6 % |
| La Cisterna | 2.161 | +14,7 % |
| Maipú | 2.034 | −1,1 % |
| Quilicura | 2.004 | +11,4 % |
| Vitacura | 1.907 | +7,5 % |
| Puente Alto | 1.427 | +0,3 % |
| Recoleta | 1.257 | −11,2 % |
| Lo Barnechea | 1.213 | −0,5 % |
| San Bernardo | 1.111 | +5,5 % |
| Pudahuel | 1.002 | −9,3 % |
| 12 comunas más, entre 300 y 1.000 pares | | |

**Ojo:** la variación de 12 meses de un índice trimestral es ruidosa. Por eso se usa para trasladar ventas de 24 meses, no para afirmar tendencias. En las comunas con 300 a 1.000 pares, el valor no debería mostrarse como tendencia.

---

## C · Contra el valor de hoy (radio de avisos)

### Diferencia ventas / radio − 1, por comuna [V]

| Comuna | Avisos | Mediana | p10 | p90 | Más de 10 % | Más de 20 % |
|---|---:|---:|---:|---:|---:|---:|
| Santiago | 2.377 | −12,3 % | −29,9 % | +13,8 % | 1.636 | 860 |
| Ñuñoa | 1.041 | −12,7 % | −28,6 % | +2,9 % | 658 | 291 |
| Estación Central | 120 | −25,6 % | −42,6 % | −7,8 % | 109 | 84 |
| Independencia | 49 | −15,6 % | −33,1 % | +4,1 % | 42 | 21 |
| Quinta Normal | 35 | +13,9 % | −28,2 % | +24,0 % | 32 | 16 |
| Otras (5 comunas, 22 avisos) | 22 | — | — | — | 14 | 11 |
| **Total** | **3.644** | **−12,8 %** | **−30,4 %** | **+10,3 %** | **2.491 (68 %)** | **1.283 (35 %)** |

Solo con el mismo edificio (N1): mediana −12,6 %, con 1.735 de 2.532 a más de 10 % y 857 a más de 20 %.

### La brecha entre lo publicado y lo que se cierra

- **Por m²** [V]: el precio publicado de cada aviso queda en mediana **+25,5 %** sobre su valor de ventas (Santiago +25,8 %, Ñuñoa +21,7 %).
- **Por precio total** [V], que no depende de cómo se mida la superficie: en 472 edificios con 5 o más reventas, el precio publicado queda **+22,7 %** sobre el monto mediano de cierre, y **+19 %** a igual superficie.
- **El m² mide lo mismo** [V]: en 646 edificios con 2 o más avisos, la mediana del m² publicado es **1,03** veces la del catastro (p25 0,93, p75 1,18). La brecha es de precio, no de superficie.

---

## D · La prueba: error contra ventas reales

**Prueba** [V]: las **19.657 reventas limpias** inscritas entre el 21-oct-2025 y el 21-oct-2026, sin estacionamiento dentro del monto.

**Solo datos anteriores:**
- Para cada venta se usan solo las ventas **inscritas antes de su escritura**, de los 24 meses previos, sin ella misma.
- El índice es el que se conocía 6 meses antes de empezar la prueba: plano desde el 2025T1.

### Por nivel [V]

| Nivel | Ventas | Error mediano | Dentro del 10 % | Dentro del 20 % | Sesgo | p80 del error |
|---|---:|---:|---:|---:|---:|---:|
| N1 · 10 o más ventas | 5.170 | 12,0 % | 44 % | 69 % | +0,2 % | 26,6 % |
| N1 · 5 a 9 ventas | 4.712 | 12,5 % | 42 % | 68 % | 0,0 % | 28,2 % |
| N1 · 3 o 4 ventas | 3.128 | 13,8 % | 39 % | 64 % | −0,6 % | 32,2 % |
| N2 · parecidos cercanos | 1.234 | 15,2 % | 35 % | 60 % | −0,5 % | 32,9 % |
| N3 · comuna y tipología | 5.347 | 19,8 % | 27 % | 51 % | +0,1 % | 46,0 % |
| N4 · comuna | 56 | 19,1 % | 30 % | 52 % | −5,8 % | 45,8 % |
| **Total** | **19.647** | **14,4 %** | **37 %** | **62 %** | **0,0 %** | — |

(10 ventas quedaron sin valor.)

### Por comuna (30 ventas o más) [V]

- **Erran menos** (≈ 11–12 %): Las Condes 11,1 %, Quilicura 11,1 %, Lo Barnechea 11,2 %, Maipú 11,5 %, Cerro Navia 11,5 %, Ñuñoa 11,8 %, Vitacura 12,1 %, Colina 12,1 %, La Reina 12,2 % y Huechuraba 12,4 %.
- **Erran más** (≥ 19 %): La Pintana 29,9 % (sesgo −19 %), San Joaquín 26,3 %, Melipilla 24,6 %, Puente Alto 23,9 %, Estación Central 20,2 %, Quinta Normal 20,2 %, San Ramón 20,3 %, Conchalí 19,6 %, Lo Prado 19,5 % y La Florida 19,3 %.
- **Las grandes en el medio:** Santiago Centro 14,3 %, Providencia 15,2 % y San Miguel 17,2 %.

Con el mismo edificio (N1), en las comunas grandes:

| Comuna · N1 | Ventas | Error mediano | Dentro del 10 % | Dentro del 20 % |
|---|---:|---:|---:|---:|
| Las Condes | 1.199 | 9,6 % | 52 % | 77 % |
| Ñuñoa | 1.129 | 10,5 % | 49 % | 75 % |
| Providencia | 571 | 11,8 % | 43 % | 70 % |
| La Florida | 616 | 13,3 % | 41 % | 66 % |
| Santiago Centro | 2.279 | 13,4 % | 40 % | 67 % |
| San Miguel | 636 | 16,5 % | 31 % | 59 % |
| Estación Central | 573 | 17,5 % | 35 % | 54 % |

### El método de hoy contra las mismas ventas [I, por el método reconstruido]

**Cómo se reconstruyó el radio:** no existe un historial del valor del radio por aviso, porque la noche guarda solo el de hoy. Se rearmó en la fecha de cada venta con la misma regla de `getSugerencias`:
- los avisos usados vivos ese día, con su precio de ese día llevado a UF con la UF de su día;
- radio adaptativo de 500 a 2.000 m hasta 20 comparables;
- superficie a ±30 %, outliers por IQR y al menos 5 comparables.

**Diferencia con el radio real:** sin el filtro de dormitorios, porque la venta no trae dormitorios.

**Alcance:** solo las ventas en edificios con punto (Santiago y Ñuñoa), escrituradas desde el 15-abr-2026, porque los avisos guardados empiezan a mediados de marzo. Son 2.271 ventas con los dos valores.

| | Error mediano | Dentro del 10 % | Dentro del 20 % | Sesgo |
|---|---:|---:|---:|---:|
| Radio de avisos | **31,8 %** | 15 % | 31 % | +30,2 % |
| Ventas reales | **12,6 %** | 42 % | 68 % | +1,5 % |

| Comuna | Radio: error · sesgo | Ventas: error · sesgo |
|---|---|---|
| Santiago Centro (1.066) | 29,5 % · +28 % | 13,3 % · +2 % |
| Santiago Oeste (187) | 39,7 % · +29 % | 13,4 % · +1 % |
| Santiago Sur (273) | 43,5 % · +44 % | 14,5 % · +4 % |
| Ñuñoa (745) | 30,0 % · +30 % | 11,1 % · +1 % |

**Fuera de muestra, con el sesgo del radio corregido:** se calibró el factor de cada comuna con las ventas de abr–jun (Santiago Centro 1,27, Oeste 1,35, Sur 1,48, Ñuñoa 1,31) y se probó en jul–oct (1.019 ventas):

| Método | Error mediano | Dentro del 10 % | Dentro del 20 % |
|---|---:|---:|---:|
| Radio corregido | 16,0 % | 36 % | 59 % |
| Ventas reales | 12,4 % | 42 % | 69 % |

**Qué método erra menos y dónde:** **ventas reales, en las cuatro comunas donde se pudo comparar y en los dos niveles (N1 y N2).** Sin corregir, el radio erra 2,5 veces más, casi todo por su sesgo: valora lo publicado, que está ~20-30 % sobre el cierre. Corregido, la brecha baja a ~4 puntos de error mediano, pero el factor no es estable: va de 1,27 a 1,48 entre comunas vecinas. Fuera de Santiago y Ñuñoa la comparación **no se pudo hacer**, por falta de puntos de edificio [V].

---

## E · Efecto en los veredictos (sin cambiar nada)

Sobre los **3.645 avisos unidos**, con la misma cadena del cron `activo-avisos` corrida dos veces en el mismo momento:
- **Insumos comunes:** el cap de la celda en vivo, el freno de la comuna, la tasa de hoy (4,14 %) y la UF de hoy.
- **Lo único que cambia:** el radio. Una vez, el que guardó la noche; la otra, el valor de ventas × m².
- **Por qué no se compara con el nivel guardado:** fue calculado con otra tasa. Así, la diferencia es solo el valor.

### Regla de precio bajo del radio [V]

La regla: precio < 0,6 × UF/m² × m², con 10 o más comparables.

| | Avisos que la regla deja fuera |
|---|---:|
| Hoy, con el radio de avisos | 14 |
| Con ventas reales (10 o más ventas en el nivel que dio el valor) | 8 |
| Salen de la regla | 13 |
| Entran a la regla | 7 |

El efecto es chico porque el umbral de 0,6 está lejos de los dos valores.

### Regla nueva de Comprar [V]

**Cambian de nivel 360 de 3.645 avisos (9,9 %).**

| Hoy → con ventas | Avisos |
|---|---:|
| Comprar → Comprar | 403 |
| **Comprar → Ajustar** | **219** |
| Ajustar → Comprar | 16 |
| Ajustar → Ajustar | 1.547 |
| Ajustar → No conviene | 71 |
| No conviene → Ajustar | 54 |
| No conviene → No conviene | 1.335 |

**Los Comprar pasan de 622 a 419 (−33 %).** El valor de ventas es ~13 % más bajo que el radio (punto C). Cuando el radio era el testigo del valor del medio, o empujaba el medio hacia arriba, el valor base baja y el g de empate sube.

**Testigos del valor del medio:**
- **Antes:** el radio era el testigo en 1.254 avisos.
- **Con ventas:** pasa a serlo en 582.
- **El resto:** el precio o el ingreso toman su lugar: 517 avisos pasan de «radio» a «precio» y 395 de «radio» a «ingreso».

**Por comuna:**
- Santiago, 238 de 2.378.
- Ñuñoa, 112 de 1.041.
- Estación Central, 4 de 120.
- Quinta Normal, 2 de 35.
- Independencia, 1 de 49.
- Las otras cinco, 3 de 22.

**Por nivel de la cascada:**
- N1, 267 de 2.533 (10,5 %).
- N2, 89 de 1.042 (8,5 %).
- N3, 4 de 70.

**Lectura** [I]: con ventas reales la regla se pone **más exigente**. Uno de cada tres Comprar de Santiago y Ñuñoa lo era porque el radio de avisos valoraba el depto sobre lo que se cierra en su edificio.

---

## F · Cómo se mostraría (propuesta)

**El rango:** el valor ± el error típico de su nivel, sacado de la prueba D. Se muestran la mediana y el rango del p20 al p80 del error, redondeado.

| Confianza | Cuándo | Error mediano | Rango que se mostraría |
|---|---|---:|---|
| **Alta** | Mismo edificio con 5 o más ventas en 24 meses | 12 % | valor −12 % / +12 %, y en el texto «entre X y Y» |
| **Media** | Mismo edificio con 3–4 ventas, o edificios parecidos cercanos | 14–15 % | ±15 % |
| **Baja** | Comuna y tipología | 20 % | ±20 %, con la nota de que no hay ventas del edificio |
| Sin valor de ventas | Menos de 10 ventas en la comuna | — | se cae al radio de hoy, marcado como precio publicado |

**El error por comuna:** donde la comuna erra bastante más que su nivel, el rango se ensancha al error de la comuna. Pasa en La Pintana, San Joaquín, Puente Alto, Melipilla, Estación Central y Quinta Normal, con ≥ 20 % (tabla de D). Recomiendo dejar fuera de la primera etapa las comunas con menos de 100 ventas de prueba o un sesgo mayor a ±10 % (La Pintana, Melipilla y La Granja). [I: los cortes son propuesta, no medida.]

**Lo que se dice** (copy por definir con `ux-cx-franco`, sin nombrar el origen):
- «Valor de cierre estimado».
- Una frase sobre el respaldo, por ejemplo «con N ventas del mismo edificio en los últimos dos años».

---

## Lo que no se midió y queda abierto

- **Ajuste por superficie, piso y orientación dentro del edificio:** la mediana del edificio es plana. Un ajuste por superficie podría bajar el error de N1. No medido [S].
- **Ventas de los nuevos:** quedan fuera; son primeras ventas y otra pregunta.
- **El índice plano desde 2026T1** es un supuesto [S]: si la caída de algunas comunas siguió, el valor de hoy queda alto en esas comunas.
- **La reconstrucción del radio** no filtra por dormitorios [I]: podría explicar parte de su error, pero no su sesgo de +30 %, que se repite igual en N1 y N2.
