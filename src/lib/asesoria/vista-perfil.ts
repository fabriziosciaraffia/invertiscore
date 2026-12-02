// ─────────────────────────────────────────────────────────────────────────────
// LOS FILTROS SON UNA VISTA (v2, 02-dic-2026, «Franco en celular v2», láminas 06 y 06b): el perfil del chat se arma con sus
// respuestas y el universo entero; los filtros del mapa solo cambian lo que se mira. Puro. Lo fija el tier FRANCO-CELULAR §8.
//   · «perfil»: sin filtros, sus deptos («51 deptos para ti en Ñuñoa»).
//   · «dentro»: filtros que acotan su perfil («18 de tus 51 deptos», con «Quitar filtros»).
//   · «fuera»: filtros que salen de su perfil (otra comuna, renta corta): el mapa de siempre con esos filtros («1.240 deptos con tus
//     filtros», «← Volver a mis 51 deptos» y «Estás mirando fuera de tu perfil. Tu perfil sigue igual.»).
// ─────────────────────────────────────────────────────────────────────────────
import { FILTROS_GLOBALES, type FiltrosPortal } from "@/lib/explorar/portal";
import { miles } from "./copy";
import type { Donde, EstadoAsesoria } from "./estado";

/** EL UNIVERSO DEL CHAT: los Comprar de la vista global (pie 20 %, 30 años, sin filtros). Nunca los filtros del mapa. */
export const BASE_ASESORIA: FiltrosPortal = FILTROS_GLOBALES;

/** Los filtros de la búsqueda que guarda el alta desde el chat (perfil_busqueda): los de la vista global con SUS comunas y SU tope.
 *  No recibe los filtros del mapa: no hay forma de que uno se cuele. */
export function filtrosPerfilDelChat(r: { comunas: readonly string[]; topeUF: number }): FiltrosPortal {
  return { ...BASE_ASESORIA, comunas: r.comunas.slice(0, 8), ufMax: r.topeUF > 0 ? Math.round(r.topeUF) : null };
}

/** ¿Hay filtros del mapa que acotan lo que se ve? El pie, el plazo y la tasa cambian la evaluación, no la selección: no cuentan. */
export function hayFiltros(f: FiltrosPortal): boolean {
  return f.comunas.length > 0 || f.tipologias.length > 0 || f.ufMin != null || f.ufMax != null || f.flujoPositivo || f.publicados !== "todos"
    || f.zona != null || f.modalidad !== BASE_ASESORIA.modalidad || Object.values(f.rangos).some(Boolean);
}

export type ModoVista = "perfil" | "dentro" | "fuera";
/** Qué se mira: su perfil, su perfil con filtros, o fuera de su perfil (una comuna que no eligió o renta corta). */
export function vistaPerfil(p: { filtros: FiltrosPortal; comunasPerfil: readonly string[] }): ModoVista {
  if (!hayFiltros(p.filtros)) return "perfil";
  const otraComuna = p.comunasPerfil.length > 0 && p.filtros.comunas.some((c) => !p.comunasPerfil.includes(c));
  return otraComuna || p.filtros.modalidad !== BASE_ASESORIA.modalidad ? "fuera" : "dentro";
}

/** Las comunas del perfil (las elegidas; con metro o «me da igual», ninguna). */
export const comunasDelPerfil = (d: Donde | null | undefined): string[] => (d && (d.modo === "comunas" || d.modo === "rinde") ? d.comunas : []);

/** «en Ñuñoa», «en Ñuñoa y Macul», «en 3 comunas», «cerca del metro»; null con «me da igual». */
export function lugarDelPerfil(d: Donde | null | undefined): string | null {
  if (!d) return null;
  if (d.modo === "metro") return "cerca del metro";
  const cs = comunasDelPerfil(d);
  if (!cs.length) return null;
  return cs.length === 1 ? `en ${cs[0]}` : cs.length === 2 ? `en ${cs[0]} y ${cs[1]}` : `en ${cs.length} comunas`;
}

const EXPERIENCIA: Record<string, string> = { primera: "Primera inversión", uno: "Ya tienes un depto", varios: "Ya tienes varios" };
/** La línea de «TU PERFIL DE INVERSIÓN» de la hoja de la cuenta (lámina 08): «Hasta UF 3.550 · Ñuñoa · Primera inversión». */
export function resumenPerfil(e: Pick<EstadoAsesoria, "donde" | "experiencia">, topeUF: number | null): string {
  const d = e.donde;
  const cs = comunasDelPerfil(d);
  const lugar = d?.modo === "metro" ? "Cerca del metro" : cs.length === 0 ? null : cs.length <= 2 ? cs.join(" y ") : `${cs.length} comunas`;
  return [topeUF && topeUF > 0 ? `Hasta UF ${miles(Math.round(topeUF))}` : null, lugar, e.experiencia ? EXPERIENCIA[e.experiencia] : null].filter(Boolean).join(" · ");
}

/** Los textos de la vista sobre el mapa (láminas 06, 06b y 07). */
export const VISTA_COPY = {
  perfil: (n: number, lugar: string | null) => ({ fuerte: `${miles(n)} deptos`, resto: lugar ? `para ti ${lugar}` : "para ti" }),
  dentro: (k: number, n: number) => ({ fuerte: miles(k), resto: `de tus ${miles(n)} deptos` }),
  quitarFiltros: "Quitar filtros",
  fuera: (n: number) => ({ fuerte: `${miles(n)} deptos`, resto: "con tus filtros" }),
  volver: (n: number) => `← Volver a mis ${miles(n)} deptos`,
  fueraLinea: "Estás mirando fuera de tu perfil. Tu perfil sigue igual.",
  tocaDepto: "Toca un depto para ver por qué conviene.",
  verLista: "Ver lista",
  tres: (n: number) => ({ fuerte: "Tus 3 mejores", resto: `de ${miles(n)}` }),
  verLos: (n: number) => `Ver los ${miles(n)}`,
  // Después del cierre (v2.1, punto 6): al llegar al mapa Franco ofrece los 3 mejores; en la 07 habla en la barra; vistos, se vuelve a ellos.
  ofrecerTres: "Estos son tus deptos. ¿Te muestro los 3 mejores?",
  tresLinea: "Estos son tus 3 mejores. Toca uno para verlo, o pregúntame por cualquiera.",
  volverTres: "Volver a mis 3 mejores",
} as const;

/** «VER N DEPTOS» DEL PANEL DE FILTROS (v2.1, punto 9): parte del estado real del mapa. Sin filtros, sus deptos (el perfil); con un
 *  filtro dentro del perfil, cuántos de sus deptos lo pasan; fuera del perfil, el mapa de siempre (y al aplicar se ve la 06b con
 *  «Volver a mis deptos»). Puro: los conteos los pone el mapa. */
export function contarPanel(f: FiltrosPortal, c: {
  comunasPerfil: readonly string[];
  nPerfil: number;
  contarTodos: (f: FiltrosPortal) => number | null;
  contarDentro: (f: FiltrosPortal) => number | null;
}): number | null {
  const modo = vistaPerfil({ filtros: f, comunasPerfil: c.comunasPerfil });
  return modo === "perfil" ? c.nPerfil : modo === "dentro" ? c.contarDentro(f) : c.contarTodos(f);
}
