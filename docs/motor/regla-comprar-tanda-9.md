# Regla de Comprar · tanda 9: la tasa del mapa (16-dic-2026)

Fase 0 en `regla-comprar-tanda-9-fase0.md`. Respuestas de Fabrizio del 16-dic-2026:

1. **Franco en el mapa** (la tabla y sus 3) toma la tasa elegida en el mapa, igual que ya hacía su comparación: lo que dice Franco es la
   misma cifra que la tarjeta en pantalla. La tasa viaja con el contexto del mapa; no se guarda en la cuenta.
2. **Guardados NO toma la tasa del mapa.** Sigue con la tasa de hoy y su línea de supuesto lo dice.
3. **La tarjeta con plazo del perfil menor que 30 y los grises a ese plazo**: con tasa elegida, la combinación del plazo del perfil con
   esa tasa. Sin tasa elegida, el camino de hoy, idéntico.
4. **Con la regla encendida, lo calculado no busca el precio de los Ajustar**: viene de la regla.
5. La diferencia entre la tasa de la noche (~4,10 %) y la del activo (4,14 %) se deja así (abajo, como pendiente).

## Lo construido

**Una sola cuenta para la tasa elegida** (`src/lib/regla-comprar/tasa-servidor.ts`): `flujosConTasa` corre la sonda del motor
(`sondaDeCandidato`, la misma con que el mapa calcula su combinación) con pie 20 %, el plazo del perfil y la tasa elegida. Lee lo que la
sonda necesita (`explorar_filas_para_sonda`) y la config; **no escribe nada**. El pie es el de las columnas de la noche a esos plazos
(`flujo_20_25`, `_20_20`, `_20_15`), que es lo que la tarjeta muestra hoy sin tasa.

Las piezas que deciden «con tasa o como hoy» son funciones puras (`src/lib/regla-comprar/tasa.ts`): sin tasa, cada una devuelve lo de
antes —el mismo objeto o el mismo cuerpo—, y la prueba de cada lector es la llamada exacta.

| Lector | Sin tasa (hoy, idéntico) | Con tasa elegida |
|---|---|---|
| Tarjeta al plazo del perfil (`useFlujoPlazo`, `/api/explorar/flujo-plazo`) | cuerpo `{ ids }`; `flujosAPlazo(admin, ids, plazo)` | cuerpo `{ ids, tasa }`; `flujosConTasa` con pie 20, ese plazo y la tasa |
| Comparar del mapa al plazo del perfil | igual que la tarjeta | igual que la tarjeta |
| Grises al plazo del perfil | la lista de la noche que trae la página (`grisesAlPlazoDelPerfil`) | `/api/explorar/grises-tasa` (nuevo): los Comprar del universo de la regla con lo del mes calculado con la tasa, contra el aporte |
| Franco: sus 3 y las tablas del chat | el universo de siempre (`flujo[plazo]` de la noche) | el mismo universo con `flujo[plazo de la persona]` calculado con la tasa; los otros plazos no se tocan |
| Franco: comparación al plazo del perfil | la columna de la noche de ese plazo | `flujosConTasa` |
| Franco: «Si el depto sube de valor» (`gananciasVivo`) | los insumos y la columna de antes | la corrida con la tasa; lo del mes, el de esa corrida (la noche no conoce la tasa) |
| Guardados | — | no la toma (decisión 2) |

- **La tasa viaja con cada evento del chat del mapa** (`mapa: { tasa }`, `mapaDelChat`), no solo con una comparación abierta. Si el turno
  cambia el plazo de la persona (contesta la pregunta del plazo), la ruta calcula ese plazo y decide de nuevo (`decidirConTasa`).
- **El universo con tasa se calcula una vez por tasa, plazo y pie** en la instancia y vale 10 minutos (`flujosDelUniverso`), con uno de
  los dos turnos del sitio y el mismo fusible del mapa: sin turno, la ruta responde 503 y la pantalla reintenta (los grises hasta tres
  veces; el chat, con `reintentaConversar`). Nunca se muestra la cifra de la noche con otra tasa en su lugar.
- **La tarjeta guarda lo recibido por plazo y tasa**: al cambiar la tasa, vuelve «…» hasta que llega la nueva; nunca queda a la vista la
  cifra de la otra. Los grises con tasa, mientras llegan, no marcan ninguno.
- **Guardados** (decisión 2): la línea con la regla dice «Con pie 20 %, 20 años y la tasa de hoy, arriendo tradicional». Es la línea que
  promete «los mismos de la tarjeta»; sin nombrar la tasa, una cifra distinta a la del mapa con otra tasa se leería como contradicción.
  Sin número: la de hoy es la del motor y el mapa también la llama «la de hoy». La línea sin regla no cambia.
- **Punto 4** (`portal-servidor.ts › universoYCapaCalculados`): con `clasesRegla`, un aviso que la regla clasifica no pasa por
  `negociarLtr`, y un Ajustar guardado sin su descuento está vigente para esa persona. Sin la regla, todo como antes.

### Lo que no cambia y queda dicho

- **El pie de Franco sigue en 20 %.** Con tasa elegida y el mapa en otro pie a 30 años, la tarjeta muestra la combinación del mapa y
  Franco habla con pie 20 %: era así antes de esta tanda y no está en las respuestas. Se anota.
- **El guion viejo** (`/api/asesoria/tres`, los dispositivos sin la conversación nueva) devuelve solo ids, sin cifras: no se toca.
- **Franco dentro del depto** (lugar 5) sigue con el contexto de hoy.
- **La capacidad de crédito de Franco** (el tope) se sigue calculando con la tasa del motor: la tasa elegida cambia lo que se pone al mes
  de cada depto, no cuánto le prestan a la persona.

## Pendiente: la tasa de la noche y la del activo

La evaluación de la noche guarda lo del mes con la tasa de la config a la hora de la corrida (~4,10 % el 16-dic-2026) y el cálculo del
activo la suya (`activo_tasa`, 4,14 %). Por decisión de Fabrizio (punto 5) **se deja así**: no se toca la evaluación nocturna. Queda
como pendiente para cuando se revise la noche.

## Pruebas

REGLA-COMPRAR §22 (una prueba por lector con la llamada exacta sin tasa; la cifra de sus 3 igual a la calculada; los grises; el universo
una vez con turno; sin turno, espera; el punto 4 con y sin la regla) y las guardas reescritas con su acta (§11 dos, §13, §14 y
ASESORIA 23, FRANCO-BASE §8 y §11 —la decisión pasa por `decidirConTasa`— y EXPLORAR-TURNOS §3 —la lista de quien usa los turnos
suma `tasa-servidor.ts`, la ruta de los grises con tasa y la conversación del mapa; la landing, el login y los correos siguen fuera, y dos
mutaciones lo prueban en rojo: la landing importando los turnos y la ruta de los grises sin ellos). Mutaciones y mediciones: abajo.

### Mutaciones (todas en rojo)

28 mutaciones, cada una revierte una pieza y exige que el tier caiga (`mut-t9`): 1 el cuerpo sin tasa manda la tasa · 2 la ruta sin tasa
usa la sonda · 3 el gris prefiere la noche con tasa · 4 los grises de otra tasa quedan a la vista · 5 la tarjeta guarda la cifra solo por
plazo · 6 la tarjeta no pasa la tasa · 7 sin tasa, el contexto de Franco se calcula · 8 el chat manda `mapa` sin tasa · 9 el chat del
depto manda la tasa · 10 un cambio de plazo no recalcula · 11 el universo cambia otro plazo · 12 la sonda sin la tasa · 13 el universo sin
memoria · 14 sin turno se calcula igual · 15 `finConTasa` da un objeto nuevo sin tasa · 16 los insumos cambian sin tasa · 17 con tasa,
«De tu plata» lee la noche · 18 la comparación al plazo del perfil sin la tasa · 19 Guardados sin «la tasa de hoy» · 20 con la regla se
busca el precio del Ajustar · 21 con la regla se recalcula un Ajustar guardado sin él · 22 los grises sin la regla · 23 un depto sin cifra
cuenta como gris · 24 se piden los grises sin el plazo del perfil · 25 Comparar sin la tasa · 26 la ruta acepta una tasa fuera de la
lista · 27 el acta sin el pendiente · 28 (ASESORIA 23) la tarjeta no pasa la tasa.

### Foto de las rutas (decisión: con la tasa por defecto, todo idéntico)

`scripts/analisis/regla-comprar/11-foto-rutas-tasa.ts`: esta rama (servidor de desarrollo) contra la rama antes de la tanda 9
(ebd5bc50, otro árbol), la misma base, sin sesión. Los diez pedidos de la foto 09 con `r=0` (apagada) y con `r=1` (en prueba), más la
tarjeta al plazo del perfil sin tasa: **21 de 21 idénticas byte a byte** (16-dic-2026). Sin recálculo: pie 20 y 30 a 30 años son columnas
de la noche y lo demás responde 401 sin sesión.

## Cuánto tarda la cifra con tasa elegida y plazo del perfil

Medido el 16-dic-2026, **solo lectura**, desde el computador local contra la base (`scripts/analisis/regla-comprar/10-mide-tasa.ts`, sin
turnos ni guardado):

| Qué | Cuánto |
|---|---|
| La cuenta de la tarjeta (1 depto) | 106, 110, 117, 109, 106 ms |
| La cuenta de la tarjeta (3 deptos, el carrusel) | 103, 111, 106, 102, 98 ms |
| El universo de la regla (Franco y los grises): 2.272 deptos | 1,8 s la primera vez por tasa y plazo en la instancia; después, de memoria por 10 minutos |

Casi todo es la lectura de lo que la sonda necesita: la sonda misma es ~0,7 ms por depto. La ruta suma la sesión y el plazo del perfil (dos
lecturas), así que **la tarjeta muestra la cifra en unos 0,3 a 0,5 s** después de abrirse. No se midió en el preview con sesión.

**Mientras espera**, la persona ve la tarjeta entera con «…» donde va «Pones al mes · 20 años» y sin el titular de arriba de las cifras;
cuando llega la cifra aparece el titular («Conviene y pones plata al mes…») y la tarjeta crece unos 45 px. Es el mismo comportamiento que
la tarjeta al plazo del perfil ya tenía sin tasa (la columna de la noche también se pide aparte). Al cambiar la tasa, la cifra de la otra
no queda a la vista: vuelve el «…».

## Página de prueba y capturas

`/dev/regla-comprar?caso=` `t9-hoy` · `t9-30` · `t9-20` (la cifra llega a los `?ms=` milisegundos, 1.200 por defecto) · `t9-20-espera` ·
`t9-guardados`. Capturas en `capturas-tanda-9/` a 360 × 740, 390 × 844, 1366 × 650 y 1210 × 615: sin scroll horizontal, todo en Inter, el
pedido de `t9-20` lleva `{ ids, tasa: 4.5 }`. Los cuatro 404 de la consola son la imagen de la calle de los ids de muestra (igual en las
páginas de prueba anteriores).
