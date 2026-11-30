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
// Lo fija el tier ASESORIA (§28).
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

// ── LA SEGUNDA RENTA ────────────────────────────────────────────────────────
/** El tope con una segunda renta igual a la suya (mismo pie y mismas deudas); null si no lo sube (lo frena el pie, o no hay cuota). */
export function topeOtraRenta(n: Numeros, cfg: { tasaPct: number; uf: number }): number | null {
  const hoy = capacidad(n, cfg).topeUF;
  const dos = capacidad(n, cfg, undefined, 2).topeUF;
  return dos > hoy ? dos : null;
}

// ── LO QUE SUELE PEDIR EL BANCO ─────────────────────────────────────────────
const DOCS_CONTRATO = ["Últimas 3 liquidaciones de sueldo", "Certificado de cotizaciones de AFP de 12 meses"] as const;
const DOCS_BOLETAS = ["2 últimas declaraciones de renta", "Boletas de los últimos 12 meses"] as const;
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
  const pie = CHIPS_PIE.find((c) => (c.valor == null ? f.pie_uf == null : c.valor === Number(f.pie_uf)));
  const deudas = CHIPS_DEUDAS.find((c) => c.valor === Number(f.otras_cuotas_clp ?? 0));
  const pre = CHIPS_PREAPROBACION.find((c) => c.id === f.preaprobado);
  const n = { renta: renta?.id, tipoRenta: f.tipo_renta, edad: edad?.id, pie: pie?.id, deudas: deudas?.id, preaprobado: pre?.id };
  return numerosValidos(n) ? (n as Numeros) : null;
}

export const MI_PERFIL_COPY = {
  titulo: "Mi perfil de inversión",
  mapa: "Mapa",
  puedes: (tipo: string) => `${tipo} · Puedes comprar hasta aprox.`,
  linea: (plazo: number, preaprobado: Numeros["preaprobado"]) =>
    `Crédito a ${plazo} años · ${preaprobado === "tengo" ? "con preaprobación" : preaprobado === "tramite" ? "preaprobación en trámite" : "sin preaprobación"}`,
  ajustar: "Ajustar mis números",
  tusDeptos: "Tus deptos",
  sinDeptos: "Hoy no hay deptos que calcen con tu perfil. Ajusta tus números o abre las zonas.",
  mejora: "Lo que mejora tu resultado",
  otraRenta: { t: "Comprar con una segunda renta igual a la tuya", c: (tope: number) => `hasta ${uf(tope)}` },
  masPie: { t: (pie: number) => `Con un pie de ${uf(pie)}`, c: (n: number) => (n === 1 ? "aparece 1 depto" : `aparecen ${miles(n)} deptos`) },
  masPieTope: { t: (mas: number) => `Con ${uf(mas)} más de pie`, c: (tope: number) => `hasta ${uf(tope)}` },
  preaprobacion: { t: "Una preaprobación", c: "puedes ofertar" },
  banco: "Lo que suele pedir el banco",
  afinar: "Para afinar tu perfil",
  afinarTexto: "El banco revisa tus deudas por su cuenta. Saca antes tu informe de la CMF para saber qué va a ver.",
  afinarEnlace: "Sacar mi informe de la CMF",
  seguir: (n: number) => (n === 1 ? "Seguir con este depto" : "Seguir con estos deptos"),
  abrirChat: "Hablar con Franco",
  enMenu: "Mi perfil de inversión",
} as const;
