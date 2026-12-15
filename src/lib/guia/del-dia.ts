// ─────────────────────────────────────────────────────────────────────────────
// EL CORREO DEL DÍA (16-oct-2026, decisiones de Fabrizio): quien se registra por /deptos recibe, dentro de la hora y
// cualquiera sea su «cuándo», sus primeros deptos con la ficha chequeada. DESDE EL 20-oct-2026 ES PARA TODA CUENTA NUEVA,
// POR CUALQUIER PUERTA (el banner del informe, el ticket, la guía, /deptos, la página del invitado, Google, el enlace del
// correo): la misma cola, las mismas reglas (encolarPrimeraSeleccion, del-dia-servidor.ts). Va EN COLA para no romper el cupo de lecturas
// de ficha (30 GETs por hora entre todos, publicacion.ts): cada vuelta lee lo que el cupo deja y, si se copa, la vuelta
// siguiente sigue. Pasados MINUTOS_CUPO_DEL_DIA sin poder chequear, sale con lo que el prechequeo de la noche (o otra
// lectura de la semana) vio publicado y lo dice con la hora: «publicados al [hora]». Ese correo ES el semanal de esa
// semana: el lunes siguiente va solo si hay nuevos (semanal.ts › queEnviarSemanal).
// Vive en `semanal_selecciones` con `tipo` = 'del_dia': mismo token, misma página /semanal, mismo clic. Puro: lo prueba el
// tier PUERTA-B; la escritura y el envío, del-dia-servidor.ts y el cron correo-del-dia.
// ─────────────────────────────────────────────────────────────────────────────
import type { ReglaSemanal } from "./semanal";
import { AVISO_NUEVOS } from "./aviso-nuevos";

/** Pasado esto sin cupo, sale con lo que ya se sabe publicado (la promesa es «dentro de la hora»). */
export const MINUTOS_CUPO_DEL_DIA = 45;
/** GETs que una vuelta se permite (tres chequeos), dentro del tope por hora compartido. */
export const LECTURAS_POR_VUELTA_DEL_DIA = 6;
/** Cuántas vueltas de la cola, como mucho: con la vuelta cada 10 minutos, una hora y algo. */
export const VUELTAS_MAX_DEL_DIA = 8;
/** El correo del día acepta menos de tres: son sus primeros deptos, y con uno ya hay valor. Con negociables, como el
 *  semanal de renta larga. */
export const REGLA_DEL_DIA: ReglaSemanal = { conNegociables: true, aceptarMenos: true };

export type PasoDelDia = "enviar" | "esperar" | "enviar_lo_visto";

/**
 * Qué hace una vuelta con la selección del día. Armada o sin coincidencias → sale. Pendiente (faltó cupo para chequear):
 * espera la vuelta siguiente, salvo que ya pasó la hora (o las vueltas): entonces sale con lo visto publicado.
 */
export function pasoDelDia(p: { estado: "armada" | "pendiente" | "sin_match"; minutos: number; vueltas: number }): PasoDelDia {
  if (p.estado !== "pendiente") return "enviar";
  return p.minutos >= MINUTOS_CUPO_DEL_DIA || p.vueltas >= VUELTAS_MAX_DEL_DIA ? "enviar_lo_visto" : "esperar";
}

const horaChile = (d: Date) => d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });
const diaChile = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });

/** «hoy a las 03:12», «ayer a las 23:40», «el 14 de octubre a las 09:05»: cuándo se vio, en hora de Chile. */
/** La marca de un pin del mapa de Explorar: «Visto publicado hoy a las 03:12» (en «Tu selección» ya no va por tarjeta). */
export function marcaVisto(iso: string, ahora: Date = new Date()): string {
  return `Visto publicado ${cuandoSeVio(iso, ahora)}`;
}

/**
 * EL DÍA, DICHO DE VERDAD (05-nov-2026, auditoría de promesas parte 3): «hoy» solo si es de hoy en Chile (o sea, de las
 * últimas 24 horas); si no, «ayer» o «el martes 3». Lo usan «Apareció hoy» del aviso inmediato y «revisados hoy» del correo
 * del día, que decían «hoy» aunque el depto fuera de hace dos días.
 */
export function diaRelativo(iso: string, ahora: Date = new Date()): string {
  const d = new Date(iso);
  const hoy = diaChile(ahora), ese = diaChile(d), ayer = diaChile(new Date(ahora.getTime() - 864e5));
  if (ese === hoy) return "hoy";
  if (ese === ayer) return "ayer";
  return `el ${d.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", timeZone: "America/Santiago" })}`;
}

export function cuandoSeVio(iso: string, ahora: Date = new Date()): string {
  const d = new Date(iso);
  const hoy = diaChile(ahora), ese = diaChile(d), ayer = diaChile(new Date(ahora.getTime() - 864e5));
  if (ese === hoy) return `hoy a las ${horaChile(d)}`;
  if (ese === ayer) return `ayer a las ${horaChile(d)}`;
  return `el ${d.toLocaleDateString("es-CL", { day: "numeric", month: "long", timeZone: "America/Santiago" })} a las ${horaChile(d)}`;
}

// ── LA PRIMERA SELECCIÓN EN PANTALLA (20-oct-2026, regla de producto de Fabrizio): quien se registra ve sus deptos ahí
// mismo y es llevado a analizar uno. No espera. Al terminar «Estás dentro», por cualquier puerta, la pantalla muestra sus
// primeros deptos de la evaluación de anoche con el perfil que tenga —el derivado del informe en la puerta A, el de los
// chips en B y C—, cada uno con «Analizar este», y arriba «Tienes un análisis de regalo: elige uno». En la puerta A esa
// pantalla aparece SOBRE el informe (una hoja), sin sacar a la persona de ahí. Si el perfil no alcanza, se le piden los
// chips que falten en un toque y se arma. Las reglas puras viven acá; las prueba el tier PRIMERA-SELECCION. ──

/** Una cuenta cuenta como NUEVA —se encola su correo del día y se le abre la primera selección— si nació hace menos de
 *  esto. Quien entra con una cuenta de antes por el mismo camino (el código del banner) no vuelve a nacer. */
export const MINUTOS_CUENTA_NUEVA = 60;

export function esCuentaNueva(creadaAt: string | null | undefined, ahora: Date = new Date()): boolean {
  if (!creadaAt) return false;
  const t = Date.parse(creadaAt);
  if (!Number.isFinite(t)) return false;
  const edad = ahora.getTime() - t;
  return edad >= -60_000 && edad <= MINUTOS_CUENTA_NUEVA * 60_000;
}

/** El parámetro con que el callback le dice al informe que la persona acaba de entrar (Google, el enlace del correo). */
export const PARAM_RECIEN_DENTRO = "dentro";

/** El destino del callback: si la cuenta acaba de nacer y vuelve a un informe, con `?dentro=1`; si no, tal cual. */
export function destinoRecienDentro(dest: string, cuentaNueva: boolean): string {
  if (!cuentaNueva || !/^\/analisis\/[0-9a-f-]{36}(?:[/?#]|$)/i.test(dest)) return dest;
  const [ruta, hash = ""] = dest.split("#");
  const [camino, consulta = ""] = ruta.split("?");
  const q = new URLSearchParams(consulta);
  q.set(PARAM_RECIEN_DENTRO, "1");
  return `${camino}?${q.toString()}${hash ? `#${hash}` : ""}`;
}

/** La hoja sin deptos (20-oct-2026, Fabrizio): ni campos por pedir, ni revisando, ni un depto. Ahí la bajada —«Publicaciones
 *  vigentes…»— no va encima de «no hay uno»: queda solo el texto de «ninguno». */
export function hojaSinDeptos(d: { faltan: readonly unknown[]; items: readonly unknown[]; revisando: boolean } | null): boolean {
  return !!d && d.faltan.length === 0 && d.items.length === 0 && !d.revisando;
}

export type FaltaDelPerfil = "comuna" | "tipologia" | "rango";

/** Qué campos faltan para armar una selección: al menos una comuna, un dormitorio y un tope de precio. */
export function faltanDelPerfil(p: { comunas: string[]; dormitorios: number[]; precioMaxUf: number | null }): FaltaDelPerfil[] {
  const f: FaltaDelPerfil[] = [];
  if (p.comunas.length === 0) f.push("comuna");
  if (p.dormitorios.length === 0) f.push("tipologia");
  if (p.precioMaxUf == null || p.precioMaxUf <= 0) f.push("rango");
  return f;
}

/** Cuántas tarjetas se ven antes de «Ver los N que faltan» (mockup `2-estas-dentro.html`, 23-oct-2026). */
export const TARJETAS_A_LA_VISTA = 3;

/**
 * EL COPY DE «TU SELECCIÓN» (23-oct-2026, mockup `2-estas-dentro.html`, decisión de Fabrizio): el kicker, «Franco eligió
 * estos 5 deptos para tu búsqueda.», «Publicaciones vigentes y analizadas con tu perfil de búsqueda. Usa tu regalo en el
 * que más te interese.», las tarjetas numeradas con «Analizar este · usa tu regalo» y «Ver los 2 que faltan». Sin la marca
 * del chequeo por tarjeta ni lo del correo: lo dice la bajada.
 */
export const PRIMERA_SELECCION = {
  kicker: "Tu selección",
  /** El título, con cuántos eligió. */
  eligio: (n: number) => (n === 1 ? "Franco eligió este depto para tu búsqueda." : `Franco eligió estos ${n} deptos para tu búsqueda.`),
  /** Mientras no hay deptos que contar: buscando, revisando, sin ninguno o faltan campos. */
  tituloSinContar: "Tu selección",
  /** Bajo el título: con el regalo vivo, «Usa tu regalo…»; sin él, «Analiza el que más te interese.». */
  bajadaRegalo: "Publicaciones vigentes y analizadas con tu perfil de búsqueda. Usa tu regalo en el que más te interese.",
  bajada: "Publicaciones vigentes y analizadas con tu perfil de búsqueda. Elige el que más te interese.",
  /** El botón de cada tarjeta. */
  analizar: "Ver este depto",
  analizarRegalo: "Ver este depto · usa tu regalo",
  verMas: (n: number) => (n === 1 ? "Ver el que falta" : `Ver los ${n} que faltan`),
  faltan: "Para armar tu selección falta un dato:",
  armar: "Ver mis deptos",
  /** Ninguno conviene (sin la bajada, `hojaSinDeptos`: lo del correo lo dice este texto): */
  ninguno: `Para tu búsqueda no hay uno publicado que convenga por ahora. Dentro de la hora te llega al correo la confirmación. ${AVISO_NUEVOS}`,
  vecinas: "En tus comunas no hay uno hoy: estos son de comunas vecinas.",
  revisando: "Revisando uno por uno si siguen publicados…",
  cargando: "Buscando tus primeros deptos…",
  error: "No pudimos traer tus deptos. Intenta de nuevo.",
  reintentar: "Reintentar",
  /** La hoja sobre el informe (la puerta A). */
  seguirLeyendo: "Seguir leyendo los detalles",
  verDeNuevo: "Ver mis primeros deptos",
  cerrar: "Cerrar",
} as const;

/** El título de la selección: con deptos, cuántos eligió; si no, «Tu selección» a secas. */
export function tituloSeleccion(n: number): string {
  return n > 0 ? PRIMERA_SELECCION.eligio(n) : PRIMERA_SELECCION.tituloSinContar;
}

/**
 * CÓMO SE ANALIZA UNA TARJETA (28-oct-2026, decisión de Fabrizio: toda tarjeta de un depto en el dashboard tiene «Analizar
 * este», venga de la selección o del respaldo). «seleccion»: el depto quedó en la fila del día y la ruta lo valida por su
 * token. «respaldo»: los de la noche sin fila del día que escribir —la cuenta de antes, o la que ya recibió su correo del día
 * sin deptos—; la ruta lo analiza como un aviso evaluado, con el origen sintético (`respaldo: true`). null: no hay con qué
 * combinación. La cuenta de prueba entra igual que una real: lo que la deja fuera es el correo, nunca el botón (tiers
 * CUENTAS-PRUEBA y RESPALDO-MAPA).
 */
export type ComoAnalizar = "seleccion" | "respaldo";
export function comoAnalizarPrimero(d: { token: string | null; combinacion: unknown }, it: { enSeleccion?: boolean }): ComoAnalizar | null {
  if (!d.combinacion) return null;
  return d.token && it.enSeleccion ? "seleccion" : "respaldo";
}

/** ¿La tarjeta lleva «Analizar este»? Toda la que tenga con qué combinación analizarse (comoAnalizarPrimero). */
export function puedeAnalizarPrimero(d: { token: string | null; combinacion: unknown }, it: { enSeleccion?: boolean; yaNoConviene?: boolean }): boolean {
  // YA NO CONVIENE (corrección de la tanda 6 de la regla de Comprar, 15-dic-2026): sin botón para abrirlo.
  if (it.yaNoConviene === true) return false;
  return comoAnalizarPrimero(d, it) != null;
}

/** El botón de cada tarjeta: con el regalo por gastar, lo dice. */
export function textoAnalizar(usaRegalo: boolean): string {
  return usaRegalo ? PRIMERA_SELECCION.analizarRegalo : PRIMERA_SELECCION.analizar;
}

export const DEL_DIA = {
  /** `dia`: diaRelativo del chequeo más antiguo de lo que va (05-nov-2026): «hoy» solo si de verdad fue hoy. */
  asunto: (dia = "hoy") => `Tus primeros deptos, revisados ${dia}`,
  titular: (dia = "hoy") => `Tus primeros deptos, revisados ${dia}`,
  preencabezado: (n: number) => (n === 1 ? "El depto publicado que mejor resulta con lo que buscas." : `Los ${n} deptos publicados que mejor resultan con lo que buscas.`),
  introN: (n: number, busca: string, pie: string, plazo: number, negociar = 0, dia = "hoy") =>
    `${dia === "hoy" ? "Hoy, " : ""}${n === 1 ? "1 depto publicado" : `${n} deptos publicados`} como los que buscas —${busca}— ${n === 1 ? "resulta" : "resultan"} con un pie de ${pie}% y un plazo de ${plazo} años${
      negociar === 0 ? "" : negociar === 1 ? ", uno de ellos si lo negocias" : `, ${negociar} de ellos si los negocias`}.`,
  /** Desde ahora, el semanal (la presentación del primer correo). */
  semanal: "Desde ahora, cada lunes te mandamos los nuevos que convengan.",
  /** «Publicados al [hora]»: el chequeo más antiguo de lo que va en el correo. */
  publicadosAl: (cuando: string) => `Franco los vio publicados ${cuando}. Antes de visitar uno, confirma con quien lo publica que sigue disponible.`,
  regalo: "Te cargamos un crédito de regalo: úsalo en el depto que quieras.",
  vacioAsunto: "Hoy no encontré uno que convenga",
  vacio: `Hoy no encontré uno publicado que convenga con lo que buscas. ${AVISO_NUEVOS}`,
  vacioPerfil: "Si quieres buscar en otras comunas o con otro pie, cámbialo en tu perfil:",
} as const;
