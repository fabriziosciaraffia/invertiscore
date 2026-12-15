// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «MIS DEPTOS» (15-dic-2026; láminas 21 y 21a, la puerta propia que aprobó Fabrizio). Lo que ve la persona en su lista, sin
// conversar: el juez es la pantalla (lib/mis-deptos/mis-deptos.ts, la misma función que dibuja /mis-deptos). El tier MIS-DEPTOS fija el
// cableado; estos casos, lo que se ve.
//   · MD-01: solo informes → «Los que tienen informe.», cada fila «Con informe» con su veredicto, sin barra de pasos, y lleva a su informe.
//   · MD-02: un depto con orden y su informe → UNA fila, la de la orden: el chip de su estado, «Paso N de 6 · título», y lleva al depto.
//   · MD-03: el botón → «Comparar estos 2» con dos marcados; sin marcados, el paso que le toca a la persona; si lo lleva Franco, ninguno.
//   · MD-04: un aviso que salió del mapa → la fila desde el informe, «Ya no está publicado», sin foto.
//   · MD-05: informes de las dos modalidades → las pestañas «Renta larga» y «Renta corta»; con una sola, sin pestañas.
//   · MD-06: quién entra → con el interruptor en «lista», solo los correos de la lista y con algo que mostrar; apagado, nadie.
// LA COMPARACIÓN DENTRO DE MIS DEPTOS (lámina 15a, 15-dic-2026): el juez es lib/mis-deptos/comparar-mis.ts, lo mismo que dibuja la vista.
//   · MD-07: dos → la frase de quién gana del mapa, sin puntaje; cifras del informe; la línea «Todas con pie 20 % a 30 años.».
//   · MD-08: tres → tres columnas, la frase de tres; sin «Precio para ofertar» (ninguno tiene orden).
//   · MD-09: uno que ya salió del mapa → se compara igual desde su informe, con «Ya no está publicado» en su columna.
//   · MD-10: renta corta → solo con renta corta (una de renta larga marcada no entra); la fila dice «Ingreso estimado».
//   · MD-11: uno con orden y otro sin orden → «Precio para ofertar»: el precio de la orden y «En el informe»; la columna con orden dice
//     lo de su informe, no lo de la orden.
//   Revisión de Fabrizio (15-dic-2026): MD-07 a miles como el mapa («+$5.000», «$20.000 de diferencia»); MD-09 con «Precio del informe».
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export const SIT_MIS_DEPTOS = "Mis deptos";

export const CASOS_MIS_DEPTOS: Caso[] = [
  { id: "MD-01", fuente: "pedido-fabrizio", texto: "(abre Mis deptos y solo tiene informes)", espera: { accion: "cualquiera" }, nota: "«Con informe» y su veredicto, sin pasos; cada fila a su informe" },
  { id: "MD-02", fuente: "pedido-fabrizio", texto: "(abre Mis deptos con un depto de su orden que también tiene informe)", espera: { accion: "cualquiera" }, nota: "una sola fila, la de la orden, con su paso; lleva a la página del depto" },
  { id: "MD-03", fuente: "pedido-fabrizio", texto: "(marca dos deptos en Mis deptos; después ninguno)", espera: { accion: "cualquiera" }, nota: "«Comparar estos 2»; sin marcados, el paso que le toca; si lo lleva Franco, sin botón" },
  { id: "MD-04", fuente: "pedido-fabrizio", texto: "(tiene el informe de un depto que ya salió del mapa)", espera: { accion: "cualquiera" }, nota: "la fila desde el informe, «Ya no está publicado», sin foto" },
  { id: "MD-05", fuente: "pedido-fabrizio", texto: "(tiene informes de renta larga y de renta corta)", espera: { accion: "cualquiera" }, nota: "las dos pestañas; con una sola modalidad, ninguna" },
  { id: "MD-06", fuente: "pedido-fabrizio", texto: "(entra a Mis deptos con el interruptor en «lista»)", espera: { accion: "cualquiera" }, nota: "solo la lista y con algo que mostrar; apagado o sin fila, nadie" },
  { id: "MD-07", fuente: "pedido-fabrizio", texto: "(marca dos deptos en Mis deptos y toca «Comparar estos 2»)", espera: { accion: "cualquiera" }, nota: "la frase del mapa arriba, sin puntaje; cifras del informe con un solo supuesto" },
  { id: "MD-08", fuente: "pedido-fabrizio", texto: "(compara tres deptos en Mis deptos)", espera: { accion: "cualquiera" }, nota: "tres columnas y la frase de tres; sin «Precio para ofertar»" },
  { id: "MD-09", fuente: "pedido-fabrizio", texto: "(compara un depto que ya salió del mapa con otro publicado)", espera: { accion: "cualquiera" }, nota: "se compara desde su informe, con «Ya no está publicado» en su columna" },
  { id: "MD-10", fuente: "pedido-fabrizio", texto: "(compara dos deptos de renta corta)", espera: { accion: "cualquiera" }, nota: "solo renta corta; la fila dice «Ingreso estimado»" },
  { id: "MD-11", fuente: "pedido-fabrizio", texto: "(compara un depto de su orden con uno que solo tiene informe)", espera: { accion: "cualquiera" }, nota: "«Precio para ofertar»: el de la orden y «En el informe»; cifras del informe" },
];
