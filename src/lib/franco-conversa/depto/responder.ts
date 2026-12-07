// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO RESPONDE DENTRO DEL DEPTO, PARTE 1 (06-dic-2026, encargo de Fabrizio; FASE 0 franco-en-el-depto). Por código, con
// plantilla y cero tokens: en el modo depto la ruta no llama al lector ni al modelo. Una idea por mensaje, dos frases como máximo;
// «Rinde X % al año, antes de gastos», nunca «cap rate»; nada de asesoría. Las cifras son las de `DeptoAbierto` (las de la pantalla).
// Lo que es de las partes 2 a 4 (simular con el motor, preguntas libres y comparar, ofertar) tiene una sola frase: FUERA_DE_ALCANCE.
// La conversación es UNA con la del mapa (mismo estado): este módulo solo suma lo del depto (saludado, sugerencias preguntadas, la
// puerta 2 ofrecida). Puro: lo fija el tier FRANCO-DEPTO.
// ─────────────────────────────────────────────────────────────────────────────
import { perfilTope, type Decision } from "@/lib/franco-conversa/base/decidir";
import type { ClaveDato, EstadoConversacion, Evento, Opcion } from "@/lib/franco-conversa/base/estado";
import { calcularTope, type PerfilTope } from "@/lib/franco-conversa/base/tope";
import { leerMonto } from "@/lib/asesoria/recorrido";
import { claveSugerencia, esSugerencia } from "@/lib/franco-conversa/base/sugerencias";
import { normal } from "@/lib/franco-conversa/base/zona";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, YA_EN_MIS_DEPTOS } from "@/lib/franco-conversa/base/puertas";
import { pesosInforme, type DeptoAbierto, type TarjetaPublica } from "./depto-abierto";
import { aplicarPedido, casoRaro, PIE_BANCOS_PCT, guardablesDelTurno, inputConCambios, leerPedidos, mismoCalculo, pieDeHoy, queGuardar, SIM_COPY, simVacia, tarjetaSim, valoresAGuardar, type KindSim, type MotorSim, type PedidoSim, type SimDeptoEstado, type TarjetaSim } from "./simular";

/** La frase de lo que todavía no se responde aquí (partes 2 a 4, y lo que no se entiende). */
export const FUERA_DE_ALCANCE = "Eso todavía no puedo responderlo aquí.";
/** A4 (06-dic-2026): la frase de lo que no responde nunca queda sola; en la misma burbuja, lo que sí puede (y las sugerencias a la vista). */
export const PUEDO_DECIR = "Sí puedo decirte cuánto te queda al mes, qué gastos tiene o cuál es su mayor riesgo.";
export const FUERA_COMPLETO = `${FUERA_DE_ALCANCE} ${PUEDO_DECIR}`;
export const SALUDO_DEPTO = "Ya tienes este depto abierto. Pregúntame lo que quieras de él.";
/** Un depto que no es suyo: solo lo de su tarjeta. */
export const SOLO_TARJETA = "Ese depto no lo tienes abierto, así que solo te puedo decir lo de su tarjeta";

/** LAS TRES SUGERENCIAS (decisión de Fabrizio, 06-dic-2026: «Tres que ya responde»; parte 2: «¿Y si pongo más pie?» reemplaza a «¿Cuánto
 *  me queda al mes?»). La del veredicto lleva el del depto. */
export const SUGERENCIA_PIE = "¿Y si pongo más pie?";
export function sugerenciasDepto(d: Pick<DeptoAbierto, "veredicto">): string[] {
  return ["¿Cuál es el mayor riesgo?", SUGERENCIA_PIE, ...(d.veredicto ? [`¿Por qué dice ${d.veredicto}?`] : [])];
}
/** Un toque de sugerencia del depto, con cualquiera de los tres veredictos: la ruta no lo manda al lector (lo responden las reglas, a
 *  costo cero). `esSugerencia` solo conoce las del mapa; sin esto cada toque de «¿Y si pongo más pie?» pagaba una lectura de Haiku
 *  (lo cazó la revisión visual de la parte 2: 19 lecturas en un recorrido que no escribió una frase). */
export function esSugerenciaDepto(texto: string): boolean {
  const k = claveSugerencia(texto);
  return (["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"] as const).some((v) => sugerenciasDepto({ veredicto: v }).some((s) => claveSugerencia(s) === k));
}
/** ¿Esta frase la lee el lector de la simulación? Solo una frase ESCRITA (no un toque, ni el monto del campo guiado, ni una sugerencia,
 *  del mapa o del depto) que pide simular o que las reglas no ubican. La ruta le suma que haya llave y que el tope de costo lo deje. */
export function vaAlLectorSim(ev: Evento): boolean {
  if (ev.tipo !== "dice" || ev.guiado) return false;
  if (esSugerencia(ev.texto) || esSugerenciaDepto(ev.texto)) return false;
  if (leerPedidos(ev.texto).length > 0) return true;
  const t = temaDepto(ev.texto);
  return t == null || t === "simular";
}

/** Lo que la barra muestra además de los mensajes: un enlace (la puerta 2, la publicación, Mis deptos o el mapa). */
export interface EnlaceDepto { tipo: "invertir" | "publicacion" | "mis_deptos" | "mapa"; texto: string; href: string; nota?: string }

export type TemaDepto = "simular" | "ofertar" | "comparar" | "porque" | "riesgo" | "partir" | "gastos" | "rinde" | "dividendo" | "arriendo" | "mes" | "lo_que_ve" | "alcanza" | "donde" | "ahora" | "puntaje" | null;

/** EL TEMA DE LA FRASE. El orden importa: lo de las partes 2 a 4 va primero («¿y si pongo más pie?» no es «cuánto necesito de pie»). */
export function temaDepto(texto: string): TemaDepto {
  const t = ` ${normal(texto).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ")} `;
  if (/ y si | que pasa si | si (pongo|pago|bajo|subo|cambio|fuera|tuviera) | (mas|menos) pie | otro plazo | a \d+ anos | otra tasa | simul/.test(t)) return "simular";
  if (/ofert|ofrez|ofrec|negoci|rebaj|contraofert|regate/.test(t)) return "ofertar";
  if (/compar| el otro | otro depto | otros deptos | cual es mejor | mejor que | vs | rinde mas que /.test(t)) return "comparar";
  if (/ por ?que | porque /.test(t) && /dice|comprar|buscar|ajust|veredicto|conviene|nota|puntaje|score/.test(t)) return "porque";
  // La tarjeta de la simulación no lleva el puntaje (decisión de Fabrizio, 06-dic-2026): si lo pregunta, Franco lo dice.
  if (/puntaje|score|que nota|cuanto saca|de 100/.test(t)) return "puntaje";
  if (/riesgo|peligro|debil|lo malo|en contra|problema|preocup/.test(t)) return "riesgo";
  if (/partir|para empezar|necesito para|cuanto necesito|plata (inicial|de entrada)|inversion inicial|cuanto pongo|dia 1| el pie /.test(t)) return "partir";
  if (/gasto|contribuc|mantenc|vacanc|comunes|costos/.test(t)) return "gastos";
  if (/rind|rentab|cap rate|retorno|porcentaje/.test(t)) return "rinde";
  if (/dividendo|cuota/.test(t)) return "dividendo";
  if (/queda al mes|me queda|sobra|flujo|al mes|mensual/.test(t)) return "mes";
  if (/arriend/.test(t)) return "arriendo";
  if (/que ve|ves | viste|lectura|que dice la publicacion|lo que ve franco/.test(t)) return "lo_que_ve";
  if (/alcanza|me da para|mi renta|mi sueldo|puedo comprar/.test(t)) return "alcanza";
  if (/donde|ubica|direcc|enlace|link|publicacion|aviso/.test(t)) return "donde";
  if (/que hago|y ahora|ahora que|siguiente paso|como sigo|invertir|avanzar|lo compro|comprarlo|me lo compro/.test(t)) return "ahora";
  return null;
}

/** El contexto del turno: lo arma el servidor (datosDelDepto); el navegador no pone nada acá. */
export interface CtxDepto {
  depto: DeptoAbierto | TarjetaPublica;
  /** El motor del informe para simular (datos-servidor.ts › motorDeSimulacion); null si el depto no tiene datos fijos. */
  motor?: MotorSim | null;
  /** Lo guardado en el perfil (inv_perfiles): la renta, el pie, la edad y el financiamiento que la conversación no sabe. */
  perfilGuardado?: PerfilTope | null;
  /** La tasa y la UF del tope (leerConfigGuia), las mismas del mapa. */
  mercado?: { tasaPct: number; uf: number } | null;
  /** Lo que leyó el lector de simulación en la frase (su ficha cerrada); null o ausente = leen las reglas. */
  pedidos?: PedidoSim[] | null;
}

export interface DecisionDepto { estado: EstadoConversacion; decision: Decision; enlaces: EnlaceDepto[] }

const URL_MAPA = "/explorar";
const lst = (xs: readonly string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

/** «En el informe»: lo que la pantalla tiene que decir cuando falta el dato (en Mis deptos sin datos fijos del motor). */
const SIN_DATO = "Ese número todavía no lo tengo para este depto.";

/** La respuesta de un tema, sobre el depto abierto. Devuelve el texto y, si va, un enlace. */
export function respuestaDepto(tema: Exclude<TemaDepto, null>, d: DeptoAbierto, e: EstadoConversacion): { texto: string; enlaces: EnlaceDepto[]; ofrecio?: true } {
  const c = d.cifras;
  // Las dos pantallas escriben el monto con signo, como el informe; en la frase va sin él.
  const quedaTxt = () => { if (c.queda == null) return null; const q = c.queda.replace(/^[+−-]/, ""); return d.cifras.quedaNeg ? `Cada mes pones ${q} de tu bolsillo.` : d.pantalla === "informe" ? `Te queda ${q} al mes.` : `Te sobran ${q} al mes.`; };
  switch (tema) {
    case "simular": case "ofertar": case "comparar":
      return { texto: FUERA_COMPLETO, enlaces: [] };
    case "arriendo":
      return { texto: c.arriendo ? `Se arrienda en ${c.arriendo} al mes.` : SIN_DATO, enlaces: [] };
    case "dividendo":
      return { texto: c.dividendo ? `El dividendo es ${c.dividendo} al mes.` : SIN_DATO, enlaces: [] };
    case "mes": {
      // A1 (06-dic-2026): que cuadre a simple vista, arriendo − dividendo − gastos = lo que queda (o lo que pone de su bolsillo).
      const q = d.num.queda;
      if (c.arriendo && c.dividendo && c.gastos && q != null) {
        const cola = q >= 0 ? `te quedan ${pesosInforme(q)} al mes.` : `pones ${pesosInforme(q)} al mes de tu bolsillo.`;
        return { texto: `Se arrienda en ${c.arriendo}. Pagas ${c.dividendo} de dividendo y ${c.gastos.total} de gastos: ${cola}`, enlaces: [] };
      }
      const qt = quedaTxt();
      if (!qt || !c.arriendo) return { texto: SIN_DATO, enlaces: [] };
      return { texto: `Se arrienda en ${c.arriendo}. ${qt}`, enlaces: [] };
    }
    case "rinde":
      return { texto: c.rinde ? `Rinde ${c.rinde.replace(/ ?%$/, " %")} al año, antes de gastos.` : SIN_DATO, enlaces: [] };
    case "partir": {
      const p = c.partir;
      if (!p) return { texto: SIN_DATO, enlaces: [] };
      const partes = [`el pie de ${p.pie}`, `${p.gastosCompra} de gastos de compra`, ...(p.puestaAPunto ? [`${p.puestaAPunto} de puesta a punto`] : [])];
      return { texto: `Para partir necesitas ${p.total}: ${lst(partes)}.`, enlaces: [] };
    }
    case "gastos": {
      const g = c.gastos;
      if (!g) return { texto: SIN_DATO, enlaces: [] };
      const top = g.filas.slice(0, 3).map((f) => `${f.k} (${f.v})`);
      const resto = g.filas.slice(3).reduce((s, f) => s + f.n, 0);
      const lista = resto > 0 ? [...top, `otros ($${miles(resto)})`] : top;
      return { texto: `Además del dividendo, tiene ${g.total} al mes en gastos. Son ${lst(lista)}.`, enlaces: [] };
    }
    case "riesgo":
      return { texto: d.enContra ? `Lo que más pesa en contra es ${d.enContra}.` : "El análisis no marca nada en contra que pese más que el resto.", enlaces: [] };
    case "porque": {
      if (!d.veredicto) return { texto: SIN_DATO, enlaces: [] };
      const nota = d.score != null ? ` con ${d.score} de 100` : "";
      const peso = d.veredicto === "COMPRAR" ? (d.aFavor ? ` Lo que más pesa a favor es ${d.aFavor}.` : "") : (d.enContra ? ` Lo que más pesa en contra es ${d.enContra}.` : "");
      return { texto: `Dice ${d.veredicto}${nota}.${peso}`, enlaces: [] };
    }
    case "lo_que_ve":
      if (d.loQueVe.length) return { texto: d.loQueVe.slice(0, 3).map((l) => l.trim().replace(/([^.?!])$/, "$1.")).join(" "), enlaces: [] };
      // Sin lectura, la salida: la publicación para mirarla, o lo que sí se puede preguntar (ninguna negativa termina sin salida).
      return d.publicacion
        ? { texto: DONDE_Y_PUNTAJE.sinLecturaConPub, enlaces: [{ tipo: "publicacion", texto: "Ver la publicación", href: d.publicacion }] }
        : { texto: DONDE_Y_PUNTAJE.sinLectura, enlaces: [] };
    case "puntaje":
      return { texto: d.score != null ? DONDE_Y_PUNTAJE.puntaje(d.score) : SIN_DATO, enlaces: [] };
    case "alcanza":
      // Nunca llega: «¿me alcanza?» lo responde `alcanza()` antes (con el tope, la salida y el campo guiado).
      return { texto: ALCANZA_COPY.pideRenta, enlaces: [] };
    case "donde": {
      // Lo más preciso que muestra la pantalla: la calle si la tiene. Los informes que vienen de un aviso no guardan la dirección
      // (solo la comuna), así que la dirección exacta se manda a donde está: la publicación o, a quien firmó, su depto de Invertir.
      const pub: EnlaceDepto[] = d.publicacion ? [{ tipo: "publicacion", texto: "Ver la publicación", href: d.publicacion }] : [];
      if (d.conCalle) return { texto: d.publicacion ? `Queda en ${d.lugar}. ${DONDE_Y_PUNTAJE.aquiPublicacion}` : `Queda en ${d.lugar}.`, enlaces: pub };
      if (d.publicacion) return { texto: `Queda en ${d.lugar}. ${DONDE_Y_PUNTAJE.exactaPublicacion}`, enlaces: pub };
      if (d.firmado && d.pantalla === "informe" && d.avisoId) return { texto: `Queda en ${d.lugar}. ${DONDE_Y_PUNTAJE.exactaMiDepto}`, enlaces: [{ tipo: "mis_deptos", texto: "Ver mi depto", href: `/invierte/depto/${encodeURIComponent(d.avisoId)}` }] };
      return { texto: `Queda en ${d.lugar}. ${DONDE_Y_PUNTAJE.sinPublicacion}`, enlaces: [{ tipo: "mapa", texto: "Seguir mirando", href: URL_MAPA }] };
    }
    case "ahora": {
      if (d.firmado) {
        return d.pantalla === "informe" && d.avisoId
          ? { texto: `${YA_EN_MIS_DEPTOS}: la compra la llevo yo. Lo que te toca está en su página.`, enlaces: [{ tipo: "mis_deptos", texto: "Ver mi depto", href: `/invierte/depto/${encodeURIComponent(d.avisoId)}` }] }
          : { texto: `${YA_EN_MIS_DEPTOS}: la compra la llevo yo. Lo que te toca está en «Lo que sigue».`, enlaces: [] };
      }
      const clave = d.avisoId ? `invertir:${d.avisoId}` : null;
      // «Invertir con Franco» se ofrece UNA vez (FASE 0): si ya se ofreció, el resto de las salidas.
      if (d.invertir && clave && !e.ofrecido?.[clave]) {
        return { texto: "Si te convence, yo gestiono la compra para que cierres en las mejores condiciones. Si no, sigue mirando en el mapa.", ofrecio: true,
          enlaces: [{ tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: d.invertir, nota: NOTA_INVERTIR }, { tipo: "mapa", texto: "Seguir mirando", href: URL_MAPA }] };
      }
      return { texto: "Puedes preguntarme más de este, o seguir mirando otros en el mapa.", enlaces: [{ tipo: "mapa", texto: "Seguir mirando", href: URL_MAPA }] };
    }
  }
}

/** Lo de la tarjeta de un depto que no es suyo: nunca una cifra del informe. */
export function respuestaTarjeta(t: TarjetaPublica): string {
  const datos = [t.precioUF != null ? `UF ${miles(t.precioUF)}` : null, t.dormitorios != null ? (t.dormitorios <= 0 ? "estudio" : `${t.dormitorios}D`) : null, t.m2 != null ? `${miles(t.m2)} m²` : null, t.comuna].filter(Boolean);
  return datos.length ? `${SOLO_TARJETA}: ${datos.join(", ")}.` : `${SOLO_TARJETA}, y no la tengo.`;
}

function decision(texto: string | null, sugerencias: string[], extra?: { opciones?: Opcion[]; campo?: ClaveDato | null; sim?: TarjetaSim }): Decision {
  const partes: Decision["partes"] = !texto ? [] : extra?.sim ? [{ p: "depto_sim", d: { texto, titulo: extra.sim.titulo, filas: extra.sim.filas, chip: extra.sim.chip } }] : [{ p: "depto", d: { texto } }];
  return { partes, opciones: extra?.opciones ?? [], acciones: [], campo: extra?.campo ?? null, nada: false, modelo: false, clasificacion: null, sugerencias };
}

const OPC_GUARDAR: Opcion[] = [{ id: "sim_guardar_si", texto: SIM_COPY.guardarSi }, { id: "sim_guardar_no", texto: SIM_COPY.guardarNo }];
/** «¿Y si cambio algo?» sin decir qué: lo que se puede simular (dos frases). */
export const QUE_SE_SIMULA = "Puedo simular otro pie, precio, plazo o tasa, el subsidio o un arriendo distinto. Dime qué cambio y a cuánto.";

/** Lo que se sabe de la persona: lo guardado en su perfil y, encima, lo que dijo en la conversación. */
const juntoPerfil = (e: EstadoConversacion, ctx: CtxDepto): PerfilTope => ({ ...(ctx.perfilGuardado ?? {}), ...Object.fromEntries(Object.entries(perfilTope(e)).filter(([, v]) => v !== undefined)) });

/** ¿ME ALCANZA? (A3, 06-dic-2026): con la renta y el pie (lo dicho o lo guardado), el tope contra este depto; si falta uno, se pregunta
 *  ahí mismo con el campo guiado, sin pasar por el modelo. */
function alcanza(e: EstadoConversacion, d: DeptoAbierto, ctx: CtxDepto): { texto: string; campo: ClaveDato | null; enlaces?: EnlaceDepto[] } {
  const junto = juntoPerfil(e, ctx);
  const tope = ctx.mercado ? calcularTope(junto, ctx.mercado) : null;
  if (!tope) {
    const falta: "renta" | "pie" = junto.rentaCLP == null && junto.preaprobadoUF == null ? "renta" : "pie";
    e.deptoPide = { clave: d.clave, dato: falta };
    return { texto: falta === "renta" ? ALCANZA_COPY.pideRenta : ALCANZA_COPY.pidePie, campo: falta };
  }
  e.deptoPide = null;
  e.tope = tope;
  if (d.precioUF == null) return { texto: SIN_DATO, campo: null };
  if (d.precioUF <= tope.uf) return { texto: ALCANZA_COPY.si(tope.uf, d.precioUF), campo: null };
  // NO ALCANZA: una salida, una sola (decisión de Fabrizio, 06-dic-2026). Si con un poco más de pie (hasta el 10 % del precio) alcanza,
  // cuánto; si no, el mapa con su tope.
  const extra = ctx.mercado ? pieQueFalta(junto, ctx.mercado, d.precioUF) : null;
  if (extra != null) return { texto: `${ALCANZA_COPY.no(tope.uf, d.precioUF)} ${ALCANZA_COPY.conMasPie(extra)}`, campo: null };
  return { texto: `${ALCANZA_COPY.no(tope.uf, d.precioUF)} ${ALCANZA_COPY.alMapa}`, campo: null,
    enlaces: [{ tipo: "mapa", texto: ALCANZA_COPY.botonMapa, href: `${URL_MAPA}?h=${Math.floor(tope.uf)}` }] };
}
/** Cuánto pie más (de a UF 10) haría que alcance, si es hasta el 10 % del precio; null si haría falta más. */
export function pieQueFalta(junto: PerfilTope, mercado: { tasaPct: number; uf: number }, precioUF: number): number | null {
  const max = Math.ceil((precioUF * 0.1) / 10) * 10;
  for (let extra = 10; extra <= max; extra += 10) {
    const t = calcularTope({ ...junto, pieUF: (junto.pieUF ?? 0) + extra }, mercado);
    if (t && t.uf >= precioUF) return extra;
  }
  return null;
}
export const DONDE_Y_PUNTAJE = {
  aquiPublicacion: "Aquí tienes la publicación.",
  exactaPublicacion: "La dirección exacta está en la publicación.",
  exactaMiDepto: "La dirección exacta está en tu depto de Invertir con Franco.",
  sinPublicacion: "La publicación ya no está disponible, pero puedes seguir mirando otros en el mapa.",
  sinLecturaConPub: "Todavía no leo la publicación de este depto. Aquí la tienes para mirarla.",
  sinLectura: "Todavía no leo la publicación de este depto. Sí puedo decirte cuánto te queda al mes o qué gastos tiene.",
  puntaje: (n: number) => `El informe le da ${n} de 100.`,
  puntajeSim: (n: number, base: number) => (n === base ? `Con tus cambios sigue en ${n} de 100, igual que el informe.` : `Con tus cambios saca ${n} de 100; el informe le da ${base}.`),
} as const;
export const ALCANZA_COPY = {
  pideRenta: "Para saberlo necesito tu renta líquida. ¿Cuánto ganas al mes?",
  pidePie: "Y para saberlo me falta tu pie. ¿Cuánto tienes para el pie?",
  si: (tope: number, precio: number) => `Con tus datos te alcanza hasta UF ${miles(tope)}, así que este de UF ${miles(precio)} te alcanza.`,
  no: (tope: number, precio: number) => `Con tus datos te alcanza hasta UF ${miles(tope)} y este cuesta UF ${miles(precio)}, así que no te alcanza.`,
  conMasPie: (extra: number) => `Con UF ${miles(extra)} más de pie, sí.`,
  alMapa: "Te muestro los que sí te alcanzan.",
  botonMapa: "Dónde me alcanza",
} as const;

interface TurnoSim { texto: string; opciones?: Opcion[]; campo?: ClaveDato | null; sim?: TarjetaSim; enlaces?: EnlaceDepto[]; sugsTrasSim?: boolean }

/** SIMULAR (parte 2). `pedidos`: lo que pidió la persona (el lector o las reglas) o la propuesta que tocó. */
function simular(e: EstadoConversacion, d: DeptoAbierto, ctx: CtxDepto, pedidos: readonly PedidoSim[]): TurnoSim {
  const m = ctx.motor;
  if (!m) return { texto: SIM_COPY.sinMotor };
  const enInforme = d.pantalla === "informe";
  let s: SimDeptoEstado = e.simDepto && e.simDepto.clave === d.clave ? e.simDepto : simVacia(d.clave);
  if (pedidos.some((p) => p.k === "original")) {
    if (!s.orden.length) return { texto: SIM_COPY.nadaQueVolver };
    e.simDepto = null;
    return { texto: enInforme ? SIM_COPY.original : SIM_COPY.originalDepto };
  }
  const reales = pedidos.filter((p): p is Exclude<PedidoSim, { k: "pie_sin_cifra" } | { k: "original" }> => p.k !== "pie_sin_cifra" && p.k !== "original");
  if (!reales.length) {
    // «¿Y si pongo más pie?» sin cifra: el pie de hoy y el campo guiado del pie (en pesos o en UF).
    e.deptoPide = { clave: d.clave, dato: "sim_pie" };
    return { texto: SIM_COPY.pidePie(pieDeHoy(s, m)), campo: "pie" };
  }
  const persona = { edad: juntoPerfil(e, ctx).edad, financiamiento: juntoPerfil(e, ctx).financiamiento };
  const previos = s.orden.length;
  // UN CASO RARO NO SE SIMULA: se dice por qué y se propone el valor válido más cercano.
  let prueba = s;
  for (const p of reales) {
    const raro = casoRaro(p, prueba.cambios, m, persona);
    if (raro) {
      // Si lo válido más cercano es lo que ya se ve, se dice y no hay botón (simularlo no cambiaría nada).
      const igual = raro.propuesta && raro.propuesta.k !== "subsidio" && raro.propuesta.k !== "original" && raro.propuesta.k !== "pie_sin_cifra"
        && mismoCalculo(aplicarPedido(prueba, raro.propuesta, m).cambios, s.cambios, m);
      const propuesta = igual ? null : raro.propuesta;
      e.simDepto = { ...s, propuesta, ofrecido: [] };
      const texto = igual ? `${raro.texto} ${s.orden.length ? SIM_COPY.igualSim : enInforme ? SIM_COPY.igualInforme : SIM_COPY.igualDepto}` : raro.texto;
      return { texto, opciones: propuesta && raro.boton ? [{ id: "sim_prop", texto: raro.boton }] : [], sugsTrasSim: !propuesta };
    }
    prueba = aplicarPedido(prueba, p, m);
  }
  // Lo pedido es lo que ya se ve: sin tarjeta vacía.
  if (mismoCalculo(prueba.cambios, s.cambios, m)) return { texto: s.orden.length ? SIM_COPY.igualSim : enInforme ? SIM_COPY.igualInforme : SIM_COPY.igualDepto, sugsTrasSim: true };
  // Lo simulado cae en las cifras de base (p. ej., volver al precio publicado tras una rebaja): es volver al original.
  if (mismoCalculo(prueba.cambios, {}, m)) { e.simDepto = null; return { texto: enInforme ? SIM_COPY.vuelveBase : SIM_COPY.vuelveBaseDepto, sugsTrasSim: true }; }
  s = prueba;
  const corrida = m.correr(inputConCambios(s.cambios, m));
  const tarjeta = tarjetaSim(s, d, corrida, m);
  const guardar = guardablesDelTurno(reales);
  s = { ...s, ofrecido: guardar };
  e.simDepto = s;
  const t0 = previos > 0 ? (enInforme ? SIM_COPY.sumadoInforme : SIM_COPY.sumadoDepto) : (enInforme ? SIM_COPY.motorInforme : SIM_COPY.motorDepto);
  // Pie entre 10 y 20 %: se simula y se avisa (pocos bancos financian más del 80 %).
  const pieBajo = reales.some((p) => p.k === "pie") && inputConCambios(s.cambios, m).piePct < PIE_BANCOS_PCT - 0.05;
  const t1 = pieBajo ? t0.replace(/\.$/, `, ${SIM_COPY.pocosBancos}`) : t0;
  if (guardar.length) return { texto: `${t1} ¿Dejo ${queGuardar(guardar)} en tu perfil?`, opciones: OPC_GUARDAR, sim: tarjeta };
  // Tras simular un precio, «Invertir con Franco» UNA vez, si el depto no está firmado.
  const clave = d.avisoId ? `invertir:${d.avisoId}` : null;
  if (reales.some((p) => p.k === "precio") && d.invertir && !d.firmado && clave && !e.ofrecido?.[clave]) {
    e.ofrecido = { ...(e.ofrecido ?? {}), [clave]: "abierta" };
    return { texto: `${t1} ${SIM_COPY.ofertar}`, sim: tarjeta, enlaces: [{ tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: d.invertir, nota: NOTA_INVERTIR }] };
  }
  return { texto: t1, sim: tarjeta, sugsTrasSim: true };
}

/** «Sí, cámbialo»: escribe en la conversación (y la ruta, en el perfil) SOLO lo guardable que se ofreció. */
function guardarSimulado(e: EstadoConversacion, ctx: CtxDepto): string {
  const s = e.simDepto, m = ctx.motor;
  if (!s || !m || !s.ofrecido?.length) return SIM_COPY.noGuardado;
  const v = valoresAGuardar(s, m);
  const hechos: KindSim[] = [];
  const dato = (k: ClaveDato, valor: number) => { e.perfil = { ...e.perfil, [k]: { valor, fuente: "dicho", turno: e.turno } }; };
  if (v.pieUF != null) { dato("pie", v.pieUF); hechos.push("pie"); }
  if (v.plazo != null) { dato("plazo", v.plazo); hechos.push("plazo"); }
  if (v.tasaPre != null) { dato("tasaPre", v.tasaPre); hechos.push("tasa"); }
  e.simDepto = { ...s, ofrecido: [] };
  if (!hechos.length) return SIM_COPY.noGuardado;
  // Con el pie o el plazo nuevos, el tope se recalcula (la misma regla del mapa).
  if (ctx.mercado) { const t = calcularTope(juntoPerfil(e, ctx), ctx.mercado); if (t) e.tope = t; }
  return SIM_COPY.guardado(queGuardar(hechos));
}

/** EL TURNO EN EL DEPTO. Puro. `en_depto`: la barra se montó (la primera vez por depto, el saludo); `dice`: una frase; `toca`: un botón
 *  de la simulación; el resto no dice nada (la barra del depto no manda el reloj quieto). */
export function decidirEnDepto(e0: EstadoConversacion, ev: Evento, ctx: CtxDepto): DecisionDepto {
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1, ofrecido: { ...(e0.ofrecido ?? {}) }, preguntadas: [...(e0.preguntadas ?? [])], deptosSaludados: [...(e0.deptosSaludados ?? [])] };
  const d = ctx.depto;
  if (d.tipo === "publica") {
    if (ev.tipo === "dice") return { estado: e, decision: decision(respuestaTarjeta(d), []), enlaces: [] };
    return { estado: e, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  }
  const yaPreguntadas = new Set(e.preguntadas);
  // Las sugerencias que quedan; si ya tocó todas, vuelven las tres (ninguna respuesta deja la conversación sin salida).
  const sugs = () => { const xs = sugerenciasDepto(d).filter((s) => !yaPreguntadas.has(claveSugerencia(s))); return xs.length ? xs : sugerenciasDepto(d); };
  const sugsSim = () => (e.simDepto?.clave === d.clave && e.simDepto.orden.length ? [SIM_COPY.volverOriginal, ...sugs()].slice(0, 3) : sugs());
  const conTurno = (t: TurnoSim): DecisionDepto => {
    const quieto = (t.opciones?.length ?? 0) > 0 || t.campo != null || (t.enlaces?.length ?? 0) > 0;
    return { estado: e, decision: decision(t.texto, quieto ? [] : t.sugsTrasSim === false ? sugs() : sugsSim(), { opciones: t.opciones, campo: t.campo ?? null, sim: t.sim }), enlaces: t.enlaces ?? [] };
  };
  if (ev.tipo === "en_depto") {
    const saludado = e.deptosSaludados!.includes(d.clave);
    if (!saludado) e.deptosSaludados = [...e.deptosSaludados!, d.clave].slice(-24);
    return { estado: e, decision: decision(saludado ? null : SALUDO_DEPTO, sugs()), enlaces: [] };
  }
  if (ev.tipo === "toca") {
    if (ev.id === "sim_guardar_si") return conTurno({ texto: guardarSimulado(e, ctx), sugsTrasSim: true });
    if (ev.id === "sim_guardar_no") { if (e.simDepto) e.simDepto = { ...e.simDepto, ofrecido: [] }; return conTurno({ texto: SIM_COPY.noGuardado, sugsTrasSim: true }); }
    if (ev.id === "sim_prop" && e.simDepto?.clave === d.clave && e.simDepto.propuesta) return conTurno(simular(e, d, ctx, [e.simDepto.propuesta]));
    return { estado: e0, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  }
  if (ev.tipo !== "dice") return { estado: e0, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  const k = claveSugerencia(ev.texto);
  if (sugerenciasDepto(d).some((s) => claveSugerencia(s) === k) && !yaPreguntadas.has(k)) { e.preguntadas = [...e.preguntadas!, k].slice(-24); yaPreguntadas.add(k); }
  // EL MONTO QUE FRANCO PIDIÓ CON EL CAMPO GUIADO (la renta o el pie para «¿Me alcanza?», o el pie a simular). Si no es un monto, se lee
  // como una frase más.
  const pide = e.deptoPide && e.deptoPide.clave === d.clave ? e.deptoPide : null;
  e.deptoPide = null;
  if (pide) {
    const mt = leerMonto(ev.texto, pide.dato === "renta" ? "$" : null);
    if (mt && mt.valor > 0) {
      const uf = ctx.motor?.uf ?? ctx.mercado?.uf ?? 0;
      if (pide.dato === "sim_pie") return conTurno(simular(e, d, ctx, [{ k: "pie", modo: "total", valor: mt.valor, forma: mt.unidad === "UF" ? "uf" : "pesos" }]));
      if (pide.dato === "renta") e.perfil = { ...e.perfil, renta: { valor: mt.unidad === "UF" && uf ? Math.round(mt.valor * uf) : mt.valor, fuente: "dicho", turno: e.turno } };
      else if (uf > 0) e.perfil = { ...e.perfil, pie: { valor: mt.unidad === "UF" ? mt.valor : Math.round(mt.valor / uf), fuente: "dicho", turno: e.turno } };
      e.ultimoDato = pide.dato === "renta" ? "renta" : "pie";
      const r = alcanza(e, d, ctx);
      return conTurno({ texto: r.texto, campo: r.campo, enlaces: r.enlaces, sugsTrasSim: false });
    }
  }
  // SIMULAR: lo que leyó el lector (su ficha cerrada) o, de respaldo, las reglas.
  const pedidos = ctx.pedidos ?? leerPedidos(ev.texto);
  if (pedidos.length) return conTurno(simular(e, d, ctx, pedidos));
  if (claveSugerencia(ev.texto) === claveSugerencia(SIM_COPY.volverOriginal)) return conTurno(simular(e, d, ctx, [{ k: "original" }]));
  const tema = temaDepto(ev.texto);
  if (!tema) return conTurno({ texto: FUERA_COMPLETO, sugsTrasSim: false });
  if (tema === "simular") return conTurno({ texto: QUE_SE_SIMULA, sugsTrasSim: false });
  if (tema === "alcanza") { const r = alcanza(e, d, ctx); return conTurno({ texto: r.texto, campo: r.campo, enlaces: r.enlaces, sugsTrasSim: false }); }
  // El puntaje con una simulación activa: el simulado y el del informe.
  if (tema === "puntaje" && ctx.motor && e.simDepto?.clave === d.clave && e.simDepto.orden.length) {
    const sim = ctx.motor.correr(inputConCambios(e.simDepto.cambios, ctx.motor)).score;
    if (sim != null && d.score != null) return conTurno({ texto: DONDE_Y_PUNTAJE.puntajeSim(sim, d.score), sugsTrasSim: true });
  }
  const r = respuestaDepto(tema, d, e);
  if (r.ofrecio && d.avisoId) e.ofrecido![`invertir:${d.avisoId}`] = "abierta";
  return { estado: e, decision: decision(r.texto, r.enlaces.length ? [] : sugs()), enlaces: r.enlaces };
}
