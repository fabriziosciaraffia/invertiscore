// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO RESPONDE DENTRO DEL DEPTO, PARTE 1 (06-dic-2026, encargo de Fabrizio; FASE 0 franco-en-el-depto). Por código, con
// plantilla y cero tokens: en el modo depto la ruta no llama al lector ni al modelo. Una idea por mensaje, dos frases como máximo;
// «Rinde X % al año, antes de gastos», nunca «cap rate»; nada de asesoría. Las cifras son las de `DeptoAbierto` (las de la pantalla).
// Lo que es de las partes 2 a 4 (simular con el motor, preguntas libres y comparar, ofertar) tiene una sola frase: FUERA_DE_ALCANCE.
// La conversación es UNA con la del mapa (mismo estado): este módulo solo suma lo del depto (saludado, sugerencias preguntadas, la
// puerta 2 ofrecida). Puro: lo fija el tier FRANCO-DEPTO.
// ─────────────────────────────────────────────────────────────────────────────
import type { Decision } from "@/lib/franco-conversa/base/decidir";
import type { EstadoConversacion, Evento } from "@/lib/franco-conversa/base/estado";
import { claveSugerencia } from "@/lib/franco-conversa/base/sugerencias";
import { normal } from "@/lib/franco-conversa/base/zona";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, YA_EN_MIS_DEPTOS } from "@/lib/franco-conversa/base/puertas";
import type { DeptoAbierto, TarjetaPublica } from "./depto-abierto";

/** La frase de lo que todavía no se responde aquí (partes 2 a 4, y lo que no se entiende). */
export const FUERA_DE_ALCANCE = "Eso todavía no puedo responderlo aquí.";
export const SALUDO_DEPTO = "Ya tienes este depto abierto. Pregúntame lo que quieras de él.";
/** Un depto que no es suyo: solo lo de su tarjeta. */
export const SOLO_TARJETA = "Ese depto no lo tienes abierto, así que solo te puedo decir lo de su tarjeta";

/** LAS TRES SUGERENCIAS (decisión de Fabrizio, 06-dic-2026: «Tres que ya responde»). La del veredicto lleva el del depto. */
export function sugerenciasDepto(d: Pick<DeptoAbierto, "veredicto">): string[] {
  return ["¿Cuál es el mayor riesgo?", "¿Cuánto me queda al mes?", ...(d.veredicto ? [`¿Por qué dice ${d.veredicto}?`] : [])];
}

/** Lo que la barra muestra además de los mensajes: un enlace (la puerta 2, la publicación, Mis deptos o el mapa). */
export interface EnlaceDepto { tipo: "invertir" | "publicacion" | "mis_deptos" | "mapa"; texto: string; href: string; nota?: string }

export type TemaDepto = "simular" | "ofertar" | "comparar" | "porque" | "riesgo" | "partir" | "gastos" | "rinde" | "dividendo" | "arriendo" | "mes" | "lo_que_ve" | "alcanza" | "donde" | "ahora" | null;

/** EL TEMA DE LA FRASE. El orden importa: lo de las partes 2 a 4 va primero («¿y si pongo más pie?» no es «cuánto necesito de pie»). */
export function temaDepto(texto: string): TemaDepto {
  const t = ` ${normal(texto).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ")} `;
  if (/ y si | que pasa si | si (pongo|pago|bajo|subo|cambio|fuera|tuviera) | (mas|menos) pie | otro plazo | a \d+ anos | otra tasa | simul/.test(t)) return "simular";
  if (/ofert|ofrez|ofrec|negoci|rebaj|contraofert|regate/.test(t)) return "ofertar";
  if (/compar| el otro | otro depto | otros deptos | cual es mejor | mejor que | vs | rinde mas que /.test(t)) return "comparar";
  if (/ por ?que | porque /.test(t) && /dice|comprar|buscar|ajust|veredicto|conviene|nota|puntaje|score/.test(t)) return "porque";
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
}

export interface DecisionDepto { estado: EstadoConversacion; decision: Decision; enlaces: EnlaceDepto[] }

const URL_MAPA = "/explorar";
const lst = (xs: readonly string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

/** «En el informe»: lo que la pantalla tiene que decir cuando falta el dato (en Mis deptos sin datos fijos del motor). */
const SIN_DATO = "Ese número todavía no lo tengo para este depto.";

/** La respuesta de un tema, sobre el depto abierto. Devuelve el texto y, si va, un enlace. */
export function respuestaDepto(tema: Exclude<TemaDepto, null>, d: DeptoAbierto, e: EstadoConversacion): { texto: string; enlaces: EnlaceDepto[]; ofrecio?: true } {
  const c = d.cifras;
  const quedaTxt = () => (c.queda == null ? null : d.pantalla === "informe"
    ? (d.cifras.quedaNeg ? `Cada mes pones ${c.queda.replace("−", "")} de tu bolsillo.` : `Te queda ${c.queda} al mes.`)
    : (d.cifras.quedaNeg ? `Cada mes pones ${c.queda} de tu bolsillo.` : `Te sobran ${c.queda} al mes.`));
  switch (tema) {
    case "simular": case "ofertar": case "comparar":
      return { texto: FUERA_DE_ALCANCE, enlaces: [] };
    case "arriendo":
      return { texto: c.arriendo ? `Se arrienda en ${c.arriendo} al mes.` : SIN_DATO, enlaces: [] };
    case "dividendo":
      return { texto: c.dividendo ? `El dividendo es ${c.dividendo} al mes.` : SIN_DATO, enlaces: [] };
    case "mes": {
      const q = quedaTxt();
      if (!q || !c.arriendo) return { texto: SIN_DATO, enlaces: [] };
      return { texto: c.dividendo ? `Se arrienda en ${c.arriendo} y el dividendo es ${c.dividendo}. ${q}` : `Se arrienda en ${c.arriendo}. ${q}`, enlaces: [] };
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
      const top = g.filas.slice(0, 3).map((f) => `${f.k} ${f.v}`);
      const resto = g.filas.slice(3).reduce((s, f) => s + f.n, 0);
      const lista = resto > 0 ? [...top, `otros $${miles(resto)}`] : top;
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
      return { texto: d.loQueVe.length ? d.loQueVe.slice(0, 3).map((l) => l.trim().replace(/([^.?!])$/, "$1.")).join(" ") : "Todavía no tengo leída la publicación de este depto.", enlaces: [] };
    case "alcanza": {
      const t = e.tope;
      if (!t) return { texto: "Para saberlo me faltan tu renta y tu pie. Cuéntamelos en el mapa y te digo si este te alcanza.", enlaces: [{ tipo: "mapa", texto: "Ir al mapa", href: URL_MAPA }] };
      if (d.precioUF == null) return { texto: SIN_DATO, enlaces: [] };
      return { texto: d.precioUF <= t.uf
        ? `Con lo que me contaste te alcanza hasta UF ${miles(t.uf)}, así que este de UF ${miles(d.precioUF)} te alcanza.`
        : `Con lo que me contaste te alcanza hasta UF ${miles(t.uf)}. Este cuesta UF ${miles(d.precioUF)}, así que no te alcanza.`, enlaces: [] };
    }
    case "donde": {
      // La regla de hoy (portal-servidor.ts): a quien firmó Invierte, el enlace a la publicación no. `publicacion` ya viene en null.
      if (d.publicacion) return { texto: `Queda en ${d.lugar}. Aquí tienes la publicación.`, enlaces: [{ tipo: "publicacion", texto: "Ver la publicación", href: d.publicacion }] };
      return { texto: `Queda en ${d.lugar}.`, enlaces: [] };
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

function decision(texto: string | null, sugerencias: string[]): Decision {
  return { partes: texto ? [{ p: "depto", d: { texto } }] : [], opciones: [], acciones: [], campo: null, nada: false, modelo: false, clasificacion: null, sugerencias };
}

/** EL TURNO EN EL DEPTO. Puro. `en_depto`: la barra se montó (la primera vez por depto, el saludo); `dice`: una frase; el resto no dice
 *  nada (la barra del depto no manda el reloj quieto). */
export function decidirEnDepto(e0: EstadoConversacion, ev: Evento, ctx: CtxDepto): DecisionDepto {
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1, ofrecido: { ...(e0.ofrecido ?? {}) }, preguntadas: [...(e0.preguntadas ?? [])], deptosSaludados: [...(e0.deptosSaludados ?? [])] };
  const d = ctx.depto;
  if (d.tipo === "publica") {
    if (ev.tipo === "dice") return { estado: e, decision: decision(respuestaTarjeta(d), []), enlaces: [] };
    return { estado: e, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  }
  const yaPreguntadas = new Set(e.preguntadas);
  const sugs = () => sugerenciasDepto(d).filter((s) => !yaPreguntadas.has(claveSugerencia(s)));
  if (ev.tipo === "en_depto") {
    const saludado = e.deptosSaludados!.includes(d.clave);
    if (!saludado) e.deptosSaludados = [...e.deptosSaludados!, d.clave].slice(-24);
    return { estado: e, decision: decision(saludado ? null : SALUDO_DEPTO, sugs()), enlaces: [] };
  }
  if (ev.tipo !== "dice") return { estado: e0, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  const k = claveSugerencia(ev.texto);
  if (sugerenciasDepto(d).some((s) => claveSugerencia(s) === k) && !yaPreguntadas.has(k)) { e.preguntadas = [...e.preguntadas!, k].slice(-24); yaPreguntadas.add(k); }
  const tema = temaDepto(ev.texto);
  if (!tema) return { estado: e, decision: decision(FUERA_DE_ALCANCE, sugs()), enlaces: [] };
  const r = respuestaDepto(tema, d, e);
  if (r.ofrecio && d.avisoId) e.ofrecido![`invertir:${d.avisoId}`] = "abierta";
  return { estado: e, decision: decision(r.texto, r.enlaces.length ? [] : sugs()), enlaces: r.enlaces };
}
