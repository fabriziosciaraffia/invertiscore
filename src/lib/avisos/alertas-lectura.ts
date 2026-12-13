/**
 * LAS ALERTAS DE LA LECTURA DE AVISOS (12-dic-2026, decisión de Fabrizio tras la caída del 08-dic: «un aviso por correo es lo
 * mismo que nada»; 13-dic-2026: ajustadas al calendario semanal del lector por páginas abiertas). Puro: el estado vive en
 * `config` (CLAVE_ESTADO_ALERTAS) y lo mueven el lector y la vigilancia (vigilar-crons, cada 6 horas). Lo prueba el tier
 * ALERTAS-LECTURA.
 *
 * El lector lee cada noche un grupo de rutas (7 grupos, uno por noche: cada aviso se ve una vez por semana) y cada aviso se
 * muestra hasta 21 días desde su última lectura (ventana-lectura.ts).
 *
 *   C1 · El lector no pudo leer (un control, un bloqueo, un 403 o 429, o la fuente sin responder): avisa en la PRIMERA
 *        corrida, sin esperar dos seguidas (la regla general de cron-alertas.ts), porque esto no se arregla solo.
 *   C3 · Una noche sin lectura es alerta: con más de HORAS_NOCHE_SIN_LECTURA (30) horas desde la última lectura, un aviso por
 *        día (día de Chile), venga del lector o de la vigilancia. A diferencia de la regla 5 de cron-alertas.ts, acá el
 *        episodio SÍ se repite cada día. Cuando la lectura vuelve, el estado se limpia sin correo.
 *   C5 · Un grupo de rutas sin leer en más de DIAS_GRUPO_SIN_LEER (8) días es alerta, una vez por día, con los grupos
 *        atrasados. Las fechas de cada grupo las escribe el lector en `config` (CLAVE_GRUPOS_LEIDOS); sin esa clave
 *        (el lector todavía no corre) no hay nada que vigilar por grupo.
 *   C2 · Un aviso propio 48 horas antes de que lo leído en la última lectura salga del mapa (última lectura + 21 días).
 *        Una vez por última lectura.
 */
import { salidaDeLoLeido } from "./ventana-lectura";

/** Con qué nombre van los avisos a hola@ y a metrics_daily (`cron-alerta`, «lectura-avisos:clave»). */
export const NOMBRE_ALERTAS_LECTURA = "lectura-avisos";
/** La clave en `config` del estado de estas alertas. */
export const CLAVE_ESTADO_ALERTAS = "lectura_avisos_alertas";
/** La clave en `config` donde el lector deja la última lectura de cada grupo de rutas: { "<grupo>": "<ISO>" }. */
export const CLAVE_GRUPOS_LEIDOS = "lectura_avisos_grupos";
/** Más que esto sin lectura = una noche sin leer (el cron corre cada noche; 24 horas más 6 de holgura). */
export const HORAS_NOCHE_SIN_LECTURA = 30;
/** Más que esto sin leer un grupo de rutas = el calendario semanal se atrasó (7 días más uno de holgura). */
export const DIAS_GRUPO_SIN_LEER = 8;
/** Cuántas horas antes de que salga lo leído llega el aviso propio (C2). */
export const HORAS_AVISO_ANTES_DE_LA_SALIDA = 48;

export interface EstadoAlertasLectura {
  /** El último día (de Chile, AAAA-MM-DD) en que se avisó que la lectura falla: no se repite el mismo día (C1/C3). */
  diaFalla: string | null;
  /** La última lectura (ISO) por la que ya se avisó la salida de lo leído (C2): una vez por lectura. */
  topeDe: string | null;
  /** El último día (de Chile) en que se avisó un grupo atrasado (C5). */
  diaGrupos: string | null;
}

export const ESTADO_ALERTAS_INICIAL: EstadoAlertasLectura = { diaFalla: null, topeDe: null, diaGrupos: null };

export interface AvisoLectura {
  clave: "sin-entrada" | "sin-leer" | "tope" | "grupo-atrasado";
  texto: string;
}

/** Por qué el lector no pudo leer. */
export interface SinEntrada {
  codigo: "sin-respuesta" | "estado-http" | "control";
  detalle: string;
}

/** Lo que dice la primera respuesta de la corrida: su código (null = sin respuesta) y si traía un control contra robots. */
export function sinEntradaDeCorrida(s: { status: number | null; control: boolean }): SinEntrada | null {
  if (s.status == null) return { codigo: "sin-respuesta", detalle: "la fuente no respondió" };
  if (s.control || s.status === 403 || s.status === 429) return { codigo: "control", detalle: `la fuente respondió con un control o un bloqueo (${s.status})` };
  if (s.status !== 200) return { codigo: "estado-http", detalle: `la fuente respondió ${s.status}` };
  return null;
}

/** El día de Chile de un instante (AAAA-MM-DD). */
export function diaDeChile(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const fechaCorta = (d: Date) => new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "long" }).format(d);

/** Lee el estado guardado en `config`, tolerando lo que no tenga la forma (vuelve al inicial). */
export function estadoDe(v: unknown): EstadoAlertasLectura {
  const o = (v && typeof v === "object" ? v : {}) as Partial<EstadoAlertasLectura>;
  const s = (x: unknown) => (typeof x === "string" ? x : null);
  return { diaFalla: s(o.diaFalla), topeDe: s(o.topeDe), diaGrupos: s(o.diaGrupos) };
}

/** Las fechas por grupo guardadas por el lector, tolerando lo que no tenga la forma. */
export function gruposDe(v: unknown): Array<{ grupo: string; ultima: Date | null }> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return [];
  return Object.entries(v as Record<string, unknown>).map(([grupo, iso]) => {
    const d = typeof iso === "string" ? new Date(iso) : null;
    return { grupo, ultima: d && Number.isFinite(d.getTime()) ? d : null };
  });
}

/**
 * C1 · Al comenzar la corrida del lector. Si no pudo leer, avisa en el acto, salvo que hoy ya se haya avisado la falla
 * (una vez por día, venga de donde venga). Si leyó, no decide nada: la vuelta la ve la vigilancia por la fecha de lectura.
 */
export function alEntrarLector(e: EstadoAlertasLectura, sin: SinEntrada | null, ahora: Date): { estado: EstadoAlertasLectura; aviso: AvisoLectura | null } {
  if (!sin) return { estado: e, aviso: null };
  const hoy = diaDeChile(ahora);
  if (e.diaFalla === hoy) return { estado: e, aviso: null };
  return {
    estado: { ...e, diaFalla: hoy },
    aviso: { clave: "sin-entrada", texto: `El lector de avisos no pudo leer: ${sin.detalle}. La corrida se detuvo y no escribió nada; cada aviso sigue en el mapa hasta 21 días desde su última lectura.` },
  };
}

/**
 * C3, C5 y C2 · En cada vigilancia, con la última lectura y las fechas por grupo. Con 30 horas o menos sin leer, el aviso
 * diario se limpia sin correo. Con más: un aviso por día (C3) y, desde 48 horas antes de que salga lo leído, ese aviso una
 * vez (C2). Aparte, los grupos con más de 8 días sin leer, un aviso por día (C5).
 */
export function alVigilarLectura(
  e: EstadoAlertasLectura,
  ultimaLectura: Date | null,
  ahora: Date,
  grupos: Array<{ grupo: string; ultima: Date | null }> = [],
): { estado: EstadoAlertasLectura; avisos: AvisoLectura[] } {
  const avisos: AvisoLectura[] = [];
  let estado = e;
  const hoy = diaDeChile(ahora);

  if (ultimaLectura) {
    const horas = (ahora.getTime() - ultimaLectura.getTime()) / 3600e3;
    if (horas <= HORAS_NOCHE_SIN_LECTURA) {
      estado = { ...estado, diaFalla: null, topeDe: null };
    } else {
      const dias = Math.floor(horas / 24);
      if (estado.diaFalla !== hoy) {
        estado = { ...estado, diaFalla: hoy };
        avisos.push({ clave: "sin-leer", texto: `La lectura de avisos no escribe desde el ${fechaCorta(ultimaLectura)} (${dias} ${dias === 1 ? "día" : "días"}): faltó al menos una noche del calendario. Cada aviso sigue en el mapa hasta 21 días desde su última lectura.` });
      }
      const salida = salidaDeLoLeido(ultimaLectura)!;
      const clave = ultimaLectura.toISOString();
      if (ahora.getTime() >= salida.getTime() - HORAS_AVISO_ANTES_DE_LA_SALIDA * 3600e3 && estado.topeDe !== clave) {
        estado = { ...estado, topeDe: clave };
        avisos.push({ clave: "tope", texto: `En 48 horas o menos lo leído el ${fechaCorta(ultimaLectura)} sale del mapa, de /deptos y de la asesoría (${fechaCorta(salida)}): sin una lectura nueva, desde ahí no queda ningún aviso.` });
      }
    }
  }

  const atrasados = grupos.filter((g) => !g.ultima || ahora.getTime() - g.ultima.getTime() > DIAS_GRUPO_SIN_LEER * 864e5);
  if (!atrasados.length) estado = { ...estado, diaGrupos: null };
  else if (estado.diaGrupos !== hoy) {
    estado = { ...estado, diaGrupos: hoy };
    const lista = atrasados.map((g) => (g.ultima ? `${g.grupo} (${fechaCorta(g.ultima)})` : `${g.grupo} (nunca)`)).join(", ");
    avisos.push({ clave: "grupo-atrasado", texto: `${atrasados.length === 1 ? "Un grupo de rutas lleva" : `${atrasados.length} grupos de rutas llevan`} más de ${DIAS_GRUPO_SIN_LEER} días sin leerse: ${lista}. Sus avisos dejan el mapa a los 21 días de su última lectura.` });
  }
  return { estado, avisos };
}

/** C4 · La salud de la lectura para un vigilante externo: ok si leyó en las últimas 30 horas (no faltó ninguna noche). */
export function saludDeLectura(ultimaLectura: Date | null, ahora: Date): { ok: boolean } {
  if (!ultimaLectura) return { ok: false };
  return { ok: (ahora.getTime() - ultimaLectura.getTime()) / 3600e3 <= HORAS_NOCHE_SIN_LECTURA };
}
