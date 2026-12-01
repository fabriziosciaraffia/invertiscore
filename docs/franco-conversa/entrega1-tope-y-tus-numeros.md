# Entrega 1 · La regla del tope y Tus números (01-dic-2026)

Rama `claude/franco-conversa`. Va a master junto con el 1,5 % de trámites cuando Fabrizio la recorra en el preview y la autorice.

## Respuestas cortas (antes de construir)

**8. Por qué «< UF 300» usaba solo la renta.** Era la entrada pensada para obra nueva: sin un pie ahorrado, se calculaba hasta dónde
llegaba la renta (crédito ÷ 80 %) y se decía «para eso necesitas un pie de UF X». Lo único que valía la pena conservar era decir qué
pie hace falta; eso ya lo hace «Lo que mejora tu resultado» («Con un pie de UF 300 pasas de 0 a N deptos»). Se cambió como se pidió.

**9. Las deudas.** Hoy: Ninguna → $0 · < $200 mil → $200.000 · $200–500 mil → $500.000 · +$500 mil → $750.000. Cada tramo se calcula con
su techo, que es lo prudente y los rangos son angostos; el único supuesto es el del último, que no tiene techo. Con el chip abierto
cada persona lo corrige. Propuesta, **sin aplicarla** (cambia cifras de todos los perfiles con deudas altas): dejar el último en
**$600.000** (el piso más un 20 %). Con $600.000, el caso de Fabrizio pasa de UF 2.980 a UF 3.700. Queda a decisión de Fabrizio.

**7.f. El cruce con los proyectos nuevos.** Por proyecto (y por tipología) hace falta: el precio en UF, el % de pie total, cuánto se
paga al firmar (reserva y promesa), el número de cuotas del pie y su monto (o la regla que lo da), la fecha de entrega y si hay bono
pie o descuento vigente. Con eso, la cuota mensual del pie de cada proyecto se compara con `cuotaPieCLP`, que ya se guarda en el perfil.

**10. B4 intermitente.** Se corrió 6 veces seguidas en un árbol limpio: 6 de 6 en verde, no se reprodujo. La falla del paso 18 tenía una
causa en el código: la respuesta «aceptada» devolvió `error: "oferta"` (oferta no encontrada) sobre una oferta que la línea siguiente
leyó como «presentada». `fila()` (`b4-servidor.ts`) usa `maybeSingle()`, que devuelve `data: null` **también cuando la consulta falla**
(un «fetch failed» pasajero de la red, el mismo que Sentry ya registra en los crons), y lo tomaba como «no existe». Arreglo: un error se
reintenta una vez (300 ms) y se registra; solo si vuelve a fallar responde como antes. Prueba nueva por comportamiento en el tier
INVIERTE-V2-E2 (§40): un cliente falso que falla la primera lectura → sigue (antes: «oferta»); con la base caída → se detiene en 2
lecturas. Verificada en rojo volviendo al código viejo.

## Lo que se construyó

1. **Las dos**: se cuenta el 85 % y la carga máxima pasa a 40 % (`regla.ts › CARGA_MAX_PCT.ambas`). Solo boletas sigue en 70 % y 35 %.
2. **Cinco tramos**: renta (en millones) < 1,5 · 1,5–2,5 · 2,5–3,5 · 3,5–6 · +6; pie (en UF) < 300 · 300–600 · 600–900 · 900–2.000 ·
   +2.000. La unidad va en el título. Chips de 44 px en el teléfono; a 360 px bajan a dos filas (renta) o tres (pie, con «Lo pagaría en
   cuotas»), sin quitar chips. Los ids que ya existían (`r4`, `p4`) conservan su valor: los perfiles guardados no cambian.
3. **Chips abiertos**: «+6», «+2.000», «+$500 mil» de deudas, «< 300» de pie y «+$500 mil» de la cuota muestran un campo opcional para el
   monto exacto. Sin escribir, se usa el valor del chip; fuera del rango del chip, también. Solo se guardan los montos de un chip abierto
   elegido.
4. **$300.000+ al mes** cuenta como sin tope, en el pedido del perfil y en el mapa.
5. **Las deudas a la vista**: con deudas que limitan, la fila dice «Por tu renta y tus deudas» y bajo su barra «Sin esas deudas: UF X».
6. **Copiado a todos lados**: Mi perfil y «Ajustar mis números» usan los mismos chips; el semanal, /deptos e Invierte reciben el tope
   (`precio_max_uf`, `tope_uf`), que ya no tiene techo. Revisado: ninguno tenía otro techo propio.
7. **Pie en cuotas**: «< UF 300» se calcula por pie (0 sin monto); el chip «Lo pagaría en cuotas» pregunta «¿Cuánto podrías poner al mes
   para el pie?» ($100 mil · $200 mil · $300 mil · +$500 mil, abierto), y «Ajustar mis números» la deja sumar con cualquier pie. La cuota se
   guarda en el perfil (`tope_supuestos.cuotaPieCLP` y en los chips; **no hace falta SQL**). Sin pie no se calcula ningún tope de nuevos
   y no se muestran deptos: «En un nuevo, la entrada depende de las condiciones de cada proyecto: guardo tu cuota de $200.000 al mes y te
   aviso cuando tenga proyectos que te calcen.», «Avísame» y «Volver a Tus números». Lo mismo en Mi perfil.

**Arreglado en el recorrido**: con un monto escrito, el perfil no se guardaba nunca («Armando tu perfil…» sin fin), porque el cierre
contaba «6 claves» en los números. Ahora valida los números. Y en Mi perfil sin pie, la oferta vieja de los nuevos ya no se repite.

## Recorrido en el teléfono (localhost de la rama, Meta bloqueado, 390 y 360 px)

| Caso | Tope | Deptos que alcanzan | Los 3 deptos del perfil |
| --- | --- | --- | --- |
| Fabrizio: +6, las dos, +UF 2.000, +$500 mil | UF 8.050 (limita la renta) | 4.062 de 4.488 | UF 1.617 · 1.207 · 1.641, bajo el tope |
| Fabrizio con los chips de antes (3,5–6, 900–2.000) | UF 2.980 («Sin esas deudas: UF 3.760») | 3.609 | — |
| El más alto escribiendo 15 millones y UF 5.000 | UF 20.930 (limita el pie) | 4.409 | los mismos 3, bajo el tope |
| Pie «< UF 300» sin monto | sin tope: mensaje de los nuevos | 0 (no se muestran) | Mi perfil: el mensaje, sin deptos |
| Lo pagaría en cuotas, $200.000, sin pie | sin tope: mensaje con su cuota | 0 (no se muestran) | Mi perfil: el mensaje, sin deptos |
| Medio sin deudas (2,5–3,5, 600–900) | UF 2.510 | 3.235 | los mismos 3, bajo el tope |

Al ajustar se conservan los deptos que la persona ya tenía si siguen calzando (decisión de la ronda anterior): por eso los tres son los
mismos en los tres perfiles con tope; en los tres casos están bajo el tope. Sin scroll horizontal en ninguna medida. Con el teclado
simulado (390 × 420), el campo del monto y «Listo» quedan a la vista; el teclado real del teléfono no se puede emular. En notebook
(1210 × 615, 1366 × 650) y escritorio, «Listo» y «Seguir» a la vista.

## Pruebas

§31 del tier ASESORIA, escrita en rojo antes del código, más las actas de §1, 13, 14, 24 y 30.5 (las guardas que fijaban el código de
antes). 23 mutaciones: 21 rojas a la primera; una equivalente (anotada); una verde que llevó a sumar el caso de la palanca de Mi perfil,
y quedó roja. Más la §40 de INVIERTE-V2-E2 (la lectura que falla).

## Segunda vuelta (01-dic-2026)

1. **«< UF 300» pide el monto**: al elegirlo aparece el campo «Tu pie en UF, de 1 a 299», que entra a la vista y toma el foco, con la
   nota «Si no tienes pie, elige «Lo pagaría en cuotas».». «Listo» no avanza sin un monto válido (los números se validan enteros). Con
   UF 250: tope UF 1.040, 72 usados que convienen en todo Santiago y 63 cerca del metro.
2. **Deudas «+$500 mil» = $600.000**. No había ningún perfil guardado con ese chip ni con deudas de $500.000 o más (ni de personas ni de
   prueba): no hubo nada que recalcular. El caso de Fabrizio con los chips de antes pasa de UF 2.980 a **UF 3.700** («Sin esas deudas: UF
   3.760»).
3. **Mi perfil sin pie**: en la banda, en vez de «UF 0» y «Puedes comprar hasta aprox.», va su tipo de perfil y la frase **«Con tu pie de
   hoy todavía no alcanza para un usado.»** (el mismo tono corto de la pantalla; sin número).
4. **Master**: la rama se rebasó sobre master, que ya traía el arreglo del tier SEMANAL de `claude/arriendo-banda-estricta`; el mío se
   descartó.

| Caso (390 y 360 px) | Tope | Usados que alcanzan | Mi perfil |
| --- | --- | --- | --- |
| Fabrizio: +6, las dos, +UF 2.000, +$500 mil | UF 8.050 | 4.062 | tres deptos bajo el tope |
| Fabrizio con los chips de antes | UF 3.700, «Sin esas deudas: UF 3.760» | 3.739 | — |
| 15 millones y UF 5.000 escritos | UF 20.930 | 4.409 | tres deptos bajo el tope |
| «< UF 300» con UF 250 | UF 1.040 | 72 (63 cerca del metro) | sin deptos en las tres comunas guardadas de la cuenta de QA; la palanca: «Con un pie de UF 300 pasas de 0 a 3» |
| «< UF 300» sin monto | — («Listo» no avanza) | — | — |
| Lo pagaría en cuotas, $200.000 | sin tope: el mensaje de los nuevos | 0 | la frase sin número y el mensaje con la cuota |
| Medio sin deudas | UF 2.510 | 3.235 | tres deptos bajo el tope |

Pruebas: §32 en rojo antes del código (8 fallas) y 9 mutaciones, las 9 rojas.

## Tercera vuelta (01-dic-2026, recorrido de Claude en el preview)

1. **«Las dos»** ya no muestra la nota de boletas (70 %): «Con boletas y contrato, los bancos suelen contar solo una parte de lo que ganas
   a honorarios. Uso el 85 % de tu renta para no prometerte de más.». La de boletas queda igual. Revisado: el texto del 70 % solo estaba
   en esa nota; «¿Cómo lo calculé?» ya decía «el 85 % de $3.500.000», y Mi perfil y «Ajustar mis números» usan las mismas notas.
2. **El contador** cuenta el pie solo completo: con «Lo pagaría en cuotas» sin la cuota dice «5 de 6», y al elegir el chip la pregunta de
   la cuota entra a la vista (igual que el campo de «< UF 300»).
3. **La pantalla de cuotas**: «Avísame» es el principal y «Volver a Tus números» el secundario. El mapa ya no dice «0 de los 4.488 te
   calzan»: vuelve el contador general («4.488 de 18.979 convienen»), en una sola pastilla. **«Avísame»**: con cuenta, guarda el perfil
   con el aviso (y la cuota) y lleva a **Mi perfil de inversión** («Con tu pie de hoy todavía no alcanza para un usado.», el mensaje de
   los nuevos, «Listo: te aviso cuando sume los deptos nuevos.» y «Con un pie de UF 300 pasas de 0 a 205 deptos cerca del metro»). Sin
   cuenta, abre la hoja de crear cuenta («Tu perfil está listo. Crea tu cuenta gratis y te lo muestro.»); al crearla, el perfil se guarda
   y lleva a Mi perfil. Antes, sin cuenta, decía «Listo: te aviso» sin guardar nada. Lo que falta del recorrido para guardar el perfil va
   con lo más simple (sin tope de aporte, cerca del metro, sin lupa); «Ajustar mis números» lo cambia después.

Pruebas: §33 en rojo antes del código y 12 mutaciones, las 12 rojas. El camino sin cuenta se probó hasta la hoja de crear cuenta; crear
una cuenta nueva para ver la vuelta no se hizo (sería una cuenta real): la vuelta es la misma que con cuenta y la fija el tier.
