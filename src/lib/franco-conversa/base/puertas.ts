// ─────────────────────────────────────────────────────────────────────────────
// LAS DOS PUERTAS DE UN DEPTO (04-dic-2026, decisión de Fabrizio; lámina 07c-dos-puertas). Después de recomendar o explicar un depto,
// Franco ofrece las dos: «Ver este depto» (1 crédito; el primero es gratis) e «Invertir con Franco» (sin costo: firmas la orden). Ninguna
// se empuja ni se favorece. «Invertir con Franco» es el único nombre de la puerta 2 en todas partes: reemplaza a «Quiero avanzar con
// este», «Sumar a mis opciones de inversión» y sus variantes. Lo fija el tier FRANCO-BASE §10.
// ─────────────────────────────────────────────────────────────────────────────

export const INVERTIR_CON_FRANCO = "Invertir con Franco";
export const VER_ESTE_DEPTO = "Ver este depto";
export const NOTA_INVERTIR = "Sin costo · firmas la orden";
/** YA FIRMADO (06-dic-2026, Fabrizio): si el depto ya tiene la orden firmada, la puerta 2 no se ofrece de nuevo; en su lugar, este enlace
 *  al depto en Mis deptos. En el informe, en la tarjeta del mapa y en la de la conversación. */
export const YA_EN_MIS_DEPTOS = "Ya está en Mis deptos";

/** LAS DOS PUERTAS, UNA VEZ (06-dic-2026, encargo de Fabrizio, punto 2): si la tarjeta del depto está a la vista con sus botones, no se
 *  repiten bajo el mensaje. `conPuertas`: los deptos cuya tarjeta trae las dos; `conVer`: los que traen solo «Ver este depto». Lo fija el
 *  tier FRANCO-BASE (§23). */
export function sinPuertasRepetidas<T extends { id: string }>(ops: readonly T[], t: { conPuertas: readonly string[]; conVer: readonly string[] }): T[] {
  return ops.filter((o) => {
    const m = /^(ver|avanzar):(.+)$/.exec(o.id);
    if (!m) return true;
    if (t.conPuertas.includes(m[2])) return false;
    return !(m[1] === "ver" && t.conVer.includes(m[2]));
  });
}

/** La nota bajo «Ver este depto»: lo que cuesta abrirlo, con lo que le queda. */
export function notaVer(p: { cuenta: boolean; creditos: number | null | undefined }): string {
  if (!p.cuenta) return "1 crédito · el primero es gratis";
  const n = p.creditos;
  if (typeof n !== "number" || !Number.isFinite(n)) return "1 crédito";
  if (n <= 0) return "1 crédito · lo compras al verlo";
  return `1 crédito · te ${n === 1 ? "queda 1" : `quedan ${Math.round(n).toLocaleString("es-CL")}`}`;
}
