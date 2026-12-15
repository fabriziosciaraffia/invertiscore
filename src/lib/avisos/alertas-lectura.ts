/**
 * LAS ALERTAS DE LA LECTURA DE AVISOS (12-dic-2026, decisión de Fabrizio tras la caída del 08-dic: «un aviso por correo es lo
 * mismo que nada»; 13-dic-2026: ajustadas al calendario semanal del lector por páginas abiertas; 14-dic-2026: cada falla es un
 * EPISODIO propio, avisa como mucho una vez cada 24 horas con los días que lleva, y al resolverse manda UN correo de
 * «resuelto»; el lector nuevo tiene su propia alerta). Puro: el estado vive en `config` (CLAVE_ESTADO_ALERTAS) y lo mueven el
 * lector y la vigilancia (vigilar-crons, cada 6 horas). Lo prueba el tier ALERTAS-LECTURA.
 *
 * El lector lee cada noche un grupo de rutas (7 grupos, uno por noche: cada aviso se ve una vez por semana) y cada aviso se
 * muestra hasta 21 días desde su última lectura (ventana-lectura.ts).
 *
 * Con nombre «lectura-avisos» (lo que pasa con los avisos, venga del lector que venga):
 *   C3 · Sin escritura de avisos: la última escritura REAL es el `scraped_at` más reciente de los usados activos de venta o
 *        arriendo, que escriben el lector de cada noche (lector_marcar_leidos y los nuevos) y escribía el lector anterior.
 *        Con más de HORAS_NOCHE_SIN_LECTURA (30) horas, es falla.
 *   C5 · Un grupo de rutas sin leer en más de DIAS_GRUPO_SIN_LEER (8) días.
 *   C2 · Un aviso propio 48 horas antes de que lo leído en la última lectura salga del mapa. Una vez por última lectura.
 * Con nombre «lector-noche» (la alerta propia del lector nuevo):
 *   C1 · Detenido: se detuvo ante un control (lo avisa el lector en el acto) o el fusible de 24 horas está puesto.
 *   C6 · Una noche no corrió o quedó a medias: pasada su ventana (01:00 a 02:50 UTC), no se leyeron todas sus rutas. No cuenta
 *        con el interruptor apagado (es a propósito) ni mientras el lector esté detenido (lo dice C1).
 *
 * La regla de repetición, igual para todas salvo C2: un episodio avisa al abrirse, se repite solo si pasaron HORAS_ENTRE_AVISOS
 * desde el último aviso (una vez al día; la hora de holgura es el horario de la vigilancia), y al cerrarse manda un solo
 * correo de «resuelto». Antes del 14-dic las fallas compartían el día de Chile: un aviso de la vigilancia a las 15:45 y otro a
 * las 03:45 eran dos días, y un control del lector se tragaba si la vigilancia ya había avisado ese día.
 */
import { salidaDeLoLeido } from "./ventana-lectura";
import { INICIO_LECTOR, nocheDe } from "./lector-abierto/noche";

/** Con qué nombre van los avisos de los avisos a hola@ y a metrics_daily (`cron-alerta`, «lectura-avisos:clave»). */
export const NOMBRE_ALERTAS_LECTURA = "lectura-avisos";
/** Con qué nombre van los avisos propios del lector de cada noche. */
export const NOMBRE_ALERTAS_LECTOR = "lector-noche";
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
/** Una misma falla ya avisada vuelve a avisar solo pasado esto: una vez al día (la vigilancia corre cada 6 horas). */
export const HORAS_ENTRE_AVISOS = 23;
/** Desde esta hora UTC la noche del día ya terminó (la ventana del cron cierra a las 02:50 y cada corrida dura minutos). */
export const HORA_FIN_DE_LA_NOCHE_UTC = 3.5;

/** Una falla abierta: desde cuándo (para contar los días) y cuándo se avisó por última vez. */
export interface Episodio {
  desde: string | null;
  avisado: string;
}

export interface EstadoAlertasLectura {
  /** C3 · sin escritura de avisos; `desde` es la última escritura cuando se abrió. */
  sinLeer: Episodio | null;
  /** C5 · algún grupo de rutas atrasado. */
  grupos: Episodio | null;
  /** C1 · el lector nuevo detenido (control o fusible). */
  parado: Episodio | null;
  /** C6 · una noche que no corrió o quedó a medias; `desde` es el día de la primera noche que faltó. */
  noche: Episodio | null;
  /** C2 · la última lectura (ISO) por la que ya se avisó la salida de lo leído: una vez por lectura. */
  topeDe: string | null;
}

export const ESTADO_ALERTAS_INICIAL: EstadoAlertasLectura = { sinLeer: null, grupos: null, parado: null, noche: null, topeDe: null };

export interface AvisoLectura {
  /** El nombre con que va: «lectura-avisos» o «lector-noche». */
  nombre: string;
  clave: "sin-leer" | "tope" | "grupo-atrasado" | "parado" | "noche" | "sin-leer-resuelto" | "grupo-atrasado-resuelto" | "parado-resuelto" | "noche-resuelto";
  texto: string;
  /** Un correo de «resuelto», no de falla. */
  resuelto?: boolean;
}

/** Por qué el lector no pudo leer. */
export interface SinEntrada {
  codigo: "sin-respuesta" | "estado-http" | "control" | "estado";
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
const fechaHora = (d: Date) => new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(d);
const dias = (n: number) => `${n} ${n === 1 ? "día" : "días"}`;
/** Días enteros entre dos instantes (hacia abajo, nunca negativo). */
const diasEntre = (desde: Date, hasta: Date) => Math.max(0, Math.floor((hasta.getTime() - desde.getTime()) / 864e5));
const fecha = (iso: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d && Number.isFinite(d.getTime()) ? d : null;
};

/** Lo que hace un episodio en esta pasada. */
export type Paso = "nuevo" | "repite" | "resuelto" | null;

/**
 * La regla de repetición. `activa`: true = la falla está; false = no está (se cierra, con «resuelto» si estaba abierta);
 * null = no se sabe (el episodio queda como está).
 */
export function pasoDeEpisodio(ep: Episodio | null, activa: boolean | null, ahora: Date, desde: string | null = ahora.toISOString()): { ep: Episodio | null; paso: Paso } {
  if (activa === null) return { ep, paso: null };
  if (!activa) return ep ? { ep: null, paso: "resuelto" } : { ep: null, paso: null };
  if (!ep) return { ep: { desde, avisado: ahora.toISOString() }, paso: "nuevo" };
  const avisado = fecha(ep.avisado);
  if (!avisado || ahora.getTime() - avisado.getTime() >= HORAS_ENTRE_AVISOS * 3600e3) return { ep: { ...ep, avisado: ahora.toISOString() }, paso: "repite" };
  return { ep, paso: null };
}

function episodioDe(v: unknown): Episodio | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Partial<Episodio>;
  if (typeof o.avisado !== "string") return null;
  return { desde: typeof o.desde === "string" ? o.desde : null, avisado: o.avisado };
}

/** El día de Chile guardado por el estado anterior (diaFalla / diaGrupos), como un episodio avisado al comenzar ese día. */
function episodioDeDia(v: unknown): Episodio | null {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return { desde: null, avisado: `${v}T03:00:00.000Z` };
}

/** Lee el estado guardado en `config`, tolerando lo que no tenga la forma. El de antes del 14-dic (diaFalla, diaGrupos) se
 *  traduce a episodios avisados ese día: el cambio no manda un correo de más. */
export function estadoDe(v: unknown): EstadoAlertasLectura {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    sinLeer: episodioDe(o.sinLeer) ?? episodioDeDia(o.diaFalla),
    grupos: episodioDe(o.grupos) ?? episodioDeDia(o.diaGrupos),
    parado: episodioDe(o.parado),
    noche: episodioDe(o.noche),
    topeDe: typeof o.topeDe === "string" ? o.topeDe : null,
  };
}

/** Las fechas por grupo guardadas por el lector, tolerando lo que no tenga la forma. */
export function gruposDe(v: unknown): Array<{ grupo: string; ultima: Date | null }> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return [];
  return Object.entries(v as Record<string, unknown>).map(([grupo, iso]) => {
    const d = typeof iso === "string" ? new Date(iso) : null;
    return { grupo, ultima: d && Number.isFinite(d.getTime()) ? d : null };
  });
}

/** La noche del lector que hay que revisar a esta hora: la última cuya ventana ya terminó, desde la noche 1. null antes. */
export function nocheARevisar(ahora: Date): { noche: number; dia: Date } | null {
  const hoy = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()));
  const horaUtc = (ahora.getTime() - hoy.getTime()) / 3600e3;
  const dia = horaUtc >= HORA_FIN_DE_LA_NOCHE_UTC ? hoy : new Date(hoy.getTime() - 864e5);
  if (dia.getTime() < new Date(INICIO_LECTOR).getTime()) return null;
  return { noche: nocheDe(new Date(dia.getTime() + 3600e3)), dia };
}

/** Lo que la vigilancia sabe del lector de cada noche. */
export interface VistaLector {
  /** La fila `lector_abierto_encendido` dice apagado. */
  apagado: boolean;
  /** El fusible vigente, si lo hay. */
  fusible: { hasta: Date; motivo: string } | null;
  /** La última corrida que dejó fila en `lecturas_lector` (las que leyeron algo o fallaron). */
  ultimaCorrida: { inicio: Date; estado: "ok" | "control" | "error" | "corriendo"; control: string | null } | null;
  /** La última corrida que leyó y escribió (estado ok con páginas). */
  ultimaEscritura: Date | null;
  /** La noche que toca revisar, con cuántas de sus rutas se leyeron. null antes de la noche 1. */
  noche: { noche: number; dia: Date; leidas: number; total: number } | null;
}

export const VISTA_LECTOR_VACIA: VistaLector = { apagado: false, fusible: null, ultimaCorrida: null, ultimaEscritura: null, noche: null };

/** ¿El lector está detenido? true: fusible puesto o la última corrida fue un control; false: la última corrida leyó bien y
 *  no hay fusible; null: no se sabe (sin corridas, o la última fue un error que no es un control). */
export function lectorDetenido(v: VistaLector): boolean | null {
  if (v.fusible) return true;
  const u = v.ultimaCorrida;
  if (!u) return null;
  if (u.estado === "control") return true;
  if (u.estado === "ok") return false;
  return null;
}

/**
 * C1 · El lector, al detenerse ante un control: avisa en el acto con el nombre del lector, salvo que el mismo episodio ya se
 * haya avisado en las últimas 23 horas. No comparte nada con la falta de escritura (C3).
 */
export function alEntrarLector(e: EstadoAlertasLectura, sin: SinEntrada | null, ahora: Date): { estado: EstadoAlertasLectura; aviso: AvisoLectura | null } {
  if (!sin) return { estado: e, aviso: null };
  const r = pasoDeEpisodio(e.parado, true, ahora);
  const estado = { ...e, parado: r.ep };
  const despues = sin.codigo === "estado"
    ? "No pidió nada al portal ni escribió nada; cada corrida siguiente vuelve a revisar antes de pedir."
    : "No escribió nada y el fusible no deja pedir nada por 24 horas; la noche siguiente lo intenta una vez.";
  if (r.paso === "nuevo") return { estado, aviso: { nombre: NOMBRE_ALERTAS_LECTOR, clave: "parado", texto: `El lector de cada noche se detuvo: ${sin.detalle}. ${despues} Cada aviso sigue en el mapa hasta 21 días desde su última lectura.` } };
  if (r.paso === "repite") {
    const desde = fecha(r.ep!.desde);
    return { estado, aviso: { nombre: NOMBRE_ALERTAS_LECTOR, clave: "parado", texto: `El lector de cada noche sigue detenido${desde ? `: lleva ${dias(Math.max(1, diasEntre(desde, ahora)))}, desde el ${fechaCorta(desde)}` : ""}. ${sin.codigo === "estado" ? "Volvió a encontrar el estado sin cuadrar" : "Volvió a encontrar un control"}: ${sin.detalle}.` } };
  }
  return { estado, aviso: null };
}

/**
 * C3, C5, C2, C1 y C6 · En cada vigilancia. `ultimaLectura` es la última escritura real de avisos (de cualquier lector).
 */
export function alVigilarLectura(
  e: EstadoAlertasLectura,
  ultimaLectura: Date | null,
  ahora: Date,
  grupos: Array<{ grupo: string; ultima: Date | null }> = [],
  lector: VistaLector = VISTA_LECTOR_VACIA,
): { estado: EstadoAlertasLectura; avisos: AvisoLectura[] } {
  const avisos: AvisoLectura[] = [];
  let estado = e;
  const detenido = lectorDetenido(lector);

  // C1 · el lector detenido (control o fusible). Abierto por el lector o por la vigilancia; se cierra con una corrida buena.
  {
    const r = pasoDeEpisodio(estado.parado, detenido, ahora);
    estado = { ...estado, parado: r.ep };
    const desde = fecha(r.ep?.desde ?? null);
    const motivo = lector.fusible ? `el fusible está puesto hasta el ${fechaHora(lector.fusible.hasta)} (${lector.fusible.motivo || "sin motivo"})` : lector.ultimaCorrida?.control ? `la última corrida encontró un control: ${lector.ultimaCorrida.control}` : "la última corrida encontró un control";
    if (r.paso === "nuevo") avisos.push({ nombre: NOMBRE_ALERTAS_LECTOR, clave: "parado", texto: `El lector de cada noche está detenido: ${motivo}. Mientras siga así no lee ni escribe nada.` });
    else if (r.paso === "repite") avisos.push({ nombre: NOMBRE_ALERTAS_LECTOR, clave: "parado", texto: `El lector de cada noche sigue detenido${desde ? `: lleva ${dias(Math.max(1, diasEntre(desde, ahora)))}, desde el ${fechaCorta(desde)}` : ""}. Ahora: ${motivo}.` });
    else if (r.paso === "resuelto") {
      const antes = fecha(e.parado?.desde ?? null);
      avisos.push({ nombre: NOMBRE_ALERTAS_LECTOR, clave: "parado-resuelto", resuelto: true, texto: `Resuelto: el lector de cada noche volvió a leer${antes ? ` tras ${dias(Math.max(1, diasEntre(antes, ahora)))} detenido (desde el ${fechaCorta(antes)})` : ""}.` });
    }
  }

  // C6 · la noche no corrió o quedó a medias. Con el interruptor apagado no es falla; con el lector detenido lo dice C1.
  {
    const n = lector.noche;
    const activa = !n || lector.apagado ? null : detenido === true ? null : n.leidas < n.total;
    const r = pasoDeEpisodio(estado.noche, activa, ahora, n ? n.dia.toISOString() : null);
    estado = { ...estado, noche: r.ep };
    if (n && (r.paso === "nuevo" || r.paso === "repite")) {
      const que = n.leidas === 0 ? `no corrió: 0 de ${n.total} rutas leídas` : `quedó a medias: ${n.leidas} de ${n.total} rutas leídas; las que faltan esperan a su noche de la semana siguiente`;
      const desde = fecha(r.ep!.desde);
      const lleva = r.paso === "repite" && desde ? ` Lleva ${dias(Math.max(1, diasEntre(desde, n.dia) + 1))} con noches sin completar, desde el ${fechaCorta(new Date(desde.getTime() + 12 * 3600e3))}.` : "";
      avisos.push({ nombre: NOMBRE_ALERTAS_LECTOR, clave: "noche", texto: `La noche ${n.noche} del lector (${fechaCorta(new Date(n.dia.getTime() + 12 * 3600e3))}) ${que}.${lleva}` });
    } else if (n && r.paso === "resuelto") {
      avisos.push({ nombre: NOMBRE_ALERTAS_LECTOR, clave: "noche-resuelto", resuelto: true, texto: `Resuelto: la noche ${n.noche} del lector se leyó completa (${n.total} de ${n.total} rutas).` });
    }
  }

  // C3 · sin escritura de avisos, venga del lector que venga. Con el lector detenido no se repite: lo dice C1.
  if (ultimaLectura) {
    const horas = (ahora.getTime() - ultimaLectura.getTime()) / 3600e3;
    const falla = horas > HORAS_NOCHE_SIN_LECTURA;
    const activa = falla && detenido === true && estado.sinLeer ? null : falla;
    const r = pasoDeEpisodio(estado.sinLeer, activa, ahora, ultimaLectura.toISOString());
    // Un episodio sin `desde` (el traducido del estado de antes del 14-dic) lo toma de la última escritura: así el
    // «resuelto» puede decir cuántos días duró.
    if (r.ep && !r.ep.desde && falla) r.ep = { ...r.ep, desde: ultimaLectura.toISOString() };
    estado = { ...estado, sinLeer: r.ep };
    if (r.paso === "nuevo" || r.paso === "repite") {
      const origen = lector.ultimaEscritura
        ? ` La última escritura del lector de cada noche (lector-noche) fue el ${fechaCorta(lector.ultimaEscritura)}.`
        : " Fue del lector anterior, que está en pausa; el lector de cada noche (lector-noche) todavía no escribe.";
      avisos.push({ nombre: NOMBRE_ALERTAS_LECTURA, clave: "sin-leer", texto: `No se escribe ningún aviso desde el ${fechaCorta(ultimaLectura)}: lleva ${dias(diasEntre(ultimaLectura, ahora))}.${origen} Cada aviso sigue en el mapa hasta 21 días desde su última lectura.` });
    } else if (r.paso === "resuelto") {
      const antes = fecha(e.sinLeer?.desde ?? null);
      avisos.push({ nombre: NOMBRE_ALERTAS_LECTURA, clave: "sin-leer-resuelto", resuelto: true, texto: `Resuelto: los avisos se volvieron a escribir el ${fechaHora(ultimaLectura)}${antes ? `, tras ${dias(diasEntre(antes, ultimaLectura))} sin escribir (desde el ${fechaCorta(antes)})` : ""}.` });
    }
    if (falla) {
      const salida = salidaDeLoLeido(ultimaLectura)!;
      const clave = ultimaLectura.toISOString();
      if (ahora.getTime() >= salida.getTime() - HORAS_AVISO_ANTES_DE_LA_SALIDA * 3600e3 && estado.topeDe !== clave) {
        estado = { ...estado, topeDe: clave };
        avisos.push({ nombre: NOMBRE_ALERTAS_LECTURA, clave: "tope", texto: `En 48 horas o menos lo leído el ${fechaCorta(ultimaLectura)} sale del mapa, de /deptos y de la asesoría (${fechaCorta(salida)}): sin una lectura nueva, desde ahí no queda ningún aviso.` });
      }
    } else estado = { ...estado, topeDe: null };
  }

  // C5 · los grupos de rutas atrasados.
  {
    const atrasados = grupos.filter((g) => !g.ultima || ahora.getTime() - g.ultima.getTime() > DIAS_GRUPO_SIN_LEER * 864e5);
    const r = pasoDeEpisodio(estado.grupos, atrasados.length > 0, ahora);
    estado = { ...estado, grupos: r.ep };
    if (r.paso === "nuevo" || r.paso === "repite") {
      const lista = atrasados.map((g) => (g.ultima ? `${g.grupo} (${fechaCorta(g.ultima)}, hace ${dias(diasEntre(g.ultima, ahora))})` : `${g.grupo} (nunca)`)).join(", ");
      avisos.push({ nombre: NOMBRE_ALERTAS_LECTURA, clave: "grupo-atrasado", texto: `${atrasados.length === 1 ? "Un grupo de rutas lleva" : `${atrasados.length} grupos de rutas llevan`} más de ${DIAS_GRUPO_SIN_LEER} días sin leerse: ${lista}. Sus avisos dejan el mapa a los 21 días de su última lectura.` });
    } else if (r.paso === "resuelto") {
      avisos.push({ nombre: NOMBRE_ALERTAS_LECTURA, clave: "grupo-atrasado-resuelto", resuelto: true, texto: `Resuelto: todos los grupos de rutas se leyeron en los últimos ${DIAS_GRUPO_SIN_LEER} días.` });
    }
  }
  return { estado, avisos };
}

/** C4 · La salud de la lectura para un vigilante externo: ok si leyó en las últimas 30 horas (no faltó ninguna noche). */
export function saludDeLectura(ultimaLectura: Date | null, ahora: Date): { ok: boolean } {
  if (!ultimaLectura) return { ok: false };
  return { ok: (ahora.getTime() - ultimaLectura.getTime()) / 3600e3 <= HORAS_NOCHE_SIN_LECTURA };
}
