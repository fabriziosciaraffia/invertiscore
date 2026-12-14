# La regla de Comprar y la confianza del arriendo · medición (FASE 0, 15-dic-2026)

> Solo lectura. No se cambió la regla, la noche ni `scraped_properties`. Sin corridas pagadas. Pedido de Fabrizio del 15-dic-2026,
> punto C. **No propone la solución:** primero los números.
>
> **Uso interno.** El punto 8 usa ventas reales de edificios. Nada de esto va a una pantalla ni a un texto público.

**El riesgo que se mide:** la regla podría premiar los deptos donde el arriendo estimado es menos confiable. Los 20 primeros de la lista
están entre 61 y 76 % del precio por m² de su zona. A 3.088 de los 3.846 Comprar les sobra plata al mes. El arriendo sale del promedio
del radio y a veces mezcla tipologías.

**Universo:** los avisos de venta usados que ve el mapa con la regla. Son los mismos filtros de `explorar_mapa_todos`:
- activos y dentro de la ventana de lectura;
- con arriendo y sin arriendo sospechoso;
- sin «precio bajo» ni despublicados.

Datos de la noche del 08-dic-2026; la lectura de avisos sigue detenida ahí. Hay dos universos, y cada tabla dice cuál usa:
- **3.846 Comprar** en las tablas de SQL, que incluyen San Bernardo;
- **3.814** en las que pasan por la función del mapa, que no lo pide.

**Las cuatro definiciones:**
- **Precio por m² contra su zona:** `precio_uf / (m² × venta.precioM2UF)`. `venta.precioM2UF` es la mediana UF/m² de venta de usados
  del radio, la misma que usa la noche. Con menos de 10 ventas en el radio va aparte («n < 10»).
- **Rinde:** arriendo × 12 / (precio × UF).
- **Le sobra plata:** el flujo a pie 20 % y 30 años (`flujo_20`) es mayor que cero.
- **Arriendo estimado:** `arriendo.monto` de la noche.

**En corto (los números, sin solución):**
- **Un tercio de los Comprar (1.253) está publicado bajo el 85 % de su zona** y ahí a más les sobra plata (98 % bajo 70 %) (4).
- **El arriendo estimado está, en mediana, entre 1 y 5 % sobre lo publicado a su lado**, y la cola crece al bajar de tramo: bajo 70 %,
  uno de cada tres tiene el estimado más de 10 % arriba (5).
- **El nivel es muy sensible al arriendo:**
  - con 10 % menos de arriendo, el 45 % de los Comprar pasa a Ajustar, y con 20 % menos, el 77 %;
  - los tramos bajos son los que MENOS caen (4 % bajo 70 %), porque los sostiene el valor de la zona, no el arriendo;
  - un tercio usa un arriendo de todas las tipologías o de 1.500 m o más, y cae igual que el resto (6).
- **Los deptos de más de 150 m²** reciben un arriendo/m² en línea con su comuna, salvo Providencia (+23,5 %, n = 10). El 87 % de sus
  Comprar usa un arriendo de todas las tipologías o de 1.500 m o más (7).
- **Con ventas reales del edificio:**
  - los Comprar se publican casi a lo vendido (+2,7 %), los Ajustar 15 % sobre y los No conviene 30 % sobre;
  - en el tramo bajo 70 % el edificio se vende 35 % bajo la zona: no es ganga, la zona lo sobrestima (n = 8);
  - partiendo la venta desde lo vendido, 265 de 464 Comprar dejarían de serlo y 78 Ajustar pasarían a Comprar (8).

---

## 4 · Los Comprar por tramo de precio por m² contra su zona

| Tramo | Comprar | Rinde (mediana; p25–p75) | Le sobra plata | Flujo mediano |
|---|---:|---|---:|---:|
| Bajo 70 % | 172 | 7,30 % (6,58–8,00) | 168 (98 %) | +$120.000 |
| 70 a 85 % | 1.081 | 6,28 % (5,70–6,83) | 889 (82 %) | +$61.000 |
| 85 a 100 % | 2.022 | 5,76 % (5,39–6,17) | 1.487 (74 %) | +$29.000 |
| Sobre 100 % | 496 | 5,89 % (5,56–6,43) | 472 (95 %) | +$36.000 |
| Zona con menos de 10 ventas | 75 | 6,96 % | 72 (96 %) | +$111.000 |
| **Total** | **3.846** | | **3.088** | |

**Lectura:**
- **Uno de cada tres Comprar** (1.253, el 33 %) está publicado bajo el 85 % de su zona.
- Mientras más barato contra la zona, **más rinde y a más les sobra plata**: 98 % bajo 70 %, contra 74 % entre 85 y 100 %. Es lo esperable
  si el arriendo estimado no baja con el precio: el mismo arriendo sobre un precio menor.
- El tramo sobre 100 % también tiene 95 % con plata de sobra: son deptos más caros que su zona que igual arriendan alto. Eso es otro
  perfil, no el riesgo de arriba.

## 5 · El arriendo estimado contra los arriendos publicados a su lado

**Cómo se midió:**
- Para cada Comprar, los arriendos publicados (en pesos) a **200 m o menos**, que cubren el mismo edificio, con los **mismos
  dormitorios y baños** y una superficie entre **−20 % y +20 %**, la ventana del motor.
- Por depto se toma la mediana de esos arriendos y la diferencia es (estimado − publicado) / publicado. La tabla da la mediana de esa
  diferencia por tramo.
- **Primera tabla:** solo los arriendos publicados hoy (8.654 activos).
- **Sensibilidad:** los publicados en los últimos 90 días, también los ya dados de baja.

**Solo los publicados hoy:**

| Tramo | Comprar | Con arriendos a su lado | Publicados por depto (prom.) | Diferencia mediana | p25 / p75 | Estimado >10 % sobre | Estimado >10 % bajo |
|---|---:|---:|---:|---:|---|---:|---:|
| Bajo 70 % | 172 | 72 (42 %) | 9,5 | **+4,4 %** | +0,2 / +13,3 % | 22 (31 %) | 5 |
| 70 a 85 % | 1.081 | 638 (59 %) | 10,0 | **+2,3 %** | −2,4 / +9,0 % | 144 (23 %) | 48 |
| 85 a 100 % | 2.022 | 1.400 (69 %) | 10,2 | **+1,2 %** | −3,3 / +7,4 % | 264 (19 %) | 118 |
| Sobre 100 % | 496 | 283 (57 %) | 6,4 | **+1,7 %** | −3,7 / +8,3 % | 58 (20 %) | 28 |
| n < 10 | 75 | 8 | 2,8 | +7,3 % | +3,9 / +13,7 % | 3 | 0 |

**Con los publicados en los últimos 90 días:**

| Tramo | Con arriendos a su lado | Publicados por depto (prom.) | Diferencia mediana | p25 / p75 | Estimado >10 % sobre | Estimado >10 % bajo |
|---|---:|---:|---:|---|---:|---:|
| Bajo 70 % | 79 | 18,1 | **+4,5 %** | −0,4 / +17,1 % | 30 (38 %) | 5 |
| 70 a 85 % | 695 | 19,6 | **+3,2 %** | −2,1 / +9,8 % | 166 (24 %) | 47 |
| 85 a 100 % | 1.515 | 19,5 | **+1,8 %** | −3,0 / +8,6 % | 302 (20 %) | 112 |
| Sobre 100 % | 310 | 11,6 | **+2,2 %** | −3,6 / +9,3 % | 74 (24 %) | 31 |
| n < 10 | 12 | 4,2 | +3,5 % | +0,6 / +14,6 % | 4 | 0 |

**Lectura:**
- **La mediana está cerca** en todos los tramos: el estimado queda entre 1 y 5 % sobre lo publicado al lado.
- **Pero crece al bajar el tramo**, y lo que más crece es la cola: bajo 70 %, uno de cada tres tiene el estimado más de 10 % sobre lo
  publicado a su lado (31–38 %), contra uno de cada cinco entre 85 y 100 %.
- **El tramo bajo 70 % es también el que menos se puede comprobar:** solo 42 % tiene arriendos comparables a 200 m.
- **Advertencia del instrumento:** el arriendo estimado sale en parte de estos mismos avisos (el radio del motor los incluye). Por eso
  esto mide el sesgo frente a la vecindad cercana, no un error contra un arriendo real cerrado. Con la misma tipología a 200 m, el
  estimado y lo publicado no son independientes.

## 6 · Los Comprar con arriendo de todas las tipologías o radio de 1.500 m o más, y si bajara el arriendo

**Cómo se midió:**
- **Universo:** los **3.814 Comprar del mapa**, sin San Bernardo, porque el mapa no lo pide.
- **Arriendo débil:** el de «todas las tipologías» (`arriendo.zonaPaso = zona-todas`) o el que sale de un radio de 1.500 m o más.
- **El recálculo:** cada Comprar con la misma función de la noche (`calcularActivo`, con el cap de la celda, el radio y el freno de su
  comuna, y la tasa y la UF de hoy), con el arriendo × 0,9 y × 0,8. Al bajar el arriendo también baja el valor por ingreso: es lo que
  haría la noche.
- **Control:** con el arriendo × 1, en uno de cada diez (384), el recálculo reproduce Comprar en **380 (99 %)**.

**Cuántos usan un arriendo débil:**

| | Comprar |
|---|---:|
| Todas las tipologías | 254 |
| Radio de 1.500 m o más | 1.245 |
| Uno u otro | **1.319 (35 %)** |
| Los dos | 180 |

**Cuántos dejarían de ser Comprar:**

| | Comprar | Arriendo −10 % | Arriendo −20 % |
|---|---:|---:|---:|
| **Todos** | 3.814 | **1.718 (45 %)**, todos a Ajustar | **2.940 (77 %)**: 2.920 a Ajustar, 20 a No conviene |
| Con arriendo débil | 1.319 | 629 (48 %) | 1.019 (77 %) |
| Con arriendo firme | 2.495 | 1.089 (44 %) | 1.921 (77 %) |

**Por tramo del punto 4:**

| Tramo | Comprar | Con arriendo débil | Dejan de ser Comprar con −10 % | Con −20 % |
|---|---:|---:|---:|---:|
| Bajo 70 % | 167 | 75 (45 %) | **7 (4 %)** | 37 (22 %) |
| 70 a 85 % | 1.076 | 399 (37 %) | 255 (24 %) | 635 (59 %) |
| 85 a 100 % | 2.012 | 652 (32 %) | **1.100 (55 %)** | 1.807 (90 %) |
| Sobre 100 % | 484 | 181 (37 %) | 331 (69 %) | 423 (88 %) |
| n < 10 | 75 | 12 (16 %) | 25 (33 %) | 38 (51 %) |

**Lectura:**
- **El nivel es muy sensible al arriendo en general**: con 10 % menos de arriendo, casi la mitad de los Comprar pasa a Ajustar. No es
  propio de los arriendos débiles: el firme y el débil caen casi igual (44 % y 48 %).
- **Los tramos bajos son los MÁS resistentes, no los menos:** bajo 70 %, solo 7 de 167 dejan de ser Comprar con 10 % menos de
  arriendo, porque el valor de la zona los sostiene. Entre 85 y 100 %, más de la mitad.
- **Juntando con el punto 5:** en los tramos bajos el arriendo estimado está más alto que lo publicado al lado (+4 % en mediana, un
  tercio más de 10 % arriba). Pero aunque bajara, la mayoría seguiría siendo Comprar, porque **lo que los sostiene es el valor de la
  zona, no el arriendo**.
- **Por eso el riesgo de los tramos bajos está más en la venta que en el arriendo:** el punto 8 muestra que en el tramo bajo 70 % ese
  valor de la zona sobrestima al edificio.
- Un tercio de los Comprar (1.319) usa un arriendo de todas las tipologías o de un radio de 1.500 m o más.

## 7 · Los deptos de más de 150 m²

**Cómo se midió:**
- **Asignado:** arriendo estimado / m² de los deptos del universo con más de 150 m².
- **Publicado:** la mediana del arriendo / m² de los arriendos de más de 150 m² (y menos de 600) publicados en la misma comuna en los
  últimos 90 días.

| Comuna | Comprar >150 m² | Todos >150 m² | Arriendos >150 m² (90 días) | Asignado/m² Comprar | Asignado/m² todos | Publicado/m² | Comprar contra publicado | Comprar con todas las tipologías o radio ≥1.500 m |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Vitacura | 99 | 447 | 74 | $14.884 | $14.376 | $14.969 | **−0,6 %** | 93 |
| Las Condes | 63 | 621 | 130 | $13.175 | $11.712 | $12.395 | **+6,3 %** | 50 |
| Providencia | 18 | 59 | 10 | $11.785 | $11.333 | $9.539 | **+23,5 %** | 11 |
| Lo Barnechea | 16 | 71 | 41 | $13.823 | $13.820 | $14.970 | **−7,7 %** | 16 |
| Santiago, Ñuñoa y otras | 0 | 15 | — | — | — | — | — | 0 |
| **Total** | **196** | **1.213** | | | | | | **170** |

**Lectura:**
- A nivel de comuna, **el arriendo asignado a los deptos grandes está en línea con lo publicado** en Vitacura, Las Condes y Lo
  Barnechea (entre −8 y +6 %).
- **Providencia es la excepción:** +23,5 %, con solo 10 arriendos grandes publicados.
- Dentro de cada comuna, **los Comprar tienen un asignado/m² más alto que el total** de los grandes (Las Condes: $13.175 contra
  $11.712). La regla elige los grandes a los que se les asignó más arriendo.
- **170 de los 196 Comprar grandes (87 %) usan el arriendo de todas las tipologías o un radio de 1.500 m o más:** el arriendo de un
  depto grande casi nunca sale de deptos parecidos cerca.

## 8 · La ventaja de compra, con ventas reales del edificio

**Cómo se midió (uso interno):**
- **El cruce aviso-edificio** es el puente de la medición del valor con ventas reales (aviso a 35 m o menos del edificio, sin ambigüedad).
- **Lo vendido:** la mediana UF/m² del **paquete** (depto más estacionamientos y bodegas de la misma escritura, cuando corresponde) de
  las **reventas limpias** del edificio escrituradas en los **24 meses** antes del corte de las ventas (21-oct-2024 a 21-oct-2026).
  Son 39.525 reventas en 9.676 edificios. Mínimo **3 ventas** por edificio.
- **Publicado:** precio / m² del aviso.
- **El nivel** es el que guardó la noche (`nivel_activo`). «Ajustar» incluye los de más de 15 % de rebaja.

### a) Cuántos son

- **3.587 avisos del mapa (19 %) están unidos a un edificio:** 600 Comprar, 1.618 Ajustar y 1.369 No conviene.
- **Quedan fuera por tener menos de 3 ventas en 24 meses: 912 avisos, en 398 edificios** (195 de ellos sin ninguna venta en el período).
- **Con 3 ventas o más: 2.675 avisos en 687 edificios:** 464 Comprar, 1.272 Ajustar y 939 No conviene.

### b) y c) Publicado contra lo vendido en el mismo edificio, por nivel

| Nivel | Avisos | Publicado bajo lo vendido | Sobre | Diferencia mediana | p25 / p75 | Más de 10 % bajo lo vendido |
|---|---:|---:|---:|---:|---|---:|
| Comprar | 464 | 198 (43 %) | 266 | **+2,7 %** | −7,9 / +15,3 % | 99 (21 %) |
| Ajustar | 1.272 | 235 (18 %) | 1.037 | **+15,2 %** | +4,0 / +29,8 % | 89 |
| No conviene | 939 | 84 (9 %) | 855 | **+30,3 %** | +14,5 / +49,4 % | 33 |
| **Todos** | 2.675 | | | **+17,5 %** | | |

**Lectura:**
- **El nivel ordena bien el precio contra lo vendido.** Los Comprar están publicados casi a lo que se vende en su edificio (+2,7 %).
  Los Ajustar, 15 % sobre; los No conviene, 30 % sobre.
- El +17,5 % de todos repite la brecha publicado/cierre de la medición anterior (+17,1 % con el paquete).
- **Uno de cada cinco Comprar (99) está publicado más de 10 % bajo lo que se vende en su edificio.** Esos son, en principio, los que
  sí están bajo su valor.

### d) Los Comprar de los tramos bajos: ¿ganga o edificio que vale menos?

«Edificio barato»: su mediana vendida está bajo el 85 % de la mediana de venta de la zona (la misma con que se arma el tramo).

| Tramo (punto 4) | Comprar con ventas | Lo vendido en el edificio contra la zona (mediana) | Edificio barato | Edificio al valor de la zona | Publicado contra lo vendido (mediana) | Publicados bajo lo vendido |
|---|---:|---:|---:|---:|---:|---:|
| Bajo 70 % | 8 | **−34,9 %** | 6 | 2 | +2,4 % | 3 |
| 70 a 85 % | 135 | **−16,8 %** | 74 (55 %) | 61 (45 %) | −6,0 % | 87 (64 %) |
| 85 a 100 % | 288 | −12,5 % | 124 | 164 | +4,3 % | 100 |
| Sobre 100 % | 33 | −11,0 % | 14 | 19 | +20,9 % | 8 |

**Lectura:**
- **En el tramo bajo 70 % casi todo es edificio barato:** el edificio se vende 35 % bajo la zona y el aviso está publicado a lo que se
  vende ahí (+2,4 %). No es una ganga: **la zona sobrestima el valor de ese edificio**. Pero son solo 8 con ventas, de 172.
- **Entre 70 y 85 % es mitad y mitad.**
  - En 74 de 135 el edificio es barato.
  - En 61 el edificio se vende al valor de la zona.
  - Aun así, el aviso queda en mediana 6 % bajo lo vendido, y 87 de 135 están bajo lo vendido. En este tramo sí hay deptos publicados
    bajo su valor.
- **Lo vendido en el edificio queda bajo la zona en todos los tramos** (−11 a −17 %), también sobre 100 %. Parte es la misma brecha
  entre publicado y cerrado: la «zona» sale de avisos y lo vendido, de cierres.

### e) Si el valor de salida partiera de la mediana vendida en el edificio

Se recalculó el nivel de los Comprar y Ajustar con ventas, con la misma función de la noche, cambiando solo el valor base de la venta.
Hoy la base es la mediana entre el precio, el valor por ingreso y el del radio, o el menor de dos. En la prueba, la base es la mediana
vendida × m².
- **Control:** con la base de hoy, el recálculo reproduce el nivel guardado en **1.724 de 1.736** (99,3 %).
- **El conteo** (nivel guardado → con lo vendido):

| | → Comprar | → Ajustar | → No conviene |
|---|---:|---:|---:|
| **Comprar (464)** | 199 | **217** | **48** |
| **Ajustar con rebaja ≤ 15 % (924)** | **65** | 441 | 418 |
| **Ajustar con más de 15 % (348)** | **13** | 66 | 269 |

**Resumen:**
- **265 de 464 Comprar dejarían de serlo** (217 a Ajustar, 48 a No conviene).
- **78 Ajustar pasarían a Comprar.**
- Los Comprar de este subconjunto pasarían de 464 a 277 (−40 %).

La caída es mayor que la de la medición anterior (−25 %, que reemplazaba solo el valor del radio). Acá se reemplaza la base completa,
y el valor por ingreso ya no la sostiene.

**Advertencia:** solo vale para los avisos unidos a un edificio con 3 ventas o más en 24 meses. Son 2.675, casi todos de Santiago y
Ñuñoa, las dos comunas con edificios ubicados. No se extiende al resto sin medirlo.

---

## Anexo · Cómo se reproduce

Todo es de solo lectura.

**El universo** (puntos 4, 5 y 7, y la tabla de niveles):

```sql
select sp.id, ...
from scraped_properties sp join avisos_evaluados ae on ae.aviso_id = sp.id
left join publicacion_avisos pa on pa.aviso_id = sp.id
where sp.is_active and sp.type = 'venta' and sp.condicion is distinct from 'nuevo' and sp.lat is not null and sp.lng is not null
  and sp.scraped_at >= ventana_avisos_desde() and ae.arriendo is not null and ae.arriendo_sospechoso is not true
  and (coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0
       and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2) is not true
  and pa.estado is distinct from 'despublicado'
  and ae.nivel_activo = 'Comprar'   -- o el nivel que corresponda
```

**El tramo:**

```sql
case when coalesce((ae.venta->>'n')::int, 0) < 10 or (ae.venta->>'precioM2UF') is null then 'n<10'
     when ae.precio_uf / (sp.superficie_m2 * (ae.venta->>'precioM2UF')::numeric) < 0.70 then 'bajo 70'
     when ... < 0.85 then '70-85' when ... < 1.00 then '85-100' else 'sobre 100' end
```

**Punto 5, los arriendos a su lado:**

```sql
join scraped_properties r on r.type = 'arriendo' and r.moneda = 'CLP' and r.is_active   -- o r.scraped_at >= now() - interval '90 days'
  and st_dwithin(r.location, c.location, 200) and r.dormitorios = c.dormitorios and r.banos = c.banos
  and r.superficie_m2 between c.m2 * 0.8 and c.m2 * 1.2 and r.precio between 150000 and 6000000
-- por depto: percentile_cont(0.5) within group (order by r.precio); diferencia = (estimado − mediana) / mediana
```

**Punto 7, los arriendos grandes por comuna:**

```sql
select comuna, count(*), percentile_cont(0.5) within group (order by precio / superficie_m2)
from scraped_properties
where type = 'arriendo' and moneda = 'CLP' and scraped_at >= now() - interval '90 days'
  and superficie_m2 > 150 and superficie_m2 < 600 and precio between 300000 and 15000000
group by 1
```

**Puntos 6 y 8: scripts locales, sin commitear y borrados.**
- El recálculo con `calcularActivo` sobre los Comprar de `explorar_mapa_todos(…, regla => true)`, con los mismos insumos que el cron
  `activo-avisos`.
- La mediana del paquete por edificio sale de la caché local de la medición del valor con ventas reales: `ventas.pkl` y `paquete.pkl`,
  con las reventas escrituradas desde 24 meses antes del corte, UF/m² entre 10 y 400.
