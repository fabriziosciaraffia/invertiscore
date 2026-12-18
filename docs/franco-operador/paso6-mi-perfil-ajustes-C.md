# Mi perfil · los dos ajustes de la parte C (18-dic-2026)

Rama `claude/recorrido-p1`, commit **2a157c5c**. Todos los gates en verde en un árbol limpio: tsc, typecheck:scripts, lint completo, build, QUICK 209 de 209 (la marca quedó), B4 y banco 57/57. Subido a la rama y con el preview en READY (`dpl_3N4LN6XgN9dP52uc4sBHMyex3eP4`). Nada va a master.

## 1. «Preaprobación del banco» con una aprobada vigente, sin «Cambiar»

**Es a propósito.** Con una preaprobación aprobada, la fila la manda el documento: el valor sale de la preaprobación, no de lo que dijo la persona, y un «Cambiar» la dejaría escribir algo que contradice al banco.

Por eso agregué la línea bajo el texto, con su acción:
- «Si tu preaprobación cambió, sube la nueva.»
- Enlace «Subir la nueva», que lleva a `/invierte/preaprobacion?subir=1`.

Sin una aprobada (o con un «Sí» sin documento), la fila sigue como antes: con «Cambiar» y sin la línea.

Captura: `capturas-paso6/mi-perfil-18-dic/aprobada-abierta-390x844.png`.

## 2. «Hoy hay N deptos que convienen dentro de ese monto»

**Qué abría el botón:** el mapa con las comunas de la persona que están en el mapa, el tope como precio máximo y Comprar en su plazo. **La tarjeta, en cambio, contaba todo el mapa.** En la muestra, la tarjeta decía 4 y el botón abría 3.

**Cómo queda:** la tarjeta y el botón cuentan el mismo conjunto, con el mismo redondeo del tope que usa el filtro del mapa (`Math.round`).
- **Con comunas que tienen alguno que conviene:** «Hoy hay N deptos que convienen en Ñuñoa, San Miguel y Estación Central dentro de ese monto.» Con más de tres comunas dice «en tus N comunas», y con uno solo, «1 depto que conviene».
- **Si en sus comunas no hay ninguno** (y también sin comunas, con «metro» o con «el que convenga»): «… en todo Santiago dentro de ese monto.» En ese caso el botón abre todo el mapa.
- **El estado de la página** («te alcanza» o «no te alcanza») sigue mirando todo el mapa, como antes.

**Prueba:** tier MI-PERFIL §14, con 10 mutaciones en rojo. Para cada forma de buscar, compara la cuenta de la tarjeta con el filtro del mapa aplicado a la URL del botón, más un caso del redondeo con topes con decimales.
