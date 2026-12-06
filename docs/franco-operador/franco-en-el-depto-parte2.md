# Franco dentro del depto · parte 2 — simular con el motor (06-dic-2026)

Rama `claude/franco-en-el-depto-p1`. Acta del encargo de Fabrizio en dos mensajes, «parte 1 recibida» (A–B) y «mensaje 2 de 2»
(C–G). Lo fija el tier FRANCO-DEPTO (`scripts/eval/golden/franco-depto-catch-test.ts`, §1–§6) y su anexo de la simulación
(`franco-depto-sim-catch-test.ts`, §7), los dos dentro del QUICK y a cero tokens.

## A · Correcciones a la parte 1

- **A1 · Cuánto me queda.** «Se arrienda en $X. Pagas $Y de dividendo y $Z de gastos: te quedan $W al mes.» Con flujo negativo:
  «… pones $W al mes de tu bolsillo.» Las tres cifras son las de la pantalla (`d.num`), los gastos son `gastosTotal`.
- **A2 · Dónde queda.** La dirección que muestra el informe, la comuna y el botón a la publicación. La regla de quien firmó no cambia.
- **A3 · Me alcanza.** Ya no manda al mapa. Sin renta o sin pie, los pide con el campo guiado de monto (no pasa por el modelo),
  responde el tope contra este depto y guarda en el perfil con las reglas de siempre (fuente «dicho»).
- **A4 · La frase provisoria.** «Eso todavía no puedo responderlo aquí. Sí puedo decirte cuánto te queda al mes, qué gastos tiene o
  cuál es su mayor riesgo.» en una sola burbuja, con las sugerencias a la vista.

## B · Simular con el motor

- Módulos: `depto/simular.ts` (puro: pedidos, casos raros, tarjeta, qué se guarda), `depto/motor-sim.ts` (el mismo motor de la
  pantalla: `recomputeResultsForLegacy` con la UF congelada, la mediana del snapshot y la fecha del informe; en Mis deptos, los datos
  fijos de la ficha y la sonda para «al mes»), `depto/prompt-sim.ts` + `depto/lector-sim.ts` (Haiku lee la frase escrita y devuelve
  una ficha cerrada; sin ficha leen las reglas), `components/franco/TarjetaSimulacion.tsx` (lámina 12b).
- La tarjeta muestra solo las filas que cambian, y el chip «Pasa a X» solo si el veredicto cambia.
- Tras un pie o un plazo: «Lo calculé con el mismo motor del informe. ¿Dejo ese pie en tu perfil?» · «Sí, cámbialo» / «Era solo una
  prueba». La tasa se ofrece guardar solo con preaprobación. Precio, arriendo y subsidio no se guardan nunca.
- Tras un precio, «Invertir con Franco» una sola vez y solo si el depto no está firmado.
- Encadenar suma al cambio anterior y lo dice («Lo sumé a lo que ya habías cambiado, …»); «Vuelve al original» borra todo.
- Lo pedido igual a lo que ya se ve: «Es el que ya usa el informe / ya estás viendo, así que las cifras no cambian.» Lo que cae
  justo en la base: «Con eso quedas en las cifras del informe.»

### Casos raros (frase y valor válido más cercano)

| Caso | Frase | Botón |
|---|---|---|
| Pie mayor que el precio | «Ese pie es más que el precio: el depto cuesta UF P. Lo más que puedes poner es el precio entero, al contado.» | Simular al contado |
| Pie bajo el mínimo | «El banco financia hasta el 80 % del precio, así que el pie mínimo para este depto es X.» | Simular con X |
| Plazo por la edad | «Con tu edad, el banco presta hasta N años.» (sin edad: «Los bancos prestan hasta 30 años.») | Simular a N años |
| Plazo bajo 5 | «Los bancos no prestan a menos de 5 años.» | Simular a 5 años |
| Tasa absurda (fuera de 2–10 %) | «Una tasa de T está fuera de lo que dan los bancos: el informe usa T0.» | Simular con 10 % / 2 % |
| Arriendo absurdo (fuera de 0,4×–2,5×) | «Ese arriendo está muy lejos de lo que se paga por deptos parecidos: este se arrienda en $A.» | Simular con el borde |
| Precio sobre el publicado | «Eso es más de lo que piden: está publicado en UF P.» | Simular con UF P |
| Rebaja de más del 30 % | «Una rebaja de más del 30 % no es realista para este depto.» | Simular con 30 % de rebaja |
| Subsidio en un usado | «El subsidio a la tasa es solo para deptos nuevos en primera venta, y este es usado.» | — |
| Subsidio sobre el techo | «El subsidio a la tasa es para deptos nuevos de hasta UF 6.000, y este cuesta UF P.» | — |
| Subsidio ya aplicado | «Este depto ya está calculado con la tasa con subsidio, T.» | — |

Si la propuesta lleva al mismo cálculo que ya se ve, la frase suma «Es el que ya usa el informe…» y no hay botón.

## Revisión visual (06-dic-2026)

Informe real de cuenta de prueba (`e5e34d31`, San Miguel, COMPRAR con flujo negativo), sesión local, seis medidas. Tarjeta sin
cifras cortadas a 390 y 360, botones de 44 px, solo Inter, sin scroll horizontal, consola limpia, «Era solo una prueba» y Escape.
Encontró tres fallas, corregidas y fijadas en el tier con mutación en rojo:

1. **La ventana abierta se cortaba arriba** en los notebooks (−25 px a 1280 × 610): su alto máximo no descontaba el aviso de
   cookies. Ahora `max-height: calc(100dvh - var(--fd-abajo) - 24px)` (y `- 48px` en el PC).
2. **La pregunta quedaba oculta bajo sus botones**: el hilo bajaba al llegar el mensaje, antes de que crecieran el texto, la tarjeta
   y los botones. Ahora un `ResizeObserver` lo mantiene abajo.
3. **Cada toque de sugerencia del depto pagaba una lectura de Haiku** (19 lecturas, US$ 0,0009, en un recorrido sin una frase
   escrita): `esSugerencia` solo conoce las del mapa y la guarda vieja miraba el texto de la ruta, no lo que hacía. Ahora la ruta
   decide con `vaAlLectorSim` (pura), y el tier la prueba con los toques reales de los tres veredictos, el campo guiado y un botón.

## Mutaciones

59 mutaciones en rojo: cada tipo de simulación, encadenar, volver, el chip, el «antes» = pantalla, solo lo que cambia, cada caso
raro, igual y vuelve-a-base, las protecciones del perfil (precio, rebaja, arriendo y subsidio escribiendo; tasa sin preaprobación;
guardar otra cosa que el pie), la ruta escribiendo una tabla, Invertir una vez, el lector (ficha, ficha inválida, tope, campo
guiado, costo sin anotar, otra llamada al modelo), la sonda de Mis deptos, A1, A3, A4, la sugerencia del pie, y las siete de la
revisión visual. Una guarda se descartó por mal diseñada («guardables abiertos»: mutaba código muerto).

## D · Una cuenta de prueba con un depto en Mis deptos sin firmar una orden real

Ver el reporte del 06-dic-2026. Resumen: la cuenta `qa-invierte` ya tiene uno (`4f543801…`, elegido, con una orden marcada
`es_prueba`), pero la usa el gate B4. Para otra cuenta basta una fila en `inv_deptos` copiada de esa (SQL en el reporte) más el
acceso a Invierte (lista de Invierte o de la asesoría): la página de Mis deptos no mira `inv_ordenes`.

## F · «Lo que ve Franco» en el informe con crédito (diagnóstico, no se construye)

Hoy no se muestra en el informe: vive solo en Invierte con Franco. La lectura sale de `lecturas_franco` (una por aviso, compartida),
generada sobre la publicación leída por el carril de Invierte (60 por hora, su propia bitácora: no gasta el cupo de 30 del mapa).
Falta: el bloque en el informe que lea la lectura vigente, el permiso para dueños del análisis sin orden, un origen «informe» en
el carril y decidir si comparte sus 60 por hora; el costo de una lectura nueva ronda US$ 0,15. El rango de oferta queda fuera.
