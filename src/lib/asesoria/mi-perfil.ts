// ─────────────────────────────────────────────────────────────────────────────
// MI PERFIL DE INVERSIÓN (asesoría e2, lámina MovilLimpio del 30-nov-2026, decisiones de Fabrizio). Lo puro de la página
// /explorar/perfil y de las piezas nuevas del recorrido:
//   · las 5 etapas del recorrido («2 de 5» en la hoja, en vez de las tres etiquetas);
//   · la buena noticia: entre 90 y 99 % «9 de cada 10», con 100 % «todos»; bajo 80 % el slider con «Solo X de los Y…»;
//   · «Comprar con una segunda renta igual a la tuya», solo si sube el tope;
//   · «Lo que suele pedir el banco» por tipo de renta (corregido por Fabrizio: el banco NO pide el informe de la CMF; ese va aparte,
//     en «Para afinar tu perfil», con el enlace verificado el 30-nov-2026);
//   · «Ajustar mis números»: se conservan los elegidos que siguen calzando y se completa el resto (solo los del perfil: los deptos de
//     Invierte con Franco viven en inv_deptos y no se tocan);
//   · las respuestas guardadas vuelven como chips (tope_supuestos.chips; los perfiles de antes, desde los valores).
// ARREGLOS ANTES DEL MERGE (30-nov-2026, paseo del preview): UN SOLO PERFIL —la hoja ya no lo dibuja; al guardarlo se va a esta
// página—; la palanca dice de cuánto a cuánto y dónde; los pasos de la lupa según el tipo de renta; boletas, un solo dato (2 años;
// boletas de 6 meses para el banco).
// Lo fija el tier ASESORIA (§28 y §29).
// ─────────────────────────────────────────────────────────────────────────────
import type { Paso } from "./estado";
import {
  CHIPS_DEUDAS, CHIPS_EDAD, CHIPS_PIE, CHIPS_PREAPROBACION, CHIPS_RENTA, capacidad, numerosValidos, type Numeros, type TipoRenta,
} from "./capacidad";
import { miles, uf } from "./copy";

export const URL_MI_PERFIL = "/explorar/perfil";
/** «Ajustar mis números» desde la página: el mapa abre la hoja en la tarjeta de números, con las respuestas guardadas. */
export const PARAM_AJUSTE = "ajustar";
export const URL_AJUSTAR = `/explorar?asesoria=${PARAM_AJUSTE}`;
/** El botón de Franco de la página: el mapa con el chat abierto. */
export const PARAM_ABRIR = "abrir";
export const URL_ABRIR_CHAT = `/explorar?asesoria=${PARAM_ABRIR}`;
/** El informe de deudas de la CMF: verificado el 30-nov-2026 en el navegador (el portal de la CMF enlaza ahí «Conoce tu deuda»; se
 *  entra con ClaveÚnica). */
export const URL_CMF_DEUDAS = "https://conocetudeuda.cmfchile.cl/";

// ── LAS 5 ETAPAS ────────────────────────────────────────────────────────────
export const ETAPAS_TOTAL = 5;
const ETAPA: Record<Paso, number> = { gancho: 1, objetivo: 1, numeros: 2, formula: 2, proyecto: 3, aporte: 3, donde: 4, lupa: 4, cierre: 5, perfil: 5 };
export const etapaDe = (p: Paso): number => ETAPA[p];
export const textoEtapa = (p: Paso): string => `${etapaDe(p)} de ${ETAPAS_TOTAL}`;

// ── LA BUENA NOTICIA ────────────────────────────────────────────────────────
/** Cuántos de los que le alcanzan se pagan solos, en palabras: «todos» con 100 %, «9 de cada 10» entre 90 y 99 %, «k de cada 10». */
export function fraseSolos(solos: number, alcanzan: number): string {
  if (alcanzan <= 0) return "ninguno";
  if (solos >= alcanzan) return "todos";
  return `${Math.floor((solos / alcanzan) * 10)} de cada 10`;
}
export const textoBuenaNoticia = (solos: number, alcanzan: number): string =>
  `De los ${miles(alcanzan)} deptos que te alcanzan, ${fraseSolos(solos, alcanzan)} se pagan solos con el arriendo.`;
export const textoPocosSolos = (solos: number, alcanzan: number): string =>
  `Solo ${miles(solos)} de los ${miles(alcanzan)} se pagan solos. ¿Cuánto podrías poner al mes para ver más?`;

// ── EL CIERRE (§29.7) ───────────────────────────────────────────────────────
/** Al terminar la lupa: sin cuenta, la hoja de crear cuenta; con cuenta, el cierre (guarda el perfil y va a esta página). */
export const trasLaLupa = (sinCuenta: boolean): "registro" | "cierre" => (sinCuenta ? "registro" : "cierre");
/** «Ver en el mapa»: el mapa con la tarjeta de ese depto abierta (?a=, el mismo de un depto compartido). */
export const urlVerEnMapa = (avisoId: string): string => `/explorar?${new URLSearchParams({ a: avisoId })}`;

// ── LA PALANCA: DE CUÁNTO A CUÁNTO Y DÓNDE (§29.2) ──────────────────────────
/** Dónde se cuentan los deptos de la palanca: «en tus comunas» si eligió comunas, «cerca del metro» si eligió el metro, si no «en
 *  Santiago». */
export function lugarPalanca(modo: "comunas" | "rinde" | "metro" | "todas" | null, nComunas: number): string {
  if (modo === "metro") return "cerca del metro";
  return (modo === "comunas" || modo === "rinde") && nComunas > 0 ? "en tus comunas" : "en Santiago";
}
export const deDeptos = (desde: number, hasta: number, lugar: string): string =>
  `pasas de ${miles(desde)} a ${miles(hasta)} ${hasta === 1 ? "depto" : "deptos"} ${lugar}`;

// ── LA LUPA (§29.4) ─────────────────────────────────────────────────────────
const PASO_DEUDA = "Si tienes una deuda atrasada, ponte al día o repacta: el banco mira cómo vas pagando.";
const PASO_BOLETAS = "Con boletas, los bancos suelen pedir 2 años de actividad. Si llevas menos, sigue boleteando y declarando antes de pedir el crédito.";
const PASO_CMF = "Saca tu informe de deudas de la CMF para saber qué va a ver el banco. Es gratis con ClaveÚnica.";
/** En Mi perfil de inversión, «Antes de pedir el crédito» lleva solo el de la deuda (últimos ajustes, 30-nov-2026, §30.1): lo de
 *  boletas va en «Lo que suele pedir el banco» y la CMF en «Para afinar tu perfil»; cada cosa una sola vez. */
export const PASO_LUPA_PAGINA = PASO_DEUDA;
/** Los pasos antes de pedir el crédito, en el chat, con «Sí, algo»: el de boletas solo si su renta es por boletas o las dos. */
export function pasosLupa(t: TipoRenta): string[] {
  return t === "contrato" ? [PASO_DEUDA, PASO_CMF] : [PASO_DEUDA, PASO_BOLETAS, PASO_CMF];
}

// ── LA SEGUNDA RENTA ────────────────────────────────────────────────────────
/** El tope con una segunda renta igual a la suya (mismo pie y mismas deudas); null si no lo sube (lo frena el pie, o no hay cuota). */
export function topeOtraRenta(n: Numeros, cfg: { tasaPct: number; uf: number }): number | null {
  const hoy = capacidad(n, cfg).topeUF;
  const dos = capacidad(n, cfg, undefined, 2).topeUF;
  return dos > hoy ? dos : null;
}

// ── LO QUE SUELE PEDIR EL BANCO ─────────────────────────────────────────────
const DOCS_CONTRATO = ["Últimas 3 liquidaciones de sueldo", "Certificado de cotizaciones de AFP de 12 meses"] as const;
// Boletas, un solo dato en toda la app (§29.5): 2 años de actividad; para la carpeta, las boletas de los últimos 6 meses.
const DOCS_BOLETAS = ["2 últimas declaraciones de renta", "Boletas de los últimos 6 meses"] as const;
export function documentosBanco(t: TipoRenta): string[] {
  if (t === "contrato") return [...DOCS_CONTRATO];
  if (t === "boletas") return [...DOCS_BOLETAS];
  return [...DOCS_CONTRATO, ...DOCS_BOLETAS];
}

// ── AJUSTAR MIS NÚMEROS ─────────────────────────────────────────────────────
/** Los elegidos después de ajustar: primero los de antes que siguen calzando (en su orden), después los nuevos hasta completar. */
export function elegidosAjustados(previos: readonly string[], calzan: ReadonlySet<string>, nuevos: readonly string[], n = 3): string[] {
  const out = previos.filter((id) => calzan.has(id)).slice(0, n);
  for (const id of nuevos) { if (out.length >= n) break; if (!out.includes(id)) out.push(id); }
  return out;
}

/** Las respuestas guardadas como chips: las de tope_supuestos.chips si están; si no (perfiles de antes), desde los valores. */
export function chipsDePerfil(f: { tope_supuestos?: unknown; renta_liquida_clp?: unknown; tipo_renta?: unknown; rango_edad?: unknown; pie_uf?: unknown; otras_cuotas_clp?: unknown; preaprobado?: unknown }): Numeros | null {
  const guardados = (f.tope_supuestos as { chips?: unknown } | null)?.chips;
  if (numerosValidos(guardados as Partial<Numeros>)) return guardados as Numeros;
  const renta = CHIPS_RENTA.find((c) => c.valor === Number(f.renta_liquida_clp));
  const edad = CHIPS_EDAD.find((c) => c.rango === f.rango_edad && c.id !== "e1");
  const pie = CHIPS_PIE.find((c) => c.valor === Number(f.pie_uf ?? 0));
  const deudas = CHIPS_DEUDAS.find((c) => c.valor === Number(f.otras_cuotas_clp ?? 0));
  const pre = CHIPS_PREAPROBACION.find((c) => c.id === f.preaprobado);
  const n = { renta: renta?.id, tipoRenta: f.tipo_renta, edad: edad?.id, pie: pie?.id, deudas: deudas?.id, preaprobado: pre?.id };
  return numerosValidos(n) ? (n as Numeros) : null;
}

export const MI_PERFIL_COPY = {
  titulo: "Mi perfil de inversión",
  mapa: "Mapa",
  puedes: (tipo: string) => `${tipo} · Puedes comprar hasta aprox.`,
  // Sin pie (01-dic-2026, decisión de Fabrizio): en vez de «UF 0», una frase sin número.
  sinPieTope: "Con tu pie de hoy todavía no alcanza para un usado.",
  linea: (plazo: number, preaprobado: Numeros["preaprobado"]) =>
    `Crédito a ${plazo} años · ${preaprobado === "tengo" ? "con preaprobación" : preaprobado === "tramite" ? "preaprobación en trámite" : "sin preaprobación"}`,
  ajustar: "Ajustar mis números",
  tusDeptos: "Tus deptos",
  sinDeptos: "Hoy no hay deptos que calcen con tu perfil. Ajusta tus números o abre las zonas.",
  mejora: "Lo que mejora tu resultado",
  otraRenta: { t: "Comprar con una segunda renta igual a la tuya", c: (tope: number) => `hasta ${uf(tope)}` },
  masPie: { t: (pie: number) => `Con un pie de ${uf(pie)}`, c: (desde: number, hasta: number, lugar: string) => deDeptos(desde, hasta, lugar) },
  masAporte: { t: (a: number) => `Si pones hasta $${miles(a)} al mes`, c: (desde: number, hasta: number, lugar: string) => deDeptos(desde, hasta, lugar) },
  masPieTope: { t: (mas: number) => `Con ${uf(mas)} más de pie`, c: (tope: number) => `hasta ${uf(tope)}` },
  preaprobacion: { t: "Una preaprobación", c: "puedes ofertar" },
  banco: "Lo que suele pedir el banco",
  afinar: "Para afinar tu perfil",
  afinarTexto: "El banco va a revisar tus deudas. Saca antes tu informe de la CMF para saber qué va a ver.",
  afinarEnlace: "Sacar mi informe de la CMF",
  seguir: (n: number) => (n === 1 ? "Seguir con este depto" : "Seguir con estos deptos"),
  abrirChat: "Hablar con Franco",
  enMenu: "Mi perfil de inversión",
  // La hoja reabierta en el paso del perfil (§29.1): el perfil vive en la página, no en la hoja.
  listo: "Tu perfil de inversión está listo.",
  verPerfil: "Ver mi perfil",
} as const;
