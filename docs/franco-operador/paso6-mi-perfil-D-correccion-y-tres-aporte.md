# Mi perfil · corrección de la D y los 3 del chat con el aporte (19-dic-2026)

Rama `claude/recorrido-p1`. Commits: `a8878b13` (la D), `8e420859` (los 3 con el aporte). El merge a master no se hizo.

## 1 · En el celular salen la frase del tope y la del plan

**La regla, como la pediste:**
- En 390 y 360, la frase puede tapar filas de datos mientras dura.
- Nunca tapa un botón ni la tarjeta del tope.
- Se recoge a los 8 s, al seguir bajando (24 px) o al tocar fuera.
- En el computador queda como estaba (tu opción b).
- Tapar el título de un paso está permitido.

**Por qué no salían.** Cada fila de datos de «Tu perfil» es un botón entero (`button.mp-dato-cab`), y la regla de «nunca tapar un botón»
las bloqueaba todas. En el celular esa fila quedó como excepción: se puede tapar. Cualquier otro botón, enlace o campo, y las tarjetas del
tope y del plan (`data-bloque="pie"` y `"plan"`), siguen protegidos (`NO_TAPAR_CELULAR` en `mi-perfil-temas.ts`).

**Medido en el navegador** (`localhost:3011/dev/mi-perfil`, cinco casos, seis medidas):
- **Cuánto dura:** la frase se va entre los 8.006 y los 8.020 ms, a 390, 360 y 1366.
- **Celular, bajando de a 60 px:**
  - 390, completo: pie en 0, banco en 480 y tres en 1.260;
  - 390, cerca: plan en 0 y banco en 480;
  - 360, completo: pie en 0 y banco en 660;
  - 360, cerca: plan en 0.
- **Computador:** como antes (pie o plan, banco y tres).
- **Se recoge** al bajar, al tocar fuera y a los 8 s, a 390 y 360, en completo y en cerca.
- **Subir 10 px también la recoge**, porque en esa posición pasaría a tapar la tarjeta del tope. Está dentro de la regla.
- **Capturas:** `capturas-paso6/mi-perfil-19-dic/circulo-{completo-pie,cerca-plan}-{390x844,360x740}.png`. Tapan filas de datos, nunca
  un botón ni la tarjeta. Las de «cerca» se rehicieron con la E: ahora se ve el botón negro «Avísame cuando me alcance», y la frase no lo
  tapa.

## 2 · El banco y los mensajes de plantilla

- **El mensaje del banco** ahora dice: «Para el crédito vas a necesitar: …», y el resto queda igual.
- **El tier MI-PERFIL §15.3 vigila dos cosas:**
  - que el banco empiece así;
  - que ningún mensaje de tema de Mi perfil use la familia de «pedir» (pido, pide, piden, pedir, pedido, pidió…).
- **«Pide» en las plantillas del chat.** Ninguna de las de Mi perfil lo usa. En las del chat (`franco-conversa/base/plantillas.ts`) hay
  tres. No los cambié; queda a tu decisión:
  - `proponer_4`: «Si me pides uno…». Lo pide la persona, no el depto.
  - `tema_cuenta`: «…conversar conmigo no la piden».
  - `consentimiento`: «la inmobiliaria pide registrarte».
  - `no_entendi` lee `d.pide`, pero es un nombre interno y no se ve.

## 3 · Los 3 que elige Franco en el chat respetan el aporte

- **La regla es la misma que en la página.** Con aporte dicho, no entra un depto que exija poner más que eso al mes. Sin aporte dicho,
  queda como hoy.
- **Mismo universo que Mi perfil.** El chat ahora elige sobre todo el universo, con `elegirTres`, la misma función de la página, y se
  queda con los que muestra el mapa. Así, para la misma persona, los 3 del chat y los de Mi perfil coinciden.
- **Qué cubre.** Vale en «los 3» después de «¿Dónde conviene?», en «los 3 que más rinden» y en la propuesta del paso 3.
- **Si ninguno calza con el aporte**, Franco lo dice y no ofrece los 3. La plantilla nueva es `tres_sin_aporte`, y el copy queda a
  aprobar:
  - con «Nada»: «De los que te alcanzan, ninguno se paga solo. Si pones algo al mes, o miramos otra zona, aparecen.»
  - con un monto: «De los que te alcanzan, ninguno se paga poniendo $100.000 al mes o menos. Si pones algo más, o miramos otra zona,
    aparecen.»

**El caso del banco, MP-14.** Usa un universo en que la mitad de los deptos pide $150.000 al mes:
- con «$100.000» y con «Nada», los 3 del chat son exactamente los de `armarMiPerfil` para la misma persona;
- ninguno pide más que el aporte;
- «muéstrame los 3 que más rinden» también lo respeta;
- sin aporte, Mi perfil sí elige uno que pide más, así que el caso de verdad pone a prueba la regla;
- con todos pidiendo $150.000 y «Nada», sale «ninguno se paga solo» y no se ofrecen los 3.

**Mutaciones:** cinco de seis salen rojas. La que queda verde es elegir sobre lo que muestra el mapa en vez de sobre el universo, y
queda **no vigilada**: en el universo del banco, lo que muestra el mapa y el universo dan los mismos 3. Para cazarla haría falta un universo
en que el filtro del mapa (el p90 del rinde) deje fuera a uno de los 3 de Mi perfil.

**Verificado:**
- tsc, tsc de scripts y los tiers MI-PERFIL y FRANCO-BASE;
- el banco completo, con Mi perfil 14/14;
- 14 de 14 mutaciones de la D en rojo;
- el lint y el build, en el árbol limpio sobre 8e420859.

## 4 · Los gates de esta tanda

**QUICK sobre 8e420859: rojo, sin relación con estos cambios.**
- **PUERTA-C.** Era una trampa de fecha en el test. El test fija `ahora` = 20-oct y vence a 60 días, o sea el 19-dic, pero el correo
  fecha contra la hora real. Hoy, justamente 19-dic, decía «Vence hoy a las 09:00» y no «Vence el…». Lo arreglé con acta en `ad2a85f5`.
- **DEPTOS-CONTEO** (tope de 300 ms) **y PAUTA-ARREGLOS** (tope de 2 s). La red de esta máquina está lenta hoy: cada consulta tarda unos
  850 ms, incluso las más simples, y al principio hubo cortes y tiempos de espera hacia la base. No es código. Se vuelve a medir en la
  corrida final.

El push espera un QUICK verde sobre la punta (ver el reporte de F y E).
