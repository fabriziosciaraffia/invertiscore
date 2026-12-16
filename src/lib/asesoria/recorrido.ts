// ─────────────────────────────────────────────────────────────────────────────
// EL RECORRIDO DEL CHAT (02-dic-2026, «Franco en celular v2», lámina lamina-chat-celular-02dic): una pregunta por mensaje, en el
// mismo hilo y en el orden de siempre. Cada pregunta tiene UNA forma: «elegir» (opciones en una fila, sin campo de monto) o «monto»
// (el campo guiado con el teclado numérico, sin opciones). El objetivo ya no se pregunta (va «ambas») y la lupa tampoco («prefiero»).
// La pregunta en curso se deduce de las respuestas: no hay pasos, ni avance, ni etiquetas. Puro. Lo fija el tier FRANCO-CELULAR §5.
// ─────────────────────────────────────────────────────────────────────────────
import { APORTES, type Aporte } from "./aporte";
import { CHIPS_PREAPROBACION, chipDeEdad, chipDeMonto, type Financiamiento, type Numeros, type TipoRenta } from "./capacidad";
import { miles } from "./copy";
import { DIVIDENDO_MAX_PCT } from "../tope/regla";
import type { EstadoAsesoria, Paso } from "./estado";

export type Forma = "elegir" | "monto";
export type ClaveChat =
  | "experiencia" | "tipoRenta" | "renta" | "compra" | "renta2" | "tipoRenta2" | "edad" | "pie" | "plataPie"
  | "financiamiento" | "deudas" | "preaprobado" | "donde" | "plata";

export type Unidad = "$" | "UF";
/** `nota`: lo que cuesta, bajo el botón (las dos puertas de un depto, lámina 07c; solo las opciones de la conversación). */
export interface Opcion { id: string; texto: string; nota?: string }
export interface PreguntaChat {
  clave: ClaveChat;
  forma: Forma;
  texto: string;
  /** Solo en «elegir». */
  opciones?: readonly Opcion[];
  /** Solo en «monto»: el prefijo dentro del campo (null en la edad), el ejemplo y si el prefijo cambia de $ a UF al tocarlo. */
  prefijo?: Unidad | null;
  ejemplo?: string;
  cambiaUF?: boolean;
}

/** Los montos de la plata al mes (la cuota del pie y el aporte son el mismo dato: decisión de Fabrizio, 01-dic-2026). */
export const MONTOS_MES = [0, 50_000, 100_000, 200_000, 300_000] as const;
export const ALTO_MAXIMO: Aporte = APORTES[APORTES.length - 1];
const textoMes = (m: number) => (m === 0 ? "Nada" : m >= ALTO_MAXIMO ? "$300.000 o más" : `$${miles(m)}`);

const TIPOS_RENTA: readonly Opcion[] = [
  { id: "contrato", texto: "Con contrato" },
  { id: "boletas", texto: "Con boletas" },
  { id: "ambas", texto: "Las dos" },
];

/** Las preguntas, en el orden del hilo. Los textos de las tres primeras son los de la lámina 02. */
const PREGUNTAS: Record<ClaveChat, PreguntaChat> = {
  experiencia: { clave: "experiencia", forma: "elegir", texto: "Para partir: ¿es tu primera inversión?", opciones: [{ id: "primera", texto: "Primera vez" }, { id: "uno", texto: "Ya tengo uno" }, { id: "varios", texto: "Tengo varios" }] },
  tipoRenta: { clave: "tipoRenta", forma: "elegir", texto: "¿Cómo recibes tus ingresos?", opciones: TIPOS_RENTA },
  renta: { clave: "renta", forma: "monto", texto: "¿Cuánto recibes al mes, líquido? Con eso veo cuánto te presta el banco.", prefijo: "$", ejemplo: "Ejemplo: 2.500.000" },
  compra: { clave: "compra", forma: "elegir", texto: "¿Compras solo o complementas renta con alguien? Complementar renta sube lo que te prestan.", opciones: [{ id: "solo", texto: "Compro solo" }, { id: "dos", texto: "Complemento renta" }] },
  renta2: { clave: "renta2", forma: "monto", texto: "¿Cuánto recibe al mes, líquido, la persona que complementa renta?", prefijo: "$", ejemplo: "Ejemplo: 1.500.000" },
  tipoRenta2: { clave: "tipoRenta2", forma: "elegir", texto: "¿Y cómo recibe sus ingresos?", opciones: TIPOS_RENTA },
  edad: { clave: "edad", forma: "monto", texto: "¿Qué edad tienes? Mientras más joven, a más años presta el banco.", prefijo: null, ejemplo: "Ejemplo: 35" },
  pie: { clave: "pie", forma: "monto", texto: "¿Cuánto tienes hoy para el pie? Lo habitual es entre 10 % y 20 % del precio.", prefijo: "$", ejemplo: "Ejemplo: 30.000.000", cambiaUF: true },
  plataPie: { clave: "plataPie", forma: "elegir", texto: "Sin pie, se paga en cuotas. ¿Cuánto puedes poner de tu bolsillo al mes?", opciones: MONTOS_MES.map((m) => ({ id: String(m), texto: textoMes(m) })) },
  financiamiento: { clave: "financiamiento", forma: "elegir", texto: "¿Cuánto te financia el banco? Lo habitual es 80 %; algunos llegan a 85 % o 90 %.", opciones: [{ id: "80", texto: "80 %" }, { id: "85", texto: "85 %" }, { id: "90", texto: "90 %" }, { id: "nose", texto: "No sé" }] },
  deudas: { clave: "deudas", forma: "monto", texto: "¿Cuánto pagas al mes en otras deudas? Si no tienes, escribe 0.", prefijo: "$", ejemplo: "Ejemplo: 150.000" },
  preaprobado: { clave: "preaprobado", forma: "elegir", texto: "¿Tienes preaprobación del banco?", opciones: CHIPS_PREAPROBACION.map((c) => ({ id: c.id, texto: c.texto })) },
  donde: { clave: "donde", forma: "elegir", texto: "¿Dónde buscamos?", opciones: [{ id: "mapa", texto: "Elegir en el mapa" }, { id: "metro", texto: "Cerca del metro" }, { id: "todas", texto: "Me da igual" }] },
  plata: { clave: "plata", forma: "elegir", texto: "¿Cuánto puedes poner de tu bolsillo al mes, si el arriendo no cubre todo?", opciones: MONTOS_MES.map((m) => ({ id: String(m), texto: textoMes(m) })) },
};

/** Las reacciones que abren la pregunta siguiente (lámina 02: «Bien, partimos de cero. ¿Cómo recibes tus ingresos?»). */
const REACCION_EXPERIENCIA: Record<string, string> = { primera: "Bien, partimos de cero.", uno: "Bien, ya sabes cómo es.", varios: "Bien, ya sabes cómo es." };

const ORDEN: readonly ClaveChat[] = ["experiencia", "tipoRenta", "renta", "compra", "renta2", "tipoRenta2", "edad", "pie", "plataPie", "financiamiento", "deudas", "preaprobado", "donde", "plata"];
/** Lo escrito tiene palabras (no solo cifras, «$» o «UF»): «33 millones», «2,5 millones». */
const conLetras = (t: string) => /[a-záéíóúñ]/i.test(t.replace(/\buf\b/gi, ""));

/** EL ACUSE DE RECIBO (punto 2, 02-dic-2026): lo que Franco dice de la respuesta anterior antes de la pregunta siguiente, solo cuando
 *  agrega algo. El pie en pesos se traduce a UF («Perfecto, unas UF 796.»); un monto dicho con palabras se confirma («Anoto
 *  $2.500.000.»); sin deudas, «Bien, sin otras deudas.»; «No sé» en el financiamiento, el 80 % que se usa. Un monto escrito en cifras
 *  no se repite: ya se ve en la burbuja de la persona. null si no hay nada que agregar. */
export function acuseDe(k: ClaveChat, e: EstadoAsesoria): string | null {
  const n = e.numeros;
  const dicho = e.dichos?.[k] ?? null;
  switch (k) {
    case "experiencia": return e.experiencia ? REACCION_EXPERIENCIA[e.experiencia] : null;
    case "pie": {
      if (n.pie === "pc" || !n.montos?.pie || !dicho) return null;
      if (!/uf/i.test(dicho)) return `Perfecto, unas UF ${miles(n.montos.pie)}.`;
      return conLetras(dicho) ? confirmarMonto(n.montos.pie, "UF") : null;
    }
    case "deudas":
      if (n.deudas && (n.montos?.deudas ?? 0) === 0) return "Bien, sin otras deudas.";
      return dicho && conLetras(dicho) && n.montos?.deudas ? confirmarMonto(n.montos.deudas, "$") : null;
    case "renta": case "renta2": {
      const v = k === "renta" ? n.montos?.renta : n.montos?.renta2;
      return dicho && conLetras(dicho) && v ? confirmarMonto(v, "$") : null;
    }
    case "financiamiento": return dicho === "No sé" ? "Uso 80 %, lo habitual." : null;
    default: return null;
  }
}

/** La pregunta anterior a `k` en el hilo de este estado (la que se acaba de responder). */
function anteriorDe(k: ClaveChat, e: EstadoAsesoria): ClaveChat | null {
  const act = preguntaActual(e);
  const lista = act ? [...respondidas(e), act] : respondidas(e);
  const i = lista.indexOf(k);
  return i > 0 ? lista[i - 1] : null;
}

/** La pregunta tal como se dice en el hilo: con el acuse de la respuesta anterior, si agrega algo. `acuse: false` en una pregunta que
 *  se vuelve a hacer («Cambiar algo»): ahí no se acusa lo de antes. */
export function preguntaDe(k: ClaveChat, e: EstadoAsesoria, opts: { acuse?: boolean } = {}): PreguntaChat {
  const base = PREGUNTAS[k];
  const p = k === "edad" && e.numeros.compra === "dos" ? { ...base, texto: "¿Qué edad tiene el mayor de los dos? Mientras más joven, a más años presta el banco." } : base;
  if (opts.acuse === false) return p;
  const ant = anteriorDe(k, e);
  const acuse = ant ? acuseDe(ant, e) : null;
  return acuse ? { ...p, texto: `${acuse} ${p.texto}` } : p;
}

/** LA VUELTA AL GUION (punto 1): cerrada una duda, Franco repite la pregunta pendiente en un mensaje propio, corto y sin el acuse. */
const REENCAUCE: Record<ClaveChat, string> = {
  experiencia: "Volvamos a lo de tu experiencia: ¿es tu primera inversión?",
  tipoRenta: "Volvamos a tus ingresos: ¿cómo los recibes?",
  renta: "Volvamos a tu renta: ¿cuánto recibes al mes, líquido?",
  compra: "Volvamos a lo de complementar renta: ¿compras solo o con alguien?",
  renta2: "Volvamos a la otra renta: ¿cuánto recibe al mes, líquido?",
  tipoRenta2: "Volvamos a la otra renta: ¿cómo recibe sus ingresos?",
  edad: "Volvamos a tu edad: ¿cuántos años tienes?",
  pie: "Volvamos a lo del pie: ¿cuánto tienes hoy?",
  plataPie: "Volvamos a las cuotas del pie: ¿cuánto puedes poner al mes?",
  financiamiento: "Volvamos a lo del financiamiento: ¿cuánto te financia el banco?",
  deudas: "Volvamos a tus deudas: ¿cuánto pagas al mes en otras deudas?",
  preaprobado: "Volvamos a la preaprobación: ¿la tienes?",
  donde: "Volvamos a la búsqueda: ¿dónde buscamos?",
  plata: "Volvamos a la plata al mes: ¿cuánto puedes poner de tu bolsillo?",
};
export function reencauce(k: ClaveChat, e: EstadoAsesoria): string {
  if (k === "edad" && e.numeros.compra === "dos") return "Volvamos a la edad: ¿qué edad tiene el mayor de los dos?";
  return REENCAUCE[k];
}

/** CUÁNDO SE CIERRA UNA DUDA (punto 1): la respuesta de Franco llegó entera, no termina preguntándole algo a la persona y no trae
 *  opciones para elegir. Mientras siga abierta, el guion espera (no vuelve la pregunta, ni sus opciones, ni el campo del monto). Una
 *  respuesta que falla o el tope de preguntas también la cierran (lo decide la pantalla: ahí no hay respuesta que esperar). */
export function dudaCerrada(m: { texto: string; opciones: readonly unknown[] }): boolean {
  if (m.opciones.length > 0) return false;
  return !/[?¿]\s*[»"”)]?\s*$/.test(m.texto.trim());
}

/** EL RITMO (punto 3): cuánto dura «Franco está escribiendo» antes de un mensaje del guion. 500 ms más 10 ms por carácter, con tope
 *  de 1,5 s: una pregunta corta sale en ~0,8 s y una larga en 1,5 s. */
export const PAUSA_MIN_MS = 500;
export const PAUSA_POR_CARACTER_MS = 10;
export const PAUSA_MAX_MS = 1500;
export const pausaDe = (texto: string): number => Math.min(PAUSA_MAX_MS, PAUSA_MIN_MS + PAUSA_POR_CARACTER_MS * texto.length);

/** LA ESCRITURA (v2.2, punto 1): después de «Franco está escribiendo», el texto aparece de a poco, igual para el guion, los acuses, los
 *  «Volvamos a» y las respuestas de Franco. 15 ms por carácter, entre 250 ms y 2 s: una pregunta de 80 caracteres se escribe en 1,2 s
 *  y una respuesta larga, en 2 s. */
export const TIPEO_MIN_MS = 250;
export const TIPEO_POR_CARACTER_MS = 15;
export const TIPEO_MAX_MS = 2000;
export const duracionTipeo = (texto: string): number => Math.min(TIPEO_MAX_MS, Math.max(TIPEO_MIN_MS, TIPEO_POR_CARACTER_MS * texto.length));
/** Cuántos caracteres se ven a los `ms` de empezar a escribirlo (0 al inicio, el texto entero al terminar). */
export function tramoTipeo(texto: string, ms: number): number {
  if (ms <= 0) return 0;
  return Math.min(texto.length, Math.ceil((texto.length * ms) / duracionTipeo(texto)));
}

/** UNA SOLA RESPUESTA (v2.2, punto 2): de un turno de Franco se muestra solo el texto final. La ruta transmite la primera versión
 *  mientras llega y, si pasa de 80 palabras o un control la cambia, pide otra y la manda al final: mostrar lo transmitido hacía ver una
 *  respuesta y después otra. Lo transmitido (`delta`) no se muestra: devuelve null y sigue «Franco está escribiendo». */
export const muestraDelTurno = (m: { t: string; visible?: string }): string | null => (m.t === "fin" && m.visible ? m.visible : null);

/** LA PREGUNTA EN CURSO: la primera sin responder, en el orden del hilo; null con todo respondido (el cierre). */
export function preguntaActual(e: EstadoAsesoria): ClaveChat | null {
  const n = e.numeros;
  if (!e.experiencia) return "experiencia";
  if (!n.tipoRenta) return "tipoRenta";
  if (n.renta == null) return "renta";
  if (!n.compra) return "compra";
  if (n.compra === "dos" && !n.montos?.renta2) return "renta2";
  if (n.compra === "dos" && !n.tipoRenta2) return "tipoRenta2";
  if (typeof n.montos?.edad !== "number") return "edad";
  if (!n.pie) return "pie";
  if (n.pie === "pc" && !n.cuota) return "plataPie";
  if (n.financiamiento == null) return "financiamiento";
  if (!n.deudas) return "deudas";
  if (!n.preaprobado) return "preaprobado";
  if (!e.donde || e.eligiendo) return "donde";
  if (e.aporte == null) return "plata";
  return null;
}

/** Las preguntas ya respondidas, en orden (el hilo las vuelve a dibujar con su respuesta). */
export function respondidas(e: EstadoAsesoria): ClaveChat[] {
  const orden = ORDEN;
  const actual = preguntaActual(e);
  const fin = actual ? orden.indexOf(actual) : orden.length;
  const n = e.numeros;
  return orden.slice(0, fin).filter((k) => {
    if (k === "renta2" || k === "tipoRenta2") return n.compra === "dos";
    if (k === "plataPie") return n.pie === "pc";
    // La plata al mes ya dicha para el pie no se pregunta de nuevo (LINEA_YA_DICHA).
    if (k === "plata") return n.pie !== "pc";
    return true;
  });
}

/** El paso del recorrido de siempre (lo usan la ruta del chat, los eventos y el perfil). */
export function pasoDe(e: EstadoAsesoria): Paso {
  const k = preguntaActual(e);
  if (k === "experiencia") return "gancho";
  if (k === "donde") return "donde";
  if (k === "plata") return "aporte";
  if (k == null) return "cierre";
  return "numeros";
}

/** ¿Ya están los números (se puede mostrar la tarjeta del tope)? */
export const numerosListos = (e: EstadoAsesoria): boolean => {
  const k = preguntaActual(e);
  return k === null || k === "donde" || k === "plata";
};

const pesosTxt = (n: number) => `$${miles(n)}`;
/** Lo que dijo la persona, como su burbuja en el hilo. */
export function textoRespuesta(k: ClaveChat, e: EstadoAsesoria): string {
  const n = e.numeros;
  const op = (id: string | undefined | null) => PREGUNTAS[k].opciones?.find((o) => o.id === id)?.texto ?? "";
  switch (k) {
    case "experiencia": return op(e.experiencia);
    case "tipoRenta": return op(n.tipoRenta);
    case "tipoRenta2": return op(n.tipoRenta2);
    case "compra": return op(n.compra);
    case "renta": return e.dichos?.renta ?? pesosTxt(n.montos?.renta ?? 0);
    case "renta2": return e.dichos?.renta2 ?? pesosTxt(n.montos?.renta2 ?? 0);
    case "edad": return `${n.montos?.edad ?? ""} años`;
    case "pie": return e.dichos?.pie ?? (n.pie === "pc" ? "No tengo pie" : `UF ${miles(n.montos?.pie ?? 0)}`);
    case "plataPie": return textoMes(n.montos?.cuota ?? 0);
    case "financiamiento": return e.dichos?.financiamiento ?? `${n.financiamiento} %`;
    case "deudas": return (n.montos?.deudas ?? 0) === 0 ? "Ninguna" : e.dichos?.deudas ?? pesosTxt(n.montos?.deudas ?? 0);
    case "preaprobado": return op(n.preaprobado);
    case "donde": return e.donde?.modo === "metro" ? "Cerca del metro" : e.donde?.modo === "todas" ? "Me da igual" : (e.donde?.comunas ?? []).join(", ") || "Elegir en el mapa";
    case "plata": return textoMes(e.aporteLibre ? ALTO_MAXIMO : e.aporte ?? 0);
  }
}

// ── LAS RESPUESTAS ────────────────────────────────────────────────────────────
/** Elegir una opción. Devuelve el estado nuevo (la pregunta siguiente sale de él). */
export function aplicarEleccion(e: EstadoAsesoria, k: ClaveChat, id: string): EstadoAsesoria {
  const n = e.numeros;
  const con = (x: Partial<Numeros>): EstadoAsesoria => ({ ...e, numeros: { ...n, ...x } });
  switch (k) {
    // El objetivo y la lupa ya no se preguntan (decisión de Fabrizio, 02-dic-2026): «ambas» y «prefiero».
    case "experiencia": return { ...e, experiencia: id as EstadoAsesoria["experiencia"], objetivo: e.objetivo ?? "ambas", lupa: e.lupa ?? "prefiero" };
    case "tipoRenta": return con({ tipoRenta: id as TipoRenta });
    case "tipoRenta2": return con({ tipoRenta2: id as TipoRenta });
    case "compra": return con(id === "dos" ? { compra: "dos" } : { compra: "solo", tipoRenta2: undefined, montos: { ...n.montos, renta2: undefined } });
    case "financiamiento": return { ...con({ financiamiento: (id === "nose" ? 80 : Number(id)) as Financiamiento }), dichos: { ...e.dichos, financiamiento: id === "nose" ? "No sé" : undefined } };
    case "preaprobado": return con({ preaprobado: id as Numeros["preaprobado"] });
    case "plataPie": case "plata": {
      const m = Number(id);
      const aporte = (m >= ALTO_MAXIMO ? ALTO_MAXIMO : m) as Aporte;
      const pieCuotas = n.pie === "pc";
      return {
        ...e, aporte, aporteLibre: m >= ALTO_MAXIMO,
        numeros: pieCuotas ? { ...n, cuota: (chipDeMonto("cuota", m) ?? "c1") as Numeros["cuota"], montos: { ...n.montos, cuota: m } } : n,
      };
    }
    case "donde":
      if (id === "mapa") return { ...e, donde: { modo: "comunas", comunas: e.donde?.modo === "comunas" ? e.donde.comunas : [] }, eligiendo: "comunas" };
      if (id === "metro") return { ...e, donde: { modo: "metro", comunas: [] }, eligiendo: "metro" };
      return { ...e, donde: { modo: "todas", comunas: [] }, eligiendo: null };
    default: return e;
  }
}

/** Los rangos que se aceptan; fuera de ellos Franco lo dice y repite la pregunta. */
export const RANGOS_MONTO = {
  renta: { min: 200_000, max: 100_000_000 },
  edad: { min: 18, max: 85 },
  pieUF: { min: 0, max: 100_000 },
  deudas: { min: 0, max: 20_000_000 },
} as const;
export const ERRORES_MONTO = {
  renta: "Escríbelo en pesos al mes, por ejemplo 2.500.000.",
  edad: "Escribe tu edad en años, por ejemplo 35.",
  pie: "Escríbelo en pesos o en UF, por ejemplo 30.000.000 o UF 850.",
  deudas: "Escríbelo en pesos al mes, por ejemplo 150.000, o 0 si no tienes.",
  sinUF: "Dame un segundo: estoy trayendo el valor de la UF.",
} as const;

/** Responder una pregunta de monto. `valor` en la unidad del campo; el pie se guarda en UF. `texto`: lo que escribió la persona, tal
 *  cual (su burbuja lo muestra así: el pie en pesos queda en pesos; punto 2). */
export function aplicarMonto(e: EstadoAsesoria, k: ClaveChat, valor: number, unidad: Unidad, uf: number | null, texto?: string): { ok: true; e: EstadoAsesoria } | { ok: false; error: string } {
  const r = aplicarMontoSinTexto(e, k, valor, unidad, uf);
  if (!r.ok) return r;
  return { ok: true, e: { ...r.e, dichos: { ...r.e.dichos, [k]: texto?.trim() || undefined } } };
}
function aplicarMontoSinTexto(e: EstadoAsesoria, k: ClaveChat, valor: number, unidad: Unidad, uf: number | null): { ok: true; e: EstadoAsesoria } | { ok: false; error: string } {
  const n = e.numeros;
  const montos = n.montos ?? {};
  const enPesos = unidad === "UF" ? (uf ? valor * uf : NaN) : valor;
  if (!Number.isFinite(valor) || valor < 0) return { ok: false, error: k === "edad" ? ERRORES_MONTO.edad : k === "pie" ? ERRORES_MONTO.pie : k === "deudas" ? ERRORES_MONTO.deudas : ERRORES_MONTO.renta };
  if (k === "renta" || k === "renta2") {
    if (!Number.isFinite(enPesos)) return { ok: false, error: ERRORES_MONTO.sinUF };
    const v = Math.round(enPesos);
    if (v < RANGOS_MONTO.renta.min || v > RANGOS_MONTO.renta.max) return { ok: false, error: ERRORES_MONTO.renta };
    if (k === "renta") return { ok: true, e: { ...e, numeros: { ...n, renta: chipDeMonto("renta", v) as Numeros["renta"], montos: { ...montos, renta: v } } } };
    return { ok: true, e: { ...e, numeros: { ...n, montos: { ...montos, renta2: v } } } };
  }
  if (k === "edad") {
    const v = Math.round(valor);
    if (v < RANGOS_MONTO.edad.min || v > RANGOS_MONTO.edad.max) return { ok: false, error: ERRORES_MONTO.edad };
    return { ok: true, e: { ...e, numeros: { ...n, edad: chipDeEdad(v), montos: { ...montos, edad: v } } } };
  }
  if (k === "pie") {
    let pieUF: number;
    if (unidad === "UF") pieUF = Math.round(valor);
    else { if (!uf) return { ok: false, error: ERRORES_MONTO.sinUF }; pieUF = Math.round(valor / uf); }
    if (pieUF > RANGOS_MONTO.pieUF.max) return { ok: false, error: ERRORES_MONTO.pie };
    // Sin pie, la pregunta de la plata al mes (el pie en cuotas).
    if (pieUF <= 0) return { ok: true, e: { ...e, numeros: { ...n, pie: "pc", montos: { ...montos, pie: undefined } } } };
    return { ok: true, e: { ...e, numeros: { ...n, pie: chipDeMonto("pie", pieUF) as Numeros["pie"], cuota: undefined, montos: { ...montos, pie: pieUF, cuota: undefined } } } };
  }
  if (k === "deudas") {
    if (!Number.isFinite(enPesos)) return { ok: false, error: ERRORES_MONTO.sinUF };
    const v = Math.round(enPesos);
    if (v > RANGOS_MONTO.deudas.max) return { ok: false, error: ERRORES_MONTO.deudas };
    return { ok: true, e: { ...e, numeros: { ...n, deudas: chipDeMonto("deudas", v) as Numeros["deudas"], montos: { ...montos, deudas: v } } } };
  }
  return { ok: false, error: ERRORES_MONTO.renta };
}

// ── EL CAMPO DEL MONTO ────────────────────────────────────────────────────────
/** El número que manda el campo: sin los puntos de miles (el campo muestra «2.500.000», viaja 2500000). null si está vacío. */
export function numeroDelCampo(texto: string): number | null {
  const d = texto.replace(/\D/g, "");
  return d ? Number(d) : null;
}

/** LO ESCRITO CON PALABRAS (02b): «30 millones», «850 UF», «2,5 millones», «$2.500.000», «150 mil». null si no es un monto (es una
 *  duda: va a Franco). `conPalabras`: lo dijo con letras, y Franco confirma el monto («Anoto $30.000.000.»). */
export function leerMonto(texto: string, unidadCampo: Unidad | null): { valor: number; unidad: Unidad; conPalabras: boolean } | null {
  const t = texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const m = t.match(/^(?:\$|uf)?\s*([\d.,]+)\s*(millones|millon|mm|palos|mil|lucas|uf)?\s*(uf|pesos)?$/);
  if (!m) return null;
  const num = m[1], mult = m[2] ?? "", cola = m[3] ?? "";
  const uf = t.startsWith("uf") || mult === "uf" || cola === "uf";
  const escala = mult === "millones" || mult === "millon" || mult === "mm" || mult === "palos" ? 1_000_000 : mult === "mil" || mult === "lucas" ? 1000 : 1;
  let x: number;
  // Con «millones» o «mil», «2,5» y «2.5» son decimales; «1.500» con puntos de miles, no.
  if (escala > 1 && !/^\d{1,3}(\.\d{3})+$/.test(num)) x = Number(num.replace(",", "."));
  else x = Number(num.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(x)) return null;
  const valor = Math.round(x * escala);
  return { valor, unidad: uf ? "UF" : unidadCampo === "UF" ? "UF" : "$", conPalabras: /[a-z]/.test(t) };
}

/** La confirmación de un monto dicho con palabras (va como acuse al comienzo de la pregunta siguiente). */
export function confirmarMonto(valor: number, unidad: Unidad): string { return unidad === "UF" ? `Anoto UF ${miles(valor)}.` : `Anoto $${miles(valor)}.`; }

// ── «CAMBIAR ALGO» (lámina 05) ────────────────────────────────────────────────
/** Lo que se puede cambiar desde el cierre: cada respuesta, con su nombre corto (las opciones de «¿Qué cambiamos?»). */
export const ETIQUETA_CAMBIO: Record<ClaveChat, string> = {
  experiencia: "Mi experiencia", tipoRenta: "Cómo recibo mis ingresos", renta: "Mi renta", compra: "Si complemento renta", renta2: "La otra renta",
  tipoRenta2: "Cómo recibe la otra persona", edad: "Mi edad", pie: "Mi pie", plataPie: "Plata al mes", financiamiento: "Financiamiento",
  deudas: "Mis deudas", preaprobado: "Preaprobación", donde: "Dónde busco", plata: "Plata al mes",
};
/** Las opciones de «Cambiar algo»: las respuestas que tiene (sin las que dependen de otra, que se vuelven a preguntar solas). */
export function opcionesCambio(e: EstadoAsesoria): Opcion[] {
  return respondidas(e).filter((k) => k !== "renta2" && k !== "tipoRenta2" && k !== "plataPie").map((k) => ({ id: k, texto: ETIQUETA_CAMBIO[k] }));
}
/** Volver a preguntar una respuesta: las demás quedan, y al contestarla el chat vuelve al cierre. */
export function borrarRespuesta(e0: EstadoAsesoria, k: ClaveChat): EstadoAsesoria {
  const e: EstadoAsesoria = e0.dichos?.[k] != null ? { ...e0, dichos: { ...e0.dichos, [k]: undefined } } : e0;
  const n = e.numeros;
  const m = n.montos ?? {};
  switch (k) {
    case "experiencia": return { ...e, experiencia: null };
    case "tipoRenta": return { ...e, numeros: { ...n, tipoRenta: undefined } };
    case "renta": return { ...e, numeros: { ...n, renta: undefined, montos: { ...m, renta: undefined } } };
    case "compra": return { ...e, numeros: { ...n, compra: undefined, tipoRenta2: undefined, montos: { ...m, renta2: undefined } } };
    case "edad": return { ...e, numeros: { ...n, edad: undefined, montos: { ...m, edad: undefined } } };
    case "pie": return { ...e, numeros: { ...n, pie: undefined, cuota: undefined, montos: { ...m, pie: undefined, cuota: undefined } } };
    case "financiamiento": return { ...e, numeros: { ...n, financiamiento: undefined } };
    case "deudas": return { ...e, numeros: { ...n, deudas: undefined, montos: { ...m, deudas: undefined } } };
    case "preaprobado": return { ...e, numeros: { ...n, preaprobado: undefined } };
    case "donde": return { ...e, donde: null, eligiendo: null };
    case "plataPie": return { ...e, aporte: null, aporteLibre: false, numeros: { ...n, cuota: undefined, montos: { ...m, cuota: undefined } } };
    case "plata": return { ...e, aporte: null, aporteLibre: false };
    default: return e;
  }
}

// ── EL HILO (lámina 02): lo que se dibuja, en orden. Puro: sale de las respuestas y de los mensajes sueltos ──────────────────────
/** Un mensaje suelto (una duda y su respuesta, la vuelta al guion, «¿Qué cambiamos?»). Su contenido lo guarda la pantalla; acá solo
 *  va dónde se dibuja. `ancla`: cuántas respuestas había cuando se agregó. `pos`: «tras» va justo después de la última respuesta;
 *  «antes» va después de la pregunta en curso. El hilo ya NO repite la pregunta después de una duda (v2.1, punto 1): la vuelta la
 *  agrega la pantalla como un mensaje propio, recién cuando la duda se cierra (`dudaCerrada`, `reencauce`). */
export interface ExtraHilo { id: number; ancla: number; pos: "antes" | "tras" }
export type ItemHilo =
  | { tipo: "franco"; clave: ClaveChat; texto: string; key: string }
  | { tipo: "yo"; clave: ClaveChat; texto: string; key: string }
  | { tipo: "extra"; id: number; key: string }
  | { tipo: "resultado"; key: string }
  | { tipo: "cierre"; key: string };
/** El ancla de los mensajes de un cambio («Cambiar algo»): van después de todo el hilo de antes del cambio. */
export const ANCLA_CAMBIO = 1000;

export function armarHilo(e: EstadoAsesoria, extras: readonly ExtraHilo[], cambio?: { antes: EstadoAsesoria; clave: ClaveChat } | null): ItemHilo[] {
  const ext = (a: number, pos: ExtraHilo["pos"]): ItemHilo[] => extras.filter((x) => x.ancla === a && x.pos === pos).map((x) => ({ tipo: "extra", id: x.id, key: `x${x.id}` }));
  const franco = (k: ClaveChat, s: EstadoAsesoria, sufijo = ""): ItemHilo => ({ tipo: "franco", clave: k, texto: preguntaDe(k, s, { acuse: !sufijo }).texto, key: `f-${k}${sufijo}` });
  // Un cambio: el hilo de antes, y al final la pregunta que se vuelve a hacer.
  if (cambio) {
    const base = armarHilo(cambio.antes, extras.filter((x) => x.ancla < ANCLA_CAMBIO));
    return [...base, ...ext(ANCLA_CAMBIO, "tras"), franco(cambio.clave, e, "-c"), ...ext(ANCLA_CAMBIO, "antes")];
  }
  const resp = respondidas(e);
  const actual = preguntaActual(e);
  const out: ItemHilo[] = [];
  for (let i = 0; i <= resp.length; i++) {
    out.push(...ext(i, "tras"));
    // La tarjeta del resultado, después de la preaprobación (lámina 03).
    if (i > 0 && resp[i - 1] === "preaprobado") out.push({ tipo: "resultado", key: "resultado" });
    const k = i < resp.length ? resp[i] : actual;
    if (k == null) { out.push({ tipo: "cierre", key: "cierre" }, ...ext(i, "antes")); break; }
    out.push(franco(k, e));
    out.push(...ext(i, "antes"));
    if (i < resp.length) out.push({ tipo: "yo", clave: k, texto: textoRespuesta(k, e), key: `y-${k}` });
  }
  return out;
}

// ── LOS TEXTOS DE LA LÁMINA (02-dic-2026) ────────────────────────────────────
export const CHAT_COPY = {
  entrada: { marca: "FRANCO", titulo: "Veamos qué deptos son buena inversión para ti", cuerpo: "Te hago unas preguntas y te muestro los que te alcanzan. Son dos minutos.", empezar: "Empezar", verMapa: "Ver el mapa" },
  franco: "Franco",
  verMapa: "Ver el mapa",
  volverChat: "Volver al chat",
  abrirChat: "Abrir el chat",
  campoDuda: "Pregúntale a Franco",
  tuRespuesta: "Tu respuesta",
  tuMensaje: "Tu mensaje",
  enviar: "Enviar",
  abc: "abc",
  abcAria: "Escribir una duda",
  num: "123",
  numAria: "Escribir un monto",
  escribeDuda: "Escribe tu duda",
  resultado: {
    alcanza: "Con lo que me contaste, te alcanza para deptos de hasta",
    deptos: (n: number) => ({ fuerte: `${miles(n)} ${n === 1 ? "depto" : "deptos"}`, resto: n === 1 ? " que conviene está dentro de ese monto." : " que convienen están dentro de ese monto." }),
    comoLoCalcule: "Cómo lo calculé",
    // Sin pie (no está en la lámina; va en el reporte como propuesta): en vez de la tarjeta, una línea.
    sinPie: "Sin pie, hoy no te alcanza para un usado. En un nuevo, el pie se paga en cuotas según cada proyecto.",
  },
  calculo: {
    titulo: "Cómo lo calculé",
    cerrar: "Cerrar",
    banco: "Lo que te presta el banco",
    conRenta: (renta: number) => `Con tu renta de $${miles(renta)}`,
    conPie: (fin: number) => `Hasta ${fin} % del precio`,
    pie: "Tu pie",
    total: "Te alcanza para",
    /** Un solo criterio, el mismo del chat (punto 8): el dividendo hasta 25 % de la renta y todas las deudas juntas hasta la carga
     *  (40 % con contrato), y qué límite manda. */
    nota: (cap: { plazo: number; limita: "pie" | "renta" | "deudas"; cargaMaxPct: number; pieUF?: number }, tasa: string) =>
      `Crédito a ${cap.plazo} años con tasa ${tasa} %. El banco suele aceptar un dividendo de hasta ${DIVIDENDO_MAX_PCT} % de tu renta, y todas tus deudas juntas, dividendo incluido, hasta ${cap.cargaMaxPct} %. ${
        cap.limita === "pie" ? "Acá manda tu pie: tu renta daría para más, pero el banco financia solo una parte del precio." :
        cap.limita === "deudas" ? "Acá mandan tus deudas: lo que ya pagas al mes baja el dividendo que te aceptan." :
        cap.pieUF === 0 ? "Acá manda tu renta." : "Acá manda tu renta: con tu pie te alcanzaría para más."}`,
    entendido: "Entendido",
  },
  cierre: {
    listo: "Listo. Esto es lo que encontré para ti.",
    deptos: (n: number, lugar: string | null) => `${n === 1 ? "depto" : "deptos"}${lugar ? ` ${lugar}` : ""} ${n === 1 ? "conviene y te alcanza" : "convienen y te alcanzan"}`,
    hasta: (tope: number) => `Hasta UF ${miles(tope)}`,
    solos: (n: number) => `${miles(n)} se ${n === 1 ? "paga solo" : "pagan solos"} con su arriendo`,
    verlos: "Verlos en el mapa",
    tres: "Muéstrame los 3 mejores",
    cambiar: "Cambiar algo",
    queCambiamos: "¿Qué cambiamos?",
    sinTres: "Con lo que me contaste, todavía no tengo tres para mostrarte.",
    errorTres: "No pude traerlos. Prueba de nuevo en un rato.",
    topeTres: "Ya pediste muchas veces. Prueba de nuevo en un rato.",
  },
  plegado: {
    comunas: "Toca las comunas que te interesan. Los números son los deptos que te alcanzan en cada una.",
    metro: "Estos son los deptos que te alcanzan cerca de una estación de metro.",
    listo: "Listo",
    quitar: (c: string) => `Quitar ${c}`,
  },
  tarjeta: { flujo: "Arriendo y lo de cada mes", flujoCorto: "Arriendo y al mes", ver: "Ver este depto", conValores: (arriendo: number, flujo: number) => `Arriendo $${miles(Math.round(arriendo / 1000) * 1000)} · ${flujo < 0 ? "Pones" : "Te sobran"} $${miles(Math.round(Math.abs(flujo) / 1000) * 1000)}` },
  cuenta: {
    titulo: "Guardo tu perfil y te abro este depto",
    /** Tras «Sí, avísame» en la conversación (pasada del 03-dic-2026, punto 5): no abre un depto, avisa. */
    tituloAviso: "Guardo tu perfil y te aviso",
    /** «Invertir con Franco» sin cuenta (las dos puertas, 04-dic-2026): la cuenta primero, después la firma. */
    tituloInvertir: "Guardo tu perfil y seguimos con la orden",
    cuerpo: "Crea tu cuenta gratis. El primer depto va de regalo.",
    cuerpoInvertir: "Crea tu cuenta gratis. Firmar la orden no tiene costo.",
    perfil: "TU PERFIL DE INVERSIÓN",
    google: "Continuar con Google",
    correo: "Usar mi correo",
    ahoraNo: "Ahora no",
    campoCorreo: "Tu correo",
    placeholder: "nombre@correo.cl",
    mandarCodigo: "Mandarme el código",
    codigo: "Código",
    codigoBajada: (correo: string) => `Te mandamos un código a ${correo}. Escríbelo acá.`,
    entrar: "Entrar",
    otroCorreo: "Usar otro correo",
  },
} as const;

/** LAS OPCIONES DEL CIERRE (punto 6): «Muéstrame los 3 mejores» solo si hay deptos y todavía no los vio; «Cambiar algo» siempre. */
export function opcionesCierre(o: { hayDeptos: boolean; tresVistos: boolean }): Opcion[] {
  return [...(o.hayDeptos && !o.tresVistos ? [{ id: "tres", texto: CHAT_COPY.cierre.tres }] : []), { id: "cambiar", texto: CHAT_COPY.cierre.cambiar }];
}
