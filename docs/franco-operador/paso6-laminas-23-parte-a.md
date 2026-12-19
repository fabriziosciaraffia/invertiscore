# Láminas 23 · Parte A: «Lo que haría Franco» (19-dic-2026)

Rama `claude/recorrido-p1`, commit `c762f367`. Nada en master. **Espero la revisión de Claude antes de seguir con la B.**

## Qué quedó

**En Mi perfil**, arriba de la tarjeta del tope, va un bloque con el círculo de la marca, la frase en primera persona y, bajo «Por qué», una línea por afirmación con su dato. Abajo, el ejemplo de la página de muestra (`/dev/mi-perfil?caso=haria`):

> **Lo que haría Franco**
> Con tu perfil, yo partiría por un depto de un dormitorio en Ñuñoa o Macul que se pague casi solo.
> **Por qué**
> · **Un dormitorio.** En esas comunas rinden 5,4 % al año; los de dos, 4,6 %.
> · **Ñuñoa o Macul.** Son las que elegiste, y ahí hay 83 que convienen dentro de tu tope.
> · **Que se pague casi solo.** Dijiste que pondrías hasta $110.000 al mes; 63 de esos 83 te exigen menos.

La tarjeta del tope cambia su segunda línea a «Revisé **19.231 deptos**. Te alcanzan y convienen **83**.». N sale del resumen de la noche (`resumenDeLaNoche`, el mismo de la landing y /deptos). M es exactamente el conjunto que abre el botón negro.

**En el chat**, «¿qué harías tú?», «¿por dónde parto?», «¿qué me aconsejas?» y sus variantes responden con **la misma función y los mismos datos**: el tope, el plazo, lo que pondría al mes y las comunas del perfil guardado (la ruta las pone en el contexto en cada turno, con la misma regla que Mi perfil: `comunasDeFila`). Sin nada sólido, Franco dice «Con tu perfil no veo una diferencia clara entre tipos de depto ni comunas como para partir por uno.», sin inventar una recomendación. Si todavía no tiene tope, sigue el camino de siempre, que pide primero la renta y el pie. Lo de la pregunta es de plantilla y no gasta modelo.

## Las reglas (`src/lib/asesoria/lo-que-haria.ts`)

Cada parte de la frase se dice solo si un dato la sostiene, y el dato se muestra.

| Parte | Cuándo se dice | Umbral propuesto |
|---|---|---|
| **Tipología** | La mediana de «rinde al año» de los que convienen dentro de su tope, en sus comunas, agrupada por dormitorios (4 o más juntos). Gana la mejor si supera a la segunda. | **Mínimo de muestra: 15 por grupo.** **Diferencia mínima: medio punto** (0,5). |
| **Lugar** | Con comunas: las suyas que tienen deptos, con cuántos convienen dentro de su tope (el M del botón). Sin comunas: la que más rinde contra la que le sigue, con las dos cifras. | Los mismos 15 y 0,5 puntos. |
| **Plata** | Solo si separa: algunos de los que convienen calzan con lo que dijo que pondría al mes y otros no. | «Casi solo» hasta **$150.000**; sobre eso, «que no te exija más de $X al mes». Con $0, «que se pague solo». |

Decisiones que tomé y que conviene que revises:

1. **El rinde se mide solo con arriendos de fiar** (los mismos de «Los 3 que mejor calzan»: 10 comparables o más, bajo el p90 de arriendo por m² de su grupo y bajo el tope de rinde). Sin ese filtro, un puñado de arriendos raros cambiaba la tipología recomendada; la prueba lo fija (§18.2).
2. **Si solo están sus comunas, sin otra razón, no hay bloque.** Decir «Ñuñoa o Macul porque las elegiste» no es una recomendación: es devolverle su propio dato.
3. **La plata solo se dice si separa.** Si todos calzan con su aporte, la frase no agrega nada.
4. **La lámina tenía una cifra que no calzaba**: decía «38 que convienen» en el bloque y «214» en la tarjeta para el mismo tope y las mismas comunas. Ahora es **un solo número**, el del botón negro, en los dos lugares. Lo vigila la prueba (§18.3 y §18.8).
5. **Sin comunas, a veces gana una comuna de rinde alto en la periferia.** En la medición, un perfil con tope UF 2.500 y sin comunas recibe «Puente Alto: 9,6 % al año; le sigue Maipú, con 8,1 %», y 3.021 de 3.272 se pagan solos. Las cifras están sostenidas (arriendos de fiar, grupos grandes), pero es una recomendación fuerte de lugar para alguien que no eligió ninguno. **Pregunta para Claude**: ¿se deja así o, sin comunas, el lugar se calla y quedan solo la tipología y la plata?

## Medición sobre el universo real (solo lectura)

Son 150 perfiles sintéticos (tope, comunas y aporte variados) sobre el universo de hoy (4.372 que convienen, UF 39.500). **62 reciben bloque**: 35 con tipología, 10 con lugar por rinde y 26 con plata. Los otros 88 no tienen nada sólido y no lo ven. Ejemplos:

- Tope UF 3.010, Ñuñoa y Macul, $110.000 → «un depto de tres dormitorios en Ñuñoa o Macul» (7,8 % contra 6,3 %, 129 que convienen). Todos calzan con su aporte, así que la plata no se dice.
- Tope UF 2.500, sin comunas, $0 → «Puente Alto» (punto 5 de arriba).

## El banco y las pruebas (todo en rojo primero)

**Tier MI-PERFIL §18** (`scripts/eval/golden/lo-que-haria-catch-test.ts`, corre dentro del QUICK):

| Punto | Qué fija |
|---|---|
| 18.1 | Los umbrales |
| 18.2 | La tipología: muestra, diferencia y arriendos de fiar |
| 18.3 | Las comunas y el M del botón |
| 18.4 | Solo sus comunas: sin bloque |
| 18.5 | El lugar por rinde |
| 18.6 | Los casos de la plata |
| 18.7 | Que el conjunto sea el del botón |
| 18.8 | La página: bloque arriba del tope, marca, «Por qué», razones con su dato, sin botón propio, la línea «Revisé N deptos…» con las cifras en negrita, sin bloque cuando no hay nada sólido o el perfil está a medias, y el servidor con el resumen de la noche |
| 18.9 | El círculo de Franco no tapa el botón negro (abajo) |

**Banco, situación «Lo que haría Franco»** (casos LH-01 a LH-04): 4 de 4.

| Caso | Pedido | Resultado |
|---|---|---|
| LH-01 | «¿qué harías tú?», en Ñuñoa y Macul con $110.000 | El chat dice, palabra por palabra, la frase y las razones de Mi perfil, con el mismo tope |
| LH-02 | «¿por dónde parto?», donde convenga | Dos dormitorios en Ñuñoa: 5,7 % contra 5,0 %, y 5,9 % contra Las Condes con 4,8 %. Igual en los dos lados |
| LH-03 | Nada separa | Mi perfil sin bloque; Franco dice que no ve una diferencia clara, sin recomendar |
| LH-04 | Sin datos | Franco pide la renta; no recomienda nada |

**Mutaciones: 28, todas en rojo.** Se probaron una por una:

- Sin mínimo de muestra, sin diferencia mínima o sin el filtro de los de fiar.
- La plata dicha aunque todos calcen, o «casi solo» con cualquier monto.
- Solo sus comunas armando bloque, o el conjunto sin el plazo o con otro redondeo del tope.
- Comunas sin deptos contadas en el lugar.
- Mi perfil sin bloque o sin el aporte; la vista sin el bloque o con la línea vieja; el servidor sin el resumen.
- El chat sin comunas, sin aporte, sin entender la pregunta, sin calcular el tope o inventando sin nada sólido.
- Las ocho del círculo (abajo).

Una mutación quedó en verde: quitar la línea que, sin tope, mandaba la pregunta al camino del tope. El camino general ya hace lo mismo, así que la línea sobraba y **la saqué** en vez de dejar código que nada vigila.

**Cambié una prueba vieja**: la prohibición de «Pondrías» en la página pasó a «Pondrías al mes», porque la lámina usa «dijiste que pondrías».

## Revisión visual

Hecha con `/dev/mi-perfil` y los casos nuevos `?caso=haria` (las tres razones) y `?caso=haria-medias` (dos razones). Las capturas están en `docs/franco-operador/capturas-laminas-23-a/`:

| Captura | Estado |
|---|---|
| 1 y 1b | Con bloque, a 390 × 844 (pantalla y página entera) |
| 2 | Con menos razones: el lugar y la plata, sin tipología |
| 3 | Sin bloque: nada sólido. La tarjeta dice «Revisé 19.231 deptos. Te alcanzan y convienen 3.» |
| 4 | No alcanza: sin bloque ni tarjeta |
| 5 y 5b | 360 × 740: el círculo oculto sobre el botón, y de vuelta al bajar 60 px |
| 6 | Con el aviso de cookies |
| 7 | Las cuatro medidas de computador |

| Medida | Botón negro | Bloque |
|---|---|---|
| 390 × 844 | 636–688, a la vista | 116–417 |
| 360 × 740 | 658–710, a la vista | 116–439 |
| 1366 × 650 / 1280 × 610 / 1210 × 615 / 1920 × 1080 | 555–607, a la vista | 116–355 |

En las seis medidas no hay scroll horizontal ni errores de consola. Todo va en Inter (la serifa y el punto rojo son solo la marca «f.»), y el bloque no tiene ningún botón propio: el único es el negro.

**Lo que ajusté al revisar**:

- **Compacté el bloque a lo de la lámina**: viñetas azules en las razones, menos aire y letra de 13,5. En la primera versión, el botón negro quedaba bajo el borde en 360 × 740 y en los tres notebooks, entre 9 y 49 px.
- **El círculo de Franco tapaba el extremo derecho del botón negro** a 390 con el aviso de cookies y a 360 sin él, porque el bloque baja el botón hasta su altura. Ahora, mientras lo cruzaría, el círculo y su frase no se dibujan; vuelven apenas la página se mueve. Es la misma regla que ya tenía la frase. Se mide al cargar, al moverse la página, al cambiar el tamaño y cuando aparece o se va el aviso de cookies. Lo fija §18.9 y lo prueban ocho mutaciones.

**Lo que no revisé en el navegador**:

- **El chat vivo.** La pregunta escrita pasa por el lector, que es una corrida pagada, y no tengo permiso. El texto del chat está verificado en el banco con el mismo `decidir` que corre la ruta.
- **Las fotos de la calle** de los deptos de muestra responden 404 porque esos deptos no existen. Es solo la página dev.
- **El teclado del celular**: no aplica, el bloque no tiene campos.

## Pendientes anotados

- **El bono pie**: pendiente obligatorio para cuando entren los proyectos nuevos, con su propia FASE 0 del motor (junto con el tope de un nuevo y el cálculo del pie en cuotas).
- La pregunta del punto 5 (Puente Alto sin comunas).

## Gates

Sobre `c762f367`, en el árbol limpio:

- tsc, el tipado de los scripts, el lint entero, el build, el b4 y el banco: exit 0.
- **QUICK: 1 falla dura.** El meta-chequeo STANDALONE no encontraba dónde corre `lo-que-haria-catch-test.ts`, porque lo llama `runMiPerfil` y no el runner. Lo arregla el commit siguiente, que lo declara en `EXCLUIDOS` con su razón (como `mi-perfil-estado`).

El QUICK verde sobre la punta de la rama, que es la que se sube, va en el reporte de cierre.
