# Regla de Comprar — tanda 4 (14-dic-2026): Franco en el mapa y «De tu plata» en vivo

Lugares 4, 6, 8, 9 y 10 de `regla-comprar-diseno.md` §D, con las decisiones de Fabrizio del 14-dic sobre la FASE 0. **Todo detrás del
interruptor**: sin la fila `config.regla_comprar`, como hoy, Franco dice lo mismo que dice hoy (lo prueban el tier y el banco). El lugar
5 (Franco dentro del depto) pasa a la tanda 7, por decisión de Fabrizio: la ruta dentro del depto sigue con `ctxConversacion(admin)`, sin
la regla.

**Las correcciones del 14-dic (al final) mandan sobre lo de abajo** donde no coinciden: «¿Cuál me conviene?», la línea y las
condiciones de la tabla, el texto de «qué es convenir» y la página de prueba.

## Qué dice Franco con la regla

- **«¿Por qué conviene / no conviene…?»** (`comparar-mapa-charla.ts › porQueRegla`):
  - Comprar: «conviene al precio publicado porque deja ganancia aunque el depto suba poco de valor: X % al año si sube solo 1 %».
  - Ajustar o No conviene: «para convenir, el depto tendría que subir G % al año, y en esta comuna lo esperable es Y %», más
    «Conviene desde UF X» si la rebaja es de 15 % o menos, o «Ni con 15 % menos llega.» si es mayor.
  - Si G e Y empatan a un decimal, se dicen con dos.
- **«¿Cuál me conviene?»**: gana el nivel y, entre dos del mismo nivel, «con el que pones menos al mes». Nunca la nota.
- **«Muéstrame las ganancias»**: la tabla «Si el depto sube de valor», con las filas sube 1 %, sube 3 % y sube 5 %, y las columnas Del
  depto y De tu plata. Debajo, una línea:
  - con perfil: «Con tu pie de P % a N años, pones $X al mes.»;
  - sin perfil: «Sin perfil, con pie 20 % a 30 años, pones $X al mes.».
- **Sus 3** (`decidir.ts`): «es con el que pones menos al mes de los 3», «es otro de los que convienen». No usa «te pide» ni el puntaje.
- **La tarjeta del hilo**: «Rinde al año (bruto)», «Pones al mes» o «Te sobran al mes», sin signo, y el veredicto sin puntaje.
- **Tema «¿cómo se calcula si un depto conviene?»**: un texto nuevo, `plantillas.ts › tema_conviene_regla`. **Falta el visto bueno de
  Fabrizio**:
  > «Que un depto convenga quiere decir que deja ganancia aunque suba poco de valor: si sube solo lo que se espera en su comuna, gana al
  > año más que la tasa del crédito y medio punto. No depende de tu pie ni de tu plazo.»

## De dónde sale el «esperable» de la comuna (el Y %)

- Es `avisos_evaluados.g_pesimista`, igual a 1 % + `freno_pct` de `sii_freno_comuna`.
- Esa tabla tiene **41 comunas**. Viene del SII, con ventas reales hasta el **30-oct-2026**, y se calculó el **02-dic-2026**.
- **Sin dato de la comuna** (hoy solo Padre Hurtado), Franco no dice «lo esperable», sino: «Franco supone 1 % al año, porque no tiene
  ventas reales de esta comuna».

## «De tu plata» en vivo (decisión 1)

- **Una sola función**: `regla-activo.ts › plataYFlujo` hace la corrida con pie y plazo y devuelve la TIR con g 1, 3 y 5 %, y lo que se
  pone al mes. La usan dos:
  - el cron, por `tirPlataPropia`, que la envuelve;
  - la tabla, por `vivo-servidor.ts › gananciasVivo`.
  
  El informe de la tanda 7 llama a `gananciasVivo`, así que la cifra no cambia después.
- **Pie y plazo**: el pie sale del financiamiento del perfil (80, 85 o 90 % → pie de 20, 15 o 10 %) y el plazo, de `plazo_anios`.
  - Solo cuenta un plazo que el mapa usa (30, 25, 20 o 15).
  - Sin perfil: pie 20 % a 30 años, y la tabla lo dice.
- **Coherencia con «Pones al mes»**: si la noche tiene la columna de ese pie y ese plazo, la tabla muestra esa cifra, la misma del mapa
  (con pie 20 %, la columna de `COLUMNA_FLUJO_PLAZO`). Si no la tiene (por ejemplo, pie 10 % a 25 años), muestra la de la corrida en vivo.
- **Medición** sobre 60 avisos reales, `range(500,559)`, con pie 20 % a 30 años:
  - El cálculo en vivo reproduce las seis TIR guardadas en **60 de 60**.
  - «Del depto» se toma de la noche: recalcularla desde el valor del medio, que está redondeado, la corría 0,01 en 13 de 60.
  - Tiempo por aviso: p50 **238 ms**, p90 **299 ms**.
- **Por qué la noche manda en «Pones al mes»**: el flujo de la corrida en vivo difiere de `flujo_20` en una mediana de $4.062 (máximo
  $32.723). La causa es la tasa: la evaluación nocturna se hizo con ~4,10 % y la del activo con 4,14 %. Con la tasa del activo coincide
  exacto con `sondaDeCandidato`.
- **Diferencia que queda**: con un perfil de pie 10 % la tabla dice el mes con ese pie, mientras que la tarjeta de comparación del mapa
  usa el pie de la pantalla (20 % por defecto). Cada una dice sus condiciones.

## Sus 3 y la caché (decisión 4)

- **Regla apagada**: `universoAsesoria(false)` llama a `universoCacheado()` sin argumentos (`argRegla(false)` = `[]`). La clave es la
  misma, `["asesoria-universo-v4"]`, y la RPC va sin `p_regla`, igual que en master. Lo fija el tier REGLA-COMPRAR (las claves de las cachés).
- **Regla encendida**: `universoCacheado(true)`, otra entrada de la caché.
- **Quiénes la piden**: `/api/asesoria/tres` (solo con sesión), guardar el perfil y Mi perfil.
- **Quedan sin la regla**: el aporte y los tramos de la bienvenida, que son conteos anónimos.

## Lo que no se hizo

- La fila «Ganancia al año (TIR)» en la tarjeta de comparación: la tabla aparte la reemplaza.
- La revisión con sesión: espera el aviso de Claude (decisión 5).
- La fila `config.regla_comprar` («prueba»): no está escrita y espera el visto bueno de Fabrizio.

## Pruebas

- **Tier REGLA-COMPRAR §11** (`scripts/eval/golden/regla-comprar-catch-test.ts`):
  - los 9 casos del banco sin modelo (`scripts/eval/banco/situaciones/regla-comprar.ts`, RC-01 a RC-09);
  - la tabla y las condiciones del mes;
  - sus 3 y el tema, con y sin la regla;
  - cero «pide» al mes (`voz.ts › pideAlMes`);
  - con la regla apagada, el clasificador, la tarjeta y los textos de hoy;
  - el pie y el plazo del perfil, la columna del mapa y que la noche manda;
  - que el cron y la tabla usan la misma función.
- **Rojo**: verificado con **18 mutaciones**, todas en rojo.
- **Dos guardas reescritas** porque fijaban la forma exacta del código cambiado, cada una con su acta en el archivo y verificada en rojo:
  - ACTIVO-AVISOS §7 lee el cuerpo de `plataYFlujo` (3 mutaciones en rojo);
  - FRANCO-BASE §31 punto 8 lee `planComparar(…, aLaVista, reglaCmp)` (mutada a `true`: rojo).
- **Banco sin modelo**: igual que `rojas.json`, con 0 casos rojos conocidos. **QUICK completo**: 0 fallas duras.

## Página de prueba

`/dev/regla-comprar?caso=franco` (sin perfil), `?caso=franco-perfil` (pie 10 % a 20 años) y `?caso=franco-apagada` (las mismas preguntas,
como hoy). Usa las funciones reales con deptos de muestra, sin base, sin modelo y sin sesión. Capturas en `capturas-tanda-4/`.

## Correcciones del 14-dic (revisión de Claude sobre las capturas)

1. **«¿Cuál me conviene?» elige** (`comparar-mapa-charla.ts › eligeRegla`): primero cuál, después por qué.
   - Niveles distintos: «Te conviene el de Metro Ñuble (F‑48213): conviene al precio publicado. El de Metro Irarrázaval (F‑51907),
     solo desde UF 2.950.» (o «no conviene a ese precio», o «no conviene ni con 15 % menos»).
   - Mismo nivel: gana con el que pones menos al mes, y lo dice: «Los dos convienen al precio publicado. Te conviene el de …, con el
     que pones menos al mes: $60.000, contra $140.000 en el de …».
   - Ninguno conviene: lo dice sin elegir. «Ninguno de los dos conviene al precio publicado. El de X, solo desde UF Y.», o «Ninguno de
     los dos conviene a su precio, ni con 15 % menos.».
   - Banco: RC-10 (Ajustar + No conviene), RC-11 (dos No conviene sin precio objetivo) y RC-12 (Comprar + No conviene).
2. **Una sola condición por conversación.** La tabla «Si el depto sube de valor» usa el pie y el plazo de la tarjeta de comparación que
   tiene arriba (`condVista` en `comparar-mapa-servidor.ts`: el plazo del perfil si el mapa lo aplica, si no el de la pantalla; el pie de
   la pantalla) y el mes es la cifra de la tarjeta (`cifraMesRegla(d.flujo)`). Ya no lee el perfil por su cuenta: `finDelPerfil` y
   `finDeFila` salieron de `vivo-servidor.ts`. El caso «pie 10 % del perfil» de la entrega anterior ya no existe.
3. **Texto de «qué es convenir»** (`tema_conviene_regla`), el de Claude, tal cual: «Un depto conviene cuando deja ganancia aunque suba
   poco de valor. La prueba: si sube solo lo esperable en su comuna, tiene que ganar al año más que la tasa del crédito más medio punto.
   No depende de tu pie ni de tu plazo.»
4. **La línea va antes de la tabla**: «Lo que ganaría al año el de X, con pie P % a N años: pones $Y al mes.», en su burbuja, y después
   la tabla (sin texto debajo; `conversacion.tsx` no dibuja una burbuja vacía).

Pruebas: tier REGLA-COMPRAR §11 reescrito (la línea primero, igual a la tarjeta en pie, plazo y mes; el texto exacto; el servidor con
`condVista`; sin burbuja vacía) y **13 mutaciones más, todas en rojo**: un Comprar que no elige, ninguno que elige a la fuerza (dos), el
mismo nivel que elige el que pone más, «solo desde» perdido, volver a la frase de la vista, la línea después de la tabla, el plazo fijo
en 30, el mes de otra cifra, el servidor con el pie del perfil, el texto viejo y la burbuja vacía.

Página de prueba (reemplaza la de arriba): `?caso=franco` (pie 20 % a 30 años), `?caso=franco-20` (perfil a 20 años: la tarjeta y la
tabla dicen 20 años y $131.000), `?caso=franco-mismo`, `?caso=franco-ninguno` y `?caso=franco-apagada`. Capturas a 360 × 740 en
`capturas-tanda-4/`.

**Hallazgo, sin tocar:** la frase de la vista de comparación (tanda 3, `quienGanaRegla`) dice «pones $60.000 al mes, contra pones
$140.000 al mes en el de …»: el «pones» se repite.

## Retoques del 14-dic, noche (tanda aprobada por Claude con tres retoques)

- **Franco en primera persona**: «supongo 1 % al año, porque no tengo ventas reales de esta comuna». Barrido de la tercera persona en los
  textos de la rama: era el único. Fuera de la rama quedan tres que no son la voz de Franco hablando con la persona (el criterio en
  `criterio-de-franco.md`, el contexto del prompt en `prompt-duda.ts` y el tooltip de los números en `portal.ts`).
- **«Ninguno» en un globo**: «Ninguno de los dos conviene al precio publicado: el de X, solo desde UF A, y el de Y, solo desde UF B.»
- **«contra $X»**: «pones $60.000 al mes, contra $140.000 en el de…». Si los signos son distintos, cada cifra lleva su verbo.
- **El 400 de `/api/explorar/flujo-plazo`**: comparar llamaba con la lista vacía cuando la persona tiene un plazo menor que 30. Sin ids
  ya no se pide nada.
- Tier REGLA-COMPRAR §9, §9b y §11, verificados en rojo por mutación (seis mutaciones).
- Capturas: `t4-franco-ninguno`, `t4-comparar-mismo` (página de prueba) y `t4-perfil-plazo20-*` (qa-puertac con el perfil hecho en la
  app: 20 años; el estudio de 22 m² dice «Pones al mes $2.000», a 30 años «Te sobran $41.000»).
- **El perfil de prueba desde la app**: el plazo sale de la edad en pasos de 5 años, así que 22 no se puede guardar desde la app. Si
  llegara a la base, `plazoDelPerfil` lo descarta y el mapa queda a 30 años sin decirlo. La conversación de Franco no pregunta el aporte
  ni el tipo de perfil: los deja pendientes, así que el gris por aporte no se puede armar desde la app de hoy.

## Correcciones del 15-dic (tanda 4 aprobada por Fabrizio; antes de la tanda 5)

- **Ajustar de 10 a 15 %, de vuelta en el mapa.** La capa del mapa filtraba los Ajustar con el tope viejo de «Si negocias» (10 %):
  con la regla, los 2.538 con rebaja de 10 a 15 % no se veían ni se contaban. Ahora, con la regla y en renta larga, el tope es el de
  la regla (`topeVisible` → `REBAJA_MAX_OBJETIVO_PCT`, 15 %) en el mapa, la lista, el contador, la barra del desglose y «¿Cómo se
  calcula?». Apagada, el tope elegido de siempre (5 o 10). Medido con qa-puertac: **«3.814 de 18.662 convienen»** = 3.814 Comprar +
  6.173 Ajustar con rebaja + 8.675 No conviene (incluye los Ajustar con rebaja de más de 15 %, que el mapa muestra como No conviene).
- **Los 32 entre 3.846 y 3.814 cerrados:** son los Comprar de **San Bernardo** (32 Comprar, 19 Ajustar, 37 No conviene). La noche evalúa
  esa comuna, pero no está en `COMUNAS_DISPONIBLES`, la lista con que el mapa la pide. La suma de la tabla (18.750) menos San Bernardo (88)
  da los 18.662 del mapa.
- **«Ver detalles» de un Ajustar de 10 a 15 %:** el informe con precio negociado solo acepta hasta 10 % (`esTopeNegociar`), así que esos
  se analizan al precio publicado (`topeDelInforme`). Los de hasta 10 %, como antes.
- **La comparación del mapa decía un UF menos** («desde UF 2.592» contra «UF 2.593» de la tarjeta, la lista y Guardados): la noche
  guarda el precio negociado calculado con el precio exacto (3.000,52 × 0,864) y la tarjeta con el redondeado (3.001 × 0,864). Con la
  regla, la comparación usa la misma función que los otros tres lugares (`precioObjetivoUF`). Apagada, como antes.
- **Guardados en el celular:** bajo 480 px, una tarjeta por depto; la fila «Al mes» con el verbo en cada celda, sin signo («Pones
  $124.000», «Te sobran $15.000»). Sobre 480 px, la tabla de siempre.
- **El plazo en el rótulo:** con un plazo distinto de 30, «Pones al mes · 20 años» (o «Te sobran al mes · 20 años») en la tarjeta y la
  lista (`conPlazo`). La tarjeta usa el plazo del perfil; la lista, el del mapa, que con el perfil de qa-puertac sigue a 30 años: ahí la
  lista dice «Te sobran al mes +$15.000» y la tarjeta del mismo depto «Pones al mes · 20 años $74.000». Guardados va siempre a 30 años,
  así que no lleva el sufijo.
- **Hallazgo, sin tocar: la primera carga con el interruptor recién cambiado.** La página y la API leen el interruptor por separado,
  cada una con su caché de 60 segundos. En el árbol de prueba la página leyó una entrada vieja («apagada») y la API la vigente: el mapa
  mostró por un momento «3.814 de 16.134», los datos de la regla contados con el tope de 10 %. Desde la segunda carga, 18.662. Pasa solo
  en el minuto después de cambiar la fila de `config` (o con un caché local viejo). Vale la pena que la página le pase a la API lo que
  leyó, en la tanda que encienda.
- **Hallazgo, de la tanda 5:** el dashboard de qa-puertac dice «Ver los 4.200 de Santiago en el mapa», el número sin la regla. Es el
  lugar 16 (dashboard), que va en la tanda 5.

### Condición antes de encender (15-dic-2026, decisión de Fabrizio)

- **El gris por aporte no se puede activar desde la app de hoy:** la conversación no pregunta el aporte ni el tipo de perfil. Depende de
  los pasos **Mi perfil** y **Afinar** del recorrido. No se enciende el gris hasta que existan. Anotado también en el diseño (§H).
- **Recalcular «pones al mes» con la tasa** queda como tanda propia antes de encender (diseño §H, tanda 9), porque el mapa, los filtros,
  los tramos y los grises leen la misma cifra.

### Pruebas

- Tier REGLA-COMPRAR §12: (a) la capa a 15 % con la regla y el tope elegido sin ella, el contador, la barra y «¿Cómo se calcula?»;
  (b) `conPlazo` en la tarjeta y la lista; (c) Guardados con «Al mes», el verbo y las tarjetas bajo 480 px; (d) la comparación del mapa
  con el mismo «conviene desde» que la tarjeta. Verificados en rojo con 17 mutaciones.
- EXPLORAR-NEGOCIAR §5 y EXPLORAR-PASADA §3 y §4 reescritos con su acta: fijaban las líneas del tope de 10 %.

## Ajuste del 16-dic (tanda 4 aprobada por Fabrizio con un ajuste)

**1 · Guardados al pie y al plazo del mapa.** Con un perfil a 20 años, el mismo depto (F-37519) decía «Pones al mes · 20 años $74.000» en
la tarjeta y «Te sobran $15.000» en Guardados, que iba siempre a 30. Ahora, con la regla, Guardados lee lo que pones al mes de la columna
del plazo del perfil de la persona (`flujo-plazo-servidor.ts › COLUMNA_FLUJO_PLAZO`, la misma que usa la tarjeta del mapa; el dashboard le
pasa `plazoDelPerfil`), con el pie del mapa (20 %). El encabezado lo dice («Con pie 20 % y 20 años, arriendo tradicional») y, si el plazo
no es 30, cada rótulo también («Pones al mes · 20 años», «Al mes · 20 años» en la comparación). El nivel no cambia: no depende del plazo
(`nivel_activo`). Sin la regla, Guardados sigue como hoy (veredicto, puntaje y flujo a 30 años).

**2 · Un solo estado de la regla por carga.** La causa del «3.814 de 16.134» del 14-dic: en esa carga la **página** leyó la regla
apagada y la **API** del mapa la leyó encendida, porque cada una leía el interruptor por su cuenta y la caché de 60 s puede renovarse
entre las dos lecturas (o servir un valor viejo la primera vez). El mapa dibujó los datos de la regla con el tope de sin regla (10 %): los
2.528 Ajustar de 10 a 15 % no entraron al total. Arreglo, **sin perder la caché**: la página lee el interruptor una vez, como hoy, y el
navegador manda esa decisión en cada pedido del mapa (`r=1` o `r=0`, `url-noche.ts › conReglaPedida`); la API la sigue en vez de volver a
leer la caché (`interruptor.ts › reglaDelPedido`): `r=0` siempre apaga; `r=1` enciende solo para una cuenta de prueba (o cuando la regla
esté encendida para todos), así que nadie de afuera la enciende escribiendo `r=1`; sin `r` (una pestaña de antes), el lector de siempre.
Lo siguen las seis rutas del mapa (`/api/explorar`, `/abierto`, `/abierto/negociar`, `/negociar`, `/recalcular`, `/pines`) y los ocho
pedidos del navegador; la precarga de la página pide la misma dirección. Consecuencia buscada: una pestaña abierta sigue con el estado
de su carga hasta que se recarga (si Claude apaga la regla, esa pestaña la ve encendida hasta recargar; la siguiente carga, apagada).

**Pruebas.** Tier REGLA-COMPRAR §13 (Guardados al plazo: el rótulo, la comparación, el encabezado, la columna que lee el servidor y el
plazo que pasa el dashboard) y §14 (un estado por carga: `reglaDelPedido` con la caché en contra, `r=1` de alguien que no es de prueba, sin
`r`, la dirección, las seis rutas, los ocho pedidos y la precarga), verificados en rojo con 14 mutaciones. COMPARAR-MAPA §8 y §11,
EXPLORAR-PASADA §9 y EXPLORAR-TODOS §16 y §17 reescritos con su acta (fijaban los pedidos sin `r`), con 9 mutaciones en rojo; la de
COMPARAR-MAPA §8 salió verde la primera vez (la satisfacía el otro pedido a la misma ruta) y se acotó a `traerPines`.
