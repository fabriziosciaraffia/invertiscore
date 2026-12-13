/**
 * LAS ALERTAS DE LA LECTURA DE AVISOS (12-dic-2026, decisión de Fabrizio tras la caída del 08-dic: «un aviso por correo es lo
 * mismo que nada»; el sistema se protege solo con la ventana alargada —ventana-lectura.ts— y estas alertas dicen que hace falta
 * una persona). Puro: el estado vive en `config` (CLAVE_ESTADO_ALERTAS) y lo mueven el lector (backfill-toctoc) y la vigilancia
 * (vigilar-crons, cada 6 horas). Lo prueba el tier ALERTAS-LECTURA.
 *
 *   C1 · El lector no puede entrar (la página de la sesión no responde 200, o responde sin token): avisa en la PRIMERA corrida,
 *        sin esperar dos seguidas (la regla general de cron-alertas.ts), porque esto no se arregla solo.
 *   C2 · Un aviso propio 48 horas antes de que la ventana llegue a su tope (última lectura + 14 días − 48 horas): desde ahí
 *        los avisos empiezan a salir del mapa. Una vez por última lectura.
 *   C3 · Mientras siga fallando (más de 48 horas sin leer), vuelve a avisar UNA vez por día (día de Chile), venga el aviso del
 *        lector o de la vigilancia: a diferencia de la regla 5 de cron-alertas.ts, acá el episodio SÍ se repite cada día.
 *   · Cuando la lectura vuelve (48 horas o menos), el estado se limpia sin correo; si se vuelve a caer, vuelve a avisar.
 */
import { HORAS_SIN_LEER_PARA_ALARGAR, topeDeLaVentana } from "./ventana-lectura";

/** Con qué nombre van los avisos a hola@ y a metrics_daily (`cron-alerta`, «lectura-avisos:clave»). */
export const NOMBRE_ALERTAS_LECTURA = "lectura-avisos";
/** La clave en `config` del estado de estas alertas. */
export const CLAVE_ESTADO_ALERTAS = "lectura_avisos_alertas";
/** Cuántas horas antes del tope llega el aviso propio (C2). */
export const HORAS_AVISO_ANTES_DEL_TOPE = 48;

export interface EstadoAlertasLectura {
  /** El último día (de Chile, AAAA-MM-DD) en que se avisó que la lectura falla: no se repite el mismo día (C3). */
  diaFalla: string | null;
  /** La última lectura (ISO) por la que ya se avisó el tope (C2): una vez por caída. */
  topeDe: string | null;
}

export const ESTADO_ALERTAS_INICIAL: EstadoAlertasLectura = { diaFalla: null, topeDe: null };

export interface AvisoLectura {
  clave: "sin-entrada" | "sin-leer" | "tope";
  texto: string;
}

/** Por qué el lector no pudo entrar, o null si entró. */
export interface SinEntrada {
  codigo: "sin-respuesta" | "estado-http" | "sin-token";
  detalle: string;
}

/** Lo que la sesión del lector dice al pedir la página de entrada: su código (null = sin respuesta) y si trajo el token. */
export function sinEntradaDeSesion(s: { status: number | null; conToken: boolean }): SinEntrada | null {
  if (s.status == null) return { codigo: "sin-respuesta", detalle: "la página de entrada de la fuente no respondió" };
  if (s.status !== 200) return { codigo: "estado-http", detalle: `la página de entrada de la fuente respondió ${s.status}` };
  if (!s.conToken) return { codigo: "sin-token", detalle: "la página de entrada respondió sin el token del listado" };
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
  return { diaFalla: typeof o.diaFalla === "string" ? o.diaFalla : null, topeDe: typeof o.topeDe === "string" ? o.topeDe : null };
}

/**
 * C1 · Al comenzar la corrida del lector. Si no pudo entrar, avisa en el acto, salvo que hoy ya se haya avisado la falla
 * (C3: una vez por día, venga de donde venga). Si entró, no decide nada: la vuelta la ve la vigilancia por la fecha de lectura.
 */
export function alEntrarLector(e: EstadoAlertasLectura, sin: SinEntrada | null, ahora: Date): { estado: EstadoAlertasLectura; aviso: AvisoLectura | null } {
  if (!sin) return { estado: e, aviso: null };
  const hoy = diaDeChile(ahora);
  if (e.diaFalla === hoy) return { estado: e, aviso: null };
  return {
    estado: { ...e, diaFalla: hoy },
    aviso: { clave: "sin-entrada", texto: `El lector de avisos no puede entrar a la fuente: ${sin.detalle}. No se está escribiendo ningún aviso; el mapa muestra los de la última lectura con la ventana alargada.` },
  };
}

/**
 * C2 y C3 · En cada vigilancia, con la fecha de la última lectura. Con 48 horas o menos sin leer, todo en orden: el estado se
 * limpia sin correo. Con más: un aviso por día (C3) y, desde 48 horas antes del tope, el aviso del tope una vez (C2).
 */
export function alVigilarLectura(e: EstadoAlertasLectura, ultimaLectura: Date | null, ahora: Date): { estado: EstadoAlertasLectura; avisos: AvisoLectura[] } {
  if (!ultimaLectura) return { estado: e, avisos: [] };
  const horas = (ahora.getTime() - ultimaLectura.getTime()) / 3600e3;
  if (horas <= HORAS_SIN_LEER_PARA_ALARGAR) return { estado: ESTADO_ALERTAS_INICIAL, avisos: [] };
  const avisos: AvisoLectura[] = [];
  let estado = e;
  const hoy = diaDeChile(ahora);
  const dias = Math.floor(horas / 24);
  if (e.diaFalla !== hoy) {
    estado = { ...estado, diaFalla: hoy };
    avisos.push({ clave: "sin-leer", texto: `La lectura de avisos no escribe desde el ${fechaCorta(ultimaLectura)} (${dias} ${dias === 1 ? "día" : "días"}). El mapa muestra los avisos de esa lectura con la ventana alargada.` });
  }
  const tope = topeDeLaVentana(ultimaLectura)!;
  const clave = ultimaLectura.toISOString();
  if (ahora.getTime() >= tope.getTime() - HORAS_AVISO_ANTES_DEL_TOPE * 3600e3 && e.topeDe !== clave) {
    estado = { ...estado, topeDe: clave };
    avisos.push({ clave: "tope", texto: `En 48 horas o menos la ventana de avisos llega a su tope (${fechaCorta(tope)}): desde ahí los avisos de la última lectura empiezan a salir del mapa, de /deptos y de la asesoría.` });
  }
  return { estado, avisos };
}

/** C4 · La salud de la lectura para un vigilante externo: sin datos de personas, solo la fecha y las horas. */
export function saludDeLectura(ultimaLectura: Date | null, ahora: Date): { ok: boolean; ultimaLectura: string | null; horasSinLeer: number | null } {
  if (!ultimaLectura) return { ok: false, ultimaLectura: null, horasSinLeer: null };
  const horas = (ahora.getTime() - ultimaLectura.getTime()) / 3600e3;
  return { ok: horas <= HORAS_SIN_LEER_PARA_ALARGAR, ultimaLectura: ultimaLectura.toISOString(), horasSinLeer: Math.round(horas * 10) / 10 };
}
