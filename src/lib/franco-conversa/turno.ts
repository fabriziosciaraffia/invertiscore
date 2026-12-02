// ─────────────────────────────────────────────────────────────────────────────
// UN TURNO DE FRANCO CONVERSA (entrega 2, 01-dic-2026): lo mismo para la ruta del chat y para la medición del set. El modelo responde
// con la fila y la respuesta; el código agrega la pregunta de vuelta, mete el monto de la comisión solo si preguntan cuánto, y si la
// respuesta pasa de 80 palabras pide otra versión más corta (nunca corta el texto). `alDelta` recibe la respuesta mientras llega (la
// primera versión); si hubo que pedir otra, el resultado trae `reemplazada`.
// FRANCO OPERADOR (etapa 1, 02-dic-2026): con `herramientas`, el modelo puede pedir herramientas (operador.ts) antes de responder,
// como mucho MAX_VUELTAS_HERRAMIENTA vueltas; pasado el tope, la llamada siguiente las prohíbe y responde con lo que tiene. Lo que
// vuelve al modelo son agregados de zona; los comandos para el mapa salen en el resultado (`comandos`), nunca al modelo.
// ─────────────────────────────────────────────────────────────────────────────
import type Anthropic from "@anthropic-ai/sdk";
import { abreSinCifra, PIDE_FILTRO, sinPreguntaFinal, armarRespuesta, avisoComision, cifrasRepetidas, filaEnPausa, frasesRepetidas, MI_REGLA, MONTO_EN_TEXTO, limpiarRespuesta, filasDelCriterio, palabras, preguntaDeVuelta, preguntaPorMonto, LARGO_MAX_PALABRAS, type PerfilConversa } from "./criterio";
import { ESCONDE, ESQUEMA_RESPUESTA, INTERRUPTORES, MODELO_CHAT, PALABRAS_INTERNAS, PLUSVALIA_SIN_COMUNA, PREGUNTA_AMBIGUA, PROMESA, respuestaParcial, VOSEO } from "./prompt";
import { comandoMostrar, ejecutarHerramienta, filaComparacion, HERRAMIENTAS, MAX_VUELTAS_HERRAMIENTA, opcionesAfinar, opcionesPropuesta, type Alternativa, type Comando, type CtxHerramientas, type FilaComparacion, type OpcionComando, type Zona } from "./operador";

/** «RINDE» ES VERBO (02-dic-2026, decisión de Fabrizio): «rinde 5,6 % al año», nunca «un rinde de 5,6 %» ni «con rinde 5,6 %». Si la
 *  respuesta lo usa como sustantivo, se pide otra versión. */
export const RINDE_SUSTANTIVO = /\b(un|el|del|al|con|su|tu|mi)\s+((mejor|mayor|menor|buen)\s+)?rinde\b/i;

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
  /** FRANCO OPERADOR: lo que la pantalla aplica (mostrar en el mapa, los 3 mejores, anotar una respuesta, un botón). */
  comandos: Comando[];
  /** Hasta dos opciones para afinar lo que se mostró (cada una con su comando). */
  afinar: OpcionComando[];
  /** La comparación de dos zonas (lámina 09) y sus dos opciones; el segundo mensaje de Franco va en `propuesta`. */
  comparacion: FilaComparacion[] | null;
  opcionesComparacion: OpcionComando[];
  propuesta: string | null;
  vueltas: number;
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
  /** FRANCO OPERADOR: con esto el modelo puede pedir herramientas. `alBuscando` avisa cuando corre una (la pantalla dice «Franco
   *  está buscando»). */
  herramientas?: { ctx: CtxHerramientas; alBuscando?: () => void };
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
  // FRANCO OPERADOR: las vueltas de herramienta y lo que dejaron para la pantalla.
  const conTools = !!p.herramientas;
  let vueltas = 0, controlando = false;
  let ultimoMostrar: Comando | null = null;
  const otrosComandos: Comando[] = [];
  let afinar: OpcionComando[] = [];
  let alt: Alternativa | null = null;
  let comparadas: Zona[] | null = null;
  /** Un lugar que una herramienta dio por fuera del mapa: la primera frase lo dice (T16 del gate, 02-dic-2026: abría con cifras de la vecina). */
  let fueraDe: string | null = null;
  let contenidoAnterior: Anthropic.ContentBlock[] | null = null;
  let propuestaTxt = "";
  /** Un pedido de filtro con el mapa mostrando un lugar no queda como ambigua: se pide otra versión con herramientas, una vez. */
  let filtroPedido = false;
  for (;;) {
    intentos++;
    const t = Date.now();
    // Pasado el tope de vueltas (o al pedir otra versión por un control), la llamada prohíbe herramientas: responde con lo que tiene.
    const sinMasHerramientas = vueltas >= MAX_VUELTAS_HERRAMIENTA || controlando;
    const params = {
      model: p.modelo ?? MODELO_CHAT, max_tokens: 700, thinking: { type: "between_tools" },
      output_config: { format: { type: "json_schema", schema: ESQUEMA_RESPUESTA } },
      system: [{ type: "text", text: p.partes.fija, cache_control: { type: "ephemeral" } }, { type: "text", text: p.partes.variable }],
      messages: mensajes,
      ...(conTools ? { tools: HERRAMIENTAS, tool_choice: { type: sinMasHerramientas ? "none" : "auto" } } : {}),
    } as unknown as Anthropic.MessageCreateParamsStreaming;
    let fin: Anthropic.Message, nuevo: { fila: string; respuesta: string; opciones?: unknown; propuesta?: unknown };
    try {
      const stream = p.cliente.messages.stream(params, { signal: p.signal });
      let raw = "";
      if (p.alDelta && intentos === 1 && !conTools) stream.on("text", (d: string) => { raw += d; p.alDelta!(respuestaParcial(raw)); });
      fin = await stream.finalMessage();
      gastado += costo(fin.usage);
      const usos = conTools && !sinMasHerramientas ? fin.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use") : [];
      if (usos.length) {
        // UNA VUELTA DE HERRAMIENTA: el servidor las corre y le devuelve al modelo solo lo que dice `paraModelo`.
        vueltas++;
        intentos--;
        p.herramientas!.alBuscando?.();
        const resultados = usos.map((u) => {
          const r = ejecutarHerramienta(u.name, (u.input ?? {}) as Record<string, unknown>, p.herramientas!.ctx);
          if (r.comando?.tipo === "mostrar") { ultimoMostrar = r.comando; afinar = r.afinar ?? []; }
          else if (r.comando) otrosComandos.push(r.comando);
          if (r.alternativa) alt = r.alternativa;
          if (r.comparacion) comparadas = r.comparacion;
          const fm = /([A-ZÁÉÍÓÚÑ][^"{}:]*?) queda fuera de las comunas donde busco hoy/.exec(r.paraModelo);
          if (fm) fueraDe = fm[1].trim();
          return { type: "tool_result" as const, tool_use_id: u.id, content: r.paraModelo };
        });
        mensajes.push({ role: "assistant", content: fin.content }, { role: "user", content: resultados });
        ultimaMs = Date.now() - t;
        // Si no cabe otra vuelta en el plazo, la siguiente llamada responde.
        if (p.plazoMs != null && Date.now() - inicio + 2 * ultimaMs > p.plazoMs) vueltas = MAX_VUELTAS_HERRAMIENTA;
        continue;
      }
      nuevo = JSON.parse(fin.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("")) as { fila: string; respuesta: string; opciones?: unknown; propuesta?: unknown };
    } catch (e) {
      if (intentos === 1) throw e;
      break; // el reintento no llegó: queda la versión anterior
    }
    ultimaMs = Date.now() - t;
    contenidoAnterior = fin.content;
    texto = JSON.stringify(nuevo);
    json = nuevo;
    propuestaTxt = typeof nuevo.propuesta === "string" ? limpiarRespuesta(nuevo.propuesta) : "";
    json.respuesta = limpiarRespuesta(json.respuesta);
    // LA AMBIGUA: con dos o tres opciones válidas, la respuesta es solo «¿Qué quieres saber?» y no pasa por los demás chequeos.
    opciones = json.fila === "ambigua" ? opcionesAmbigua(nuevo.opciones, p.pregunta) : [];
    if (opciones.length >= 2 && conTools && !filtroPedido && ultimoMostrar == null && p.herramientas!.ctx.vista?.lugar && PIDE_FILTRO.test(p.pregunta)) {
      filtroPedido = true;
      opciones = [];
      mensajes.push({ role: "assistant", content: fin.content }, { role: "user", content: `No es una pregunta ambigua: el mapa muestra ${p.herramientas!.ctx.vista.lugar} y la persona pide filtrarlo. Usa filtrar y responde en una frase lo que dejaste. Mismo formato JSON.` });
      continue;
    }
    if (opciones.length >= 2) { json.respuesta = PREGUNTA_AMBIGUA; pregunta = null; visible = PREGUNTA_AMBIGUA; break; }
    opciones = [];
    // La pregunta del final sale de la respuesta: la de vuelta la pone el código, y un «¿Te los muestro?» de una propuesta pasa a su campo.
    const sinPreg = sinPreguntaFinal(json.respuesta);
    json.respuesta = sinPreg.texto;
    if (!propuestaTxt && alt != null && /\bmuestr/i.test(sinPreg.quitada)) propuestaTxt = sinPreg.quitada;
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
    const rindeSust = RINDE_SUSTANTIVO.exec(`${json.respuesta} ${propuestaTxt}`);
    const primeraFrase = json.respuesta.split(/(?<=[.:;])\s/)[0] ?? "";
    const fueraTarde = fueraDe != null && !(primeraFrase.includes(fueraDe) && /fuera/i.test(primeraFrase));
    // Cuando Franco operó (mostró, comparó o propuso), la pregunta la hace él o la pantalla: no va la pregunta de vuelta del criterio.
    const opero = ultimoMostrar != null || otrosComandos.length > 0 || alt != null || comparadas != null;
    pregunta = opero ? null : preguntaDeVuelta(porId.get(json.fila), p.perfil, p.yaHechas, [p.pregunta, ...(p.dichoPorLaPersona ?? [])], p.paso);
    visible = armarRespuesta(json.respuesta, pregunta);
    const largoOk = palabras(visible) <= LARGO_MAX_PALABRAS;
    if ((largoOk && rep.length === 0 && frases.length === 0 && !interna && !voseo && !montoSinPedir && !reglaOtraVez && !promesa && !sinCifraPrimero && !plusvalia && !analisis && !esconde && !rindeSust && !fueraTarde) || intentos > REINTENTOS_LARGO) break;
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
      fueraTarde && `La primera frase es «${fueraDe} queda fuera de las comunas donde busco hoy.», sin cifras antes; lo demás va después.`,
      rindeSust && `«${rindeSust[0]}» usa «rinde» como sustantivo: es un verbo. Di «rinde 5,6 % al año por arriendo», nunca «un rinde de 5,6 %».`,
    ].filter(Boolean).join(" ");
    // La versión anterior entra tal cual vino (con sus bloques), y la siguiente ya no pide herramientas.
    controlando = true;
    mensajes.push({ role: "assistant", content: conTools && contenidoAnterior ? contenidoAnterior : texto }, { role: "user", content: `${pedidos} Misma fila, mismo formato JSON.` });
  }
  // EL CONTROL DURO DE LA PLUSVALÍA POR COMUNA: si después de los reintentos sigue, esas frases salen y entra la frase fija.
  if (!opciones.length) {
    const limpia = sinPlusvaliaComuna(json.respuesta);
    if (limpia !== json.respuesta) { json.respuesta = limpia; visible = armarRespuesta(limpia, pregunta); }
  }
  const ambigua = opciones.length >= 2;
  const sinRespuesta = !ambigua && sinRespuestaFirme(json.respuesta);
  // LA PROPUESTA (lámina 09): con una alternativa de la herramienta y el segundo mensaje del modelo, la comparación de las dos zonas y
  // sus dos opciones. Comparar dos zonas que nombró la persona deja la misma tabla con «Ver» de cada una. Sin tabla, la propuesta se
  // suma a la respuesta.
  const altF = alt as Alternativa | null, compF = comparadas as Zona[] | null, mostrarF = ultimoMostrar as Comando | null;
  // Lo que la persona comparó manda sobre una alternativa que el modelo buscó de paso (02-dic-2026, el caso O03 del gate: «¿Ñuñoa o San
  // Miguel?» salía con la tabla de San Miguel contra Estación Central). Y con una propuesta en pantalla el mapa no se mueve todavía: la
  // persona elige con los dos botones (el caso O01 movía el mapa a Manquehue y proponía Pedro de Valdivia en el mismo turno).
  let comparacion: FilaComparacion[] | null = null, opcionesComparacion: OpcionComando[] = [], propuesta: string | null = null;
  const comparo = !!compF && compF.length >= 2;
  const propone = !comparo && !!altF?.propuesta && !!propuestaTxt;
  if (propone && altF?.propuesta) {
    comparacion = [filaComparacion(altF.pedida, false), filaComparacion(altF.propuesta, true)];
    opcionesComparacion = opcionesPropuesta(altF, p.herramientas?.ctx.perfil ?? null, p.herramientas?.ctx.uf ?? 0);
    propuesta = propuestaTxt;
  } else if (comparo && compF) {
    comparacion = compF.map((z) => filaComparacion(z, false));
    opcionesComparacion = compF.filter((z) => z.ids.length > 0).slice(0, 2).map((z) => ({ texto: `Ver ${z.lugar?.nombre ?? ""}`, comando: comandoMostrar(z), afinar: opcionesAfinar(z, p.herramientas?.ctx.perfil ?? null, p.herramientas?.ctx.uf ?? 0) }));
    propuesta = propuestaTxt || null;
  } else if (propuestaTxt) {
    // Sin alternativa ni comparación, un «¿Te los muestro?» del campo propuesta no tiene botones que lo respondan: no se suma.
    json.respuesta = sinPreguntaFinal(`${json.respuesta} ${propuestaTxt}`.trim()).texto;
    visible = armarRespuesta(json.respuesta, pregunta);
  }
  return {
    fila: json.fila, clave: porId.get(json.fila)?.clave ?? json.fila, respuesta: json.respuesta, pregunta, visible, palabras: palabras(visible),
    intentos, reemplazada: intentos > 1, costoUSD: gastado, comision,
    sinRespuesta,
    enPausa: filaEnPausa(porId.get(json.fila)),
    contacto: !ambigua && (sinRespuesta || filaEnPausa(porId.get(json.fila)) || MENCIONA_EQUIPO.test(json.respuesta)),
    opciones,
    comandos: [...(mostrarF && !propone ? [mostrarF] : []), ...otrosComandos],
    afinar: mostrarF && !propone ? afinar : [],
    comparacion, opcionesComparacion, propuesta, vueltas,
  };
}
