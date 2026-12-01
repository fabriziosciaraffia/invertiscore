// ─────────────────────────────────────────────────────────────────────────────
// LA CORRIDA ÚNICA POR DEPTO (Franco conversa, parte B, 30-nov-2026; FASE 0 aprobada por Fabrizio). Una sola corrida del motor
// (runAnalysis, ~100 ms) da lo que el chat pide de un depto: dividendo, plata puesta, lo que pone al mes, rentabilidad, el
// desglose de gastos del mes, deuda pagada y patrimonio a 10 años y el punto más débil del veredicto con su cifra. Con otro
// pie, plazo o precio, y con el SUBSIDIO A LA TASA aplicado al dividendo cuando el depto califica (nuevo en primera venta hasta
// UF 6.000: una segunda corrida con la tasa rebajada). El bono pie NO se calcula (interruptor apagado: el motor no lo modela).
//
// SOLO LECTURA, igual que el negociado compartido (explorar/negociado-hoy.ts): lee el aviso, su evaluación, los comparables y la
// mediana comunal; NO lee la ficha (la edad es la guardada, la del edificio o los años supuestos), no escribe y no llama a la IA.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcFlujoDesglose, runAnalysis } from "@/lib/analysis";
import { METHODOLOGY_VERSION_ACTUAL } from "@/lib/modelo-costos";
import { readVeredicto } from "@/lib/results-helpers";
import { redondearPiePct } from "@/lib/analysis/pie-input-data";
import { prefetchMedianaComunaVenta } from "@/lib/api-helpers/analisis-pipeline";
import { leerConfigGuia, origenSintetico } from "@/lib/guia/guia-servidor";
import { antiguedadDelAviso, cuerpoDelAviso, leerAvisoGuia } from "@/lib/guia/analizar-servidor";
import { PIE_POR_DEFECTO, PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import { metricaValorONull, type AnalisisInput, type FullAnalysisResult } from "@/lib/types";

export interface PedidoDepto {
  piePct?: number;
  plazoAnios?: number;
  /** Otro precio (p. ej. la oferta), en UF. */
  precioUF?: number;
}

export type FactorDebil = "rentabilidad" | "flujo_mensual" | "plusvalia" | "precio_zona";

export interface CorridaDepto {
  avisoId: string;
  comuna: string;
  precioUF: number;
  piePct: number;
  plazoAnios: number;
  tasaPct: number;
  veredicto: string | null;
  score: number | null;
  arriendoCLP: number;
  dividendoCLP: number;
  /** El día 1: pie + gastos de la compra + puesta a punto. */
  plataPuestaCLP: number;
  /** Lo que queda al mes (negativo = lo que pone). */
  flujoMensualCLP: number;
  rentabilidad: { capRateBrutoPct: number; capRateNetoPct: number; cashOnCashPct: number | null; tir10Pct: number | null };
  /** Lo que el flujo ya descuenta cada mes. */
  gastosMes: { contribucionesCLP: number; mantencionCLP: number; gastosComunesVacanciaCLP: number; vacanciaCLP: number; corretajeCLP: number; recambioCLP: number; administracionCLP: number; totalCLP: number };
  /** A 10 años, con la plusvalía del ESCENARIO del análisis (no la histórica de la comuna: esa la da la herramienta por comuna). */
  diezAnios: { deudaPagadaUF: number; patrimonioUF: number; plusvaliaEscenarioPct: number };
  /** El adverso de más peso entre rentabilidad, flujo, plusvalía y precio frente a la zona; null si ninguno es adverso. */
  puntoDebil: { factor: FactorDebil; cifra: string; titular: string } | null;
  /** El subsidio a la tasa: solo si califica, con el dividendo y el flujo con la tasa rebajada. */
  subsidio: { califica: false } | { califica: true; tasaConSubsidioPct: number; dividendoCLP: number; flujoMensualCLP: number };
}

const r = Math.round;
const pct1 = (x: number) => `${(Math.round(x * 10) / 10).toString().replace(".", ",")} %`;
const miles = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("es-CL")}`;

/** El punto más débil: de los hallazgos ADVERSOS del motor, el de más decisividad, con su cifra. Puro (lo prueba el tier). */
export function puntoDebilDe(res: Pick<FullAnalysisResult, "metrics">): CorridaDepto["puntoDebil"] {
  const m = res.metrics;
  const candidatos: Array<{ factor: FactorDebil; d: number; cifra: string; titular: string }> = [];
  const cap = m.hallazgoCapRate, flu = m.hallazgoFlujoMensual, plu = m.hallazgoPlusvalia, sob = m.hallazgoSobreprecio;
  if (cap?.direccion === "adverso") candidatos.push({ factor: "rentabilidad", d: cap.decisividad, cifra: `cap rate ${pct1(cap.valor.sujetoPct)} contra ${pct1(cap.valor.capRefPct)} de la referencia`, titular: cap.titular });
  if (flu?.direccion === "adverso") candidatos.push({ factor: "flujo_mensual", d: flu.decisividad, cifra: `pones ${miles(flu.valor.flujoNetoMensualCLP)} al mes`, titular: flu.titular });
  if (plu?.direccion === "adverso") candidatos.push({ factor: "plusvalia", d: plu.decisividad, cifra: `${pct1(plu.valor.anualizadaPct)} al año en la comuna`, titular: plu.titular });
  if (sob?.direccion === "adverso") candidatos.push({ factor: "precio_zona", d: sob.decisividad, cifra: `${sob.valor.desviacionPct} % sobre la mediana de la comuna`, titular: sob.titular });
  candidatos.sort((a, b) => b.d - a.d);
  const x = candidatos[0];
  return x ? { factor: x.factor, cifra: x.cifra, titular: x.titular } : null;
}

/** Lo que el chat necesita de un resultado del motor. Puro. */
export function resumirCorrida(res: FullAnalysisResult, body: AnalisisInput, base: { avisoId: string; comuna: string; precioUF: number; piePct: number; plazoAnios: number; tasaPct: number; uf: number }): Omit<CorridaDepto, "subsidio"> {
  const m = res.metrics;
  const y10 = res.projections?.find((p) => p.anio === 10) ?? res.projections?.at(-1);
  const creditoInicial = m.precioCLP - m.pieCLP;
  const plata = res.exitScenario?.inversionInicial ?? (m.pieCLP + (m.gastosCompraCLP ?? 0) + (m.capexPuestaAPuntoCLP ?? 0));
  return {
    ...base,
    veredicto: readVeredicto(res) ?? null,
    score: res.score != null ? r(res.score) : null,
    arriendoCLP: r(m.ingresoMensual),
    dividendoCLP: r(m.dividendo),
    plataPuestaCLP: r(plata),
    flujoMensualCLP: r(m.flujoNetoMensual),
    rentabilidad: {
      capRateBrutoPct: Math.round(m.rentabilidadBruta * 10) / 10,
      capRateNetoPct: m.capRateNetoDisplayPct ?? Math.round(m.rentabilidadNeta * 10) / 10,
      cashOnCashPct: metricaValorONull(m.cashOnCash),
      tir10Pct: metricaValorONull(res.exitScenario?.tir),
    },
    gastosMes: (() => {
      // La misma función con que el motor arma el flujo (calcFlujoDesglose), con lo que el motor resolvió.
      const d = calcFlujoDesglose({ arriendo: m.ingresoMensual, dividendo: m.dividendo, ggcc: m.gastos, contribuciones: m.contribuciones, mantencion: m.provisionMantencionAjustada, vacanciaMeses: body.vacanciaMeses, usaAdministrador: body.usaAdministrador, comisionAdministrador: body.comisionAdministrador });
      const total = d.ggccVacancia + d.contribucionesMes + d.mantencion + d.vacanciaProrrata + d.corretajeProrrata + d.recambio + d.administracion;
      return { contribucionesCLP: d.contribucionesMes, mantencionCLP: r(d.mantencion), gastosComunesVacanciaCLP: d.ggccVacancia, vacanciaCLP: d.vacanciaProrrata, corretajeCLP: d.corretajeProrrata, recambioCLP: d.recambio, administracionCLP: d.administracion, totalCLP: r(total) };
    })(),
    diezAnios: {
      deudaPagadaUF: y10 ? r((creditoInicial - y10.saldoCredito) / base.uf) : 0,
      patrimonioUF: y10 ? r((y10.parteAlVender ?? y10.patrimonioNeto) / base.uf) : 0,
      plusvaliaEscenarioPct: y10 && m.precioCLP > 0 ? Math.round((Math.pow(y10.valorPropiedad / m.precioCLP, 1 / y10.anio) - 1) * 1000) / 10 : 0,
    },
    puntoDebil: puntoDebilDe(res),
  };
}

/** UNA CORRIDA de un depto con los números que se pidan. null si el aviso no está activo o no tiene arriendo con qué evaluarlo. */
export async function corridaDepto(admin: SupabaseClient, avisoId: string, pedido: PedidoDepto = {}, uf?: number): Promise<CorridaDepto | null> {
  const cfg = await leerConfigGuia(admin);
  const ufHoy = uf ?? cfg.uf;
  const combo = { piePct: pedido.piePct ?? PIE_POR_DEFECTO, plazoAnios: pedido.plazoAnios ?? PLAZO_POR_DEFECTO };
  const origen = origenSintetico("", { ...combo, comunas: [], dormitorios: [] }, cfg);
  const leido = await leerAvisoGuia(admin, avisoId, origen);
  if (!leido) return null;
  const aviso = pedido.precioUF ? { ...leido, precioUF: pedido.precioUF } : leido;
  // Sin lectura de la ficha: la edad guardada, la del edificio o los años supuestos.
  const antiguedad = await antiguedadDelAviso(admin, aviso, { leida: false, anio: null });
  const correr = async (tasa: number) => {
    const body = await cuerpoDelAviso(aviso, { ...origen, tasa }, combo, antiguedad, { uf: ufHoy, tasa: cfg.tasa });
    if (!body) return null;
    if (Number.isFinite(body.piePct)) body.piePct = redondearPiePct(body.piePct);
    body.methodologyVersion = METHODOLOGY_VERSION_ACTUAL;
    const mediana = await prefetchMedianaComunaVenta(admin, body, ufHoy);
    return { res: runAnalysis(body, ufHoy, mediana), body };
  };
  const corrida = await correr(cfg.tasa);
  if (!corrida) return null;
  const { res } = corrida;
  const base = { avisoId, comuna: aviso.comuna, precioUF: aviso.precioUF, piePct: combo.piePct, plazoAnios: combo.plazoAnios, tasaPct: cfg.tasa, uf: ufHoy };
  const resumen = resumirCorrida(res, corrida.body, base);
  const st = res.metrics.subsidioTasa;
  let subsidio: CorridaDepto["subsidio"] = { califica: false };
  if (st?.califica) {
    const conSub = await correr(st.tasaConSubsidio);
    if (conSub) subsidio = { califica: true, tasaConSubsidioPct: st.tasaConSubsidio, dividendoCLP: r(conSub.res.metrics.dividendo), flujoMensualCLP: r(conSub.res.metrics.flujoNetoMensual) };
  }
  return { ...resumen, subsidio };
}
