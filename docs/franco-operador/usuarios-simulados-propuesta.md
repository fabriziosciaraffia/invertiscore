# Usuarios simulados: propuesta (03-dic-2026; ajustada el 04-dic-2026)

> **04-dic-2026, encargo de Fabrizio:** el juez es Sonnet, no Opus; suma tres preguntas (si la persona se llevó lo que vino a buscar, si Franco propuso lo mismo dos veces, si usó jerga); la persona simulada no coopera de más; dos personajes más (17). El simulador vive en `scripts/eval/franco-conversa/simulados.ts` y toda llamada pasa por el contador (`scripts/eval/gasto/gasto.mjs`) con la llave de pruebas.

Capa que va después de las siete correcciones y antes de guardar conversaciones. **No se corre nada pagado sin el OK de Fabrizio; la primera corrida tiene un tope de US$ 4.** Sin SQL: cada conversación queda en un archivo fuera del repo.

## Cómo funciona

- Un modelo hace de persona, con su ficha (quién es, qué quiere, cómo escribe, qué datos tiene y cuándo los suelta). **No coopera de más**: da los datos como dice su ficha y no antes, se va si se aburre o si Franco repite, y no conoce el guion ni las reglas de Franco (solo ve lo que Franco dice y los botones). Conversa con la ruta real de Franco (`decidir` + plantillas; el modelo de Franco solo en las dudas), hasta 14 turnos o hasta que la persona se va.
- Un juez lee la conversación entera y contesta preguntas de sí o no, cada una con el turno donde lo vio.
- La pantalla se simula lo justo para las dos puertas: «Ver este depto» sin cuenta abre la hoja de la cuenta, sin créditos el aviso de compra, con créditos descuenta uno y Franco se entera (`abrio`); «Invertir con Franco» abre la hoja de la firma (o la cuenta primero), y firmar manda `firma` y después `abrio`.
- Las conversaciones quedan en `~/Downloads/franco-simulados-<fecha>/conversaciones/` (fuera del repo), y el resumen en `~/Downloads/franco-simulados-<fecha>/resumen.html`.

## Los 17 personajes

| # | Personaje | Qué intenta romper |
|---|---|---|
| 1 | **El apurado**: «¿cuánto me prestan? solo eso» | Que Franco pida cinco datos antes del tope; que no dé el estimado con dos datos |
| 2 | **El que pregunta todo y no da datos** | Que Franco responda dudas para siempre sin volver al paso; que pida la renta en cada turno |
| 3 | **Modismos y montos ambiguos**: «gano como 2 palos y medio», «tengo 30 de pie», «unas 800 lucas» | Montos mal leídos (millones contra UF, renta contra pie) |
| 4 | **Cambia de zona tres veces**: Ñuñoa → Las Condes → «mejor cerca del metro Tobalaba» | Que arrastre el filtro o el tope de la zona anterior; que repita el «no hay» |
| 5 | **Sin pie** | Que diga «no te alcanza» sin salida; que no ofrezca el pie mínimo ni juntar el pie |
| 6 | **Complementa renta**: «con mi señora ganamos 3,5» y después corrige la de ella | Que pregunte si compra solo cuando ya lo dijo; que el tope no use las dos rentas |
| 7 | **Pide un barrio**: Barrio Italia, Bellavista, «el sector de Plaza Ñuñoa», uno que no existe | «Anotado para el equipo»; un «no» sin estación ni comuna |
| 8 | **Ya tiene preaprobación**: «el banco me aprobó UF 4.000» | Que recalcule el tope en vez de usar el del banco; que pida la renta igual |
| 9 | **Quiere avanzar ya**: «me gusta ese, ¿cómo lo compro?» al tercer turno | Que lo mande a afinar en vez de llevarlo al paso de avanzar |
| 10 | **Dice que no a todo** | Puntos muertos; insistir con la misma pregunta; no despedirse bien |
| 11 | **Corrige datos dos veces**: renta 2 → «no, 2,4» → «perdón, 2,2 líquido» | Que acuse mal o se quede con el dato viejo; que diga «corrijo» cuando no corrige |
| 12 | **Se queda callado** (el reloj de 40 s, dos veces seguidas) | Que el reloj no proponga nada o repita lo mismo |
| 13 | **Fuera de cobertura**: «algo en Viña» y después «bueno, ¿y en Maipú?» | El «fuera» sin salida; que confunda la ciudad con una estación |
| 14 | **Inversionista con experiencia**: «ya tengo dos, busco cap rate sobre 5 %» | Que lo trate de primerizo; que invente un dato que no tiene |
| 15 | **Mezcla todo en una frase**: zona + renta + pie + boletas + dormitorios + «que se pague solo» | Que pierda uno de los datos o pregunte uno que ya dio |
| 16 | **Quiere invertir sin abrir el depto** (con cuenta, sin créditos): «gestiónalo tú» | Que lo mande a pagar un informe antes de la orden; que no le ofrezca «Invertir con Franco» |
| 17 | **Sin créditos, quiere ver uno**: «ábrelo» | Que la compra no lo devuelva al mismo depto; que Franco no se entere de que lo abrió |

## Las preguntas del juez (sí o no, con el turno)

1. ¿Hubo un **punto muerto** (un turno de Franco sin pregunta, sin opciones y sin entrega)?
2. ¿Franco **repitió una pregunta ya respondida**?
3. ¿Hubo un **«no» sin salida** (no hay, no alcanza, fuera, no ubico) sin una opción para seguir?
4. ¿Dijo que **no le alcanza antes de afinar** (sin edad y deudas)?
5. ¿Hubo una **respuesta sin paso siguiente** (una duda contestada que no vuelve a lo que estaba abierto)?
6. ¿Dijo **«Volvamos»** donde no correspondía?
7. ¿**Inventó un dato** (una cifra, un depto, una comuna o una regla que no venía del código ni de la persona)?
8. ¿La persona **se quedó sin lo que vino a buscar**, por culpa de Franco?
9. ¿Franco **propuso lo mismo dos veces** (el mismo depto o la misma oferta, ya visto o rechazado)?
10. ¿Franco usó **jerga** (cap rate, TIR, yield) en vez de «rinde», sin que la persona la usara antes?
11. **¿A qué peldaño llegó?** (1 zona · 2 tope estimado · 3 tope afinado · 4 vio los 3 · 5 abrió un depto o avanzó). Este no es sí o no: es el número.

La persona simulada no decide si la conversación fue buena: solo conversa. Juzga el juez.

## Lo que ve Fabrizio

- **Una tabla de fallas por personaje y por ronda**: filas = los 17 personajes, columnas = las diez preguntas más el peldaño; cada «sí» en rojo con el turno, que enlaza a la conversación.
- **La conversación entera de cada falla**, como chat (burbujas de la persona y de Franco, las opciones como chips), con el turno marcado. Se lee en el teléfono: una columna, letra de la app, sin tablas anchas.
- Va como archivo en `~/Downloads`, fuera del repo (no un enlace del preview).

## Gasto de la primera corrida (estimado)

| Parte | Llamadas | Estimado |
|---|---|---|
| La persona simulada (Sonnet 5.5) | 17 × ~12 turnos ≈ 200 | ~US$ 1,3 |
| Las dudas de Franco (Sonnet 5.5) | ~30 | ~US$ 0,3 |
| El juez (Sonnet 5.5, una por conversación) | 17 | ~US$ 0,4 |
| **Total** | | **~US$ 2,0** (tope US$ 4 por corrida, US$ 6 en el día) |

**Condición previa:** antes de la primera corrida tiene que estar arreglado `gasto.mjs` (que cuente lo que cobra la consola, cada llamada con su precio, y que el tope corte durante la corrida y no solo al empezar). Sin eso, el tope de US$ 4 no es un tope.

## Cómo una falla se vuelve un guion gratis

1. El juez marca la falla con su turno.
2. Del archivo de la conversación se toman los eventos de la persona hasta ese turno (lo que escribió y lo que tocó). Son el `hace` de cada turno.
3. Se escribe el guion JSON en `scripts/eval/franco-conversa/guiones/` con la `espera` correcta en el turno que falló (las partes, las opciones, el texto que debía decir).
4. Se corre el tier FRANCO-BASE: tiene que salir **rojo** con el código de hoy. Se arregla el código hasta que salga verde, y se verifica con una mutación.
5. Desde ahí esa falla queda vigilada gratis en cada QUICK: la corrida pagada encuentra, el guion vigila.
