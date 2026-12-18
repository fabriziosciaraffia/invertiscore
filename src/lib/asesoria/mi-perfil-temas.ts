// ─────────────────────────────────────────────────────────────────────────────
// LAS FRASES DEL CÍRCULO EN MI PERFIL Y EL TEMA QUE ABREN (paso 6 del recorrido, parte D, 18-dic-2026; lámina 22 y punto 12 de la
// aprobación de la FASE 0). Puro y para el navegador.
//   · Una frase por bloque (las de la lámina): la tarjeta del tope, el camino al crédito, los 3 y «Hoy todavía no te alcanza».
//   · Tocar la frase abre a Franco con ese tema ya planteado, SIN MODELO: Franco parte con un mensaje de plantilla con las cifras de la
//     página (las mismas cuentas del motor que la dibujan), y el modelo entra recién cuando la persona escribe. Ninguna vuelta pagada por
//     tocar una frase. El mensaje viaja por sessionStorage de la pestaña (`CLAVE_TEMA`), nunca en la dirección.
//   · Un bloque sin cifras que decir no tiene frase (sin pie no hay «cuánto cambia»; sin caminos no hay plan): nunca una promesa vacía.
// Lo fija el tier MI-PERFIL §15.
// ─────────────────────────────────────────────────────────────────────────────
import { tituloFila } from "@/lib/mis-deptos/mis-deptos";
import { PERFIL_PAGINA as P, pesosMiles, uf } from "./mi-perfil-pagina";
import type { DeptoCalza, MiPerfil } from "./mi-perfil-armar";
export { MAS_PIE_UF } from "./mi-perfil-armar";

export type TemaMiPerfil = "pie" | "banco" | "tres" | "plan";

/** Las frases de la lámina 22, una por bloque. */
export const FRASE_BLOQUE: Record<TemaMiPerfil, string> = {
  pie: "¿Y si juntas más pie? Te digo cuánto cambia.",
  banco: "¿Qué vas a necesitar para el banco? Te lo cuento.",
  tres: "¿Te explico por qué estos tres?",
  plan: "¿Armamos un plan para llegar?",
};

/** El tema pendiente de la pestaña: lo escribe Mi perfil al tocar la frase y lo lee (y borra) el mapa al abrir la conversación. */
export const CLAVE_TEMA = "franco_tema_mi_perfil";
/** El mapa abre la conversación con el tema guardado (asesoria.tsx, como `abrir`). */
export const PARAM_TEMA = "tema";
export const URL_TEMA = `/explorar?asesoria=${PARAM_TEMA}`;
/** Un tema guardado hace más de esto no se dice (la persona volvió al mapa por otro lado). */
export const TEMA_VIGENTE_MS = 5 * 60_000;

/** «Ñuñoa · Av. Grecia», como en Mis deptos; si el lugar es la misma comuna («Metro San Miguel» en San Miguel), solo la comuna. */
export function tituloDeptoPerfil(d: Pick<DeptoCalza, "comuna" | "lugar">): string {
  const lugar = d.lugar?.replace(/^Metro\s+/i, "").trim();
  return tituloFila({ comuna: d.comuna, lugar: lugar && lugar.toLowerCase() !== d.comuna.toLowerCase() ? d.lugar : null });
}

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Por qué está cada uno de los 3 (la misma elección del chat, tres.ts › elegirTres). */
function porQueTexto(d: DeptoCalza): string {
  if (d.porQue === "rinde") return "es el que mejor rinde de los que calzan";
  if (d.porQue === "pide_menos") {
    if (d.flujo == null) return "es con el que menos pones al mes";
    return d.flujo >= 0 ? `es el que más te sobra al mes: ${pesosMiles(d.flujo)}` : `es con el que menos pones al mes: ${pesosMiles(-d.flujo)}`;
  }
  if (d.porQue === "distinto") return "es distinto a los otros dos (otra comuna u otro tamaño), para que compares";
  return "es de los de mejor puntaje entre los que calzan";
}

/** EL MENSAJE CON QUE FRANCO PLANTEA CADA TEMA, con las cifras de la página. null = el bloque no tiene frase. */
export function mensajeDeTema(tema: TemaMiPerfil, m: MiPerfil): string | null {
  const d = m.datos, e = m.estado;
  if (tema === "pie") {
    if (e.k !== "con_tope" || !m.tope || d.pieUF == null || !m.masPie || !(m.masPie.topeUF > m.tope.topeUF)) return null;
    return `Hoy tienes ${uf(d.pieUF)} de pie y te alcanza para deptos de hasta ${uf(m.tope.topeUF)}. Con ${uf(m.masPie.masUF)} más de pie, llegarías hasta ${uf(m.masPie.topeUF)}. Dime cuánto podrías juntar y te lo calculo.`;
  }
  if (tema === "banco") {
    const docs = d.tipoRenta
      ? `${minuscula(P.banco.texto(d.tipoRenta))}`
      : `si recibes con contrato, ${minuscula(P.banco.texto("contrato"))} Si es con boletas, ${minuscula(P.banco.texto("boletas"))}`;
    const pre = m.aprobada
      ? "La preaprobación ya la tienes, así que con eso completas la carpeta."
      : "Antes de eso conviene la preaprobación: con ella el banco confirma cuánto te presta y puedes ofertar apenas elijas un depto.";
    return `Para el crédito, el banco te va a pedir: ${docs} ${pre} ${P.banco.nota}`;
  }
  if (tema === "tres") {
    if (e.k !== "con_tope" || !m.tope || m.tres.length === 0) return null;
    const donde = d.donde === "comuna" || (d.donde !== "metro" && d.donde !== "convenga" && d.comunas.length) ? "comunas" : d.donde === "metro" ? "metro" : "convenga";
    const linea = P.tresLinea({ donde, comunas: d.comunas, topeUF: m.tope.topeUF, aporte: d.aporte });
    const cada = m.tres.map((x) => `${tituloDeptoPerfil(x)} ${porQueTexto(x)}.`);
    return `Los busqué ${minuscula(linea)} ${cada.join(" ")} ¿Quieres que te cuente más de alguno?`;
  }
  // plan
  if (e.k !== "no_alcanza" || !e.desde || e.caminos.length === 0) return null;
  const hoy = e.topeUF != null && e.topeUF > 0 ? `hoy te alcanza hasta ${uf(e.topeUF)}` : "hoy el banco todavía no te presta";
  const caminos = e.caminos.map((c) =>
    c.k === "pie" ? `juntar ${uf(c.masUF)} más de pie (llegas a ${uf(c.topeUF)})`
    : c.k === "deudas" ? `terminar de pagar tus deudas (llegas a ${uf(c.topeUF)})`
    : `complementar renta con otra persona, con ${pesosMiles(c.masCLP)} más al mes (llegas a ${uf(c.topeUF)})`);
  const lista = caminos.length === 1 ? caminos[0] : `${caminos.slice(0, -1).join("; ")} o ${caminos[caminos.length - 1]}`;
  return `Los deptos que convienen parten en ${uf(e.desde.precioUF)} y ${hoy}. Para llegar, puedes ${lista}. ${caminos.length === 1 ? "¿Partimos por ahí?" : "¿Por cuál partimos?"}`;
}

/** Lo que Mi perfil guarda al tocar la frase. */
export interface TemaGuardado { tema: TemaMiPerfil; texto: string; at: number }
/** El tema guardado, si es de hace menos de TEMA_VIGENTE_MS (y lo borra: se dice una sola vez). */
export function tomarTema(s: Pick<Storage, "getItem" | "removeItem"> | null, ahora: number): TemaGuardado | null {
  if (!s) return null;
  let x: TemaGuardado | null = null;
  try { x = JSON.parse(s.getItem(CLAVE_TEMA) ?? "null") as TemaGuardado | null; } catch { x = null; }
  try { s.removeItem(CLAVE_TEMA); } catch { /* sin almacenamiento */ }
  if (!x || typeof x.texto !== "string" || !x.texto || typeof x.at !== "number" || ahora - x.at > TEMA_VIGENTE_MS || ahora < x.at) return null;
  return x;
}
