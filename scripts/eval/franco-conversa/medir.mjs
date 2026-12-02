// «FRANCO CONVERSA» · MEDICIÓN (FASE 0, 30-nov-2026; todavía no es gate). Corre el set (set.mjs) contra un modelo con el criterio
// entero en caché y la lógica que el código resuelve (src/lib/franco-conversa/criterio.ts): la pregunta de vuelta, el monto de la
// comisión y el largo (si pasa de 80 palabras, pide otra versión más corta; nunca corta). Lee la llave solo al ejecutar.
// Uso: node --env-file=.env.local --import tsx scripts/eval/franco-conversa/medir.mjs [vueltas] [modelos=sonnet,haiku]
// Escribe scripts/eval/franco-conversa/salida/respuestas.json (la carpeta salida/ no se commitea).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SET, PERFIL, PERFIL_DATOS, PASO, HERRAMIENTAS, HERRAMIENTAS_OP, PERFIL_OP, UF_OP } from "./set.mjs";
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

import * as PromptMod from "../../../src/lib/franco-conversa/prompt.ts";
// El MISMO prompt que usa la ruta del chat (entrega 2, 01-dic-2026): lo que se mide es lo que sale.
const { partesSistema, textoPaso, ESQUEMA_RESPUESTA, MODELO_CHAT } = PromptMod.default ?? PromptMod;
const PARTES = partesSistema({ md: MD, herramientas: HERRAMIENTAS, perfil: PERFIL, paso: PASO });
const SIN_NUMEROS = "PERFIL DE LA PERSONA:\n- Todavía no llenó Tus números: no sabes su pie ni su renta. Si la respuesta depende de eso, dilo y sigue.";
/** Las partes de un caso del set: el paso, el perfil y el hilo propios cuando los trae (los casos H, 01-dic-2026). */
export function partesDe(p) {
  if (p.op) return partesSistema({ md: MD, herramientas: HERRAMIENTAS_OP, perfil: PERFIL_OP(p.op.tope), paso: textoPaso(p.paso ?? "cierre"), historial: p.previo ?? [] });
  if (!p.previo && !p.paso && !p.sinNumeros && !p.extra) return PARTES;
  return partesSistema({ md: MD, herramientas: p.extra ? `${HERRAMIENTAS}\n${p.extra}` : HERRAMIENTAS, perfil: p.sinNumeros ? SIN_NUMEROS : PERFIL, paso: p.paso ? textoPaso(p.paso) : PASO, historial: p.previo ?? [] });
}
export const SISTEMA = `${PARTES.fija}\n\n${PARTES.variable}`;

const ESQUEMA = ESQUEMA_RESPUESTA;

const MODELOS = {
  sonnet: { id: MODELO_CHAT, thinking: { type: "between_tools" }, precio: { in: 2, out: 10, w: 2.5, r: 0.10 } },
  haiku: { id: "claude-haiku-5-5", thinking: { type: "disabled" }, precio: { in: 0.10, out: 0.50, w: 0.125, r: 0.01 } },
};

import * as TurnoMod from "../../../src/lib/franco-conversa/turno.ts";
import { registrar, cabeEnElTope } from "./gasto.mjs";
/** El costo de una respuesta del set, medido (incluye sus reintentos): para estimar antes de correr. */
const COSTO_RESPUESTA = 0.0075;
const { ejecutarTurno } = TurnoMod.default ?? TurnoMod;

/** Un turno completo: EL MISMO de la ruta del chat (src/lib/franco-conversa/turno.ts). */
export async function turno(m, p) {
  const t0 = performance.now();
  // FRANCO OPERADOR (etapa 1): los casos con `op` corren con las herramientas del mapa sobre el universo real (solo lectura) y guardan lo
  // que las herramientas le devolvieron al modelo (`datosHerramientas`), que el juez acepta como fuente de cifras.
  const op = p.op ? await ctxOperador(p) : null;
  const visto = [];
  const cliente = op ? { messages: { stream: (params, o) => { visto.push(params); return client.messages.stream(params, o); } } } : client;
  const r = await ejecutarTurno({ cliente, md: MD, partes: partesDe(p), pregunta: p.q, perfil: p.sinNumeros ? {} : PERFIL_DATOS, yaHechas: p.hechas ?? [], yaDicho: (p.previo ?? []).map((t) => t.a), modelo: m.id, paso: p.op ? (p.paso ?? "cierre") : p.paso, ...(op ? { herramientas: { ctx: op }, plazoMs: 12_000 } : {}) });
  const ultimo = visto.at(-1)?.messages ?? [];
  const datosHerramientas = ultimo.flatMap((x) => (Array.isArray(x.content) ? x.content : [])).filter((b) => b.type === "tool_result").map((b) => (typeof b.content === "string" ? b.content : JSON.stringify(b.content))).join("\n");
  return { ...r, costo: r.costoUSD, ms: performance.now() - t0, ...(op ? { datosHerramientas } : {}) };
}

let universoOp = null;
/** El contexto de las herramientas para un caso del operador: el universo real de la asesoría (una vez), la UF de la prueba y el perfil. */
async function ctxOperador(p) {
  if (!universoOp) {
    const S = await import("../../../src/lib/asesoria/servidor.ts");
    universoOp = await (S.default ?? S).universoAsesoria();
  }
  const respondidas = p.op.respondidas ?? ["experiencia", "tipoRenta", "renta", "compra", "edad", "pie", "plataPie", "financiamiento", "deudas", "preaprobado", "donde", "plata"];
  const FALTAN = [["renta", "su renta"], ["edad", "su edad"], ["pie", "su pie"], ["deudas", "sus deudas"]];
  return {
    universo: universoOp, uf: UF_OP, perfil: p.op.tope ? { topeUF: p.op.tope, plazo: 30 } : null,
    faltan: FALTAN.filter(([k]) => !respondidas.includes(k)).map(([, t]) => t), vista: null, propuestas: [],
    guionCompleto: (p.paso ?? "cierre") === "cierre", respondidas, tresVistos: !!p.op.tresVistos, sinCuenta: false,
  };
}

async function enTandas(items, n, f) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } }));
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const resultados = [];
  const set = process.env.SOLO ? SET.filter((p) => process.env.SOLO.split(",").includes(p.id)) : SET;
  const etiqueta = process.env.ETIQUETA ?? (process.env.SOLO ? `solo:${process.env.SOLO}` : "medir");
  // El tope de la vuelta (US$ 12): las respuestas y, si viene del gate, el juez que sigue (lo suma el gate en GASTO_JUEZ).
  cabeEnElTope(set.length * VUELTAS * QUE.length * COSTO_RESPUESTA + Number(process.env.GASTO_JUEZ ?? 0), `medir ${set.length * VUELTAS} respuestas`);
  for (const nombre of QUE) {
    const m = MODELOS[nombre];
    const tareas = [];
    for (let v = 0; v < VUELTAS; v++) for (const p of set) tareas.push({ p, v });
    const una = async ({ p, v }) => {
      for (let k = 0; k < 3; k++) {
        try { const r = await turno(m, p); registrar({ etiqueta, modelo: m.id, costo: r.costoUSD }); return { modelo: nombre, id: p.id, vuelta: v, ...r }; }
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
