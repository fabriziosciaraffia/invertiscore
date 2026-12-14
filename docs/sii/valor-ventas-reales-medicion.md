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
- `04-paquete.py` (segunda vuelta) arma el precio del paquete desde los archivos de origen locales.

**Insumos** [V]:
- 827.825 ventas limpias, de las que 380.094 son reventas.
- 19.980 edificios, de los que 3.634 tienen punto.
- 1.013.041 deptos del catastro.
- 19.793 avisos usados evaluados y activos.
- 18.625 avisos usados históricos de Santiago y Ñuñoa, con 502.469 registros de precio.

La última escritura es del **14-oct-2026** y la última inscripción del **21-oct-2026**. Tus conteos (15.818 y 36.648) cuadran con la **fecha de escritura** contada hasta hoy: con esa definición dan 15.813 y 36.537. El documento usa la escritura como fecha de la venta y la inscripción como el día en que la venta se conoce.

---

## Tercera vuelta (14-dic-2026): el atajo por comuna y una ubicación que se pueda guardar

Solo lectura, como las anteriores: no se escribió nada en la base, no se tocó `scraped_properties` ni la evaluación de la noche, y no se hizo **ninguna consulta de geocodificación a Google**. Todo se mide con el precio del **paquete** (segunda vuelta).

**Scripts nuevos:**
- `05-atajo.py`: la brecha por comuna, el error del radio corregido, la estabilidad y el rezago.
- `06-efecto-atajo.ts`: el efecto en los veredictos, con la cadena del cron `activo-avisos`, sin escribir.
- `07-ubicar.py`: el camino de los avisos y la muestra de Nominatim.
- `01-bajar.py` ahora baja también el inventario de avisos (`scraped_properties`, solo lectura) para reconstruir lo que estaba publicado cada día.

### Resumen de la tercera vuelta

1. **La brecha entre publicado y cerrado por comuna:** mediana **+22,6 %** sobre los 22.822 usados en venta activos [V]. Va de **+3,3 %** (Vitacura) a **+81,3 %** (Recoleta), con 30 comunas medidas que cubren 22.700 de esos avisos (99,5 %).
2. **El atajo por comuna no necesita el puente de edificios** [V]. Con la corrección por comuna y tipología, el error contra ventas reales queda en **16,2 %**, contra 15,9 % con la corrección por edificio. Son 0,3 puntos peor, y la diferencia se midió solo donde hay edificios: Santiago y Ñuñoa, 1.119 ventas.
3. **El radio corregido mejora en las 19 comunas con 30 o más ventas de prueba, y no empeora en ninguna** [V]. En total, el error pasa de **24,5 % a 17,8 %**, con el sesgo de +20,8 % a **+0,1 %**; las ventas reales erran 13,2 %. **Donde casi no mejora:** Las Condes, Lo Barnechea, Vitacura, Macul, Providencia y San Miguel. **Donde queda sesgado:** La Florida (+20 %) y Recoleta (−12 %).
4. **Efecto en los veredictos, sobre los 19.585 usados con nivel** [V]: si el valor del medio se divide por la brecha de su comuna y tipología, **cambian de nivel 1.665 (8,5 %)**. Los **Comprar pasan de 4.095 a 3.191 (−22 %)**: 919 bajan a Ajustar y 15 suben. La regla de **precio bajo** pasa de **91 a 32**.
5. **La actualización:** mensual, con una ventana de 6 meses de escrituras y un desfase de **3 meses, no 6**: a los 3 meses ya se conoce el 98 % de las ventas y la mediana no se mueve [V].
6. **La ubicación de los edificios sin Google: el SII calza por rol, exacto, pero no hay vía de descarga.**
   - **La llave:** el visor «SII Mapas» identifica cada predio por comuna, manzana y predio, la misma llave de `sii_edificios` [V].
   - **La precisión:** en 20 edificios consultados a mano, el punto del SII queda a **11 m** (mediana) del que tenemos [V]. En 2 de los 20, **nuestro punto de Google estaba mal**: a 537 m y a 8,4 km.
   - **Lo que falta:** para obtener la cartografía hay que pedirla por transparencia; hay un borrador listo para revisar.
   - **Los otros caminos:** Nominatim (OSM) ubica con el número exacto ~45 % de los edificios sin punto; los avisos, el 4,8 %.

### 1. La brecha por comuna, con el paquete [V]

**Cómo se mide:**
- **Celda:** comuna × tipología. La tipología es una banda de superficie: <40, 40-55, 55-75, 75-100 y 100+ m².
- **Brecha de la celda:** el UF/m² mediano de los avisos usados que estuvieron publicados entre abril y septiembre de 2026, dividido por el UF/m² mediano del **paquete** de las reventas escrituradas en la misma ventana y conocidas hasta el 21-oct-2026.
- **Mínimo:** una celda cuenta si tiene **15 o más avisos y 15 o más ventas**.
- **Brecha de la comuna:** la media geométrica de sus celdas, pesada por los avisos activos.
- **Intervalo:** 90 %, por bootstrap con 300 repeticiones.

| Comuna | Brecha | IC 90 % | Celdas | Ventas | Avisos |
|---|---|---|---|---|---|
| Santiago | +19,9 % | 18,5–21,6 | 5 | 1.875 | 8.839 |
| Las Condes | +9,4 % | 7,8–11,4 | 5 | 1.046 | 3.901 |
| Ñuñoa | +15,3 % | 13,4–17,4 | 5 | 970 | 3.643 |
| San Miguel | +9,7 % | 7,4–12,6 | 5 | 389 | 2.600 |
| Estación Central | +34,6 % | 29,9–38,9 | 3 | 290 | 2.455 |
| Providencia | +13,7 % | 10,9–16,4 | 5 | 816 | 2.258 |
| La Florida | +29,0 % | 22,2–39,1 | 4 | 409 | 1.889 |
| Vitacura | +3,3 % | 0,6–5,7 | 3 | 328 | 1.749 |
| Independencia | +34,6 % | 29,4–43,1 | 3 | 204 | 1.655 |
| Macul | +22,7 % | 16,6–33,3 | 4 | 219 | 1.292 |
| La Cisterna | +14,3 % | 6,3–20,9 | 3 | 167 | 1.159 |
| Lo Barnechea | +4,0 % | −1,5–7,8 | 4 | 242 | 1.145 |
| Quinta Normal | +31,0 % | 20,1–34,4 | 2 | 164 | 707 |
| Maipú | +25,0 % | 19,6–31,7 | 2 | 235 | 587 |
| Recoleta | +81,3 % | 57,7–123,2 | 3 | 133 | 558 |
| San Joaquín | +38,0 % | 16,6–54,8 | 3 | 75 | 413 |
| Puente Alto | +14,5 % | 1,9–23,1 | 2 | 119 | 291 |
| Huechuraba | +7,8 % | 3,4–13,0 | 2 | 59 | 277 |
| Peñalolén | +10,6 % | 0,7–19,5 | 2 | 67 | 250 |
| Pudahuel | +36,4 % | 26,9–44,3 | 2 | 111 | 229 |
| La Reina | +18,2 % | 9,2–29,3 | 2 | 44 | 173 |
| San Bernardo | +27,6 % | 23,3–42,2 | 3 | 219 | 171 |
| Quilicura | +59,9 % | 52,0–65,8 | 2 | 220 | 158 |
| Conchalí | +38,9 % | 26,5–49,0 | 2 | 75 | 153 |
| Cerrillos | +28,8 % | 19,9–47,9 | 2 | 80 | 119 |
| Renca | +49,7 % | 37,4–63,4 | 2 | 69 | 91 |
| Lo Prado | +25,3 % | 21,2–43,6 | 2 | 75 | 69 |
| El Bosque | +22,5 % | 15,0–33,4 | 2 | 56 | 62 |
| La Granja | +9,8 % | −4,9–50,0 | 1 | 18 | 28 |
| Cerro Navia | +18,6 % | 12,9–31,6 | 1 | 18 | 25 |

**Cómo leerla:**
- **Intervalo angosto, menos de ±3 puntos:** solo Santiago, Las Condes, Ñuñoa, San Miguel, Providencia y Vitacura.
- **Intervalo ancho:** Recoleta, San Joaquín, La Granja y Puente Alto lo tienen de más de 20 puntos. Ahí la brecha es una referencia, no un número fino.
- **La Granja y Cerro Navia:** se miden con una sola celda de 18 ventas, por debajo del mínimo del total. Las dejaría con la brecha de la región [I].
- **Los 122 avisos activos de comunas sin ninguna celda:** también irían con la brecha de la región, +22,6 % [I].

**Las comunas sin edificios con punto: cómo se estima sin el puente.** El atajo no usa el puente aviso-edificio: solo necesita los avisos de la comuna con su superficie y las ventas de la comuna con su paquete. Por eso se calcula igual en las 30 comunas, tengan o no edificios con punto (hoy solo Santiago y Ñuñoa los tienen).

**Cuánto peor es que el método por edificio.** Se midió donde se pueden comparar los dos: 1.119 ventas escrituradas entre julio y octubre en edificios con punto, con el radio de 2 km reconstruido y la corrección calibrada entre abril y junio [V].

| Método | Error mediano | Dentro de ±10 % | Dentro de ±20 % | Sesgo |
|---|---|---|---|---|
| Radio sin corregir | 25,5 % | 20,6 % | 40,6 % | +22,5 % |
| Corregido por edificio | 15,9 % | 32,9 % | 60,3 % | −1,2 % |
| **Corregido por comuna y tipología** | **16,2 %** | 34,8 % | 59,0 % | 0,0 % |
| Ventas reales del edificio | 12,3 % | 41,6 % | 70,5 % | +1,6 % |

- **Por comuna:** en Santiago, 16,0 % por edificio contra 16,3 % por comuna (las ventas, 13,3 %). En Ñuñoa, 15,4 % contra 16,2 % (las ventas, 10,7 %).
- **Si además el radio es de toda la comuna**, en vez de 2 km, el corregido sube a **17,0 %** [V]. Lo que se pierde está sobre todo en el radio, no en la corrección.

### 2. El error del radio corregido contra ventas reales, por comuna [V]

**La prueba:** 4.151 reventas escrituradas entre julio y octubre de 2026, con la corrección calibrada en abril-junio y fuera de muestra. De esas, 3.558 tienen un radio y un valor de ventas con qué comparar. El radio es el UF/m² mediano de los avisos publicados el día de la escritura, en la misma comuna y tipología, con 5 o más avisos.

**Por qué no son 12 meses:** el inventario de avisos empieza a mediados de marzo de 2026. Antes no hay radio que reconstruir, así que la prueba de 12 meses que se pidió no se puede hacer.

| Comuna | Radio sin corregir | Radio corregido | Ventas reales |
|---|---|---|---|
| **Total (3.558)** | **24,5 %** (sesgo +20,8 %) | **17,8 %** (sesgo +0,1 %) | **13,2 %** |
| Cerrillos | 58,3 % | 20,1 % | 14,6 % |
| Estación Central | 46,5 % | 21,7 % | 22,6 % |
| Independencia | 49,3 % | 23,6 % | 17,5 % |
| La Florida | 43,0 % | 31,4 % (sesgo +20,4 %) | 14,0 % |
| Las Condes | 15,5 % | 14,5 % | 11,7 % |
| Lo Barnechea | 11,9 % | 11,6 % | 8,4 % |
| Macul | 26,5 % | 25,2 % | 16,1 % |
| Maipú | 48,8 % | 21,1 % | 12,3 % |
| Peñalolén | 15,7 % | 9,9 % | 9,1 % |
| Providencia | 19,1 % | 17,8 % | 14,7 % |
| Pudahuel | 36,6 % | 18,8 % | 16,1 % |
| Puente Alto | 38,9 % | 18,0 % | 20,8 % |
| Quilicura | 26,1 % | 10,0 % | 11,5 % |
| Quinta Normal | 31,6 % | 20,9 % | 19,0 % |
| Recoleta | 50,5 % | 38,5 % (sesgo −11,6 %) | 16,4 % |
| San Miguel | 24,4 % | 23,4 % (sesgo −14,1 %) | 17,8 % |
| Santiago | 26,9 % | 17,0 % | 13,3 % |
| Vitacura | 13,0 % | 12,9 % | 11,4 % |
| Ñuñoa | 21,1 % | 17,7 % | 10,9 % |

**Dónde mejora y dónde no:**
- **Mejora mucho**, de 10 a 38 puntos: donde la brecha es grande. Son Cerrillos, Estación Central, Independencia, Maipú, Pudahuel, Puente Alto, Quilicura, Quinta Normal y Santiago.
- **Casi no mejora**, menos de 2 puntos: donde la brecha es chica. Son Las Condes, Lo Barnechea, Vitacura, Macul, Providencia y San Miguel. Ahí el error del radio no es sesgo sino dispersión, y una división no la arregla.
- **Queda sesgada:**
  - **La Florida:** sigue sobrevalorando 20 %. Su brecha subió 24 puntos entre el segundo y el tercer trimestre, y la calibración de abril-junio quedó corta.
  - **Recoleta y San Miguel:** pasan a subvalorar 12 % y 14 %. Lo más probable es que la brecha de calibración fuera mayor que la de la prueba [I]: en Recoleta bajó 11 puntos entre trimestres; en San Miguel, solo 3.
  - **Lo que muestran:** las tres son las que más se mueven, y por eso la ventana importa (§4).
- **Donde el radio corregido le gana a las ventas:** Estación Central, Puente Alto y Quilicura. Son comunas con poca venta por edificio, donde el valor de ventas también es ruidoso.

### 3. Efecto en los veredictos (sin cambiar nada)

**La prueba:** los 19.790 usados de `avisos_evaluados`, recalculados con la misma cadena del cron `activo-avisos`: cap de la celda en vivo, freno de la comuna, y tasa y UF de hoy. Se calculan dos veces cada uno:
- con el radio que guardó la noche;
- con el radio dividido por el factor de su comuna y tipología (o el de su comuna, si la celda no llega al mínimo).

No se escribió nada. Quedan fuera 205 sin arriendo o sin superficie. De los 19.585 con nivel, 19.576 tienen factor; los 9 sin factor son de Padre Hurtado y Lampa, y quedan igual.

**Los niveles** [V]:

| Nivel | Hoy | Con el atajo |
|---|---|---|
| Comprar | 4.095 | **3.191** |
| Ajustar | 8.657 | 8.912 |
| No conviene | 6.833 | 7.482 |

**Cambian de nivel 1.665 (8,5 %):**
- Comprar → Ajustar: 919;
- Ajustar → No conviene: 690;
- No conviene → Ajustar: 41;
- Ajustar → Comprar: 15.

**Comprar:** de los 4.095 de hoy **se mantienen 3.176**; suman 15 nuevos.

**Precio bajo** (precio < 0,6 × UF/m² del radio × m², con 10 o más comparables): pasa de **91 a 32**. Se mantienen 31 y suma 1.

**Por comuna** [V]:

| Comuna | Usados | Cambian | Comprar hoy → con atajo | Precio bajo hoy → con atajo |
|---|---|---|---|---|
| Santiago | 5.011 | 483 | 967 → 622 | 16 → 2 |
| Las Condes | 2.382 | 232 | 330 → 263 | 7 → 6 |
| Ñuñoa | 1.990 | 161 | 264 → 132 | 11 → 2 |
| Estación Central | 1.443 | 67 | 467 → 409 | 4 → 0 |
| San Miguel | 1.168 | 109 | 218 → 174 | 2 → 1 |
| Providencia | 1.158 | 142 | 224 → 128 | 5 → 3 |
| Vitacura | 1.112 | 58 | 224 → 209 | 10 → 10 |
| La Florida | 848 | 71 | 191 → 143 | 6 → 1 |
| Independencia | 823 | 58 | 262 → 243 | 2 → 0 |
| Lo Barnechea | 669 | 41 | 128 → 114 | 1 → 0 |
| Macul | 560 | 31 | 74 → 57 | 3 → 0 |
| La Cisterna | 504 | 52 | 128 → 119 | 5 → 0 |
| Quinta Normal | 385 | 10 | 155 → 152 | 0 → 0 |
| Recoleta | 270 | 27 | 81 → 71 | 0 → 0 |
| San Joaquín | 197 | 22 | 57 → 47 | 3 → 0 |
| Maipú | 179 | 21 | 78 → 76 | 5 → 0 |
| Huechuraba | 175 | 9 | 13 → 11 | 0 → 0 |
| La Reina | 146 | 12 | 14 → 9 | 2 → 1 |
| Peñalolén | 135 | 18 | 25 → 24 | 3 → 2 |
| San Bernardo | 93 | 9 | 36 → 36 | 3 → 4 |
| Puente Alto | 76 | 8 | 39 → 36 | 1 → 0 |
| Pudahuel | 67 | 5 | 29 → 29 | 0 → 0 |
| Conchalí | 62 | 9 | 29 → 28 | 1 → 0 |
| Cerrillos | 50 | 5 | 17 → 15 | 0 → 0 |
| Quilicura | 40 | 1 | 22 → 22 | 0 → 0 |
| Renca | 31 | 4 | 17 → 16 | 1 → 0 |
| Otras (Padre Hurtado, El Bosque, Lampa) | 11 | 0 | 6 → 6 | 0 → 0 |

**Cómo leerla:**
- **Dónde más cae Comprar:** Ñuñoa (−50 %), Providencia (−43 %) y Santiago (−36 %).
- **Por qué allí y no donde la brecha es mayor [I]:** son comunas de brecha moderada pero con muchos Comprar justo en el borde. Donde la brecha es más grande, como Estación Central, Independencia y Quinta Normal, los Comprar tienen más holgura y caen poco.
- **Cómo se compara con las vueltas anteriores:** la primera y la segunda medían solo los 3.645 avisos unidos a un edificio (Comprar 622 → 465 con el paquete). Esta mide **todos** los usados. Las dos dan una caída del mismo orden: −25 % y −22 %.
- **Lo que no es esta medición:** no es la regla final. El radio corregido erra 17,8 % contra 13,2 % de las ventas (§2), así que el atajo sirve mientras no haya ventas por edificio, no como reemplazo de ellas.

### 4. Cómo se actualizaría la brecha [V salvo donde se indica]

**El rezago, medido en 2025.** Para cada trimestre de 2025 se calculó qué parte de las ventas ya estaba inscrita 1, 2, 3 y 6 meses después del fin del trimestre. También se calculó cuánto se mueve la mediana del UF/m² con lo que llega después:
- **A +1 mes:** se conoce el 82-89 % de las ventas y la mediana se mueve **1,1 % o menos**.
- **A +2 meses:** el 92-96 %.
- **A +3 meses:** el 98 %, y la mediana se mueve **~0 %**.
- **A +6 meses:** el 99 %.

**Por qué no 6 meses de desfase:** esperar 6 meses no cambia la cifra y la deja vieja. Tres meses alcanzan.

**La estabilidad entre trimestres.** La brecha de cada comuna se movió 4,3 puntos (mediana) entre el segundo y el tercer trimestre de 2026, pero con saltos grandes donde hay poca muestra:
- Quilicura: −48 puntos;
- Cerrillos: +27 puntos;
- La Florida: +24 puntos;
- Lo Prado: +15 puntos;
- La Cisterna: +13 puntos.

**La propuesta [I]:**
1. **Frecuencia:** recalcular **una vez al mes**.
2. **Ventana:** **6 meses** de escrituras, que terminen **3 meses antes** del día del cálculo, contra los avisos publicados en esos mismos 6 meses. Hoy (dic-2026) sería jun-sep de 2026, con lo que el F2890 traiga hasta octubre.
3. **Ventana corta y comunas chicas:** una ventana de 6 meses suaviza los saltos de un trimestre. Aun así, en las comunas con menos de 3 celdas o un intervalo de más de 20 puntos, la brecha se **mezcla con la de la región** en proporción a su muestra, en vez de usarse sola.
4. **Las que no llegan al mínimo:** van con la de la región.
5. **Un freno:** si la brecha de una comuna se mueve más de 10 puntos de un mes a otro, se mantiene la anterior y queda marcada para revisión.
6. **La dependencia que hay que resolver:** que el F2890 llegue a tiempo. La última inscripción en la base es del 21-oct-2026, así que hoy el desfase real ya es de casi 2 meses solo por la carga.

---

## Tercera vuelta · Parte 2: ubicar los edificios con una fuente que se pueda guardar

**El punto de partida [V]:**
- **Edificios:** 19.980, de los que **3.634** tienen punto y **16.346** no.
- **De dónde salen los 3.634:** todos los dio el geocoder de Google (`geo_origen = 'geocoder'`). Se pidieron el 01-dic y se guardaron el **02-dic-2026**, sin place_id.
- **Lo que no se hizo:** no se borró ni se cambió ninguno.

### 1. La cartografía del SII

**La llave calza: el cruce sería exacto y no haría falta geocodificar direcciones** [V]:
- **La búsqueda del visor:** «SII Mapas» (www4.sii.cl/mapasui) busca por **comuna, manzana y predio**.
- **Lo que devuelve:** la ficha del predio (rol, dirección, destino, avalúo) y un punto con su latitud y longitud.
- **Los bienes comunes:** el mapa rotula los predios de bien común con números 900xx. Por ejemplo, en la manzana 148 de Santiago se ve el 90056, el mismo de nuestra llave `BC13101-148-90056`.
- **Cómo cruzaría:** nuestros edificios ya traen comuna, manzana y predio del bien común, y sus deptos traen sus roles. Con la capa de predios del SII, cada edificio tendría su punto por llave, sin pasar por la dirección.
- **Lo que no se probó:** si «Buscar Rol» devuelve punto para un rol de bien común (900xx). En la muestra se buscó el rol de un depto del edificio.

**La precisión: muestra a mano de 20 edificios** [V]. Se eligieron al azar entre los 3.634 con punto, con `random_state = 5`. Se consultaron uno por uno en el visor, sin programas, y se comparó el punto del SII con el nuestro:

| Medida | Valor |
|---|---|
| Distancia mediana | **11 m** |
| p90 | **39 m** |
| A 30 m o menos | 16 de 20 |
| A 50 m o menos | 18 de 20 |
| Más de 100 m | 2 de 20: **537 m** (Portugal 968, Santiago Sur) y **8,4 km** (Av. Diego Portales 2667, Santiago Oeste) |

- **Los 18 cercanos:** las diferencias de 3 a 39 m son las de un punto dentro del mismo predio. El SII da un punto interior del predio; Google, la puerta.
- **Los 2 lejanos son errores de nuestro punto, no del SII** [V]:
  - **Diego Portales 2667:** el SII lo pone en la calle Diego Portales del barrio Yungay, que es donde dice su ficha. Google lo puso en otra comuna.
  - **Portugal 968:** Google lo puso medio kilómetro al norte.
  - **Lo que sugiere [I]:** con n = 20, alrededor de **1 de cada 10 de los 3.634 podría estar mal ubicado por más de 100 m**. Hay que medirlo con más casos antes de usarlos para el puente.

**Las vías formales** (lo que dicen las fuentes; sin conclusión legal):
- **Descarga pública:** **no existe** para la geometría.
  - **El «Detalle Catastral»:** el SII publica, con clave, el archivo de roles con comuna, manzana, predio, dirección, avalúo, destino, superficie y «Rol Padre», **sin coordenadas** ([estructura](https://www.sii.cl/bbrr/descargas/estructura_detalle_catastral.pdf)).
  - **El visor:** muestra la geometría, pero no la ofrece para descargar.
- **Los servicios WMS y WMTS («Bienes Raíces – polígonos»):**
  - **A quién se autorizan:** **solo a municipalidades**, por oficio, a funcionarios con nombre y para su propia comuna ([interoperabilidad](https://www.sii.cl/sitios_de_interes/interoperabilidad_cartografia_municipalidades.pdf)).
  - **Cómo es la autorización:** por resolución. Por ejemplo, la Res. Ex. 171 del 3-dic-2026, para Viña del Mar, **prohíbe copiar, publicar o vender** y obliga a citar «SII Mapas» ([reso171](https://www.sii.cl/normativa_legislacion/resoluciones/2026/reso171.pdf)).
  - **Uso:** no se usaron.
- **Ley de Transparencia:** es la vía que queda. Los precedentes son mixtos:
  - **C575-09** (transferencias del F2890): el Consejo acogió, pero la **Corte de Apelaciones acogió el reclamo del SII** por «interés legítimo» ([jj2684](https://www.sii.cl/normativa_legislacion/jurisprudencia_judicial/fallos_consejo/2011/jj2684.htm)).
  - **A296-09:** acogió el catastro completo sin propietarios ([jj2730](https://www.sii.cl/normativa_legislacion/jurisprudencia_judicial/fallos_consejo/2011/jj2730.htm)).
  - **C577-11 y C639-11:** acogieron la planimetría de la Región Metropolitana ([C577-11](https://extranet.consejotransparencia.cl/Web_SCW/Archivos/C577-11/C577-11_decision_web.pdf)).
  - **C3955-17:** rechazó el shapefile porque no existía; hasta 2014 había solo manzanas ([C3955-17](https://extranet.consejotransparencia.cl/Web_SCW/Archivos/C3955-17/DecisionWeb_C3955-17.pdf)).
  - **C1924-21:** acogió los atributos, pero **rechazó la cartografía**. Una parte de la capa es de CIREN (convenio de 2011, art. 21 N°2) y armarla tomaba unos 78 días (art. 21 N°1 c). Dijo además que procesar lo ya publicado es carga del solicitante ([C1924-21](https://extranet.consejotransparencia.cl/Web_SCW/Archivos/C1924-21/DecisionWeb_C1924-21.pdf)).
  - **No verificados:** el Oficio ORD 188/2025 a la SMA, que entregaría centroides WGS-84 por predio, y la Res. Ex. N°32, sobre la venta del catastro.
- **El borrador de la solicitud:** está en `docs/sii/borrador-solicitud-transparencia-cartografia.md`.
  - **Qué pide primero:** **un punto por rol** (comuna, manzana, predio, latitud y longitud, en CSV).
  - **En subsidio:** la capa de polígonos sin la parte de terceros y, si no, el centroide por manzana.
  - **Cómo se defiende de antemano:** anticipa las objeciones de CIREN y de carga de trabajo, y acepta entregas parciales.
- **El aviso del visor** (aceptado para consultarlo a mano):
  - **Sobre la información:** es «referencial» y «no acredita» límites ni delimitaciones de predios.
  - **Sobre el uso:** el SII no se responsabiliza por su uso «para fines diversos» de la Ley 17.235.
  - **Sobre la cita:** si se cita, hay que indicar «www.sii.cl, Cartografía Digital SII Mapas».
  - **El aviso no dice** si se puede guardar o reutilizar.

**De dónde sacan sus coordenadas otros servicios** (lo que ellos declaran):
- **Data Inmobiliaria:** declara como fuentes SII, CBR y Tesorería. La prensa le atribuye «9,5 millones de roles georreferenciados». Sus términos prohíben la extracción y la reventa ([términos](https://datainmobiliaria.cl/terminos)). No dice de dónde salen las coordenadas.
- **Propiteq (Transsa):**
  - **Su mapa** (propiteq.com/servicios/mapa-predio) dibuja polígonos por predio sobre OpenFreeMap y OpenStreetMap. No declara la fuente de los polígonos.
  - **Sus capas:** su blog del 10-nov-2026 nombra «Catastro SII: roles, superficies, destinos, avalúos», «Predios», CBR y planes reguladores ([blog](https://www.propiteq.com/blog/productos-propiteq/lanzamiento-propiteq-intelligence)).
  - **Sus preguntas frecuentes:** dicen que recopila datos «de diversas fuentes como el SII» y que tiene «datos propios levantados desde propiteq como la ubicación específica» ([ayuda](https://www.propiteq.com/ayuda)).
  - **Sus términos:** prohíben el uso comercial y la extracción ([términos](https://www.propiteq.com/terminos-y-condiciones)).
  - **En la prensa** (Meganoticias, 23-12-2025): su gerente habla de «tecnologías geoespaciales de código abierto».
  - **Lo que no está publicado:** ningún texto dice de dónde vienen los polígonos. Que vengan de la cartografía del SII es una inferencia, no un dato. Su mapa no se consultó con programas.
- **Inciti:** declara SII, CBR, DOM y planes reguladores. Su mapa acredita «© OpenStreetMap · OpenFreeMap».
- **HousePricing:** dice «georreferencia», sin fuente.
- **Un caso de advertencia, no una fuente:** el proyecto catastral.cl (GitHub) vectorizó las imágenes del WMS del SII con ~9,5 millones de consultas por 70 túneles VPN.

### 2. OpenStreetMap y Nominatim

**Las condiciones** (lo que dicen; sin conclusión legal):
- **Política de uso del servicio público** ([Nominatim](https://operations.osmfoundation.org/policies/nominatim/)):
  - como máximo **1 consulta por segundo**;
  - un User-Agent que identifique la aplicación;
  - guardar en caché los resultados;
  - **prohíbe las consultas sistemáticas**: desaconseja el uso masivo y pide para eso una instalación propia.
- **Licencia de los datos: ODbL**, con atribución obligatoria ([copyright](https://www.openstreetmap.org/copyright)).
  - **Guardar:** la guía de geocodificación dice que los resultados **pueden guardarse, de forma permanente o temporal** ([guía](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Geocoding_-_Guideline)).
  - **El límite:** si se geocodifica de forma sistemática toda una ciudad, el resultado puede ser una **base de datos derivada**, sujeta a compartir igual ([FAQ](https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ)).

**La muestra** [V]: 200 consultas estructuradas (calle, número, comuna), de a una por segundo, con User-Agent propio y caché. Son 100 edificios con punto y 100 sin punto.

| | Con punto (para medir precisión) | Sin punto |
|---|---|---|
| Con algún resultado | 80 de 100 | 73 de 100 |
| Con el número exacto (`building` o `place` con número) | 63 de 100 | 45 de 100 |
| Precisión, todos los resultados | mediana 20 m, **p90 970 m**; 60 % a ≤30 m | — |
| Precisión, solo con el número exacto | **mediana 15 m, p90 50 m**; 73 % a ≤30 m, 94 % a ≤100 m | — |

- **Sin el número exacto**, Nominatim devuelve la calle o el barrio, y esos son los que hacen el p90 de casi un kilómetro.
- **Solo vale con el número exacto**, y llega a ~45 % de los sin punto [I]: ~7.400 de 16.346.

### 3. Los avisos mismos [V]

**El método:**
- **Fuente:** 97.335 avisos con pin.
- **El cruce:** se busca calle y número en el título o la dirección, y se cruza con las direcciones de los edificios y sus deptos, por comuna y número más una palabra de la calle.
- **Cuándo se acepta:** solo si calza **un único** edificio.
- **El punto del edificio:** la mediana de los pines de sus avisos.

**Lo que da:**
- **Avisos que calzan:** 4.399 (3.441 por título, 958 por dirección).
- **Edificios ubicados:** 1.329. De ellos, 537 ya tenían punto y **792 no**.
- **Cobertura de los 16.346 sin punto:** **4,8 %**. Más en San Miguel (94), La Florida (87), Estación Central (78) y La Cisterna (67).
- **Precisión contra los 537 con punto:** **mediana 14 m, p90 380 m**; 74 % a ≤30 m y 87 % a ≤100 m.

**La misma manzana no se puede usar:** el pin del aviso no trae manzana ni rol. Saber en qué manzana cae un pin requiere justamente la cartografía de predios que no tenemos.

### 4. Los caminos, uno al lado del otro

| Camino | Cubre de los 16.346 | Precisión contra los 3.634 | Tiempo | Condiciones | ¿Reemplaza los 3.634? |
|---|---|---|---|---|---|
| **SII por rol** (vía formal) | **~100 %**, por llave exacta [I] | mediana **11 m**, p90 39 m (n = 20, a mano) [V] | Transparencia: 20 días hábiles más 10 de prórroga; puede negarse (C1924-21) [S] | Sin descarga pública; WMS solo para municipios; aviso del visor: «referencial» | **Sí**, y corrige los mal ubicados [I] |
| SII por el visor, a mano | 20 de 16.346 | igual | ~1 min por edificio: unas 270 horas [I] | Una extracción con programa, no autorizada, **no se hace** | No a esta escala |
| **Nominatim** (OSM) | ~45 % con número exacto [I], ~73 % con algo [V] | con número: mediana 15 m, p90 50 m [V]; sin número, inútil | Público: 16.346 consultas = 4,5 horas a 1 por segundo, pero **la política lo prohíbe** por sistemático; con instalación propia, un día [I] | ODbL: atribución; guardar está permitido; base derivada si es sistemático | Solo el 63 % con número [V] |
| **Avisos** | 4,8 % (792) [V] | mediana 14 m, p90 380 m [V] | minutos, en local [V] | Son pines del listado, ya guardados en `scraped_properties` | Parcial: 537 se cruzan |
| Google (lo de hoy) | — (no se consultó) | es la referencia, pero 2 de 20 errados >100 m [V] | — | Latitud y longitud en caché **hasta 30 días**; place_id sin plazo ([políticas](https://developers.google.com/maps/documentation/geocoding/policies)) | — |

**El orden que propondría [I]:**
1. **Enviar la solicitud por transparencia**, una vez revisada: es lo único que da todos los edificios con la precisión del predio.
2. **Mientras tanto, no reemplazar nada.**
3. **Si la solicitud se rechaza:** combinar Nominatim en instalación propia, solo los resultados con número exacto (previa revisión de la ODbL), con los avisos. Juntos llegarían a ~50 % de los sin punto.

### 5. Los 3.634 de hoy [V]

- **Origen:** el geocoder de Google, en una sola corrida. Se pidieron el 01-dic y se guardaron el 02-dic-2026.
- **Lo que no tienen:** place_id.
- **Lo que no se hizo:** no se borró ni se cambió ninguno.

**Qué camino los podría reemplazar [I]:**
- **El SII por rol:** todos, y es el único que además corrige los mal ubicados.
- **Nominatim:** ~63 %.
- **Los avisos:** 537.

### 6. Lo que tiene que mirar un abogado (sin conclusión legal)

1. **Google:** si los 3.634 puntos pueden seguir guardados pasados los 30 días que la política permite para latitud y longitud en caché. Se guardaron el 02-dic, así que el plazo vence el **01-ene-2027** [I]. ¿Se borran, se refrescan o se cambian por otra fuente?
2. **El SII:**
   - en nombre de quién va la solicitud;
   - si conviene declarar el uso;
   - si lo entregado por transparencia puede reutilizarse en un producto;
   - cómo pesa el fallo de la Corte en C575-09 y la objeción de CIREN de C1924-21;
   - conseguir el ORD 188/2025 y la Res. Ex. N°32.
3. **El aviso del visor:** si «referencial» y «fines diversos» limitan algo más que la responsabilidad del SII.
4. **OSM:** si guardar puntos de Nominatim en la tabla de edificios, de forma sistemática, la vuelve una base de datos derivada de la ODbL, y qué obligaría eso (atribución, compartir igual). También si una instalación propia de Nominatim cambia la respuesta.
5. **Los pines de los avisos:** si su uso para ubicar edificios entra en las condiciones con que hoy se guardan.

---

## Segunda vuelta (14-dic-2026): el paquete con estacionamiento y bodega

**Qué cambia respecto de la primera vuelta:**
- **Ventas que se venden con estacionamiento o bodega:** ya no se comparan por el monto del depto solo, sino por el precio del **paquete**: el depto más los estacionamientos y bodegas de la misma escritura.
- **Ventas cuyo monto ya los incluía:** vuelven a la base y a la prueba, en vez de quedar excluidas.

Las secciones C, D y E de más abajo son las de la **primera vuelta** y se dejan como estaban, para comparar. Donde esta sección las contradice, **manda esta**.

**Scripts nuevos o cambiados:**
- `04-paquete.py` arma el paquete.
- `02-medir.py` y `02b-controles.py` aceptan el modo (`depto`, que es la primera vuelta; `paquete`; `limpia`).
- `03-efecto.ts` acepta el modo.
- `01-bajar.py` ahora baja también el título del aviso.

### Resumen de la segunda vuelta

1. **La brecha entre publicado y cerrado se partió en dos** (precio total, mismo edificio, a igual superficie) [V]:
   - **Corrección del monto del depto:** la primera vuelta reportó +19 %, pero con un error: solo contó las ventas pactadas en UF. Con todas, el monto del depto da **+23,5 %**.
   - **Estacionamiento y bodega:** con el paquete, la brecha queda en **+17,1 %**. O sea, **~6 puntos eran estacionamiento y bodega, y ~17 son diferencia real** entre lo publicado y lo cerrado.
   - **Donde los dos lados traen estacionamiento:** el aviso que lo dice contra el paquete con estacionamiento da **+12,1 %**, pero con poca muestra (113 edificios).
   - **Por m²:** el precio publicado sobre el valor de ventas baja de +25,5 % a **+19,4 %**.
2. **El valor de ventas contra el radio de avisos:** la mediana pasa de −12,8 % a **−8,8 %** [V].
3. **El método de ventas erra lo mismo o menos, y el radio, bastante menos** [V]:
   - **Ventas:** 14,4 % → **14,3 %**, ahora con 21.055 ventas de prueba en vez de 19.647.
   - **Radio de avisos sin corregir:** su error contra las mismas ventas baja de 31,8 % a **25,9 %** (sesgo de +30 % a **+23,5 %**). Parte de lo que parecía sesgo era el estacionamiento.
   - **Las ventas siguen errando la mitad:** 12,5 %. Con el sesgo del radio corregido fuera de muestra, **15,9 % contra 12,3 %**.
4. **Efecto en la regla de Comprar con el valor del paquete:** los Comprar pasan de **622 hoy a 465** (−25 %), en vez de los 419 de la primera vuelta. Cambian de nivel **386 de 3.645 (10,6 %)** [V].
5. **El aviso no dice si trae estacionamiento** [V]:
   - **Campos:** `estacionamientos` y `bodegas` vienen **vacíos en los 19.792** avisos usados.
   - **Título:** solo **2.068 (10 %)** lo nombran, y 6 dicen «sin estacionamiento».
   - **Lo que no se puede saber:** si el aviso incluye estacionamiento, en el otro 90 %. Por eso la comparación a) no se puede hacer limpia del lado del aviso.

### 1. El precio del paquete: de dónde sale y en cuántas ventas se pudo [V]

**La fuente del monto:** los montos de los estacionamientos y bodegas **no están en las tablas cargadas**, porque `sii_ventas_deptos` guarda solo los deptos. Salen de los **archivos de origen**, que están en el equipo y no en la base:
- el archivo de ventas de la RM, con todas las unidades de cada escritura: 3.970.081 filas;
- el catastro de roles, que dice el destino de cada unidad (Z estacionamiento, L bodega).

La escritura se identifica con la misma llave del cargador: comuna, manzana, fecha de escritura y fecha de inscripción.

**Reventas de los últimos 24 meses (escritura desde el 14-oct-2024), por grupo:**

| Grupo | Ventas | Monto del depto (mediana) | Paquete (mediana) | UF/m² depto → paquete | Alza mediana |
|---|---:|---:|---:|---:|---:|
| 1 · sin estacionamiento ni bodega | 21.548 | UF 1.472 | UF 1.472 | 33,7 → 33,7 | 0 % |
| 2 · con estacionamiento o bodega aparte | 15.812 | UF 4.150 | UF 4.528 | 65,9 → 71,5 | **+8,0 %** |
| 3 · el monto ya los incluye | 2.721 | UF 4.400 | UF 4.400 | 67,6 → 67,6 | 0 % |

Tus conteos (19.695, 14.506 y 2.447) son algo menores porque usan otra ventana. La proporción es la misma.

Nota: el UF/m² del grupo 2 es el doble que el del 1, pero **no por el estacionamiento**: son deptos de comunas más caras (Las Condes, Providencia, Ñuñoa). Lo que el estacionamiento aporta dentro del grupo es el +8 %.

**Cómo se armó el grupo 2:**

| Cómo | Ventas (24 m) | Alza mediana |
|---|---:|---:|
| **Reconstruido** con los montos de la misma escritura (un solo depto en la escritura, todas las unidades con monto, hasta 3 estacionamientos y 3 bodegas, ninguna con más de la mitad del monto del depto) | **14.479 (92 %)** | +8,1 % |
| Estimado: más de un depto en la escritura (se reparten las unidades entre los deptos y se valoran a precio suelto) | 1.091 | +5,7 % |
| Estimado: montos en cero o repetidos | 147 | +10,6 % |
| Estimado: más de 3 unidades | 95 | +8,1 % |

En todas las fechas: 79.935 reconstruidas y 7.619 estimadas.

**En las reconstruidas:**
- 8.917 llevan 1 estacionamiento, 2.050 llevan 2 y 3.221 solo bodega.
- 10.002 llevan 1 bodega.
- Lo que suman los estacionamientos y bodegas: **UF 390** en mediana.

**Control:** cuando la escritura trae un solo estacionamiento, su monto (mediana **UF 350**, 3.463 ventas) se parece al de los estacionamientos vendidos sueltos en la misma comuna (UF 375). El reconstruido no está inflado ni en cero.

### 2. El precio suelto de un estacionamiento y de una bodega, por comuna [V]

**Cómo se midió:** escrituras de una sola unidad (un estacionamiento o una bodega), con monto, en los últimos 24 meses. Se usa para las 1.333 ventas que no se pudieron reconstruir; la comuna con menos de 20 ventas usa la cifra de la RM.

**RM:** estacionamiento **UF 338** (3.459 ventas) y bodega **UF 77** (1.964 ventas).

| Comuna | Estacionamiento (UF) | Ventas | Bodega (UF) | Ventas |
|---|---:|---:|---:|---:|
| Ñuñoa | 375 | 729 | 76 | 254 |
| Santiago Centro | 342 | 490 | 92 | 323 |
| Las Condes | 392 | 402 | 140 | 99 |
| Providencia | 375 | 295 | 102 | 67 |
| La Florida | 340 | 240 | 70 | 239 |
| Macul | 350 | 168 | 70 | 129 |
| Cerrillos | 300 | 146 | 50 | 74 |
| Vitacura | 369 | 139 | 150 | 29 |
| San Miguel | 300 | 132 | 73 | 58 |
| Lo Barnechea | 370 | 105 | 136 | 70 |
| Santiago Oeste | 295 | 83 | 90 | 46 |
| Santiago Sur | 282 | 76 | 100 | 114 |
| Independencia | 248 | 67 | 90 | 45 |
| La Cisterna | 340 | 63 | 68 | 71 |
| Estación Central | 216 | 49 | 51 | 58 |
| Maipú | 295 | 46 | 88 | 16 (usa RM) |

Las demás comunas tienen menos de 40 ventas sueltas de estacionamiento; la tabla completa está en `paquete.json`.

### 3. El lado del aviso [V]

- **Campos estructurados:** `scraped_properties.estacionamientos` y `bodegas` están vacíos en los **19.792** avisos usados. El listado no los trae.
- **Título:** se leyó con un patrón que reconoce «estacionamiento», «estac.», «+E», «1 est», «2D 2B 1E» y la bodega. Deja fuera «Estación Central» y «Estac. Central», que son la comuna.
  - **2.068** dicen que trae estacionamiento.
  - **6** dicen «sin estacionamiento».
  - **1.385** nombran bodega.
  - **17.718 no dicen nada.**
- **Entre los 3.644 avisos unidos:** 450 lo nombran, 3.192 no dicen nada y 2 dicen «sin».

Que el aviso calle **no significa que no traiga** estacionamiento. No se supuso nada: «no dice» queda como su propia categoría.

### 4. Las tres comparaciones

**a) El aviso que no dice estacionamiento contra la venta sin estacionamiento.** Base y prueba solo con el grupo 1 (modo `limpia`):
- **Brecha publicado/cierre, precio total, mismo edificio** [V]: **+33,1 %**, y **+29,2 %** a igual superficie (234 edificios, 1.191 avisos, 2.956 ventas).
- **Error del método de ventas** [V]: **16,5 %** de mediana, 33 % dentro del 10 % y 57 % dentro del 20 % (11.499 ventas). Con el mismo edificio, 13,9 %.
- **Error del radio de avisos** contra esas mismas ventas [V]: **34,9 %**, sesgo +32,9 % (1.237 ventas). Con su sesgo corregido fuera de muestra, 18,0 % contra 14,0 % de las ventas (580).
- **Lectura** [I]: esta comparación **no es limpia del lado del aviso**. El 90 % de los avisos no dice si trae estacionamiento, y en edificios con estacionamiento probablemente lo incluye. Por eso da la brecha más alta: compara avisos que en buena parte traen estacionamiento contra deptos que se vendieron sin él. Además, el depto que se vende sin estacionamiento en un edificio que lo tiene suele ser el más barato del edificio.

**b) El aviso que dice estacionamiento contra el paquete reconstruido.** Ventas de los grupos 2 y 3 con el paquete:
- **Brecha publicado/cierre, precio total** [V]: **+20,0 %**, y **+12,1 %** a igual superficie (113 edificios, 174 avisos, 917 ventas). La muestra es chica.
- **Error del método de ventas** con el paquete [V]:
  - grupo 2: **11,9 %** (8.148 ventas), y 10,6 % con el mismo edificio;
  - grupo 3: **14,0 %** (1.408 ventas).
- **Error del radio de avisos** contra el paquete [V]:
  - grupo 2: **19,4 %**, sesgo +16,1 % (1.034 ventas), contra 11,0 % de las ventas;
  - grupo 3: **20,0 %** (204 ventas), contra 12,4 %.

**c) Todo junto, con el paquete** (modo `paquete`):
- **Brecha publicado/cierre, precio total** [V]: **+22,4 %**, y **+17,1 %** a igual superficie (507 edificios, 2.215 avisos, 6.291 ventas).
- **Por m²**, entre los 3.644 avisos unidos: publicado sobre valor de ventas, mediana **+19,4 %**.
  - El aviso que nombra el estacionamiento: +22,7 % (450).
  - El que no dice nada: +19,1 % (3.192).
- **Error del método de ventas** [V]: **14,3 %**, 38 % dentro del 10 % y 62 % dentro del 20 %, sesgo +0,3 % (21.055 ventas). Por nivel:
  - N1 12,4 % (14.493);
  - N2 15,9 % (1.211);
  - N3 20,9 % (5.305).
- **Error del radio de avisos** contra las mismas ventas [V]: **25,9 %**, 20 % dentro del 10 % y 40 % dentro del 20 %, sesgo **+23,5 %** (2.475 ventas), contra **12,5 %** de las ventas.

  | Comuna | Radio: error · sesgo | Ventas: error · sesgo |
  |---|---|---|
  | Santiago Centro (1.141) | 25,6 % · +23 % | 13,3 % · +2 % |
  | Santiago Oeste (213) | 33,9 % · +26 % | 13,6 % · +1 % |
  | Santiago Sur (288) | 37,5 % · +38 % | 14,3 % · +5 % |
  | Ñuñoa (833) | 22,5 % · +21 % | 10,8 % · +1 % |

- **Fuera de muestra con el sesgo corregido** [V]: se calibró en abr–jun (factores 1,22 a 1,39 en Santiago y 1,22 en Ñuñoa) y se probó en jul–oct, con 1.119 ventas. El radio erra **15,9 %** y las ventas **12,3 %**.

**Valor de ventas contra el radio, por comuna** (C, con el paquete) [V]:

| Comuna | Avisos | Mediana | p10 | p90 | > 10 % | > 20 % |
|---|---:|---:|---:|---:|---:|---:|
| Santiago | 2.377 | −9,3 % | −27,9 % | +18,2 % | 1.532 | 713 |
| Ñuñoa | 1.041 | −6,2 % | −25,5 % | +10,5 % | 519 | 230 |
| Estación Central | 120 | −21,0 % | −41,8 % | −7,6 % | 106 | 70 |
| Independencia | 49 | −10,5 % | −31,8 % | +10,4 % | 42 | 21 |
| Quinta Normal | 35 | +14,8 % | −22,1 % | +25,0 % | 32 | 16 |
| **Total** | **3.644** | **−8,8 %** | **−28,2 %** | **+16,7 %** | **2.244 (62 %)** | **1.060 (29 %)** |

En la primera vuelta el total era −12,8 %, con 68 % de los avisos a más de 10 % y 35 % a más de 20 %.

**Error del método de ventas por comuna con el paquete** [V]:
- Casi igual a la primera vuelta, con diferencias de un punto o menos.
- **Las que erran menos:** Lo Barnechea 10,2 %, Las Condes 10,7 %, Ñuñoa 11,2 %, Quilicura 11,2 %, Vitacura 11,3 % y Maipú 11,4 %.
- **Las que erran más:** Puente Alto 23,9 %, Estación Central 21,4 % y Quinta Normal 20,5 %.

### 5. Efecto en la regla nueva de Comprar con el valor del paquete

**Cómo se midió:** sobre los mismos **3.645 avisos unidos**, con la misma cadena del cron (cap, freno, tasa 4,14 % y UF de hoy). El radio se reemplazó por el valor del paquete × m². Con el paquete, el valor de ventas sube **+4,0 %** en mediana por aviso respecto de la primera vuelta [V].

| Hoy → con el paquete | Avisos | Primera vuelta (monto del depto) |
|---|---:|---:|
| Comprar → Comprar | 434 | 403 |
| **Comprar → Ajustar** | **188** | 219 |
| Ajustar → Comprar | 31 | 16 |
| Ajustar → Ajustar | 1.542 | 1.547 |
| Ajustar → No conviene | 61 | 71 |
| No conviene → Ajustar | 106 | 54 |
| No conviene → No conviene | 1.283 | 1.335 |
| **Cambian de nivel** | **386 (10,6 %)** | 360 (9,9 %) |

**Comprar:** hoy son **622**; con el paquete quedarían **465** (−157, −25 %). Con el monto del depto quedaban 419.

**Los cambios van en las dos direcciones:**
- **Hacia abajo:** 249.
- **Hacia arriba:** 137, sobre todo No conviene → Ajustar.

**Testigo del valor del medio:** el radio lo era en 1.254 avisos y con el paquete lo es en 760.

**Por comuna:** Santiago 248 de 2.378, Ñuñoa 128 de 1.041 y el resto 10 de 226.

**Por nivel de la cascada:** N1 300 de 2.649, N2 83 de 937 y N3 3 de 59.

**Por lo que dice el título:**
- los que nombran estacionamiento: 41 de 450;
- los que no dicen nada: 345 de 3.193.

**Precio bajo** (0,6 con 10 o más ventas): sin cambio. Son 14 hoy y 8 con el paquete, los mismos 8 que en la primera vuelta [V].

### 6. Cuánto de la brecha era estacionamiento y bodega [V con I donde se dice]

**Por precio total, mismo edificio** (507 edificios con 5 o más reventas en 24 meses):

| | Bruta | A igual superficie |
|---|---:|---:|
| Publicado contra el monto del depto, todas las ventas (la base corregida de la primera vuelta) | +28,5 % | +23,5 % |
| Publicado contra el paquete (c) | **+22,4 %** | **+17,1 %** |
| **Lo que era estacionamiento y bodega** | **~6 puntos** | **~6 puntos** |
| El aviso que nombra estacionamiento contra el paquete con estacionamiento (b; 113 edificios) | +20,0 % | +12,1 % |

**Por m², en los avisos unidos:**

| Publicado sobre el valor de ventas | Mediana |
|---|---:|
| Primera vuelta | +25,5 % |
| Con el paquete | **+19,4 %** |
| **Lo que era estacionamiento y bodega** | **~6 puntos** |

**Conclusión:**
- De la brecha de ~20-25 % que reporté, **unos 6 puntos eran estacionamiento y bodega**.
- **Queda una diferencia real de ~17-19 %** entre lo publicado y lo cerrado en el mismo edificio.
- Donde se puede comparar paquete con paquete (b), la brecha baja a ~12 %, pero con poca muestra [I].
- Una parte de lo que queda puede ser todavía estacionamiento: el 90 % de los avisos no dice si lo trae, y en los edificios caros casi siempre lo trae [I].

**La corrección de la primera vuelta:** dije «~19-23 % sobre el cierre». Esa cifra salía de las ventas pactadas en UF y dejaba fuera las pactadas en pesos (`monto_uf` vacío). Con todas las ventas, el monto del depto da +28,5 % bruto y +23,5 % a igual superficie [V].

### 7. Geocodificación: precio verificado y un problema de condiciones

**Precio** [V, leído el 13-dic-2026 en la página oficial de precios de Google Maps Platform]:
- **SKU:** «Geocoding», categoría Essentials.
- **Gratis:** **10.000 llamadas al mes**. El crédito de US$200 mensual ya no existe; lo reemplazaron estas llamadas gratis por SKU.
- **Sobre eso:** **US$5,00 por cada 1.000** hasta 100.000, US$4,00 de 100.001 a 500.000, y menos de ahí en adelante.
- **Límite por minuto:** no se publica uno numérico.

**Consultas** [V para los edificios; I para las llamadas por edificio]:
- **Llamadas por edificio:** **1,8**. Es lo medido en Santiago y Ñuñoa: 7.575 llamadas para 4.216 edificios. En Ñuñoa fueron 1,53 y en Santiago 2,08.

| Alcance | Edificios sin punto | Llamadas (≈ 1,8 por edificio) | En un mes | Repartido en meses |
|---|---:|---:|---|---|
| Las siete comunas con más avisos (Providencia 2.319, Las Condes 1.796, La Florida 928, Vitacura 690, San Miguel 606, Estación Central 563, Independencia 259) | 7.161 | ≈ 12.900 | ≈ US$15 | US$0 en dos meses |
| Todas | 16.346 | ≈ 29.400 | ≈ US$97 | US$0 en tres meses |

**Clave y cuenta:**
- **La clave** sería `GOOGLE_GEOCODING_KEY_SII`, la misma de Ñuñoa y Santiago. Está solo en el `.env.local` del worktree `invertiscore-sii`, no en el principal ni en Vercel.
- **La cuenta:** desde aquí no se ve a qué proyecto de Google Cloud ni a qué cuenta de facturación pertenece. Hay que mirarlo en la consola de Google Cloud.
- **El cupo de diciembre:** se ocuparon 7.575 de las 10.000 gratis (registro del 01 y 02-dic). Quedan ~2.400 este mes.

**⚠️ El problema de condiciones** [V, en la página de políticas de la API de geocodificación]:
- **Coordenadas:** Google permite guardar la latitud y longitud que entrega solo como **caché temporal de hasta 30 días corridos**, y después hay que borrarlas.
- **Identificador de lugar:** sí se puede guardar sin límite.
- **Lo que pasa hoy:** los 3.634 puntos de `sii_edificios` salieron de esa API el 01 y 02-dic y se guardaron como coordenadas, sin el identificador. Según esa regla, vencerían alrededor del **31-dic-2026**.
- **Antes de ubicar más edificios con Google, hay que decidir el camino:**
  1. guardar el identificador de lugar y pedir la coordenada cuando haga falta;
  2. renovar la caché cada 30 días;
  3. o usar una fuente que permita guardarla, como OpenStreetMap, cuya licencia lo permite citando la fuente, aunque tiene menos números de calle.

  La lectura de los términos la tiene que validar alguien con criterio legal. Yo no la doy por cerrada.

---

## Resumen (primera vuelta, 13-dic-2026)

> Lo que cambia con el paquete está en la sección anterior: la brecha publicado/cierre (punto 2), el error del radio (punto 1) y el efecto (punto 5).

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

## C · Contra el valor de hoy (radio de avisos) — primera vuelta; con el paquete, ver «Segunda vuelta» §4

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

## D · La prueba: error contra ventas reales — primera vuelta; con el paquete, ver «Segunda vuelta» §4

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

## E · Efecto en los veredictos (sin cambiar nada) — primera vuelta; con el paquete, ver «Segunda vuelta» §5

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
