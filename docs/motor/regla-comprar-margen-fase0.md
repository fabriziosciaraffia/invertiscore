# Regla de Comprar · margen de seguridad de 10 % en el arriendo · FASE 0 (solo lectura)

15-dic-2026. Decisión de Fabrizio: para ser Comprar, un depto tiene que seguir conviniendo con el arriendo 10 % más bajo que el
estimado. Es un margen de seguridad, no una corrección: las cifras en pantalla siguen saliendo del arriendo estimado; solo cambia
quién alcanza el nivel. Nada construido: esto es la medición y la propuesta.

## Cómo se midió

- **Universo**: cada fila de `explorar_mapa_todos(25 comunas, ventana de 21 días, pie 20, regla = true)`: **18.656 usados**, los mismos
  que el mapa con la regla. Nuevos fuera (ver §5).
- **Motor**: `calcularActivo` de `src/lib/activo/regla-activo.ts` (`activo-2026-12-02`) con los insumos de la mañana (tasa, UF,
  caps por celda, freno comunal y valor por radio guardados). Para cada depto:
  - **control**: insumos de hoy, sin margen;
  - **A (margen en todo)**: el arriendo × 0,9 entra a la corrida, así que baja el flujo **y** el valor por ingreso;
  - **B (margen solo en el flujo)**: arriendo × 0,9 en la TIR; el valor por ingreso sigue con el arriendo estimado.
  - Además, el g de empate de cada variante con la tasa de hoy y con ±0,05 punto.
- **Control del instrumento**: el control reproduce el nivel guardado en **18.609 de 18.656** (99,7 %); los 47 de diferencia son
  filas que la mañana calculó con otra tasa o UF y todavía no se recalculan. La variante A por `calcularActivo` y por el g de
  empate dan el mismo número (2.086 y 2.086).
- 8 procesos, 37 minutos, local, sin llamadas pagadas. Script temporal, no commiteado.

**Por qué no son 1.725 ni 2.089**: la medición B de la tanda 4 se hizo sobre el parque de ese día (3.814 Comprar). Hoy, con la tasa y
los avisos de esta mañana, el parque tiene **3.777 Comprar**; de ellos **2.086** pasan el margen y **1.691** bajan. Misma regla,
otro día.

## 1 · Dónde entra el margen

`calcularActivo` evalúa el precio con `corridaSinDeuda`, que usa el arriendo en **dos** lugares:

1. **El flujo de la TIR sin deuda** (`tirConG`): arriendo − gastos, año a año, con la plusvalía g.
2. **El valor por ingreso** (`ingresoUF = ingreso anual / cap rate de la celda / UF`), uno de los tres testigos de `valorBase`
   (precio, ingreso, radio: la mediana). El valor base es el precio de salida desde el que crece la plusvalía.

El **g de empate** (`gDeEmpate`) es la plusvalía con que la TIR iguala tasa + 0,5: es lo que decide el nivel (Comprar si
g ≤ g pesimista, Ajustar si g ≤ g normal). La rebaja de Ajustar se busca bajando el precio hasta que g ≤ g pesimista.

| | Comprar | de los 3.777 Comprar de hoy siguen |
|---|---:|---:|
| Hoy (sin margen) | 3.777 | 3.777 |
| **A · margen en el flujo y en el valor por ingreso** | **2.086** | 2.086 |
| B · margen solo en el flujo | 2.662 | 2.661 |

**Recomiendo A.** El valor por ingreso *es* el arriendo capitalizado: si exigimos que convenga con el arriendo 10 % más bajo, el
depto que vale por lo que renta también vale 10 % menos en ese escenario. Con B, el margen se aplica a medias: de los 576 que pasan
con B y no con A, **291 tienen al ingreso como testigo** (el margen no les toca el valor) y **266 al radio** (el ingreso cruza al
radio y se vuelve la mediana). B es un margen más chico disfrazado de 10 %.

Con A, el margen se implementa en un solo punto: `calcularActivo` corre con `arriendoMensual × 0,9` para el **nivel, el g de
empate y la rebaja**; las cifras de pantalla (valor del medio, TIR a 1, 3 y 5 %, «De tu plata») siguen con el arriendo estimado.

## 2 · Columnas, cron y qué va a master

### Columnas (`avisos_evaluados`)

Propuesta: **las columnas que deciden el nivel pasan a ser las del margen**, para que los lectores SQL (mapa, pines, /deptos,
conteos, semanal, asesoría) no cambien una línea; **las de pantalla quedan sin margen**; y se agregan tres para explicar.

| Columna | Hoy | Con el margen |
|---|---|---|
| `nivel_activo` | sin margen | **con margen** (decide) |
| `g_empate` | sin margen | **con margen** (lo dice la comparación: «tendría que subir X % al año», coherente con el nivel) |
| `rebaja_comprar_pct`, `rebaja_sobre_15` | sin margen | **con margen** («Conviene desde UF X») |
| `valor_medio_uf`, `valor_medio_testigo`, `tir_sin_deuda_g*`, `tir_pie20_g*` | sin margen | **sin cambio** (pantalla) |
| `nivel_sin_margen` | — | **nueva**: el nivel con el arriendo estimado (para «Conviene por poco») |
| `g_empate_sin_margen` | — | **nueva**: el g sin margen (diagnóstico y estabilidad) |
| `margen_arriendo_pct` | — | **nueva**: el margen con que se calculó (10); una sola constante en `regla-activo.ts` |

SQL para revisar y aplicar (lo aplica Claude; no corre hasta que el código lo escriba):

```sql
-- 20261217_regla_comprar_margen_columnas.sql
-- El margen de seguridad de 10 % en el arriendo (decisión de Fabrizio, 15-dic-2026): nivel_activo, g_empate y la rebaja pasan a
-- calcularse con el arriendo × 0,9; estas tres columnas guardan lo de sin margen y el margen usado. Solo agrega columnas nulas:
-- ningún lector cambia hasta que el cron escriba con la versión nueva.
alter table public.avisos_evaluados
  add column if not exists nivel_sin_margen text,
  add column if not exists g_empate_sin_margen numeric,
  add column if not exists margen_arriendo_pct numeric;

alter table public.avisos_evaluados
  drop constraint if exists avisos_evaluados_nivel_sin_margen_check;
alter table public.avisos_evaluados
  add constraint avisos_evaluados_nivel_sin_margen_check
  check (nivel_sin_margen is null or nivel_sin_margen in ('Comprar', 'Ajustar', 'No conviene'));

-- El nivel de la noche guarda también el de sin margen, para leer la transición del primer día.
alter table public.activo_nivel_noche
  add column if not exists nivel_sin_margen text;
```

Y `guardar_nivel_noche` suma `ae.nivel_sin_margen` a su `insert … select` y a su `on conflict do update` (se escribe la función
entera en la migración del código, con el plan medido como pide CLAUDE.md).

### El cron `activo-avisos` (en master)

- `COLUMNAS_ACTIVO` suma las tres; `filaActivo` escribe el nivel, el g y la rebaja **con margen** y `nivel_sin_margen` /
  `g_empate_sin_margen` del cálculo sin margen. Es **una corrida más de `corridaSinDeuda` + `gDeEmpate` por depto**. El tiempo en
  Vercel no lo medí (la corrida local hacía muchas variantes a la vez y no sirve de referencia); en el peor caso dobla el costo del
  nivel.
- **`VERSION_ACTIVO` sube** (`activo-2026-12-17` o la fecha del día): la cola toma los ~21.000 avisos. En master hoy son **doce
  corridas por mañana** (~1.950 cada una, ~23.400): sin costo extra el recálculo cabe en una mañana; si el margen dobla el tiempo,
  son ~11.700 por mañana y **toma dos**. Si se quiere en una, se suben las corridas de ese día o se acepta la cola del segundo día,
  que `cierreDeCorrida` no trata como falla salvo en la última corrida. Se mide con la primera corrida en producción
  (`activo_corridas` guarda avisos por corrida).
- Mientras convive la versión vieja con la nueva, el mapa mezcla niveles con y sin margen. Para que no haya una mañana a medias:
  **el lector de la regla filtra por `activo_version = VERSION_ACTIVO` y, sin ella, usa la fila anterior** — o, más simple, el
  interruptor de la regla queda en «prueba» hasta que la cola llegue a cero (hoy ya está en «prueba»: lo ven solo las cuentas de
  prueba).

### Qué va a master y cuándo

1. **La migración** (columnas nulas): cuando Fabrizio la apruebe; no cambia nada visible.
2. **`regla-activo.ts` + el cron** (margen, columnas nuevas, versión): a master **el mismo día**, antes de las 10:10 UTC, porque los
   crons de Vercel solo corren en producción. La rama no puede probarlo en la base sin escribir en producción.
3. **Lo que lo dice** (Franco, «Qué es convenir», la comparación): con la rama de la regla, cuando se encienda.

### `activo_nivel_noche`

Guarda `version`, así que el primer día del margen se distingue en el registro. `activo_comparacion_diaria` mostrará una transición
grande ese día (~1.700 Comprar → Ajustar y ~2.800 Ajustar → No conviene): **no es inestabilidad, es la versión**. Propongo que la
comparación diaria compare solo filas con la misma `version` y cuente aparte las que cambiaron de versión.

## 3 · Cuántos quedan por nivel

Universo: 18.656 usados.

| Nivel | Hoy | Con el margen (A) |
|---|---:|---:|
| Comprar | 3.777 | **2.086** |
| Ajustar, rebaja hasta 15 % | 6.172 | **4.594** |
| Ajustar, rebaja sobre 15 % | 2.116 | **2.610** |
| No conviene | 6.591 | **9.366** |

Transiciones:

| Hoy → con margen | Deptos |
|---|---:|
| Comprar → Comprar | 2.086 |
| Comprar → Ajustar ≤ 15 % | 1.691 |
| Comprar → Ajustar > 15 % | 0 |
| Comprar → No conviene | 0 |
| Ajustar ≤ 15 % → Ajustar ≤ 15 % | 2.903 |
| Ajustar ≤ 15 % → Ajustar > 15 % | 2.178 |
| Ajustar ≤ 15 % → No conviene | 1.091 |
| Ajustar > 15 % → Ajustar > 15 % | 432 |
| Ajustar > 15 % → No conviene | 1.684 |
| No conviene → No conviene | 6.591 |

**Ojo con lo que no estaba en la pregunta**: el margen no solo baja Comprar. **2.775 Ajustar pasan a No conviene** y 2.178 pasan de
tener «Conviene desde UF X» a una rebaja de más de 15 % (sin precio objetivo en la tarjeta). Los Ajustar con precio objetivo bajan de
6.172 a 4.594 aunque suman los 1.691 que vienen de Comprar.

### La rebaja de los 1.691 que bajan de Comprar a Ajustar

**Todos** tienen precio objetivo (ninguno pasa de 15 %).

| Rebaja | Deptos |
|---|---:|
| menos de 1 % | **173** (92 de 0,5 % o menos) |
| 1 a 2 % | 159 |
| 2 a 3 % | 190 |
| 3 a 5 % | 435 |
| 5 a 7,5 % | 370 |
| 7,5 a 10 % | 320 |
| 10 a 15 % | 44 |

Mediana 4,5 % (p25 2,6 %, p75 6,8 %), mínimo 0,2 %, máximo 11,5 %.

## 4 · Los casos raros

- **Ajustar con una rebaja mínima**: no hay de 0,1 %; el mínimo es **0,2 %** (tres deptos). Ej. Providencia, UF 7.491: el g de empate
  pasa de −0,30 (sin margen) a 1,01 con el g pesimista en 1,00; la rebaja de 0,2 % son UF 15. Otros dos: Vitacura UF 7.991 y
  Providencia UF 3.738. Con 173 bajo 1 %, la tarjeta diría «Conviene desde UF 7.476» para un depto de UF 7.491: **eso es lo que
  pide una banda o un redondeo** (ver §6); propongo no mostrar como Ajustar una rebaja de menos de 1 % sin decidirlo antes.
- **Le sobra plata y queda en Ajustar**: **1.770** deptos con flujo positivo a pie 20 % y 30 años quedan en Ajustar con el margen;
  **1.050 eran Comprar hoy**. Ej. Las Condes, UF 16.781, arriendo $3.616.000: le sobran $169.544 al mes y rinde 6,5 % bruto, pero con
  el arriendo 10 % más bajo el g de empate sube a 1,31 contra un pesimista de 1,00; rebaja 2,6 %. Otro en Conchalí, UF 2.050: le sobran
  $122.695, rinde 7,5 %, rebaja 1,2 %. Son los que necesitan el «Conviene por poco» de Franco.
- **De Comprar directo a No conviene**: **ninguno** (0 de 3.777). El margen corre a los Comprar como mucho a un Ajustar de 11,5 %.

## 5 · Los nuevos

No los toca. Las funciones del mapa con la regla filtran `sp.condicion is distinct from 'nuevo'` para el nivel del activo, y
`explorar_mapa_todos` los excluye; el cron `activo-avisos` calcula solo usados. Los nuevos siguen con su veredicto de hoy
(`veredicto_20` / `veredicto_30`). Con el margen en `calcularActivo`, no hay camino por el que un nuevo lo lea.

## 6 · Estabilidad: la tasa ±0,05 punto

Sobre el mismo universo, con el umbral (tasa + 0,5) movido 0,05 hacia arriba y hacia abajo:

| | sin margen | con margen (A) |
|---|---:|---:|
| Cambian de nivel con +0,05 | 344 | 296 |
| Cambian de nivel con −0,05 | 307 | 274 |
| Cambian con alguna de las dos | 651 | 570 |
| Entran o salen de Comprar con +0,05 | 148 | 72 |
| Entran o salen de Comprar con −0,05 | 143 | 96 |

Con el margen el borde de Comprar es **más estable** (72–96 cruces contra 143–148), porque quedan menos deptos pegados al umbral. Aun
así, unos 80 Comprar cambian con cada movimiento de 0,05 de la tasa, y la tasa del Banco Central se mueve así cada pocas semanas. Si
hace falta una banda, la medición dice dónde: los 173 Ajustar con rebaja bajo 1 % y los ~80 del borde. No construida.

## 7 · Textos propuestos

Sin «pide», sin «asesoría de inversión», sin decir de dónde sale el 10 %.

- **La tarjeta** (sin cambio de forma): chip «Ajustar», «Conviene desde UF 7.300». Las cifras («Arriendo estimado», «Rinde al año
  (bruto)», «Pones al mes») siguen con el arriendo estimado.
- **El porqué de Franco** (`porQueRegla`, cuando `nivel_sin_margen` es Comprar y el nivel es Ajustar):
  - con precio objetivo: «Conviene por poco: si el arriendo sale algo más bajo, deja de convenir. Con holgura, conviene desde
    UF 7.300.»
  - si le sobra plata, antes: «Te sobran $170.000 al mes, pero conviene por poco: si el arriendo sale algo más bajo, deja de
    convenir. Con holgura, conviene desde UF 16.345.»
  - si era Ajustar ≤ 15 y queda en Ajustar > 15 (sin precio objetivo): «Para convenir con holgura tendría que bajar más de 15 %.»
- **«Qué es convenir»** (`tema_conviene_regla`, plantillas.ts:404), una frase al final: «Un depto conviene cuando deja ganancia
  aunque suba poco de valor. La prueba: si sube solo lo esperable en su comuna, tiene que ganar al año más que la tasa del crédito
  más medio punto. **Y tiene que seguir conviniendo aunque el arriendo salga 10 % más bajo.** No depende de tu pie ni de tu plazo.»
- **«¿Cómo se calcula?» del mapa** (`textoComoSeCalcula`): la misma frase, si Fabrizio quiere que esté también ahí.

## 8 · Pruebas que cambian

Golden (tiers del QUICK):
- **ACTIVO-AVISOS** (`activo-avisos-catch-test.ts`): la fila con las tres columnas nuevas, la versión, el nivel con margen y las
  cifras de pantalla sin él; mutación: sacar el × 0,9 del nivel tiene que dar rojo, y ponerlo en `valor_medio_uf` también.
- **REGLA-COMPRAR** (`regla-comprar-catch-test.ts`): «Conviene por poco» cuando `nivel_sin_margen` = Comprar y el nivel = Ajustar;
  «Qué es convenir» con la frase del margen; ningún texto con «pide» ni con el origen del 10 %.
- **PRECIO-BAJO-BORDES** (`precio-bajo-bordes-catch-test.ts`): sus bordes de rebaja se calculan con la regla; con el margen cambian
  los deptos de borde, no la regla que fija.
- Los que leen «Conviene desde» de la tarjeta (`compartir-depto`, `explorar-negociar`, `explorar-pasada`, `explorar-pasada-0411`,
  `explorar-todos`, `invierte-v2-e2`, `lo-que-haria-yo`, `recomendacion-rediseno`): fijan la forma del texto, no el nivel; no
  deberían cambiar, salvo los que leen filas vivas y exigen un mínimo de Comprar o de Ajustar con precio objetivo (revisar
  `explorar-todos` §2 y §3 contra el universo nuevo).

Banco (`scripts/eval/banco/situaciones/regla-comprar.ts`): los casos `R_A` / `R_B` y `CASOS_REGLA` son deptos fijos con nivel
esperado; los que hoy son Comprar con g cerca del pesimista pasan a Ajustar y hay que sumar un caso «conviene por poco» y uno «le
sobra plata y queda en Ajustar».

## Queda anotado, no se hace ahora

- Medir la brecha propia entre arriendo publicado y pagado con el historial del lector.
- La venta desde lo que se cierra en el edificio, cuando estén ubicados los edificios.
