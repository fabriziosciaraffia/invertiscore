// ─────────────────────────────────────────────────────────────────────────────
// LA SITUACIÓN DE LA PERSONA FRENTE AL DEPTO (rediseño 08-dic-2026, archivo aprobado › «Qué hace Franco depende de dónde está la persona
// respecto del depto que mira, no de la pregunta que escribe»). Una función pura lee del depto abierto dónde está la persona —abrió el
// informe sin firmar, firmó, o el depto lo trajo de afuera— y lo que cambia la respuesta dentro de eso (Buscar otra o Ajustar, en pausa,
// no avanzó, un acuerdo, el precio publicado cambió). El paso que Franco ofrece sale de aquí, no de la pregunta. Lo fija el tier
// FRANCO-DEPTO (§13).
// Lo que no se lee aquí: «no le alcanza» (depende del perfil: responder.ts › alcanza), «sin créditos» (la compra vuelve al mismo depto:
// la página), «vuelve otro día» (la memoria entre visitas, parte F, espera su SQL) y «firmó varios» (comparar entre los suyos).
// ─────────────────────────────────────────────────────────────────────────────
import type { DeptoAbierto } from "./depto-abierto";

/** Dónde está la persona respecto del depto. */
export type Principal = "informe" | "firmado" | "de_afuera";
/** Lo que cambia la respuesta dentro de la situación principal. */
export type Cambio = "buscar_otra" | "ajusta" | "pausa" | "no_avanza" | "acuerdo" | "precio_cambio";
export interface Situacion { principal: Principal; cambios: Cambio[] }

/** Las etapas en que ya hay un acuerdo (a firme, promesa, escritura, inscrito): el precio ya no está abierto. */
export const ETAPAS_ACUERDO: readonly string[] = ["en_firme", "promesa", "escritura", "inscrito"];
/** Desde qué diferencia el precio publicado «cambió» respecto del de las cifras (medio punto: el redondeo de la UF no cuenta). */
export const PRECIO_CAMBIO_MIN = 0.005;

type D = Pick<DeptoAbierto, "avisoId" | "firmado" | "veredicto" | "precioUF" | "publicadoUF"> & { siguiente?: { etapa: string; chip: string | null } | null };

/** El precio publicado hoy y el de las cifras, si difieren. */
export function precioCambio(d: D): { hoyUF: number; cifrasUF: number } | null {
  const hoy = d.publicadoUF, cif = d.precioUF;
  if (hoy == null || cif == null || !(hoy > 0) || !(cif > 0)) return null;
  return Math.abs(hoy - cif) / cif >= PRECIO_CAMBIO_MIN ? { hoyUF: hoy, cifrasUF: cif } : null;
}

export function situacionDe(d: D): Situacion {
  const principal: Principal = d.firmado ? "firmado" : !d.avisoId ? "de_afuera" : "informe";
  const cambios: Cambio[] = [];
  if (d.veredicto === "BUSCAR OTRA") cambios.push("buscar_otra");
  if (d.veredicto === "AJUSTA SUPUESTOS") cambios.push("ajusta");
  const et = d.firmado ? d.siguiente?.etapa ?? null : null;
  if (et === "en_pausa") cambios.push("pausa");
  if (et === "no_avanza") cambios.push("no_avanza");
  if (et && ETAPAS_ACUERDO.includes(et)) cambios.push("acuerdo");
  if (precioCambio(d)) cambios.push("precio_cambio");
  return { principal, cambios };
}

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

export const SITUACION_COPY = {
  /** Archivo › «La publicación cambió de precio»: lo dice antes de responder, una vez por depto, y con qué precio están las cifras. */
  precioCambio: (hoyUF: number, cifrasUF: number) => `Antes: hoy está publicado en UF ${miles(hoyUF)}, y las cifras del informe están hechas con UF ${miles(cifrasUF)}.`,
  /** Archivo › «Hay una oferta presentada o un acuerdo»: no simula el precio acordado como si siguiera abierto. */
  acuerdoPrecio: "Con el acuerdo, el precio ya no está abierto. Puedo simular otro pie o plazo.",
  /** Archivo › «El depto lo trajo de afuera»: explica y simula, pero no hay orden posible; compara con parecidos que sí se gestionan. */
  deAfueraAhora: "Este depto lo trajiste tú, así que no puedo gestionar su compra. Te muestro parecidos del mapa que sí puedo gestionar.",
} as const;

/** ¿Se puede ofrecer Invertir con Franco en esta situación? Solo a quien abrió el informe de un depto del mapa, sin firmar, y que conviene
 *  o se ajusta (en Buscar otra no se vende). */
export const ofreceInvertir = (s: Situacion): boolean => s.principal === "informe" && !s.cambios.includes("buscar_otra");
/** ¿El paso es mostrar parecidos? Buscar otra, el traído de afuera, y el firmado en pausa o que no avanzó (la alternativa más parecida). */
export const pasoParecidos = (s: Situacion): boolean =>
  s.cambios.includes("buscar_otra") || s.principal === "de_afuera" || s.cambios.includes("pausa") || s.cambios.includes("no_avanza");
