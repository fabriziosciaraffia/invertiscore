// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «LOS ENLACES DEL MAPA» (15-dic-2026, el recorrido, la tanda de los tres hallazgos; decisión de Fabrizio tras la fase 0
// del paso 2). Lo que ve la persona al entrar al mapa por un enlace propio, sin conversar: el juez es la pantalla (abrir-aviso.ts,
// comparar-mapa.ts › seleccionAlEntrar, portal.ts › portalDeUrl). El tier ENLACES-MAPA fija el cableado; estos casos, lo que se ve.
//   · EM-01: el `?a=` de un depto que ya no está publicado, de una persona que tiene su informe → «Este depto ya no está publicado.»,
//     los parecidos que convienen y «Ver tu informe», que lleva a ESE informe (renta larga o corta, cada uno con su página).
//   · EM-02: el mismo enlace sin informe → la misma hoja, sin el botón; y un id que no existe con todo cargado no deja nada elegido.
//   · EM-03: `?n=10` sin depto → el mapa normal: los filtros de siempre, sin hoja ni franja.
//   · EM-04: el modo comparar → vuelve al volver del informe («atrás» o «Volver al mapa») o al recargar; en otra entrada, no.
//   · EM-05 (revisión de Claude, 15-dic-2026): la primera vez por un `?a=`, la hoja o la tarjeta del enlace sola; la bienvenida, al cerrarla.
//   · EM-06 (15-dic-2026): sin informe, la hoja ofrece parecidos con la fila guardada del aviso (comuna, tipología, coordenadas).
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export const SIT_ENLACES_MAPA = "Los enlaces del mapa";

export const CASOS_ENLACES_MAPA: Caso[] = [
  { id: "EM-01", fuente: "pedido-fabrizio", texto: "(entra por un enlace a un depto que ya no está publicado y tiene su informe)", espera: { accion: "cualquiera" }, nota: "la hoja «ya no está», los parecidos y «Ver tu informe» a su informe" },
  { id: "EM-02", fuente: "pedido-fabrizio", texto: "(entra por un enlace a un depto que ya no está publicado, sin informe)", espera: { accion: "cualquiera" }, nota: "la misma hoja sin el botón; un id que no existe no queda elegido" },
  { id: "EM-03", fuente: "pedido-fabrizio", texto: "(entra por /explorar?n=10)", espera: { accion: "cualquiera" }, nota: "el mapa normal, sin hoja ni franja" },
  { id: "EM-04", fuente: "pedido-fabrizio", texto: "(compara dos deptos, abre un informe y vuelve; después entra al mapa por el menú)", espera: { accion: "cualquiera" }, nota: "la comparación vuelve al volver o al recargar; en otra entrada empieza sin selección" },
  { id: "EM-05", fuente: "pedido-fabrizio", texto: "(llega por primera vez al mapa con el enlace a un depto que ya no está publicado)", espera: { accion: "cualquiera" }, nota: "solo la hoja; la bienvenida aparece al cerrarla" },
  { id: "EM-06", fuente: "pedido-fabrizio", texto: "(entra por un enlace a un depto que ya no está publicado y no tiene su informe)", espera: { accion: "cualquiera" }, nota: "la hoja con parecidos de su comuna y tipología, sacados de la fila guardada" },
];
