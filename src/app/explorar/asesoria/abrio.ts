// EL DEPTO ABIERTO, A LA CONVERSACIÓN (revisión del preview, 04-dic-2026, punto 3). Cuando la persona abre un depto —desde el mapa o desde
// sus 3, con el análisis ya cobrado—, la pantalla lo anota aquí y la conversación se entera: Franco lo dice en una línea y ofrece «Quiero
// avanzar con este». Va por sessionStorage y no solo por estado de React porque abrir lleva al informe: si la página se va antes de que la
// conversación conteste, el aviso sigue anotado y sale al volver al mapa. Se borra recién cuando la respuesta quedó guardada (copiar
// primero, borrar después). Sin conversación empezada no se anota nada: no hay a quién avisarle.
/** La conversación guardada en la pestaña (conversacion.tsx la usa desde aquí: este módulo no carga la conversación en el mapa). */
export const CLAVE_CONVERSACION = "franco_conversacion";

/** LO QUE FRANCO RECUERDA DE LA PERSONA EN ESTA PESTAÑA (Franco te lleva y te trae, 08-dic-2026): el estado más reciente, venga del mapa
 *  o de un depto (cada lugar guarda su hilo aparte: conversacion.tsx › claveAlmacen). Lo leen la firma, el «abrio» y el lugar que se abre. */
export const CLAVE_ESTADO_FRANCO = "franco_estado";
export function leerEstadoFranco<E = unknown>(s: Pick<Storage, "getItem"> | null): { estado: E | null; at: number } | null {
  if (!s) return null;
  try {
    const x = JSON.parse(s.getItem(CLAVE_ESTADO_FRANCO) ?? "null") as { estado?: E; at?: unknown } | null;
    if (x?.estado) return { estado: x.estado, at: typeof x.at === "number" ? x.at : 0 };
    // Las pestañas de antes de este cambio: la conversación del mapa.
    const g = JSON.parse(s.getItem(CLAVE_CONVERSACION) ?? "null") as { estado?: E; at?: unknown } | null;
    return g?.estado ? { estado: g.estado, at: typeof g.at === "number" ? g.at : 0 } : null;
  } catch {
    return null;
  }
}

export const CLAVE_ABRIO = "franco_abrio";
type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;

/** Anota el depto abierto, solo si hay una conversación empezada en esta pestaña. */
export function anotarAbrio(s: Almacen, id: string): boolean {
  if (!s || !id) return false;
  try {
    if (!leerEstadoFranco(s)?.estado) return false;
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

// LA FIRMA, A LA CONVERSACIÓN (las dos puertas, 04-dic-2026): firmó desde la hoja de «Invertir con Franco» y los detalles del depto se
// abren (llevan al informe). Igual que el depto abierto: se anota aquí, la conversación manda el evento «firma» y se borra con la respuesta
// guardada. Mientras haya una firma anotada, el «abrio» de ese mismo depto espera (Franco dice primero lo de Mis deptos).
export const CLAVE_FIRMO = "franco_firmo";
export type SumadoAnotado = "si" | "ya" | "fuera" | "maximo" | "otro";
export function anotarFirmo(s: Almacen, id: string, sumado: SumadoAnotado): boolean {
  if (!s || !id) return false;
  try {
    if (!leerEstadoFranco(s)?.estado) return false;
    s.setItem(CLAVE_FIRMO, JSON.stringify({ id, sumado, t: Date.now() }));
    return true;
  } catch {
    return false;
  }
}
export function leerFirmo(s: Almacen): { id: string; sumado: SumadoAnotado } | null {
  if (!s) return null;
  try {
    const a = JSON.parse(s.getItem(CLAVE_FIRMO) ?? "null") as { id?: unknown; sumado?: unknown } | null;
    const ok = ["si", "ya", "fuera", "maximo", "otro"].includes(a?.sumado as string);
    return typeof a?.id === "string" && a.id ? { id: a.id, sumado: ok ? (a!.sumado as SumadoAnotado) : "otro" } : null;
  } catch {
    return null;
  }
}
export function borrarFirmo(s: Almacen, id: string): void {
  if (!s) return;
  try { if (leerFirmo(s)?.id === id) s.removeItem(CLAVE_FIRMO); } catch { /* sin almacenamiento */ }
}
