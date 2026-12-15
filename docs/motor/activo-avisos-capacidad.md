# activo-avisos: capacidad, cierre y registro por corrida (14-dic-2026)

Decisión de Fabrizio tras la primera mañana real con la tanda 1 (commit 0f2f353a). El 14-dic, las 8 corridas de 10:10 a 11:55 UTC
calcularon 15.725 de 21.169 avisos y quedaron 5.444 en cola. Por eso el nivel de la noche no se guardó.

## Lo que cambia

1. **Doce corridas por mañana**, cada 15 minutos de 10:10 a 12:55 UTC (`vercel.json`: `10,25,40,55 10,11,12 * * *`).
   - Cada una calcula ~1.950 avisos, o sea ~23.400 por mañana: un recálculo completo por tasa nueva cabe en un día.
   - La hora de las 12 no choca con `update-market` (10:00), `evaluar-avisos` (04:20 y 08:20) ni `lector-noche` (01:00 a 02:50).
   - Margen: ~10 % sobre el universo de hoy. Si los avisos de venta activos pasan de ~23.000, otra vez no cabe.
2. **Salida inmediata.** La corrida que encuentra la cola vacía y el nivel de la noche ya guardado hoy termina antes de leer los usados
   del cap. Si la cola amanece vacía sin nivel guardado, la corrida sigue hasta guardarlo.
3. **El cierre** (`cola-activo.ts` › `cierreDeCorrida`). Una corrida que para por su límite de 10 minutos con cola cierra **ok**, con
   la nota «quedaron N avisos en cola para la siguiente corrida», y no suma a `fallasSeguidas`. Falla es:
   - un error de la corrida (avisos que no se escribieron, la lectura que revienta);
   - una corrida que no avanzó y dejó cola;
   - **la última del día (12:55 UTC) con cola**. Declara la acción `cola-del-dia`, que avisa en el acto a hola@ aunque el cron sea de
     varias corridas al día (`cron-alertas.ts`, regla 2). La primera corrida buena del día siguiente la resuelve.
4. **Una fila por corrida** en `activo_corridas`: inicio, fin, avisos escritos, fallidos reales (sin la marca del cierre), los que
   salieron sin nivel, la cola al partir y la que dejó, si es la última, el resultado, el motivo y cómo terminó (`cola-vacia`,
   `presupuesto`, `nada-que-hacer`, `error`). Sin la tabla, la corrida sigue igual y no la escribe.

## Lo que encontró la fase 0

- **El «1 fallido» de la corrida 8 no era un aviso.** El cierre viejo sumaba un fallido artificial cuando quedaba cola
  (`procesados: exitosos + fallidos + 1`). La corrida 8 escribió 1.928 avisos, que son los mismos 1.928 con su `activo_at`, y ningún
  aviso falló. Lo mismo pasó en las otras siete corridas: por eso `fallasSeguidas` llegó a 8.
- **La tasa cambia una vez al mes.** `update-market` lee del Banco Central la serie mensual `F022.VIV.TIP.MA03.UF.Z.M`. En la base no
  queda historial de `config.tasa_hipotecaria`, así que el dato se reconstruyó con la tasa que usaron los análisis. Pasó a 4,04 hacia
  el 8-sep, a 4,07 hacia el 8-oct, a 4,10 hacia el 9-nov y a 4,14 hacia el 9-dic. O sea, entre el 8 y el 10 de cada mes: ese día
  vuelven a entrar todos los avisos.

## Pruebas

Tier ACTIVO-AVISOS §8, más las actas en §5 y §6: cinco escrituras, el cierre con `ultima` y doce corridas. Se verificó en rojo con
17 mutaciones, y todas dan rojo:

1. vercel.json vuelve a 8 corridas
2. una hora que choca con evaluar-avisos
3. ULTIMA_CORRIDA_UTC distinta de vercel.json
4. `>` en vez de `>=` para decidir la última
5. la última con cola cierra ok
6. la de media mañana vuelve a ser parcial
7. la última sin acción
8. la ruta no pasa la acción
9. la ruta no pasa `ultima`
10. la salida inmediata nunca sale
11. los usados se leen antes de la salida
12. el cierre no registra
13. se registra la marca como fallidos
14. la lectura que falla no registra
15. otra tabla
16. la tabla sin una columna
17. la tabla sin revoke

## SQL

`supabase/migrations/20261214_activo_corridas.sql`. Solo crea la tabla nueva y no toca ninguna existente. Lo aplica Claude.
