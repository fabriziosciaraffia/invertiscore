// ─────────────────────────────────────────────────────────────────────────────
// EL PUENTE DEL PERFIL (Franco operador, etapa 1 bis, 02-dic-2026). El chat (asesoría) e Invierte con Franco escriben la MISMA fila de
// inv_perfiles. Estas reglas puras hacen que se sumen en vez de pisarse:
//   · la preaprobación APROBADA y VIGENTE de inv_documentos manda: la línea de capacidad usa su monto (la misma cuenta que «aprobar»),
//     el chat no pisa ese tope y su pregunta de preaprobación se cruza con el documento;
//   · cada lado conserva lo que guardó el otro en tope_supuestos y solo reemplaza lo suyo;
//   · «Cerca del metro» (chat) y «Cerca de este» (Invierte) son valores distintos; la función SQL de alternativas no conoce «metro» y
//     lo busca alrededor del depto, como «cerca».
// Tier PUENTE-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import { hastaCuanto, type Donde, type EntradaTope, type Preaprobado } from "./perfil";
import { vigente } from "./preaprobacion";

export interface AprobadaVigente { montoUF: number; banco: string | null; vigenteHasta: string | null }

/** La preaprobación aprobada que sigue vigente y tiene monto; si no, null (en revisión, vencida, por corregir o sin documento). */
export function aprobadaVigente(doc: { estado: string; montoAprobadoUF: number | null; banco: string | null; vigenteHasta: string | null } | null, hoy: string): AprobadaVigente | null {
  if (!doc || doc.estado !== "aprobada" || !vigente(doc.vigenteHasta, hoy)) return null;
  if (doc.montoAprobadoUF == null || !(doc.montoAprobadoUF > 0)) return null;
  return { montoUF: doc.montoAprobadoUF, banco: doc.banco, vigenteHasta: doc.vigenteHasta };
}

/** Lo que el perfil guardado aporta a la cuenta del tope (sin la tasa ni la UF del día). */
export type PerfilParaTope = Omit<EntradaTope, "tasaPct" | "uf" | "aprobadaUF">;

/** El tope con el monto aprobado por el banco: la MISMA cuenta que hace «aprobar» al revisar el documento, redondeada hacia abajo a la
 *  decena como el mapa y la conversación (`abajo10`), para que las cuatro pantallas digan el mismo número (parte 4b, 07-dic-2026). */
export function topeConAprobada(perfil: PerfilParaTope, aprobada: AprobadaVigente, mercado: { tasaPct: number; uf: number }): number {
  const t = hastaCuanto({ ...perfil, tasaPct: mercado.tasaPct, uf: mercado.uf, aprobadaUF: aprobada.montoUF }).topeUF;
  return Math.max(0, Math.floor(t / 10) * 10);
}

/** La línea de capacidad de la base: con aprobada vigente, el tope de su monto y su banco; sin ella, la estimación guardada y ningún banco. */
export function capacidadBase(p: { perfil: (PerfilParaTope & { topeUF: number | null }) | null; aprobada: AprobadaVigente | null; mercado: { tasaPct: number; uf: number } }): { topeUF: number | null; aprobada: { banco: string | null; vigenteHasta: string | null } | null } {
  if (!p.perfil) return { topeUF: null, aprobada: null };
  if (!p.aprobada) return { topeUF: p.perfil.topeUF, aprobada: null };
  return { topeUF: topeConAprobada(p.perfil, p.aprobada, p.mercado), aprobada: { banco: p.aprobada.banco, vigenteHasta: p.aprobada.vigenteHasta } };
}

/** La respuesta de preaprobación que se guarda: inv_documentos es la fuente de verdad. Con una aprobada vigente, «tengo»; con una en
 *  revisión, al menos «en trámite»; sin documentos, lo que dijo en el chat. */
export function preaprobadoSegunDocumentos(d: { aprobada: boolean; enRevision: boolean }, delChat: Preaprobado): Preaprobado {
  if (d.aprobada) return "tengo";
  if (d.enRevision && delChat === "no") return "tramite";
  return delChat;
}

type Supuestos = Record<string, unknown>;
/** El chat suma sus supuestos a los que había (la aprobada, la adopción, el precio y las comunas de antes, el último cambio). */
export const supuestosDelChat = (previos: Supuestos | null, delChat: Supuestos): Supuestos => ({ ...(previos ?? {}), ...delChat });
/** Invierte suma los suyos y conserva las respuestas del chat (chips, cuota del pie) y la marca de adopción. */
export const supuestosDeInvierte = (previos: Supuestos | null, deInvierte: Supuestos): Supuestos => ({ ...(previos ?? {}), ...deInvierte, fuente: "invierte" });

/** El modo que entiende invierte_alternativas (cerca, comuna o cualquier otro = en todas partes): «metro» se busca alrededor del depto. */
export const modoAlternativas = (d: Donde): "cerca" | "comuna" | "convenga" => (d === "metro" ? "cerca" : d);
