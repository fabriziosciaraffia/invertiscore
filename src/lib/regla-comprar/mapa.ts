// ─────────────────────────────────────────────────────────────────────────────
// EL MAPA CON LA REGLA EN UNA COMBINACIÓN CALCULADA (tanda 3, 13-dic-2026; lugar 1 de docs/motor/regla-comprar-diseno.md). Puro.
// Con la regla, el veredicto de un usado es su NIVEL (no depende del pie, del plazo ni de la tasa): en una combinación que el mapa calcula
// en el momento (otro pie, otro plazo, otra tasa) la clase de cada usado sale de la noche con la regla y lo calculado aporta solo lo que
// sí depende de la combinación —lo que se pone al mes—. Un aviso que la noche con la regla no trae (un nuevo, o uno fuera de la ventana)
// queda como lo calculó la combinación: los nuevos siguen con el veredicto de hoy (pregunta 1 del diseño). La usa
// portal-servidor.ts › universoYCapaCalculados (`clasesRegla`).
// ─────────────────────────────────────────────────────────────────────────────
import type { PinMapa } from "@/lib/explorar/portal";
import type { PinNegociado } from "@/lib/explorar/capa-negociar";

export type ClaseRegla = { clase: "comprar" } | { clase: "ajustar"; d: number; p: number | null } | { clase: "no" };
export interface TresClases { pines: PinMapa[]; negociados: PinNegociado[]; noConviene: PinMapa[] }

/** La clase de cada aviso en la noche con la regla (explorar_mapa_todos con `regla: true`). */
export function clasesDeLaRegla(noche: TresClases): Map<string, ClaseRegla> {
  const m = new Map<string, ClaseRegla>();
  for (const p of noche.noConviene) m.set(p.avisoId, { clase: "no" });
  for (const p of noche.negociados) m.set(p.avisoId, { clase: "ajustar", d: p.neg.d, p: p.neg.p });
  for (const p of noche.pines) m.set(p.avisoId, { clase: "comprar" });
  return m;
}
