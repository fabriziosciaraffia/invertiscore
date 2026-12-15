# Paso 5 · los ajustes de la aprobación (15-dic-2026)

Rama `claude/recorrido-p1`, commits `96bd2809` (la migración y las fechas) y `dcba0d6a` (los puntos 1 a 5). Nada a master.

## La migración y las fechas
- `supabase/migrations/20261215_explorar_mapa_25.sql` es **byte a byte** la sentencia que Claude aplicó (versión `20261215230918`): md5 `2afc9b44a01d742d6bd9bdbdfe138980`, 4.399 caracteres. Se borró `20261218_explorar_mapa_25.sql` y ya no queda ninguna referencia a `20261218`.
- Se corrigieron 101 fechas («16/17/18-dic-2026» → «15-dic-2026»), solo en las líneas que agregaron hoy los commits de esta rama sin merge, en 39 archivos.

## Los puntos 1 a 5
| Punto | Quedó | Dónde |
|---|---|---|
| 1. El efecto dice de dónde viene | «Tu tope baja de UF 5.520 a UF 5.280» / «Tu tope sube de UF 5.520 a UF 6.720»; «Tu tope no cambia» queda igual | `mi-perfil-cuentas.ts` (`efectoDe` devuelve `desdeUF`), `mi-perfil-pagina.ts` |
| 2. Tope en cero por deudas | título «Con tus deudas de hoy, no te alcanza para un crédito»; tarjeta «Con esto, hoy no te alcanza para un crédito»; el botón negro dice «Revisar mis deudas» y abre la hoja de deudas | `mi-perfil-pagina.ts`, `vista-mi-perfil.tsx` |
| 3. El banco | «Lo que vas a necesitar para el banco»; la nota de los documentos, igual | `mi-perfil-pagina.ts` |
| 4. El saludo del chat | usa el tope de hoy, calculado igual que en la página: una sola función, `cuentaDelTope`, para Mi perfil y para `topeDeHoy`, que la conversación llama al retomar. Sin cuenta, queda el tope guardado (no hay perfil del que recalcularlo) | `mi-perfil-servidor.ts`, `api/asesoria/conversacion/route.ts` |
| 5. El cartel del mapa con tope cero | **texto propuesto y construido**: «Con tu perfil de hoy no te alcanza para un crédito. Se ven en gris.» La tarjeta gris de un depto dice «Cuesta UF X. Hoy no te alcanza para un crédito.» | `franco-conversa/base/comandos.ts` (`CARTEL_COPY.sinCredito`, `sinCreditoUno`) |

**Pruebas en rojo.** El bloque 9 del tier MI-PERFIL más los ajustes al bloque 8: 11 mutaciones, las 11 en ROJO, y los archivos restaurados. Las mutaciones fueron: el efecto sin «de», `desdeUF` mal calculado, el título viejo, el botón que no abre la hoja, sin el botón, el texto viejo de la tarjeta, el rótulo viejo del banco, el saludo con el tope guardado, el saludo con una cuenta aparte, el cartel con «UF 0» y la tarjeta gris con «UF 0». En el banco, MP-09 a MP-11 esperan «de UF X a UF Y»: 11 de 11.

**Revisión visual a 360 × 740** (`capturas-afinar/13` a `20`):
- `/dev/mi-perfil`, casos `deudas-baja`, `renta2`, `edad` y `deudas-cero`: un solo botón principal, negro y en Inter, sin scroll horizontal y con la consola limpia. «Revisar mis deudas» abre la hoja de deudas y Escape la cierra.
- Con la sesión de qa-puertac en `/explorar/perfil` (captura 19): con deudas de $1.200.000 aparecen el título y el botón nuevos; con deudas en $0, vuelve a UF 3.750. **La cuenta quedó con deudas en 0**, como estaba.
- El cartel del mapa con tope cero se verificó con las pruebas, no en el navegador: el mapa tiene sus capas en canvas. El saludo necesita más de 6 horas sin turno y también quedó cubierto por las pruebas.

## Hallazgo (no construido, va en la lista del paso 6)
La tarjeta del tope **dentro del chat** sigue diciendo «Te alcanza para deptos de hasta UF 0» cuando el tope es cero (captura 20, qa-puertac con deudas de $1.200.000 y preaprobación). La plantilla está en `plantillas.ts:128-130`; `no_alcanza` y `comparar-zonas` pueden decir lo mismo. Propuesta: «Con tus deudas de hoy, no te alcanza para un crédito.» Es el mismo arreglo que el punto 5, en otra superficie.

## Paso 6, fase 0
La lista va en `paso6-vocabulario-fase0.md`. No se construyó nada.

## Punto 7 (para anotar)
En `explorar_mapa_25`, la clase del pin `v` tiene que salir del mismo `case` que ya usa `explorar_mapa` en la migración `20261216_regla_comprar_2_2`: con la regla prendida y el depto usado, `ae.nivel_activo`, que no depende del plazo; si no, `veredicto_{pie}_25`. Del cálculo a 25 años quedan solo el flujo del mes (`flujo_{pie}_25`) y su tramo.
