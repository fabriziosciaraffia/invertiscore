// ─────────────────────────────────────────────────────────────────────────────
// FRANCO RECUERDA ENTRE VISITAS (rediseño de Franco en el depto, F, 08-dic-2026; decisiones de Fabrizio del mismo día). Una
// conversación por persona y lugar —el mapa, y cada depto con la suya (B7, «un depto, una conversación», el mismo 08-dic-2026; antes la
// del mapa y la de cada depto eran la misma)—, guardada turno a turno en `franco_conversaciones` y
// `franco_turnos` (migración 20261208_franco_conversaciones_y_turnos). Este módulo es PURO: qué se guarda de cada turno, el recuerdo y la
// frase con que Franco retoma. La lectura y la escritura en la base viven en memoria-servidor.ts.
//  · NINGÚN TEXTO ESCRITO POR LA PERSONA ENTRA SIN PASAR POR sinDatos, tampoco dentro de los jsonb (evento, clasificación, estado,
//    decisión, acciones, recuerdo): `filasDelTurno` pasa TODO lo que va a la base por `limpio`, que recorre el árbol entero y limpia cada
//    texto (correos, RUT y teléfonos). Lo fija el tier FRANCO-DEPTO §17, en rojo con un correo, un RUT y un teléfono escritos en el chat.
//  · EL RECUERDO ES UN DATO, NO PROSA: lo anota el código (la última simulación, el último depto comparado, el último tema respondido, el
//    tope y la zona del mapa), nunca el modelo. La frase de retomar la arma el código desde ese dato.
//  · Se retoma si pasaron más de 6 horas desde el último turno. Se borra a los 90 días del último turno (cron franco-vencer).
// ─────────────────────────────────────────────────────────────────────────────
import { sinDatos } from "@/lib/franco-conversa/prompt";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import type { EstadoConversacion, Evento, Opcion, ClaveDato } from "@/lib/franco-conversa/base/estado";
import type { MensajeFranco } from "@/lib/franco-conversa/base/conversar";
import type { CambiosSim, KindSim } from "@/lib/franco-conversa/depto/simular";
import type { TemaDepto } from "@/lib/franco-conversa/depto/responder";
import { veredictoEnPregunta } from "@/lib/franco-conversa/depto/nombre-veredicto";

import { HORAS_RETOMAR } from "./constantes";
export { HORAS_RETOMAR };
/** Días desde el último turno para borrar la conversación (decisión de Fabrizio: desde el ÚLTIMO turno). Lo usa la función SQL. */
export const DIAS_GUARDADO = 90;
/** Turnos que se recargan del servidor al volver. */
export const TURNOS_A_RECARGAR = 30;
/** Deptos que el recuerdo guarda (los últimos). */
const DEPTOS_EN_RECUERDO = 24;

// ── LA LIMPIEZA ──────────────────────────────────────────────────────────────
/** Todo lo que va a la base pasa por acá: cada texto del árbol, por sinDatos (las claves no son texto de la persona). */
export function limpio<T>(x: T): T {
  if (typeof x === "string") return sinDatos(x) as unknown as T;
  if (Array.isArray(x)) return x.map((v) => limpio(v)) as unknown as T;
  if (x && typeof x === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) if (v !== undefined) out[k] = limpio(v);
    return out as T;
  }
  return x;
}

// ── EL RECUERDO ──────────────────────────────────────────────────────────────
/** Lo último que pasó en un depto: una simulación (sus cambios), una comparación (con cuál) o un tema que Franco respondió. */
export type RecuerdoDepto =
  | { que: "sim"; cambios: CambiosSim; orden: KindSim[] }
  | { que: "cmp"; nombre: string }
  | { que: "tema"; tema: Exclude<TemaDepto, null>; veredicto?: string | null };
/** Lo del mapa: el tope, la zona y, si lo último fue en un depto, cuál. */
export interface RecuerdoMapa { tope?: number | null; lugar?: string | null; depto?: { clave: string; nombre: string } | null; enDepto?: boolean }
export interface Recuerdo { v: 1; mapa?: RecuerdoMapa; deptos?: Record<string, RecuerdoDepto> }

export const recuerdoValido = (x: unknown): Recuerdo => (x && typeof x === "object" && !Array.isArray(x) && (x as { v?: unknown }).v === 1 ? (x as Recuerdo) : { v: 1 });

/** El recuerdo después de un turno. `depto`: el depto donde ocurrió (su clave de saludo y su veredicto), o null en el mapa. */
export function recuerdoTras(prev: Recuerdo, p: {
  estado: EstadoConversacion; ev: Evento; mensajes: readonly MensajeFranco[];
  depto?: { clave: string; claveEstado: string; nombre: string; veredicto: string | null } | null;
  /** El tema de la frase (temaDepto), si la frase traía uno. */
  tema?: TemaDepto;
}): Recuerdo {
  const r: Recuerdo = { v: 1, mapa: { ...(prev.mapa ?? {}) }, deptos: { ...(prev.deptos ?? {}) } };
  const e = p.estado;
  r.mapa!.tope = e.tope?.uf ?? r.mapa!.tope ?? null;
  r.mapa!.lugar = e.mirando?.lugar?.nombre ?? r.mapa!.lugar ?? null;
  if (!p.depto) {
    // En el mapa: lo que cuenta es la zona y el tope (un evento sin respuesta no cambia nada).
    if (p.mensajes.length) r.mapa!.enDepto = false;
    return r;
  }
  r.mapa!.depto = { clave: p.depto.claveEstado, nombre: p.depto.nombre };
  r.mapa!.enDepto = true;
  let nuevo: RecuerdoDepto | null = null;
  const cmp = p.mensajes.find((m): m is Extract<MensajeFranco, { tipo: "comparacion" }> => m.tipo === "comparacion");
  if (p.mensajes.some((m) => m.tipo === "simulacion") && e.simDepto && e.simDepto.orden.length) nuevo = { que: "sim", cambios: e.simDepto.cambios, orden: e.simDepto.orden };
  else if (cmp) { const n = cmp.columnas[1].replace(/^El de\s+/i, "").trim(); if (n) nuevo = { que: "cmp", nombre: n.slice(0, 60) }; }
  else if (p.tema && TEMA_EN_PALABRAS[p.tema] && p.mensajes.some((m) => m.tipo === "texto" && !m.duda)) nuevo = { que: "tema", tema: p.tema, veredicto: p.depto.veredicto };
  // «Volver al original» borra la simulación: lo que se recuerda ya no es ella.
  if (!nuevo && r.deptos![p.depto.clave]?.que === "sim" && !(e.simDepto && e.simDepto.orden.length)) delete r.deptos![p.depto.clave];
  if (nuevo) {
    delete r.deptos![p.depto.clave];
    r.deptos![p.depto.clave] = nuevo;
    const claves = Object.keys(r.deptos!);
    for (const k of claves.slice(0, Math.max(0, claves.length - DEPTOS_EN_RECUERDO))) delete r.deptos![k];
  }
  return r;
}

// ── LA FRASE DE RETOMAR (por código, nunca el modelo) ───────────────────────
export const RETOMAR_COPY = {
  seguimos: "¿Seguimos desde ahí?",
  sim: (x: string) => `La última vez vimos este depto ${x}.`,
  cmp: (x: string) => `La última vez lo comparamos con el de ${x}.`,
  tema: (x: string) => `La última vez te conté ${x}.`,
  tope: (uf: number) => `La última vez vimos que puedes comprar hasta UF ${miles(uf)}.`,
  topeEn: (uf: number, lugar: string) => `La última vez vimos que puedes comprar hasta UF ${miles(uf)}, buscando en ${lugar}.`,
  lugar: (lugar: string) => `La última vez mirábamos deptos en ${lugar}.`,
  depto: (nombre: string) => `La última vez conversamos de un depto en ${nombre}.`,
} as const;

const TEMA_EN_PALABRAS: Partial<Record<Exclude<TemaDepto, null>, (v: string | null) => string>> = {
  mes: () => "cuánto te queda al mes",
  dividendo: () => "cuánto sería el dividendo",
  arriendo: () => "en cuánto se arrendaría",
  rinde: () => "cuánto rinde",
  gastos: () => "qué gastos tiene",
  riesgo: () => "cuál es su mayor riesgo",
  porque: (v) => (v ? `por qué dice ${veredictoEnPregunta(v)}` : "por qué dice lo que dice"),
  ofertar: () => "a qué precio conviene ofertar",
  partir: () => "cuánto necesitas para partir",
  alcanza: () => "si te alcanza",
  donde: () => "dónde queda",
  sube_menos: () => "qué pasa si la comuna sube menos",
  lo_que_ve: () => "lo que veo de este depto",
};

/** Un cambio simulado en palabras: «con UF 900 de pie», «a 25 años». */
function cambioEnPalabras(k: KindSim, c: CambiosSim): string | null {
  switch (k) {
    // En pesos si la persona lo dijo en pesos (punto 10 de los detalles de F), como la simulación.
    case "pie": return !c.pie ? null : c.pie.forma === "pct" ? `con ${String(c.pie.pct).replace(".", ",")} % de pie`
      : c.pie.forma === "pesos" && c.pie.clp != null ? `con $${miles(c.pie.clp)} de pie` : `con UF ${miles(c.pie.uf)} de pie`;
    case "precio": return c.precio ? `a UF ${miles(c.precio.uf)}` : null;
    case "plazo": return c.plazo ? `a ${c.plazo} años` : null;
    case "tasa": return c.tasa ? `con tasa de ${String(c.tasa.pct).replace(".", ",")} %` : null;
    case "subsidio": return c.subsidio ? "con el subsidio" : null;
    case "arriendo": return c.arriendo ? `con arriendo de $${miles(c.arriendo)}` : null;
    default: return null;
  }
}

/** La frase del depto, o null si no hay nada que retomar. */
export function fraseRetomarDepto(r: RecuerdoDepto | null | undefined): string | null {
  if (!r) return null;
  if (r.que === "sim") {
    const xs = r.orden.map((k) => cambioEnPalabras(k, r.cambios)).filter((s): s is string => !!s).slice(-2);
    return xs.length ? `${RETOMAR_COPY.sim(xs.join(" y "))} ${RETOMAR_COPY.seguimos}` : null;
  }
  if (r.que === "cmp") return `${RETOMAR_COPY.cmp(r.nombre)} ${RETOMAR_COPY.seguimos}`;
  const t = TEMA_EN_PALABRAS[r.tema];
  return t ? `${RETOMAR_COPY.tema(t(r.veredicto ?? null))} ${RETOMAR_COPY.seguimos}` : null;
}

/** La frase del mapa: lo último en un depto, o el tope y la zona. */
export function fraseRetomarMapa(r: RecuerdoMapa | null | undefined): { texto: string; depto: string | null } | null {
  if (!r) return null;
  if (r.enDepto && r.depto) return { texto: `${RETOMAR_COPY.depto(r.depto.nombre)} ${RETOMAR_COPY.seguimos}`, depto: r.depto.clave };
  if (r.tope && r.lugar) return { texto: `${RETOMAR_COPY.topeEn(r.tope, r.lugar)} ${RETOMAR_COPY.seguimos}`, depto: null };
  if (r.tope) return { texto: `${RETOMAR_COPY.tope(r.tope)} ${RETOMAR_COPY.seguimos}`, depto: null };
  if (r.lugar) return { texto: `${RETOMAR_COPY.lugar(r.lugar)} ${RETOMAR_COPY.seguimos}`, depto: null };
  return null;
}

/** ¿Toca retomar? Más de 6 horas desde el último turno. */
export const debeRetomar = (ultimaAt: string | null | undefined, ahora = Date.now()): boolean =>
  !!ultimaAt && Number.isFinite(Date.parse(ultimaAt)) && ahora - Date.parse(ultimaAt) > HORAS_RETOMAR * 3_600_000;

// ── LAS FILAS DEL TURNO ──────────────────────────────────────────────────────
/** Lo que vuelve a la pantalla tras el turno (lo que la pantalla guarda en su copia): para recargar el hilo desde el servidor. */
export interface SalidaTurno { mensajes: MensajeFranco[]; opciones: Opcion[]; sugerencias: string[]; campo: ClaveDato | null; enlaces: unknown[]; enDepto: string | null; nada: boolean }

/** El texto con que el evento aparece como burbuja de la persona (como conversacion.tsx › textoDelEvento). */
export function textoDelEventoServidor(ev: Evento, opciones: readonly Opcion[]): string | null {
  if (ev.tipo === "dice") return ev.texto;
  if (ev.tipo === "toca") return opciones.find((o) => o.id === ev.id)?.texto ?? null;
  if (ev.tipo === "empezar") return "Empezar";
  return null;
}

/** Las filas que se escriben por turno: la conversación (lo que cambia) y los dos turnos. TODO pasa por `limpio`. */
export function filasDelTurno(p: {
  n: number; ev: Evento; opcionesAntes: readonly Opcion[]; estado: EstadoConversacion; salida: SalidaTurno; clasificacion?: unknown;
  recuerdo: Recuerdo; modelo: boolean; costoUSD: number; ms: number;
}): { conversacion: { estado: unknown; recuerdo: Recuerdo; peldano_max: number; peldano_ultimo: number; modo: string }; turnos: Array<Record<string, unknown>> } {
  const textoPersona = textoDelEventoServidor(p.ev, p.opcionesAntes);
  const franco = p.salida.mensajes.map((m) => m.texto).join("\n").slice(0, 4000);
  const turnos: Array<Record<string, unknown>> = [
    // Las dos filas con LAS MISMAS columnas (08-dic-2026): supabase-js manda NULL en la columna que falta en una fila, y `modelo` es
    // not null; la inserción fallaba entera en la base de verdad y solo quedaba la conversación sin turnos.
    { n: p.n, quien: "persona", evento: p.ev, texto: textoPersona ? textoPersona.slice(0, 600) : null, clasificacion: p.clasificacion ?? null, decision: null, estado: {}, acciones: [], modelo: false, costo_usd: null, ms: null },
  ];
  if (!p.salida.nada || p.salida.mensajes.length) {
    turnos.push({ n: p.n + 1, quien: "franco", evento: { tipo: "responde" }, texto: franco || null, clasificacion: null, decision: p.salida, estado: p.estado, acciones: [], modelo: p.modelo, costo_usd: Math.round(p.costoUSD * 1e5) / 1e5, ms: Math.round(p.ms) });
  }
  return limpio({
    conversacion: { estado: p.estado, recuerdo: p.recuerdo, peldano_max: p.estado.peldanoMax, peldano_ultimo: p.estado.peldano, modo: p.estado.modo },
    turnos,
  });
}
