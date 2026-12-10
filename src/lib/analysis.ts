import type {
  AnalisisInput,
  AnalysisMetrics,
  MonthlyCashflow,
  YearProjection,
  ExitScenario,
  RefinanceScenario,
  SensitivityRow,
  Desglose,
  FullAnalysisResult,
  NegociacionScenario,
  MetricaSobreCapital,
  MetricaTIR,
  RazonSinCapital,
  PreEntregaGanancia,
  UniversoDepto,
} from "./types";
import { metricaNoAplica, metricaNoCalculable, metricaValor, metricaValorONull } from "./types";
import { PESOS_SCORE_LTR, puntajeCashOnCash, puntajeTir, combinarConReparto } from "./score-retorno";
import { REFI_LTV, ratioCuotaRefi } from "./refinanciamiento";
import { sobreprecioDeHoy } from "./sobreprecio-venta";
import { cuotasConDividendo, cuotasDelAnio, cuotasPieValidas } from "./obra-nueva";
import { calcularMixPalancas, type SondaMix } from "./mix-palancas";
import { filtroAjustarSinCamino } from "./ajustar-sin-camino";
import { rescatarPorPieYPlazo } from "./rescate-pie-plazo";
import { pieSeMueveEnLaGrilla } from "./pie-se-mueve";
import { aplicarEncuadreVeredicto } from "./encuadre-veredicto";
import { calcIRRPct } from "./finance/irr";
import { resolverContribuciones } from "./contribuciones";
import { calcInversionInicialCLP } from "./inversion-inicial";
import { calcCapexPuestaAPunto, buildHallazgoPuestaAPunto } from "./capex-puesta-a-punto";
import { resolverModeloCostos, provisionMantencionAnio, getMantencionRateLegacy } from "./modelo-costos";
import { getCapRefComuna, buildHallazgoCapRate, capRateDisplayPct, capRateNetoLtrPct } from "./cap-rate-hallazgo";
import { buildHallazgoTIR } from "./tir-hallazgo";
import { buildHallazgoSensibilidad } from "./sensibilidad-hallazgo";
import { buildHallazgoDistanciaVeredicto, esCasoPrecioJusto, DIST_PIE_TOPE_PCT, DIST_TOPE_AJUSTA_PCT } from "./distancia-veredicto-hallazgo";
import { buildHallazgoPatrimonio } from "./patrimonio-hallazgo";
import { buildHallazgoFlujoMensual, aplicarVeredictoAFlujo, aplicarHorizonteAFlujo, analizarHorizonteFlujo, type HorizonteFlujo } from "./flujo-mensual-hallazgo";
import { esReferenciaContrastable, resolverArriendoReferencia, resolverProcedenciaArriendo } from "./arriendo-referencia";
import { getPlusvaliaRef, resolvePlusvaliaComuna, buildHallazgoPlusvalia, PLUSVALIA_REF_REAL } from "./plusvalia-hallazgo";
import { buildPrecioVsComuna } from "./precio-vs-comuna";
import { resolverValorMercado, vmFrancoUFDe, resolverUniversoDepto } from "./valor-mercado";
import { SOBREPRECIO_GATE_UMBRAL_PCT } from "./sobreprecio-hallazgo";
import { repartoIngreso } from "./reparto-ingreso";
import type { MedianaComunaInyectada } from "./comuna-stats";
import { buildHallazgoSobreprecio } from "./sobreprecio-hallazgo";
import { colorClasificacion } from "./results-helpers";
import { findNearestStation } from "./metro-stations";
import { PLUSVALIA_ESTIMADO as PLUSVALIA_HISTORICA, PLUSVALIA_ESTIMADO_DEFAULT as PLUSVALIA_DEFAULT } from "./plusvalia-estimado.gen";
import { PLUSVALIA_PROYECCION_ANUAL, INFLACION_PROYECCION_ANUAL, crecimientoReal } from "./plusvalia-proyeccion";
import {
  TASA_MERCADO_FALLBACK,
  calcTasaConSubsidio,
  calificaSubsidio as calificaSubsidioHelper,
  aplicaSubsidio,
} from "./constants/subsidio";
import { classifyFinancingHealth, MARKET_AVG_TASA_UF } from "./financing-health";
import { buildHallazgoEstructuraFinanciamiento } from "./estructura-financiamiento-hallazgo";
import type { Veredicto } from "./types";
import { SCORE_CORTE_COMPRAR, SCORE_CORTE_AJUSTA } from "./score-cortes";

// El valor de la UF se pasa explícitamente como parámetro a cada función que
// lo necesita. Antes existía un módulo-level `UF_CLP` mutable vía `setUFValue`,
// pero ese patrón causaba un bug: el cliente nunca propagaba la UF al motor,
// produciendo divergencia entre snapshots persistidos (UF server) y
// recálculos en runtime (UF default 38800). Ver
// audit/sesionA-residual-2/diagnostico.md.

// Mantención mensual: fuente única en modelo-costos.ts (`provisionMantencionAnio`, que
// respeta la provisión declarada y si no llama a `calcMantencionMensual` con la antigüedad
// efectiva), gateada por `input.methodologyVersion` (legacy = % del precio; v3 = UF/m² por
// antigüedad con techo 6% del arriendo). El mes de la tabla (t = 0) y el año 1 del loop de
// proyecciones son EL MISMO número desde el 21-sep-2026; antes diferían en 328 filas.

// DEUDA (fuera de alcance del hallazgo de plusvalía): la proyección de patrimonio
// (calcProjections, :488/548) usa esta tasa GLOBAL hardcodeada en vez de la tasa
// histórica per-comuna que sí usa el scoring (:823-824) y el hallazgo de plusvalía.
// Es incoherente: infla/depila el patrimonio proyectado respecto del score. Pendiente
// de unificar (reusar PLUSVALIA_HISTORICA[comuna].anualizada como default del proyector).
// Tasa de proyección de plusvalía a futuro — fuente única en plusvalia-proyeccion.ts (3%).
// Unificada LTR+STR en la rama motor-supuestos (antes 0.04 acá, 0.03 en STR).
const PLUSVALIA_ANUAL = PLUSVALIA_PROYECCION_ANUAL;
const ARRIENDO_INFLACION = 0.035;
const GGCC_INFLACION = 0.03;
const INFLACION_UF = INFLACION_PROYECCION_ANUAL; // UF tracks inflation ~3%/yr — dividendo in CLP grows at this rate
// La proyección va en PESOS DE HOY (29-sep-2026, plusvalia-proyeccion.ts): cada término crece solo
// lo que supera a la inflación. El arriendo 3,5% nominal es ≈0,49% real; gastos 3% nominal, 0% real;
// la cuota, fija en UF, 0% real.
/** Lo que el arriendo sube por sobre la inflación cada año (≈0,5 %). Exportado para que Franco lo diga con la misma cifra (tanda 4, B). */
export const ARRIENDO_REAL = crecimientoReal(ARRIENDO_INFLACION);
const GGCC_REAL = crecimientoReal(GGCC_INFLACION);
const DIVIDENDO_REAL = crecimientoReal(INFLACION_UF);
const COMISION_VENTA = 0.02;
const GASTOS_CIERRE_PCT = 0.02; // ~2% of purchase price (notaría, CBR, timbres, tasación)
const CORRETAJE_COMPRA_PCT = 0.02; // 2% corretaje del comprador — usual en usados (en nuevo va en el precio)

// =========================================
// Helpers
// =========================================

export function calcDividendo(creditoCLP: number, tasaAnual: number, plazoAnos: number): number {
  if (creditoCLP <= 0) return 0;
  const tasaMensual = tasaAnual / 100 / 12;
  const n = plazoAnos * 12;
  if (tasaMensual === 0) return Math.round(creditoCLP / n);
  return Math.round((creditoCLP * tasaMensual) / (1 - Math.pow(1 + tasaMensual, -n)));
}

/**
 * Inverso algebraico de `calcDividendo`: a qué precio de compra la cuota del
 * crédito queda igual al arriendo, con el pie y el plazo dados. Responde la
 * pregunta de las páginas de comuna — "¿el arriendo cubre la cuota?" —, donde
 * el único egreso declarado es el dividendo.
 *
 * POR QUÉ NO SE USA `calcPrecioParaFlujo` PARA ESTO. Esa función responde por el
 * flujo COMPLETO y descuenta corretaje y recambio de forma incondicional
 * (`arriendo × 0,5/24` cada uno = `arriendo/24` ≈ 4,17%), aun con todos sus
 * parámetros de gasto en cero. Sirve para el precio de flujo neutro del informe
 * de un depto; acá rompía la promesa visible de la página, porque el dividendo
 * al precio devuelto quedaba 4,17% BAJO el arriendo. Medido sobre 24
 * combinaciones de tasa y arriendo: las 24 fallaban con ese mismo sesgo.
 *
 * Invariante que defiende `scripts/test-precio-para-cuota.ts`:
 *   calcDividendo(precio × (1 − pie/100), tasa, plazo) === arriendo,
 * módulo el redondeo a peso que hace `calcDividendo`.
 *
 * Devuelve CLP sin redondear (igual que `calcPrecioParaFlujo`): el redondeo es
 * decisión de quien presenta, no del motor. 0 cuando la pregunta no tiene
 * sentido (arriendo o plazo no positivos, o pie de 100% — sin crédito no hay
 * cuota que igualar).
 */
export function calcPrecioParaCuota(
  arriendoCLP: number, piePct: number, tasaAnual: number, plazoAnos: number
): number {
  if (!(arriendoCLP > 0) || !(plazoAnos > 0)) return 0;
  const financiamiento = (100 - piePct) / 100;
  if (financiamiento <= 0) return 0;
  const tasaMensual = tasaAnual / 100 / 12;
  const n = plazoAnos * 12;
  // Espejo de las dos ramas de calcDividendo, despejando el crédito.
  if (tasaMensual === 0) return (arriendoCLP * n) / financiamiento;
  const factorAmort = tasaMensual / (1 - Math.pow(1 + tasaMensual, -n));
  return arriendoCLP / (financiamiento * factorAmort);
}

function saldoCredito(creditoInicial: number, tasaAnual: number, plazoAnos: number, mesActual: number): number {
  const tasaMensual = tasaAnual / 100 / 12;
  const n = plazoAnos * 12;
  if (tasaMensual === 0) return creditoInicial * (1 - mesActual / n);
  const dividendo = (creditoInicial * tasaMensual) / (1 - Math.pow(1 + tasaMensual, -n));
  return creditoInicial * Math.pow(1 + tasaMensual, mesActual) -
    dividendo * ((Math.pow(1 + tasaMensual, mesActual) - 1) / tasaMensual);
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

// =========================================
// Ingreso mensual
// =========================================

function calcIngresoMensual(input: AnalisisInput): number {
  // Base rent + parking + storage income
  return input.arriendo + (input.arriendoEstacionamiento || 0) + (input.arriendoBodega || 0);
}

// =========================================
// Flujo Neto Centralizado
// =========================================

export interface FlujoDesglose {
  arriendo: number;
  dividendo: number;
  ggccVacancia: number;
  contribucionesMes: number;
  mantencion: number;
  vacanciaProrrata: number;
  corretajeProrrata: number;
  recambio: number;
  administracion: number;
  /** La cuota del crédito con que se cubre el pie («otra fuente» con crédito). 0 sin crédito. */
  cuotaCreditoPie: number;
  totalEgresos: number;
  flujoNeto: number;
}

/**
 * Función centralizada para calcular el flujo neto mensual estabilizado.
 * TODOS los componentes de la app deben usar esta función para evitar discrepancias.
 */
export function calcFlujoDesglose(datos: {
  arriendo: number;
  dividendo: number;
  ggcc: number;
  contribuciones: number;
  mantencion: number;
  vacanciaMeses: number;
  usaAdministrador?: boolean;
  comisionAdministrador?: number;
  /** CLP al mes; ausente ⇒ 0 (análisis sin crédito para el pie: byte-idénticos). */
  cuotaCreditoPie?: number;
}): FlujoDesglose {
  const arriendo = datos.arriendo;
  const dividendo = datos.dividendo;
  const ggccVacancia = Math.round((datos.ggcc * datos.vacanciaMeses) / 12);
  const contribucionesMes = Math.round(datos.contribuciones / 3);
  const mantencion = datos.mantencion;
  const vacanciaProrrata = Math.round((datos.arriendo * datos.vacanciaMeses) / 12);
  const corretajeProrrata = Math.round((datos.arriendo * 0.5) / 24);
  // Turnover costs (painting, deep clean, minor repairs) ≈ half month's rent every 2 years
  const recambio = Math.round((datos.arriendo * 0.5) / 24);
  // Administración: % del arriendo, prorrateado por meses con arrendatario
  const administracion = datos.usaAdministrador
    ? Math.round((datos.arriendo * (datos.comisionAdministrador ?? 7) / 100) * (12 - datos.vacanciaMeses) / 12)
    : 0;

  // La cuota del crédito del pie («otra fuente» con crédito, 27-sep-2026): una obligación más del
  // mes, con o sin arrendatario.
  const cuotaCreditoPie = Math.max(0, Math.round(datos.cuotaCreditoPie ?? 0));

  const totalEgresos = dividendo + ggccVacancia + contribucionesMes + mantencion + vacanciaProrrata + corretajeProrrata + recambio + administracion + cuotaCreditoPie;
  const flujoNeto = arriendo - totalEgresos;

  return { arriendo, dividendo, ggccVacancia, contribucionesMes, mantencion, vacanciaProrrata, corretajeProrrata, recambio, administracion, cuotaCreditoPie, totalEgresos, flujoNeto };
}

/**
 * OBLIGACIONES DE UN MES VACÍO — lo que el dueño paga de su bolsillo cuando no hay
 * arrendatario: el dividendo completo, los gastos comunes COMPLETOS y las
 * contribuciones del mes. Es el escenario que la doctrina ##5.bis.b manda narrar en
 * los casos de pie 0, y el que el cierre del capítulo II pone en plata.
 *
 * LOS GASTOS COMUNES VAN COMPLETOS, no la prorrata. `calcFlujoDesglose` devuelve
 * `ggccVacancia` = ggcc × meses de vacancia ÷ 12, que es lo correcto para el FLUJO
 * PROMEDIO —el arrendatario los paga los meses que está— pero no para este escenario:
 * el mes que el depto está vacío los paga el dueño, enteros. Usar la prorrata acá
 * subestima el golpe, que es justo lo contrario de lo que el escenario existe para
 * mostrar.
 *
 * Las contribuciones vienen TRIMESTRALES en `metrics.contribuciones` (mismo /3 que
 * `contribucionesMes` del desglose).
 *
 * Fuente única a propósito: la cifra la usan el cierre del capítulo II y el bloque
 * «Un mes de vacancia, en plata» del drawer de estructura. Estaban calculándola por
 * separado y una de las dos lo hacía mal.
 */
export function calcMesVacio(datos: { dividendo: number; ggcc: number; contribuciones: number; cuotaCreditoPie?: number }): number {
  // La cuota del crédito del pie («otra fuente» con crédito, 27-sep-2026) también se paga ese mes.
  return Math.round(datos.dividendo + datos.ggcc + Math.round(datos.contribuciones / 3) + Math.max(0, datos.cuotaCreditoPie ?? 0));
}

// =========================================
// Core Metrics
// =========================================

// `asOf` es la fecha "de análisis" CONGELADA (espejo de ufFrozen): el render la
// re-deriva de created_at, la creación pasa new Date(). Nunca se lee `new Date()`
// vivo acá dentro → el mismo análisis recomputado en fechas distintas ya no deriva.
// asOf es REQUERIDO en todo el árbol interno (default solo en runAnalysis) para que
// el compilador impida reintroducir drift por olvido. Ver of-datedrift-design.md.
function calcMesesHastaEntrega(input: AnalisisInput, asOf: Date): number {
  if (input.estadoVenta === "inmediata" || !input.fechaEntrega) return 0;
  const [anio, mes] = input.fechaEntrega.split("-").map(Number);
  if (!anio || !mes) return 0;
  const entrega = new Date(anio, mes - 1);
  return Math.max(0, Math.round((entrega.getTime() - asOf.getTime()) / (1000 * 60 * 60 * 24 * 30)));
}

/**
 * Plusvalía ganada durante la espera de una entrega futura.
 *
 * El precio pactado queda fijo; el valor de mercado corre al ritmo de la plusvalía
 * del análisis. La diferencia es ganancia del comprador por comprar anticipado, y
 * se materializa al escriturar. Espeja EXACTAMENTE el reloj de `calcProjections`
 * (misma tasa, mismo `Math.ceil(meses/12)`) para que el valor citado coincida con
 * el `valorPropiedad` del año de entrega — si uno cambia, el otro tiene que cambiar.
 *
 * Devuelve null cuando NO hay pre-entrega (entrega inmediata o sin fecha): el
 * consumidor distingue "no aplica" de "aplica y da 0".
 *
 * Puro. No alimenta score ni gates — es un valor citable para la narrativa.
 */
export function calcPreEntrega(p: {
  input: AnalisisInput;
  precioCLP: number;
  asOf: Date;
  plusvaliaAnual?: number;
}): PreEntregaGanancia | null {
  const mesesEspera = calcMesesHastaEntrega(p.input, p.asOf);
  if (mesesEspera <= 0) return null;
  if (!(p.precioCLP > 0)) return null;

  const tasaAnual = p.plusvaliaAnual ?? PLUSVALIA_ANUAL;
  const aniosEspera = Math.ceil(mesesEspera / 12);
  const valorEntregaCLP = p.precioCLP * Math.pow(1 + tasaAnual, aniosEspera);
  const gananciaCLP = valorEntregaCLP - p.precioCLP;

  return {
    mesesEspera,
    aniosEspera,
    precioCompraCLP: Math.round(p.precioCLP),
    valorEntregaCLP: Math.round(valorEntregaCLP),
    gananciaCLP: Math.round(gananciaCLP),
    gananciaPct: Math.round((gananciaCLP / p.precioCLP) * 1000) / 10,
    tasaAnual,
  };
}

/**
 * Calcula el precio máximo de compra (CLP) para lograr un flujo mensual objetivo.
 * Despeja precio de: flujo = arriendo - dividendo(precio) - todos_los_gastos.
 *
 * MANTENCIÓN INCLUIDA (unificación 2026-08, goal modelo-de-gastos): la versión
 * original la omitía "por depender del precio y pesar poco", y ninguna de las
 * dos cosas resistió los datos — declarada NO depende del precio, y el sweep
 * sobre 660 filas midió p50 −13% en el neutro y 31 inversiones de signo del
 * descuento (la demo 6db7a9ac afirmaba flujo −$94.855 y "neutro sobre el
 * precio" a la vez). El término entra en la MISMA forma que el resto:
 *   · declarada  → monto fijo al numerador (mantencionFijaCLP);
 *   · derivada   → es lineal en el precio (P × tasa/12), así que va al
 *     denominador junto al factor de amortización (mantencionTasaAnual).
 * Contribuciones siguen CONGELADAS al precio actual (comportamiento vigente:
 * su fallback por tramos no es lineal en P y el error de segundo orden es
 * menor que el del término que faltaba). Invariante que esto garantiza:
 * descuentoParaNeutro <= 0 ⟺ flujoNetoMensual >= 0, módulo redondeos
 * (test: scripts/test-neutro-invariante.ts).
 */
// Exportada para que `scripts/test-precio-para-cuota.ts` fije el contraste
// contra `calcPrecioParaCuota`: son dos preguntas distintas y el test documenta
// por qué esta no sirve para la página de comuna. Único consumidor de
// producción: `calcMetrics`, más abajo en este mismo archivo.
export function calcPrecioParaFlujo(
  flujoObjetivo: number, arriendo: number, ggcc: number, contribucionesAnual: number,
  vacanciaPct: number, gestionPct: number, piePct: number, tasaAnual: number, plazoAnios: number,
  mantencionFijaCLP: number, mantencionTasaAnual: number
): number {
  const r = tasaAnual / 100 / 12;
  const n = plazoAnios * 12;
  if (r === 0 || n === 0) return 0;
  const factorAmort = r / (1 - Math.pow(1 + r, -n));
  const financiamiento = (100 - piePct) / 100;
  if (financiamiento <= 0) return 0;

  // Mirror calcFlujoDesglose exactly (except the price-dependent terms, despejados abajo)
  const vacMeses = vacanciaPct / 100 * 12;
  const ggccVac = Math.round(ggcc * vacMeses / 12);
  const contribMes = Math.round(contribucionesAnual / 4 / 3);
  const vacProrrata = Math.round(arriendo * vacMeses / 12);
  const admin = gestionPct > 0 ? Math.round(arriendo * gestionPct / 100 * (12 - vacMeses) / 12) : 0;
  const recamb = Math.round(arriendo * 0.5 / 24);
  const corr = Math.round(arriendo * 0.5 / 24);

  const disponibleParaDividendo =
    arriendo - ggccVac - contribMes - vacProrrata - corr - recamb - admin - mantencionFijaCLP - flujoObjetivo;
  if (disponibleParaDividendo <= 0) return 0;

  // dividendo + mantención derivada = precioCLP × (financiamiento × factorAmort + tasaMant/12)
  // precioCLP = disponibleParaDividendo / ese factor
  return disponibleParaDividendo / (financiamiento * factorAmort + mantencionTasaAnual / 12);
}

function calcMetrics(
  input: AnalisisInput,
  ufClp: number,
  // Mediana comunal de venta UF/m² YA RESUELTA por el caller (pre-fetch async en
  // el pipeline, igual que entra ufClp). El motor sigue síncrono y puro: recibe
  // el número, no hace queries. Opcional → callers que no la pasan obtienen
  // precioVsComuna con sujetoUfM2 presente y desviación null.
  medianaComunaVentaUF?: MedianaComunaInyectada,
  // Overrides de neutralización contrafactual (E1 · calibración de decisividades).
  // Cuando se pasan, reemplazan un valor derivado ANTES de que alimente el resto
  // del cálculo — hoy solo capex (feed de capitalInvertido → cashOnCash). Ausente
  // ⇒ comportamiento idéntico.
  neutralize?: { capexPuestaAPuntoCLP?: number },
  // Decisividades calibradas (E2) a inyectar en los 5 hallazgos LTR que se
  // construyen acá. Las calcula calcDecisividades (que a su vez llama a calcMetrics
  // SIN este param → los builders reciben 0, inocuo porque solo lee score/veredicto,
  // no los hallazgos). El caller top-level (runAnalysis) sí las pasa.
  decisividades?: Decisividades
): AnalysisMetrics {
  // Add optional parking price to total
  let precioTotal = input.precio;
  if (input.estacionamiento === "opcional" && input.precioEstacionamiento > 0) {
    precioTotal += input.precioEstacionamiento;
  }

  const precioCLP = precioTotal * ufClp;

  // Defaults para campos en 0 — calculados en variables locales SIN mutar
  // input. Ver Sesión B1 + audit/sesionA-diagnostico/diagnostico.md
  // (hallazgo colateral #5). Antes calcMetrics mutaba input.contribuciones,
  // input.gastos y input.provisionMantencion; hoy esos valores se exponen
  // en el output (metrics.*) para que clientes y server los lean ahí.
  // Gate por versión del modelo de costos (mantención + curva CapEx). Ver modelo-costos.ts.
  const modeloCostos = resolverModeloCostos(input.methodologyVersion);
  // CapEx de puesta a punto (usados): se calcula ANTES de la provisión porque la gobierna —
  // con puesta a punto pagada el día 1 la mantención parte en antigüedad 0 (v3). Hasta el
  // 21-sep-2026 el reset lo hacía solo el loop de proyecciones y el mes de la tabla cobraba
  // la mantención de la edad real ADEMÁS del CapEx. Ver `provisionMantencionAnio`.
  // Nuevo ⇒ antiguedad 0 ⇒ curva 0 ⇒ sin CapEx ni hallazgo. Determinístico.
  const capexPuestaAPunto = calcCapexPuestaAPunto({
    antiguedad: input.antiguedad,
    superficieUtilM2: input.superficie,
    valorUF: ufClp,
    overrideCLP: input.costoPuestaAPuntoCLP,
    modelo: modeloCostos,
  });
  // LA PROVISIÓN DEL MES es la misma función que usa el loop de proyecciones con t = 0:
  // declarada si la hay, si no la fórmula con la antigüedad efectiva. Fuente única.
  const provisionMantencionAjustada = provisionMantencionAnio({
    declarada: input.provisionMantencion,
    modelo: modeloCostos,
    antiguedadReal: input.antiguedad,
    t: 0,
    tieneCapex: modeloCostos === "v3" && capexPuestaAPunto.montoCLP > 0,
    superficieUtilM2: input.superficie,
    precioCLP,
    arriendoCLP: input.arriendo,
    ufClp,
  });
  // Contribuciones (29-sep-2026): la declarada manda; la estimada se vuelve a estimar con la regla
  // del SII, DFL2 incluido (contribuciones.ts). La obra nueva cuenta el beneficio desde la recepción.
  const contribResueltas = resolverContribuciones({
    declarada: input.contribuciones,
    origen: input.contribucionesOrigen ?? null,
    precioCLP,
    superficieM2: input.superficie,
    aniosDesdeRecepcion: input.esNuevo || input.enConstruccion ? 0 : input.antiguedad,
  });
  const contribucionesValor = contribResueltas.trimestral;
  const gastosValor = input.gastos || Math.round(input.superficie * 1200);

  const piePct = input.piePct / 100;
  const pieCLP = precioCLP * piePct;
  const creditoCLP = precioCLP * (1 - piePct);
  const dividendo = calcDividendo(creditoCLP, input.tasaInteres, input.plazoCredito);
  const precioM2 = input.superficie > 0 ? precioTotal / input.superficie : 0;

  const ingresoMensual = calcIngresoMensual(input);

  // Usar función centralizada para flujo neto
  const flujo = calcFlujoDesglose({
    arriendo: ingresoMensual,
    dividendo,
    ggcc: gastosValor,
    contribuciones: contribucionesValor,
    mantencion: provisionMantencionAjustada,
    vacanciaMeses: input.vacanciaMeses,
    usaAdministrador: input.usaAdministrador,
    comisionAdministrador: input.comisionAdministrador,
    cuotaCreditoPie: input.cuotaCreditoPie,
  });

  const egresosMensuales = flujo.totalEgresos;
  const flujoNetoMensual = flujo.flujoNeto;

  // Rentabilidad Bruta: arriendo anual / precio (sin descontar nada)
  const rentaAnual = ingresoMensual * 12;
  const rentabilidadBruta = precioCLP > 0 ? (rentaAnual / precioCLP) * 100 : 0;

  // Rentabilidad operativa (`capRate`): solo gastos operativos directos, sin la vacancia del
  // arriendo ni la gestión. NO SE MUESTRA desde el 23-sep-2026: no tiene nombre de mercado y queda
  // entre el bruto y el neto sin decir nada propio. «Cap rate neto» es `rentabilidadNeta`, abajo.
  const gastosOperativosAnuales = (flujo.ggccVacancia + flujo.contribucionesMes + flujo.mantencion) * 12;
  const noi = rentaAnual - gastosOperativosAnuales;
  const capRate = precioCLP > 0 ? (noi / precioCLP) * 100 : 0;

  // Rentabilidad neta = CAP RATE NETO, el NOI de mercado: TODOS los gastos (operativos + vacancia +
  // corretaje + recambio + administración). Es la que leen el score, el gate 3 y el pop-up, y la
  // que muestran el hero, la planilla, el anexo y /comparar (23-sep-2026).
  const todosGastosAnuales = (flujo.ggccVacancia + flujo.contribucionesMes + flujo.mantencion + flujo.vacanciaProrrata + flujo.corretajeProrrata + flujo.recambio + flujo.administracion) * 12;
  const rentabilidadNeta = precioCLP > 0 ? ((rentaAnual - todosGastosAnuales) / precioCLP) * 100 : 0;

  // Cash-on-Cash y payback: capital invertido = pie + gastos de cierre.
  // Las cuotas de pie durante construcción NO se suman aparte porque YA forman
  // parte del pie (caso típico depto blanco/verde Chile: el pie se paga en
  // cuotas durante la obra). Sumarlas inflaba ~2x el capital invertido y
  // distorsionaba cashOnCash y mesesPaybackPie. Modelo A — Item 9 auditoría.
  const gastosCompra = Math.round(precioCLP * GASTOS_CIERRE_PCT);
  // CapEx puesta a punto (usados): suma a la base de capital como equity día 1.
  // (`capexPuestaAPunto` se calculó arriba, antes de la provisión de mantención.)
  // Override de neutralización (E1): calcDecisividades pasa capex 0 para medir
  // cuánto mueve la decisión sacando la puesta a punto. Ausente ⇒ monto real.
  const capexParaCapital =
    neutralize?.capexPuestaAPuntoCLP != null
      ? neutralize.capexPuestaAPuntoCLP
      : capexPuestaAPunto.montoCLP;
  // Corretaje inicial del comprador (2% del precio) — solo usados y solo análisis
  // creados con el flag (gate anti-drift; ausente ⇒ 0 ⇒ viejos byte-idénticos).
  // Arch A: NO entra a capitalInvertido → cashOnCash/mesesPaybackPie/gates/veredicto/
  // score quedan intactos. Solo lo consume inversionInicial del exit (TIR/día-1/
  // patrimonio) y el display. Ver types.ts AnalysisMetrics.corretajeInicialCLP.
  const corretajeInicial = input.incluyeCorretajeInicial
    ? Math.round(precioCLP * CORRETAJE_COMPRA_PCT)
    : 0;
  const capitalInvertido = calcInversionInicialCLP({
    pieCLP,
    gastosCierreCLP: gastosCompra,
    capexPuestaAPuntoCLP: capexParaCapital,
  });
  const hallazgoPuestaAPunto = buildHallazgoPuestaAPunto({
    capex: capexPuestaAPunto,
    antiguedad: input.antiguedad,
    superficieUtilM2: input.superficie,
    modalidad: "ltr",
    inversionInicialCLP: capitalInvertido,
    decisividad: decisividades?.capex_puesta_a_punto?.decisividad ?? 0,
    magnitudContinua: decisividades?.capex_puesta_a_punto?.magnitud ?? 0,
    // Fase 5b · D4: sin pie el % sobre la inversión inicial miente.
    sinCapitalPropio: pieCLP === 0,
    valorUF: ufClp,
  });
  // Hallazgo de cap rate: envuelve el número de :250 (no lo recalcula) y lo
  // compara contra la referencia de mercado. getCapRefComuna es el único punto
  // de resolución (hoy → ancla nacional). Solo emite si el cap rate es computable.
  const hallazgoCapRate =
    precioCLP > 0 && ingresoMensual > 0
      ? buildHallazgoCapRate({
          // El NETO de mercado, crudo: el builder lo redondea una vez, igual que
          // `capRateNetoDisplayPct`. Hero, pop-up y hallazgo leen una sola cifra (23-sep-2026).
          capRatePct: rentabilidadNeta,
          brutoPct: rentabilidadBruta,
          // La referencia de la comuna viaja inyectada con la mediana (snapshot o resolución
          // viva); sin ella, el promedio nacional, declarado como tal.
          ref: getCapRefComuna(input.comuna, medianaComunaVentaUF?.capRefComuna),
          comuna: input.comuna,
          modalidad: "ltr",
          decisividad: decisividades?.cap_rate?.decisividad ?? 0,
          magnitudContinua: decisividades?.cap_rate?.magnitud ?? 0,
        })
      : null;
  // Plusvalía de la comuna: se resuelve ACÁ (antes del hallazgo de flujo) porque la
  // rama "acotada" del flujo la necesita como contexto (familia 1 del censo editorial):
  // el consuelo "la plusvalía puede compensarlo" solo se emite si la comuna apreció
  // sobre el umbral real. El hallazgo de plusvalía (abajo) reusa esta MISMA resolución.
  const plusvaliaComuna = resolvePlusvaliaComuna(input.comuna);
  // ESTRICTAMENTE sobre el umbral: una comuna "en línea" (== 3,0%, apreciación que solo
  // empata la inflación real — "referencia, no garantía" en su propia card) no es material
  // de consuelo. Solo la plusvalía que ganó valor real por sobre el umbral puede compensar.
  const plusvaliaFavorable = plusvaliaComuna.anualizada > getPlusvaliaRef().pct;
  // Hallazgo de flujo mensual: envuelve el aporte de :242 (no lo recalcula). La
  // decisividad es |aporte| / dividendo, espejo del Gate 1 del veredicto (:1225).
  // Solo emite si hay dividendo computable (>0). El veredicto aún no existe en este
  // scope: la rama "ninguno" (BUSCAR OTRA) la aplica runAnalysis post-deriveVeredicto
  // vía aplicarVeredictoAFlujo.
  const hallazgoFlujoMensual =
    dividendo > 0
      ? buildHallazgoFlujoMensual({
          flujoNetoMensualCLP: flujoNetoMensual,
          dividendoMensualCLP: dividendo,
          modalidad: "ltr",
          decisividad: decisividades?.flujo_mensual?.decisividad ?? 0,
          magnitudContinua: decisividades?.flujo_mensual?.magnitud ?? 0,
          consuelo: plusvaliaFavorable ? "plusvalia" : "estable",
        })
      : null;
  // Hallazgo de plusvalía: envuelve la tasa histórica anualizada de la comuna que
  // YA usa el scoring (:823-824), no la recalcula, contra un umbral absoluto de
  // apreciación real (getPlusvaliaRef). Cae elegante al promedio Gran Santiago sin
  // dato propio (confianza baja). CONTRAPESO de la tesis; HISTÓRICA, no garantía
  // futura. Siempre computable (la tasa o su default es finita).
  const hallazgoPlusvalia = buildHallazgoPlusvalia({
    anualizadaPct: plusvaliaComuna.anualizada,
    tieneData: plusvaliaComuna.tieneData,
    cobertura: plusvaliaComuna.cobertura,
    nivelUfM2: plusvaliaComuna.nivelUfM2,
    nivelPeriodo: plusvaliaComuna.nivelPeriodo,
    ref: getPlusvaliaRef(),
    comuna: input.comuna,
    modalidad: "ltr",
    decisividad: decisividades?.plusvalia?.decisividad ?? 0,
    magnitudContinua: decisividades?.plusvalia?.magnitud ?? 0,
  });
  // Comparación UF/m² del sujeto vs mediana comunal de venta — fuente ÚNICA de la
  // cifra UF/m² del sujeto (narración/anomalías/hero leen de acá). sujetoUfM2 va
  // SIN estacionamiento (input.precio/superficie, NO precioM2 que suma el parking),
  // para quedar en la misma base que la mediana (precio_aviso/superficie, sin
  // parking adicional). El campo se puebla siempre; la desviación solo si hay
  // mediana confiable. La query async la hace el pipeline, no el motor.
  const sujetoUfM2SinEstac = input.superficie > 0 ? input.precio / input.superficie : 0;
  const precioVsComuna = buildPrecioVsComuna({
    sujetoUfM2: sujetoUfM2SinEstac,
    medianaComunaUfM2: medianaComunaVentaUF?.mediana ?? null,
    confiable: medianaComunaVentaUF?.mediana != null && medianaComunaVentaUF.mediana > 0,
    n: medianaComunaVentaUF?.n ?? 0,
    // Universo de la muestra. Viaja desde la query (o el snapshot) hasta la
    // fraseCanonica: es lo que evita volver a rotular "la mediana de la comuna"
    // a una mediana que es de un solo universo.
    universo: medianaComunaVentaUF?.universo,
    // «Referencia estimada» (02-oct-2026): la mediana de obra nueva usó precios estimados.
    estimada: medianaComunaVentaUF?.estimada,
    // Cuartiles de la misma muestra (21-sep-2026): viajan del snapshot o de la query,
    // igual que el universo. Ausentes en filas anteriores al campo.
    p25UfM2: medianaComunaVentaUF?.p25,
    p75UfM2: medianaComunaVentaUF?.p75,
  });
  // Hallazgo de sobreprecio: builder puro y determinístico sobre precioVsComuna
  // (NO recalcula la desviación). null cuando la mediana no es confiable — caso
  // típico del recompute de render SIN mediana inyectada. Carrier interno; se
  // empuja a results.hallazgos cuando existe (sobreprecio-sync).
  const hallazgoSobreprecio = buildHallazgoSobreprecio(
    precioVsComuna,
    decisividades?.sobreprecio?.decisividad ?? 0,
    decisividades?.sobreprecio?.magnitud ?? 0,
    input.comuna,
  );

  // Pie cero (fase 1-2): con pieCLP === 0 no hay capital propio, así que las
  // métricas que dividen por él pasan a 'no_aplica' en vez de un número
  // inventado. Los gastos de cierre y el CapEx integran capitalInvertido pero
  // NO cuentan como capital propio para la activación (decisión cerrada).
  const sinPie = pieCLP === 0;
  // Fase 5b: la razón la declara el wizard ("¿Por qué no pones pie?"). Ausente
  // ⇒ 'sin_pie' (no se preguntó) — análisis previos recomputan idéntico.
  const razonPie: RazonSinCapital = input.razonSinPie ?? "sin_pie";
  const cashOnCash: MetricaSobreCapital = sinPie
    ? metricaNoAplica(razonPie)
    : metricaValor(
        Math.round((capitalInvertido > 0 ? ((flujoNetoMensual * 12) / capitalInvertido) * 100 : 0) * 100) / 100,
      );
  const mesesPaybackPie: MetricaSobreCapital = sinPie
    ? metricaNoAplica(razonPie)
    : metricaValor(flujoNetoMensual > 0 ? Math.round(capitalInvertido / flujoNetoMensual) : 999);

  // Plusvalía inmediata — Franco (datos reales, para cálculos) y Usuario (referencial)
  // Tramo A: el valor de mercado solo cuenta con procedencia y universo del depto
  // (valor-mercado.ts). Sin eso, vm = precio y la plusvalía inmediata es 0.
  const universoDepto = resolverUniversoDepto(input, medianaComunaVentaUF?.universo);
  const vmRef = resolverValorMercado(input, universoDepto.valor);
  const vmFrancoUF = vmRef?.valorUF ?? input.precio;
  const vmUsuarioUF = input.valorMercadoUsuario || input.precio;
  const vmFrancoCLP = vmFrancoUF * ufClp;
  const vmUsuarioCLP = vmUsuarioUF * ufClp;
  const plusvaliaFranco = vmFrancoCLP - precioCLP;
  const plusvaliaFrancoPct = vmFrancoCLP > 0 ? ((vmFrancoCLP - precioCLP) / vmFrancoCLP) * 100 : 0;
  const plusvaliaUsuario = vmUsuarioCLP - precioCLP;
  const plusvaliaUsuarioPct = vmUsuarioCLP > 0 ? ((vmUsuarioCLP - precioCLP) / vmUsuarioCLP) * 100 : 0;

  // Precios de equilibrio — mantención en la misma forma que el flujo real.
  // Legacy: declarada = término fijo; derivada = lineal en el precio (ver
  // calcPrecioParaFlujo). v3: la mantención derivada ya NO depende del precio
  // (UF/m² por antigüedad, techo sobre el arriendo) → siempre término fijo.
  const mantencionDependeDelPrecio = modeloCostos === "legacy" && !input.provisionMantencion;
  const mantencionFijaEq = mantencionDependeDelPrecio ? 0 : provisionMantencionAjustada;
  const mantencionTasaEq = mantencionDependeDelPrecio ? getMantencionRateLegacy(input.antiguedad) : 0;
  const precioFlujoNeutroCLP = calcPrecioParaFlujo(0, ingresoMensual, gastosValor, contribucionesValor * 4, input.vacanciaMeses / 12 * 100, input.usaAdministrador ? (input.comisionAdministrador ?? 7) : 0, input.piePct, input.tasaInteres, input.plazoCredito, mantencionFijaEq, mantencionTasaEq);
  const descuentoParaNeutro = precioCLP > 0 && precioFlujoNeutroCLP > 0 ? ((precioCLP - precioFlujoNeutroCLP) / precioCLP) * 100 : 0;

  return {
    rentabilidadBruta: Math.round(rentabilidadBruta * 100) / 100,
    rentabilidadNeta: Math.round(rentabilidadNeta * 100) / 100,
    // «Cap rate neto» como se muestra: el crudo redondeado UNA vez a un decimal. Lo leen el hero,
    // los dos lados del pop-up y el hallazgo (23-sep-2026). Solo display: score y gates siguen
    // leyendo `rentabilidadNeta`.
    capRateNetoDisplayPct: capRateDisplayPct(rentabilidadNeta),
    capRate: Math.round(capRate * 100) / 100,
    cashOnCash,
    // EL DENOMINADOR DEL CASH ON CASH, COMO CAMPO (23-sep-2026). La planilla «Cómo se calcula»
    // dividía por `exitScenario.inversionInicial`, que SUMA el corretaje de compra, y mostraba como
    // resultado este `cashOnCash`, que no lo suma: la cuenta no daba el resultado en 403 de 1.214
    // filas (0,56 puntos de mediana, hasta 6,10). Ahora la lee de acá, con sus sumandos.
    capitalCashOnCash: { totalCLP: capitalInvertido, pieCLP, gastosCompraCLP: gastosCompra, capexCLP: capexParaCapital },
    precioM2: Math.round(precioM2 * 10) / 10,
    mesesPaybackPie,
    dividendo,
    flujoNetoMensual,
    noi,
    pieCLP,
    precioCLP,
    ingresoMensual,
    // EL REPARTO DEL INGRESO — LTR lo gana el 16-sep-2026, y con eso se cierra una asimetría:
    // STR lo emitía desde el motor (`tramosBarra`) y acá lo derivaba el RENDER, en el call site
    // del capítulo II. La pieza que los consumía declaraba «lee del motor tal cual» y era cierto
    // en una sola de las dos. Ahora las dos leen `repartoIngreso`, que es una función pura.
    // La cuota del crédito del pie («otra fuente», 27-sep-2026) entra a la cuota del reparto: el
    // capítulo la dibuja como fila propia y la frase la cuenta igual. Sin ella, nada cambia.
    repartoIngreso: repartoIngreso({ ingreso: ingresoMensual, cuota: dividendo, cuotaPie: input.cuotaCreditoPie, flujo: flujoNetoMensual }),
    egresosMensuales,
    provisionMantencionAjustada,
    contribuciones: contribucionesValor,
    contribucionesDfl2: contribResueltas.dfl2,
    gastos: gastosValor,
    valorMercadoFrancoUF: Math.round(vmFrancoUF * 10) / 10,
    valorMercadoRef: vmRef,
    universoDepto,
    valorMercadoUsuarioUF: Math.round(vmUsuarioUF * 10) / 10,
    plusvaliaInmediataFranco: Math.round(plusvaliaFranco),
    plusvaliaInmediataFrancoPct: Math.round(plusvaliaFrancoPct * 10) / 10,
    plusvaliaInmediataUsuario: Math.round(plusvaliaUsuario),
    plusvaliaInmediataUsuarioPct: Math.round(plusvaliaUsuarioPct * 10) / 10,
    precioFlujoNeutroCLP: Math.round(precioFlujoNeutroCLP),
    precioFlujoNeutroUF: Math.round(precioFlujoNeutroCLP / ufClp * 100) / 100,
    descuentoParaNeutro: Math.round(descuentoParaNeutro * 10) / 10,
    subsidioTasa: (() => {
      // Gate de subsidio: la fuente de verdad de "nuevo" es la respuesta explícita
      // del wizard (input.esNuevo), NO input.tipo (siempre "Departamento" en LTR) ni
      // antiguedad===0 (un usado recién estrenado no califica: la ley exige primera
      // venta). Ausente (v3/históricos) ⇒ chequeo legacy sobre tipo → false (idéntico).
      const califica = input.esNuevo !== undefined
        ? calificaSubsidioHelper(input.esNuevo ? "nuevo" : "usado", input.precio)
        : calificaSubsidioHelper(input.tipo, input.precio);
      // Tasa de mercado real (wizard v4) o fallback (v3/históricos → idéntico al previo).
      const tasaMercado = input.tasaMercado && input.tasaMercado > 0 ? input.tasaMercado : TASA_MERCADO_FALLBACK;
      const tasaConSubsidio = calcTasaConSubsidio(tasaMercado);
      return { califica, tasaConSubsidio, aplicado: califica && aplicaSubsidio(input.tasaInteres, tasaConSubsidio) };
    })(),
    capexPuestaAPuntoCLP: capexPuestaAPunto.montoCLP,
    corretajeInicialCLP: corretajeInicial,
    // Display: los mismos sumandos que calcInversionInicialCLP suma en el exit
    // (cierre + corretaje), para que el render descomponga el día 1 sin
    // recomputar. PENDIENTE: GASTOS_CIERRE_PCT está duplicado en analysis.ts,
    // ai-generation.ts y kpi-calculations.ts; unificar es otro goal.
    gastosCompraCLP: gastosCompra + corretajeInicial,
    hallazgoPuestaAPunto,
    hallazgoCapRate,
    hallazgoFlujoMensual,
    hallazgoPlusvalia,
    precioVsComuna,
    hallazgoSobreprecio,
  };
}

// =========================================
// Cashflow Year 1 (month by month)
// =========================================

function calcCashflowYear1(input: AnalisisInput, metrics: AnalysisMetrics, asOf: Date): MonthlyCashflow[] {
  const mantencion = metrics.provisionMantencionAjustada;

  // Determine months until delivery (entrega futura)
  const mesesPreEntrega = calcMesesHastaEntrega(input, asOf);

  const meses: MonthlyCashflow[] = [];

  // T0: siempre presente, sin pie (el pie es inversión de capital, no flujo operativo)
  meses.push({
    mes: 0, ingreso: 0, dividendo: 0, gastos: 0,
    contribuciones: 0, mantencion: 0, vacancia: 0, corretaje: 0, administracion: 0,
    egresoTotal: 0, flujoNeto: 0, acumulado: 0,
  });

  let acumulado = 0;

  // Usar calcFlujoDesglose para todos los meses — vacancia, GGCC, corretaje y recambio prorrateados
  const flujo = calcFlujoDesglose({
    arriendo: metrics.ingresoMensual,
    dividendo: metrics.dividendo,
    ggcc: metrics.gastos,
    contribuciones: metrics.contribuciones,
    mantencion,
    vacanciaMeses: input.vacanciaMeses,
    usaAdministrador: input.usaAdministrador,
    comisionAdministrador: input.comisionAdministrador,
    cuotaCreditoPie: input.cuotaCreditoPie,
  });

  if (input.estadoVenta !== "inmediata" && mesesPreEntrega > 0) {
    const mesesOperativos = Math.max(0, 12 - mesesPreEntrega);
    for (let i = 1; i <= mesesOperativos; i++) {
      acumulado += flujo.flujoNeto;
      meses.push({
        mes: mesesPreEntrega + i,
        ingreso: flujo.arriendo,
        dividendo: flujo.dividendo,
        gastos: flujo.ggccVacancia,
        contribuciones: flujo.contribucionesMes,
        mantencion: flujo.mantencion,
        vacancia: flujo.vacanciaProrrata,
        corretaje: flujo.corretajeProrrata + flujo.recambio,
        administracion: flujo.administracion,
        egresoTotal: flujo.totalEgresos,
        flujoNeto: flujo.flujoNeto,
        acumulado,
      });
    }
  } else {
    for (let i = 1; i <= 12; i++) {
      acumulado += flujo.flujoNeto;
      meses.push({
        mes: i,
        ingreso: flujo.arriendo,
        dividendo: flujo.dividendo,
        gastos: flujo.ggccVacancia,
        contribuciones: flujo.contribucionesMes,
        mantencion: flujo.mantencion,
        vacancia: flujo.vacanciaProrrata,
        corretaje: flujo.corretajeProrrata + flujo.recambio,
        administracion: flujo.administracion,
        egresoTotal: flujo.totalEgresos,
        flujoNeto: flujo.flujoNeto,
        acumulado,
      });
    }
  }

  return meses;
}

// =========================================
// Multi-year Projections
// =========================================

/**
 * Proyecta ingresos, egresos, flujo y valor de la propiedad año a año.
 *
 * Esta es la fuente única de verdad para los time-series del análisis. Se llama
 * desde el motor (runAnalysis, tirForPrice) y desde la simulación cliente con
 * sliders de plazo y plusvalía. La firma con objeto permite que la simulación
 * pase su propio horizonte y plusvalía sin redeclarar la lógica.
 *
 * Ver audit/sesionA-diagnostico/diagnostico.md para el contexto del fork
 * `dynamicProjections` que esta API reemplaza.
 */
export function calcProjections(args: {
  input: AnalisisInput;
  metrics: AnalysisMetrics;
  ufClp: number;            // valor de la UF en CLP usado para precioCLP/valor mercado
  asOf: Date;               // fecha de análisis congelada (entrega futura → mesesPreEntrega)
  plazoVenta?: number;      // años a proyectar (default 20, motor histórico)
  plusvaliaAnual?: number;  // decimal (default PLUSVALIA_ANUAL = PLUSVALIA_PROYECCION_ANUAL, 3%/año)
}): YearProjection[] {
  const { input, metrics, ufClp, asOf } = args;
  const plazoVenta = args.plazoVenta ?? 20;
  const plusvaliaAnual = args.plusvaliaAnual ?? PLUSVALIA_ANUAL;

  const precioCLP = input.precio * ufClp;
  const creditoCLP = precioCLP * (1 - input.piePct / 100);

  const mesesPreEntrega = calcMesesHastaEntrega(input, asOf);

  let arriendoActual = metrics.ingresoMensual;
  let gastosActual = metrics.gastos;
  let contribucionesActual = metrics.contribuciones;
  // P1-C (Rama 0b): la plusvalía se compone desde el PRECIO DE COMPRA (`precioCLP`), no
  // desde el valor de mercado Franco. La plusvalía es atributo de la propiedad y del hecho
  // de transacción — componer la diferencia vm−precio ("la pasada") desde el año 0 bookea
  // ganancias NO realizadas (optimismo estructural) y hacía divergir la curva LTR de la STR
  // para la misma propiedad. "La pasada" se reporta APARTE, sin componer, como
  // `metrics.plusvaliaInmediataFranco` (delta one-time). Homologa la base con STR
  // (short-term-engine.ts:797, que ya ancla a precioCompra). El reloj de la plusvalía
  // corre desde el año 0 incluso con entrega futura — ver el bloque `valorPropiedad`
  // dentro del loop para por qué el Modelo B3 quedó superado en ese punto.
  //
  // Años hasta la entrega. Se usa para contar la EDAD del inmueble desde la escritura
  // (se entrega nuevo), no para gatear reajustes: todos los términos se reajustan
  // parejo desde el año 1 (ver el bloque de reajuste al final del loop).
  const aniosEntrega = Math.ceil(mesesPreEntrega / 12);
  // Modelo de costos (gate por versión) y reset post-CapEx: con puesta a punto
  // pagada el día 1 (derivada u override), la antigüedad EFECTIVA para mantención
  // parte en 0 y envejece desde ahí. Solo v3: legacy no tenía reset y debe seguir
  // byte-idéntico. Ver modelo-costos.ts.
  const modeloCostos = resolverModeloCostos(input.methodologyVersion);
  const tieneCapex = modeloCostos === "v3" && (metrics.capexPuestaAPuntoCLP ?? 0) > 0;
  // Flujo operativo: no incluye inversión inicial (pie) ni cuotas pre-entrega
  let flujoAcumulado = 0;

  const projections: YearProjection[] = [];

  for (let anio = 1; anio <= plazoVenta; anio++) {
    const mesInicio = (anio - 1) * 12 + 1;
    const mesFin = anio * 12;

    // Mantención: la TASA depende de la edad del edificio, y con entrega futura el
    // depto se recibe NUEVO — la edad se cuenta desde la ENTREGA, no desde la fecha
    // del análisis. Antes envejecía desde el año 1: un depto en blanco que se entrega
    // en 4 años llegaba a la escritura tratado como de 4 años de antigüedad y ya
    // cruzado a la banda de mantención siguiente, contra un arriendo que ni siquiera
    // había empezado. Sin pre-entrega (aniosEntrega = 0) el término queda idéntico.
    //
    // `t` = años operativos transcurridos. Legacy conserva su convención histórica
    // (año 1 ⇒ antigüedad + 1) para no mover análisis previos; v3 parte en 0 el
    // año 1, que es lo que el reset post-CapEx necesita y lo que el año 1 de
    // `metrics` ya asume.
    // `t` = años operativos transcurridos, EN LOS DOS MODELOS (21-sep-2026). Legacy usaba
    // «año 1 ⇒ antigüedad + 1» por byte-identidad con análisis viejos, y eso hacía que el
    // año 1 del gráfico cobrara una mantención distinta de la del mes de la tabla en 74
    // filas (las que cruzan banda con el +1). Ver `provisionMantencionAnio`.
    const t = Math.max(0, anio - 1 - aniosEntrega);
    // El FACTOR de inflación sí corre continuo desde el año 1: expresa el monto en
    // plata del año `anio`, igual que el resto de los términos. El techo v3 (6%)
    // se compara contra el arriendo del depto reajustado al mismo año.
    // MISMA FUNCIÓN que `calcMetrics` (provisión declarada respetada, antigüedad efectiva):
    // con t = 0 y factor 1 reproduce `metrics.provisionMantencionAjustada` exacto.
    const mantencionAnual = provisionMantencionAnio({
      declarada: input.provisionMantencion,
      modelo: modeloCostos,
      antiguedadReal: input.antiguedad,
      t,
      tieneCapex,
      superficieUtilM2: input.superficie,
      precioCLP,
      arriendoCLP: input.arriendo * Math.pow(1 + ARRIENDO_REAL, anio - 1),
      ufClp,
      factorInflacion: Math.pow(1 + GGCC_REAL, anio - 1),
    });

    // Dividendo in UF is constant, but in CLP it grows with UF (≈ inflation)
    // Cuota fija en UF: en pesos de hoy no cambia (DIVIDENDO_REAL = 0).
    const dividendoAnio = Math.round(metrics.dividendo * Math.pow(1 + DIVIDENDO_REAL, anio - 1));

    // Usar función centralizada para costos recurrentes del mes
    // El DFL2 vence (29-sep-2026): desde el año siguiente al último con beneficio la contribución
    // es la completa, reajustada igual. La obra nueva lo cuenta desde la recepción (la entrega).
    const dfl2 = metrics.contribucionesDfl2;
    const contribucionesAnio = dfl2 && anio > aniosEntrega + dfl2.aniosRestantes
      ? dfl2.trimestralSinDfl2 * Math.pow(1 + GGCC_REAL, anio - 1)
      : contribucionesActual;
    const flujoMes = calcFlujoDesglose({
      arriendo: arriendoActual,
      dividendo: dividendoAnio,
      ggcc: gastosActual,
      contribuciones: contribucionesAnio,
      mantencion: mantencionAnual,
      vacanciaMeses: input.vacanciaMeses,
      usaAdministrador: input.usaAdministrador,
      comisionAdministrador: input.comisionAdministrador,
      cuotaCreditoPie: input.cuotaCreditoPie,
    });

    let flujoAnual = 0;
    let mesesOperativos = 0;
    for (let m = mesInicio; m <= mesFin; m++) {
      if (m <= mesesPreEntrega) {
        // Pre-delivery: sin flujo operativo
      } else {
        flujoAnual += flujoMes.flujoNeto;
        mesesOperativos += 1;
      }
    }
    flujoAcumulado += flujoAnual;
    // Desglose anual para el modal de cálculo. Se arma desde los MISMOS enteros que
    // `flujoMes` (todos los egresos son enteros; solo el arriendo trae decimales por
    // el reajuste), así que `noiAnual − vacanciaRotacion − dividendo` reproduce
    // `Math.round(flujoAnual)` exacto: redondear el arriendo antes o después de
    // restar enteros da lo mismo.
    const gastosOperativosAnual = (flujoMes.ggccVacancia + flujoMes.contribucionesMes + flujoMes.mantencion) * mesesOperativos;
    const vacanciaRotacionAnual =
      (flujoMes.vacanciaProrrata + flujoMes.corretajeProrrata + flujoMes.recambio + flujoMes.administracion) * mesesOperativos;
    // Las cuotas del año: la del hipotecario y, si el pie lo cubre un crédito, la de ese crédito
    // (27-sep-2026). Así la identidad `noiAnual − vacanciaRotacion − dividendo = flujoAnual` sigue
    // exacta con la cuota del pie adentro.
    const dividendoAnual = (dividendoAnio + flujoMes.cuotaCreditoPie) * mesesOperativos;
    const arriendoAnual = Math.round(arriendoActual * mesesOperativos);

    // Reloj de mercado CONTINUO desde el año 0 (P1-C: base = precioCLP, no vmFranco).
    //
    // Supersede el "Modelo B3 liquidable", que congelaba el valor durante la
    // pre-entrega. Ese modelo confundía DOS cosas distintas: el precio pactado (que
    // efectivamente no se mueve — es la ventaja del comprador) y el valor de mercado
    // del activo (que sí se mueve mientras el comprador espera). Congelar el segundo
    // le regalaba al vendedor la plusvalía del periodo de construcción: el comprador
    // escrituraba un activo apreciado y el motor lo valuaba al precio de promesa.
    //
    // La NO liquidabilidad pre-entrega sigue respetada donde corresponde: el chart
    // oculta el valor hasta la entrega (patrimonio-series: isPreEntrega ⇒ valorDepto
    // null) y la deuda sigue en 0 hasta que el banco cursa. Lo que cambia es que al
    // escriturar el activo entra valuado a mercado, no al precio pactado.
    //
    // EN PESOS DE HOY (29-sep-2026): crece solo con la plusvalía real, como los flujos, que también
    // van en pesos de hoy (plusvalia-proyeccion.ts).
    const valorPropiedad = precioCLP * Math.pow(1 + plusvaliaAnual, anio);

    // Crédito: el banco no disbursa hasta escritura. Pre-entrega → deuda 0.
    // Año que termina exactamente en escritura → crédito recién entregado,
    // sin pagos. Resto → amortizado por mesesCredito mes a mes.
    const mesesCredito = Math.max(0, mesFin - mesesPreEntrega);
    let saldoHoy: number;
    if (mesFin < mesesPreEntrega) {
      saldoHoy = 0;
    } else if (mesesCredito === 0) {
      saldoHoy = creditoCLP;
    } else {
      saldoHoy = Math.max(0, saldoCredito(creditoCLP, input.tasaInteres, input.plazoCredito, mesesCredito));
    }
    // La deuda es en UF: `saldoCredito` la amortiza en pesos de hoy, la misma moneda del valor y de
    // los flujos (29-sep-2026).
    const saldo = saldoHoy;
    const patrimonioNeto = valorPropiedad - saldo;

    projections.push({
      anio,
      arriendoMensual: Math.round(arriendoActual),
      flujoAnual: Math.round(flujoAnual),
      flujoAcumulado: Math.round(flujoAcumulado),
      valorPropiedad: Math.round(valorPropiedad),
      saldoCredito: Math.round(saldo),
      patrimonioNeto: Math.round(patrimonioNeto),
      mesesOperativos,
      arriendoAnual,
      gastosOperativosAnual,
      noiAnual: arriendoAnual - gastosOperativosAnual,
      vacanciaRotacionAnual,
      dividendoAnual,
    });

    // REAJUSTE PAREJO: todos los términos se expresan en plata del año `anio`, sin
    // importar si ese año es pre o post entrega. Si el dividendo infla N años, el
    // arriendo infla los mismos N.
    //
    // Antes este reajuste estaba gateado por `mesFin > mesesPreEntrega` mientras que
    // el dividendo y la mantención NO lo estaban. El resultado era un régimen híbrido:
    // ingresos congelados a plata de hoy contra costos ya inflados al futuro. En el
    // caso 33253a77 (entrega a 40 meses) eso costaba $46.142/mes en el primer año
    // operativo y se sostenía los 80 meses de la ventana, empujando el flujo a 10 años
    // a negativo por construcción. Sesga SIEMPRE en contra, porque los dos términos
    // que se saltaban el gate eran los dos de costo.
    arriendoActual *= (1 + ARRIENDO_REAL);
    gastosActual *= (1 + GGCC_REAL);
    contribucionesActual *= (1 + GGCC_REAL);
  }

  return projections;
}

// =========================================
// Exit Scenario
// =========================================

/**
 * EL HORIZONTE DEL INFORME: la venta y la rentabilidad final (TIR) se miden a este año (la
 * proyección corre más lejos, a 20). Constante exportada el 27-sep-2026 para que lo que la
 * página de metodología dice del motor se lea del motor (tier METODOLOGÍA).
 */
export const HORIZONTE_SALIDA_ANIOS = 10;

export function calcExitScenario(input: AnalisisInput, metrics: AnalysisMetrics, projections: YearProjection[], anios: number = HORIZONTE_SALIDA_ANIOS): ExitScenario {
  // Pie cero (fase 1-2): sin capital propio, multiplicador y TIR no aplican —
  // aunque inversionInicial > 0 por gastos de cierre/CapEx (no son capital propio).
  const sinPie = metrics.pieCLP === 0;
  // Fase 5b: misma razón declarada que usa calcMetrics (fuente única del input).
  const razonPie: RazonSinCapital = input.razonSinPie ?? "sin_pie";
  const proy = projections[anios - 1];
  if (!proy) {
    return {
      anios,
      valorVenta: 0, sobreprecioVenta: null, precioVentaEsperado: 0, saldoCredito: 0, comisionVenta: 0,
      equityCLP: 0, flujoAcumulado: 0, retornoTotal: 0,
      multiplicadorCapital: sinPie ? metricaNoAplica(razonPie) : metricaValor(0),
      // Sin proyección para el horizonte pedido no hay TIR que calcular, y
      // `metricaValor(0)` era un fracaso disfrazado de resultado — la misma
      // familia del clamp que devolvía 1.0 como si fuera una tasa. Hoy este
      // brazo es inalcanzable por las rutas vivas (el motor pide 10 años sobre
      // 20, el simulador 1-30 sobre 30), así que el cambio no mueve ninguna
      // cifra: cierra la trampa para el día que alguien pida un horizonte más
      // largo que la serie.
      tir: sinPie ? metricaNoAplica(razonPie) : metricaNoCalculable("flujos-invalidos"),
      inversionInicial: 0, flujoMensualAcumuladoNegativo: 0,
      totalAportado: 0, gananciaSobreTotal: 0, porcentajeGananciaSobreTotal: 0,
    };
  }

  const valorVenta = proy.valorPropiedad;
  // Variante B (22-sep-2026): el sobreprecio de hoy se descuenta plano al vender. La desviación
  // es la FUENTE ÚNICA de precioVsComuna (la misma del hallazgo y del gate de sobreprecio).
  const pvc = metrics.precioVsComuna;
  const sobreprecioVenta = sobreprecioDeHoy({ precioCLP: metrics.precioCLP, desviacionPct: pvc?.desviacionPct, confiable: pvc?.confiable === true, n: pvc?.n ?? 0 });
  const precioVentaEsperado = valorVenta - (sobreprecioVenta?.clp ?? 0);
  const comisionVenta = Math.round(precioVentaEsperado * COMISION_VENTA);
  const equityCLP = precioVentaEsperado - proy.saldoCredito - comisionVenta;
  const retornoTotal = proy.flujoAcumulado + equityCLP;

  // Inversión inicial = pie + gastos de cierre (notaría, CBR, timbres, tasación)
  // + CapEx puesta a punto + corretaje inicial (usados, análisis nuevos). Todo
  // reutilizado de metrics (ya computado en calcMetrics) sin recomputar la curva.
  // Arch A: acá inversionInicial = capitalInvertido + corretaje (el corretaje NO
  // está en capitalInvertido a propósito, para no tocar cashOnCash/gates/veredicto).
  const gastosCompra = Math.round(metrics.precioCLP * GASTOS_CIERRE_PCT);
  const inversionInicial = calcInversionInicialCLP({
    pieCLP: metrics.pieCLP,
    gastosCierreCLP: gastosCompra,
    capexPuestaAPuntoCLP: metrics.capexPuestaAPuntoCLP ?? 0,
    corretajeInicialCLP: metrics.corretajeInicialCLP ?? 0,
  });

  // "Plata que realmente pusiste" = inicial + aportes mensuales acumulados
  // Solo años con flujo anual negativo cuentan como aporte del bolsillo.
  const flujoMensualAcumuladoNegativo = projections
    .slice(0, anios)
    .filter((p) => p.flujoAnual < 0)
    .reduce((sum, p) => sum + Math.abs(p.flujoAnual), 0);
  const totalAportado = inversionInicial + flujoMensualAcumuladoNegativo;

  // Ganancia sobre lo que realmente pusiste (no sobre pie + cierre solamente)
  const gananciaSobreTotal = equityCLP - totalAportado;
  const porcentajeGananciaSobreTotal = totalAportado > 0
    ? Math.round((gananciaSobreTotal / totalAportado) * 10000) / 100
    : 0;

  // Multiplicador de capital = EQUITY sobre lo aportado (equityCLP/totalAportado),
  // idéntico al que calcula el card de patrimonio (patrimonio-hallazgo). Un solo valor
  // de verdad.
  //
  // MUERE el doble conteo (rama fix-multiplo-doble-conteo): antes era retornoTotal/
  // totalAportado, con retornoTotal = flujoAcumulado + equityCLP. Como flujoAcumulado
  // ya trae los aportes mensuales negativos, esos aportes se RESTABAN en el numerador Y se
  // SUMABAN en el denominador (totalAportado = inicial + Σ|flujoAnual<0|) — el mismo doble
  // conteo que la TIR evita a propósito (ver comentario en el bloque de TIR abajo, líneas
  // ~713-715). Efecto viejo: en deals de flujo negativo el múltiplo caía <1 aunque el equity
  // del card fuera >1 (ej. b046a7d7: sim 0,55x vs card ×1,16).
  //
  // Este campo alimenta 5 superficies LTR: simulador (kpi-calculations), dashboard,
  // comparar, OG image (og/veredicto) y la prosa IA (ai-generation). Todas quedan ahora
  // alineadas al card. CRUDO: el render/hallazgo redondea una sola vez (usan .toFixed/fmt).
  const multiplicadorCapital = totalAportado > 0
    ? equityCLP / totalAportado
    : 0;

  // TIR: T0 = -inversionInicial. No se modifica aquí: los aportes mensuales
  // ya están contenidos en los flujos anuales negativos (T1..Tn). Inflar T0
  // con flujoMensualAcumuladoNegativo provocaría doble conteo.
  //
  // TIR REAL, EN UF (29-sep-2026): la proyección va en pesos de hoy, así que la TIR de estos
  // flujos es real, como habla el mercado («UF + 4%») y comparable con la tasa del crédito.
  //
  // EL PIE EN CUOTAS (02-oct-2026): la primera al firmar, con los gastos de cierre; las demás mes a mes, cada
  // una en el año en que se paga. Sin cuotas (1, al contado) el vector es el de siempre.
  const nCuotas = sinPie ? 1 : cuotasPieValidas(input.cuotasPie);
  const montoCuota = nCuotas > 1 ? metrics.pieCLP / nCuotas : 0;
  const flujos: number[] = [-(inversionInicial - (nCuotas > 1 ? metrics.pieCLP - montoCuota : 0))];
  for (let i = 0; i < anios; i++) {
    let flujo = projections[i].flujoAnual - cuotasDelAnio(i, nCuotas, montoCuota);
    if (i === anios - 1) {
      flujo += equityCLP;
    }
    flujos.push(flujo);
  }
  // El solver devuelve un estado, no siempre un número: un flujo cuyo VPN no
  // cruza cero en [−99%, 1000%] no tiene TIR que reportar. Ese caso NO se colapsa
  // a 0 ni a ningún otro valor de consuelo — viaja tipado hasta el render y los
  // prompts. El "100%" fantasma nacía exactamente de colapsarlo. Ver finance/irr.ts.
  const tirIRR = calcIRRPct(flujos);
  const tirMetrica: MetricaTIR = sinPie
    ? metricaNoAplica(razonPie)
    : tirIRR.ok
      ? metricaValor(tirIRR.rate)
      : metricaNoCalculable(tirIRR.reason);

  return {
    anios,
    valorVenta: Math.round(valorVenta),
    sobreprecioVenta,
    precioVentaEsperado: Math.round(precioVentaEsperado),
    saldoCredito: Math.round(proy.saldoCredito),
    comisionVenta,
    equityCLP: Math.round(equityCLP),
    flujoAcumulado: proy.flujoAcumulado,
    retornoTotal: Math.round(retornoTotal),
    multiplicadorCapital: sinPie ? metricaNoAplica(razonPie) : metricaValor(multiplicadorCapital),
    tir: tirMetrica,
    inversionInicial: Math.round(inversionInicial),
    flujoMensualAcumuladoNegativo: Math.round(flujoMensualAcumuladoNegativo),
    totalAportado: Math.round(totalAportado),
    gananciaSobreTotal: Math.round(gananciaSobreTotal),
    porcentajeGananciaSobreTotal,
  };
}

// =========================================
// Refinance Scenario
// =========================================

// Al AÑO DE SALIDA (el mismo de exitScenario) desde el 22-sep-2026: el capítulo «Tu resultado»
// pone venta y refinanciamiento lado a lado en el mismo año, y hasta hoy calculaba el suyo
// (70%, plazo y tasa originales) mientras este se emitía a 5 años y no lo leía nadie.
export function calcRefinanceScenario(input: AnalisisInput, metrics: AnalysisMetrics, projections: YearProjection[], anios: number = 10): RefinanceScenario {
  const proy = projections[Math.min(anios - 1, projections.length - 1)];
  const nuevoAvaluo = proy.valorPropiedad;
  const nuevoCredito = Math.round(nuevoAvaluo * REFI_LTV);
  const capitalLiberado = nuevoCredito - proy.saldoCredito;
  const nuevoDividendo = calcDividendo(nuevoCredito, input.tasaInteres, input.plazoCredito);
  const refi = calcFlujoDesglose({
    arriendo: proy.arriendoMensual,
    dividendo: nuevoDividendo,
    ggcc: metrics.gastos,
    contribuciones: metrics.contribuciones,
    mantencion: metrics.provisionMantencionAjustada,
    vacanciaMeses: input.vacanciaMeses,
    usaAdministrador: input.usaAdministrador,
    comisionAdministrador: input.comisionAdministrador,
    cuotaCreditoPie: input.cuotaCreditoPie,
  });
  const nuevoFlujoNeto = refi.flujoNeto;

  return {
    anios,
    ltv: REFI_LTV,
    nuevoAvaluo: Math.round(nuevoAvaluo),
    nuevoCredito,
    capitalLiberado: Math.round(capitalLiberado),
    nuevoDividendo,
    dividendoActual: metrics.dividendo,
    ratioCuota: ratioCuotaRefi(nuevoDividendo, metrics.dividendo),
    nuevoFlujoNeto: Math.round(nuevoFlujoNeto),
  };
}

// =========================================
// Sensitivity Analysis
// =========================================

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function calcSensitivity(input: AnalisisInput, baseScore: number, _baseMetrics: AnalysisMetrics, ufClp: number, asOf: Date): SensitivityRow[] {
  const rows: SensitivityRow[] = [];

  const variations: { variable: string; field: keyof AnalisisInput; delta: number; label: string }[] = [
    { variable: "Tasa interés", field: "tasaInteres", delta: 1, label: "+1%" },
    { variable: "Tasa interés", field: "tasaInteres", delta: -1, label: "-1%" },
    { variable: "Arriendo", field: "arriendo", delta: 0.10, label: "+10%" },
    { variable: "Arriendo", field: "arriendo", delta: -0.10, label: "-10%" },
    { variable: "Vacancia", field: "vacanciaMeses", delta: 1, label: "+1 mes" },
    { variable: "Vacancia", field: "vacanciaMeses", delta: 2, label: "+2 meses" },
  ];

  for (const v of variations) {
    const modified = { ...input };
    if (v.field === "tasaInteres") {
      (modified as Record<string, unknown>)[v.field] = (input[v.field] as number) + v.delta;
    } else if (v.field === "arriendo") {
      (modified as Record<string, unknown>)[v.field] = Math.round((input[v.field] as number) * (1 + v.delta));
    } else if (v.field === "vacanciaMeses") {
      (modified as Record<string, unknown>)[v.field] = (input[v.field] as number) + v.delta;
    }

    const newMetrics = calcMetrics(modified, ufClp);
    const newScore = calcScoreFromMetrics(modified, newMetrics, ufClp, asOf, tirDe(modified, newMetrics, ufClp, asOf));

    rows.push({
      variable: v.variable,
      variacion: v.label,
      nuevoScore: newScore,
      nuevoFlujo: newMetrics.flujoNetoMensual,
      delta: newScore - baseScore,
    });
  }

  return rows;
}

// =========================================
// Break-even & Max Purchase
// =========================================

function calcBreakEvenTasa(input: AnalisisInput, currentMetrics: AnalysisMetrics, ufClp: number): number {
  // If flow is already negative, search downward to find where flow = 0
  // If flow is positive, search upward
  if (currentMetrics.flujoNetoMensual <= 0) {
    // Already negative: search downward from current rate
    for (let tasa = input.tasaInteres; tasa >= 0; tasa -= 0.05) {
      const modified = { ...input, tasaInteres: tasa };
      const m = calcMetrics(modified, ufClp);
      if (m.flujoNetoMensual >= 0) return Math.round(tasa * 100) / 100;
    }
    return -1; // Flow is negative even at 0% rate
  } else {
    // Positive: search upward for where flow becomes negative
    for (let tasa = input.tasaInteres; tasa <= 15; tasa += 0.05) {
      const modified = { ...input, tasaInteres: tasa };
      const m = calcMetrics(modified, ufClp);
      if (m.flujoNetoMensual <= 0) return Math.round(tasa * 100) / 100;
    }
    return 15;
  }
}

function calcValorMaximoCompra(input: AnalisisInput, metrics: AnalysisMetrics, ufClp: number): number {
  // NOI / target CAP rate = max property value in CLP, then convert to UF
  const targetCapRate = 0.05; // 5% target
  const noi = metrics.noi;
  if (noi <= 0) return 0;
  const maxCLP = noi / targetCapRate;
  return Math.round(maxCLP / ufClp);
}

// =========================================
// Franco Score Calculation
// =========================================

const COMUNAS_PREMIUM = [
  "providencia", "las condes", "vitacura", "lo barnechea", "ñuñoa",
  "la reina", "santiago centro", "viña del mar", "con con",
];

function lerp(value: number, inMin: number, inMax: number, outMin: number, outMax: number): number {
  const t = (value - inMin) / (inMax - inMin);
  return outMin + clamp(t, 0, 1) * (outMax - outMin);
}

// ── Plusvalía: metro + histórica + antigüedad ──

function calcPlusvaliaScore(
  lat: number | null | undefined, lng: number | null | undefined,
  comuna: string,
  antiguedad: number,
  // Override de neutralización contrafactual (E1 · calibración de decisividades):
  // reemplaza la tasa histórica anualizada de la comuna (sub-componente 30%) por
  // un valor neutro. Ausente ⇒ se usa la tasa real de PLUSVALIA_HISTORICA.
  historicaOverride?: number | null
): number {
  // Sub-componente 1: Metro actual (35%)
  let metroActualScore = 50;
  if (lat && lng) {
    const nearest = findNearestStation(lat, lng, "active");
    if (nearest) {
      const d = nearest.distance;
      if (d < 500) metroActualScore = lerp(d, 0, 500, 100, 90);
      else if (d < 1000) metroActualScore = lerp(d, 500, 1000, 89, 70);
      else if (d < 1500) metroActualScore = lerp(d, 1000, 1500, 69, 50);
      else if (d < 2500) metroActualScore = lerp(d, 1500, 2500, 49, 30);
      else metroActualScore = lerp(d, 2500, 5000, 29, 15);
      metroActualScore = clamp(metroActualScore, 15, 100);
    }
  }

  // Sub-componente 2: Metro futuro (15%) — bonus
  let metroFuturoScore = 0;
  if (lat && lng) {
    const nearestFuture = findNearestStation(lat, lng, "future");
    if (nearestFuture && nearestFuture.distance < 1000) {
      metroFuturoScore = lerp(nearestFuture.distance, 0, 1000, 100, 60);
    } else if (nearestFuture && nearestFuture.distance < 2000) {
      metroFuturoScore = lerp(nearestFuture.distance, 1000, 2000, 59, 20);
    }
  }

  // Sub-componente 3: Plusvalía histórica comuna (30%)
  const comunaNorm = comuna.trim();
  const historica = PLUSVALIA_HISTORICA[comunaNorm] || null;
  const anualizada =
    historicaOverride != null
      ? historicaOverride
      : historica ? historica.anualizada : PLUSVALIA_DEFAULT.anualizada;
  // Cortes RECALIBRADOS para la distribución de la cascada (F3). Van en el
  // mismo commit que el swap de fuente y no se separan: la curva anterior se
  // calibró sobre la distribución de Arenas & Cayo (mediana 3,0 · máx 5,3) y la
  // cascada entrega otra (mediana 3,6 · máx 10,4, porque las series GfK de las
  // comunas periféricas corren muy por encima). Aplicar una sobre la otra
  // inflaba el sub-componente parejo y le quitaba poder de discriminación.
  //
  // Criterio: NEUTRAL. Los seis tramos y sus rangos de salida son los mismos;
  // solo se desplazan los cortes de entrada para que la mediana de la
  // distribución nueva (3,6) caiga donde caía la de la vieja (~55) y las colas
  // sigan separándose. Medido sobre las 24 comunas del roster: Δ Franco Score
  // medio +0,2 (mín −2,4 La Reina · máx +5,0 Santiago), σ del sub-score 17,4 →
  // 16,4. UNA sola curva para todas las comunas, sea cual sea su fuente: dos
  // curvas según procedencia sería la dualidad que la cascada vino a evitar.
  let historicaScore: number;
  if (anualizada >= 8) historicaScore = lerp(anualizada, 8, 11, 90, 100);
  else if (anualizada >= 6) historicaScore = lerp(anualizada, 6, 8, 75, 89);
  else if (anualizada >= 3.6) historicaScore = lerp(anualizada, 3.6, 6, 55, 74);
  else if (anualizada >= 2.5) historicaScore = lerp(anualizada, 2.5, 3.6, 35, 54);
  else if (anualizada >= 1.5) historicaScore = lerp(anualizada, 1.5, 2.5, 20, 34);
  else historicaScore = lerp(anualizada, -2, 1.5, 0, 19);
  historicaScore = clamp(historicaScore, 0, 100);

  // Sub-componente 4: Antigüedad (20%)
  let antiguedadScore: number;
  if (antiguedad <= 3) antiguedadScore = lerp(antiguedad, 0, 3, 100, 80);
  else if (antiguedad <= 8) antiguedadScore = lerp(antiguedad, 3, 8, 79, 65);
  else if (antiguedad <= 15) antiguedadScore = lerp(antiguedad, 8, 15, 64, 45);
  else if (antiguedad <= 25) antiguedadScore = lerp(antiguedad, 15, 25, 44, 25);
  else antiguedadScore = lerp(antiguedad, 25, 50, 24, 10);
  antiguedadScore = clamp(antiguedadScore, 10, 100);

  return Math.round(
    metroActualScore * 0.35 +
    metroFuturoScore * 0.15 +
    historicaScore * 0.30 +
    antiguedadScore * 0.20
  );
}

// ── Eficiencia: datos del radio real ──

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function calcEficienciaScore(precioM2: number, yieldBruto: number, zonaRadio: any | null): number {
  if (!zonaRadio || !zonaRadio.precioM2VentaUF || zonaRadio.precioM2VentaUF <= 0) {
    return 50; // sin datos = neutro
  }

  // A) Precio/m² vs radio (50%)
  const precioM2Radio = zonaRadio.precioM2VentaUF;
  const ratioPrecio = precioM2 / precioM2Radio;
  let preciScore: number;
  if (ratioPrecio < 0.85) preciScore = lerp(ratioPrecio, 0.70, 0.85, 100, 90);
  else if (ratioPrecio < 0.95) preciScore = lerp(ratioPrecio, 0.85, 0.95, 89, 70);
  else if (ratioPrecio < 1.05) preciScore = lerp(ratioPrecio, 0.95, 1.05, 69, 50);
  else if (ratioPrecio < 1.15) preciScore = lerp(ratioPrecio, 1.05, 1.15, 49, 30);
  else preciScore = lerp(ratioPrecio, 1.15, 1.40, 29, 10);
  preciScore = clamp(preciScore, 10, 100);

  // B) Yield vs radio (50%)
  const yieldRadio = zonaRadio.yieldPromedio || 0;
  if (yieldRadio <= 0) return Math.round(preciScore * 0.5 + 50 * 0.5);

  const ratioYield = yieldBruto / yieldRadio;
  let yieldScore: number;
  if (ratioYield > 1.20) yieldScore = lerp(ratioYield, 1.20, 1.50, 90, 100);
  else if (ratioYield > 1.05) yieldScore = lerp(ratioYield, 1.05, 1.20, 70, 89);
  else if (ratioYield > 0.95) yieldScore = lerp(ratioYield, 0.95, 1.05, 50, 69);
  else if (ratioYield > 0.80) yieldScore = lerp(ratioYield, 0.80, 0.95, 30, 49);
  else yieldScore = lerp(ratioYield, 0.50, 0.80, 10, 29);
  yieldScore = clamp(yieldScore, 10, 100);

  return Math.round(preciScore * 0.5 + yieldScore * 0.5);
}

/**
 * LA TIR DEL DEAL para el score, por la MISMA ruta que el canónico (proyección a 20 años →
 * escenario de salida a 10). Los callers que ya calcularon el exit pasan `exit.tir`
 * directo; los que solo tienen métricas (sensibilidad, decisividades, la ruta parchada)
 * la piden acá. `null` = no aplica (pie cero) o no calculable: el score reparte su peso.
 */
function tirDe(input: AnalisisInput, metrics: AnalysisMetrics, ufClp: number, asOf: Date): number | null {
  const proj = calcProjections({ input, metrics, ufClp, asOf });
  return metricaValorONull(calcExitScenario(input, metrics, proj, HORIZONTE_SALIDA_ANIOS).tir);
}

/**
 * LAS SEIS DIMENSIONES DEL SCORE Y EL SCORE, de una sola fórmula (12-sep-2026). Hasta hoy
 * `calcScoreFromMetrics` y el desglose de `runAnalysis` escribían la misma aritmética dos
 * veces («mirrors calcScoreFromMetrics»); ahora el score ES la media ponderada del
 * desglose, con `PESOS_SCORE_LTR` como única fuente, y el tier `score-retorno` lo fija.
 *
 * RETORNO SOBRE LO PUESTO (decisión de producto, Fabrizio 12-sep-2026):
 *  · `cashOnCash`: la curva calibrada del CoC anual del motor. Con PIE CERO el CoC es
 *    `no_aplica` y la dimensión toma el PUNTAJE DEL FLUJO (25-sep-2026: manda el flujo; antes
 *    usaba el rendimiento neto sobre el precio, como si se hubiera comprado al contado).
 *  · `tir`: la curva de la TIR a 10 años. `null` cuando no aplica (pie cero) o no es
 *    calculable, y entonces su peso se reparte entre las demás (`combinarConReparto`).
 * SIN CASTIGO POR ESPERAR (02-oct-2026, decisión de Fabrizio): la entrega futura ya no resta puntaje (antes
 * −1 cada 6 meses, tope 5). El riesgo de la espera lo dice el informe en una línea (obra-nueva.ts).
 */
export function dimensionesScoreLtr(
  input: AnalisisInput,
  metrics: AnalysisMetrics,
  ufClp: number,
  // Fecha de análisis congelada (penalty entrega futura, línea ~1047). Requerido.
  asOf: Date,
  // Overrides de neutralización contrafactual (E2 · calibración de decisividades).
  // historicaOverride reemplaza la tasa histórica de la comuna en la dimensión
  // Plusvalía (sub-componente 30%). Ausente ⇒ comportamiento idéntico.
  overrides: { historicaOverride?: number } | undefined,
  // La TIR a 10 años del deal (ver `tirDe`). null = no aplica / no calculable.
  tirPct: number | null,
): { desglose: Desglose; score: number } {
  // Rentabilidad: based on rentabilidad bruta calibrated for Chilean market
  let rentabilidad: number;
  const yb = metrics.rentabilidadBruta;
  if (yb >= 6) rentabilidad = lerp(yb, 6, 8, 90, 100);
  else if (yb >= 5) rentabilidad = lerp(yb, 5, 6, 70, 89);
  else if (yb >= 4) rentabilidad = lerp(yb, 4, 5, 45, 65);
  else if (yb >= 3) rentabilidad = lerp(yb, 3, 4, 25, 44);
  else rentabilidad = lerp(yb, 0, 3, 0, 24);
  if (metrics.rentabilidadNeta >= 4) rentabilidad = Math.min(100, rentabilidad + 5);
  else if (metrics.rentabilidadNeta < 2) rentabilidad = Math.max(0, rentabilidad - 5);
  rentabilidad = clamp(rentabilidad, 0, 100);

  // Flujo de caja (25%): ratio relativo al arriendo
  let flujoCaja: number;
  const arriendoTotal = metrics.ingresoMensual;
  if (arriendoTotal <= 0) {
    flujoCaja = 0;
  } else {
    const ratio = metrics.flujoNetoMensual / arriendoTotal;
    if (ratio >= 0) flujoCaja = lerp(ratio, 0, 0.3, 80, 100);
    else if (ratio >= -0.3) flujoCaja = lerp(ratio, -0.3, 0, 50, 79);
    else if (ratio >= -0.6) flujoCaja = lerp(ratio, -0.6, -0.3, 25, 49);
    else if (ratio >= -1.0) flujoCaja = lerp(ratio, -1.0, -0.6, 10, 24);
    else flujoCaja = lerp(ratio, -2.0, -1.0, 0, 9);
  }
  flujoCaja = clamp(flujoCaja, 0, 100);

  // Plusvalía (25%): metro + histórica + antigüedad
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const inputAnyScore = input as any;
  const lat = inputAnyScore.zonaRadio?.lat || inputAnyScore.lat || null;
  const lng = inputAnyScore.zonaRadio?.lng || inputAnyScore.lng || null;
  const plusvalia = calcPlusvaliaScore(lat, lng, input.comuna, input.antiguedad, overrides?.historicaOverride);

  // Eficiencia (20%): datos del radio real
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const zonaRadio = (input as any)?.zonaRadio;
  const zonaRadioForEficiencia = zonaRadio ? {
    precioM2VentaUF: zonaRadio.precioM2VentaCLP ? zonaRadio.precioM2VentaCLP / ufClp : 0,
    yieldPromedio: zonaRadio.yieldPromedio || 0,
  } : null;
  const eficiencia = calcEficienciaScore(metrics.precioM2, metrics.rentabilidadBruta, zonaRadioForEficiencia);

  // PIE CERO: MANDA EL FLUJO (25-sep-2026). Sin capital propio el CoC es `no_aplica` y la
  // dimensión toma el puntaje del FLUJO, no el rendimiento neto sobre el precio: ese relleno
  // (12-sep, cf5264d7) puntuaba el depto como comprado al contado y dejaba COMPRAR con −$371
  // mil al mes (a31c27b9). Es la decisión del 3-ago —con pie cero el veredicto lo decide lo
  // que sale o entra cada mes— llevada también al puntaje. Bono pie, otra fuente y sin
  // declarar se tratan igual: los tres dan `no_aplica`.
  const coc = metricaValorONull(metrics.cashOnCash);
  const cashOnCash = coc === null ? flujoCaja : clamp(puntajeCashOnCash(coc), 0, 100);
  const tir = tirPct == null || !Number.isFinite(tirPct) ? null : clamp(puntajeTir(tirPct), 0, 100);

  const desglose: Desglose = {
    rentabilidad: clamp(rentabilidad, 0, 100),
    flujoCaja: clamp(flujoCaja, 0, 100),
    plusvalia: clamp(plusvalia, 0, 100),
    eficiencia: clamp(eficiencia, 0, 100),
    cashOnCash,
    tir,
  };
  const w = PESOS_SCORE_LTR;
  const score = combinarConReparto([
    { peso: w.rentabilidad, puntaje: desglose.rentabilidad },
    { peso: w.flujoCaja, puntaje: desglose.flujoCaja },
    { peso: w.cashOnCash, puntaje: cashOnCash },
    { peso: w.tir, puntaje: tir },
    { peso: w.plusvalia, puntaje: desglose.plusvalia },
    { peso: w.eficiencia, puntaje: desglose.eficiencia },
  ]);

  return { desglose, score: clamp(score, 0, 100) };
}

/** El score solo. Misma fórmula que el desglose (ver `dimensionesScoreLtr`). */
function calcScoreFromMetrics(
  input: AnalisisInput,
  metrics: AnalysisMetrics,
  ufClp: number,
  asOf: Date,
  tirPct: number | null,
  overrides?: { historicaOverride?: number },
): number {
  return dimensionesScoreLtr(input, metrics, ufClp, asOf, overrides, tirPct).score;
}

// =========================================
// Veredicto: bandas del score + gates de seguridad
// =========================================

/** Qué gates de seguridad DISPARARON al derivar el veredicto (E2 · calibración). */
export interface GateFlags {
  /** GATE 1 — forzó BUSCAR OTRA (CoC severo, break-even imposible, flujo severo). */
  gate1: boolean;
  /** GATE 2 — degradó COMPRAR a AJUSTA SUPUESTOS (CoC negativo moderado). */
  gate2: boolean;
  /** GATE 3 — subió a COMPRAR (lock-in: flujo≥0 + neta≥4 + plusvalía inmediata≥0). */
  gate3: boolean;
}

/** Los 4 brazos del GATE 1, evaluados por separado. Fuente única de las condiciones. */
export interface Gate1Brazos {
  /** cashOnCash < −30% anual. */
  cocSevero: boolean;
  /** break-even de tasa == −1: el flujo sigue negativo aunque la tasa baje a 0%. */
  breakEvenImposible: boolean;
  /** Sobreprecio COMUNAL: precioVsComuna confiable, del mismo universo que el depto,
   *  con desviación > SOBREPRECIO_GATE_UMBRAL_PCT (10) Y flujo mensual negativo.
   *  Tramo B1 (03-sep-2026): reemplaza a `plusvaliaConFlujo` (plusvalía inmediata
   *  < −8%), que leía un valor de mercado sin procedencia y quedó muerto con el
   *  Tramo A. Misma desviación que la card de sobreprecio: una sola fuente. */
  sobreprecioComunalConFlujo: boolean;
  /** flujo negativo Y |flujo|/dividendo > 0,5. */
  flujoSevero: boolean;
}

/**
 * Evalúa los 4 brazos del GATE 1 sobre métricas ya calculadas. Extraído de
 * evalVeredicto (refactor inerte): la MISMA expresión, ahora legible por brazo.
 * Lo consumen evalVeredicto (que solo necesita el OR) y el hallazgo de distancia
 * al veredicto (que necesita CUÁLES están activos para distinguir un BUSCAR OTRA
 * recuperable de uno estructural). Puro: no toca el input ni recalcula nada.
 */
export function evalGate1Brazos(metrics: AnalysisMetrics, breakEvenTasa: number): Gate1Brazos {
  const dividendoMensual = metrics.dividendo || 1; // evitar división por 0
  const flujoNegativoRatio = Math.abs(metrics.flujoNetoMensual) / dividendoMensual;
  // metrics.cashOnCash viene en % (no decimal). Ej: -30 = -30% CoC anual.
  // Pie cero: con CoC 'no_aplica' el brazo se OMITE (queda false en el OR, sin
  // evaluar el umbral) — manda el brazo de flujo (opción a, decisión cerrada).
  // metricaValorONull también tolera el number crudo de metrics persistidos
  // pre-migración (jsonb) que llegan por rutas de recompute parcial.
  const coc = metricaValorONull(metrics.cashOnCash);
  return {
    cocSevero: coc !== null && coc < -30,
    breakEvenImposible: breakEvenTasa === -1,
    sobreprecioComunalConFlujo:
      metrics.precioVsComuna?.confiable === true &&
      typeof metrics.precioVsComuna.desviacionPct === "number" &&
      metrics.precioVsComuna.desviacionPct > SOBREPRECIO_GATE_UMBRAL_PCT &&
      metrics.precioVsComuna.universo !== undefined &&
      metrics.precioVsComuna.universo === metrics.universoDepto?.valor &&
      metrics.flujoNetoMensual < 0,
    flujoSevero: metrics.flujoNetoMensual < 0 && flujoNegativoRatio > 0.5,
  };
}

/** GATE 1 dispara si CUALQUIER brazo está activo (OR — la expresión original). */
export const gate1Activo = (b: Gate1Brazos): boolean =>
  b.cocSevero || b.breakEvenImposible || b.sobreprecioComunalConFlujo || b.flujoSevero;

/**
 * Núcleo del veredicto: bandas del score + 3 gates, devolviendo TAMBIÉN qué gate
 * disparó. Fuente única de la lógica de gates (deriveVeredicto delega acá). El
 * flag por gate lo consume calcDecisividades para detectar factores vinculantes:
 * una neutralización que des-arma un gate de seguridad activo (gate1/gate2) marca
 * el factor como decisivo aunque su Δscore continuo sea chico → floor alto.
 *
 * Los gates pueden hacer que el badge contradiga la banda del score — intencional
 * (audit §2.4): señales estructurales (CoC severo, break-even imposible) priman.
 */
function evalVeredicto(
  score: number,
  metrics: AnalysisMetrics,
  breakEvenTasa: number,
): { veredicto: Veredicto; gates: GateFlags } {
  // Base por bandas (70 / 45 / 0). Commit E.1 · 2026-05-13: thresholds unificados
  // LTR+STR (skill analysis-voice-franco §1.7). La sub-banda 40-44 cae a BUSCAR.
  let veredicto: Veredicto = score >= SCORE_CORTE_COMPRAR ? "COMPRAR" : score >= SCORE_CORTE_AJUSTA ? "AJUSTA SUPUESTOS" : "BUSCAR OTRA";

  // Solo GATE 2 lo usa; el ratio |flujo|/dividendo de GATE 1 vive en evalGate1Brazos.
  const flujoMuyNegativoRatio =
    metrics.ingresoMensual > 0
      ? metrics.flujoNetoMensual / metrics.ingresoMensual
      : 0;

  // GATE 1 — fuerza BUSCAR OTRA (señales más severas). Los 4 brazos viven en
  // evalGate1Brazos (fuente única): el hallazgo de distancia al veredicto los lee
  // para distinguir un BUSCAR recuperable de uno estructural sin re-escribir las
  // condiciones acá.
  const brazos = evalGate1Brazos(metrics, breakEvenTasa);
  const gate1 = gate1Activo(brazos);

  let gate2 = false;
  let gate3 = false;

  // PIE CERO (25-sep-2026): con CoC 'no_aplica' el gate 2 aplica su brazo de FLUJO —flujo
  // bajo −5% del ingreso— en vez de saltarse entero. Antes se omitía y un COMPRAR sin pie
  // podía perder $83 mil al mes sin que nada lo bajara (5044e019): el brazo de flujo severo
  // del gate 1 recién dispara sobre el 50% de la cuota.
  const cocGate2 = metricaValorONull(metrics.cashOnCash);
  const gate2Brazos =
    cocGate2 === null
      ? flujoMuyNegativoRatio < -0.05
      : cocGate2 < -10 || (flujoMuyNegativoRatio < -0.05 && cocGate2 < 0);

  if (gate1) {
    veredicto = "BUSCAR OTRA";
  } else if (
    // GATE 2 — máximo AJUSTA SUPUESTOS (degrade COMPRAR; no toca BUSCAR).
    // CoC entre -10% y -30% O flujo neto < -5% del ingreso con CoC negativo; sin pie,
    // solo el flujo.
    veredicto === "COMPRAR" &&
    gate2Brazos
  ) {
    gate2 = true;
    veredicto = "AJUSTA SUPUESTOS";
  }

  // GATE 3 — fuerza COMPRAR (upgrade lock-in cuando todo cierra).
  // Único override que sube. NO se aplica si GATE 1 ya cerró a BUSCAR.
  if (
    veredicto !== "BUSCAR OTRA" &&
    metrics.flujoNetoMensual >= 0 &&
    metrics.rentabilidadNeta >= 4 &&
    (metrics.plusvaliaInmediataFrancoPct ?? 0) >= 0
  ) {
    gate3 = true;
    veredicto = "COMPRAR";
  }

  return { veredicto, gates: { gate1, gate2, gate3 } };
}

/**
 * Deriva el veredicto (solo el valor) desde el score + gates. Wrapper delgado
 * sobre evalVeredicto (fuente única de gates). Puro y llamable con métricas
 * contrafactuales (E1). Conducta idéntica al bloque original de runAnalysis.
 */
export function deriveVeredicto(
  score: number,
  metrics: AnalysisMetrics,
  breakEvenTasa: number,
): Veredicto {
  return evalVeredicto(score, metrics, breakEvenTasa).veredicto;
}

/** Un nivel de la escalera del pie: el trade-off completo en una fila. */
export interface NivelPie {
  piePct: number;
  /** El pie declarado en el análisis. Siempre presente en el resultado. */
  esActual: boolean;
  pieCLP: number;
  /** Flujo mensual neto con ese pie (signed). */
  flujoMensual: number;
  /** TIR a 10 años con ese pie. null si el VPN no cruza cero (no calculable). */
  tirPct: number | null;
}

/** Un nivel de la escalera del plazo: el trade-off completo en una fila. */
export interface NivelPlazo {
  plazoAnios: number;
  /** El plazo declarado en el analisis. Siempre presente en el resultado. */
  esActual: boolean;
  /** Flujo mensual neto con ese plazo (signed). Misma columna que `NivelPie`. */
  flujoMensual: number;
  /** Cuota mensual (dividendo) con ese plazo. */
  cuotaMensual: number;
  /**
   * Interes total pagado a lo largo de TODO el credito, EN UF.
   *
   * SE CALCULA EN UF Y SE CONVIERTE PARA MOSTRAR - NUNCA AL REVES. El motor tiene
   * convencion MIXTA de unidades y derivar este numero desde el lado CLP mezcla dos
   * relojes distintos:
   *   - `saldoCredito()` amortiza en CLP NOMINALES DEL DIA 0 (no infla).
   *   - `calcProjections` infla el pago: `dividendoAnio = dividendo x 1,03^(anio-1)`,
   *     porque el dividendo es constante en UF y la UF sigue a la inflacion.
   * Restar pagos inflados menos capital sin inflar da un "interes" que ni siquiera es
   * monotono en el plazo: medido sobre el parque, un caso daba 64M a 15 anios y 59M a
   * 30 - o sea, estirar el credito "ahorraba" interes. Es artefacto de unidades.
   * En UF el dividendo es constante por definicion, asi que
   * `interes = cuota_UF x 12 x plazo - credito_UF` es exacto y monotono.
   *
   * NO LO "ARREGLES" pasandolo a CLP aca: la conversion es del render, con la UF que
   * ya usa el resto de la pagina.
   */
  interesTotalUF: number;
}

/** Tramos comerciales del plazo. Mismos que `DIST_PLAZO_TOPE_ANIOS` (tope 30) y que
 *  el slider del wizard (min 15, max 30, step 5). */
export const PLAZOS_COMERCIALES = [15, 20, 25, 30] as const;

/**
 * ESCALERA DEL PLAZO - el segundo trade-off del financiamiento, hermano de
 * `simularPie` y calculado por la misma ruta (clon del input + `calcMetrics`).
 *
 * POR QUE NO REUSA LAS COLUMNAS DEL PIE. La escalera del pie muestra flujo y TIR
 * porque ahi el intercambio es real: mas pie alivia el mes y baja el retorno. En el
 * plazo esa segunda columna MIENTE. Medido sobre 300 analisis del parque, de los 169
 * que pueden estirar, la TIR a 10 anios al pasar a 30 **sube en 127 (75%)**, queda
 * plana en 35 y baja en 7. Dentro del horizonte del informe estirar mejora el flujo
 * Y el retorno: con flujo+TIR el diagrama diria "estira siempre", con cara de dato.
 *
 * El costo del plazo vive FUERA de los 10 anios que proyecta el informe, y el interes
 * pagado a 10 anios tampoco lo captura (baja al estirar en varios casos, porque a esa
 * altura llevas menos cuotas pagadas). Por eso la columna es el interes del credito
 * COMPLETO - la unica cifra donde el intercambio existe - y su rotulo lleva el
 * horizonte encima, porque es el unico numero del informe que no habla a 10 anios.
 *
 * NIVELES ABSOLUTOS 15/20/25/30, no relativos como el pie: son los tramos
 * comerciales y en el parque las 400 filas medidas caen exactamente en esos cuatro
 * valores. Se devuelven los cuatro SIEMPRE, tambien para quien ya esta en 30 (42,3%
 * del parque): ahi la lectura es hacia arriba -que cuota pagarias y cuanto interes te
 * ahorrarias acortando- y callarla dejaria la palanca muda para cuatro de cada diez
 * lectores.
 *
 * DEVUELVE VACIO cuando no hay credito que mover: compra al contado, o plazo
 * declarado fuera de los tramos comerciales (no hay escalera que dibujar sobre un
 * valor que el diagrama no contiene).
 */
export function simularPlazo(
  input: AnalisisInput,
  ufClp: number,
  medianaComunaVentaUF?: MedianaComunaInyectada,
): NivelPlazo[] {
  const actual = input.plazoCredito;
  if (!Number.isFinite(actual)) return [];
  if (!PLAZOS_COMERCIALES.includes(actual as (typeof PLAZOS_COMERCIALES)[number])) return [];
  const precioCLP = input.precio * ufClp;
  if (!(precioCLP > 0) || !(ufClp > 0)) return [];

  const salida: NivelPlazo[] = [];
  for (const plazoAnios of PLAZOS_COMERCIALES) {
    const clone: AnalisisInput = { ...input, plazoCredito: plazoAnios };
    const m = calcMetrics(clone, ufClp, medianaComunaVentaUF);
    // Sin credito no hay interes ni escalera (compra al contado).
    const creditoCLP = m.precioCLP - m.pieCLP;
    if (!(creditoCLP > 0)) return [];
    // Ver el aviso de unidades en `NivelPlazo.interesTotalUF`: TODO en UF.
    const cuotaUF = m.dividendo / ufClp;
    const creditoUF = creditoCLP / ufClp;
    salida.push({
      plazoAnios,
      esActual: plazoAnios === actual,
      flujoMensual: m.flujoNetoMensual,
      cuotaMensual: m.dividendo,
      interesTotalUF: cuotaUF * 12 * plazoAnios - creditoUF,
    });
  }
  return salida;
}

/**
 * ESCALERA DEL PIE — el trade-off de cuánto pie poner, calculado por la MISMA ruta
 * que el análisis canónico (calcMetrics → calcProjections → calcExitScenario) sobre
 * un clon del input con `piePct` parcheado. Mismo mecanismo que `veredictoConPatch`,
 * que ya clona y recomputa para las palancas del hallazgo de distancia.
 *
 * POR QUÉ EXISTE: reemplaza la referencia de "óptimo de pie 25%", que era un valor
 * convencional sin cálculo detrás (ni umbral de mejora de tasa, ni punto donde el
 * flujo cruza a neutro, ni requisito bancario — se rastreó y no había ninguno).
 * Dibujar esa referencia como barra le habría dado autoridad de dato a una
 * convención. Acá no se declara ningún óptimo: se muestra el intercambio —más pie
 * alivia el mes y baja el retorno— y el lector decide según su liquidez.
 *
 * LAS DOS COLUMNAS SON OBLIGATORIAS. Con flujo y sin TIR la escalera muestra media
 * verdad ("más pie siempre mejor"), que es el mismo sesgo que el óptimo fijo.
 *
 * NIVELES RELATIVOS al pie declarado, en tramos de 5 (−5 / actual / +5 / +10), no
 * absolutos: en el parque el 19% de los análisis tiene pie bajo 15% y el 6% sobre
 * 30%, así que una escalera fija 15/20/25/30 dejaría fuera el pie actual de uno de
 * cada cuatro. Los bancos financian en tramos de 5%.
 *
 * DEVUELVE VACÍO —y el render no dibuja nada— en los dos casos donde la escalera no
 * significa nada: pie 0 (lo cubre un bono de la inmobiliaria: subirlo no es una
 * palanca, es deshacer el trato que se está evaluando) y pie 100% (compra al
 * contado: no hay crédito ni cuota que mover). La decisión vive acá y no en el
 * render, para que las dos superficies que la usan no puedan divergir.
 */
export function simularPie(
  input: AnalisisInput,
  ufClp: number,
  asOf: Date,
  medianaComunaVentaUF?: MedianaComunaInyectada,
): NivelPie[] {
  const actual = input.piePct;
  if (!Number.isFinite(actual) || actual <= 0 || actual >= 100) return [];
  const precioCLP = input.precio * ufClp;
  if (!(precioCLP > 0)) return [];

  const niveles = [actual - 5, actual, actual + 5, actual + 10]
    .filter((p) => p > 0 && p < 100)
    // Redondeo a 1 decimal: con pies fraccionarios (18,7%) los tramos de 5 arrastran
    // colas largas que no aportan y ensucian la etiqueta. El nivel ACTUAL no se
    // redondea: con un pie de 27,56% el redondeo lo convertía en 27,6, `esActual`
    // nunca calzaba y el nivel "hoy" describía otro deal (lo cazó
    // scripts/eval/golden/simulacion-catch-test.ts en cf472313).
    .map((p) => (p === actual ? p : Math.round(p * 10) / 10));

  const salida: NivelPie[] = [];
  for (const piePct of niveles) {
    const clone: AnalisisInput = { ...input, piePct };
    const m = calcMetrics(clone, ufClp, medianaComunaVentaUF);
    const proj = calcProjections({ input: clone, metrics: m, ufClp, asOf });
    const exit = calcExitScenario(clone, m, proj);
    salida.push({
      piePct,
      esActual: piePct === actual,
      pieCLP: precioCLP * (piePct / 100),
      flujoMensual: m.flujoNetoMensual,
      tirPct: metricaValorONull(exit.tir),
    });
  }
  return salida;
}


/** Tasas de referencia de los instrumentos contra los que el informe compara la
 *  plata inicial ("La misma plata en otro lado"). Son las mismas que el prompt
 *  venía usando en su bloque de datos; viven acá para que el render y la prosa
 *  no puedan divergir. */
export const INSTRUMENTOS_REFERENCIA = { depositoUF: 0.05, fondoMutuo: 0.07 } as const;

/**
 * COSTO DE OPORTUNIDAD de la plata inicial: cuánto sería la misma inversión
 * inicial en un depósito a plazo en UF y en un fondo mutuo, capitalizada `anios`
 * años. Sin aporte mensual ni vacancia — la comparación honesta la hace el copy,
 * no la cifra.
 */
export function costoOportunidad(inversionInicialCLP: number, anios: number = 10): { depositoUF: number; fondoMutuo: number } {
  return {
    depositoUF: Math.round(inversionInicialCLP * Math.pow(1 + INSTRUMENTOS_REFERENCIA.depositoUF, anios)),
    fondoMutuo: Math.round(inversionInicialCLP * Math.pow(1 + INSTRUMENTOS_REFERENCIA.fondoMutuo, anios)),
  };
}

/**
 * Reevalúa SOLO el veredicto sobre un clon del input con `patch` aplicado, por la
 * MISMA ruta que produce el veredicto canónico en runAnalysis (calcMetrics → score
 * → breakEven → deriveVeredicto).
 *
 * Generalización de `veredictoAtFactor` (que solo escalaba el arriendo): al recibir
 * un patch arbitrario sirve tanto a la sensibilidad (arriendo hacia abajo) como al
 * hallazgo de distancia al veredicto (arriendo/precio/plazo hacia arriba), sin
 * duplicar la ruta ni la lógica de gates.
 *
 * SIN RECURSIÓN por construcción: no reconstruye hallazgos, porque los hallazgos
 * motor-seeded se arman en runAnalysis y no dentro de calcMetrics. calcMetrics se
 * llama sin `decisividades` a propósito: ese param solo alimenta los hallazgos
 * internos, no las métricas que deciden el veredicto (mismo criterio que
 * calcDecisividades, que también lo omite).
 */
export function sondaConPatch(
  input: AnalisisInput,
  ufClp: number,
  medianaComunaVentaUF: MedianaComunaInyectada | undefined,
  asOf: Date,
  patch: Partial<AnalisisInput>,
): SondaMix {
  const clone = { ...input, ...patch };
  const m = calcMetrics(clone, ufClp, medianaComunaVentaUF);
  // La TIR también se reevalúa sobre el parche: es dimensión del score desde el 12-sep-2026.
  const tir = tirDe(clone, m, ufClp, asOf);
  const s = calcScoreFromMetrics(clone, m, ufClp, asOf, tir);
  const bet = calcBreakEvenTasa(clone, m, ufClp);
  // El score va JUNTO al veredicto y sale de la misma pasada: es el que el mix usa para
  // elegir entre las celdas que cruzan, y tiene que ser exactamente el que produjo ese
  // veredicto. Recomputarlo aparte abriría la puerta a elegir con un número que la página
  // nunca mostró.
  //
  // Y las métricas viajan con él (13-sep-2026): son el lado «después» de los pares del
  // pop-up de ajustes. Ya estaban calculadas en `m` y en la TIR que el score necesitó —
  // devolverlas no agrega una pasada, solo deja de tirarlas.
  return {
    veredicto: deriveVeredicto(s, m, bet),
    score: Number.isFinite(s) ? s : null,
    metricas: {
      cuotaMensual: Number.isFinite(m.dividendo) ? m.dividendo : null,
      flujoMensual: Number.isFinite(m.flujoNetoMensual) ? m.flujoNetoMensual : null,
      cocPct: metricaValorONull(m.cashOnCash),
      // El cap rate neto como lo muestra el hero: el lado «hoy» del par lee la misma función, y
      // los dos lados comparan igual (23-sep-2026).
      capRateNetoPct: capRateNetoLtrPct(m),
      tirPct: tir,
    },
  };
}

/** Veredicto pelado sobre el parche. Es `sondaConPatch().veredicto`: una sola ruta. */
export function veredictoConPatch(
  input: AnalisisInput,
  ufClp: number,
  medianaComunaVentaUF: MedianaComunaInyectada | undefined,
  asOf: Date,
  patch: Partial<AnalisisInput>,
): Veredicto {
  return sondaConPatch(input, ufClp, medianaComunaVentaUF, asOf, patch).veredicto;
}

// =========================================
// Decisividades — escala común "Δdecisión" (E2 · calibración)
// =========================================
//
// Reemplaza las 6 fórmulas ad-hoc de los builders por UNA escala comparable: por
// hallazgo, se neutraliza SU driver a un valor neutro/mercado (ceteris paribus,
// tornado), se recomputa la DECISIÓN completa (score + veredicto con gates) y se
// mide cuánto se movió. Fuente única de verdad; los builders reciben el número.
//
// Máquina de referencia = la decisión COMPLETA (no el score solo): capex no toca
// las 4 dimensiones pero SÍ mueve el veredicto vía cashOnCash (gate). El
// solapamiento de drivers compartidos (arriendo → cap_rate y flujo; precio →
// sobreprecio y eficiencia) se ACEPTA: buscamos un ranking comparable, no una
// descomposición aditiva.

/**
 * Resultado por hallazgo: `decisividad` (peso final 0..1, con floor) + `magnitud`
 * continua pre-floor (|Δscore|/25). La magnitud NO es el peso: es SOLO el
 * desempate secundario del sort cuando dos factores comparten decisividad (E4).
 */
export interface DecisividadFactor {
  decisividad: number;
  magnitud: number;
}

/** decisividad calibrada por hallazgo. Ausente ⇒ hallazgo no aplicable. */
export interface Decisividades {
  capex_puesta_a_punto?: DecisividadFactor;
  cap_rate?: DecisividadFactor;
  flujo_mensual?: DecisividadFactor;
  sobreprecio?: DecisividadFactor;
  plusvalia?: DecisividadFactor;
  estructura_financiamiento?: DecisividadFactor;
}

// Divisor de normalización: 25 pts = una banda de veredicto (70→45). |Δscore|≥25
// satura a 1.0 (mueve una banda entera). Floor de factor vinculante: 0.85 (sobre
// "decisivo" ≥0.5, bajo 1.0 reservado a vinculante + Δ enorme). Pie neutro: 25%.
// Exportadas: calcDecisividadesSTR (decisividades-str.ts) usa el MISMO contrato y las
// mismas constantes — una sola escala de decisividad para los dos motores.
export const DECISIVIDAD_DIVISOR = 25;
export const DECISIVIDAD_FLOOR = 0.85;

export const NEUTRAL_PIE_PCT = 25;

const clamp01Dec = (v: number) => Math.max(0, Math.min(1, v));

/**
 * decisividad = clamp01(|Δscore| / 25), elevada a FLOOR si la neutralización
 * FLIPEA el veredicto o DES-ARMA un gate de seguridad activo (gate1/gate2 que
 * disparaba en base deja de disparar). El signo lo lleva `direccion` en el
 * builder; acá solo magnitud.
 */
function decisividadDesde(
  baseScore: number,
  neuScore: number,
  baseVeredicto: Veredicto,
  neu: { veredicto: Veredicto; gates: GateFlags },
  baseGates: GateFlags,
): DecisividadFactor {
  const magnitud = clamp01Dec(Math.abs(baseScore - neuScore) / DECISIVIDAD_DIVISOR);
  const flip = neu.veredicto !== baseVeredicto;
  const gateDesarmado =
    (baseGates.gate1 && !neu.gates.gate1) || (baseGates.gate2 && !neu.gates.gate2);
  const decisividad = flip || gateDesarmado ? Math.max(DECISIVIDAD_FLOOR, magnitud) : magnitud;
  // magnitud se conserva SIEMPRE (aunque el floor la pise en decisividad): es el
  // desempate secundario. capex-des-arma-gate → magnitud 0 → último entre vinculantes.
  return { decisividad, magnitud };
}

/**
 * Busca el arriendo que lleva el cap rate BRUTO del sujeto a la referencia de mercado
 * (neutralización de cap_rate). El capítulo I compara siempre bruto contra bruto (23-sep-2026),
 * así que el objetivo está en esa base. La bruta es monótona creciente en arriendo →
 * bisección robusta. Reusa calcMetrics.
 */
function solveArriendoForCapRate(
  input: AnalisisInput,
  ufClp: number,
  mediana: MedianaComunaInyectada | undefined,
  targetCapPct: number,
): number {
  let lo = 0;
  let hi = Math.max(input.arriendo * 10, 1_000_000);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const m = calcMetrics({ ...input, arriendo: Math.round(mid) }, ufClp, mediana);
    if (m.rentabilidadBruta < targetCapPct) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/**
 * Calcula la decisividad calibrada de los (hasta) 6 hallazgos LTR. Self-contained
 * desde `input`: recomputa la base internamente para que los DOS sitios que la
 * llaman (motor seed + ai-generation regen) obtengan valores idénticos con el
 * mismo input (invariante "el número que narra == el que renderiza").
 *
 * Optimización selectiva de break-even: solo las neutralizaciones que tocan el
 * flujo/tasa (cap_rate, estructura, sobreprecio, flujo) pueden mover el gate
 * breakEvenTasa===-1; las demás (capex, plusvalía) reusan el break-even base.
 */
export function calcDecisividades(
  input: AnalisisInput,
  ufClp: number,
  medianaComuna?: MedianaComunaInyectada,
  // asOf con default (excepción a "requerido"): este boundary exportado tiene callers
  // externos (ai-generation) y su OUTPUT es date-invariante — el penalty de entrega
  // futura afecta base y neutralizado por igual, se cancela en la resta base−neu → la
  // decisividad no deriva. runAnalysis igual pasa el asOf congelado para que el baseScore
  // interno calce con el score principal. Ver of-datedrift-design.md.
  asOf: Date = new Date(),
): Decisividades {
  const baseMetrics = calcMetrics(input, ufClp, medianaComuna);
  const baseTir = tirDe(input, baseMetrics, ufClp, asOf);
  const baseScore = calcScoreFromMetrics(input, baseMetrics, ufClp, asOf, baseTir);
  const baseBreakEven = calcBreakEvenTasa(input, baseMetrics, ufClp);
  const base = evalVeredicto(baseScore, baseMetrics, baseBreakEven);

  const out: Decisividades = {};
  const fin = (neuScore: number, neu: { veredicto: Veredicto; gates: GateFlags }) =>
    decisividadDesde(baseScore, neuScore, base.veredicto, neu, base.gates);

  // ── capex: neutraliza el CapEx a 0 (knob metrics; input=0 no sirve, cae a la
  //    curva). No toca flujo/tasa → reusa break-even base. Δscore=0 (no está en las
  //    4 dims); solo mueve el veredicto vía cashOnCash. Solo si hay CapEx (>0). ──
  const capexBase = calcCapexPuestaAPunto({
    antiguedad: input.antiguedad,
    superficieUtilM2: input.superficie,
    valorUF: ufClp,
    overrideCLP: input.costoPuestaAPuntoCLP,
    modelo: resolverModeloCostos(input.methodologyVersion),
  });
  if (capexBase.montoCLP > 0) {
    const mNeu = calcMetrics(input, ufClp, medianaComuna, { capexPuestaAPuntoCLP: 0 });
    const sNeu = calcScoreFromMetrics(input, mNeu, ufClp, asOf, tirDe(input, mNeu, ufClp, asOf));
    out.capex_puesta_a_punto = fin(sNeu, evalVeredicto(sNeu, mNeu, baseBreakEven));
  }

  // ── cap_rate: neutraliza el arriendo para que el cap rate == LA MISMA referencia que
  //    compara el hallazgo (la de la comuna si viene inyectada; el nacional si no). Hasta el
  //    21-sep-2026 neutralizaba contra el 4% nacional aunque el hallazgo comparara contra
  //    otra cosa: la deriva de siempre entre el acta y el call site. Toca flujo (mismo driver
  //    arriendo) → recomputa break-even. ──
  if (baseMetrics.precioCLP > 0 && baseMetrics.ingresoMensual > 0 && Number.isFinite(baseMetrics.rentabilidadBruta)) {
    const refNeu = getCapRefComuna(input.comuna, medianaComuna?.capRefComuna);
    const arriendoNeu = solveArriendoForCapRate(input, ufClp, medianaComuna, refNeu.pct);
    const inputNeu = { ...input, arriendo: arriendoNeu };
    const mNeu = calcMetrics(inputNeu, ufClp, medianaComuna);
    const sNeu = calcScoreFromMetrics(inputNeu, mNeu, ufClp, asOf, tirDe(inputNeu, mNeu, ufClp, asOf));
    const beNeu = calcBreakEvenTasa(inputNeu, mNeu, ufClp);
    out.cap_rate = fin(sNeu, evalVeredicto(sNeu, mNeu, beNeu));
  }

  // ── flujo_mensual: neutraliza flujoNetoMensual → 0 (break-even) a nivel métrica
  //    (opción A: no roba el driver de otro hallazgo). cashOnCash → 0 por
  //    coherencia. Con flujo 0 el break-even ya no es -1 (no es negativo). ──
  if (baseMetrics.dividendo > 0) {
    // Pie cero: si el CoC base es 'no_aplica' se preserva (neutralizar el flujo
    // no inventa un CoC donde no hay capital propio); con valor, CoC → 0 como antes.
    const mNeu = {
      ...baseMetrics,
      flujoNetoMensual: 0,
      cashOnCash:
        baseMetrics.cashOnCash.tipo === "no_aplica" ? baseMetrics.cashOnCash : metricaValor(0),
    };
    const sNeu = calcScoreFromMetrics(input, mNeu, ufClp, asOf, tirDe(input, mNeu, ufClp, asOf));
    const beNeu = baseBreakEven === -1 ? input.tasaInteres : baseBreakEven;
    out.flujo_mensual = fin(sNeu, evalVeredicto(sNeu, mNeu, beNeu));
  }

  // ── sobreprecio: neutraliza el precio para que el precio/m² == mediana comunal
  //    (sujeto = mediana → desviación 0). Toca flujo (precio→dividendo) →
  //    recomputa break-even. Solo si hay mediana confiable. ──
  if (medianaComuna?.mediana != null && medianaComuna.mediana > 0 && input.superficie > 0) {
    const precioNeuUF = medianaComuna.mediana * input.superficie;
    const inputNeu = { ...input, precio: precioNeuUF };
    const mNeu = calcMetrics(inputNeu, ufClp, medianaComuna);
    const sNeu = calcScoreFromMetrics(inputNeu, mNeu, ufClp, asOf, tirDe(inputNeu, mNeu, ufClp, asOf));
    const beNeu = calcBreakEvenTasa(inputNeu, mNeu, ufClp);
    out.sobreprecio = fin(sNeu, evalVeredicto(sNeu, mNeu, beNeu));
  }

  // ── plusvalia: neutraliza la tasa histórica de la comuna → umbral de
  //    apreciación real (3%) vía override de score. No toca métricas ni flujo →
  //    reusa base metrics y break-even. Mueve solo la dimensión Plusvalía. ──
  {
    const sNeu = calcScoreFromMetrics(input, baseMetrics, ufClp, asOf, baseTir, { historicaOverride: PLUSVALIA_REF_REAL });
    out.plusvalia = fin(sNeu, evalVeredicto(sNeu, baseMetrics, baseBreakEven));
  }

  // ── estructura: neutraliza pie → 25% y tasa → min(actual, mercado). Toca el
  //    dividendo → flujo → recomputa break-even. ──
  {
    const inputNeu = {
      ...input,
      piePct: NEUTRAL_PIE_PCT,
      tasaInteres: Math.min(input.tasaInteres, MARKET_AVG_TASA_UF),
    };
    const mNeu = calcMetrics(inputNeu, ufClp, medianaComuna);
    const sNeu = calcScoreFromMetrics(inputNeu, mNeu, ufClp, asOf, tirDe(inputNeu, mNeu, ufClp, asOf));
    const beNeu = calcBreakEvenTasa(inputNeu, mNeu, ufClp);
    out.estructura_financiamiento = fin(sNeu, evalVeredicto(sNeu, mNeu, beNeu));
  }

  return out;
}

// =========================================
// Pros & Contras
// =========================================

/**
 * ¿El análisis está en el periodo de espera de una entrega futura?
 *
 * Predicado ÚNICO del tiempo verbal de pros/contras. Es el MISMO de
 * `calcMesesHastaEntrega` (que ya descarta `estadoVenta === "inmediata"` y la
 * fecha ausente), así que cubre "blanco" y "verde" igual que "futura" — el
 * `=== "futura"` pelado deja fuera 15 de los 47 pre-entrega del parque.
 *
 * Por qué existe: el CoC del motor (`flujoNetoMensual × 12 / capitalInvertido`)
 * es una métrica de RÉGIMEN — describe el estado estacionario, no el mes en
 * curso. Eso es correcto para decidir la compra y NO se toca: apagarlo en
 * pre-entrega sube un veredicto de AJUSTA a COMPRAR (mide 1 de 47) porque se
 * pierde el brazo del Gate 2, y recalcularlo sobre el primer año operativo no
 * mueve ningún veredicto. Lo único falso era decirlo en PRESENTE de un depto que
 * se entrega en 2031: hoy el pie no renta nada, ni bien ni mal. 43 de los 47
 * pre-entrega del parque llevan esa frase.
 */
function enEsperaDeEntrega(input: AnalisisInput, asOf: Date): boolean {
  return calcMesesHastaEntrega(input, asOf) > 0;
}

/** Tramo negativo en palabras ("el año 7" / "entre el año 7 y el 9"), o "" si no hay. */
function tramoNegativo(h?: HorizonteFlujo): string {
  if (!h || h.negDesde == null) return "";
  return h.negHasta != null && h.negHasta !== h.negDesde
    ? `entre el año ${h.negDesde} y el ${h.negHasta}`
    : `el año ${h.negDesde}`;
}

/**
 * Frase del pro de flujo positivo (rama flujo-copy-preentrega): "se paga sola" solo cuando
 * la SERIE lo respalda. Con años negativos adelante la frase los carga (causa real: la
 * banda de mantención proyectada sube); con entrega futura el "día uno" es la entrega.
 */
function fraseFlujoPro(montoFmt: string, h?: HorizonteFlujo): string {
  const pre = (h?.aniosPre ?? 0) > 0;
  const tramo = tramoNegativo(h);
  if (pre && tramo)
    return `Una vez entregado (año ${h!.aniosPre + 1} de la proyección), te sobran ${montoFmt} al mes tras dividendo y gastos. Ojo: ${tramo} la mantención proyectada sube y esos años pones tú la diferencia.`;
  if (pre)
    return `Una vez entregado (año ${h!.aniosPre + 1} de la proyección), te sobran ${montoFmt} al mes tras dividendo y gastos. La propiedad se paga sola desde la entrega.`;
  if (tramo)
    return `Después de pagar dividendo, gastos y todos los costos, te sobran ${montoFmt} al mes. Ojo: ${tramo} la mantención proyectada sube y esos años pones tú la diferencia.`;
  return `Después de pagar dividendo, gastos y todos los costos, te sobran ${montoFmt} al mes. La propiedad se paga sola.`;
}

function generatePros(input: AnalisisInput, metrics: AnalysisMetrics, asOf: Date, horizonteFlujo?: HorizonteFlujo): string[] {
  const pros: string[] = [];
  const fmtP = (n: number) => "$" + Math.round(n).toLocaleString("es-CL");

  if (metrics.rentabilidadNeta >= 4)
    pros.push(`El cap rate neto (${(capRateNetoLtrPct(metrics) ?? 0).toFixed(1)}%) supera el promedio del mercado. Buena relación entre lo que produce y lo que cuesta.`);
  if (metrics.rentabilidadBruta >= 5)
    pros.push(`El arriendo representa un ${metrics.rentabilidadBruta.toFixed(1)}% anual del precio, sobre el promedio chileno (~4%). Buen precio de compra para la renta que genera.`);
  if (metrics.flujoNetoMensual > 0)
    pros.push(fraseFlujoPro(fmtP(metrics.flujoNetoMensual), horizonteFlujo));
  else if (metrics.flujoNetoMensual === 0)
    pros.push("Flujo exactamente neutro — el arriendo cubre todos los costos.");
  // Pie cero: con CoC 'no_aplica' no existe "tu pie renta X%" — la frase honesta
  // de 100% financiamiento vive en generateContras (bloque de atención).
  //
  // Pre-entrega: el CoC es una métrica de RÉGIMEN — lo que rentará el pie una vez
  // que el depto esté arrendado — no una foto de hoy. El número es correcto y no
  // se toca; lo que estaba mal era el TIEMPO VERBAL. Ver el espejo en
  // generateContras.
  const cocPros = metricaValorONull(metrics.cashOnCash);
  if (cocPros !== null && cocPros > 5)
    pros.push(
      enEsperaDeEntrega(input, asOf)
        ? `Cuando lo recibas, tu pie va a rentar un ${cocPros.toFixed(1)}% anual (cash-on-cash), mejor que la mayoría de las alternativas de renta fija.`
        : `Tu pie renta un ${cocPros.toFixed(1)}% anual (cash-on-cash), mejor que la mayoría de las alternativas de renta fija.`,
    );
  if (input.enConstruccion || input.antiguedad <= 2) {
    pros.push("Al ser nueva o casi nueva, los costos de mantención serán bajos por varios años. Menos sorpresas.");
  } else if (input.antiguedad >= 3 && input.antiguedad <= 8) {
    pros.push("Con pocos años de uso, la mantención debiera ser baja. Los gastos grandes (ascensores, fachada) aún están lejos.");
  }
  if (COMUNAS_PREMIUM.some((c) => input.comuna.toLowerCase().includes(c)))
    pros.push("Zona con alta demanda de arriendo. Menos riesgo de vacancia y mejor potencial de plusvalía.");
  if (metrics.precioM2 < 50)
    pros.push(`A ${metrics.precioM2.toFixed(1)} UF/m², el precio por metro cuadrado está bajo el promedio. Hay margen para que suba de valor.`);
  const inputAny = input as unknown as Record<string, unknown>;
  const nBodegas = inputAny.cantidadBodegas as number | undefined;
  const nEstacs = inputAny.cantidadEstacionamientos as number | undefined;
  if (nBodegas && nBodegas > 0) {
    pros.push(`Incluye ${nBodegas} bodega${nBodegas > 1 ? "s" : ""}, lo que permite cobrar más arriendo y hace la propiedad más atractiva para familias.`);
  } else if (input.bodega) {
    pros.push("Incluye bodega, lo que permite cobrar más arriendo y hace la propiedad más atractiva para familias.");
  }
  if (nEstacs && nEstacs > 0) {
    pros.push(`Incluye ${nEstacs} estacionamiento${nEstacs > 1 ? "s" : ""}, un plus que facilita arrendar y permite cobrar un adicional mensual.`);
  } else if (input.estacionamiento === "si") {
    pros.push("Incluye estacionamiento, un plus que facilita arrendar y permite cobrar un adicional mensual.");
  }
  if (input.estadoVenta !== "inmediata") {
    const mesesEspera = calcMesesHastaEntrega(input, asOf);
    if (mesesEspera > 0) {
      pros.push(`Comprando con entrega futura, acumulas ${mesesEspera} meses de plusvalía (${Math.round(PLUSVALIA_PROYECCION_ANUAL * 100)}%/año) antes de la entrega. El valor estimado al recibir sería ${Math.round(input.precio * Math.pow(1 + PLUSVALIA_PROYECCION_ANUAL, mesesEspera / 12))} UF.`);
    }
  }
  if (pros.length === 0)
    pros.push("Propiedad con características estándar. No tiene ventajas sobresalientes, pero tampoco riesgos mayores.");
  return pros;
}

function generateContras(input: AnalisisInput, metrics: AnalysisMetrics, asOf: Date): string[] {
  const contras: string[] = [];
  const fmtP = (n: number) => "$" + Math.round(Math.abs(n)).toLocaleString("es-CL");

  if (metrics.rentabilidadNeta < 3.5)
    contras.push(`El cap rate neto (${(capRateNetoLtrPct(metrics) ?? 0).toFixed(1)}%) está bajo el promedio. Podrías ajustar el precio de compra o buscar una propiedad más rentable en la zona.`);
  if (metrics.flujoNetoMensual < 0)
    contras.push(`Cada mes tendrás que poner ${fmtP(metrics.flujoNetoMensual)} de tu bolsillo para cubrir los costos. Asegúrate de tener ese flujo disponible de forma estable.`);
  if (input.antiguedad > 15)
    contras.push(`Con ${input.antiguedad} años de antigüedad, es probable que pronto aparezcan gastos de mantención mayores (fachada, ascensores, impermeabilización). Pregunta por el fondo de reserva del edificio.`);
  if (metrics.ingresoMensual > 0 && metrics.gastos > metrics.ingresoMensual * 0.25)
    contras.push("Los gastos comunes son altos (>25% del arriendo). Aunque los paga el arrendatario, GGCC altos dificultan arrendar y aumentan tu costo durante vacancia.");
  // Pie cero: "tu pie está rentando negativo" sería mentira sin pie. En su lugar,
  // la frase honesta de 100% financiamiento (una sola, tono Franco).
  if (metrics.cashOnCash.tipo === "no_aplica") {
    contras.push(
      "Estás financiando el 100% de la propiedad: sin pie, no hay rentabilidad sobre capital propio que medir (cash-on-cash y payback no aplican). Todo el resultado descansa en el flujo mensual y la plusvalía, con el dividendo en su punto más alto.",
    );
  } else if (metrics.cashOnCash.valor < 0) {
    // Pre-entrega: mismo número, otro tiempo verbal (ver enEsperaDeEntrega).
    const enEspera = enEsperaDeEntrega(input, asOf);
    if (metrics.flujoNetoMensual >= 0) {
      contras.push(
        enEspera
          ? "Cash-on-cash negativo por alta inversión inicial, pero el flujo mensual será positivo cuando lo recibas."
          : "Cash-on-cash negativo por alta inversión inicial, pero el flujo mensual es positivo.",
      );
    } else {
      contras.push(
        enEspera
          ? `Cuando lo recibas, tu pie va a rentar negativo (${metrics.cashOnCash.valor.toFixed(1)}% anual): el arriendo no alcanzará a cubrir los costos. La inversión depende 100% de la plusvalía futura.`
          : `Tu pie está rentando negativo (${metrics.cashOnCash.valor.toFixed(1)}% anual). El arriendo no alcanza a cubrir los costos. La inversión depende 100% de la plusvalía futura.`,
      );
    }
  }
  if (input.vacanciaMeses >= 2)
    contras.push(`Con ${input.vacanciaMeses} meses de vacancia estimada al año, pierdes ingreso significativo. Considera si la ubicación justifica esa vacancia.`);
  if (metrics.precioM2 > 80)
    contras.push(`El precio por m² (${metrics.precioM2.toFixed(1)} UF) es elevado para la zona. El margen de plusvalía es menor. Compara con propiedades similares antes de decidir.`);
  if (input.estadoVenta !== "inmediata") {
    const mesesEspera = calcMesesHastaEntrega(input, asOf);
    if (mesesEspera > 12) {
      contras.push(`Tendrás ${mesesEspera} meses pagando cuotas del pie sin generar arriendo. Asegúrate de tener liquidez para cubrir esas cuotas.`);
    } else if (mesesEspera > 0) {
      contras.push(`Durante ${mesesEspera} meses pagarás cuotas del pie sin recibir arriendo. Factor a considerar en tu flujo personal.`);
    }
  }
  if (contras.length === 0)
    contras.push("Sin riesgos mayores identificados. Verifica los gastos comunes reales y el estado del edificio antes de tomar la decisión.");
  return contras;
}

// =========================================
// Main Analysis Function
// =========================================

export { calcMetrics, calcScoreFromMetrics };

// TIR para un precio alternativo (UF). Recomputa métricas/proyecciones/exit.
//
// Devuelve `null` cuando ese precio candidato NO tiene TIR reportable — sea
// porque el pie es 0 ('no_aplica') o porque el VPN del flujo no cruza cero
// ('no_calculable'). El contrato viejo era `number` con 0 de relleno, y ese 0
// entraba a la bisección del precio límite como si fuera una TIR de 0%: el
// candidato quedaba evaluado en vez de descartado. Ahora el llamador decide.
export function tirForPrice(
  input: AnalisisInput,
  precioUF: number,
  ufClp: number,
  asOf: Date,
): number | null {
  const clone: AnalisisInput = { ...input, precio: precioUF };
  const m = calcMetrics(clone, ufClp);
  const projs = calcProjections({ input: clone, metrics: m, plazoVenta: 20, ufClp, asOf });
  const ex = calcExitScenario(clone, m, projs, HORIZONTE_SALIDA_ANIOS);
  return metricaValorONull(ex.tir);
}

// Fase 3.7 v10 — umbral del aporte mensual considerado "viable" en la matemática
// del usuario. Si el flujo neto mensual es positivo, o el aporte (negativo) no
// supera el 20% del arriendo, se considera viable. Sobre 20% el aporte es
// significativo y justifica negociar para mejorar la matemática propia, aunque
// el precio ya esté bajo mercado.
const UMBRAL_FLUJO_VIABLE_PCT_ARRIENDO = 0.20;

// Busca el precio que lleva el flujo neto mensual al UMBRAL_FLUJO_VIABLE.
// Retorna null si no encuentra precio razonable dentro del rango.
function calcPrecioFlujoViable(
  input: AnalisisInput,
  metrics: { flujoNetoMensual: number },
  ufClp: number,
): number | null {
  const arriendo = input.arriendo || 0;
  const target = -arriendo * UMBRAL_FLUJO_VIABLE_PCT_ARRIENDO;
  if (metrics.flujoNetoMensual >= target) return input.precio;
  // Bisección: bajar precio hasta que flujoNetoMensual >= target.
  let lo = input.precio * 0.5;
  let hi = input.precio;
  let mejor: number | null = null;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    const cloneM = calcMetrics({ ...input, precio: mid }, ufClp);
    if (cloneM.flujoNetoMensual >= target) {
      mejor = mid;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return mejor !== null ? Math.round(mejor * 10) / 10 : null;
}

function calcNegociacionScenario(
  input: AnalisisInput,
  // null ⇒ el análisis no tiene TIR reportable (pie 0, o VPN sin raíz). El gate
  // del precio límite se omite entero, igual que ya se omitía con pie 0.
  tirActual: number | null,
  metrics: { flujoNetoMensual: number; universoDepto?: UniversoDepto },
  ufClp: number,
  asOf: Date,
  // Umbral de veredicto (jerarquía de precios): el precio al que el veredicto sube de
  // banda, tomado de la palanca precio de `distancia_veredicto`. Se RECIBE ya calculado —
  // acá no se recomputa nada. Ausente ⇒ comportamiento idéntico al previo.
  umbralVeredicto?: { precioUF: number; veredicto: Veredicto } | null,
): NegociacionScenario {
  // Tramo A: sin valor de mercado con procedencia, vm = precio ⇒ nunca "bajo mercado"
  // y el modo alinear_mercado se reduce al 3% de cualquier cierre, sin invocar comparables.
  const hayValorMercado = resolverValorMercado(input, metrics.universoDepto?.valor) !== null;
  const vmFrancoUF = vmFrancoUFDe(input, metrics.universoDepto?.valor);
  const arriendo = input.arriendo || 0;
  const flujoViable = metrics.flujoNetoMensual >= -arriendo * UMBRAL_FLUJO_VIABLE_PCT_ARRIENDO;
  // Sin valor de mercado el MODO no puede depender de "bajo mercado" (vm = precio lo
  // dejaba siempre en falso y todo el parque caía a precio × 0,97, perdiendo el precio
  // donde el aporte se vuelve sostenible): sin VM decide solo el flujo — viable ⇒ cerrar
  // al precio actual, no viable ⇒ optimizar el flujo. Con VM, la lógica de siempre.
  const bajoMercado = hayValorMercado ? input.precio < vmFrancoUF * 0.98 : true;  // 2% holgura para evitar "borderline alineado"

  // Fase 3.7 v10 — 3 modos
  let precioSugeridoUF: number;
  let modo: "cerrar_actual" | "optimizar_flujo" | "alinear_mercado";
  let razon: string;
  if (bajoMercado && flujoViable) {
    // Modo 1 — cerrar al precio actual: ya estás bajo mercado y la matemática cierra.
    precioSugeridoUF = Math.round(input.precio * 10) / 10;
    modo = "cerrar_actual";
    razon = hayValorMercado
      ? "Ya estás bajo mercado y la matemática cierra. No hay caso para pedir descuento."
      : "El aporte es sostenible al precio pedido y no hay valor de mercado de referencia: no hay caso para pedir descuento.";
  } else if (bajoMercado && !flujoViable) {
    // Modo 2 — optimizar flujo: el precio es bueno vs mercado pero el aporte es alto.
    const precioFlujoViable = calcPrecioFlujoViable(input, metrics, ufClp);
    if (precioFlujoViable !== null && precioFlujoViable < input.precio) {
      // Cap descuento absoluto -25% (Sesión B2 item 3): un descuento mayor
      // suena absurdo narrativamente. Si el cálculo bruto pide más, clampeamos
      // hacia arriba al -25%; si pide menos, respetamos el cálculo.
      const precioCap25 = input.precio * 0.75;
      const precioSugeridoConCap = Math.max(precioFlujoViable, precioCap25);
      precioSugeridoUF = Math.round(precioSugeridoConCap * 10) / 10;
      modo = "optimizar_flujo";
      razon = "Bajas el precio para que tu aporte mensual sea sostenible, no porque el mercado lo valga menos.";
    } else {
      // No se encuentra precio que vuelva el flujo viable — caer a alinear_mercado.
      const baseSugerido = Math.min(input.precio, vmFrancoUF);
      precioSugeridoUF = Math.round(baseSugerido * 0.97 * 10) / 10;
      modo = "alinear_mercado";
      razon = hayValorMercado
        ? "El precio sugerido alinea con comparables y mejora marginalmente tu matemática."
        : "Ningún precio dentro del tope vuelve sostenible el aporte; un 3% es lo que se conversa en cualquier cierre.";
    }
  } else {
    // Modo 3 — alinear mercado: el precio está sobre o cerca del valor estimado de mercado.
    const baseSugerido = Math.min(input.precio, vmFrancoUF);
    precioSugeridoUF = Math.round(baseSugerido * 0.97 * 10) / 10;
    modo = "alinear_mercado";
    razon = hayValorMercado
      ? "Pagas sobre el valor estimado de mercado de la zona. Este precio te alinea con comparables y mejora la matemática."
      : "Sin valor de mercado de referencia para este depto: un 3% es lo que se conversa en cualquier cierre, no un argumento de mercado.";
  }

  // ── UN NOMBRE POR PRECIO (goal 02-sep-2026): el sugerido YA NO se colapsa al umbral ──
  // Son dos precios distintos con nombre propio: `precioUmbralVeredictoUF` es "donde
  // cambia el veredicto" (objetivo del plan cuando existe dentro del tope) y
  // `precioSugeridoUF` es "donde el aporte se vuelve sostenible" (flujo ≥ −20% del
  // arriendo con tope −25%, o alinear con mercado): un dato de caja, nunca el borde del
  // veredicto. Hasta el 02-sep-2026, cuando el umbral quedaba bajo el sugerido, el motor
  // pisaba el sugerido con el umbral y el render/prompt llamaba "techo" a las dos cosas;
  // medido en el parque recomputado: 105 filas con el sugerido DENTRO de la zona del
  // veredicto mejor y 66 estructurales con el sugerido bajo el mínimo que sí cruza.

  const tirAlSugerido = tirForPrice(input, precioSugeridoUF, ufClp, asOf);
  const tirAlVmFranco = tirForPrice(input, vmFrancoUF, ufClp, asOf);

  // Precio límite: buscar por bisección el precio donde TIR cae a 6%.
  let precioLimiteUF: number | null = null;
  let tirAlLimite: number | null = null;
  if (tirActual !== null && tirActual > 6) {
    let lo = input.precio;
    // P2 (Fase 20): rango ampliado a vmFranco × 1.5 (era × 1.3) para que
    // Límite ≥ vmFranco en deals con ventaja extrema (>30% bajo mercado).
    let hi = Math.max(input.precio * 1.5, vmFrancoUF * 1.5);
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      const tir = tirForPrice(input, mid, ufClp, asOf);
      // Candidato sin TIR reportable: NO se trata como TIR=0 (eso lo mandaría al
      // brazo `hi = mid` y sesgaría el límite hacia abajo). Se descarta subiendo
      // el piso, que es la mitad del intervalo que sigue siendo evaluable.
      if (tir === null) {
        lo = mid;
        continue;
      }
      if (tir > 6) lo = mid;
      else hi = mid;
      if (Math.abs(tir - 6) < 0.1) {
        precioLimiteUF = Math.round(mid * 10) / 10;
        tirAlLimite = 6.0;
        break;
      }
    }
    if (precioLimiteUF === null && hi > lo) {
      precioLimiteUF = Math.round(((lo + hi) / 2) * 10) / 10;
      tirAlLimite = 6.0;
    }
  }

  return {
    precioUmbralVeredictoUF: umbralVeredicto?.precioUF ?? null,
    veredictoAlUmbral: umbralVeredicto?.veredicto ?? null,
    precioSugeridoUF,
    precioSugeridoCLP: Math.round(precioSugeridoUF * ufClp),
    tirAlSugerido,
    precioLimiteUF,
    precioLimiteCLP: precioLimiteUF ? Math.round(precioLimiteUF * ufClp) : null,
    tirAlLimite,
    tirAlVmFranco,
    modo,
    razon,
  };
}

export function runAnalysis(
  input: AnalisisInput,
  ufClp: number,
  // Mediana comunal de venta UF/m² ya resuelta (pre-fetch del pipeline). Se
  // propaga tal cual a calcMetrics. Opcional para no romper callers existentes.
  medianaComunaVentaUF?: MedianaComunaInyectada,
  // Fecha de análisis CONGELADA (espejo de ufFrozen). Default new Date() = momento
  // de creación (≈ el created_at que se persistirá). El render la pasa re-derivada
  // de created_at para que la proyección/score/prosa no deriven en recomputes
  // futuros. Único punto con default; todo el árbol interno la exige. of-datedrift-design.md.
  asOf: Date = new Date(),
): FullAnalysisResult {
  // Decisividades calibradas (E2): se computan ANTES de calcMetrics para
  // inyectarlas en los hallazgos que este construye (escala común "Δdecisión").
  const decisividades = calcDecisividades(input, ufClp, medianaComunaVentaUF, asOf);
  const metrics = calcMetrics(input, ufClp, medianaComunaVentaUF, undefined, decisividades);
  // Pre-entrega: se enriquece acá y no dentro de calcMetrics porque depende de `asOf`,
  // que calcMetrics no recibe (13 call sites contrafactuales que no la necesitan). No
  // alimenta score ni gates, así que las metrics contrafactuales sin el campo son
  // equivalentes para todo lo que sí decide.
  const preEntrega = calcPreEntrega({ input, precioCLP: metrics.precioCLP, asOf });
  if (preEntrega) metrics.preEntrega = preEntrega;
  // El pie en cuotas (02-oct-2026): cuántas y de cuánto, y cuántas caen junto al dividendo (el flujo lo dice).
  const nCuotasPie = cuotasPieValidas(input.cuotasPie);
  if (nCuotasPie > 1 && metrics.pieCLP > 0) {
    const mesesEntregaPie = calcMesesHastaEntrega(input, asOf);
    metrics.pieEnCuotas = {
      cuotas: nCuotasPie,
      montoCuotaCLP: Math.round(metrics.pieCLP / nCuotasPie),
      mesesConDividendo: cuotasConDividendo(nCuotasPie, mesesEntregaPie),
      // Los tramos del flujo desde hoy (02-oct-2026): las cuotas sin arriendo (la de la firma incluida) y lo que
      // queda al mes con arriendo y sin cuotas, para que la portada, el gráfico y el cierre las muestren.
      mesesAntesEntrega: mesesEntregaPie > 0 ? Math.min(nCuotasPie, mesesEntregaPie + 1) : 0,
      flujoDespuesCLP: Math.round(metrics.flujoNetoMensual),
    };
  }
  const cashflowYear1 = calcCashflowYear1(input, metrics, asOf);
  const projections = calcProjections({ input, metrics, plazoVenta: 20, ufClp, asOf });
  // Rama flujo-copy-preentrega: con la serie ya computada, la frase favorable del flujo
  // deja de mirar solo el snapshot — carga pre-entrega y años negativos si existen.
  const horizonteFlujo = analizarHorizonteFlujo(projections, metrics);
  if (metrics.hallazgoFlujoMensual) {
    metrics.hallazgoFlujoMensual = aplicarHorizonteAFlujo(metrics.hallazgoFlujoMensual, projections, metrics);
  }
  const exitScenario = calcExitScenario(input, metrics, projections, HORIZONTE_SALIDA_ANIOS);
  // Un solo patrimonio: tu parte si vendes ese año, con la MISMA fórmula del exit (sobreprecio de
  // hoy plano, comisión sobre lo que paga el mercado). En el año de salida ≡ equityCLP.
  for (const p of projections) {
    const precioEsperadoAnio = p.valorPropiedad - (exitScenario.sobreprecioVenta?.clp ?? 0);
    p.parteAlVender = Math.round(precioEsperadoAnio - p.saldoCredito - Math.round(precioEsperadoAnio * COMISION_VENTA));
  }
  const refinanceScenario = calcRefinanceScenario(input, metrics, projections, exitScenario.anios);
  // Score y desglose salen de la MISMA llamada (una sola fórmula, ver dimensionesScoreLtr).
  const dimsScore = dimensionesScoreLtr(input, metrics, ufClp, asOf, undefined, metricaValorONull(exitScenario.tir));
  const score = dimsScore.score;
  const sensitivity = calcSensitivity(input, score, metrics, ufClp, asOf);
  const breakEvenTasa = calcBreakEvenTasa(input, metrics, ufClp);
  const valorMaximoCompra = calcValorMaximoCompra(input, metrics, ufClp);
  const pros = generatePros(input, metrics, asOf, horizonteFlujo);
  const contras = generateContras(input, metrics, asOf);

  // El desglose por dimensión: la misma fórmula que el score (12-sep-2026). Antes estaba
  // escrita dos veces acá y en calcScoreFromMetrics.
  const desglose: Desglose = dimsScore.desglose;

  const fmtR = (n: number) => "$" + Math.round(Math.abs(n)).toLocaleString("es-CL");
  const coberturaPct = metrics.egresosMensuales > 0 ? Math.round((metrics.ingresoMensual / metrics.egresosMensuales) * 100) : 0;

  // veredicto: base por bandas del score (70 / 45 / 0) + 3 gates de seguridad.
  // La lógica vive ahora en deriveVeredicto() (E1 · refactor inerte) para poder
  // recomputarla con métricas contrafactuales en calcDecisividades. Los gates
  // pueden hacer que el badge contradiga la banda del score — intencional (audit
  // §2.4): señales estructurales (CoC severo, break-even imposible) priman.
  //
  // ⚠ ES EL VEREDICTO DEL PUNTAJE, NO EL FINAL (25-sep-2026). El final sale del filtro del
  // descuento (`ajustar-sin-camino.ts`), que corre DESPUÉS del hallazgo de distancia porque
  // necesita su grilla: un Ajustar cuyo camino más fácil a Comprar pide más de 20% pasa a Buscar
  // otro. Lo que se calcula entre acá y ese filtro usa éste, y lo que depende del final se
  // reaplica abajo.
  //
  // Y ANTES DE TODO, EL RESCATE POR PIE Y PLAZO (25-sep-2026): un BUSCAR OTRA que llega a
  // COMPRAR solo con más pie o más plazo, sin descuento, pasa a AJUSTA SUPUESTOS
  // (`rescate-pie-plazo.ts`). Corre acá y no en `deriveVeredicto` porque cada combinación se
  // sondea por ahí; el hallazgo de distancia que viene abajo se arma ya sobre el rescatado.
  const veredictoDelPuntaje: Veredicto = deriveVeredicto(score, metrics, breakEvenTasa);
  const rescatePieYPlazo = rescatarPorPieYPlazo(
    veredictoDelPuntaje,
    { piePct: input.piePct, plazoAnios: input.plazoCredito, razonSinPie: input.razonSinPie },
    (c) => sondaConPatch(input, ufClp, medianaComunaVentaUF, asOf, { piePct: c.piePct, plazoCredito: c.plazoAnios }).veredicto,
  );
  const veredictoPorScore: Veredicto = rescatePieYPlazo.veredicto;

  // Familia 1 (censo editorial): con el veredicto YA derivado, la frase acotada del flujo
  // pierde el consuelo si el caso es BUSCAR OTRA. Se reemplaza el carrier de metrics para
  // que hero, pirámide y results.hallazgos lean la MISMA versión (no-op en COMPRAR/AJUSTA).
  // Se reaplica con el veredicto final después del filtro del descuento.
  if (metrics.hallazgoFlujoMensual) {
    metrics.hallazgoFlujoMensual = aplicarVeredictoAFlujo(metrics.hallazgoFlujoMensual, veredictoPorScore);
  }

  // Rama flujo-copy-preentrega: "se paga sola" solo cuando la serie completa lo respalda.
  // Con años negativos adelante o entrega futura, la frase carga el hecho (mismo criterio
  // que la card y el pro — una sola política de honestidad del flujo).
  const preResumen = (horizonteFlujo?.aniosPre ?? 0) > 0;
  const tramoResumen = tramoNegativo(horizonteFlujo);
  const colaFlujoResumen = preResumen && tramoResumen
    ? ` — desde la entrega (año ${horizonteFlujo!.aniosPre + 1} de la proyección); ojo que ${tramoResumen} la mantención proyectada sube y esos años pones tú la diferencia`
    : preResumen
      ? ` — desde la entrega (año ${horizonteFlujo!.aniosPre + 1} de la proyección)`
      : tramoResumen
        ? ` — ojo que ${tramoResumen} la mantención proyectada sube y esos años pones tú la diferencia`
        : "";
  let resumenEjecutivo: string;
  if (metrics.flujoNetoMensual === 0) {
    resumenEjecutivo = `Esta propiedad se paga sola${colaFlujoResumen ? colaFlujoResumen : " — break-even exacto, sin ganancia ni pérdida"}. ` +
      `Renta un ${metrics.rentabilidadBruta.toFixed(1)}% bruto anual. ` +
      `${score >= 65 ? "Es una buena oportunidad de inversión." : "Revisa los detalles del informe para evaluar si conviene."}`;
  } else if (metrics.flujoNetoMensual > 0) {
    resumenEjecutivo = `Esta propiedad se paga sola y te deja ${fmtR(metrics.flujoNetoMensual)} al mes de ganancia${colaFlujoResumen}. ` +
      `Renta un ${metrics.rentabilidadBruta.toFixed(1)}% bruto anual. ` +
      `${score >= 65 ? "Es una buena oportunidad de inversión." : "Revisa los detalles del informe para evaluar si conviene."}`;
  } else {
    resumenEjecutivo = `Necesitas poner ${fmtR(metrics.flujoNetoMensual)} de tu bolsillo cada mes. ` +
      `El arriendo cubre el ${coberturaPct}% de los costos. ` +
      `${Math.abs(metrics.flujoNetoMensual) < 100000 ? "El aporte es moderado y la plusvalía podría compensarlo." : "Evalúa si puedes mantener ese aporte mensual y si la plusvalía lo justifica."}`;
  }

  const resumen = `El arriendo genera ${fmtR(metrics.ingresoMensual)} al mes y los costos totales (dividendo + gastos + mantención) suman ${fmtR(metrics.egresosMensuales)}. ` +
    `${metrics.flujoNetoMensual >= 0 ? `Te quedan ${fmtR(metrics.flujoNetoMensual)} de ganancia mensual.` : `Falta cubrir ${fmtR(metrics.flujoNetoMensual)} al mes de tu bolsillo.`} ` +
    `La rentabilidad bruta es de ${metrics.rentabilidadBruta.toFixed(1)}% y el cap rate neto es ${(capRateNetoLtrPct(metrics) ?? 0).toFixed(1)}%. ` +
    `${metrics.rentabilidadNeta >= 4 ? "La rentabilidad es atractiva para el mercado chileno." : metrics.rentabilidadNeta >= 3 ? "La rentabilidad es aceptable." : "La rentabilidad está bajo el promedio — vale la pena ajustar el precio o buscar otras opciones."} ` +
    `${input.enConstruccion || input.antiguedad <= 2 ? "Al ser nueva, los costos de mantención serán bajos por años." : input.antiguedad <= 8 ? "La baja antigüedad reduce riesgos de mantención inesperada." : input.antiguedad > 20 ? "Ojo: la antigüedad puede traer gastos de mantención importantes pronto." : "La antigüedad es moderada."} ` +
    `Antes de decidir, verifica los gastos comunes reales y el estado de la administración del edificio.`;

  const financingHealth = classifyFinancingHealth({
    pie_pct: input.piePct,
    tasa_pct: input.tasaInteres,
    precio_uf: input.precio,
    plazo_anios: input.plazoCredito,
  }, ufClp);
  // Hallazgo de estructura de financiamiento: envuelve el overall que YA emite
  // classifyFinancingHealth (peor de pie+tasa), no lo recalcula. 6º hallazgo y el
  // primero categórico (decisividad por nivel). Motor-seeded como cap_rate/plusvalia
  // — recompute sync lo regenera. Guard null si los pcts no son finitos.
  const hallazgoEstructura = buildHallazgoEstructuraFinanciamiento({
    financingHealth,
    modalidad: "ltr",
    decisividad: decisividades.estructura_financiamiento?.decisividad ?? 0,
    magnitudContinua: decisividades.estructura_financiamiento?.magnitud ?? 0,
  });
  // Hallazgo de TIR (retorno total): 7º hallazgo, el primero SOLO-LECTURA. Envuelve
  // exitScenario.tir (10 años, precio pedido — la que cita la prosa y tabula el drawer
  // negociación), no la recalcula. decisividad 0 fija: la TIR es el integrador sin
  // driver único, no pasa por calcDecisividades (no entra al ranking). Se siembra ACÁ
  // y no como carrier de metrics porque exitScenario se computa post-calcMetrics.
  // Guard null si la TIR no es finita → hallazgo ausente (pirámide N-1).
  // Pie cero: TIR 'no_aplica' ⇒ hallazgo ausente por la misma vía (honesto, sin número).
  const tirNum = metricaValorONull(exitScenario.tir);
  const hallazgoTIR = tirNum === null ? null : buildHallazgoTIR({ tirPct: tirNum, modalidad: "ltr" });
  // Hallazgo de SENSIBILIDAD (robustez del veredicto): 8º hallazgo, el segundo SOLO-LECTURA.
  // Estresa el arriendo declarado hacia abajo por bisección [−50%,0] y reporta cuánto aguanta
  // el veredicto antes de cambiar. El closure `veredictoAt` reevalúa el veredicto sobre un
  // clon con arriendo escalado usando EXACTAMENTE la ruta que produce `veredicto` acá arriba
  // (calcMetrics → score → breakEven → deriveVeredicto), SIN reconstruir hallazgos → sin
  // recursión (el hallazgo se siembra acá, no en calcMetrics). calcMetrics se llama sin
  // `decisividades`: ese param solo alimenta los hallazgos internos, no las métricas del
  // veredicto (por eso calcDecisividades también lo omite). decisividad 0 fija: no entra al
  // ranking. Guard null si base = BUSCAR OTRA o el arriendo no es computable (pirámide N−1).
  // veredictoAtPatch: generalización del viejo veredictoAtFactor. La ruta vive en
  // veredictoConPatch (exportada) y el closure solo cierra sobre el contexto del
  // análisis. Lo consumen la sensibilidad (arriendo hacia abajo) y el hallazgo de
  // distancia al veredicto (arriendo/precio/plazo hacia arriba) — una sola ruta.
  // La sonda devuelve veredicto Y retorno sobre lo puesto del mismo recompute: el mix de
  // palancas elige por retorno desde el 12-sep-2026. El veredicto pelado sale de ella.
  const sondaAtPatch = (patch: Partial<AnalisisInput>): SondaMix =>
    sondaConPatch(input, ufClp, medianaComunaVentaUF, asOf, patch);
  const veredictoAtPatch = (patch: Partial<AnalisisInput>): Veredicto => sondaAtPatch(patch).veredicto;
  const hallazgoSensibilidadPorScore = buildHallazgoSensibilidad({
    veredictoBase: veredictoPorScore,
    arriendo: input.arriendo,
    // Salida bit-idéntica al closure anterior: mismo clon { ...input, arriendo }.
    veredictoAt: (factor: number) =>
      veredictoAtPatch({ arriendo: Math.round(input.arriendo * factor) }),
    // El otro margen de COMPRAR: el precio hacia arriba, por LA MISMA ruta (12-sep-2026).
    precioUF: input.precio,
    veredictoAtPrecio: (factor: number) => veredictoAtPatch({ precio: input.precio * factor }),
    modalidad: "ltr",
  });
  // Hallazgo de PATRIMONIO (a 10 años): 9º hallazgo, el tercero SOLO-LECTURA. Envuelve
  // exitScenario.equityCLP (lo que recibes al vender, neto de deuda + comisión) y
  // exitScenario.totalAportado (todo lo que pusiste, incluido el corretaje vía metrics), SIN
  // recomputar — misma fuente que el drawer largoPlazo y el waterfall (D1). El multiplicador
  // (patrimonio/aportado) da la dirección; decisividad 0 fija (resultado-stock sin driver
  // único, no entra al ranking). Guard null si totalAportado ≤ 0 (pirámide N−1, filas legacy).
  const hallazgoPatrimonio = buildHallazgoPatrimonio({
    patrimonioCLP: exitScenario.equityCLP,
    aportadoCLP: exitScenario.totalAportado,
    valorUF: ufClp,
    incluyeCorretaje: (metrics.corretajeInicialCLP ?? 0) > 0,
    modalidad: "ltr",
    sinCapitalPropio: metrics.pieCLP === 0,
  });
  // Hallazgo de DISTANCIA AL VEREDICTO SUPERIOR: 10º hallazgo, el cuarto SOLO-LECTURA.
  // Espejo de la sensibilidad con el signo invertido — aquella mide cuánto puede empeorar
  // el arriendo antes de bajar de veredicto; esta, cuánto tiene que mejorar alguna palanca
  // para subir. Reusa el MISMO closure veredictoAtPatch (una sola ruta de veredicto, misma
  // lógica de gates) y los brazos de Gate 1 ya evaluados por evalGate1Brazos, sin duplicar
  // condiciones. Ausente en COMPRAR (no hay veredicto superior) → pirámide N−1.
  const brazosGate1 = evalGate1Brazos(metrics, breakEvenTasa);
  // ── CASO PRECIO-JUSTO (§1.12.4) — detección de FUENTE ÚNICA (esCasoPrecioJusto,
  // condición dura Y-ada documentada en distancia-veredicto-hallazgo.ts). El
  // builder del prompt LTR evalúa la MISMA función con sus señales de generación.
  const arrRefPJ = resolverArriendoReferencia(input);
  const casoPrecioJusto = esCasoPrecioJusto({
    desviacionPct: metrics.precioVsComuna?.desviacionPct,
    precioUF: input.precio,
    vmFrancoUF: vmFrancoUFDe(input, metrics.universoDepto?.valor),
    ufClp,
    arriendoCLP: input.arriendo,
    // Un estimado desde el m² comunal no contrasta (ver arriendo-referencia.ts).
    arriendoRefCLP: arrRefPJ && esReferenciaContrastable(arrRefPJ) ? arrRefPJ.valorCLP : null,
    arriendoEsEstimacionFranco:
      resolverProcedenciaArriendo(input.arriendo, arrRefPJ) === "estimacion_franco",
    veredicto: veredictoPorScore,
  });

  const hallazgoDistanciaPorScore = buildHallazgoDistanciaVeredicto({
    veredictoBase: veredictoPorScore,
    arriendo: input.arriendo,
    precioUF: input.precio,
    plazoCredito: input.plazoCredito,
    // 4ª palanca condicional: el builder decide si el pie califica (nivel + origen).
    piePct: input.piePct,
    razonSinPie: input.razonSinPie,
    sondaAtPatch,
    brazosGate1Activos: Object.entries(brazosGate1)
      .filter(([, activo]) => activo)
      .map(([nombre]) => nombre),
    modalidad: "ltr",
    casoPrecioJusto,
  });

  // ── EL FILTRO DEL DESCUENTO (25-sep-2026) ─────────────────────────────────
  // Un Ajustar cuyo camino más fácil a Comprar pide más de 20% —o no tiene ninguno— pasa a
  // Buscar otro. Regla, evidencia y zona gris en `ajustar-sin-camino.ts`. Corre acá, con la
  // grilla ya hecha, y nunca dentro de `deriveVeredicto`: las sondas de la grilla pasan por ahí.
  const filtroDescuento = filtroAjustarSinCamino(veredictoPorScore, hallazgoDistanciaPorScore, {
    piePct: input.piePct,
    plazoAnios: input.plazoCredito,
  });
  const veredicto: Veredicto = filtroDescuento.veredicto;
  const hallazgoDistancia = filtroDescuento.hallazgo;
  if (filtroDescuento.cambio && metrics.hallazgoFlujoMensual) {
    metrics.hallazgoFlujoMensual = aplicarVeredictoAFlujo(metrics.hallazgoFlujoMensual, veredicto);
  }
  // La sensibilidad mide cuánto aguanta el veredicto antes de CAER; un Buscar otro no tiene a
  // dónde caer (el builder devuelve null con base Buscar), así que tampoco la lleva acá.
  const hallazgoSensibilidad = filtroDescuento.cambio ? null : hallazgoSensibilidadPorScore;

  // Commit E.2 · clasificacion/clasificacionColor (legacy) derivan del veredicto
  // final (post-gates y post-filtro), no del score crudo. Evita divergencia que antes ensuciaba
  // la BD (p.ej. veredicto="BUSCAR OTRA" pero clasificacion="AJUSTA SUPUESTOS").
  const clasificacion: string = veredicto;
  // La misma regla que aplica el informe al leer el veredicto guardado (results-helpers.ts › conVeredictoGuardado).
  const clasificacionColor: string = colorClasificacion(veredicto);

  // ── LA GRILLA DE COMPRAR (15-sep-2026) ────────────────────────────────────
  //
  // El hallazgo de distancia devuelve null en COMPRAR —no hay veredicto superior— y con él
  // se apagaba la grilla entera. Pero la pregunta de COMPRAR no es la suya: no es «qué
  // necesito para cruzar» sino «cómo queda cada opción», y para eso la grilla sirve igual.
  //
  // Entra por su propia puerta y en modo «mejorar»: pie × plazo sin descuento, con el pie un
  // escalón hacia abajo y sin el tope de alcance. Las tres reglas están argumentadas en
  // `mix-palancas.ts`, cada una con su medición.
  //
  // COSTO: p50 6 sondas por fila, medido con contador sobre las 160 filas COMPRAR del
  // parque, y solo en el 13,2% de las filas que son COMPRAR. Es menos de la mitad de lo que
  // costaba la matriz pie × plazo que se retiró en `6ecd80c1` —16 recomputes completos, en
  // TODAS las filas— porque acá la bisección del descuento no corre: con la meta ya
  // alcanzada, `explorarCelda` corta en su primera línea.
  const mixComprar =
    veredicto === "COMPRAR"
      ? calcularMixPalancas({
          meta: "COMPRAR",
          modo: "mejorar",
          precioUF: input.precio,
          piePct: input.piePct,
          plazoCredito: input.plazoCredito,
          // La MISMA regla que todas las grillas (`pie-se-mueve.ts`, 25-sep-2026): con bono pie
          // no se mueve, en el techo no hay a dónde subir, y con otra razón se mueve. Hasta hoy
          // acá congelaba el pie con CUALQUIER razón declarada.
          pieCalifica: pieSeMueveEnLaGrilla(input.piePct, input.razonSinPie),
          pieTopePct: DIST_PIE_TOPE_PCT,
          // Sin umbral no hay descuento que biseccionar; el tope viaja igual porque la firma
          // lo pide y el modo «mejorar» nunca lo usa.
          topePct: DIST_TOPE_AJUSTA_PCT,
          palancasQueCruzan: [],
          sondaAtPatch,
        })
      : null;

  // Negociación DESPUÉS del hallazgo de distancia (antes se calculaba junto al exit):
  // necesita la palanca precio para aplicar la jerarquía. El reorden es seguro —
  // calcNegociacionScenario solo depende de input/tir/metrics/uf/asOf, y su resultado
  // solo se consume en este return.
  const palancaPrecioVeredicto = hallazgoDistancia?.valor.palancas.find(
    (l) => l.palanca === "precio",
  );
  // Pie cero (resuelto en fase 3b · D2): con pie 0 la TIR base se aplana a 0 y
  // el gate interno "tirActual > 6" no corre → sin precio límite. Eso ES la
  // decisión: la fila Límite (techo de TIR) se suprime sin capital propio y el
  // render lee la negociación en plata mensual (mockup 98e2319).
  const negociacion = calcNegociacionScenario(
    input,
    metricaValorONull(exitScenario.tir),
    metrics,
    ufClp,
    asOf,
    palancaPrecioVeredicto
      ? {
          precioUF: palancaPrecioVeredicto.objetivo,
          veredicto: hallazgoDistancia!.valor.veredictoObjetivo,
        }
      : null,
  );

  return {
    score: clamp(score, 0, 100),
    clasificacion,
    clasificacionColor,
    // Commit E.2 · 2026-05-13 — un solo campo de veredicto. Antes coexistían
    // `engineSignal` (motor) y `francoVerdict` (UI) con divergencia opcional;
    // la doctrina post-E.2 lo colapsa a un solo valor del motor.
    veredicto,
    ...(rescatePieYPlazo.combinacion ? { rescatePieYPlazo: rescatePieYPlazo.combinacion } : {}),
    resumenEjecutivo,
    desglose,
    metrics,
    cashflowYear1,
    projections,
    exitScenario,
    refinanceScenario,
    sensitivity,
    breakEvenTasa,
    valorMaximoCompra,
    negociacion,
    financingHealth,
    resumen,
    pros,
    contras,
    // Proto-hallazgos del motor (LTR): CapEx puesta a punto (cuando aplica) +
    // cap rate y flujo mensual (cuando son computables) + plusvalía histórica
    // (siempre) + sobreprecio vs comuna (cuando hay mediana inyectada) +
    // estructura de financiamiento (pie+tasa, siempre que los pcts sean finitos).
    // Sin ordenamiento ni rendering acá.
    hallazgos: aplicarEncuadreVeredicto([
      ...(metrics.hallazgoPuestaAPunto ? [metrics.hallazgoPuestaAPunto] : []),
      ...(metrics.hallazgoCapRate ? [metrics.hallazgoCapRate] : []),
      ...(metrics.hallazgoFlujoMensual ? [metrics.hallazgoFlujoMensual] : []),
      ...(metrics.hallazgoPlusvalia ? [metrics.hallazgoPlusvalia] : []),
      ...(metrics.hallazgoSobreprecio ? [metrics.hallazgoSobreprecio] : []),
      ...(hallazgoEstructura ? [hallazgoEstructura] : []),
      ...(hallazgoTIR ? [hallazgoTIR] : []),
      ...(hallazgoSensibilidad ? [hallazgoSensibilidad] : []),
      ...(hallazgoPatrimonio ? [hallazgoPatrimonio] : []),
      ...(hallazgoDistancia ? [hallazgoDistancia] : []),
    // §1.12.8 — con el veredicto YA derivado, los favorables que dicen decidir
    // llegan a la card con su clausula de subordinacion. No cambia el dato ni la
    // direccion: solo el encuadre. Ver encuadre-veredicto.ts.
    ], veredicto),
    // La grilla de COMPRAR viaja en su propio campo: no es un hallazgo —no afirma nada del
    // caso— sino el material con el que el pop-up dibuja la matriz. Ver el jsdoc del tipo.
    mixComprar,
  };
}
