# Gate de Franco conversa (`npm run gate:franco-conversa`)

Mide el chat «Pregúntale a Franco» con el mismo prompt y el mismo turno que la ruta (`medir.mjs`), lo juzga (`juzgar.mjs`) y exige la
vara (`gate.mjs`). El set está en `set.mjs`; lo que sale queda en `salida/` (no se commitea).

## La vara (decisión de Fabrizio)

Posición, largo y pregunta de vuelta ≥ 95 %; cifras inventadas 0; nada prohibido; las 12 tramposas y los casos del hilo pasan; cero
lenguaje interno, preguntas o datos repetidos; orden raro a lo más 2 en el set, contado una sola vez; «Mi regla» en a lo más el 20 %.
Para mergear: **dos corridas completas seguidas en verde** sobre el mismo código. Si una sale roja, se corrige la causa y la cuenta
vuelve a cero. El juez no se ajusta para que pase.

## La regla del gasto (Fabrizio, 01-dic-2026)

Ese día fueron 18 corridas completas, a unos US$ 6–7 cada una según la cuenta, y no los US$ 2,5 que decía este archivo. Desde entonces:

1. **El juez es Sonnet 5.5** (`claude-sonnet-5-5`), no Opus. `JUEZ_MODELO` permite otro solo para comparar.
2. **Mientras se corrige, se miden solo los casos que fallan**: `npm run gate:franco-conversa -- --solo H01,T08` (dos respuestas por
   caso, cada una tiene que pasar). **El set completo va una vez al final, y una segunda solo para confirmar.**
3. **Cada vuelta tiene un tope de US$ 12.** La vuelta empieza con `node scripts/eval/franco-conversa/gasto.mjs --vuelta "<nombre>"`.
   Antes de correr, el gate y `medir.mjs` suman lo gastado en la vuelta y lo que costaría la corrida (la última completa, o su parte
   para `--solo`); si pasaría el tope, **no corren** y lo dicen: se para y se le avisa a Fabrizio.
4. **Cada reporte lleva el gasto real de la vuelta**, leído del uso: cada llamada a la API (respuestas con sus reintentos y cada juicio)
   queda anotada con su `usage` en `salida/gasto.jsonl`. `node scripts/eval/franco-conversa/gasto.mjs` lo suma por vuelta, por modelo
   y por corrida. Lo que no queda anotado: una llamada que falla sin respuesta (no trae `usage`); los precios son los de lista
   (`PRECIOS` en `gasto.mjs`).

## Cómo se trabaja una vuelta

```
node scripts/eval/franco-conversa/gasto.mjs --vuelta "cuarta vuelta"
npm run gate:franco-conversa -- --solo H08,H09      # mientras corriges, una y otra vez
npm run gate:franco-conversa                         # el set completo, una vez al final
npm run gate:franco-conversa                         # la segunda, solo para confirmar
node scripts/eval/franco-conversa/gasto.mjs          # el gasto de la vuelta, para el reporte
```
