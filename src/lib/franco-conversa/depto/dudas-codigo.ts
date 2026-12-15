// ─────────────────────────────────────────────────────────────────────────────
// LO QUE ANTES IBA AL MODELO Y AHORA RESPONDE EL CÓDIGO (Franco dentro del depto, parte 4b, 07-dic-2026; última ronda de frases de
// Fabrizio). Puro: sin red ni modelo.
//   · A1 «¿Me conviene comprarlo?»: parte por el veredicto, sin negativa, y después lo que más pesa a favor y en contra.
//   · A5 la segunda vez que pide que Franco decida: una frase simple, sin cifras o con una sola, y de qué depende.
//   · «¿Bajarán las tasas?»: nadie lo sabe; lo que sí se puede es simular otra tasa.
//   · A3 dos preguntas en un mensaje: los temas en orden, hasta dos.
//   · A4 después de comparar: la pregunta por el par, con el dato de los dos o diciendo que ese dato no existe.
//   · A7 la visita: dónde va a aparecer, con las palabras de la página («Lo que sigue»), y el botón.
// Lo fija FRANCO-DEPTO §11.
// ─────────────────────────────────────────────────────────────────────────────
import { normal } from "@/lib/franco-conversa/base/zona";
import { pesosInforme, type DeptoAbierto } from "./depto-abierto";
import { nombreDe } from "./comparar";
import { veredictoEnPregunta } from "./nombre-veredicto";

const plano = (texto: string) => ` ${normal(texto).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ")} `;
const pctTxt = (r: string | null | undefined) => (r ? r.replace(/\s?%$/, " %") : null);

export const DUDA_COPY = {
  /** A1: la primera frase es el veredicto. */
  veredicto: (v: string, score: number | null) => `El informe dice ${veredictoEnPregunta(v)}${score != null ? `, con ${score} de 100` : ""}.`,
  /** Con la regla (tanda 7): «El informe dice que conviene desde UF 3.680.» */
  veredictoRegla: (frase: string) => `El informe dice que ${frase}.`,
  pesos: (a: string | null, c: string | null) => (a && c ? `A favor pesa ${a}; en contra, ${c}.` : a ? `Lo que más pesa a favor es ${a}.` : c ? `Lo que más pesa en contra es ${c}.` : null),
  /** A5: la segunda vez, en simple (una frase, con una cifra como mucho) y de qué depende. */
  simple: {
    comprarPone: (q: string) => `En simple: el arriendo paga casi todo y tú pones ${q} al mes, así que depende de si puedes poner eso todos los meses sin que te apriete.`,
    comprarSobra: "En simple: el arriendo paga el crédito y los gastos, así que depende sobre todo de que tengas la plata para partir.",
    ajusta: "En simple: con lo que supone el informe los números no cierran solos, así que depende de que consigas un mejor precio o pongas más pie.",
    buscar: "En simple: los números de este no te favorecen, así que depende de que el precio baje bastante.",
  },
  /** Lo que nadie sabe: si las tasas, los arriendos o los precios van a subir o bajar. */
  futuro: (que: string) => `Eso no lo sé: nadie sabe hoy si ${que} van a subir o bajar.`,
  futuroSimula: (otra: string) => `Lo que sí puedo es simular ${otra} y decirte cuánto cambia lo que te queda al mes.`,
  /** A7: la visita. */
  visitaFirmado: (aqui: boolean) => `La visita la coordino yo: cuando tenga fecha y hora, te aparece en «Lo que sigue»${aqui ? ", en esta página" : ", en la página de tu depto"}.`,
  visitaSinFirmar: "Las visitas las coordino yo cuando inviertes conmigo: con la orden firmada, te aviso la fecha y la hora.",
  verLoQueSigue: "Ver «Lo que sigue»",
  /** A4: lo que no está en los datos de ninguno de los dos. */
  parSinDato: (que: string | null) => `Eso no lo tengo para ninguno de los dos${que ? `: no sé qué tan rápido se ${que} cada uno` : ""}.`,
  parOfrece: "Sí puedo compararte en cuánto se arrienda, cuánto rinde o cuánto te queda al mes en cada uno.",
  parYaMostrada: "Ya te los puse lado a lado. Dime qué quieres comparar: en cuánto se arrienda, cuánto rinde o cuánto te queda al mes.",
  parNoTengo: "no lo tengo",
} as const;

// ── A1 · ¿ME CONVIENE? ─────────────────────────────────────────────────────────
const CONVIENE = / (me )?conviene | lo compro | comprarlo | me lo compro | deberia comprar(lo)? | vale la pena | es buena (compra|inversion) | es (un )?buen (depto|departamento|negocio) /;
/** ¿Pregunta si le conviene ESTE depto? (no «a qué precio conviene ofertar», que es ofertar, ni «por qué conviene», que es el porqué). */
export const preguntaConviene = (texto: string): boolean => { const t = plano(texto); return CONVIENE.test(t) && !/ por ?que |ofert|ofrez|ofrec|negoci|a que precio|amobl|renta corta|airbnb/.test(t); };
/** A1: el veredicto primero, después lo que más pesa a favor y en contra. null sin veredicto (Mis deptos sin informe: va al modelo). */
export function respuestaConviene(d: Pick<DeptoAbierto, "veredicto" | "score" | "aFavor" | "enContra"> & Partial<Pick<DeptoAbierto, "regla">>): string | null {
  if (!d.veredicto) return null;
  // Con la regla (tanda 7): el nivel con «conviene», sin puntaje (el puntaje es de su crédito y va solo si lo pregunta).
  return [d.regla ? DUDA_COPY.veredictoRegla(d.regla.frase) : DUDA_COPY.veredicto(d.veredicto, d.score ?? null), DUDA_COPY.pesos(d.aFavor ?? null, d.enContra ?? null)].filter(Boolean).join(" ");
}

// ── A5 · LA SEGUNDA VEZ QUE PIDE DECIDIR ─────────────────────────────────────────
export function respuestaDecidirSimple(d: Pick<DeptoAbierto, "veredicto" | "num" | "cifras">): string | null {
  const v = d.veredicto;
  if (!v) return null;
  if (v === "COMPRAR") {
    const q = d.num?.queda;
    return q != null && q < 0 ? DUDA_COPY.simple.comprarPone(pesosInforme(q)) : DUDA_COPY.simple.comprarSobra;
  }
  if (v === "AJUSTA SUPUESTOS") return DUDA_COPY.simple.ajusta;
  if (v === "BUSCAR OTRA") return DUDA_COPY.simple.buscar;
  return null;
}

// ── «¿BAJARÁN LAS TASAS?» ────────────────────────────────────────────────────────
const FUTURO = / (bajaran|subiran|bajara|subira|van a (bajar|subir)|va a (bajar|subir)|seguiran (bajando|subiendo)|seguira (bajando|subiendo)) /;
/** Qué pregunta a futuro: las tasas, los arriendos o los precios. null si no es una pregunta así. */
export function preguntaFuturo(texto: string): "tasa" | "arriendo" | "precio" | null {
  const t = plano(texto);
  if (!FUTURO.test(t)) return null;
  if (/ tasa| interes/.test(t)) return "tasa";
  if (/ arriendo/.test(t)) return "arriendo";
  if (/ precio| valor| plusvalia/.test(t)) return "precio";
  return null;
}
export function respuestaFuturo(que: "tasa" | "arriendo" | "precio", simula: boolean, siNo: string): string {
  const sujeto = que === "tasa" ? "las tasas" : que === "arriendo" ? "los arriendos" : "los precios";
  const otra = que === "tasa" ? "otra tasa" : que === "arriendo" ? "otro arriendo" : "otro precio";
  return [DUDA_COPY.futuro(sujeto), simula ? DUDA_COPY.futuroSimula(otra) : siNo].filter(Boolean).join(" ");
}

// ── A7 · LA VISITA ───────────────────────────────────────────────────────────────
const VISITA = / visita| (ir|pasar) a verlo| verlo en persona| cuando (puedo|podemos|lo puedo|lo podemos) (verlo|ir|visitarlo|visitar)| puedo (ir a )?verlo /;
export const preguntaVisita = (texto: string): boolean => VISITA.test(plano(texto));
export interface EnlaceVisita { tipo: "mis_deptos" | "invertir"; texto: string; href: string; nota?: string }
export function respuestaVisita(d: Pick<DeptoAbierto, "firmado" | "pantalla" | "avisoId">): { texto: string; enlaces: EnlaceVisita[] } {
  const ancla = d.avisoId ? [{ tipo: "mis_deptos" as const, texto: DUDA_COPY.verLoQueSigue, href: `/invierte/depto/${encodeURIComponent(d.avisoId)}#iv2-sigue-t` }] : [];
  if (d.firmado) return { texto: DUDA_COPY.visitaFirmado(d.pantalla === "mis_deptos"), enlaces: ancla };
  return { texto: DUDA_COPY.visitaSinFirmar, enlaces: [] };
}

// ── A3 · DOS PREGUNTAS EN UN MENSAJE ─────────────────────────────────────────────
/** Los pedazos de un mensaje con varias preguntas: corta en «?», en las comas y en «y»/«o» cuando lo que sigue empieza otra pregunta. */
export function pedazos(texto: string): string[] {
  const t = normal(texto).replace(/[¿¡!]/g, " ");
  return t
    .split(/\?|,|;| y (?=(?:en |de |para |con )?(?:cuan|cuant|que |como |donde |cuando |por ?que |cual |mas |menos |el |la |los |las |me |se |tiene))| o (?=(?:mas |menos |cuan|cuant|que |el |la |los |las ))/)
    .map((x) => x.trim())
    .filter((x) => x.length > 0);
}

// ── A4 · DESPUÉS DE COMPARAR ─────────────────────────────────────────────────────
/** Lo que pregunta del par y no está en los datos: qué tan rápido se arrienda o se vende. */
export function parSinDato(texto: string): string | null | false {
  const t = plano(texto);
  if (!/ (rapido|facil|demora|tarda|liquidez|vacan|desocupad)/.test(t)) return false;
  return / arriend/.test(t) ? "arrienda" : / vend/.test(t) ? "vende" : null;
}
type TemaPar = "arriendo" | "rinde" | "mes" | "partir" | "dividendo" | "gastos" | "puntaje";
export const TEMAS_PAR: readonly TemaPar[] = ["arriendo", "rinde", "mes", "partir", "dividendo", "gastos", "puntaje"];
const quedaFrase = (q: number | null | undefined) => (q == null ? DUDA_COPY.parNoTengo : q >= 0 ? `te quedan ${pesosInforme(q)}` : `pones ${pesosInforme(q)} de tu bolsillo`);
/** El dato de los dos, en una frase. */
export function respuestaPar(tema: TemaPar, a: DeptoAbierto, b: DeptoAbierto): string {
  const nb = nombreDe(b, a);
  const v = (x: string | null | undefined) => x || DUDA_COPY.parNoTengo;
  switch (tema) {
    case "arriendo": return `Este se arrienda en ${v(a.cifras.arriendo)}; el de ${nb}, en ${v(b.cifras.arriendo)}.`;
    case "rinde": return `Este rinde ${v(pctTxt(a.cifras.rinde))} al año; el de ${nb}, ${v(pctTxt(b.cifras.rinde))}.`;
    case "mes": return `Con este ${quedaFrase(a.num.queda)} al mes; con el de ${nb}, ${quedaFrase(b.num.queda)}.`;
    case "partir": return `Para partir, con este necesitas ${v(a.cifras.partir?.total)}; con el de ${nb}, ${v(b.cifras.partir?.total)}.`;
    case "dividendo": return `Este tiene un dividendo de ${v(a.cifras.dividendo)}; el de ${nb}, de ${v(b.cifras.dividendo)}.`;
    case "gastos": return `Este tiene ${v(a.cifras.gastos?.total)} al mes en gastos; el de ${nb}, ${v(b.cifras.gastos?.total)}.`;
    case "puntaje": return `Este saca ${a.score != null ? `${a.score} de 100` : DUDA_COPY.parNoTengo}; el de ${nb}, ${b.score != null ? `${b.score} de 100` : DUDA_COPY.parNoTengo}.`;
  }
}
