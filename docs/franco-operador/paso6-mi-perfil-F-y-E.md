# Mi perfil · parte F (los montos sin la franja del iPhone) y parte E («Avísame cuando me alcance») · 19-dic-2026

Rama `claude/recorrido-p1`. Commits: `042318c6` (F) y `56fb3913` (E). El merge a master no se hizo. **La migración de la E no está
aplicada: va completa abajo, para que la aplique Claude.**

## F · Los campos de monto sin la franja del iPhone

Construí las tres medidas, sin esperar la respuesta sobre el chat:

1. **Sin los cuatro `<form>` de Mi perfil**: deudas y edad, complementar renta, aporte y pie.
   - Enter y «↑» guardan a mano.
   - La hoja de lo que recibe no tenía form; ahora también guarda con Enter.
2. **`autoComplete="transaction-amount"` en los montos**: lo que recibe, complementar renta, aporte, deudas y pie.
   - La edad va con autollenado apagado.
   - Cada campo lleva su `name` (`franco-<id>`).
3. **Una sola constante con el chat**: `src/lib/asesoria/autollenado.ts`.
   - Las marcas contra el autollenado dejaron de vivir en `conversacion.tsx`, que ahora las importa.
   - El guard del chat (FRANCO-BASE §9) quedó con su acta.

**Verificado:**
- **Tier MI-PERFIL §16**, con 14 mutaciones en rojo:
  - vuelve un form;
  - un submit;
  - sin `name`;
  - sin `transaction-amount`;
  - la edad con el de montos;
  - Enter que no guarda;
  - un campo que no guarda;
  - marcas separadas del chat;
  - una copia propia en el chat;
  - una etiqueta con palabras que invitan a autollenar.
- **En el navegador**, `localhost:3011/dev/mi-perfil?caso=completo&hoja=<campo>`, las seis medidas por los seis campos:
  - ningún `<form>`;
  - el autocomplete correcto;
  - dos Enter seguidos mandan **un solo** guardado;
  - todas las hojas caben;
  - la consola está limpia.
- **Capturas:** `capturas-paso6/mi-perfil-19-dic/f-{pie,aporte}-enter-390x844.png`.

**Lo que falta:** la franja de autollenado solo la dibuja Safari en un iPhone real. El navegador del agente no la reproduce, así que
queda para tu revisión en el teléfono.

## E · «Avísame cuando me alcance»

Tal como lo respondiste:

1. **Dormitorios:** todos, de estudio a 4 o más.
2. **Sin comunas** (metro, «donde convenga», ninguna o más de 8), el botón dice «Elegir comunas para avisarte» y abre «Dónde buscas» con
   la línea «Para avisarte necesito de 1 a 8 comunas.».
   - Con 9 o más marcadas, Guardar se deshabilita y la línea se pone roja (error de formulario).
   - Al guardar, el botón pasa a «Avísame cuando me alcance».
3. **No se escribe «Ya» por la persona.** Va la marca propia `perfil_busqueda.avisar_alcance_at`, que el cron lee junto al «Ya». El
   horizonte de compra no se toca. Tampoco se toca `actualizado_at`: es el «desde» del «Ya» dicho a mano, y tocarlo le habría renovado
   los 60 días a quien dijo «Ya». Me di cuenta al escribirlo y quedó vigilado.
4. **El tope del aviso se actualiza en el mismo guardado de Mi perfil** mientras el aviso esté activo, y también las comunas si siguen
   siendo de 1 a 8. Sin tope, se deja el que había.
5. **Las lecturas de fichas, igual que hoy.** El cron mira además a quien pidió el aviso, con las cuentas de prueba al final.
6. **Vence a los 60 días con la misma pregunta de un clic.**
   - El cuerpo dice «Hace dos meses me pediste que te avisara cuando entrara un depto que convenga dentro de tu tope. ¿Sigue igual?».
   - «Quiero comprar ya» renueva el aviso.
   - «En los próximos meses» o «Solo estoy mirando» lo borran, y Mi perfil vuelve a mostrar el botón.
- **El correo:**
  - asunto «Entró un depto que te alcanza»;
  - titular igual («Entraron N deptos que te alcanzan» si son varios);
  - después del saludo, la primera línea: «Me pediste que te avisara cuando entrara un depto que convenga dentro de tu tope.»;
  - el pie: «Te llega porque lo pediste en tu perfil de inversión.».
- **Activo:** el botón queda «Te aviso cuando entre uno», sin acción, con «Dejar de recibirlos» debajo (borra la marca).
- **El botón negro vuelve a existir en el estado sin alcance**, antes de «Qué te falta». Sin tope no hay nada que avisar y no se dibuja.

**Cuatro cosas que decidí yo (por si las quieres distintas):**
- **El correo cuando hay «Ya» y «Avísame» a la vez.** Lleva el texto de la marca más reciente.
- **El semanal.** Al pedir el aviso se escriben en `perfil_busqueda` comunas, dormitorios y tope. Si la persona no tenía perfil de
  búsqueda, desde ahí también entra al semanal, como cualquier perfil a mano. Si ya tenía uno (/deptos), sus comunas, dormitorios y tope
  pasan a ser los de Mi perfil. Es lo que proponía el camino a de la fase 0.
- **«Dejar de recibirlos» en Mi perfil** borra solo la marca. El enlace de baja del correo sigue siendo el de siempre: corta todos los
  avisos al momento, pero no el semanal.
- **El cuerpo de la pregunta de los 60 días** recuerda el «Avísame» en vez del «Quiero comprar ya». La pregunta y sus tres respuestas son
  las mismas.

**Verificado:**
- **Tier MI-PERFIL §17**, con 21 mutaciones en rojo:
  - dormitorios;
  - el horizonte o `actualizado_at` escritos;
  - 9 comunas;
  - metro que avisa;
  - la marca que no corre;
  - sin vencimiento;
  - el motivo del correo;
  - la primera línea;
  - el tope en el guardado;
  - un aviso no activo tocado;
  - el cron;
  - las cuentas de prueba primero;
  - un botón sin tope;
  - el activo con acción;
  - la hoja sin la línea;
  - la hoja que guarda 9;
  - la respuesta que no renueva;
  - la página sin el estado;
  - el 409 sin comunas;
  - la pregunta sin el motivo.
- **Actas:**
  - MI-PERFIL §3: la ruta escribe un único upsert, el de `perfil_busqueda`; el perfil de inversión sigue sin crearse ahí;
  - MI-PERFIL §4: un botón negro también sin alcance;
  - INMEDIATO §4: el «desde» es el más reciente de los dos.
- **Tiers vecinos en verde:** CORREO-VIVO, CUENTAS-PRUEBA, EXPLORAR-CORREOS, EXPLORAR-PORTAL, NUEVO-USADO, PROMESAS-TEXTOS,
  PUERTA-B-DASHBOARD, SEMANAL-AJUSTES y SEMANAL-STR.
- **En el navegador**, `localhost:3011/dev/mi-perfil?caso=cerca` (`&aviso=activo`, `caso=cerca-metro`, `&hoja=donde-avisar`,
  `caso=lejos`), en las seis medidas:
  - el botón se ve sin bajar (52 px de alto);
  - «Dejar de recibirlos» mide 44 px;
  - sin scroll horizontal;
  - la hoja cabe;
  - dos clics en «Avísame» mandan un solo pedido (`{"avisar":true}`), y «Dejar» manda `{"avisar":false}`;
  - con 9 comunas Guardar se deshabilita, y con 8 se habilita;
  - consola limpia;
  - una sola fuente (Inter, más el wordmark).
  - Al guardar, la ruta se simuló con una respuesta de prueba: la escritura real necesita la migración.
- **Las frases del círculo**, otra vez, en las seis medidas por cinco casos: 0 problemas, y el plan sale en el celular sin tapar el botón
  nuevo.
- **Capturas:** `capturas-paso6/mi-perfil-19-dic/e-{avisar,activo,comunas,hoja}-{390x844,360x740,1366x650}.png`.

**Sin probar contra la base:** el guardado real y el correo con la marca. Las dos cosas necesitan la migración. Después de aplicarla, se
prueba con qa-invierte, cuyo correo frena `correo-destino`, mirando la fila de `perfil_busqueda` y la de `avisos_inmediatos`.

### La migración (completa; la aplica Claude)

Archivo `supabase/migrations/20261219_avisar_alcance.sql`:

```sql
-- «Avísame cuando me alcance» (Mi perfil, paso 6, parte E, 19-dic-2026; decisión 3 de Fabrizio): la marca propia de quien lo pidió.
-- No se escribe «Ya» por la persona: el cron del aviso inmediato lee esta marca junto al «Ya» (src/lib/guia/inmediato.ts › estadoYa),
-- corre desde la más reciente de las dos y vence igual, a los 60 días, con la misma pregunta de un clic. «Dejar de recibirlos» la borra;
-- «Quiero comprar ya» en la pregunta la renueva y las otras dos respuestas la borran.
-- Sin función nueva ni índice: el cron la lee con un `is not null` sobre perfil_busqueda (una fila por persona), y la
-- tabla queda con su RLS y su política de siempre (374 filas el 19-dic-2026; la columna nueva solo la escribe el servidor).
alter table public.perfil_busqueda add column if not exists avisar_alcance_at timestamptz null;

comment on column public.perfil_busqueda.avisar_alcance_at is
  'Avísame cuando me alcance (Mi perfil, 19-dic-2026): desde cuándo lo pidió. Vale como un «Ya» para el aviso inmediato, sin tocar horizonte_compra.';
```

**El cron no cambia de horario ni de ruta:** sigue siendo `aviso-inmediato`, a las 09:40 UTC. Lee la columna nueva con
`personasInmediato`. Sin la migración:
- el cron sigue como hoy, porque si la columna no se lee quedan las personas del semanal, y la falla queda en Sentry;
- la página muestra el botón;
- «Avísame» responde con error («No pude guardarlo»).
Por eso conviene aplicarla antes del merge.

## Gates de la punta

**Gates sobre 56fb3913**, en un árbol limpio:
- tsc, tsc de scripts, `next lint` entero, `npm run build`, `gate:invierte-b4` y el banco completo: todos en verde. El banco quedó con 0
  rojos.
- **QUICK: dos rojos, los dos de entorno:**
  - **DEPTOS-CONTEO:** tiempos contra la base sobre el tope de 300 ms (peores 575 y 996 ms). La red de esta máquina estuvo lenta todo el
    día.
  - **SEMANAL-AJUSTES §10 y §11:** «NO CORRIÓ», porque no encontró datos vivos para medir. Ese mismo tier salió verde cuando lo corrí
    solo, más temprano, sobre el mismo código.
  - Ninguno de los dos toca lo que cambió esta tanda.
- El push espera un QUICK verde sobre la punta, como exige el candado. No se salta.
