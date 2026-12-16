// ─────────────────────────────────────────────────────────────────────────────
// FRANCO DENTRO DEL DEPTO, PARTE 1 (06-dic-2026, encargo de Fabrizio; docs/franco-operador/franco-en-el-depto-fase0.md, láminas 12 y 12b).
// Lo que Franco sabe de UN depto cuando la persona lo tiene abierto (el informe o su página en Mis deptos) y lo que sabe de uno que NO es
// suyo. Son DOS tipos distintos a propósito: `DeptoAbierto` trae las cifras del informe; `TarjetaPublica` trae solo lo de la tarjeta del
// mapa (comuna, dormitorios, m², precio). Los arma el servidor (datos-servidor.ts › datosDelDepto), nunca el navegador.
// LAS CIFRAS SON LAS DEL INFORME (bloqueante si difieren): las mismas fuentes y los mismos formatos con que las dibuja la pantalla.
//   · El informe (/analisis/[id]): el arriendo y lo que queda al mes de «Tu flujo mensual» (CapitulosInversion: `money`, `signed`), la
//     cuota de su fila «Cuota del crédito» (calcFlujoDesglose con los mismos argumentos), «Cap rate bruto» de Los números (`pct1`) y lo
//     que pusiste el día 1 del modal «Ver cómo se calcula» (pie + gastos de compra + puesta a punto).
//   · Mis deptos (/invierte/depto/[avisoId]): las cuatro cifras de su ficha, tal cual (cifras.ts › clpCifra, pctCifra). Lo que esa
//     pantalla no muestra (la cuota, los gastos, lo de partir, los hallazgos) sale del MISMO motor con los mismos datos fijos con que la
//     ficha saca lo que queda al mes (inv_ubicaciones.analisis.motor); sin datos fijos, Franco dice que todavía no lo tiene.
// Puro: lo prueban el tier FRANCO-DEPTO y la comparación de cifras.
// ─────────────────────────────────────────────────────────────────────────────
import type { OfertaDepto } from "./ofertar";
import type { AnalisisInput, FullAnalysisResult, Veredicto } from "@/lib/types";
import { calcFlujoDesglose } from "@/lib/analysis";
import { clpCifra, pctCifra, type CifrasDepto } from "@/lib/invierte-v2/cifras";
import type { SiguienteFranco } from "./siguiente";

/** Lo que manda el navegador: SOLO el id del depto abierto (un análisis suyo o un depto de Mis deptos). */
export type RefDepto = { analisis: string } | { aviso: string };
const ID = /^[0-9a-f-]{36}$/i;
export function refDeptoValida(x: unknown): RefDepto | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  if (typeof o.analisis === "string" && ID.test(o.analisis) && o.aviso === undefined) return { analisis: o.analisis };
  if (typeof o.aviso === "string" && ID.test(o.aviso) && o.analisis === undefined) return { aviso: o.aviso };
  return null;
}
export const claveDeRef = (r: RefDepto): string => ("analisis" in r ? `analisis:${r.analisis}` : `aviso:${r.aviso}`);

/** Una fila del desglose de gastos del mes, ya con su cifra como la dibuja la pantalla. */
export interface GastoMes { k: string; v: string; n: number }

export interface CercaDepto { metro: { nombre: string; m: number } | null; barrio: string | null; avenida: string | null }

export interface DeptoAbierto {
  tipo: "abierto";
  /** «analisis:<id>» o «aviso:<id>»: la pantalla donde está abierto. */
  clave: string;
  avisoId: string | null;
  pantalla: "informe" | "mis_deptos";
  /** «Irarrázaval 3000, Ñuñoa» o solo la comuna. */
  lugar: string;
  /** ¿`lugar` trae la calle? Los informes que vienen de un aviso guardan solo la comuna (parte 2b, 06-dic-2026). */
  conCalle?: boolean;
  precioUF: number | null;
  /** A3 (parte 4, 07-dic-2026): el precio publicado hoy, solo si las cifras salen de otro (el informe). Lo dice la comparación. */
  publicadoUF?: number | null;
  /** Para comparar con la tarjeta de un depto que no tiene abierto (parte 3): lo que su pantalla también dice. */
  dormitorios?: number | null;
  m2?: number | null;
  veredicto: Veredicto | null;
  /** El puntaje, solo si la pantalla lo muestra (el informe siempre; Mis deptos, solo con COMPRAR). Con la regla, null: va en `regla.score`. */
  score: number | null;
  /** LA REGLA DE COMPRAR (tanda 7, decisión de Fabrizio): Franco lee el NIVEL y lo dice con «conviene» («conviene desde UF 3.680»); el
   *  Franco Score es de su crédito (pie y plazo) y lo da solo si la persona pregunta por eso. Sin regla, el informe de siempre. */
  regla?: { frase: string; score: number | null; piePct: number; plazo: number; esperable?: string | null } | null;
  /** Las cifras, ya escritas como las muestra la pantalla; null = la pantalla no la tiene. */
  cifras: {
    arriendo: string | null;
    dividendo: string | null;
    /** «+$110.453» en el informe; «$110.453» en Mis deptos (la etiqueta dice si sobra o se pone). */
    queda: string | null;
    quedaNeg: boolean;
    /** «5,6%» (informe) o «5,6 %» (Mis deptos): el cap rate bruto. Franco lo dice «Rinde X % al año, antes de gastos». */
    rinde: string | null;
    partir: { total: string; pie: string; gastosCompra: string; puestaAPunto: string | null } | null;
    /** Los gastos del depto (con la vacancia) y, aparte, la cuota del crédito del pie: es financiamiento, como el dividendo (tanda 5). */
    gastos: { total: string; filas: GastoMes[]; cuotaPie: string | null } | null;
  };
  /** Los números crudos (para la comparación con la pantalla). */
  num: { arriendo: number | null; dividendo: number | null; queda: number | null; rindePct: number | null; partir: number | null; gastosTotal: number | null; cuotaPie?: number | null };
  /** Lo que más pesa a favor y en contra, de los hallazgos del motor, ya en frase («lo que rinde: 5,6 % al año…»). */
  aFavor: string | null;
  enContra: string | null;
  /** Las líneas cortas de «Lo que ve Franco» (lecturas_franco), tal como están guardadas. */
  loQueVe: string[];
  /** H (rediseño 08-dic-2026): dónde queda, sin enlace. El metro más cercano (a menos de 1 km) y el barrio o la avenida del punto del
   *  aviso (los de la tarjeta del mapa, lugar.ts). Franco no entrega la publicación: la conversación no lleva su enlace. */
  cerca?: CercaDepto | null;
  /** Ya está en Mis deptos (la orden firmada lo eligió). */
  firmado: boolean;
  /** «Invertir con Franco» para este depto (la franja del informe): la URL del contacto; null si no aplica. */
  invertir: string | null;
  /** La comuna sola (para nombrarlo junto a otro, en «comparar»). */
  comuna?: string | null;
  /** «Lo que sigue» de su página en Mis deptos (parte 3): la etapa y quién tiene el turno. Solo si está en Mis deptos. */
  siguiente?: SiguienteFranco | null;
  /** De dónde salen las cifras en Mis deptos (parte 3): del informe de la persona, de los datos fijos o de la ficha sola. */
  fuente?: "informe" | "datos_fijos" | "ficha";
  /** PARTE 4 (ofertar.ts): la frase del capítulo III o el rango de su oferta en Invierte con Franco; null = no se pudo armar. */
  oferta?: OfertaDepto | null;
  /** REDISEÑO (08-dic-2026, archivo aprobado › «Explicar el informe»): las cifras con que Franco explica cada número —de dónde sale el
   *  arriendo, con qué crédito el dividendo, contra qué se compara lo que rinde y el precio—. Del mismo motor que las cifras; sin motor, ausente. */
  expl?: ExplDepto | null;
  /** TANDA 4 (B): cada gasto y supuesto con la cifra de «Tu flujo mensual» y del modal «Ver cómo se calcula». Del mismo motor que las
   *  cifras; sin motor, ausente. */
  supuestos?: SupuestosDepto | null;
  /** «Hasta UF X sigue conviniendo» del capítulo III, también para quien firmó (su `oferta` es el rango): lo dice en pausa. */
  limiteInforme?: number | null;
}

/** TANDA 4 (B, «dentro del depto»): lo que el informe muestra de cada gasto y supuesto, con las cifras de sus filas. En pesos al mes salvo
 *  que diga otra cosa. `administracionPct` null = el cálculo no la incluye (la fila «Gestión del arriendo» no se dibuja). */
export interface SupuestosDepto {
  /** La fila «Gastos comunes»: completos (su sub, «$X completos») y lo que entra al flujo (solo los meses vacíos). */
  gastosComunes: number | null; gastosComunesVacancia: number;
  /** «Contribuciones»: al trimestre (su sub) y al mes (la fila). */
  contribucionesTrimestre: number | null; contribucionesMes: number;
  mantencion: number;
  /** «Vacancia»: meses al año (su sub) y el arriendo que se pierde al mes (la fila). */
  vacanciaMeses: number | null; vacancia: number;
  corretaje: number; recambio: number;
  administracionPct: number | null; administracion: number;
}

/** Lo que explica las cifras (explDelMotor). Cada campo es null cuando el informe no lo tiene. */
export interface ExplDepto {
  /** La comuna, para «en Providencia lo normal es 4,4 %». */
  comuna: string | null;
  /** Los arriendos detrás de la estimación, solo si salieron de un radio (n ≥ 1). */
  arriendoRef: { n: number; radioM: number } | null;
  credito: { piePct: number; plazo: number; tasaPct: number } | null;
  pieUF: number | null;
  /** Lo que rinde contra lo normal de la comuna (el hallazgo de cap rate: bruto contra la referencia bruta). */
  capRate: { sujetoPct: number; refPct: number } | null;
  /** Lo que la comuna viene subiendo contra lo que el informe supone para los próximos años. */
  plusvalia: { comunaPct: number; supuestoPct: number } | null;
  /** El precio por m² contra la mediana por m² de la comuna, del mismo universo (usados o nuevos). NO son «los parecidos de la zona». */
  sobreprecio: { pct: number; universo: "usados" | "nuevos" | null } | null;
  /** El factor en contra que más pesa (decisividad del motor), o null si ninguno está en contra. */
  adverso: "flujo" | "sobreprecio" | "cap" | "plusvalia" | null;
  /** Si sube 1 punto menos al año: cuánto menos recibe al vender en el año de salida (precio × la diferencia, menos la comisión). */
  subeMenos: { anios: number; menosCLP: number } | null;
  /** El precio al que lo que queda al mes es cero (el motor). Para decir «porque a ese precio el arriendo alcanza…» solo si es cierto. */
  flujoNeutroUF: number | null;
}

export interface TarjetaPublica {
  tipo: "publica";
  clave: string;
  comuna: string | null;
  dormitorios: number | null;
  m2: number | null;
  precioUF: number | null;
  /** LAS DOS PUERTAS (lámina 13e, 08-dic-2026): la nota bajo «Ver ese depto» (lo que cuesta abrirlo, con lo que le queda) y a dónde
   *  lleva «Invertir con Franco» (null si no se ofrece: sin acceso, fuera del mapa o ya en Mis deptos). Las pone la ruta. */
  notaVer?: string | null;
  invertir?: string | null;
  /** LO QUE MUESTRA SU TARJETA DEL MAPA (pasada de Claude, 08-dic-2026, punto 2), para la comparación: nunca más que la tarjeta. Con
   *  cuenta, el arriendo estimado, lo que rinde (cap rate), lo que queda al mes a 30 años y el veredicto; sin cuenta, solo el veredicto
   *  (el resto va borroso en la tarjeta). `metro`: el nombre con que se titula su columna. Las pone la ruta (conversar › puertasDe). */
  cuenta?: boolean;
  metro?: string | null;
  arriendo?: number | null;
  rindePct?: number | null;
  queda?: number | null;
  veredicto?: string | null;
}

// ── FORMATOS (los de la pantalla) ────────────────────────────────────────────
/** CapitulosInversion › money, en pesos. */
export const pesosInforme = (n: number): string => "$" + Math.round(Math.abs(n)).toLocaleString("es-CL");
/** CapitulosInversion › signed. */
export const conSignoInforme = (n: number): string => `${n < 0 ? "−" : n > 0 ? "+" : ""}${pesosInforme(n)}`;
/** LosNumeros › pct1. */
export const pctInforme = (n: number): string => `${n.toFixed(1).replace(".", ",").replace("-", "−")}%`;

const fin = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** El desglose del mes, con EXACTAMENTE los argumentos de «Tu flujo mensual» (CapitulosInversion). */
export function desgloseDelInforme(results: Pick<FullAnalysisResult, "metrics">, input: Pick<AnalisisInput, "vacanciaMeses" | "usaAdministrador" | "comisionAdministrador" | "cuotaCreditoPie">) {
  const m = results.metrics;
  return calcFlujoDesglose({
    arriendo: m?.ingresoMensual ?? 0,
    dividendo: m?.dividendo ?? 0,
    ggcc: m?.gastos ?? 0,
    contribuciones: m?.contribuciones ?? 0,
    mantencion: m?.provisionMantencionAjustada ?? 0,
    vacanciaMeses: input.vacanciaMeses ?? 0,
    usaAdministrador: input.usaAdministrador,
    comisionAdministrador: input.comisionAdministrador,
    cuotaCreditoPie: input.cuotaCreditoPie,
  });
}

/** Las filas de gastos de «Tu flujo mensual», sin la cuota del crédito (esa es el dividendo) ni la del crédito del pie (financiamiento,
 *  tanda 5: va aparte y nombrada): las mayores a 0, de mayor a menor. */
export function gastosDelInforme(d: ReturnType<typeof calcFlujoDesglose>): GastoMes[] {
  return [
    { k: "gastos comunes", n: d.ggccVacancia },
    { k: "contribuciones", n: d.contribucionesMes },
    { k: "los días que queda vacío", n: d.vacanciaProrrata },
    { k: "mantención", n: d.mantencion },
    { k: "la comisión por arrendarlo", n: d.corretajeProrrata },
    { k: "el cambio de arrendatario", n: d.recambio },
    { k: "gestión del arriendo", n: d.administracion },
  ].filter((r) => r.n > 0).sort((a, b) => b.n - a.n).map((r) => ({ ...r, v: pesosInforme(r.n) }));
}

/** Los hallazgos del motor, en frase. `pct` es el formato de la pantalla. */
// VALORIZACIÓN HISTÓRICA (16-dic-2026, decisión de Fabrizio): con la regla, Franco no dice cuánto viene subiendo la comuna ni lo compara con el
// 3 %: `sinPlusvalia` saca el hallazgo de plusvalía de lo que pesa y de lo que explica las cifras. Si le preguntan, responde con lo esperable
// (explicar.ts › frSupuesto). Sin la regla, todo igual.
export function frasesDeHallazgos(m: FullAnalysisResult["metrics"] | null | undefined, pct: (n: number) => string, sinPlusvalia = false): { aFavor: string | null; enContra: string | null } {
  if (!m) return { aFavor: null, enContra: null };
  const xs: Array<{ dir: "favorable" | "adverso"; d: number; frase: string }> = [];
  const cap = m.hallazgoCapRate, flu = m.hallazgoFlujoMensual, plu = m.hallazgoPlusvalia, sob = m.hallazgoSobreprecio;
  if (cap && (cap.direccion === "favorable" || cap.direccion === "adverso") && fin(cap.valor?.sujetoPct) && fin(cap.valor?.capRefPct)) {
    xs.push({ dir: cap.direccion, d: cap.decisividad, frase: `lo que rinde: ${pct(cap.valor.sujetoPct)} al año antes de gastos, ${cap.valor.sujetoPct >= cap.valor.capRefPct ? "sobre" : "bajo"} el ${pct(cap.valor.capRefPct)} de la comuna` });
  }
  if (flu && (flu.direccion === "favorable" || flu.direccion === "adverso") && fin(flu.valor?.flujoNetoMensualCLP)) {
    const f = flu.valor.flujoNetoMensualCLP;
    xs.push({ dir: flu.direccion, d: flu.decisividad, frase: f >= 0 ? `lo que queda al mes: ${conSignoInforme(f)}` : `lo que pones al mes: ${pesosInforme(f)} de tu bolsillo` });
  }
  if (!sinPlusvalia && plu && (plu.direccion === "favorable" || plu.direccion === "adverso") && fin(plu.valor?.anualizadaPct)) {
    // A2 (parte 4b, 07-dic-2026): contra qué se compara, con la cifra del informe (la proyección real que usa para los próximos años); sin
    // ella, «en contra, que la comuna sube 2,9 % al año» no dice por qué es malo.
    const ref = plu.valor.refPct;
    const contra = fin(ref) ? `, ${plu.valor.anualizadaPct >= ref ? "sobre" : "bajo"} el ${pct(ref)} que el informe supone para los próximos años` : "";
    xs.push({ dir: plu.direccion, d: plu.decisividad, frase: `cuánto sube de valor: en la comuna, ${pct(plu.valor.anualizadaPct)} al año${contra}` });
  }
  if (sob && (sob.direccion === "favorable" || sob.direccion === "adverso") && fin(sob.valor?.desviacionPct)) {
    const v = sob.valor.desviacionPct;
    xs.push({ dir: sob.direccion, d: sob.decisividad, frase: `el precio: está ${Math.abs(v)} % ${v >= 0 ? "sobre" : "bajo"} la mediana de la comuna` });
  }
  const top = (dir: "favorable" | "adverso") => xs.filter((x) => x.dir === dir).sort((a, b) => b.d - a.d)[0]?.frase ?? null;
  return { aFavor: top("favorable"), enContra: top("adverso") };
}

/** LO QUE EXPLICA LAS CIFRAS (rediseño, 08-dic-2026). */
export function explDelMotor(results: FullAnalysisResult, input: AnalisisInput, sinPlusvalia = false): ExplDepto {
  const m = results.metrics;
  const zr = (input as { zonaRadio?: { sampleSizeArriendo?: unknown; radioMetros?: unknown; arriendoFuente?: unknown } }).zonaRadio;
  const fuente = typeof zr?.arriendoFuente === "string" ? zr.arriendoFuente : "radio";
  const nRef = typeof zr?.sampleSizeArriendo === "number" ? zr.sampleSizeArriendo : 0;
  const radio = typeof zr?.radioMetros === "number" && zr.radioMetros > 0 ? zr.radioMetros : null;
  const cap = m?.hallazgoCapRate, plu = sinPlusvalia ? undefined : m?.hallazgoPlusvalia, sob = m?.hallazgoSobreprecio, flu = m?.hallazgoFlujoMensual;
  const adv: Array<[ExplDepto["adverso"], number]> = [];
  if (flu?.direccion === "adverso") adv.push(["flujo", flu.decisividad]);
  if (sob?.direccion === "adverso") adv.push(["sobreprecio", sob.decisividad]);
  if (cap?.direccion === "adverso") adv.push(["cap", cap.decisividad]);
  if (plu?.direccion === "adverso") adv.push(["plusvalia", plu.decisividad]);
  const ex = results.exitScenario;
  const precioCLP = m?.precioCLP;
  let subeMenos: ExplDepto["subeMenos"] = null;
  if (ex && fin(ex.valorVenta) && fin(precioCLP) && precioCLP > 0 && fin(ex.anios) && ex.anios > 0) {
    const p = Math.pow(ex.valorVenta / precioCLP, 1 / ex.anios) - 1;
    const menos = precioCLP * (Math.pow(1 + p, ex.anios) - Math.pow(1 + p - 0.01, ex.anios));
    const neto = menos * (1 - (fin(ex.comisionVenta) && ex.valorVenta > 0 ? ex.comisionVenta / ex.valorVenta : 0));
    if (neto > 0) subeMenos = { anios: ex.anios, menosCLP: Math.round(neto / 100_000) * 100_000 };
  }
  const piePct = Number(input.piePct), plazo = Number(input.plazoCredito), tasa = Number(input.tasaInteres);
  return {
    comuna: input.comuna ?? null,
    arriendoRef: fuente === "radio" && nRef > 0 && radio ? { n: nRef, radioM: radio } : null,
    credito: fin(piePct) && fin(plazo) && plazo > 0 && fin(tasa) && tasa > 0 ? { piePct, plazo, tasaPct: tasa } : null,
    pieUF: fin(piePct) && fin(input.precio) ? Math.round((input.precio * piePct) / 100) : null,
    capRate: cap && fin(cap.valor?.sujetoPct) && fin(cap.valor?.capRefPct) ? { sujetoPct: cap.valor.sujetoPct, refPct: cap.valor.capRefPct } : null,
    plusvalia: plu && fin(plu.valor?.anualizadaPct) && fin(plu.valor?.refPct) ? { comunaPct: plu.valor.anualizadaPct, supuestoPct: plu.valor.refPct } : null,
    sobreprecio: sob && fin(sob.valor?.desviacionPct) ? { pct: sob.valor.desviacionPct, universo: sob.valor.universo === "nuevo" ? "nuevos" : sob.valor.universo === "usado" ? "usados" : null } : null,
    adverso: adv.sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    subeMenos,
    flujoNeutroUF: fin(m?.precioFlujoNeutroUF) && m.precioFlujoNeutroUF > 0 ? m.precioFlujoNeutroUF : null,
  };
}

/** Lo que pusiste el día 1, como lo dice el modal del informe (pie + gastos de compra + puesta a punto). */
function partirDe(m: FullAnalysisResult["metrics"]): DeptoAbierto["cifras"]["partir"] & { n: number } | null {
  const c = m?.capitalCashOnCash;
  const pie = c?.pieCLP ?? m?.pieCLP;
  const gc = c?.gastosCompraCLP ?? m?.gastosCompraCLP;
  if (!fin(pie) || !fin(gc)) return null;
  const capex = c?.capexCLP ?? 0;
  const total = pie + gc + (capex > 0 ? capex : 0);
  return { n: total, total: pesosInforme(total), pie: pesosInforme(pie), gastosCompra: pesosInforme(gc), puestaAPunto: capex > 0 ? pesosInforme(capex) : null };
}

/** Las cifras que salen del motor (el informe, o el motor de Mis deptos con sus datos fijos). */
function delMotor(results: FullAnalysisResult, input: AnalisisInput) {
  const m = results.metrics;
  const d = desgloseDelInforme(results, input);
  const filas = gastosDelInforme(d);
  const total = filas.reduce((s, r) => s + r.n, 0);
  const cuotaPie = d.cuotaCreditoPie ?? 0;
  const vac = Number(input.vacanciaMeses);
  const supuestos: SupuestosDepto = {
    gastosComunes: fin(m?.gastos) ? m.gastos : null, gastosComunesVacancia: d.ggccVacancia,
    contribucionesTrimestre: fin(m?.contribuciones) ? m.contribuciones : null, contribucionesMes: d.contribucionesMes,
    mantencion: Math.round(d.mantencion), vacanciaMeses: fin(vac) ? vac : null, vacancia: d.vacanciaProrrata,
    corretaje: d.corretajeProrrata, recambio: d.recambio,
    administracionPct: input.usaAdministrador ? Number(input.comisionAdministrador ?? 7) : null, administracion: d.administracion,
  };
  return { m, d, filas, total, cuotaPie, partir: partirDe(m), supuestos };
}

/** EL DEPTO DESDE EL INFORME (pantalla A). */
export function deptoDelInforme(x: {
  analisisId: string; avisoId: string | null; results: FullAnalysisResult; input: AnalisisInput; veredicto: Veredicto | null; lugar: string;
  loQueVe: readonly string[]; firmado: boolean; invertir: string | null; conCalle?: boolean;
  /** Con la regla de Comprar: sin la plusvalía histórica de la comuna (16-dic-2026). */
  conRegla?: boolean;
}): DeptoAbierto {
  const { m, d, filas, total, cuotaPie, partir, supuestos } = delMotor(x.results, x.input);
  const h = frasesDeHallazgos(m, (n) => pctInforme(n).replace(/%$/, " %"), !!x.conRegla);
  const queda = fin(m?.flujoNetoMensual) ? m.flujoNetoMensual : null;
  const score = fin(x.results.score) ? Math.round(x.results.score) : null;
  return {
    tipo: "abierto", clave: `analisis:${x.analisisId}`, avisoId: x.avisoId, pantalla: "informe", lugar: x.lugar, conCalle: x.conCalle ?? false,
    precioUF: fin(x.input.precio) ? x.input.precio : null, veredicto: x.veredicto, score,
    dormitorios: fin(x.input.dormitorios) ? x.input.dormitorios : null, m2: fin(x.input.superficie) && x.input.superficie > 0 ? x.input.superficie : null,
    cifras: {
      arriendo: fin(m?.ingresoMensual) ? pesosInforme(m.ingresoMensual) : null,
      dividendo: fin(d.dividendo) && d.dividendo > 0 ? pesosInforme(d.dividendo) : null,
      queda: queda != null ? conSignoInforme(queda) : null, quedaNeg: (queda ?? 0) < 0,
      rinde: fin(m?.rentabilidadBruta) ? pctInforme(m.rentabilidadBruta) : null,
      partir: partir ? { total: partir.total, pie: partir.pie, gastosCompra: partir.gastosCompra, puestaAPunto: partir.puestaAPunto } : null,
      gastos: filas.length ? { total: pesosInforme(total), filas, cuotaPie: cuotaPie > 0 ? pesosInforme(cuotaPie) : null } : null,
    },
    num: { arriendo: m?.ingresoMensual ?? null, dividendo: d.dividendo > 0 ? d.dividendo : null, queda, rindePct: m?.rentabilidadBruta ?? null, partir: partir?.n ?? null, gastosTotal: filas.length ? total : null, cuotaPie },
    aFavor: h.aFavor, enContra: h.enContra, loQueVe: [...x.loQueVe], firmado: x.firmado, invertir: x.firmado ? null : x.invertir,
    expl: explDelMotor(x.results, x.input, !!x.conRegla), supuestos,
  };
}

/** EL DEPTO DESDE MIS DEPTOS CON SU INFORME (parte 3, decisión de Fabrizio): las cifras de la corrida del informe —las mismas que la
 *  página, que también las toma de ahí (informe-del-depto-servidor.ts)—, con la clave y las reglas de Mis deptos. A3 (parte 4): el precio
 *  es el del informe, el mismo de las cifras y de la simulación; el publicado de hoy va aparte, para decirlo si cambió. */
export function deptoDeMisDeptosConInforme(x: {
  avisoId: string; analisisId: string; results: FullAnalysisResult; input: AnalisisInput; veredicto: Veredicto | null; lugar: string; conCalle: boolean;
  loQueVe: readonly string[]; publicadoUF: number | null; conRegla?: boolean;
}): DeptoAbierto {
  const d = deptoDelInforme({ analisisId: x.analisisId, avisoId: x.avisoId, results: x.results, input: x.input, veredicto: x.veredicto, lugar: x.lugar, conCalle: x.conCalle, loQueVe: x.loQueVe, firmado: true, invertir: null, conRegla: x.conRegla });
  return { ...d, clave: `aviso:${x.avisoId}`, pantalla: "mis_deptos", publicadoUF: x.publicadoUF, score: x.veredicto === "COMPRAR" ? d.score : null, firmado: true, invertir: null, fuente: "informe" };
}

/** EL DEPTO DESDE MIS DEPTOS (pantalla B): las cuatro cifras de su ficha tal cual; lo demás, del motor con sus datos fijos (o nada). */
export function deptoDeMisDeptos(x: {
  avisoId: string; cifras: CifrasDepto; veredicto: Veredicto | null; score: number | null; lugar: string; loQueVe: readonly string[];
  motor: { results: FullAnalysisResult; input: AnalisisInput } | null; conCalle?: boolean; dormitorios?: number | null; m2?: number | null;
}): DeptoAbierto {
  const mo = x.motor ? delMotor(x.motor.results, x.motor.input) : null;
  const h = mo ? frasesDeHallazgos(mo.m, (n) => pctCifra(n)) : { aFavor: null, enContra: null };
  const c = x.cifras;
  return {
    tipo: "abierto", clave: `aviso:${x.avisoId}`, avisoId: x.avisoId, pantalla: "mis_deptos", lugar: x.lugar, conCalle: x.conCalle ?? false, precioUF: c.publicadoUF,
    dormitorios: x.dormitorios ?? null, m2: x.m2 ?? null,
    veredicto: x.veredicto, score: x.veredicto === "COMPRAR" ? x.score : null,
    cifras: {
      arriendo: c.arriendoCLP != null ? clpCifra(c.arriendoCLP) : null,
      dividendo: mo && mo.d.dividendo > 0 ? pesosInforme(mo.d.dividendo) : null,
      // Con signo, como el informe (parte 2b, 06-dic-2026): «+$178.607» y «−$58.633».
      queda: c.flujoCLP != null ? conSignoInforme(c.flujoCLP) : null, quedaNeg: (c.flujoCLP ?? 0) < 0,
      rinde: c.capRatePct != null ? pctCifra(c.capRatePct) : null,
      partir: mo?.partir ? { total: mo.partir.total, pie: mo.partir.pie, gastosCompra: mo.partir.gastosCompra, puestaAPunto: mo.partir.puestaAPunto } : null,
      gastos: mo && mo.filas.length ? { total: pesosInforme(mo.total), filas: mo.filas, cuotaPie: mo.cuotaPie > 0 ? pesosInforme(mo.cuotaPie) : null } : null,
    },
    num: { arriendo: c.arriendoCLP, dividendo: mo && mo.d.dividendo > 0 ? mo.d.dividendo : null, queda: c.flujoCLP, rindePct: c.capRatePct, partir: mo?.partir?.n ?? null, gastosTotal: mo && mo.filas.length ? mo.total : null, cuotaPie: mo?.cuotaPie ?? null },
    aFavor: h.aFavor, enContra: h.enContra, loQueVe: [...x.loQueVe], firmado: true, invertir: null, fuente: x.motor ? "datos_fijos" : "ficha",
    expl: x.motor ? explDelMotor(x.motor.results, x.motor.input) : null, supuestos: mo?.supuestos ?? null,
  };
}
