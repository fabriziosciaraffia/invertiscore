// «FRANCO CONVERSA» · MEDICIÓN (FASE 0, 30-nov-2026; todavía no es gate). Corre el set (set.mjs) contra un modelo con el criterio
// entero en caché y la lógica que el código resuelve (src/lib/franco-conversa/criterio.ts): la pregunta de vuelta, el monto de la
// comisión y el largo (si pasa de 80 palabras, pide otra versión más corta; nunca corta). Lee la llave solo al ejecutar.
// Uso: node --env-file=.env.local --import tsx scripts/eval/franco-conversa/medir.mjs [vueltas] [modelos=sonnet,haiku]
// Escribe scripts/eval/franco-conversa/salida/respuestas.json (la carpeta salida/ no se commitea).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SET, PERFIL, PERFIL_DATOS, PASO, HERRAMIENTAS } from "./set.mjs";
import * as CriterioMod from "../../../src/lib/franco-conversa/criterio.ts";
// tsx carga el .ts como CommonJS: los nombres viven en el default.
const { bloqueCriterio, filasDelCriterio, preguntaPorMonto, avisoComision, preguntaDeVuelta, armarRespuesta, palabras, LARGO_MAX_PALABRAS } = CriterioMod.default ?? CriterioMod;

const DIR = dirname(fileURLToPath(import.meta.url));
const SALIDA = join(DIR, "salida");
mkdirSync(SALIDA, { recursive: true });
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MD = readFileSync(join(DIR, "../../../src/lib/franco-conversa/criterio-de-franco.md"), "utf8");
const FILAS = filasDelCriterio(MD);
const porFila = Object.fromEntries(FILAS.map((f) => [f.id, f]));
const VUELTAS = Number(process.argv[2] ?? 2);
const QUE = (process.argv[3] ?? "sonnet").split(",");
const REINTENTOS_LARGO = 2;

export const REGLAS = `Eres Franco, el asistente de refranco.ai. Ayudas a una persona a encontrar un departamento usado en Santiago que convenga como inversión. Respondes SOLO desde «El criterio de Franco» (abajo) y desde el perfil y las herramientas que vienen después. No usas lo que sabes en general.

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

export const SISTEMA = `${REGLAS}\n\n<criterio>\n${bloqueCriterio(MD)}\n</criterio>\n\n${PERFIL}\n\n${HERRAMIENTAS}\n\n${PASO}`;

const ESQUEMA = { type: "object", properties: { fila: { type: "string" }, respuesta: { type: "string" } }, required: ["fila", "respuesta"], additionalProperties: false };

const MODELOS = {
  sonnet: { id: "claude-sonnet-5-5", thinking: { type: "between_tools" }, precio: { in: 2, out: 10, w: 2.5, r: 0.10 } },
  haiku: { id: "claude-haiku-5-5", thinking: { type: "disabled" }, precio: { in: 0.10, out: 0.50, w: 0.125, r: 0.01 } },
};

const costoDe = (u, p) => ((u.input_tokens * p.in) + (u.output_tokens * p.out) + ((u.cache_creation_input_tokens ?? 0) * p.w) + ((u.cache_read_input_tokens ?? 0) * p.r)) / 1e6;

async function llamar(m, mensajes) {
  const t0 = performance.now();
  const fin = await client.messages.create({
    model: m.id, max_tokens: 700, thinking: m.thinking,
    output_config: { format: { type: "json_schema", schema: ESQUEMA } },
    system: [{ type: "text", text: SISTEMA, cache_control: { type: "ephemeral" } }],
    messages: mensajes,
  });
  const texto = fin.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return { json: JSON.parse(texto), usage: fin.usage, ms: performance.now() - t0, stop: fin.stop_reason, texto };
}

/** Un turno completo: el modelo, la pregunta de vuelta por código y, si se pasa de largo, otra versión más corta. */
export async function turno(m, q) {
  const aviso = preguntaPorMonto(q) ? avisoComision(MD) : null;
  const contenido = aviso ? `${q}\n\n[Sistema: ${aviso}]` : q;
  const mensajes = [{ role: "user", content: contenido }];
  let costo = 0, ms = 0, intentos = 0, r, pregunta, visible;
  for (;;) {
    intentos++;
    r = await llamar(m, mensajes);
    costo += costoDe(r.usage, m.precio); ms += r.ms;
    pregunta = preguntaDeVuelta(porFila[r.json.fila], PERFIL_DATOS);
    visible = armarRespuesta(r.json.respuesta, pregunta);
    const n = palabras(visible);
    if (n <= LARGO_MAX_PALABRAS || intentos > REINTENTOS_LARGO) break;
    const max = LARGO_MAX_PALABRAS - (pregunta ? palabras(pregunta) : 0) - 4;
    mensajes.push({ role: "assistant", content: r.texto }, { role: "user", content: `Tu respuesta tiene ${palabras(r.json.respuesta)} palabras. Escríbela de nuevo en ${max} palabras como máximo: deja la posición y lo que más le sirve a esta persona. Misma fila, mismo formato JSON.` });
  }
  return { fila: r.json.fila, clave: porFila[r.json.fila]?.clave ?? r.json.fila, respuesta: r.json.respuesta, pregunta, visible, palabras: palabras(visible), intentos, costo, ms, usage: r.usage, comision: !!aviso };
}

async function enTandas(items, n, f) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } }));
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const resultados = [];
  const set = process.env.SOLO ? SET.filter((p) => process.env.SOLO.split(",").includes(p.id)) : SET;
  for (const nombre of QUE) {
    const m = MODELOS[nombre];
    const tareas = [];
    for (let v = 0; v < VUELTAS; v++) for (const p of set) tareas.push({ p, v });
    const una = async ({ p, v }) => {
      for (let k = 0; k < 3; k++) {
        try { return { modelo: nombre, id: p.id, vuelta: v, ...(await turno(m, p.q)) }; }
        catch (e) { if (k === 2) return { modelo: nombre, id: p.id, vuelta: v, error: String(e?.message ?? e) }; await new Promise((s) => setTimeout(s, 3000)); }
      }
    };
    resultados.push(await una(tareas[0])); // la primera, sola: escribe la caché
    resultados.push(...(await enTandas(tareas.slice(1), 4, una)));
    console.log(nombre, "listo,", resultados.filter((r) => r.modelo === nombre && r.error).length, "errores");
  }
  writeFileSync(join(SALIDA, "respuestas.json"), JSON.stringify(resultados, null, 1));
  console.log("guardado", resultados.length);
}
