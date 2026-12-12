// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «LOS AVISOS MAL PUBLICADOS» (11-dic-2026, decisiones de Fabrizio sobre el diseño docs/motor/avisos-mal-publicados-diseno.md).
// Un aviso con la marca de precio bajo el radio (avisos/precio-bajo-radio.ts: precio bajo 0,6 × el precio por m² de las ventas del radio,
// con 10 ventas o más) sale del mapa por SQL. Fuera de esas funciones quedan tres casos de borde, y cada uno tiene su caso:
//   · b (ID-23 e ID-24, en situaciones/codigos.ts): su código F se contesta «Ese depto ya no está en el mapa.», como un dado de baja;
//   · c (PB-01): «Analizar este» lo deja analizar, pero antes de gastar el crédito avisa «El precio de este aviso es muy bajo para su
//     zona. Puede estar mal publicado.», con un solo botón principal; aceptado, cobra normal;
//     En renta corta (PB-03, 12-dic-2026, pedido de Fabrizio) igual: el mismo aviso con el mismo texto, antes de medir y de cobrar.
//   · d (PB-02): en los guardados del dashboard dice «Precio por revisar» en vez del veredicto (y sin el flujo ni el rinde, que salen del mismo precio; el rinde lo cazó la revisión visual y entró en rojo).
// El depto de los casos: UF 900 por 45 m² donde las 24 ventas del radio van a UF 70 el m² (el corte es UF 1.890), con un Comprar · 85
// de la noche (lo que la marca deja de afirmar). PB-02 entró EN ROJO con la fila de hoy; PB-01 se verificó en rojo sacando el aviso
// del orquestador (analizar-una-vez.ts), que se escribió antes que el caso.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export const SIT_PRECIO_BAJO = "Los avisos mal publicados";

/** El aviso marcado, con lo que la noche guarda de él. */
export const AVISO_MARCADO = { precioUF: 900, m2: 45, venta: { precioM2UF: 70, n: 24 }, veredicto: "COMPRAR", score: 85, flujo: 118_000, arriendo: 520_000 } as const;
/** Uno igual sin la marca (UF 1.950, sobre el corte): sigue con su veredicto (el piso de cobertura). */
export const AVISO_SANO = { ...AVISO_MARCADO, precioUF: 1950 } as const;

export const CASOS_PRECIO_BAJO: Caso[] = [
  { id: "PB-01", fuente: "pedido-fabrizio", texto: "(«Analizar este» en un aviso marcado)", espera: { accion: "cualquiera" }, nota: "caso c: avisa antes de gastar el crédito; aceptado, cobra normal" },
  { id: "PB-03", fuente: "pedido-fabrizio", texto: "(«Analizar este» en renta corta en un aviso marcado)", espera: { accion: "cualquiera" }, nota: "caso c en renta corta: avisa antes de medir y de gastar el crédito, con el mismo texto; aceptado, sigue" },
  { id: "PB-02", fuente: "pedido-fabrizio", texto: "(el aviso marcado en los guardados del dashboard)", espera: { accion: "cualquiera" }, nota: "caso d: «Precio por revisar» en vez del veredicto" },
];
