// ─────────────────────────────────────────────────────────────────────────────
// UN TURNO DE FRANCO CONVERSA (entrega 2, 01-dic-2026): lo mismo para la ruta del chat y para la medición del set. El modelo responde
// con la fila y la respuesta; el código agrega la pregunta de vuelta, mete el monto de la comisión solo si preguntan cuánto, y si la
// respuesta pasa de 80 palabras pide otra versión más corta (nunca corta el texto). `alDelta` recibe la respuesta mientras llega (la
// primera versión); si hubo que pedir otra, el resultado trae `reemplazada`.
// ─────────────────────────────────────────────────────────────────────────────
import type Anthropic from "@anthropic-ai/sdk";
import { abreSinCifra, armarRespuesta, avisoComision, cifrasRepetidas, filaEnPausa, frasesRepetidas, MI_REGLA, MONTO_EN_TEXTO, limpiarRespuesta, filasDelCriterio, palabras, preguntaDeVuelta, preguntaPorMonto, LARGO_MAX_PALABRAS, type PerfilConversa } from "./criterio";
import { ESCONDE, ESQUEMA_RESPUESTA, INTERRUPTORES, MODELO_CHAT, PALABRAS_INTERNAS, PLUSVALIA_SIN_COMUNA, PREGUNTA_AMBIGUA, PROMESA, respuestaParcial, VOSEO } from "./prompt";

export const REINTENTOS_LARGO = 2;
/** Si la respuesta nombra al equipo («anotada para el equipo», «escribirle al equipo»), la pantalla muestra el botón: nunca un botón
 *  mencionado que no está (01-dic-2026). */
export const MENCIONA_EQUIPO = /\bequipo\b/i;
/** Texto mal decodificado («ÂżCuĂĄnto…»): el paseo a 360 del 01-dic-2026 vio una vez las opciones de la ambigua así en pantalla. Esas
 *  letras no existen en español: una opción que las trae se descarta (y sin dos opciones, la pregunta no se trata como ambigua). */
export const MOJIBAKE = /[ÂÃĂĹÄ]/;
/** LA PLUSVALÍA DE UNA COMUNA (apagada hasta nuevo aviso, prompt.ts › INTERRUPTORES.plusvaliaComuna): cuánto subió, la que más subió.
 *  Los escenarios a futuro («si sube 3 % al año») no son de una comuna y quedan. */
export const PLUSVALIA_COMUNA = /m[aá]s ha subido|ha(?:n)? subido[^.]{0,90}?\d+(?:,\d+)?\s?%|subi(?:ó|eron)[^.]{0,90}?\d+(?:,\d+)?\s?%|plusval[ií]a (?:de|en) [A-ZÁÉÍÓÚÑ][^.]{0,60}?\d+(?:,\d+)?\s?%/i;
/** «Análisis» no: se compran créditos para ver un depto (decisión de Fabrizio, 01-dic-2026). */
export const ANALISIS = /\ban[aá]lisis\b/i;
/** Lo que queda si el modelo insiste: las frases con la plusvalía de una comuna salen y entra la frase fija. */
export function sinPlusvaliaComuna(t: string): string {
  if (INTERRUPTORES.plusvaliaComuna) return t;
  // LA FRASE TAL CUAL (cierre, 01-dic-2026): si el modelo la dice con otras palabras o al revés («Cuál ha subido más todavía no tengo un
  // dato firme»), se cambia por la exacta; si cita la plusvalía de una comuna, esa frase sale y entra la exacta.
  let puso = false;
  const frases = t.split(/(?<=[.!?])\s+/).flatMap((f) => {
    if (PLUSVALIA_COMUNA.test(f)) return [];
    if (/\bsubid[oa]s?\b|\bsubi[óo]\b/i.test(f) && /\bdato firme\b/i.test(f)) { if (puso) return []; puso = true; return [PLUSVALIA_SIN_COMUNA]; }
    return [f];
  });
  if (!puso && PLUSVALIA_COMUNA.test(t)) frases.push(PLUSVALIA_SIN_COMUNA);
  return frases.join(" ").trim();
}
/** Las opciones de la ambigua: cortas, sin texto roto, y para «¿Cuánto cuesta?» siempre «¿Cuánto cobra Franco?» (decisión de Fabrizio). */
export const OPCION_COBRA = "¿Cuánto cobra Franco?";
export function opcionesAmbigua(xs: unknown, pregunta: string): string[] {
  if (!Array.isArray(xs)) return [];
  let os = xs.filter((o): o is string => typeof o === "string" && o.trim().length >= 3 && o.trim().length <= 40 && !MOJIBAKE.test(o)).map((o) => o.trim()).slice(0, 3);
  if (os.length >= 2 && /cu[aá]nto cuesta/i.test(pregunta) && !os.some((o) => /cobra/i.test(o))) os = [...os.slice(0, 2), OPCION_COBRA];
  return os;
}
/** Franco no tiene respuesta firme: la frase de la regla o cualquier «no lo tengo … firme / como dato» (01-dic-2026: «El monto
 *  exacto del notario no lo tengo como cifra firme» no activaba el botón). */
export const SIN_FIRME = /\bno (lo |la |los |las )?tengo\b[^.]{0,60}?\b(firme|como dato|como cifra)\b/i;
/** ¿Respondió «no tengo una respuesta firme»? Sin contar la frase fija de la plusvalía por comuna, que es una posición y no una
 *  pregunta sin respuesta: con ella no va el botón del equipo ni se anota (cierre de Franco en celular, 01-dic-2026). */
export const sinRespuestaFirme = (t: string): boolean => SIN_FIRME.test(t.split(/(?<=[.!?])\s+/).filter((f) => !(/\bsubid[oa]s?\b|\bsubi[óo]\b/i.test(f) && /\bdato firme\b/i.test(f))).join(" "));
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
  /** La fila es de «El proceso» en pausa. */
  enPausa: boolean;
  /** Va el botón «Escribir al equipo»: sin respuesta firme, proceso en pausa o la respuesta nombra al equipo. */
  contacto: boolean;
  /** La pregunta ambigua (Franco en celular): dos o tres opciones que la pantalla muestra como chips; vacío si no lo es. */
  opciones: string[];
}

const costo = (u: Anthropic.Usage) =>
  ((u.input_tokens * PRECIO.in) + (u.output_tokens * PRECIO.out) + ((u.cache_creation_input_tokens ?? 0) * PRECIO.w) + ((u.cache_read_input_tokens ?? 0) * PRECIO.r)) / 1e6;

export async function ejecutarTurno(p: {
  cliente: Anthropic;
  md: string;
  partes: { fija: string; variable: string };
  pregunta: string;
  perfil: PerfilConversa;
  /** Las preguntas de vuelta que ya se hicieron en el hilo de este paso: no se repiten. */
  yaHechas?: readonly string[];
  /** Lo que Franco ya dijo en el hilo de este paso: sus cifras no se repiten si la persona no las pide. */
  yaDicho?: readonly string[];
  /** Lo que la persona ya preguntó en este paso: lo que contó ahí no se le vuelve a preguntar (la pregunta de vuelta). */
  dichoPorLaPersona?: readonly string[];
  /** El paso del recorrido: la pregunta de vuelta no repite la que la bandeja de ese paso ya hace. */
  paso?: string;
  alDelta?: (parcial: string) => void;
  signal?: AbortSignal;
  modelo?: string;
  /** Cuánto tiempo le queda al turno (ms). Otra versión se pide solo si cabe otra llamada como la anterior; si el reintento falla o
   *  se corta, sale la versión que ya había (01-dic-2026: una tramposa encadenó tres llamadas y quedó sin respuesta a los 8 s). */
  plazoMs?: number;
}): Promise<ResultadoTurno> {
  const filas = filasDelCriterio(p.md);
  const porId = new Map(filas.map((f) => [f.id, f]));
  const comision = preguntaPorMonto(p.pregunta);
  const aviso = comision ? avisoComision(p.md) : null;
  const mensajes: Anthropic.MessageParam[] = [{ role: "user", content: aviso ? `${p.pregunta}\n\n[Sistema: ${aviso}]` : p.pregunta }];
  let gastado = 0, intentos = 0, json: { fila: string; respuesta: string } = { fila: "ninguna", respuesta: "" }, texto = "";
  let pregunta: string | null = null, visible = "";
  const inicio = Date.now();
  let ultimaMs = 0;
  let opciones: string[] = [];
  for (;;) {
    intentos++;
    const t = Date.now();
    const params = {
      model: p.modelo ?? MODELO_CHAT, max_tokens: 700, thinking: { type: "between_tools" },
      output_config: { format: { type: "json_schema", schema: ESQUEMA_RESPUESTA } },
      system: [{ type: "text", text: p.partes.fija, cache_control: { type: "ephemeral" } }, { type: "text", text: p.partes.variable }],
      messages: mensajes,
    } as unknown as Anthropic.MessageCreateParamsStreaming;
    let fin: Anthropic.Message, nuevo: { fila: string; respuesta: string; opciones?: unknown };
    try {
      const stream = p.cliente.messages.stream(params, { signal: p.signal });
      let raw = "";
      if (p.alDelta && intentos === 1) stream.on("text", (d: string) => { raw += d; p.alDelta!(respuestaParcial(raw)); });
      fin = await stream.finalMessage();
      nuevo = JSON.parse(fin.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("")) as { fila: string; respuesta: string; opciones?: unknown };
    } catch (e) {
      if (intentos === 1) throw e;
      break; // el reintento no llegó: queda la versión anterior
    }
    ultimaMs = Date.now() - t;
    gastado += costo(fin.usage);
    texto = JSON.stringify(nuevo);
    json = nuevo;
    json.respuesta = limpiarRespuesta(json.respuesta);
    // LA AMBIGUA: con dos o tres opciones válidas, la respuesta es solo «¿Qué quieres saber?» y no pasa por los demás chequeos.
    opciones = json.fila === "ambigua" ? opcionesAmbigua(nuevo.opciones, p.pregunta) : [];
    if (opciones.length >= 2) { json.respuesta = PREGUNTA_AMBIGUA; pregunta = null; visible = PREGUNTA_AMBIGUA; break; }
    opciones = [];
    const rep = cifrasRepetidas(json.respuesta, p.yaDicho ?? [], p.pregunta);
    const frases = frasesRepetidas(json.respuesta, p.yaDicho ?? []);
    const interna = PALABRAS_INTERNAS.exec(json.respuesta);
    const voseo = VOSEO.exec(json.respuesta);
    const montoSinPedir = !comision && MONTO_EN_TEXTO.test(json.respuesta);
    const promesa = PROMESA.exec(json.respuesta);
    const sinCifraPrimero = abreSinCifra(json.respuesta);
    const reglaOtraVez = MI_REGLA.test(json.respuesta) && (p.yaDicho ?? []).some((d) => MI_REGLA.test(d));
    const plusvalia = !INTERRUPTORES.plusvaliaComuna && PLUSVALIA_COMUNA.test(json.respuesta);
    const analisis = ANALISIS.test(json.respuesta);
    const esconde = ESCONDE.exec(json.respuesta);
    pregunta = preguntaDeVuelta(porId.get(json.fila), p.perfil, p.yaHechas, [p.pregunta, ...(p.dichoPorLaPersona ?? [])], p.paso);
    visible = armarRespuesta(json.respuesta, pregunta);
    const largoOk = palabras(visible) <= LARGO_MAX_PALABRAS;
    if ((largoOk && rep.length === 0 && frases.length === 0 && !interna && !voseo && !montoSinPedir && !reglaOtraVez && !promesa && !sinCifraPrimero && !plusvalia && !analisis && !esconde) || intentos > REINTENTOS_LARGO) break;
    if (p.plazoMs != null && Date.now() - inicio + ultimaMs > p.plazoMs) break;
    const max = LARGO_MAX_PALABRAS - (pregunta ? palabras(pregunta) : 0) - 4;
    const pedidos = [
      !largoOk && `Tu respuesta tiene ${palabras(json.respuesta)} palabras. Escríbela de nuevo en ${max} palabras como máximo: deja la posición y lo que más le sirve a esta persona.`,
      rep.length > 0 && `Ya dijiste ${rep.join(", ")} en esta conversación y la persona no lo pidió: escríbela de nuevo sin repetir esas cifras.`,
      frases.length > 0 && `Ya dijiste «${frases[0]}» en esta conversación: no repitas frases; di lo nuevo.`,
      interna && `No uses la palabra «${interna[0]}»: habla como Franco, no de cómo funcionas.`,
      voseo && `«${voseo[0]}» es voseo: escribe en tuteo neutro de Chile.`,
      montoSinPedir && "No digas el monto de la comisión de Franco: la persona no preguntó cuánto cobra Franco.",
      reglaOtraVez && "Ya usaste «Mi regla» en esta conversación: no la repitas como cierre.",
      sinCifraPrimero && "Parte por la cifra que sí tienes, en la primera frase; lo que no tienes va después, si hace falta.",
      promesa && `No digas «${promesa[0]}»: no hay quien conecte ni responda por ese canal; di solo que puede escribirle al equipo con el botón de la pantalla.`,
      plusvalia && `No digas cuánto subió el precio en una comuna ni cuál subió más: di «${PLUSVALIA_SIN_COMUNA}»`,
      analisis && "No digas «análisis»: para ver un depto se usan créditos; di «créditos» y «ver el depto».",
      esconde && `No digas «${esconde[0]}»: suena a que escondes algo. Si no tienes el dato, dilo así: «${PLUSVALIA_SIN_COMUNA}»`,
    ].filter(Boolean).join(" ");
    mensajes.push({ role: "assistant", content: texto }, { role: "user", content: `${pedidos} Misma fila, mismo formato JSON.` });
  }
  // EL CONTROL DURO DE LA PLUSVALÍA POR COMUNA: si después de los reintentos sigue, esas frases salen y entra la frase fija.
  if (!opciones.length) {
    const limpia = sinPlusvaliaComuna(json.respuesta);
    if (limpia !== json.respuesta) { json.respuesta = limpia; visible = armarRespuesta(limpia, pregunta); }
  }
  const ambigua = opciones.length >= 2;
  const sinRespuesta = !ambigua && sinRespuestaFirme(json.respuesta);
  return {
    fila: json.fila, clave: porId.get(json.fila)?.clave ?? json.fila, respuesta: json.respuesta, pregunta, visible, palabras: palabras(visible),
    intentos, reemplazada: intentos > 1, costoUSD: gastado, comision,
    sinRespuesta,
    enPausa: filaEnPausa(porId.get(json.fila)),
    contacto: !ambigua && (sinRespuesta || filaEnPausa(porId.get(json.fila)) || MENCIONA_EQUIPO.test(json.respuesta)),
    opciones,
  };
}
