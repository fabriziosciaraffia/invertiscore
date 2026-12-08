// ─────────────────────────────────────────────────────────────────────────────
// LA REVISIÓN AL COMPRAR EL INFORME (rediseño G, 08-dic-2026, archivo aprobado › «Franco revisa el depto en dos momentos: al firmar
// Invertir con Franco y al comprar el informe de un depto del mapa»). Lo puro: el tope del día y su fecha. Lo que escribe está en
// revision-compra-servidor.ts.
// El tope cuenta SOLO las revisiones nuevas que generan las compras (las de Invierte siguen con su tope por hora, en lecturaDe):
// 20 al día, con el p90 medido (US$ 0,33 por revisión) son US$ 6,70 como máximo, cinco veces el máximo diario de compras visto
// (4 en un día, 30 días al 08-dic-2026). Al llegar al tope, la revisión queda para la mañana siguiente (cron invierte-vigilar) y el
// informe dice que todavía no la tiene. Lo fija el tier FRANCO-DEPTO (§15).
// ─────────────────────────────────────────────────────────────────────────────

import { EXPLICAR_COPY } from "./explicar";

export const TOPE_REVISIONES_COMPRA_DIA = 20;
/** La cuenta del día en `config` (clave-valor global): { fecha: "AAAA-MM-DD" de Santiago, n }. */
export const CLAVE_REVISIONES_COMPRA = "franco_revisiones_compra_dia";
/** Cuántos días atrás mira la mañana para completar las revisiones que quedaron pendientes por el tope. */
export const DIAS_PENDIENTES = 3;

export interface CuentaDia { fecha: string; n: number }

/** La fecha de Santiago (el día del tope empieza a medianoche de Chile, como las ofertas de B4). */
export function fechaSantiago(ahora: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** Lee la cuenta guardada; cualquier cosa rara cuenta como cero (nunca bloquea por un dato roto). */
export function leerCuenta(valor: unknown): CuentaDia | null {
  try {
    const v = (typeof valor === "string" ? JSON.parse(valor) : valor) as Partial<CuentaDia> | null;
    return v && typeof v.fecha === "string" && typeof v.n === "number" && Number.isFinite(v.n) ? { fecha: v.fecha, n: Math.max(0, Math.floor(v.n)) } : null;
  } catch {
    return null;
  }
}

/** ¿Queda cupo hoy? Si queda, la cuenta que se guarda (con esta revisión sumada); un día nuevo empieza en cero. */
export function tomarCupo(prev: CuentaDia | null, hoy: string, tope = TOPE_REVISIONES_COMPRA_DIA): { ok: true; siguiente: CuentaDia } | { ok: false } {
  const n = prev && prev.fecha === hoy ? prev.n : 0;
  return n >= tope ? { ok: false } : { ok: true, siguiente: { fecha: hoy, n: n + 1 } };
}

export const REVISION_COPY = {
  /** Archivo › «¿Qué ve Franco? · Franco todavía no lo revisa». */
  pendiente: EXPLICAR_COPY.todaviaNoReviso,
} as const;
