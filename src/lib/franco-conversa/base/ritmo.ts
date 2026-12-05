// ─────────────────────────────────────────────────────────────────────────────
// EL RITMO DE FRANCO EN PANTALLA (prueba de Fabrizio en el teléfono, 04-dic-2026, punto 2). TODOS los tiempos viven acá y en ningún otro
// lado: para ajustarlos se cambia `RITMO` y nada más. Puro (sin DOM): la pantalla le pide el plan de un turno y, con el reloj, qué se ve.
//   · Antes del texto, los tres puntos: de 300 a 600 ms contados desde el toque (la espera del servidor va por dentro). En una respuesta
//     del modelo, los puntos duran hasta que llega la primera palabra: no se agrega nada.
//   · El texto entra palabra por palabra: dos líneas en ~500 ms; ningún mensaje pasa de 1.200 ms (los largos aceleran).
//   · Varios mensajes seguidos entran de a uno, con 200 a 300 ms entre ellos. Las tarjetas no se tipean: entran con un movimiento de 200 ms.
//   · En los pasos de plantilla, del toque a verlo todo, menos de 1,5 s: si el turno no cabe, se acorta el tipeo, nunca se salta un mensaje.
//   · Con «reducir movimiento» del teléfono, el texto aparece completo, sin puntos animados ni tipeo.
// Lo fija el tier FRANCO-BASE §9.
// ─────────────────────────────────────────────────────────────────────────────

export const RITMO = {
  /** Los tres puntos antes del texto (desde el toque): el mínimo, y lo que crecen con el largo del primer mensaje hasta el máximo. */
  puntosMinMs: 300,
  puntosMaxMs: 600,
  puntosPorCaracterMs: 3,
  /** El tipeo: lo que tarda cada palabra; nunca menos que el mínimo ni más que el máximo por mensaje. */
  palabraMs: 32,
  mensajeMinMs: 120,
  mensajeMaxMs: 1200,
  /** Entre un mensaje y el siguiente del mismo turno: lo normal y lo mínimo si el turno no cabe. */
  entreMensajesMs: 250,
  entreMensajesMinMs: 200,
  /** La tarjeta (la del tope) no se tipea: entra con un movimiento suave. */
  tarjetaMs: 200,
  /** Del toque a verlo todo, en un paso de plantilla. */
  turnoMaxMs: 1500,
} as const;

export interface PiezaTurno { tipo: "texto" | "tarjeta"; texto: string }
export interface PasoPlan { inicioMs: number; duracionMs: number; palabras: number }
export interface PlanTurno { puntosHastaMs: number; pasos: PasoPlan[]; finMs: number }

export const palabrasDe = (t: string): string[] => t.split(/(\s+)/).filter((x) => x.length > 0);
const nPalabras = (t: string) => t.split(/\s+/).filter(Boolean).length;
export const duracionMensaje = (t: string): number => Math.min(RITMO.mensajeMaxMs, Math.max(RITMO.mensajeMinMs, nPalabras(t) * RITMO.palabraMs));
export const puntosDe = (t: string): number => Math.min(RITMO.puntosMaxMs, RITMO.puntosMinMs + RITMO.puntosPorCaracterMs * t.length);

/** EL PLAN DE UN TURNO, en ms desde el toque. `esperaMs`: lo que ya pasó cuando llegó la respuesta (los puntos la cubren). `modelo`: la
 *  respuesta la escribió el modelo (los puntos terminan al llegar; sin tope del turno). `quieto`: «reducir movimiento» (todo de una). */
/** LOS PUNTOS SOLO SI VIENE UN MENSAJE (05-dic-2026, pasada de Fabrizio, punto 12): mientras se espera la respuesta, «Franco está
 *  escribiendo» sale solo con lo que la persona dijo o tocó (que siempre tiene respuesta). El punto muerto de los 40 segundos, mover el
 *  mapa, abrir una tarjeta, volver de la firma o de la cuenta pueden no traer nada: sus puntos salen recién cuando llega un mensaje (el
 *  plan del turno). Lo fija el tier FRANCO-BASE §18. */
export const EVENTOS_CON_PUNTOS: ReadonlySet<string> = new Set(["empezar", "dice", "toca", "avanzar"]);

export function planTurno(piezas: readonly PiezaTurno[], o: { esperaMs: number; modelo: boolean; quieto?: boolean }): PlanTurno {
  if (o.quieto || piezas.length === 0) return { puntosHastaMs: o.esperaMs, pasos: piezas.map(() => ({ inicioMs: o.esperaMs, duracionMs: 0, palabras: Number.MAX_SAFE_INTEGER })), finMs: o.esperaMs };
  const puntosHastaMs = o.modelo ? o.esperaMs : Math.max(o.esperaMs, puntosDe(piezas[0].texto));
  const natural = piezas.map((x) => (x.tipo === "tarjeta" ? RITMO.tarjetaMs : duracionMensaje(x.texto)));
  let entre: number = RITMO.entreMensajesMs;
  let escala = 1;
  if (!o.modelo) {
    const disponible = RITMO.turnoMaxMs - 50 - puntosHastaMs;
    const huecos = piezas.length - 1;
    const tipeo = natural.reduce((a, b) => a + b, 0);
    if (tipeo + huecos * entre > disponible) {
      entre = RITMO.entreMensajesMinMs;
      const resto = disponible - huecos * entre;
      escala = resto > 0 ? Math.min(1, resto / tipeo) : 0;
    }
  }
  let t = puntosHastaMs;
  const pasos = piezas.map((x, i) => {
    const d = Math.round(natural[i] * escala);
    const paso = { inicioMs: t, duracionMs: d, palabras: x.tipo === "tarjeta" ? 1 : nPalabras(x.texto) };
    t += d + (i < piezas.length - 1 ? entre : 0);
    return paso;
  });
  return { puntosHastaMs, pasos, finMs: t };
}

/** Lo que se ve a los `ms` del toque: cuántas piezas enteras, la que se está escribiendo y cuántas palabras de ella. `completas`: las
 *  piezas que la persona completó tocándolas (se ven enteras al tiro, sin mover el resto del plan). */
export function vistaEn(plan: PlanTurno, ms: number, completas: ReadonlySet<number> = new Set()): { puntos: boolean; piezas: Array<{ visible: boolean; palabras: number | null; entrando: boolean }>; terminado: boolean } {
  const piezas = plan.pasos.map((p, i) => {
    if (completas.has(i) && ms >= plan.puntosHastaMs) return { visible: true, palabras: null, entrando: false };
    if (ms < p.inicioMs) return { visible: false, palabras: 0, entrando: false };
    if (p.duracionMs <= 0 || ms >= p.inicioMs + p.duracionMs) return { visible: true, palabras: null, entrando: false };
    const f = (ms - p.inicioMs) / p.duracionMs;
    return { visible: true, palabras: Math.max(1, Math.ceil(p.palabras * f)), entrando: true };
  });
  return { puntos: ms < plan.puntosHastaMs, piezas, terminado: ms >= plan.finMs || piezas.every((x) => x.visible && x.palabras == null) };
}

/** LA BARRA PLEGADA (punto 3): ¿la respuesta cabe en la barra? Una sola pieza de texto, en dos líneas como mucho. `medir` da el ancho
 *  en px de un texto con la letra de la barra (en el navegador, un canvas); se simula el corte por palabras. */
export function cabeEnBarra(piezas: readonly PiezaTurno[], anchoPx: number, medir: (t: string) => number, lineas = 2): boolean {
  const textos = piezas.filter((x) => x.tipo === "texto");
  if (textos.length !== 1 || piezas.length !== 1) return false;
  return lineasDe(textos[0].texto, anchoPx, medir) <= lineas;
}
export function lineasDe(texto: string, anchoPx: number, medir: (t: string) => number): number {
  const ps = texto.split(/\s+/).filter(Boolean);
  let n = ps.length ? 1 : 0, linea = "";
  for (const w of ps) {
    const prueba = linea ? `${linea} ${w}` : w;
    if (medir(prueba) <= anchoPx || !linea) linea = prueba;
    else { n += 1; linea = w; }
  }
  return n;
}
