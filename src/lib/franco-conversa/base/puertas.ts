// ─────────────────────────────────────────────────────────────────────────────
// LAS DOS PUERTAS DE UN DEPTO (04-dic-2026, decisión de Fabrizio; lámina 07c-dos-puertas). Después de recomendar o explicar un depto,
// Franco ofrece las dos: «Ver este depto» (1 crédito; el primero es gratis) e «Invertir con Franco» (sin costo: firmas la orden). Ninguna
// se empuja ni se favorece. «Invertir con Franco» es el único nombre de la puerta 2 en todas partes: reemplaza a «Quiero avanzar con
// este», «Sumar a mis opciones de inversión» y sus variantes. Lo fija el tier FRANCO-BASE §10.
// ─────────────────────────────────────────────────────────────────────────────

export const INVERTIR_CON_FRANCO = "Invertir con Franco";
export const VER_ESTE_DEPTO = "Ver este depto";
export const NOTA_INVERTIR = "Sin costo · firmas la orden";

/** La nota bajo «Ver este depto»: lo que cuesta abrirlo, con lo que le queda. */
export function notaVer(p: { cuenta: boolean; creditos: number | null | undefined }): string {
  if (!p.cuenta) return "1 crédito · el primero es gratis";
  const n = p.creditos;
  if (typeof n !== "number" || !Number.isFinite(n)) return "1 crédito";
  if (n <= 0) return "1 crédito · se compra al abrir";
  return `1 crédito · te ${n === 1 ? "queda 1" : `quedan ${Math.round(n).toLocaleString("es-CL")}`}`;
}
