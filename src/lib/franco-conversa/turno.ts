// ─────────────────────────────────────────────────────────────────────────────
// UN TURNO DE FRANCO CONVERSA (entrega 2, 01-dic-2026): lo mismo para la ruta del chat y para la medición del set. El modelo responde
// con la fila y la respuesta; el código agrega la pregunta de vuelta, mete el monto de la comisión solo si preguntan cuánto, y si la
// respuesta pasa de 80 palabras pide otra versión más corta (nunca corta el texto). `alDelta` recibe la respuesta mientras llega (la
// primera versión); si hubo que pedir otra, el resultado trae `reemplazada`.
// ─────────────────────────────────────────────────────────────────────────────
import type Anthropic from "@anthropic-ai/sdk";
import { armarRespuesta, avisoComision, filasDelCriterio, palabras, preguntaDeVuelta, preguntaPorMonto, LARGO_MAX_PALABRAS, type PerfilConversa } from "./criterio";
import { ESQUEMA_RESPUESTA, MODELO_CHAT, respuestaParcial } from "./prompt";

export const REINTENTOS_LARGO = 2;
/** US$ por millón de tokens de Sonnet 5.5 (entrada, salida, escritura y lectura de caché). */
const PRECIO = { in: 2, out: 10, w: 2.5, r: 0.1 };

export interface ResultadoTurno {
  fila: string;
  clave: string;
  respuesta: string;
  pregunta: string | null;
  visible: string;
  palabras: number;
  intentos: number;
  reemplazada: boolean;
  costoUSD: number;
  comision: boolean;
  /** «Para eso no tengo una respuesta firme»: queda anotada (sin datos de la persona). */
  sinRespuesta: boolean;
}

const costo = (u: Anthropic.Usage) =>
  ((u.input_tokens * PRECIO.in) + (u.output_tokens * PRECIO.out) + ((u.cache_creation_input_tokens ?? 0) * PRECIO.w) + ((u.cache_read_input_tokens ?? 0) * PRECIO.r)) / 1e6;

export async function ejecutarTurno(p: {
  cliente: Anthropic;
  md: string;
  partes: { fija: string; variable: string };
  pregunta: string;
  perfil: PerfilConversa;
  alDelta?: (parcial: string) => void;
  signal?: AbortSignal;
  modelo?: string;
}): Promise<ResultadoTurno> {
  const filas = filasDelCriterio(p.md);
  const porId = new Map(filas.map((f) => [f.id, f]));
  const comision = preguntaPorMonto(p.pregunta);
  const aviso = comision ? avisoComision(p.md) : null;
  const mensajes: Anthropic.MessageParam[] = [{ role: "user", content: aviso ? `${p.pregunta}\n\n[Sistema: ${aviso}]` : p.pregunta }];
  let gastado = 0, intentos = 0, json: { fila: string; respuesta: string } = { fila: "ninguna", respuesta: "" }, texto = "";
  let pregunta: string | null = null, visible = "";
  for (;;) {
    intentos++;
    const params = {
      model: p.modelo ?? MODELO_CHAT, max_tokens: 700, thinking: { type: "between_tools" },
      output_config: { format: { type: "json_schema", schema: ESQUEMA_RESPUESTA } },
      system: [{ type: "text", text: p.partes.fija, cache_control: { type: "ephemeral" } }, { type: "text", text: p.partes.variable }],
      messages: mensajes,
    } as unknown as Anthropic.MessageCreateParamsStreaming;
    const stream = p.cliente.messages.stream(params, { signal: p.signal });
    let raw = "";
    if (p.alDelta && intentos === 1) stream.on("text", (d: string) => { raw += d; p.alDelta!(respuestaParcial(raw)); });
    const fin = await stream.finalMessage();
    gastado += costo(fin.usage);
    texto = fin.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    json = JSON.parse(texto) as { fila: string; respuesta: string };
    pregunta = preguntaDeVuelta(porId.get(json.fila), p.perfil);
    visible = armarRespuesta(json.respuesta, pregunta);
    if (palabras(visible) <= LARGO_MAX_PALABRAS || intentos > REINTENTOS_LARGO) break;
    const max = LARGO_MAX_PALABRAS - (pregunta ? palabras(pregunta) : 0) - 4;
    mensajes.push({ role: "assistant", content: texto }, { role: "user", content: `Tu respuesta tiene ${palabras(json.respuesta)} palabras. Escríbela de nuevo en ${max} palabras como máximo: deja la posición y lo que más le sirve a esta persona. Misma fila, mismo formato JSON.` });
  }
  return {
    fila: json.fila, clave: porId.get(json.fila)?.clave ?? json.fila, respuesta: json.respuesta, pregunta, visible, palabras: palabras(visible),
    intentos, reemplazada: intentos > 1, costoUSD: gastado, comision,
    sinRespuesta: /no tengo una respuesta firme/i.test(json.respuesta),
  };
}
