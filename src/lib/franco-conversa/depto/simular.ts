// ─────────────────────────────────────────────────────────────────────────────
// FRANCO DENTRO DEL DEPTO, PARTE 2: SIMULAR CON EL MOTOR (06-dic-2026, encargo de Fabrizio; lámina 12b). Puro.
// Qué se simula: el pie (en UF, en pesos o en %; se responde en la forma que usó la persona), el precio (un monto o un % de rebaja), el
// plazo, la tasa, el subsidio a la tasa si el depto califica y otro arriendo. La frase escrita la lee el lector con su ficha cerrada
// (lector-sim.ts) o, de respaldo, las reglas de acá (`leerPedidos`); los toques no pasan por el modelo. El código valida los rangos, el
// servidor corre el MISMO motor del informe (misma UF, misma mediana, misma fecha: datos-servidor.ts › motorDeSimulacion) y la plantilla
// escribe. Nada de lo simulado cambia el informe, el mapa ni el perfil: solo «Sí, cámbialo» (pie y plazo) o una tasa preaprobada escriben
// en el perfil; el precio, el arriendo y el subsidio NUNCA (GUARDABLES). Lo fija el tier FRANCO-DEPTO §7.
// ─────────────────────────────────────────────────────────────────────────────
import type { RangoArriendo } from "./rango-arriendo";
import type { AnalisisInput, Veredicto } from "@/lib/types";
import { normal } from "@/lib/franco-conversa/base/zona";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { leerMonto } from "@/lib/asesoria/recorrido";
import { FINANCIAMIENTO_POR_DEFECTO, PLAZO_MAX, piePctDe, type Financiamiento } from "@/lib/tope/regla";
import { plazoDeEdad } from "@/lib/asesoria/capacidad";
import { TECHO_UF_SUBSIDIO } from "@/lib/constants/subsidio";
import type { DeptoAbierto } from "./depto-abierto";

// ── LO QUE SE PIDE ───────────────────────────────────────────────────────────
export type FormaPie = "uf" | "pesos" | "pct";
export type PedidoSim =
  | { k: "pie"; modo: "total" | "mas" | "menos"; valor: number; forma: FormaPie }
  /** «¿Y si pongo más pie?» sin cifra: Franco pide el monto con el campo guiado. */
  | { k: "pie_sin_cifra" }
  | { k: "precio"; modo: "total"; uf: number }
  | { k: "precio"; modo: "rebaja"; pct: number }
  | { k: "plazo"; anios: number }
  | { k: "tasa"; pct: number; pre: boolean }
  | { k: "subsidio" }
  /** Otro arriendo: un monto entero («en 900 mil»), uno más o menos («100 mil más») o un % arriba o abajo («10 % más»). */
  | { k: "arriendo"; modo: "total" | "mas" | "menos"; valor: number; forma: "pesos" | "pct" }
  | { k: "original" };

export type KindSim = "pie" | "precio" | "plazo" | "tasa" | "subsidio" | "arriendo";
/** LO QUE SE PUEDE GUARDAR EN EL PERFIL, Y NADA MÁS: el pie y el plazo (con «Sí, cámbialo») y la tasa (solo preaprobada). */
export const GUARDABLES: readonly KindSim[] = ["pie", "plazo", "tasa"];

/** Los cambios acumulados, ya en valores absolutos. */
export interface CambiosSim {
  /** `clp` (detalles de F, 08-dic-2026, punto 10): el pie en pesos, si la persona lo dijo en pesos —el mismo monto que muestra la
   *  simulación—, para que la frase de retomar lo diga en pesos y no en UF. */
  pie?: { uf: number; forma: "uf" | "pesos"; clp?: number } | { pct: number; forma: "pct" };
  precio?: { uf: number; forma: "uf" | "pct" };
  plazo?: number;
  tasa?: { pct: number; pre: boolean };
  subsidio?: true;
  arriendo?: number;
}
/** Lo que queda en el estado de la conversación (uno por depto: si cambia de depto, parte de cero). */
export interface SimDeptoEstado {
  clave: string;
  cambios: CambiosSim;
  /** Cómo lo dijo la persona, por cambio, en el orden en que los pidió (el título de la tarjeta). */
  frases: Partial<Record<KindSim, string>>;
  orden: KindSim[];
  /** Lo que se ofreció guardar en el último turno (el «Sí, cámbialo» guarda esto y nada más). */
  ofrecido?: KindSim[];
  /** El valor válido más cercano que Franco propuso tras un caso raro (el botón «Simular con …»). */
  propuesta?: PedidoSim | null;
}

// ── LA BASE DE LA SIMULACIÓN (la arma el servidor) ───────────────────────────
export interface SubsidioBase { califica: boolean; tasaConSubsidio: number; aplicado: boolean }
export interface CorridaSim {
  /** El depto con las cifras de la corrida, escritas como las escribe ESA pantalla. */
  depto: DeptoAbierto;
  /** El veredicto recalculado (sin el guardado del informe). */
  veredicto: Veredicto | null;
  score: number | null;
}
export interface MotorSim {
  /** El cuerpo del informe tal como se recalcula al abrirlo (o los datos fijos de Mis deptos, al precio publicado). */
  input: AnalisisInput;
  /** El precio publicado (el techo de «otro precio»). */
  publicadoUF: number;
  /** La UF de la corrida (la congelada del informe). */
  uf: number;
  subsidio: SubsidioBase | null;
  /** La corrida del informe sin cambios (para saber si el veredicto lo cambió la simulación o ya era distinto). */
  base: CorridaSim;
  /** Corre el motor con otro cuerpo. Síncrono: el motor es puro. */
  correr: (input: AnalisisInput) => CorridaSim;
  /** PARTE 4b: lo que se paga por deptos parecidos de la zona (los comparables del informe, rango-arriendo.ts). null sin comparables
   *  suficientes (menos de 5, o un depto de Mis deptos sin informe). */
  rangoArriendo?: RangoArriendo | null;
}
/** Lo que se sabe de la persona para los rangos: su edad (el plazo) y cuánto financia el banco (el pie mínimo). */
export interface PersonaSim { edad?: number; financiamiento?: Financiamiento }

// ── LAS FRASES (exactas; las fija el tier) ───────────────────────────────────
export const SIM_COPY = {
  motorInforme: "Lo calculé con el mismo motor del informe.",
  motorDepto: "Lo calculé con el mismo motor de esta página.",
  sumadoInforme: "Lo sumé a lo que ya habías cambiado, con el mismo motor del informe.",
  sumadoDepto: "Lo sumé a lo que ya habías cambiado, con el mismo motor de esta página.",
  original: "Listo, volví a las cifras del informe.",
  originalDepto: "Listo, volví a las cifras de esta página.",
  nadaQueVolver: "Ya estás viendo las cifras originales.",
  guardarSi: "Sí, cámbialo",
  guardarNo: "Era solo una prueba",
  guardado: (que: string) => `Listo, dejé ${que} en tu perfil.`,
  noGuardado: "Bien, no cambié nada en tu perfil.",
  ofertar: "Si quieres ofertar por él, yo gestiono la compra.",
  /** Pie entre 10 y 20 %: se simula y se avisa en una frase (decisión de Fabrizio, 06-dic-2026). */
  pocosBancos: "aunque pocos bancos financian más del 80 % del precio.",
  /** La salida de un caso raro sin propuesta (ninguna negativa termina sin salida, parte 2b). */
  otraCosa: "Sí puedo simular otra tasa, otro pie u otro plazo.",
  /** Cuando la simulación sube el arriendo, de dónde sale el de la pantalla (parte 3). */
  arriendoInforme: (base: string) => `El informe lo estima en ${base} con deptos parecidos.`,
  /** PARTE 4b: el arriendo fuera de lo que se paga en la zona (los comparables del informe) y la tasa fuera de lo que dan los bancos. */
  arriendoFuera: (min: string, max: string, base: string) => `Los deptos parecidos de la zona se arriendan entre ${min} y ${max}. El informe estima ${base} para este.`,
  arriendoSinComparables: (base: string) => `No tengo suficientes arriendos de deptos parecidos cerca para decir cuánto se paga en la zona. El informe estima ${base} para este.`,
  tasaFuera: (pedida: string, hoy: string) => `Una tasa de ${pedida} está fuera de lo que dan los bancos. El informe usa ${hoy}.`,
  arriendoDepto: (base: string) => `Lo estimo en ${base} con deptos parecidos.`,
  // Tanda 5, decisión 6: sin monto, dos botones (25 % y 30 %) y la persona puede escribir otro.
  pidePie: (pie: string) => `Hoy el pie es ${pie}. ¿Lo pruebo con uno de estos o con otro monto que escribas?`,
  sinMotor: "Para este depto todavía no puedo simular: me faltan sus datos fijos.",
  volverOriginal: "Vuelve al original",
  /** Lo pedido (o lo propuesto) es lo que ya se ve: no hay tarjeta vacía ni botón que no cambia nada. */
  igualInforme: "Es el que ya usa el informe, así que las cifras no cambian.",
  igualDepto: "Es el que ya usa esta página, así que las cifras no cambian.",
  igualSim: "Es el que ya estás viendo, así que las cifras no cambian.",
  /** Lo simulado cae justo en las cifras de base: es volver al original. */
  vuelveBase: "Con eso quedas en las cifras del informe.",
  vuelveBaseDepto: "Con eso quedas en las cifras de esta página.",
} as const;

/** ¿Los cambios llevan al mismo cálculo? (lo que el motor recibe: precio, pie, plazo, tasa y arriendo). */
export function mismoCalculo(a: CambiosSim, b: CambiosSim, m: MotorSim): boolean {
  const x = inputConCambios(a, m), y = inputConCambios(b, m);
  const cerca = (p: number, q: number) => Math.abs(p - q) < 1e-6;
  // Media UF de tolerancia en el precio (el del informe puede traer decimales: UF 11.851,51 se ve y se publica como UF 11.852).
  return Math.abs(x.precio - y.precio) < 0.5 && cerca(x.piePct, y.piePct) && x.plazoCredito === y.plazoCredito && cerca(x.tasaInteres, y.tasaInteres) && Math.abs(x.arriendo - y.arriendo) < 1;
}

// ── FORMATOS ─────────────────────────────────────────────────────────────────
const ufTxt = (n: number) => `UF ${miles(n)}`;
const pesosTxt = (n: number) => `$${miles(n)}`;
/** «4,1 %» o «30 %». */
export const pctTxt = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { maximumFractionDigits: 1 })} %`;
const anios = (n: number) => `${n} años`;

// ── LAS REGLAS (respaldo del lector) ─────────────────────────────────────────
const NUM = String.raw`(?:\$\s*)?(?:uf\s*)?\d[\d.,]*(?:\s*(?:millones|millon|mm|palos|mil|lucas))?(?:\s*(?:uf|pesos))?`;
const numeroDe = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

/** Un monto escrito («UF 200», «200 uf», «$30.000.000», «30 millones», «900 mil») en UF o en pesos. */
function monto(s: string): { valor: number; unidad: "UF" | "$" } | null {
  const m = leerMonto(s.trim(), null);
  return m && m.valor > 0 ? { valor: m.valor, unidad: m.unidad } : null;
}

/** LO QUE PIDE LA FRASE, POR REGLAS. Vacío si no es una simulación. Puede traer más de un cambio («con 30 % de pie a 25 años»). */
export function leerPedidos(texto: string): PedidoSim[] {
  const t = ` ${normal(texto).replace(/[¿?¡!;:]/g, " ").replace(/\s+/g, " ")} `;
  if (/ (vuelve|volver|vuelvo|regresa) (al|a lo|a las cifras del?) (original|informe|inicio)| como estaba | deshaz| borra (la|lo|las) (simulacion|cambios)| sin (los )?cambios /.test(t)) return [{ k: "original" }];
  const out: PedidoSim[] = [];
  // EL SUBSIDIO
  if (/subsidio/.test(t)) out.push({ k: "subsidio" });
  // EL PLAZO: «a 25 años», «plazo de 20», «en 20 años» (no «tengo 35 años»).
  const pl = t.match(/ (?:a|en|con|plazo(?: de)?|credito a) (\d{1,2}) anos /) ?? t.match(/ plazo (?:de )?(\d{1,2}) /);
  if (pl && !/ tengo \d{1,2} anos /.test(t)) out.push({ k: "plazo", anios: Number(pl[1]) });
  // LA TASA: «tasa 4 %», «tasa de 3,9», «al 4,5 %» con la palabra tasa.
  const ta = t.match(/ tasa (?:de |del |al |en |a )?(\d{1,2}(?:[.,]\d{1,2})?) ?%? /) ?? (/tasa/.test(t) ? t.match(/ (\d{1,2}(?:[.,]\d{1,2})?) ?% /) : null);
  if (ta) out.push({ k: "tasa", pct: numeroDe(ta[1]), pre: /preaprob|me aprobaron|me (la )?dieron|me ofrecieron|aprobada/.test(t) });
  // EL ARRIENDO, como el precio: un monto («si lo arriendo en 900 mil»), uno más o menos («en 100 mil más») o un % arriba o abajo («en 10 %
  // más», «si el arriendo baja 5 %»). «Si baja a 600 mil» es el monto entero.
  if (/ arriend/.test(t)) {
    const aEntero = / (baja|bajara|sube|subiera|cae|cayera) a /.test(t);
    const dir: "mas" | "menos" | null = aEntero ? null : / (menos|baja|bajara|bajo|cae|cayera|barato) /.test(t) ? "menos" : / (mas|sube|subiera|subo|alto|caro) /.test(t) ? "mas" : null;
    const pc = t.match(/ (\d{1,3}(?:[.,]\d)?) ?(?:%|por ?ciento) /);
    const ar = t.match(new RegExp(String.raw` (?:arriend\w*|baja|bajara|sube|subiera) (?:en|a|de|por|a unos|en unos)? ?(${NUM}) `));
    if (pc && dir) out.push({ k: "arriendo", modo: dir, valor: numeroDe(pc[1]), forma: "pct" });
    else if (ar && !pc) { const m = monto(ar[1]); if (m && m.unidad === "$" && m.valor >= 10_000) out.push({ k: "arriendo", modo: dir ?? "total", valor: m.valor, forma: "pesos" }); }
  }
  // EL PIE
  if (/ pie /.test(t) || / (pongo|pusiera|pago|pagara|pagando) (mas|menos)? ?(uf|\$|\d)/.test(t) && !/ (lo compro|precio|rebaj|descuento|arriend)/.test(t)) {
    const modo: "total" | "mas" | "menos" = / mas /.test(t) && !/ mas de pie de /.test(t) ? "mas" : / menos /.test(t) ? "menos" : "total";
    const pct = t.match(/ (\d{1,3}(?:[.,]\d)?) ?(?:%|por ?ciento) (?:de )?pie | pie (?:de |del |al )?(\d{1,3}(?:[.,]\d)?) ?(?:%|por ?ciento) /);
    const cifra = t.match(new RegExp(String.raw` (${NUM}) (?:mas |menos |adicionales |extra )?(?:de |en |para el )?(?:pie|al pie) `)) ?? t.match(new RegExp(String.raw` pie (?:de |con |en )?(${NUM}) `)) ?? t.match(new RegExp(String.raw` (?:pongo|pusiera|pago|pagara) (?:mas |menos )?(${NUM}) `));
    if (pct) out.push({ k: "pie", modo, valor: numeroDe(pct[1] ?? pct[2]), forma: "pct" });
    else if (cifra) { const m = monto(cifra[1]); if (m) out.push({ k: "pie", modo, valor: m.valor, forma: m.unidad === "UF" ? "uf" : "pesos" }); }
    else if (modo === "mas" || /(mas|otro|cambi|subo|subiera) .*pie|pie mas/.test(t)) out.push({ k: "pie_sin_cifra" });
  }
  // EL PRECIO: «si me rebajan 5 %», «con 3 % de descuento», «si lo compro en UF 2.300», «a UF 2.300», «por 2.300 UF».
  if (!out.some((p) => p.k === "pie" || p.k === "arriendo")) {
    const reb = t.match(/ (\d{1,2}(?:[.,]\d)?) ?(?:%|por ?ciento) (?:de )?(?:rebaja|descuento|menos)| (?:rebaj\w*|descuento de|bajan|bajaran|bajara|dejan en menos) (\d{1,2}(?:[.,]\d)?) ?(?:%|por ?ciento) /);
    const pre = t.match(new RegExp(String.raw` (?:compro|comprara|comprarlo|compraria|precio|pago|pagara|cuesta|costara|en|a|por) (?:en |a |de |por )?(uf ?\d[\d.,]*|\d[\d.,]* ?uf) `));
    if (reb) out.push({ k: "precio", modo: "rebaja", pct: numeroDe(reb[1] ?? reb[2]) });
    else if (pre && !/ arriend| tasa /.test(t)) { const m = monto(pre[1]); if (m && m.unidad === "UF") out.push({ k: "precio", modo: "total", uf: m.valor }); }
  }
  return out;
}

// ── LOS RANGOS ───────────────────────────────────────────────────────────────
/** Un caso raro: la frase de por qué y el valor válido más cercano (el botón lo simula). */
export interface CasoRaro { texto: string; propuesta: PedidoSim | null; boton: string | null }

const precioDe = (c: CambiosSim, m: MotorSim) => c.precio?.uf ?? m.input.precio;
export const piePctActual = (c: CambiosSim, m: MotorSim) => {
  const precio = precioDe(c, m);
  if (!c.pie) return m.input.piePct;
  return c.pie.forma === "pct" ? c.pie.pct : (c.pie.uf / precio) * 100;
};
const pieUFActual = (c: CambiosSim, m: MotorSim) => (precioDe(c, m) * piePctActual(c, m)) / 100;

/** El pie mínimo que pide el banco (lo que no financia), en %. */
export const pieMinimoPct = (p: PersonaSim) => piePctDe(p.financiamiento ?? (FINANCIAMIENTO_POR_DEFECTO as Financiamiento));
/** El plazo más largo: el que da la edad, o el de la regla. */
export const plazoMaximo = (p: PersonaSim) => (p.edad != null ? plazoDeEdad(p.edad) : PLAZO_MAX);
export const PLAZO_MIN = 5;
export const TASA_MIN = 2;
export const TASA_MAX = 10;
/** EL ARRIENDO SIN COMPARABLES (parte 4b, 07-dic-2026): el rango sale de los comparables del informe (`MotorSim.rangoArriendo`). Solo si
 *  no hay (menos de 5), queda el resguardo de la parte 3 —entre 50 % menos y 30 % más que el del informe; con 2,5 veces un depto de
 *  $389.000 simulado en $900.000 pasaba a COMPRAR con 11,9 %—, y la frase dice que faltan comparables, nunca «simulo». */
export const ARRIENDO_MIN_X = 0.5;
export const ARRIENDO_MAX_X = 1.3;
export const REBAJA_MAX_PCT = 30;
/** EL PIE QUE SE SIMULA (decisión de Fabrizio, 06-dic-2026): desde 10 % (financiamiento hasta 90 %, como el chat del mapa ofrece 80, 85 y
 *  90). Entre 10 y 20 % se simula y se avisa que pocos bancos financian más de 80 %; bajo 10 % es caso raro. */
export const PIE_MIN_SIM_PCT = 10;
export const PIE_BANCOS_PCT = 20;

/** El arriendo que pide, en pesos, sobre el de ese momento. */
export function arriendoDelPedido(p: Extract<PedidoSim, { k: "arriendo" }>, c: CambiosSim, m: MotorSim): number {
  const base = c.arriendo ?? m.input.arriendo;
  if (p.forma === "pct") return Math.round((base * (1 + (p.modo === "menos" ? -p.valor : p.valor) / 100)) / 1000) * 1000;
  return p.modo === "mas" ? base + p.valor : p.modo === "menos" ? base - p.valor : p.valor;
}

/** EL PIE QUE SE PIDE, en UF y en %, sobre el precio de ese momento. */
function pieDelPedido(p: Extract<PedidoSim, { k: "pie" }>, c: CambiosSim, m: MotorSim): { uf: number; pct: number } {
  const precio = precioDe(c, m);
  const actual = pieUFActual(c, m);
  const enUF = p.forma === "pct" ? (p.valor / 100) * precio : p.forma === "pesos" ? p.valor / m.uf : p.valor;
  if (p.forma === "pct" && p.modo === "total") return { uf: enUF, pct: p.valor };
  const uf = p.modo === "mas" ? actual + enUF : p.modo === "menos" ? actual - enUF : enUF;
  return { uf, pct: (uf / precio) * 100 };
}

/** ¿El pedido cabe en los rangos? null si sí; si no, la frase y la propuesta. */
export function casoRaro(p: PedidoSim, c: CambiosSim, m: MotorSim, persona: PersonaSim): CasoRaro | null {
  const precio = precioDe(c, m);
  switch (p.k) {
    case "pie": {
      const { uf, pct } = pieDelPedido(p, c, m);
      if (uf > precio + 0.5) return { texto: `Ese pie es más que el precio: el depto cuesta ${ufTxt(precio)}. Lo más que puedes poner es el precio entero, al contado.`, propuesta: { k: "pie", modo: "total", valor: 100, forma: "pct" }, boton: "Simular al contado" };
      const min = PIE_MIN_SIM_PCT;
      if (pct < min - 0.05) {
        const minUF = Math.ceil((precio * min) / 100);
        const dicho = p.forma === "pct" ? pctTxt(min) : p.forma === "pesos" ? pesosTxt(Math.ceil(minUF * m.uf / 1000) * 1000) : ufTxt(minUF);
        return { texto: `Los bancos financian como mucho el ${100 - min} % del precio, así que el pie mínimo para este depto es ${dicho}.`, propuesta: p.forma === "pct" ? { k: "pie", modo: "total", valor: min, forma: "pct" } : { k: "pie", modo: "total", valor: minUF, forma: "uf" }, boton: `Simular con ${dicho}` };
      }
      return null;
    }
    case "plazo": {
      const max = plazoMaximo(persona);
      if (p.anios > max) return { texto: persona.edad != null ? `Con tu edad, el banco presta hasta ${anios(max)}.` : `Los bancos prestan hasta ${anios(max)}.`, propuesta: { k: "plazo", anios: max }, boton: `Simular a ${anios(max)}` };
      if (p.anios < PLAZO_MIN) return { texto: `Los bancos no prestan a menos de ${anios(PLAZO_MIN)}.`, propuesta: { k: "plazo", anios: PLAZO_MIN }, boton: `Simular a ${anios(PLAZO_MIN)}` };
      return null;
    }
    case "tasa": {
      if (p.pct > TASA_MAX || p.pct < TASA_MIN) {
        // Sin botón (decisión de Fabrizio, 06-dic-2026): «Simular con 10 %» invita a simular un absurdo. El rango, en palabras.
        // Parte 4b: Franco habla del mercado, no de su herramienta (sin «simulo»).
        return { texto: SIM_COPY.tasaFuera(pctTxt(p.pct), pctTxt(m.input.tasaInteres)), propuesta: null, boton: null };
      }
      return null;
    }
    case "arriendo": {
      const base = m.input.arriendo;
      const clp = arriendoDelPedido(p, c, m);
      // PARTE 4b (corrección de Fabrizio): dentro de lo que se paga por deptos parecidos de la zona, se simula; fuera, Franco dice ese
      // rango y el arriendo del informe, y no simula. Sin botón, como la tasa. Con $1.000 de holgura por el redondeo del %.
      const r = m.rangoArriendo;
      if (r) {
        if (clp > r.max + 1000 || clp < r.min - 1000) return { texto: SIM_COPY.arriendoFuera(pesosTxt(r.min), pesosTxt(r.max), pesosTxt(base)), propuesta: null, boton: null };
        return null;
      }
      if (clp > base * ARRIENDO_MAX_X + 1000 || clp < base * ARRIENDO_MIN_X - 1000) return { texto: SIM_COPY.arriendoSinComparables(pesosTxt(base)), propuesta: null, boton: null };
      return null;
    }
    case "precio": {
      const nuevo = p.modo === "total" ? p.uf : m.publicadoUF * (1 - p.pct / 100);
      if (nuevo > m.publicadoUF + 0.5) return { texto: `Eso es más de lo que piden: está publicado en ${ufTxt(m.publicadoUF)}.`, propuesta: { k: "precio", modo: "total", uf: m.publicadoUF }, boton: `Simular con ${ufTxt(m.publicadoUF)}` };
      if (nuevo < m.publicadoUF * (1 - REBAJA_MAX_PCT / 100) - 0.5) return { texto: `Una rebaja de más del ${REBAJA_MAX_PCT} % no es realista para este depto.`, propuesta: { k: "precio", modo: "rebaja", pct: REBAJA_MAX_PCT }, boton: `Simular con ${REBAJA_MAX_PCT} % de rebaja` };
      return null;
    }
    case "subsidio":
      if (!m.subsidio) return { texto: "Para este depto no tengo cómo calcular el subsidio.", propuesta: null, boton: null };
      if (m.subsidio.aplicado) return { texto: `Este depto ya está calculado con la tasa con subsidio, ${pctTxt(m.input.tasaInteres)}.`, propuesta: null, boton: null };
      if (!m.subsidio.califica) return { texto: precio > TECHO_UF_SUBSIDIO ? `El subsidio a la tasa es para deptos nuevos de hasta ${ufTxt(TECHO_UF_SUBSIDIO)}, y este cuesta ${ufTxt(precio)}. ${SIM_COPY.otraCosa}` : `El subsidio a la tasa es solo para deptos nuevos en primera venta, y este es usado. ${SIM_COPY.otraCosa}`, propuesta: null, boton: null };
      return null;
    default:
      return null;
  }
}

// ── APLICAR ──────────────────────────────────────────────────────────────────
/** Cómo lo dijo, para el título de la tarjeta («con UF 200 más de pie», «a 25 años»). */
function fraseDe(p: Exclude<PedidoSim, { k: "pie_sin_cifra" } | { k: "original" }>, m: MotorSim): string {
  switch (p.k) {
    case "pie": {
      const v = p.forma === "pct" ? pctTxt(p.valor) : p.forma === "pesos" ? pesosTxt(p.valor) : ufTxt(p.valor);
      if (p.forma === "pct" && p.valor >= 100) return "al contado";
      return p.modo === "mas" ? `con ${v} más de pie` : p.modo === "menos" ? `con ${v} menos de pie` : `con pie de ${v}`;
    }
    case "precio": return p.modo === "total" ? `comprándolo en ${ufTxt(p.uf)}` : `con ${pctTxt(p.pct)} de rebaja`;
    case "plazo": return `a ${anios(p.anios)}`;
    case "tasa": return `con tasa de ${pctTxt(p.pct)}`;
    case "subsidio": return `con el subsidio a la tasa (${pctTxt(m.subsidio?.tasaConSubsidio ?? 0)})`;
    case "arriendo":
      if (p.forma === "pct") return `con el arriendo ${pctTxt(p.valor)} más ${p.modo === "menos" ? "bajo" : "alto"}`;
      return p.modo === "total" ? `arrendándolo en ${pesosTxt(p.valor)}` : `arrendándolo en ${pesosTxt(p.valor)} ${p.modo === "mas" ? "más" : "menos"}`;
  }
}

/** Suma el pedido a los cambios. Supone que ya pasó `casoRaro`. */
export function aplicarPedido(s: SimDeptoEstado, p: Exclude<PedidoSim, { k: "pie_sin_cifra" } | { k: "original" }>, m: MotorSim): SimDeptoEstado {
  const c: CambiosSim = { ...s.cambios };
  let k: KindSim;
  switch (p.k) {
    case "pie": {
      k = "pie";
      const { uf, pct } = pieDelPedido(p, c, m);
      c.pie = p.forma === "pct" ? { pct: Math.min(100, pct), forma: "pct" }
        : p.forma === "pesos" ? { uf, forma: "pesos", clp: Math.round((uf * m.uf) / 1000) * 1000 /* el mismo redondeo que la tarjeta de la simulación */ }
        : { uf, forma: p.forma } /* exacto: en pesos, 10 millones son 10 millones */;
      break;
    }
    case "precio": {
      k = "precio";
      const uf = p.modo === "total" ? p.uf : m.publicadoUF * (1 - p.pct / 100);
      c.precio = { uf, forma: p.modo === "total" ? "uf" : "pct" }; // exacto: el precio del informe puede traer decimales
      break;
    }
    case "plazo": k = "plazo"; c.plazo = p.anios; break;
    case "tasa": k = "tasa"; c.tasa = { pct: Math.round(p.pct * 100) / 100, pre: p.pre }; delete c.subsidio; break;
    case "subsidio": k = "subsidio"; c.subsidio = true; delete c.tasa; break;
    case "arriendo": k = "arriendo"; c.arriendo = Math.round(arriendoDelPedido(p, c, m)); break;
  }
  const frases = { ...s.frases, [k]: fraseDe(p, m) };
  // La tasa y el subsidio se pisan: queda el último.
  if (k === "tasa") delete frases.subsidio;
  if (k === "subsidio") delete frases.tasa;
  const orden = [...s.orden.filter((x) => x !== k && !(k === "tasa" && x === "subsidio") && !(k === "subsidio" && x === "tasa")), k];
  return { ...s, cambios: c, frases, orden, propuesta: null };
}

/** EL CUERPO CON LOS CAMBIOS (lo único que la simulación le cambia al motor). */
export function inputConCambios(c: CambiosSim, m: MotorSim): AnalisisInput {
  const precio = precioDe(c, m);
  const x: AnalisisInput = { ...m.input, precio, piePct: piePctActual(c, m) };
  if (c.plazo != null) x.plazoCredito = c.plazo;
  if (c.tasa) x.tasaInteres = c.tasa.pct;
  if (c.subsidio && m.subsidio) x.tasaInteres = m.subsidio.tasaConSubsidio;
  if (c.arriendo != null) x.arriendo = c.arriendo;
  return x;
}

// ── LA TARJETA (lámina 12b) ──────────────────────────────────────────────────
export interface FilaSim { k: string; antes: string; despues: string }
export interface TarjetaSim { titulo: string; filas: FilaSim[]; chip: string | null }

const pieEnForma = (pieUF: number, piePct: number, forma: FormaPie, uf: number) =>
  forma === "pct" ? pctTxt(piePct) : forma === "pesos" ? pesosTxt(Math.round((pieUF * uf) / 1000) * 1000) : ufTxt(Math.round(pieUF));

/** El título: lo que cambió, en el orden en que lo pidió, en mayúsculas («CON UF 200 MÁS DE PIE Y A 25 AÑOS»). */
export function tituloSim(s: SimDeptoEstado): string {
  const xs = s.orden.map((k) => s.frases[k]).filter((x): x is string => !!x);
  const t = xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
  return t.toLocaleUpperCase("es-CL");
}

/** SOLO LAS CIFRAS QUE CAMBIAN. `antes` es EXACTAMENTE lo que muestra la pantalla; `despues`, la corrida con los cambios, escrita igual. */
export function tarjetaSim(s: SimDeptoEstado, antes: DeptoAbierto, despues: CorridaSim, m: MotorSim): TarjetaSim {
  const c = s.cambios;
  const a = antes.cifras, d = despues.depto.cifras;
  const filas: FilaSim[] = [];
  const sum = (k: string, x: string | null | undefined, y: string | null | undefined) => { if (x && y && x !== y) filas.push({ k, antes: x, despues: y }); };
  if (c.precio) sum("Precio", ufTxt(m.input.precio), ufTxt(c.precio.uf));
  if (c.pie) {
    const forma: FormaPie = c.pie.forma;
    sum("Pie", pieEnForma((m.input.precio * m.input.piePct) / 100, m.input.piePct, forma, m.uf), pieEnForma(pieUFActual(c, m), piePctActual(c, m), forma, m.uf));
  } else if (c.precio) {
    sum("Pie", ufTxt(Math.round((m.input.precio * m.input.piePct) / 100)), ufTxt(Math.round(pieUFActual(c, m))));
  }
  if (c.plazo != null) sum("Plazo", anios(m.input.plazoCredito), anios(c.plazo));
  if (c.tasa || c.subsidio) sum("Tasa", pctTxt(m.input.tasaInteres), pctTxt(inputConCambios(c, m).tasaInteres));
  if (c.arriendo != null) sum("Arriendo", a.arriendo, d.arriendo);
  // Al contado no hay crédito: el dividendo pasa a $0 (la ficha lo deja en null cuando es 0).
  sum("Dividendo", a.dividendo, d.dividendo ?? (a.dividendo && piePctActual(c, m) >= 99.95 ? "$0" : null));
  // Lo que queda al mes, escrito como lo escribe cada pantalla (el informe con signo; la ficha de Mis deptos, como CuatroCifras).
  sum("Al mes", a.queda, d.queda);
  sum("Para partir", a.partir?.total, d.partir?.total);
  sum("Rinde", a.rinde, d.rinde);
  // EL CHIP: solo si la simulación cambia el veredicto (contra el que se ve Y contra el recalculado sin cambios).
  const vd = despues.veredicto;
  const chip = vd && vd !== antes.veredicto && vd !== m.base.veredicto ? `Pasa a ${vd}` : null;
  return { titulo: tituloSim(s), filas, chip };
}

/** «ese pie», «ese plazo», «ese pie y ese plazo», «esa tasa». */
export function queGuardar(ks: readonly KindSim[]): string {
  const xs = ks.map((k) => (k === "pie" ? "ese pie" : k === "plazo" ? "ese plazo" : "esa tasa"));
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

/** Lo que se ofrece guardar después de la tarjeta: el pie y el plazo pedidos ESTE turno; la tasa, solo si dijo que está preaprobada. */
export function guardablesDelTurno(pedidos: readonly PedidoSim[]): KindSim[] {
  const out: KindSim[] = [];
  for (const p of pedidos) {
    if (p.k === "pie" && !(p.forma === "pct" && p.valor >= 100)) out.push("pie");
    else if (p.k === "plazo") out.push("plazo");
    else if (p.k === "tasa" && p.pre) out.push("tasa");
  }
  return out.filter((k) => GUARDABLES.includes(k));
}

/** Lo que se escribe en el perfil al decir «Sí, cámbialo»: SOLO pie, plazo y tasa preaprobada. Nunca el precio, el arriendo ni el subsidio. */
export function valoresAGuardar(s: SimDeptoEstado, m: MotorSim): { pieUF?: number; plazo?: number; tasaPre?: number } {
  const out: { pieUF?: number; plazo?: number; tasaPre?: number } = {};
  for (const k of s.ofrecido ?? []) {
    if (!GUARDABLES.includes(k)) continue;
    if (k === "pie" && s.cambios.pie) out.pieUF = Math.round(pieUFActual(s.cambios, m));
    if (k === "plazo" && s.cambios.plazo != null) out.plazo = s.cambios.plazo;
    if (k === "tasa" && s.cambios.tasa?.pre) out.tasaPre = s.cambios.tasa.pct;
  }
  return out;
}

/** El pie de hoy escrito para pedir el nuevo («Hoy el pie es UF 2.634.»). */
export const pieDeHoy = (s: SimDeptoEstado | null, m: MotorSim) => ufTxt(Math.round(pieUFActual(s?.cambios ?? {}, m)));

/** Un estado vacío para un depto. */
export const simVacia = (clave: string): SimDeptoEstado => ({ clave, cambios: {}, frases: {}, orden: [] });

/** El estado de simulación que viaja por la pantalla, validado (nunca se confía en él). null si no se puede leer. */
export function simValida(x: unknown): SimDeptoEstado | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  if (typeof o.clave !== "string" || o.clave.length > 80 || !o.cambios || typeof o.cambios !== "object") return null;
  const c = o.cambios as Record<string, unknown>;
  const fin = (n: unknown, a: number, b: number) => typeof n === "number" && Number.isFinite(n) && n >= a && n <= b;
  const cambios: CambiosSim = {};
  const pie = c.pie as Record<string, unknown> | undefined;
  if (pie && pie.forma === "pct" && fin(pie.pct, 0, 100)) cambios.pie = { pct: pie.pct as number, forma: "pct" };
  else if (pie && (pie.forma === "uf" || pie.forma === "pesos") && fin(pie.uf, 0, 1e5)) cambios.pie = { uf: pie.uf as number, forma: pie.forma, ...(pie.forma === "pesos" && fin(pie.clp, 0, 1e11) ? { clp: pie.clp as number } : {}) };
  const pr = c.precio as Record<string, unknown> | undefined;
  if (pr && (pr.forma === "uf" || pr.forma === "pct") && fin(pr.uf, 1, 1e5)) cambios.precio = { uf: pr.uf as number, forma: pr.forma };
  if (fin(c.plazo, PLAZO_MIN, PLAZO_MAX)) cambios.plazo = c.plazo as number;
  const ta = c.tasa as Record<string, unknown> | undefined;
  if (ta && fin(ta.pct, TASA_MIN, TASA_MAX)) cambios.tasa = { pct: ta.pct as number, pre: ta.pre === true };
  if (c.subsidio === true) cambios.subsidio = true;
  if (fin(c.arriendo, 1, 1e9)) cambios.arriendo = c.arriendo as number;
  const KS: readonly KindSim[] = ["pie", "precio", "plazo", "tasa", "subsidio", "arriendo"];
  const orden = Array.isArray(o.orden) ? (o.orden as unknown[]).filter((k): k is KindSim => KS.includes(k as KindSim) && cambios[k as KindSim] !== undefined) : [];
  const fr = (o.frases ?? {}) as Record<string, unknown>;
  const frases: Partial<Record<KindSim, string>> = {};
  for (const k of orden) if (typeof fr[k] === "string" && (fr[k] as string).length <= 80) frases[k] = fr[k] as string;
  const ofrecido = Array.isArray(o.ofrecido) ? (o.ofrecido as unknown[]).filter((k): k is KindSim => GUARDABLES.includes(k as KindSim)) : undefined;
  const propuesta = o.propuesta && typeof o.propuesta === "object" ? pedidoValido(o.propuesta) : null;
  return { clave: o.clave, cambios, frases, orden, ...(ofrecido ? { ofrecido } : {}), propuesta };
}

/** Un pedido que viaja (la propuesta del caso raro) o que devuelve el lector, validado. */
export function pedidoValido(x: unknown): PedidoSim | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const n = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0 && v < 1e10;
  switch (o.k) {
    case "pie": return (o.modo === "total" || o.modo === "mas" || o.modo === "menos") && n(o.valor) && (o.forma === "uf" || o.forma === "pesos" || o.forma === "pct") ? { k: "pie", modo: o.modo, valor: o.valor as number, forma: o.forma } : null;
    case "pie_sin_cifra": return { k: "pie_sin_cifra" };
    case "precio": return o.modo === "total" && n(o.uf) ? { k: "precio", modo: "total", uf: o.uf as number } : o.modo === "rebaja" && n(o.pct) ? { k: "precio", modo: "rebaja", pct: o.pct as number } : null;
    case "plazo": return n(o.anios) && Number.isInteger(o.anios) ? { k: "plazo", anios: o.anios as number } : null;
    case "tasa": return n(o.pct) ? { k: "tasa", pct: o.pct as number, pre: o.pre === true } : null;
    case "subsidio": return { k: "subsidio" };
    case "arriendo": {
      if (n(o.clp)) return { k: "arriendo", modo: "total", valor: o.clp as number, forma: "pesos" }; // la forma de antes (estado viejo)
      const modo = o.modo === "mas" || o.modo === "menos" || o.modo === "total" ? o.modo : null;
      if (!modo || !n(o.valor) || (o.forma !== "pesos" && o.forma !== "pct")) return null;
      if (o.forma === "pct" && (modo === "total" || (o.valor as number) > 500)) return null; // «el arriendo en 10 %» no dice hacia dónde
      return { k: "arriendo", modo, valor: o.valor as number, forma: o.forma };
    }
    case "original": return { k: "original" };
    default: return null;
  }
}
