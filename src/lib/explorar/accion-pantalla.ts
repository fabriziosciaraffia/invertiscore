// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO ANUNCIA, LA PANTALLA LO HACE (el identificador, 11-dic-2026, puntos 1 y 2). «compara el F-70397 con el F-74054» con el
// mapa en un solo depto: Franco dijo «Te los comparo.» y la pantalla quedó con «Toca el primer depto que quieres comparar», porque solo
// comparaba los deptos que tenía cargados. Este módulo es lo que hace la pantalla con la orden de Franco (explorar-cliente ›
// compararDesdeFranco lo usa), y el banco lo usa para juzgar si lo anunciado se puede cumplir (accionIncumplida).
// Puro: sin React ni red.
// ─────────────────────────────────────────────────────────────────────────────

/** Lo que hace la pantalla con «comparar» de Franco.
 *  · abrir: la comparación de esos ids (todos cargados);
 *  · cargar: faltan pines; se piden al servidor (/api/explorar/pines) y se abre con ellos;
 *  · sumar: la comparación abierta vuelve al mapa a esperar otro (la franja pide tocarlo);
 *  · elegir: sin ids, el mapa espera el primero. */
export type PlanCmpPantalla =
  | { tipo: "abrir"; ids: string[] }
  | { tipo: "cargar"; ids: string[]; faltan: string[] }
  | { tipo: "sumar"; ids: string[] }
  | { tipo: "elegir" };

export function planCompararDesdeFranco(ids: readonly string[], o: { agregar: boolean; tiene: (id: string) => boolean; max: number }): PlanCmpPantalla {
  // Antes se quedaba con los que tenía cargados y, con menos de dos, pedía tocar el primero: el «Te los comparo.» sin tabla.
  const todos = Array.from(new Set(ids)).slice(0, o.max);
  const faltan = todos.filter((id) => !o.tiene(id));
  if (o.agregar && todos.length >= 1 && todos.length < o.max) return faltan.length ? { tipo: "cargar", ids: todos, faltan } : { tipo: "sumar", ids: todos };
  if (todos.length >= 2) return faltan.length ? { tipo: "cargar", ids: todos, faltan } : { tipo: "abrir", ids: todos };
  return { tipo: "elegir" };
}

/** Lo que dice Franco cuando anuncia algo que la pantalla tiene que hacer. */
const ANUNCIA_COMPARAR = /\bte los comparo\b/i;
const ANUNCIA_SUMAR = /\bsumo (el|al) F-\d/i;
const ANUNCIA_MOSTRAR = /\bte (lo|los) muestro en el mapa\b/i;

interface Accion { tipo: string; ids?: string[]; agregar?: boolean }

/** ¿Lo que Franco dijo en este turno lo puede cumplir la pantalla? `tiene`: los pines que la pantalla tiene cargados; `cargable`: los que el
 *  servidor le puede dar (pinesDelServidor). Devuelve los incumplimientos (vacío: cumple). */
export function accionIncumplida(texto: string, acciones: readonly Accion[], o: { tiene: (id: string) => boolean; cargable: (id: string) => boolean; max: number }): string[] {
  const out: string[] = [];
  const cmp = acciones.find((a) => a.tipo === "comparar");
  const conPines = (ids: readonly string[]) => ids.every((id) => o.tiene(id) || o.cargable(id));
  if (ANUNCIA_COMPARAR.test(texto) || ANUNCIA_SUMAR.test(texto)) {
    if (!cmp || (cmp.ids ?? []).length < (ANUNCIA_SUMAR.test(texto) ? 1 : 2)) out.push("anuncia comparar y no manda la orden con los deptos");
    else {
      const plan = planCompararDesdeFranco(cmp.ids ?? [], { agregar: cmp.agregar === true, tiene: (id) => o.tiene(id), max: o.max });
      if (plan.tipo === "elegir") out.push("anuncia comparar y la pantalla queda pidiendo tocar el primer depto");
      else if (plan.tipo === "sumar" && ANUNCIA_SUMAR.test(texto)) out.push("anuncia que lo suma y la pantalla queda esperando otro depto");
      else if (plan.tipo === "cargar" && !conPines(plan.faltan)) out.push("anuncia comparar con un depto que no se puede cargar");
    }
  }
  if (ANUNCIA_MOSTRAR.test(texto)) {
    const m = acciones.find((a) => a.tipo === "mostrar");
    if (!m || !(m.ids ?? []).length) out.push("anuncia mostrar en el mapa y no manda qué");
    else if (!conPines(m.ids ?? [])) out.push("anuncia mostrar en el mapa un depto que no se puede cargar");
  }
  return out;
}
