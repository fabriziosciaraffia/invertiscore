# Paso 6, primera parte: los textos (15-dic-2026)

Rama `claude/recorrido-p1` (pusheada, nada a master). Commits:
- `7bdc235d` feat(textos): los textos del paso 6.
- `8d2d04d6` test(vocabulario): el tier VOCABULARIO y las guardas reescritas.
- `830c1cf5` docs: capturas a 360 × 740 (`docs/franco-operador/capturas-paso6/`).

Gates sobre `830c1cf5`, en un árbol limpio: todos en verde.
- tsc, typecheck:scripts y el lint entero.
- El build.
- El QUICK, con 209 de 209 tiers y la marca sobre el commit.
- `gate:invierte-b4`.
- El banco.

## Lo que entró, punto por punto

| Punto | Cómo quedó |
|---|---|
| 1 · «pide» | Pasa a «pones», «necesita», «exige» o «en un usado el pie se paga al contado». «Precio pedido» pasa a «Precio publicado». Se quedan «¿Cuánto piden por él?» y lo que pide quien vende en Invierte. |
| 2 · Las métricas | Hay una constante, `RINDE_BRUTO` = «Rinde al año (bruto)», en `src/lib/vocabulario.ts`. «Flujo mensual» pasa a «Te sobran al mes» o «Pones al mes» según el signo. En /faq, el cash on cash pasa a «lo que rinde la plata que pones». |
| 3 · Montos a miles | Con los helpers de cada superficie. |
| 4 · Sin rojo | Los montos van en tinta. El rojo de los errores de formulario se queda. |
| 5 · Lenguaje interno | «Lo que vimos en sus fotos», «Lo que vimos en el depto», «Ver todo lo que vimos», «lo que revisamos en sus fotos y su publicación» y «lo que se ve en sus fotos y su publicación». |
| 6 · «codeudor» | Pasa a «complementas renta». |
| 7 · «UF 0» | Con el tope en cero, la tarjeta del chat, `no_alcanza` (con su alternativa) y la comparación de zonas dicen «Con tu perfil de hoy no te alcanza para un crédito.». |
| 8 · /deptos con sesión | Sale la banda de registro. Entra una tarjeta con «Te avisamos cuando haya nuevos» y el botón negro «Ver mis deptos». |
| 9 · Mi perfil | Se borró `MI_PERFIL_COPY.banco`. |
| 10 · «Ver este depto» y «Ver el depto» | Revisé los 23 lugares y todos cumplen. No hizo falta cambiar nada. |

**El tier VOCABULARIO encontró textos que la lista de la fase 0 no tenía, y se cambiaron:**
- el «retorno bruto» de las cuatro ventanas de plausibilidad;
- «Se suma a tu flujo mensual» del resumen del wizard;
- «cambian el flujo mensual» en Filtros;
- dos «flujo» de /faq, uno de ellos en la pregunta «¿Por qué el 95 % de los deptos tiene flujo negativo?».

Además, la línea de cambio de ubicación de Invierte ahora va a miles (`cambios.ts`).

## Las guardas que se reescribieron, cada una con su acta del 15-dic-2026

- CASA, CORREOS-RECORRIDO, WIZARD-INTERIOR, PUERTA-B (§8, la tarjeta con sesión) y sus mockups y dashboard.
- NO-DA, EXPLORAR, EXPLORAR-PORTAL, EXPLORAR-TODOS, EXPLORAR-RECORRIDO, EXPLORAR-PASADA-0411 y PUERTA-E.
- ASESORIA §20: la tarjeta de los 3 sale de la lista del rojo.
- FRANCO-BASE (los guiones K10 y K10b), FRANCO-DEPTO (con p6 y p7), COMPARAR-MAPA, INVIERTE-V2-E2 y BANCO (PB-02, la fila nueva).
- GUIA-BUSQUEDA: solo el tipo.

Todas siguen pidiendo lo mismo con el texto nuevo; ninguna se aflojó. EXPLORAR-TODOS ahora prohíbe también la cifra a miles sin cuenta.

**Verificación en rojo: 25 mutaciones, una o más por grupo, y todas dieron rojo.** Cada archivo mutado volvió a sus bytes originales, sin `git checkout`.

## Capturas a 360 × 740

Están en `docs/franco-operador/capturas-paso6/`. Ninguna tiene scroll horizontal.
- El pop-up con saldo y sin saldo.
- El resultado de Invierte y sus alternativas, la nota del crédito y la página del depto.
- Mis deptos, guardados, lo-que-sigue, /faq y /metodologia.
- /deptos con sesión: la tarjeta nueva.
- El dashboard: la selección dice «Te sobran al mes $9.000» y «Pones al mes $23.000», en tinta.
- La lista del mapa.
- La tarjeta del tope en cero.

## Lo que no se verificó

- **La tarjeta del tope en cero no se vio en el chat en vivo**: abrir la conversación llama al modelo. Se dibujó aparte con su CSS, sin Inter, y la fija VOCABULARIO §7.
- **El wizard no se recorrió hasta la pantalla de «Precio publicado».** Lo fija la guarda.
- **No hay capturas a 390, de notebook ni de escritorio de este paso.** Solo están las de 360 × 740.
- **La tarjeta del pin en el mapa no se capturó**: el mapa de Google no carga en localhost. Se capturó la lista.

## Observaciones para Fabrizio

- **El pop-up repite «fotos»**: «Al abrirlo ves sus fotos, … y lo que revisamos en sus fotos y su publicación». Es el texto aprobado, pero se lee doble.
- **«Mayor flujo»**, una opción de Ordenar, no se cambió: el punto 2 nombra solo «Flujo mensual». Lo mismo vale para «Rinde» y «Rinde al año» del mapa y de Comparar.
- **La lectura de la segunda parte** (Inter en el body y los botones rojos) está en `paso6-parte2-lectura.md`, en esta misma carpeta.
- **SQL**: no hizo falta.
