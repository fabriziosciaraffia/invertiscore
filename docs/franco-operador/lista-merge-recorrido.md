# Lista para subir el recorrido a master (17-dic-2026) · SOLO LECTURA

Nada de esto está hecho: es la lista de lo que pasa el día que `claude/recorrido-p1` llegue a master. No se mergeó nada, no se
escribió nada en la base y no se tocó CLAUDE.md. Las cifras de la base salen de SELECT del 16/17-dic-2026.

## 0. Qué sube
- `origin/master` = `f790dfab`. **La rama está 0 commits atrás**: hoy el merge es un avance rápido, sin conflictos.
- La rama lleva **236 commits** sobre master (231 sin contar los merges), 559 archivos. Adentro van también dos ramas que nunca
  subieron solas: `claude/franco-en-el-depto-p1` (la barra de Franco en el depto) y `claude/avisos-mal-publicados-f0-20eb3d`
  (los avisos con precio bajo el radio). Los documentos viejos `merge-recorrido-p1.md` (09-dic) y `merge-franco-en-el-depto.md`
  quedaron atrasados; manda éste.

## 1. Lo que cambia para una persona real, pantalla por pantalla

### A) Lo ve todo el mundo (sin interruptor)

**En toda la app**
- La letra del cuerpo pasa a Inter (`--font-body` = `--font-ui`), también en el cuerpo del informe. Los títulos dejan la serifa en
  /about, /aprende (con la guía), /contact, /cuenta, /faq, /privacy, /terms, /pricing, /metodologia, /comunas, /comparar,
  /semanal, /deptos, la 404, el error global y la bienvenida del inicio. Siguen con serifa: la marca, la landing, los correos, el
  informe (portada y títulos de capítulo) y la comparativa compartida.
- **El botón principal pasa a negro** en el asistente, la plausibilidad, Invierte con Franco, /about, /aprende, el error global, el
  cierre del compartir y «Ver este depto». El rojo queda en las cuatro ofertas de compra.
- Vocabulario: «Rinde al año (bruto)» en vez de «Cap rate» y «Retorno bruto»; «Te sobran / Pones al mes» en vez de «Flujo
  mensual», a miles y en tinta; «Precio publicado» en vez de «Precio pedido»; fuera «pide», «codeudor» y «UF 0».
- Las hojas (registro del mapa, primera selección, ticket del pack, menú de Invierte, glosario del informe) se cierran
  arrastrando la barrita, y tirar hacia abajo con una hoja abierta no recarga la página.
- Ninguna barra fija de abajo queda bajo el aviso de cookies.

**/explorar (el mapa)**
- **«Comparar» en la tarjeta del pin, sin interruptor**: marca el pin, muestra la franja «Toca el depto…» y abre la vista lado a
  lado (hasta 3). Sin cuenta, pide el registro. Un No conviene muestra sus cifras solo con cuenta.
- El código del depto («F-48213») al final de la línea del lugar: tarjeta, sus 3 y la comparación.
- Un enlace a un aviso que salió del mapa abre la hoja «ya no está» con parecidos (y «Ver tu informe» si la persona lo tiene).
- A 25 años el mapa sale de la noche (`explorar_mapa_25`), y los Ajustar que no llegan a Comprar pasan a No conviene.
- La lista: «Menos pones al mes» en vez de «Mayor flujo»; la hoja de registro sin el enlace a la publicación.
- 17-dic: el rótulo «Rinde al año (bruto)» baja a dos líneas en vez de cortarse, y «Ver este depto» mide 44 px.

**Inicio (/dashboard)**
- **«Comparar» pasa a llevar a /mis-deptos y solo se dibuja con acceso a Mis deptos.** Con `mis_deptos_modo = lista`, toda
  persona que no esté en la lista **pierde el enlace que hoy la lleva a /comparar** (la página sigue existiendo, pero nada la
  enlaza). Y el FAQ sigue diciendo «Desde tu dashboard eliges de 2 a 3 departamentos…». **Esto hay que decidirlo antes del
  merge** (punto 8).
- Guardados: un aviso con precio bajo el radio dice «Precio por revisar», sin flujo y sin «Ver en el mapa».
- 17-dic: «Ver los N de Santiago en el mapa» con borde, sin degradado.

**Analizar (semanal, guía, primera selección, retorno de pago, selección en casa) y /deptos**
- Un aviso con precio muy bajo para su zona avisa «Puede estar mal publicado» antes de cobrar, en renta larga y corta.
- El «no da» muestra la calle o el sector y el metro en vez de «Ver la publicación»; «Analizar este» ya no promete el enlace.
- /deptos con sesión: la tarjeta «Te avisamos cuando haya nuevos» con «Ver mis deptos», sin la banda de registro.

**Informe (renta larga y corta)**
- Lo comprado desde un aviso sale sin «Ver la publicación» ni «Mandármelo por correo», con las fotos y la revisión del depto
  arriba (solo el dueño; nunca el demo; los informes de antes conservan su enlace).
- El código del depto en la portada; «Tu flujo mensual» dice «en pesos de hoy»; un aviso sin año: «No sabemos la antigüedad;
  Franco supuso 25 años.»

**Asistente (/analisis/nuevo-v4)**: «Precio publicado», «Rinde al año (bruto)», «Se suma a lo que pones al mes», el botón negro.

**Otras**: /faq, /metodologia y /comunas cambian textos.

**Al entrar o crear la cuenta**: la conversación del dispositivo con Franco pasa a la cuenta (`auth/callback`, `analisis/claim`).
Solo afecta a quien conversó, o sea a la lista de asesoría.

**Correos**: ninguno nuevo. Cambia solo el preencabezado del correo de cambios de Invierte (lo recibe solo la lista de Invierte).

### B) Solo lo ven las cuentas de la lista

**`mis_deptos_modo` = lista (+ `mis_deptos_lista`)**
- La página /mis-deptos (informes «Con informe», deptos con orden y sus seis pasos, pestañas por modalidad, un botón negro), su
  comparación (`/mis-deptos?comparar=…`), «Mis deptos» en el menú de la cuenta y el «Comparar» del inicio.

**`asesoria_modo` = lista (+ `asesoria_acceso`, 12 dispositivos, y las cuentas de prueba)**
- Franco como círculo en el mapa; el perfil como lente (pines grises, cartel, «no te alcanza», limpiar filtros); comparar dos
  comunas; Franco nombra cada depto por su código; todas las tandas del banco; Mi perfil (láminas 16/16a/16b) y «Afinar mi perfil».
- La barra de Franco en el informe de renta larga y en `/invierte/depto/[id]` pide además `prueba`: **aunque `asesoria_modo` pase
  a «todos», la siguen viendo solo las cuentas de prueba.**

**`invierte_v2_modo` = lista**
- Mis deptos y la base de Invierte con las cifras de la corrida del informe; el tope con preaprobación; códigos y visor con
  flechas en las tarjetas; «Rinde X % al año» en Sumar; textos de la página del depto; el menú de la base se cierra arrastrando.

## 2. Interruptores y filas de config que lee la rama

| Fila | Hoy en la base | El día del merge | Nota |
|---|---|---|---|
| `mis_deptos_modo` | `lista` | `lista` | Nueva en la rama. Sin fila = apagado. Ver punto 8 (el «Comparar» del inicio). |
| `mis_deptos_lista` | 3 correos: `qa-puertac-1016-*@refranco.ai`, `…+qa-invierte@gmail.com` y la cuenta de Fabrizio | igual | Nueva en la rama. No se toca la 3ª entrada. |
| `asesoria_modo` | `lista` | `lista` | Ya la lee master. |
| `asesoria_tres_rinde_max_pct` | `7` | `7` | Ya la lee master; la rama la lee en un lugar más. |
| `invierte_v2_modo` | `lista` | `lista` | Ya la lee master. |
| `regla_comprar` | `{"estado":"prueba"}` | `{"estado":"prueba"}` | **La rama del recorrido no la lee** (cero lecturas en `src/`). La lee la rama de la regla, que sube después; con `ENCENDIDA_PARA_TODOS = false`, «prueba» = solo las cuentas de prueba. |
| `franco_punto_muerto_s` | sin fila | sin fila | Nueva en la rama; sin fila, 40 segundos. |
| `franco_revisiones_compra_dia` | `{"fecha":"2026-12-09","n":1}` | igual | Contador nuevo de la rama (lo escribe `invierte-vigilar`), no un interruptor. |
| `lector_abierto_encendido` | `encendido` | igual | Ya la lee master. |
| `sii_activo` | `false` | `false` | No la lee la rama. |
| `explorar_fusible`, `explorar_turno_*`, `explorar_convienen_mapa`, `deptos_resumen_noche`, `deptos_conteo*` | los escribe la app | — | Ya existían; no se tocan. |

**Fuera de `config`**: `COMPRAS_SIN_ENLACE = true` es una constante del código, no un interruptor; para volver atrás hay que
cambiarla y desplegar.

No hace falta SQL para el merge: ninguna fila se crea ni se cambia ese día.

## 3. Tareas programadas nuevas (diff de `vercel.json` contra master)

| Cron | Horario (UTC) | Qué hace | Vigilancia hoy | El día del merge |
|---|---|---|---|---|
| `franco-vencer` | `15 9 * * *` | Borra las conversaciones con Franco con más de 90 días desde su último turno | `desde: 2026-12-10T09:15:00Z` (`cron-heartbeat.ts`) | **Correr `desde`** a la primera corrida después del deploy (si el deploy queda antes de las 09:15 UTC, ese mismo día a las 09:15; si no, el día siguiente). |
| `codigos-deptos` | `50 4,8 * * *` | Asigna el código de depto a los avisos nuevos (`asignar_codigos_deptos`) y falla si un código queda con dos avisos activos | `desde: 2026-12-12T04:50:00Z` (`cron-heartbeat.ts`), y en `CRONS_VARIAS_AL_DIA` (`cron-alertas.ts`) | **Correr `desde`** a la primera 04:50 u 08:50 UTC después del deploy. El código lo dice: si no, la vigilancia lo da por atrasado desde el primer minuto. |

Con las dos fechas de hoy (10 y 12-dic, ya pasadas), el panel y el resumen del día marcarían los dos crons como atrasados apenas
suba el deploy. **Ese cambio va en un commit aparte, con la fecha real, y se le muestra a Fabrizio junto con el merge.**

Estado de la base para el primer `codigos-deptos`: 19.815 códigos asignados (la última asignación, a mano, el 14-dic a las 15:02
UTC) y 21.255 filas en `avisos_evaluados`. La ruta hace hasta 5 llamadas de 1.000 por corrida, así que el atraso entra en la
primera.

Además, `invierte-vigilar` (que ya existe) suma `completarPendientes`: las revisiones de compra que quedaron para el día
siguiente.

## 4. El cambio propuesto a CLAUDE.md (texto exacto, no aplicado)

Va en su propio commit, mostrado a Fabrizio antes de subir.

**a) La regla del rojo.** Reemplazar la línea que hoy dice:

> - **Regla del rojo**: el rojo queda reservado para **cuatro usos**: la acción principal, el veredicto BUSCAR OTRA, los montos negativos y los errores de formulario (el cuarto lo agregó Fabrizio el mismo 18-nov-2026), más el ".ai" del wordmark, que es la marca. Nada decorativo.

por:

> - **El botón principal es negro (tinta) en toda la app** (decisión de Fabrizio, 16-dic-2026): `var(--franco-text)` con la letra en `var(--franco-card)`, o las clases `.wz-cta` / `.inv-principal`. Una acción principal por pantalla, en negro.
> - **Regla del rojo** (16-dic-2026; reemplaza a la del 18-nov-2026): el rojo queda reservado para **cuatro usos**: **las ofertas de compra** («Aprovechar · 3 por $14.990», el ticket del pack, el regalo de /deptos y la oferta del inicio), el veredicto BUSCAR OTRA, los montos negativos y los errores de formulario, más el ".ai" del wordmark, que es la marca. Nada decorativo. El botón principal ya no es rojo. Lo fija el tier VOCABULARIO §10. Siguen con el botón rojo de antes, a la espera de su propio rediseño: la landing, los correos (`botonRojo`) y el informe con su portada.

**b) Las fuentes.** Reemplazar, en la línea «**Fuentes: una sola en toda la app, Inter**…», la última frase:

> El cambio de títulos y de la monoespaciada en el resto de la app es un encargo aparte: mientras tanto, nada nuevo nace con Serif en un título ni con Mono.

por:

> Desde el 16-dic-2026 el cuerpo de la app también es Inter (`--font-body` = `--font-ui`) y los títulos de la app dejaron la serifa (tier VOCABULARIO §11). La serifa sigue solo en la marca, la landing, los correos, el informe (portada y títulos de capítulo) y la comparativa compartida. **La monoespaciada todavía queda** en el tagline del pie, /faq, /aprende, /terms, /perfil y /comparar: es un encargo aparte, y nada nuevo nace con Mono.

**c) El objetivo del diseño.** En «**Colores**: Ink `#0F0F0F`…» no cambia nada. En «**Veredictos**…» no cambia nada.

**d) La antigüedad supuesta** (el texto del informe cambió en la rama, 7bdc235d). En el bloque de la ficha de TocToc, reemplazar:

> «La publicación no dice la antigüedad; Franco supuso 25 años.» si la ficha se leyó y no lo trae

por:

> «No sabemos la antigüedad; Franco supuso 25 años.» si la ficha se leyó y no lo trae

**e) Las rutas reales.** En «Estructura de páginas», agregar `/mis-deptos` (detrás de `config.mis_deptos_modo`) a la línea «App».

La skill `franco-design-system` dice lo mismo que la regla vieja («rojo = acción principal»): vive fuera del repo y se alinea aparte,
con el mismo texto.

## 5. Migraciones de la rama

| Migración (archivo) | En la base | Notas |
|---|---|---|
| `20261208_franco_conversaciones_y_turnos` | aplicada (`20261208210545`) | Tablas `franco_conversaciones` (15 filas) y `franco_turnos`. |
| `20261213_codigos_deptos` | aplicada (`20261211155608`) | `deptos_codigos` y `deptos_avisos` (19.815 filas cada una), `asignar_codigos_deptos`, `codigos_con_dos_activos`. |
| `20261214_avisos_precio_bajo_radio` | aplicada (`20261211225020`) | El predicado está en las 13 funciones (verificado en `pg_proc`: todas las que filtran el arriendo sospechoso tienen también el de precio bajo el radio). |
| `20261215_alternativas_precio_bajo_radio` | aplicada (`20261212144938`) | `invierte_alternativas`. |
| `20261215_explorar_mapa_25` | aplicada (`20261215230918`) | `explorar_mapa_25` existe con su firma. |

**No falta ninguna.** Dos cosas a saber:
- Las funciones de la base son hoy las de la **regla** (aplicadas el 13-dic, después de éstas): llevan el parámetro `regla boolean
  default false` y conservan el predicado de precio bajo el radio. La rama del recorrido las llama sin ese parámetro, así que corren
  con `regla = false`, igual que master hoy.
- El filtro de precio bajo el radio **ya está vivo en producción** desde el 11-dic: el mapa, la lista, el semanal y la guía ya
  no muestran esos avisos. Lo que el merge suma es el texto («Puede estar mal publicado», «Precio por revisar»).
- Quedan en la base dos sobrecargas viejas sin plazo (`deptos_candidatos` sin `plazo`/`regla` y `deptos_conteo` sin `plazo`/`regla`),
  sin el predicado. Ni la rama ni master las llaman (todas las llamadas pasan el plazo desde el 30-oct). No es del merge; queda
  anotado.

## 6. Conflictos esperados

- **Con master: ninguno hoy.** `origin/master` no avanzó desde la base de la rama (`f790dfab`); el merge es un avance rápido. Si
  llega algo a master antes, se hace `git merge origin/master` en la rama y, si hay conflicto, se detiene y se reporta.
- **Con la regla (`claude/regla-comprar-diseno`, `20840eea`), el paso siguiente**: la regla sale de una versión vieja del recorrido
  (38 commits atrás de la punta de hoy, con 68 propios). `git merge-tree` de la punta del recorrido con la regla da **19 archivos en
  conflicto**:
  - guardas: `casa-catch-test.ts`, `explorar-pasada-catch-test.ts`, `explorar-portal-catch-test.ts`,
    `explorar-recorrido-catch-test.ts`, `explorar-todos-catch-test.ts`, `puerta-b-mockups-catch-test.ts`;
  - código: `api/explorar/negociar/route.ts`, `dashboard/archive.tsx`, `explorar/compartido-caido.tsx`,
    `explorar/compartido-hoja.tsx`, `explorar/explorar-cliente.tsx`, `explorar/page.tsx`, `guia/AvisoAntesDeAnalizar.tsx`,
    `asesoria/mi-perfil-servidor.ts`, `explorar/comparar-mapa.ts`, `explorar/guardados.ts`, `explorar/mapa-todos.ts`,
    `explorar/portal-cache.ts`, `franco-conversa/base/decidir.ts`.
  - Cómo se resuelven: **en la rama de la regla, no en master**. Después del merge del recorrido, se hace `git merge origin/master`
    dentro de `claude/regla-comprar-diseno`, archivo por archivo: el recorrido trae los textos y los botones nuevos (vocabulario,
    botón negro, códigos, precio bajo el radio); la regla trae el argumento `regla` y el interruptor. Se quedan los dos: en cada
    llamada, el argumento de la regla sobre la forma nueva del recorrido. Las guardas se reescriben con su acta y se verifican en
    rojo. Después, todos los gates de la regla (QUICK, build, B4, banco) antes de pedir su merge.

## 7. Lo que queda sin revisar por una persona

- **El teclado real del celular**: el navegador del agente no lo emula; se revisó con la ventana reducida a la mitad.
- **El chat en vivo con Franco**: no se le escribió (cada respuesta llama al modelo, que es pago). Las respuestas del banco son las
  de la plantilla sin modelo; las del modelo no se miraron.
- **Las pantallas de Invierte con Franco que leen la publicación** (la ficha de TocToc): no se abrieron con lecturas reales para no
  gastar el cupo; se revisaron con `/dev/invierte-v2` y datos de muestra.
- El aviso de cookies a 390 y 360 en un iPhone real (WebKit) con la barra de Safari.

## 8. Lo que hay que decidir antes del merge

1. **El «Comparar» del inicio.** Con `mis_deptos_modo = lista`, quien no está en la lista pierde el único enlace a /comparar, y el FAQ
   lo sigue prometiendo. Tres caminos: (a) aceptarlo y corregir el FAQ; (b) que fuera de la lista el enlace siga llevando a
   /comparar (cambio chico en `enlaceCompararDeCasa`); (c) pasar `mis_deptos_modo` a `todos` el día del merge.
2. **«Comparar» en el mapa queda para todos**, sin interruptor (decidido el 09-dic, se repite por si acaso).
3. Las dos fechas `desde` de los crons nuevos (punto 3), en un commit con la fecha real.

## 9. El orden

1. **Primero el recorrido**: (a) el commit de las fechas `desde`; (b) el commit de CLAUDE.md; (c) los gates sobre la punta (tsc, lint
   entero, `typecheck:scripts`, build en árbol limpio, QUICK con su marca, `gate:invierte-b4`, banco `--gate`); (d) se le muestra a
   Fabrizio la lista exacta de commits y espera su OK; (e) `git push origin claude/recorrido-p1:master`; (f) deploy de producción en
   READY; (g) el QUICK sobre master; (h) el primer `codigos-deptos` (04:50 u 08:50 UTC) y el primer `franco-vencer` (09:15 UTC) en el
   panel.
2. **Después la regla**: se integra master en `claude/regla-comprar-diseno` resolviendo los 19 conflictos (punto 6), con sus gates y
   su propio aviso a Fabrizio. `config.regla_comprar` sigue en «prueba» hasta que él decida encenderla.

## Cómo se vuelve atrás
- Una pantalla puntual: revertir su commit (los commits van por tema).
- Mis deptos, asesoría e Invierte: bajar su interruptor a «apagado» (`update config set value = '"apagado"' where key = '…'`), sin
  desplegar.
- Todo el recorrido: `git revert -m 1` no aplica (es avance rápido); se vuelve con un deploy del commit anterior de producción
  (`f790dfab`) desde Vercel. No hay datos que limpiar: las tablas nuevas ya existen y las usa también master.
