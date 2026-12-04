// EL DEPTO ABIERTO, A LA CONVERSACIÓN (revisión del preview, 04-dic-2026, punto 3). Cuando la persona abre un depto —desde el mapa o desde
// sus 3, con el análisis ya cobrado—, la pantalla lo anota aquí y la conversación se entera: Franco lo dice en una línea y ofrece «Quiero
// avanzar con este». Va por sessionStorage y no solo por estado de React porque abrir lleva al informe: si la página se va antes de que la
// conversación conteste, el aviso sigue anotado y sale al volver al mapa. Se borra recién cuando la respuesta quedó guardada (copiar
// primero, borrar después). Sin conversación empezada no se anota nada: no hay a quién avisarle.
/** La conversación guardada en la pestaña (conversacion.tsx la usa desde aquí: este módulo no carga la conversación en el mapa). */
export const CLAVE_CONVERSACION = "franco_conversacion";

export const CLAVE_ABRIO = "franco_abrio";
type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;

/** Anota el depto abierto, solo si hay una conversación empezada en esta pestaña. */
export function anotarAbrio(s: Almacen, id: string): boolean {
  if (!s || !id) return false;
  try {
    const g = JSON.parse(s.getItem(CLAVE_CONVERSACION) ?? "null") as { estado?: unknown } | null;
    if (!g?.estado) return false;
    s.setItem(CLAVE_ABRIO, JSON.stringify({ id, t: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function leerAbrio(s: Almacen): string | null {
  if (!s) return null;
  try {
    const a = JSON.parse(s.getItem(CLAVE_ABRIO) ?? "null") as { id?: unknown } | null;
    return typeof a?.id === "string" && a.id ? a.id : null;
  } catch {
    return null;
  }
}

/** Borra el aviso si sigue siendo el de ese depto (si mientras tanto abrió otro, ese queda para el próximo turno). */
export function borrarAbrio(s: Almacen, id: string): void {
  if (!s) return;
  try { if (leerAbrio(s) === id) s.removeItem(CLAVE_ABRIO); } catch { /* sin almacenamiento */ }
}
