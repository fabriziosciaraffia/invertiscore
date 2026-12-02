// ─────────────────────────────────────────────────────────────────────────────
// LAS ESTACIONES QUE NOMBRA LA PERSONA (02-dic-2026, Franco en celular v2.1, punto 12). El chat no tenía ningún dato de estaciones y,
// con la fila del criterio que habla de «una estación que viene en camino», dijo que Matta (Línea 3, operando) era futura. Ahora, si la
// pregunta nombra una estación, el turno recibe su estado (de la lista del repo: metro-stations.ts) y su comuna (los límites del mapa),
// y si queda dentro o fuera de las comunas que eligió. Puro y sin red. Lo fija el tier FRANCO-CELULAR §18.
// ─────────────────────────────────────────────────────────────────────────────
import { METRO_STATIONS } from "@/lib/metro-stations";
import { comunaEn } from "@/lib/asesoria/lugar";
import type { DatosComunas } from "@/lib/explorar/capas-referencia";
import capa from "../../../public/explorar/capa-comunas.v1.json";

const COMUNAS = capa as unknown as DatosComunas;
const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const HABLA_DE_METRO = /\b(metro|estacion|linea|l\d)\b/;
const nombreLinea = (l: string) => `Línea ${l.replace(/^L/, "")}`;

export interface EstacionNombrada { nombre: string; lineas: string[]; operando: boolean; lineasFuturas: string[]; comuna: string | null }

/** Las estaciones que nombra la pregunta. Un nombre de una sola palabra cuenta solo si la pregunta habla del metro («estación Matta»,
 *  «metro Matta», «Matta línea 3»); uno de dos o más palabras («Santa Ana», «Los Leones»), siempre. */
export function estacionesNombradas(pregunta: string): EstacionNombrada[] {
  const q = normal(pregunta);
  const metro = HABLA_DE_METRO.test(q);
  const porNombre = new Map<string, EstacionNombrada>();
  for (const s of METRO_STATIONS) {
    const n = normal(s.name);
    if (!metro && !n.includes(" ")) continue;
    if (!new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(q)) continue;
    const ya = porNombre.get(s.name) ?? { nombre: s.name, lineas: [], operando: false, lineasFuturas: [], comuna: comunaEn(s.lat, s.lng, COMUNAS) };
    if (s.status === "active") { ya.operando = true; ya.lineas.push(nombreLinea(s.line)); } else ya.lineasFuturas.push(nombreLinea(s.line));
    porNombre.set(s.name, ya);
  }
  return Array.from(porNombre.values()).slice(0, 3);
}

/** La línea para las herramientas del turno. */
export function lineaEstacion(e: EstacionNombrada, comunasPerfil: readonly string[]): string {
  const estado = e.operando ? `en operación (${e.lineas.join(" y ")})${e.lineasFuturas.length ? `; la ${e.lineasFuturas.join(" y ")} todavía no llega` : ""}` : `todavía no abre (${e.lineasFuturas.join(" y ")})`;
  const donde = e.comuna ? `, en la comuna de ${e.comuna}` : "";
  const perfil = !e.comuna || !comunasPerfil.length ? "" : comunasPerfil.includes(e.comuna) ? ", una de las comunas que eligió" : `, fuera de las comunas que eligió (${comunasPerfil.join(", ")})`;
  return `- estacion_nombrada: ${e.nombre}, ${estado}${donde}${perfil}.`;
}
