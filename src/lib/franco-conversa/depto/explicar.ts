// ─────────────────────────────────────────────────────────────────────────────
// EXPLICAR EL INFORME (rediseño del 08-dic-2026; archivo aprobado «franco-en-el-depto-situaciones-y-respuestas.md» › «Explicar el
// informe» y «El paso que sigue»). Puro, cero tokens. Cada respuesta dice el dato y qué significa, en dos frases como máximo; cuando dice
// que algo conviene o no, la razón va en la misma frase; cuando el arriendo no alcanza, «tienes que poner». Las cifras son las de la
// pantalla (`DeptoAbierto.cifras`/`num`) y lo que las explica sale del mismo motor (`DeptoAbierto.expl`).
//
// EL RIESGO MENOR (propuesta, para que Fabrizio la apruebe): lo que pesa en contra es MENOR cuando el depto se paga solo (lo que queda al
// mes es 0 o más) Y su precio por m² no pasa en más de 10 % la mediana de su comuna (`SOBREPRECIO_GATE_UMBRAL_PCT`, el mismo umbral con
// que el motor lleva a BUSCAR OTRA un depto caro que no se paga). Si se cumplen las dos, Franco dice «No veo un riesgo grande» y nombra lo
// más débil; si no, el riesgo es el que no se cumple (si fallan las dos, el que más pesa en el motor).
//
// EL «78 % SOBRE LA MEDIANA»: el motor compara el precio por m² del depto (sin estacionamiento) con la MEDIANA POR M² DE LOS DEPTOS DE SU
// COMUNA, del mismo universo (usados o nuevos; analysis.ts › buildPrecioVsComuna, sobreprecio-hallazgo.ts › refMediana). No son «los
// deptos parecidos de la zona»: la frase lo dice como es.
// ─────────────────────────────────────────────────────────────────────────────
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { SOBREPRECIO_GATE_UMBRAL_PCT } from "@/lib/sobreprecio-hallazgo";
import { pesosInforme, type DeptoAbierto } from "./depto-abierto";
import { OFERTAR_COPY } from "./ofertar";
import { nombreVeredicto as nombreDelArchivo, preguntaPorQue } from "./nombre-veredicto";
import { esVeredicto } from "@/lib/veredicto-etiqueta";
import { ARRIENDO_REAL } from "@/lib/analysis";
import { PLUSVALIA_PROYECCION_ANUAL } from "@/lib/plusvalia-proyeccion";

/** El umbral del riesgo menor (ver arriba). */
export const RIESGO_MENOR = { sobreprecioPct: SOBREPRECIO_GATE_UMBRAL_PCT, quedaMinima: 0 } as const;

/** «6,9 %» (desde «6,9%» o «6,9 %», o un número). */
export const pctFrase = (x: string | number): string => (typeof x === "number" ? `${x.toFixed(1).replace(".", ",")} %` : x.replace(/\s?%$/, " %"));
const pctEntero = (n: number) => (Number.isInteger(n) ? `${n} %` : pctFrase(n));
const nombreVeredicto = (v: string) => (esVeredicto(v) ? nombreDelArchivo(v) : v);

export const EXPLICAR_COPY = {
  subeMenosSug: "¿Y si sube menos, cuánto cambia?",
  parecidosSug: "Compáralo con otro",
  alcanzaSug: "¿Me alcanza?",
  ahoraSug: "¿Qué hago ahora?",
  gastosSug: "¿Qué gastos tiene?",
  rindeSug: "¿Cuánto rinde?",
  queVeSug: "¿Qué ve Franco?",
  riesgoSug: "¿Cuál es el mayor riesgo?",
  noVeoRiesgo: "No veo un riesgo grande en este",
  todaviaNoReviso: "Todavía no reviso este depto en detalle. Te aviso aquí cuando lo tenga.",
  traidoDeAfuera: "Este depto lo trajiste tú, así que solo tengo los datos que me diste.",
  muestroParecidos: "Te muestro parecidos que sí convienen.",
  conMasPie: "Con más pie o más plazo llega a convenir.",
  revisarEstado: "Lo que revisaría antes de decidir es el estado real del depto, que los números no ven.",
  ofertarInvertir: "Si quieres, yo armo la oferta con sus razones y la presento por ti.",
  pausaOfertar: (uf: number | null) => `Este depto está en pausa por tu acuerdo en el otro, así que todavía no armo el rango.${uf != null ? ` Lo que sí dice el informe: hasta UF ${miles(uf)} sigue conviniendo.` : ""}`,
  ahoraBuscar: "Por los números este no conviene: está caro para lo que se arrienda. Te muestro parecidos que sí convienen.",
  ahoraSinFirmar: "Si te convence, lo que sigue es invertir con Franco: yo gestiono la compra para que cierres en las mejores condiciones. Si no, te muestro parecidos.",
} as const;

type D = Pick<DeptoAbierto, "cifras" | "num" | "expl" | "veredicto" | "comuna" | "aFavor" | "enContra" | "oferta" | "pantalla" | "fuente" | "precioUF"> & Partial<Pick<DeptoAbierto, "supuestos">>;
const comunaDe = (d: D) => d.expl?.comuna?.trim() || d.comuna?.trim() || null;

// ── LAS CIFRAS ──────────────────────────────────────────────────────────────
export function frArriendo(d: D): string | null {
  if (!d.cifras.arriendo) return null;
  const quien = d.pantalla === "informe" || d.fuente === "informe" ? "El informe estima" : "Estimo";
  const r = d.expl?.arriendoRef;
  return r ? `${quien} ${d.cifras.arriendo} al mes, mirando ${miles(r.n)} deptos parecidos a ${miles(r.radioM)} metros.` : `${quien} ${d.cifras.arriendo} al mes.`;
}
export function frDividendo(d: D): string | null {
  if (!d.cifras.dividendo) return null;
  const k = d.expl?.credito;
  return k ? `${d.cifras.dividendo} al mes, con ${pctEntero(k.piePct)} de pie, a ${k.plazo} años y tasa de ${pctFrase(k.tasaPct)}.` : `El dividendo es ${d.cifras.dividendo} al mes.`;
}
export function frMes(d: D): string | null {
  const q = d.num.queda, a = d.cifras.arriendo, div = d.cifras.dividendo, g = d.cifras.gastos;
  if (q == null || !a || !div || !g) return null;
  return q >= 0
    ? `Te quedan ${pesosInforme(q)} al mes: el arriendo de ${a} paga el dividendo de ${div}${g.cuotaPie ? `, la cuota del pie de ${g.cuotaPie}` : ""} y ${g.total} de gastos.`
    : `Pones ${pesosInforme(q)} al mes de tu bolsillo: el arriendo de ${a} no alcanza para el dividendo de ${div}${g.cuotaPie ? `, la cuota del pie de ${g.cuotaPie}` : ""} más ${g.total} de gastos.`;
}
export function frRinde(d: D): string | null {
  if (!d.cifras.rinde) return null;
  const k = d.expl?.capRate, com = comunaDe(d);
  const base = `El arriendo de un año equivale al ${pctFrase(d.cifras.rinde)} de lo que cuesta`;
  return `${base}${k && com ? `; en ${com} lo normal es ${pctFrase(k.refPct)}` : ""}. Es solo por arriendo, antes de gastos y sin contar lo que suba de valor.`;
}
/** Las filas de «Tu flujo mensual» van sin artículo en la tabla; en la frase lo llevan («la mantención», «las contribuciones»). */
const ARTICULO: Record<string, string> = { "gastos comunes": "los gastos comunes", contribuciones: "las contribuciones", "mantención": "la mantención", "gestión del arriendo": "la gestión del arriendo", "cuota del crédito del pie": "la cuota del crédito del pie" };
const conArticulo = (k: string) => ARTICULO[k] ?? k;
/** Los días al año sin arrendatario, desde los meses de vacancia del informe (0,6 meses → 18 días). */
export const diasVacio = (meses: number) => Math.round((meses * 365) / 12);
/** LOS GASTOS AGRUPADOS (tanda 6, E2; prueba de Fabrizio en el informe de San Miguel, 10-dic-2026: la lista plana de siete filas se
 *  entendió mal y tuvo que preguntar dos veces más). Cuatro grupos con su suma y de qué se compone, en palabras fáciles: Contribuciones;
 *  Tiempo vacío (el arriendo que no entra + los gastos comunes de esos días); Cambiar de arrendatario (la comisión del corredor + la
 *  pintura y limpieza); Mantención; y la gestión del arriendo si el cálculo la incluye. Las cifras son las filas de «Tu flujo mensual»: el
 *  total calza con el informe. Sin los supuestos (Mis deptos sin motor), la lista de siempre. */
function gastosAgrupados(g: NonNullable<D["cifras"]["gastos"]>, s: NonNullable<D["supuestos"]>): string {
  const p = pesosInforme;
  const lineas: string[] = [];
  if (s.contribucionesMes > 0) lineas.push(`Contribuciones: ${p(s.contribucionesMes)}${s.contribucionesTrimestre ? `, las de ${p(s.contribucionesTrimestre)} al trimestre.` : "."}`);
  const vacio = s.vacancia + s.gastosComunesVacancia;
  if (vacio > 0) {
    const dias = s.vacanciaMeses != null ? diasVacio(s.vacanciaMeses) : null;
    lineas.push(`Tiempo vacío: ${p(vacio)}. ${dias != null ? `Supongo ${dias} días al año sin arrendatario: ` : "Los días sin arrendatario: "}el arriendo que no entra (${p(s.vacancia)}) y los gastos comunes que pagas esos días (${p(s.gastosComunesVacancia)}).`);
  }
  const cambio = s.corretaje + s.recambio;
  if (cambio > 0) lineas.push(`Cambiar de arrendatario: ${p(cambio)}. La comisión del corredor (${p(s.corretaje)}) y la pintura y limpieza para el que llega (${p(s.recambio)}); medio mes de arriendo cada 2 años, cada una.`);
  if (s.mantencion > 0) lineas.push(`Mantención: ${p(s.mantencion)}, para reparaciones.`);
  if (s.administracion > 0 && s.administracionPct != null) lineas.push(`Gestión del arriendo: ${p(s.administracion)}, el ${pctCalc(s.administracionPct)} del arriendo.`);
  const aparte = g.cuotaPie ? `Aparte del dividendo y de la cuota del pie (${g.cuotaPie}), son` : "Aparte del dividendo, son";
  return `${aparte} ${g.total} al mes:\n${lineas.map((l) => `· ${l}`).join("\n")}`;
}
export function frGastos(d: D): string | null {
  const g = d.cifras.gastos;
  if (!g || !g.filas.length) return null;
  if (d.supuestos) return gastosAgrupados(g, d.supuestos);
  // Tanda 5, decisión 1: el total es lo del depto (con la vacancia); el dividendo y la cuota del pie son financiamiento y van aparte,
  // nombrados. El informe no tiene una fila de total: Franco dice de qué se compone, de lo que más pesa a lo que menos.
  const partes = g.filas.map((r) => `${conArticulo(r.k)} (${r.v})`);
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0];
  const aparte = g.cuotaPie ? `Aparte del dividendo y de la cuota del pie (${g.cuotaPie}), son` : "Aparte del dividendo, son";
  return `${aparte} ${g.total} al mes: ${lista}.`;
}
export function frPartir(d: D): string | null {
  const p = d.cifras.partir;
  if (!p) return null;
  const pie = d.expl?.pieUF != null ? `UF ${miles(d.expl.pieUF)}` : p.pie;
  return p.puestaAPunto ? `${p.total}: el pie de ${pie}, los gastos de la compra y la puesta a punto.` : `${p.total}: el pie de ${pie} más los gastos de la compra.`;
}

// ── CADA GASTO Y CADA SUPUESTO, POR SU NOMBRE (tanda 4, B; regla de Fabrizio) ──────────────────────────────────────────────────────
// «Todo lo que el informe muestra o usa para calcular, Franco lo responde con la misma cifra y desde la misma fuente»: las filas de «Tu
// flujo mensual», sus subtítulos y el modal «Ver cómo se calcula» (DeptoAbierto.supuestos, del mismo motor). Lo que el motor no considera,
// Franco lo dice así: «El cálculo no incluye…». Antes: «¿cuánto consideras de administración del arriendo?» contestaba el arriendo
// ($977.000) y «¿cuánto consideras de gastos comunes?», el total de gastos.
export type SupuestoNombrado = "gastos_comunes" | "contribuciones" | "mantencion" | "administracion" | "seguros" | "vacancia" | "corretaje" | "recambio" | "tasa" | "alza_arriendo" | "plusvalia";
/** ¿Pregunta por UN gasto o supuesto por su nombre? `t` es la frase normalizada con espacios a los lados. */
export function supuestoNombrado(t: string): SupuestoNombrado | null {
  // «¿El barrio es seguro?» no es el seguro del crédito (tanda 4, capa pagada): «seguro» como adjetivo, tras «es / será / está», no cuenta.
  if (/ seguros | desgravamen | incendio /.test(t) || (/ seguro /.test(t) && !/ (es|sera|esta|son|parece|muy|mas|tan) seguro /.test(t))) return "seguros";
  if (/ administra\w*| gestion (del|de) arriendo | gestion del depto | (quien|que) lo administra /.test(t)) return "administracion";
  if (/ (gastos? comun\w*|ggcc|gc) /.test(t)) return "gastos_comunes";
  if (/ contribucion\w* /.test(t)) return "contribuciones";
  if (/ mantenci\w*| mantener | reparacion\w* /.test(t)) return "mantencion";
  if (/ vacanc\w*| (meses?|dias?) (vacio|vacia|desocupad\w*|sin arrendar|sin arrendatario)| vacio al ano | (queda|quede|quedar|esta) (vacio|vacia) | desocupad\w* /.test(t)) return "vacancia";
  if (/ corretaje | corredor | comision (por|para|de) arrendar\w*| conseguir arrendatario /.test(t)) return "corretaje";
  if (/ recambio | cambio de arrendatario | pintura | limpieza /.test(t)) return "recambio";
  if (/ (que|cual|cuanta|con que) tasa | la tasa | tasa de interes | interes del credito /.test(t) && !/ (otra|si|baja|bajan|sube|suben|subiera|bajara)( la| las)? tasas? /.test(t)) return "tasa";
  if (/ (alza|sube|subir|reajust\w*|aumenta\w*|crece\w*) (del |el |de )?arriendo| arriendo (sube|subira|se reajusta|crece|aumenta)/.test(t)) return "alza_arriendo";
  if (/ plusvalia | (sube|subira|sube de|gana) (de )?valor | valoriza\w* | cuanto (sube|vale) (el depto )?(en|a) (10|diez) /.test(t)) return "plusvalia";
  return null;
}
/** Como la pantalla (pct1 del informe: toFixed(1)), sin el «,0» y con el espacio de Franco. */
const pctCalc = (n: number) => `${n.toFixed(1).replace(".", ",").replace(/,0$/, "")} %`;
const mesesTxt = (n: number) => `${n.toString().replace(".", ",")} ${n === 1 ? "mes" : "meses"}`;
export const SUPUESTO_COPY = {
  ggcc: (completos: string | null, vac: string) => completos
    ? `Los gastos comunes son ${completos} al mes. Los paga el arrendatario, así que el cálculo te carga solo los meses que queda vacío: ${vac} al mes.`
    : `El cálculo te carga ${vac} al mes de gastos comunes: los de los meses que queda vacío; el resto lo paga el arrendatario.`,
  contribuciones: (trim: string, mes: string) => `Las contribuciones son ${trim} al trimestre; en el cálculo, ${mes} al mes.`,
  sinContribuciones: "El cálculo no le pone contribuciones a este depto.",
  mantencion: (v: string) => `El cálculo aparta ${v} al mes para mantención y reparaciones.`,
  administracion: (v: string, pct: number) => `El cálculo considera ${v} al mes de gestión del arriendo: ${pctCalc(pct)} del arriendo, los meses que está arrendado.`,
  sinAdministracion: (corretaje: string | null) => `El cálculo no incluye la administración del arriendo: supone que lo administras tú.${corretaje ? ` Sí incluye el corretaje para conseguir arrendatario: ${corretaje} al mes, prorrateado.` : ""}`,
  seguros: "El cálculo no incluye los seguros del crédito (desgravamen e incendio): el dividendo es solo capital e interés.",
  // E2 (tanda 6): qué es, cuánto es y de dónde sale, en una respuesta.
  vacancia: (meses: string, v: string, pct: string, dias: number, ggcc: string) => `Entre un arrendatario y otro el depto suele quedar un tiempo vacío: el cálculo supone ${dias} días al año (${meses}, el ${pct} del año). Esos días no entra el arriendo (${v} al mes, prorrateado) y los gastos comunes los pagas tú (${ggcc} al mes).`,
  corretaje: (v: string) => `Es lo que le pagas al corredor por conseguirte arrendatario. El cálculo supone medio mes de arriendo cada 2 años, cada vez que cambia el arrendatario: ${v} al mes, prorrateado.`,
  recambio: (v: string) => `Es dejar el depto listo para el que llega: pintura, limpieza y arreglos menores. El cálculo supone medio mes de arriendo cada 2 años: ${v} al mes, prorrateado. Es aparte de la comisión del corredor, que se calcula igual.`,
  tasa: (t: string, pie: string, plazo: number) => `La tasa es ${t}, con ${pie} de pie a ${plazo} años.`,
  alzaArriendo: () => `El cálculo sube el arriendo ${pctCalc(ARRIENDO_REAL * 100)} al año por sobre la inflación; los gastos y el dividendo quedan fijos en UF.`,
  plusvalia: (comuna: string | null) => `Para los próximos años el informe supone que sube ${pctCalc(PLUSVALIA_PROYECCION_ANUAL * 100)} al año, igual para todas las comunas${comuna ? `; ${comuna}` : ""}.`,
  /** Con la regla (16-dic-2026, decisión de Fabrizio): lo esperable en la comuna y que es una estimación conservadora. Ni la historia de la
   *  comuna ni de dónde sale lo esperable. */
  plusvaliaRegla: (comuna: string | null, g: string) => `Lo esperable${comuna ? ` en ${comuna}` : ""} es que suba ${g} al año sobre la UF, y con eso Franco decide si conviene. Es una estimación conservadora.`,
} as const;
/** La respuesta a un gasto o supuesto por su nombre. null = no está en los datos de esta pantalla (Mis deptos sin motor). */
export function frSupuesto(d: Pick<DeptoAbierto, "supuestos" | "expl"> & Partial<Pick<DeptoAbierto, "regla">>, k: SupuestoNombrado): string | null {
  const s = d.supuestos;
  if (k === "seguros") return SUPUESTO_COPY.seguros;
  if (k === "alza_arriendo") return SUPUESTO_COPY.alzaArriendo();
  if (k === "plusvalia") {
    if (d.regla?.esperable) return SUPUESTO_COPY.plusvaliaRegla(d.expl?.comuna ?? null, d.regla.esperable);
    const p = d.expl?.plusvalia;
    return SUPUESTO_COPY.plusvalia(p ? `en ${d.expl?.comuna ?? "la comuna"} viene subiendo ${pctCalc(p.comunaPct)} al año` : null);
  }
  if (k === "tasa") { const c = d.expl?.credito; return c ? SUPUESTO_COPY.tasa(pctCalc(c.tasaPct), pctEntero(c.piePct), c.plazo) : null; }
  if (!s) return null;
  switch (k) {
    case "gastos_comunes": return SUPUESTO_COPY.ggcc(s.gastosComunes != null && s.gastosComunes > 0 ? pesosInforme(s.gastosComunes) : null, pesosInforme(s.gastosComunesVacancia));
    case "contribuciones": return s.contribucionesMes > 0 && s.contribucionesTrimestre != null ? SUPUESTO_COPY.contribuciones(pesosInforme(s.contribucionesTrimestre), pesosInforme(s.contribucionesMes)) : SUPUESTO_COPY.sinContribuciones;
    case "mantencion": return SUPUESTO_COPY.mantencion(pesosInforme(s.mantencion));
    case "administracion": return s.administracionPct != null && s.administracion > 0 ? SUPUESTO_COPY.administracion(pesosInforme(s.administracion), s.administracionPct) : SUPUESTO_COPY.sinAdministracion(s.corretaje > 0 ? pesosInforme(s.corretaje) : null);
    case "vacancia": return s.vacanciaMeses != null ? SUPUESTO_COPY.vacancia(mesesTxt(s.vacanciaMeses), pesosInforme(s.vacancia), pctCalc((s.vacanciaMeses / 12) * 100), diasVacio(s.vacanciaMeses), pesosInforme(s.gastosComunesVacancia)) : null;
    case "corretaje": return SUPUESTO_COPY.corretaje(pesosInforme(s.corretaje));
    case "recambio": return SUPUESTO_COPY.recambio(pesosInforme(s.recambio));
  }
  return null;
}

// ── EL PORQUÉ ───────────────────────────────────────────────────────────────
/** «Desde UF X sí conviene» del capítulo III, si lo hay. */
const desdeUF = (d: D): number | null => (d.oferta?.tipo === "informe" && d.oferta.caso === "desde" ? d.oferta.uf : null);
export function frPorque(d: D): string | null {
  const v = d.veredicto;
  if (!v) return null;
  const q = d.num.queda, k = d.expl?.capRate, com = comunaDe(d), rinde = d.cifras.rinde;
  const rindeN = d.num.rindePct;
  if (v === "COMPRAR") {
    const cola = q == null ? "" : q >= 0 ? ` Además se paga solo: te quedan ${pesosInforme(q)} al mes.` : ` Eso sí, tienes que poner ${pesosInforme(q)} al mes.`;
    if (k && com && rinde && rindeN != null && rindeN >= k.refPct) return `Porque el arriendo de un año equivale al ${pctFrase(rinde)} de lo que cuesta, y en ${com} lo normal es ${pctFrase(k.refPct)}.${cola}`;
    if (q != null && q >= 0) return `Porque se paga solo: te quedan ${pesosInforme(q)} al mes.`;
    return d.aFavor ? `Porque pesa a favor ${d.aFavor}.${cola}` : null;
  }
  if (v === "AJUSTA SUPUESTOS") {
    const desde = desdeUF(d);
    const tras = desde != null ? ` Desde UF ${miles(desde)} sí conviene.` : d.oferta?.tipo === "informe" && d.oferta.caso === "sin_descuento" ? ` ${EXPLICAR_COPY.conMasPie}` : "";
    if (q != null && q < 0) return `Porque al precio publicado no cierra: pones ${pesosInforme(q)} al mes.${tras}`;
    return d.enContra ? `Porque al precio publicado pesa en contra ${d.enContra}.${tras}` : null;
  }
  // BUSCAR OTRA
  const sinSalida = d.oferta?.tipo === "informe" && d.oferta.caso === "sin_salida" ? " Ni con 10 % de rebaja llega a convenir." : "";
  if (k && com && rinde && rindeN != null && rindeN < k.refPct) return `Porque está caro para lo que se arrienda: rinde ${pctFrase(rinde)} y en ${com} lo normal es ${pctFrase(k.refPct)}.${sinSalida}`;
  if (q != null && q < 0) return `Porque no se paga solo: tienes que poner ${pesosInforme(q)} al mes.${sinSalida}`;
  return d.enContra ? `Porque pesa en contra ${d.enContra}.${sinSalida}` : null;
}

// ── EL RIESGO ───────────────────────────────────────────────────────────────
export type CasoRiesgo = "pone" | "caro" | "menor" | "sin_dato";
export function casoRiesgo(d: D): CasoRiesgo {
  const q = d.num.queda, sob = d.expl?.sobreprecio;
  const pone = q != null && q < RIESGO_MENOR.quedaMinima;
  const caro = !!sob && sob.pct > RIESGO_MENOR.sobreprecioPct;
  if (pone && caro) return d.expl?.adverso === "sobreprecio" ? "caro" : "pone";
  if (pone) return "pone";
  if (caro) return "caro";
  return q == null ? "sin_dato" : "menor";
}
export function frRiesgo(d: D): string | null {
  const x = d.expl, com = comunaDe(d);
  switch (casoRiesgo(d)) {
    case "pone": return `Que pones ${pesosInforme(d.num.queda!)} todos los meses. El mes que quede vacío pones además el dividendo completo.`;
    // EL 78 % (08-dic-2026, frase de Fabrizio): la cifra compara el precio por m² con la mediana de la comuna en el mismo universo, nunca
    // con «los parecidos». La frase queda tal cual.
    case "caro": return `Que está ${miles(Math.round(x!.sobreprecio!.pct))} % sobre lo normal en la comuna, comparando el precio por metro cuadrado. Si tienes que vender pronto, puedes recuperar menos de lo que pagaste.`;
    case "menor": {
      const p = x?.plusvalia;
      if (p && p.comunaPct < p.supuestoPct && com) return `${EXPLICAR_COPY.noVeoRiesgo}. Lo más débil es cuánto sube de valor: el informe supone ${pctFrase(p.supuestoPct)} al año y ${com} viene subiendo ${pctFrase(p.comunaPct)}. Si sube menos, ganas menos el día que vendas; lo que te queda al mes no cambia.`;
      const k = x?.capRate;
      if (k && d.cifras.rinde && d.num.rindePct != null && d.num.rindePct < k.refPct && com) return `${EXPLICAR_COPY.noVeoRiesgo}. Lo más débil es lo que rinde: ${pctFrase(d.cifras.rinde)} al año, y en ${com} lo normal es ${pctFrase(k.refPct)}.`;
      return `${EXPLICAR_COPY.noVeoRiesgo}: se paga solo${x?.sobreprecio ? " y su precio está en línea con su comuna" : ""}.`;
    }
    case "sin_dato": return null;
  }
}
/** «¿Y si sube menos, cuánto cambia?» (lámina 13c): lo del mes no cambia; al vender, cuánto menos con 1 punto menos al año. */
export function frSubeMenos(d: D): string | null {
  const s = d.expl?.subeMenos;
  if (!s) return null;
  return `Lo que te queda al mes no cambia: el arriendo y el dividendo no dependen de eso. Si sube 1 punto menos al año, al vender en ${s.anios} años recibes unos ${pesosInforme(s.menosCLP)} menos.`;
}

// ── ¿ME CONVIENE? Y LA SEGUNDA VEZ ─────────────────────────────────────────
export function frConviene(d: D): string | null {
  const v = d.veredicto, q = d.num.queda, k = d.expl?.capRate;
  if (!v) return null;
  if (v === "COMPRAR") {
    if (q != null && q < 0) return `Para el largo plazo, sí, pero tienes que poner ${pesosInforme(q)} al mes. Depende de si puedes poner eso todos los meses sin que te apriete.`;
    const rindeMas = k && d.num.rindePct != null && d.num.rindePct > k.refPct;
    return `Por los números, sí: ${q != null ? "se paga solo" : "dice Comprar"}${rindeMas ? " y rinde bastante más que su comuna" : ""}. ${EXPLICAR_COPY.revisarEstado}`;
  }
  if (v === "AJUSTA SUPUESTOS") {
    const desde = desdeUF(d);
    if (desde != null) {
      const neutro = d.expl?.flujoNeutroUF;
      const razon = neutro != null && desde <= neutro ? "porque a ese precio el arriendo alcanza a pagar el dividendo y los gastos" : "porque a ese precio los números te cierran";
      return `A este precio, no del todo. Desde UF ${miles(desde)} sí conviene, ${razon}.`;
    }
    const q = d.num.queda;
    const conMas = d.oferta?.tipo === "informe" && d.oferta.caso === "sin_descuento" ? ` ${EXPLICAR_COPY.conMasPie}` : "";
    if (q != null && q < 0) return `A este precio, no del todo: tienes que poner ${pesosInforme(q)} al mes.${conMas}`;
    return d.enContra ? `A este precio, no del todo: pesa en contra ${d.enContra}.${conMas}` : null;
  }
  return `Por los números, no: está caro para lo que se arrienda. ${EXPLICAR_COPY.muestroParecidos}`;
}
export const nombreDelVeredicto = nombreVeredicto;

// ── LO QUE SIGUE A CADA RESPUESTA (B · «el paso natural») ─────────────────────
/** Las sugerencias que siguen a una respuesta: el paso natural que abre ESA respuesta (no una lista fija). La lista entera va en el
 *  reporte del rediseño. `simula`: sin motor no se ofrece simular. */
export function sugerenciasTras(tema: string, d: D, simula: boolean): string[] {
  const v = d.veredicto;
  const porque = v ? preguntaPorQue(v) : null;
  const pie = simula ? "¿Y si pongo más pie?" : null;
  const ofertar = OFERTAR_COPY.sugerencia;
  const mes = "¿Cuánto me queda al mes?";
  const pone = d.num.queda != null && d.num.queda < 0;
  const xs: Array<string | null> = (() => {
    switch (tema) {
      case "arriendo": return [mes, EXPLICAR_COPY.rindeSug];
      case "dividendo": return [pie, mes];
      case "mes": return pone ? [pie, EXPLICAR_COPY.riesgoSug] : [porque, EXPLICAR_COPY.gastosSug];
      case "rinde": return [porque, mes];
      case "gastos": return [mes, EXPLICAR_COPY.riesgoSug];
      case "partir": return [EXPLICAR_COPY.alcanzaSug, pie];
      case "porque": return v === "COMPRAR" ? [EXPLICAR_COPY.riesgoSug, ofertar] : v === "AJUSTA SUPUESTOS" ? [ofertar, pie] : [EXPLICAR_COPY.parecidosSug, EXPLICAR_COPY.riesgoSug];
      case "riesgo": {
        const c = casoRiesgo(d);
        if (c === "pone") return [pie, ofertar];
        if (c === "caro") return [ofertar, EXPLICAR_COPY.parecidosSug];
        return d.expl?.subeMenos && d.expl.plusvalia && d.expl.plusvalia.comunaPct < d.expl.plusvalia.supuestoPct ? [EXPLICAR_COPY.subeMenosSug, ofertar] : [ofertar, EXPLICAR_COPY.parecidosSug];
      }
      case "sube_menos": return [ofertar, EXPLICAR_COPY.parecidosSug];
      case "conviene": return v === "COMPRAR" ? [EXPLICAR_COPY.riesgoSug, EXPLICAR_COPY.ahoraSug] : v === "AJUSTA SUPUESTOS" ? [ofertar, pie] : [EXPLICAR_COPY.parecidosSug];
      case "ofertar": return [EXPLICAR_COPY.ahoraSug, EXPLICAR_COPY.parecidosSug];
      case "lo_que_ve": return ["¿Dónde queda?", EXPLICAR_COPY.riesgoSug];
      case "donde": return [EXPLICAR_COPY.queVeSug, EXPLICAR_COPY.ahoraSug];
      case "puntaje": return [porque, EXPLICAR_COPY.riesgoSug];
      default: return [];
    }
  })();
  return xs.filter((s): s is string => !!s);
}
