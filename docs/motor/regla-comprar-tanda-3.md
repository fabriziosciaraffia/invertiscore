# Regla de Comprar — tanda 3 (13-dic-2026): mapa, tarjeta, comparación, Guardados y capa Negociar

Lugares 1, 2, 3, 7, 18 y 19 de `regla-comprar-diseno.md` §D. **Todo detrás del interruptor**: con la fila `config.regla_comprar`
ausente (como hoy), cada pantalla y cada respuesta es la de antes. Los textos son los de las láminas 19 y 19a.

## Qué cambia con la regla encendida

- **Mapa y capa Negociar** (lugares 1 y 18): la noche se pide con `regla` (`explorar_mapa_todos`, ya aplicada). En una combinación
  calculada (otro pie, plazo o tasa) la clase de cada usado sale de la noche con la regla (`regla-comprar/mapa.ts › clasesDeLaRegla`,
  `portal-cache.ts › clasesReglaDeLaNoche`); la combinación aporta solo lo que se pone al mes. Orden: el de hoy, por el puntaje, sin
  mostrarlo.
- **Tarjeta** (lugar 2, láminas 19 y 19a): chip «Comprar» / «Ajustar» / «No conviene» sin puntaje; con perfil, el titular y la segunda
  línea de un Comprar; cuatro celdas Publicado · Arriendo estimado · Rinde al año (bruto) · Pones al mes (sin signo) o Te sobran al mes
  (con «+»); el gris por aporte; un Ajustar con rebaja de 15 % o menos dice «Conviene desde UF X», con más no dice precio.
- **Pines en gris por aporte**: un Comprar en que se pone más de lo que dice el perfil. Sin perfil, con el aporte libre o con
  «Muéstrame todos», en color. Con un plazo del perfil menor que 30 la lista la arma el servidor a ese plazo
  (`perfil-servidor.ts › grisesAlPlazoDelPerfil`), para que pin y tarjeta digan lo mismo.
- **La sonda** (`/api/explorar/recalcular`): el veredicto es el nivel y no cambia con el pie ni el plazo; solo se recalcula lo que se
  pone al mes. El puntaje no viaja.
- **Comparación del mapa** (lugar 3): «Veredicto» sin puntaje; gana primero el nivel y después lo que se pone al mes, «con el que pones
  menos al mes». `/api/explorar/pines` lee `nivel_activo` y `rebaja_comprar_pct` con la regla.
- **Guardados** (lugar 7): la línea «Comprar · Pones al mes $78.000», la tabla sin puntaje y la fila en gris con su razón.
- **Lista del mapa** (lugar 19): los mismos chips y lo del mes.

## Pruebas

Tier REGLA-COMPRAR, propiedades 5 a 9 (`scripts/eval/golden/regla-comprar-catch-test.ts`). Verificado en rojo con 20 mutaciones, una
por vez, restaurando el archivo después de cada una:

| Prop. | Mutación | Rojo |
|---|---|---|
| 5 | el chip de la regla vuelve a dibujar «· score» | sí |
| 5 | `VeredictoDelPin` con la regla vuelve al chip con puntaje | sí |
| 5 | la fila «Veredicto» de la comparación vuelve a sumar «· score» | sí |
| 5 | Guardados con la regla conserva el puntaje | sí |
| 5 | la sonda con la regla devuelve el puntaje | sí |
| 5 | apagada, la tarjeta pierde el chip de hoy con su puntaje | sí |
| 6 | `<` por `<=` en el gris (justo en el aporte, gris) | sí |
| 6 | el gris ignora «Muéstrame todos» | sí |
| 6 | los pines no miran «Muéstrame todos» | sí |
| 6 | la frase del gris cambiada | sí |
| 7 | sin `Math.abs` («$-78.000») | sí |
| 7 | «Te sobran» sin «+» | sí |
| 7 | las celdas en otro orden | sí (al primer intento quedó verde: el guard miraba la última aparición de cada rótulo; ahora compara la secuencia entera) |
| 8 | el precio objetivo con rebaja de más de 15 % | sí |
| 8 | otro redondeo que `precioRecomendadoUF` | sí |
| 8 | la tarjeta usa `neg.p` sin pasar por el tope | sí |
| 9 | reponer «el que menos te pide al mes» | sí |
| 9 | el nivel deja de ganar primero | sí |

**Foto de las rutas con la fila ausente** (`scripts/analisis/regla-comprar/09-foto-rutas-apagado.ts`): dos servidores de desarrollo,
misma base, sin sesión. Contra la rama antes de la tanda 3 (338311bb), 10 de 10 respuestas idénticas byte a byte (la noche abierta en
sus tres partes, «Si negocias», los pines de una comparación a pie 20 y 30, y lo que responden sin sesión `/api/explorar`,
`/api/explorar/negociar`, `/api/explorar/recalcular` y el dashboard). Contra master (878cc1af), las mismas 8 que existen allá,
idénticas (`/api/explorar/pines` todavía no está en master). La foto de las funciones de la base (`08-foto-mapa-apagado.ts`) también
sale idéntica. Las rutas con sesión no se fotografiaron (no hay cuenta de prueba en este camino): las cubre la propiedad 11, que exige
el mismo pedido de antes con la regla apagada.

## El QUICK y las guardas que leen la forma de las llamadas

El primer QUICK completo sobre la rama con master salió con 21 fallas duras. Ninguna era un cambio de lo que se ve con la regla apagada: eran guardas que fijan la forma exacta de una llamada (`respuestaDeLaNoche(…, { …, parte: parteDelPedido(sp) })`, `nocheExplorar(pie, 30, sp.get("s"))`, `{ conCapa, turnos, quien: user.id }`) y la tanda les sumó la regla.

- **Código:** las llamadas a la noche pasaron de `regla ? nocheExplorar(…, true) : nocheExplorar(…)` a una sola llamada con `regla` como argumento, y las respuestas usan `...conRegla(regla)` (que no agrega nada apagada). Mismo pedido y misma clave de caché que antes con la regla apagada: `argRegla` sigue decidiendo la clave.
- **Guardas reescritas (18), cada una con su acta del 13-dic-2026 y verificada en rojo rompiendo lo que vigila, no la forma:** EXPLORAR §10 (dos), EXPLORAR-PORTAL §7, PUERTA-E §2, CONVIENEN-UNO §3, EXPLORAR-NEGOCIAR §1 (la ventana del chip llega a la franja de siempre pasando por la de la regla), FRANCO-CELULAR §10, COMPARAR-MAPA §5, PRECIO-BAJO-BORDES §d, EXPLORAR-PASADA §3 y §9, EXPLORAR-PASADA-0411 §1 (dos), EXPLORAR-TURNOS §2 (dos rutas), EXPLORAR-TODOS §5, PUERTA-B-DASHBOARD §2. Las mutaciones: sacar el sello, prender las cifras sin cuenta, calcular sin turnos o sin capa, ignorar el sello en la caché, quitar los grises de Franco, la frase apagada, las ventas de los guardados, «No conviene a este precio» y los guardados de la casa. Las 18 dan rojo.
- **CONFIG-PUBLICA §6:** no era de la tanda. La rama trae `ufGuardada(admin)` de Invierte con Franco (115d9dd1, lee `config`) y master trajo otra `ufGuardada(f, …)` pura en el lector abierto; el censo, que va por nombre, tomó la segunda por la primera. La de Invierte (un solo llamador, en su archivo) pasó a llamarse `ufDeLaConfig`; el censo la encuentra y da rojo si recibe un cliente de sesión.

## Revisión visual

`/dev/regla-comprar?caso=…` (404 en producción; visible en dev y en el preview), con datos armados y sin leer la base:
`dentro · siete · gris · gris-todos · sobra · ajustar · ajustar-sin · no · comparar · lista · guardados · apagada`. Revisado en
390 × 844, 360 × 740, 1366 × 650, 1280 × 610, 1210 × 615 y 1920 × 1080: la tarjeta cabe entera con el botón a la vista, sin scroll
horizontal, sin rótulos cortados y con Inter. En 360 × 740 «Rinde al año (bruto)» no cabía en su celda (102 px en 88 px): los
rótulos de la franja de la regla bajan a una segunda línea (`explorar.css`). Para repetirlo en Chrome: abrir el preview de la rama en
esas URL y cambiar el tamaño de la ventana.

## Revisión de Fabrizio (14-dic-2026): aprobado y corregido

Aprobado: los titulares «Conviene y no pones plata al mes.» / «Conviene y te sobra plata al mes.» (`TITULAR_SE_PAGA`, ya en
pantalla, sin segunda línea), el Comprar sin perfil sin titular, la lista sin gris y la celda «Te sobran al mes».

Correcciones (tier REGLA-COMPRAR §6, §7, §9 y §10, con 13 mutaciones en rojo):

1. «Pones al mes» nunca en rojo con la regla: ni en la tarjeta, ni en la lista (`ex-neg` fuera), ni en la comparación, ni en Guardados.
2. «Rinde al año (bruto)» también en la comparación y en la tabla de Guardados, **con la regla encendida**. Con la regla apagada sigue
   «Rinde al año», para que apagada sea idéntica a master: cambiarlo en toda la app es una decisión aparte.
3. Las cifras de una fila quedan a la misma altura cuando un rótulo baja a dos líneas (`.ex-franja[data-regla]`: la celda se estira y
   la cifra va al pie). Medido: 0 px de diferencia en las seis medidas.
4. Todo lo del mes, a miles (`milesMes`, `cifraMesRegla`): «+$79.081» se dice «+$79.000»; lo que redondea a cero es «$0» y el
   titular «no pones plata».
5. La frase de la comparación: «El de Chile España conviene al precio publicado; el de Macul, desde UF 2.996.» Un depto no «dice».
6. y 7. Un Ajustar con rebaja de más de 15 % es «No conviene» en todas partes: el mapa y la lista (`explorar_mapa_todos` › v = 2), la
   capa Negociar (lo excluye), la comparación (`comparar-mapa-servidor.ts`: sin precio objetivo, clase «no») y ahora también
   Guardados (`guardadoDeFilas`, que lo mostraba «Ajustar» sin precio). La tarjeta «Ajustar» sin precio no existe con datos reales
   en los usados: el caso `ajustar-sin` de `/dev/regla-comprar` muestra lo que se ve de verdad. El informe todavía no aplica la regla
   (tanda 7).
8. El mismo depto con las mismas cifras en la tarjeta, la comparación y Guardados: en la página de prueba, Guardados sale de los mismos
   pines (`guardadoDePin`).

Capturas en `docs/motor/capturas-tanda-3/` (360 × 740 los doce casos, Guardados abierto, comparar en 390 × 844, y la tarjeta ancha a
1366 × 650).

## Tanda 3 aprobada (14-dic-2026) y lo que queda antes de encender

- **«(bruto)»** solo con la regla encendida (decisión de Fabrizio): con la regla apagada la app queda idéntica a master.
- **Orden de merge**: esta rama trae adentro el trabajo del recorrido (`claude/recorrido-p1` y las ramas que mergeó); por eso el rebase
  sobre master choca en `cron-heartbeat.ts`. No se resuelve acá: **la regla va a master después del recorrido**, y recién entonces se
  rebasa, con aviso a Fabrizio.
- **El estado «prueba»** (`interruptor.ts`): la fila `config.regla_comprar = {"estado":"prueba"}` cambia la pantalla solo a las cuentas
  de `test_accounts` con sesión, y solo donde corre el código de esta rama (el preview, detrás del inicio de sesión de Vercel, y el
  servidor local): master no lee la fila. Lo que no tiene persona (crons, landing, conteos, enlace compartido sin sesión) sigue apagado.
  La fila la escribe Claude; la revisión con sesión usa solo qa-puertac y qa-invierte.
- **El candado hasta la tanda 7** (`ENCENDIDA_PARA_TODOS = false`): el informe no aplica la regla hasta la tanda 7, así que la fila con
  «encendida» se lee como «prueba». Nadie de afuera ve la regla en el mapa mientras el informe dice otra cosa. Tier REGLA-COMPRAR §1,
  con 3 mutaciones en rojo. Lo abre la tanda 7, con aviso.
