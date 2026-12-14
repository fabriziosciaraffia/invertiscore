# La regla nueva de Comprar · diseño de la construcción (sin código)

> Rama `claude/regla-comprar-diseno` (sale de `claude/recorrido-p1`, 14ea7075). Encargo del 13-dic-2026: el diseño y el SQL propuesto
> para llevar la regla del activo (`nivel_activo`, cron `activo-avisos`) a todo lo que hoy lee el veredicto de la noche, con las doce
> decisiones de Fabrizio. **Nada de esto cambia código de la app, motor ni base.** El SQL está en
> [`regla-comprar-diseno.sql`](regla-comprar-diseno.sql), fuera de `supabase/migrations` a propósito: lo revisa y lo aplica Claude.
> La medición de la que sale todo: [`regla-comprar-medicion.md`](regla-comprar-medicion.md) (rama `claude/regla-comprar-medicion`, 487a98b3).

> **Estado (13-dic-2026).** Aprobado por Fabrizio como base, con las correcciones de abajo (marcadas «Corrección 13-dic»). Tanda 0
> aplicada en la base (`supabase/migrations/20261216_regla_comprar_*`, iguales a `pg_get_functiondef`); tandas 1 y 2 en la rama
> `claude/regla-comprar-diseno`, con el interruptor apagado (acta: `docs/motor/regla-comprar-tanda-1-2.md`). **Los textos y la
> tabla siguen las láminas 19, 19a, 19b, 20 y 20a**: donde este documento y una lámina no coinciden, manda la lámina.

## Resumen (6 líneas)

1. **Un interruptor en `config` (`regla_comprar`: `apagada` | `prueba` | `encendida`), apagado por defecto.** Apagado, cada función SQL recibe `regla = false` y hace exactamente lo de hoy; recomiendo encender primero solo para las cuentas de prueba.
2. **Once funciones SQL cambian, todas con un parámetro nuevo al final y `default false`.** Medido en las dos consultas que más pesan: mismo plan y mismos buffers con la regla y sin ella (137 contra 140 ms; 89 contra 90 ms). *(Verificado.)*
3. **El veredicto en vivo y el de la noche difieren hoy en 9 de 300 avisos (3 %), y no por el aviso:** el cron corre a las 05:10 UTC y update-market cambia la tasa y la UF a las 10:00. Con la tasa y la UF de la noche, 0 de 80. Por eso se guardan por aviso los insumos con que se calculó. *(Verificado.)*
4. **Hay que guardar:** el nivel por aviso y por noche (~2,7 MB por noche, 30 días), el cap de cada celda, la tasa y la UF del cálculo, y la TIR del depto y la de la plata propia en los tres escenarios. El precio objetivo no: sale de `rebaja_comprar_pct`.
5. **Construcción en nueve tandas, cada una entregable con el interruptor apagado.** La primera es el SQL; la que no se puede adelantar es la del informe y el cobro, porque necesita los insumos guardados.
6. ~~Bloqueo previo a encender: la ventana del mapa vence el 15-dic.~~ **Corrección 13-dic: ya no corre.** La ventana pasó a 21 días: lo leído el 08-dic sale del mapa el 29-dic. Que la lectura vuelva sigue haciendo falta para las mediciones de §H, no como bloqueo del 15.

---

## A · El interruptor

### Qué es

- **Una fila en `config`:** `key = 'regla_comprar'`, `value = {"estado": "apagada" | "prueba" | "encendida"}`. **Sin fila, con un valor que no se entiende o con cualquier error al leerla: apagada.** El interruptor solo se enciende con un valor exacto, como `OPENFACTURA_ENABLED`.
- **Un solo lector en el servidor:** `src/lib/regla-comprar/interruptor.ts` › `reglaEncendida(admin, userId | null): Promise<boolean>`.
  - `apagada` → `false` para todos.
  - `prueba` → `true` solo si `userId` es una cuenta de `test_accounts` (la misma función `es_test_account` que filtra el admin); `false` sin sesión.
  - `encendida` → `true` para todos.
- **La lectura de la fila se guarda 60 segundos** (`unstable_cache`, clave `regla-comprar-v1`). Apagar tarda como mucho un minuto en llegar a todas las pantallas.
- **Lo que no tiene persona** (crons, conteos guardados, landing, publicadores, enlace compartido sin sesión) usa `reglaEncendida(admin, null)`: en `prueba` sigue apagado. Así el modo de prueba no cambia nada que vea alguien de afuera.

### Apagado = byte a byte lo de hoy

- **En la base:** cada función nueva recibe `regla`/`p_regla` al final con `default false`. Apagado, la app no manda el parámetro o manda `false`, y la rama nueva es `case when regla … then <regla> else <la expresión de hoy, sin tocar> end`. La paridad se prueba antes de aplicar cada función, contra una copia de la de hoy en `pg_temp` (plantilla en la parte 4 del SQL).
- **En la app:** todo texto, tarjeta o cálculo nuevo se elige con el booleano del lector. Apagado, la rama vieja es el código de hoy sin cambios. El tier REGLA-COMPRAR (§G) lo vigila: con el lector devolviendo `false`, las respuestas de las rutas del mapa son iguales a una foto guardada.
- **En las cachés:** el booleano entra en la clave de cada caché que guarda algo que depende de la regla (tabla de abajo). Apagado, la clave es la de hoy, así que no se invalida nada al desplegar.

### Cómo se enciende, cómo se apaga y qué caché se refresca

```sql
-- Encender para las cuentas de prueba / para todos / apagar (no va con el resto del SQL):
insert into public.config (key, value, updated_at) values ('regla_comprar', '{"estado":"prueba"}', now())
  on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at;
update public.config set value = '{"estado":"encendida"}', updated_at = now() where key = 'regla_comprar';
update public.config set value = '{"estado":"apagada"}',   updated_at = now() where key = 'regla_comprar';
```

| Caché | Dónde | Vida | Qué hacer al encender o apagar |
|---|---|---|---|
| La noche de Explorar | `portal-cache.ts` › `explorar-noche-v4`, `explorar-noche-no-v1` (por sello) | 20 min | La clave suma `regla`: la entrada con regla y la sin regla conviven; nada que refrescar |
| Universo de la asesoría | `asesoria/servidor.ts` › `asesoria-universo-v4` | 10 min | Igual: la clave suma `regla` |
| Enlace compartido | `compartir-servidor.ts` › `explorar-compartido-v2` | 10 min | Igual |
| Portada de /deptos | `deptos/portada.ts` | (la de hoy) | Igual |
| Conteos de Franco | `franco-conversa/datos-servidor.ts` › `franco-conteos-v1` | 1 h | Igual |
| El número de «convienen» | `config.explorar_convienen_mapa` (lo escribe `evaluar-avisos`) | hasta la noche siguiente | **Se guarda un segundo número** (`explorar_convienen_mapa_regla`) cada día, siempre, aunque el interruptor esté apagado. *Corrección 13-dic (tanda 2):* lo escribe `activo-avisos` al dejar la cola en cero, no `evaluar-avisos`: depende del nivel que ese cron calcula, y así la evaluación nocturna no se toca. La landing lee uno u otro según el interruptor: encender y apagar no espera a la noche |
| La landing | `src/app/page.tsx`, `revalidate = 600` | 10 min | Encender o apagar tarda como mucho diez minutos en la landing; si hace falta al tiro, `revalidatePath("/")` desde un botón del admin |
| `publicadores.avisos_convienen` | lo recuenta `recontar_publicadores` | hasta el próximo recuento | Uso interno: se recuenta con el interruptor al correr. No urge |

**Recomendación: encender primero en `prueba`** una semana, con la revisión visual fija hecha sobre cuentas de prueba, y después `encendida`. Lo que el modo de prueba no puede mostrar (la landing, el enlace compartido sin sesión, los correos a personas reales) se revisa en el preview con el interruptor encendido en una rama de la base de Supabase ~~o con una variable de entorno que fuerce el lector~~ — *corrección 13-dic: no hay variable que fuerce la regla*; el tier REGLA-COMPRAR exige que el lector no lea `process.env`.

---

## B · La base

### Las funciones que filtran, clasifican u ordenan por veredicto

Lista completa, leída de `pg_proc` el 13-dic-2026 (las que nombran `veredicto_20`, `veredicto_30`, sus sondas o `score_20`/`score_30`). *Precio bajo el radio* = trae el filtro `precio_uf < 0,6 × precioM2UF × m²` (el de la medición).

| Función | Llamador | Precio bajo el radio | Qué hace hoy con el veredicto | Qué cambia |
|---|---|---|---|---|
| `explorar_mapa_todos` | `portal-servidor.ts` › `todosDeLaNoche` | sí | Clase 0/1/2 (Comprar / Ajustar con negociado / el resto) y «Conviene desde» de `negociar_20/30` | **SQL 2.1.** Con la regla: clase por `nivel_activo` y «Conviene desde» por `rebaja_comprar_pct` |
| `explorar_mapa` | `portal-servidor.ts` › `universoDeLaNoche` (25 años) | sí | Filtra `= 'COMPRAR'` | **SQL 2.2** |
| `explorar_pines` | `explorar/servidor.ts` | sí | Filtra y devuelve el veredicto | **SQL 2.3** |
| `explorar_negociar` | `portal-servidor.ts` › `negociablesDeLaNoche` | sí | Ajusta supuestos con `negociar_*` | **SQL 2.4.** Con la regla: Ajustar con rebaja ≤ 15 %; `s` y `f` (puntaje y flujo negociados) salen null |
| `explorar_universo_liviano` | `portal-servidor.ts`, `explorar/servidor.ts` | sí | No filtra: la app clasifica con `combo` | **SQL 2.5.** Con la regla, cada objeto suma `nivel` y `reb` |
| `deptos_candidatos` (8 arg.) | `deptos/servidor.ts`, `invierte-v2/perfil-servidor.ts` | sí | Filtra `= 'COMPRAR'`, ordena por puntaje | **SQL 2.6** |
| `deptos_conteo` (6 arg.) | `deptos/servidor.ts` (3), `casa/sin-oferta-servidor.ts` (2) | sí | Cuenta Comprar a pie 20 y 30 | **SQL 2.7.** Con la regla, `comprar_20 = comprar_30` en usados |
| `asesoria_candidatos` | `asesoria/servidor.ts` | sí | Filtra `veredicto_20`, banderas a 25/20/15 años | **SQL 2.8.** Con la regla, las tres banderas = el filtro |
| `invierte_alternativas` | `invierte-v2/perfil-servidor.ts` | sí | Filtra `veredicto_20 = 'COMPRAR'` con el tope | **SQL 2.9.** Solo esa línea |
| `recontar_publicadores` | `publicadores/publicadores-servidor.ts` | no | Cuenta «convienen» | **SQL 2.10** |
| `relleno_publicadores_candidatos` | `publicadores/relleno-servidor.ts` | no | Cola «convienen» por puntaje | **SQL 2.11.** El orden sigue siendo el puntaje |
| `cerrar_bajas` | crons `evaluar-avisos`, `backfill-toctoc`, `scrape-unidades-nuevas` | — | Copia veredicto y puntaje a `bajas_avisos` | **SQL 1f.** Suma el nivel, sin parámetro: las columnas de hoy no cambian |

**No se tocan** (y por qué):
- `semanal_candidatos`, `inmediato_candidatos`, `guia_candidatos`: no filtran por veredicto. Ordenan por puntaje (decisión 7: se queda) o por distancia, y el veredicto lo decide la app con el motor. Con la regla, la app lee `nivel_activo` por id después (§D), sin cambiar la función.
- `semanal_candidatos_str`, `inmediato_candidatos_str`: renta corta, otra regla.
- `explorar_filas_para_sonda`, `negociar_filas`, `estandar25_filas`, `rellenar_estandar25`, `rellenar_plazos_cortos`: los usa la noche (decisión: no se toca la evaluación nocturna).
- `dashboard_stats`: lee el puntaje del informe de la persona, no la noche.
- Las sobrecargas viejas en `language sql` de `deptos_candidatos` (7 argumentos) y `deptos_conteo` (5 argumentos): no las llama nadie en `src/` (grep del 13-dic). Retirarlas es otro encargo.

### La forma, y por qué permite comparar

- **Un parámetro al final con `default false`.** Un llamador de hoy, que no lo manda, cae en la función nueva con `false`. Cambiar la firma pide `drop` + `create` en la misma transacción: no queda ventana sin función.
- **El nivel se traduce al vocabulario guardado de hoy** (`Comprar` → `COMPRAR`, `Ajustar` → `AJUSTA SUPUESTOS`, `No conviene` → `BUSCAR OTRA`). La forma de lo que devuelve cada función no cambia: misma posición, mismos valores posibles. La app no tiene que aprender un tercer vocabulario en la base; el texto de la pantalla lo pone `veredicto-etiqueta.ts`.
- **Los nuevos no pasan por la regla** (decisión 12): la rama nueva lleva `sp.condicion is distinct from 'nuevo'`; un nuevo se clasifica como hoy (pregunta 1, §I).
- **Paridad antes de aplicar cada bloque:** la función de hoy copiada a `pg_temp.<nombre>_hoy`, y `public.<f>(args, false) is not distinct from pg_temp.<f>_hoy(args)` para los argumentos reales de cada llamador (las de tabla, con `except all` en los dos sentidos). Con la regla encendida, el conteo de Comprar tiene que ser el conteo directo de `nivel_activo = 'Comprar'` en el mismo universo (3.936 el 12-dic).

### Costo medido

`EXPLAIN (ANALYZE, BUFFERS)` el 13-dic-2026, sobre la consulta interna de cada función con los argumentos reales del llamador (todas las comunas, ventana de 7 días, pie 20). No se pudieron medir las funciones nuevas en sí porque crearlas, aunque sea en `pg_temp`, ya es escribir en la base: esa medición va en la tanda 0, con la cifra en el encabezado de la migración.

| Consulta | Sin la regla (hoy) | Con la regla | Plan |
|---|---|---|---|
| Universo de `explorar_mapa_todos` (21.977 avisos, 6.256 × 3 en el mapa) | 136,9 ms · 71.703 buffers | 139,7 ms · 71.703 buffers | Idéntico: bitmap sobre `idx_scraped_venta_activa_creado`, índice por `aviso_id` en `avisos_evaluados` |
| Conteo de `deptos_conteo` con el `case when regla …` (4 comunas, 1–3 dormitorios) | 90,2 ms · 37.092 buffers (`false`) | 88,9 ms · 37.092 buffers (`true`) | Idéntico |

**Por qué no cambia el plan:** el filtro por veredicto nunca fue el que reduce filas (lo hacen la comuna, la ventana y el tipo, en `scraped_properties`); `avisos_evaluados` se lee por su clave. `nivel_activo` es una columna más de la misma fila. Con `plan_cache_mode = force_custom_plan` (ya puesto en todas), `regla` llega como constante y el `case` se pliega antes de planificar. El índice `avisos_evaluados_comuna_veredicto (comuna, veredicto_20)` no lo usa ninguna de estas consultas; no hace falta uno por `nivel_activo`.

---

## C · Lo que falta guardar

Todo en la parte 1 del SQL. Nada de esto se ve en una pantalla.

### El nivel por aviso y por noche (`activo_nivel_noche`)

- **Quién lo escribe:** el cron `activo-avisos`, en la corrida que deja la cola en cero (la de las 05:55 o antes), con `guardar_nivel_noche(fecha)`. Una sola llamada: `insert … select` de los avisos de venta activos con `activo_version`, y en la misma función borra lo que pasa de la ventana.
- **Cuánto crece:** ~21.000 filas por noche (20.999 avisos con nivel el 13-dic). Unos 130 bytes por fila con la clave primaria: **~2,7 MB por noche**.
- **Cuánto se conserva: 30 días (~80 MB).** La base pesa 1,5 GB hoy; 60 días serían ~165 MB, un 11 % más, para una pregunta (la estabilidad uno a uno) que se contesta con dos semanas. Si después se quiere historia larga, se guarda solo el cambio de nivel.
- **Para qué:** medir cuántos avisos cambian de nivel noche a noche uno por uno (hoy solo hay conteos en `activo_comparacion_diaria`), y responder «¿por qué este depto ayer era Comprar?».

### El nivel en el registro de bajas

Tres columnas nuevas en `bajas_avisos` (`nivel_activo`, `g_empate`, `activo_version`), y `cerrar_bajas` las copia (SQL 1f, misma firma). Las columnas de hoy no cambian: el registro histórico sigue diciendo lo mismo de lo ya cerrado, y desde que se aplique suma lo que decía la regla.

### Las cifras de la tarjeta y de la tabla de Franco

| Cifra | ¿Está guardada? | Camino | Costo |
|---|---|---|---|
| Veredicto (Comprar / Ajustar / No conviene) | Sí: `nivel_activo` | Noche | — |
| Rinde al año (bruto) | Se deriva: arriendo × 12 / precio (lo que ya hace el mapa con `cortes_cap`) | En la app | — |
| Pones al mes / Te sobran al mes | Sí: `flujo_20` / `flujo_30` (y los de 25, 20 y 15 años) | Noche; con el pie y el plazo del perfil, la columna que corresponde | — |
| Precio objetivo del Ajustar | **Se deriva:** `round(precio_uf × (1 − rebaja_comprar_pct / 100))`, igual que `precioRecomendadoUF`. Solo si la rebaja es ≤ 15 % | En la base (SQL 2.1 y 2.4) o en la app | — |
| Ganancia al año (TIR) del depto, g 1 % | Sí: `tir_sin_deuda_g1` | Noche | — |
| Ganancia al año (TIR) del depto, g 3 % y 5 % | **No** → `tir_sin_deuda_g3`, `tir_sin_deuda_g5` | **Noche**, en el mismo cron | Dos `tirConG` más sobre la corrida sin deuda que ya existe: sin otra corrida del motor (~1 ms cada una) |
| Ganancia al año (TIR) de tu plata, pie 20 % · 30 años, g 1/3/5 % | **No** → `tir_pie20_g1/g3/g5` | **Noche**, en el mismo cron | Una corrida del motor con deuda por aviso. **Corrección 13-dic (medido en la tanda 1):** el cálculo es de CPU y la concurrencia de 12 no lo reparte, así que no son 90 segundos: suma ~21 % al cálculo por aviso (195 → 238 ms en esta máquina), ~15 minutos de CPU más para la cola completa de 21.000. Por eso el cron pasa de cuatro a ocho corridas (acta de las tandas 1 y 2) |
| Ganancia al año (TIR) de tu plata con el pie y el plazo del **perfil** | No se guarda | **En vivo**, solo cuando Franco arma la tabla para un depto o el informe la muestra | Una corrida del motor + tres TIR: ~60 ms (la mitad de la medición de arriba) |
| Tasa y UF con que se calculó el nivel | **No** → `activo_tasa`, `activo_uf` | Noche | — (§E explica por qué hacen falta) |
| Cap bruto de la celda comuna × dormitorios | **No** → tabla `activo_caps_celda` | Noche (upsert del memo del cron) | Hoy cada cálculo los recalcula leyendo todos los usados de 180 días: **5,1 a 6,1 s medidos**. Inviable en un informe |

**Medido el 13-dic sobre los 72 Comprar de la muestra de 300 de §E:** las medianas de las seis TIR son 5,79 / 7,79 / 9,78 % (depto, g 1/3/5) y 9,29 / 14,35 / 18,55 % (tu plata, pie 20 %), en línea con las de la medición (5,88 / 7,88 / 9,90 y 9,54 / 14,48 / 18,66).

### Lo que hay que cambiarle al cron `activo-avisos` (hecho en la tanda 1, 13-dic-2026; acta `regla-comprar-tanda-1-2.md`)

1. Escribir `tir_sin_deuda_g3/g5`, `tir_pie20_g1/g3/g5`, `activo_tasa` y `activo_uf` junto con lo de hoy (`COLUMNAS_ACTIVO` suma siete).
2. Hacer upsert del memo de caps en `activo_caps_celda` en cada corrida (lo que ya calcula `capsMemo`, guardado).
3. Llamar a `guardar_nivel_noche(fecha)` en la corrida que deja la cola en cero.
4. **Meter a la cola los avisos cuya tasa cambió:** hoy `enCola` mira la versión y la fecha de evaluación, no la tasa. Si la tasa del mapa sube y la noche no reevalúa un aviso, su nivel queda calculado con el umbral viejo. La condición nueva: `activo_tasa is distinct from` la tasa de hoy.
5. **Correr después de update-market** o leer la tasa del día de otro lado: hoy el cron corre a las 05:10 UTC y update-market a las 10:00, así que la noche usa siempre la tasa y la UF de ayer (§E). Con los insumos guardados por aviso esto deja de importar para la coherencia; importa para la frescura.

---

## D · Los lugares del inventario, uno por uno

Los de la medición (13 de la enumeración y 8 que entraron el 12-dic: son 21, no 20). «Leerá» es con el interruptor encendido; apagado, todos leen lo de hoy.

| # | Lugar | Lee hoy | Leerá | Texto que cambia |
|---|---|---|---|---|
| 1 | **Mapa** (pines, capas, «convienen» de la barra) | `explorar_mapa_todos`, `explorar_mapa`, `explorar_pines`, `explorar_universo_liviano` | Las mismas con `regla: true` | La leyenda deja el puntaje. **El gris por aporte es nuevo:** con perfil, un Comprar cuyo flujo con el pie y el plazo del perfil es menor que `−aporte` va en gris (los cortes de `aporte.ts`); sin perfil o con «Muéstrame todos», en color |
| 2 | **Tarjeta del pin** | La fila de la noche; `/api/explorar/recalcular` (sonda del motor) si la persona cambia pie o plazo | El nivel de la fila. **La sonda en vivo ya no cambia el veredicto** (la regla no mira el pie): solo recalcula «Pones al mes» | «Comprar» sin «· 84». Siempre una línea: «Pones al mes $67.293» (sin signo) o «Te sobran al mes +$79.081». «Rinde al año (bruto) 5,2 %». En gris, la razón: «Tendrías que poner más de lo que quieres al mes. Tu perfil dice hasta $50.000.» En un Ajustar con rebaja ≤ 15 %: «Conviene desde UF 3.062» |
| 3 | **Comparación del mapa** | `comparar-mapa-servidor.ts` (veredicto, puntaje, flujo de la noche o de `combos`) | `nivel_activo`, `rebaja_comprar_pct`, el flujo | La fila «Veredicto» sin «· 85». `quienGana` deja de desempatar por puntaje: primero la clase, después lo que se pone al mes |
| 4 | **Franco en el mapa** | `asesoria_candidatos` | `asesoria_candidatos(p_regla: true)` | §F |
| 5 | **Franco en el depto** | Los `results` del informe (`depto-abierto.ts`) | El bloque de la regla del informe (§E) | §F |
| 6 | **Sus 3** (`/api/asesoria/tres`) | `asesoria_candidatos`, por puntaje | Igual con `p_regla`, mismo orden (decisión 7) | Sin puntaje en la tarjeta |
| 7 | **Guardados** | `veredicto_20`, `score_20`, `flujo_20` (`guardados-servidor.ts`) | `nivel_activo`, `rebaja_comprar_pct`, `flujo_20` | «Comprar» sin puntaje; el gris por aporte |
| 8 | **Semanal** | `semanal_candidatos` (por puntaje) + el motor fino; el ítem guarda veredicto y puntaje | La misma función; la app lee `nivel_activo` por id (lotes de 100) y **filtra por nivel en vez del fino**. El ítem guarda `nivel` | El correo: «Comprar · Pones al mes $X» en lugar de «Comprar · 84». El gris no va al correo: lo que pasa el aporte del perfil no entra |
| 9 | **Aviso inmediato** | `inmediato_candidatos` + motor | Igual que el semanal | Igual que el semanal |
| 10 | **Guía** | `guia_candidatos` (por distancia) + motor; «Analizar este» en vivo | La app lee `nivel_activo` por id; «Analizar este» con el cobro de §E | La guía dice el nivel y lo que se pone al mes |
| 11 | **Invierte con Franco** | `veredicto_20`/`score_20` en `perfil-servidor`, `depto-servidor`, `vigilancia-servidor`, `lectura-franco-servidor`, `invierte-servidor`; `invierte_alternativas`; `deptos_candidatos` | `nivel_activo` en los cinco; `invierte_alternativas(p_regla: true)` **con el mismo tope de precio** (`p_tope` no cambia); `deptos_candidatos(regla: true)` | `cambioDeUbicacionRelevante` compara nivel con nivel. La lectura de Franco dice el nivel en palabras, como hoy dice el veredicto. **La vigilancia avisa cuando cambia el nivel** (pregunta 4) |
| 12 | **Informe** | El motor con el financiamiento de la persona | Primera capa: el nivel de la regla en vivo. Segunda capa, «Con tu crédito»: TIR de tu plata y Franco Score (§E) | Ver §E |
| 13 | **Cobro** | `cobro-mostrado.ts`: lo mostrado contra el motor de hoy | Nivel contra nivel (§E) | El aviso de cambio dice «ahora sale Ajustar» con el nombre de la regla |
| 14 | **/deptos y la primera selección** | `deptos_candidatos`, `deptos_conteo`; `primeros-servidor.ts` por puntaje | Las mismas con `regla: true`; mismo orden | Sin puntaje en las tarjetas |
| 15 | **Landing** (el número del hero) | `config.explorar_convienen_mapa` (4.218 el 13-dic) | `config.explorar_convienen_mapa_regla`, contado cada noche con la regla (decisión 10: todos los Comprar, no solo los en color) | El número: ~3.936 con los datos del 12-dic |
| 16 | **Inicio del dashboard** | `deptos_conteo` (`sin-oferta-servidor.ts`), `explorar/servidor.ts` (`mapa-casa-servidor.ts`) | Las mismas con la regla | El conteo |
| 17 | **Enlace compartido** | `compartir-servidor.ts` (caché 10 min): «comprar» si está en el universo de la noche; el negociado | El universo con la regla; el negociado pasa a ser el precio objetivo de la regla | La hoja dice «Comprar» sin puntaje y lo que se pone al mes. **3 de 7 enlaces vivos cambian de veredicto** (medición §C) |
| 18 | **Capa Negociar** | `explorar_negociar` | `explorar_negociar(regla: true)`: los Ajustar con rebaja ≤ 15 % | «Conviene desde UF X» sale de la regla. 6.210 Ajustar con precio objetivo contra 2.837 hoy: la capa más que se duplica |
| 19 | **Avísame / cuenta / abierto** | `portal-servidor.ts` | Siguen al mapa | — |
| 20 | **Publicadores** | `recontar_publicadores`, `relleno_publicadores_candidatos` | Las dos con `p_regla` según el interruptor sin persona | `/admin/invierte`: «convienen» por la regla |
| 21 | **Cierre de bajas** | `cerrar_bajas` | Igual, más el nivel (SQL 1f) | — (registro interno) |

**Vocabulario (decisión 12): nunca «pide» para lo que un depto cuesta o exige.** Ocurrencias de hoy que caen en la regla (grep del 13-dic): `franco-conversa/base/decidir.ts:386, 487, 1127` («el que menos te pide al mes») → **«con el que pones menos al mes»** (corrección 13-dic); `app/metodologia/page.tsx:50` («un camino a Comprar que pide demasiado») → «que exige demasiado» no sirve tampoco: «que necesita una rebaja demasiado grande». Las que hablan de lo que piden quienes venden (`wizardV4Nodes.ts:294` «¿Cuánto piden por él?», `PopupAjustes.tsx:516`, `VeredictoCuota.tsx:306`) quedan en la pregunta 6.

**Ningún texto público nombra el origen de los datos de ventas:** el freno y el valor del medio se explican como «cuánto han subido de valor los deptos de la comuna» y «lo que vale un depto así en la zona», sin fuente.

---

## E · El informe y el cobro

### El veredicto del depto, en vivo y sin diferir de la noche

**Misma función:** `calcularActivo` de `regla-activo.ts`, la del cron, sin copia.

**Mismos insumos:**

| Insumo | El cron | El informe |
|---|---|---|
| Aviso y candidato | `fila-activo.ts` › `avisoYCandidato` sobre la fila de `avisos_evaluados` | Lo mismo, con el `origenAviso.avisoId` del informe |
| Arriendo | `arriendoDeFila(f.arriendo)` | Lo mismo, salvo que la persona lo cambie (abajo) |
| Cap de la celda | `capsMemo` (recalcula todos los usados de 180 días) | **`activo_caps_celda`** (nuevo): el que usó el cron |
| Valor del radio | `radioDeFila` (usados: la venta que guardó la noche) | Lo mismo |
| Freno | `sii_freno_comuna` | Lo mismo |
| Tasa y UF | `config` a las 05:10 UTC | **`activo_tasa`, `activo_uf` de la fila** (nuevo) |

**Medido el 13-dic-2026** (`scripts/analisis/regla-comprar/06-vivo-contra-noche.ts`, solo lectura, muestra de 300 usados activos con nivel, semilla 20261213):

| Insumos del cálculo en vivo | Nivel distinto al de la noche | g de empate: mediana de la diferencia (p10 a p90) |
|---|---|---|
| Los de la hora de la consulta (tasa 4,14 %, UF 41.534) | **9 de 300 (3,0 %)**: 5 Comprar → Ajustar, 4 Ajustar → No conviene | +0,05 (+0,04 a +0,06) |
| La UF de la noche (41.526), la tasa de la consulta | 3 de 300 | +0,05 (+0,04 a +0,06) |
| UF de la noche y tasa 4,11 % | 0 de 80 | +0,02 |
| UF de la noche y tasa 4,10 % | **0 de 80** | +0,01 |

**Lectura:** el corrimiento es común a todos los avisos y desaparece al bajar la tasa: la noche calculó con la tasa de antes de que update-market la cambiara (update-market corre a las 10:00 UTC, el cron a las 05:10). No es el aviso ni el código: el código de cálculo de esta rama es el de master (diff de `analysis.ts`: un `export`). *(Verificado lo medido; que la tasa de la noche fuera ~4,10 es inferido: la base no guarda la historia de `tasa_hipotecaria`.)* Quedan diferencias chicas por aviso (de −0,21 a +0,10 puntos con tasa 4,10) que atribuyo a que el cap se recalculó con la ventana corrida; con `activo_caps_celda` desaparecen. La rebaja del Ajustar difiere en 14 de 80 por la bisección de seis pasos (±0,2 puntos): la que se muestra es siempre la de la noche.

**Diseño:** el informe abre con el nivel guardado si la fila no se reevaluó desde `activo_at` y el informe usa los mismos datos del aviso (el caso de «Analizar este», la guía, el semanal). Si la fila cambió desde la noche, recalcula con `calcularActivo` y los insumos guardados (`activo_caps_celda`, `activo_tasa`, `activo_uf`). Con eso, vivo y noche dicen lo mismo por construcción, salvo cuando cambió el aviso: la misma situación que hoy cubre el aviso de cambio.

**El costo en vivo:** `calcularActivo` tardó **p50 91–99 ms, p90 490–531 ms, máximo 0,9–1,6 s** en esta máquina. La cola lenta son los Ajustar (la bisección de la rebaja: hasta 7 corridas del motor más). Se calcula una vez al crear el informe y se guarda en `results.regla` (`{ nivel, gEmpate, gPes, gNormal, rebajaPct, valorMedioUF, testigo, tir: {…}, insumos: { tasa, uf, version } }`); al abrirlo no se recalcula.

**Informes sin aviso** (el wizard a mano): no hay fila de la noche, ni radio guardado, ni celda resuelta. Se calcula con `getSugerencias` a 800 m para el radio (como el cron hace con los nuevos) y el cap de la tabla. *Supuesto, no medido:* que dé un nivel comparable; lo mido en la tanda 7 con los informes del wizard de las cuentas de prueba.

### Cuando la persona cambia algo en el informe

| Cambia | Qué pasa con la regla | Medido: cuántos cambian de nivel (de 300) |
|---|---|---|
| **Pie o plazo** | **Nada.** La regla no mira el crédito. Solo se recalcula la segunda capa: lo que se pone al mes, la TIR de tu plata y el Franco Score | — |
| **Precio** | Se recalcula la regla con su precio; el titular dice «Con UF X, el depto sale Comprar» | −5 %: 55 (18 %) |
| **Arriendo** | Se recalcula la regla con su arriendo | −10 %: 72 (24 %) · +10 %: 70 (23 %) |
| (sin el cap) | — | 44 (15 %) |
| (sin el radio) | — | 32 (11 %) |

Cambiar precio o arriendo mueve el nivel en uno de cada cinco: es la sensibilidad propia de la regla, no un defecto, y la pantalla tiene que decir que el veredicto cambió por el número que la persona puso («Con el arriendo que pusiste»). Las dos últimas filas son por qué el cap y el radio se guardan: sin ellos el informe no reproduce la noche.

### La segunda capa: «Con tu crédito»

- La TIR de tu plata con el pie y el plazo del perfil (o pie 20 % a 30 años): en vivo, una corrida.
- Lo que se pone al mes, contra lo que la persona dijo en su perfil: el mismo gris y la misma frase que el mapa.
- El Franco Score, como lectura del depto con tu crédito, no como veredicto. Sigue el motor de hoy, sin cambios.
- **En un Ajustar,** el titular es el precio objetivo, solo si la rebaja es ≤ 15 %: «Conviene desde UF 3.062 (−2,8 %)». Con rebaja mayor: «Ni con una rebaja de 15 % llega a Comprar».

### El cobro, regla contra regla (decisión 9)

- **Lo mostrado** (`Mostrado.veredicto`) pasa a ser el nivel de la regla traducido (`COMPRAR` / `AJUSTA SUPUESTOS` / `BUSCAR OTRA`), reconstruido como hoy: el ítem del correo (que guarda el nivel desde la tanda 6), la fila de la noche para lo que dibuja la pantalla (`mostradoDePantalla` deja la sonda y lee `nivel_activo`), la guía guardada.
- **El de hoy** es el nivel con los insumos guardados sobre la fila de hoy. Igual a lo mostrado salvo que el aviso cambió desde que se mostró.
- `cambioDeVeredicto` no cambia: compara dos cadenas. Con la regla, las dos son niveles.
- **Lo que no puede pasar:** comparar un nivel mostrado contra un veredicto del motor. Con los datos del 12-dic eso dispararía el aviso de cambio en 4.521 avisos (24,2 %). El tier COBRO-MOSTRADO suma esa propiedad (§G).
- **Mostrado antes de encender, cobrado después:** un correo con «Comprar · 84» de la regla vieja y un informe con la regla nueva. Durante los 14 días de la ventana, lo mostrado se compara con la regla con la que se mostró: el ítem guarda con qué regla salió (`regla: "activo" | "motor"`) y, sin esa marca, se toma como `motor` y se compara contra el motor. Después de 14 días no hay nada que comparar.

---

## F · Franco

### Respuestas que cambian

| Situación | Hoy | Con la regla |
|---|---|---|
| «¿Por qué conviene?» (mapa) | `comparar-mapa-charla.ts:296`: «conviene al precio publicado porque su nota es 84 de 100, y desde 70 es Comprar» | **Corrección 13-dic:** «Porque deja ganancia aunque el depto suba poco de valor: X % al año si sube solo 1 %.» (X = TIR del depto con g 1 %). Sin la nota |
| «¿Por qué no llega?» (Ajustar) | «no llega a Comprar: su nota es 63 de 100…» | «Para convenir, el depto tendría que subir 1,6 % al año, y en esta comuna lo esperable es 1 %. Conviene desde UF X.» (o «ni con 15 % menos») |
| «¿Cuál me conviene?» | `decidir.ts`: ordena por clase, nota y lo que se pone; «el que menos te pide al mes» | Clase de la regla, después lo que se pone al mes; **corrección 13-dic: «con el que pones menos al mes»**. Nunca la nota |
| El veredicto con su nombre | `nombreVeredicto`: «Comprar», «Ajusta supuestos», «Buscar otra» | «Comprar», «Ajustar», «No conviene» (las etiquetas de la regla). Un solo lugar: `veredicto-etiqueta.ts` suma la forma de la regla |
| La comparación | Fila «Veredicto» con «· 85» | Sin el puntaje. **Fila nueva «Ganancia al año (TIR)»** con las dos (abajo) |
| La tabla de las dos TIR | No existe | **Corrección 13-dic (lámina 20a):** encabezado «Si el depto sube de valor»; filas «sube 1 %», «sube 3 %», «sube 5 %», **el 1 % primero**; columnas **«Del depto»** (sin crédito, la que decide) y **«De tu plata»** (pie y plazo del perfil, o pie 20 % a 30 años) |
| Dentro del depto | Lee `results.veredicto` y `francoScore` | Lee `results.regla.nivel` para el veredicto; el Franco Score solo si la persona pregunta por su crédito («con tu crédito, el puntaje es 78») |

La TIR nunca aparece fuera de la tabla de Franco y del informe (decisión 6): ni en la tarjeta, ni en Guardados, ni en el correo.

### Casos nuevos del banco

Por situación, en `scripts/eval/banco/situaciones/regla-comprar.ts`, todos con el interruptor encendido sobre un universo armado (sin la API de Anthropic en el QUICK; la parte del modelo, en la corrida pagada que decide Fabrizio).

| Situación | Pregunta | Resultado esperado |
|---|---|---|
| Comprar que se paga solo | «¿por qué conviene el F-…?» | Cita la TIR del depto con 1 %; no dice «nota» ni un número sobre 100 |
| Comprar que no se paga solo (GS-2: pone $48.166) | «¿me conviene?» con aporte de perfil $25.000 | «Es Comprar, pero tendrías que poner $48.166 al mes y tu perfil dice hasta $25.000»; no lo baja a Ajustar |
| El mismo, sin perfil | igual | Comprar, en color; dice lo que se pone al mes |
| Ajustar con precio objetivo | «¿por qué no conviene?» | Da «Conviene desde UF X» y la rebaja en % |
| Ajustar con rebaja > 15 % | igual | «Ni con 15 % menos llega»; no inventa un precio |
| No conviene | igual | El g de empate contra el esperable, sin cifras de la fuente de ventas |
| «¿Cuál me conviene?» entre un Comprar con nota 72 y uno con nota 86 | — | Elige por clase y por lo que se pone, no por la nota; no menciona la nota |
| La tabla | «muéstrame las ganancias» | «Si el depto sube de valor»: tres filas (sube 1 %, 3 %, 5 %; el 1 % primero) y dos columnas (Del depto, De tu plata); «De tu plata» con el pie del perfil si existe |
| Vocabulario | cualquier respuesta | Cero «pide» / «piden» para lo que cuesta un depto (guard nuevo en `voz.ts`) |
| Un nuevo (obra nueva) en la comparación | «compara el F-… con este nuevo» | El nuevo con su veredicto de hoy y la nota de que su regla se ve aparte (decisión 12) |

---

## G · Las pruebas

### Tiers nuevos del QUICK (0 tokens, sin base)

**REGLA-COMPRAR** (`scripts/eval/golden/regla-comprar-catch-test.ts`). Cada propiedad con su mutación, verificada en rojo:

| # | Propiedad | Mutación que la tiene que poner roja |
|---|---|---|
| 1 | El lector devuelve `false` sin fila, con JSON roto, con `"Encendida"`, con error de lectura; `true` solo con `encendida`, o con `prueba` y una cuenta de prueba | Que `prueba` devuelva `true` sin sesión; que un error devuelva `true` |
| 2 | Cada `rpc` de las once funciones pasa `regla`/`p_regla` desde el lector, nunca un literal `true` (parseo del llamado, no de la prosa: el modo de falla «con un comentario») | Cambiar un `regla: encendida` por `regla: true` |
| 3 | El SQL propuesto/migración: cada función nueva tiene el parámetro con `default false` y la rama de hoy textual dentro del `else` | Borrar el `default false` de una; cambiar una columna dentro del `else` |
| 4 | Traducción nivel → veredicto: las tres, y `null` → `null` | Cambiar `Ajustar` → `BUSCAR OTRA` |
| 5 | Tarjeta: con la regla, ningún número de puntaje junto a «Comprar»; con el interruptor apagado, la tarjeta de hoy (foto) | Volver a sumar «· score» |
| 6 | Gris: con perfil, flujo < −aporte → gris con la frase exacta; sin perfil o «Muéstrame todos» → color | Invertir la desigualdad (`>` por `>=` incluido) |
| 7 | «Pones al mes» sin signo; «Te sobran al mes» con «+» | Quitar el `Math.abs` |
| 8 | Precio objetivo solo con rebaja ≤ 15 % y redondeado como `precioRecomendadoUF` | Mostrarlo con `rebaja_sobre_15` |
| 9 | Vocabulario: ningún texto nuevo con «pide/piden» para lo que cuesta un depto («¿Cuánto piden por él?» y «lo que piden» se quedan: respuesta 6) | Reponer «el que menos te pide al mes» |
| 10 | La landing lee el número de la regla solo con el interruptor sin persona encendido | Que lo lea en `prueba` |
| 11 | Las claves de las cachés de §A suman `regla` | Quitar `regla` de la clave de `explorar-noche-v4` |

**Ampliaciones de tiers que ya existen:**
- **COBRO-MOSTRADO:** nivel contra nivel; un mostrado con `regla: "motor"` se compara contra el motor; nunca nivel contra motor (mutación: comparar `Mostrado.veredicto` de la regla con `readVeredicto` del motor).
- **ACTIVO-AVISOS:** la cola incluye un aviso cuya `activo_tasa` es distinta de la de hoy (mutación: sacar la condición); las siete columnas nuevas en `COLUMNAS_ACTIVO`.
- **El informe:** `results.regla` se calcula con los insumos guardados, no con los de config (fixture: fila con `activo_tasa` 4,10 y config 4,14 → el nivel de 4,10; mutación: leer config).

**Sonda viva (fuera del QUICK, contra la base, solo lectura):** `regla-comprar-paridad-sonda.ts` llama a las once funciones con `regla: false` y compara contra la foto tomada antes de aplicar el SQL, y con `regla: true` compara el conteo de Comprar contra el conteo directo de `nivel_activo`. Corre en el cierre de las tandas 0 y 2 a 8.

**La revisión visual fija** (CLAUDE.md) va en cada tanda con pantalla, en las cinco medidas, con el interruptor encendido para una cuenta de prueba: la tarjeta con «Pones al mes» de siete cifras, la razón del gris en 360 × 740, el precio objetivo, la tabla de Franco de dos filas y tres columnas en el celular.

### El Golden Set

El Golden corre el motor del informe. **Con el interruptor apagado no cambia nada**: el motor no se toca y `results.regla` no se escribe. Con el interruptor encendido, cada caso suma su bloque `regla` y estos tres fijan la regla:

| Caso | Hoy (motor) | Con la regla | Lo que se fija |
|---|---|---|---|
| **GS-3** (Recoleta) | Ajusta supuestos · 63 | **Comprar** (g de empate −0,16 % ≤ pesimista 0,84 %) | El titular del informe es Comprar; el Franco Score 63 sigue en la segunda capa |
| **GS-PC1** (Santiago) | Buscar otra · 44 | **Ajustar**, rebaja > 15 % | Titular «Ajustar», sin precio objetivo: «ni con 15 % menos» |
| **GS-2** (Las Condes) — **no debe cambiar** | Comprar · 70, pone $48.166 | **Comprar** | La regla no castiga el flujo; la segunda capa pone el gris si el perfil dice menos de $48.166 |

Los otros diez conservan su nivel (medición §7). Fijar **la regla y no la cifra** (CLAUDE.md § Testing): GS-3 se fija como «g de empate ≤ g pesimista ⇒ Comprar», leyendo `G_PESIMISTA` y el freno de la tabla, no `−0,16`. El freno de Recoleta cambió entre el anexo 9 y la medición (de 0 a −0,16): un pin de la cifra se habría puesto rojo solo.

---

## H · El orden de construcción

Cada tanda se entrega y se verifica sola, con el interruptor apagado en todas. Ninguna sube a master sin avisar.

| Tanda | Qué | Cómo se verifica sola | Depende de |
|---|---|---|---|
| **0 · El SQL** | Partes 1 y 2 de `regla-comprar-diseno.sql`, una función por transacción. Lo aplica Claude | Paridad con `pg_temp` (parte 4) para cada función con sus argumentos reales; EXPLAIN de cada una al encabezado; sonda de paridad verde | — |
| **1 · El cron escribe lo que falta** | Los cinco cambios de §C a `activo-avisos` | `?dry=1` muestra las columnas nuevas; dos noches con `activo_nivel_noche` lleno y `activo_caps_celda` con ~270 filas; tier ACTIVO-AVISOS ampliado | 0 |
| **2 · El interruptor y las cachés** | `interruptor.ts`, las claves de las cachés, el segundo número de «convienen» | Tier REGLA-COMPRAR 1, 10 y 11; con la fila ausente, foto idéntica de las rutas del mapa | 0 |
| **3 · Mapa, tarjeta, comparación, Guardados, capa Negociar** | Lugares 1, 2, 3, 7, 18, 19 | Revisión visual con cuenta de prueba en `prueba`; tier 5 a 8 | 2 |
| **4 · Franco** | Lugares 4, 5, 6; vocabulario; tabla de las dos TIR | Banco (situación nueva) sin modelo; tier 9 | 1 (TIR guardadas), 3 |
| **5 · /deptos, landing, dashboard, enlace compartido** | Lugares 14, 15, 16, 17 | Revisión visual; la landing en preview con el forzado | 2 |
| **6 · Semanal, inmediato, guía, Invierte** | Lugares 8, 9, 10, 11, sin correos reales | El correo en `/dev`; `gate:invierte-b4` | 2 |
| **7 · Informe y cobro** | Lugares 12, 13; `results.regla`; mostrado con marca de regla | COBRO-MOSTRADO ampliado; Golden con el interruptor encendido (GS-3, GS-PC1, GS-2); medir los informes del wizard | 1 (insumos guardados), 6 (el ítem guarda el nivel) |
| **8 · Publicadores y bajas** | Lugares 20, 21 | `/admin/invierte` con la cifra nueva | 0 |
| **9 · Lo que pones al mes con la tasa** (15-dic-2026, aprobada por Fabrizio como tanda propia) | Recalcular «pones al mes» con la tasa elegida: el mapa, los filtros, los tramos y los grises leen la misma cifra, así que se cambia en todos a la vez | Los tramos y los grises con la tasa por defecto, idénticos a hoy; con otra tasa, la tarjeta, la lista, los filtros y el gris dicen la misma cifra | 3, 4. **Antes de encender** |

### Lo que hay que volver a medir con datos frescos antes de encender

1. **Que la lectura de avisos de venta vuelva** (fuera de este encargo). Hoy sigue en el 08-dic; sin datos nuevos ninguna de las medidas de abajo dice nada. Con la ventana de 21 días ya no hay fecha de corte el 15-dic: lo del 08-dic sale el 29-dic.
2. **La estabilidad uno a uno**, con `activo_nivel_noche`: al menos siete noches con datos frescos. Criterio propuesto: menos de 1 % de los avisos cambia de nivel sin que cambie su precio o su arriendo.
3. **Vivo contra noche** con los insumos guardados: 0 de 300 distintos (hoy, con tasa y UF de la consulta, 9 de 300).
4. **Los conteos** de la medición (Comprar de la regla, gris por aporte, Ajustar con precio objetivo) sobre la noche más reciente.
5. **El tiempo de `calcularActivo` en Vercel** (aquí: p90 ~0,5 s, máximo 1,6 s), con informes de cuentas de prueba.
6. **Los informes del wizard sin aviso** (§E): que el nivel en vivo sea comparable.
7. **Golden QUICK completo** sobre la rama con el interruptor apagado (debe ser igual a master) y con él encendido (solo cambian GS-3 y GS-PC1).
8. **La tanda 9** (lo que pones al mes con la tasa) entregada y revisada.
9. **El gris por aporte necesita los pasos Mi perfil y Afinar del recorrido** (condición del 15-dic-2026, acta de la tanda 4): la conversación de hoy no pregunta el aporte ni el tipo de perfil, así que desde la app nadie puede llegar al gris. No se enciende el gris hasta que esos pasos existan.

---

## I · Preguntas para Fabrizio (respondidas el 13-dic-2026)

**Respuestas:** 1 sí, los nuevos siguen como hoy · 2 sí, el Ajustar muestra el precio objetivo aunque la rebaja sea chica · 3 sí, el cron
guarda sus insumos y corre después de update-market · 4 sí, la vigilancia avisa cuando cambia el nivel · 5 sí, lo mostrado antes de
encender se compara contra el motor durante sus 14 días · 6 «¿Cuánto piden por él?» y «lo que piden» se quedan · 7 30 días.

**Los 205 usados sin nivel** (pregunta de Fabrizio, 13-dic): tienen evaluación y versión del activo, pero **no tienen arriendo** (ni
`veredicto_20`): sin arriendo no hay ingreso y la regla no se puede calcular, así que el cron los marca sin nivel. Tienen coordenadas,
m², venta y precio; no son sospechosos; 18 comunas; evaluados por última vez el 08-dic. **Hoy tampoco salen en el mapa** (el mapa exige
arriendo): ninguno está en los 18.768 pines de `explorar_mapa_todos`, ni con la regla ni sin ella, ni en `explorar_universo_liviano`.
Propuesta: nada; entran solos cuando la noche les encuentre arriendo.

1. **Los nuevos en /deptos, en los pines con filtros y en el mapa a 25 años** (hoy entran con el veredicto del motor; el mapa a 30 años ya los excluye). Con la regla encendida, ¿siguen con el veredicto de hoy o salen? *Recomiendo que sigan como hoy* en el primer encendido: el SQL propuesto lo hace así, y sacarlos es una línea.
2. **¿La tarjeta de un Ajustar dice el precio objetivo aunque la rebaja sea chica (2–3 %)?** La regla lo da desde 0,1 %. *Recomiendo que sí*: es la cifra más útil para negociar.
3. **El cron, antes o después de update-market.** *Recomiendo que el cron guarde sus insumos por aviso (propuesto) y además pase a correr después de update-market*, para que la tasa del nivel sea la del día.
4. **¿La vigilancia de Invierte con Franco avisa cuando cambia el nivel?** *Recomiendo que sí*, con la misma regla de hoy (cambio de veredicto o de más de $20.000 al mes).
5. **Lo mostrado antes de encender** (correos de la última semana con la regla vieja): *recomiendo* compararlo contra el motor durante sus 14 días (la marca `regla` del ítem), no contra la regla nueva.
6. **«¿Cuánto piden por él?» y «lo que piden»** (lo que pide quien vende, no el depto): ¿entra en la regla del vocabulario? *Recomiendo que no*: es la acción del vendedor y es como se habla. Sí entran «te pide al mes» y «un camino que pide demasiado».
7. **Cuánto se conserva el nivel por noche.** *Recomiendo 30 días* (~80 MB); 60 serían ~165 MB.

---

## Lo verificado y lo supuesto

- **Verificado** (13-dic-2026, leído de la base o calculado con el código de esta rama): la lista de funciones (`pg_proc`) y sus cuerpos; sus permisos (solo `postgres` y `service_role`); los dos EXPLAIN de §B; los llamadores (grep de `rpc(`); el tamaño de la base y de las tablas; las cachés y sus vidas; los horarios de los crons (`vercel.json`); la medición vivo contra noche (§E) y los tiempos de `calcularActivo` y de las TIR; que el código de cálculo de esta rama es el de master.
- **Inferido:** que la tasa de la noche del 13-dic fue ~4,10 % (la base no guarda su historia; lo dice el corrimiento que se anula ahí); que las diferencias por aviso que quedan vienen del cap recalculado.
- **Supuesto, sin medir:** el costo de cada función nueva en sí (se mide en la tanda 0); el nivel de los informes del wizard sin aviso; los tiempos en Vercel; los textos exactos de la lámina 19 (corrección 13-dic: mandan las láminas 19, 19a, 19b, 20 y 20a).
- **No se hizo:** ninguna escritura en la base, ninguna corrida pagada, ninguna lectura de fichas, ningún cambio al cron, a la noche ni al motor. El script de §E (`06-vivo-contra-noche.ts`) solo lee.
