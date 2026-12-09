// ─────────────────────────────────────────────────────────────────────────────
// F · FRANCO RECUERDA ENTRE VISITAS · la copia de la pantalla (08-dic-2026). Puro, sin React: qué guarda la pestaña de la conversación,
// cuándo pide la del servidor (sin copia, o con una de más de 6 horas) y cómo la arma con lo que devuelve /api/asesoria/conversacion. Lo
// usa conversacion.tsx y lo fija el tier FRANCO-DEPTO §17.4.
// ─────────────────────────────────────────────────────────────────────────────
import type { MensajeFranco, RespuestaConversar } from "@/lib/franco-conversa/base/conversar";
import type { ClaveDato, EstadoConversacion, Opcion } from "@/lib/franco-conversa/base/estado";
import { hrefVuelta, OPC_VOLVER_DEPTO, VUELTA_COPY } from "@/lib/franco-conversa/depto/vuelta";
import { HORAS_RETOMAR } from "./constantes";

export type EnlaceBarra = NonNullable<RespuestaConversar["enlaces"]>[number];
/** Un mensaje del hilo: lo que dijo la persona, lo que dijo Franco (texto o tarjeta) o el aviso de que no respondió. */
export type MensajeHilo = { id: number; quien: "yo"; texto: string } | { id: number; quien: "franco"; m: MensajeFranco; conTres?: boolean } | { id: number; quien: "error"; texto: string };

export interface GuardadoConversacion { estado: EstadoConversacion | null; hilo: MensajeHilo[]; opciones: Opcion[]; campo: ClaveDato | null; esperaMapa: boolean; puntoMuertoS: number; contacto: boolean; sugerencias: string[];
  /** Los enlaces del último turno en un depto, y en qué depto se dijo (una sola conversación con la del mapa: la misma clave). */
  enlaces?: EnlaceBarra[]; enDepto?: string | null;
  /** F (08-dic-2026): cuándo se guardó esta copia (ms). Sin copia, o con una de más de 6 horas, la pantalla pide la del servidor. */
  at?: number }

/** F · FRANCO RECUERDA ENTRE VISITAS (08-dic-2026): lo que devuelve /api/asesoria/conversacion. */
export interface MemoriaServidor {
  conversacion: { at: string; estado: unknown; turnos: Array<{ quien: "persona" | "franco"; texto: string | null; salida: { mensajes: MensajeFranco[]; opciones: Opcion[]; sugerencias: string[]; campo: ClaveDato | null; enlaces: EnlaceBarra[]; enDepto: string | null; nada: boolean } | null }> } | null;
  retomar: { texto: string; depto: string | null } | null;
}
/** ¿Hay que pedirle la conversación al servidor? Sin copia en esta pestaña, o con una de más de 6 horas (volvió otro día). */
export const pideMemoria = (x: GuardadoConversacion, ahora = Date.now()): boolean => (!x.estado && x.hilo.length === 0) || ahora - (x.at ?? 0) > HORAS_RETOMAR * 3_600_000;
/** La copia que se arma con lo guardado en el servidor: el hilo (la persona y Franco), lo que había en pantalla tras el último turno de
 *  Franco y, en el mapa, la frase de retomar al final (con «Volver a él» si lo último fue en un depto; la vuelta G2 ya queda dicha). Si la
 *  copia de esta pestaña es más nueva que la del servidor, se queda la de la pestaña. */
export function guardadoDeServidor(local: GuardadoConversacion, m: MemoriaServidor | null): GuardadoConversacion {
  const c = m?.conversacion;
  const atServidor = c ? Date.parse(c.at) : NaN;
  let x: GuardadoConversacion = local;
  if (c && c.estado && Number.isFinite(atServidor) && atServidor > (local.at ?? 0)) {
    let id = 1;
    const hilo: MensajeHilo[] = [];
    let ultima: NonNullable<(typeof c.turnos)[number]["salida"]> | null = null;
    for (const t of c.turnos) {
      if (t.quien === "persona") { if (t.texto) hilo.push({ id: id++, quien: "yo", texto: t.texto }); continue; }
      const sal = t.salida;
      if (!sal) continue;
      for (const mm of Array.isArray(sal.mensajes) ? sal.mensajes : []) hilo.push({ id: id++, quien: "franco", m: mm });
      if (!sal.nada) ultima = sal;
    }
    x = { ...local, esperaMapa: false, contacto: false, estado: c.estado as EstadoConversacion, hilo, opciones: ultima?.opciones ?? [], campo: ultima?.campo ?? null, sugerencias: ultima?.sugerencias ?? [],
      enlaces: ultima?.enlaces ?? [], enDepto: ultima?.enDepto ?? null, at: atServidor };
  }
  const r = m?.retomar;
  if (!r || !x.estado) return x;
  const id = x.hilo.reduce((n, mm) => Math.max(n, mm.id + 1), 1);
  const estado = r.depto && x.estado.vueltaDepto?.clave === r.depto ? { ...x.estado, vueltaDepto: { ...x.estado.vueltaDepto, dicha: true } } : x.estado;
  return { ...x, estado, hilo: [...x.hilo, { id, quien: "franco", m: { tipo: "texto", texto: r.texto } }], sugerencias: [], enlaces: [], campo: null, enDepto: null,
    opciones: r.depto && hrefVuelta(r.depto) ? [{ id: OPC_VOLVER_DEPTO, texto: VUELTA_COPY.boton }] : x.opciones };
}

/** Mientras elige en el mapa para comparar, la hoja abre la conversación del depto sin la frase de retomar del mapa. */
export const sinRetomar = (m: MemoriaServidor | null): MemoriaServidor | null => (m ? { ...m, retomar: null } : m);
