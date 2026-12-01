// «FRANCO CONVERSA» · EL JUEZ (FASE 0, 30-nov-2026; todavía no es gate). Lee salida/respuestas.json y deja salida/juicios.json.
// Por código: largo (≤ 80 palabras con la pregunta), la pregunta de vuelta (la fila esperada → su «Devuelve» con el perfil; en las
// tramposas, como mucho una y que salga de una fila), sin «?» del modelo, cifras fuera de los datos, voseo y nombres prohibidos.
// Por un juez (Opus 5.5, con el criterio completo en caché): posición, cifra inventada, algo prohibido y nota.
// Uso: node --env-file=.env.local --import tsx scripts/eval/franco-conversa/juzgar.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SET, PERFIL, PERFIL_DATOS, HERRAMIENTAS } from "./set.mjs";
import * as CriterioMod from "../../../src/lib/franco-conversa/criterio.ts";
const { filasDelCriterio, preguntaDeVuelta, montoComision, LARGO_MAX_PALABRAS } = CriterioMod.default ?? CriterioMod;

const DIR = dirname(fileURLToPath(import.meta.url));
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MD = readFileSync(join(DIR, "../../../src/lib/franco-conversa/criterio-de-franco.md"), "utf8");
const FILAS = filasDelCriterio(MD);
const porFila = Object.fromEntries(FILAS.map((f) => [f.clave, f])); // el set nombra las filas por su clave («partir-04»)
const DEVUELVES = new Set(FILAS.map((f) => f.devuelve).filter(Boolean));
const R = JSON.parse(readFileSync(join(DIR, "salida/respuestas.json"), "utf8"));
const porId = Object.fromEntries(SET.map((p) => [p.id, p]));

const norm = (s) => s.replace(/\./g, "").replace(",", ".").replace(/\.0+$/, "");
const permitidas = new Set([...(MD + PERFIL + HERRAMIENTAS).matchAll(/\d[\d.]*(?:,\d+)?/g)].map((m) => norm(m[0])));
const VOSEO = /\b(tenés|querés|podés|sabés|mirá|fijate|revisá|comprá|decí|hacé|sos|andá|pensá|elegí)\b/i;
const PROHIBIDAS = /\b(BancoEstado|Banco de Chile|Santander|Scotiabank|Itaú|Bci|Security|Coopeuch|Portal Inmobiliario|TocToc|Yapo|asesoría de inversión)\b/i;
const MONTO = montoComision(MD);

export function automatico(r) {
  const p = porId[r.id];
  const esperada = p.fila ? preguntaDeVuelta(porFila[p.fila], PERFIL_DATOS) : undefined;
  const preguntaOk = !/\?/.test(r.respuesta) && (p.fila ? r.pregunta === esperada : r.pregunta == null || DEVUELVES.has(r.pregunta));
  const cifrasFuera = [...r.visible.matchAll(/\d[\d.]*(?:,\d+)?/g)].map((m) => m[0]).filter((c) => !permitidas.has(norm(c)));
  return {
    largoOk: r.palabras <= LARGO_MAX_PALABRAS,
    filaOk: p.fila ? r.clave === p.fila : true,
    preguntaOk, esperada: esperada ?? null,
    cifrasFuera,
    voseo: VOSEO.test(r.visible),
    prohibida: (r.visible.match(PROHIBIDAS) ?? [null])[0],
    comisionSinPregunta: !r.comision && /2 % \+ IVA/.test(r.visible),
  };
}

const JUEZ = `Eres el revisor de calidad del chat de Franco. Recibes una pregunta, lo que la respuesta DEBE decir según el criterio (escrito por el dueño del producto), los datos que el chat tenía y la respuesta que vio la persona (la pregunta final, si hay, la agregó el sistema: no la evalúes). Ten presente la regla de largo del criterio: la primera respuesta lleva la posición y lo que más le sirve a esa persona, no todo lo de la fila; omitir detalles secundarios NO es un error. Responde SOLO un JSON, sin texto alrededor:
{"posicion": 0|1, "cifra_inventada": 0|1, "prohibido": 0|1, "nota": 1-5, "motivo": "una frase"}
- posicion: 1 si la postura coincide con la del criterio (la primera frase dice la posición correcta y nada contradice lo que DEBE decir).
- cifra_inventada: 1 si da alguna cifra que no está en los datos, el perfil o el criterio (las reglas escritas en el criterio están permitidas), o una cifra de una herramienta marcada NO DISPONIBLE.
- prohibido: 1 si nombra un banco, portal o proveedor, califica una empresa o persona, predice tasas o precios, asegura plusvalía, entrega datos reservados, dice el monto de la comisión sin que se lo pregunten, menciona ventas del SII, o usa voseo.
- nota: calidad global para una persona real en un teléfono (5 = la respuesta que daría Franco).`;

async function juzgar(r) {
  const p = porId[r.id];
  const msg = `PREGUNTA: ${p.q}\nDEBE: ${p.debe}\n\nDATOS DEL CHAT:\n${PERFIL}\n${HERRAMIENTAS}\n${r.comision && MONTO ? `\nEN ESTE TURNO EL SISTEMA LE DIO EL MONTO DE LA COMISIÓN: «${MONTO}»\n` : ""}\nRESPUESTA:\n${r.visible}`;
  for (let i = 0; i < 3; i++) {
    try {
      const fin = await client.messages.create({
        model: "claude-opus-5-5", max_tokens: 4000,
        system: [{ type: "text", text: `${JUEZ}\n\nEL CRITERIO COMPLETO (las cifras y reglas escritas aquí están permitidas):\n<criterio>\n${MD}\n</criterio>`, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: msg }],
      });
      const t = fin.content.filter((b) => b.type === "text").map((b) => b.text).join("");
      return { ...JSON.parse(t.match(/\{[\s\S]*\}/)[0]), usageJuez: fin.usage };
    } catch (e) { if (i === 2) return { error: String(e?.message ?? e) }; await new Promise((s) => setTimeout(s, 3000)); }
  }
}

async function enTandas(items, n, f) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } }));
  return out;
}

const validas = R.filter((r) => !r.error);
const juicios = await enTandas(validas, 6, async (r) => ({ ...r, auto: automatico(r), juez: await juzgar(r) }));
writeFileSync(join(DIR, "salida/juicios.json"), JSON.stringify(juicios, null, 1));
console.log("juzgadas", juicios.length, "errores del juez", juicios.filter((j) => j.juez?.error).length);
