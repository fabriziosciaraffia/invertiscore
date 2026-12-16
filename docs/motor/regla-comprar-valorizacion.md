# Regla de Comprar: la valorización histórica dentro del informe (16-dic-2026)

Decisión de Fabrizio del 16-dic-2026. **Con la regla encendida**, dentro del informe la historia de precios de la comuna deja de
presentarse como una afirmación sobre el depto. **Sin la regla, el informe queda exactamente como hoy.** El puntaje no se toca: va con el
rediseño del informe. Nada de esto nombra la fuente de lo esperable: las ventas reales son de uso interno.

## Qué cambia con la regla

1. **«Ubicación» (la zona), la línea de resumen.** Sale «la comuna se valorizó X % real al año»; quedan el arriendo y el precio por m²
   (`ZonaLtr.tsx` › `sintesisZonaLtrR2(z, conRegla)`).
2. **La tarjeta «Valorización en 10 años».** Sale, con su pie común («Valorización: … Es historia de la zona, no una promesa…») y con la
   fuente de la valorización en el modal de los comparables.
   - **Propuesta para la grilla:** las dos tarjetas que quedan, «Tu arriendo» y «Tu precio por m²», van **a dos columnas** del mismo
     ancho en notebook y escritorio (`zona-cards-2`). En el teléfono se apilan, como siempre.
3. **Franco dentro del depto.** Ya no dice «en la comuna, X % al año, sobre o bajo el 3 % que el informe supone»:
   - lo que pesa a favor y en contra no usa el hallazgo de plusvalía;
   - lo que explica las cifras tampoco lo usa (`depto-abierto.ts` › `frasesDeHallazgos` y `explDelMotor` con `sinPlusvalia`), así que
     tampoco sale en el riesgo menor ni en la sugerencia «¿y si sube menos?».
   - Si le preguntan por la plusvalía, responde: «Lo esperable en Santiago es que suba 0,4 % al año sobre la UF, y con eso Franco decide
     si conviene. Es una estimación conservadora.» (`explicar.ts` › `SUPUESTO_COPY.plusvaliaRegla`). La duda que va al modelo lee esa
     misma frase en su contexto.
   - Caso nuevo del banco: **RD-07**.
4. **El gráfico del capítulo de plusvalía se queda**, rotulado «Precios publicados de deptos nuevos, 2015 a 2025» (los años salen de la
   serie de la comuna). No tiene titular con la valorización.
   - El pie del gráfico deja «De UF 52,8 a UF 79,1 el m² entre 2015 y 2025, en UF, o sea ya descontada la inflación.» sin el «X % al año».
   - Al final de la línea ya no se dibujan el «+50 %» ni el «+34 % al 3 %» (`SeriePlusvalia` › `sinAcumulado`). Lectura de este punto: el
     acumulado dice cuánto se valorizó la comuna. La serie, sus valores en UF y la línea del 3 % se quedan.
5. **«Qué significa»**, texto propuesto: «El gráfico es historia: los precios publicados de deptos nuevos en Santiago entre 2015 y 2025,
   no lo que va a pasar. Para decidir si conviene, Franco usa lo esperable en Santiago, 0,4 % al año, que es más conservador.»
   - «Que es más conservador» se dice **solo cuando lo esperable queda bajo la historia de la comuna**. En **El Bosque** la serie cae
     0,7 % al año y lo esperable es 1 %: ahí la frase termina en «… 1 % al año.», porque «más conservador» sería falso.
   - En el resto de las comunas lo esperable es 1 % o menos y su historia es 1,7 % o más, así que la frase lleva el cierre completo.

## Lo que no se tocó

- El puntaje (va con el rediseño del informe).
- El informe sin la regla.
- El informe de renta corta.
- El PDF.
- La línea del período en el pie del gráfico («El período cruza el boom de densificación…: es un promedio de años atípicos, no una
  proyección»). Se dejó tal cual. Sin el «X % al año» de antes, el «es un promedio» queda sin la cifra a la que se refería; se puede
  sacar con la regla si Fabrizio prefiere.

## Guardas

REGLA-COMPRAR §23, con las piezas dibujadas de verdad (`renderToStaticMarkup`) y las frases de cada lado (con y sin la regla).

- RD-07 corre en §23; §19 deja de correrlo con las preguntas de «conviene» y del puntaje.
- **20 mutaciones, todas en rojo**:
  - 1 · la línea dice la valorización con la regla
  - 1 · la sección no le avisa la regla a la línea
  - 2 · la tarjeta sigue
  - 2 · el pie sigue
  - 2 · las dos tarjetas a tres columnas
  - 2 · el modal nombra la fuente de la valorización
  - 3 · lo que pesa con la plusvalía de la comuna
  - 3 · lo que explica con la plusvalía
  - 3 · la plusvalía sin lo esperable
  - 3 · lo esperable sin «conservadora»
  - 3 · el informe no le pasa la regla a Franco
  - 3 · Franco sin lo esperable
  - 4 · el título dice cuánto subió
  - 4 · el gráfico con el título de antes
  - 4 · el pie dice el % al año
  - 4 · el capítulo no pide quitar el acumulado
  - 4 · la serie dibuja el acumulado igual
  - 5 · siempre «más conservador»
  - 5 · la cifra histórica en «Qué significa»
  - 5 · el llamado sin comparar con la historia

**Reescrita con acta:** PLUSVALIA-CAPITULO 2 (el 3 % una sola vez en la prosa) sacaba el título del gráfico de la cuenta buscando el
llamado de antes; ahora lo busca con los años de la serie (`tituloSerie(a0, a1)`). La regla no cambia; mutación en rojo: el 3 % dos veces
en el pie del gráfico.

**Sin la regla, idéntico:** se dibujaron sin la regla, en esta rama y en la de antes (284dbd9b), las mismas piezas y se compararon byte a
byte. Salieron iguales. Las piezas:
- las celdas y la línea de la zona, con y sin serie propia, en pesos y en UF;
- la serie;
- lo que pesa y lo que explica, a favor y en contra;
- la respuesta de la plusvalía, con un depto sin la regla.

La única diferencia es la ruta del archivo en un aviso de React.

## Capturas

`capturas-valorizacion/`, con el caso `t7-freno` (un Comprar real de Santiago; lo esperable, 0,4 %): la zona y el capítulo IV a 360 × 740
(el capítulo en cuatro tramos), 390 × 844, 1366 × 650, 1210 × 615 y 1920 × 1080.
- Sin scroll horizontal.
- Todo en Inter.
- La consola sin errores.
- Las dos tarjetas a dos columnas desde 1210 px y apiladas en el teléfono.
