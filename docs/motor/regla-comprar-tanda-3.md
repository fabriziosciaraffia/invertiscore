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

## Revisión visual

`/dev/regla-comprar?caso=…` (404 en producción; visible en dev y en el preview), con datos armados y sin leer la base:
`dentro · siete · gris · gris-todos · sobra · ajustar · ajustar-sin · no · comparar · lista · guardados · apagada`. Revisado en
390 × 844, 360 × 740, 1366 × 650, 1280 × 610, 1210 × 615 y 1920 × 1080: la tarjeta cabe entera con el botón a la vista, sin scroll
horizontal, sin rótulos cortados y con Inter. En 360 × 740 «Rinde al año (bruto)» no cabía en su celda (102 px en 88 px): los
rótulos de la franja de la regla bajan a una segunda línea (`explorar.css`). Para repetirlo en Chrome: abrir el preview de la rama en
esas URL y cambiar el tamaño de la ventana.

## Pendiente de decidir (no está en pantalla)

- Titular de un Comprar que se paga solo o deja plata, propuesto: «Conviene y no pones plata al mes.» / «Conviene y te sobra plata al
  mes.» (`TITULAR_SE_PAGA_PROPUESTO`). Mientras no se apruebe, esa tarjeta va sin titular.
