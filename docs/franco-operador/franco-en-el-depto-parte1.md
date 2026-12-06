# Franco dentro del depto · parte 1 de 4 (06-dic-2026)

La barra en las dos pantallas y lo que el informe ya muestra. Base: `franco-en-el-depto-fase0.md` (11 recomendaciones aprobadas) y las
láminas 12 y 12b. Sugerencias: «Tres que ya responde» (decisión de Fabrizio).

## Lo construido

- **La barra** (`src/components/franco/BarraDepto.tsx`, `barra-depto.css`), montada sin SSR (`BarraDeptoPerezosa`):
  - en `/analisis/[id]` (también con `?desde=invierte`), solo para el dueño, nunca en el demo ni en renta corta;
  - en `/invierte/depto/[avisoId]`, junto al botón de WhatsApp, salvo en la etapa `no_avanza`;
  - detrás del mismo interruptor del chat (`barraDeptoVa` → `accesoAsesoriaDe`: habilitada y prueba). La ruta responde 404 a los demás.
  - Plegada: el último mensaje de Franco, una sugerencia y el campo. Abierta: el hilo con su scroll adentro y tres sugerencias. Se
    pliega con la ✕, Escape o tocando afuera. La página reserva abajo el alto de la barra plegada (no tapa el botón principal ni el de
    WhatsApp), y la barra va encima de la acción fija de los detalles desde Invierte y del aviso de cookies.
- **Una sola conversación con la del mapa**: misma clave (`franco_conversacion`) y mismo estado. Al montarse manda `en_depto`; la
  primera vez por depto Franco saluda (`deptosSaludados`). Al volver al mapa sigue donde quedó.
- **`datosDelDepto`** (`src/lib/franco-conversa/depto/datos-servidor.ts`): la única puerta. El navegador manda solo el id; el servidor
  verifica que es de la persona (análisis suyo; o aviso entre lo abierto Y elegido en SUS Mis deptos) y recién ahí arma el
  `DeptoAbierto`. Si no, la `TarjetaPublica` (lo del pin). La lista de abiertos se arma en cada turno.
- **Respuestas por código** (`responder.ts`), cero tokens: el bloque depto de la ruta corre antes del lector y del modelo.

## Las frases exactas (informe real de la cuenta de prueba, Providencia, COMPRAR 90)

| Pregunta | Respuesta |
|---|---|
| (al abrir) | Ya tienes este depto abierto. Pregúntame lo que quieras de él. |
| ¿Cuánto se arrienda? | Se arrienda en $3.864.000 al mes. |
| ¿Cuánto es el dividendo? | El dividendo es $1.882.166 al mes. |
| ¿Cuánto me queda al mes? | Se arrienda en $3.864.000 y el dividendo es $1.882.166. Te queda +$1.334.344 al mes. |
| ¿Cuánto rinde? | Rinde 9,5 % al año, antes de gastos. |
| ¿Cuánto necesito para partir? | Para partir necesitas $127.709.201: el pie de $97.732.292, $9.773.229 de gastos de compra y $20.203.680 de puesta a punto. |
| ¿Qué gastos tiene? | Además del dividendo, tiene $647.490 al mes en gastos. Son contribuciones $226.270, vacancia $193.200, corretaje $80.500 y otros $147.520. |
| ¿Cuál es el mayor riesgo? | Lo que más pesa en contra es la plusvalía: la comuna ha subido 2,9 % al año. |
| ¿Por qué dice COMPRAR? | Dice COMPRAR con 90 de 100. Lo que más pesa a favor es lo que rinde: 9,5 % al año antes de gastos, sobre el 4,4 % de la comuna. |
| ¿Qué ve Franco? | Todavía no tengo leída la publicación de este depto. |
| ¿Me alcanza? (sin renta ni pie) | Para saberlo me faltan tu renta y tu pie. Cuéntamelos en el mapa y te digo si este te alcanza. [Ir al mapa] |
| ¿Dónde queda? | Queda en Providencia. Aquí tienes la publicación. [Ver la publicación] |
| ¿Qué hago ahora? (con acceso a Invierte) | Si te convence, yo gestiono la compra para que cierres en las mejores condiciones. Si no, sigue mirando en el mapa. [Invertir con Franco · Sin costo · firmas la orden] [Seguir mirando] |
| ¿Qué hago ahora? (ya firmado) | Ya está en Mis deptos: la compra la llevo yo. Lo que te toca está en «Lo que sigue». |
| Simular, comparar, ofertar o cualquier otra cosa | **Eso todavía no puedo responderlo aquí.** |
| Un depto que no es suyo | Ese depto no lo tienes abierto, así que solo te puedo decir lo de su tarjeta… |

## Tier FRANCO-DEPTO, verificado en rojo por mutación

| Mutación | Resultado |
|---|---|
| Saltarse la verificación de dueño del análisis | ROJO (§2: sale «abierto» un depto ajeno) |
| Mis deptos sin la lista de abiertos | ROJO (§2) |
| Mis deptos sin la consulta por dueño | ROJO (§2: el depto elegido por OTRA persona sale con sus datos) |
| Mis deptos sin ninguna de las dos | ROJO (§2) |
| `pctInforme` sin coma decimal | ROJO (§1) |
| El desglose sin `vacanciaMeses` | ROJO (§3: arriendo − dividendo − gastos ≠ lo que queda) |
| «Invertir con Franco» ofrecido dos veces | ROJO (§1) |
| Ofrecerlo con el depto firmado | ROJO (§1) |
| Simular mapeado a otro tema | ROJO (§1) |
| El saludo repetido | ROJO (§1) |
| El bloque depto detrás del lector | ROJO (§4) |
| El informe sin el interruptor | ROJO (§6) |
| Sugerencia de 36 px | ROJO (§6) |
| Sin la reserva de abajo | ROJO (§6) |

## Lo que quedó fuera

- Simular (parte 2), preguntas libres y comparar (parte 3), ofertar (parte 4): responden «Eso todavía no puedo responderlo aquí.»
- Mis deptos con datos reales: ninguna cuenta de prueba tiene un depto elegido y firmar está prohibido. Se revisó con
  `/dev/invierte-v2/depto?etapa=listo&confirmada=1&barra=1` (cifras de muestra del motor fijo) y las respuestas que arma el código
  real sobre esas cifras (`scripts/eval/franco-depto/respuestas-muestra-b.ts`).
- «Qué ve Franco» con una lectura real: ninguna cuenta de prueba la tiene; lo cubre el guion del tier.
