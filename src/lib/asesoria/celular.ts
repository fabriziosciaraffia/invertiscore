// ─────────────────────────────────────────────────────────────────────────────
// FRANCO EN CELULAR (01-dic-2026, lámina lamina-chat-celular-01dic y definiciones de Fabrizio): la lógica pura de la pantalla nueva.
// El hilo lleva solo mensajes; el paso pendiente vive en una bandeja fija sobre el campo. Aquí: las etapas con nombre, el orden de los
// pasos, las ocho preguntas de Tus números (de a una), lo que falta, la línea de puente que agrega el código, el premio en vivo (sin
// llamadas al modelo), la línea del tope con el financiamiento y la palanca que solo aparece si suma deptos. Lo fija el tier FRANCO-CELULAR.
// ─────────────────────────────────────────────────────────────────────────────
import type { Paso } from "./estado";
import {
  CHIPS_PIE, CHIPS_RENTA, CHIP_PIE_CUOTAS, FINANCIAMIENTO_POR_DEFECTO, plazoDeEdad, edadDeChip, pieListo,
  type Financiamiento, type Numeros,
} from "./capacidad";
import { CAMINOS, CAMINO_DE_HOY, creditoPorRentaRegla, piePctDe } from "@/lib/tope/regla";
import { miles } from "./copy";

// ── LAS ETAPAS (lámina: «Objetivo · Tus números · Dónde · Tus deptos · Cuenta», en vez de «2 de 5») ──
export const ETAPAS = ["Objetivo", "Tus números", "Dónde", "Tus deptos", "Cuenta"] as const;
const ETAPA: Record<Paso, number> = { gancho: 0, objetivo: 0, numeros: 1, formula: 1, proyecto: 1, donde: 2, aporte: 3, lupa: 3, cierre: 4, perfil: 4 };
export const etapaDe = (p: Paso): number => ETAPA[p];

/** EL ORDEN DEL RECORRIDO (01-dic-2026): el aporte pasa a Tus deptos, después de Dónde. En Dónde el contador muestra todos los que
 *  alcanzan, sin el filtro del aporte. */
export const ORDEN: Record<Paso, number> = { gancho: 0, objetivo: 1, numeros: 2, formula: 3, proyecto: 4, donde: 5, aporte: 6, lupa: 7, cierre: 8, perfil: 9 };

// ── LAS OCHO PREGUNTAS DE TUS NÚMEROS ──
export type ClavePregunta = "tipoRenta" | "renta" | "compra" | "edad" | "pie" | "financiamiento" | "deudas" | "preaprobado";
export interface PreguntaNumeros { clave: ClavePregunta; titulo: string; paraQue: string; corto: string; saltable: boolean }
/** Las cargas y los porcentajes van como lo habitual, no como regla fija (decisión de Fabrizio, 01-dic-2026). */
export const PREGUNTAS_NUMEROS: readonly PreguntaNumeros[] = [
  { clave: "tipoRenta", titulo: "¿Cómo recibes tus ingresos?", paraQue: "Los bancos cuentan distinto un sueldo con contrato y las boletas.", corto: "cómo recibes tus ingresos", saltable: false },
  { clave: "renta", titulo: "¿Cuánto recibes al mes, líquido?", paraQue: "Con esto veo cuánto te presta el banco. Lo habitual es que el dividendo no pase del 25 % de lo que recibes.", corto: "cuánto recibes al mes", saltable: false },
  { clave: "compra", titulo: "¿Compras solo o complementas renta con alguien?", paraQue: "Complementar renta sube lo que te prestan; quien complementa firma contigo y responde por la deuda.", corto: "si compras solo", saltable: false },
  { clave: "edad", titulo: "¿Qué edad tienes?", paraQue: "Mientras más joven, a más años presta el banco.", corto: "tu edad", saltable: false },
  { clave: "pie", titulo: "¿Cuánto tienes para el pie?", paraQue: "Con esto veo qué deptos te alcanzan. Lo habitual es entre 10 % y 20 % del precio.", corto: "cuánto tienes para el pie", saltable: false },
  { clave: "financiamiento", titulo: "¿Cuánto te financia el banco?", paraQue: "Lo habitual es 80 %; algunos bancos llegan a 85 % o 90 %. Si no sabes, sigo con 80 %.", corto: "cuánto te financia el banco", saltable: true },
  { clave: "deudas", titulo: "¿Pagas otras deudas al mes?", paraQue: "Lo habitual es que tus deudas y el dividendo juntos no pasen del 40 % de tu renta.", corto: "tus deudas", saltable: false },
  { clave: "preaprobado", titulo: "¿Tienes preaprobación del banco?", paraQue: "Si ya la tienes, manda lo que te aprobaron.", corto: "tu preaprobación", saltable: true },
];
export const tituloPregunta = (k: ClavePregunta, n: Partial<Numeros>): string =>
  k === "edad" && n.compra === "dos" ? "¿Qué edad tiene el mayor de los dos?" : PREGUNTAS_NUMEROS.find((p) => p.clave === k)!.titulo;

/** Las saltables quedan respondidas al saltarlas (financiamiento en 80 %, preaprobación «No»): lo marca `saltadas`. */
export function respondida(k: ClavePregunta, n: Partial<Numeros>, saltadas: readonly ClavePregunta[] = []): boolean {
  if (saltadas.includes(k)) return true;
  switch (k) {
    case "tipoRenta": return n.tipoRenta != null;
    case "renta": return n.renta != null;
    case "compra": return n.compra === "solo" || (n.compra === "dos" && !!n.montos?.renta2 && n.tipoRenta2 != null);
    case "edad": return typeof n.montos?.edad === "number" || n.edad != null;
    case "pie": return pieListo(n);
    case "financiamiento": return n.financiamiento != null;
    case "deudas": return n.deudas != null;
    case "preaprobado": return n.preaprobado != null;
  }
}
/** La primera pregunta sin responder (0 a 7), o -1 si están todas. */
export const pendiente = (n: Partial<Numeros>, saltadas: readonly ClavePregunta[] = []): number =>
  PREGUNTAS_NUMEROS.findIndex((p) => !respondida(p.clave, n, saltadas));

// ── LO QUE FALTA Y EL PUENTE ──
const FALTA_PASO: Partial<Record<Paso, { nombre: string; falta: string }>> = {
  gancho: { nombre: "tu objetivo", falta: "saber si es tu primera inversión" },
  objetivo: { nombre: "tu objetivo", falta: "saber qué buscas con tu inversión" },
  // El tope ya está en pantalla: lo que sigue es Dónde (cuarta vuelta).
  formula: { nombre: "la zona", falta: "saber dónde buscamos" },
  donde: { nombre: "la zona", falta: "saber dónde buscamos" },
  aporte: { nombre: "tus deptos", falta: "saber cuánto puedes poner de tu bolsillo al mes" },
  lupa: { nombre: "tus deptos", falta: "una pregunta antes de mostrártelos" },
};
/** La línea de la bandeja encogida: «Pregunta 5 de 8: tu pie» en Tus números; en los demás pasos, lo que falta. */
export function faltaDe(paso: Paso, n: Partial<Numeros>, saltadas: readonly ClavePregunta[] = []): string {
  if (paso === "numeros") {
    const i = pendiente(n, saltadas);
    return i < 0 ? "Listo: ver hasta cuánto te alcanza" : `Pregunta ${i + 1} de ${PREGUNTAS_NUMEROS.length}: ${PREGUNTAS_NUMEROS[i].corto.replace(/^cuánto tienes para el pie$/, "tu pie")}`;
  }
  const f = FALTA_PASO[paso];
  return f ? `Me falta ${f.falta}` : "";
}
/** LA LÍNEA DE PUENTE (la agrega el código, no el modelo): después de responder una pregunta libre, vuelve al paso pendiente. */
export function puente(paso: Paso, n: Partial<Numeros>, saltadas: readonly ClavePregunta[] = []): string | null {
  if (paso === "numeros") {
    const i = pendiente(n, saltadas);
    if (i < 0) return "Sigamos con tus números: ya puedo decirte hasta cuánto te alcanza.";
    return `Sigamos con tus números: me falta saber ${PREGUNTAS_NUMEROS[i].corto}.`;
  }
  const f = FALTA_PASO[paso];
  return f ? `Sigamos con ${f.nombre}: me falta ${f.falta}.` : null;
}
/** El puente tras una respuesta: nada si la respuesta ya termina en la pregunta de vuelta de su fila. */
/** Una frase que ya devuelve al paso: le pide a la persona hacer algo en la pantalla. */
export const MANDA_AL_PASO = /\b(marca|marcas|elige|eliges|toca|tocas|completa|llena|responde|contesta|sigue con|sigamos|vuelve a)\b/i;
export function puenteTrasRespuesta(visible: string, vuelta: string | null, paso: Paso, n: Partial<Numeros>, saltadas: readonly ClavePregunta[] = []): string | null {
  // UN SOLO PUENTE (decisión de Fabrizio, 01-dic-2026): si la respuesta ya termina con una pregunta (la de vuelta u otra) o mandando al
  // paso («marca», «elige», «toca»…), no se agrega el segundo.
  if (vuelta || /\?\s*$/.test(visible.trim())) return null;
  const ultima = visible.trim().split(/(?<=[.!?])\s+/).pop() ?? "";
  if (MANDA_AL_PASO.test(ultima)) return null;
  return puente(paso, n, saltadas);
}

// ── EL PREMIO EN VIVO (desde que hay renta o pie; en el navegador, sin red) ──
const abajo10 = (x: number) => Math.max(0, Math.floor(x / 10) * 10);
function valor(chips: ReadonlyArray<{ id: string; valor: number }>, id: string | undefined, monto: number | undefined): number | null {
  if (typeof monto === "number" && monto > 0) return monto;
  const c = chips.find((x) => x.id === id);
  return c ? c.valor : null;
}
/** «Con lo que llevas, te alcanza para deptos de hasta UF X»: con lo respondido y lo demás en su valor más prudente (contrato, 30 años
 *  o los de su edad, sin deudas). null sin renta ni pie. */
export function premioEnVivo(n: Partial<Numeros>, cfg: { tasaPct: number; uf: number }): number | null {
  const fin: Financiamiento = n.financiamiento ?? FINANCIAMIENTO_POR_DEFECTO;
  const g = CAMINOS[CAMINO_DE_HOY].gastosPct / 100, f = piePctDe(fin) / 100;
  const pie = n.pie === CHIP_PIE_CUOTAS.id ? 0 : valor(CHIPS_PIE, n.pie, n.montos?.pie);
  const renta = valor(CHIPS_RENTA, n.renta, n.montos?.renta);
  if (pie == null && renta == null) return null;
  const plazo = typeof n.montos?.edad === "number" ? plazoDeEdad(n.montos.edad) : n.edad ? edadDeChip(n.edad).plazo : 30;
  const rentas = renta == null ? [] : [{ rentaCLP: renta, tipoRenta: n.tipoRenta ?? "contrato" }, ...(n.compra === "dos" && n.montos?.renta2 ? [{ rentaCLP: n.montos.renta2, tipoRenta: n.tipoRenta2 ?? "contrato" }] : [])];
  const deudas = n.montos?.deudas ?? 0;
  const credito = rentas.length ? creditoPorRentaRegla({ rentas, otrasCuotasCLP: deudas, plazoAnios: plazo, tasaPct: cfg.tasaPct, uf: cfg.uf }).creditoUF : null;
  const porPie = pie != null && pie > 0 ? pie / (f + g) : null;
  const porRenta = credito == null ? null : pie != null && pie > 0 ? (pie + credito) / (1 + g) : credito / (1 - f);
  const xs = [porPie, porRenta].filter((x): x is number => x != null);
  return xs.length ? abajo10(Math.min(...xs)) : null;
}

// ── LA LÍNEA DEL TOPE Y LA PALANCA DEL FINANCIAMIENTO (Parte A) ──
/** Los miles mientras se escribe (cuarta vuelta): el texto del campo con puntos y dónde queda el cursor, contando dígitos. */
export function formatearMiles(texto: string, caret: number): { valor: string; caret: number } {
  const digitosAntes = texto.slice(0, caret).replace(/\D/g, "").length;
  const d = texto.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const valor = d ? miles(Number(d)) : "";
  let i = 0, vistos = 0;
  while (i < valor.length && vistos < digitosAntes) { if (/\d/.test(valor[i])) vistos++; i++; }
  return { valor, caret: i };
}
/** UN MOMENTO DE LECTURA (cuarta vuelta): lo que espera la bandeja encogida antes de abrirse sola tras un mensaje nuevo de Franco.
 *  Unos 230 ms por palabra, entre 1,2 y 4 segundos. */
export function lecturaMs(texto: string): number {
  const p = texto.split(/\s+/).filter(Boolean).length;
  return Math.min(4000, Math.max(1200, 600 + p * 230));
}
/** EL FINANCIAMIENTO QUE NO MUEVE EL TOPE (cuarta vuelta, decisión de Fabrizio): con 85 % o 90 % el tope sigue igual si lo limita la renta. */
export const FIN_SIN_EFECTO = "Con tu renta el tope no cambia; con más renta o sumando la de alguien, sí.";
/** ¿Elegir este financiamiento deja el tope igual que con 80 %? (lo limita la renta o las deudas, no el pie). */
export function financiamientoSinEfecto(n: Partial<Numeros>, f: Financiamiento, cfg: { tasaPct: number; uf: number }): boolean {
  if (f <= 80) return false;
  const con = premioEnVivo({ ...n, financiamiento: f }, cfg), sin = premioEnVivo({ ...n, financiamiento: 80 }, cfg);
  return con != null && sin != null && con === sin;
}
/** La bajada de la tarjeta del tope, sin la cifra (la cifra va una sola vez, en la banda): «Con tu pie de UF 850 y 80 % de financiamiento». */
export const lineaTopeCon = (c: { pieUF: number; financiamiento: Financiamiento }): string =>
  `Con tu pie de UF ${miles(c.pieUF)} y ${c.financiamiento} % de financiamiento`;
export const lineaTope = (c: { pieUF: number; financiamiento: Financiamiento; topeUF: number }): string =>
  `Con tu pie de UF ${miles(c.pieUF)} y ${c.financiamiento} % de financiamiento, te alcanza para deptos de hasta UF ${miles(c.topeUF)}.`;
/** Solo cuando un financiamiento mayor suma deptos: hasta dónde llega, cuántos suma y que el dividendo sube. null si no suma. */
export function palancaFinanciamiento(p: { actual: Financiamiento; conteos: Partial<Record<Financiamiento, number>> }): string | null {
  const hoy = p.conteos[p.actual];
  if (hoy == null) return null;
  const mayores = ([85, 90] as const).filter((f) => f > p.actual && (p.conteos[f] ?? 0) > hoy);
  if (!mayores.length) return null;
  const f = mayores[mayores.length - 1];
  const mas = (p.conteos[f] ?? 0) - hoy;
  return `Si tu banco te financia ${f} %, te alcanzan ${miles(mas)} deptos más; a cambio pones menos pie y el dividendo sube.`;
}

// ── UNA SOLA PREGUNTA DE PLATA AL MES (la cuota del pie y el aporte son la misma, decisión de Fabrizio) ──
export const PREGUNTA_PLATA_MES = "¿Cuánto puedes poner de tu bolsillo al mes?";
export const LINEA_YA_DICHA = "Uso lo mismo que me dijiste para el pie: es tu tope si el arriendo no cubre todo.";

/** Un monto en pesos dicho como se habla (paseo a 390, 01-dic-2026: la etiqueta decía «$1 millones al mes»): «$1 millón»,
 *  «$2,5 millones» y, bajo el millón, «$800.000». */
export function montoEnMillones(n: number): string {
  if (n < 950_000) return `$${miles(Math.round(n / 10_000) * 10_000)}`;
  const v = Math.round(n / 100_000) / 10;
  return `$${v.toLocaleString("es-CL")} ${v === 1 ? "millón" : "millones"}`;
}
