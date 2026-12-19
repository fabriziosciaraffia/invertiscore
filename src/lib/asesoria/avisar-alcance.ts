// ─────────────────────────────────────────────────────────────────────────────
// «AVÍSAME CUANDO ME ALCANCE» (paso 6, parte E, 19-dic-2026; respuestas de Fabrizio a la fase 0 del 18-dic). Puro: lo prueba el tier
// MI-PERFIL §17. El botón vive en Mi perfil, en el estado sin alcance, y se monta sobre el aviso inmediato (guia/inmediato.ts):
//   1 · Dormitorios: todos.
//   2 · Sin comunas (metro, «donde convenga» o más de 8), el botón no se esconde: dice «Elegir comunas para avisarte» y abre la hoja de
//       «Dónde buscas» con la línea «Para avisarte necesito de 1 a 8 comunas.». Con comunas, «Avísame cuando me alcance».
//   3 · No se escribe «Ya» por la persona: va su marca propia, `perfil_busqueda.avisar_alcance_at`, que el cron lee junto al «Ya». El
//       horizonte de compra no se toca.
//   4 · El tope del aviso se actualiza en el mismo guardado de Mi perfil mientras el aviso esté activo.
//   5 · Las lecturas de fichas, igual que hoy: personas primero.
//   6 · Vence a los 60 días, con la misma pregunta de un clic.
// El correo dice por qué llega (INMEDIATO.alcance). Activo, el botón queda «Te aviso cuando entre uno», sin acción, con «Dejar de recibirlos».
// ─────────────────────────────────────────────────────────────────────────────
import { TIPOLOGIAS_DEPTOS } from "@/lib/deptos/respuesta";

/** Las comunas que acepta el aviso (las mismas de perfil_busqueda). */
export const COMUNAS_AVISO = { min: 1, max: 8 } as const;
/** Todos los dormitorios (decisión 1): de estudio a 4 o más. */
export const DORMS_TODOS: readonly number[] = TIPOLOGIAS_DEPTOS.flatMap((t) => t.dorms);

/** Las comunas con que se puede avisar, o null si no hay de 1 a 8 (metro, «donde convenga», ninguna o demasiadas). */
export function comunasParaAvisar(d: { donde: string | null; comunas: readonly string[] }): string[] | null {
  if (d.donde === "metro" || d.donde === "convenga") return null;
  const c = Array.from(new Set(d.comunas.filter((x) => typeof x === "string" && x.trim())));
  return c.length >= COMUNAS_AVISO.min && c.length <= COMUNAS_AVISO.max ? c : null;
}

/** El aviso de una persona, desde su fila de perfil_busqueda: «activo» (le corre o está por preguntarse), «no» (nunca lo pidió, lo dejó o
 *  se dio de baja de los avisos), «vencido» (se le preguntó a los 60 días y no dijo «Quiero comprar ya»). */
export type EstadoAviso = "activo" | "no" | "vencido";
export function estadoAvisoAlcance(f: { avisarAlcanceAt: string | null; inmediatoBajaAt: string | null; yaPreguntaAt: string | null }): EstadoAviso {
  if (!f.avisarAlcanceAt || f.inmediatoBajaAt) return "no";
  if (f.yaPreguntaAt && new Date(f.yaPreguntaAt).getTime() >= new Date(f.avisarAlcanceAt).getTime()) return "vencido";
  return "activo";
}

/** Lo que se escribe en perfil_busqueda al tocar «Avísame cuando me alcance»: el tope de la página, sus comunas y todos los dormitorios;
 *  la marca propia (nunca el horizonte) y, si se había dado de baja de los avisos, vuelve. NO toca `actualizado_at`: es el «desde» del
 *  «Ya» dicho a mano (perfil-busqueda-servidor.ts › horizonteDesde), y tocarlo le renovaría los 60 días a quien dijo «Ya». */
export function filaAvisoAlcance(p: { topeUF: number; comunas: string[]; ahora: Date; fueraDelSemanal?: boolean }) {
  return {
    precio_max_uf: Math.round(p.topeUF),
    comunas: p.comunas,
    dormitorios: [...DORMS_TODOS],
    avisar_alcance_at: p.ahora.toISOString(),
    inmediato_baja_at: null,
    ...(p.fueraDelSemanal ? { semanal_solo_aviso_at: p.ahora.toISOString() } : {}),
  };
}

/** EL AVISO NO METE AL SEMANAL (19-dic-2026, decisión de Fabrizio): quien pide «Avísame» y no tenía perfil de búsqueda recibe solo el
 *  aviso que pidió. Al escribir la fila se le pone su MARCA PROPIA (`semanal_solo_aviso_at`, segunda vuelta del mismo día), porque la
 *  fila completa (comunas, dormitorios y tope) es lo que mete a una persona al semanal (semanal-servidor.ts › personasSemanal, que deja
 *  fuera a quien la tiene). NO la baja general (`semanal_baja_at`): esa corta además el correo del día, el carrito, el recordatorio del
 *  pack y el anuncio de Invierte, que la persona recibe igual por tener cuenta. Queda como estaba:
 *  · quien ya tenía perfil de búsqueda (la fila con comunas, dormitorios y tope), con su semanal;
 *  · quien ya recibía el semanal por otra vía (un informe de renta larga o corta, o el perfil de «Lo que sigue»);
 *  · quien ya tenía la baja o la marca, con la suya.
 *  «Dejar de recibirlos» no las toca: no lo mete al semanal. Prender el semanal en /cuenta borra la marca. */
export function fueraDelSemanal(p: {
  previa: { comunas: readonly string[] | null; dormitorios: readonly number[] | null; precio_max_uf: number | null; semanal_baja_at: string | null; semanal_solo_aviso_at: string | null } | null;
  otraVia: boolean;
}): boolean {
  if (p.otraVia) return false;
  if (p.previa?.semanal_baja_at || p.previa?.semanal_solo_aviso_at) return false;
  const tenia = !!p.previa && !!p.previa.comunas?.length && !!p.previa.dormitorios?.length && p.previa.precio_max_uf != null;
  return !tenia;
}

/** «TU CORREO SEMANAL USA DESDE AHORA ESTE PERFIL» (19-dic-2026, decisión de Fabrizio): el aviso reescribe las comunas, el tope y los
 *  dormitorios del perfil de búsqueda, y con ellos busca el semanal de quien ya lo recibía; la página se lo dice bajo «Te aviso cuando
 *  entre uno». Solo con el aviso activo y el semanal vivo: ni la baja general ni la marca de solo el aviso. */
export function semanalConEstePerfil(f: { estado: EstadoAviso; semanalBajaAt: string | null; semanalSoloAvisoAt: string | null }): boolean {
  return f.estado === "activo" && !f.semanalBajaAt && !f.semanalSoloAvisoAt;
}

/** El tope en el guardado de Mi perfil (decisión 4), solo con el aviso activo: el tope nuevo y, si siguen siendo de 1 a 8, las comunas
 *  nuevas. Sin tope (null o cero) no se toca el que había. null = no hay nada que escribir. */
export function actualizacionAvisoAlcance(p: { estado: EstadoAviso; topeUF: number | null; datos: { donde: string | null; comunas: readonly string[] } }) {
  if (p.estado !== "activo") return null;
  const comunas = comunasParaAvisar(p.datos);
  const cambio: { precio_max_uf?: number; comunas?: string[] } = {};
  if (p.topeUF != null && p.topeUF > 0) cambio.precio_max_uf = Math.round(p.topeUF);
  if (comunas) cambio.comunas = comunas;
  return Object.keys(cambio).length ? cambio : null;
}

/** El botón negro del estado sin alcance (C, lámina 22e). Sin tope no hay nada que avisar: no se dibuja. */
export type BotonAviso = { k: "activo" } | { k: "avisar" } | { k: "comunas" } | null;
export function botonAviso(p: { topeUF: number | null; estado: EstadoAviso; datos: { donde: string | null; comunas: readonly string[] } }): BotonAviso {
  if (p.estado === "activo") return { k: "activo" };
  if (p.topeUF == null || p.topeUF <= 0) return null;
  return comunasParaAvisar(p.datos) ? { k: "avisar" } : { k: "comunas" };
}

export const AVISO_COPY = {
  avisar: "Avísame cuando me alcance",
  comunas: "Elegir comunas para avisarte",
  activo: "Te aviso cuando entre uno",
  dejar: "Dejar de recibirlos",
  semanal: "Tu correo semanal usa desde ahora este perfil.",
  lineaComunas: "Para avisarte necesito de 1 a 8 comunas.",
  error: "No pude guardarlo. Inténtalo de nuevo.",
} as const;
