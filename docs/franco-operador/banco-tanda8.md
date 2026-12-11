# Banco · tanda 8 (11-dic-2026)

Rama `claude/recorrido-p1`. Nada en master. Comparar dos comunas como se dibujó (láminas 18 y 18a, copiadas en `laminas/`), y tres
puntos menores, más el agregado de «Comparar» a secas con una comparación de deptos abierta.

Cada caso entró primero en rojo: con el código de antes, la situación nueva del banco («Comparación de dos zonas abierta») pasaba 1 de 18,
y el chequeo general de los botones viejos hacía caer siete casos más de otras situaciones (PC-07/08, CZ-07/08/09 y LO-07/08). Con el
código de ahora pasan todos. Las lecturas reales quedaron guardadas (`situaciones/zonas-lecturas.ts`, corrida «banco-tanda8») y cada caso
corre con ellas.

## A · Comparar dos comunas

- **En el chat, tres piezas:** «Estas son las dos comunas, lado a lado.» (o «zonas», si una es una estación), la tabla y la conclusión.
- **La tabla es el bloque que ya existía**: el mismo `MensajeFranco` `comparacion_mapa` de la comparación de deptos, dibujado por el mismo
  `TarjetaComparacionMapa` (clases `fs-tarjeta fs-cmp`, la cifra que gana con `data-mejor`, la nota al pie con `fs-cmp-nota`, «Abrir la
  comparación»), guardado en el hilo como el de deptos. El bloque solo sumó el campo `zonas` (los nombres y si es comuna o estación).
  Filas: Convienen · Te alcanzan · Precio típico · Rinde al año. Sin perfil no hay fila «Te alcanzan» ni pie.
- **Lo destacado, como en la lámina 18**: el rinde que gana y el típico más bajo (si la diferencia pasa del 2 %). Los conteos no se
  destacan: más avisos es una comuna más grande, no una mejor.
- **La conclusión** (`comparar-zonas.ts` › `conclusionZonas`): nombra a la que gana en lo que es distinto, un empate no cuenta, divididas
  dice en qué gana cada una, y no elige. «Rinde un poco más La Florida, y en las dos te alcanzan todos los que convienen.» Si la misma
  gana en dos cosas, se nombra una vez: «Rinde más Ñuñoa, y ahí el típico cuesta menos.» Parejas: «Están parejas: rinden y cuestan casi
  lo mismo.»
- **Botones:** «Ver La Florida» y «Ver Macul». La respuesta va sola.
- **El mapa:** el comando `mostrar` lleva `zonas` (las dos) y la conclusión. El mapa dibuja el borde de cada una (el círculo, si es una
  estación) con un chip azul con su nombre, y encuadra las dos juntas. Los deptos van con el lente del perfil: en color los que le
  alcanzan, en gris el resto. El cartel dice «La Florida y Macul · Comparando dos comunas», con una ✕ («Salir de la comparación») que
  vuelve a lo que el mapa mostraba antes.
- **La burbuja sobre el mapa** es la conclusión entera. La lámina 18a dice «Rinde un poco más La Florida. ¿Cuál te muestro?», pero el
  pedido dice «repite la conclusión corta, entera», así que se usó la conclusión.
- **Sobre la comparación abierta**, Franco contesta por código: «¿cuál rinde más?» («Rinde un poco más La Florida: 5,7 % al año, contra
  5,6 % en Macul.»), «¿en cuál me alcanzan más?», «¿y el precio?», «¿cuántos convienen?». Sin perfil, a «¿en cuál me alcanzan más?»
  responde que necesita la renta y el pie.
- **Máximo dos.** Con tres lugares compara los dos primeros y lo dice: «Comparo las dos primeras: La Florida y Macul.» Una estación o dos
  estaciones se comparan igual.
- **Salir:** cualquier pedido que no sea de esta comparación la cierra en el mapa, como el modo comparar deptos. «En Ñuñoa cuánto
  cuestan?» nombra un lugar y va a ese lugar.
- **Reabrir:** «Abrir la comparación» en el bloque vuelve a encuadrar las dos comunas y a poner el cartel, sin sumar mensajes al chat. Un
  bloque nuevo de las mismas dos comunas reemplaza al de antes en el hilo.

## B · Menores

### B1 · La Florida y Macul con el mismo precio típico: coincidencia

Se revisaron los datos reales de la conversación (`franco_turnos`, turnos 205 y 213; tope UF 4.140, afinado, 30 años):

- **La Florida:** convienen 168, le alcanzan los 168. Con 168 (par), la mediana es el promedio de los dos del medio, UF 2.389 y
  UF 2.390, que da 2.389,5 y se redondea a **UF 2.390**. Rinde 5,7 %.
- **Macul:** convienen 91, le alcanzan los 91. El del medio cuesta exactamente **UF 2.390**. Rinde 5,6 %.
- Con tope UF 4.140 les alcanzan todos, así que «el típico de los que te alcanzan» es la mediana de los que convienen
  (`zona.ts` › `medirZona`: `tipicoAlcanzan.precioUF = round(mediana)`). Las dos cifras salen del mismo cálculo y de deptos distintos.

### B2 · Los botones del turno anterior

- **Causa:** cuando una pregunta iba al modelo con botones del turno anterior en pantalla, `decidir` agregaba «retomar_corto» y volvía a
  poner esos botones. Así quedaban «Ver Macul» y «Ver Ñuñoa» después de «¿qué perfil tengo guardado?».
- **Arreglo:** la respuesta va sola (`b.sola`): no retoma los botones de antes y el respaldo no le suma un paso. En la charla de comparar,
  «sigue» ya no arrastra `e.opciones`.
- **Chequeo general en el banco** (`caso.ts`): si una respuesta del modelo, de retomar o de pedir comparar deja los mismos botones que
  había antes, es `boton_viejo`.
- **El agregado:** con una comparación de deptos abierta, «Comparar» a secas responde «Ya estás comparando dos. Toca otro depto en el mapa
  y lo sumo.», sin los botones de antes (caso CZ2-30, con la comparación de deptos abierta después de una de comunas).

### B3 · La duda del depto con el nombre del veredicto, con el modelo real

Tres preguntas que van al modelo («¿el veredicto podría cambiar en un año?», «¿qué opinas del veredicto?», «¿y mi ejecutivo del banco qué
va a decir de este veredicto?»), en un depto que dice Comprar y en uno que dice Ajustar: **0 de 6 respuestas traen el nombre guardado**
(COMPRAR, AJUSTA SUPUESTOS, BUSCAR OTRA). Las que nombran el veredicto usan el de la pantalla: «Hoy el informe dice «comprar», 71 de
100…», «El informe lo deja en «ajustar», 68 de 100…».

## C · El banco

Situación «Comparación de dos zonas abierta» (`situaciones/zonas.ts`), 18 casos en cinco estados: con perfil (tope UF 1.590) o sin él,
sin comparar o con La Florida y Macul lado a lado, y una comparación de deptos abierta sobre la de comunas. Cubre las preguntas sobre la
tabla, comunas divididas y empatadas, con y sin perfil, una estación, tres lugares, salir de la comparación y los botones viejos.

## La corrida pagada (una, autorizada)

`con-gasto.ts --tanda8 --tope 2`, por el contador: **US$ 0,10**.

- **Lector real:** 23 lecturas (cada caso en cada uno de sus estados). Con su lectura pasan todos. **Cuatro cortaron por tiempo**
  (CZ2-01, CZ2-02, CZ2-08 y CZ2-13 sin perfil): ahí la ruta siguió por código y el caso igual pasa, pero esas cuatro no quedan probadas con
  el lector real. No se repitió la corrida porque se autorizó una sola.
- **Una trampa al guardar las lecturas:** guardarlas sin el campo `pregunta` hizo caer CZ2-21 (el código no ve la pregunta y pide la
  renta). Se guardan con `pregunta`, como las devuelve el lector.
- **B3:** arriba.

## Los gates

- FRANCO-BASE: P1, P9, P21, P32 y T7a, y §18 y §25, reescritos con el comportamiento nuevo (la tabla y el mapa en vez del párrafo con
  «¿Cuál te muestro?», y sin «retomar_corto» después de una duda). Siguen siendo 87 guiones.
- COMPARAR-MAPA §7 (nuevo): la conclusión, la tabla, el bloque compartido, el hilo, el cartel con su ✕, el cierre ante otro pedido, las
  zonas que llegan al mapa, el encuadre de las dos y la ✕ de 44 px. Verificado en rojo con 13 mutaciones (nueve en COMPARAR-MAPA y cuatro
  en el BANCO del QUICK).
