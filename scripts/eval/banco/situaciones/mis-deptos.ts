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
];
