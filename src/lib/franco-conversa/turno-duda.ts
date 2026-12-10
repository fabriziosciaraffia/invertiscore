// ─────────────────────────────────────────────────────────────────────────────
// EL TURNO DEL MODELO, SOLO PARA LA DUDA (base de la conversación, parte 2, 03-dic-2026). Una llamada con el criterio en caché y lo de esta
// conversación aparte; si un control por código falla y cabe otra llamada, un reintento con el pedido; si sigue mal, sale la frase fija
// (DUDA_SIN_RESPUESTA), nunca lo del modelo. Lo usan la ruta /api/asesoria/conversar y la medición de un caso suelto. Lo fija FRANCO-BASE §8.
// ─────────────────────────────────────────────────────────────────────────────
import type Anthropic from "@anthropic-ai/sdk";
import { bloqueCriterio, filasDelCriterio } from "./criterio";
import { controlesDuda, DUDA_SIN_RESPUESTA, ESQUEMA_DUDA, LARGO, MODELO_DUDA, recorteDuda, REGLAS_DUDA, type Entendido } from "./base/prompt-duda";

/** Sonnet 5.5, US$ por millón: entrada, salida, escritura y lectura de caché (los mismos de turno.ts). */
const PRECIO = { in: 2, out: 10, w: 2.5, r: 0.1 };
const costo = (u: Anthropic.Usage) => ((u.input_tokens * PRECIO.in) + (u.output_tokens * PRECIO.out) + ((u.cache_creation_input_tokens ?? 0) * PRECIO.w) + ((u.cache_read_input_tokens ?? 0) * PRECIO.r)) / 1e6;

const JSON_CORTADO = "Tu respuesta llegó incompleta: escríbela más corta, en el mismo JSON.";

export interface ResultadoDuda { respuesta: string; entendido: Entendido | null; fila: string; clave: string; costoUSD: number; intentos: number; sinRespuesta: boolean; fallaron: string[];
  /** Lo que los controles frenaron, intento por intento (tanda 4: para saber qué le pasó a un cliente simulado que se fue). No llega a la persona. */
  frenadas: Array<{ intento: number; texto: string; fallas: string[] }> }

export async function contestarDuda(p: { cliente: Anthropic; md: string; variable: string; pregunta: string; signal?: AbortSignal; plazoMs: number; modelo?: string;
  /** Dentro del depto (parte 3, 06-dic-2026): sus reglas, sus controles (los del mapa más la cifra fuera de los datos) y su frase fija. */
  reglas?: string; controles?: (t: string, pregunta: string) => string[]; sinRespuesta?: string }): Promise<ResultadoDuda> {
  // Los del mapa miran además de dónde salen las cifras de plata y si copia una nota del criterio (tanda 3b): con la variable y el criterio.
  const reglas = p.reglas ?? REGLAS_DUDA, controles = p.controles ?? ((t: string, q: string) => controlesDuda(t, q, { variable: p.variable, md: p.md })), fija = p.sinRespuesta ?? DUDA_SIN_RESPUESTA;
  const porId = new Map(filasDelCriterio(p.md).map((f) => [f.id, f]));
  const mensajes: Anthropic.MessageParam[] = [{ role: "user", content: p.pregunta }];
  const inicio = Date.now();
  let gastado = 0, intentos = 0, ultimaMs = 0;
  let json: { fila: string; respuesta: string; entendido: Entendido | null } = { fila: "ninguna", respuesta: "", entendido: null };
  let fallas: string[] = [];
  const frenadas: ResultadoDuda["frenadas"] = [];
  for (;;) {
    intentos++;
    const t = Date.now();
    const params = {
      // Sin pensar: Sonnet 5.5 piensa por defecto y con 500 tokens el JSON quedaba cortado (medido el 03-dic-2026: 341 de 500 en pensar).
      // `between_tools` lo apaga cuando no hay herramientas, igual que el chat (turno.ts).
      model: p.modelo ?? MODELO_DUDA, max_tokens: 500, thinking: { type: "between_tools" },
      output_config: { format: { type: "json_schema", schema: ESQUEMA_DUDA } },
      system: [{ type: "text", text: `${reglas}\n\n<criterio>\n${bloqueCriterio(p.md)}\n</criterio>`, cache_control: { type: "ephemeral" } }, { type: "text", text: p.variable }],
      messages: mensajes,
    } as unknown as Anthropic.MessageCreateParamsNonStreaming;
    let fin: Anthropic.Message;
    try {
      fin = await p.cliente.messages.create(params, { signal: p.signal });
    } catch (e) {
      if (intentos === 1) throw e;
      break; // el reintento no llegó: queda la versión anterior (y sus fallas deciden)
    }
    ultimaMs = Date.now() - t;
    gastado += costo(fin.usage);
    const texto = fin.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    // Un JSON que no se lee (cortado por el tope de tokens) es una falla, no una respuesta vacía: se reintenta y, si sigue, la frase fija.
    let rota = fin.stop_reason === "max_tokens";
    try { json = JSON.parse(texto); } catch { rota = true; json = { fila: "ninguna", respuesta: "", entendido: null }; }
    json.respuesta = String(json.respuesta ?? "").trim();
    fallas = rota ? [JSON_CORTADO] : json.respuesta ? controles(json.respuesta, p.pregunta) : [];
    if (fallas.length) frenadas.push({ intento: intentos, texto: json.respuesta || texto, fallas });
    if (!fallas.length || intentos > 1) break;
    if (Date.now() - inicio + ultimaMs > p.plazoMs) break;
    mensajes.push({ role: "assistant", content: texto }, { role: "user", content: `${fallas.join(" ")} Mismo formato JSON.` });
  }
  // Si lo único que falla es el largo, se recorta por frases (ronda 12): mejor dos frases buenas que «dejé tu pregunta anotada».
  const recorte = fallas.length && fallas.every((f) => f.startsWith(LARGO)) ? recorteDuda(json.respuesta, p.pregunta, p.controles ? {} : { variable: p.variable, md: p.md }) : "";
  if (recorte) fallas = [];
  const respuesta = fallas.length ? fija : recorte || json.respuesta;
  return {
    respuesta, entendido: fallas.includes(JSON_CORTADO) ? null : json.entendido ?? null, fila: json.fila, clave: porId.get(json.fila)?.clave ?? json.fila, costoUSD: gastado, intentos,
    sinRespuesta: respuesta === fija || /no tengo una respuesta firme/i.test(respuesta), fallaron: fallas, frenadas,
  };
}
