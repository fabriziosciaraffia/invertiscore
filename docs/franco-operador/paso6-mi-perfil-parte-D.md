# Mi perfil · parte D: el círculo de Franco y sus frases (18-dic-2026)

Rama `claude/recorrido-p1`, commit **a561c82d**. Gates y deploy: al final.

## Qué quedó

1. **`CirculoFranco`** (`src/components/chrome/CirculoFranco.tsx`). Saqué de `asesoria.tsx` el círculo con la MarcaF, la frase y su reloj (8 s, y la invitación de siempre) **sin cambiar el mapa**: con las props del mapa, el marcado es idéntico, carácter por carácter, al que se dibujaba antes (prueba §15.1). Mi perfil usa el mismo componente.
2. **Las frases por bloque** (lámina 22), tal como están escritas:

   | Bloque | Frase |
   |---|---|
   | tope | «¿Y si juntas más pie? Te digo cuánto cambia.» |
   | camino | «¿Qué vas a necesitar para el banco? Te lo cuento.» |
   | los 3 | «¿Te explico por qué estos tres?» |
   | no alcanza | «¿Armamos un plan para llegar?» |

   **Cuándo sale una frase:**
   - cuando el bloque está a la vista (la mitad del bloque o la mitad de la pantalla);
   - **una vez por bloque y por visita**, de a una;
   - **se recoge sola** a los 8 s o **cuando el bloque sale de la vista**;
   - **nunca con una hoja abierta**: abrir una la recoge;
   - **nunca tapa un botón ni un valor**: antes de pintarla se mide (invisible) si quedaría sobre un control, una foto, un chip o un texto con cifras, y si es así no sale y lo vuelve a intentar cuando la página se mueve. Si ya está a la vista y pasa a tapar algo, se va.
   - Si el bloque no tiene nada que decir (sin tope no hay «cuánto cambia», con tope no hay plan), no hay frase.
3. **El tema se abre sin modelo.** Tocar la frase deja `{tema, texto, hora}` en la pestaña (sessionStorage, nunca en la dirección) y abre `/explorar?asesoria=tema`. El mapa abre la conversación, toma el tema una sola vez (vence a los 5 minutos y se borra al tomarlo) y Franco lo dice con `decirLocal`, sin pasar por el servidor. El modelo entra recién cuando la persona escribe, y recibe ese último mensaje de Franco como contexto, como cualquier otro.
   **Medido en el navegador** (local, 1366 × 650): al tocar «¿Y si juntas más pie?…», el mapa abrió a Franco con el mensaje del pie. Las únicas llamadas POST fueron las de las fotos de la calle del mapa (`/api/explorar/calle`): **ninguna a la conversación ni al modelo**. Captura: `capturas-paso6/mi-perfil-18-dic/tema-pie-en-el-chat-1366x650.png`.

## Los mensajes de plantilla (son propuesta: revísalos)

Salen de `mensajeDeTema` (`src/lib/asesoria/mi-perfil-temas.ts`), con las cifras de la misma página. Estos son los de la muestra de `/dev/mi-perfil`:

- **Pie:** «Hoy tienes UF 720 de pie y te alcanza para deptos de hasta UF 3.010. Con UF 100 más de pie, llegarías hasta UF 3.430. Dime cuánto podrías juntar y te lo calculo.»
  Las UF 100 son una constante (`MAS_PIE_UF`), y «llegarías hasta» sale de la misma cuenta del tope.
- **Banco:**
  - «Para el crédito, el banco te va a pedir: liquidaciones de 3 meses y cotizaciones de AFP de 12 meses. Antes de eso conviene la preaprobación: con ella el banco confirma cuánto te presta y puedes ofertar apenas elijas un depto. Solo hacen falta cuando inviertes con Franco y toca ir al banco.»
  - Con boletas, dice los documentos de boletas. Sin tipo de renta, dice los dos.
  - Con una aprobada: «La preaprobación ya la tienes, así que con eso completas la carpeta.»
- **Los 3:** «Los busqué en Ñuñoa, San Miguel y Estación Central, hasta UF 3.010 y poniendo $110.000 o menos al mes. San Miguel es el que mejor rinde de los que calzan. Ñuñoa es con el que menos pones al mes: $95.000. ¿Quieres que te cuente más de alguno?»
- **Plan** (no alcanza): «Los deptos que convienen parten en UF 2.100 y hoy te alcanza hasta UF 1.750. Para llegar, puedes juntar UF 90 más de pie (llegas a UF 2.130). ¿Partimos por ahí?»
  Con más de un camino, la pregunta es «¿Por cuál partimos?».

## Para decidir: en el celular no salen las frases del tope ni la de «no alcanza»

La regla dice que la frase nunca tapa un botón ni un valor. La apliqué tal cual: un texto sin cifras sí puede quedar debajo los 8 segundos que dura la frase, pero un monto, un dato o un botón no.

- **En el computador** (1366, 1280, 1210 y 1920) la frase va en el margen derecho, sobre el círculo, y nunca toca la columna. Salen las cuatro, cada una con su bloque.
- **En el celular** (390 y 360) la frase va a la izquierda del círculo, sobre la columna. Cuando la tarjeta del tope (o la de «no alcanza») está a la vista, abajo de la pantalla siempre hay filas con datos («Recibes al mes $3.000.000», «Tu pie UF 720»), así que **la frase del tope y la del plan nunca salen en el celular**. Sí salen la del banco y la de los 3.

| Medida | completo | aprobada | cerca | lejos | aporte cero |
|---|---|---|---|---|---|
| 390 × 844 (cookies rechazadas) | banco, tres | tres | banco | banco | banco, tres |
| 1366 × 650 | pie, banco, tres | pie, banco, tres | plan, banco | plan, banco | pie, banco |

Sonda: baja la página de a pasos; 0 problemas en las seis medidas (ninguna frase tapó un valor, se salió de la pantalla, siguió sin su bloque, salió dos veces ni salió con una hoja abierta).

**Tres caminos para decidir:**
- **(a)** Dejarlo así: en el celular, solo el banco y los 3.
- **(b)** En el celular, dejar que la frase del tope y la del plan tapen las filas de datos por 8 segundos.
- **(c)** En el celular, sacar esas dos frases arriba del círculo, en una franja propia.

Yo me quedaría con **(a)**: la regla de no tapar un valor pesa más que la frase.

Además, en el celular la frase del banco puede quedar sobre el título de un paso del camino (en la captura, sobre «Carpeta lista» del paso 4). Es texto, no un valor, así que la regla lo permite. Dímelo si prefieres que tampoco tape títulos.

## Dos cosas a saber

- El mensaje del tema queda **solo en la copia de la pestaña** (en el hilo que se ve), **no en la memoria del servidor**: si la persona no escribe y vuelve otro día, el hilo guardado no lo tiene. Cuando escribe, viaja como el último mensaje de Franco.
- **En los dispositivos sin la conversación nueva** (hoy, todos menos los de prueba), tocar la frase solo abre el chat donde quedó: el tema no se dice.

## Pruebas

- **Tier MI-PERFIL §15:**
  - el marcado del mapa igual al de antes y sin copia propia del círculo ni de su reloj;
  - las frases de la lámina;
  - cada mensaje con sus cifras, y null cuando no hay qué decir;
  - los bloques marcados;
  - ninguna frase con una hoja abierta ni sin mensaje;
  - una vez por bloque; se recoge al salir de la vista; se mide antes de pintar;
  - el tema guardado en la pestaña;
  - el mapa lo dice con `decirLocal`, sin servidor;
  - `tomarTema` vence y borra.
- **21 mutaciones, las 21 en rojo.** Las dos que salieron verdes al principio (más pie con el mismo tope, y el tema sin guardar) se arreglaron ajustando la prueba.
- **Capturas** (`capturas-paso6/mi-perfil-18-dic/`): `circulo-completo-{banco,tres}-390x844`, `circulo-cerca-banco-390x844` y, en el computador, `circulo-completo-{pie,banco,tres}-1366x650` y `circulo-cerca-{plan,banco}-1366x650`.
- **Queda a mano:** el teclado real y la franja del iPhone.

## Cómo cerró: un QUICK en rojo y su arreglo

- **El primer commit de la D (a561c82d) dejó el QUICK en rojo, con 8 fallas duras**, todas de guards viejos que leían el círculo y su frase en el JSX de `asesoria.tsx`: ASESORIA (7, 12, 20 ×2 y 28), FRANCO-CELULAR 20.1, COMPARAR-MAPA 6 y PRECIO-BAJO-BORDES b. El código no estaba roto: el círculo se había mudado a `CirculoFranco.tsx`. Ese commit no se subió.
- **El arreglo (1fdc3442):** los cuatro tiers ahora leen la llamada a `BotonCirculo` y `BurbujaCirculo` en el mapa, más el componente. Cada cambio va con su acta. **9 mutaciones, las 9 en rojo.**
- **Gates sobre 1fdc3442, en un árbol limpio:** tsc, scripts, lint completo, build, QUICK 209/209 con su marca, B4 y banco 57/57, todos en verde.
- **Subido a la rama** `claude/recorrido-p1` (2a157c5c..1fdc3442). Deploy `dpl_Ayr8ZYjarjvE8D4mRrjy5E2L8ubL`: READY.
