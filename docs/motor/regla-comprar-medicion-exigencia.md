# Regla de Comprar · Segunda medición: cuántos Comprar quedan según la exigencia

> 16-dic-2026 · solo lectura: no cambia la regla, el mapa ni la evaluación de la noche. **Uso interno**: las ventas del punto 6 y 7
> salen del cruce aviso-edificio de la medición del valor con ventas reales; nada de esto va a una pantalla ni a un texto público.
> Sin propuesta: los números. La primera medición está en `regla-comprar-medicion-arriendo.md`.

## Cómo se midió

- **El universo**: los **3.814 Comprar del mapa con la regla** (`explorar_mapa_todos`, pie 20 %, clase 0), los mismos de la primera
  medición.
- **La función**: la de la noche, pieza por pieza (`regla-activo.ts`): `corridaSinDeuda` → el valor del medio (`valorBase`, con el
  ingreso recalculado con el arriendo de cada escenario) → `gDeEmpate` → `nivelActivo`, con la tasa, la UF, la celda, el radio y el
  freno de la comuna de hoy.
- **Los escenarios**: el arriendo × 1; 0,95; 0,92; 0,90 y 0,85, y el valor de salida × 1; 0,95 y 0,90 (la venta 5 % y 10 % bajo el
  valor de hoy). Quince combinaciones por depto.
- **«Queda Comprar»** en un escenario = sigue siendo Comprar con ese arriendo y esa venta. Ninguno pasa a No conviene salvo donde se dice.
- **Rinde** = arriendo × 12 / precio (el de hoy). **Le sobra plata** = el flujo a pie 20 % y 30 años de la noche (`flujo_20`) es mayor que
  cero. **Tramo** = precio por m² contra la mediana de venta de su zona (`venta.precioM2UF`, con 10 o más avisos).

**Control y deriva.** Con el arriendo y la venta de hoy (× 1, × 1), **3.769 de los 3.814 siguen siendo Comprar (98,8 %)**: 45 dan Ajustar
con la tasa y la UF de hoy (estaban en el borde la noche en que se evaluaron). Uno de cada diez se recalculó además con `calcularActivo`
entero: 378 de 384 dan Comprar. Todas las cifras de abajo cuentan sobre los 3.814, así que los 45 del borde ya figuran como «pasan a
Ajustar» en todos los escenarios: es la precisión de la medición, ~1 %.

## En corto

- **Con 5 % menos de arriendo quedan 2.899 (76 %); con 8 %, 2.394 (63 %); con 10 %, 2.089 (55 %); con 15 %, 1.408 (37 %).** Los que salen
  pasan a Ajustar, no a No conviene (uno solo, con 15 %).
- **Mientras más se exige, más sobra plata y más rinde lo que queda**: les sobra plata al 80 % hoy, al 96 % con 10 % menos de arriendo y al
  99 % con 15 %. **Y lo que queda se corre a los tramos baratos**: el tramo 85-100 % pierde más de la mitad con 10 % menos de arriendo
  (2.012 → 907) y el bajo 70 % casi no pierde (167 → 160).
- **Bajar la venta pesa parecido a bajar el arriendo**: venta 5 % menos sola deja 2.793; venta 10 % menos sola, 2.045, casi lo mismo que
  10 % menos de arriendo solo (2.089). Las dos juntas al 10 % dejan 1.126 (30 %).
- **Las dos pruebas no eligen a los mismos** (punto 6): de los 464 Comprar con ventas en el edificio, 212 aguantan 10 % menos de arriendo
  y 199 aguantan la venta desde lo vendido, pero **solo 116 aguantan las dos**.
- **Los 99 publicados más de 10 % bajo lo vendido en su edificio no aguantan mejor que el resto** (punto 7): con 10 % menos de arriendo
  quedan 54 de 99 (54,5 %), igual que el total (54,8 %).

## 3 · Cuántos quedan Comprar con menos arriendo (la venta como hoy)

**Total (3.814 Comprar del mapa):**

| Arriendo | Quedan Comprar | % | Pasan a Ajustar | Pasan a No conviene |
|---|---:|---:|---:|---:|
| Hoy (control) | 3.769 | 98,8 % | 45 | 0 |
| 5 % menos | 2.899 | 76,0 % | 915 | 0 |
| 8 % menos | 2.394 | 62,8 % | 1.420 | 0 |
| 10 % menos | 2.089 | 54,8 % | 1.725 | 0 |
| 15 % menos | 1.408 | 36,9 % | 2.405 | 1 |

**Por comuna** (quedan Comprar; el resto pasa a Ajustar; el único No conviene, con 15 % menos, es de Puente Alto):

| Comuna | Comprar hoy | 5 % menos | 8 % menos | 10 % menos | 15 % menos |
|---|---:|---:|---:|---:|---:|
| Santiago | 936 | 727 (78 %) | 591 (63 %) | 504 (54 %) | 306 (33 %) |
| Estación Central | 470 | 386 (82 %) | 336 (71 %) | 303 (64 %) | 208 (44 %) |
| Las Condes | 288 | 173 (60 %) | 129 (45 %) | 107 (37 %) | 60 (21 %) |
| Independencia | 262 | 200 (76 %) | 177 (68 %) | 161 (61 %) | 113 (43 %) |
| Ñuñoa | 250 | 180 (72 %) | 139 (56 %) | 118 (47 %) | 86 (34 %) |
| San Miguel | 210 | 151 (72 %) | 125 (60 %) | 106 (50 %) | 70 (33 %) |
| Providencia | 201 | 153 (76 %) | 119 (59 %) | 100 (50 %) | 55 (27 %) |
| Vitacura | 188 | 125 (66 %) | 95 (51 %) | 81 (43 %) | 53 (28 %) |
| La Florida | 184 | 145 (79 %) | 118 (64 %) | 104 (57 %) | 75 (41 %) |
| Quinta Normal | 156 | 119 (76 %) | 91 (58 %) | 76 (49 %) | 45 (29 %) |
| La Cisterna | 123 | 90 (73 %) | 76 (62 %) | 72 (59 %) | 52 (42 %) |
| Lo Barnechea | 88 | 63 (72 %) | 53 (60 %) | 44 (50 %) | 31 (35 %) |
| Recoleta | 77 | 59 (77 %) | 52 (68 %) | 45 (58 %) | 33 (43 %) |
| Macul | 71 | 58 (82 %) | 51 (72 %) | 47 (66 %) | 35 (49 %) |
| Maipú | 69 | 67 (97 %) | 64 (93 %) | 60 (87 %) | 55 (80 %) |
| San Joaquín | 52 | 35 (67 %) | 26 (50 %) | 23 (44 %) | 12 (23 %) |
| Puente Alto | 37 | 33 (89 %) | 30 (81 %) | 26 (70 %) | 22 (59 %) |
| Pudahuel | 29 | 28 (97 %) | 26 (90 %) | 25 (86 %) | 22 (76 %) |
| Conchalí | 28 | 26 (93 %) | 25 (89 %) | 22 (79 %) | 19 (68 %) |
| Quilicura | 22 | 21 (95 %) | 20 (91 %) | 18 (82 %) | 15 (68 %) |
| Peñalolén | 21 | 21 (100 %) | 19 (90 %) | 19 (90 %) | 16 (76 %) |
| Renca | 16 | 16 (100 %) | 13 (81 %) | 12 (75 %) | 10 (63 %) |
| Cerrillos | 12 | 9 (75 %) | 9 (75 %) | 8 (67 %) | 8 (67 %) |
| Huechuraba | 12 | 7 (58 %) | 3 (25 %) | 2 (17 %) | 2 (17 %) |
| La Reina | 12 | 7 (58 %) | 7 (58 %) | 6 (50 %) | 5 (42 %) |
| **Total** | **3.814** | **2.899 (76 %)** | **2.394 (63 %)** | **2.089 (55 %)** | **1.408 (37 %)** |

Las comunas de la periferia (Maipú, Pudahuel, Peñalolén, Quilicura, Conchalí) aguantan más; Las Condes, Huechuraba y San Joaquín, menos.

## 4 · Cómo son los que quedan

| Escenario | Quedan | Les sobra plata | Flujo mediano | Rinde (mediana) | bajo 70 % | 70-85 % | 85-100 % | sobre 100 % | zona con menos de 10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Hoy | 3.814 | 3.057 (80,2 %) | +$40.000 | 5,93 % | 167 | 1.076 | 2.012 | 484 | 75 |
| 5 % menos | 2.899 | 2.543 (87,7 %) | +$53.000 | 6,16 % | 165 | 964 | 1.443 | 261 | 66 |
| 8 % menos | 2.394 | 2.219 (92,7 %) | +$62.000 | 6,32 % | 162 | 887 | 1.103 | 184 | 58 |
| 10 % menos | 2.089 | 1.998 (95,6 %) | +$67.000 | 6,44 % | 160 | 821 | 907 | 151 | 50 |
| 15 % menos | 1.408 | 1.394 (99,0 %) | +$83.000 | 6,72 % | 149 | 643 | 476 | 93 | 47 |

El flujo y el rinde son los de hoy (con el arriendo estimado de hoy), de los deptos que quedan en cada escenario. **Exigir más concentra el
Comprar en los tramos bajos del precio por m²**, que son justamente los que la primera medición marcó como los de arriendo menos seguro:
con 15 % menos de arriendo, el tramo bajo 70 % pasa de ser el 4 % de los Comprar al 11 %, y el 70-85 %, del 28 % al 46 %.

## 5 · Las combinaciones de arriendo y venta

Quedan Comprar / pasan a Ajustar / pasan a No conviene, sobre 3.814:

| Arriendo \ Venta | Hoy | 5 % menos | 10 % menos |
|---|---|---|---|
| Hoy | 3.769 / 45 / 0 | 2.793 / 1.021 / 0 | 2.045 / 1.769 / 0 |
| 5 % menos | 2.899 / 915 / 0 | **2.136** / 1.678 / 0 | **1.590** / 2.224 / 0 |
| 8 % menos | 2.394 / 1.420 / 0 | **1.788** / 2.026 / 0 | **1.294** / 2.519 / 1 |
| 10 % menos | 2.089 / 1.725 / 0 | **1.559** / 2.255 / 0 | **1.126** / 2.657 / 31 |
| 15 % menos | 1.408 / 2.405 / 1 | **1.011** / 2.783 / 20 | **728** / 2.695 / 391 |

En negrita, las ocho combinaciones pedidas. En porcentaje de los 3.814:

| Arriendo \ Venta | 5 % menos | 10 % menos |
|---|---:|---:|
| 5 % menos | 56,0 % | 41,7 % |
| 8 % menos | 46,9 % | 33,9 % |
| 10 % menos | 40,9 % | 29,5 % |
| 15 % menos | 26,5 % | 19,1 % |

Las dos exigencias se suman: 5 % menos de venta saca entre 400 y 980 Comprar más en cada fila (más donde el arriendo exige menos). Los No conviene aparecen
recién con 10 % menos de las dos (31) y con 15 % de arriendo y 10 % de venta (391).

## 6 · Las dos pruebas, ¿eligen a los mismos?

Los **464 Comprar con al menos 3 reventas limpias de su edificio en 24 meses** (el subconjunto de la primera medición, punto 8):

| | Deptos |
|---|---:|
| Aguantan 10 % menos de arriendo | 212 |
| Siguen Comprar con la venta desde lo vendido en el edificio | 199 |
| **Aguantan las dos** | **116** |
| Solo la del arriendo | 96 |
| Solo la de lo vendido | 83 |
| Ninguna | 169 |

De los 212 que aguantan 10 % menos de arriendo, con la venta desde lo vendido 116 siguen Comprar, 84 pasan a Ajustar y 12 a No conviene.
**Las dos pruebas miden cosas distintas** —una el arriendo, la otra el valor de salida— y coinciden en algo más de la mitad: cada una
deja pasar casi a la mitad de lo que la otra rechaza.

## 7 · Los 99 publicados más de 10 % bajo lo vendido en su edificio

De los 464 del punto 6, **99 están publicados más de 10 % bajo la mediana de lo vendido en su edificio** (por m², el paquete con
estacionamiento y bodega cuando corresponde). Por tramo contra la zona: 3 bajo 70 %, 50 entre 70 y 85 %, 42 entre 85 y 100 % y 4 sobre 100 %.

| Arriendo (la venta como hoy) | Quedan de los 99 | % | % del total de 3.814 |
|---|---:|---:|---:|
| 5 % menos | 84 | 84,8 % | 76,0 % |
| 8 % menos | 65 | 65,7 % | 62,8 % |
| 10 % menos | 54 | 54,5 % | 54,8 % |
| 15 % menos | 30 | 30,3 % | 36,9 % |

Con la venta también más baja, de los 99 quedan: 60 (arriendo −5 %, venta −5 %), 42 (−5 %, −10 %), 47 (−8 %, −5 %), 32 (−8 %, −10 %),
39 (−10 %, −5 %), 30 (−10 %, −10 %), 28 (−15 %, −5 %) y 18 (−15 %, −10 %).

**Los que están bajo lo vendido no aguantan mejor la baja del arriendo que el resto**: con 10 % menos, 54,5 % contra 54,8 %, y con 15 %
menos, peor (30 % contra 37 %). La regla de hoy no les da la diferencia con lo vendido como ganancia (parte del menor entre el precio
y el valor de la zona), así que su Comprar depende del arriendo como el de cualquiera.

---

## Anexo · Cómo se reproduce

Todo es de solo lectura; ninguna corrida pagada. Sin SQL para aplicar.

- **El universo**: `select * from explorar_mapa_todos(<las 25 comunas del mapa>, <desde vigente>, 20, true)`, filas con `f[8] = 0`.
- **La corrida**: un script temporal (no se commitea) que, por depto, lee la fila de `avisos_evaluados` (`COLS_FILA_ACTIVO`, `flujo_20`),
  arma los insumos como el cron (`avisoYCandidato`, `capsMemo`, `radioDeFila`, `sii_freno_comuna`) y por cada factor de arriendo corre
  `corridaSinDeuda` y `valorBase`; por cada factor de venta, `nivelActivo(gDeEmpate(g ⇒ tirConG(c, uf, ahora, g, base × factor)))`.
  En 8 procesos, uno de cada diez con `calcularActivo` entero como control.
- **Puntos 6 y 7**: el resultado del punto 8 de la primera medición (los 464 Comprar con 3 o más ventas, su mediana por m² y su nivel con
  la venta desde lo vendido), unido por aviso.
