// ─────────────────────────────────────────────────────────────────────────────
// LAS CIFRAS DE LA COMPARACIÓN, EN EL SERVIDOR (el recorrido de la página, tercera prueba, 09-dic-2026; punto B). La pantalla manda SOLO
// los ids de lo que compara y las condiciones del mapa (el pie, el plazo, si la capa «Si negocias» está prendida y si es renta corta); las
// cifras salen de la noche (`avisos_evaluados`), el lugar de la misma función que usa la tarjeta (lugar-servidor.ts) y el plazo del perfil
// de inv_perfiles, nunca del navegador. Solo lee.
// Lo que no cubre (dicho en el reporte): renta corta (sus cifras no están en `avisos_evaluados`) y un pie distinto de 20 % (la noche lo
// evalúa con 20 %; con otro pie, la fila «Al mes» queda en «—»). En esos casos la conversación no guarda la tabla, pero responde con lo
// que sabe (el precio y lo que rinde no dependen del pie).
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { capRatePct } from "@/lib/explorar/explorar";
import { nombresComparar, type DeptoCmpMapa } from "@/lib/explorar/comparar-mapa";
import { lugaresDeAvisos } from "@/lib/explorar/lugar-servidor";
import { COLUMNA_FLUJO_PLAZO, plazoDelPerfil } from "@/lib/explorar/flujo-plazo-servidor";
import { PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import { reportarFalloQuery } from "@/lib/observabilidad";

/** Lo que manda la pantalla de la comparación a la vista. */
/** `negociar`: el descuento máximo de la capa «Si negocias» (5 o 10 %; la de entrada es 10). */
export interface PantallaCmp { ids: string[]; pie: number; plazo: number; negociar: number; str: boolean }

const ID = /^[0-9a-f-]{36}$/i;
/** El contexto de la pantalla, validado: dos o tres ids distintos y las condiciones con valores creíbles. null si no hay comparación. */
export function pantallaCmpValida(x: unknown): PantallaCmp | null {
  const o = x && typeof x === "object" ? ((x as Record<string, unknown>).comparando as Record<string, unknown> | null | undefined) : null;
  if (!o || typeof o !== "object" || !Array.isArray(o.ids)) return null;
  const ids = Array.from(new Set(o.ids.filter((i): i is string => typeof i === "string" && ID.test(i)))).slice(0, 3);
  if (ids.length < 2) return null;
  const pie = typeof o.pie === "number" && o.pie >= 0 && o.pie <= 100 ? o.pie : 20;
  const plazo = typeof o.plazo === "number" && [15, 20, 25, 30].includes(o.plazo) ? o.plazo : PLAZO_POR_DEFECTO;
  const negociar = typeof o.negociar === "number" && [5, 10].includes(o.negociar) ? o.negociar : 10;
  return { ids, pie, plazo, negociar, str: o.str === true };
}

/** Las columnas de la comparación con las cifras de la noche, en el orden de la pantalla. null en renta corta o si falta algún depto. */
export async function columnasDelServidor(admin: SupabaseClient, p: PantallaCmp, o: { uf: number; userId: string | null }): Promise<{ cols: DeptoCmpMapa[]; plazo: number } | null> {
  if (p.str) return null;
  // El plazo de la tarjeta: el del perfil si el mapa está en su plazo por defecto y el perfil tiene uno más corto (explorar-cliente).
  const delPerfil = p.plazo === PLAZO_POR_DEFECTO && o.userId ? await plazoDelPerfil(admin, o.userId).catch(() => null) : null;
  const plazo = delPerfil != null && delPerfil < PLAZO_POR_DEFECTO ? delPerfil : p.plazo;
  const suf = plazo === 30 ? "" : `_${plazo}`;
  const colFlujo = COLUMNA_FLUJO_PLAZO[plazo];
  const [{ data: ae, error: e1 }, { data: sp, error: e2 }, lugares] = await Promise.all([
    admin.from("avisos_evaluados").select(`aviso_id, precio_uf, arriendo, veredicto_20${suf}, score_20${suf}, ${colFlujo}, negociar_20`).in("aviso_id", p.ids),
    admin.from("scraped_properties").select("id, comuna, dormitorios").in("id", p.ids).order("id").limit(3),
    lugaresDeAvisos(admin, p.ids).catch(() => ({} as Record<string, string | null>)),
  ]);
  reportarFalloQuery(e1, { ruta: "lib/franco-conversa/comparar-mapa", operacion: "evaluados", userId: o.userId });
  reportarFalloQuery(e2, { ruta: "lib/franco-conversa/comparar-mapa", operacion: "avisos", userId: o.userId });
  const ev = new Map(((ae ?? []) as unknown as Array<Record<string, unknown>>).map((r) => [String(r.aviso_id), r]));
  const av = new Map(((sp ?? []) as Array<Record<string, unknown>>).map((r) => [String(r.id), r]));
  if (!p.ids.every((id) => ev.has(id) && av.has(id))) return null;
  const num = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const nombres = nombresComparar(p.ids.map((id) => ({ avisoId: id, lugar: lugares[id] ?? null, comuna: String(av.get(id)!.comuna ?? ""), precioUF: Math.round(Number(ev.get(id)!.precio_uf)) })));
  const cols = p.ids.map((id): DeptoCmpMapa => {
    const e = ev.get(id)!;
    const precioUF = Math.round(Number(e.precio_uf));
    const monto = num((e.arriendo as { monto?: unknown } | null)?.monto);
    const arriendo = monto != null && monto > 0 ? monto : null;
    const neg = (e.negociar_20 as { p?: unknown; d?: unknown } | null) ?? null;
    const comprar = e[`veredicto_20${suf}`] === "COMPRAR";
    // La clase de la capa del mapa (capa-negociar.ts › claseDePin): Comprar; el que llega a Comprar con un descuento dentro del tope de
    // «Si negocias» es Ajustar (desde el precio negociado); los demás, No conviene.
    const ajustar = !comprar && num(neg?.p) != null && num(neg?.d) != null && num(neg?.d)! <= p.negociar;
    return {
      avisoId: id, nombre: nombres[id], dormitorios: num(av.get(id)!.dormitorios), precioUF, arriendo, rindePct: capRatePct(arriendo, precioUF, o.uf),
      flujo: p.pie === 20 ? num(e[colFlujo]) : null, clase: comprar ? "comprar" : ajustar ? "ajustar" : "no", score: num(e[`score_20${suf}`]),
      ...(ajustar ? { convieneDesdeUF: Math.round(Number(neg!.p)) } : {}),
    };
  });
  return { cols, plazo };
}
