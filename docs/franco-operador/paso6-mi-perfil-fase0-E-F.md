# Mi perfil · fase 0 corta de E y F (18-dic-2026)

Solo lectura: no se cambió código ni la base, y no se corrió ninguna consulta.

## E · «Avísame cuando me alcance», sobre el aviso inmediato

### Cómo funciona hoy el aviso inmediato

- **Qué se envía.**
  - Un correo con **hasta 5 deptos nuevos que dan Comprar** con el pie y el plazo de la persona, en sus comunas y dormitorios, y dentro de su rango de precio.
  - Solo cuenta lo que entró al listado en las últimas **48 horas**. En el primer correo de cada persona, en la última **semana**.
  - Solo los que siguen publicados. Un depto ya avisado no se repite: no se vuelve a avisar en 30 días ni sale en el semanal.
  - Código: `src/lib/guia/inmediato.ts` (las reglas, puras) e `inmediato-servidor.ts` › `avisarPersona`.
- **Cuándo.**
  - El cron `aviso-inmediato` corre todos los días a las 09:40 UTC (06:40 de Santiago en verano).
  - Manda **un correo por día por persona**, y nada si ese día no hay ninguno.
- **A quién.**
  - Entran todas las personas del semanal (`personasSemanal`), y de ellas solo quien respondió **«Ya»** a «¿Cuándo piensas comprar?».
  - El «Ya» **vence a los 60 días** sin compra. Entonces se le vuelve a preguntar con un clic, y mientras no responda no recibe nada.
  - Las cuentas de prueba siguen el camino entero, pero el correo no sale (`correo-destino.ts`).
- **Con qué perfil.** Con **`perfil_busqueda`** (comunas, dormitorios, precio mínimo y máximo, pie, plazo y tasa), **no con `inv_perfiles`**, que es el de Mi perfil y el chat.
  - El puente ya existe en dos lugares: el alta desde el chat guarda sus comunas y su tope (`vista-perfil.ts` › `filtrosPerfilDelChat`), y la adopción en Invierte copia comunas y tope (`asesoria-servidor.ts:24-27`).
  - Pero no se actualiza cuando la persona cambia algo en Mi perfil.
- **Cómo se da de baja.**
  - Cada correo trae su enlace `/api/inmediato/baja?t=<token>`, que marca `perfil_busqueda.inmediato_baja_at`.
  - Darse de baja **no toca el semanal**. También está en `/api/cuenta/correos`.
- **La publicación de cada depto** se chequea con el presupuesto de la guía (`publicadoConPresupuesto`, `LECTURAS_POR_CORRIDA_SEMANAL`).
  - Son lecturas de la ficha por la bajada de las personas, que cuentan en el **tope de 30 por hora**.
  - Cada persona más que reciba avisos suma lecturas ahí.
- **El botón de Invierte** («Avísenme cuando algo me alcance») solo marca `inv_perfiles.avisar_cuando_alcance` y crea una tarea interna. Nadie envía nada con eso.

### La propuesta (camino a)

Al tocar «Avísame cuando me alcance» en Mi perfil:

1. Se escribe en `perfil_busqueda`:
   - `precio_max_uf` = **el tope de la página** (la misma cifra que el mapa y Franco);
   - `comunas` = sus comunas;
   - `horizonte` = «Ya», desde hoy;
   - `inmediato_baja_at` = null.
2. Se marca además `inv_perfiles.avisar_cuando_alcance`, para que el panel lo siga viendo.
3. **Se envía lo mismo que hoy**, con el asunto y la primera línea del aviso inmediato.
4. El botón queda como «Te aviso cuando entre uno», sin acción, con un «Dejar de recibirlos» que marca la baja.

### Lo que hay que decidir antes de construir

1. **Los dormitorios.** El aviso los exige (`inmediato_candidatos` filtra por `dorms`, y `perfil_busqueda` sin dormitorios no entra al semanal), pero Mi perfil no los pregunta.
   - Propuesta: **todos** (studio a 4).
   - Alternativa: preguntarlos en la hoja del botón.
2. **«Dónde buscas» con metro o «me da igual»:** no hay comunas, y `perfil_busqueda` pide de 1 a 8.
   - Propuesta: en esos casos, el botón no se muestra y la frase de Franco ofrece elegir comunas.
   - Alternativa: avisar en todo Santiago, lo que exige cambiar el filtro de `inmediato_candidatos` (función SQL, con su medición).
3. **Escribir «Ya» por la persona.** Hoy el «Ya» lo da ella misma, respondiendo una pregunta. Que lo marque el botón cambia lo que significa.
   - Propuesta: el botón vale como «Ya».
   - Alternativa: una marca propia (`avisar_alcance_at`) que el cron lea junto al «Ya».
4. **El tope que cambia.** Si después la persona cambia su perfil, ¿se actualiza `precio_max_uf`?
   - Propuesta: sí, en el mismo guardado de Mi perfil, mientras el aviso esté activo.
5. **El cupo de 30 fichas por hora.** Cada persona nueva en el aviso suma lecturas.
   - Propuesta: igual que hoy, con las personas primero y las cuentas de prueba al final.
   - Alternativa: que el aviso de alcance use la memoria de 24 horas sin leer de nuevo.
6. **Los 60 días.** El «Ya» vence y se vuelve a preguntar. Con el botón, ¿vence igual?
   - Propuesta: sí, con la misma pregunta de un clic.

### Pruebas que llevaría

- **Las reglas, puras:**
  - el botón escribe el tope de la página;
  - no se muestra sin comunas;
  - la baja deja el semanal.
- **El tier INMEDIATO con un caso de Mi perfil.**
- **Un correo de prueba a la cuenta de QA** (frenado por `correo-destino`; se mira la fila de `avisos_inmediatos`). Nunca a una persona.
- **Mutaciones en rojo** sobre cada una.

## F · Los campos de monto sin la franja del iPhone

### Hoy

- **Mi perfil.** Un solo componente, `CampoMonto` (`vista-mi-perfil.tsx:108`), con seis usos (deudas o edad, complementar renta, aporte, renta y pie), dentro de **cuatro `<form>`**.
  - Lleva `type` de texto, `inputMode="numeric"`, `autoComplete="off"` y no tiene `name`.
  - Sus `id` (`mp-campo-…`) y las etiquetas no dicen «número», «tarjeta», «dirección», «comuna» ni «ciudad».
- **El chat** ya no tiene `<form>` (punto 11 de una tanda anterior). Sus campos llevan `SIN_AUTOLLENADO` (`conversacion.tsx:444`): `autoComplete="off"`, `aria-autocomplete="none"`, `data-form-type="other"` y las marcas de 1Password y LastPass, más su `name` propio.
- **El buscador del mapa** (`asesoria.tsx:1384` y `:1422`) sigue dentro de un `<form>`.

### La propuesta (las tres medidas del punto 14)

1. **`autoComplete="transaction-amount"`** en los montos de Mi perfil: renta, complementar renta, aporte, deudas y pie.
   - La edad no tiene un valor que sirva: va con `autoComplete="off"` más `name="franco-edad"`.
2. **Sacar los cuatro `<form>` de Mi perfil.** Enter y el botón mandan a mano, como en el chat.
3. **Revisar `id`, `name` y etiquetas** con la lista de palabras de arriba. Hoy no hay ninguna.
4. **Una sola constante** para Mi perfil y el chat, junto a `SIN_AUTOLLENADO`, para que los dos campos no se separen.
   - En el chat el campo es texto libre («30 millones», «UF 700»), así que ahí se queda sin `transaction-amount`.

### Lo que no se puede verificar acá

**Nada de esto.** La franja es del teclado de iOS: no la dibujan Playwright con WebKit ni la emulación de celular. **Queda para que Fabrizio la revise en su iPhone, campo por campo:** las seis hojas de Mi perfil, el campo del chat con un monto abierto y el buscador del mapa.

**Pregunta para antes de construir:** ¿hoy aparece la franja en el chat (que ya no tiene `<form>`)?
- Si no aparece, sacar el `<form>` probablemente basta y `transaction-amount` es un extra.
- Si aparece, la causa es otra y hay que buscarla antes de cambiar Mi perfil.

### Pruebas que llevaría

- Un catch-test en el tier MI-PERFIL: ningún `<form>` alrededor de `CampoMonto`, el `autoComplete` de cada campo y ninguna palabra activadora en `id`, `name` ni etiqueta, verificado en rojo por mutación.
- Una pasada en el navegador: Enter guarda, el botón guarda, no se puede apretar dos veces y la hoja sigue cabiendo con el teclado.
