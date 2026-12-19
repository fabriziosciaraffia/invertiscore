# Láminas 23 · Parte A, segunda vuelta: los cinco cambios de la revisión (19-dic-2026)

Rama `claude/recorrido-p1`. Nada en master. **Espero la revisión de Claude antes de seguir con la B.**

## Fase 0: de dónde sale la vecindad entre comunas

**Ya existe:** `src/lib/comunas-vecinas.ts`. Es una lista hecha a mano con los pares de comunas que comparten límite dentro de la cobertura, simétrica, y la usan el semanal y /deptos. Exporta `vecinasDe(comuna)` y `comunasVecinas(comunas)`, que entrega las vecinas de un grupo sin repetir las propias. La segunda forma la usa tal cual: no se creó nada nuevo.

## 1. Sin «casi solo»

Hay dos formas exactas:
- Con $0: «… que se pague solo.» y la línea «**Que se pague solo.** Dijiste que no pondrías nada al mes; N de los M que convienen dentro de tu tope se pagan solos.»
- Con cualquier monto: «… que no te exija más de $X al mes.» y la línea «**No más de $X al mes.** Es lo que dijiste que pondrías; N de esos M te exigen menos.» Si no hay comunas, dice «N de los M que convienen dentro de tu tope te exigen menos».

`APORTE_CASI_SOLO` ya no existe, y la prueba falla si la palabra vuelve a aparecer.

## 2. Sin comunas, Franco no recomienda una comuna

- La frase dice solo el tipo de depto y la plata: «Con tu perfil, yo partiría por un depto de un dormitorio que no te exija más de $110.000 al mes.»
- En «Por qué» va la línea informativa: «**No me dijiste dónde.** Dentro de tu tope, las que más rinden son San Miguel (5,6 %), Ñuñoa (4,8 %) y Santiago (4,6 %).» Son hasta tres comunas, cada una con 15 deptos o más. Con una sola comuna, dice «la que más rinde es».
- Abajo va el enlace azul **«Elegir dónde buscar»**, que abre la hoja de «Dónde buscas». Es un enlace, no un segundo botón negro.
- La línea sola no arma el bloque: si no hay tipo de depto ni plata que decir, el bloque no aparece.
- Quien busca **cerca del metro** sí dijo dónde, así que no recibe la línea (`sinDondeDeFila`).
- **En el chat** sale lo mismo y, al final, Franco pregunta dónde, con los botones de siempre: «… ¿Dónde buscamos?».

## 3. La segunda forma: sumar comunas vecinas

> **Lo que haría Franco**
> En Las Condes hay 13 que convienen dentro de tu tope. Si sumas Ñuñoa, pasan a ser 86.
> [Sumar estas comunas]

**Reglas (umbral propuesto):**
- **Cuándo se considera:** cuando en sus comunas hay **menos de 30** que convienen dentro del tope, o cuando la primera forma no tiene nada sólido que decir.
- **Qué comunas suma:** solo las **vecinas** de las suyas, contando solo lo que conviene dentro de su tope. Va de la que más aporta a la que menos, **las justas** para pasar el umbral, y **tres como mucho**.
- **Cuándo se dice:** solo si el total sube de forma clara, es decir, **al menos al doble y con 30 más o más**. Las dos condiciones son necesarias: 10 → 25 es el doble pero suma pocos, y 40 → 70 suma 30 pero no llega al doble.
- **El número de partida** es el M de la tarjeta del tope y del botón negro.
- **«Sumar estas comunas»** abre la hoja de «Dónde buscas» con sus comunas y las vecinas ya marcadas. **No guarda nada** hasta que la persona toca «Guardar». La segunda forma no lleva «Por qué»: la frase ya trae sus números.
- Si tampoco hay nada que decir, el bloque no aparece, como hoy.

## 4. Mi perfil en computador (lámina 24, copiada a `docs/franco-operador/laminas-23/`)

- **Desde 1024 px, dos columnas**, con un ancho máximo de 1.080 px:
  - a la izquierda, el resultado: «Lo que haría Franco», la tarjeta del tope, el botón negro y los 3 que mejor calzan;
  - a la derecha, «Tu perfil» como está hoy (mientras no esté la parte B), «Para afinar» y el camino al crédito.
- **Bajo 1024 px no cambia nada:** las columnas no forman caja (`display: contents`) y los 3 siguen al final.
- **La columna izquierda queda fija** (`sticky`, bajo la barra) **solo si cabe entera** en el alto de la ventana: se mide al cargar, al cambiar el tamaño de la ventana y cuando la columna cambia. A 1920 × 1080 queda fija en todos los estados. En los notebooks queda fija cuando el resultado es corto (a medias, hoy no te alcanza, sumar comunas) y corre con la página cuando no cabe.
- **Al guardar un dato**, la tarjeta del tope cambia la cifra por «Calculando tu tope…» hasta tener la nueva.
- **Las hojas se abren igual que hoy.**
- En computador, el resultado va un poco más compacto, como en la lámina (frase de 15,5 px, cifra del tope de 34 px). Además, «Ver cómo se calcula» y «Elegir dónde buscar» bajan de 44 a 32 y 28 px de alto, porque no hay dedos. Con eso, **el botón negro queda a la vista sin bajar** en 1366 × 650, 1280 × 610, 1.210 × 615 y 1920 × 1080, en todos los estados.

## 5. El círculo en la esquina

- Desde 768 px, el círculo va **a 24 px de la esquina inferior derecha**, igual que en el mapa, con la frase a su izquierda, a la altura de su centro.
- Entre 1024 y unos 1.300 px de ancho, la columna de datos llegaba hasta debajo del círculo. El cuerpo ahora deja esa franja libre (108 px desde el borde), así que **el círculo nunca queda sobre un botón**: medido en las cinco medidas de computador y en 1024 × 700.
- **La frase no tapa ningún texto en computador**: antes revisaba solo las cifras, porque iba en el margen; ahora que puede quedar sobre la columna, revisa todo el texto. Si taparía algo, espera, como siempre.
- Las reglas de cuándo aparece no cambian, y en celular todo sigue igual.

## Medición: los mismos 150 perfiles de la parte A (universo de hoy, 4.372 que convienen)

| | Perfiles |
|---|---|
| Primera forma (recomienda) | **54** |
| Segunda forma (sumar vecinas) | **52** |
| Sin bloque | 44 |
| **Con alguna forma** | **106 de 150** (antes, 62) |

Dentro de la primera forma, 35 con tipo de depto, 26 con plata, 49 con sus comunas y 5 con la línea «No me dijiste dónde».

| Comunas del perfil | Primera | Sumar | Nada |
|---|---|---|---|
| Sin comunas | 5 | 0 | 20 |
| Ñuñoa + Macul | 17 | 8 | 0 |
| Santiago | 5 | 0 | 20 |
| Providencia | 1 | 24 | 0 |
| La Florida + Puente Alto | 21 | 0 | 4 |
| Estación Central + San Miguel + Independencia | 5 | 20 | 0 |

Ejemplos reales:
- **Las Condes, tope UF 3.010:** «En Las Condes hay 3 que convienen dentro de tu tope. Si sumas Ñuñoa, pasan a ser 52.»
- **Sin comunas, UF 2.500, $0:** «Con tu perfil, yo partiría por un depto que se pague solo.» · «No me dijiste dónde. Dentro de tu tope, las que más rinden son Puente Alto (9,6 %), Maipú (8,1 %) y Quilicura (7,8 %).»

**Para que lo mires:**
1. **Providencia, tope UF 4.000:** «hay 18 … Si sumas Santiago, pasan a ser 1.681». La regla lo permite: Santiago es vecina y es la que más aporta. Pero el salto es enorme y cambia el tipo de búsqueda. Si te parece mucho, una opción es poner un tope (por ejemplo, no sumar una comuna que aporte más de diez veces lo que ya hay) o preferir la vecina más parecida.
2. **Santiago sola** no recibe nada en 20 de 25 perfiles: hay muchos deptos, la tipología no separa medio punto y la plata casi nunca separa.

## Pruebas

**Tier MI-PERFIL §18** (`lo-que-haria-catch-test.ts`):
- reescribí §18.1, §18.3, §18.5 y §18.6;
- sumé §18.10 (la segunda forma), §18.11 (las dos formas en la página, la hoja con las comunas marcadas y que no guarde al abrirse) y §18.12 (las dos columnas, la columna fija solo si cabe, «Calculando tu tope…», el círculo a 24 px, la franja libre y que la frase no tape texto);
- en §15.6 quedó un acta: la frase dejó el margen de la columna.

**Mutaciones:** 35 de comportamiento, todas en rojo:
- 32 del tier: 4 sobrevivieron la primera pasada (zonas sin muestra mínima, sumar sin llegar al doble, «Sumar» abriendo la hoja de siempre y una regla de celular que gane en la cascada). Sumé esas pruebas y quedaron en rojo.
- 3 del chat en el banco.
- Una mutación más, que solo agregaba un campo sin cambiar nada, no cuenta.

**Banco:**
- LH-01 ahora busca en Ñuñoa, Las Condes y Santiago (la primera forma completa, con el M de la tarjeta).
- **LH-02**, sin comunas: no nombra una comuna, dice «No me dijiste dónde», ofrece «Elegir dónde buscar» y Franco pregunta dónde.
- **LH-05**, nuevo, Ñuñoa y Macul con pocos: la segunda forma, con los números verificados contra el universo, solo vecinas y la subida clara.
- Los 5 de 5 pasan, y el resto del banco sigue igual (0 rojos).

## Capturas (`docs/franco-operador/capturas-laminas-23-a2/`)

Celular, a 390 y 360: `haria` (la primera forma con «No más de $110.000 al mes»), `haria-ampliar`, `haria-sindonde`, la hoja de «Sumar estas comunas» con las comunas marcadas y la de «Elegir dónde buscar».

Computador, a 1366 × 650, 1280 × 610 y 1920 × 1080: `haria` (completo), `medias`, `aprobada` (con preaprobación), `lejos` (hoy no te alcanza), `haria-ampliar`, `haria-sindonde`, `haria-calculando` y `haria-bajada` (con la página bajada).

Revisado en cada medida (sonda de Playwright sobre `/dev/mi-perfil`):
- sin scroll horizontal;
- solo Inter, salvo la «f» de la marca;
- el círculo a 24 px de los dos bordes y sin tapar un botón;
- la frase solo donde no tapa.

**Lo que no queda perfecto:**
- **A 360 × 740, sin comunas**, el bloque es más largo (tres razones y el enlace) y el botón negro asoma 15 px en el borde de la pantalla. Se ve que sigue, pero no entero.
- **A 390 y 360**, la frase del círculo puede quedar sobre una fila de datos. Es la regla del celular que aprobaste en la parte A, y no cambió.
- **Errores de consola:** solo los 404 de `/api/explorar/calle/<id>` de los deptos inventados de la página de muestra, que no existen en la base. No pasa con deptos reales.
- **El teclado real del celular** no se probó: falta el teléfono.
