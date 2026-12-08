// Type-only (erased en compilación → sin ciclo en runtime). El nivel canónico de
// salud de financiamiento lo define financing-health.ts; el Hallazgo de estructura
// lo reusa tal cual.
import type { FinancingHealthLevel } from "./financing-health";
// Universo de la mediana comunal (nuevo|usado). Canónico en comuna-stats.ts —
// también type-only, así que no hay ciclo en runtime.
import type { CondicionMercado } from "./comuna-stats";
import type { RepartoIngreso } from "./reparto-ingreso";

export interface Desglose {
  rentabilidad: number;
  plusvalia: number;
  eficiencia: number;
  flujoCaja: number;
  /** Retorno sobre lo puesto (12-sep-2026, `score-retorno.ts`): la curva del cash-on-cash
   *  anual, o el puntaje del flujo cuando no hay pie (25-sep-2026). Ausente en filas
   *  persistidas antes de ese día. */
  cashOnCash?: number;
  /** La curva de la TIR a 10 años. `null` = no aplica (pie cero: la TIR es `no_aplica` en
   *  el motor y su peso se reparte entre las demás dimensiones). */
  tir?: number | null;
  riesgo?: number; // legacy: kept for backward compatibility with old saved analyses
}

export interface AnalisisInput {
  nombre: string;
  comuna: string;
  ciudad: string;
  direccion?: string;
  tipo: string;
  dormitorios: number;
  banos: number;
  superficie: number;
  superficieTotal: number;
  antiguedad: number;
  enConstruccion: boolean;
  piso: number;
  estacionamiento: string;
  precioEstacionamiento: number;
  bodega: boolean;
  estadoVenta: "inmediata" | "futura";
  fechaEntrega?: string;
  cuotasPie: number;
  montoCuota: number;
  precio: number;
  valorMercadoUsuario?: number;  // Lo que el usuario estima (referencial)
  /** LEGACY: número sin procedencia. El motor ya NO lo lee (ver valorMercadoRef /
   *  valor-mercado.ts); se sigue escribiendo para los lectores viejos. */
  valorMercadoFranco?: number;
  /** Valor estimado de mercado CON procedencia (Tramo A, 03-sep-2026): nivel de la
   *  sugerencia de venta, universo de la muestra y n. Ausente = no hay valor de
   *  mercado y el motor trabaja como si no lo hubiera. Ver valor-mercado.ts. */
  valorMercadoRef?: ValorMercadoRef | null;
  piePct: number;
  plazoCredito: number;
  tasaInteres: number;
  // Tasa hipotecaria de mercado vigente (%, ej. 4,72). OPCIONAL: solo la envía el
  // wizard v4 (data.tasaMercado). Alimenta subsidioTasa (tasa con subsidio =
  // mercado − 0,6pp y el gate `aplicado`). Ausente (v3, análisis históricos,
  // fixtures golden) ⇒ el motor cae a TASA_MERCADO_FALLBACK → comportamiento
  // byte-idéntico al previo. NO afecta la cuota (esa usa tasaInteres).
  tasaMercado?: number;
  // ¿Vivienda nueva? (respuesta explícita nuevo/usado del wizard). OPCIONAL: solo
  // la envía el wizard v4. Fuente de verdad del gate de subsidio LTR (Ley 21.748
  // exige primera venta → NUNCA derivar de antiguedad===0: un usado recién estrenado
  // daría falso positivo legal). Ausente (v3, históricos, fixtures) ⇒ el motor cae
  // al chequeo legacy sobre `tipo` (siempre false para LTR, bug v3 documentado que
  // muere en el cutover) → comportamiento byte-idéntico al previo.
  esNuevo?: boolean;
  gastos: number;
  contribuciones: number;
  /** De dónde viene `contribuciones` (29-sep-2026): «estimada» por Franco o «declarada» por el
   *  usuario. Filas anteriores no lo traen: el motor lo deduce (contribuciones.ts). */
  contribucionesOrigen?: "estimada" | "declarada";
  provisionMantencion: number;
  tipoRenta: "larga";
  arriendo: number;
  arriendoEstacionamiento: number;
  arriendoBodega: number;
  vacanciaMeses: number;
  /** El depto se arrienda amoblado (30-sep-2026): los comparables del arriendo sugerido fueron los
   *  amoblados. Ausente o false = sin amoblar (los informes anteriores al campo). */
  amoblado?: boolean;
  // Administración de arriendo (property management)
  usaAdministrador?: boolean;
  comisionAdministrador?: number;
  // Override opt-in del CapEx de puesta a punto (CLP). Si viene, el motor lo usa
  // tal cual (origen='override') en lugar de la curva por antigüedad. Sin UI esta
  // sesión — el motor solo lo lee si el caller lo setea.
  costoPuestaAPuntoCLP?: number;
  // Versión de metodología del análisis — espejo de `analisis.methodology_version`
  // llevado DENTRO de input_data para que el motor lo lea sin plomería en los
  // callers de render. La estampa el borde (API routes) al CREAR, antes de correr
  // el motor y de persistir el body. Gatea el modelo de costos (mantención y
  // curva de CapEx): ≥ v3 ⇒ tablas nuevas; ausente / v1 / v2 ⇒ legacy, así que
  // ningún informe previo cambia en pantalla al recomputar. Ver modelo-costos.ts.
  methodologyVersion?: string;
  // Gate anti-drift del corretaje inicial (2% del precio, solo usados). Se setea
  // en el payload al CREAR (true iff tipoPropiedad==="usado"); persistido en
  // input_data. El motor lo lee una vez en calcMetrics → metrics.corretajeInicialCLP.
  // Ausente ⇒ false ⇒ comportamiento viejo (análisis previos recomputan idéntico).
  incluyeCorretajeInicial?: boolean;
  // Origen del pie 0 declarado en el wizard (fase 5b, "¿Por qué no pones pie?").
  // Solo tiene sentido con piePct === 0; el motor lo propaga a la razón de las
  // métricas sobre capital. Ausente ⇒ 'sin_pie' (no se preguntó): análisis
  // previos, editor inline del resumen y API directa recomputan idéntico.
  razonSinPie?: RazonSinCapital;
  // «OTRA FUENTE» CON CRÉDITO (27-sep-2026, entrega 2 del wizard). Cuando el pie lo cubre otra
  // fuente, para el banco ESO ES PIE: el wizard manda su monto en `piePct` y el hipotecario se
  // calcula sobre precio − monto. Si esa otra fuente es un crédito, su cuota mensual (CLP) se
  // suma a los egresos del mes: baja el flujo. Ausente ⇒ 0 ⇒ ningún análisis previo cambia.
  cuotaCreditoPie?: number;
  // De dónde sale el pie, informativo (no lo lee el motor): «otra_fuente» cuando el wizard lo
  // declaró así. Sirve para que el resumen y el informe lo digan.
  pieOrigen?: "otra_fuente";
  // El informe salió de un aviso de la guía de búsqueda («Analizar este», 30-sep-2026): el aviso, de
  // dónde salió la antigüedad (la ficha, 25 años supuestos o obra nueva) y el informe de origen. Lo
  // leen el bloque «Quiero verlo» y la nota de la antigüedad. No lo lee el motor.
  /** `desde` (14-oct-2026): de dónde se analizó el aviso —la selección semanal (o un aviso inmediato, la misma página) o
   *  la guía del pack—. El dashboard dice «Desde tu selección semanal» en vez de «SIN DIRECCIÓN». Sin él, filas anteriores. */
  origenAviso?: { avisoId: string; antiguedad: "ficha" | "supuesta" | "nuevo"; origenAnalysisId?: string; desde?: "semanal" | "guia" | "explorar";
    /** H (rediseño de Franco en el depto, 08-dic-2026): el informe se compró sin el enlace a la publicación (publicacion-portada.ts). */
    sinEnlace?: boolean;
    /** La tasa que eligió la persona (30-oct-2026) y la del motor en ese momento: la portada las dice. Sin ella, la de hoy. */
    tasaElegida?: number; tasaMercado?: number;
    /** EL PRECIO NEGOCIADO (02-nov-2026, «Analizar a UF 2.950» de Explorar): el informe se hizo a ese precio y lo dice la portada
     *  («Analizado a UF 2.950, un 4,2 % bajo el precio publicado»), con los dos precios. */
    precioNegociado?: { publicadoUF: number; negociadoUF: number; descuentoPct: number };
    /** LA EDAD DEL EDIFICIO (03-nov-2026): el año y de dónde salió —la ficha de este aviso u otro aviso del edificio—, que el
     *  informe dice; o, con 25 supuestos, por qué: la ficha leída no lo trae o no se pudo leer (guia/edad-edificio.ts). */
    edad?: { anio: number; fuente: "ficha" | "edificio" }; supuestaPor?: "no-dice" | "no-leida";
    /** LO MOSTRADO CONTRA HOY (23-nov-2026, guia/cobro-mostrado.ts): la persona vio otro veredicto, se le avisó antes de cobrar y
     *  siguió (`cambioAvisado`); o salió distinto sin aviso y el crédito volvió solo (`cobroDevuelto`, la portada lo dice). */
    cambioAvisado?: import("./guia/cobro-mostrado").MarcaCambio;
    cobroDevuelto?: import("./guia/cobro-mostrado").MarcaCambio & { grantId: string; at: string } };
}

// ─── Métricas sobre capital propio (pie cero · fase 1-2) ─────────────────────
//
// Con pie 0 (100% financiamiento, típico bono pie) las métricas que dividen por
// el capital propio pierden significado: no hay pie que rente ni payback que
// medir. Estado tipado "no aplica" EN VEZ de un número inventado (0%, Infinity,
// 999). Enforcement por construcción: el consumidor que asume number no compila.
//
// Criterio de activación (decisión cerrada): pieCLP === 0. Los gastos de cierre
// (y el amoblamiento/CapEx en STR) NO cuentan como capital propio para estas
// métricas aunque sí integren capitalInvertido.
//
// La razón es un enum extensible. Fase 5b la puebla desde el wizard ("¿Por qué
// no pones pie?"); antes solo existía el genérico.
//
// 'sin_pie' vs 'no_declarada' son estados de CONOCIMIENTO distintos y por eso
// conviven: el primero es "no se preguntó" (análisis previos a fase 5b, editor
// inline del resumen, API directa) y el segundo es "se preguntó y el usuario
// declinó". La prosa los trata IGUAL (Franco no afirma el origen en ninguno de
// los dos, ver ## 5.bis.a), así que separarlos no arriesga invención; lo que
// preserva es el dato de producto — cuántos declinan — que colapsarlos borraría.
export type RazonSinCapital =
  /** No se preguntó (compat: análisis previos, editor inline, API). */
  | "sin_pie"
  /** Bono pie de la inmobiliaria — origen conocido, activa la dureza de precio. */
  | "bono_pie"
  /** Lo cubre el usuario con ahorro/familia/otra propiedad. */
  | "otra_fuente"
  /** El usuario eligió no decirlo. */
  | "no_declarada";

export type MetricaSobreCapital =
  | { tipo: "valor"; valor: number }
  | { tipo: "no_aplica"; razon: RazonSinCapital };

export const metricaValor = (valor: number): MetricaSobreCapital => ({ tipo: "valor", valor });

export const metricaNoAplica = (razon: RazonSinCapital = "sin_pie"): MetricaSobreCapital => ({
  tipo: "no_aplica",
  razon,
});

// ─── TIR: "no aplica" y "no se pudo calcular" son estados DISTINTOS ──────────
//
// `no_aplica` es una decisión del análisis (pie 0 ⇒ no hay capital propio que
// rente). `no_calculable` es una propiedad del flujo: el VPN no cruza cero en
// [−99%, 1000%], así que no existe raíz que reportar. Colapsarlos mentiría en
// las dos direcciones, y colapsar cualquiera de los dos a un número es lo que
// producía el "100%" fantasma (ver src/lib/finance/irr.ts).
//
// El estado viaja TIPADO hasta el borde a propósito: `metricaODefault(tir, 0)`
// a mitad de camino volvería a inventar un número, solo que ahora sería 0 en
// vez de 100. Los consumidores leen con metricaValorONull y deciden explícitamente.
export type RazonTIRNoCalculable = "sin-bracket" | "flujos-invalidos";

export type MetricaTIR =
  | MetricaSobreCapital
  | { tipo: "no_calculable"; razon: RazonTIRNoCalculable };

export const metricaNoCalculable = (razon: RazonTIRNoCalculable): MetricaTIR => ({
  tipo: "no_calculable",
  razon,
});

/**
 * Discriminante del estado 'no_calculable'. Espejo de `esMetricaNoAplica`: el
 * render que quiera distinguir "no aplica" (pie 0) de "no hay TIR" (flujo sin
 * raíz) tiene los dos predicados; el que solo quiera saber "¿hay número?" usa
 * metricaValorONull, que devuelve null en ambos.
 */
export function esMetricaNoCalculable(
  m: MetricaTIRSimulador | number | null | undefined,
): m is { tipo: "no_calculable"; razon: RazonTIRNoCalculable } {
  return typeof m === "object" && m !== null && m.tipo === "no_calculable";
}

// ─── La tercera razón: el horizonte del simulador ────────────────────────────
//
// `no_aplica` (pie 0) y `no_calculable` (VPN sin raíz) son propiedades del
// ANÁLISIS, y por eso las emite el motor. Que el horizonte del slider termine
// antes de la escritura es una propiedad de LO QUE EL USUARIO ESTÁ MIRANDO: el
// mismo análisis tiene TIR a 10 años y no la tiene a 2. Por eso vive acá, en la
// unión que consume el simulador, y el motor nunca la emite.
//
// Existe porque `KPIResults.tir` aplanaba a `number | null` y tiraba la razón:
// al render le llegaban las tres ausencias indistinguibles y no podía hacer más
// que un "—" pelado. El aplanado era el que mentía, no el cálculo.
export type MetricaTIRSimulador =
  | MetricaTIR
  | { tipo: "no_aplica_horizonte"; aniosPreEntrega: number };

export const metricaNoAplicaHorizonte = (aniosPreEntrega: number): MetricaTIRSimulador => ({
  tipo: "no_aplica_horizonte",
  aniosPreEntrega,
});

/**
 * Discriminante del estado 'no_aplica_horizonte'. Tercer hermano de
 * `esMetricaNoAplica` y `esMetricaNoCalculable`: juntos cubren las tres razones
 * de ausencia, y `metricaValorONull` sigue devolviendo null en las tres para
 * quien solo necesite saber si hay número.
 */
export function esMetricaNoAplicaHorizonte(
  m: MetricaTIRSimulador | number | null | undefined,
): m is { tipo: "no_aplica_horizonte"; aniosPreEntrega: number } {
  return typeof m === "object" && m !== null && m.tipo === "no_aplica_horizonte";
}

/**
 * Lectura numérica tolerante a filas persistidas pre-migración: los results
 * jsonb guardados antes del tipo traen number crudo donde hoy va la unión.
 * Devuelve el número cuando existe (unión 'valor' o number legacy finito) y
 * null cuando la métrica no aplica o falta. Los gates del motor leen por acá
 * para que un brazo sobre capital se OMITA (ni true ni false) con 'no_aplica'.
 */
export function metricaValorONull(
  m: MetricaTIRSimulador | number | null | undefined,
): number | null {
  if (typeof m === "number") return Number.isFinite(m) ? m : null;
  if (m == null) return null;
  return m.tipo === "valor" ? m.valor : null;
}

/**
 * Discriminante runtime-seguro del estado 'no_aplica' (fase 3): distingue la
 * decisión tipada del motor de un dato simplemente ausente/corrupto (legacy
 * number NaN, undefined). Solo lo que ES no_aplica recibe el tratamiento D1.
 */
export function esMetricaNoAplica(
  m: MetricaTIRSimulador | number | null | undefined,
): m is { tipo: "no_aplica"; razon: RazonSinCapital } {
  return typeof m === "object" && m !== null && m.tipo === "no_aplica";
}

/**
 * Lectura numérica con fallback. Post-fase-3b su rol es doble: (a) plumbing
 * numérico donde el consumidor NO usa el valor con pie 0 (tirForPrice,
 * negociación — ver comentarios en sitio), y (b) adaptador temporal de los
 * prompts IA, marcados TODO(pie-cero-fase-4). El render ya trata 'no_aplica'
 * con el D1 del mockup 98e2319 (esMetricaNoAplica + no-aplica-copy.ts).
 */
export function metricaODefault(
  m: MetricaTIRSimulador | number | null | undefined,
  fallback: number = 0,
): number {
  const v = metricaValorONull(m);
  return v ?? fallback;
}

/**
 * Formato display mínimo (fases 3-4): formatea el valor con `fmt` o devuelve
 * "—" cuando la métrica no aplica. Cero rediseño visual: para análisis con pie
 * > 0 el output es byte-idéntico al previo.
 */
export function metricaDisplay(
  m: MetricaTIRSimulador | number | null | undefined,
  fmt: (n: number) => string,
): string {
  const v = metricaValorONull(m);
  return v === null ? "—" : fmt(v);
}

export interface MonthlyCashflow {
  mes: number;
  ingreso: number;
  dividendo: number;
  gastos: number;
  contribuciones: number;
  mantencion: number;
  vacancia: number;
  corretaje: number;
  administracion: number;
  egresoTotal: number;
  flujoNeto: number;
  acumulado: number;
}

export interface YearProjection {
  anio: number;
  arriendoMensual: number;
  flujoAnual: number;
  flujoAcumulado: number;
  valorPropiedad: number;
  saldoCredito: number;
  patrimonioNeto: number;
  /** Tu parte SI VENDES ESE AÑO: valor − sobreprecio de hoy − saldo − comisión sobre lo que paga el
   *  mercado. En el año de salida es EXACTAMENTE exitScenario.equityCLP: un solo patrimonio en el
   *  informe (22-sep-2026, espejo de STR). Opcional por filas persistidas anteriores; el motor lo
   *  emite siempre (runAnalysis, después del exit). */
  parteAlVender?: number;
  // ── Desglose anual (T1 del rediseño de la página, contrato CONGELADO 02-sep-2026) ──
  // Alimenta la tabla "Flujo por año" del modal de cálculo. Son los MISMOS términos
  // con los que el loop arma `flujoAnual`, solo que emitidos por separado; la
  // identidad `noiAnual − vacanciaRotacionAnual − dividendoAnual === flujoAnual` se
  // cumple exacta (la verifica scripts/eval/golden/simulacion-catch-test.ts).
  // OPCIONALES solo porque la demo de la landing (app/demo/page.tsx) trae una
  // serie escrita a mano y hay `results` legacy persistidos sin ellos; el motor los
  // emite SIEMPRE. El render que los necesite (modal de cálculo) se esconde si
  // faltan — nunca los inventa.
  /** Meses con arriendo en el año (0 en pre-entrega, 12 en régimen). */
  mesesOperativos?: number;
  arriendoAnual?: number;
  /** Gastos comunes en vacancia + contribuciones + mantención — lo que el motor resta para el NOI. */
  gastosOperativosAnual?: number;
  noiAnual?: number;
  /** Vacancia del arriendo + corretaje + recambio + administración — entran al flujo, no al NOI. */
  vacanciaRotacionAnual?: number;
  dividendoAnual?: number;
}

export interface ExitScenario {
  anios: number;
  /** Valor PROYECTADO al año de salida: precio × (1 + plusvalía)^años. */
  valorVenta: number;
  /** El sobreprecio de hoy, descontado PLANO al vender (variante B, 22-sep-2026); null sin
   *  mediana confiable o con precio en/bajo la mediana. Ver sobreprecio-venta.ts. */
  sobreprecioVenta: import("./sobreprecio-venta").SobreprecioVenta | null;
  /** Lo que el mercado paga: valorVenta − sobreprecio. Sobre esto van comisión y equity. */
  precioVentaEsperado: number;
  saldoCredito: number;
  comisionVenta: number;
  // Rename honesto (paridad STR · b931831): EQUITY = lo que te queda al vender
  // (valorVenta − saldoCrédito − comisión), NO "ganancia neta". Lectores de filas
  // persistidas pre-rename usan fallback `equityCLP ?? gananciaNeta`.
  equityCLP: number;
  flujoAcumulado: number;
  retornoTotal: number;
  // Sobre capital propio: 'no_aplica' cuando pieCLP === 0 (pie cero · fase 1-2).
  // Filas persistidas pre-migración traen number crudo → leer con metricaValorONull.
  multiplicadorCapital: MetricaSobreCapital;
  // MetricaTIR (no MetricaSobreCapital): suma el estado 'no_calculable' para el
  // flujo cuyo VPN no cruza cero. Filas persistidas traen number crudo o la unión
  // vieja — ambas siguen siendo legibles con metricaValorONull.
  tir: MetricaTIR;
  // Concepto "plata que realmente pusiste" a lo largo del plazo
  inversionInicial: number;              // pie + gastos cierre + CapEx puesta a punto + corretaje (usados, día 1)
  flujoMensualAcumuladoNegativo: number; // suma absoluta de años con flujo neto negativo
  totalAportado: number;                 // inversionInicial + flujoMensualAcumuladoNegativo
  gananciaSobreTotal: number;            // equityCLP - totalAportado
  porcentajeGananciaSobreTotal: number;  // (gananciaSobreTotal / totalAportado) * 100
}

export interface RefinanceScenario {
  /** Año del refinanciamiento: el MISMO de la salida (exitScenario.anios), desde el 22-sep-2026. */
  anios: number;
  /** Loan-to-value del crédito nuevo (REFI_LTV, refinanciamiento.ts). */
  ltv: number;
  nuevoAvaluo: number;
  nuevoCredito: number;
  capitalLiberado: number;
  nuevoDividendo: number;
  /** La cuota de hoy, para leer el salto sin recalcular. */
  dividendoActual: number;
  /** nuevoDividendo ÷ dividendoActual; null sin crédito actual. El capítulo avisa sobre REFI_AVISO_CUOTA_RATIO. */
  ratioCuota: number | null;
  nuevoFlujoNeto: number;
}

export interface SensitivityRow {
  variable: string;
  variacion: string;
  nuevoScore: number;
  nuevoFlujo: number;
  delta: number;
}

/**
 * Ganancia de plusvalía acumulada durante la espera de una entrega futura.
 *
 * Doctrina (supersede el "Modelo B3 liquidable" en lo que toca al VALOR):
 * el comprador fija el precio hoy y recibe el activo en `fechaEntrega`. El precio
 * pactado no se mueve — esa es su ventaja. El mercado sí se mueve: al escriturar
 * recibe un activo que vale `valorEntregaCLP`, no `precioCompraCLP`. La diferencia
 * es ganancia real, aunque no liquidable hasta la escritura.
 *
 * Todos los montos en CLP a la UF congelada del análisis.
 */
export interface PreEntregaGanancia {
  /** Meses entre la fecha de análisis (asOf) y la entrega. Siempre > 0. */
  mesesEspera: number;
  /** Años enteros que usa la proyección como reloj de plusvalía (ceil de meses/12). */
  aniosEspera: number;
  /** Precio pactado en la promesa — no se mueve durante la espera. */
  precioCompraCLP: number;
  /** Valor de mercado estimado al momento de escriturar. */
  valorEntregaCLP: number;
  /** valorEntregaCLP − precioCompraCLP. Positivo con plusvalía proyectada > 0. */
  gananciaCLP: number;
  /** Ganancia como % sobre el precio pactado. */
  gananciaPct: number;
  /** Tasa anual de plusvalía usada (decimal, ej. 0.03). */
  tasaAnual: number;
}

export interface AnalysisMetrics {
  rentabilidadBruta: number;
  rentabilidadNeta: number;
  /** «Cap rate neto» como se muestra: `rentabilidadNeta` cruda redondeada una vez a un decimal.
   *  Opcional por filas persistidas anteriores al 23-sep-2026 (ver `capRateNetoLtrPct`). */
  capRateNetoDisplayPct?: number;
  capRate: number;
  // Sobre capital propio: 'no_aplica' cuando pieCLP === 0 (pie cero · fase 1-2).
  // Filas persistidas pre-migración traen number crudo → leer con metricaValorONull.
  cashOnCash: MetricaSobreCapital;
  /** El denominador del cash on cash, con sus sumandos: pie + gastos de compra + puesta a punto
   *  (sin el corretaje de compra, que entra en la TIR y no acá). Lo lee la planilla «Cómo se
   *  calcula» para que la cuenta dé el resultado. Opcional por filas persistidas anteriores; el
   *  motor lo emite siempre (23-sep-2026). */
  capitalCashOnCash?: { totalCLP: number; pieCLP: number; gastosCompraCLP: number; capexCLP: number };
  precioM2: number;
  mesesPaybackPie: MetricaSobreCapital;
  dividendo: number;
  flujoNetoMensual: number;
  noi: number;
  pieCLP: number;
  precioCLP: number;
  ingresoMensual: number;
  /** Qué se lleva la plata que entra cada mes, ya repartido por el motor (ver
   *  `reparto-ingreso.ts`). Opcional: las filas persistidas antes del 16-sep-2026 no lo
   *  traen, y el render cae a no dibujar la línea — un dato que falta, no un interruptor. */
  repartoIngreso?: RepartoIngreso;
  egresosMensuales: number;
  // Snapshots año-1 expuestos por calcMetrics. Antes calcMetrics MUTABA input
  // con valores derivados cuando el usuario no declaraba; hoy esos valores
  // viven sólo en metrics y el input queda intacto (ver Sesión B1 +
  // audit/sesionA-diagnostico/diagnostico.md hallazgo colateral #5).
  // Si el usuario declaró el valor, manda lo declarado; si no, se infiere.
  provisionMantencionAjustada: number;
  contribuciones: number;     // trimestral (mismo formato que input.contribuciones)
  /** DFL2 vigente sobre una contribución estimada: cuánto sería sin el beneficio y los años que le
   *  quedan desde la recepción. La proyección cambia a la completa al vencer (29-sep-2026). */
  contribucionesDfl2?: { aniosRestantes: number; trimestralSinDfl2: number } | null;
  gastos: number;             // mensual (mismo formato que input.gastos / GGCC)
  // Plusvalía inmediata
  valorMercadoFrancoUF?: number;       // vm resuelto (= precio cuando no hay valor de mercado con procedencia)
  /** Procedencia del valor de mercado que el motor aceptó; null = trabajó sin valor de mercado. */
  valorMercadoRef?: ValorMercadoRef | null;
  /** Universo de mercado del depto CON procedencia: `declarado` (esNuevo del wizard),
   *  `inferidoDeSnapshot` (filas sin esNuevo: el universo de la mediana que se consultó al
   *  crear) o `default` (sin esNuevo y sin snapshot ⇒ usado). El gate de sobreprecio
   *  comunal y el valor de mercado exigen su mismo universo. */
  universoDepto?: UniversoDepto;
  valorMercadoUsuarioUF?: number;      // referencial (estimación usuario)
  plusvaliaInmediataFranco?: number;    // CLP vs datos reales
  plusvaliaInmediataFrancoPct?: number;
  plusvaliaInmediataUsuario?: number;   // CLP vs estimación usuario
  plusvaliaInmediataUsuarioPct?: number;
  // Plusvalía ganada ANTES de escriturar (solo entrega futura / venta en blanco).
  // El precio de compra queda FIJO en lo pactado; el valor de mercado se aprecia
  // durante la espera a la tasa de plusvalía del análisis. La diferencia es
  // ganancia del comprador por haber comprado anticipado, y se realiza recién al
  // escriturar. Ausente (undefined) cuando no hay pre-entrega — NO cero, para que
  // el consumidor distinga "no aplica" de "aplica y da 0".
  // NO alimenta score ni gates: es un valor citable para la narrativa.
  preEntrega?: PreEntregaGanancia;
  // El pie en cuotas (02-oct-2026): ausente al contado. `mesesConDividendo` = cuotas que se pagan junto al
  // dividendo (después de la entrega). Lo emite runAnalysis (necesita `asOf`).
  pieEnCuotas?: { cuotas: number; montoCuotaCLP: number; mesesConDividendo: number; mesesAntesEntrega?: number; flujoDespuesCLP?: number };
  // Precios de equilibrio
  precioFlujoNeutroCLP?: number;
  precioFlujoNeutroUF?: number;
  descuentoParaNeutro?: number;     // %
  // Subsidio a la tasa (Ley 21.748)
  subsidioTasa?: {
    califica: boolean;        // nuevo en primera venta && precio <= TECHO_UF_SUBSIDIO
    tasaConSubsidio: number;  // tasa mercado − REBAJA_SUBSIDIO (piso: el banco puede dar más)
    aplicado: boolean;        // si la tasa ingresada <= tasaConSubsidio + 0.2
  };
  // CapEx de puesta a punto (usados) — ya incorporado a capitalInvertido.
  // Opcional para back-compat con metrics construidos fuera de calcMetrics
  // (enrich-legacy, mocks). Consumidores leen con `?? 0`.
  capexPuestaAPuntoCLP?: number;
  // Corretaje inicial del comprador (2% del precio) — SOLO usados y SOLO
  // análisis creados con el flag input.incluyeCorretajeInicial (gate anti-drift).
  // Arch A: entra a inversionInicial del exit (TIR/retorno/día-1/patrimonio),
  // NO a capitalInvertido (cashOnCash/gates/veredicto/score quedan intactos).
  // Ausente/0 en análisis viejos → recomputan byte-idéntico. Consumidores `?? 0`.
  corretajeInicialCLP?: number;
  // Gastos de compra del día 1 = gastos de cierre (notaría, CBR, timbres,
  // tasación) + corretaje inicial del comprador. Campo ADITIVO de display: el
  // render descompone la plata del día 1 (pie + gastos de compra + puesta a
  // punto === exit.inversionInicial) sin recomputar el 2% por su cuenta. Se
  // calcula en calcMetrics con los mismos sumandos que calcInversionInicialCLP.
  // Ausente en filas previas → el render cae a inversionInicial − pie − capex.
  gastosCompraCLP?: number;
  // Proto-hallazgo tipado emitido por el motor (null si Nuevo / CapEx 0).
  hallazgoPuestaAPunto?: HallazgoPuestaAPunto | null;
  // Proto-hallazgo de cap rate (LTR). null si el cap rate no es computable
  // (precio o arriendo ≤ 0). Carrier interno; se empuja a results.hallazgos.
  hallazgoCapRate?: HallazgoCapRate | null;
  // Proto-hallazgo de flujo mensual (LTR). null si no hay dividendo computable
  // (>0). Carrier interno; se empuja a results.hallazgos.
  hallazgoFlujoMensual?: HallazgoFlujoMensual | null;
  // Proto-hallazgo de plusvalía (LTR). Reusa la tasa histórica per-comuna que usa
  // el scoring (:823-824); cae al promedio Gran Santiago sin dato propio. null
  // solo si la tasa no es finita. Carrier interno; se empuja a results.hallazgos.
  hallazgoPlusvalia?: HallazgoPlusvalia | null;
  // Comparación UF/m² del sujeto (SIN estacionamiento) vs mediana comunal de
  // VENTA. Fuente ÚNICA de la cifra UF/m² del sujeto para narración/anomalías/
  // hero; se computa una vez vía buildPrecioVsComuna. desviacionPct null si no
  // hay mediana confiable. (FASE A: solo el cómputo; FASE B construye el hallazgo.)
  precioVsComuna?: PrecioVsComuna | null;
  // Proto-hallazgo de sobreprecio (LTR). Lo construye buildHallazgoSobreprecio
  // sobre precioVsComuna; null si la mediana comunal no es confiable (sin dato de
  // zona, o recompute sin mediana inyectada). Carrier interno; se empuja a
  // results.hallazgos cuando la mediana está disponible (sobreprecio-sync).
  hallazgoSobreprecio?: HallazgoSobreprecio | null;
}

// Comparación determinística de precio/m² del sujeto vs mediana comunal de VENTA
// (UF/m²). NO es un hallazgo (FASE A): la empaqueta el builder puro
// buildPrecioVsComuna (precio-vs-comuna.ts). FASE B construirá el hallazgo encima.
/** Universo de una muestra de venta: "mixto" = radio consultado sin condición. */
export type UniversoVenta = "nuevo" | "usado" | "mixto";
/** Universo del depto con procedencia (ver valor-mercado.ts · resolverUniversoDepto). */
export interface UniversoDepto {
  valor: "nuevo" | "usado";
  origen: "declarado" | "inferidoDeSnapshot" | "default";
}
/** Procedencia del valor estimado de mercado del wizard. */
export interface ValorMercadoRef {
  valorUF: number;
  /** "radio" = comparables publicados dentro de radioMetros · "comuna" = mediana comunal. */
  nivel: "radio" | "comuna";
  universo: UniversoVenta;
  n: number;
  radioMetros?: number | null;
}

/**
 * Dónde cae el sujeto dentro de la distribución de la muestra comunal, por cuartiles.
 * Es lo que vuelve comparable un «+14%» entre comunas: en una cae dentro de la mitad
 * central del mercado y en otra en el cuarto superior. Solo existe con p25 y p75
 * persistidos (snapshots desde el 21-sep-2026 o mediana resuelta viva).
 */
export type PosicionEnComuna = "bajo_p25" | "p25_mediana" | "mediana_p75" | "sobre_p75";

export interface PrecioVsComuna {
  /** Precio depto / superficie, SIN estacionamiento (base comparable a la mediana comunal). NO es metrics.precioM2. */
  sujetoUfM2: number;
  /** Mediana de venta UF/m² de la comuna, ya resuelta por el caller. null si no hay dato confiable. */
  medianaComunaUfM2: number | null;
  /** (sujeto − mediana) / mediana × 100, entero. null si !confiable. */
  desviacionPct: number | null;
  /** sujeto − mediana, en UF/m² a 1 decimal. null si !confiable. */
  sobreprecioUfM2: number | null;
  /** true cuando hay mediana comunal de venta confiable (>0). */
  confiable: boolean;
  /** N de ventas válidas usadas para la mediana (0 si no hay). */
  n: number;
  /** Universo de la muestra: la mediana sale SOLO de publicaciones de ese tipo.
   *  OPCIONAL — ausente en análisis con snapshot anterior al fix de segmentación,
   *  cuya mediana es de universo mixto y por eso no se rotula. */
  universo?: CondicionMercado;
  /** La mediana usó precios estimados de obra nueva (02-oct-2026): «referencia estimada». */
  estimada?: boolean;
  /** Cuartiles UF/m² de la MISMA muestra que la mediana. null cuando no son confiables;
   *  ausentes cuando el snapshot es anterior al campo. Ver `PosicionEnComuna`. */
  p25UfM2?: number | null;
  p75UfM2?: number | null;
  /** Posición del sujeto por cuartiles. null si faltan los cuartiles o no son
   *  coherentes (p25 ≤ mediana ≤ p75). */
  posicion?: PosicionEnComuna | null;
}

// Proto-hallazgo tipado — CapEx de puesta a punto para usados. NO es un type
// global `Hallazgo<T>`: es la primera (y única) instancia bien formada de la
// futura capa de hallazgos. Sin emisor-ordenado ni rendering acá: el motor lo
// siembra y la IA lo narra aguas abajo. Ver skill analysis-voice-franco.
export interface HallazgoPuestaAPunto {
  id: "capex_puesta_a_punto";
  tipo: "capex_habilitacion";
  valor: {
    montoCLP: number;
    montoUF: number;
    ufM2: number;
    antiguedadAnios: number;
    superficieUtilM2: number;
    modalidad: "ltr" | "str" | "ambas";
    origen: "derivado" | "override";
    // Fracción de la inversión inicial que se va a CapEx (0..1). Cantidad DISPLAY
    // ("X% de tu plata día 1", card/drawer). Antes vivía en `decisividad`; con la
    // calibración E2 esa pasó a ser "Δdecisión", así que la fracción vive acá.
    fraccionInversion: number;
    /** Fase 5b · D4: pie 0 ⇒ la fracción no se muestra (base desplomada). */
    sinCapitalPropio?: boolean;
    // Rango de la puesta a punto (modelo de costos v3). DISPLAY: los extremos no
    // entran a ninguna suma; `montoUF`/`montoCLP` (el punto) siguen siendo lo que
    // corre el caso. En UF van redondeados a múltiplos de 5 (también el punto).
    // Con override del usuario o curva legacy colapsan al punto (min = max).
    // OPCIONALES: filas persistidas antes de este cambio no los traen.
    montoMinUF?: number;
    montoMaxUF?: number;
    montoMinCLP?: number;
    montoMaxCLP?: number;
    ufM2Min?: number;
    ufM2Max?: number;
  };
  // Nunca 'favorable': una puesta a punto siempre resta de tu plata día 1.
  direccion: "adverso" | "neutral";
  decisividad: number; // 0..1 — Δdecisión calibrada (calcDecisividades, E2)
  // Magnitud continua pre-floor (|Δscore|/25, 0..1) — SOLO para desempatar el sort
  // de la pirámide/hero entre factores con la misma decisividad (E4). NO es el peso.
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN
  // número (el número vive en el KPI de la fila). fraseCanonica es la línea larga
  // (2 oraciones) que narra la pirámide; titular es el resumen de una línea. Ambos
  // los emite el motor por rama, direction-aware. Ver *-hallazgo.ts.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — CAP rate (rentabilidad operativa) para LTR. Misma
// forma que HallazgoPuestaAPunto: el motor envuelve el número que YA calcula
// (analysis.ts:250) sin recalcularlo, lo compara contra una referencia de
// mercado (getCapRefComuna) y emite decisividad + dirección determinísticas.
// La IA lo narra aguas abajo. Ver cap-rate-hallazgo.ts.
export interface HallazgoCapRate {
  id: "cap_rate";
  tipo: "rentabilidad_operativa";
  valor: {
    capRatePct: number;   // cap rate NETO del sujeto (`rentabilidadNeta`): la cifra del hero
    /** Lo que se compara: el BRUTO del sujeto, siempre (23-sep-2026). */
    sujetoPct: number;
    capRefPct: number;    // referencia BRUTA contra la que se compara
    base: "bruta";
    /** Peldaño de la cascada que produjo la referencia (capref-comuna.ts). Declarado. */
    nivel: "celda" | "comuna" | "bdo" | "nacional";
    gapPts: number;       // sujetoPct − capRefPct, en puntos (signed)
    banda: number;        // banda de saturación de la decisividad, en puntos
    fuente: string;       // procedencia de la referencia (auditoría de la brecha)
    scope: "nacional" | "comuna";
    modalidad: "ltr" | "str" | "ambas";
    /** Cruce citable: el neto que BDO publica para la comuna (null si no la cubre). */
    bdoNeto: number | null;
    nArriendo: number;
    nVenta: number;
    /** Obra nueva comparada con arriendos de usado (no hay avisos de arriendo nuevo). */
    arriendoProxyUsado: boolean;
    /** Rótulo corto de la celda («Ñuñoa · usado · 2D · 45–68 m²»). */
    celda: string;
    /** Comuna canónica de la referencia, dormitorios de la celda y ventana: lo que la fuente
     *  del capítulo dice en una línea (capref-copy.ts). */
    comuna: string;
    celdaDormitorios: number | null;
    ventanaDias: number | null;
  };
  // favorable si capRate ≥ referencia; adverso si <. "neutral" cuando |gap| < 0,2
  // (paquete A, familia 6 del censo): "rinde en línea con el mercado" no es ni
  // ventaja ni advertencia — la etiqueta ya no desdice a la frase.
  direccion: "favorable" | "adverso" | "neutral";
  decisividad: number; // 0..1 — Δdecisión calibrada (calcDecisividades, E2)
  // Magnitud continua pre-floor (|Δscore|/25) — SOLO desempate secundario del sort (E4).
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN
  // número (el número vive en el KPI de la fila). fraseCanonica es la línea larga
  // (2 oraciones) que narra la pirámide; titular es el resumen de una línea. Ambos
  // los emite el motor por rama, direction-aware. Ver *-hallazgo.ts.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — flujo mensual (aporte de bolsillo) para LTR. Misma
// forma que los anteriores: el motor envuelve el aporte que YA calcula
// (analysis.ts:242) sin recalcularlo. A diferencia de cap_rate NO hay referencia
// externa — el número sale de inputs del usuario vía motor (confianza "alta").
// La decisividad es |aporte| / dividendo saturado a 1 (espejo del Gate 1 del
// veredicto, :1225). La IA lo narra aguas abajo. Ver flujo-mensual-hallazgo.ts.
export interface HallazgoFlujoMensual {
  id: "flujo_mensual";
  tipo: "aporte_mensual";
  valor: {
    flujoNetoMensualCLP: number;   // aporte mensual neto, CLP signed — reusado de :242
    dividendoMensualCLP: number;   // divisor de la decisividad (:224)
    ratioSobreDividendo: number;   // |aporte| / dividendo, pre-saturación (≥0)
    modalidad: "ltr" | "str" | "ambas";
    // Rama del cierre de la frase "acotada" (paquete A, familia 1 del censo): el consuelo
    // ("la plusvalía puede compensarlo") solo se emite cuando es verdad. "plusvalia" =
    // veredicto no-BUSCAR y plusvalía histórica ≥ umbral real; "estable" = plusvalía débil o
    // negativa (el cierre no la invoca); "ninguno" = veredicto BUSCAR OTRA (sin consuelo).
    // Persistido para que el render de la card reproduzca la MISMA rama (bit-consistencia).
    // Ausente (filas legacy) ⇒ el render cae a "plusvalia" (texto pre-fix, byte-idéntico).
    consuelo?: "plusvalia" | "estable" | "ninguno";
    // Horizonte de la rama FAVORABLE (rama flujo-copy-preentrega): pre-entrega + primer
    // tramo de años operativos con flujo anual negativo. Se persiste para que la card
    // reproduzca la MISMA variante de frase. Ausente (legacy / caso base) ⇒ frase fuerte.
    horizonte?: { aniosPre: number; negDesde: number | null; negHasta: number | null };
  };
  // favorable si el aporte ≥ 0 (el arriendo cubre todo); adverso si < 0 (pones
  // plata de tu bolsillo). El signo NO determina decisividad — la magnitud sí.
  direccion: "favorable" | "adverso";
  decisividad: number; // 0..1 — Δdecisión calibrada (calcDecisividades, E2)
  // Magnitud continua pre-floor (|Δscore|/25) — SOLO desempate secundario del sort (E4).
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN
  // número (el número vive en el KPI de la fila). fraseCanonica es la línea larga
  // (2 oraciones) que narra la pirámide; titular es el resumen de una línea. Ambos
  // los emite el motor por rama, direction-aware. Ver *-hallazgo.ts.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — SOBREPRECIO vs comuna (precio/m² del sujeto vs mediana
// comunal de venta). Su desviación depende de la mediana comunal, que se resuelve
// ASYNC (getComunaMedianaVentaUF). El motor lo siembra sync en results.hallazgos
// cuando recibe la mediana INYECTADA (prefetchMedianaComunaVenta en creación,
// recalculate y el recompute del render — sobreprecio-sync); si la mediana no está
// disponible, queda null y no se siembra. Sigue construyéndose también en
// AI-GENERATION y persistiéndose en ai_analysis (AIAnalysisV2.hallazgoSobreprecio)
// por ahora — la limpieza del path viejo es un paso aparte. Reusa
// metrics.precioVsComuna (FASE A, buildPrecioVsComuna) — no recalcula nada.
// Ver sobreprecio-hallazgo.ts.
export interface HallazgoSobreprecio {
  id: "sobreprecio";
  tipo: "precio_vs_comuna";
  valor: {
    sujetoUfM2: number;          // precio/superficie SIN estac — reusado de precioVsComuna
    medianaComunaUfM2: number;   // mediana comunal de venta UF/m² (ya resuelta async)
    desviacionPct: number;       // (sujeto − mediana)/mediana × 100, entero — FUENTE ÚNICA
    sobreprecioUfM2: number;     // sujeto − mediana, en UF/m² a 1 decimal
    banda: number;               // banda de saturación de la decisividad, en %
    n: number;                   // N de ventas usadas para la mediana
    comuna: string;              // nombre de la comuna de la mediana — nombra el nivel en el ksub (R2). "" si no disponible
    // Universo de la muestra. Ausente ⇒ mediana de universo mixto (snapshot
    // pre-segmentación): la frase NO declara universo. Ver sobreprecio-hallazgo.ts.
    universo?: CondicionMercado;
    // La mediana usó precios estimados de obra nueva (02-oct-2026): «referencia estimada».
    estimada?: boolean;
    // Cuartiles de la misma muestra y posición del sujeto entre ellos (21-sep-2026).
    // Copiados tal cual de precioVsComuna: el hallazgo no recalcula nada. Ausentes en
    // filas cuyo snapshot es anterior al campo.
    p25UfM2?: number | null;
    p75UfM2?: number | null;
    posicion?: PosicionEnComuna | null;
  };
  // DIRECCIÓN INVERTIDA respecto a cap_rate/flujo: BAJO la mediana = favorable
  // (entras barato); SOBRE la mediana = adverso (pagas caro). Más caro = peor.
  // "neutral" cuando |desv| ≤ 2 (paquete A, familia 6 del censo): "pagas lo justo"
  // no es ni ventaja ni advertencia — la etiqueta ya no desdice a la frase.
  direccion: "favorable" | "adverso" | "neutral";
  decisividad: number; // 0..1 — Δdecisión calibrada (calcDecisividades, E2)
  // Magnitud continua pre-floor (|Δscore|/25) — SOLO desempate secundario del sort (E4).
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN
  // número (el número vive en el KPI de la fila). fraseCanonica es la línea larga
  // (2 oraciones) que narra la pirámide; titular es el resumen de una línea. Ambos
  // los emite el motor por rama, direction-aware. Ver *-hallazgo.ts.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — PLUSVALÍA (apreciación histórica de la comuna) para
// LTR. Misma forma que HallazgoCapRate: el motor envuelve la tasa histórica
// anualizada que YA usa el scoring (analysis.ts:823-824) sin recalcularla, la
// compara contra un UMBRAL ABSOLUTO de apreciación real (getPlusvaliaRef) y emite
// decisividad + dirección determinísticas. Es el CONTRAPESO de la tesis: rara vez
// tumba/salva sola, aporta al patrimonio. HISTÓRICA (2014-2024), NO garantía
// futura — por eso la confianza nunca es "alta". La IA lo narra aguas abajo.
// Ver plusvalia-hallazgo.ts.
/**
 * Cobertura de plusvalía de la comuna (F2). Tres estados, deliberadamente
 * distintos de `tieneData` (bool) al que acompañan sin reemplazar:
 *  · trayectoria_propia — la comuna tiene su propia historia de precios.
 *  · solo_nivel — hay precio actual pero NINGUNA trayectoria propia; el % que
 *    se muestra es referencia regional y NO se le puede atribuir a la comuna.
 *  · fallback_gs — ni trayectoria ni nivel propios: promedio Gran Santiago.
 */
export type CoberturaHallazgo = "trayectoria_propia" | "solo_nivel" | "fallback_gs";

export interface HallazgoPlusvalia {
  id: "plusvalia";
  tipo: "apreciacion_historica";
  valor: {
    anualizadaPct: number;  // tasa histórica anual de la comuna, % — reusada de :823-824
    refPct: number;         // umbral de apreciación real contra el que se compara
    gapPts: number;         // anualizadaPct − refPct, en puntos (signed)
    banda: number;          // banda de saturación de la decisividad, en puntos
    fuente: string;         // procedencia del umbral (auditoría de la brecha)
    scope: "absoluta" | "comuna";
    tieneData: boolean;     // true si la comuna tiene dato propio; false ⇒ default
    // ── F2: cobertura y nivel ───────────────────────────────────────────────
    // Campos NUEVOS junto a `tieneData`, que se mantiene y sigue siendo la
    // señal derivable de siempre: hay filas jsonb persistidas que solo traen el
    // bool, así que todo consumidor tolera `undefined` acá.
    // La cobertura distingue lo que el bool no podía: tener NIVEL fresco no es
    // tener TRAYECTORIA. Son dos mediciones distintas y la prosa no las mezcla.
    cobertura?: CoberturaHallazgo;
    // Nivel de precio actual de la comuna (UF/m² de deptos nuevos) y su período,
    // SEPARADOS de la trayectoria a propósito (guarda anti-mezcla del audit).
    nivelUfM2?: number;
    nivelPeriodo?: string;
    /** La serie histórica de la comuna que dibuja el capítulo «Plusvalía» (22-sep-2026): GfK
     *  2015→último año con dato más el cierre estimado del año siguiente como un punto más;
     *  Arenas & Cayo, los dos extremos; sin serie propia, el promedio Gran Santiago. Hasta hoy
     *  solo la leía /comunas. Opcional por filas persistidas anteriores; el builder la emite
     *  siempre (resolveSeriePlusvalia). */
    serie?: { anio: number; valor: number }[];
    /** Qué mide `serie[].valor`: UF/m² (GfK, Gran Santiago) o UF del depto entero (A&C). */
    serieUnidad?: "uf_m2" | "uf_depto";
    modalidad: "ltr" | "str" | "ambas";
  };
  // favorable si la comuna apreció ≥ umbral real (ganó valor real); adverso si <
  // (perdió valor real aunque el nominal suba). La frase puede decir "en línea"
  // cuando |gap| es mínimo; la señal-máquina es binaria.
  direccion: "favorable" | "adverso";
  decisividad: number; // 0..1 — Δdecisión calibrada (calcDecisividades, E2)
  // Magnitud continua pre-floor (|Δscore|/25) — SOLO desempate secundario del sort (E4).
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN
  // número (el número vive en el KPI de la fila). fraseCanonica es la línea larga
  // (2 oraciones) que narra la pirámide; titular es el resumen de una línea. Ambos
  // los emite el motor por rama, direction-aware. Ver *-hallazgo.ts.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — ESTRUCTURA de financiamiento (pie + tasa) para LTR. 6º y
// último hallazgo, y el PRIMERO categórico: el motor envuelve el `overall` que YA
// emite classifyFinancingHealth (financing-health.ts:133) sin recalcular nada. A
// diferencia de cap_rate/plusvalia la decisividad NO es un gap continuo saturado —
// es un mapa por NIVEL (4 escalones), porque el overall es el PEOR de dos
// clasificaciones discretas (pie vs tasa), no una brecha. El `driver` (cuál
// dimensión define el overall) se deriva comparando LEVEL_RANK de cada nivel.
// Motor-seeded (sync, sin async) → va en results.hallazgos como cap_rate/plusvalia,
// NO en ai_analysis. La IA lo narra aguas abajo. Ver estructura-financiamiento-hallazgo.ts.
export interface HallazgoEstructuraFinanciamiento {
  id: "estructura_financiamiento";
  tipo: "salud_financiamiento";
  valor: {
    overall: FinancingHealthLevel;     // peor de pie+tasa — reusado de financingHealth.overall
    driver: "pie" | "tasa" | "ambos";  // dimensión que define el overall (derivada de LEVEL_RANK)
    pieLevel: FinancingHealthLevel;
    piePct: number;                    // pie.actual_pct (umbral fijo 25% óptimo)
    tasaLevel: FinancingHealthLevel;
    tasaPct: number;                   // tasa.actual_pct
    tasaMarketPct: number;             // tasa.market_avg_pct (MARKET_AVG_TASA_UF — referencia, no live)
    spreadBps: number;                 // tasa.spread_bps (signed, vs mercado de referencia)
    modalidad: "ltr" | "str" | "ambas";
  };
  // favorable si overall es optimo|aceptable; adverso si mejorable|problematico.
  // El corte cae entre aceptable y mejorable (donde el financiamiento pasa de
  // "bien" a "con problema"). NO hay 'neutral': la clasificación es binaria.
  direccion: "favorable" | "adverso";
  decisividad: number; // 0..1 — Δdecisión calibrada (calcDecisividades, E2)
  // Magnitud continua pre-floor (|Δscore|/25) — SOLO desempate secundario del sort (E4).
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN
  // número (el número vive en el KPI de la fila). fraseCanonica es la línea larga
  // (2 oraciones) que narra la pirámide; titular es el resumen de una línea. Ambos
  // los emite el motor por rama, direction-aware. Ver *-hallazgo.ts.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — TIR (retorno total del deal) para LTR. 7º hallazgo y el
// primero SOLO-LECTURA: NO compite en el ranking de decisividad (decisividad 0 fija)
// porque la TIR es el integrador de precio+arriendo+tasa+pie+plazo+venta y no tiene
// un driver único que calcDecisividades pueda neutralizar sin doble conteo. El motor
// envuelve exitScenario.tir (10 años, precio pedido — la misma que cita la prosa y
// tabula el drawer negociación) sin recalcularla, y la compara contra el UMBRAL de 6%
// que el motor YA usa (precio límite, bisección) y la UI ya narra ("mínimo que un deal
// apalancado debe rendir"). magnitudContinua = |tir−6|/banda ordena entre pares de
// igual decisividad (E4). Anti-colisión (A4): ancla al umbral, NUNCA compara pelado
// con depósito/fondo — esa comparación rica vive en "Vs. otro instrumento" de
// largoPlazo. Motor-seeded en runAnalysis (necesita exitScenario, post-calcMetrics) →
// va en results.hallazgos como estructura. La IA lo narra aguas abajo. Ver tir-hallazgo.ts.
export interface HallazgoTIR {
  id: "tir";
  tipo: "retorno_total";
  valor: {
    tirPct: number;      // exitScenario.tir — retorno anual del deal a 10 años, %
    umbralPct: number;   // umbral fijo 6% (mínimo que un deal apalancado debe rendir)
    gapPts: number;      // tirPct − umbralPct, en puntos (signed)
    banda: number;       // banda de normalización de magnitudContinua, en puntos
    modalidad: "ltr" | "str" | "ambas";
  };
  // favorable si tir ≥ 6%; adverso si < 6%. La frase puede decir "justo en el filo"
  // cuando |gap| < 0,3; la señal-máquina es binaria (favorable si tir ≥ 6).
  direccion: "favorable" | "adverso";
  // SOLO-LECTURA: 0 fija — la TIR NO pasa por calcDecisividades (integrador sin driver
  // único). El kicker honesto de la corona garantiza que si el orden Filosofía 1 la
  // corona, lleva "OJO ANTES DE FIRMAR", nunca "LO MÁS DECISIVO".
  decisividad: number;
  // |tir−6|/banda saturado a 1 — desempate secundario del sort entre pares de igual
  // decisividad (E4). Único orden que la TIR aporta al ranking.
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN
  // número. fraseCanonica es la línea larga (2 oraciones) que narra la pirámide.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — SENSIBILIDAD (robustez del veredicto) para LTR. 8º hallazgo y
// el segundo SOLO-LECTURA (tras TIR): NO compite en el ranking de decisividad (decisividad
// 0 fija) porque la robustez es un meta-dato del conjunto (integra precio+arriendo+tasa+
// pie+venta vía el veredicto mismo) sin un driver único que calcDecisividades pueda
// neutralizar. El motor estresa el arriendo declarado hacia abajo por bisección [−50%,0] a
// 0,5 punto y reporta `marginPct` = la caída máxima que el veredicto aguanta antes de
// cambiar. Cortes 7/15: < 7% frágil (adverso) · [7,15) borde · ≥ 15% firme (ambos
// favorables). Tres casos especiales: BUSCAR OTRA base y arriendo no computable ⇒ hallazgo
// ausente (null); "firme" (no cambia ni a −50%) ⇒ marginPct 50, dirección favorable.
// magnitudContinua = |margin−corteAdverso|/banda ordena entre pares de igual decisividad
// (E4). Motor-seeded en runAnalysis (necesita el veredicto base + closure veredicto-only,
// post-deriveVeredicto) → va en results.hallazgos como estructura. La IA lo narra aguas
// abajo. Ver sensibilidad-hallazgo.ts.
export interface HallazgoSensibilidad {
  id: "sensibilidad";
  tipo: "robustez_veredicto";
  valor: {
    marginPct: number;                // caída de arriendo (%) que el veredicto aguanta antes de cambiar
    firme: boolean;                   // true si no cambia ni a −50% (aguanta ≥50%)
    veredictoBase: Veredicto;         // veredicto al arriendo declarado
    veredictoNuevo: Veredicto | null; // veredicto al cruzar el margen; null si firme
    corteAdverso: number;             // 7 — bajo este margen la dirección es adversa
    corteFavorable: number;           // 15 — sobre este margen el veredicto es firme
    banda: number;                    // 25 — normalización de magnitudContinua
    modalidad: "ltr" | "str" | "ambas";
    /** EL OTRO MARGEN DE COMPRAR (12-sep-2026): el último precio, en UF, al que el
     *  veredicto sigue siendo COMPRAR, biseccionado hacia arriba hasta ×2 con la misma
     *  ruta de veredicto que la distancia. `null` = aguanta más de ×2, o base distinta de
     *  COMPRAR. AUSENTE = fila persistida antes de este campo, NO CALCULADO. STR lo lee de
     *  `fronteraPrecio.caeA` de su simulación, que ya existía. */
    precioMaximoComprarUF?: number | null;
    /** A QUÉ VEREDICTO CAE SI PAGAS MÁS QUE ESE MÁXIMO (15-sep-2026). Lo calculaba la
     *  misma bisección y lo botaba adentro del predicado: ahora se retiene el último
     *  veredicto que ya perdió COMPRAR, que por el invariante de `biseccionFactor` es el
     *  del factor publicado. Cero sondas nuevas. `null` = sin frontera dentro del ×2, o
     *  base distinta de COMPRAR. AUSENTE = fila persistida antes de este campo. */
    veredictoSobrePrecioMaximo?: Veredicto | null;
  };
  // favorable salvo la banda frágil (margin < corteAdverso), que es adversa. La señal-
  // máquina es binaria; la frase distingue frágil / borde / firme.
  direccion: "favorable" | "adverso";
  // SOLO-LECTURA: 0 fija — la robustez NO pasa por calcDecisividades (meta-dato sin driver
  // único). El kicker honesto de la corona garantiza que si el orden Filosofía 1 la corona,
  // lleva "OJO ANTES DE FIRMAR", nunca "LO MÁS DECISIVO".
  decisividad: number;
  // |margin−corteAdverso|/banda saturado a 1 — desempate secundario del sort entre pares de
  // igual decisividad (E4). Único orden que la sensibilidad aporta al ranking.
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN número.
  // fraseCanonica es la línea larga (2 oraciones) que narra la pirámide.
  titular: string;
  fraseCanonica: string;
}

// Proto-hallazgo tipado — PATRIMONIO (a 10 años) para LTR. 9º hallazgo y el tercero
// SOLO-LECTURA (tras TIR y sensibilidad): NO compite en el ranking de decisividad
// (decisividad 0 fija) porque el patrimonio es el resultado-stock integrador (plusvalía +
// amortización + flujo aportado + venta) sin un driver único que calcDecisividades pueda
// neutralizar. Envuelve exitScenario.equityCLP (= valorVenta − saldoCrédito − comisión,
// lo que el drawer largoPlazo narra como "recibes al vender" y el waterfall totaliza) y
// exitScenario.totalAportado (lo que pusiste: pie + cierre + corretaje + aportes mensuales
// negativos), SIN recomputar — misma fuente que el drawer (D1). El multiplicador
// (equityCLP/totalAportado = 1 + porcentajeGananciaSobreTotal/100) da la dirección:
// < 1 adverso inapelable (terminas con menos de lo que pusiste), [1,2) borde, ≥ 2 favorable.
// Anti-colisión (D5): NO ancla a instrumentos (esa comparación es del drawer y la dirección
// del TIR) ni recita la ganancia-neta verbatim del veredicto del drawer — dice magnitud +
// multiplicador, el drawer explica de dónde sale. Guard null si totalAportado ≤ 0 o
// equityCLP no finita (pirámide N−1 — típico de filas legacy sin el campo). Motor-seeded
// en runAnalysis (post-exitScenario). Ver patrimonio-hallazgo.ts.
export interface HallazgoPatrimonio {
  id: "patrimonio";
  tipo: "patrimonio_neto";
  valor: {
    patrimonioCLP: number;    // exitScenario.equityCLP — lo que te queda al vender a 10 años
    aportadoCLP: number;      // exitScenario.totalAportado — todo lo que pusiste (día 1 + aportes)
    multiplicador: number;    // patrimonioCLP / aportadoCLP (= 1 + pctSobreTotal/100)
    corteAdverso: number;     // 1 — bajo este multiplicador terminas con menos de lo aportado
    corteFavorable: number;   // 2 — sobre este el patrimonio supera con holgura lo aportado
    banda: number;            // 2 — normalización de magnitudContinua
    incluyeCorretaje: boolean;// el aportado incluye corretaje de compra (usado, análisis nuevo)
    modalidad: "ltr" | "str" | "ambas";
    // Pie cero (fase 3b · D3): true ⇔ el análisis se hizo sin pie — el card y
    // la narración muestran el equity ABSOLUTO y suprimen el multiplicador
    // (que sigue calculado adentro para dirección/banda, no para display).
    // Ausente en filas persistidas pre-fase-3 ⇒ comportamiento actual.
    sinCapitalPropio?: boolean;
  };
  // favorable salvo la banda adversa (multiplicador < corteAdverso). La señal-máquina es
  // binaria; la frase distingue adverso / borde / favorable.
  direccion: "favorable" | "adverso";
  // SOLO-LECTURA: 0 fija — el patrimonio NO pasa por calcDecisividades (resultado-stock sin
  // driver único). El kicker honesto de la corona garantiza "OJO ANTES DE FIRMAR" si el orden
  // Filosofía 1 lo coronara, nunca "LO MÁS DECISIVO".
  decisividad: number;
  // |multiplicador−corteAdverso|/banda saturado a 1 — desempate secundario del sort entre
  // pares de igual decisividad (E4). Único orden que el patrimonio aporta al ranking.
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  // Titular corto para el hero TOP-3: 6-12 palabras, diagnóstico + dirección, SIN número.
  // fraseCanonica es la línea larga (2 oraciones) que narra la pirámide.
  titular: string;
  fraseCanonica: string;
}

/** Una palanca del hallazgo de distancia: el valor que llevaría al veredicto objetivo. */
export interface PalancaDistancia {
  /**
   * arriendo (CLP/mes, LTR) · precio (UF) · plazo (años del crédito) · pie (% del precio)
   * · adr (tarifa por noche CLP, STR) · gestion (modo de gestión STR, discreta).
   *
   * `arriendo` y `adr` son las dos caras de la misma pregunta —"¿y si el ingreso fuera
   * mayor?"— pero no son intercambiables: el arriendo lo fija un contrato y el ADR lo fija
   * el mercado noche a noche, por eso el ADR lleva su propio tope, más estricto.
   */
  palanca: "arriendo" | "precio" | "plazo" | "pie" | "adr" | "gestion";
  /**
   * Solo `palanca: "gestion"`: a qué modo hay que moverse. Los campos numéricos de esta
   * palanca expresan la COMISIÓN (puntos porcentuales del ingreso), que es lo que
   * efectivamente cambia; el modo es lo que el usuario decide.
   */
  modoGestionObjetivo?: "auto" | "administrador";
  /**
   * Solo `palanca: "gestion"`: lo que el administrador COBRA al mes, en CLP. Viaja acá porque
   * la tabla «Un cambio a la vez» pregunta «Cuánto» y sin esto contestaba «Tú mismo» — la
   * única fila de esa tabla que no respondía con una cantidad. Lo emite el motor
   * (`comparativa.quiebreGestion.comisionMensual`); el render no lo deriva.
   */
  comisionMensual?: number;
  /** Valor que hay que alcanzar para cruzar al veredicto objetivo. */
  objetivo: number;
  /** Valor declarado hoy (misma unidad que `objetivo`). */
  actual: number;
  /**
   * Cambio con signo: +4,2 = subir 4,2% (arriendo/plazo) · −4,7 = bajar 4,7% (precio).
   *
   * EXCEPCIÓN `pie`: acá el número está en PUNTOS PORCENTUALES, no en cambio relativo
   * (0% → 26% de pie no tiene cambio relativo: sería división por cero). Es seguro
   * porque la palanca `pie`, cuando se emite, va SIEMPRE primera por prioridad y nunca
   * entra al sort por |deltaPct| que ordena a las otras tres. Los consumidores que
   * comparan magnitudes entre palancas deben excluirla o tratarla aparte.
   */
  /**
   * A qué veredicto llega esta palanca por sí sola, y con qué score. Los pide la tabla
   * «Un cambio a la vez» del pop-up de ajustes: «Precio · −24,1% · Comprar, score 74».
   * (Se llamaba «No depende de ti» hasta el 16-sep-2026; el título organizaba por dueño y
   * esta lista no está filtrada por dueño —trae el pie, el plazo y la gestión—.)
   *
   * El score se mide EN EL OBJETIVO QUE SE MUESTRA, no en el punto crudo de la bisección:
   * el número que se lee y el que se publica tienen que ser el mismo. Cuesta una sonda por
   * palanca que cruza (a lo sumo cuatro en LTR, seis en STR). Ausentes en filas viejas.
   */
  destino?: Veredicto;
  score?: number | null;
  deltaPct: number;
  /** Cambio absoluto con signo, en la unidad de la palanca (CLP · UF · años · puntos de pie). */
  deltaAbs: number;
}

/**
 * VÍA al veredicto superior con su ESTADO (goal "cuatro palancas siempre", 02-sep-2026).
 * El motor emite las cuatro palancas LTR (precio · arriendo · plazo · pie) SIEMPRE, y
 * cada una dice por construcción qué pasó con ella:
 *   · `cruza`    — alcanza el veredicto objetivo dentro del tope; trae el objetivo.
 *   · `noCruza`  — se exploró hasta `topeExplorado` (en la unidad de la palanca: % de
 *                  cambio para arriendo/precio, años para plazo, nivel % para pie) y no
 *                  cambia el veredicto. `razon` es de catálogo, determinista. En el caso
 *                  estructural, la palanca del delta mínimo lleva además `deltaMinimoPct`
 *                  (bisección en rango extendido: dato del motor, no invento).
 *   · `noAplica` — no hay nada que mover: plazo ya en 30 años o sin crédito, pie con
 *                  bono o ya en 30% o más.
 * `palancas` es DERIVADO: `vias.filter(cruza)`. Ausente en filas persistidas anteriores.
 */
export type ViaDistancia =
  | ({ estado: "cruza" } & PalancaDistancia)
  | {
      estado: "noCruza";
      palanca: PalancaDistancia["palanca"];
      actual: number;
      topeExplorado: number;
      razon: string;
      deltaMinimoPct?: number;
    }
  | { estado: "noAplica"; palanca: PalancaDistancia["palanca"]; actual: number; razon: string };

// Proto-hallazgo tipado — DISTANCIA AL VEREDICTO SUPERIOR para LTR. 10º hallazgo y el
// cuarto SOLO-LECTURA (tras TIR, sensibilidad y patrimonio): decisividad 0 fija, NO
// compite en el ranking ni pasa por calcDecisividades — es una propiedad de la distancia
// al UMBRAL de decisión, no del deal, y no tiene driver único que neutralizar.
//
// Espejo exacto de `sensibilidad`, con el signo invertido: mientras aquella mide cuánto
// puede EMPEORAR el arriendo antes de que el veredicto baje, esta mide cuánto tiene que
// MEJORAR alguna palanca para que el veredicto suba. Se emite solo cuando hay un veredicto
// superior al que llegar: AJUSTA SUPUESTOS → COMPRAR y BUSCAR OTRA → AJUSTA SUPUESTOS
// (reportando además la distancia a COMPRAR cuando cae en rango). En COMPRAR ⇒ ausente
// (null): no hay veredicto superior.
//
// TRES PALANCAS, bisección independiente por cada una vía veredictoConPatch (la MISMA
// ruta score → breakEven → gates del veredicto canónico, sin duplicar la lógica): arriendo
// hacia arriba, precio hacia abajo, plazo del crédito hacia arriba con tope duro de 30
// años. Pie y tasa NO se emiten aunque el patch los soporte (decisión de producto: son
// condiciones del banco y del bolsillo, no del deal).
//
// esEstructural: true cuando NINGUNA palanca cruza dentro del tope de honestidad
// calibrado — ahí la frase deja de prometer un ajuste y dice que no lo hay. Ver
// distancia-veredicto-hallazgo.ts.
/**
 * EL MIX DE PALANCAS DEL COMPRADOR — precio + pie + plazo combinados (10-sep-2026).
 *
 * Las cuatro palancas de `vias` se prueban DE A UNA. Esto responde la otra pregunta:
 * moviendo a la vez las tres que el comprador controla, ¿cuánto descuento hace falta?
 * El arriendo (mercado) y la tasa (banco) quedan fuera por definición.
 *
 * La lógica vive en `mix-palancas.ts`, pura y testeada aparte.
 */
import type { CeldaMix, MetricasCelda, RespuestaMix } from "./mix-palancas";

export interface MixPalancas {
  /**
   * LA GRILLA ENTERA, para la matriz del pop-up de ajustes: todas las combinaciones
   * probadas, crucen o no. Sale de la MISMA pasada que elige la mejor —la sonda a
   * descuento 0 y la del mínimo ya se hacían— así que no cuesta un recorrido más.
   * Ausente en filas recomputadas antes del 13-sep-2026.
   */
  celdas?: CeldaMix[];
  /** Score de la celda elegida: el número CON EL QUE se eligió (la regla corona el mayor
   *  score entre las que cruzan). Ausente en filas viejas. */
  score?: number | null;
  /** El lado «después» de los pares del pop-up, medido en la celda elegida. */
  despues?: MetricasCelda | null;
  /** Descuento de precio del mix ganador, en %. CERO cuando no hace falta tocar el precio. */
  descuentoPct: number;
  /**
   * true ⇔ pie y plazo SOLOS ya cruzan y el precio no se toca. No es «pide un 0,1%»:
   * es «no necesitas negociar nada, mueve lo tuyo», que es un hecho distinto y hay que
   * poder decirlo. Sin esta marca, el piso de la bisección se leería como un descuento.
   */
  sinDescuento: boolean;
  /** Nivel de pie del mix (no el aumento): el pie es un nivel, no un cambio. */
  piePct: number;
  plazoAnios: number;
  /** Movimiento respecto de lo declarado: puntos de pie y años de plazo. */
  piePctDelta: number;
  plazoAniosDelta: number;
  /**
   * Lo que pediría el precio SOLO, con pie y plazo como están. `null` = no cruza ni en
   * el tope. Es el contraste que hace legible al mix, y el caso null es justamente
   * donde el mix más vale: el precio solo no alcanza y la combinación sí.
   */
  descuentoSoloPrecioPct: number | null;
  /**
   * Plata propia extra el día 1, en UF. Puede ser 0 (el mix no movió el pie) o negativa
   * (el descuento achica el pie en plata aunque suba el porcentaje).
   *
   * Va SIEMPRE al lado del descuento: el mix ahorra puntos de negociación y los cobra en
   * capital. Reportar el ahorro sin el costo sería un espejismo.
   */
  costoDiaUnoUF: number;
  /**
   * Contra qué se midió el costo. Siempre el PIE DECLARADO HOY sobre el precio de hoy:
   * es la única base que el usuario reconoce y la única que existe cuando el precio solo
   * no cruza. El campo se declara para que el consumidor no tenga que suponerlo.
   */
  /** El mismo costo en PUNTOS DEL PRECIO. Es la unidad del tope de alcance: escala-libre
   *  y siempre definida, también con pie declarado 0% (donde un múltiplo no lo está). */
  costoPtsPrecio: number;
  /**
   * ¿El costo cabe dentro de `MIX_COSTO_TOPE_PTS_PRECIO`? `false` ⇒ la combinación
   * cruza pero pide más capital del que este mix considera una salida; se devuelve
   * igual, para poder decir cuánto costaría, pero NO cuenta como salida.
   *
   * CONTESTA POR LA EQUILIBRADA Y POR SU TOPE, y desde el menú de respuestas eso hay que
   * decirlo en vez de suponerlo: hay dos topes de alcance vivos y este campo solo conoce
   * uno. De él cuelga toda la cascada de `sinSalida` —y con ella las ocho superficies de
   * copy de `salida-por-mix.ts`— así que repuntarlo al tope de flujo movería prosa en ocho
   * lugares de una vez. No se repunta: cada respuesta lleva su propio `dentroDeSuTope` con
   * su tope declarado al lado, que es el mismo argumento que ya obligó a declarar
   * `costoDiaUnoBase` en vez de dejar que el consumidor lo dedujera.
   */
  dentroDelAlcance: boolean;
  costoDiaUnoBase: "pie_declarado";
  combinacionesQueCruzan: number;
  combinacionesProbadas: number;
  /** La siguiente mejor, para que «elige la más accionable» tenga entre qué elegir.
   *
   *  ⚠ NO CONFUNDIR CON `respuestas`. `segunda` es la siguiente mejor POR EL MISMO CRITERIO
   *  y viene en forma reducida (sin score, sin métricas, sin deltas): es el runner-up de la
   *  equilibrada. Una RESPUESTA es otra pregunta sobre la misma grilla, con su propio
   *  criterio, su propio tope y su propia cifra. */
  segunda: { descuentoPct: number; sinDescuento: boolean; piePct: number; plazoAnios: number; costoDiaUnoUF: number; costoPtsPrecio: number } | null;
  /**
   * EL MENÚ DE RESPUESTAS (16-sep-2026): hasta tres caminos sobre la MISMA grilla, en el
   * orden del contrato — score («Lo que Franco recomienda»), tir («La que más rinde») y
   * flujo («La que más alivia el mes»).
   *
   * LA PRIMERA ES LA RAÍZ. La respuesta por score describe exactamente la misma celda que
   * los campos planos de acá arriba; no los reemplaza ni los contradice. Se conserva la
   * raíz por la misma razón —y con el mismo molde— que `palancaHastaComprar` se conservó
   * junto a `palancasHastaComprar[]`: los veinte consumidores que leen la raíz siguen
   * leyendo lo mismo, bit a bit, y quien quiera el menú lo pide por su nombre.
   *
   * ⚠ AUSENTE (undefined) ≠ null. `undefined` = fila persistida ANTES de este goal, o sea
   * NO CALCULADO: nadie preguntó por los otros caminos. `null` = se preguntó y no hay menú
   * que ofrecer. Leer el undefined como «no hay más de un camino» haría que un informe
   * viejo afirmara algo que nadie midió — la misma trampa de `palancasHastaComprar`.
   */
  respuestas?: RespuestaMix[] | null;
  /**
   * true ⇔ el mix mueve UNA sola dimensión y esa palanca ya se reporta sola en `vias`.
   * Pasa, por ejemplo, cuando el plazo ya está en el máximo y el mix se reduce al pie.
   * Un mix que repite una palanca con otro nombre es ruido: el render tiene que poder
   * no dibujarlo.
   */
  redundanteConPalancaSola: boolean;
  /**
   * ADÓNDE deja el mix. Es `meta`, o sea el veredicto inmediatamente superior al base:
   * COMPRAR partiendo de AJUSTA SUPUESTOS, y AJUSTA SUPUESTOS partiendo de BUSCAR OTRA.
   *
   * Se declara en vez de dejar que el consumidor lo derive de `veredictoObjetivo`, y la
   * razón la pagamos una vez: el bloque «Lo que haría yo» empezó a medir sus filas contra
   * COMPRAR y el mix se quedó apuntando al escalón intermedio sin decirlo, así que la
   * misma tarjeta publicaba dos descuentos del mismo precio —uno 24 veces el otro— sin
   * que ninguno nombrara su destino. Un dato que el render tiene que adivinar termina
   * adivinado mal. El motor emite el destino; la prosa lo redacta.
   *
   * AUSENTE = fila persistida entre `fcfcbd98` y este goal. Ahí `veredictoObjetivo` ES
   * el valor que el motor usó para calcular ese mix, así que leerlo como fallback no es
   * una suposición: es el mismo número por otro nombre.
   */
  destino?: Veredicto;
}

export interface HallazgoDistanciaVeredicto {
  id: "distancia_veredicto";
  tipo: "distancia_umbral";
  valor: {
    veredictoBase: Veredicto;                 // veredicto al input declarado
    veredictoObjetivo: Veredicto;             // el inmediatamente superior
    /** Palancas que cruzan dentro de rango, de la más barata a la más cara. Vacío ⇒ estructural.
     *  DERIVADO de `vias` desde el goal "cuatro palancas siempre" (02-sep-2026). */
    palancas: PalancaDistancia[];
    /** Las palancas con su estado, en orden canónico: precio · arriendo · plazo · pie (LTR)
     *  y precio · tarifa (adr) · plazo · pie · gestión (STR, desde T0 CONGELADO 04-sep-2026).
     *  Ausente en filas persistidas anteriores. */
    vias?: ViaDistancia[];
    /** La más barata de `palancas` (índice 0), o null si ninguna cruza. */
    palancaMasBarata: PalancaDistancia | null;
    /** Solo para BUSCAR OTRA: distancia a COMPRAR si cae en rango (salto de dos bandas).
     *  Es exactamente `palancasHastaComprar[0]`; se conserva por compatibilidad con las
     *  filas que ya lo traen. */
    palancaHastaComprar: PalancaDistancia | null;
    /** Las palancas que cruzan a COMPRAR, de la más barata a la más cara — el mismo
     *  orden que `palancas` (pie primero por prioridad, después por |delta|).
     *
     *  ⚠ AUSENTE (undefined) ≠ null. `undefined` = fila persistida ANTES de este goal,
     *  o sea NO CALCULADO: nadie buscó la vía a COMPRAR. `null` = se exploró y no
     *  aplica (el salto de dos bandas solo existe partiendo de BUSCAR OTRA, y no en el
     *  caso estructural). Leer el undefined como «no hay vía» haría que un informe
     *  viejo afirmara algo que nadie midió. Vale igual para `viasHastaComprar`. */
    palancasHastaComprar?: PalancaDistancia[] | null;
    /** Las CUATRO palancas con su estado hacia COMPRAR, en orden canónico
     *  precio · arriendo · plazo · pie. Se guarda ADEMÁS de `palancasHastaComprar`
     *  porque las dos dicen cosas distintas: ésta trae también las que NO cruzan con
     *  su tope explorado (que es lo que permite decir «se probó hasta ahí»), y aquélla
     *  trae el ORDEN de recomendación, que no se puede derivar filtrando. */
    viasHastaComprar?: ViaDistancia[] | null;
    /** El mínimo REAL hacia COMPRAR cuando NINGUNA palanca lo alcanza dentro del tope
     *  de 30 — buscado en rango extendido (arriendo +150% · precio −70%), igual que
     *  `deltaMinimoFueraDeTope` hace para el salto de una banda.
     *
     *  Existe por la misma razón que su hermano: «más de un 30%» es el UMBRAL, no el
     *  dato, y deja al lector sin saber si está a 31% o a 80%. Medido en c4ffe9a6,
     *  llegar a COMPRAR pedía −36,5% de precio y ese número no vivía en ninguna parte.
     *
     *  El PIE NO es candidato, deliberadamente: su delta va en puntos porcentuales y
     *  estos dos en cambio relativo, así que el sort mezclaría unidades. Misma regla
     *  que en `deltaMinimoFueraDeTope`.
     *
     *  `null` = se exploró y no hay (o el salto de dos bandas no aplica).
     *  AUSENTE = fila vieja, NO CALCULADO. */
    deltaMinimoComprarFueraDeTope?: { palanca: "arriendo" | "precio" | "adr"; deltaPct: number } | null;
    /**
     * LA SEGUNDA CORRIDA DEL MIX (STR, 11-sep-2026): pie × plazo × precio con meta COMPRAR
     * partiendo de BUSCAR OTRA, con el tope de ESE salto (el de AJUSTA, 25 en STR) y
     * `destino: "COMPRAR"`. Existe porque el contrato §5 no muestra nunca un mix que solo
     * llega al escalón, y `mixPalancas` desde BUSCAR apunta al escalón por construcción:
     * sin este campo la card no tenía con qué decir «con lo tuyo más −X% llegas a Comprar»
     * ni «no hay forma». `mixPalancas` NO cambia de significado y `sinSalida` tampoco.
     *
     * `null` = se exploró y no aplica (AJUSTA de partida, donde `mixPalancas` ya apunta
     * a COMPRAR) o ninguna combinación cruza. AUSENTE = fila vieja o LTR, NO CALCULADO:
     * LTR no lo emite todavía.
     */
    mixPalancasHastaComprar?: MixPalancas | null;
    /**
     * ¿NO hay nada que ofrecerle a este comprador? Es `esEstructural` MÁS la condición del
     * mix: ninguna palanca cruza sola Y ninguna combinación de precio+pie+plazo cruza
     * dentro del tope de alcance (`MIX_COSTO_TOPE_PTS_PRECIO`).
     *
     * NO es lo mismo que `esEstructural`, y la diferencia es el punto: un caso puede ser
     * estructural —ninguna palanca sola alcanza— y tener salida perfectamente viable
     * combinando pie y plazo. Medido en el parque: 156 de las 437 estructurales.
     *
     * `esEstructural` conserva su significado y sus consumidores; éste es el que debería
     * gobernar «no hay plan». AUSENTE = fila vieja, NO CALCULADO.
     */
    sinSalida?: boolean;
    /** El mix de las tres palancas del comprador hacia `veredictoObjetivo`.
     *  `null` = se probaron las combinaciones y ninguna cruza.
     *  AUSENTE = fila persistida antes de este goal, NO CALCULADO.
     *  LTR desde el 10-sep-2026; STR desde el 11-sep-2026 (mismo módulo, adaptador
     *  UF→CLP / %→decimal en `distancia-veredicto-str-hallazgo.ts`; la tarifa queda fuera
     *  porque la pone el mercado). `sinSalida` viaja con él en las dos modalidades. */
    mixPalancas?: MixPalancas | null;
    /** Ninguna palanca cruza dentro del tope ⇒ no hay ajuste realista que lo salve. */
    esEstructural: boolean;
    /** Solo cuando `esEstructural`: el delta mínimo REAL buscado en rango extendido
     *  (arriendo +150% · precio −70%), para que la frase dura cite el hecho y no el umbral
     *  ("ni bajando el precio un 34%…" en vez de "más de un 15%"). NO es accionable — por eso
     *  no entra a `palancas`. null si ni el rango extendido cruza, o si no es estructural. */
    deltaMinimoFueraDeTope: { palanca: "arriendo" | "precio" | "adr"; deltaPct: number } | null;
    /** Tope de honestidad aplicado a arriendo y precio (%), calibrado sobre el corpus.
     *  30 para AJUSTA SUPUESTOS · 15 para BUSCAR OTRA (el plazo tiene su propio tope: 30 años). */
    topePct: number;
    /** Cercanía normalizada al umbral: 1 − |deltaPct de la palanca más barata| / tope,
     *  saturado a [0,1]. 1 = pegado al veredicto de arriba · 0 = en el tope o estructural.
     *  Vive DENTRO de `valor` a propósito: es un dato de lectura, no un peso de ranking.
     *  Nunca debe alimentar un sort junto a magnitudContinua (miden cosas distintas). */
    cercaniaUmbral: number;
    /** Cuáles brazos del GATE 1 están activos (solo informativo; vacío si no dispara). */
    brazosGate1Activos: string[];
    /**
     * ¿El pie SE EXPLORÓ como palanca? Desde el goal "cuatro palancas siempre"
     * (02-sep-2026) el pie se prueba hasta 30% siempre que no sea bono pie ni esté ya en
     * 30% o más: la banda de `classifyPieLevel` dejó de decidir la exploración. Antes
     * (filas persistidas previas) era true solo con pie < 20%. Independiente de que haya
     * cruzado: sirve para que el render y la prosa sepan si el pie se probó.
     *
     * Ausente ⇒ false (filas persistidas antes de la 4ª palanca).
     */
    pieEsPalanca?: boolean;
    /**
     * El pie está en 0 PORQUE lo cubre un bono de la inmobiliaria, así que la palanca se
     * suprimió a propósito. Habilita el copy que nombra por qué la vía es otra, en vez de
     * dejar un silencio que se lee como olvido.
     */
    pieExcluidoPorBono?: boolean;
    /** Pie declarado (%). Contexto para el copy del drawer; ausente en filas previas. */
    piePctActual?: number;
    /**
     * LTR/STR — caso precio-justo (§1.12.4): precio e ingresos a mercado con
     * veredicto degradado. Detección dura Y-ada de fuente única (LTR:
     * esCasoPrecioJusto — mediana confiable + vm alineado + arriendo en banda;
     * STR: esCasoPrecioJustoStr — mediana confiable + cero overrides). Cambia
     * el cierre del caso estructural y activa el reencuadre canónico en el prompt.
     */
    casoPrecioJusto?: boolean;
    /**
     * STR — tope propio de la palanca ADR (%), más estricto que `topePct`. Superar la
     * mediana de tarifa de la zona es una apuesta sobre el mercado, no un ajuste de
     * supuestos, así que se ofrece solo cuando el salto es chico. Ausente en LTR.
     */
    topeAdrPct?: number;
    /**
     * STR — todos los motivos de gate que sostienen el veredicto (`gates.motivos`),
     * incluidos los del GATE 2. `brazosGate1Activos` solo cubre los severos; en STR el
     * copy necesita también los que degradan un COMPRAR. Ausente en LTR.
     */
    motivosGate?: string[];
    /**
     * PURO-GATE: la banda del score, por sí sola, YA alcanza el veredicto objetivo — lo que
     * lo retiene es un gate, no el puntaje. Cambia el copy de raíz: decir "estás cerca por
     * el lado del precio" sería falso sobre el diagnóstico (no falta puntaje), y decir "no
     * hay nada que hacer" sería falso sobre el remedio (11 de 14 del parque cruzan con menos
     * de 15% de ajuste). Se nombra el gate que hay que apagar, no la distancia al umbral.
     */
    esPuroGate?: boolean;
    /**
     * EL FILTRO DEL DESCUENTO (25-sep-2026, `ajustar-sin-camino.ts`): presente SOLO cuando bajó
     * un Ajustar a Buscar otro porque la combinación más fácil a Comprar pide más de 20%, o
     * ninguna llega. Trae esa celda —o, sin camino, los máximos probados y el tope—, que es lo
     * que citan la card, el titular y el capítulo «A qué precio cerrar». `veredictoBase` sigue
     * siendo el del puntaje (Ajustar). AUSENTE = el filtro no actuó.
     */
    porDescuento?: { descuentoPct: number | null; piePct: number; plazoAnios: number; topePct: number };
    modalidad: "ltr" | "str" | "ambas";
  };
  // SIEMPRE "neutral". Este hallazgo NO es una señal sobre el deal — es un mapa de la
  // distancia al umbral. Marcarlo "adverso" lo metía al bloque de adversos del orden
  // Filosofía 1 y, con su magnitud alta, empujaba hallazgos genuinamente decisivos fuera
  // del top-3 (medido: 3 filas con un dec≥0,85 degradado a chip). Su posición en la
  // pirámide es FIJA, no competida — ver ordenarHallazgosPiramide.
  direccion: "neutral";
  // SOLO-LECTURA: 0 fija. No entra a calcDecisividades ni compite en ningún ranking.
  decisividad: number;
  // `?: undefined` a propósito, no ausente: el campo sigue siendo LEGIBLE en la unión
  // (los comparadores hacen `h.magnitudContinua ?? 0` y compilan), pero es IMPOSIBLE
  // asignarle un valor. El número de cercanía al umbral vive en `valor.cercaniaUmbral`.
  // Tenerlo acá lo hacía competir contra magnitudes que miden otra cosa (|Δscore|/25):
  // dos escalas distintas desempatando en el mismo comparador. El tipo ahora impide
  // reintroducir esa mezcla por olvido.
  magnitudContinua?: undefined;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  titular: string;
  fraseCanonica: string;
}

// ============================================================================
// PIRÁMIDE STR (E.1b) — 6 proto-hallazgos PROPIOS del corto. Diseño congelado en
// of-e1a-piramide-str.md. Los 6 heredados (capex/sobreprecio/financiamiento/
// plusvalia/tir/patrimonio) REUSAN los tipos LTR de arriba con modalidad:"str".
// DECISIVIDAD STR: decisividad>0 solo en los 4 que son 1:1 con una dim del score
// de 4 dimensiones (decisividad_dim = |dimScore−50|/50). Los demás = 0 (solo-lectura).
// ============================================================================

// 1 · RENTABILIDAD_STR (DECISIVO — dim rentabilidad). Envuelve escenarios.base.capRate
// contra el umbral STR nacional (5%). Ancla al umbral (regla A4/D4): la frase NUNCA
// compara el CAP con un instrumento. Ver rentabilidad-str-hallazgo.ts.
export interface HallazgoRentabilidadStr {
  id: "rentabilidad_str";
  tipo: "rentabilidad_operativa_str";
  valor: {
    capRatePct: number;   // CAP rate STR del sujeto, % NETO (NOI) — reusado de base.capRate
    umbralPct: number;    // el umbral: yield neto de los Airbnb de la zona (strref-zona.ts); 5,0 solo sin referencia
    gapPts: number;       // capRatePct − umbralPct, en puntos (signed)
    /** De dónde sale el umbral (21-sep-2026): la referencia STR contra STR de la zona, sin
     *  prima. OPCIONALES: los hallazgos persistidos antes del campo no los traen. */
    refPct?: number;
    nivel?: "celda" | "comuna" | "sin_referencia";
    comuna?: string;
    celdaDormitorios?: number | null;
    nDirecciones?: number;
    nVenta?: number;
    banda: number;        // banda de saturación de magnitudContinua, en puntos
    modalidad: "ltr" | "str" | "ambas";
  };
  direccion: "favorable" | "adverso"; // favorable si capRate ≥ umbral
  decisividad: number;                // dim rentabilidad: |dimScore−50|/50
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  titular: string;
  fraseCanonica: string;
}

// 2 · FLUJO_STR (DECISIVO — dim sostenibilidad). Envuelve escenarios.base.flujoCajaMensual
// (estabilizado, ocupación observada). Corte 0. Molde de flujo_mensual LTR con texto STR.
// Ver flujo-str-hallazgo.ts.
export interface HallazgoFlujoStr {
  id: "flujo_str";
  tipo: "flujo_estabilizado";
  valor: {
    flujoMensualCLP: number;  // flujo de caja mensual estabilizado, CLP signed — base.flujoCajaMensual
    banda: number;            // banda de magnitud, CLP (250k = umbral Gate-1 STR)
    modalidad: "ltr" | "str" | "ambas";
  };
  direccion: "favorable" | "adverso"; // favorable si flujo ≥ 0
  decisividad: number;                // dim sostenibilidad: |dimScore−50|/50
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  titular: string;
  fraseCanonica: string;
}

// 3 · OCUPACION_VS_ESTIMACION (Goal 4 · 04-sep-2026). Compara la ocupación del CASO (el
// supuesto del usuario si hay override; si no, la estimación misma) contra la ESTIMACIÓN de
// mercado para ese depto (p50 de la dirección; 45% conservador si no hay dato). Sin override
// es neutral con decisividad 0 (neutralización: caso = estimación); con override, la diferencia
// con su signo. La comparación con la comuna vive en zonaSTR.ocupacionVsComuna (La zona).
// Ver ocupacion-vs-estimacion-hallazgo.ts.
export interface HallazgoOcupacionVsEstimacion {
  id: "ocupacion_vs_estimacion";
  tipo: "ocupacion_vs_estimacion";
  valor: {
    ocupacionPct: number;      // ocupación del escenario base, % (= supuesto del usuario con override)
    estimacionPct: number;     // estimación de mercado para este depto, % (45 si fallback)
    gapPts: number;            // ocupacionPct − estimacionPct con override; 0 sin override
    esOverride: boolean;       // true si el usuario definió la ocupación a mano
    esFallback: boolean;       // true si la estimación es el fallback conservador (sin dato de la dirección)
    comuna: string;            // "" si no disponible
    saturacionPts: number;     // saturación de magnitudContinua, en puntos
    modalidad: "ltr" | "str" | "ambas";
  };
  direccion: "favorable" | "adverso" | "neutral"; // adverso: supuesto sobre la estimación; favorable: bajo; neutral: sin override o en línea
  decisividad: number;                // real: Δscore al llevar la ocupación a la estimación (0 sin override)
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  titular: string;
  fraseCanonica: string;
}

// 4 · VENTAJA_VS_LTR se retiró el 22-sep-2026 (vestigio de AMBAS): el usuario evalúa cada
// modalidad en su mérito. Las filas persistidas con el hallazgo lo pierden al recompute.

// 5 · SENSIBILIDAD_STR (SOLO-LECTURA, decisividad 0). Robustez del veredicto vía
// breakEvenPctDelMercado (atajo determinístico). Cortes 1,00/1,10 (alineados a Gate-2 STR).
// Ver sensibilidad-str-hallazgo.ts.
export interface HallazgoSensibilidadStr {
  id: "sensibilidad_str";
  tipo: "robustez_veredicto_str";
  valor: {
    beRatioPct: number;      // break-even como % del revenue de mercado (breakEvenPctDelMercado×100)
    corteFavorable: number;  // 100 — al o bajo el mercado (holgado)
    corteFragil: number;     // 110 — sobre esto el margen operativo es frágil (Gate-2)
    /** 130 — sobre esto NO es margen apretado: Gate-1 fuerza BUSCAR OTRA.
     *  Opcional: los hallazgos persistidos antes de la tercera banda no lo traen. */
    corteInviable?: number;
    banda: number;           // normalización de magnitudContinua, en puntos
    modalidad: "ltr" | "str" | "ambas";
  };
  direccion: "favorable" | "adverso"; // adverso solo en la banda frágil (>110%)
  decisividad: number;                // 0 fija (solo-lectura)
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  titular: string;
  fraseCanonica: string;
}

// 6 · ESTRUCTURA_COSTOS_STR (SOLO-LECTURA, decisividad 0). Cost-stack como % del bruto
// (costosOperativos+comisión)/ingresoBruto, contra la banda típica 30/40%. Descomposición
// de rentabilidad/sostenibilidad, no un eje propio. Ver estructura-costos-str-hallazgo.ts.
export interface HallazgoEstructuraCostosStr {
  id: "estructura_costos_str";
  tipo: "cost_stack";
  valor: {
    costStackPct: number;    // (costosOperativos+comisión)/ingresoBrutoMensual, %
    bandaFavPct: number;     // 30 — bajo esto, cost-stack sano
    bandaAdvPct: number;     // 40 — sobre esto, se come más de 4 de cada 10 pesos brutos
    banda: number;           // normalización de magnitudContinua, en puntos
    modalidad: "ltr" | "str" | "ambas";
  };
  direccion: "favorable" | "adverso"; // adverso solo sobre la banda alta (>40%)
  decisividad: number;                // 0 fija (solo-lectura)
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
  titular: string;
  fraseCanonica: string;
}

// Unión de proto-hallazgos que el motor puede sembrar en results.hallazgos.
// HallazgoSobreprecio se incorporó (sobreprecio-sync): el motor lo siembra sync
// cuando recibe la mediana comunal inyectada (prefetchMedianaComunaVenta). Sigue
// persistiéndose en ai_analysis por ahora (limpieza del viejo = paso aparte).
// Los 6 STR PROPIOS (E.1b) se suman al final; los 6 heredados reusan los tipos LTR.
/**
 * Hallazgo de la CAUSA del veredicto (gate). Se emite solo cuando un gate decide
 * y ninguna otra card es adversa — ver gate-veredicto-hallazgo.ts. Sin drawer
 * asociado a proposito: la card cuenta el hecho completa y no abre detalle.
 */
export interface HallazgoGateVeredicto {
  id: "gate_veredicto";
  tipo: "gate_veredicto";
  titular: string;
  fraseCanonica: string;
  valor: {
    motivos: string[];
    veredictoDeBanda: string;
    veredictoFinal: string;
  };
  direccion: "adverso";
  decisividad: number;
  magnitudContinua?: number;
  procedencia: { base: string; confianza: "alta" | "media" | "baja" };
}

export type Hallazgo =
  | HallazgoPuestaAPunto
  | HallazgoCapRate
  | HallazgoFlujoMensual
  | HallazgoPlusvalia
  | HallazgoSobreprecio
  | HallazgoEstructuraFinanciamiento
  | HallazgoTIR
  | HallazgoSensibilidad
  | HallazgoPatrimonio
  | HallazgoDistanciaVeredicto
  | HallazgoGateVeredicto
  | HallazgoRentabilidadStr
  | HallazgoFlujoStr
  | HallazgoOcupacionVsEstimacion
  | HallazgoSensibilidadStr
  | HallazgoEstructuraCostosStr;

export interface NegociacionScenario {
  precioSugeridoUF: number;
  precioSugeridoCLP: number;
  // null ⇒ ese precio no tiene TIR reportable (pie 0, o VPN sin raíz). Filas
  // persistidas traen number; los lectores usan `?? null` y renderizan "—".
  tirAlSugerido: number | null;
  precioLimiteUF: number | null;
  precioLimiteCLP: number | null;
  tirAlLimite: number | null;
  tirAlVmFranco: number | null;
  // Fase 3.7 v10 — modo del sugerido. Define qué argumento usar en la glosa IA
  // y si la card "Sugerido" muestra un descuento o señala "cerrar al actual".
  modo?: "cerrar_actual" | "optimizar_flujo" | "alinear_mercado";
  // Razón canónica del motor (sin LLM). La IA puede glosar con este texto como
  // base — no inventa la razón.
  razon?: string;
  // ── Umbral de veredicto (jerarquía de precios) ──────────────────────────────
  // Precio al que el VEREDICTO sube de banda, tomado tal cual de la palanca precio de
  // `distancia_veredicto` (nunca recalculado acá). Es una semántica DISTINTA de
  // `precioLimiteUF`, que es el techo donde la TIR cae al 6%: uno responde "hasta dónde
  // pagar sin que el retorno deje de valer la pena", el otro "a qué precio esto cambia
  // de conclusión". Cuando existe y es más exigente que el sugerido, MANDA sobre él
  // (ver calcNegociacionScenario) — antes convivían tres números sin ninguna regla que
  // los ordenara, y el drawer podía decir "no hay caso para pedir descuento" mientras la
  // pirámide mostraba a cuánto estaba el cambio de veredicto. null si no aplica.
  precioUmbralVeredictoUF?: number | null;
  /** Veredicto al que se llega cerrando en `precioUmbralVeredictoUF`. */
  veredictoAlUmbral?: Veredicto | null;
}

// Vocabulario unificado de veredictos. 3 valores canónicos compartidos por
// LTR y STR (audit-commit-e §4 + skill analysis-voice-franco §1.7).
//
// Commit E.2 · 2026-05-13 — colapso `engineSignal` ↔ `francoVerdict` a un solo
// concepto. El motor emite el veredicto; la IA narra el matiz, no contradice.
//
// Commit E.3 · 2026-05-13 — fusión "RECONSIDERA LA ESTRUCTURA" en "AJUSTA
// SUPUESTOS". RECONSIDERA era un 4to veredicto activado cuando la palanca
// de ajuste era la estructura de financiamiento (no el precio del depto).
// La doctrina actualizada lo trata como sub-tipo de AJUSTA: el veredicto
// sigue siendo AJUSTA SUPUESTOS, y la sección `reestructuracion` aparece
// como CONTENIDO dentro del veredicto, no como veredicto propio.
//
// Migración legacy (read path, no destructivo en DB):
//   LTR antiguo:
//     "COMPRAR"             → "COMPRAR"                    (sin cambio)
//     "AJUSTA EL PRECIO"    → "AJUSTA SUPUESTOS"
//     "BUSCAR OTRA"         → "BUSCAR OTRA"                (sin cambio)
//     "RECONSIDERA LA ESTRUCTURA" → "AJUSTA SUPUESTOS"     (E.3 coerce)
//   STR antiguo:
//     "VIABLE"              → "COMPRAR"
//     "AJUSTA ESTRATEGIA"   → "AJUSTA SUPUESTOS"
//     "NO RECOMENDADO"      → "BUSCAR OTRA"
//
// Usar `normalizeLegacyVerdict()` para coercer strings legacy de DB al
// vocabulario canónico antes de pasarlos a la UI.
export type Veredicto =
  | "COMPRAR"
  | "AJUSTA SUPUESTOS"
  | "BUSCAR OTRA";

/**
 * Mapea cualquier string de veredicto (legacy o canónico, LTR o STR) al
 * vocabulario canónico unificado. Devuelve null si el string no es
 * reconocible — los consumers deben proteger con fallback ("—", placeholder).
 *
 * Ejemplos:
 *   normalizeLegacyVerdict("AJUSTA EL PRECIO")        → "AJUSTA SUPUESTOS"
 *   normalizeLegacyVerdict("VIABLE")                  → "COMPRAR"
 *   normalizeLegacyVerdict("AJUSTA ESTRATEGIA")       → "AJUSTA SUPUESTOS"
 *   normalizeLegacyVerdict("NO RECOMENDADO")          → "BUSCAR OTRA"
 *   normalizeLegacyVerdict("RECONSIDERA LA ESTRUCTURA") → "AJUSTA SUPUESTOS"  (E.3)
 *   normalizeLegacyVerdict("COMPRAR")                 → "COMPRAR"
 *   normalizeLegacyVerdict("garbage")                 → null
 */
export function normalizeLegacyVerdict(raw: string | null | undefined): Veredicto | null {
  if (!raw || typeof raw !== "string") return null;
  switch (raw.trim().toUpperCase()) {
    case "COMPRAR":
    case "VIABLE":
      return "COMPRAR";
    case "AJUSTA SUPUESTOS":
    case "AJUSTA EL PRECIO":
    case "AJUSTA ESTRATEGIA":
    // Commit E.3 · 2026-05-13 — RECONSIDERA legacy se coerce a AJUSTA
    // SUPUESTOS. La sub-card reestructuración persiste por presencia
    // del campo `aiAnalysis.reestructuracion`, independiente del veredicto.
    case "RECONSIDERA LA ESTRUCTURA":
      return "AJUSTA SUPUESTOS";
    case "BUSCAR OTRA":
    case "NO RECOMENDADO":
      return "BUSCAR OTRA";
    default:
      return null;
  }
}


export interface FullAnalysisResult {
  score: number;
  clasificacion: string;
  clasificacionColor: string;
  // Veredicto canónico unificado (Commit E.2 · 2026-05-13). Antes coexistían
  // `engineSignal` (motor) y `francoVerdict` (UI), idénticos en producción pero
  // habilitados a diverger por prompt. La divergencia generaba disonancia
  // visual (badge motor + frase IA contradictoria). Ahora una sola señal:
  // el motor emite, la IA narra, no contradice.
  veredicto: Veredicto;
  /** El puntaje daba BUSCAR OTRA y esta combinación de pie y plazo, sin descuento, llega a
   *  COMPRAR: el veredicto pasó a AJUSTA SUPUESTOS (`rescate-pie-plazo.ts`, 25-sep-2026).
   *  Ausente cuando no hubo rescate y en filas persistidas antes de ese día. */
  rescatePieYPlazo?: { piePct: number; plazoAnios: number };
  resumenEjecutivo: string;
  desglose: Desglose;
  metrics: AnalysisMetrics;
  cashflowYear1: MonthlyCashflow[];
  projections: YearProjection[];
  exitScenario: ExitScenario;
  refinanceScenario: RefinanceScenario;
  sensitivity: SensitivityRow[];
  breakEvenTasa: number;
  valorMaximoCompra: number;
  negociacion?: NegociacionScenario;
  financingHealth?: import("./financing-health").FinancingHealth;
  resumen: string;
  pros: string[];
  contras: string[];
  // Proto-hallazgos del motor (CapEx puesta a punto + cap rate). Vacío/omitido
  // si no aplica. Sin lógica de ordenamiento — es la semilla de la capa.
  hallazgos?: Hallazgo[];
  /**
   * LA GRILLA DE COMPRAR (15-sep-2026). Pie × plazo SIN descuento, para las filas que ya
   * están en COMPRAR: no contesta «qué necesito para cruzar» —ya cruzaste— sino «cómo queda
   * cada opción». Sale de `calcularMixPalancas` en modo «mejorar», que es la misma grilla y
   * el mismo tipo que dibuja el pop-up en los otros dos veredictos, así que el render es uno.
   *
   * ⚠ NO VIVE EN EL HALLAZGO DE DISTANCIA, y no es un olvido: ese hallazgo devuelve null en
   * COMPRAR desde siempre (`distancia-veredicto-hallazgo.ts:329`) porque no hay veredicto
   * superior al que llegar, y mover esa guarda arrastraría `palancas`, `vias`,
   * `esEstructural` y `sinSalida` de una sola vez. Este campo es la puerta propia.
   *
   * `null` = se calculó y no hay grilla (pie o plazo no computables). AUSENTE = fila
   * persistida antes del campo, o veredicto distinto de COMPRAR: NO CALCULADO.
   *
   * (Acá vivía el jsdoc de `matrizPiePlazo`, la matriz pie × plazo del capítulo III que se
   * retiró en `6ecd80c1` — el comentario sobrevivió al campo. Lo que vuelve no es aquella:
   * aquella corría en las tres bandas y costaba 16 recomputes completos por carga; esta
   * corre solo en COMPRAR —13,2% de las filas— y cuesta p50 6 sondas, medido.)
   */
  mixComprar?: MixPalancas | null;
}

export interface AIAnalysis {
  resumenEjecutivo_clp: string;
  resumenEjecutivo_uf: string;
  tuBolsillo: {
    titulo: string;
    contenido_clp: string;
    contenido_uf: string;
    alerta_clp: string;
    alerta_uf: string;
  };
  vsAlternativas: {
    titulo: string;
    contenido_clp: string;
    contenido_uf: string;
  };
  negociacion: {
    titulo: string;
    contenido_clp: string;
    contenido_uf: string;
    precioSugerido: string;
  };
  proyeccion: {
    titulo: string;
    contenido_clp: string;
    contenido_uf: string;
  };
  riesgos: {
    titulo: string;
    items_clp: string[];
    items_uf: string[];
  };
  veredicto: {
    titulo: string;
    decision: "COMPRAR" | "AJUSTA SUPUESTOS" | "BUSCAR OTRA";
    explicacion_clp: string;
    explicacion_uf: string;
  };
  aFavor: string[];
  puntosAtencion: string[];
  // Legacy fields for backward compatibility with old saved analyses
  resumenEjecutivo?: string;
}

export interface DatoClave {
  label: string;
  valor_clp: string;
  valor_uf: string;
  subtexto?: string;
  // isLabel = true → render mono uppercase (etiqueta cuantitativa, sin verbo
  // conjugado, e.g. "BAJO MERCADO"). false/undefined → render Sans regular
  // (frase narrativa, e.g. "Sale de tu bolsillo"). Skill Capa 2.
  isLabel?: boolean;
  color: "red" | "green" | "neutral" | "accent";
}

export interface AISection {
  pregunta: string;
  contenido_clp: string;
  contenido_uf: string;
  cajaAccionable_clp: string;
  cajaAccionable_uf: string;
  cajaLabel: string;
}

export interface AIConvieneSection {
  // Opcional desde v21: el bloque se titula con la LÍNEA QUE DECLARA
  // (veredicto-etiqueta.ts), que es constante por veredicto y no la escribe el
  // modelo. Las filas persistidas anteriores sí lo traen.
  pregunta?: string;
  /** LEGACY desde v22 (09-sep-2026). El prompt LTR ya NO los emite: la prosa del
   *  informe es UN campo, `cajaAccionable`, y estos dos fueron su antecesor.
   *  OPCIONALES, no borrados, y la diferencia importa: el camino de render viejo
   *  (`promptVersion < 21`) es PERMANENTE para las filas anónimas, que nunca van a
   *  regenerar, y ese camino los lee. Borrarlos del tipo dejaría sin compilar a
   *  quien los lee legítimamente. Se leen, no se escriben. */
  respuestaDirecta_clp?: string;
  respuestaDirecta_uf?: string;
  // Opcionales (Entrega 2 · prosa fundida): el prompt LTR ya no los emite —
  // respuestaDirecta absorbió lo decisivo del reencuadre y el hero no renderiza
  // ninguno. Se conservan en el tipo para análisis viejos persistidos que sí los
  // traen (la OG image los usa con cadena de fallback; ver /api/og/veredicto).
  veredictoFrase_clp?: string;
  veredictoFrase_uf?: string;
  datosClave?: DatoClave[];
  reencuadre_clp?: string;
  reencuadre_uf?: string;
  cajaAccionable_clp: string;
  cajaAccionable_uf: string;
  cajaLabel: string;
}

export interface AINegociacionSection extends Omit<AISection, "contenido_clp" | "contenido_uf"> {
  /** CAMPO ÚNICO desde v21: el argumento de negociación tiene prohibida toda
   *  magnitud, así que nunca pudo diferir entre monedas. Opcional porque las filas
   *  persistidas anteriores traen el par `contenido_clp`/`contenido_uf` en su lugar. */
  contenido?: string;
  /** LEGACY (prosa ≤v20). Se leen, no se escriben. */
  contenido_clp?: string;
  contenido_uf?: string;
  precioSugerido: string;
  /** LEGACY desde v22: el prompt ya no los emite (murieron con `contenido`).
   *  Los sigue leyendo el camino viejo y el PDF. */
  estrategiaSugerida_clp?: string;
  estrategiaSugerida_uf?: string;
  // Fase 3.6 v9 — anclas discretas calculadas por el motor. La IA glosa, no
  // recalcula. Opcional para backward-compat con cache pre-v9 (fallback al
  // bloque de estrategiaSugerida).
  precios?: AINegociacionPrecios;
}

export interface AINegociacionPrecios {
  primeraOferta_uf: number;
  primeraOferta_clp: number;
  /** Goal "un nombre por precio" (02-sep-2026): el OBJETIVO del plan es el umbral de
   *  veredicto cuando existe dentro del tope ("donde cambia el veredicto"); sin umbral
   *  (base COMPRAR) es el precio sostenible. Ausente en prosas anteriores, que traen
   *  `techo_*` con el mismo rol. */
  objetivo_uf?: number;
  objetivo_clp?: number;
  /** "Donde el aporte se vuelve sostenible": el sugerido del motor por modo (flujo ≥ −20%
   *  del arriendo con tope −25%, o alinear con mercado). Dato de caja, no objetivo. */
  sostenible_uf?: number;
  sostenible_clp?: number;
  /** LEGACY (prosas anteriores al goal): el "techo" del plan, que era el sugerido colapsado
   *  al umbral. Ya no se escribe; se lee solo como fallback de `objetivo_*`. */
  techo_uf?: number;
  techo_clp?: number;
  walkAway: AINegociacionWalkAway | null;
  // Glosas IA por slot — 1-2 frases que explican POR QUÉ ese precio.
  // _clp/_uf son idénticos cuando no contienen montos.
  glosaPrimeraOferta_clp?: string;
  glosaPrimeraOferta_uf?: string;
  /** LEGACY: la glosa del "techo" murió con el goal (el objetivo lleva su sub determinista). */
  glosaTecho_clp?: string;
  glosaTecho_uf?: string;
  glosaWalkAway_clp?: string;
  glosaWalkAway_uf?: string;
}

export interface AINegociacionWalkAway {
  // null cuando el walk-away NO es un precio sino una decisión binaria
  // ("buscar otra propiedad"). En ese caso `razon` lleva la explicación.
  precio_uf: number | null;
  precio_clp: number | null;
  razon: string;
}

// Sección opcional que aparece solo cuando Franco activa el Nivel 3 del
// escalonado de financingHealth (skill §1.5). Va entre `negociacion` y
// `largoPlazo` en el render. Commit E.3 · 2026-05-13: la presencia de esta
// sección NO altera el veredicto (que sigue siendo AJUSTA SUPUESTOS); es
// contenido adicional que explica que la palanca de ajuste es financiera.
export interface AIReestructuracionSection {
  contenido_clp: string;
  contenido_uf: string;
  /** Los números DETERMINISTAS de la reestructuración. Perdió `pieSugerido_pct` e
   *  `impactoCuotaMensual_clp` (v14): el primero era una constante convencional
   *  disfrazada de óptimo y el segundo su efecto, 97% atribuible a ese pie. Las
   *  filas persistidas conservan los campos viejos y conviven — el render y la
   *  reinyección usan solo estos dos. */
  estructuraSugerida: {
    plazoSugerido_anios: number;
    tasaObjetivo_pct: number;
  };
}

export interface AIAnalysisV2 {
  // FASE 2 rediseño Dictamen (v10): titular de portada — [veredicto en palabras
  // del usuario] + [LA razón más fuerte], ≤15 palabras, exactamente un par
  // `**…**` (núcleo ≤7 palabras, el render lo pinta con plumón), SIN montos en
  // moneda (la cifra vive en cifraClave, que emite el motor — cifra-clave.ts).
  // Campo ÚNICO sin _clp/_uf por construcción. Opcional: prosa ≤v9 no lo trae
  // (el render cae a portada sin titular); null solo en filas persistidas antes
  // del goal #8 (07-sep-2026): desde entonces la generación LTR resuelve SIEMPRE un
  // string (titular-final.ts: reescrito → escalón → titular del motor).
  titular?: string | null;
  // Opcionales: el prompt LTR dejó de emitirlos (campos huérfanos, sin consumidor
  // de render — el hero usa chips de inputData y conviene.respuestaDirecta). Se
  // conservan en el tipo para análisis viejos persistidos que sí los traen.
  siendoFrancoHeadline_clp?: string;
  siendoFrancoHeadline_uf?: string;
  conviene: AIConvieneSection;
  // Opcionales desde v21 (08-sep-2026): el prompt LTR dejó de emitirlos. Se
  // conservan en el tipo porque el parque persistido los trae —669 filas con prosa
  // v2, todas con los dos campos— y el camino de render congelado los sigue leyendo.
  costoMensual?: AISection;
  negociacion: AINegociacionSection;
  // Opcional: solo presente cuando Franco recomienda Nivel 3 (skill §1.5).
  reestructuracion?: AIReestructuracionSection;
  largoPlazo?: AISection;
  // Opcional (Entrega B · Fase 2): el prompt LTR dejó de emitir `riesgos` (el
  // drawer se retiró en Entrega A; su única función viva era alimentar el
  // detector de fabricación, reapuntado a largoPlazo.contenido). Se conserva en
  // el tipo para análisis viejos persistidos que sí lo traen (forward-only) y
  // porque extractRiesgos/STR lo siguen usando en su propio flujo.
  riesgos?: AISection;
  // Commit E.2 · 2026-05-13 — campo audit-only NO renderizado al usuario.
  // Si la IA cree que el veredicto del motor está mal calibrado, lo reporta
  // acá para revisión humana. La regla operativa post-E.2: la IA NUNCA
  // contradice el motor en el render; este campo es la válvula de escape.
  francoCaveat?: string;
  // FASE B sobreprecio — hallazgo determinístico inyectado post-LLM (NO lo
  // devuelve el modelo). FUENTE ÚNICA de la desviación precio/m² vs mediana
  // comunal: lo lee el chip del hero y se narra en el párrafo (mata el bug
  // gemelo). Vive acá y NO en results.hallazgos porque su mediana es async
  // (ver HallazgoSobreprecio en este archivo). null si no hay dato de zona.
  hallazgoSobreprecio?: HallazgoSobreprecio | null;
  // F6 — versión del prompt con que se generó la prosa. Driver de la invalidación
  // lazy-on-open: si `promptVersion` !== PROMPT_VERSION_LTR, el análisis del owner la
  // regenera al abrir. Ausente ⇒ prosa pre-F6 (siempre stale). Espejo comparativa.
  promptVersion?: number;
}

// ─── STR — IA Análisis v2/v3 ──────────────────────────────────────
// Schema canónico STR alineado con doctrina analysis-voice-franco.
// E.3 (v3): el prompt podó los campos que la página post-E.2 NO renderiza
// (`siendoFrancoHeadline_*` — nadie lo mostraba — y los `pregunta` de sección —
// títulos de drawer hardcodeados). Esos campos quedan OPCIONALES para leer prosa
// v2 persistida sin romper (back-compat de lectura); la generación v3 los omite.
// El resto son strings únicos: la IA formatea cifras inline sin toggle CLP↔UF.
export interface AISectionSTRv2 {
  pregunta?: string;        // v2 legacy · v3 no lo emite (título de drawer hardcodeado)
  contenido: string;
  cajaAccionable: string;
}

export interface AIConvieneSTRv2 {
  pregunta?: string;            // opcional · fallback del título del hero
  respuestaDirecta: string;
  // v4 (FASE 2 dictamen) la PODÓ del schema: se generaba (≤22 palabras) y no se
  // renderizaba desde E.5 — tokens pagados en vano. El `titular` top-level la
  // reemplaza. Opcional para leer prosa ≤v3 persistida sin romper.
  veredictoFrase?: string;
  reencuadre: string;
  cajaAccionable: string;
  /** v22 (22-sep-2026): la ACCIÓN dentro de «Lo que haría yo». Vivía en `vsLTR.estrategiaSugerida`
   *  hasta que la comparación con el largo se retiró de STR; las filas ≤v21 la traen allá. */
  estrategiaSugerida?: string;
}

/** Legacy (≤v21): la sección «STR vs LTR» de la prosa. v22 no la genera; se lee de filas viejas. */
export interface AIVsLtrSTRv2 {
  pregunta?: string;            // v2 legacy · v3 no lo emite (título de drawer hardcodeado)
  contenido: string;
  estrategiaSugerida: string;   // recomendación con número
  cajaAccionable: string;
}

// STRVerdict canónico vive en `lib/engines/short-term-engine.ts` — esto es alias
// para evitar acoplamiento del consumer del schema IA al motor. Si los tipos
// divergen, re-export desde aquí.
import type { STRVerdict as STRVerdictEngine } from "./engines/short-term-engine";
export type STRVerdict = STRVerdictEngine;

export interface AIAnalysisSTRv2 {
  // FASE 2 rediseño Dictamen (v4): titular de portada — mismo contrato que el
  // LTR (types AIAnalysisV2.titular). Regla propia STR: NUNCA lidera con la
  // comparación contra arriendo largo (§1.ter, decisión B-extendida 25-ago).
  titular?: string | null;
  // v2 legacy · v3 NO lo emite (nunca se renderizó — solo mock en /demo). Opcional
  // para leer prosa v2 persistida sin romper.
  siendoFrancoHeadline_clp?: string;
  siendoFrancoHeadline_uf?: string;
  conviene: AIConvieneSTRv2;
  rentabilidad: AISectionSTRv2;
  vsLTR?: AIVsLtrSTRv2;
  operacion: AISectionSTRv2;
  largoPlazo: AISectionSTRv2;
  riesgos: AISectionSTRv2;
  // Commit E.2 · 2026-05-13 — campo único de veredicto. Antes coexistían
  // `engineSignal` y `francoVerdict` con divergencia opcional + rationale
  // que la UI renderizaba como caja "Franco diverge del motor". La doctrina
  // post-E.2 colapsa a un solo veredicto del motor; la IA narra, no contradice.
  veredicto: STRVerdict;
  // Audit-only NO renderizado. Si la IA cree que el motor está mal calibrado,
  // lo reporta acá para revisión humana sin contradecir al usuario.
  francoCaveat?: string;
  // F6 — versión del prompt con que se generó la prosa. Driver de la invalidación
  // lazy-on-open: si `promptVersion` !== PROMPT_VERSION_STR, el análisis del owner la
  // regenera al abrir. Ausente ⇒ prosa pre-F6 (siempre stale). Espejo comparativa.
  promptVersion?: number;
  /** Residuo persistido (goal retry por campo, 05-sep-2026): guards que quedaron en rojo
   *  al agotar los reintentos quirúrgicos, con su campo. Espejo de `_cifrasFueraDeInput`
   *  en LTR. Ausente ⇒ prosa limpia (o anterior al goal). NO se renderiza. */
  _residuoGuards?: { guard: string; campo: string }[];
}

// ─── Comparativa Ambas — IA narrativa "Cuál te conviene" (Fase C · Plan C) ──
// Schema canónico para la prosa del landing unificado de modalidad=Ambas. Fase C
// reduce la prosa a APERTURA (motor) + 3 MOVIMIENTOS (IA): la pirámide diferencial
// (comparativa-findings.ts) ya argumenta las cifras, así que la prosa narra solo lo
// que las cards no pueden — el perfil, la migración y la condición.
//   apertura (motor)  — fraseCanonica del #1 diferencial, coherente con los 4 estados
//   1. quienDeberiasSer — para quién es cada modalidad (perfil, sin recitar cards)
//   2. switchPath        — viabilidad y costo de migrar LTR↔STR a futuro
//   3. cierre            — la CONDICIÓN ("esto se sostiene si…") + costo emocional; la
//                          POSICIÓN de Franco vive como caja en el hero, la prosa NO la duplica
// Persistencia: cacheada en `ltr.results.comparativaAI` (jsonb) con `promptVersion`;
// invalidación lazy-on-open (la página del owner regenera al abrir si quedó vieja).
export type RecomendacionModalidadAmbas =
  | "LTR_PREFERIDO"
  | "STR_VENTAJA_CLARA"
  | "INDIFERENTE";

export interface AIAnalysisComparativa {
  // Apertura DETERMINÍSTICA (motor, Plan C · Fase C): fraseCanonica del #1
  // diferencial, coherente con los 4 estados. La escribe buildAperturaComparativa,
  // no la IA. Legacy v0: `headline` (AI) — el renderer cae a `headline` cuando
  // `apertura` falta (prosa vieja sin regenerar).
  apertura?: string;
  headline?: string;                 // legacy v0 (AI) — fallback de render
  conviene: {
    quienDeberiasSer: string;
    switchPath: string;
    cierre: string;                  // condición + costo emocional (la posición vive en el hero)
    balance?: string;                // DEPRECADO (prosa v0) — ya no se genera ni renderiza
  };
  // Commit E.2 · 2026-05-13 — campo único de recomendación. Antes coexistían
  // `engineRecommendation`, `recomendacionFranco` y `recomendacionRationale`
  // con divergencia opcional. La doctrina post-E.2 colapsa a un solo valor:
  // el motor recomienda, la IA narra el matiz, no contradice.
  recomendacion: RecomendacionModalidadAmbas;
  // Fase C — versión del prompt con que se generó la prosa. Driver de la
  // invalidación lazy-on-open: si `promptVersion` !== PROMPT_VERSION_AMBAS, la
  // página del owner la regenera al abrir. Ausente ⇒ prosa v0 (siempre stale).
  promptVersion?: number;
  // Audit-only NO renderizado. Si la IA cree que la recomendación del motor
  // es incorrecta, lo reporta acá para revisión humana.
  francoCaveat?: string;
}

export interface Analisis {
  id: string;
  user_id: string;
  nombre: string;
  comuna: string;
  ciudad: string;
  direccion: string | null;
  tipo: string;
  dormitorios: number;
  banos: number;
  superficie: number;
  antiguedad: number;
  precio: number;
  arriendo: number;
  gastos: number;
  contribuciones: number;
  score: number;
  desglose: Desglose;
  resumen: string;
  results?: FullAnalysisResult;
  input_data?: AnalisisInput;
  is_premium?: boolean;
  created_at: string;
  // Discriminador LTR/STR (columna SQL, migración 20260510). Presente en las
  // filas reales; opcional en el tipo por back-compat con lecturas legacy.
  tipo_analisis?: "long-term" | "short-term" | null;
  // Enlace de subordinación AMBAS (migración 20260715). Ambas filas del par
  // comparten `ambas_group_id`; `ambas_role` marca el lado. NULL = suelto.
  ambas_group_id?: string | null;
  ambas_role?: "ltr" | "str" | null;
  // Fase D (migración 20260717). Desbloqueo del informe íntegro de los hijos del
  // par: NULL = hijos en resumen (owner sin unlock); timestamptz = grupo
  // desbloqueado (hijos íntegros). Flipeada por payments/confirm (product
  // 'unlock') sobre ambas filas del grupo. No aplica a análisis sueltos.
  ambas_unlocked_at?: string | null;
  // Vía de cobro del análisis (migración charge_mode, espejo de ChargeMode del
  // pipeline). Escrita al crear por /api/analisis y /api/analisis/short-term;
  // NULL = histórico pre-migración (o fila locked pre-pago). Gatea el CTA
  // post-análisis welcome ('welcome' + dueño).
  // 'invierte' (18-nov-2026): los detalles que abre quien firmó la orden de Invierte con Franco, sin gastar créditos.
  charge_mode?: "welcome" | "paid" | "subscription" | "admin" | "anon_cap" | "invierte" | null;
}
