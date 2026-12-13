// ─────────────────────────────────────────────────────────────────────────────
// LA VENTANA DE LOS AVISOS SE PROTEGE SOLA (12-dic-2026, decisión de Fabrizio: «un aviso por correo es lo mismo que nada»).
//
// Todo lo que muestra avisos —el mapa, /deptos, la asesoría, «casa», los enlaces compartidos y el perfil de Invierte con
// Franco— muestra los leídos en los últimos 7 días (VENTANA_SEMANAL_DIAS). Si la lectura de la fuente se cae, a los 7
// días todo queda vacío: pasó el 09-dic-2026, cuando la fuente rehizo su sitio y la lectura dejó de escribir.
//
// La regla:
//   · Con la última lectura de hace 48 horas o menos, la ventana es la de siempre: 7 días hacia atrás desde ahora.
//   · Con más de 48 horas sin leer, la ventana se ancla en la ÚLTIMA LECTURA: 7 días hacia atrás desde ella. Se ve lo
//     mismo que se veía el día de la última lectura. La línea «Avisos actualizados al <fecha>» se ve SOLO en
//     /admin/operacion, con los días que lleva alargada (13-dic-2026, decisión de Fabrizio: no va a la vista del público).
//   · Con un tope: la ventana nunca pasa de TOPE_VENTANA_DIAS hacia atrás desde ahora. Al llegar ahí deja de alargarse,
//     los avisos leídos antes del tope salen y, como la lectura los trae todos juntos, la página queda sin avisos. Dos
//     semanas sin leer es más de lo que dura publicado un usado barato: mostrarlos sería mostrar vendidos.
//   · Cuando la lectura vuelve, la última lectura es de hoy y la ventana vuelve sola a 7 días: la línea desaparece.
//
// Nada de esto escribe en la base ni marca avisos como leídos: solo decide desde qué fecha se leen. La evaluación
// nocturna no lo usa (sigue con su ventana fija de 7 días; depurar.ts). Lo prueba el tier VENTANA-LECTURA.
// ─────────────────────────────────────────────────────────────────────────────

import { VENTANA_SEMANAL_DIAS } from "@/lib/guia/semanal";

/** Sin leer por más de esto, la ventana se ancla en la última lectura. */
export const HORAS_SIN_LEER_PARA_ALARGAR = 48;
/** Lo más que la ventana mira hacia atrás desde ahora: 7 días de la ventana + 14 sin leer. */
export const TOPE_VENTANA_DIAS = 21;

const DIA_MS = 864e5;

export interface VentanaLectura {
  /** Desde cuándo se muestran avisos. */
  desde: Date;
  /** La última lectura de la fuente; null si no se pudo saber (entonces, la ventana de siempre). */
  ultimaLectura: Date | null;
  /** La ventana está anclada en la última lectura (más de 48 horas sin leer): la página muestra la línea. */
  alargada: boolean;
  /** La ventana llegó al tope: no se alarga más y lo leído antes del tope ya no se muestra. */
  enTope: boolean;
}

/** La ventana vigente. Puro. */
export function ventanaDeLectura(ultimaLectura: Date | null, ahora: Date = new Date()): VentanaLectura {
  const normal = new Date(ahora.getTime() - VENTANA_SEMANAL_DIAS * DIA_MS);
  if (!ultimaLectura || !Number.isFinite(ultimaLectura.getTime())) return { desde: normal, ultimaLectura: null, alargada: false, enTope: false };
  const sinLeerMs = ahora.getTime() - ultimaLectura.getTime();
  if (sinLeerMs <= HORAS_SIN_LEER_PARA_ALARGAR * 3600e3) return { desde: normal, ultimaLectura, alargada: false, enTope: false };
  const anclada = ultimaLectura.getTime() - VENTANA_SEMANAL_DIAS * DIA_MS;
  const tope = ahora.getTime() - TOPE_VENTANA_DIAS * DIA_MS;
  return { desde: new Date(Math.max(anclada, tope)), ultimaLectura, alargada: true, enTope: anclada < tope };
}

/** Cuántos días lleva alargada la ventana (desde las 48 horas sin leer), redondeado hacia arriba; 0 si no lo está. */
export function diasAlargada(v: Pick<VentanaLectura, "alargada" | "ultimaLectura">, ahora: Date = new Date()): number {
  if (!v.alargada || !v.ultimaLectura) return 0;
  return Math.max(1, Math.ceil((ahora.getTime() - v.ultimaLectura.getTime() - HORAS_SIN_LEER_PARA_ALARGAR * 3600e3) / DIA_MS));
}

/** Cuándo la ventana llega al tope si la lectura no vuelve: la última lectura + 14 días. null sin última lectura. */
export function topeDeLaVentana(ultimaLectura: Date | null): Date | null {
  if (!ultimaLectura) return null;
  return new Date(ultimaLectura.getTime() + (TOPE_VENTANA_DIAS - VENTANA_SEMANAL_DIAS) * DIA_MS);
}

/** El `desde` como lo comparan las RPC y los filtros: `scraped_at` es timestamp sin zona, en UTC. */
export function desdeParaConsulta(v: VentanaLectura): string {
  return v.desde.toISOString().replace("Z", "");
}

/** `scraped_at` llega sin zona («2026-12-08 03:02:55.438»): es UTC. */
export function fechaDeLectura(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const s = raw.replace(" ", "T");
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`);
  return Number.isFinite(d.getTime()) ? d : null;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** La línea de /admin/operacion (nunca de una pantalla pública), o null si la ventana es la de siempre. La fecha, en la hora de Chile. */
export function lineaDeLectura(v: Pick<VentanaLectura, "alargada" | "ultimaLectura">): string | null {
  if (!v.alargada || !v.ultimaLectura) return null;
  const partes = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "numeric" }).formatToParts(v.ultimaLectura);
  const dia = Number(partes.find((p) => p.type === "day")?.value);
  const mes = Number(partes.find((p) => p.type === "month")?.value);
  if (!(dia >= 1 && dia <= 31) || !(mes >= 1 && mes <= 12)) return null;
  return `Avisos actualizados al ${dia} de ${MESES[mes - 1]}.`;
}
