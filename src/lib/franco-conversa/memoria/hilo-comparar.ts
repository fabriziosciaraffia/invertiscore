// ─────────────────────────────────────────────────────────────────────────────
// LA COMPARACIÓN DEL MAPA EN EL HILO DE LA CONVERSACIÓN (el recorrido de la página, cuarta prueba de Fabrizio, 09-dic-2026, puntos 3 y 6).
// Puro: lo usa la pantalla (asesoria/conversacion.tsx) y lo prueba FRANCO-BASE §31.
//  · Un solo bloque por comparación: abrirla y volver no agrega nada; si se suma o se quita un depto, el bloque nuevo reemplaza al viejo
//    y queda al final del hilo.
//  · La comparación hecha antes de que la conversación estuviera lista queda pendiente en la pestaña hasta mandarla.
// ─────────────────────────────────────────────────────────────────────────────
import type { MensajeHilo } from "./pantalla";

/** Lo que la pantalla manda de la comparación abierta: SOLO los ids y las condiciones (las cifras las recalcula el servidor). */
export interface ComparandoChat { ids: string[]; pie: number; plazo: number; negociar: number; str: boolean; tasa?: number | null }
const mismoConjunto = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
const claveZonas = (zs: ReadonlyArray<{ tipo: string; nombre: string }>) => zs.map((z) => `${z.tipo}~${z.nombre}`).sort().join("|");
/** ¿Estos deptos ya tienen su bloque en el hilo? (abrir la comparación y volver no agrega nada). */
export function bloqueCmpEnHilo(hilo: readonly MensajeHilo[], ids: readonly string[]): boolean {
  return hilo.some((x) => x.quien === "franco" && x.m.tipo === "comparacion_mapa" && mismoConjunto(x.m.ids, ids));
}
/** Un solo bloque por comparación: el nuevo reemplaza a los anteriores que comparten algún depto (sumar o quitar uno), y queda al final. */
export function sinBloquesViejos(hilo: readonly MensajeHilo[], nuevos: readonly MensajeHilo[]): MensajeHilo[] {
  const ids = nuevos.flatMap((x) => (x.quien === "franco" && x.m.tipo === "comparacion_mapa" ? x.m.ids : []));
  // Las dos comunas (tanda 8): el bloque nuevo de las mismas dos zonas reemplaza al de antes.
  const zonas = nuevos.flatMap((x) => (x.quien === "franco" && x.m.tipo === "comparacion_mapa" && x.m.zonas?.length ? [claveZonas(x.m.zonas)] : []));
  if (!ids.length && !zonas.length) return [...hilo];
  return hilo.filter((x) => !(x.quien === "franco" && x.m.tipo === "comparacion_mapa" && (x.m.ids.some((i) => ids.includes(i)) || (x.m.zonas?.length && zonas.includes(claveZonas(x.m.zonas))))));
}
/** La comparación hecha antes de que la conversación estuviera lista: queda en la pestaña hasta mandarla. */
export const CLAVE_CMP_PENDIENTE = "franco_cmp_pendiente";
export function guardarCmpPendiente(st: Storage | null, c: ComparandoChat): void { try { st?.setItem(CLAVE_CMP_PENDIENTE, JSON.stringify(c)); } catch { /* sin almacenamiento */ } }
export function borrarCmpPendiente(st: Storage | null): void { try { st?.removeItem(CLAVE_CMP_PENDIENTE); } catch { /* nada */ } }
export function leerCmpPendiente(st: Storage | null): ComparandoChat | null {
  try {
    const x = JSON.parse(st?.getItem(CLAVE_CMP_PENDIENTE) ?? "null") as ComparandoChat | null;
    return x && Array.isArray(x.ids) && x.ids.length >= 2 && x.ids.every((i) => typeof i === "string") && typeof x.pie === "number" && typeof x.plazo === "number" ? x : null;
  } catch { return null; }
}
