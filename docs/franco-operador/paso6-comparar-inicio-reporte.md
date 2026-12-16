# Paso 6 · nadie pierde el «Comparar» del inicio (17-dic-2026, segunda vuelta)

Todo está en la rama `claude/recorrido-p1`. Nada subió a master. El merge espera la prueba de Fabrizio en su teléfono.

| Commit | Qué lleva |
|---|---|
| `e845ee76` feat(inicio) | El doble camino del «Comparar», la guarda del único enlace a /comparar (§8) y la regla (§12) |
| `e1299ce0` fix(faq) | El FAQ con los tres lugares, cada uno con su condición |
| (este) docs | Este reporte y las capturas a 360 × 740 (`capturas-paso6/parte4/`) |

---

## ⚠ Corrección del conteo de la vuelta anterior

El reporte anterior dijo que 84 personas reales ven «Comparar» hoy y que 82 lo perderían. **Estaba mal contado.** Conté **filas** de `analisis`, y el inicio cuenta **unidades**: `dashboard_stats.total`, sin pago pendiente, donde un par AMBAS vale 1. Contado como cuenta el inicio:

| Personas reales (fuera de `test_accounts`) | Cantidad |
|---|---|
| Ven «Comparar» en el inicio hoy (master: `stats.total >= 2`) | **37** |
| Lo ven con la rama, después de este cambio | **37** (las mismas) |
| · de ellas, van a la comparación de Mis deptos | 0 |
| · pasan la puerta y tienen dos comparables, pero también análisis a mano → van a /comparar | 2 |
| · no pasan la puerta o no tienen dos comparables → van a /comparar | 35 |
| Pasan la puerta de Mis deptos con «todos» | 25 |

Con la rama de la vuelta anterior, las que lo perdían eran 35 (37 − 2), no 82. Con este cambio no lo pierde nadie: las mismas 37 lo ven. El SELECT está al final.

---

## 2 · El doble camino

La regla es una función pura, `enlaceCompararInicio` en `src/lib/mis-deptos/comparar-mis.ts`:

1. **Con menos de 2 análisis** (`stats.total`, como en master): no hay enlace.
2. **Pasa la puerta de Mis deptos, tiene ahí 2 deptos comparables de la misma modalidad y ningún análisis queda fuera de Mis deptos:** va a la comparación de Mis deptos (`/mis-deptos?comparar=…`).
3. **Cualquier otro caso:** va a `/comparar`, como en master.

«Fuera de Mis deptos» es lo que compara `/comparar` (los análisis con resultado) menos lo que muestra Mis deptos (informes de un aviso, de renta larga o corta y sin pago pendiente). Son los análisis hechos a mano, que **siguen fuera de Mis deptos** (decisión del 09-dic; no se tocó). Si la cuenta falla, se toma como 1 y el enlace va a `/comparar`. Lo decide `enlaceCompararDelInicio` en `mis-deptos-servidor.ts`, que es lo que llama el inicio.

**Qué ve quien pasa la puerta y además tiene análisis hechos a mano:** el «Comparar» del inicio lo lleva a `/comparar`, que muestra **todos** sus análisis: los hechos a mano y los informes de avisos. No pierde la comparación de ninguno. La comparación de Mis deptos le sigue quedando en la página Mis deptos, desde el menú de su cuenta. Hoy son 2 personas.

---

## 3 · El FAQ (propuesta, ya en la rama)

> Sí. Con dos análisis o más, en tu inicio, en «Deptos vistos», toca «Comparar» y los ves lado a lado. En el mapa también: abre un depto, toca «Comparar» y eliges hasta 3. Y si en el menú de tu cuenta ves Mis deptos, ahí marcas de 2 a 3 de los deptos que viste desde el mapa o tu selección y los comparas con el mismo pie y plazo.

Cada lugar va con su condición. El inicio lo ve todo el que tiene dos análisis. El mapa, cualquiera. Mis deptos, solo «si en el menú de tu cuenta ves Mis deptos», así que no promete lo que la persona no ve. Los números salen de las constantes. PROMESAS-TEXTOS exige el rótulo y el botón reales (`CASA.informes`, `COMPARAR.boton`), la condición de Mis deptos y una sola mención de Mis deptos, y que la respuesta no diga dashboard, ganador ni «mejor de».

---

## 4 · La guarda del único enlace a /comparar

MIS-DEPTOS-COMPARAR §8, reescrita con su acta del 17-dic-2026, permite **un solo** enlace a `/comparar` fuera de su propia página: la constante `COMPARAR_TODOS_HREF` en `comparar-mis.ts`, que se usa solo dentro de `enlaceCompararInicio`. Sale rojo si pasa cualquiera de estas cosas:

- otro archivo de `src` tiene un literal a `/comparar`;
- en `comparar-mis.ts` hay más de un literal a `/comparar`;
- la constante se usa en otra función de ese archivo;
- la constante se importa en otro archivo.

---

## 5 · Compartir y Guardar en la vista de lista del mapa

Medido con `elementFromPoint` en las seis medidas, con sesión de qa-puertac y sin sesión (en ese caso, después de cerrar la bienvenida). En cada fila visible se probó si algún punto de la fila siguiente cae en el botón de arriba:

| Medida | Sin sesión | Con sesión |
|---|---|---|
| 360 × 740 | 0 filas invadidas · toque ≥ 51 | 0 · ≥ 51 |
| 390 × 844 | 0 · ≥ 51 | 0 · ≥ 51 |
| 1366 × 650 | 0 · ≥ 49 | 0 · ≥ 49 |
| 1280 × 610 | 0 · ≥ 51 | 0 · ≥ 51 |
| 1210 × 615 | 0 · ≥ 51 | 0 · ≥ 51 |
| 1920 × 1080 | 0 · ≥ 51 | 0 · ≥ 51 |

En la lista, bajo cada ícono quedan al menos 68 px de su propia fila (107 en el celular), así que los 12 px hacia abajo quedan siempre dentro de ella. No hay scroll horizontal y la consola no tiene errores nuevos.

---

## 6 · Las sobrecargas viejas

No se borran ahora. El SQL del reporte anterior queda para después del merge.

## El SQL del día del merge (lo aplica Claude)

```sql
update config set value = '"todos"', updated_at = now() where key = 'mis_deptos_modo';
```

---

## Pruebas en rojo (mutación, restaura byte a byte)

| Mutación | Tier | Resultado |
|---|---|---|
| G1 · sin la puerta no hay enlace (null en vez de /comparar) | MIS-DEPTOS-COMPARAR | rojo (3) |
| G2 · los hechos a mano se pierden (Mis deptos aunque haya fuera) | MIS-DEPTOS-COMPARAR | rojo |
| G3 · con un solo análisis hay enlace | MIS-DEPTOS-COMPARAR | rojo |
| G4 · si no se puede contar, da 0 en vez de 1 | MIS-DEPTOS-COMPARAR | rojo |
| G5 · el inicio no pasa su total | MIS-DEPTOS-COMPARAR | rojo |
| G6 · el FAQ promete Mis deptos sin condición | PROMESAS-TEXTOS | rojo |
| G7 · el FAQ no dice el inicio | PROMESAS-TEXTOS | rojo |
| G8 · otro enlace a /comparar en el inicio | MIS-DEPTOS-COMPARAR §8 | rojo (3) |
| G9 · un segundo literal a /comparar en comparar-mis.ts | MIS-DEPTOS-COMPARAR §8 | rojo |
| G10 · la constante importada en otro archivo | MIS-DEPTOS-COMPARAR §8 | rojo |
| G11 · la constante usada en otra función | MIS-DEPTOS-COMPARAR §8 | rojo |

## Revisión visual

- **Inicio, con qa-puertac y qa-invierte, en las seis medidas:** «Comparar» está, va a la comparación de Mis deptos (las dos cuentas tienen todos sus análisis en Mis deptos) y mide 46 px de toque. Sin scroll horizontal y sin errores.
- **El camino a /comparar:** ninguna cuenta de QA tiene análisis hechos a mano, y crear uno escribiría en la base. Por eso lo forcé en local («1 fuera de Mis deptos»), sin commitear: el enlace pasó a `/comparar`, y `/comparar` abrió con 200 («Compara tus deptos»). Después restauré la línea. Las capturas de `inicio-*` son las del código real.
- **FAQ, en las seis medidas:** el texto nuevo, sin scroll horizontal.
- **Capturas a 360:** `inicio-qa-puertac`, `inicio-qa-invierte`, `comparar-qa-puertac`, `toque-faq`, `lista-sin` y `lista-sesion`.

## Lo que no se revisó

- El teléfono real (lo prueba Fabrizio).
- Una cuenta real con análisis hechos a mano. Ese camino lo fijan la función pura y la prueba forzada en local.

## El conteo (SELECT)

```sql
with reales as (select u.id from auth.users u where not exists (select 1 from test_accounts t where t.user_id = u.id)),
unidades as (
  select d.user_id, count(distinct coalesce(d.ambas_group_id::text, d.id::text)) n
  from analisis_dashboard d join reales r on r.id = d.user_id where d.pending_payment = false group by d.user_id),
aviso as (
  select a.user_id, a.tipo_analisis, a.input_data->'origenAviso'->>'avisoId' aviso_id from analisis a join reales r on r.id = a.user_id
  where a.tipo_analisis in ('long-term','short-term') and a.input_data->'origenAviso'->>'avisoId' is not null and coalesce(a.pending_payment,false) = false),
puerta as (select user_id from aviso union select user_id from inv_ordenes where coalesce(es_prueba,false) = false),
comparables as (select user_id from aviso group by user_id, tipo_analisis having count(distinct aviso_id) >= 2),
fuera as (
  select a.user_id, count(*) filter (where a.results is not null)
    - count(*) filter (where a.results is not null and a.tipo_analisis in ('long-term','short-term')
        and a.input_data->'origenAviso'->>'avisoId' is not null and coalesce(a.pending_payment,false) = false) n
  from analisis a join reales r on r.id = a.user_id group by a.user_id)
select count(*) filter (where u.n >= 2) ven_comparar,
  count(*) filter (where u.n >= 2 and u.user_id in (select user_id from puerta) and u.user_id in (select user_id from comparables) and coalesce(f.n,0) = 0) van_a_mis_deptos
from unidades u left join fuera f on f.user_id = u.user_id;
```
