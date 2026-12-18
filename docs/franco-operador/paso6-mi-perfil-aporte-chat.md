# Mi perfil · el aporte en el chat (18-dic-2026)

Punto 2 de la aprobación de la FASE 0, como parte propia antes de la E.

## Qué quedó

- **El guion lo pregunta después del pie:** «Si el arriendo no cubre el dividendo y los gastos, ¿cuánto pondrías al mes como máximo?».
  - Lleva el botón «Nada: que se pague solo» y el campo del monto, con «$» y miles («Ejemplo: 100.000»).
  - El orden queda así: experiencia, ingresos, renta, compra, (la otra renta), edad, pie, **aporte**, financiamiento, deudas, preaprobación y dónde.
- **Cómo lee la respuesta:**
  - Un monto con la pregunta abierta es el aporte: «$100.000», «unas 150 lucas», «200» (se lee como $200.000, igual que las deudas). La excepción es si nombra otro dato (deuda, pie, sueldo).
  - «Nada», «cero», «que se pague solo» o «no pondría nada» valen $0, antes de que «se paga solo» se lea como el tema del flujo.
- **El acuse:** «Anotado: hasta $100.000 al mes.» o «Anotado: que se pague solo.».
- **El tope técnico de $5.000.000** es el mismo de la página y del servidor (`RANGOS_PERFIL.aporte.max`, importado; no hay otro literal).
  - Si el monto pasa el tope, Franco dice **«Revisa el monto.»**, no lo anota y la pregunta sigue abierta con su botón y su campo.
  - Ningún texto menciona un rango.
- **El guardado:**
  - Lo dicho en el chat va a `inv_perfiles.aporte_mensual_clp` y sale de los pendientes.
  - $0 es un dato: la página dice «Nada: que se pague solo», no «Falta».
  - Una conversación que se siembra desde la fila ya lo sabe y no lo vuelve a preguntar. El NULL de la asesoría vieja sigue contando como «Falta» (punto 15).
- **El modelo lo sabe** cuando la persona escribe (`prompt-duda.ts`, la lista de lo que sabe), sin vuelta pagada extra.
- **Archivos:**
  - en la conversación: `estado.ts`, `decidir.ts`, `clasificar.ts`, `plantillas.ts`, `perfil-guardado.ts` y `prompt-duda.ts`;
  - en el campo: `conversacion.tsx` (`MONTO_GUIADO` y su texto).

## Dos cosas a saber

1. **Los 3 del chat todavía no usan el aporte.** Franco elige sin límite de aporte (como antes). Lo usa la página: la frase de los tres y el filtro de Mi perfil.
2. **Si la persona sale del guion en el pie o después** (pide un lugar y ahí no le alcanza ninguno), Franco pide los datos que confirman el tope (edad, deudas) y no vuelve al guion.
   - Pasa hoy igual con el financiamiento y la preaprobación: es como está hecho el guion, no algo de esta parte.
   - En ese camino el aporte queda «Falta» y se responde en la página.
   - Si quieres que el guion vuelva a las preguntas pendientes, es otro encargo.

## Pruebas

- **Banco:**
  - **MG-92 a MG-98**, en el paso del aporte: «$100.000», «unas 150 lucas», «200», el botón, «nada», «que se pague solo» y «$9.000.000» con «Revisa el monto».
  - **MP-12 y MP-13**: lo dicho en el chat llega a la fila y a la página, sale de los pendientes y vuelve sembrado, con $80.000 y con $0.
  - El banco entero: 98/98 en el mapa a mitad del guion y 13/13 en Mi perfil, igual que `rojas.json`.
- **10 mutaciones, las 10 en rojo:**
  - el guion sin el aporte;
  - sin el tope técnico;
  - «nada» sin leer;
  - el monto que no va al aporte;
  - la fila sin el aporte;
  - el aporte que sigue en los pendientes;
  - el aporte que no se siembra;
  - el botón que guarda texto;
  - el acuse con otra cifra;
  - el perfil sin el aporte.
- **Guards que el guion nuevo tocó, con su acta:**
  - la conversación C2, que recorre el guion entero, suma el turno del aporte;
  - §6 de FRANCO-BASE acepta «dividendo» solo en esta pregunta, con el texto de Fabrizio tal como está;
  - §31 D salta el paso del aporte por la misma razón que el del financiamiento y el de las deudas (después del pie, con el tope estimado, Franco pide los datos que lo confirman).
