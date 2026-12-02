# Arriendo por sector contra arriendo por radio (01-dic-2026)

Medición solo en memoria: sin API, nada a la base ni al motor. Scripts: `scripts/audit/arriendo-sector.ts` (puntos 1, 2, 3 y 5) y
`scripts/audit/arriendo-sector-veredicto.ts` (punto 4). Universo: los 8.259 arriendos activos que entran como comparables (sin amoblados,
temporada ni piezas); 7.915 con 15 a 300 m² para la prueba dejando uno fuera.

**Resumen (5 líneas)**
1. **Ningún método por sector erra claramente menos que el radio de hoy.** Dejando uno fuera, en los 5.747 arriendos donde dan los cinco métodos, el error mediano es 8,0 % con el radio y entre 7,8 % y 8,0 % con los demás; la mejor, la mezcla con hexágonos de 500 m, erra 0,1 punto menos en la mediana pareada (IC 95 % −0,1 a −0,1) y le gana al radio en 35,8 % de los arriendos contra 26,5 % en que pierde.
2. **El radio ya es casi inmune al pin corrido:** moverlo 100 m cambia la estimación 0,4 % en mediana (p90 3,2 %); 200 m, 1,0 % (p90 4,6 %); 500 m, 1,9 % (p90 6,9 %). El sector solo es peor: con 200 m cambia más de 10 % en 10,4 % de los deptos (hexágonos de 500 m) y deja sin estimación a 936.
3. **Donde el sector pierde:** en los grandes (140 m² o más, n = 23) la mezcla de 500 m erra 18,7 % contra 12,1 % del radio y sobreestima 6 %; el sector solo no tiene estimación para el 27 % de los arriendos (hexágonos de 500 m) y el 12 % (1 km), y en los bordes de sector de 1 km erra 0,4 punto más que en el centro.
4. **Efecto en el veredicto con la mezcla de 500 m:** de 20.843 avisos evaluados, el arriendo cambia en 10.795, pero poco (mediana 0,1 %, p10 −1,8 %, p90 2,5 %); cambian de veredicto 278, 118 de ellos en Santiago, y pasan a Comprar más de los que dejan de serlo.
5. **Lectura:** con la escalera de radios de hoy (500 m a 2 km), un pin corrido unos cientos de metros casi no mueve el arriendo; el problema de los pines de Santiago pesa más en otra cosa (el año de construcción y el edificio que se le asocia), no en la estimación del arriendo. No recomiendo cambiar el método por sector.

**Verificado:** los cinco métodos con las mismas funciones del motor (`resumirComparablesRadio`, banda de tamaño estricta, mismo mínimo de comparables), dejando fuera al sujeto y sus duplicados; el pin movido con semilla fija (20261201); el veredicto con el motor real por la cadena de la noche. **Supuesto:** los hexágonos van en una proyección plana alrededor de Santiago (error de forma despreciable a esta escala); la mezcla pondera por cantidad de comparables (w = nRadio / (nRadio + nSector)), una entre muchas formas posibles; el pin de los comparables también es impreciso y la prueba no lo corrige; el veredicto se midió solo donde hay radio (los 1.300 sin radio siguen con la referencia comunal en los dos métodos). **No medido:** unidades vecinales ni zonas censales (02-dic-2026, decisión de Fabrizio: no se miden).

**Decisión (02-dic-2026, Fabrizio):** el arriendo sigue por radio; no se cambia a sectores. Esta rama queda sin merge.

**Evidencia para el pendiente del arriendo inflado por tamaño:** el error del radio crece con el tamaño del depto. En los de 140 m² o más es 12,1 % de error mediano (p90 41,6 %; n = 23 con los cinco métodos), contra 7,8 % en los de menos de 50 m² y 8,6 % en los de 50 a 74 m². Se suma al pendiente «Ñuñoa: arriendo inflado por tamaño» (los comparables del radio son más grandes que el depto) y a la banda estricta del 30-nov-2026, cuya sonda sigue en 16,2 % para los de 100 m² o más.

## 1 · Arriendos por sector

«Por sector» cuenta cada hexágono una vez (hay muchos con un solo aviso en los bordes de la ciudad); «visto desde cada arriendo» es lo que importa para estimar: cuántos otros arriendos tiene el sector del depto.

(visto desde cada arriendo, 500 m: otros arriendos en su sector, mediana 25, p10 3)

#### Hexágonos de 500 m: 872 sectores con arriendos · arriendos por sector: mediana 3, p10 1, p90 23
| comuna | arriendos | sectores | arriendos por sector: mediana | p10 | visto desde cada arriendo: mediana | p10 |
| --- | --- | --- | --- | --- | --- | --- |
| Santiago | 2.160 | 140 | 18 | 3 | 38 | 10 |
| Estación Central | 793 | 29 | 3 | 1 | 112 | 22 |
| La Florida | 717 | 73 | 3 | 1 | 34 | 3 |
| Ñuñoa | 631 | 67 | 6 | 1 | 21 | 4 |
| Independencia | 533 | 25 | 20 | 2 | 45 | 15 |
| San Miguel | 494 | 45 | 13 | 2 | 16 | 7 |
| Las Condes | 471 | 101 | 4 | 1 | 7 | 1 |
| La Cisterna | 459 | 36 | 8 | 2 | 25 | 5 |
| Macul | 357 | 32 | 10 | 1 | 28 | 7 |
| Cerrillos | 250 | 11 | 3 | 1 | 128 | 14 |
| Quinta Normal | 242 | 28 | 5 | 1 | 26 | 4 |
| Providencia | 226 | 64 | 4 | 1 | 5 | 1 |
| San Joaquín | 180 | 22 | 13 | 1 | 25 | 9 |
| Vitacura | 142 | 49 | 2 | 1 | 3 | 1 |
| Lo Barnechea | 109 | 41 | 1 | 1 | 4 | 0 |
| Recoleta | 80 | 24 | 2 | 1 | 6 | 0 |
| Maipú | 66 | 35 | 1 | 1 | 1 | 0 |
| Conchalí | 59 | 10 | 5 | 1 | 8 | 4 |
| Puente Alto | 43 | 19 | 1 | 1 | 2 | 0 |
| Huechuraba | 36 | 18 | 1 | 1 | 2 | 0 |
| Quilicura | 35 | 13 | 1 | 1 | 7 | 0 |
| San Bernardo | 32 | 18 | 1 | 1 | 1 | 0 |

(visto desde cada arriendo, 1000 m: otros arriendos en su sector, mediana 76, p10 10)

#### Hexágonos de 1000 m: 408 sectores con arriendos · arriendos por sector: mediana 4, p10 1, p90 65
| comuna | arriendos | sectores | arriendos por sector: mediana | p10 | visto desde cada arriendo: mediana | p10 |
| --- | --- | --- | --- | --- | --- | --- |
| Santiago | 2.160 | 71 | 49 | 3 | 87 | 46 |
| Estación Central | 793 | 14 | 9 | 2 | 214 | 113 |
| La Florida | 717 | 35 | 6 | 1 | 135 | 7 |
| Ñuñoa | 631 | 27 | 18 | 4 | 73 | 14 |
| Independencia | 533 | 12 | 18 | 14 | 85 | 65 |
| San Miguel | 494 | 16 | 41 | 8 | 62 | 21 |
| Las Condes | 471 | 44 | 12 | 1 | 20 | 7 |
| La Cisterna | 459 | 16 | 20 | 1 | 60 | 19 |
| Macul | 357 | 18 | 29 | 2 | 47 | 11 |
| Cerrillos | 250 | 8 | 3 | 1 | 212 | 25 |
| Quinta Normal | 242 | 16 | 22 | 1 | 71 | 18 |
| Providencia | 226 | 21 | 18 | 4 | 21 | 9 |
| San Joaquín | 180 | 9 | 31 | 1 | 70 | 30 |
| Vitacura | 142 | 25 | 9 | 2 | 12 | 2 |
| Lo Barnechea | 109 | 26 | 2 | 1 | 10 | 1 |
| Recoleta | 80 | 13 | 4 | 2 | 15 | 2 |
| Maipú | 66 | 21 | 2 | 1 | 3 | 0 |
| Conchalí | 59 | 7 | 7 | 1 | 13 | 6 |
| Puente Alto | 43 | 15 | 2 | 1 | 3 | 0 |
| Huechuraba | 36 | 10 | 3 | 1 | 4 | 1 |
| Quilicura | 35 | 10 | 1 | 1 | 9 | 0 |
| San Bernardo | 32 | 9 | 2 | 1 | 7 | 1 |

## 2 · Dejando uno fuera: 7.915 arriendos · con los cinco métodos 5.747
| grupo | método | n | error absoluto mediano | p90 | sesgo (mediana del error) | sobre +30 % |
| --- | --- | --- | --- | --- | --- | --- |
| todos (cada método donde da) | radio | 7.680 | 8,5 % | 25,9 % | 0,0 % | 5,7 % |
| todos (cada método donde da) | sector 500 | 5.809 | 8,1 % | 25,5 % | 0,0 % | 5,6 % |
| todos (cada método donde da) | sector 1000 | 6.964 | 8,3 % | 25,9 % | 0,0 % | 6,0 % |
| todos (cada método donde da) | mezcla 500 | 7.701 | 8,4 % | 25,6 % | 0,1 % | 5,7 % |
| todos (cada método donde da) | mezcla 1000 | 7.720 | 8,4 % | 25,7 % | 0,1 % | 5,8 % |
| los que tienen los cinco | radio | 5.747 | 8,0 % | 23,8 % | 0,0 % | 5,2 % |
| los que tienen los cinco | sector 500 | 5.747 | 8,0 % | 25,5 % | 0,0 % | 5,6 % |
| los que tienen los cinco | sector 1000 | 5.747 | 8,0 % | 24,3 % | 0,0 % | 5,6 % |
| los que tienen los cinco | mezcla 500 | 5.747 | 7,9 % | 23,8 % | -0,0 % | 5,2 % |
| los que tienen los cinco | mezcla 1000 | 5.747 | 7,8 % | 24,0 % | -0,1 % | 5,3 % |

**Pareado contra el radio (los que tienen los cinco): diferencia de error absoluto, negativa = el método erra menos**
| método | mediana de |e método| − |e radio| | IC 95 % (bootstrap) | erra menos que el radio en | erra más en |
| --- | --- | --- | --- | --- |
| sector 500 | 0,0 % | 0,0 % a 0,0 % | 43,5 % | 42,2 % |
| sector 1000 | 0,0 % | 0,0 % a 0,0 % | 39,5 % | 39,9 % |
| mezcla 500 | -0,1 % | -0,1 % a -0,1 % | 35,8 % | 26,5 % |
| mezcla 1000 | 0,0 % | 0,0 % a 0,0 % | 35,4 % | 29,4 % |

**Por tramo de tamaño (los que tienen los cinco)**
| tramo | método | n | error absoluto mediano | p90 | sesgo | sobre +30 % |
| --- | --- | --- | --- | --- | --- | --- |
| 1 · bajo 50 | radio | 4.386 | 7,8 % | 22,6 % | -0,3 % | 4,9 % |
| 1 · bajo 50 | sector 500 | 4.386 | 7,7 % | 23,9 % | -0,3 % | 5,0 % |
| 1 · bajo 50 | sector 1000 | 4.386 | 7,7 % | 23,4 % | -0,2 % | 5,2 % |
| 1 · bajo 50 | mezcla 500 | 4.386 | 7,7 % | 22,2 % | -0,3 % | 4,9 % |
| 1 · bajo 50 | mezcla 1000 | 4.386 | 7,6 % | 22,6 % | -0,2 % | 5,0 % |
| 2 · 50-74 | radio | 1.241 | 8,6 % | 27,1 % | 0,8 % | 6,0 % |
| 2 · 50-74 | sector 500 | 1.241 | 8,4 % | 27,4 % | 0,9 % | 6,7 % |
| 2 · 50-74 | sector 1000 | 1.241 | 8,4 % | 27,6 % | 0,8 % | 6,4 % |
| 2 · 50-74 | mezcla 500 | 1.241 | 8,4 % | 26,1 % | 0,8 % | 6,2 % |
| 2 · 50-74 | mezcla 1000 | 1.241 | 8,3 % | 27,1 % | 0,8 % | 5,9 % |
| 3 · 75-99 | radio | 62 | 9,5 % | 28,7 % | -0,4 % | 6,5 % |
| 3 · 75-99 | sector 500 | 62 | 9,2 % | 28,8 % | 5,8 % | 8,1 % |
| 3 · 75-99 | sector 1000 | 62 | 9,5 % | 31,9 % | 2,3 % | 8,1 % |
| 3 · 75-99 | mezcla 500 | 62 | 9,4 % | 27,1 % | -0,2 % | 6,5 % |
| 3 · 75-99 | mezcla 1000 | 62 | 10,2 % | 27,0 % | -1,1 % | 6,5 % |
| 4 · 100-139 | radio | 35 | 12,8 % | 28,0 % | -2,3 % | 2,9 % |
| 4 · 100-139 | sector 500 | 35 | 11,4 % | 40,3 % | 7,4 % | 14,3 % |
| 4 · 100-139 | sector 1000 | 35 | 8,0 % | 21,0 % | 1,4 % | 2,9 % |
| 4 · 100-139 | mezcla 500 | 35 | 11,2 % | 24,8 % | 4,0 % | 2,9 % |
| 4 · 100-139 | mezcla 1000 | 35 | 10,0 % | 25,9 % | -1,3 % | 2,9 % |
| 5 · 140+ | radio | 23 | 12,1 % | 41,6 % | 0,5 % | 8,7 % |
| 5 · 140+ | sector 500 | 23 | 30,9 % | 50,3 % | 6,2 % | 34,8 % |
| 5 · 140+ | sector 1000 | 23 | 17,8 % | 46,8 % | 0,8 % | 17,4 % |
| 5 · 140+ | mezcla 500 | 23 | 18,7 % | 41,6 % | 6,1 % | 17,4 % |
| 5 · 140+ | mezcla 1000 | 23 | 16,8 % | 42,4 % | 0,8 % | 17,4 % |

**Por comuna (los que tienen los cinco, comunas con 100 o más)**
| comuna | método | n | error absoluto mediano | p90 | sesgo | sobre +30 % |
| --- | --- | --- | --- | --- | --- | --- |
| Santiago | radio | 1.803 | 8,7 % | 24,2 % | 0,0 % | 4,7 % |
| Santiago | sector 500 | 1.803 | 8,5 % | 25,6 % | 0,0 % | 5,0 % |
| Santiago | sector 1000 | 1.803 | 9,0 % | 24,5 % | 0,4 % | 5,3 % |
| Santiago | mezcla 500 | 1.803 | 8,6 % | 24,0 % | 0,0 % | 4,7 % |
| Santiago | mezcla 1000 | 1.803 | 8,8 % | 24,0 % | 0,3 % | 4,8 % |
| Estación Central | radio | 724 | 8,5 % | 30,3 % | 0,4 % | 9,9 % |
| Estación Central | sector 500 | 724 | 9,0 % | 33,8 % | -0,5 % | 9,9 % |
| Estación Central | sector 1000 | 724 | 8,5 % | 33,3 % | -0,3 % | 10,2 % |
| Estación Central | mezcla 500 | 724 | 8,6 % | 30,2 % | 0,1 % | 10,1 % |
| Estación Central | mezcla 1000 | 724 | 8,4 % | 30,7 % | 0,3 % | 9,9 % |
| La Florida | radio | 544 | 6,7 % | 19,7 % | 0,5 % | 3,5 % |
| La Florida | sector 500 | 544 | 6,2 % | 20,0 % | 0,0 % | 3,9 % |
| La Florida | sector 1000 | 544 | 6,8 % | 20,0 % | 0,4 % | 4,0 % |
| La Florida | mezcla 500 | 544 | 6,3 % | 19,3 % | 0,6 % | 3,7 % |
| La Florida | mezcla 1000 | 544 | 6,5 % | 19,3 % | 0,6 % | 3,9 % |
| Independencia | radio | 458 | 7,2 % | 21,4 % | 0,3 % | 3,5 % |
| Independencia | sector 500 | 458 | 7,0 % | 22,2 % | -0,5 % | 4,8 % |
| Independencia | sector 1000 | 458 | 6,6 % | 21,7 % | 0,3 % | 3,9 % |
| Independencia | mezcla 500 | 458 | 7,2 % | 21,1 % | 0,1 % | 3,5 % |
| Independencia | mezcla 1000 | 458 | 6,8 % | 21,3 % | 0,0 % | 3,7 % |
| Ñuñoa | radio | 417 | 6,7 % | 19,6 % | -0,4 % | 2,2 % |
| Ñuñoa | sector 500 | 417 | 7,2 % | 20,3 % | -0,5 % | 2,2 % |
| Ñuñoa | sector 1000 | 417 | 7,3 % | 21,9 % | -2,8 % | 1,7 % |
| Ñuñoa | mezcla 500 | 417 | 6,8 % | 19,0 % | -0,5 % | 1,9 % |
| Ñuñoa | mezcla 1000 | 417 | 7,0 % | 19,5 % | -1,6 % | 2,2 % |
| La Cisterna | radio | 366 | 8,0 % | 26,4 % | 0,0 % | 7,1 % |
| La Cisterna | sector 500 | 366 | 8,6 % | 26,3 % | 1,1 % | 6,3 % |
| La Cisterna | sector 1000 | 366 | 7,0 % | 22,6 % | 0,6 % | 6,6 % |
| La Cisterna | mezcla 500 | 366 | 8,1 % | 24,3 % | 0,6 % | 7,1 % |
| La Cisterna | mezcla 1000 | 366 | 7,4 % | 24,5 % | 0,2 % | 6,8 % |
| San Miguel | radio | 363 | 8,9 % | 24,5 % | 0,5 % | 6,3 % |
| San Miguel | sector 500 | 363 | 9,0 % | 26,2 % | 0,5 % | 6,9 % |
| San Miguel | sector 1000 | 363 | 8,8 % | 26,0 % | -0,2 % | 6,1 % |
| San Miguel | mezcla 500 | 363 | 8,8 % | 25,0 % | 0,3 % | 6,3 % |
| San Miguel | mezcla 1000 | 363 | 9,0 % | 25,9 % | 0,4 % | 6,1 % |
| Macul | radio | 276 | 8,0 % | 20,1 % | -1,3 % | 2,2 % |
| Macul | sector 500 | 276 | 8,4 % | 20,2 % | -1,1 % | 2,2 % |
| Macul | sector 1000 | 276 | 7,6 % | 20,2 % | -0,5 % | 2,5 % |
| Macul | mezcla 500 | 276 | 7,9 % | 19,5 % | -0,9 % | 1,8 % |
| Macul | mezcla 1000 | 276 | 7,4 % | 20,1 % | -1,0 % | 2,2 % |
| Cerrillos | radio | 215 | 5,3 % | 16,5 % | -0,3 % | 5,6 % |
| Cerrillos | sector 500 | 215 | 4,6 % | 18,2 % | 0,0 % | 5,6 % |
| Cerrillos | sector 1000 | 215 | 5,1 % | 16,4 % | -0,3 % | 5,6 % |
| Cerrillos | mezcla 500 | 215 | 4,9 % | 17,2 % | -0,5 % | 5,6 % |
| Cerrillos | mezcla 1000 | 215 | 5,2 % | 16,8 % | -0,3 % | 5,6 % |
| Quinta Normal | radio | 179 | 7,9 % | 22,5 % | -1,7 % | 6,7 % |
| Quinta Normal | sector 500 | 179 | 8,9 % | 21,7 % | -0,7 % | 6,1 % |
| Quinta Normal | sector 1000 | 179 | 7,9 % | 23,6 % | 1,1 % | 7,8 % |
| Quinta Normal | mezcla 500 | 179 | 7,5 % | 23,1 % | -1,9 % | 6,1 % |
| Quinta Normal | mezcla 1000 | 179 | 7,4 % | 22,3 % | -1,8 % | 6,7 % |
| Las Condes | radio | 126 | 10,4 % | 32,0 % | -2,9 % | 4,8 % |
| Las Condes | sector 500 | 126 | 11,4 % | 41,0 % | 0,0 % | 11,9 % |
| Las Condes | sector 1000 | 126 | 9,7 % | 31,2 % | -2,8 % | 4,8 % |
| Las Condes | mezcla 500 | 126 | 10,1 % | 31,5 % | -2,2 % | 6,3 % |
| Las Condes | mezcla 1000 | 126 | 9,5 % | 31,5 % | -2,2 % | 6,3 % |
| San Joaquín | radio | 120 | 9,2 % | 21,4 % | 1,1 % | 4,2 % |
| San Joaquín | sector 500 | 120 | 7,5 % | 26,9 % | 2,8 % | 5,8 % |
| San Joaquín | sector 1000 | 120 | 9,3 % | 23,8 % | 3,9 % | 5,8 % |
| San Joaquín | mezcla 500 | 120 | 8,7 % | 21,6 % | 1,8 % | 4,2 % |
| San Joaquín | mezcla 1000 | 120 | 9,2 % | 20,3 % | 2,6 % | 4,2 % |

**Lectura.** Las diferencias entre métodos son de décimas. La mezcla de 500 m es la única con una ventaja pareada distinta de cero, y es de 0,1 punto. Por tamaño, el sector pierde en los deptos de 100 m² o más, que son pocos y tienen pocos comparables de su tamaño en su hexágono; en los de menos de 75 m² todos empatan.

## 3 · Estabilidad frente al pin
| método | movido | n | cambio absoluto mediano | p90 | cambian más de 10 % |
| --- | --- | --- | --- | --- | --- |
| radio | 100 m | 7.678 (pierden estimación 2) | 0,4 % | 3,2 % | 1,0 % |
| radio | 200 m | 7.675 (pierden estimación 5) | 1,0 % | 4,6 % | 1,5 % |
| radio | 500 m | 7.657 (pierden estimación 23) | 1,9 % | 6,9 % | 4,2 % |
| sector 500 | 100 m | 5.368 (pierden estimación 441) | 0,0 % | 5,1 % | 5,2 % |
| sector 500 | 200 m | 4.873 (pierden estimación 936) | 0,0 % | 10,1 % | 10,4 % |
| sector 500 | 500 m | 3.274 (pierden estimación 2.535) | 6,1 % | 17,7 % | 29,4 % |
| sector 1000 | 100 m | 6.830 (pierden estimación 134) | 0,0 % | 0,9 % | 3,1 % |
| sector 1000 | 200 m | 6.670 (pierden estimación 294) | 0,0 % | 6,3 % | 6,0 % |
| sector 1000 | 500 m | 5.990 (pierden estimación 974) | 0,4 % | 12,9 % | 14,8 % |
| mezcla 500 | 100 m | 7.699 (pierden estimación 2) | 0,5 % | 3,3 % | 1,1 % |
| mezcla 500 | 200 m | 7.694 (pierden estimación 7) | 1,1 % | 4,7 % | 1,7 % |
| mezcla 500 | 500 m | 7.668 (pierden estimación 33) | 2,2 % | 7,4 % | 4,7 % |
| mezcla 1000 | 100 m | 7.716 (pierden estimación 4) | 0,3 % | 2,7 % | 1,0 % |
| mezcla 1000 | 200 m | 7.711 (pierden estimación 9) | 0,8 % | 4,0 % | 1,7 % |
| mezcla 1000 | 500 m | 7.687 (pierden estimación 33) | 1,8 % | 7,0 % | 4,6 % |

**Lectura.** El radio sube a 2 km hasta juntar comparables, así que un pin corrido unos cientos de metros comparte casi toda la muestra. El sector salta de golpe al cruzar un borde: la mediana del cambio es 0 (la mayoría no cruza), pero el que cruza cambia mucho o se queda sin estimación. La mezcla hereda la estabilidad del radio.

## 4 · Efecto en el veredicto (mezcla de 500 m contra el radio de hoy)

avisos evaluados y activos (sin marca de sospechoso): 20.843 · sin radio (siguen con la referencia comunal, no cambian): 1.300 · mismo arriendo: 8.748 · arriendo distinto: 10.795 (cambio mediano 0,1 %, p10 -1,8 %, p90 2,5 %) · cambian de veredicto: 278
| comuna | avisos | arriendo distinto | cambian de veredicto | pasan a Comprar | dejan de ser Comprar |
| --- | --- | --- | --- | --- | --- |
| Santiago | 5.246 | 4.278 | 118 | 62 | 28 |
| Las Condes | 2.388 | 474 | 15 | 5 | 5 |
| Ñuñoa | 2.133 | 877 | 18 | 2 | 4 |
| Estación Central | 1.475 | 1.299 | 25 | 9 | 10 |
| Providencia | 1.248 | 199 | 7 | 5 | 0 |
| San Miguel | 1.147 | 687 | 21 | 9 | 4 |
| Vitacura | 1.121 | 88 | 3 | 3 | 0 |
| La Florida | 1.110 | 652 | 19 | 3 | 3 |
| Independencia | 893 | 687 | 16 | 4 | 5 |
| Macul | 685 | 505 | 4 | 0 | 3 |
| Lo Barnechea | 651 | 73 | 2 | 0 | 1 |
| La Cisterna | 546 | 422 | 5 | 2 | 3 |
| Quinta Normal | 395 | 279 | 10 | 6 | 1 |
| Recoleta | 321 | 89 | 2 | 1 | 0 |
| Maipú | 201 | 1 | 0 | 0 | 0 |
| San Joaquín | 198 | 126 | 10 | 8 | 1 |
| Huechuraba | 180 | 0 | 0 | 0 | 0 |
| La Reina | 121 | 10 | 1 | 0 | 0 |
| Pudahuel | 97 | 0 | 0 | 0 | 0 |
| San Bernardo | 88 | 0 | 0 | 0 | 0 |
| Puente Alto | 84 | 0 | 0 | 0 | 0 |
| Peñalolén | 76 | 3 | 0 | 0 | 0 |
| Quilicura | 70 | 12 | 0 | 0 | 0 |
| Cerrillos | 60 | 22 | 0 | 0 | 0 |
| El Bosque | 52 | 0 | 0 | 0 | 0 |

**Lectura.** Los 278 cambios están en el borde del veredicto: un arriendo que se mueve 1 % o 2 % los cruza. En Santiago pasan a Comprar 62 y dejan de serlo 28. No es una mejora de precisión que se pueda verificar aviso por aviso: el error medido en el punto 2 es casi el mismo.

## 5 · Bordes: error a menos de 100 m de un límite de sector contra el resto
| método | grupo | n | error absoluto mediano | p90 | sesgo |
| --- | --- | --- | --- | --- | --- |
| sector 500 | a menos de 100 m del borde | 3.753 | 8,1 % | 25,5 % | 0,0 % |
| sector 500 | el resto | 2.056 | 8,0 % | 25,2 % | -0,3 % |
| mezcla 500 | a menos de 100 m del borde | 5.017 | 8,4 % | 25,5 % | 0,1 % |
| mezcla 500 | el resto | 2.684 | 8,6 % | 26,0 % | -0,2 % |
| sector 1000 | a menos de 100 m del borde | 2.483 | 8,6 % | 27,4 % | 0,0 % |
| sector 1000 | el resto | 4.481 | 8,2 % | 25,1 % | 0,0 % |
| mezcla 1000 | a menos de 100 m del borde | 2.798 | 8,8 % | 26,5 % | 0,1 % |
| mezcla 1000 | el resto | 4.922 | 8,2 % | 25,4 % | 0,1 % |

**Lectura.** Con hexágonos de 500 m, el 64 % de los arriendos está a menos de 100 m de un borde (la geometría: con 250 m de apotema, casi todo está cerca del borde), y erra lo mismo que el resto. Con 1 km, los del borde erran 0,4 punto más (8,6 % contra 8,2 %, p90 27,4 % contra 25,1 %).
