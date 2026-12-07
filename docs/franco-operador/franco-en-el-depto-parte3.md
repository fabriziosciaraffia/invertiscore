# Franco dentro del depto · parte 3 de 4: las preguntas libres y el resguardo (06-dic-2026)

Rama `claude/franco-en-el-depto-p1`. Suma los dos ajustes de la parte 2, la parte 3 y las cuatro fallas de la pasada de Claude en Chrome a 375.

## Ajustes de la parte 2
- **A1.** El arriendo se simula entre 50 % menos y 30 % más. Si la simulación lo sube, la respuesta dice de dónde sale el de la pantalla: «El informe lo estima en $X con deptos parecidos.» (`SIM_COPY.arriendoInforme`; en Mis deptos, «Lo estimo en $X con deptos parecidos.»). Si lo baja, no se agrega nada.
- **A2.** «Sí puedo simular otra tasa, otro pie u otro plazo.» (`SIM_COPY.otraCosa`).

## Parte 3
- **La duda libre** usa el mismo modelo y el mismo tope por dispositivo que el mapa. Al modelo le llega solo el depto abierto, armado por `datosDelDepto`, y el perfil. Las reglas están en `prompt-duda-depto.ts` › `REGLAS_DUDA_DEPTO`: una o dos frases, ninguna cifra fuera de los datos, decir lo que no sabe, sin asesoría y sin predecir tasas, precios ni «buen momento».
  - Si la respuesta sale mal después del reintento: «Para eso no tengo una respuesta firme. Sí puedo decirte cuánto te queda al mes, qué gastos tiene o cuál es su mayor riesgo.»
  - Con el tope: «Por hoy llegué al tope de preguntas libres que puedo contestar. …»
  - Si el modelo falla: «No alcancé a contestar eso. Pregúntame otra vez en un momento.»
- **El edificio y la orientación** se contestan con «Lo que ve Franco», y la respuesta dice lo que no sabe.
- **Otro depto que no está abierto**: solo su tarjeta. «Ese no lo tienes abierto, así que solo te puedo decir lo de su tarjeta», con los botones «Ver ese depto» y «Seguir con este» (al tocarlo: «Bien, seguimos con este.»). Ni la dirección ni el enlace de ese depto llegan al modelo ni al navegador.
- **Comparar** se hace solo entre deptos abiertos y verificados (`verificado.ts`). El código arma las cifras lado a lado (`comparar.ts` › `tarjetaComparacion`; `TarjetaComparacion.tsx`); el modelo solo da un juicio, si se le pide. Si el otro no está abierto, se compara con su tarjeta y se dice.
  - Si hay varios candidatos: «¿Con cuál? Tienes …». Los nombres usan la comuna y, si dos comparten comuna, el precio («Estación Central de UF 2.191») o la calle sin «Departamento en». Se elige diciendo la comuna, la calle o el precio.
  - Sin otro depto abierto: «Para comparar necesito otro depto que tengas abierto: un informe tuyo o uno de Mis deptos. Puedes abrir otro desde el mapa.»
- **«Eso todavía no puedo responderlo aquí.»** queda solo para ofertar (parte 4), y siempre va con lo que sí responde.
- **Invertir con Franco** lo ofrece el código, no el modelo, una vez por depto: después de una duda sobre si conviene o de simular un precio, y nunca si el depto ya está firmado.

## Fallas de la pasada de Chrome a 375
1. **Mis deptos** usa la corrida del informe del mismo aviso. Si no hay informe ni datos fijos, no hay ninguna sugerencia de simular, y la respuesta lo dice: «Para este depto todavía no puedo simular: me faltan sus datos fijos. Sí puedo decirte cuánto te queda al mes o qué gastos tiene.»
   - Filas reales en la base: 6 deptos elegidos, todos de cuentas internas. Cinco son de la cuenta de Fabrizio; tres de ellos no tenían datos fijos y sí tenían informe. Con el arreglo, quedan 0 sin ninguno de los dos.
   - La matriz no lo vio porque tenía un solo caso de Mis deptos, el de qa-invierte, que tiene datos fijos.
2. **«Qué hago ahora»** responde según la etapa, con las palabras de la página (`siguiente.ts`): «Te toca a ti: …», «Lo estoy viendo yo», «Está en pausa», «Este depto no avanzó: …».
3. **La tarjeta con la barra plegada**: una respuesta con tarjeta abre la barra sola. El hilo se queda abajo, salvo que la tarjeta nueva no quepa: entonces se para en su borde de arriba.
   - En los notebooks bajos (`max-height: 720px`), la barra gana margen, las sugerencias bajan a 32 px (con mouse; los 44 px son la regla del celular) y las filas de la comparación se juntan. Así la tarjeta cabe entera.
   - La regla se sumó a la «Revisión visual fija» de CLAUDE.md.
4. **Un saludo por depto**: el informe y Mis deptos del mismo aviso cuentan como uno.

## Pruebas
- **Tier FRANCO-DEPTO** (QUICK, 0 tokens): `franco-depto-catch-test.ts` + `franco-depto-sim.ts` + `franco-depto-p3.ts` (95 chequeos de la parte 3). Cada guarda nueva se verificó en rojo por mutación:
  - el `bajar` del hilo: tres mutaciones;
  - el ajuste de los notebooks bajos: tres;
  - los nombres de «¿Con cuál?» y la guarda de tipo, más las de los centinelas, en la ronda anterior.
- **Prueba en vivo**: 20 dudas; 19 fueron al modelo y una la respondió el código. 0 cifras fuera de los datos y 0 controles fallidos. Gasto US$ 0,1658 (corrida `franco-depto-p3-dudas`). HTML en `Descargas/franco-depto-parte3/dudas-en-vivo.html`.
- **Matriz**: 793 de 793 sin fallas (13 columnas × 61 preguntas: 14 de la parte 1, 30 de la parte 2 y 17 de la parte 3). HTML en `Descargas/franco-depto-parte3/matriz-revision-integral.html`.
  - Faltan las tres columnas de Mis deptos por etapa (confirmado, sin confirmar y en pausa): no hay filas reales en esas etapas en cuentas de prueba. El SQL está en `franco-en-el-depto-parte3-filas-prueba.sql` y lo aplica Fabrizio.
- **Revisión visual** en las seis medidas: la barra se abre sola desde plegada y la tarjeta queda entera en el hilo; sin scroll horizontal; solo Inter; botones de 44 px en el celular; Escape cierra; la consola sin errores. A 390 y 360, las cifras quedan enteras y se parten solo los rótulos («Rinde al año», «AJUSTA SUPUESTOS»). Capturas en `Descargas/franco-depto-parte3/capturas/`.

## Fuera de alcance y no verificado
- Ofertar (parte 4), la vuelta al mapa y los usuarios simulados.
- `bloqueOferta` sigue usando el motor fijo.
- La respuesta 17 de la prueba en vivo dice «Franco no predice tasas», en tercera persona.
- Invertir con Franco no salió en la prueba en vivo: las cuentas de QA no tienen acceso.
- El teclado real del celular no se emula.
