// ─────────────────────────────────────────────────────────────────────────────
// LA VENTANA DE LOS AVISOS: 21 DÍAS POR AVISO (13-dic-2026, decisión de Fabrizio; reemplaza la ventana alargada del 12-dic).
//
// Todo lo que muestra avisos —el mapa, /deptos, la asesoría, «casa», los enlaces compartidos y el perfil de Invierte con
// Franco— muestra los avisos cuya ÚLTIMA LECTURA tiene VENTANA_AVISOS_DIAS (21) días o menos. La regla es por aviso:
//   · El lector por páginas abiertas lee cada aviso una vez por semana (calendario de 7 noches). Un aviso que se sigue viendo
//     se renueva cada semana y nunca sale.
//   · Lo que no se vuelve a ver sigue visible hasta 21 días desde su última lectura y después sale solo. No se marca inactivo
//     por eso: las bajas tienen sus propias condiciones (las del lector).
//   · Si la lectura entera se cae, todo lo leído sale a los 21 días de su lectura, aviso por aviso. Antes de eso avisan las
//     alertas (alertas-lectura.ts).
//   · Sin ancla en la última lectura global ni umbral de 48 horas: el `desde` es ahora − 21 días, sin preguntarle nada a la base.
//   · Ninguna línea de fecha a la vista del público (13-dic-2026). La fecha de la última lectura se ve SOLO en /admin/operacion.
//
// Es lo mismo que `ventana_avisos_desde()` en SQL (migración 20261213_ventana_avisos_21_dias), que usa invierte_alternativas.
// Nada de esto escribe en la base. La evaluación nocturna no lo usa (sigue con su ventana propia de 7 días: depurar.ts ›
// VENTANA_VISTOS_DIAS), ni el semanal (su propia ventana de 7 días). Lo prueba el tier VENTANA-LECTURA.
// ─────────────────────────────────────────────────────────────────────────────

/** Cuántos días se muestra un aviso desde su última lectura. */
export const VENTANA_AVISOS_DIAS = 21;

const DIA_MS = 864e5;

export interface VentanaLectura {
  /** Desde cuándo se muestran avisos: ahora − 21 días. */
  desde: Date;
  /** La última lectura de la fuente (solo para /admin y las alertas); null si no se pidió o no se pudo saber. */
  ultimaLectura: Date | null;
}

/** La ventana vigente. Puro: el `desde` no depende de la última lectura. */
export function ventanaDeLectura(ultimaLectura: Date | null = null, ahora: Date = new Date()): VentanaLectura {
  const ultima = ultimaLectura && Number.isFinite(ultimaLectura.getTime()) ? ultimaLectura : null;
  return { desde: new Date(ahora.getTime() - VENTANA_AVISOS_DIAS * DIA_MS), ultimaLectura: ultima };
}

/** Cuándo sale del mapa lo leído en una lectura: esa lectura + 21 días. null sin lectura. */
export function salidaDeLoLeido(lectura: Date | null): Date | null {
  if (!lectura) return null;
  return new Date(lectura.getTime() + VENTANA_AVISOS_DIAS * DIA_MS);
}

/** Días enteros desde la última lectura (hacia abajo); null sin lectura. Para /admin/operacion. */
export function diasSinLeer(ultimaLectura: Date | null, ahora: Date = new Date()): number | null {
  if (!ultimaLectura) return null;
  return Math.max(0, Math.floor((ahora.getTime() - ultimaLectura.getTime()) / DIA_MS));
}

/** El `desde` como lo comparan las RPC y los filtros: `scraped_at` es timestamp sin zona, en UTC. */
export function desdeParaConsulta(v: Pick<VentanaLectura, "desde">): string {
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

/** La línea de /admin/operacion (nunca de una pantalla pública): la fecha de la última lectura, en la hora de Chile. null sin lectura. */
export function lineaDeLectura(v: Pick<VentanaLectura, "ultimaLectura">): string | null {
  if (!v.ultimaLectura) return null;
  const partes = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "numeric" }).formatToParts(v.ultimaLectura);
  const dia = Number(partes.find((p) => p.type === "day")?.value);
  const mes = Number(partes.find((p) => p.type === "month")?.value);
  if (!(dia >= 1 && dia <= 31) || !(mes >= 1 && mes <= 12)) return null;
  return `Avisos actualizados al ${dia} de ${MESES[mes - 1]}.`;
}
