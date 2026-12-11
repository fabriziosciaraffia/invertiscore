# El motor, tema 1: avisos mal publicados — FASE 0 (diagnóstico)

> 11-dic-2026 · solo lectura (SELECT sobre Supabase `mxcdyfslbgbipdistmhq` y lectura del código). Sin gasto de API, sin
> leer fichas, sin tocar la evaluación de la noche ni `scraped_properties`. Todo el SQL está en el Anexo A.

## Resumen en cinco líneas

1. **El motor solo castiga el precio alto, nunca el bajo.** Un precio/m² muy por debajo de su zona entra como «plusvalía
   inmediata» positiva y ayuda a llegar a Comprar (gate 3 de `evalVeredicto`). Ninguna defensa compara el precio con la
   zona: el único filtro de precio es absoluto (UF 20–300 por m², igual para Puente Alto y Vitacura).
2. **Tamaño (lo que el mapa muestra hoy, pie 20 % y 30 años):** de 4.324 Comprar usados, **71** tienen un precio/m² bajo
   0,6× el de los deptos vendidos en su radio, **87** bajo 0,6× la mediana de su tipología en la comuna, y **1.400**
   (un tercio) están bajo el p10 de su comuna. Los precios absurdamente altos **nunca** llegan a Comprar (0 de 967 sobre
   el p95).
3. **Causas (muestra de 30):** 9 errores de publicación (5 de comuna o ubicación, 2 de precio, 1 de superficie, 1 con
   indicio de arrendatario), 16 baratos de verdad y 5 que no se pueden decidir sin leer la ficha.
4. **La referencia correcta es el radio, no la comuna.** Contra la mediana de la comuna, la mitad de lo marcado es barato
   de verdad (blocks y barrios baratos dentro de comunas caras). Contra el radio (la cifra que el motor ya calcula en
   `venta.precioM2UF`), de 16 marcados revisados, **9 son errores y 0 son baratos confirmados** (7 indeterminados).
5. **Recomendación:** regla 1 (precio/m² < 0,6× el radio, con 10 o más comparables) y que el aviso marcado salga del
   mapa como Comprar pero se muestre **sin veredicto y con un aviso** («Por verificar»), no que desaparezca.

---

## 0. El caso que lo motiva: `0cc10e31-c1ae-4b34-bd69-3fd284c5c216`

| Campo | Valor |
|---|---|
| Comuna declarada | Providencia |
| Título | «Departamento, Santiago Centro en calle Fray Camilo Henríquez» |
| Coordenadas | −33,43223 / −70,60951: **caen dentro de Providencia** (a ~140 m de su centro) |
| Precio | $68.000.000 → UF 1.641 · 50 m² · 1D 1B → **UF 32,8/m²** |
| Mediana de su tipología en Providencia | UF 96,2 (p25 UF 84,4, n = 123) → el aviso está a **0,34×** |
| Ventas usadas en su radio (750 m, n = 25) | UF 107,5/m² → el aviso está a **0,31×** |
| Arriendo | $738.000 (21 arriendos a 1 km, todos de Providencia) · no marcado como sospechoso |
| Veredicto | COMPRAR (score 89), flujo +$398.536; «valor del medio» UF 4.414 |

Lo que pasó, paso a paso:

- **La comuna y la coordenada vienen juntas del listado, y las dos dicen Providencia.** Por eso ninguna regla de
  coordenadas lo caza: la única pista de que es Santiago Centro está en el título.
- **El arriendo sale de arriendos de Providencia** porque la búsqueda por radio filtra por la comuna declarada
  (`properties_within_radius` … `and (prop_comuna is null or sp.comuna = prop_comuna)`). La marca de arriendo
  sospechoso compara contra la zona de esa misma comuna y ese mismo punto, así que tampoco salta.
- **El motor sí compara el precio con la zona** (`buildPrecioVsComuna`, `analysis.ts:582`), pero solo actúa sobre el
  sobreprecio (`sobreprecioComunalConFlujo`, > 10 % sobre la mediana con flujo negativo). El 66 % bajo la mediana se lee
  como plusvalía inmediata a favor (`plusvaliaInmediataFrancoPct`, `analysis.ts:636`), y el gate 3 fuerza COMPRAR cuando
  el flujo es positivo, el cap rate neto ≥ 4 % y esa plusvalía ≥ 0 (`analysis.ts:1656`).

Con el precio que tendría en Santiago Centro (mediana 1D ~UF 50/m²) seguiría siendo barato (0,65×): es posible que el
precio también esté mal, pero no se puede saber sin la ficha.

---

## 1. Tamaño

Universo: `avisos_evaluados` usados con veredicto. **«En el mapa»** = lo que filtra `explorar_mapa`: con arriendo, sin
arriendo sospechoso, no despublicado, activo y visto en los últimos 7 días. Comprar = `veredicto_20` (pie 20 %, 30 años,
el que pinta el mapa por defecto). La obra nueva queda fuera (1.404 evaluados, 21 Comprar).

### 1a. Precios muy bajos

| Corte | Referencia | Avisos en el mapa | De ellos Comprar | % de los 4.324 Comprar |
|---|---|---:|---:|---:|
| bajo el p10 de la comuna | todos los usados evaluados de la comuna | 1.818 | **1.400** | 32 % |
| bajo el p5 de la comuna | ídem | 899 | **758** | 18 % |
| bajo 0,5× la mediana de la comuna | ídem | 104 | **100** | 2,3 % |
| bajo 0,7× la mediana de su tipología | `mediana_comuna.mediana` (comuna, condición, dormitorios, tamaño; 90 días) | 317 | **308** | 7,1 % |
| bajo 0,6× la mediana de su tipología | ídem | 88 | **87** | 2,0 % |
| bajo 0,5× la mediana de su tipología | ídem | 25 | **25** | 0,6 % |
| bajo 0,7× el radio (n ≥ 10) | `venta.precioM2UF`: ventas usadas a 500–2.000 m, misma comuna y dormitorios | 272 | **248** | 5,7 % |
| bajo 0,6× el radio (n ≥ 10) | ídem | 76 | **71** | 1,6 % |
| bajo 0,5× el radio (n ≥ 10) | ídem | 16 | **13** | 0,3 % |

Total en el mapa: 18.851 usados, 4.324 Comprar. Sin contar el filtro del mapa (toda la tabla) las cifras son
parecidas: 4.513 Comprar, 1.519 bajo el p10, 844 bajo el p5, 93 bajo 0,6× la tipología, 88 bajo 0,6× el radio.

Lectura: **casi todo lo muy barato termina en Comprar** (87 de 88 bajo 0,6× la tipología). Es lo esperable, porque el
motor premia el precio bajo. Los cortes por percentil de comuna son inservibles como regla: el p10 de una comuna mezcla
tipologías y barrios, y se lleva un tercio de todos los Comprar.

### 1b. Precios absurdamente altos

| Corte | Avisos en el mapa | De ellos Comprar |
|---|---:|---:|
| sobre el p90 de la comuna | 1.914 | 2 |
| sobre el p95 de la comuna | 967 | 0 |
| sobre 2× la mediana de la comuna | 66 | 0 |
| sobre 2× la mediana de su tipología | 80 | 0 |
| sobre 2× el radio (n ≥ 10) | 96 | 0 |

Ejemplos (todos BUSCAR OTRA): `16bccfa3` Santiago, «Seminuevo, Mall Sport» (Mall Sport está en Las Condes: comuna
equivocada); `216f9639` dúplex de 101 m² en Las Condes a UF 178/m² (superficie que parece útil sin terrazas, o precio con
otra unidad); `8d0c68b8` Santiago, 23 m² con estacionamiento y bodega en el precio; `f669b12a` Puente Alto a 2,8× la
mediana. **El error alto no fabrica Comprar**: deja un BUSCAR OTRA equivocado, que es el error barato. Queda fuera de
la propuesta salvo como marca informativa.

---

## 2. Causas: muestra de 30 extremos bajos

**Cómo se armó:** los 335 usados con veredicto bajo 0,7× la mediana de su tipología, en tres tramos (A: < 0,5×;
B: 0,5–0,6×; C: 0,6–0,7×), 10 por tramo, ordenados por `md5(aviso_id || 'fase0')` (reproducible). Los 30 resultaron
Comprar. **Sin leer fichas**: se clasificó con el título, los datos del aviso, la coordenada contra los polígonos de
comuna, el precio de su radio y el de los otros avisos del mismo punto (a 40 m). Por eso hay una categoría
«indeterminado»: casos que solo la ficha resuelve.

### 2a. Conteos

| Causa | Tramo A (< 0,5×) | Tramo B (0,5–0,6×) | Tramo C (0,6–0,7×) | Total |
|---|---:|---:|---:|---:|
| Comuna o ubicación equivocada | 1 | 3 | 1 | **5** |
| Precio mal escrito (o no es el de la unidad) | 0 | 1 | 1 | **2** |
| Superficie mal escrita (total con terrazas) | 0 | 1 | 0 | **1** |
| No es depto | 0 | 0 | 0 | **0** |
| Remate / con arrendatario (indicio) | 0 | 0 | 1 | **1** |
| Barato de verdad | 5 | 4 | 7 | **16** |
| Indeterminado sin la ficha | 4 | 1 | 0 | **5** |
| **Errores de publicación** | **1** | **5** | **3** | **9** |

Sorpresa: **el tramo más extremo (A) es el que menos errores tiene.** Ahí dominan los blocks y las villas baratas de
comunas con mediana alta (La Florida sur, Villa La Galaxia en Maipú, un sector popular del oriente de Las Condes): la
mediana de la comuna no los representa, el radio sí (sus ventas cercanas cuestan lo mismo).

### 2b. La muestra clasificada

Ratios: precio/m² del aviso dividido por la mediana de su tipología (r_tip), por el radio (r_radio) y por la mediana de
los otros usados a 40 m (r_40m, solo con 5 o más vecinos). «Sosp.» = arriendo sospechoso (esos ya no salen en el mapa).

| Id | Tramo | Comuna | UF | m² | D/B | UF/m² | r_tip | r_radio | r_40m | Título | Clasificación y por qué |
|---|---|---|---:|---:|---|---:|---:|---:|---:|---|---|
| 0cc10e31 | A | Providencia | 1.641 | 50 | 1/1 | 32,8 | 0,34 | 0,31 | — | Departamento, Santiago Centro en calle Fray Camilo Henríquez | **Comuna equivocada**: el título dice Santiago Centro; la coordenada acompaña a la comuna equivocada |
| 14a5111b | A | Ñuñoa | 2.895 | 91 | 3/1 | 31,8 | 0,45 | 0,68 | — | SE VENDE AMPLIO DUPLEX ÑUÑOA 3D1B | Barato de verdad (probable): dúplex en sector de blocks, radio cerca |
| 481907a4 | A | Maipú | 1.141 | 57 | 2/1 | 20,0 | 0,43 | 0,89 | — | VENTA Hermoso departamento, La Galaxia, Maipú | Barato de verdad: villa de blocks, el radio cuesta lo mismo |
| 9bfe6906 | A | Las Condes | 2.532 | 48 | 2/1 | 52,8 | 0,44 | 1,05 | — | VENTA DEPARTAMENTO EN LAS CONDES … | Barato de verdad: sector popular del oriente (−70,53), el radio cuesta lo mismo |
| 4f67b1ab | A | La Florida | 844 | 36 | 2/1 | 23,4 | 0,37 | 0,80 | — | OPORTUNIDAD 2D/1B A BUEN PRECIO, CON TODO A PASOS | Barato de verdad: block en La Florida sur |
| 319ffebf | A | La Florida | 1.945 | 84 | 3/1 | 23,2 | 0,49 | 0,46 | — | Departamento en Avenida La Florida | Indeterminado: 84 m² para un 3D1B a UF 23/m², puede ser superficie o precio |
| cba307cf | A | Santiago | 1.200 | 55 | 2/1 | 21,8 | 0,45 | 0,56 | — | Departamento, General Bulnes 1182 | Indeterminado: a mitad del radio, sin vecinos que lo resuelvan |
| 6d4cbfbe | A | Ñuñoa | 1.930 | 67 | 3/2 | 28,8 | 0,43 | 0,53 | — | Departamento en venta de 3 dorm. en Ñuñoa | Indeterminado: a mitad del radio, título genérico |
| 0c7db008 | A | La Florida | 1.326 | 51 | 2/1 | 26,0 | 0,45 | 0,67 | — | DEPARTAMENTO 2 DORMITORIOS EN LA FLORIDA, SECTOR C | Barato de verdad: block en La Florida sur |
| 8de80632 | A | Maipú | 1.520 | 66 | 2/1 | 23,0 | 0,43 | 0,54 | — | Munizaga & Asociados Vende Departamento en Maipu | Indeterminado: a mitad del radio |
| 002be188 | B | San Miguel | 1.423 | 48 | 2/1 | 29,6 | 0,55 | 0,65 | — | Departamento en venta de 2 dorm. en San Miguel | Barato de verdad (probable): San Miguel sur, edificios antiguos |
| 7b007d18 | B | Santiago | 1.688 | 63 | 2/1 | 26,8 | 0,57 | 0,57 | — | Departamento en venta 2 dorm. en barrio Yungay en Santiago | **Ubicación equivocada**: dice barrio Yungay y la coordenada cae en Cerrillos (−33,488 / −70,720); sin comparables de Santiago ahí, el radio cae a la comuna |
| cd071dd9 | B | Vitacura | 7.091 | 130 | 4/3 | 54,5 | 0,60 | 0,56 | — | Venta Departamento 4d Entre Vitacura Y Huechuraba (Pirámide) | **Comuna equivocada**: la coordenada cae en Huechuraba; el arriendo ($2.174.000) y el radio salen de Vitacura |
| 8ca4fee1 | B | Vitacura | 6.108 | 102 | 3/3 | 59,9 | 0,60 | 0,48 | 0,93 | Departamento en venta de 3 dorm entre Vitacura y Huechuraba | **Comuna equivocada** (mismo edificio que el anterior). Sosp. = sí: ya no sale en el mapa |
| 1dc40e7d | B | Providencia | 4.801 | 99 | 3/2 | 48,5 | 0,58 | 0,92 | — | Departamento en venta de 3 dorm. en Providencia | Barato de verdad: Providencia poniente, el radio cuesta parecido. Sosp. = sí |
| b479d31e | B | Macul | 2.376 | 78 | 3/2 | 30,5 | 0,59 | 0,61 | — | Departamento en venta de 3 dorm. en Macul | Indeterminado |
| 551414b4 | B | Santiago | 1.641 | 60 | 1/1 | 27,3 | 0,59 | 0,59 | 0,52 | Departamento en Santo Domingo | **Precio mal escrito** (o no es la unidad): la mitad de los 16 usados de su punto |
| e287914a | B | Las Condes | 11.502 | 250 | 2/2 | 46,0 | 0,52 | 0,50 | 0,57 | Penthouse de 250 m2 en VENTA, A. Vespucio/Pte. Errázuriz | **Superficie total con terrazas**: 250 m² para un 2D; el arriendo se escala por m² ($3.159.000) |
| c7d22563 | B | Providencia | 3.618 | 78 | 3/2 | 46,4 | 0,59 | 0,80 | 0,99 | Departamento, AVENIDA PROVIDENCIA 1645 | Barato de verdad: su edificio cuesta lo mismo |
| 5dae6c0a | B | Providencia | 5.801 | 115 | 3/2 | 50,4 | 0,59 | 0,96 | — | Encantador depto casco histórico, Plaza Baquedano. | Barato de verdad: el radio cuesta lo mismo. Sosp. = sí |
| 168bfd1f | C | Santiago | 1.351 | 40 | 1/1 | 33,8 | 0,64 | 0,70 | — | Vendo departamento en General Mackenna, a pasos de metro Cal y Canto | Barato de verdad (probable) |
| 18e03612 | C | Independencia | 965 | 30 | 1/1 | 32,2 | 0,66 | 0,74 | 0,81 | VENDO DPTO 1D/1B METRO HOSPITALES | Barato de verdad: dentro del rango de su torre |
| 40150c14 | C | Macul | 2.292 | 67 | 3/1 | 34,2 | 0,66 | 0,64 | — | Venta departamento 3 dormitorios funcional gran conectividad | Barato de verdad (probable) |
| ec30ed74 | C | Maipú | 2.335 | 80 | 3/2 | 29,2 | 0,69 | 0,69 | — | Departamento, Nueva O'Higgins 150 | Barato de verdad (probable) |
| b0f0c120 | C | Providencia | 6.040 | 100 | 2/3 | 60,4 | 0,68 | 0,70 | 0,48 | Claro de Combe / Providencia | **Precio mal escrito** (probable): la mitad de los 10 usados de su punto |
| 9cd06535 | C | Vitacura | 6.777 | 102 | 3/3 | 66,4 | 0,66 | 0,54 | 1,08 | Depto en Venta 3 Dorm y Jardin entre Vitacura y Huechuraba | **Comuna equivocada** (mismo edificio de la Pirámide). Sosp. = sí |
| c843092b | C | Independencia | 1.100 | 39 | 2/1 | 28,2 | 0,64 | 0,72 | 0,71 | ATENCION INVERSIONISTAS DEPARTAMENTO EN VENTA INDE | **Con arrendatario** (indicio): «inversionistas», 9 avisos con el mismo título, 0,71× su torre |
| d641a09d | C | Estación Central | 1.650 | 60 | 2/1 | 27,5 | 0,64 | 0,62 | — | Dept. 2D+1B/Metro Pajarito | Barato de verdad (probable): blocks de Las Rejas |
| 11fbf409 | C | Santiago | 1.400 | 40 | 2/1 | 35,0 | 0,69 | 0,82 | 0,81 | Departamento en venta de 2 dorm. en Santiago | Barato de verdad: dentro del rango de su torre |
| f2d7be6f | C | Vitacura | 12.002 | 200 | 4/4 | 60,0 | 0,67 | 0,78 | 0,90 | Departamento en venta de 4 dorm./3 B/ E/ B en Vitacura | Barato de verdad: depto grande, su edificio cuesta parecido. Sosp. = sí |

### 2c. Validación de la regla por radio, fuera de la muestra

Para no medir la regla del radio solo sobre la cola de la tipología, se tomaron además 12 Comprar marcados por radio o
por edificio que **no** están bajo 0,7× la tipología (orden `md5(aviso_id || 'val')`, de 42).

- **Los 5 marcados por el radio (< 0,6×):** `6bcfa5a5` Vitacura, 231 m² «con gran terraza propia» (superficie total →
  error); `b22dd457` Vitacura, dúplex de 250 m² 2D (superficie total, probable error); `64474a3e` Las Condes, 377 m² 5D
  (indeterminado; arriendo sospechoso); `201acbe2` Maipú, Isabel Riquelme (indeterminado: el radio, UF 64,5, está muy
  sobre la comuna); `63bc47dc` Estación Central, 83 m² 3D a UF 23,3 (indeterminado).
- **Los 7 marcados solo por el edificio (< 0,6× los usados a 40 m):** los 7 están entre 0,65× y 0,92× su radio y tienen
  aspecto de baratos de verdad (`f3ce8ace` «1er piso, remodelado», `718315d9` estudio de 32 m², etc.). **La regla por
  edificio a 40 m da 7 de 7 falsos**: en las torres de Santiago, 40 m alcanzan a otras torres más caras. Se descarta.

### 2d. Lo que dice la muestra, en una tabla

Sobre los 16 avisos con precio/m² < 0,6× el radio (11 de la muestra + 5 de la validación):

| Clase | n |
|---|---:|
| Error de publicación: 5 de comuna o ubicación (con el caso de origen), 1 de precio, 3 de superficie total con terrazas (1 probable) | **9** |
| Barato de verdad confirmado | **0** |
| Indeterminado | **7** |

Sobre los 10 avisos bajo 0,6× la tipología pero **sobre** 0,6× el radio: 9 baratos de verdad, 1 indeterminado, 0
errores. **La mediana de la comuna solo agrega falsos.**

---

## 3. Comuna

### 3a. Cómo se asigna hoy

- **La comuna y la coordenada vienen del listado** (la URL y la fila del GetProps), las dos del mismo aviso. No hay
  geocodificación desde el 04-sep-2026 y nada recalcula la comuna desde la coordenada.
- **El arriendo** (comparables por radio, `getSugerencias` → `properties_within_radius`) busca alrededor de la
  coordenada **y exige la comuna declarada**. Un aviso con comuna equivocada se compara con los arriendos de la comuna
  equivocada que estén cerca de su punto; si su punto está en la comuna real, no encuentra nada cerca y el radio crece
  hasta 2 km o cae a la referencia comunal.
- **La venta del radio** (`venta.precioM2UF`) se arma igual: coordenada + comuna declarada + dormitorios.
- **La comparación de precio del motor** (`precioVsComuna`) usa la mediana de la **comuna declarada** por tipología y
  tamaño (`getComunaMedianaVentaUF`), sin coordenada.
- **La marca de arriendo sospechoso** (`zona-marca.ts`) usa la misma coordenada y la misma comuna declarada en todos sus
  pasos: no puede ver un error de comuna.

### 3b. Coordenadas fuera de la comuna declarada

Medido con los límites comunales de la capa del mapa (`public/explorar/capa-comunas.v1.json`, OpenStreetMap, 25
comunas), simplificados a ~80 m (por eso el borde de 300 m se separa). Usados con veredicto y coordenada (19.607):

| Estado | Avisos | Comprar | Bajo 0,7× tipología | Bajo 0,6× tipología |
|---|---:|---:|---:|---:|
| Comuna declarada sin polígono (fuera de las 25) | 104 | 41 | 6 | 2 |
| Dentro de la comuna declarada | 19.037 | 4.369 | 310 | 87 |
| Fuera, a ≤ 300 m (borde, ruido de la simplificación) | 282 | 55 | 10 | 1 |
| Fuera, 300 m – 1 km | 54 | 19 | 4 | 2 |
| Fuera, a más de 1 km | 130 | 29 | 5 | 2 |

Pares más frecuentes (fuera a más de 300 m): declarado Santiago y el punto en Estación Central (29), Ñuñoa (12), fuera
de las 25 (11), Independencia (9); Providencia → Ñuñoa (8); Vitacura → Huechuraba (4, los cuatro Comprar, a 0,61× la
tipología: el edificio de la Pirámide). Los declarados Santiago con el punto en Vitacura, Providencia o Las Condes
cuestan 1,8× a 2,8× la mediana de Santiago: ahí el punto parece correcto y la comuna, no.

Además hay cinco avisos evaluados con comunas que no son de Gran Santiago (Concepción, Valparaíso, Yungay, Santa María,
Florida), ninguno Comprar.

**Conclusión: la coordenada fuera de comuna es rara (184 avisos a más de 300 m, 0,9 %) y casi nunca coincide con el
precio raro** (9 de los 335 baratos). El caso de origen ni siquiera sale: su punto acompaña a la comuna equivocada. Como
regla sola, sirve poco; como corrección de los comparables (usar la comuna del polígono), sí arregla casos como el de la
Pirámide.

### 3c. El título que nombra otra comuna

217 usados tienen en el título el nombre de otra comuna y no el de la suya; 47 son Comprar en el mapa, y solo 3 de esos
están bajo 0,7× la tipología. La mayoría son falsos: «Barrio Yungay» (Santiago), «Metro Padre Hurtado» (Estación
Central), «Avenida Santa María» (Recoleta). Sirve como pista dentro de una revisión, no como regla.

---

## 4. Defensas que ya existen y qué dejan pasar

| Dónde | Qué hace | Qué deja pasar |
|---|---|---|
| `src/lib/avisos/depurar.ts` › `avisosEvaluables` | Exige precio, m² entre 15 y 400, dormitorios, baños, coordenada y comuna; saca duplicados exactos y las unidades que la ficha nueva no lista | Todo aviso completo; no mira coherencia entre campos |
| `src/lib/avisos/plausible.ts` › `ventaPlausible` | UF 700–60.000 y **UF 20–300 por m²**, la misma regla para las páginas de comuna | Cualquier precio dentro del rango absoluto: UF 32,8/m² en Providencia pasa igual que en Puente Alto |
| `depurar.ts` › `sinDespublicados` | Saca lo que la guía o el carril leyeron despublicado | Solo cubre lo que alguien leyó |
| Cron `evaluar-avisos` (`route.ts:95`) | Solo `type = venta`, activos, vistos en la ventana | No filtra por título (remate, arrendatario, oficina) |
| `evaluar-aviso.ts` › `arriendoSospechoso` + `zona-marca.ts` | Marca el arriendo/m² sobre 1,25× la zona (cascada de referencias); el mapa y las funciones de candidatos **excluyen** lo marcado (`explorar_mapa`, `explorar_pines`, `deptos_*`, `semanal_*`, `guia_*`, `inmediato_*`, `asesoria_candidatos`) | Mira el arriendo, no el precio. Usa la misma comuna y el mismo punto que el arriendo: no ve errores de comuna. Sacó 189 Comprar, entre ellos 3 de la muestra (dos de la Pirámide) |
| Motor, `analysis.ts` › `buildPrecioVsComuna` + `sobreprecioComunalConFlujo` (gate 1) | Compara precio/m² con la mediana comunal; frena el **sobreprecio** (> 10 % con flujo negativo) | **El bajo precio no tiene freno**: se cuenta como plusvalía inmediata a favor, y el gate 3 sube a COMPRAR con plusvalía ≥ 0 |
| Motor, `sobreprecio-venta.ts` | Descuenta el sobreprecio al vender | Simétrico ausente: el «subprecio» se asume ganancia real |
| `src/lib/activo/regla-activo.ts` (`nivel_activo`) | Reclasifica con el valor del medio | Toma el precio por bueno; con un precio mal escrito, el valor del medio (UF 4.414 en el caso) agranda la oportunidad |
| `scraped_properties` | Sin filtros de coherencia: la comuna, la coordenada, el precio y la superficie llegan como vienen | Todo |

En suma: **ninguna defensa compara el precio de un aviso con el de su zona por abajo**, y ninguna mira si la comuna
calza con el punto o con el título.

---

## 5. Efecto de cada corte

Sobre los 4.324 Comprar usados del mapa. Las proporciones de cada tramo salen de la muestra (10 por tramo) y de la
validación; son **órdenes de magnitud**, con intervalos anchos (con n = 10, un 50 % observado es compatible con 20–80 %).

| Corte | Comprar que salen | Errores estimados | Buenos perdidos (barato de verdad) | Indeterminados |
|---|---:|---:|---:|---:|
| p10 de la comuna | 1.400 | no medible: el 78 % está fuera del tramo muestreado | la gran mayoría | — |
| p5 de la comuna | 758 | ídem | la mayoría | — |
| 0,5× mediana de la comuna | 100 | ~10–30 | ~50 | ~25 |
| 0,7× tipología | 308 | ~100 (33 %) | ~190 (62 %) | ~17 |
| 0,6× tipología | 87 | ~33 (38 %) | ~37 (43 %) | ~17 |
| 0,5× tipología | 25 | ~3 (10 %) | ~12 (50 %) | ~10 |
| **0,7× radio (n ≥ 10)** | 248 | ~60 (24 %) | ~140 (56 %) | ~50 |
| **0,6× radio (n ≥ 10)** | **71** | **~40 (56 %)** | **0 observados** (techo: los ~31 indeterminados) | ~31 |
| 0,5× radio (n ≥ 10) | 13 | ~6 | 0 observados | ~6 |

Cómo se leen: con el radio a 0,6×, de 16 marcados revisados ninguno resultó barato de verdad; con la tipología a 0,6×,
casi la mitad sí. Bajar el radio a 0,7× suma unos 20 errores más a cambio de ~140 buenos perdidos: no conviene.

Lo que **ningún corte por precio caza**: errores con el precio cerca de lo normal (`b0f0c120` a 0,70× el radio,
`c843092b` a 0,72×) y los 71 Comprar del mapa sin 10 comparables de venta en su radio (de ellos, 5 están bajo 0,6× la
tipología).

---

## 6. Propuesta

### Regla 1 — la más simple: precio contra el radio

**Sospechoso si el precio/m² es menor que 0,6× el de las ventas usadas de su radio, con 10 o más comparables**
(`venta.precioM2UF` y `venta.n`, que la evaluación ya guarda: no hay que leer nada nuevo).

- **Arregla:** el caso de origen (0,31×), la Pirámide (0,48–0,56×), el barrio Yungay ubicado en Cerrillos (0,57×), el
  precio de Santo Domingo (0,59×), los penthouse y dúplex con la superficie total (0,50–0,57×). 71 Comprar del mapa.
- **Rompe:** posiblemente algún barato de verdad entre los ~31 indeterminados (remates, urgencias, unidades en primer
  piso o muy deterioradas). No toca a los baratos de barrios baratos: su radio es igual de barato.
- **No ve:** los avisos sin radio suficiente y los errores moderados (0,6–0,75×).

### Regla 2 — la regla 1, más la ubicación corregida

Además de la regla 1:

1. **La comuna sale del polígono cuando el punto cae a más de 300 m fuera de la declarada** (184 avisos), y con esa
   comuna se buscan los comparables. Para el resto, igual que hoy.
2. **Sin radio suficiente** (n < 10): sospechoso si está bajo 0,5× la mediana de su tipología (cubre el hueco de la
   regla 1 con un corte más duro, para no repetir el error de la comuna).
3. **Superficie grande**: con 150 m² o más y precio bajo 0,7× el radio, sospechoso (la superficie total con terrazas
   infla el arriendo, que se escala por m²).

- **Arregla además:** la Pirámide queda comparada con Huechuraba (precio y arriendo correctos, sin marcarla); los avisos
  sin radio quedan con algún piso; los dúplex y penthouse con terrazas.
- **Rompe:** cambia el arriendo y la venta de ~184 avisos (re-evaluación); la capa tiene 25 comunas: San Bernardo,
  Colina, El Bosque y las demás quedan sin la corrección. La capa simplificada tiene ~80 m de error en el borde.

### Regla 3 — la más completa: una ficha de sospecha

Un puntaje con varias señales, guardado en la fila (`avisos_evaluados`), cada una con su motivo:
precio contra el radio; precio contra el mismo edificio (con un edificio bien identificado, no a 40 m: misma dirección o
mismos pisos, cosa que hoy no existe); comuna contra polígono; título que nombra otra comuna; superficie grande o
palabras de superficie total («terraza», «penthouse», «dúplex»); palabras de arrendatario o remate («inversionistas»,
«con arrendatario», «remate», «derechos»). Dos señales o una fuerte = sospechoso. Y para los sospechosos que lo valgan
(los de mayor puntaje), **leer la ficha** por el carril que Fabrizio autorice, para confirmar precio, superficie y
comuna.

- **Arregla además:** errores moderados con señales de texto, y da el motivo para mostrarlo.
- **Rompe:** es la más cara de construir y de vigilar; las señales de texto tienen muchos falsos (el título con otra
  comuna acierta 3 de 47); la lectura de fichas gasta un cupo que hoy está reservado.

### Qué hacer con un aviso sospechoso

| Opción | A favor | En contra |
|---|---|---|
| Sacarlo del mapa (como hoy con el arriendo sospechoso) | Simple; ya hay precedente | Un barato de verdad desaparece sin explicación; la persona que lo vio ayer no lo encuentra |
| **Mostrarlo sin veredicto, con un aviso** («Por verificar: el precio por m² es 52 % menor que el de los deptos en venta cerca; puede estar mal publicado») | Honesto: Franco no afirma lo que no sabe; no se pierde el barato real; no infla los «que convienen» | Un estado más en el mapa y en el informe; hay que escribir el texto por motivo |
| Mostrarlo como Comprar con un aviso | No cambia nada del mapa | Sigue sumando a «los que convienen» y se ve como recomendación |

**Recomendación: regla 1 ahora, y mostrar el sospechoso sin veredicto y con el aviso.** Es coherente con la posición de
Franco (la honestidad antes que la transacción): un Comprar sobre un dato que contradice a su propio vecindario no es un
Comprar. La regla 2 queda como segundo paso, porque cambia la evaluación de avisos que hoy están bien.

---

## 7. Decisiones que necesita Fabrizio

1. **La referencia de la regla: el radio (recomendado) o la mediana de la comuna.** La comuna marca baratos de verdad
   casi la mitad de las veces.
2. **El corte: 0,6× (recomendado), 0,5× (13 Comprar, más seguro, caza menos) o 0,7× (pierde ~140 buenos).**
3. **Qué hace Franco con un sospechoso: sacarlo, mostrarlo sin veredicto con un aviso (recomendado), o dejarlo Comprar
   con un aviso.** Y si aplica también a Ajustar (hoy casi todo lo muy barato es Comprar).
4. **Si se corrige la comuna con los polígonos** (regla 2.1), y si la capa se amplía más allá de las 25 comunas.
5. **Si los comparables por radio siguen exigiendo la comuna declarada.** Es la causa de que un error de comuna
   contamine el arriendo; quitarla cambia todos los informes, no solo los avisos (decisión de motor aparte).
6. **Si se pueden leer fichas para confirmar sospechosos**, y por cuál carril (relleno por Decodo, el carril de
   Invierte con Franco o ninguno). Esta fase no leyó ninguna.
7. **Los precios altos:** dejarlos como están (nunca dan Comprar) o marcarlos también.
8. **La superficie total con terrazas** en deptos grandes: si va dentro de la regla o como regla propia.

---

## Anexo A — SQL usado (completo, en el orden en que se corrió)

Todas son SELECT sobre producción. El precio/m² del aviso es `avisos_evaluados.precio_uf / scraped_properties.superficie_m2`
(la tabla evaluada no guarda los m²).

### A1. Columnas de las dos tablas

```sql
select table_name, column_name, data_type from information_schema.columns
where table_schema='public' and table_name in ('avisos_evaluados','scraped_properties')
order by table_name, ordinal_position;
```

### A2. El caso de origen

```sql
select e.aviso_id, e.comuna, e.condicion, e.precio_uf, e.venta, e.arriendo, e.mediana_comuna, e.veredicto_20, e.flujo_20,
  e.veredicto_30, e.score_20, e.valor_medio_uf, e.nivel_activo, s.titulo, s.direccion, s.lat, s.lng, s.superficie_m2,
  s.precio, s.moneda, s.type, s.publicador_tipo, s.dormitorios, s.is_active
from avisos_evaluados e join scraped_properties s on s.id=e.aviso_id
where e.aviso_id::text like '0cc10e31%';
```

### A3. Universo por condición

```sql
select condicion, count(*) n, count(*) filter (where veredicto_20='COMPRAR') comprar20,
  count(*) filter (where nivel_activo='Comprar') activo_comprar, count(*) filter (where veredicto_20 is null) sin_ver,
  min(evaluado_at)::date, max(evaluado_at)::date
from avisos_evaluados group by 1;
```

### A4. Cortes por percentil de comuna (toda la tabla)

```sql
with b as (
  select e.aviso_id, e.comuna, e.veredicto_20, e.nivel_activo, e.precio_uf / s.superficie_m2 as ufm2
  from avisos_evaluados e join scraped_properties s on s.id = e.aviso_id
  where e.condicion = 'usado' and s.superficie_m2 > 0
), c as (
  select comuna, count(*) n,
    percentile_cont(0.05) within group (order by ufm2) p5,
    percentile_cont(0.10) within group (order by ufm2) p10,
    percentile_cont(0.50) within group (order by ufm2) p50,
    percentile_cont(0.90) within group (order by ufm2) p90,
    percentile_cont(0.95) within group (order by ufm2) p95
  from b group by comuna
), x as (select b.*, c.n nc, c.p5, c.p10, c.p50, c.p90, c.p95 from b join c using (comuna))
select corte, count(*) avisos, count(*) filter (where veredicto_20='COMPRAR') comprar20,
       count(*) filter (where nivel_activo='Comprar') activo_comprar
from (
  select 'bajo p10' corte, * from x where ufm2 < p10
  union all select 'bajo p5', * from x where ufm2 < p5
  union all select 'bajo 0,5×mediana', * from x where ufm2 < 0.5*p50
  union all select 'bajo 0,6×mediana', * from x where ufm2 < 0.6*p50
  union all select 'sobre p90', * from x where ufm2 > p90
  union all select 'sobre p95', * from x where ufm2 > p95
  union all select 'sobre 2×mediana', * from x where ufm2 > 2*p50
  union all select 'sobre 1,5×mediana', * from x where ufm2 > 1.5*p50
  union all select 'TOTAL usados', * from x
) t group by corte order by corte;
```

### A5. Cortes por tipología y por radio (toda la tabla)

```sql
with b as (
  select e.aviso_id, e.veredicto_20, e.precio_uf / s.superficie_m2 ufm2,
    (e.mediana_comuna->>'mediana')::numeric med, (e.mediana_comuna->>'p25')::numeric p25,
    (e.venta->>'precioM2UF')::numeric radio, (e.venta->>'n')::int radio_n,
    s.is_active, s.scraped_at > now() - interval '7 days' visto7
  from avisos_evaluados e join scraped_properties s on s.id = e.aviso_id
  where e.condicion='usado' and s.superficie_m2 > 0 and e.veredicto_20 is not null
)
select 'vivos (activo y visto 7 d)' grupo, count(*) n, count(*) filter (where veredicto_20='COMPRAR') comprar from b where is_active and visto7
union all select 'con mediana tipología', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where med>0
union all select 'bajo 0,5× mediana tipología', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where ufm2 < 0.5*med
union all select 'bajo 0,6× mediana tipología', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where ufm2 < 0.6*med
union all select 'bajo 0,7× mediana tipología', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where ufm2 < 0.7*med
union all select 'bajo 0,6× p25 tipología', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where ufm2 < 0.6*p25
union all select 'bajo 0,5× radio (n≥10)', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where radio_n>=10 and ufm2 < 0.5*radio
union all select 'bajo 0,6× radio (n≥10)', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where radio_n>=10 and ufm2 < 0.6*radio
union all select 'bajo 0,7× radio (n≥10)', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where radio_n>=10 and ufm2 < 0.7*radio
union all select 'bajo 0,6× tipología Y radio', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where ufm2 < 0.6*med and radio_n>=10 and ufm2 < 0.6*radio
union all select 'sobre 2× radio (n≥10)', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where radio_n>=10 and ufm2 > 2*radio
union all select 'sobre 2× mediana tipología', count(*), count(*) filter (where veredicto_20='COMPRAR') from b where ufm2 > 2*med;
```

### A6. Tablas con geometría o comunas (no hay polígonos en la base)

```sql
select table_name, column_name, udt_name from information_schema.columns
where table_schema='public' and (udt_name in ('geometry','geography') or table_name ilike '%comuna%') order by 1;
```

### A7. Usados por comuna declarada

```sql
select comuna, count(*) n, count(*) filter (where veredicto_20='COMPRAR') comprar
from avisos_evaluados where condicion='usado' group by 1 order by 2 desc;
```

### A8. Coordenada contra comuna declarada

Los polígonos salen de `public/explorar/capa-comunas.v1.json` con este script (Node), que los simplifica con
Douglas-Peucker a 0,0008° (~80 m) y los deja en WKT a 3 decimales:

```js
// node poligonos.js <ruta a capa-comunas.v1.json> 0.0008 > poligonos.sql
const j = require(process.argv[2]);
const tol = Number(process.argv[3] || 0.0008);
function dp(pts, t) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let iMax = 0, dMax = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-12;
    const d = Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / L;
    if (d > dMax) { dMax = d; iMax = i; }
  }
  if (dMax <= t) return [a, b];
  return [...dp(pts.slice(0, iMax + 1), t).slice(0, -1), ...dp(pts.slice(iMax), t)];
}
const rows = j.comunas.map(c => {
  const r = c.a[0]; let pts = [];
  for (let i = 0; i < r.length; i += 2) pts.push([+r[i + 1], +r[i]]);
  const mid = Math.floor(pts.length / 2);
  pts = [...dp(pts.slice(0, mid + 1), tol).slice(0, -1), ...dp(pts.slice(mid), tol)];
  const s = pts.map(p => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`).filter((p, i, a) => i === 0 || p !== a[i - 1]);
  if (s[0] !== s[s.length - 1]) s.push(s[0]);
  return `('${c.n}','POLYGON((${s.join(',')}))')`;
});
process.stdout.write(rows.join(',\n'));
```

La consulta, con los polígonos tal como se corrieron:

```sql
with pol(comuna, wkt) as (values
('Santiago','POLYGON((-70.665 -33.476,-70.672 -33.476,-70.672 -33.478,-70.681 -33.478,-70.681 -33.477,-70.672 -33.476,-70.673 -33.475,-70.673 -33.471,-70.680 -33.471,-70.678 -33.451,-70.679 -33.451,-70.680 -33.444,-70.692 -33.444,-70.692 -33.439,-70.684 -33.439,-70.684 -33.437,-70.681 -33.436,-70.682 -33.439,-70.680 -33.438,-70.680 -33.428,-70.677 -33.427,-70.672 -33.428,-70.671 -33.426,-70.635 -33.436,-70.625 -33.469,-70.626 -33.471,-70.640 -33.476,-70.665 -33.476))'),
('Providencia','POLYGON((-70.635 -33.437,-70.636 -33.431,-70.630 -33.420,-70.614 -33.409,-70.605 -33.409,-70.608 -33.416,-70.601 -33.418,-70.582 -33.434,-70.593 -33.448,-70.599 -33.445,-70.632 -33.450,-70.635 -33.437))'),
('Las Condes','POLYGON((-70.518 -33.373,-70.527 -33.377,-70.536 -33.385,-70.586 -33.404,-70.605 -33.409,-70.608 -33.416,-70.601 -33.418,-70.584 -33.432,-70.539 -33.429,-70.538 -33.433,-70.523 -33.431,-70.517 -33.434,-70.508 -33.436,-70.503 -33.438,-70.495 -33.447,-70.496 -33.451,-70.489 -33.456,-70.486 -33.463,-70.478 -33.469,-70.473 -33.474,-70.461 -33.476,-70.451 -33.482,-70.445 -33.485,-70.438 -33.485,-70.434 -33.481,-70.432 -33.473,-70.433 -33.472,-70.435 -33.469,-70.433 -33.464,-70.430 -33.464,-70.428 -33.459,-70.428 -33.449,-70.432 -33.444,-70.430 -33.439,-70.433 -33.432,-70.433 -33.429,-70.435 -33.426,-70.445 -33.424,-70.452 -33.418,-70.453 -33.410,-70.452 -33.402,-70.454 -33.397,-70.463 -33.395,-70.476 -33.394,-70.477 -33.391,-70.479 -33.388,-70.479 -33.384,-70.482 -33.380,-70.483 -33.377,-70.480 -33.372,-70.477 -33.370,-70.477 -33.364,-70.493 -33.365,-70.496 -33.367,-70.518 -33.373))'),
('Vitacura','POLYGON((-70.614 -33.409,-70.605 -33.409,-70.586 -33.404,-70.536 -33.385,-70.527 -33.377,-70.518 -33.373,-70.520 -33.369,-70.530 -33.371,-70.541 -33.370,-70.549 -33.364,-70.549 -33.361,-70.564 -33.357,-70.567 -33.355,-70.571 -33.356,-70.577 -33.352,-70.582 -33.351,-70.587 -33.354,-70.592 -33.355,-70.601 -33.363,-70.597 -33.365,-70.597 -33.371,-70.600 -33.376,-70.600 -33.379,-70.603 -33.382,-70.601 -33.389,-70.607 -33.395,-70.610 -33.405,-70.614 -33.409))'),
('Lo Barnechea','POLYGON((-70.518 -33.373,-70.520 -33.369,-70.530 -33.371,-70.541 -33.370,-70.549 -33.364,-70.549 -33.361,-70.564 -33.357,-70.567 -33.355,-70.571 -33.356,-70.577 -33.352,-70.582 -33.351,-70.588 -33.346,-70.591 -33.339,-70.595 -33.338,-70.594 -33.332,-70.599 -33.323,-70.600 -33.317,-70.604 -33.310,-70.601 -33.307,-70.596 -33.307,-70.591 -33.303,-70.592 -33.299,-70.582 -33.293,-70.580 -33.290,-70.574 -33.285,-70.570 -33.278,-70.570 -33.272,-70.573 -33.270,-70.573 -33.267,-70.567 -33.257,-70.561 -33.252,-70.562 -33.248,-70.558 -33.242,-70.546 -33.241,-70.543 -33.239,-70.536 -33.240,-70.524 -33.239,-70.516 -33.231,-70.512 -33.220,-70.507 -33.219,-70.502 -33.220,-70.495 -33.218,-70.484 -33.218,-70.474 -33.219,-70.472 -33.218,-70.470 -33.208,-70.465 -33.204,-70.468 -33.201,-70.467 -33.195,-70.459 -33.189,-70.462 -33.177,-70.455 -33.172,-70.455 -33.169,-70.453 -33.164,-70.445 -33.160,-70.444 -33.154,-70.441 -33.149,-70.441 -33.147,-70.436 -33.144,-70.433 -33.137,-70.431 -33.136,-70.427 -33.129,-70.422 -33.128,-70.416 -33.123,-70.403 -33.123,-70.397 -33.121,-70.386 -33.115,-70.383 -33.110,-70.376 -33.108,-70.373 -33.106,-70.368 -33.107,-70.351 -33.106,-70.342 -33.102,-70.343 -33.097,-70.335 -33.097,-70.331 -33.102,-70.323 -33.103,-70.318 -33.109,-70.315 -33.110,-70.313 -33.109,-70.310 -33.108,-70.303 -33.113,-70.300 -33.113,-70.296 -33.119,-70.296 -33.126,-70.290 -33.130,-70.286 -33.132,-70.272 -33.131,-70.270 -33.133,-70.270 -33.141,-70.271 -33.145,-70.269 -33.161,-70.264 -33.168,-70.264 -33.174,-70.266 -33.181,-70.259 -33.185,-70.243 -33.187,-70.241 -33.191,-70.240 -33.192,-70.241 -33.195,-70.239 -33.201,-70.231 -33.203,-70.227 -33.212,-70.218 -33.218,-70.218 -33.223,-70.220 -33.225,-70.224 -33.230,-70.222 -33.235,-70.223 -33.237,-70.217 -33.239,-70.214 -33.237,-70.216 -33.242,-70.209 -33.250,-70.211 -33.253,-70.210 -33.259,-70.205 -33.262,-70.198 -33.272,-70.201 -33.277,-70.199 -33.291,-70.192 -33.300,-70.186 -33.308,-70.187 -33.312,-70.183 -33.322,-70.183 -33.326,-70.182 -33.330,-70.183 -33.337,-70.176 -33.346,-70.180 -33.350,-70.178 -33.356,-70.181 -33.359,-70.182 -33.362,-70.191 -33.365,-70.195 -33.372,-70.193 -33.376,-70.198 -33.380,-70.199 -33.385,-70.203 -33.391,-70.214 -33.396,-70.218 -33.401,-70.217 -33.407,-70.219 -33.412,-70.227 -33.416,-70.229 -33.419,-70.235 -33.423,-70.238 -33.429,-70.241 -33.431,-70.244 -33.436,-70.254 -33.439,-70.258 -33.444,-70.263 -33.444,-70.271 -33.447,-70.276 -33.453,-70.279 -33.454,-70.282 -33.455,-70.287 -33.452,-70.298 -33.455,-70.299 -33.458,-70.306 -33.465,-70.316 -33.467,-70.320 -33.472,-70.326 -33.473,-70.335 -33.477,-70.344 -33.487,-70.351 -33.491,-70.354 -33.486,-70.363 -33.487,-70.370 -33.483,-70.379 -33.483,-70.389 -33.487,-70.393 -33.491,-70.397 -33.489,-70.403 -33.489,-70.412 -33.486,-70.418 -33.481,-70.425 -33.483,-70.429 -33.484,-70.430 -33.482,-70.434 -33.480,-70.432 -33.473,-70.435 -33.469,-70.433 -33.464,-70.430 -33.464,-70.428 -33.459,-70.428 -33.449,-70.432 -33.444,-70.430 -33.439,-70.433 -33.432,-70.433 -33.429,-70.435 -33.426,-70.445 -33.424,-70.452 -33.418,-70.453 -33.410,-70.452 -33.402,-70.454 -33.397,-70.463 -33.395,-70.476 -33.394,-70.477 -33.391,-70.479 -33.388,-70.479 -33.384,-70.482 -33.380,-70.483 -33.377,-70.480 -33.372,-70.477 -33.370,-70.477 -33.364,-70.493 -33.365,-70.496 -33.367,-70.518 -33.373))'),
('Ñuñoa','POLYGON((-70.582 -33.434,-70.593 -33.448,-70.599 -33.445,-70.632 -33.450,-70.626 -33.469,-70.624 -33.470,-70.623 -33.475,-70.589 -33.474,-70.584 -33.473,-70.576 -33.469,-70.571 -33.453,-70.573 -33.438,-70.582 -33.434))'),
('La Reina','POLYGON((-70.584 -33.432,-70.573 -33.438,-70.571 -33.453,-70.572 -33.459,-70.563 -33.462,-70.541 -33.463,-70.531 -33.465,-70.529 -33.459,-70.486 -33.463,-70.489 -33.456,-70.496 -33.451,-70.495 -33.447,-70.503 -33.438,-70.508 -33.436,-70.517 -33.434,-70.523 -33.431,-70.538 -33.433,-70.539 -33.429,-70.584 -33.432))'),
('Macul','POLYGON((-70.623 -33.475,-70.589 -33.474,-70.584 -33.473,-70.576 -33.469,-70.581 -33.490,-70.587 -33.500,-70.590 -33.510,-70.614 -33.508,-70.618 -33.488,-70.623 -33.475))'),
('Peñalolén','POLYGON((-70.572 -33.459,-70.562 -33.462,-70.541 -33.463,-70.531 -33.465,-70.530 -33.459,-70.486 -33.463,-70.472 -33.475,-70.461 -33.476,-70.451 -33.482,-70.439 -33.486,-70.438 -33.487,-70.437 -33.492,-70.443 -33.492,-70.450 -33.496,-70.457 -33.495,-70.463 -33.492,-70.466 -33.492,-70.470 -33.495,-70.473 -33.495,-70.477 -33.495,-70.486 -33.502,-70.491 -33.501,-70.493 -33.499,-70.499 -33.498,-70.501 -33.499,-70.516 -33.502,-70.524 -33.508,-70.541 -33.512,-70.590 -33.511,-70.587 -33.501,-70.581 -33.490,-70.576 -33.469,-70.572 -33.459))'),
('La Florida','POLYGON((-70.611 -33.516,-70.610 -33.526,-70.611 -33.547,-70.615 -33.547,-70.610 -33.562,-70.613 -33.562,-70.611 -33.570,-70.599 -33.567,-70.592 -33.570,-70.584 -33.569,-70.585 -33.566,-70.557 -33.561,-70.568 -33.548,-70.551 -33.548,-70.548 -33.549,-70.547 -33.552,-70.544 -33.550,-70.535 -33.547,-70.532 -33.544,-70.526 -33.543,-70.516 -33.543,-70.503 -33.547,-70.498 -33.543,-70.487 -33.543,-70.485 -33.539,-70.480 -33.536,-70.479 -33.531,-70.469 -33.527,-70.464 -33.516,-70.460 -33.515,-70.452 -33.507,-70.444 -33.505,-70.437 -33.498,-70.437 -33.492,-70.439 -33.492,-70.443 -33.492,-70.450 -33.496,-70.455 -33.495,-70.463 -33.492,-70.467 -33.492,-70.470 -33.495,-70.477 -33.495,-70.486 -33.502,-70.491 -33.501,-70.493 -33.499,-70.499 -33.498,-70.501 -33.499,-70.516 -33.502,-70.524 -33.508,-70.542 -33.513,-70.590 -33.511,-70.614 -33.508,-70.612 -33.511,-70.611 -33.516))'),
('San Joaquín','POLYGON((-70.614 -33.507,-70.612 -33.511,-70.611 -33.513,-70.620 -33.514,-70.627 -33.518,-70.637 -33.519,-70.642 -33.481,-70.642 -33.476,-70.624 -33.470,-70.621 -33.484,-70.618 -33.488,-70.614 -33.507))'),
('Maipú','POLYGON((-70.920 -33.488,-70.914 -33.487,-70.912 -33.484,-70.904 -33.483,-70.893 -33.478,-70.884 -33.481,-70.877 -33.479,-70.865 -33.478,-70.859 -33.480,-70.848 -33.479,-70.843 -33.470,-70.840 -33.467,-70.830 -33.465,-70.825 -33.468,-70.814 -33.466,-70.806 -33.461,-70.805 -33.463,-70.796 -33.463,-70.797 -33.461,-70.796 -33.461,-70.777 -33.463,-70.776 -33.458,-70.765 -33.459,-70.763 -33.464,-70.762 -33.464,-70.738 -33.468,-70.737 -33.471,-70.734 -33.469,-70.722 -33.473,-70.725 -33.482,-70.731 -33.483,-70.731 -33.495,-70.734 -33.498,-70.740 -33.510,-70.727 -33.510,-70.724 -33.509,-70.718 -33.514,-70.767 -33.572,-70.784 -33.568,-70.798 -33.556,-70.816 -33.544,-70.805 -33.536,-70.805 -33.530,-70.808 -33.528,-70.814 -33.532,-70.818 -33.538,-70.842 -33.534,-70.852 -33.537,-70.858 -33.531,-70.865 -33.531,-70.872 -33.532,-70.883 -33.528,-70.887 -33.528,-70.892 -33.520,-70.898 -33.518,-70.904 -33.511,-70.911 -33.509,-70.921 -33.512,-70.924 -33.509,-70.928 -33.508,-70.930 -33.505,-70.928 -33.499,-70.926 -33.497,-70.924 -33.491,-70.920 -33.488))'),
('Pudahuel','POLYGON((-70.741 -33.436,-70.739 -33.453,-70.732 -33.455,-70.731 -33.457,-70.731 -33.468,-70.737 -33.471,-70.738 -33.468,-70.763 -33.464,-70.765 -33.459,-70.776 -33.458,-70.777 -33.463,-70.796 -33.461,-70.797 -33.461,-70.796 -33.463,-70.805 -33.463,-70.806 -33.461,-70.815 -33.466,-70.825 -33.468,-70.830 -33.465,-70.841 -33.467,-70.848 -33.479,-70.859 -33.480,-70.865 -33.478,-70.877 -33.479,-70.884 -33.481,-70.893 -33.478,-70.904 -33.483,-70.912 -33.484,-70.914 -33.487,-70.920 -33.488,-70.932 -33.475,-70.937 -33.475,-70.942 -33.471,-70.945 -33.471,-70.948 -33.468,-70.950 -33.462,-70.949 -33.458,-70.950 -33.453,-70.955 -33.448,-70.954 -33.439,-70.950 -33.435,-70.947 -33.422,-70.948 -33.417,-70.951 -33.412,-70.950 -33.408,-70.950 -33.403,-70.952 -33.400,-70.948 -33.392,-70.948 -33.385,-70.943 -33.381,-70.925 -33.376,-70.910 -33.368,-70.904 -33.370,-70.901 -33.373,-70.893 -33.375,-70.879 -33.376,-70.876 -33.373,-70.873 -33.375,-70.861 -33.376,-70.839 -33.385,-70.838 -33.385,-70.837 -33.383,-70.832 -33.381,-70.832 -33.378,-70.829 -33.376,-70.828 -33.372,-70.825 -33.371,-70.821 -33.363,-70.811 -33.359,-70.811 -33.358,-70.804 -33.351,-70.773 -33.373,-70.757 -33.383,-70.782 -33.405,-70.782 -33.417,-70.780 -33.418,-70.776 -33.424,-70.774 -33.425,-70.767 -33.426,-70.763 -33.428,-70.757 -33.427,-70.747 -33.430,-70.741 -33.430,-70.741 -33.436))'),
('Cerrillos','POLYGON((-70.695 -33.502,-70.686 -33.480,-70.686 -33.476,-70.711 -33.481,-70.722 -33.473,-70.724 -33.480,-70.725 -33.482,-70.726 -33.482,-70.731 -33.483,-70.731 -33.495,-70.734 -33.498,-70.740 -33.510,-70.727 -33.510,-70.724 -33.509,-70.718 -33.514,-70.726 -33.524,-70.706 -33.532,-70.705 -33.523,-70.695 -33.502))'),
('Estación Central','POLYGON((-70.692 -33.448,-70.707 -33.449,-70.706 -33.457,-70.711 -33.459,-70.732 -33.455,-70.731 -33.468,-70.734 -33.469,-70.722 -33.473,-70.713 -33.481,-70.698 -33.479,-70.686 -33.476,-70.672 -33.476,-70.673 -33.475,-70.673 -33.471,-70.680 -33.471,-70.678 -33.451,-70.679 -33.451,-70.680 -33.444,-70.692 -33.444,-70.692 -33.448))'),
('Quinta Normal','POLYGON((-70.707 -33.443,-70.707 -33.438,-70.722 -33.437,-70.716 -33.415,-70.722 -33.412,-70.714 -33.408,-70.704 -33.408,-70.695 -33.414,-70.691 -33.419,-70.679 -33.423,-70.671 -33.426,-70.672 -33.428,-70.677 -33.427,-70.680 -33.428,-70.680 -33.438,-70.682 -33.439,-70.681 -33.436,-70.684 -33.437,-70.684 -33.439,-70.692 -33.439,-70.692 -33.448,-70.707 -33.449,-70.707 -33.443))'),
('Independencia','POLYGON((-70.653 -33.407,-70.653 -33.406,-70.657 -33.405,-70.658 -33.401,-70.661 -33.401,-70.661 -33.399,-70.672 -33.400,-70.682 -33.403,-70.680 -33.406,-70.678 -33.418,-70.672 -33.425,-70.664 -33.429,-70.652 -33.432,-70.650 -33.418,-70.653 -33.417,-70.653 -33.407))'),
('Recoleta','POLYGON((-70.653 -33.407,-70.653 -33.406,-70.657 -33.405,-70.658 -33.400,-70.657 -33.376,-70.641 -33.383,-70.610 -33.406,-70.616 -33.411,-70.620 -33.412,-70.625 -33.418,-70.630 -33.420,-70.636 -33.431,-70.635 -33.436,-70.652 -33.432,-70.650 -33.418,-70.653 -33.417,-70.653 -33.407))'),
('Huechuraba','POLYGON((-70.582 -33.351,-70.587 -33.354,-70.592 -33.355,-70.601 -33.363,-70.597 -33.365,-70.597 -33.371,-70.600 -33.376,-70.600 -33.379,-70.603 -33.382,-70.601 -33.389,-70.608 -33.396,-70.610 -33.406,-70.644 -33.382,-70.682 -33.367,-70.689 -33.366,-70.693 -33.352,-70.689 -33.348,-70.686 -33.341,-70.680 -33.338,-70.681 -33.331,-70.667 -33.328,-70.663 -33.329,-70.659 -33.328,-70.645 -33.341,-70.640 -33.343,-70.633 -33.340,-70.619 -33.342,-70.596 -33.337,-70.595 -33.338,-70.591 -33.339,-70.588 -33.346,-70.582 -33.351))'),
('Conchalí','POLYGON((-70.658 -33.398,-70.658 -33.379,-70.657 -33.376,-70.683 -33.367,-70.700 -33.366,-70.689 -33.391,-70.682 -33.403,-70.679 -33.402,-70.668 -33.399,-70.658 -33.401,-70.658 -33.398))'),
('Quilicura','POLYGON((-70.689 -33.366,-70.700 -33.366,-70.694 -33.381,-70.695 -33.382,-70.694 -33.383,-70.695 -33.384,-70.696 -33.382,-70.703 -33.383,-70.712 -33.391,-70.737 -33.393,-70.741 -33.389,-70.745 -33.389,-70.749 -33.391,-70.750 -33.391,-70.751 -33.386,-70.757 -33.383,-70.773 -33.373,-70.804 -33.351,-70.800 -33.346,-70.797 -33.339,-70.792 -33.341,-70.709 -33.322,-70.711 -33.319,-70.709 -33.318,-70.701 -33.319,-70.695 -33.323,-70.690 -33.325,-70.689 -33.328,-70.681 -33.331,-70.680 -33.338,-70.686 -33.341,-70.689 -33.348,-70.693 -33.352,-70.689 -33.366))'),
('Renca','POLYGON((-70.682 -33.403,-70.680 -33.406,-70.678 -33.418,-70.671 -33.426,-70.688 -33.420,-70.695 -33.414,-70.705 -33.408,-70.713 -33.408,-70.727 -33.413,-70.736 -33.412,-70.760 -33.413,-70.771 -33.415,-70.776 -33.413,-70.782 -33.414,-70.782 -33.405,-70.757 -33.383,-70.751 -33.386,-70.750 -33.391,-70.741 -33.389,-70.736 -33.393,-70.711 -33.391,-70.704 -33.383,-70.696 -33.382,-70.695 -33.384,-70.694 -33.383,-70.695 -33.382,-70.694 -33.381,-70.682 -33.403))'),
('San Miguel','POLYGON((-70.648 -33.477,-70.642 -33.476,-70.637 -33.519,-70.658 -33.515,-70.671 -33.511,-70.655 -33.476,-70.648 -33.477))'),
('La Cisterna','POLYGON((-70.647 -33.517,-70.645 -33.517,-70.652 -33.545,-70.653 -33.549,-70.657 -33.548,-70.667 -33.546,-70.685 -33.539,-70.671 -33.511,-70.647 -33.517))'),
('Puente Alto','POLYGON((-70.611 -33.570,-70.599 -33.567,-70.592 -33.570,-70.584 -33.569,-70.585 -33.566,-70.557 -33.561,-70.568 -33.548,-70.551 -33.548,-70.548 -33.549,-70.547 -33.552,-70.544 -33.550,-70.535 -33.547,-70.532 -33.544,-70.526 -33.543,-70.516 -33.543,-70.503 -33.547,-70.498 -33.543,-70.487 -33.543,-70.486 -33.548,-70.488 -33.556,-70.489 -33.560,-70.493 -33.562,-70.500 -33.572,-70.500 -33.579,-70.498 -33.582,-70.498 -33.588,-70.496 -33.592,-70.495 -33.600,-70.501 -33.603,-70.499 -33.605,-70.499 -33.608,-70.501 -33.609,-70.507 -33.608,-70.508 -33.608,-70.509 -33.613,-70.514 -33.614,-70.517 -33.613,-70.519 -33.616,-70.525 -33.617,-70.530 -33.615,-70.539 -33.620,-70.544 -33.618,-70.556 -33.621,-70.565 -33.620,-70.567 -33.625,-70.577 -33.627,-70.582 -33.635,-70.588 -33.635,-70.591 -33.638,-70.595 -33.638,-70.603 -33.641,-70.619 -33.643,-70.627 -33.642,-70.631 -33.643,-70.626 -33.618,-70.627 -33.605,-70.605 -33.602,-70.611 -33.584,-70.613 -33.571,-70.611 -33.570))')
), g as (
  select comuna, st_makevalid(st_geomfromtext(wkt, 4326)) geom from pol
), a as (
  select e.aviso_id, e.comuna decl, e.veredicto_20,
    e.precio_uf / s.superficie_m2 ufm2, (e.mediana_comuna->>'mediana')::numeric med,
    st_setsrid(st_makepoint(s.lng::float8, s.lat::float8), 4326) pt
  from avisos_evaluados e join scraped_properties s on s.id = e.aviso_id
  where e.condicion = 'usado' and s.superficie_m2 > 0 and s.lat is not null and e.veredicto_20 is not null
), x as (
  select a.*, (select g.comuna from g where st_contains(g.geom, a.pt) limit 1) real,
    (select st_distance(g.geom::geography, a.pt::geography) from g where g.comuna = a.decl) dist_decl
  from a
), y as (
  select *, case
    when dist_decl is null then '0 · comuna declarada sin polígono'
    when dist_decl = 0 then '1 · dentro de la declarada'
    when dist_decl <= 300 then '2 · fuera ≤300 m (borde)'
    when dist_decl <= 1000 then '3 · fuera 300 m–1 km'
    else '4 · fuera >1 km' end estado
  from x
)
select json_build_object(
  'por_estado', (select json_agg(t order by estado) from (select estado, count(*) n, count(*) filter (where veredicto_20='COMPRAR') comprar,
      count(*) filter (where ufm2 < 0.7*med) bajo07, count(*) filter (where ufm2 < 0.6*med) bajo06 from y group by estado) t),
  'pares_fuera_300', (select json_agg(t) from (select decl, coalesce(real,'(fuera de las 25)') real, count(*) n, count(*) filter (where veredicto_20='COMPRAR') comprar,
      round(avg(ufm2/nullif(med,0)),2) ratio_med from y where dist_decl > 300 group by 1,2 order by 3 desc limit 25) t),
  'bajo07_por_estado', (select json_agg(t) from (select estado, count(*) n, count(*) filter (where veredicto_20='COMPRAR') comprar from y where ufm2 < 0.7*med group by 1 order by 1) t)
) r;
```

### A9. Puntos repetidos (¿pines genéricos de comuna?)

Resultado: los puntos más repetidos son torres (hasta 42 avisos), no centros de comuna. El del caso de origen está a
~140 m del centro de Providencia de la capa, pero no lo comparte con nadie.

```sql
with a as (
  select e.aviso_id, e.comuna, e.veredicto_20, round(s.lat,4) la, round(s.lng,4) lo, e.precio_uf/s.superficie_m2 ufm2,
    (e.mediana_comuna->>'mediana')::numeric med
  from avisos_evaluados e join scraped_properties s on s.id=e.aviso_id where e.condicion='usado' and e.veredicto_20 is not null
), p as (select la, lo, count(*) n, count(distinct comuna) nc, string_agg(distinct comuna, ', ') comunas,
  count(*) filter (where veredicto_20='COMPRAR') comprar, round(avg(ufm2/nullif(med,0)),2) ratio from a group by 1,2)
select * from p where n >= 8 order by n desc limit 30;
```

### A10. La muestra de 30

```sql
with b as (
  select e.aviso_id, e.comuna, e.precio_uf, s.superficie_m2 m2, s.dormitorios d, s.banos b, s.moneda, s.precio,
    round(e.precio_uf/s.superficie_m2,1) ufm2, (e.mediana_comuna->>'mediana')::numeric med, (e.venta->>'precioM2UF')::numeric radio,
    e.veredicto_20, e.flujo_20, (e.arriendo->>'monto')::int arriendo, s.titulo, s.direccion, s.publicador_tipo, s.lat, s.lng,
    case when e.precio_uf/s.superficie_m2 < 0.5*(e.mediana_comuna->>'mediana')::numeric then 'A <0,5'
         when e.precio_uf/s.superficie_m2 < 0.6*(e.mediana_comuna->>'mediana')::numeric then 'B 0,5–0,6'
         else 'C 0,6–0,7' end estrato
  from avisos_evaluados e join scraped_properties s on s.id=e.aviso_id
  where e.condicion='usado' and s.superficie_m2>0 and e.veredicto_20 is not null
    and e.precio_uf/s.superficie_m2 < 0.7*(e.mediana_comuna->>'mediana')::numeric
), r as (select *, row_number() over (partition by estrato order by md5(aviso_id::text||'fase0')) k from b)
select estrato, left(aviso_id::text,8) id, comuna, round(precio_uf) uf, moneda, precio, m2, d, b, ufm2, round(med,1) med,
  round(radio,1) radio, round(ufm2/med,2) ratio, veredicto_20 v, flujo_20, arriendo, publicador_tipo pub, titulo, direccion
from r where k <= 10 order by estrato, k;
```

### A11. Vecinos de la muestra (primera versión, con obra nueva; descartada)

Esta versión mezclaba unidades de obra nueva viejas (UF 111/m² en una torre de Santiago) y se rehízo en A13.

```sql
with ids(p) as (values ('0cc10e31'),('14a5111b'),('481907a4'),('9bfe6906'),('4f67b1ab'),('319ffebf'),('cba307cf'),('6d4cbfbe'),('0c7db008'),('8de80632'),('002be188'),('7b007d18'),('cd071dd9'),('8ca4fee1'),('1dc40e7d'),('b479d31e'),('551414b4'),('e287914a'),('c7d22563'),('5dae6c0a'),('168bfd1f'),('18e03612'),('40150c14'),('ec30ed74'),('b0f0c120'),('9cd06535'),('c843092b'),('d641a09d'),('11fbf409'),('f2d7be6f')),
s as (select sp.* from scraped_properties sp join ids on sp.id::text like ids.p||'%')
select left(s.id::text,8) id, s.comuna,
  (select count(*) from scraped_properties v where v.type='venta' and v.is_active and v.id<>s.id and st_dwithin(v.location, s.location, 40) and v.superficie_m2>0) ed_n,
  (select round(percentile_cont(0.5) within group (order by (case when v.moneda='UF' then v.precio else v.precio/39600 end)/v.superficie_m2)::numeric,1) from scraped_properties v where v.type='venta' and v.is_active and v.id<>s.id and st_dwithin(v.location, s.location, 40) and v.superficie_m2>0) ed_ufm2,
  (select string_agg(distinct v.comuna, ',') from scraped_properties v where v.type='venta' and v.is_active and v.id<>s.id and st_dwithin(v.location, s.location, 40)) ed_comunas,
  (select count(*) from scraped_properties v where v.type='arriendo' and v.is_active and st_dwithin(v.location, s.location, 40) and v.superficie_m2>0) arr_n,
  (select round(percentile_cont(0.5) within group (order by (case when v.moneda='UF' then v.precio*39600 else v.precio end)/v.superficie_m2)::numeric) from scraped_properties v where v.type='arriendo' and v.is_active and st_dwithin(v.location, s.location, 40) and v.superficie_m2>0) arr_m2,
  (select count(*) from scraped_properties v where v.type='venta' and v.id<>s.id and v.titulo = s.titulo) mismo_titulo,
  round(s.lat,5) lat, round(s.lng,5) lng
from s;
```

### A12. Diagnóstico de la mezcla con obra nueva

```sql
with c as (select s.location from scraped_properties s where s.id::text like 'bf948b74%')
select v.condicion, v.moneda, count(*), round(percentile_cont(0.5) within group (order by (case when v.moneda='UF' then v.precio else v.precio/41000 end)/v.superficie_m2)::numeric,1) med,
  min(v.superficie_m2), max(v.superficie_m2), round(avg(v.precio)) avg_precio, max(v.scraped_at)::date
from scraped_properties v, c where v.type='venta' and v.is_active and v.superficie_m2>0 and st_dwithin(v.location, c.location, 40) group by 1,2;
```

### A13. Reglas por radio y por edificio (solo usados recientes), ratios de la muestra y validación

(La primera corrida falló por `round(double precision, integer)`; esta es la que corrió.)

```sql
with c as (
  select e.aviso_id, e.comuna, e.veredicto_20, e.precio_uf, s.superficie_m2 m2, s.dormitorios d, e.precio_uf/s.superficie_m2 ufm2, s.location, s.titulo,
    (e.venta->>'precioM2UF')::numeric radio, (e.venta->>'n')::int rn, (e.mediana_comuna->>'mediana')::numeric med, e.arriendo_sospechoso
  from avisos_evaluados e join scraped_properties s on s.id=e.aviso_id
  where e.condicion='usado' and s.superficie_m2>0 and e.veredicto_20='COMPRAR' and s.location is not null
), ed as (
  select c.*, p.n ed_n, p.med::numeric ed_med from c cross join lateral (
    select count(*) n, percentile_cont(0.5) within group (order by (case when v.moneda='UF' then v.precio else v.precio/41000 end)/v.superficie_m2) med
    from scraped_properties v where v.type='venta' and v.is_active and v.condicion='usado' and v.scraped_at > now() - interval '30 days'
      and v.id<>c.aviso_id and v.superficie_m2>=15 and st_dwithin(v.location, c.location, 40)) p
)
select json_build_object(
 'conteos', (select row_to_json(t) from (select count(*) comprar, count(*) filter (where ed_n>=5) con_edificio5,
  count(*) filter (where ed_n>=5 and ufm2 < 0.6*ed_med) bajo06_edificio,
  count(*) filter (where ed_n>=5 and ufm2 < 0.7*ed_med) bajo07_edificio,
  count(*) filter (where rn>=10 and ufm2 < 0.6*radio) bajo06_radio,
  count(*) filter (where rn>=10 and ufm2 < 0.7*radio) bajo07_radio,
  count(*) filter (where (ed_n>=5 and ufm2 < 0.6*ed_med) or (rn>=10 and ufm2 < 0.6*radio)) radio_o_edificio06,
  count(*) filter (where ufm2 < 0.6*med) bajo06_tipologia,
  count(*) filter (where ufm2 < 0.6*med and ((ed_n>=5 and ufm2 < 0.6*ed_med) or (rn>=10 and ufm2 < 0.6*radio))) tipologia_y_local06,
  count(*) filter (where arriendo_sospechoso) arriendo_sospechoso from ed) t),
 'muestra30', (select json_agg(t) from (select left(aviso_id::text,8) id, ed_n, round(ed_med,1) ed_med, round(ufm2/nullif(ed_med,0),2) r_ed, round(ufm2/nullif(radio,0),2) r_radio, arriendo_sospechoso from ed
    where left(aviso_id::text,8) in ('0cc10e31','14a5111b','481907a4','9bfe6906','4f67b1ab','319ffebf','cba307cf','6d4cbfbe','0c7db008','8de80632','002be188','7b007d18','cd071dd9','8ca4fee1','1dc40e7d','b479d31e','551414b4','e287914a','c7d22563','5dae6c0a','168bfd1f','18e03612','40150c14','ec30ed74','b0f0c120','9cd06535','c843092b','d641a09d','11fbf409','f2d7be6f')) t),
 'validacion', (select json_agg(t) from (select left(aviso_id::text,8) id, comuna, round(precio_uf) uf, m2, d, round(ufm2,1) ufm2, round(med,1) med, round(radio,1) radio, ed_n, round(ed_med,1) ed_med, titulo
    from ed where ufm2 >= 0.7*med and ((ed_n>=5 and ufm2 < 0.6*ed_med) or (rn>=10 and ufm2 < 0.6*radio)) order by md5(aviso_id::text||'val') limit 12) t)
) r;
```

(Antes de esta corrió una versión con los vecinos sin filtrar por condición ni fecha, igual a la de arriba salvo el
`cross join lateral`: `where v.type='venta' and v.is_active and v.id<>c.aviso_id and v.superficie_m2>0 and st_dwithin(v.location, c.location, 40)`;
dio 65 bajo 0,6× edificio y 143 por radio o edificio. Se descartó por la mezcla de A12.)

### A14. El radio de comparables exige la comuna declarada

```sql
select pg_get_functiondef(p.oid) from pg_proc p where proname='properties_within_radius';
```

### A15. Precios altos: ejemplos

```sql
select left(e.aviso_id::text,8) id, e.comuna, round(e.precio_uf) uf, s.superficie_m2 m2, s.dormitorios d,
  round(e.precio_uf/s.superficie_m2,1) ufm2, round((e.mediana_comuna->>'mediana')::numeric,1) med,
  round((e.precio_uf/s.superficie_m2)/(e.mediana_comuna->>'mediana')::numeric,2) ratio, e.veredicto_20 v, s.titulo
from avisos_evaluados e join scraped_properties s on s.id=e.aviso_id
where e.condicion='usado' and s.superficie_m2>0 and e.precio_uf/s.superficie_m2 > 2*(e.mediana_comuna->>'mediana')::numeric
order by md5(e.aviso_id::text||'alto') limit 8;
```

### A16. Qué funciones de la base leen `arriendo_sospechoso`

```sql
select p.proname, (p.prosrc ilike '%arriendo_sospechoso%') usa_sospechoso
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prokind='f' and p.prosrc ilike '%avisos_evaluados%' order by 1;

select p.proname, substring(p.prosrc from position('arriendo_sospechoso' in p.prosrc) - 200 for 400) ctx
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('explorar_mapa','explorar_pines') limit 2;
```

### A17. Los cortes sobre lo que el mapa muestra (tabla de §1)

```sql
with b as (
  select e.aviso_id, e.comuna, e.veredicto_20, e.precio_uf / s.superficie_m2 ufm2,
    (e.mediana_comuna->>'mediana')::numeric med, (e.venta->>'precioM2UF')::numeric radio, (e.venta->>'n')::int rn,
    (e.arriendo is not null and e.arriendo_sospechoso is not true and pa.estado is distinct from 'despublicado'
      and s.is_active and s.scraped_at >= now() - interval '7 days' and s.lat is not null) en_mapa
  from avisos_evaluados e join scraped_properties s on s.id = e.aviso_id
  left join publicacion_avisos pa on pa.aviso_id = e.aviso_id
  where e.condicion = 'usado' and s.superficie_m2 > 0
), c as (
  select comuna, percentile_cont(0.05) within group (order by ufm2) p5, percentile_cont(0.10) within group (order by ufm2) p10,
    percentile_cont(0.50) within group (order by ufm2) p50, percentile_cont(0.90) within group (order by ufm2) p90, percentile_cont(0.95) within group (order by ufm2) p95
  from b group by comuna
), x as (select b.*, c.p5, c.p10, c.p50, c.p90, c.p95 from b join c using (comuna) where en_mapa)
select corte, count(*) avisos, count(*) filter (where veredicto_20='COMPRAR') comprar
from (
  select 'A0 total en mapa' corte, * from x
  union all select 'B1 bajo p10 comuna', * from x where ufm2 < p10
  union all select 'B2 bajo p5 comuna', * from x where ufm2 < p5
  union all select 'B3 bajo 0,5×mediana comuna', * from x where ufm2 < 0.5*p50
  union all select 'C1 bajo 0,7×mediana tipología', * from x where ufm2 < 0.7*med
  union all select 'C2 bajo 0,6×mediana tipología', * from x where ufm2 < 0.6*med
  union all select 'C3 bajo 0,5×mediana tipología', * from x where ufm2 < 0.5*med
  union all select 'D1 bajo 0,7×radio (n≥10)', * from x where rn>=10 and ufm2 < 0.7*radio
  union all select 'D2 bajo 0,6×radio (n≥10)', * from x where rn>=10 and ufm2 < 0.6*radio
  union all select 'D3 bajo 0,5×radio (n≥10)', * from x where rn>=10 and ufm2 < 0.5*radio
  union all select 'E1 sobre p90 comuna', * from x where ufm2 > p90
  union all select 'E2 sobre p95 comuna', * from x where ufm2 > p95
  union all select 'E3 sobre 2×mediana comuna', * from x where ufm2 > 2*p50
  union all select 'E4 sobre 2×mediana tipología', * from x where ufm2 > 2*med
  union all select 'E5 sobre 2×radio (n≥10)', * from x where rn>=10 and ufm2 > 2*radio
) t group by corte order by corte;
```

### A18. Combinaciones de reglas en el mapa

```sql
with x as (
  select e.veredicto_20, e.precio_uf / s.superficie_m2 ufm2, s.superficie_m2 m2,
    (e.mediana_comuna->>'mediana')::numeric med, (e.venta->>'precioM2UF')::numeric radio, (e.venta->>'n')::int rn
  from avisos_evaluados e join scraped_properties s on s.id = e.aviso_id
  left join publicacion_avisos pa on pa.aviso_id = e.aviso_id
  where e.condicion = 'usado' and s.superficie_m2 > 0 and e.arriendo is not null and e.arriendo_sospechoso is not true
    and pa.estado is distinct from 'despublicado' and s.is_active and s.scraped_at >= now() - interval '7 days' and s.lat is not null
    and e.veredicto_20 = 'COMPRAR'
)
select count(*) comprar_mapa,
  count(*) filter (where ufm2 < 0.6*med or (rn>=10 and ufm2 < 0.6*radio)) tipologia_o_radio06,
  count(*) filter (where ufm2 < 0.6*med and (rn>=10 and ufm2 < 0.6*radio)) tipologia_y_radio06,
  count(*) filter (where rn>=10 and ufm2 < 0.6*radio and m2 >= 150) radio06_grandes150,
  count(*) filter (where rn < 10 or radio is null) sin_radio10,
  count(*) filter (where (rn < 10 or radio is null) and ufm2 < 0.6*med) sin_radio_bajo06_tipologia
from x;
```

Resultado: 4.324 Comprar en el mapa; 122 bajo 0,6× la tipología o el radio; 36 bajo los dos; 7 del radio con 150 m² o
más; 71 sin 10 comparables de venta en el radio, de ellos 5 bajo 0,6× la tipología.

### A19. El título que nombra otra comuna

(Dos versiones previas fallaron: `unaccent` no está instalada, y la versión con expresiones regulares por comuna superó
el tiempo máximo. Esta es la que corrió.)

```sql
with com as (
  select distinct translate(lower(comuna), 'áéíóúñü', 'aeiounu') nombre from avisos_evaluados where comuna <> 'Santiago' and comuna <> 'Florida'
  union all select 'santiago centro'
), x as (
  select e.aviso_id, e.comuna, translate(lower(e.comuna), 'áéíóúñü', 'aeiounu') cn, e.veredicto_20, s.titulo,
    ' ' || regexp_replace(translate(lower(s.titulo), 'áéíóúñü', 'aeiounu'), '[^a-z0-9]+', ' ', 'g') || ' ' tn,
    e.precio_uf/s.superficie_m2 ufm2, (e.mediana_comuna->>'mediana')::numeric med,
    (e.arriendo is not null and e.arriendo_sospechoso is not true and pa.estado is distinct from 'despublicado' and s.is_active and s.scraped_at >= now() - interval '7 days') en_mapa
  from avisos_evaluados e join scraped_properties s on s.id=e.aviso_id left join publicacion_avisos pa on pa.aviso_id = e.aviso_id
  where e.condicion='usado' and s.superficie_m2>0 and s.titulo is not null
), m as (
  select x.aviso_id, x.comuna, x.veredicto_20, x.titulo, x.ufm2, x.med, x.en_mapa, string_agg(c.nombre, ', ') otras
  from x join com c on strpos(x.tn, ' ' || c.nombre || ' ') > 0 and c.nombre <> x.cn
    and not (x.cn = 'santiago' and c.nombre = 'santiago centro')
  where strpos(x.tn, ' ' || x.cn || ' ') = 0
  group by 1,2,3,4,5,6,7
)
select json_build_object(
  'conteo', (select row_to_json(t) from (select count(*) titulo_otra_comuna,
      count(*) filter (where en_mapa) en_mapa, count(*) filter (where en_mapa and veredicto_20='COMPRAR') comprar_mapa,
      count(*) filter (where en_mapa and veredicto_20='COMPRAR' and ufm2 < 0.7*med) comprar_mapa_bajo07 from m) t),
  'ejemplos', (select json_agg(t) from (select left(aviso_id::text,8) id, comuna, otras, veredicto_20 v, round(ufm2/nullif(med,0),2) ratio, titulo
    from m where en_mapa and veredicto_20='COMPRAR' order by md5(aviso_id::text) limit 15) t)
) r;
```

## Anexo B — Límites de esta medición

- **No se leyó ninguna ficha.** La clasificación es por señales indirectas; los «indeterminados» son honestos, no un
  descuido.
- **La muestra es chica** (30 + 12 de validación) y se sacó de la cola de la tipología; las cifras de §5 son órdenes de
  magnitud.
- **Los polígonos cubren 25 comunas** y están simplificados a ~80 m.
- **La «comuna del edificio» a 40 m no identifica edificios** en zonas de torres; por eso esa regla quedó descartada.
- **Los usados se guardan en pesos** aunque se publiquen en UF; los vecinos se pasaron a UF con UF 41.000 (A13) o 39.600
  (A11), lo que mueve sus medianas en ±4 %: no cambia ninguna clasificación.
