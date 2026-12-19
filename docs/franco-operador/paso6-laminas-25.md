# Paso 6 · Ajustes a la parte A y Mis deptos en computador (láminas 25 y 25a)

Rama `claude/recorrido-p1`, 19-dic-2026. Hay un commit por bloque y uno de docs:

- **Bloque 1:** `77d6bc86`, ajustes a la parte A.
- **Bloque 2:** el commit de Mis deptos en computador.
- **Docs:** este reporte y sus capturas.

Me detengo antes de la parte B.

Las capturas están en `docs/franco-operador/capturas-laminas-25/`. Todas salen de `/dev/mis-deptos` y de `/dev/mi-perfil`, en `http://localhost:3011`, con un servidor local. No se usó ninguna cuenta.

---

## Bloque 1 · Ajustes a la parte A

### 1. La comuna vecina se elige por precio parecido

**La regla** (`src/lib/asesoria/lo-que-haria.ts` › `ampliar`):

- **Referencia de precio.** Es la mediana del precio por m² de los que convienen dentro del tope en las comunas de la persona. Si hay menos de 5 con m², se usa la mediana de lo que conviene en sus comunas a cualquier precio.
- **Precio de cada vecina.** Se calcula igual: la mediana de sus deptos que convienen dentro del tope, con 5 como mínimo.
- **Qué vecinas entran.** Solo las que quedan a no más de un 20 % de la referencia. Se ordenan por cercanía y se suman en ese orden: las justas para llegar al doble y a 30 o más, y tres como mucho.
- Si con las vecinas parecidas no se llega, el bloque no aparece.

**Por qué un límite del 20 %.** Con un 25 %, Providencia con tope UF 2.000 sumaba Santiago y pasaba a 1.050. Si no hay límite, cualquier vecina cuenta como «la más parecida», aunque esté lejos de serlo.

**Qué sale.** Universo de 4.372 deptos que convienen, todos con m². Medianas por comuna de todos los que convienen: Providencia UF 64,3/m², Las Condes 72,8, Ñuñoa 57,6 y Santiago 47,0.

| Comunas | Tope UF 3.000 | Tope UF 4.500 |
|---|---|---|
| Providencia | 3 en Providencia + Ñuñoa → 52 | 34 + Ñuñoa → 132 |
| Las Condes | 3 + Ñuñoa → 52 | 7 + La Reina y Ñuñoa → 110 |
| Ñuñoa | 49 + Macul → 128 | primera forma: «tres dormitorios en Ñuñoa» |
| Santiago | sin bloque | sin bloque |

- Ñuñoa y Macul con tope UF 2.000: 38 + La Florida → 85.
- **Providencia ya no suma Santiago** con ninguno de los dos topes.

**Los 150 perfiles, medidos otra vez:**

| | Primera forma | Segunda forma | Sin bloque |
|---|---|---|---|
| Antes | 54 | 52 | 44 |
| Ahora | 54 | 13 | 83 |

La segunda forma baja de 52 a 13 porque la mayoría sumaba una vecina grande de otro precio. Lo que cambia por conjunto de comunas (primera / segunda / sin bloque):

- Estación Central + San Miguel + Independencia: antes 5/20/0, ahora 5/0/20.
- Providencia: 1/9/15.
- Ñuñoa + Macul: 17/4/4.

### 2. «Dónde buscas» dice lo que está marcado

- **Con comunas marcadas**, el cuadro de arriba es un resumen: dice las marcadas («Las Condes y Ñuñoa»; con más de dos, «Las Condes y 2 más», igual que la fila). No se puede tocar.
- **Sin ninguna marcada**, vuelve «Donde convenga», que sí se puede tocar.
- Lo revisé por las tres entradas:
  - desde «Sumar estas comunas»: dice sus comunas y las vecinas;
  - desde la fila: dice sus comunas;
  - desde «Elegir dónde buscar», sin comunas: dice «Donde convenga».

![hoja desde Sumar](capturas-laminas-25/bloque1-haria-ampliar-hoja-sumar-360x740.jpg)

### 3. El botón negro entero a 360 × 740 sin comunas

No quité ninguna razón ni ninguna cifra. Hice dos cambios:

- **El enlace «Elegir dónde buscar»** se monta sobre el aire del bloque con márgenes negativos. Conserva sus 44 px de toque.
- **La línea de la plata sin lugar** se acorta. Antes decía «45 de los 67 que convienen dentro de tu tope te exigen menos»; ahora dice «45 de los 67 te exigen menos». El 67 es el mismo «Te alcanzan y convienen 67» de la tarjeta de abajo.
- **La línea de las zonas** se acorta. Antes decía «Dentro de tu tope, las que más rinden son…»; ahora dice «Dentro de tu tope rinden más…».

Medido con el bloque sin comunas:

| Medida | Antes | Ahora |
|---|---|---|
| 360 × 740 | botón en 725–777 (asomaba 15 px) | botón en 683–735, entero |
| 390 × 844 | — | botón en 644–696 |

![360 sin comunas](capturas-laminas-25/bloque1-haria-sindonde-360x740.jpg) ![390 sin comunas](capturas-laminas-25/bloque1-haria-sindonde-390x844.jpg)

### Pruebas del bloque 1

**Tier MI-PERFIL.** Sumé estos casos:

- §18.10:
  - la vecina grande de otro precio no se suma;
  - el orden es por precio parecido y no por cantidad;
  - a un 19 % se suma y a un 22 % no;
  - la referencia de respaldo con 3 propios;
  - una vecina sin m² no cuenta.
- §18.13:
  - el cuadro de la hoja, por las tres entradas;
  - el enlace montado que conserva sus 44 px.

**Banco, LH-05.** Ñuñoa, con una vecina parecida (Macul) y una grande de otro precio (Santiago, 150 deptos al 70 % del precio). Suma Macul, nunca Santiago. Quedó en 5/5 y el banco con 0 rojos.

**Mutaciones: 8 de 8 en rojo.**

1. Ordenar por cantidad.
2. Quitar el límite de parecido.
3. Quitar la referencia de respaldo.
4. Contar una vecina sin m².
5. El cuadro vuelve a «Donde convenga».
6. «Donde convenga» sin marcar.
7. El enlace con su fila entera.
8. La línea larga de la plata.

---

## Fase 0 (solo lectura, sin cambios)

### a. La barra de arriba

Hoy hay **tres barras distintas**, y ninguna es la de la decisión del 5-dic (Mapa, Mis deptos y la cuenta):

- **`HeaderFranco`** (`src/components/chrome/HeaderFranco.tsx`). Está en el mapa en computador, en `/invierte` desde 1024 px, en `/deptos` y en el informe. Con sesión, en computador, muestra en orden:
  1. «Mi inversión» o «Seguir con Franco»;
  2. Dashboard;
  3. Planes;
  4. Nuevo análisis;
  5. Mapa;
  6. el círculo de la cuenta.

  Del 1 al 4 se esconden bajo 768 px (`hf-solo-ancho`, solo CSS). «Mis deptos» no está en la barra: está solo en el menú del círculo.
- **`.mp-barra`**: la barra propia de Mi perfil (`vista-mi-perfil.tsx`). Lleva el logo y la píldora «Mapa», sin cuenta.
- **`.md-barra`**: la barra propia de Mis deptos y de su comparación (`mis-deptos/vista.tsx`). Lleva el logo y el texto «Mis deptos», que no es un enlace, sin cuenta.
- **El mapa en celular** esconde `HeaderFranco` (`explorar.css:714`) y usa su barra con degradado: F, Filtros, (i) y, a la derecha, «Entrar» o el círculo de la cuenta (`MenuCuentaFranco`).

Ningún ítem depende de ser admin. La cuenta de Fabrizio ve «Mi inversión» porque está en la lista de Invierte con Franco y firmó una orden; el plan no entra en ninguna condición.

| Página | Sin sesión | Cuenta normal y con plan | Fabrizio |
|---|---|---|---|
| Mapa, celular | F, Filtros, (i), Entrar | F, Filtros, (i), círculo | igual |
| Mapa, computador | wordmark, tema, Entrar | Dashboard, Planes, Nuevo análisis, Mapa, círculo | + «Mi inversión» |
| Mi perfil, las dos medidas | no entra (va al mapa) | F, «Mapa» | igual |
| Mis deptos y comparación, las dos medidas | no entra (va a /entrar) | F, «Mis deptos» (texto) | igual |
| /invierte, bajo 1024 | — | volver y título, sin cuenta | igual |
| /invierte, desde 1024 | tema, Entrar, Analizar | como el mapa en computador | + «Mi inversión» |

**Por qué difiere:**

- Mi perfil y Mis deptos dibujan barras propias a propósito: el comentario dice «una barra, no un `<header>`», para no tener dos encabezados (tier HEADER-ÚNICO).
- `HeaderFranco` sigue las decisiones del 25-oct (Dashboard, Planes, Nuevo análisis).
- /invierte cambia de barra en 1024 px.

**No cambié nada.** La lámina 25 dibuja la barra nueva (Mapa · Mis deptos subrayado · FA), pero el encargo dice «no lo cambies todavía». Mis deptos en computador sigue con su barra de hoy.

### b. Páginas que quedan como columna angosta en computador

| Página | Ancho en computador |
|---|---|
| Mis deptos, lista | 560 px (`mis-deptos.css`) → **ahora 1.080 desde 1024 px** |
| Comparación de Mis deptos | 560 px → **ahora 1.080 desde 1024 px** |
| Mi perfil | 560 bajo 1024; desde 1024, 1.080 en dos columnas (lámina 24). Sus hojas miden 480 |
| /invierte/* | 480 de 768 a 1023; desde 1024: tarjeta de 560 (perfil, preaprobación, documentos, oferta, firmar, contraoferta, visita, sumar), resultado de 560, y 1.080–1.180 en el resto |
| /deptos | 760 (`max-w-[760px]`) |
| Informe /analisis/[id] | 1.152, no es angosta |
| Mapa | todo el ancho |

---

## Bloque 2 · Mis deptos en computador (láminas 25 y 25a)

Todo es desde 1024 px. Bajo eso, la página es la misma. Lo comprobé píxel a píxel contra el código de antes en los 10 estados, a 390 × 844 y a 360 × 740:

- 19 de 20 capturas son **idénticas**;
- la otra difiere solo dentro de la foto del mapa (el borde suavizado de la imagen), no en la página.

### 4. Mis deptos (lámina 25)

- **Ancho:** 1.080, con la misma franja libre de Mi perfil para que el círculo no quede sobre una tarjeta (a 1024 px el contenido se corre 108 px a la izquierda).
- **Encabezado:** el título va a la izquierda y las pestañas «Renta larga / Renta corta» a la derecha. Las pestañas salen solo cuando hay informes de las dos modalidades, como hoy.
- **Tarjetas:** en dos columnas, con lo mismo de hoy, sin quitar ni agregar datos:
  - foto de 96 px;
  - el código junto al título si cabe;
  - un «›» a la derecha;
  - la marcada con borde negro.
- **«Comparar estos 2»:** fijo abajo, al centro, de 360 px. La acción de una orden («Haz tu oferta») va en el mismo lugar.

![Mis deptos 1366](capturas-laminas-25/mezcla-marcados-1366x650.jpg)

### 5. La comparación (lámina 25a)

- **Columnas:** hasta tres deptos, con foto de 150 px. Las filas y sus textos son los de hoy.
- **«Agregar otro depto»:** ocupa el espacio libre de la tercera columna, solo con dos deptos. Vuelve a la lista con esos dos ya marcados y en su pestaña (`/mis-deptos?marcar=…`, con los mismos filtros que la comparación), para sumar el tercero.
- **«La conclusión de Franco»:** va en una columna de 300 px a la derecha, con la frase de hoy y debajo «En azul, el que gana en cada fila.». Más abajo, la línea del supuesto («Todas con pie 20 % a 30 años.»).
- **«Ver el depto ›»:** pasa a ser un enlace azul, como en la lámina.
- **«‹ Volver a Mis deptos»:** queda a la derecha del título.

![Comparar 2, 1366](capturas-laminas-25/comparar-dos-1366x650.jpg)

### 6. El círculo de Franco en la esquina

- **Componente:** el mismo de Mi perfil y del mapa (`BotonCirculo`).
- **Posición:** en la esquina inferior derecha de la ventana, a 24 px, en la lista y en la comparación.
- **La frase de la lámina 25a**, «¿Y si bajo el precio de uno? Te lo calculo.»:
  - sale a la izquierda del círculo, solo en la comparación;
  - usa el mismo reloj de Mi perfil: aparece una vez y se recoge sola;
  - nunca tapa un texto, una foto ni un botón (`fraseTapaAlgo`, la misma medida de Mi perfil en computador, en `CirculoFranco.tsx`).
- **Ya estaban:** el mapa y Mi perfil tenían el círculo en la esquina. Con esto quedan las cuatro páginas del recorrido.

### Medido en el navegador (`/dev/mis-deptos`)

En ninguna medida hay scroll horizontal ni cifras cortadas, y todo va en Inter. La consola solo muestra los 404 y 502 de las fotos de muestra (`/api/explorar/calle`, en dev). La lista cabe entera sin bajar en las tres medidas de notebook.

| Medida | Lista | Botón | Comparación | Frase |
|---|---|---|---|---|
| 1366 × 650 | 143–1223, dos columnas de 508 | 503–863, y 574–626 | columnas 167–867, costado 899–1199 | 990–1270, sin tapar nada |
| 1280 × 610 | 100–1180 | 460–820, y 534–586 | costado 856–1156 | 904–1184, sin tapar nada |
| 1210 × 615 | 65–1145 | y 539–591 | costado 802–1102 | sin tapar nada |
| 1920 × 1080 | 420–1500 | y 1004–1056 | costado 1176–1476 | sin tapar nada |
| 1024 × 700 | 0–1024, franja libre de 108 | 332–692, y 624–676 | costado 588–888 | sin tapar nada |

Las capturas de cada estado, a 1366, 1280 y 1920, están en `capturas-laminas-25/`: lista mezclada con dos marcados, solo informes, una orden que lleva Franco, nombres largos, y la comparación con dos, con tres, con uno que salió del mapa, con orden y de renta corta. También están las de celular, antes y después.

### Pruebas del bloque 2

**Tier MIS-DEPTOS-COMPARAR §13.** Revisa:

- el corte en 1024;
- 1.080 con la franja;
- las dos columnas;
- el título y las pestañas;
- el botón abajo al centro;
- el círculo en la esquina, con su componente;
- las tres columnas con el costado;
- la foto grande;
- el celular sin cambios;
- los textos de la lámina;
- «Agregar otro depto» con su vuelta marcada;
- la frase, solo en la comparación y sin tapar.

**Mutaciones: 18 de 18 en rojo.**

---

## Para que lo decidas

1. **La barra de arriba.** La lámina 25 dibuja Mapa · Mis deptos · FA, y no la cambié, por la fase 0. Unificarla es tocar `HeaderFranco` o las dos barras propias. La propuesta: usar `HeaderFranco` en las cuatro páginas, con un modo «recorrido» que solo muestre Mapa, Mis deptos y el círculo.
2. **«Te lo calculo».** La frase abre el chat como el círculo, pero el chat no recibe cuáles son los deptos comparados: Franco no sabe de cuál bajar el precio. Para cumplir lo que promete, el enlace tendría que llevar los deptos. Hoy lleva solo al chat.
3. **La casilla marcada.** En la lámina lleva un ✓. Hoy es un cuadrado negro sin ✓, también en el celular. No lo cambié porque bajo 1024 todo tenía que quedar igual.
4. **«Agregar otro depto» con sesión real.** Está probado en el tier y en `/dev`, que no recibe `marcar`. No lo recorrí con una cuenta: la página real necesita sesión y acceso a Mis deptos, y las de prueba no tienen informes comparables.

Me detengo aquí, antes de la parte B.
