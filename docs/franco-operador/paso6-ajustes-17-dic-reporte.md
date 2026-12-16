# Paso 6 · últimos ajustes (17-dic-2026) · reporte

Rama `claude/recorrido-p1`. Commits: `cf938a68` (los ajustes), `d7ad6a3f` (las guardas) y el de documentos y capturas. Nada a
master. La lista para el merge (punto 6, solo lectura) está en `lista-merge-recorrido.md`.

## 1. «Rinde al año (bruto)» en la tarjeta del pin, en dos líneas
- `explorar.css` › `.ex-cifra > span`: el rótulo puede bajar de línea (`white-space: normal`); la cifra (`.ex-cifra > b`) sigue en una.
- Medido en las seis medidas, con sesión (qa-puertac) y sin sesión. A 360, «Rinde al año (bruto)» ocupa dos líneas (33 px), sin
  cortarse, y la tarjeta de al lado («Te sobran al mes») toma el mismo alto: la fila queda pareja (84 px con sesión, 69 sin sesión).
  A 390 y en computador entra en una línea o en dos sin descuadrar la grilla. Captura: `capturas-paso6/parte3/ex-pin-sesion-360x740.png`.

## 2. El botón del mapa en el inicio, con borde
- `mapa-casa.tsx`: «Ver los N de Santiago en el mapa» usa `.ca-boton-contorno` (borde de 1 px en tinta, sin degradado). La regla
  `.ca-boton-triada` salió de `casa.css`. «Mapa» y «Analizar» del encabezado siguen negros.
- Captura: `inicio-sesion-360x740.png`.

## 3. El informe con el cuerpo en Inter: no se corrió nada
- Medí `/demo` y `/demo/renta-corta` en las seis medidas, en la misma página, con el cuerpo en Inter (hoy) y con `--font-body`
  vuelto a IBM Plex (antes).
- **El alto de la página es idéntico** en las doce combinaciones, sin scroll horizontal y sin errores de consola.
- El motivo: el cuerpo del informe ya iba en Inter por `--font-ui`. `--font-body` solo toca seis textos alrededor: los dos chips
  «Ejemplo en renta larga / corta», la frase bajo ellos, «Analizar otro depto», la nota legal del pie y «Cookies». Ninguno crece ni
  desborda.
- Capturas a 360: `informe-ltr-360x740.png` e `informe-str-360x740.png` (primera pantalla) y las dos `…-entera.png` (la página
  completa).
- Observación, no tocada: el cuerpo del informe todavía dice «Cap rate» y «Flujo mensual», porque el informe quedó fuera del cambio
  de vocabulario hasta su rediseño (decisión del 16-dic). Lo mismo los títulos de capítulo, que siguen en serifa.

## 4. TC-01: con el tope en cero, la burbuja no promete «cuántos te alcanzan»
- `decidir.ts`: helper `sinTopeUtil(e)` (sin tope o con tope 0 = sin tope útil), y todas las llamadas a la plantilla `donde_mapa`
  pasan `sinTope`. La plantilla ya elegía «convienen» o «te alcanzan» según ese dato.
- Hoy la segunda burbuja dice: «Mueve el mapa a la zona que quieras y te digo cuántos convienen ahí.»
- El banco lo vigila (`correr.ts` › `correrTopeCero`): falla si alguna burbuja dice «te alcanzan» y si ninguna dice «cuántos
  convienen».

## 5. Botones de /explorar a 44 px
- `.ex-cta` («Ver este depto») pasa de 42 a 44 px. Era el único de 42 en el mapa. Las tarjetas del mapa no se descuadran (punto 1).
- Siguen por debajo de 44, sin tocar, porque no eran de 42 y no estaban en el pedido: Filtros y Entrar (36), el pliegue «Desplegar»
  (40), Compartir y Guardar de cada tarjeta (32), el avatar de la cuenta (32), los botones del aviso de cookies (40) y «Ver el mapa»
  del enlace compartido (un enlace de texto, 20). En el inicio, «Nuevo análisis» y «Compartir» miden 40. Si se quieren a 44, es un
  cambio aparte.

## Pruebas en rojo
| Mutación | Qué rompe | Sale rojo en |
|---|---|---|
| D1 | el rótulo vuelve a `nowrap` | VOCABULARIO §12 |
| D2 | el botón del mapa vuelve al degradado | PUERTA-B-DASHBOARD |
| D3 | TC-01 vuelve a «te alcanzan» | banco (2 fallas) |
| D4 | `.ex-cta` vuelve a 42 px | VOCABULARIO §12 |

## Revisión visual
- Informes: 2 páginas × 6 medidas × 2 letras.
- /explorar (pin con y sin sesión, mapa con y sin sesión, enlace compartido) y el inicio con sesión, en las seis medidas.
- Sin scroll horizontal, sin rojo fuera de las ofertas, el principal a la vista.
- Errores de consola, todos conocidos:
  - `RefererNotAllowedMapError`: la llave de Google restringida en local.
  - Un 400 de `/api/explorar/flujo-plazo` con la cuenta de qa-puertac, cuyo perfil tiene plazo 20. El arreglo (`28cae290`) está en la rama de la regla y llega con ella; solo lo ven las cuentas de asesoría, en la consola.
- Lo que no se reproduce en el navegador del agente: el teclado real del celular.

## Las 36 mediciones de /explorar y el inicio
Pin con sesión, pin sin sesión, enlace compartido, mapa con sesión, mapa sin sesión e inicio con sesión, cada uno en las seis
medidas:
- sin scroll horizontal y sin botones rojos;
- ninguna cifra cortada;
- «Ver este depto» siempre a 44 px o más;
- el principal a la vista sin bajar. La única excepción es el mapa con sesión en celular sin tarjeta abierta, que no tiene botón principal.

En computador, cada tarjeta mide 55 px, o 70 px cuando lleva la línea del plazo, igual que antes del cambio.
