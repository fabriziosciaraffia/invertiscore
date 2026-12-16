# Paso 6 · lo que queda listo antes del merge (17-dic-2026)

Todo está en la rama `claude/recorrido-p1`, en commits separados. Nada subió a master. El merge espera la prueba de Fabrizio en su teléfono.

| Commit | Qué lleva |
|---|---|
| `8b6e62cf` docs(claude-md) | Punto 1: CLAUDE.md con las dos correcciones |
| `3e36b909` fix(faq) | Punto 2: el FAQ dice dónde se compara ahora, más su guarda en PROMESAS-TEXTOS |
| `ee3a0eee` test(vocabulario) | §13: «Ver este depto» y «Ver el depto» |
| `5c0bb539` feat(paso6) | Punto 4: área de toque de 44 px, más su guarda VOCABULARIO §14 |
| (este) docs | Este reporte y las capturas a 360 × 740 (`capturas-paso6/parte4/`) |

---

## 1 · CLAUDE.md: el texto final

Cambian cinco lugares. El resto queda igual.

**Rutas (línea «App:»).** Se agrega después de `/perfil`:
> `/mis-deptos` (los deptos de la persona y su comparación, detrás de `config.mis_deptos_modo`, 15-dic-2026)

**Antigüedad supuesta (excepción de la guía).** La nota del informe se escribe como la dice hoy el código:
> «No sabemos la antigüedad; Franco supuso 25 años.» si la ficha se leyó y no lo trae, o «No pudimos leer la antigüedad; Franco supuso 25 años.» si no se pudo leer (tope, error, bloqueo o sin enlace).

**Fuentes.** La última frase pasa a ser:
> Desde el 16-dic-2026 el cuerpo de la app también es Inter (`--font-body` = `--font-ui`) y los títulos de la app dejaron la serifa (tier VOCABULARIO §11). La serifa sigue solo en la marca, la landing, los correos, el informe (portada y títulos de capítulo) y la comparativa compartida. **La monoespaciada todavía queda** en el tagline del pie, /faq, /aprende, /terms, /perfil y /comparar: es un encargo aparte, y nada nuevo nace con Mono.

**Botón principal y regla del rojo.** Reemplazan a la regla del rojo del 18-nov-2026:
> - **El botón principal es negro (tinta) en toda la app** (decisión de Fabrizio, 16-dic-2026): `var(--franco-text)` con la letra en `var(--franco-card)`, o las clases `.wz-cta` / `.inv-principal`. Una acción principal por pantalla, en negro. Lo fija el tier VOCABULARIO §10.
> - **Regla del rojo** (16-dic-2026; reemplaza a la del 18-nov-2026): el rojo queda reservado para **tres usos**: **las ofertas de compra** («Aprovechar · 3 por $14.990», el ticket del pack, el regalo de /deptos y la oferta del inicio), **el nivel No conviene** (antes BUSCAR OTRA) y **los errores de formulario**, más el ".ai" del wordmark, que es la marca. Nada decorativo. **Ni el botón principal ni los montos son rojos**: los montos, también los negativos, van en tinta desde el 16-dic-2026 (tier VOCABULARIO §4). Siguen con el rojo de antes, a la espera de su propio rediseño: la landing, los correos (`botonRojo`) y el informe con su portada.

**Vocabulario.** Va en «Reglas de formato de texto», después del separador de miles:
> - **Vocabulario de la app** (paso 6 del recorrido, decisiones de Fabrizio del 13 al 17-dic-2026; lo vigila el tier VOCABULARIO, salvo donde se dice otro):
>   - **Sin «pide» para lo que cuesta o exige un depto**: «Precio publicado», no «Precio pedido». Se quedan «¿Cuánto piden por él?» del asistente y lo que pide quien vende en la contraoferta de Invierte.
>   - **«Rinde al año (bruto)»** en vez de «Cap rate» y «Retorno bruto»: una sola constante (`src/lib/vocabulario.ts`).
>   - **«Te sobran al mes» / «Pones al mes»** según el signo, en vez de «Flujo mensual», con el monto **a miles** (`$87.000`, no `$86.734`) y en tinta.
>   - **«Ver este depto»** en el botón que gasta un crédito (abre el informe de un depto nuevo); **«Ver el depto»** donde ya está pagado (Mis deptos, los correos de Invierte, la vuelta desde Franco). VOCABULARIO §13.
>   - **«Complementar renta»**, nunca «codeudor».
>   - Ni «UF 0» con el tope en cero, ni lenguaje interno («Lo que ve Franco», «lo que Franco notó») en un texto para la persona.
>   - El informe y su portada quedan fuera hasta su rediseño: ahí todavía dice «Cap rate» y «Flujo mensual».

La línea «Veredictos» queda como está: BUSCAR OTRA es el único veredicto en rojo.

La regla «Ver este depto / Ver el depto» no tenía guarda. Ahora la tiene en VOCABULARIO §13, que revisa las ocho constantes y los botones de los correos de Invierte.

---

## 2 · El «Comparar» del inicio: `mis_deptos_modo` en «todos»

### El SQL del día del merge (lo aplica Claude)

```sql
update config set value = '"todos"', updated_at = now() where key = 'mis_deptos_modo';
```

`config.value` es jsonb y hoy guarda el string `"lista"`, igual que `asesoria_modo`. Por eso el valor va con comillas dobles adentro.

### Qué cambia con «todos»: más de lo esperado

La puerta es una sola (`accesoMisDeptos` → `puedeVerMisDeptos`, `src/lib/mis-deptos/mis-deptos.ts`). Deciden con ella el menú (`/api/mis-deptos/menu`), la página y el «Comparar» del inicio. Con «todos», una persona entra si tiene **al menos un informe de un aviso** (`origenAviso.avisoId`, de renta larga o corta y sin pago pendiente) **o una orden firmada** de Invierte con Franco.

- **Quién ve «Mis deptos» en el menú:** solo quien pasa esa puerta. Sin sesión no aparece.
- **Quién entra a /mis-deptos:** los mismos. Sin sesión, la página lleva a `/entrar?next=/mis-deptos`; con sesión pero sin pasar la puerta, da **404**.
- **Una cuenta sin ningún informe:** no ve «Mis deptos» en el menú, y `/mis-deptos` le da 404. Lo fija el tier MIS-DEPTOS, que salió en rojo cuando dejé entrar a «todos» sin informe (mutación E3).

**Lo inesperado es el «Comparar» del inicio.** En master aparece con 2 análisis cualesquiera (`stats.total >= 2`). En la rama aparece solo si `enlaceCompararCasa` encuentra **2 informes de avisos de la misma modalidad**. Medido en la base con SELECT, sobre personas reales (fuera de `test_accounts`):

| | Personas |
|---|---|
| Con algún análisis | 173 |
| Verían «Mis deptos» con «todos» | **25** |
| Ven «Comparar» en el inicio hoy (master) | **84** |
| Lo verían con «todos» | **2** |
| **Lo pierden** | **82** |

Las 82 que lo pierden tienen análisis hechos a mano, que no vienen de un aviso, o no tienen dos de la misma modalidad. El camino (c) **no les devuelve el «Comparar»**: con «todos» esas personas tampoco entran a Mis deptos. Si se quiere que lo conserven, hay dos opciones, y la decisión es de Claude o de Fabrizio:

- dejar el «Comparar» viejo (a `/analisis/comparativa`) para quien no pasa la puerta;
- abrir Mis deptos también a los análisis manuales.

No toqué nada de esto.

### El FAQ

La respuesta de «¿Puedo comparar mis deptos?» decía «desde tu dashboard». Ahora dice:

> Sí, de dos maneras. En el mapa, abre un depto y toca «Comparar»: eliges hasta 3 y los ves lado a lado. Y los que ya viste desde el mapa o tu selección quedan en Mis deptos, en el menú de tu cuenta: marcas de 2 a 3 y los comparas con el mismo pie y plazo: el precio, el arriendo, lo que rinde y lo que te sobra o pones al mes.

Los topes salen de las constantes (`COMPARAR_MAPA_MAX`, `MARCADOS_MIN`, `MARCADOS_MAX`). La guarda está en PROMESAS-TEXTOS, que exige los dos caminos, los topes, «Mis deptos» y «Comparar», y que la respuesta no diga dashboard, ganador ni «mejor de».

Ojo: mientras `mis_deptos_modo` siga en «lista», la segunda mitad de esa respuesta promete algo que casi nadie ve. Por eso el FAQ y el SQL van el mismo día: los dos con el merge.

---

## 3 · Las fechas «desde» de `codigos-deptos` y `franco-vencer`

No las toqué. Van en el último commit, el día del merge, con la fecha real (`src/lib/cron-heartbeat.ts`).

---

## 4 · Área de toque de 44 px, sin cambiar cómo se ven

Cada botón lleva un pseudo-elemento transparente (`::after` en el CSS del mapa, `before:` de Tailwind en las cookies) que sale del botón. El botón queda `position: relative`.

| Botón | Se ve | Sale el pseudo | Toque medido |
|---|---|---|---|
| Filtros (`.ex-boton`) | 36 alto | 5 px arriba y abajo | 45 |
| Entrar (`.ex-entrar`) | 36 alto | 5 px arriba y abajo | 45 |
| Compartir (`.ex-compartir`) | 32 × 32 | 6 a los lados y arriba, 12 abajo | 44 en el celular, 49 en el computador |
| Guardar (`.ex-corazon`) | 32 × 32 | 6 a los lados y arriba, 12 abajo | 44 en el celular, 49 en el computador |
| Rechazar / Aceptar (cookies) | 112 × 40 | 3 px arriba y abajo | 45 |

Dos cosas que solo mostró el navegador:

- **El pseudo se mide desde adentro del borde.** Con 4 px, Filtros daba 43 y no 44. Por eso son 5 px, y 3 en las cookies.
- **En la tarjeta del celular, arriba de Compartir y Guardar está la cabecera de la hoja (la de la ✕), y gana ella.** Los 6 px de arriba no llegaban. Por eso salen 12 px hacia abajo, dentro de su propia fila. Entre Compartir y Guardar, que van a 2 px, cada uno sale solo 1 px: medido, el borde de cada uno sigue siendo suyo.

Medido con `elementFromPoint` en las seis medidas (360 × 740, 390 × 844, 1366 × 650, 1280 × 610, 1210 × 615 y 1920 × 1080), con sesión de qa-puertac y sin sesión: 44 o más en todos los botones, sin scroll horizontal y sin errores nuevos en la consola. El aspecto no cambia: las capturas a 360 se ven igual que las de `parte3`.

La guarda es VOCABULARIO §14. Suma el alto del botón, menos su borde, más lo que sale el pseudo arriba y abajo; en Compartir y Guardar suma solo lo de abajo. Exige además el `relative`.

---

## 5 · Las dos sobrecargas viejas: el SQL para borrarlas (no lo apliqué)

```sql
drop function if exists public.deptos_candidatos(text[], integer[], numeric, numeric, timestamp without time zone, integer, integer);
drop function if exists public.deptos_conteo(text[], integer[], numeric, numeric, timestamp without time zone);
```

Verificado antes de entregarlo:

- En la base hay 4 versiones: estas dos y las vigentes, que tienen además `plazo integer, regla boolean`.
- Ninguna otra función ni vista de `public` las nombra (SELECT sobre `pg_proc.prosrc` y `pg_views`).
- Todas las llamadas del código pasan `plazo`: `src/lib/deptos/servidor.ts` (cuatro), `src/lib/casa/sin-oferta-servidor.ts` (dos) y `src/lib/invierte-v2/perfil-servidor.ts`. Un llamado con `plazo` nunca resuelve a la sobrecarga sin `plazo`.

---

## Pruebas en rojo (mutación, restaura byte a byte)

| Mutación | Tier | Resultado |
|---|---|---|
| E1 · el FAQ vuelve a «Desde tu dashboard» | PROMESAS-TEXTOS | rojo |
| E2 · el FAQ sin «Mis deptos» | PROMESAS-TEXTOS | rojo |
| E3 · con «todos», entra quien no tiene informe ni orden | MIS-DEPTOS | rojo (2) |
| E4 · Mis deptos dice «Ver este depto» (ya pagado) | VOCABULARIO §13 | rojo |
| E5 · el correo de Invierte dice «Ver este depto» | VOCABULARIO §13 | rojo |
| F1 · Filtros y Entrar salen 4 px (43 de toque) | VOCABULARIO §14 | rojo (2) |
| F2 · Guardar sin pseudo | VOCABULARIO §14 | rojo |
| F3 · Entrar sin `position: relative` | VOCABULARIO §14 | rojo |
| F4 · cookies salen 2 px (42) | VOCABULARIO §14 | rojo |
| F5 · Compartir y Guardar salen 6 abajo (38 en la tarjeta) | VOCABULARIO §14 | rojo (2) |

## Capturas (360 × 740, `capturas-paso6/parte4/`)

- `toque-pin-sin-360x740.png`: el mapa sin sesión, con la tarjeta abierta y el aviso de cookies.
- `toque-pin-sesion-360x740.png`: lo mismo con la sesión de qa-puertac.
- `toque-faq-360x740.png`: el FAQ con la respuesta nueva abierta.

## Lo que no se revisó

- El teléfono real (lo prueba Fabrizio).
- La vista de lista del mapa. Ahí Compartir y Guardar también salen 12 px hacia abajo, y no medí con el navegador si eso queda dentro de su fila.
