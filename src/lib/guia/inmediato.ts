// ─────────────────────────────────────────────────────────────────────────────
// El aviso inmediato (05-oct-2026, decisiones de Fabrizio). A quien respondió «Ya» a «¿Cuándo piensas
// comprar?», el mismo día que la evaluación de avisos encuentra uno NUEVO que da Comprar con su perfil
// —sus comunas, su tipología, su precio, su pie y su plazo— y que sigue publicado. Reglas (puras, las
// prueba el tier INMEDIATO):
//   · SOLO COMPRAR: sin vecinas ni Ajustar negociables (eso es del semanal).
//   · SIN SATURAR: un correo por día por persona; si hay varios, van juntos (hasta TOPE_INMEDIATO). Un
//     depto ya avisado no se vuelve a avisar, y no se repite en el semanal.
//   · EL «YA» VENCE: a los 60 días sin compra (desde que dijo «Ya» o desde su última compra, lo más
//     reciente) se le vuelve a preguntar «¿Cuándo piensas comprar?» con un clic. Mientras no responda,
//     no hay avisos: le queda el semanal. Si responde «Ya», vuelve a correr el plazo.
//   · LA BAJA de los avisos es propia: dejar de recibirlos no toca el semanal.
// ─────────────────────────────────────────────────────────────────────────────
import { SINGLE_PRICE, fmtCLP } from "@/lib/pricing";
import type { EstadoPublicacion } from "./publicacion";
import type { Evaluado } from "./seleccion";
import type { CandidatoSemanal } from "./semanal";

export const DIAS_VENCE_YA = 60;
/** Hasta cuántos deptos lleva un aviso (si en el día aparecen varios). */
export const TOPE_INMEDIATO = 5;
/** Cuántos candidatos nuevos se recalculan con los números de la persona. */
export const MAX_CANDIDATOS_INMEDIATO = 40;
/** «Nuevo»: entró al listado en las últimas 48 horas (la evaluación corre dos veces al día). */
export const VENTANA_NUEVOS_HORAS = 48;
/**
 * LA PRIMERA SELECCIÓN DIARIA (26-oct-2026). Con «nuevo» = 48 horas la primera casi nunca llegaba: en tres semanas
 * `avisos_inmediatos` no tuvo una fila, porque una comuna y una tipología juntan pocos avisos nuevos en dos días. La
 * primera de cada persona mira los nuevos de la semana; desde la segunda, los de 48 horas.
 */
export const VENTANA_PRIMERA_HORAS = 7 * 24;
export function ventanaNuevosHoras(primera: boolean): number {
  return primera ? VENTANA_PRIMERA_HORAS : VENTANA_NUEVOS_HORAS;
}
/** Cuántos días atrás miran el semanal y el aviso para no repetir un depto ya avisado. */
export const DIAS_NO_REPETIR = 30;

export const RUTA_SUELTO_INMEDIATO = "/checkout?product=single&origen=inmediato";

export type HorizonteCompra = "ya" | "meses" | "mirando";

/**
 * LA FRECUENCIA DE LA SELECCIÓN SEGÚN EL «CUÁNDO» (24-oct-2026, mockup 3b-dashboard.html, decisión de Fabrizio): con
 * «Quiero comprar ya» sale una selección DIARIA con los nuevos que convienen (este aviso, cada mañana); con las otras dos
 * respuestas, una selección cada lunes (el semanal). Lo dicen el perfil del dashboard y «Se renueva…».
 */
export type FrecuenciaSeleccion = "diaria" | "semanal";
export function frecuenciaSeleccion(horizonte: HorizonteCompra | null | undefined): FrecuenciaSeleccion {
  return horizonte === "ya" ? "diaria" : "semanal";
}
/** Si un día no hay nuevos que convengan, no se manda nada (avisarPersona devuelve «nada»). */
export function mandaSeleccionDiaria(nuevosQueConvienen: number): boolean {
  return nuevosQueConvienen > 0;
}
export const FRECUENCIA_COPY = {
  nota: "Con «Quiero comprar ya» te enviamos una selección todos los días. Con las otras, una selección cada lunes.",
  renuevaDiaria: "Se renueva todos los días.",
} as const;

/** ¿Le corren los avisos? «vigente»; «preguntar» (cumplió 60 días: toca la pregunta); «vencido» (se le
 *  preguntó y no respondió: solo el semanal); «no» (no dijo «Ya», o se dio de baja de los avisos).
 *  CON «AVÍSAME CUANDO ME ALCANCE» (19-dic-2026, Mi perfil, decisión 3 de Fabrizio): la marca propia `alcanceDesde`
 *  (perfil_busqueda.avisar_alcance_at) vale como un «Ya» para los avisos, sin escribir el horizonte. Corre desde la más
 *  reciente de las dos y vence igual, a los 60 días, con la misma pregunta. */
export function estadoYa(p: {
  horizonte: HorizonteCompra | null;
  yaDesde: Date | null;
  ultimaCompra: Date | null;
  preguntaAt: Date | null;
  bajaAt: Date | null;
  alcanceDesde?: Date | null;
  ahora?: Date;
}): "vigente" | "preguntar" | "vencido" | "no" {
  const ahora = p.ahora ?? new Date();
  const desde = desdeDelAviso(p);
  if (!desde || p.bajaAt) return "no";
  // Se le preguntó después de su último «Ya» (o de su «Avísame») y no respondió: queda en el semanal.
  if (p.preguntaAt && p.preguntaAt.getTime() >= desde.getTime()) return "vencido";
  const base = Math.max(desde.getTime(), p.ultimaCompra?.getTime() ?? 0);
  return ahora.getTime() - base >= DIAS_VENCE_YA * 864e5 ? "preguntar" : "vigente";
}

/** Desde cuándo le corren los avisos: su «Ya» o su «Avísame cuando me alcance», el más reciente; null si ninguno. */
export function desdeDelAviso(p: { horizonte: HorizonteCompra | null; yaDesde: Date | null; alcanceDesde?: Date | null }): Date | null {
  const ya = p.horizonte === "ya" && p.yaDesde ? p.yaDesde.getTime() : null;
  const alcance = p.alcanceDesde ? p.alcanceDesde.getTime() : null;
  if (ya == null && alcance == null) return null;
  return new Date(Math.max(ya ?? -Infinity, alcance ?? -Infinity));
}

/** ¿El aviso le llega por «Avísame cuando me alcance»? Cuando esa marca es la que le corre (la más reciente): el correo y la
 *  pregunta de los 60 días lo dicen así (INMEDIATO.alcance). */
export function motivoDelAviso(p: { horizonte: HorizonteCompra | null; yaDesde: Date | null; alcanceDesde?: Date | null }): "ya" | "alcance" {
  const desde = desdeDelAviso(p);
  return desde && p.alcanceDesde && desde.getTime() === p.alcanceDesde.getTime() ? "alcance" : "ya";
}

/** El día del aviso, en hora de Chile (YYYY-MM-DD): el «un correo por día». */
export function diaDelAviso(ahora: Date = new Date()): string {
  const chile = new Date(ahora.getTime() - 3 * 3600_000);
  return chile.toISOString().slice(0, 10);
}

/**
 * Elige los deptos del aviso: los candidatos nuevos que no se le avisaron, recalculados con sus números;
 * SOLO Comprar, por puntaje; y la ficha se chequea de a uno hasta `TOPE_INMEDIATO` publicados. Con uno
 * basta. Un candidato sin chequear (sin cupo) no entra: se intenta en la corrida siguiente.
 */
export async function elegirInmediato<T extends CandidatoSemanal>(
  candidatos: T[],
  yaAvisados: ReadonlySet<string>,
  evaluar: (c: T) => Promise<Evaluado | null>,
  publicado: (c: T) => Promise<EstadoPublicacion>,
  /** Antes de tomarlo, la confirmación en vivo con la función del informe (23-nov-2026, vivo.ts): null = no entra. */
  confirmar?: (c: T, ev: Evaluado) => Promise<Evaluado | null>,
): Promise<Array<{ c: T; ev: Evaluado }>> {
  const pool = candidatos.filter((c) => !yaAvisados.has(c.avisoId))
    .sort((a, b) => (b.scoreCron ?? -1) - (a.scoreCron ?? -1)).slice(0, MAX_CANDIDATOS_INMEDIATO);
  const evs = await Promise.all(pool.map((c) => evaluar(c).catch(() => null)));
  const comprar = pool.map((c, i) => ({ c, ev: evs[i] }))
    .filter((x): x is { c: T; ev: Evaluado } => x.ev?.veredicto === "COMPRAR")
    .sort((a, b) => (b.ev.score ?? -1) - (a.ev.score ?? -1));
  const items: Array<{ c: T; ev: Evaluado }> = [];
  for (const it of comprar) {
    if (items.length >= TOPE_INMEDIATO) break;
    if ((await publicado(it.c).catch((): EstadoPublicacion => "sin-chequeo")) !== "publicado") continue;
    const ev = confirmar ? await confirmar(it.c, it.ev).catch(() => null) : it.ev;
    if (ev) items.push({ ...it, ev });
  }
  return items;
}

/** El copy del aviso y de la pregunta (05-oct-2026). */
export const INMEDIATO = {
  asunto: "Apareció un depto que conviene con lo que buscas",
  titular: "Apareció un depto que conviene con lo que buscas",
  titularVarios: (n: number) => `Aparecieron ${n} deptos que convienen con lo que buscas`,
  /** `dia`: del-dia.ts › diaRelativo del más antiguo de lo que va (05-nov-2026): «hoy» solo si apareció hoy; si no, «ayer» o
   *  «el martes 3» (con varios, «desde»). Decía «Apareció hoy» con avisos de hasta 48 horas (y de una semana en la primera). */
  intro: (n: number, busca: string, pie: string, plazo: number, dia = "hoy") =>
    n === 1
      ? `Apareció ${dia} un depto publicado como los que buscas —${busca}— que resulta con tu pie de ${pie}% y tu plazo de ${plazo} años.`
      : `Aparecieron ${dia === "hoy" ? "hoy" : `desde ${dia}`} ${n} deptos publicados como los que buscas —${busca}— que resultan con tu pie de ${pie}% y tu plazo de ${plazo} años.`,
  porQue: "Te llega porque nos dijiste que quieres comprar ya.",
  /** «Avísame cuando me alcance» (19-dic-2026, Mi perfil): el asunto y la primera línea dicen por qué llega (textos de Fabrizio). */
  alcance: {
    asunto: "Entró un depto que te alcanza",
    titular: "Entró un depto que te alcanza",
    titularVarios: (n: number) => `Entraron ${n} deptos que te alcanzan`,
    primera: "Me pediste que te avisara cuando entrara un depto que convenga dentro de tu tope.",
    porQue: "Te llega porque lo pediste en tu perfil de inversión.",
    preguntaCuerpo: "Hace dos meses me pediste que te avisara cuando entrara un depto que convenga dentro de tu tope. ¿Sigue igual?",
  },
  // Con vecinas (27-oct-2026): en sus comunas no hubo nuevos que convengan.
  vecinas: "En tus comunas no apareció ninguno nuevo que convenga, así que miramos las comunas vecinas.",
  baja: "Dejar de recibir estos avisos",
  bajaSigue: "El resumen de cada semana sigue llegando.",
  botonConSaldo: "Ver uno",
  botonSinSaldo: `Ver uno · ${fmtCLP(SINGLE_PRICE)}`,
  bajaLista: "Listo. Ya no te avisamos al momento.",
  bajaVolver: "El resumen de cada semana sigue llegando. Si cambias de idea, escríbenos a hola@refranco.ai.",
  pregunta: {
    asunto: "¿Cuándo piensas comprar?",
    titular: "¿Cuándo piensas comprar?",
    cuerpo: "Hace dos meses nos dijiste que querías comprar ya, y por eso te mandamos cada día que aparece un depto que conviene con lo que buscas. ¿Sigue igual?",
    sinRespuesta: "Si no respondes, dejamos los avisos al momento y te seguimos mandando el resumen de cada semana.",
    // Renombrado el 16-oct-2026 (decisión de Fabrizio): «Ya» desaparece, va «Quiero comprar ya».
    opciones: [
      { id: "ya", texto: "Quiero comprar ya" },
      { id: "meses", texto: "En los próximos meses" },
      { id: "mirando", texto: "Solo estoy mirando" },
    ] as ReadonlyArray<{ id: HorizonteCompra; texto: string }>,
    gracias: "Listo, lo anotamos.",
    graciasYa: "Te seguimos mandando, cada día que aparezca, un depto que conviene con lo que buscas.",
    graciasOtro: "Te seguimos mandando el resumen de cada semana.",
    error: "No pudimos anotarlo con ese enlace. Escríbenos a hola@refranco.ai y lo hacemos.",
  },
} as const;
