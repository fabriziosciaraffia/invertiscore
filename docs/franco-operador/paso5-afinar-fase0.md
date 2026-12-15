# Paso 5 · Afinar el perfil · FASE 0 (solo lectura, 17-dic-2026)

Nada construido. Fuente: lámina 16b (`PerfilAbajo.dc.html` del canvas «Mi perfil»), `src/lib/tope/regla.ts`,
`src/lib/franco-conversa/base/{tope,decidir,perfil-guardado}.ts`, `src/lib/asesoria/capacidad.ts` y el catálogo de
`inv_perfiles` (leído de `information_schema` y `pg_constraint`, sin escribir).

## 1 · Qué dibuja la lámina 16b

Bajo «Lo que mejora tu resultado», el rótulo **AFINAR MI PERFIL (OPCIONAL)** y tres tarjetas con borde (56 px de alto, «›» a la derecha):

| Tarjeta | Línea chica |
|---|---|
| Tus deudas y cuotas | Si tienes, tu tope baja; lo calculo exacto |
| Complementar renta | Con otra persona, tu tope sube |
| Cuánto llevas en tu trabajo | El banco lo mira con lupa |

Debajo: «Los documentos se piden solo cuando inviertes con Franco y hay que ir al banco.»
**La edad no está en la lámina**: la pediste en el encargo y la incluyo abajo como cuarta, para que decidas.

## 2 · Cómo cambia el tope cada dato (la regla de hoy, `creditoPorRentaRegla` + `topesDeCompra`)

El tope es el menor entre dos:
- **por el pie**: pie ÷ (20 % + 3,88 % de gastos);
- **por la renta**: (pie + crédito) ÷ 1,0388, donde el crédito es lo que paga una cuota máxima a la tasa y al plazo.
  Cuota máxima = el menor entre **25 % de la renta computable** (el dividendo) y **40 % de la renta computable menos las otras
  cuotas** (la carga; 35 % si todo es boletas). Renta computable: contrato 100 %, boletas 70 %, las dos 85 %.

Medido con la persona de la lámina (renta $3.000.000 con contrato, 37 años, tasa 4,5 %, UF $39.600), `calcularTope`:

| Dato | Regla | Efecto medido |
|---|---|---|
| **Deudas y cuotas** | Restan de la carga del 40 %. Solo bajan el tope cuando pasan del **15 % de la renta computable** (40 − 25): antes, manda el 25 % del dividendo. | Con pie UF 720 (limita el pie): UF 3.010 con $0, $250.000 o $500.000 (no cambia). Con pie UF 2.000 (limita la renta): UF 5.520 con $0, $100.000 o $250.000; **UF 5.280 con $500.000**. |
| **Complementar renta** | La otra renta se suma con su propio tipo (100/70/85 %); la carga es 40 % si alguna tiene contrato. | Con pie UF 2.000: UF 5.520 → **UF 6.720** (otra persona con $1.000.000 y contrato) o **UF 6.360** (con boletas). Con pie UF 720 no cambia: limita el pie. |
| **Antigüedad laboral** | **No existe en la regla.** No hay columna ni campo en la conversación. | Hoy, ninguno. Ver §5: propuesta sin cifra. |
| **Edad** | El plazo es 75 − edad, en tramos de 5 años, máximo 30 (`plazoDeEdad`). Cambia el crédito y además el plazo del mapa (las columnas de Comprar y el flujo). | Con pie UF 2.000: 5.520 (hasta 45 años, plazo 30) · **5.200** (49, plazo 25) · **4.800** (52-54, plazo 20) · **4.300** (59, plazo 15). Con pie UF 720 el tope no cambia, **pero sí el plazo**: a 54 años, 20; el flujo de los 3 y el «Ver los deptos que me alcanzan» van a ese plazo (y abren el recálculo, punto 7 del reporte). |

Lo que la lámina dice está bien con la regla: «Si tienes, tu tope baja» (puede bajar; con poca deuda no baja) y «Con otra persona, tu tope sube» (sube si limita la renta; si limita el pie, no). **Propongo que la línea chica no prometa**: tras afinar, la página dice el resultado real («Tu tope no cambia: lo limita tu pie»).

## 3 · Qué guarda hoy la conversación

| Dato | Dónde | Cómo lo pide Franco |
|---|---|---|
| Deudas | `inv_perfiles.otras_cuotas_clp` (integer ≥ 0) | Monto libre en pesos al mes (`MONTOS`), después del financiamiento. Si no lo dice, «Supuse sin deudas» en la tarjeta. |
| Complementar renta | `tope_supuestos.renta2CLP` y `tope_supuestos.tipoRenta2` (jsonb) | «¿Compras solo o complementas?» (Compro solo / Complemento renta), después el monto y el tipo (Con contrato / Con boletas / Las dos). |
| Edad | `inv_perfiles.rango_edad` (hasta_39, 40_49, 50_54, 55_mas) y la exacta en `tope_supuestos.chips.montos.edad` | Monto libre (años). La siembra usa la exacta si está; si no, la del rango (39, 49, 54, 59). |
| Antigüedad laboral | **Nada** | No se pregunta. |

Un hallazgo: con solo el rango, una persona de 42 años queda como 49 → **plazo 25**, cuando con su edad real tendría 30. Por eso propongo la edad exacta.

## 4 · El SQL que haría falta

**Deudas, segunda renta y edad: ninguno.** Las columnas y el jsonb ya existen, y la ruta de Mi perfil (`/api/asesoria/mi-perfil`) se amplía para guardarlos por el mismo camino que la conversación (`guardarPerfilConversacion`), una cosa por pedido.

**Antigüedad laboral, solo si decides guardarla** (propuesta, sin aplicar; la aplicas tú):

```sql
-- 2026XXXX_inv_perfiles_antiguedad_laboral.sql
-- Afinar mi perfil (paso 5, lámina 16b): cuánto lleva en su trabajo. No cambia el tope (la regla no la usa): solo la razón que
-- Mi perfil y Franco le dicen («con menos de un año, el banco puede pedirte más»). null = no lo dijo.
alter table public.inv_perfiles
  add column if not exists antiguedad_laboral text;
alter table public.inv_perfiles
  add constraint inv_perfiles_antiguedad_laboral_check
  check (antiguedad_laboral is null or antiguedad_laboral = any (array['menos_1'::text, '1_2'::text, '2_mas'::text]));
```

La tabla tiene RLS sin políticas (solo el servidor la escribe): no hace falta grant ni política nueva.

## 5 · Cómo queda la página antes y después de afinar

**Antes** (hoy): la lista de la lámina con las tres tarjetas en su texto. La tarjeta del tope no cambia.

**Después de afinar uno**, la tarjeta de ese dato pasa a decir lo guardado y se puede cambiar:
- «Tus deudas y cuotas · $150.000 al mes» · «›»
- «Complementar renta · $1.000.000 con contrato» · «›»
- «Cuánto llevas en tu trabajo · Más de 2 años» · «›»

y arriba cambia lo que la regla cambie, en vivo, con la misma cuenta que el mapa y Franco (`calcularTope` sobre `perfilTopeSembrado`):
- la cifra «Te alcanza para deptos de hasta», el dividendo y «N deptos que convienen»;
- la razón del dividendo: «Es el 22 % de lo que recibes al mes; el tope es 25 %.» Con deudas que limitan, una razón nueva propuesta:
  «**Tus cuotas bajan tu tope** · Con $500.000 en cuotas, el banco te deja hasta $X de dividendo.»;
- con complemento, «Recibes al mes» de «Cómo se calculó» dice las dos rentas («$4.000.000 entre los dos»);
- **sin cambio de cifra**, una línea bajo la tarjeta: «Tu tope no cambia: lo limita tu pie.» (cuando el dato no muerde).

La antigüedad no cambia cifras. Propuesta: con «Menos de 1 año», una razón con el ícono «!» en ciruela: «**Con menos de un año en tu trabajo** · Algunos bancos piden más tiempo o más pie. Te ayudo cuando vayamos al banco.» Con «1 a 2» o «Más de 2», nada.

Cada tarjeta abre una hoja como la del aporte (la misma medida, el botón principal a la vista, sin barra de scroll propia), una cosa por hoja.

## 6 · Las listas de opciones que propongo

**Tus deudas y cuotas** — campo de monto (el mismo del aporte: teclado numérico, punto de miles), de $0 a $3.000.000 al mes, con una opción rápida «No tengo» ($0). Texto: «¿Cuánto pagas al mes en créditos, tarjetas o cuotas?» y abajo el enlace verificado de la CMF («Revisa tus deudas en la CMF», `conocetudeuda.cmfchile.cl`). Recomiendo el monto y no tramos: la regla muerde en un umbral exacto (15 % de la renta) y un tramo daría una cifra falsa.

**Complementar renta** — primero el monto: «¿Cuánto recibe la otra persona al mes?» (campo de monto, de $1 a $20.000.000); después el tipo, con los mismos chips de la conversación: **Con contrato · Con boletas · Las dos**. Una opción «Quitar», si ya había una.

**Cuánto llevas en tu trabajo** — tres chips: **Menos de 1 año · 1 a 2 años · Más de 2 años**. Con boletas, el texto de la pregunta cambia a «¿Hace cuánto emites boletas?» con los mismos chips (el banco pide 2 años de declaraciones).

**Edad (si la sumas)** — el número exacto («¿Cuántos años tienes?», de 18 a 75), no los rangos: el plazo baja a los 46, 51, 56 y 61 años (a 25, 20, 15 y 10), y el rango 40-49 manda a 25 años a quien tiene 42. Si prefieres chips, los de la conversación (< 30 · 30–39 · 40–49 · 50–54 · 55+), sabiendo ese error.

## Lo que necesito que decidas

1. ¿La edad entra como cuarta tarjeta (no está en la lámina)?
2. ¿La antigüedad se guarda (con el SQL de arriba) y dice la razón propuesta, o queda fuera hasta que la regla del banco la use?
3. ¿La línea chica de las tarjetas se mantiene como en la lámina o se cambia por una que no prometa («Si tienes, puede bajar»)?
