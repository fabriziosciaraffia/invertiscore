# SII · FASE 0, tercera parte

Fecha: 01-dic-2026. Nada se cargó en la base. Sigue de [fase0-parte2.md](fase0-parte2.md); las cifras de esa parte corresponden a las reglas de limpieza `2026-12-01`, y **esta parte las reemplaza con las reglas `2026-12-01e`** (`scripts/sii/limpieza.py`).

| Punto | Estado |
|---|---|
| 1. Plusvalía por comuna para el motor | **En la rama**: `docs/sii/plusvalia-por-comuna.json`, regenerado con las reglas finales y con desglose por época |
| 2. Limpieza fuera de Ñuñoa | **Hecho**: revisión en Estación Central y Puente Alto, edificios con vivienda subsidiada y cuatro reglas corregidas |
| 3. Ventas sin monto | **Hecho**: es un tema de época, no de comuna. No afecta el precio de cierre; sí cambia cómo leer la plusvalía |
| 4. Superficie del catastro contra la del aviso | **Cerrado el 02-dic-2026** (abajo): en la mediana miden lo mismo |
| 5. Prueba de unión en Ñuñoa | **Hecha el 02-dic-2026** con una llave propia (abajo): 74,5 % de los edificios con punto, 44,5 % de los avisos unidos, año a ±2 en 92 % |

---

## 1. Plusvalía por comuna (`docs/sii/plusvalia-por-comuna.json`)

**Qué trae (verificado):**
- 47 filas: cada comuna con pares, una fila **Santiago** (13101 + 13134 + 13135) y una fila **RM**. Agregados; sin ventas individuales.
- Para reventa → reventa y primera venta → reventa, a 5 y 10 años: pares, mediana, p25 y p75 del % anual real (en UF).
- Además, **`por_inicio`**: la misma cifra según el año de la primera venta del par.

**El desglose por época es lo más importante del archivo** (verificado, RM, reventa → reventa a 5 años):

| Inicio del par | Pares | % anual real (mediana) |
|---|---:|---:|
| 2010-2012 | 2.573 | **9,73** |
| 2013-2015 | 3.680 | **5,44** |
| 2016-2018 | 3.141 | **3,05** |
| 2019-2021 | 2.209 | **0,21** |
| Total | 15.208 | 4,16 |

- En Santiago (las tres juntas): 8,67 % → 5,96 % → 1,43 % → **−1,83 %**.
- **El total mezcla el alza de 2010 a 2018 con el estancamiento posterior.** Si el motor usa el total como la plusvalía esperada de hoy, la sobrestima. *Recomendación (supuesto):* usar los pares que empiezan en 2016 o después, o dejar la plusvalía como escenario y no como cifra única.
- No hay pares que empiecen antes de 2010 en cantidad útil porque esas ventas no traen monto (punto 3).

## 2. Limpieza fuera de Ñuñoa

### Lo que cambió en las reglas

| Cambio | Por qué (de la revisión a mano) | Efecto |
|---|---|---|
| **`subsidiada`, edificios mixtos**: en los edificios donde las primeras ventas se parten en dos grupos de precio **en la misma época**, cada primera venta se compara con su grupo y las reventas con las reventas; el grupo bajo queda como `subsidiada` | La mejora propuesta en la parte 2. El grupo bajo vende a montos redondos de tope de subsidio (UF 900, 1.100, 1.400), con la misma superficie y en los mismos meses que el alto (Gabriel Palma 814 en Recoleta, Las Araucarias 2701 en Independencia, La Galaxia 3161 en Maipú) | 83 edificios mixtos |
| **`subsidiada`, edificios de precio plano**: el 40 % o más de las primeras ventas al mismo monto, de UF 2.600 o menos | En Puente Alto pasaban como limpias edificios 100 % subsidiados: Av. Juanita 1688 (73 % a UF 921), La Novela 2383 (85 % a UF 1.125), El Laucho 2351 (73 % a UF 1.259) | 276 edificios más; 35.828 ventas `subsidiada` en total, en 359 edificios |
| **`monto_de_escritura`**: varios deptos de la misma escritura con el mismo monto, que leído por depto queda sobre 1,4 veces sus pares y leído como total calza con ellos | Nicasio Retamales 115 (Estación Central): DP 1408 y DP 1409 con UF 2.974 cada uno = el total de la escritura repetido | 214 ventas |
| **«Alto» antes de 2020 exige 2,5 veces sus pares** (antes: 1,6 contra el edificio) | En Puente Alto, 3 de 4 «altos» de 2018-2019 a 1,7-2,4 veces sus pares eran de mercado frente a pares sucios. En Estación Central los verdaderos estaban todos sobre 2,7 | `pares_alto` baja de 5.249 a 2.127 |
| **Zona gris con testigo**: desde 2020, una venta de monto bajo sin pares no es simbólica si queda igual o sobre su avalúo | Bloques enteros se venden de verdad a 8-10 UF/m² (J. Orrego 757 en Puente Alto, a 1,28 su avalúo) | 1.846 ventas de la zona gris aceptadas (antes 1.235) |

Lo intenté y no sirvió: **separar solo primeras ventas de reventas en todo edificio.** Las unidades subsidiadas y las de mercado son todas primeras ventas, así que esa separación no las distingue. Y la primera detección de mixtos confundía dos etapas vendidas con años de diferencia; por eso la regla exige que los dos grupos vendan en la misma época.

### Cifras con las reglas finales (verificado)

| Motivo | Ventas |
|---|---:|
| `fecha` | 2.269 |
| `sin_monto` | 189.329 |
| `cero` | 12.173 |
| `duplicado` | 1.655 |
| `cuota` | 10.694 |
| `monto_de_escritura` | 214 |
| `simbolico` | 36.799 |
| `superficie` | 775 |
| `alto_absoluto` | 1.489 |
| `pares_bajo` | 29.189 |
| `pares_alto` | 2.127 |
| `bajo_avaluo` | 1.061 |
| `subsidiada` | 35.828 |
| `reventa_rapida` | 3.634 |
| **Limpias** | **827.825 de 1.155.061 (71,7 %)**; 535.948 desde 2015 |

| Comuna | Ventas | Limpias | Desde 2015: limpias / ventas | Motivos principales desde 2015 |
|---|---:|---:|---|---|
| Estación Central | 48.423 | 40.782 (84,2 %) | 34.805 / 38.926 | subsidiada 1.556 · cero 854 · pares bajo 570 · simbólico 307 · bajo avalúo 206 · cuota 204 · pares alto 184 |
| Puente Alto | 18.395 | 9.600 (52,2 %) | 7.758 / 10.847 | subsidiada 1.923 · simbólico 647 · pares bajo 167 · cuota 135 · reventa rápida 119 |
| Ñuñoa | 123.790 | 97.240 (78,6 %) | 64.765 / 69.313 | pares bajo 2.202 · cuota 713 · simbólico 520 · cero 321 · duplicado 205 · subsidiada 184 |

**Puente Alto queda con la mitad de sus ventas.** No es porque las reglas estén mal: ahí pesa la vivienda subsidiada (precio fijado, no de mercado) y la de montos simbólicos. El precio de mercado de Puente Alto sale de menos ventas, y eso se nota en la muestra por tramo.

### Revisión a mano (30 descartadas y 30 aceptadas por comuna, ventas de 2015 en adelante)

Cada venta se miró con:
- la dirección del edificio, el monto, la superficie y el UF/m²;
- la mediana de sus pares y cuántos son;
- la venta contra el avalúo;
- la venta anterior y la siguiente del mismo depto.

Las cifras son con las reglas finales. Con las primeras reglas, Puente Alto daba 23 o 24 de 30 en descartadas.

**Estación Central**

| Regla | Muestra | Bien descartadas | Nota |
|---|---:|---:|---|
| `pares_bajo` | 7 | 7 | A 0,23-0,53 de sus pares y 0,39-0,95 del avalúo, varias con el mismo depto vendido al doble antes o después |
| `pares_alto` | 3 | 3 | 118-153 UF/m², a 4,6-5,3 veces el avalúo: ventas de varias unidades |
| `monto_de_escritura` | 1 | 1 | Nicasio Retamales 115 |
| `simbolico` | 3 | 3 | |
| `bajo_avaluo` | 3 | 3 | Coronel Godoy 149: el edificio entero en primera venta a ~21 UF/m², y el mismo depto revendido a 47,7 al año siguiente. Venta en bloque, que los pares no ven porque todo el edificio vende igual; el avalúo sí la ve |
| `subsidiada` | 3 | 2 | Av. Las Torres 285 (UF 2.382-2.647, a 1,7-1,9 del avalúo) es dudosa: podría ser de mercado |
| `reventa_rapida` | 4 | 3 | En dos pares no se sabe cuál venta es la rara y se marcan las dos |
| `cuota`, `duplicado`, `cero`, `alto_absoluto` | 5 | 5 | |
| **Descartadas** | **29** | **27 (93 %)** | La 30ª (Vecinal Portalblo 1, zona gris a 1,06 del avalúo) ahora pasa como limpia; dudosa |
| **Aceptadas** | **30** | **30** | Incluye estudios de 20 m² a 72 UF/m², con pares que dicen lo mismo |

**Puente Alto**

| Regla | Muestra | Bien descartadas | Nota |
|---|---:|---:|---|
| `pares_bajo` | 7 | 7 | Tolpan Interior 1166 DP 205 (UF 1.400 exacto) es una unidad subsidiada que no se detectó como tal, pero el resultado es correcto |
| `pares_alto` | 1 | 1 | Los otros 3 de la muestra ahora pasan como limpios, con razón |
| `simbolico` | 3 | 1 | Dos dudosas: 8 UF/m² a 0,77-0,78 del avalúo, una de 2018 sin testigo |
| `bajo_avaluo` | 3 | 3 | |
| `subsidiada` | 3 | 3 | UF 1.100 exacto |
| `reventa_rapida` | 4 | 2-3 | Sin pares y antes de 2020 se marcan las dos ventas del par |
| `cuota`, `duplicado`, `cero`, `alto_absoluto` | 5 | 5 | |
| **Descartadas** | **26** | **22-23 (85-88 %)** | Las otras 4 de la muestra ahora pasan como limpias, con razón |
| **Aceptadas** | **30** | **30** | 5 pasaron a `subsidiada` (Av. Juanita, La Novela, El Laucho: edificios 100 % subsidiados) y las 25 que siguen limpias están bien |

**Lo que todavía falla (verificado en las muestras):**
- La **reventa rápida sin pares y antes de 2020** marca las dos ventas del par aunque solo una sea rara. Pierde ventas, no ensucia.
- **Simbólicas de antes de 2020 sin pares** en bloques baratos: no hay avalúo que confirme.
- **Unidades subsidiadas sueltas** en edificios que no son mixtos ni de precio plano (Tolpan Interior 1166): caen por `pares_bajo` o pasan.
- **Ventas en bloque a un fondo** (Coronel Godoy 149): las ve el avalúo desde 2024; antes de 2024, no.

### Efecto en las cifras de la parte 2 (verificado)
- **Precio de cierre contra aviso:** reventa contra usado −21,1 % (78 celdas); primera venta contra nuevo −15,6 % (55 celdas). Casi igual.
- **Plusvalía RM:** reventa a 5 años 4,16 % (15.208 pares); a 10 años 3,97 % (7.414); primera venta a reventa a 5 años 3,34 % (16.247); a 10 años 3,22 % (7.475).

## 3. Ventas sin monto

**Verificado:** 189.329 de 1.152.792 ventas de deptos con fecha válida (16,4 %).

| Período de inscripción | 1998-04 | 2005-09 | 2010-14 | 2015-19 | 2020-26 |
|---|---:|---:|---:|---:|---:|
| % sin monto, RM | 53,8 | 62,3 | 2,8 | **0,0** | **0,0** |
| % sin monto, Las Condes | 63,1 | 62,7 | 3,7 | 0,0 | 0,0 |
| % sin monto, Providencia | 49,6 | 56,8 | 3,8 | 0,0 | 0,0 |

- **Es un tema de época, no de comuna.** Antes de 2010 falta en más de la mitad de las ventas en todas las comunas. Desde 2015 no falta en ninguna.
- Las Condes (26,9 %) y Providencia (24,1 %) pesan más porque tienen más ventas de esos años. Ñuñoa (14,9 %) vendió la mayor parte después de 2015.
- **Dentro de la época sin montos**, faltan más en algunos grupos:
  - **Primeras ventas:** 41 % en Las Condes y Providencia, contra 14 % en las reventas.
  - **Edificios de 0 a 3 años:** 43 %, contra 4-7 % en los de más de 20.
  - **Deptos de avalúo por m² más alto:** en Las Condes 19 % en el quintil más barato y 30-31 % en los caros.
  - No se concentra en pocos edificios: los 20 con más faltas explican entre 11 % y 25 %, y ningún edificio con 10 o más ventas carece de todos los montos.

**¿Sesga el precio?** El precio de cierre de 12 y 24 meses **no**: en los últimos 24 meses no hay ninguna venta sin monto en Las Condes, Providencia, Ñuñoa, Santiago, Vitacura, San Miguel ni La Florida. Reponderar por quintil de avalúo no cambia la mediana (verificado).

**¿Sesga la plusvalía?** **Sí, de forma indirecta:**
- Los pares que empiezan antes de 2010 son pocos, y de esos faltan más los de primera venta y los de deptos caros. La plusvalía queda medida casi entera sobre 2010-2026.
- En ese período, el resultado depende mucho del año de inicio (punto 1): en Las Condes, reventa a 5 años, 9,13 % anual si el par empieza en 2010-12 y 0,15 % si empieza en 2019 o después.
- La primera venta → reventa a 10 años de Las Condes y Providencia se apoya sobre todo en pares de 2010-2016; los de 2005-2009 casi no tienen monto.
- *Supuesto:* no hay un sesgo por comuna que corregir, sino una cifra que depende de la época. Por eso el JSON trae `por_inicio`.

## 4. Superficie: ¿miden lo mismo el catastro y los avisos?

**No se pudo medir:** requiere avisos unidos a su edificio (punto 5).

**Verificado en el código:**
- Desde el 02-sep-2026 los avisos guardan la **superficie útil** (`src/lib/services/scraper/toctoc.ts`, posiciones [33]/[34] del listado). Hasta esa fecha se mezclaba con la construida.
- El listado trae además la **construida** ([27]/[28]) y la **terraza** ([29]/[30]), que hoy no se guardan.

**Del catastro:**
- Se usa la suma de las líneas de construcción habitacionales del depto (mediana 51 m²).
- *Supuesto:* el SII registra superficie construida, que incluye muros y quizás parte de la terraza. Si es así, el UF/m² de cierre queda **bajo** el real comparado con el del aviso (que divide por la útil), y **parte del −21 % sería medición y no descuento**.

**Cómo se mide cuando haya unión:** con los avisos unidos a su edificio, comparar la superficie del aviso con la de los deptos del catastro de ese edificio con los mismos dormitorios. Mejor todavía, guardar también la construida y la terraza del listado (es un cambio en el scraper, fuera de esta fase).

## 5. Prueba de unión en Ñuñoa: detenida antes de llamar

**Verificado:**
- **Precio vigente de Google:** Geocoding es un SKU «Essentials». Trae **10.000 pedidos gratis al mes por cuenta de facturación** y después se cobra por mil; la página de precios muestra dos cifras (USD 5,00 y USD 2,83 por mil) y no está claro cuál rige. Fuentes: [precios de Google Maps Platform](https://developers.google.com/maps/billing-and-pricing/pricing), [categorías de precio](https://developers.google.com/maps/billing-and-pricing/pricing-categories), [resumen](https://developers.google.com/maps/billing-and-pricing/overview).
- Las 3.398 direcciones de Ñuñoa **caben en el cupo gratis**. Pero **ese cupo es el mismo que usa la app**: el geocoder de direcciones (`/api/geocode`) y el buscador de direcciones del formulario van a la misma cuenta de Google, y desde aquí no veo cuánto llevan este mes.
- **La llave de `.env.local` no sirve:** tiene restricción de referrer, y la Geocoding API la rechaza («API keys with referer restrictions cannot be used with this API»; medido en agosto y anotado en la memoria). Usar la ruta de la app en producción sería gastar la cuota de la app y pasar por su servidor, y no lo hice.

**No llamé a ningún servicio.** Tampoco se revisaron los puntos con 20 o más avisos contra un resultado de geocodificación, ni se midió el descuento en edificios unidos: las dos cosas necesitan la unión.

**Lo que hace falta para seguir** (cualquiera de las dos):
1. **Una llave de servidor solo para esto:** sin restricción de referrer, limitada a la Geocoding API, idealmente en un proyecto de Google aparte para que no comparta cupo con la app. Se agrega como variable en `.env.local` (el nombre lo eliges tú; yo la leería solo al ejecutar).
2. **O la confirmación de cuánto lleva la app este mes en Geocoding**, desde la consola de Google, para saber que las 3.398 llamadas no la empujan sobre las 10.000.

Con eso, la prueba sigue el plan del punto 8 de la parte 2:
- solo resultados a la puerta;
- descarte de puntos compartidos por más de 3 direcciones;
- unión a 35 m sin ambigüedad;
- validación contra los avisos de Ñuñoa con el año de la ficha;
- revisión previa de los puntos con 20 o más avisos;
- el descuento en los edificios unidos.

---

## Verificado y supuesto

**Verificado:**
- El JSON y sus cifras.
- Las reglas nuevas y sus efectos, y las 120 ventas revisadas a mano en Estación Central y Puente Alto.
- Los edificios mixtos y de precio plano, con montos de tope de subsidio.
- Que la falta de monto es de antes de 2010 y no toca el cierre de 24 meses.
- Cómo varía la plusvalía según la época.
- Qué superficie guardan los avisos.
- El precio y el cupo de Google, y que la llave local no sirve.

**Supuesto:**
- Que el grupo bajo de un edificio mixto y el monto común de un edificio de precio plano son vivienda subsidiada. Los montos lo sugieren con fuerza (UF 900, 1.100, 1.400, 2.200), pero no hay un campo que lo diga.
- Los umbrales nuevos (2,5 sin testigo, 1,4 para el monto de escritura, 40 % y UF 2.600 para el precio plano, 1,6 entre grupos de un mixto).
- La recomendación de usar pares desde 2016 para la plusvalía de hoy.
- Que el catastro mide superficie construida.

**No se pudo responder:** la superficie (punto 4), la tasa de unión, el año coincidente y el descuento en edificios unidos (punto 5).


---

## Puntos 4 y 5, cerrados (02-dic-2026)

Fabrizio dejó una llave propia de Google para esto (`GOOGLE_GEOCODING_KEY_SII`, en el `.env.local` del worktree), con un tope de 4.000 llamadas. Scripts: `scripts/sii/union_nunoa.py` (preparar y unir) y `scripts/sii/geocodificar.py` (las llamadas, con el tope en un registro local). A Google fue **solo la dirección del edificio** (calle, número, comuna), nunca la del depto. Las respuestas y la unión quedan fuera del repo. No se escribió nada en `scraped_properties` ni en la base.

### 5 · La unión (verificado)

**Llamadas:** 3.287, todas con respuesta OK (las 3.318 direcciones de edificio de Ñuñoa menos las repetidas tras limpiar abreviaturas). Bajo el tope de 4.000.

**Resguardos por dirección:**

| Resultado | Direcciones |
|---|---:|
| Aceptada (a la puerta, número y comuna correctos, punto no compartido) | 2.218 |
| Coincidencia parcial | 804 |
| Punto compartido por más de 3 direcciones (firma de centroide) | 147 |
| Otra comuna (Peñalolén, Renca, Providencia, Santiago, otras) | 64 |
| No es a la puerta (centro geométrico) | 50 |
| El número no calza | 4 |

- **Edificios con punto: 1.601 de 2.150 (74,5 %)**; con al menos una dirección a la puerta exacta (ROOFTOP), 1.556 (72,4 %). Concentran 91.744 de los 105.928 deptos (87 %).
- **Sensibilidad, no aplicada:** de las 804 parciales, 190 pasan los otros tres resguardos (a la puerta, número y comuna), y en los ejemplos son correctas (abreviaturas como «LS LEONES» → «Av. Los Leones»). Aceptarlas subiría la cobertura; queda para decidir antes de la RM.

**Puntos con 20 o más avisos:** son 14 en Ñuñoa, todos de obra nueva (20 a 123 unidades en el mismo punto). En 10 de los 14 el edificio del catastro más cercano está a más de 35 m, y en 4 está a 3-30 m con año 2023-2024. Lectura: son proyectos en venta que todavía no están (o recién están) en el catastro. No unen mal; simplemente no unen.

**Avisos:**

| | Avisos con coordenada | Unidos | % |
|---|---:|---:|---:|
| Todos | 3.468 | 1.542 | **44,5 %** |
| Usados | 2.364 | 1.233 | 52,2 % |
| Nuevos | 1.104 | 309 | 28,0 % |

- Fuera de la unión: 1.527 sin edificio a 35 m (edificios sin punto o proyectos nuevos) y 399 ambiguos (otro edificio de año distinto a 35 m). Distancia mediana de los unidos: 13 m.
- **Año, validación:**
  - Contra los 35 avisos de Ñuñoa con año exacto de la ficha (`anios_edificio`): 12 quedan unidos y 9 calzan a ±2 (75 %).
  - Contra la antigüedad leída de la ficha en la evaluación (año ≈ 2026 − antigüedad): de 67 avisos, 37 quedan unidos y **34 calzan a ±2 (91,9 %)**, todos exactos.
  - Los tres que no calzan aparecen en las dos muestras. Uno queda a 34 m, en el borde del radio (edificio de 2023 contra 1981 de la ficha); uno es un edificio de 6 deptos (1968 contra 1994); y uno difiere en 3 años (2013 contra 2016).
  - **Pasa el 90 % que fijé, pero con 37 casos.** No alcanza para dar la unión por validada en la RM: haría falta una muestra mayor, por ejemplo leyendo el año de la ficha de unos 200 avisos unidos (dentro del cupo de lecturas de Invierte o del relleno, no del mapa).
- **Avisos con 25 años supuestos en Ñuñoa: 1.948; quedan unidos 1.035 (53,1 %).** Esos tendrían el año real del catastro. Aplicado a la RM, el rango estimado de la parte 2 (9 a 13 mil de 16.650, 55 % a 80 %) queda en su piso: en Ñuñoa es 53 %.

### 4 · Superficie (verificado)

- **En edificios de una sola tipología** (rango intercuartil de la superficie de sus deptos ≤ 10 % de la mediana; 130 usados unidos), la superficie útil del aviso dividida por la del catastro tiene **mediana 1,000** (p25 0,879 · p75 1,093). El 33 % cae a ±5 %; el 28,5 % del aviso dice menos y el 38,5 % dice más.
- En todos los usados unidos (1.181), contra la mediana de su edificio: 1,046.
- **Lectura:** en la mediana el catastro y el aviso miden lo mismo; la dispersión es grande, por errores de los dos lados (avisos que publican la total, catastros con la terraza en otra línea). **El descuento de 21 % de la parte 2 no es un artefacto de la superficie.**

### Descuento real en el mismo edificio (verificado)

Precio por m² de las ventas limpias del mismo edificio en los últimos 24 meses (edificios con 3 ventas o más), contra el precio por m² del aviso unido:

| | Avisos | Edificios | Diferencia mediana | p25 | p75 |
|---|---:|---:|---:|---:|---:|
| Todos | 1.142 | 314 | **−13,0 %** | −22,2 % | −5,1 % |
| Usados | 886 | 305 | **−15,0 %** | −23,7 % | −5,7 % |
| Nuevos | 256 | 27 | **−9,3 %** | −15,2 % | −4,3 % |

- **En el mismo edificio el cierre va 15 % bajo el aviso en usados y 9 % en nuevos**, menos que el 21 % y 16 % de la comparación por comuna y tramo de la parte 2. La diferencia es la mezcla: por comuna, los avisos y las ventas no son los mismos edificios.
- Pasar el cierre a m² útiles no lo cambia (factor 1,000).
- Sigue valiendo la advertencia de la parte 2: el aviso es lo que **sigue** en oferta, así que la diferencia es contra el stock y no solo la negociación.
