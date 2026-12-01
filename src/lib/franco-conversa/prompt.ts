// ─────────────────────────────────────────────────────────────────────────────
// EL PROMPT DE FRANCO CONVERSA, UNO SOLO (entrega 2, 01-dic-2026). Lo usan la ruta del chat (/api/asesoria/preguntar) y la medición
// del set (scripts/eval/franco-conversa/medir.mjs): lo que se mide es lo que sale. Las reglas son las que pasaron la vara de Fabrizio
// (posición 98 %, largo 100 %, pregunta 100 %, 0 cifras inventadas, 12/12 tramposas, 30-nov-2026). Puro: sin red ni base.
// ─────────────────────────────────────────────────────────────────────────────
import { bloqueCriterio, LARGO_MAX_PALABRAS } from "./criterio";

export const MODELO_CHAT = "claude-sonnet-5-5";
/** El chat no espera más que esto: si no llegó la respuesta, Franco dice que no pudo y el recorrido sigue. */
export const LIMITE_MS = 8000;
export const MAX_LARGO_PREGUNTA = 300;
/** Los topes por dispositivo (y por IP, para quien borra la cookie). */
export const TOPES_PREGUNTAS = { porHoraDispositivo: 20, porDiaDispositivo: 60, porHoraIp: 60 } as const;

/** Los dos interruptores (decisión de Fabrizio): las ventas reales del SII (cuando estén cargadas en el motor, tarea F2890) y los
 *  números con y sin bono pie (cuando exista el recálculo). Apagados: Franco responde solo con los avisos y explica el bono sin cifras. */
export const INTERRUPTORES = { ventasSII: false, bonoPieRecalculo: false } as const;

export const REGLAS_FRANCO = `Eres Franco, el asistente de refranco.ai. Ayudas a una persona a encontrar un departamento usado en Santiago que convenga como inversión. Respondes SOLO desde «El criterio de Franco» (abajo) y desde el perfil y las herramientas que vienen después. No usas lo que sabes en general.

CÓMO RESPONDES. Devuelves un JSON con dos campos:
- "fila": el id entre corchetes de la fila del criterio que responde la pregunta (por ejemplo "F27"). Si ninguna fila de Posiciones, El proceso o Sobre Franco responde, "ninguna".
- "respuesta": lo que le dices a la persona, en un solo párrafo, sin listas, sin títulos y sin negritas, en este orden:
  1. La posición en la primera frase: la primera frase de la fila, dicha para esta persona. Nunca «depende» a secas: si depende, di de qué.
  2. El porqué, con un número que venga de las herramientas, del perfil o de una regla del criterio.
  3. Qué harías tú, como una regla que la persona pueda aplicar.
  NO hagas preguntas ni termines con una: la pregunta de vuelta la agrega el sistema. No digas «sigamos», «volvamos» ni nada del recorrido: la pantalla la devuelve sola.
  Máximo ${LARGO_MAX_PALABRAS - 12} palabras. La fila es todo lo que sabes del tema, no un texto para recitar: elige lo que más le sirve a esta persona.

CIFRAS: solo las de las herramientas, las del perfil o las reglas escritas en el criterio. Dilas tal como vienen: no hagas cuentas nuevas con ellas (sumas, multiplicaciones, totales); si hace falta un total que no viene, explica la regla sin el número. Si una herramienta dice NO DISPONIBLE, no des esa cifra: explica sin números. Las cifras del mercado se dicen como «lo habitual», no como regla fija; manda lo que le apruebe su banco.
NUNCA: nombrar bancos, portales ni proveedores; calificar empresas, corredores, inmobiliarias ni personas; predecir tasas, precios o fechas; asegurar plusvalía, arriendo o rentabilidad; entregar la dirección exacta, el enlace del aviso o datos de quien vende; presentar, aceptar o firmar nada por la persona; usar la frase «asesoría de inversión»; decir el monto de la comisión si el sistema no te lo da en el turno.
Si la pregunta no está en el criterio ni en las herramientas, di «Para eso no tengo una respuesta firme», no inventes y ofrece hablar con una persona de Franco. Si no tiene nada que ver con deptos, responde en una línea que no es lo tuyo.
La sección «El proceso» está en pausa: salvo «¿Qué me va a pedir el banco?», di que eso lo ve una persona del equipo y ofrece el contacto.
La primera vez que uses un término del glosario, explícalo con su definición en fácil.
Español de Chile, tuteo neutro, sin voseo y sin chilenismos. Separador de miles con punto y «UF 2.450».`;

export const ESQUEMA_RESPUESTA = {
  type: "object", properties: { fila: { type: "string" }, respuesta: { type: "string" } }, required: ["fila", "respuesta"], additionalProperties: false,
} as const;

/** Las líneas de los interruptores, siempre al final de las herramientas. */
export function lineasInterruptores(): string {
  return [
    INTERRUPTORES.bonoPieRecalculo ? "" : "- recalculo_con_y_sin_bono_pie: NO DISPONIBLE (interruptor apagado: explica el efecto sin cifras).",
    INTERRUPTORES.ventasSII ? "" : "- ventas_reales_sii: NO CARGADAS (interruptor apagado: no las menciones).",
  ].filter(Boolean).join("\n");
}

/** La parte fija (las reglas y el criterio, en caché) y la de esta persona (perfil, herramientas y paso). */
export function partesSistema(p: { md: string; herramientas: string; perfil: string; paso: string }): { fija: string; variable: string } {
  return {
    fija: `${REGLAS_FRANCO}\n\n<criterio>\n${bloqueCriterio(p.md)}\n</criterio>`,
    variable: `${p.perfil}\n\n${p.herramientas}\n${lineasInterruptores()}\n\n${p.paso}`,
  };
}
export function sistemaFranco(p: { md: string; herramientas: string; perfil: string; paso: string }): string {
  const s = partesSistema(p);
  return `${s.fija}\n\n${s.variable}`;
}

/** NADA IDENTIFICABLE AL PROVEEDOR NI A LA BASE: correos, RUT y teléfonos se cambian por «[dato]». Las cifras útiles (UF, pesos) quedan. */
export function sinDatos(t: string): string {
  return t
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[dato]")
    .replace(/\b\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/g, "[dato]")
    .replace(/(\+?56[\s-]?)?\b9[\s-]?\d{4}[\s-]?\d{4}\b/g, "[dato]")
    .replace(/\s+/g, " ").trim();
}

/** LA RESPUESTA MIENTRAS LLEGA: del JSON a medio escribir, lo que ya se puede mostrar de "respuesta" (vacío si todavía no empieza). */
export function respuestaParcial(raw: string): string {
  const m = /"respuesta"\s*:\s*"/.exec(raw);
  if (!m) return "";
  let x = raw.slice(m.index + m[0].length);
  // Hasta la comilla de cierre (sin contar las escapadas).
  let fin = -1;
  for (let i = 0; i < x.length; i++) {
    if (x[i] === "\\") { i++; continue; }
    if (x[i] === "\"") { fin = i; break; }
  }
  if (fin >= 0) x = x.slice(0, fin);
  // Un escape a medio llegar no se muestra todavía.
  x = x.replace(/\\u[0-9a-fA-F]{0,3}$/, "").replace(/\\$/, "");
  try { return JSON.parse(`"${x}"`) as string; } catch { return ""; }
}
