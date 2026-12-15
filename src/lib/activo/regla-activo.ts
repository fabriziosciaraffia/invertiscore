// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DEL ACTIVO, EN PARALELO (02-dic-2026; FASE 0 aprobada por Fabrizio). Cálculo sin mostrar: nada de esto cambia el mapa
// ni el informe. Lo escribe solo el cron /api/cron/activo-avisos, en columnas propias de avisos_evaluados.
//
// Por aviso:
//   · el motor real SIN deuda (pie 100 %), con la misma cadena de la noche (respuestasDeAviso → payloadDeAviso → runAnalysis) y el
//     contexto que la fila ya resolvió (guia-servidor › contextoDeFila);
//   · el VALOR DEL MEDIO (anexo 6): la mediana entre el precio, el valor por ingreso (arriendo ÷ cap de la celda comuna × dormitorios)
//     y el valor del radio (venta de usados cerca); con una sola valoración, la menor entre ella y el precio;
//   · la TIR a 10 años con la venta = valor del medio × (1 + g)^10, el arriendo reescalado con g y los gastos de la regla del tope
//     (anexo 7): compra usado 1,5 % + 2,38 %, nuevo 1 %; venta 2,38 % + 0,5 %;
//   · el g DE EMPATE: el g que deja esa TIR en la tasa del mapa + 0,5 (C2 margen 0,5), por bisección;
//   · el NIVEL: Comprar si g de empate ≤ g pesimista (1 % + freno), Ajustar hasta el normal (3 % + freno), No conviene sobre él;
//   · el FRENO GRADUAL de la comuna (tabla sii_freno_comuna, recalculada con cada corte): la mitad del diferencial negativo desde
//     2016 × pares / (pares + 300), tope 1 punto; nunca un diferencial positivo;
//   · la REBAJA a Comprar de un Ajustar, solo si es de 15 % o menos (el precio objetivo se muestra solo así): una corrida con −15 %
//     y, si alcanza, bisección de 6 pasos.
// Las funciones son las de scripts/analisis/motor-nuevos (anexos 6 a 9) llevadas acá sin cambios de cálculo; el control
// (scripts/analisis/motor-nuevos/40-control-activo.ts) exige que reproduzcan el g de empate del anexo 8 con los mismos insumos.
//
// EL MARGEN DE SEGURIDAD EN EL ARRIENDO (15-dic-2026, decisión de Fabrizio; FASE 0 en docs/motor/regla-comprar-margen-fase0.md,
// acta en docs/motor/regla-comprar-margen.md). Para ser Comprar, el depto tiene que seguir conviniendo con el arriendo
// MARGEN_ARRIENDO_PCT más bajo que el estimado. Es una exigencia de holgura, no una corrección del arriendo:
//   · el arriendo × 0,9 entra a TODO lo que decide (variante A): el flujo de la TIR y el valor por ingreso, y con ellos el valor del
//     medio de esa corrida, el g de empate, el nivel y la rebaja a Comprar;
//   · las cifras de pantalla (valor del medio, TIR del depto con g 1, 3 y 5 %, «De tu plata») siguen con el arriendo estimado;
//   · el nivel y el g de empate SIN margen se guardan aparte (nivel_sin_margen, g_empate_sin_margen) para el «conviene por poco»;
//   · una rebaja objetivo de menos de REBAJA_MIN_AJUSTAR_PCT cuenta como Comprar (decisión de Fabrizio, 15-dic-2026): con el margen,
//     «Conviene desde UF 7.476» para un depto de UF 7.491 no le dice nada a nadie.
// Los nuevos no pasan por acá: el cron calcula su nivel, pero el mapa con la regla filtra los usados y los nuevos siguen con su
// veredicto de la noche.
// ─────────────────────────────────────────────────────────────────────────────
import { payloadDeAviso, respuestasDeAviso, type AvisoParaEvaluar, type FilaEvaluacion } from "@/lib/avisos/evaluar-aviso";
import { contextoDeFila, type CandidatoGuia } from "@/lib/guia/guia-servidor";
import { calcExitScenario, calcProjections, runAnalysis } from "@/lib/analysis";
import { GASTOS_COMPRA } from "@/lib/tope/regla";
import { crecimientoReal } from "@/lib/plusvalia-proyeccion";
import type { AnalisisInput, YearProjection } from "@/lib/types";

/** La versión del cálculo: al cambiar, la cola toma todos los avisos. «activo-2026-12-15» = con el margen en el arriendo; las 7
 *  noches de activo_nivel_noche que piden el encendido se cuentan desde la primera noche con esta versión. */
export const VERSION_ACTIVO = "activo-2026-12-15";
/** El margen de seguridad en el arriendo, en %: el nivel se decide con el arriendo estimado × (1 − margen). */
export const MARGEN_ARRIENDO_PCT = 10;
/** Una rebaja objetivo de menos de esto (en %) cuenta como Comprar: 0,9 es Comprar, 1,0 es Ajustar. */
export const REBAJA_MIN_AJUSTAR_PCT = 1;
export const HORIZONTE = 10;
export const MARGEN_C2 = 0.5;
export const G_PESIMISTA = 1, G_NORMAL = 3;
export const PARES_FRENO = 300, TOPE_FRENO = 1;
export const REBAJA_MAX_OBJETIVO = 0.15, PASOS_REBAJA = 6;
export const COMISION_VENTA_IVA = 0.0238, GASTOS_VENDER = 0.005, COMISION_VENTA_MOTOR = 0.02, GASTOS_CIERRE_MOTOR = 0.02;
const ARRIENDO_REAL = crecimientoReal(0.035);

export type NivelActivo = "Comprar" | "Ajustar" | "No conviene";
export type Testigo = "precio" | "ingreso" | "radio" | "menor: precio" | "menor: ingreso" | "menor: radio" | "sin valor";

/** Las columnas que escribe el cron en avisos_evaluados: ninguna otra. Las siete del final (13-dic-2026, regla de Comprar, tanda 1):
 *  la TIR del depto con g 3 y 5 %, la de la plata propia con pie 20 % a 30 años (g 1, 3 y 5 %) y la tasa y la UF con que se calculó
 *  el nivel, para que el informe recalcule con los mismos insumos (docs/motor/regla-comprar-diseno.md §C y §E). */
export const COLUMNAS_ACTIVO = ["g_empate", "tir_sin_deuda_g1", "valor_medio_uf", "valor_medio_testigo", "g_pesimista", "g_normal",
  "nivel_activo", "rebaja_comprar_pct", "rebaja_sobre_15", "activo_version", "activo_at",
  "tir_sin_deuda_g3", "tir_sin_deuda_g5", "tir_pie20_g1", "tir_pie20_g3", "tir_pie20_g5", "activo_tasa", "activo_uf",
  // El margen (15-dic-2026): nivel_activo, g_empate y la rebaja son CON margen; estas tres dicen lo de sin margen y el margen usado.
  "nivel_sin_margen", "g_empate_sin_margen", "margen_arriendo_pct"] as const;
/** Pie y plazo de «De tu plata» sin perfil: el financiamiento por defecto del sitio (pie 20 %, 30 años; CLAUDE.md). */
export const PIE_PLATA = 20, PLAZO_PLATA = 30;
export type FilaActivo = { [K in (typeof COLUMNAS_ACTIVO)[number]]: unknown };

/** El freno gradual de una comuna, en puntos (≤ 0). */
export function frenoGradual(diferencialPct: number, pares: number): number {
  if (!(diferencialPct < 0) || !(pares > 0)) return 0;
  return Math.max(-TOPE_FRENO, (diferencialPct / 2) * (pares / (pares + PARES_FRENO)));
}

export function nivelActivo(gEmpate: number | null, gPes: number, gNormal: number): NivelActivo {
  if (gEmpate == null) return "No conviene";
  return gEmpate <= gPes ? "Comprar" : gEmpate <= gNormal ? "Ajustar" : "No conviene";
}

/** El valor base: la mediana de los tres; con una sola valoración, el menor entre ella y el precio. */
export function valorBase(precio: number, ingreso: number | null, radio: number | null): { base: number | null; testigo: Testigo } {
  if (ingreso != null && radio != null) {
    const xs: Array<[number, Testigo]> = [[precio, "precio"], [ingreso, "ingreso"], [radio, "radio"]];
    xs.sort((a, b) => a[0] - b[0]);
    return { base: xs[1][0], testigo: xs[1][1] };
  }
  const otra = ingreso ?? radio;
  if (otra == null) return { base: null, testigo: "sin valor" };
  return otra < precio ? { base: otra, testigo: ingreso != null ? "menor: ingreso" : "menor: radio" } : { base: precio, testigo: "menor: precio" };
}

type Resultado = ReturnType<typeof runAnalysis>;
export interface Corrida { input: AnalisisInput; res: Resultado }

/** La proyección del motor con g para el precio y el arriendo reescalado (anexo 4, FASE 4). */
export function proyeccionConG(c: Corrida, uf: number, asOf: Date, g: number): YearProjection[] {
  const proj = calcProjections({ input: c.input, metrics: c.res.metrics, ufClp: uf, asOf, plazoVenta: 20, plusvaliaAnual: g });
  const vac = Number(c.input.vacanciaMeses) || 0;
  const propArriendo = 1 - vac / 12 - 2 / 24;
  return proj.map((p) => {
    const factor = Math.pow((1 + g) / (1 + ARRIENDO_REAL), p.anio - 1);
    const arriendoAnual = p.arriendoAnual ?? Math.round(p.arriendoMensual * (p.mesesOperativos ?? 12));
    const arriendoG = Math.round(arriendoAnual * factor);
    return { ...p, arriendoAnual: arriendoG, arriendoMensual: Math.round(p.arriendoMensual * factor), flujoAnual: Math.round(p.flujoAnual + (arriendoG - arriendoAnual) * propArriendo) };
  });
}

const valorMetrica = (t: unknown): number | null => (typeof t === "number" ? t : t && typeof t === "object" && (t as { tipo?: string }).tipo === "valor" ? Number((t as { valor: number }).valor) : null);

/** La TIR a 10 años con la venta = base × (1 + g)^10, con los gastos de la regla del tope (anexo 7 › tirConGastos). */
export function tirConG(c: Corrida, uf: number, asOf: Date, g: number, baseUF: number, cond: "usado" | "nuevo"): number | null {
  const venta = baseUF * Math.pow(1 + g, HORIZONTE) * uf;
  const m = c.res.metrics;
  const gc = GASTOS_COMPRA[cond];
  const gastosCompra = (gc.tramitesPct + gc.comisionPct) / 100;
  // calcExitScenario resta 2 % de comisión y suma 2 % de gastos de cierre + corretajeInicialCLP: se compensa en los dos lados.
  const ventaEquivalente = Math.round(venta * (1 - COMISION_VENTA_IVA - GASTOS_VENDER) / (1 - COMISION_VENTA_MOTOR));
  const p = proyeccionConG(c, uf, asOf, g).map((x, i) => (i === HORIZONTE - 1 ? { ...x, valorPropiedad: ventaEquivalente } : x));
  const metrics = { ...m, precioVsComuna: null, corretajeInicialCLP: Math.round(m.precioCLP * (gastosCompra - GASTOS_CIERRE_MOTOR)) };
  return valorMetrica(calcExitScenario(c.input, metrics as never, p, HORIZONTE).tir);
}

/** El g de empate (en %): el g que deja la TIR en `umbral`; null si no se alcanza ni con 25 %. La TIR sube con g. */
export function gDeEmpate(tir: (g: number) => number | null, umbral: number): number | null {
  let lo = -0.1, hi = 0.25;
  const tLo = tir(lo);
  if (tLo != null && tLo >= umbral) return lo * 100;
  const tHi = tir(hi);
  if (tHi == null || tHi < umbral) return null;
  for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; const t = tir(mid); if (t != null && t >= umbral) hi = mid; else lo = mid; }
  return Math.round(hi * 10000) / 100;
}

export interface Insumos {
  /** La fila de la noche como candidato de la guía (estandar-deptos › candidatoDeEvaluacion). */
  candidato: CandidatoGuia;
  aviso: AvisoParaEvaluar;
  arriendoMensual: number;
  capCelda: number | null;        // % bruto anual de la celda comuna × dormitorios (usados)
  radioUF: number | null;         // valor del radio en UF (UF/m² de venta usada cerca × m²)
  cfg: { uf: number; tasa: number };
  frenoPct: number;               // freno gradual de la comuna (≤ 0)
  asOf: Date;
  /** El cuerpo de un informe ya armado (tanda 7, 15-dic-2026: el Golden y la medición de los informes del asistente). Con él, la corrida
   *  sale de ese cuerpo con el precio, el pie, el plazo, la tasa y el arriendo de cada paso, y con su mediana; sin él (el cron y el
   *  informe desde un aviso), del candidato de la noche, como siempre. */
  cuerpo?: { input: AnalisisInput; mediana?: unknown };
}

/** El motor sin deuda con un precio dado (null si la fila no tiene contexto). La superficie va con un decimal: con dos, el
 *  wizard la lee como 0 (DEC.superficie = 1; el defecto que el anexo corrigió en memoria con conSuperficieDosDecimales). */
export function corridaSinDeuda(x: Insumos, precioUF: number): Corrida | null {
  return corridaConPie(x, precioUF, 100);
}

/** El motor con un pie dado (100 = sin deuda) y el plazo del financiamiento por defecto. */
export function corridaConPie(x: Insumos, precioUF: number, pie: number, plazo = PLAZO_PLATA): Corrida | null {
  if (x.cuerpo) {
    const input = { ...x.cuerpo.input, precio: precioUF, piePct: pie, plazoCredito: plazo, tasaInteres: x.cfg.tasa, tasaMercado: x.cfg.tasa, arriendo: x.arriendoMensual } as AnalisisInput;
    return { input, res: runAnalysis(input as never, x.cfg.uf, x.cuerpo.mediana as never, x.asOf) };
  }
  const ctx = contextoDeFila({ ...x.candidato, precioUF }, x.cfg);
  if (!ctx) return null;
  const aviso = { ...x.aviso, precioUF, m2: Math.round(x.aviso.m2 * 10) / 10 };
  const respuestas = respuestasDeAviso(aviso, pie, x.cfg.tasa, x.arriendoMensual, { plazo });
  const body = payloadDeAviso(respuestas, ctx);
  const res = runAnalysis(body as never, x.cfg.uf, (x.candidato.medianaComuna ?? undefined) as never, x.asOf);
  return { input: body as unknown as AnalisisInput, res };
}

export interface ResultadoActivo {
  /** El g de empate, el nivel y la rebaja: CON el margen en el arriendo (lo que decide). */
  gEmpate: number | null; tirSinDeudaG1: number | null; valorMedioUF: number | null; testigo: Testigo;
  gPes: number; gNormal: number; nivel: NivelActivo; rebajaPct: number | null; rebajaSobre15: boolean | null;
  /** La TIR del depto (sin crédito) con g 3 y 5 % (la de 1 % es tirSinDeudaG1). Como el valor del medio: SIN margen (pantalla). */
  tirSinDeudaG3: number | null; tirSinDeudaG5: number | null;
  /** El nivel y el g de empate con el arriendo estimado, sin margen (15-dic-2026): para el «conviene por poco». */
  nivelSinMargen: NivelActivo; gEmpateSinMargen: number | null;
  /** El margen con que se decidió, en %. */
  margenPct: number;
}

/** Las tres TIR de «De tu plata» (g 1, 3 y 5 %). */
export interface TirPlata { g1: number | null; g3: number | null; g5: number | null }

const dos = (t: number | null) => (t == null ? null : Math.round(t * 100) / 100);

/** La TIR de la plata propia con un pie y un plazo, sobre el MISMO valor del medio que muestra la pantalla, con g 1, 3 y 5 %. */
export function tirPlataPropia(x: Insumos, baseUF: number | null, pie = PIE_PLATA, plazo = PLAZO_PLATA): TirPlata {
  return plataYFlujo(x, baseUF, pie, plazo).tir;
}

/** LA MISMA CORRIDA, CON LO QUE SE PONE AL MES (tanda 4, 14-dic-2026): la tabla de Franco dice la TIR de tu plata y, de esa misma
 *  corrida del motor, lo que pones al mes, para que las dos cifras sean coherentes. El cron usa solo la TIR (tirPlataPropia). */
export function plataYFlujo(x: Insumos, baseUF: number | null, pie = PIE_PLATA, plazo = PLAZO_PLATA): { tir: TirPlata; flujo: number | null } {
  const c = baseUF == null ? null : corridaConPie(x, x.aviso.precioUF, pie, plazo);
  if (!c || baseUF == null) return { tir: { g1: null, g3: null, g5: null }, flujo: null };
  const t = (g: number) => dos(tirConG(c, x.cfg.uf, x.asOf, g, baseUF, x.aviso.condicion));
  const f = (c.res.metrics as { flujoNetoMensual?: number }).flujoNetoMensual;
  return { tir: { g1: t(0.01), g3: t(0.03), g5: t(0.05) }, flujo: typeof f === "number" && Number.isFinite(f) ? Math.round(f) : null };
}

/** Las tres TIR del depto sin crédito (la columna «Del depto»), sobre el valor del medio. */
export function tirDelDepto(x: Insumos, baseUF: number | null): TirPlata {
  const c = baseUF == null ? null : corridaSinDeuda(x, x.aviso.precioUF);
  if (!c || baseUF == null) return { g1: null, g3: null, g5: null };
  const t = (g: number) => dos(tirConG(c, x.cfg.uf, x.asOf, g, baseUF, x.aviso.condicion));
  return { g1: t(0.01), g3: t(0.03), g5: t(0.05) };
}

/** Los insumos con el arriendo bajado en el margen: lo único que cambia es el arriendo, y con él el flujo y el valor por ingreso. */
export function conMargen(x: Insumos, margenPct = MARGEN_ARRIENDO_PCT): Insumos {
  return { ...x, arriendoMensual: Math.round(x.arriendoMensual * (1 - margenPct / 100)) };
}

/** Una rebaja objetivo de menos de REBAJA_MIN_AJUSTAR_PCT cuenta como Comprar (15-dic-2026): el Ajustar pasa a Comprar sin rebaja. */
export function conRebajaMinima(nivel: NivelActivo, rebajaPct: number | null, rebajaSobre15: boolean | null):
  { nivel: NivelActivo; rebajaPct: number | null; rebajaSobre15: boolean | null } {
  if (nivel === "Ajustar" && rebajaPct != null && rebajaPct < REBAJA_MIN_AJUSTAR_PCT) return { nivel: "Comprar", rebajaPct: null, rebajaSobre15: null };
  return { nivel, rebajaPct, rebajaSobre15 };
}

/** El valor del medio de un precio con unos insumos: la corrida sin deuda, el valor por ingreso y la mediana. Exportada para el informe
 *  (tanda 7, regla-comprar/informe-servidor.ts): la TIR del depto al precio objetivo usa el valor del medio de ese precio. */
export function evaluarCon(x: Insumos, precioUF: number) {
  const c = corridaSinDeuda(x, precioUF);
  if (!c) return null;
  const ingresoUF = x.capCelda != null ? (c.res.metrics.ingresoMensual * 12) / (x.capCelda / 100) / x.cfg.uf : null;
  const { base, testigo } = valorBase(precioUF, ingresoUF, x.radioUF);
  return { c, base, testigo };
}

/** El g de empate y el nivel de unos insumos y, para un Ajustar, la rebaja a Comprar si es de 15 % o menos. */
function decidir(x: Insumos, conRebaja: boolean) {
  const umbral = x.cfg.tasa + MARGEN_C2;
  const gPes = G_PESIMISTA + x.frenoPct, gNormal = G_NORMAL + x.frenoPct;
  const e0 = evaluarCon(x, x.aviso.precioUF);
  if (!e0) return null;
  const tir = (g: number) => (e0.base == null ? null : tirConG(e0.c, x.cfg.uf, x.asOf, g, e0.base, x.aviso.condicion));
  const gEmpate = e0.base == null ? null : gDeEmpate(tir, umbral);
  const nivel = nivelActivo(gEmpate, gPes, gNormal);
  let rebajaPct: number | null = null, rebajaSobre15: boolean | null = null;
  if (conRebaja && nivel === "Ajustar") {
    const tirRebajada = (r: number) => {
      const e = evaluarCon(x, x.aviso.precioUF * (1 - r));
      return e && e.base != null ? tirConG(e.c, x.cfg.uf, x.asOf, gPes / 100, e.base, x.aviso.condicion) : null;
    };
    const tMax = tirRebajada(REBAJA_MAX_OBJETIVO);
    if (tMax == null || tMax < umbral) rebajaSobre15 = true;
    else {
      let lo = 0, hi = REBAJA_MAX_OBJETIVO;
      for (let i = 0; i < PASOS_REBAJA; i++) { const mid = (lo + hi) / 2; const t = tirRebajada(mid); if (t != null && t >= umbral) hi = mid; else lo = mid; }
      rebajaPct = Math.round(hi * 1000) / 10;
      rebajaSobre15 = false;
    }
  }
  return { e0, tir, gEmpate, nivel, rebajaPct, rebajaSobre15, gPes, gNormal };
}

/** El cálculo completo de un aviso: lo que decide, con el margen en el arriendo; lo que se muestra, con el arriendo estimado. */
export function calcularActivo(x: Insumos): ResultadoActivo | null {
  const sin = decidir(x, false);
  if (!sin) return null;
  const con = decidir(conMargen(x), true);
  if (!con) return null;
  const { nivel, rebajaPct, rebajaSobre15 } = conRebajaMinima(con.nivel, con.rebajaPct, con.rebajaSobre15);
  return {
    gEmpate: con.gEmpate, tirSinDeudaG1: dos(sin.tir(0.01)), valorMedioUF: sin.e0.base == null ? null : Math.round(sin.e0.base),
    testigo: sin.e0.testigo, gPes: Math.round(sin.gPes * 100) / 100, gNormal: Math.round(sin.gNormal * 100) / 100, nivel, rebajaPct, rebajaSobre15,
    tirSinDeudaG3: dos(sin.tir(0.03)), tirSinDeudaG5: dos(sin.tir(0.05)),
    nivelSinMargen: sin.nivel, gEmpateSinMargen: sin.gEmpate, margenPct: MARGEN_ARRIENDO_PCT,
  };
}

/** Los insumos de mercado con que se calculó: la tasa (dos decimales, como la columna) y la UF. */
export const insumosDe = (cfg: { uf: number; tasa: number }) => ({ activo_tasa: Math.round(cfg.tasa * 100) / 100, activo_uf: Math.round(cfg.uf * 100) / 100 });

/** La fila que se escribe (solo las columnas propias). */
export function filaActivo(r: ResultadoActivo, plata: TirPlata, cfg: { uf: number; tasa: number }, ahora: Date): FilaActivo {
  return {
    g_empate: r.gEmpate, tir_sin_deuda_g1: r.tirSinDeudaG1, valor_medio_uf: r.valorMedioUF, valor_medio_testigo: r.testigo,
    g_pesimista: r.gPes, g_normal: r.gNormal, nivel_activo: r.nivel, rebaja_comprar_pct: r.rebajaPct, rebaja_sobre_15: r.rebajaSobre15,
    activo_version: VERSION_ACTIVO, activo_at: ahora.toISOString(),
    tir_sin_deuda_g3: r.tirSinDeudaG3, tir_sin_deuda_g5: r.tirSinDeudaG5, tir_pie20_g1: plata.g1, tir_pie20_g3: plata.g3, tir_pie20_g5: plata.g5,
    ...insumosDe(cfg),
    nivel_sin_margen: r.nivelSinMargen, g_empate_sin_margen: r.gEmpateSinMargen, margen_arriendo_pct: r.margenPct,
  };
}

/** Un aviso que la regla no puede calcular (sin arriendo guardado, sin superficie, sin contexto): se marca revisado —versión y hora—
 *  con las demás columnas vacías, para que salga de la cola y no quede con un nivel de una evaluación anterior (03-dic-2026). Lleva la
 *  tasa y la UF de la corrida: sin ellas, la cola por tasa (cola-activo.ts › enCola) lo volvería a meter cada noche. */
export function filaSinNivel(cfg: { uf: number; tasa: number }, ahora: Date): FilaActivo {
  return {
    g_empate: null, tir_sin_deuda_g1: null, valor_medio_uf: null, valor_medio_testigo: null, g_pesimista: null, g_normal: null,
    nivel_activo: null, rebaja_comprar_pct: null, rebaja_sobre_15: null, activo_version: VERSION_ACTIVO, activo_at: ahora.toISOString(),
    tir_sin_deuda_g3: null, tir_sin_deuda_g5: null, tir_pie20_g1: null, tir_pie20_g3: null, tir_pie20_g5: null,
    ...insumosDe(cfg),
    nivel_sin_margen: null, g_empate_sin_margen: null, margen_arriendo_pct: null,
  };
}

/** El arriendo mensual guardado en la fila de la noche (el mismo con que evaluó). */
export const arriendoDeFila = (a: FilaEvaluacion["arriendo"] | null): number | null => (a && typeof a.monto === "number" && a.monto > 0 ? a.monto : null);
