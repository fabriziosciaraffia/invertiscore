// ─────────────────────────────────────────────────────────────────────────────
// LOS SUPUESTOS DE FRANCO, EN UN SOLO LUGAR (base de la conversación, parte 1, 03-dic-2026; decisiones de Fabrizio sobre las dudas 3 y 4
// de docs/franco-operador/base-conversacion-fase0.md). Lo que Franco supone mientras la persona no lo ha dicho:
//   · el ESTIMADO (solo renta y pie): 30 años de plazo, sin deudas, con contrato y 80 % de financiamiento;
//   · el AFINADO (con edad y deudas): supone contrato y lo dice. Pregunta el tipo de renta solo si la persona nombra boletas, o si con
//     contrato le alcanza justo (con boletas dejaría de alcanzarle algo de lo que mira).
// Cambiar un supuesto es cambiar este archivo: la tarjeta, el tope y las pruebas leen de acá. Lo fija el tier FRANCO-BASE.
// ─────────────────────────────────────────────────────────────────────────────

/** Lo que Franco supone para el tope mientras no lo sepa. */
export const SUPUESTOS = {
  plazoAnios: 30,
  deudasCLP: 0,
  tipoRenta: "contrato",
  financiamiento: 80,
} as const;

/** La línea de la tarjeta que dice qué supuso, por dato. */
export const SUPUESTO_TEXTO = {
  edad: "a 30 años",
  deudas: "sin deudas",
  tipoRenta: "con contrato",
  financiamiento: "con 80 % de financiamiento",
} as const;
export type ClaveSupuesto = keyof typeof SUPUESTO_TEXTO;

/** El punto muerto: los segundos sin tocar ni escribir (config `franco_punto_muerto_s`; sin la clave, este valor). */
export const CLAVE_PUNTO_MUERTO = "franco_punto_muerto_s";
export const PUNTO_MUERTO_S_POR_DEFECTO = 40;
/** Respuestas seguidas de pura información (dudas contestadas sin que la persona avance) que cuentan como punto muerto. */
export const INFO_SEGUIDAS_PUNTO_MUERTO = 2;
/** Lee los segundos de config (texto); cualquier cosa rara vuelve al valor por defecto. */
export function puntoMuertoS(valor: unknown): number {
  const n = Number(String(valor ?? "").trim());
  return Number.isFinite(n) && n >= 10 && n <= 600 ? Math.round(n) : PUNTO_MUERTO_S_POR_DEFECTO;
}

/** Ofrecer afinar la búsqueda antes de pedir datos: solo si la zona tiene más que esto y la persona no ha empezado su perfil. */
export const MIN_PARA_OFRECER_AFINAR = 20;
