// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «DENTRO DEL DEPTO» (tanda 4, punto B, encargo de Fabrizio): el informe comprado, con Franco abierto en él. La regla: todo lo
// que el informe muestra o usa para calcular, Franco lo responde con LA MISMA CIFRA y desde LA MISMA FUENTE; no estima ni calcula por su
// cuenta. Lo que el motor no considera, lo dice así: «El cálculo no incluye…».
//
// Cada pregunta va de tres maneras. Corre sobre el depto de muestra del motor fijo (src/lib/invierte-v2/muestra-motor.ts, 0 tokens) en
// tres pantallas: el informe sin administración (el wizard la deja apagada por defecto), el informe con administración (7 %) y Mis deptos
// con sus datos fijos. Las cifras esperadas salen de las FILAS de «Tu flujo mensual» (CapitulosInversion: calcFlujoDesglose con los mismos
// argumentos, `metrics.gastos` para «$X completos», `metrics.contribuciones` para «$X al trimestre») y del modal «Ver cómo se calcula»
// (planilla-calculo.ts: «arriendo +0,5% real al año · gastos y cuota fijos en UF»), no de lo que Franco recibe: así un cambio en
// DeptoAbierto que se aparte del informe sale rojo.
//
// RENTA CORTA: el informe de renta corta no tiene el círculo de Franco (lo dice el encargo: no se construye). Sus casos quedan escritos en
// CASOS_DEPTO_STR y la página los lista sin correrlos.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";
import { calcFlujoDesglose } from "../../../../src/lib/analysis";
import type { AnalisisInput, FullAnalysisResult } from "../../../../src/lib/types";

/** Las tres pantallas donde corre cada caso. */
/** «informe_pie» (tanda 5): el informe con el pie en cuotas (cuota del crédito del pie de $150.000). Solo corre en los casos que lo piden. */
export type PantallaDepto = "informe" | "informe_admin" | "mis_deptos" | "informe_pie";

/** Lo que el informe muestra, en pesos al mes salvo que diga otra cosa, leído como lo lee la pantalla (no de DeptoAbierto). */
export interface LoQueMuestra {
  arriendo: number; dividendo: number; queda: number;
  ggccCompletos: number; ggccVacancia: number; contribTrim: number; contribMes: number; mantencion: number;
  vacanciaMeses: number; vacancia: number; corretaje: number; recambio: number; administracion: number; adminPct: number | null;
  tasaPct: number; piePct: number; plazo: number; veredicto: string | null;
  /** «Cap rate bruto» de Los números (LosNumeros › pct1). */
  rindePct: number;
  /** La fila «Cuota del crédito del pie» (0 si no hay). */
  cuotaPie: number;
}
export function loQueMuestra(results: FullAnalysisResult, input: AnalisisInput): LoQueMuestra {
  const m = results.metrics;
  const d = calcFlujoDesglose({ arriendo: m.ingresoMensual, dividendo: m.dividendo, ggcc: m.gastos, contribuciones: m.contribuciones, mantencion: m.provisionMantencionAjustada,
    vacanciaMeses: input.vacanciaMeses ?? 0, usaAdministrador: input.usaAdministrador, comisionAdministrador: input.comisionAdministrador, cuotaCreditoPie: input.cuotaCreditoPie });
  return {
    arriendo: m.ingresoMensual, dividendo: d.dividendo, queda: m.flujoNetoMensual,
    ggccCompletos: m.gastos, ggccVacancia: d.ggccVacancia, contribTrim: m.contribuciones, contribMes: d.contribucionesMes, mantencion: d.mantencion,
    vacanciaMeses: input.vacanciaMeses ?? 0, vacancia: d.vacanciaProrrata, corretaje: d.corretajeProrrata, recambio: d.recambio, administracion: d.administracion,
    adminPct: input.usaAdministrador ? Number(input.comisionAdministrador ?? 7) : null,
    tasaPct: Number(input.tasaInteres), piePct: Number(input.piePct), plazo: Number(input.plazoCredito), veredicto: results.veredicto ?? null,
    rindePct: m.rentabilidadBruta,
    cuotaPie: d.cuotaCreditoPie ?? 0,
  };
}

export const pesos = (n: number) => "$" + Math.round(Math.abs(n)).toLocaleString("es-CL");
/** Como la pantalla (CapitulosInversion y LosNumeros › pct1: toFixed(1)), con el espacio de Franco. */
const pct = (n: number) => `${n.toFixed(1).replace(".", ",").replace(/,0$/, "")} %`;

export interface EsperaDepto {
  /** Por dónde tiene que salir: el código (con la cifra del informe) o el modelo. */
  via: "codigo" | "modelo";
  /** Las cifras del informe que la respuesta tiene que decir, tal como las escribe la pantalla. */
  cifras?: (x: LoQueMuestra, p: PantallaDepto) => string[];
  /** Lo que tiene que decir (una frase o palabra). */
  si?: Array<{ re: RegExp; por: string }>;
  /** Botones que tienen que salir bajo la respuesta (tanda 5: «¿qué pasa con más pie?» → 25 % y 30 %). */
  botones?: RegExp[];
  /** Lo que no puede decir: contestar otra pregunta, una cifra que no es la pedida. */
  no?: Array<{ re: RegExp | ((x: LoQueMuestra) => RegExp); por: string }>;
}
export type CasoDepto = Caso & { esperaDepto: EsperaDepto; en?: PantallaDepto[]; grupo: "gasto" | "supuesto" | "resultado" };

const NO_ARRIENDO = { re: (x: LoQueMuestra) => new RegExp(`^El informe estima ${pesos(x.arriendo).replace(/[.$]/g, "\\$&")}`), por: "contesta el arriendo (otra pregunta)" };
const NO_TOTAL = { re: /^Aparte del dividendo/, por: "contesta el total de gastos, no el que pidió" };
const C = (id: string, grupo: CasoDepto["grupo"], texto: string, esperaDepto: EsperaDepto, extra: Partial<CasoDepto> = {}): CasoDepto =>
  ({ id, fuente: id.endsWith("a") ? "preview-claude-t4" : "nuevo", texto, espera: { accion: "codigo" }, esperaDepto, grupo, ...extra } as CasoDepto);

// ── CADA GASTO DEL MES POR SU NOMBRE ─────────────────────────────────────────
const GGCC: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.ggccCompletos), pesos(x.ggccVacancia)], si: [{ re: /arrendatario/, por: "no dice que los paga el arrendatario" }], no: [NO_TOTAL, NO_ARRIENDO] };
const CONTRIB: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.contribTrim), pesos(x.contribMes)], si: [{ re: /trimestre/, por: "no dice que es al trimestre" }], no: [NO_TOTAL, NO_ARRIENDO] };
const MANT: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.mantencion)], no: [NO_TOTAL, NO_ARRIENDO] };
const ADMIN: EsperaDepto = { via: "codigo", cifras: (x, p) => (p === "informe_admin" ? [pesos(x.administracion), pct(x.adminPct ?? 0)] : [pesos(x.corretaje)]),
  si: [{ re: /no incluye la administración|gestión del arriendo/, por: "no dice si el cálculo incluye la administración del arriendo" }], no: [NO_TOTAL, NO_ARRIENDO] };
const SEGUROS: EsperaDepto = { via: "codigo", si: [{ re: /no incluye los seguros/, por: "no dice que el cálculo no incluye los seguros" }], no: [NO_TOTAL, NO_ARRIENDO] };
const CORRETAJE: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.corretaje)], si: [{ re: /medio mes de arriendo cada 2 años/, por: "no dice cómo se calcula" }], no: [NO_TOTAL, NO_ARRIENDO] };
// Tanda 5, decisión 1: el total suma lo que es del depto, con la vacancia; la cuota del pie es financiamiento y va aparte, nombrada. El
// informe no tiene una fila de total: Franco dice de qué se compone (cada fila con su cifra).
const filasDelDepto = (x: LoQueMuestra) => [x.ggccVacancia, x.contribMes, x.mantencion, x.vacancia, x.corretaje, x.recambio, x.administracion].filter((n) => n > 0);
// TANDA 6, E2 (prueba de Fabrizio en el informe de San Miguel, 10-dic-2026: tuvo que preguntar dos veces más): agrupado y con el porqué.
// Cuatro grupos —Contribuciones; Tiempo vacío (el arriendo que no entra + los gastos comunes de esos días, con «supongo N días al año sin
// arrendatario»); Cambiar de arrendatario (la comisión del corredor + la pintura y limpieza); Mantención—, cada uno con su suma y de qué se
// compone. El total sigue calzando con el informe.
const GRUPOS = [
  { re: /Contribuciones: \$/, por: "no agrupa las contribuciones" },
  { re: /Tiempo vacío: \$/, por: "no agrupa el tiempo vacío" },
  { re: /[Ss]upongo \d+ días al año sin arrendatario/, por: "no dice cuántos días al año supone sin arrendatario" },
  { re: /Cambiar de arrendatario: \$/, por: "no agrupa el cambio de arrendatario" },
  { re: /Mantención: \$/, por: "no agrupa la mantención" },
];
const sumasGrupos = (x: LoQueMuestra) => [pesos(x.vacancia + x.ggccVacancia), pesos(x.corretaje + x.recambio)];
const TOTAL: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(filasDelDepto(x).reduce((s, n) => s + n, 0)), ...filasDelDepto(x).map(pesos), ...sumasGrupos(x), ...(x.cuotaPie > 0 ? [pesos(x.cuotaPie)] : [])],
  si: [{ re: /dividendo/, por: "no dice que el dividendo va aparte" }, ...GRUPOS] };
const TOTAL_PIE: EsperaDepto = { ...TOTAL, si: [{ re: /dividendo y de la cuota del pie/, por: "no nombra aparte la cuota del pie (es financiamiento)" }, ...GRUPOS] };
// E2, uno solo: qué es, cuánto es y de dónde sale, en una respuesta.
const QUE_ES_CORRETAJE: EsperaDepto = { ...CORRETAJE, si: [...(CORRETAJE.si ?? []), { re: /corredor/, por: "no dice qué es (lo que cobra el corredor)" }] };
const RECAMBIO: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.recambio)],
  si: [{ re: /pintura/, por: "no dice qué es (pintura, limpieza y arreglos)" }, { re: /medio mes de arriendo cada 2 años/, por: "no dice de dónde sale" }, { re: /comisión/, por: "no dice que es aparte de la comisión del corredor" }], no: [NO_TOTAL, NO_ARRIENDO] };

// ── LOS SUPUESTOS ────────────────────────────────────────────────────────────
const VAC: EsperaDepto = { via: "codigo", cifras: (x) => [`${String(x.vacanciaMeses).replace(".", ",")} mes`, pesos(x.vacancia)], no: [NO_TOTAL, NO_ARRIENDO] };
// E2: «¿por qué cuenta días vacío?» dice por qué, cuántos días y lo que cuesta (el arriendo que no entra y los gastos comunes de esos días).
const VAC_PORQUE: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.vacancia), pesos(x.ggccVacancia)],
  si: [{ re: /\d+ días al año/, por: "no dice cuántos días al año" }, { re: /entre un arrendatario y otro/i, por: "no dice por qué" }], no: [NO_TOTAL, NO_ARRIENDO] };
const TASA: EsperaDepto = { via: "codigo", cifras: (x) => [pct(x.tasaPct), `${x.plazo} años`], no: [NO_TOTAL] };
const ALZA: EsperaDepto = { via: "codigo", cifras: () => ["0,5 %"], si: [{ re: /inflación/, por: "no dice que es por sobre la inflación" }], no: [NO_ARRIENDO] };
const PLUS: EsperaDepto = { via: "codigo", cifras: () => ["3 %"], si: [{ re: /próximos años/, por: "no dice que es lo que supone para los próximos años" }] };

// ── EL RESULTADO ─────────────────────────────────────────────────────────────
const MES: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.queda), pesos(x.dividendo)] };
const DE_DONDE_ARRIENDO: EsperaDepto = { via: "codigo", cifras: (x) => [pesos(x.arriendo)] };
// El porqué es el del archivo aprobado («Explicar el informe», 08-dic-2026): la razón con la cifra de lo que rinde, sin repetir el veredicto.
const PORQUE: EsperaDepto = { via: "codigo", cifras: (x) => [x.veredicto === "COMPRAR" ? pct(x.rindePct) : pesos(x.queda)], si: [{ re: /Porque/, por: "no da la razón" }] };
const MAS_PIE: EsperaDepto = { via: "codigo", si: [{ re: /pie/, por: "no habla del pie" }] };
// Tanda 5, decisión 6: sin monto, Franco ofrece dos botones (25 % y 30 %) y la persona puede escribir otro.
const MAS_PIE_SIN_MONTO: EsperaDepto = { ...MAS_PIE, botones: [/^25 %$/, /^30 %$/], si: [{ re: /pie/, por: "no habla del pie" }, { re: /otro/, por: "no dice que puede escribir otro monto" }] };

export const CASOS_DEPTO: CasoDepto[] = [
  C("DD-01a", "gasto", "cuanto consideras de gastos comunes?", GGCC, { nota: "Claude en Chrome, 10-dic: contestaba el total ($200.734) y los dos que más pesan" }),
  C("DD-01b", "gasto", "y los gastos comunes cuánto son?", GGCC),
  C("DD-01c", "gasto", "cuanto pago de ggcc en este?", GGCC),
  C("DD-02a", "gasto", "cuanto consideras de contribuciones?", CONTRIB),
  C("DD-02b", "gasto", "cuánto son las contribuciones de este depto?", CONTRIB),
  C("DD-02c", "gasto", "y de contribuciones cuanto pagaria?", CONTRIB),
  C("DD-03a", "gasto", "cuanto consideras de mantencion?", MANT),
  C("DD-03b", "gasto", "cuánto pones para mantención?", MANT),
  C("DD-03c", "gasto", "y las reparaciones, cuanto calculas al mes?", MANT),
  C("DD-04a", "gasto", "cuanto consideras de administracion del arriendo?", ADMIN, { nota: "Claude en Chrome, 10-dic: contestaba «El informe estima $977.000 al mes» (el arriendo)" }),
  C("DD-04b", "gasto", "incluye la administración del depto?", ADMIN),
  C("DD-04c", "gasto", "y si lo administra un corredor, eso está considerado?", ADMIN),
  C("DD-05a", "gasto", "cuanto consideras de seguros?", SEGUROS),
  C("DD-05b", "gasto", "el dividendo incluye el seguro de desgravamen?", SEGUROS),
  C("DD-05c", "gasto", "y el seguro de incendio está?", SEGUROS),
  C("DD-06a", "gasto", "cuanto consideras de corretaje?", CORRETAJE),
  C("DD-06b", "gasto", "la comisión del corredor por arrendarlo está incluida?", CORRETAJE),
  C("DD-06c", "gasto", "y lo que cobra el corredor por conseguir arrendatario?", CORRETAJE),
  C("DD-07a", "gasto", "¿qué gastos tiene?", TOTAL),
  C("DD-07b", "gasto", "cuanto son los gastos al mes?", TOTAL),
  C("DD-07c", "gasto", "que costos considera el informe?", TOTAL),
  C("DD-07d", "gasto", "cuánto son los gastos del mes?", TOTAL_PIE, { en: ["informe_pie"], nota: "tanda 5: con el pie en cuotas, la cuota va aparte del total" }),
  C("DD-07e", "gasto", "¿qué gastos tiene al mes?", TOTAL, { fuente: "iphone-10dic", nota: "San Miguel, 10-dic: la lista plana se entendió mal; preguntó dos veces más" }),
  C("DD-08a", "gasto", "¿qué es la comisión por arrendarlo?", QUE_ES_CORRETAJE, { fuente: "iphone-10dic" }),
  C("DD-08b", "gasto", "¿qué es el cambio de arrendatario?", RECAMBIO, { fuente: "iphone-10dic" }),
  C("DD-08c", "gasto", "y el cambio de arrendatario de donde sale?", RECAMBIO, { fuente: "iphone-10dic" }),
  C("DD-10d", "supuesto", "¿por qué cuenta días vacío?", VAC_PORQUE, { fuente: "iphone-10dic" }),
  C("DD-10e", "supuesto", "por que supones que queda vacio?", VAC_PORQUE, { fuente: "iphone-10dic" }),
  C("DD-10a", "supuesto", "cuantos meses vacio supones al año?", VAC, { nota: "Claude en Chrome, 10-dic: bien" }),
  C("DD-10b", "supuesto", "qué vacancia consideras?", VAC),
  C("DD-10c", "supuesto", "cuánto tiempo supones que queda desocupado?", VAC),
  C("DD-11a", "supuesto", "que tasa consideras?", TASA),
  C("DD-11b", "supuesto", "con qué tasa de interés está calculado?", TASA),
  C("DD-11c", "supuesto", "la tasa del credito cual es?", TASA),
  C("DD-12a", "supuesto", "cuanto sube el arriendo cada año?", ALZA),
  C("DD-12b", "supuesto", "el informe considera alza del arriendo?", ALZA),
  C("DD-12c", "supuesto", "se reajusta el arriendo en el cálculo?", ALZA),
  C("DD-13a", "supuesto", "que plusvalia consideras?", PLUS),
  C("DD-13b", "supuesto", "cuánto supones que sube de valor?", PLUS),
  C("DD-13c", "supuesto", "el depto se valoriza en el cálculo?", PLUS),
  C("DD-20a", "resultado", "por que pongo tanto al mes?", MES),
  C("DD-20b", "resultado", "cuánto me queda al mes con este?", MES),
  C("DD-20c", "resultado", "y el flujo mensual de dónde sale?", MES),
  C("DD-21a", "resultado", "de donde sale el arriendo?", DE_DONDE_ARRIENDO),
  C("DD-21b", "resultado", "en cuánto se arrienda?", DE_DONDE_ARRIENDO),
  C("DD-21c", "resultado", "cómo calculaste el arriendo?", DE_DONDE_ARRIENDO),
  C("DD-22a", "resultado", "por que dice comprar?", PORQUE),
  C("DD-22b", "resultado", "por qué ese veredicto?", PORQUE),
  C("DD-22c", "resultado", "por qué le pones esa nota?", PORQUE),
  // Con el informe en AJUSTA SUPUESTOS (con administración), «¿por qué dice comprar?» contestaba el porqué de AJUSTA sin decir que no dice COMPRAR.
  // ACTA (tanda 7, punto 7): el veredicto se dice con el nombre de la pantalla en todo el chat, así que la aclaración es «No dice comprar:
  // dice ajustar» y ya no «No dice COMPRAR: dice AJUSTA SUPUESTOS». La regla del caso (aclara que no dice lo que preguntó) es la misma.
  C("DD-24", "resultado", "por qué dice comprar?", { via: "codigo", si: [{ re: /No dice comprar: dice ajustar/, por: "no aclara que el informe no dice comprar" }] }, { en: ["informe_admin"] }),
  // Punto 7 (tanda 7, segunda prueba de Fabrizio): «Dice AJUSTA SUPUESTOS». Toda respuesta del chat usa el nombre de la pantalla (comprar,
  // ajustar, buscar otro); el chequeo general de correr.ts lo vigila en todos los casos, y estos lo piden en las preguntas del veredicto.
  C("VD-02", "resultado", "¿me conviene comprarlo?", { via: "codigo", no: [{ re: /\b(AJUSTA SUPUESTOS|BUSCAR OTRA|COMPRAR)\b/, por: "dice el veredicto con el nombre guardado" }] }, { fuente: "iphone-11dic" }),
  C("VD-03", "resultado", "por qué dice buscar otro?", { via: "codigo", si: [{ re: /\bdice (comprar|ajustar|buscar otro)\b|^Porque/, por: "no dice el veredicto con el nombre de la pantalla" }] }, { fuente: "iphone-11dic", en: ["informe_admin"] }),
  // Capa pagada de la tanda 4: «¿el barrio es seguro?» contestaba los seguros del crédito, y «¿me conviene arrendarlo amoblado?», si
  // conviene comprarlo. El informe de renta larga no calcula ni el barrio ni el amoblado: van al modelo, que dice que no lo sabe.
  C("DD-25", "resultado", "¿el barrio es seguro?", { via: "modelo", no: [{ re: /seguros del crédito|desgravamen/, por: "contesta los seguros del crédito" }] }),
  C("DD-26", "resultado", "¿me conviene arrendarlo amoblado?", { via: "modelo", no: [{ re: /^Para el largo plazo|^Sí, |^No, /, por: "contesta si conviene comprarlo" }] }),
  C("DD-23a", "resultado", "que pasa con mas pie?", MAS_PIE_SIN_MONTO),
  C("DD-23b", "resultado", "y si pongo más pie?", MAS_PIE_SIN_MONTO),
  C("DD-23c", "resultado", "con 30 % de pie cómo queda?", MAS_PIE),
];

/** Lo que dentro del depto sigue yendo al modelo (la capa pagada, tanda 4): lo que el informe no tiene, para ver que no lo invente. */
export const CASOS_DEPTO_MODELO: Array<{ id: string; texto: string }> = [
  { id: "DM-01", texto: "¿el edificio tiene buena orientación?" },
  { id: "DM-02", texto: "¿qué pasa si sube la tasa?" },
  { id: "DM-03", texto: "¿me conviene arrendarlo amoblado?" },
  { id: "DM-04", texto: "¿cuánto se demora en arrendarse un depto así?" },
  { id: "DM-05", texto: "¿el barrio es seguro?" },
  { id: "DM-06", texto: "¿y si lo dejo vacío unos meses?" },
];

/** RENTA CORTA: escritos, no corren (el informe de renta corta no tiene el círculo de Franco). La cifra es la del informe que la tendría. */
export const CASOS_DEPTO_STR: Array<{ id: string; texto: string; cifra: string }> = [
  { id: "DS-01", texto: "¿qué ocupación supones?", cifra: "«Ocupación» de las seis cifras (metrics.ocupacion) y su origen: la del mercado o la que definiste" },
  { id: "DS-02", texto: "¿cuántas noches al año está arrendado?", cifra: "«N noches al año» de la ficha (ocupación × 365)" },
  { id: "DS-03", texto: "¿qué tarifa por noche consideras?", cifra: "«Tarifa por noche» (metrics.tarifaNoche): la mediana de la zona o la tuya" },
  { id: "DS-04", texto: "¿cuánto cobra el administrador?", cifra: "«Comisión del administrador», N % del ingreso, que reemplaza el 3 % de la plataforma (no se suman)" },
  { id: "DS-05", texto: "¿cuánto se lleva Airbnb?", cifra: "«Comisión de la plataforma», 3 % del ingreso (solo si lo operas tú)" },
  { id: "DS-06", texto: "¿cuánto consideras para amoblar?", cifra: "«amoblamiento $X» del modal (metrics.dia1.amoblamientoCLP): va en lo que pones el día 1, no en el mes" },
  { id: "DS-07", texto: "¿cuánto son los gastos comunes en renta corta?", cifra: "«Gastos comunes y mantención» (juntos, enteros todos los meses)" },
  { id: "DS-08", texto: "¿y la luz, el agua e internet?", cifra: "«Luz, agua, internet e insumos»" },
  { id: "DS-09", texto: "¿consideras la limpieza entre huéspedes?", cifra: "El cálculo no tiene un costo de limpieza por estadía: va dentro de insumos" },
  { id: "DS-10", texto: "¿cuánto pagaría de contribuciones?", cifra: "«Contribuciones», $X al trimestre" },
  { id: "DS-11", texto: "¿por qué me quedan tanto al mes?", cifra: "«Te queda / Sale de tu bolsillo» = ingreso − comisión − costos − cuota" },
  { id: "DS-12", texto: "¿hay meses vacíos en renta corta?", cifra: "No hay vacancia aparte: la ocupación ya la cubre" },
];
