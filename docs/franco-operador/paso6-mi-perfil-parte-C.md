# Paso 6 · Mi perfil, parte C: correcciones de la revisión y punto 13 (18-dic-2026)

Rama `claude/recorrido-p1`, subida en **e2e213c4**. Junta master hasta 84dec4f8 (los íconos nuevos y la prueba ESTUDIOS).

Commits de la parte C:
- **42d445f7**: la vista nueva, láminas 22 a 22e.
- **51ed69dc**: ASESORIA, FRANCO-DEPTO y PUENTE-PERFIL leen la página nueva.
- **79536e44**: las correcciones de esta revisión y el punto 13.
- **e2e213c4**: MP-09 a MP-11 del banco leen el espacio duro como espacio.

Gates sobre e2e213c4, en un árbol limpio: todos verdes.
- tsc 0 y typecheck de scripts 0.
- `next lint` entero, sin avisos.
- `npm run build` 0.
- QUICK 209 de 209, sin fallas duras y con su marca.
- B4 de punta a punta, verde.
- Banco igual a `rojas.json`.

## Las correcciones, una por una

Las pruebas van en el tier MI-PERFIL §12. Primero salieron en rojo (12 fallas) y después en verde. Además, cada una cae en rojo al mutar el código que vigila: 13 mutaciones, todas cazadas.

1. **Los 3 que mejor calzan van en lista vertical** (lámina 22b): los tres se ven sin deslizar.
   - Cada fila es compacta: foto o mapa a la izquierda, después el lugar, la tipología y el código, el precio con su nivel, y «Pones al mes» o «Te sobran al mes».
   - El monto del mes va en tinta, no en azul.
   - En la revisión visual apareció algo más: la etiqueta de la calle tiene su regla en `explorar.css`, que esta página no carga. Sin esa regla, alargaba dos de las filas a 140 px.
   - Ahora la imagen va encima de la foto y la etiqueta no se muestra, como en Mis deptos. Las filas miden 99 px, y 118 px la del título en dos líneas.
   - La prueba vigila las dos reglas.
2. **Pasos hechos del camino.** Un paso con visto dice lo logrado:
   - «Con tu renta y tu pie: UF X.» o, con preaprobación, «Con lo que te aprobó el banco: UF X.».
   - «Ya cuenta tus deudas y tu edad.» o, con preaprobación, «El banco ya miró tus deudas y tu edad.».
   - «Tu banco ya confirmó cuánto te presta.».
3. **Tope afinado sin hacer.** Con la edad dicha y sin deudas: «Suma tus deudas y el número se acerca a lo que te diría un banco.». Con las dos pendientes, el texto de antes.
   - Propuesta: con las deudas dichas y sin la edad, «Suma tu edad y el número se acerca a lo que te diría un banco.». El encargo no lo pide; si no sirve, se saca.
4. **Espacio duro.** «UF» y «%» ya no se separan de su número en ninguna parte de Mi perfil.
   - Mi perfil tiene su propio `uf()` con espacio duro; el chat sigue con el de `copy.ts`.
   - La prueba §12.4 dibuja 8 estados, cada uno con las 11 hojas y las 9 filas abiertas, y revisa además los textos fuente de `mi-perfil-pagina.ts`.
   - En la hoja del cálculo, el salto de línea cae ahora antes de «25 %», no en medio.

**Las propuestas que revisó Claude:**
- **a. Sin botón negro cuando no alcanza:** queda así.
- **b. El camino de la renta:** «Complementar renta con otra persona» y debajo «Con $X más al mes, tu tope llega a UF Y.».
- **c. «Completar con Franco»:** aprobada, sin cambios.
- **d. El círculo de Franco:** la página deja 100 px libres al final y el círculo ocupa 80 (20 de margen más 60 de alto). La prueba exige que quede al menos el alto del círculo más 16 px.

## Punto 13: el esqueleto y «Calculando tu tope…»

- **`src/app/explorar/perfil/loading.tsx`.** Muestra la misma barra y el título. Donde va la tarjeta dice «Calculando tu tope…», y debajo va la forma gris de la página, con un pulso que se apaga si la persona pide menos movimiento. No pide datos.
- **Al guardar desde una hoja:**
  - La página se vuelve a pedir dentro de una transición: `router.refresh()` en `useTransition`.
  - Mientras tanto, la hoja y la fila del dato dicen «Calculando tu tope…».
  - La hoja se cierra **cuando termina** el recálculo, no apenas se manda.
  - El botón sigue bloqueado todo ese tiempo, así que no se puede mandar dos veces.
  - Si la persona cierra la hoja antes, con ✕, Escape o tocando afuera, la página no queda diciendo «Calculando…».
- **Prueba:** tier MI-PERFIL §13, con 11 mutaciones, todas en rojo.

### Tiempos de referencia, en local

Medidos con `next build` y `next start`, sobre e2e213c4. Cuenta qa-puertac, con tope; 390 × 844, Chromium.

| Visita | Primer byte | Se ve el esqueleto | Se ve la página |
|---|---|---|---|
| Fría (la primera tras levantar el servidor) | 287 ms | 379 ms | 2.473 ms |
| Caliente 1 | 18 ms | 53 ms | 568 ms |
| Caliente 2 | 20 ms | 36 ms | 547 ms |
| Caliente 3 | 19 ms | 33 ms | 527 ms |
| Caliente 4 | 10 ms | 29 ms | 527 ms |

**Guardar el aporte con el mismo valor** ($150.000, así que no cambia ningún dato), por la hoja:
- La hoja se cerró a los **1.022 ms**.
- «Calculando tu tope…» se vio en la hoja y en la fila.
- Después de guardar, la fila dice «Hasta $150.000».

Son cifras locales, solo de referencia: la base es la de producción, pero la red y el servidor son otros. **Los tiempos del preview los mide Claude en Chrome.**

## Revisión visual

Cubre 15 estados de la página y 11 hojas, en las seis medidas: 156 combinaciones. Entre los estados nuevos están el de «Calculando» con la hoja del pie y el de «Calculando» con la hoja de las deudas.

Resultado: 0 problemas. No hay scroll horizontal, todo va en Inter y hay un botón negro como mucho, a la vista. En celular no hay botones de menos de 44 px. Ninguna cifra termina en «…», las hojas caben sin barra propia y la consola no muestra errores.

Capturas a 390 × 844 en `docs/franco-operador/capturas-paso6/mi-perfil-18-dic/`. Los estados que cambian:
- `completo-390x844.png`: los 3 en lista y el paso 1 hecho.
- `aprobada-390x844.png`: los pasos hechos con preaprobación.
- `deudas-igual-abierta-390x844.png`: el tope afinado hecho.
- `lejos-390x844.png`: el paso 2 con la edad dicha, que nombra solo las deudas.
- `hoja-calculo-390x844.png`: «25 %» entero.
- `calculando-pie-390x844.png` y `calculando-deudas-390x844.png`: «Calculando tu tope…».

Lo que falta revisar a mano:
- El teclado real del celular y la franja del iPhone, en el teléfono de Fabrizio.
- El esqueleto en el preview, con la red de Vercel.

## Lo que sigue

Según el encargo, en este orden: D (el círculo, con sus frases por bloque y el tema sin modelo), el aporte en el chat, y la fase 0 corta de E y F.

Este reporte no necesita SQL.
