// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DEL TOPE, UNA SOLA (decisión de Fabrizio, 27-nov-2026): la asesoría en el mapa e Invierte con Franco calculan hasta cuánto
// puede comprar una persona con ESTA cuenta, y ninguna otra. Sin dependencias: la usan capacidad.ts (asesoría) y perfil.ts (Invierte).
//   · El crédito que cabe en la renta: dividendo ≤ 25 % de la renta computable y dividendo + otras cuotas ≤ la carga máxima (40 %, o
//     35 % solo con boletas), al plazo que la edad permite (edad + plazo ≤ 75, tope 30), con la tasa del motor y sin seguros.
//   · LOS GASTOS DE LA COMPRA salen del bolsillo además del pie (camino «usado»: 3,88 % del precio desde el 30-nov-2026; antes 4,4 %).
//     Por eso:
//       tope por pie   = pie ÷ (pie % + gastos %)            → UF 600 ÷ 23,88 % = UF 2.512
//       tope por renta = (pie + crédito) ÷ (1 + gastos %)    → lo que hay (pie + crédito) paga el precio y los gastos
//       sin pie (menos de UF 300 o «Todavía no sé»): crédito ÷ 80 %, y el pie que hace falta es ese precio × 23,88 %.
//   · Gana el menor. Cada camino tiene su regla de pie y sus gastos; hoy existe uno solo.
// Lo fijan los tiers ASESORIA e INVIERTE-V2-E2.
// ─────────────────────────────────────────────────────────────────────────────

/** LOS GASTOS DE LA COMPRA POR CAMINO (decisión de Fabrizio, 30-nov-2026, tras verificar los gastos reales de una compra):
 *    · usado: 1,5 % en trámites del crédito (impuesto de timbres y estampillas, 0,8 % del crédito; notaría, conservador de bienes
 *      raíces, tasación y estudio de títulos: medido de 1,1 % a 1,6 % en usados) + 2,38 % de comisión de Franco (2 % + IVA), que se
 *      incluye aunque solo se pague si compra con Franco: es lo conservador. Total 3,88 % (antes 2 % + 2,38 % = 4,4 %).
 *    · nuevo: 1 % en trámites (timbres al 0,2 % en DFL-2 recién recibidos) y sin comisión al comprador (la paga la inmobiliaria).
 *      Todavía no hay flujo de nuevos: el parámetro queda listo para cuando exista. */
export const GASTOS_COMPRA = {
  usado: { tramitesPct: 1.5, comisionPct: 2.38 },
  nuevo: { tramitesPct: 1, comisionPct: 0 },
} as const;
const sumaPct = (g: { tramitesPct: number; comisionPct: number }) => Math.round((g.tramitesPct + g.comisionPct) * 100) / 100;

/** LOS CAMINOS DEL PIE. Usado: 20 % de pie al contado y los gastos de arriba (3,88 %).
 *  Un camino «nuevo» (pie en cuotas, bono pie) tendrá su propia regla de pie; sus gastos ya están en GASTOS_COMPRA.nuevo. */
export const CAMINOS = {
  usado: { piePct: 20, gastosPct: sumaPct(GASTOS_COMPRA.usado), forma: "contado" },
} as const;
export type Camino = keyof typeof CAMINOS;
export const CAMINO_DE_HOY: Camino = "usado";

export const DIVIDENDO_MAX_PCT = 25;
export const RENTA_COMPUTABLE_PCT = { contrato: 100, boletas: 70, ambas: 85 } as const;
// «Las dos» (01-dic-2026, decisión de Fabrizio): se cuenta el 85 % de la renta y la carga máxima es 40 %, como con contrato; antes
// también bajaba a 35 % (doble castigo). Solo boletas sigue en 70 % y 35 %.
export const CARGA_MAX_PCT = { contrato: 40, boletas: 35, ambas: 40 } as const;
export type TipoRenta = keyof typeof RENTA_COMPUTABLE_PCT;
export const PLAZO_MAX = 30;
export const EDAD_MAS_PLAZO_MAX = 75;
export const VERSION_REGLA = 3; // 3: gastos de un usado 3,88 % (30-nov-2026); 2: 4,4 % (27-nov-2026)

/** Lo que el pie tiene que cubrir, en % del precio: el pie del camino más sus gastos. */
export const pieMasGastosPct = (camino: Camino = CAMINO_DE_HOY): number => Math.round((CAMINOS[camino].piePct + CAMINOS[camino].gastosPct) * 100) / 100;

/** Un porcentaje como se escribe en los textos: coma decimal y sin ceros de más (3,88 · 23,88 · 20). */
export const pctTexto = (x: number): string => String(Math.round(x * 100) / 100).replace(".", ",");
/** El divisor del tope por renta como se escribe: 1 + gastos (1,0388). */
export const divisorRentaTexto = (camino: Camino = CAMINO_DE_HOY): string => String(Math.round((1 + CAMINOS[camino].gastosPct / 100) * 10000) / 10000).replace(".", ",");

/** La cuota de un crédito (sistema francés, sin seguros): la misma fórmula que calcDividendo. */
export function cuota(creditoCLP: number, tasaPct: number, plazoAnios: number): number {
  if (creditoCLP <= 0) return 0;
  const i = tasaPct / 100 / 12, n = plazoAnios * 12;
  return i === 0 ? creditoCLP / n : (creditoCLP * i) / (1 - Math.pow(1 + i, -n));
}
/** El crédito que paga una cuota (la inversa). */
export function creditoDeCuota(cuotaCLP: number, tasaPct: number, plazoAnios: number): number {
  if (cuotaCLP <= 0) return 0;
  const i = tasaPct / 100 / 12, n = plazoAnios * 12;
  return i === 0 ? cuotaCLP * n : (cuotaCLP * (1 - Math.pow(1 + i, -n))) / i;
}

export interface CreditoPorRenta { creditoUF: number; cuotaMaxCLP: number; rentaComputableCLP: number; cargaMaxPct: number; limitanDeudas: boolean }

/** El crédito que cabe en la renta. Con `rentas` (dos personas que suman renta, 01-dic-2026, decisión de Fabrizio): cada renta se cuenta
 *  con su tipo y se suman; la carga es la de contrato (40 %) si alguna tiene contrato, y 35 % solo si todas son solo boletas. */
export function creditoPorRentaRegla(p: { rentaCLP?: number; tipoRenta?: TipoRenta; rentas?: ReadonlyArray<{ rentaCLP: number; tipoRenta: TipoRenta }>; otrasCuotasCLP?: number; plazoAnios?: number; tasaPct: number; uf: number }): CreditoPorRenta {
  const rentas = p.rentas?.length ? p.rentas : [{ rentaCLP: p.rentaCLP ?? 0, tipoRenta: p.tipoRenta ?? "contrato" }];
  const rentaComp = rentas.reduce((s, r) => s + (Math.max(0, r.rentaCLP) * RENTA_COMPUTABLE_PCT[r.tipoRenta]) / 100, 0);
  const cargaMax = rentas.some((r) => r.tipoRenta !== "boletas") ? CARGA_MAX_PCT.contrato : CARGA_MAX_PCT.boletas;
  const porDividendo = (rentaComp * DIVIDENDO_MAX_PCT) / 100;
  const cuotaMax = Math.max(0, Math.min(porDividendo, (rentaComp * cargaMax) / 100 - Math.max(0, p.otrasCuotasCLP ?? 0)));
  const creditoUF = p.uf > 0 ? creditoDeCuota(cuotaMax, p.tasaPct, p.plazoAnios ?? PLAZO_MAX) / p.uf : 0;
  return { creditoUF, cuotaMaxCLP: cuotaMax, rentaComputableCLP: rentaComp, cargaMaxPct: cargaMax, limitanDeudas: cuotaMax < porDividendo };
}

export interface TopesDeCompra {
  /** Por la renta: (pie + crédito) ÷ (1 + gastos), o crédito ÷ 80 % sin pie. null sin crédito conocido. Sin redondear. */
  topeRentaUF: number | null;
  /** Por el pie: pie ÷ (pie % + gastos %). null sin pie. Sin redondear. */
  topePieUF: number | null;
  /** El menor (sin redondear); 0 si no hay con qué comprar. */
  topeUF: number;
  limita: "pie" | "renta" | null;
}

/** LOS DOS TOPES Y EL MENOR. `creditoUF` null = no se conoce la renta (solo pie). */
export function topesDeCompra(p: { pieUF: number | null; creditoUF: number | null; camino?: Camino; piePct?: number }): TopesDeCompra {
  const c = CAMINOS[p.camino ?? CAMINO_DE_HOY];
  // `piePct` (Parte A, 01-dic-2026): el pie del tramo según el financiamiento (20 % con 80, 15 % con 85, 10 % con 90).
  const g = c.gastosPct / 100, f = (p.piePct ?? c.piePct) / 100;
  const pie = p.pieUF == null ? null : Math.max(0, p.pieUF);
  const topePie = pie == null ? null : pie / (f + g);
  const topeRenta = p.creditoUF == null ? null : pie == null ? p.creditoUF / (1 - f) : (pie + p.creditoUF) / (1 + g);
  if (topePie == null && topeRenta == null) return { topeRentaUF: null, topePieUF: null, topeUF: 0, limita: null };
  if (topeRenta == null) return { topeRentaUF: null, topePieUF: topePie, topeUF: topePie!, limita: "pie" };
  if (topePie == null) return { topeRentaUF: topeRenta, topePieUF: null, topeUF: topeRenta, limita: "renta" };
  return { topeRentaUF: topeRenta, topePieUF: topePie, topeUF: Math.min(topePie, topeRenta), limita: topePie <= topeRenta ? "pie" : "renta" };
}

/** LOS TRAMOS DE PIE (Parte A, 01-dic-2026, decisión de Fabrizio): con financiamiento 80 % el pie es 20 %; con 85 %, 15 %; con 90 %, 10 %. */
export const FINANCIAMIENTOS = [80, 85, 90] as const;
export type Financiamiento = (typeof FINANCIAMIENTOS)[number];
export const FINANCIAMIENTO_POR_DEFECTO: Financiamiento = 80;
export const piePctDe = (f: Financiamiento): number => 100 - f;

/** EL TRAMO CON QUE SE EVALÚA UN DEPTO (regla por depto de la Parte A): la persona pone el pie más alto que puede; el depto va con el tramo
 *  más alto que su pie cubre (pie + gastos), 20 %, si no 15 % (con financiamiento 85 o 90), si no 10 % (con 90), y solo si el crédito
 *  que falta cabe en la renta. Un depto que alcanza al 20 % queda en el 20: con más financiamiento el conteo nunca baja. null si no alcanza. */
export function tramoDelDepto(p: { precioUF: number; pieUF: number; creditoUF: number | null; financiamiento: Financiamiento; camino?: Camino }): 20 | 15 | 10 | null {
  const g = CAMINOS[p.camino ?? CAMINO_DE_HOY].gastosPct / 100;
  const tramos = ([20, 15, 10] as const).filter((t) => t >= piePctDe(p.financiamiento));
  for (const t of tramos) {
    const pieOk = p.pieUF >= p.precioUF * (t / 100 + g);
    // El crédito que falta: el precio y los gastos menos TODO el pie que pone (la misma cuenta del tope por renta).
    const creditoOk = p.creditoUF == null || p.creditoUF >= p.precioUF * (1 + g) - p.pieUF;
    if (pieOk && creditoOk) return t;
  }
  return null;
}

/** El pie (con los gastos) que hace falta para comprar a un precio. */
export const pieNecesarioUF = (precioUF: number, camino: Camino = CAMINO_DE_HOY): number => (precioUF * pieMasGastosPct(camino)) / 100;
