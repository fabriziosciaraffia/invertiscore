# FASE 0 · Franco en celular: hilo, bandeja del paso y preguntas de a una (+ Parte A)

01-dic-2026. Lámina: `lamina-chat-celular-01dic` (1-conversando, 2-bandeja-abierta, 3-donde, 4-pregunta-ambigua). Sin código todavía.

## 1. Cómo calza la bandeja con lo de hoy

**Hoy** (`src/app/explorar/asesoria/asesoria.tsx`): la hoja tiene arriba la cabecera y «2 de 5», al medio `.as-conv` y abajo
`Preguntar`. Cada paso es un componente (Gancho, Objetivo, TusNumeros, Formula, AlMes, Donde, LupaPaso) que dibuja **dentro de
`.as-conv`** sus burbujas, sus chips y su botón principal (`.as-pie`). El hilo del chat se inserta al final de ese mismo `.as-conv`
(`order: 99`). Por eso las preguntas libres quedan entre los chips y el botón grande queda encima del texto: es lo que vio Fabrizio.

**Con la bandeja** se separan las dos cosas, sin rehacer los pasos:

| Pieza | Hoy | Con la bandeja |
|---|---|---|
| El hilo (`.as-conv`) | burbujas del paso + chips + botón + charla | **solo mensajes**: lo que contó Franco, las preguntas y respuestas, el puente. Arriba, «Lo que ya me contaste» (etiquetas que reabren su pregunta). |
| El paso | dentro del hilo | **`BandejaPaso`**, fija entre el hilo y el campo. **Encogida**: nombre del paso, lo que falta y «Continuar». **Abierta**: sube como hoja con el contenido del paso (los mismos componentes, sin su burbuja de introducción) y el hilo queda desenfocado detrás (lámina 2). |
| Botón principal del paso | `.as-pie` flotando al final | **dentro de la bandeja**, siempre. |
| Abrir y encoger | — | se abre al tocarla, con «Continuar» o cuando el código agrega el puente; se encoge al enfocar el campo de preguntas. «Antes quiero preguntarle algo a Franco» la encoge (lámina 2). |
| Etapas | «2 de 5» | cinco tramos con nombre: Objetivo · Tus números · Dónde · Tus deptos · Cuenta. |
| Alto | `calc(100% - 150px)`, Dónde 55 % | conversando: hasta 72 px del borde (mapa como franja desenfocada); **Dónde: la mitad, sin desenfoque**, con la bandeja ya abierta y en línea (lámina 3). |
| Escritorio (panel lateral de 400 px) | igual que hoy | la misma bandeja dentro del panel; sin desenfoque del mapa, solo del hilo. |

El contenido de los pasos se reutiliza; lo nuevo es el contenedor (bandeja + hilo), el puente del código, las etiquetas y el modo
ambiguo. Los textos de las burbujas que hoy introducen cada paso pasan a ser la línea de «para qué sirve» de la bandeja.

## 2. Qué pasos cambian (de los cinco)

| Paso | Qué cambia |
|---|---|
| **1 · Objetivo** (gancho + objetivo) | Poco: sus chips van a la bandeja. Las respuestas quedan como etiquetas. |
| **2 · Tus números** | **El que más.** De una tarjeta con seis grupos de chips a **siete preguntas de a una** (título, una línea de para qué sirve, «lo habitual»), con monto escrito en renta, pie y deudas (teclado numérico y equivalencia al lado), chips como atajo en una fila deslizable, el premio en vivo, «Pregunta N de 7», la pregunta nueva de la renta compartida y la del financiamiento (Parte A). La tarjeta del tope de hoy (`Formula`) pasa a ser el mensaje final del paso en el hilo: «Con tu pie de UF X y 80 % de financiamiento, te alcanza para deptos de hasta UF Y», con la palanca solo si suma deptos. |
| **3 · Dónde** | La bandeja va abierta y en línea con el mapa a la mitad (lámina 3): comunas como chips deslizables, «Saltar» y «Ver mis deptos». Hoy son «Cerca del metro / Donde más rinde» + tocar el mapa: **la lámina muestra comunas** (Ñuñoa, Santiago…). Propongo los dos criterios como los dos primeros chips y después las comunas del mapa. |
| **4 · Tus deptos** | Hoy son «aporte» (cuánto puedes poner al mes, con el slider y la buena noticia) y «la lupa» (deudas atrasadas). Pasan a este paso, en ese orden, antes de «Ver lo que encontré». |
| **5 · Cuenta** | Sin cambios de fondo: la hoja de crear cuenta (sin cuenta) o Mi perfil (con cuenta). |

**Dos decisiones que necesito** (la lámina y el punto 2 no las resuelven):

- **La edad.** La lista de siete no la tiene, y el plazo sale de la edad (edad + plazo ≤ 75). Propongo ponerla dentro de la pregunta
  3: «¿Compras solo o sumas la renta de alguien?» con una segunda fila «Tu edad» (o «la edad del mayor» si suma). Así quedan siete. La
  otra opción es una octava pregunta.
- **El aporte al mes.** Hoy va antes de Dónde y filtra el mapa. Con los cinco nombres de la lámina no tiene lugar propio: propongo
  moverlo al paso 4 (Tus deptos). El contador del mapa en Dónde mostraría entonces todos los que le alcanzan, sin filtro de aporte.

## 3. Complementar renta: la regla que propongo

Tu propuesta (renta y deudas sumadas de los dos, la misma regla del tope, el plazo según el de más edad), con tres correcciones:

1. **La renta del otro, aparte y con su tipo**, no la suma. La regla cuenta la renta según cómo se recibe (contrato 100 %, boletas
   70 %, las dos 85 %): una suma no se puede descontar bien si uno tiene contrato y el otro boletas. Se pide «¿Cuánto recibe al mes
   líquido?» y «¿Cómo lo recibe?» (los mismos chips), se calcula la renta computable de cada uno y se suman.
2. **La carga máxima**: 40 % si alguno tiene contrato (como «Las dos» desde hoy); 35 % solo si los dos reciben solo boletas.
3. **Las deudas, sumadas** (una pregunta, «¿Pagan otras deudas al mes entre los dos?»). **El pie, uno solo** (lo que tienen los dos).
4. **El plazo, el del mayor**: de acuerdo (es lo que hacen los bancos con el codeudor).
5. **La nota, sin cambiar el cálculo**: «Suman renta el cónyuge o conviviente civil, padres o hijos, o una pareja con hijos en común; esa
   persona firma y responde por toda la deuda». La pareja sin hijos en común va como «algunas entidades lo aceptan», sin otra cifra.

Con eso la herramienta del chat `tope_con_dos_rentas` (que hoy supone una segunda renta igual a la suya) usa la renta declarada
cuando la hay.

## 4. Parte A (como quedó aprobada)

- Pregunta 5 de Tus números: «¿Cuánto te financia el banco?» con 80 % marcado, 85 % y 90 %; se puede saltar (queda 80 %).
- La línea «Con tu pie de UF X y 80 % de financiamiento…» en el mensaje del tope; la palanca solo cuando el financiamiento mayor suma
  deptos, diciendo hasta dónde llega y que el dividendo sube.
- **Por depto**: la persona pone el pie más alto que puede; cada depto se evalúa con el tramo más alto que su pie cubre (20 %, si no
  15 % con financiamiento 85 o 90, si no 10 % con 90), con el veredicto de ese tramo; un depto que entra al 20 % no cambia; el conteo
  nunca baja.
- Columnas nocturnas para 15 % y 10 % (30 años), con su relleno. El SQL va completo abajo; lo revisa y lo aplica Claude cuando se
  construya.

```sql
-- 20261202_avisos_pie_15_10.sql — Parte A (financiamiento sobre 80 %): el mismo aviso evaluado con pie 15 % y 10 % a 30 años, junto a
-- veredicto_20 / veredicto_30. Las llena el cron de la noche (evaluar-aviso.ts) y un relleno de una vez para las filas que ya están.
-- Solo columnas nuevas, nulas: no cambia ninguna lectura de hoy.
alter table public.avisos_evaluados
  add column if not exists veredicto_15 text,
  add column if not exists score_15 integer,
  add column if not exists flujo_15 integer,
  add column if not exists veredicto_10 text,
  add column if not exists score_10 integer,
  add column if not exists flujo_10 integer;

comment on column public.avisos_evaluados.veredicto_15 is 'Veredicto con pie 15 % y 30 años (Parte A: financiamiento 85 %).';
comment on column public.avisos_evaluados.veredicto_10 is 'Veredicto con pie 10 % y 30 años (Parte A: financiamiento 90 %).';
```

El índice lo decido midiendo, como pide la regla de las funciones: el universo de la asesoría hoy lee los Comprar con pie 20 % (4.488)
paginado; con 15 % y 10 % la lectura crece (la sonda del 30-nov dio 3.699 que siguen Comprar al 15 % y 2.852 al 10 %, más los que solo
entran con pie menor). Si la lectura pasa de lo que tarda hoy, va un índice parcial y su `EXPLAIN (ANALYZE, BUFFERS)` en el encabezado.

## 5. Lo demás del encargo, en una línea cada uno

- **Premio en vivo** (5): con el universo en memoria del servidor (el mismo de hoy); el contador del mapa se recalcula con cada
  respuesta en el navegador, sin llamadas al modelo.
- **Etiquetas** (6): cada respuesta deja una etiqueta («Con contrato», «$2,5 millones al mes»); tocarla abre la bandeja en esa pregunta.
- **Franco devuelve** (8): el código agrega el puente al paso pendiente («Sigamos con tus números: me falta tu pie»), salvo que la
  respuesta ya termine en la pregunta de vuelta de su fila.
- **Pregunta ambigua** (9): el modelo devuelve `ambigua` con dos o tres opciones (campo nuevo del esquema, validado en código: cada
  opción corta y de una fila del criterio); la pantalla las muestra como chips en el hilo y al tocar una se responde esa. Sin «no tengo
  respuesta firme» ni «dejé tu pregunta anotada». Caso nuevo en el set («¿Cuánto cuesta?»).

## 6. Plazo y gasto

- Unos **4 días**: la bandeja y el hilo (1), Tus números de a una con montos, renta compartida y Parte A en la pantalla (1,5), las
  columnas nocturnas y su relleno (0,5), el puente y la ambigua (0,5), el recorrido a 360 y 390 y los gates (0,5).
- **Gasto de API**: casi todo es interfaz. Medir con `--solo` solo los casos tocados (la ambigua, el puente) y el set completo una vez
  al final, con juez Sonnet, dentro del tope de US$ 12 de la vuelta. El relleno de las columnas corre el motor, no el modelo: no gasta
  API.
- **Merge**: no; Fabrizio prueba el preview en su celular antes.
