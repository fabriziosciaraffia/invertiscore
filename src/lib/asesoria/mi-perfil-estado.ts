// ─────────────────────────────────────────────────────────────────────────────
// EL ESTADO DE MI PERFIL DE INVERSIÓN (paso 6 del recorrido, láminas 22 a 22e, 18-dic-2026; FASE 0 aprobada el mismo día). Puro: el
// servidor (mi-perfil-servidor.ts) lee la fila, la preaprobación y el universo y le pasa acá lo que hace falta.
//   · «N de 6» (decisiones 1 y 15): seis datos; uno con valor por defecto (`donde`, `preaprobado`) cuenta como «Falta» salvo que
//     `tope_supuestos.dicho` lo marque; el aporte NULL es «Falta», también el de la asesoría vieja; $0 es un dato.
//   · El camino al crédito (decisiones 4 y 10): 1 con un tope, 2 afinado, 3 solo con una preaprobación aprobada y vigente, 4 nunca por
//     ahora. «Estás aquí» en el primero sin hacer; con un «Sí» dicho sin documento, en el 3 sin visto.
//   · «Tu tope no cambia» siempre con su razón (decisión 7): el plazo más largo, el pie que limita o las cuotas que caben.
//   · «Qué te falta» (lámina 22e): solo los caminos que de verdad llegan al precio, verificados con la MISMA cuenta que dio el tope.
// Lo fija el tier MI-PERFIL §10.
// ─────────────────────────────────────────────────────────────────────────────
import { plazoDeEdad } from "./capacidad";
import type { PerfilTope } from "@/lib/franco-conversa/base/tope";

/** Los seis datos de «Tu perfil», en el orden de la lámina 22. */
export const DATOS_PERFIL = ["experiencia", "donde", "renta", "pie", "aporte", "preaprobado"] as const;
export type DatoPerfil = (typeof DATOS_PERFIL)[number];

const marcas = (sup: unknown): Record<string, unknown> => {
  const d = (sup && typeof sup === "object" ? (sup as { dicho?: unknown }).dicho : null) ?? null;
  return d && typeof d === "object" && !Array.isArray(d) ? (d as Record<string, unknown>) : {};
};

/** `tope_supuestos` con los datos marcados como respondidos (lo escriben el chat y la página al guardar). No toca lo demás. */
export function conDicho(sup: unknown, claves: readonly DatoPerfil[]): Record<string, unknown> {
  const s = { ...((sup && typeof sup === "object" && !Array.isArray(sup) ? sup : {}) as Record<string, unknown>) };
  s.dicho = { ...marcas(sup), ...Object.fromEntries(claves.map((k) => [k, true])) };
  return s;
}

/** Lo que falta de los seis, en su orden. `aprobada`: hay una preaprobación aprobada y vigente en los documentos. */
export function faltanDelPerfil(f: Record<string, unknown>, o: { aprobada: boolean }): DatoPerfil[] {
  const d = marcas(f.tope_supuestos);
  const dicho: Record<DatoPerfil, boolean> = {
    experiencia: f.experiencia === "primera" || f.experiencia === "uno" || f.experiencia === "varios",
    donde: d.donde === true || (Array.isArray(f.comunas) && f.comunas.length > 0),
    renta: f.renta_liquida_clp != null,
    pie: f.pie_uf != null,
    aporte: f.aporte_mensual_clp != null,
    preaprobado: d.preaprobado === true || o.aprobada || f.preaprobado === "tengo" || f.preaprobado === "tramite",
  };
  return DATOS_PERFIL.filter((k) => !dicho[k]);
}

// ── EL CAMINO AL CRÉDITO ──────────────────────────────────────────────────────
export interface PasosCamino { hechos: [boolean, boolean, boolean, boolean]; actual: 1 | 2 | 3 | 4 }
/** `afinado`: el tope de la conversación es «afinado» (edad y deudas dichas); `dijoQueTiene`: dijo «Sí» sin subir el documento. */
export function pasosDelCamino(o: { topeUF: number | null; afinado: boolean; aprobada: boolean; dijoQueTiene: boolean }): PasosCamino {
  // El camino va en orden: afinar no cuenta sin un tope estimado (revisión visual del 18-dic-2026: con las deudas dejando el tope en
  // cero, el paso 2 salía con visto y el 1 «Estás aquí»).
  const estimado = o.aprobada || (o.topeUF != null && o.topeUF > 0);
  const hechos: PasosCamino["hechos"] = [estimado, o.aprobada || (estimado && o.afinado), o.aprobada, false];
  if (!o.aprobada && o.dijoQueTiene && hechos[0]) return { hechos, actual: 3 };
  const i = hechos.findIndex((h) => !h);
  return { hechos, actual: (i + 1) as PasosCamino["actual"] };
}

// ── POR QUÉ NO CAMBIA ─────────────────────────────────────────────────────────
export type RazonIgual = "plazo" | "pie" | "margen";
/** La razón de «Tu tope no cambia» para un dato de «Para afinar», o null si no hay una que decir (entonces no se dice «no cambia»).
 *  `limita`: lo que limita el tope de hoy; `edad`: la edad dicha. */
export function razonNoCambia(dato: "deudas" | "renta2" | "edad", o: { limita: "pie" | "renta" | "deudas"; edad: number | null }): RazonIgual | null {
  if (dato === "edad" && o.edad != null && plazoDeEdad(o.edad) >= 30) return "plazo";
  if (o.limita === "pie") return "pie";
  if (dato === "deudas" && o.limita !== "deudas") return "margen";
  return null;
}

// ── QUÉ TE FALTA ──────────────────────────────────────────────────────────────
export type Camino = { k: "pie"; masUF: number; topeUF: number } | { k: "deudas"; topeUF: number } | { k: "renta"; masCLP: number; topeUF: number };

/** El menor `n` (entero, de 1 a `hasta`) con `llega(n)`; null si ni `hasta` llega. `llega` tiene que crecer con `n`. */
function menorQueLlega(hasta: number, llega: (n: number) => boolean): number | null {
  if (!llega(hasta)) return null;
  let lo = 1, hi = hasta;
  while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (llega(m)) hi = m; else lo = m + 1; }
  return lo;
}

/** Hasta tres caminos para llegar a `desdeUF` (el precio más bajo que conviene), solo los que llegan con la MISMA cuenta del tope
 *  (`topeDe`): juntar pie (a 10 UF), terminar de pagar las deudas y complementar renta (a $10.000). Con una aprobada, solo el pie (las
 *  deudas y la renta ya las miró el banco); a quien compra solo, no se le ofrece complementar. Sin renta y sin aprobada, ninguno: la cuenta
 *  no puede verificarlo. */
export function caminosParaLlegar(o: { pt: PerfilTope; desdeUF: number; topeDe: (p: PerfilTope) => number | null; aprobada: boolean; compraSolo: boolean }): Camino[] {
  const { pt, desdeUF: Y, topeDe } = o;
  const llega = (p: PerfilTope) => { const t = topeDe(p); return t != null && t >= Y; };
  const out: Camino[] = [];
  const pie0 = Math.max(0, pt.pieUF ?? 0);
  const pasosPie = menorQueLlega(Math.ceil((Y * 1.3) / 10), (n) => llega({ ...pt, pieUF: pie0 + n * 10 }));
  if (pasosPie != null) out.push({ k: "pie", masUF: pasosPie * 10, topeUF: topeDe({ ...pt, pieUF: pie0 + pasosPie * 10 })! });
  if (o.aprobada) return out;
  if ((pt.deudasCLP ?? 0) > 0 && llega({ ...pt, deudasCLP: 0 })) out.push({ k: "deudas", topeUF: topeDe({ ...pt, deudasCLP: 0 })! });
  if (!o.compraSolo) {
    const conRenta = (n: number): PerfilTope => ({ ...pt, renta2CLP: (pt.renta2CLP ?? 0) + n * 10_000, tipoRenta2: pt.tipoRenta2 ?? "contrato" });
    const pasosRenta = menorQueLlega(2_000, (n) => llega(conRenta(n)));
    if (pasosRenta != null) out.push({ k: "renta", masCLP: pasosRenta * 10_000, topeUF: topeDe(conRenta(pasosRenta))! });
  }
  return out.slice(0, 3);
}

// ── EL ESTADO DE LA PÁGINA ────────────────────────────────────────────────────
/** «y estás cerca»: el precio más bajo que conviene, a menos de este tanto del tope por encima. */
export const CERCA_PCT = 0.3;
export interface DesdeConviene { precioUF: number; alcance: "comunas" | "mapa"; sinEnComunas: boolean }
export type EstadoPagina =
  | { k: "medias"; faltan: DatoPerfil[] }
  | { k: "no_alcanza"; topeUF: number | null; desde: DesdeConviene | null; cerca: boolean; caminos: Camino[] }
  | { k: "con_tope" };

/** A medias solo cuando falta un dato del tope (`faltaParaTope`: el pie, o lo que recibe sin una aprobada); con tope, la tarjeta del tope
 *  y la lista dice «Falta». «Hoy todavía no te alcanza» con el pie en cero, con el tope en cero (sin cifra: nunca «UF 0») o sin deptos
 *  que convienen dentro; lo demás, con tope. */
export function estadoDePagina(o: { faltan: DatoPerfil[]; faltaParaTope: boolean; topeUF: number | null; dentro: number | null; desde: DesdeConviene | null; caminos: Camino[] }): EstadoPagina {
  if (o.faltaParaTope) return { k: "medias", faltan: o.faltan };
  if (o.topeUF != null && o.topeUF > 0 && (o.dentro ?? 0) > 0) return { k: "con_tope" };
  const topeUF = o.topeUF != null && o.topeUF > 0 ? o.topeUF : null;
  const cerca = topeUF != null && o.desde != null && o.desde.precioUF - topeUF < CERCA_PCT * topeUF;
  return { k: "no_alcanza", topeUF, desde: o.desde, cerca, caminos: o.caminos };
}
