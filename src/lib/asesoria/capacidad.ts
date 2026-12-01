// ─────────────────────────────────────────────────────────────────────────────
// LA CAPACIDAD DE LA ASESORÍA (27-nov-2026, entrega 1 de «la asesoría en el mapa», decisiones de Fabrizio). Corre en el NAVEGADOR:
// la renta, las deudas, el pie y la edad no salen de él sin cuenta. Encima de la regla de Invierte (perfil.ts › REGLA_TOPE: pie
// 20 %, dividendo ≤ 25 %), con lo que pregunta la tarjeta «Tus números»:
//   · la renta computable: con contrato el 100 %, con boletas el 70 %, con las dos el 85 % (constantes con nombre: es una
//     estimación y el perfil lo dice);
//   · la carga total (dividendo + deudas): 40 %, o 35 % solo con boletas («Las dos»: 40 % desde el 01-dic-2026);
//   · el plazo según la edad: edad + plazo ≤ 75 con la edad más alta del rango, tope 30 → hasta 39: 30 · 40–49: 25 · 50–54: 20 ·
//     55+: 15;
//   · cada chip con su valor MÁS BAJO, salvo las deudas, que van con el MÁS ALTO (decisión del 27-nov-2026); la cifra se muestra
//     como «hasta aprox.»;
//   · el pie «menos de UF 300» se calcula por pie como los demás, con 0 si no escribe su monto (01-dic-2026; antes salía solo de la
//     renta y daba un tope mayor que «+UF 900»); «Lo pagaría en cuotas» guarda la cuota y no calcula ningún tope de nuevos;
//   · CINCO TRAMOS por pregunta y el más alto ABIERTO (01-dic-2026): con el monto escrito manda el monto (también en «< UF 300»).
// Lo fija el tier ASESORIA.
// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA ES UNA SOLA (27-nov-2026): la del módulo compartido con Invierte (src/lib/tope/regla.ts), con los gastos de la compra.
import {
  CAMINOS, CAMINO_DE_HOY, CARGA_MAX_PCT, DIVIDENDO_MAX_PCT, EDAD_MAS_PLAZO_MAX, FINANCIAMIENTO_POR_DEFECTO, FINANCIAMIENTOS, PLAZO_MAX, RENTA_COMPUTABLE_PCT, creditoDeCuota, creditoPorRentaRegla,
  cuota, pieMasGastosPct, piePctDe, topesDeCompra, type Camino, type Financiamiento, type TipoRenta,
} from "@/lib/tope/regla";
export { FINANCIAMIENTOS, FINANCIAMIENTO_POR_DEFECTO };
export type { Financiamiento };
export { CAMINOS, CAMINO_DE_HOY, CARGA_MAX_PCT, DIVIDENDO_MAX_PCT, EDAD_MAS_PLAZO_MAX, PLAZO_MAX, RENTA_COMPUTABLE_PCT, creditoDeCuota, cuota, pieMasGastosPct };
export type { Camino, TipoRenta };
/** El pie del camino de hoy (sin gastos): el banco financia el 80 %. */
export const PIE_PCT = CAMINOS[CAMINO_DE_HOY].piePct;

export type RangoEdad = "hasta_39" | "40_49" | "50_54" | "55_mas";

// ── LOS CHIPS DE «TUS NÚMEROS» (lámina P3Numeros; cinco tramos desde el 01-dic-2026, decisión de Fabrizio) ──────────
/** La renta líquida al mes, en millones (la unidad va en el título). El primero no tiene piso: se calcula con RENTA_SIN_PISO. */
export const RENTA_SIN_PISO = 1_000_000;
export const CHIPS_RENTA = [
  { id: "r1", texto: "< 1,5", valor: RENTA_SIN_PISO },
  { id: "r2", texto: "1,5–2,5", valor: 1_500_000 },
  { id: "r3", texto: "2,5–3,5", valor: 2_500_000 },
  { id: "r4", texto: "3,5–6", valor: 3_500_000 },
  { id: "r5", texto: "+6", valor: 6_000_000 },
] as const;
export const CHIPS_TIPO_RENTA = [
  { id: "contrato", texto: "Contrato" },
  { id: "boletas", texto: "Boletas" },
  { id: "ambas", texto: "Las dos" },
] as const;
/** La edad: el rango de la lámina «50+» se parte en dos porque el plazo cambia a los 55. */
export const CHIPS_EDAD = [
  { id: "e1", texto: "< 30", rango: "hasta_39", edadMax: 29 },
  { id: "e2", texto: "30–39", rango: "hasta_39", edadMax: 39 },
  { id: "e3", texto: "40–49", rango: "40_49", edadMax: 49 },
  { id: "e4", texto: "50–54", rango: "50_54", edadMax: 54 },
  { id: "e5", texto: "55+", rango: "55_mas", edadMax: 60 },
] as const;
/** El pie ahorrado, en UF (la unidad va en el título). «< 300» vale 0 si no escribe su monto: sin pie no hay tope de usados. */
export const CHIPS_PIE = [
  { id: "p1", texto: "< 300", valor: 0 },
  { id: "p2", texto: "300–600", valor: 300 },
  { id: "p3", texto: "600–900", valor: 600 },
  { id: "p4", texto: "900–2.000", valor: 900 },
  { id: "p5", texto: "+2.000", valor: 2000 },
] as const;
/** «Lo pagaría en cuotas» (01-dic-2026): no es un tramo (la palanca no lo ofrece como un pie mayor); pie 0 y la pregunta de la cuota. */
export const CHIP_PIE_CUOTAS = { id: "pc", texto: "Lo pagaría en cuotas" } as const;
/** Cuánto podría poner al mes para el pie (solo con «Lo pagaría en cuotas», o al ajustar). El último, abierto. */
export const CHIPS_CUOTA = [
  { id: "c1", texto: "$100 mil", valor: 100_000 },
  { id: "c2", texto: "$200 mil", valor: 200_000 },
  { id: "c3", texto: "$300 mil", valor: 300_000 },
  { id: "c4", texto: "+$500 mil", valor: 500_000 },
] as const;
/** Las deudas al mes (con dividendos), con el valor MÁS ALTO de cada rango. El último no tiene techo: DEUDA_SIN_TECHO (o lo que escriba). */
// $600.000 desde el 01-dic-2026 (decisión de Fabrizio; antes $750.000): el piso más un 20 %. Con el chip abierto, lo que escriba.
export const DEUDA_SIN_TECHO = 600_000;
export const CHIPS_DEUDAS = [
  { id: "d0", texto: "Ninguna", valor: 0 },
  { id: "d1", texto: "< $200 mil", valor: 200_000 },
  { id: "d2", texto: "$200–500 mil", valor: 500_000 },
  { id: "d3", texto: "+$500 mil", valor: DEUDA_SIN_TECHO },
] as const;
/** Los chips que dejan escribir el monto exacto (opcional): el más alto de renta, pie, deudas y cuota, y «< UF 300». */
export const ABIERTOS = { renta: ["r5"], pie: ["p1", "p5"], deudas: ["d3"], cuota: ["c4"] } as const;
export type ClaveMonto = keyof typeof ABIERTOS;
/** El rango que acepta el monto escrito en cada chip abierto; fuera de él, manda el valor del chip. */
export const RANGO_MONTO: Record<string, { min: number; max: number }> = {
  r5: { min: 6_000_000, max: 100_000_000 },
  // «< 300» pide el monto (01-dic-2026): de 1 a 299. Sin pie, «Lo pagaría en cuotas».
  p1: { min: 1, max: 299 },
  p5: { min: 2000, max: 100_000 },
  d3: { min: 500_000, max: 20_000_000 },
  c4: { min: 500_000, max: 20_000_000 },
};
/** `edad` (años, la pregunta propia desde el 01-dic-2026) y `renta2` (la renta líquida de quien suma, en pesos). */
export interface Montos { renta?: number; pie?: number; deudas?: number; cuota?: number; edad?: number; renta2?: number }
export const CHIPS_PREAPROBACION = [
  { id: "tengo", texto: "Sí" },
  { id: "tramite", texto: "En trámite" },
  { id: "no", texto: "No" },
] as const;

export type IdRenta = (typeof CHIPS_RENTA)[number]["id"];
export type IdEdad = (typeof CHIPS_EDAD)[number]["id"];
export type IdPie = (typeof CHIPS_PIE)[number]["id"] | typeof CHIP_PIE_CUOTAS.id;
export type IdCuota = (typeof CHIPS_CUOTA)[number]["id"];
export type IdDeudas = (typeof CHIPS_DEUDAS)[number]["id"];
export type Preaprobado = (typeof CHIPS_PREAPROBACION)[number]["id"];

export interface Numeros {
  renta: IdRenta;
  tipoRenta: TipoRenta;
  edad: IdEdad;
  pie: IdPie;
  deudas: IdDeudas;
  preaprobado: Preaprobado;
  /** Cuánto podría poner al mes para el pie (obligatoria con «Lo pagaría en cuotas»; opcional al ajustar). */
  cuota?: IdCuota;
  /** Los montos escritos (desde el 01-dic-2026, en cualquier tramo: el chip es el atajo y el monto manda). */
  montos?: Montos;
  /** Cuánto financia el banco (Parte A): 80 % si no lo dice. */
  financiamiento?: Financiamiento;
  /** Compra solo o suma la renta de alguien (01-dic-2026). Con «dos», `montos.renta2` y `tipoRenta2` son obligatorios. */
  compra?: "solo" | "dos";
  tipoRenta2?: TipoRenta;
}
/** Las seis preguntas de siempre (la cuota y los montos no cuentan en «N de 6»). */
export const PREGUNTAS_NUMEROS = ["renta", "tipoRenta", "edad", "pie", "deudas", "preaprobado"] as const;

const de = <T extends { id: string }>(xs: readonly T[], id: string): T | null => xs.find((x) => x.id === id) ?? null;

/** ¿Están las seis respuestas, y son de la lista? */
export function numerosValidos(n: Partial<Record<keyof Numeros, unknown>> | null | undefined): n is Numeros {
  if (!n) return false;
  const cuotaOk = n.cuota == null || !!de(CHIPS_CUOTA, String(n.cuota));
  return !!de(CHIPS_RENTA, String(n.renta)) && !!de(CHIPS_TIPO_RENTA, String(n.tipoRenta)) && !!de(CHIPS_EDAD, String(n.edad))
    && pieListo(n as Partial<Numeros>) && cuotaOk && !!de(CHIPS_DEUDAS, String(n.deudas)) && !!de(CHIPS_PREAPROBACION, String(n.preaprobado))
    && (n.financiamiento == null || (FINANCIAMIENTOS as readonly unknown[]).includes(n.financiamiento))
    && (n.compra !== "dos" || (!!de(CHIPS_TIPO_RENTA, String(n.tipoRenta2)) && typeof (n.montos as Montos | undefined)?.renta2 === "number" && ((n.montos as Montos).renta2 ?? 0) > 0));
}

/** ¿EL PIE ESTÁ COMPLETO? Un tramo; «< UF 300» con su monto de 1 a 299 (01-dic-2026: sin él, alguien con UF 250 quedaba sin deptos);
 *  «Lo pagaría en cuotas» con su cuota. Lo usan la validación y el contador «N de 6» (que no dice completo si falta algo del pie). */
export function pieListo(n: Partial<Numeros>): boolean {
  if (n.pie === CHIP_PIE_CUOTAS.id) return !!n.cuota && !!de(CHIPS_CUOTA, String(n.cuota));
  if (!de(CHIPS_PIE, String(n.pie))) return false;
  if (n.pie !== "p1") return true;
  const m = n.montos?.pie;
  return typeof m === "number" && m >= RANGO_MONTO.p1.min && m <= RANGO_MONTO.p1.max;
}

/** Los montos que valen: números no negativos de las cuatro claves, y solo los de un chip ABIERTO elegido (un monto que quedó de
 *  otro chip no se guarda: es un dato que la persona ya no dice). Fuera de rango, manda igual el valor del chip. */
export function montosLimpios(m: unknown, chips?: Partial<Record<ClaveMonto, unknown>>): Montos | undefined {
  if (!m || typeof m !== "object") return undefined;
  const out: Montos = {};
  for (const k of ["renta", "pie", "deudas", "cuota"] as const) {
    const v = (m as Record<string, unknown>)[k];
    // Desde el 01-dic-2026 el monto vale en cualquier tramo: se guarda si cae en el del chip elegido (sin chip, como antes).
    const r = chips ? rangoDeChip(k, String(chips[k])) : null;
    if (chips && (!r || typeof v !== "number" || v < r.min || v > r.max)) continue;
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[k] = Math.round(v);
  }
  // La edad (la pregunta propia) y la renta de quien suma.
  const edad = (m as Record<string, unknown>).edad, renta2 = (m as Record<string, unknown>).renta2;
  if (typeof edad === "number" && Number.isFinite(edad) && edad >= 18 && edad <= 100) out.edad = Math.round(edad);
  if (typeof renta2 === "number" && Number.isFinite(renta2) && renta2 > 0 && renta2 <= 100_000_000) out.renta2 = Math.round(renta2);
  return Object.keys(out).length ? out : undefined;
}

/** El valor de una pregunta: el monto escrito si cae en el rango de su chip; si no, el valor del chip. Desde el 01-dic-2026 la persona
 *  escribe el monto directo y el chip se deduce de él (chipDeMonto), así que el monto manda en cualquier tramo, no solo en los abiertos. */
const LISTAS = { renta: CHIPS_RENTA, pie: CHIPS_PIE, deudas: CHIPS_DEUDAS, cuota: CHIPS_CUOTA } as const;
export function rangoDeChip(k: ClaveMonto, id: string): { min: number; max: number } | null {
  if (RANGO_MONTO[id]) return RANGO_MONTO[id];
  const xs = LISTAS[k] as ReadonlyArray<{ id: string; valor: number }>;
  const i = xs.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const min = i === 0 ? 0 : xs[i].valor;
  return { min, max: i + 1 < xs.length ? xs[i + 1].valor - 1 : Number.MAX_SAFE_INTEGER };
}
/** El chip que corresponde a un monto escrito (el tramo que lo contiene). */
export function chipDeMonto(k: ClaveMonto, monto: number): string | null {
  const xs = LISTAS[k] as ReadonlyArray<{ id: string; valor: number }>;
  for (const x of xs) { const r = rangoDeChip(k, x.id); if (r && monto >= r.min && monto <= r.max) return x.id; }
  return null;
}
function valorDe(k: ClaveMonto, id: string, valorChip: number, montos: Montos | undefined): number {
  const m = montos?.[k];
  const r = rangoDeChip(k, id);
  return r && m != null && m >= r.min && m <= r.max ? m : valorChip;
}
/** El chip de edad que corresponde a una edad escrita. */
export function chipDeEdad(edad: number): IdEdad {
  return (CHIPS_EDAD.find((c, i) => edad <= c.edadMax || i === CHIPS_EDAD.length - 1) ?? CHIPS_EDAD[CHIPS_EDAD.length - 1]).id;
}

/** El plazo que la edad permite: edad + plazo ≤ 75 con la edad más alta del rango, tope 30, en pasos de 5 años. */
export function plazoDeEdad(edadMax: number): number {
  const libre = EDAD_MAS_PLAZO_MAX - edadMax;
  return Math.max(5, Math.min(PLAZO_MAX, Math.floor(libre / 5) * 5));
}

/** El rango de edad que se guarda y su plazo. */
export function edadDeChip(id: IdEdad): { rango: RangoEdad; plazo: number } {
  const c = de(CHIPS_EDAD, id)!;
  // 55+: la edad más alta del rango no existe; la regla de Fabrizio le da 15 años.
  return { rango: c.rango, plazo: c.rango === "55_mas" ? 15 : plazoDeEdad(c.edadMax) };
}

export type Limita = "pie" | "renta" | "deudas";

export interface Capacidad {
  /** El camino con que se calculó el pie (hoy, siempre «usado»). */
  camino: Camino;
  /** Cuánto financia el banco (Parte A): 80, 85 o 90 %. */
  financiamiento: Financiamiento;
  /** Hasta cuánto puede comprar, en UF, redondeado hacia abajo a 10 (se muestra «hasta aprox.»): el menor de los dos topes. 0 si las
   *  deudas no dejan cuota. */
  topeUF: number;
  /** LOS DOS TOPES, por separado (se guardan los dos en el perfil), con los gastos de la compra: el de la renta ((pie + crédito) ÷
   *  (1 + gastos), o crédito ÷ 80 % sin pie) y el del pie (pie ÷ (20 % + gastos); null con menos de UF 300). Redondeados hacia abajo a 10: son las
   *  MISMAS cifras que muestra la fórmula (una sola cifra, un solo redondeo). */
  topeRentaUF: number;
  topePieUF: number | null;
  limita: Limita;
  /** El pie con que se calculó (0 sin pie: «< UF 300» sin monto o «Lo pagaría en cuotas»). */
  pieUF: number;
  /** Lo que podría poner al mes para el pie (null si no lo dijo). No calcula ningún tope de nuevos: se guarda para el cruce. */
  cuotaPieCLP: number | null;
  /** El tope sin las deudas, solo cuando las deudas son lo que limita («Sin esas deudas: UF X»). */
  topeSinDeudasUF: number | null;
  /** Por la renta (= topeRentaUF). */
  porRentaUF: number;
  creditoUF: number;
  /** Por el pie (= topePieUF). */
  porPieUF: number | null;
  plazo: number;
  rangoEdad: RangoEdad;
  tasaPct: number;
  rentaCLP: number;
  rentaComputableCLP: number;
  rentaComputablePct: number;
  cargaMaxPct: number;
  deudasCLP: number;
  /** La cuota máxima que deja la regla (25 % y la carga). */
  cuotaMaxCLP: number;
  /** El dividendo al tope y la carga que deja (dividendo + deudas) / renta computable, en %. */
  dividendoCLP: number;
  cargaPct: number;
}

const abajo10 = (x: number) => Math.max(0, Math.floor(x / 10) * 10);

/** `rentas`: cuántas rentas iguales a la suya (2 = «con una segunda renta igual a la tuya», asesoría e2, 30-nov-2026). Las deudas y el
 *  pie no cambian. */
export function capacidad(n: Numeros, cfg: { tasaPct: number; uf: number }, camino: Camino = CAMINO_DE_HOY, rentas: 1 | 2 = 1): Capacidad {
  const rentaPropia = valorDe("renta", n.renta, de(CHIPS_RENTA, n.renta)!.valor, n.montos);
  // La segunda renta (01-dic-2026): la de quien suma, con su tipo; `rentas: 2` (la herramienta del chat) sigue suponiendo una igual.
  const renta2 = n.compra === "dos" && n.montos?.renta2 ? n.montos.renta2 : 0;
  const renta = rentaPropia * rentas + renta2;
  const deudas = valorDe("deudas", n.deudas, de(CHIPS_DEUDAS, n.deudas)!.valor, n.montos);
  // La edad escrita da el plazo exacto (edad + plazo ≤ 75); sin ella, el chip (con la edad más alta de su rango).
  const { rango } = edadDeChip(n.edad);
  const plazo = typeof n.montos?.edad === "number" && n.montos.edad >= 18 ? plazoDeEdad(n.montos.edad) : edadDeChip(n.edad).plazo;
  const financiamiento: Financiamiento = n.financiamiento ?? FINANCIAMIENTO_POR_DEFECTO;
  const listaRentas = [{ rentaCLP: rentaPropia * rentas, tipoRenta: n.tipoRenta }, ...(renta2 ? [{ rentaCLP: renta2, tipoRenta: n.tipoRenta2 ?? "contrato" }] : [])];
  const cr = creditoPorRentaRegla({ rentas: listaRentas, otrasCuotasCLP: deudas, plazoAnios: plazo, tasaPct: cfg.tasaPct, uf: cfg.uf });
  const chipPie = de(CHIPS_PIE, n.pie);
  const pieUF = chipPie ? valorDe("pie", n.pie, chipPie.valor, n.montos) : 0;
  const chipCuota = n.cuota ? de(CHIPS_CUOTA, n.cuota) : null;
  const cuotaPieCLP = chipCuota ? valorDe("cuota", chipCuota.id, chipCuota.valor, n.montos) : null;
  const t = topesDeCompra({ pieUF, creditoUF: cr.creditoUF, camino, piePct: piePctDe(financiamiento) });
  const sinCuota = cr.creditoUF <= 0;
  const topeRenta = sinCuota ? 0 : abajo10(t.topeRentaUF ?? 0);
  const topePie = abajo10(t.topePieUF ?? 0);
  const topeUF = sinCuota ? 0 : Math.min(topeRenta, topePie);
  const limita: Limita = t.limita === "pie" ? "pie" : cr.limitanDeudas ? "deudas" : "renta";
  // «Sin esas deudas: UF X» (01-dic-2026): solo cuando las deudas son lo que limita y quitarlas sube el tope.
  const sinDeudas = limita === "deudas" && deudas > 0 ? capacidad({ ...n, deudas: "d0", montos: { ...n.montos, deudas: undefined } }, cfg, camino, rentas).topeUF : null;
  // El crédito que usaría al tope: el precio menos lo que pone de pie después de los gastos.
  const gastosUF = (topeUF * CAMINOS[camino].gastosPct) / 100;
  const creditoUsadoUF = Math.max(0, Math.min(cr.creditoUF, topeUF + gastosUF - pieUF));
  const dividendo = cuota(creditoUsadoUF * cfg.uf, cfg.tasaPct, plazo);
  return {
    camino, financiamiento, topeUF, topeRentaUF: topeRenta, topePieUF: topePie,
    limita, pieUF, cuotaPieCLP, topeSinDeudasUF: sinDeudas != null && sinDeudas > topeUF ? sinDeudas : null,
    porRentaUF: topeRenta, creditoUF: abajo10(cr.creditoUF), porPieUF: topePie,
    plazo, rangoEdad: rango, tasaPct: cfg.tasaPct, rentaCLP: renta, rentaComputableCLP: Math.round(cr.rentaComputableCLP),
    rentaComputablePct: renta > 0 ? Math.round((cr.rentaComputableCLP / renta) * 100) : RENTA_COMPUTABLE_PCT[n.tipoRenta],
    cargaMaxPct: cr.cargaMaxPct, deudasCLP: deudas, cuotaMaxCLP: Math.round(cr.cuotaMaxCLP), dividendoCLP: Math.round(dividendo),
    cargaPct: cr.rentaComputableCLP > 0 ? Math.round(((dividendo + deudas) / cr.rentaComputableCLP) * 100) : 0,
  };
}

/** «LO QUE TE FRENA ES EL PIE» (lámina 3, 27-nov-2026): solo cuando limita el pie, hasta cuánto llega con UF 100 más de pie, con la
 *  MISMA regla y el mismo redondeo que la fórmula (el tope por renta no se mueve). null si no limita el pie. */
export const MAS_PIE_UF = 100;
export function topeConMasPie(cap: Capacidad, masUF: number = MAS_PIE_UF): number | null {
  if (cap.limita !== "pie" || cap.topeUF <= 0) return null;
  const t = topesDeCompra({ pieUF: cap.pieUF + masUF, creditoUF: null, camino: cap.camino });
  return Math.min(cap.topeRentaUF, abajo10(t.topePieUF ?? 0));
}

/** LA PRUEBA DE TASA DE UN DEPTO (decisión de Fabrizio, 27-nov-2026: reemplaza a «Si algo se mueve» del perfil): cuánto le cambia el
 *  flujo si la tasa sube 1 punto, con el crédito del 80 % a su plazo. `flujoCLP` es el de la evaluación (ya cuenta un mes vacío). */
export function pruebaTasa(p: { precioUF: number; flujoCLP: number; plazo: number; tasaPct: number; uf: number }): { aguanta: boolean; poneCLP: number } {
  const creditoCLP = p.precioUF * (1 - PIE_PCT / 100) * p.uf;
  const sube = cuota(creditoCLP, p.tasaPct + 1, p.plazo) - cuota(creditoCLP, p.tasaPct, p.plazo);
  const queda = p.flujoCLP - sube;
  return { aguanta: queda >= 0, poneCLP: queda >= 0 ? 0 : Math.round(-queda) };
}

// ── EL TIPO DE PERFIL ────────────────────────────────────────────────────────
export type Experiencia = "primera" | "uno" | "varios";
export type ObjetivoAsesoria = "arriendo" | "plusvalia" | "ambas" | "no_se";
export type TipoPerfil = "primer_paso" | "rentista" | "patrimonial" | "equilibrado";

/** Primer paso: primera inversión. Rentista: ya tiene y quiere que se pague solo. Patrimonial: ya tiene y quiere que gane valor.
 *  Equilibrado: ya tiene y quiere las dos, o no sabe. */
export function tipoPerfil(e: Experiencia, o: ObjetivoAsesoria): TipoPerfil {
  if (e === "primera") return "primer_paso";
  return o === "arriendo" ? "rentista" : o === "plusvalia" ? "patrimonial" : "equilibrado";
}

/** El objetivo como lo guarda inv_perfiles (su check no cambia: «No sé» va como «ambas» y el tipo queda «equilibrado»). */
export const objetivoDePerfil = (o: ObjetivoAsesoria): "arriendo" | "plusvalia" | "ambas" => (o === "no_se" ? "ambas" : o);

/** Los avisos que acompañan al perfil, en orden. */
export function avisosDelPerfil(p: { tipoRenta: TipoRenta; experiencia: Experiencia }): Array<"boletas" | "segunda"> {
  // Sin «Estimación, sujeta a evaluación del banco» (tercera vuelta, 27-nov-2026): ya lo dice la tarjeta del tope.
  return [
    ...(p.tipoRenta !== "contrato" ? (["boletas"] as const) : []),
    ...(p.experiencia !== "primera" ? (["segunda"] as const) : []),
  ];
}
