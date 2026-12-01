// «FRANCO CONVERSA» · EL GASTO DEL GATE (regla de Fabrizio, 01-dic-2026: ese día fueron 18 corridas completas a US$ 6–7 cada una).
// Cada llamada al modelo que hacen la medición y el juez queda anotada con su uso real (el `usage` que devuelve la API, que es lo
// que se cobra), incluidos los reintentos, en salida/gasto.jsonl. Una VUELTA empieza con `--vuelta "<nombre>"` y tiene un tope de
// US$ 12: antes de cada corrida, el gate y las mediciones parciales comparan lo gastado en la vuelta más lo que costaría la corrida
// contra el tope, y si lo pasan se detienen y lo dicen.
// Uso: node scripts/eval/franco-conversa/gasto.mjs                 → lo gastado en la vuelta actual, por modelo y por etiqueta
//      node scripts/eval/franco-conversa/gasto.mjs --vuelta "x"    → empieza una vuelta nueva (no borra nada)
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const DIR = dirname(fileURLToPath(import.meta.url));
const SALIDA = join(DIR, "salida");
const BITACORA = join(SALIDA, "gasto.jsonl");
export const TOPE_VUELTA_USD = 12;

/** US$ por millón de tokens (precios de lista; la escritura de caché de 5 minutos es 1,25 × la entrada). */
export const PRECIOS = {
  "claude-sonnet-5-5": { in: 2, out: 10, w: 2.5, r: 0.1 },
  "claude-opus-5-5": { in: 4, out: 20, w: 5, r: 0.2 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, w: 0.125, r: 0.01 },
};

export function costoDe(modelo, u) {
  const p = PRECIOS[modelo];
  if (!p || !u) return 0;
  return ((u.input_tokens ?? 0) * p.in + (u.output_tokens ?? 0) * p.out + (u.cache_creation_input_tokens ?? 0) * p.w + (u.cache_read_input_tokens ?? 0) * p.r) / 1e6;
}

/** Anota una llamada (con su uso) o un costo ya calculado (el turno del chat suma sus reintentos). */
export function registrar({ etiqueta, modelo, usage = null, costo = null }) {
  mkdirSync(SALIDA, { recursive: true });
  const usd = costo ?? costoDe(modelo, usage);
  appendFileSync(BITACORA, JSON.stringify({ t: new Date().toISOString(), etiqueta, modelo, usd: Math.round(usd * 1e6) / 1e6, usage }) + "\n");
  return usd;
}

function lineas() {
  if (!existsSync(BITACORA)) return [];
  return readFileSync(BITACORA, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

/** Lo de la vuelta actual: desde la última marca de vuelta. */
export function vuelta() {
  const xs = lineas();
  let i = -1;
  xs.forEach((x, k) => { if (x.vuelta) i = k; });
  const nombre = i >= 0 ? xs[i].vuelta : "(sin marca)";
  const gastos = xs.slice(i + 1).filter((x) => !x.vuelta);
  const total = gastos.reduce((s, x) => s + x.usd, 0);
  return { nombre, total, gastos };
}

/** Lo que costó la última corrida COMPLETA del set (para estimar la próxima); sin datos, la estimación con juez Sonnet. */
export function ultimaCorridaCompleta() {
  const xs = lineas().filter((x) => x.etiqueta?.startsWith("completa:"));
  if (!xs.length) return 2.1;
  const ult = xs[xs.length - 1].etiqueta;
  return xs.filter((x) => x.etiqueta === ult).reduce((s, x) => s + x.usd, 0);
}

/** ¿Cabe lo que se va a gastar? Si no, explica y sale con 2 (no corre nada). */
export function cabeEnElTope(estimado, que) {
  const v = vuelta();
  if (v.total + estimado > TOPE_VUELTA_USD) {
    console.log(`✗ TOPE: la vuelta «${v.nombre}» lleva US$ ${v.total.toFixed(2)} y ${que} costaría ~US$ ${estimado.toFixed(2)}: pasaría los US$ ${TOPE_VUELTA_USD}. No se corre; hay que avisarle a Fabrizio.`);
    process.exit(2);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const k = process.argv.indexOf("--vuelta");
  if (k > 0) {
    mkdirSync(SALIDA, { recursive: true });
    appendFileSync(BITACORA, JSON.stringify({ t: new Date().toISOString(), vuelta: process.argv[k + 1] ?? "sin nombre" }) + "\n");
    console.log(`vuelta nueva: «${process.argv[k + 1]}» (tope US$ ${TOPE_VUELTA_USD})`);
  } else {
    const v = vuelta();
    const por = {};
    for (const x of v.gastos) { const c = `${x.etiqueta} · ${x.modelo}`; por[c] = (por[c] ?? 0) + x.usd; }
    console.log(`vuelta «${v.nombre}»: US$ ${v.total.toFixed(2)} de US$ ${TOPE_VUELTA_USD} (${v.gastos.length} llamadas)`);
    for (const [c, usd] of Object.entries(por)) console.log(`  ${c}: US$ ${usd.toFixed(2)}`);
  }
}
