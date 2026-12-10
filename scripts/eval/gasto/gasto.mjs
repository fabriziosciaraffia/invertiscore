// EL CONTADOR DE GASTO DE LAS CORRIDAS PAGADAS (03-dic-2026, decisión de Fabrizio: «construye el arreglo antes de cualquier corrida
// pagada»). Toda llamada al modelo desde un script de prueba o de medición pasa por `llamar()`. Motivo: el 01-dic-2026 el gasto.mjs de
// la rama del operador anotaba solo la respuesta final de cada llamada, en una bitácora por worktree y contra un tope que se miraba al
// empezar; la consola cobró ~US$ 70 que esa bitácora no vio (reintentos del SDK, fallos y corridas en otros worktrees).
//
// Las cuatro reglas:
//   1. RESERVA ANTES DE CADA LLAMADA. Se calcula el costo máximo de la llamada (la entrada estimada con holgura + `max_tokens` completos
//      a precio de salida, que ya incluye el pensamiento) y se anota como reserva ANTES de llamar. Si la corrida o el día pasarían su
//      tope con esa reserva, no se llama: sale `TopeExcedido`. Así el tope corta DURANTE la corrida, no solo al empezar.
//   2. CADA LLAMADA ANOTADA CON SU PRECIO, INCLUIDOS REINTENTOS Y FALLOS. El SDK va con `maxRetries: 0` (sus reintentos son invisibles
//      para cualquier bitácora); los reintentos los hace `llamar()` y cada intento es una línea. Una respuesta se anota con su `usage`.
//      Un fallo que la API rechaza antes de generar (4xx, 529 sobrecarga) se anota en US$ 0; cualquier otro (5xx, red, tiempo, stream
//      cortado) se anota al MÁXIMO reservado, marcado `estimado`, porque no se sabe cuánto alcanzó a generar. Una reserva sin cobro
//      (el proceso murió) cuenta también al máximo.
//   3. UN SOLO REGISTRO COMÚN, FUERA DE LOS WORKTREES: `~/.franco-gasto/gasto.jsonl` (FRANCO_GASTO_DIR lo cambia, solo para las pruebas).
//      Todos los worktrees y todas las corridas escriben ahí, con un candado para que dos procesos no reserven a la vez.
//   4. TOPE DIARIO: la suma del día (hora de Santiago) de TODAS las corridas, de cualquier worktree, contra FRANCO_GASTO_TOPE_DIA
//      (US$ 10 si no está). Cada corrida además trae su propio tope (`abrirCorrida`).
//
// La llave: `clientePruebas()` lee SOLO `ANTHROPIC_API_KEY_PRUEBAS` (la llave aparte que Fabrizio crea en la consola con su propio
// límite) y se niega si falta o si es la misma que `ANTHROPIC_API_KEY`. Nunca cae a la llave de producción. Ninguna llave se imprime.
//
// Uso:  node scripts/eval/gasto/gasto.mjs              → lo gastado hoy: total, por corrida, por modelo, fallos y reservas sin cobro
//       node scripts/eval/gasto/gasto.mjs --dia 2026-12-01
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

/** US$ por millón de tokens (precios de lista; escritura de caché de 5 minutos = 1,25 × la entrada). Un modelo que no está acá no se llama. */
export const PRECIOS = {
  "claude-sonnet-5-5": { in: 2, out: 10, w: 2.5, r: 0.1 },
  "claude-opus-5-5": { in: 4, out: 20, w: 5, r: 0.2 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, w: 0.125, r: 0.01 },
};
export const TOPE_DIA_POR_DEFECTO_USD = 10;
/** Una reserva sin cobro más vieja que esto es de un proceso que murió: se queda contada al máximo (puede haber cobrado). */
export const MINUTOS_RESERVA_HUERFANA = 15;
/** Caracteres por token para la reserva de la entrada: 2 sobreestima a propósito (el español real anda en 3,5–4). */
export const CARACTERES_POR_TOKEN_RESERVA = 2;

export class TopeExcedido extends Error {
  constructor(mensaje) { super(mensaje); this.name = "TopeExcedido"; }
}

export function dirGasto() { return process.env.FRANCO_GASTO_DIR || join(homedir(), ".franco-gasto"); }
export function rutaBitacora() { return join(dirGasto(), "gasto.jsonl"); }
/** EL TOPE DEL DÍA ES UNO PARA TODOS LOS WORKTREES (10-dic-2026, encargo de Fabrizio: «el tope de US$ 6 lo pone Claude en el .env.local
 *  principal»). La bitácora ya es común; el tope también: si el proceso no lo trae (un worktree cuyo .env.local no lo tiene), se lee del
 *  .env.local del checkout principal (el padre del git-common-dir). Antes, un worktree sin la variable leía los 10 por defecto. Solo se lee
 *  esa variable, nunca otra del archivo. */
function topeDelPrincipal() {
  try {
    const comun = execSync("git rev-parse --path-format=absolute --git-common-dir", { cwd: fileURLToPath(new URL(".", import.meta.url)), stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    const env = join(comun, "..", ".env.local");
    if (!existsSync(env)) return null;
    const m = readFileSync(env, "utf8").match(/^FRANCO_GASTO_TOPE_DIA\s*=\s*["']?([\d.]+)["']?\s*$/m);
    return m ? Number(m[1]) : null;
  } catch { return null; }
}
export function topeDia() {
  const v = Number(process.env.FRANCO_GASTO_TOPE_DIA);
  if (Number.isFinite(v) && v > 0) return v;
  const p = topeDelPrincipal();
  return p != null && Number.isFinite(p) && p > 0 ? p : TOPE_DIA_POR_DEFECTO_USD;
}
/** El día en Santiago (YYYY-MM-DD). */
export function diaDe(fecha = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(fecha);
}

function precioDe(modelo) {
  const p = PRECIOS[modelo];
  if (!p) throw new Error(`gasto: el modelo «${modelo}» no tiene precio en PRECIOS; no se llama sin saber cuánto cuesta.`);
  return p;
}

/** Lo que cobró una respuesta, según su `usage`. */
export function costoDe(modelo, u) {
  const p = precioDe(modelo);
  if (!u) return 0;
  return ((u.input_tokens ?? 0) * p.in + (u.output_tokens ?? 0) * p.out + (u.cache_creation_input_tokens ?? 0) * p.w + (u.cache_read_input_tokens ?? 0) * p.r) / 1e6;
}

/** Una caché que la corrida escribió o leyó hace menos de esto se cuenta tibia (la de 5 minutos se renueva con cada lectura). */
export const MINUTOS_CACHE_TIBIA = 4;

/**
 * Lo más que puede costar una llamada: la entrada con holgura (a precio de escritura de caché si pide caché) + todos los `max_tokens`.
 * `tokensTibios` (07-dic-2026, parte 4 de Franco en el depto): los tokens que esta misma corrida dejó en caché hace menos de
 * MINUTOS_CACHE_TIBIA con el mismo modelo se reservan a precio de LECTURA, no de escritura. Sin esto la reserva de cada duda era la de la
 * primera (~US$ 0,053, con 16.620 tokens a precio de escritura) aunque la segunda en adelante costara ~US$ 0,005, y una corrida de ocho
 * dudas que cabía holgada en US$ 0,10 se cortaba a la tercera.
 */
/** `tokensExactos`: la entrada contada por la API (`messages.countTokens`, gratis), para llamadas con fotos: el base64 de una foto son
 *  cientos de miles de caracteres y la estimación por caracteres reservaría dólares por lo que cuesta centavos (08-dic-2026).
 *  @param {number} [tokensTibios]
 *  @param {number | null} [tokensExactos] */
export function costoMaximo(params, tokensTibios = 0, tokensExactos = null) {
  const p = precioDe(params.model);
  if (!(params.max_tokens > 0)) throw new Error("gasto: la llamada no trae max_tokens; sin él no hay costo máximo que reservar.");
  const entrada = JSON.stringify({ system: params.system ?? null, messages: params.messages ?? [], tools: params.tools ?? null });
  const tokensEntrada = Number.isInteger(tokensExactos) && tokensExactos > 0 ? tokensExactos : Math.ceil(entrada.length / CARACTERES_POR_TOKEN_RESERVA);
  const conCache = entrada.includes("cache_control");
  const tibios = conCache ? Math.min(Math.max(0, tokensTibios), tokensEntrada) : 0;
  const precioEntrada = conCache ? p.w : p.in;
  return (tibios * p.r + (tokensEntrada - tibios) * precioEntrada + params.max_tokens * p.out) / 1e6;
}

/** La caché que dejó cada corrida, por modelo: los tokens que quedaron escritos (o leídos) y hasta cuándo se cuentan tibios. */
const cacheDeCorrida = new Map();
function tibiosDe(corrida, modelo) {
  const c = cacheDeCorrida.get(`${corrida.id}|${modelo}`);
  return c && Date.now() < c.hasta ? c.tokens : 0;
}
function anotarCache(corrida, modelo, u) {
  const tokens = (u?.cache_creation_input_tokens ?? 0) + (u?.cache_read_input_tokens ?? 0);
  if (tokens > 0) cacheDeCorrida.set(`${corrida.id}|${modelo}`, { tokens, hasta: Date.now() + MINUTOS_CACHE_TIBIA * 60_000 });
}

// ── El registro ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
function lineas() {
  const r = rutaBitacora();
  if (!existsSync(r)) return [];
  return readFileSync(r, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}
function anotar(x) {
  mkdirSync(dirGasto(), { recursive: true });
  appendFileSync(rutaBitacora(), JSON.stringify({ t: new Date().toISOString(), ...x }) + "\n");
}
const redondo = (usd) => Math.round(usd * 1e6) / 1e6;

/** Cada llamada con lo que cuenta: el cobro si lo hay; si no, la reserva entera (en curso o huérfana). */
export function llamadas() {
  const xs = lineas();
  const porId = new Map();
  for (const x of xs) {
    if (x.tipo === "reserva") porId.set(x.id, { ...x, cobro: null });
    else if (x.tipo === "cobro" && porId.has(x.id)) porId.get(x.id).cobro = x;
  }
  const ahora = Date.now();
  return Array.from(porId.values()).map((r) => ({
    id: r.id, t: r.t, dia: r.dia, corrida: r.corrida, etiqueta: r.etiqueta, modelo: r.modelo, intento: r.intento,
    usd: r.cobro ? r.cobro.usd : r.usd,
    estado: r.cobro ? r.cobro.estado : ahora - Date.parse(r.t) > MINUTOS_RESERVA_HUERFANA * 60_000 ? "huerfana" : "en_curso",
    estimado: r.cobro ? !!r.cobro.estimado : true,
  }));
}
export function totalDia(dia = diaDe()) { return llamadas().filter((x) => x.dia === dia).reduce((s, x) => s + x.usd, 0); }
export function totalCorrida(id) { return llamadas().filter((x) => x.corrida === id).reduce((s, x) => s + x.usd, 0); }

// ── El candado (un directorio: crearlo es atómico) ─────────────────────────────────────────────────────────────────────────────────
const espera = new Int32Array(new SharedArrayBuffer(4));
function conCandado(fn) {
  mkdirSync(dirGasto(), { recursive: true });
  const candado = join(dirGasto(), "candado");
  const hasta = Date.now() + 10_000;
  for (;;) {
    try { mkdirSync(candado); break; } catch (e) {
      if (e.code !== "EEXIST") throw e;
      try { if (Date.now() - statSync(candado).mtimeMs > 30_000) { rmdirSync(candado); continue; } } catch { /* lo soltó otro */ }
      if (Date.now() > hasta) throw new Error(`gasto: el candado ${candado} lleva más de 10 s tomado; no se llama sin poder reservar.`);
      Atomics.wait(espera, 0, 0, 25);
    }
  }
  try { return fn(); } finally { rmdirSync(candado); }
}

// ── Corridas y llamadas ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Una corrida con su tope. Todo lo que se llame con ella suma contra ese tope y contra el del día. */
export function abrirCorrida({ nombre, topeUSD }) {
  if (!(topeUSD > 0)) throw new Error("gasto: una corrida necesita un tope en US$.");
  const id = `${nombre}·${new Date().toISOString()}·${process.pid}`;
  anotar({ tipo: "corrida", id, nombre, tope: topeUSD, dia: diaDe() });
  return { id, nombre, topeUSD };
}

let secuencia = 0;
/** @param {number | null} [tokensExactos] */
function reservar(corrida, etiqueta, params, intento, tokensExactos = null) {
  const max = redondo(costoMaximo(params, tibiosDe(corrida, params.model), tokensExactos));
  return conCandado(() => {
    const dia = diaDe();
    const enCorrida = totalCorrida(corrida.id);
    if (enCorrida + max > corrida.topeUSD) {
      throw new TopeExcedido(`TOPE DE LA CORRIDA: «${corrida.nombre}» lleva US$ ${enCorrida.toFixed(2)} y la próxima llamada (${etiqueta}) puede costar hasta US$ ${max.toFixed(2)}: pasaría los US$ ${corrida.topeUSD}. No se llama; hay que avisarle a Fabrizio.`);
    }
    const enDia = totalDia(dia);
    if (enDia + max > topeDia()) {
      throw new TopeExcedido(`TOPE DEL DÍA: hoy (${dia}) van US$ ${enDia.toFixed(2)} entre todas las corridas y la próxima llamada (${etiqueta}) puede costar hasta US$ ${max.toFixed(2)}: pasaría los US$ ${topeDia()}. No se llama; hay que avisarle a Fabrizio.`);
    }
    const id = `${process.pid}-${Date.now()}-${++secuencia}`;
    anotar({ tipo: "reserva", id, dia, corrida: corrida.id, etiqueta, modelo: params.model, intento, usd: max });
    return { id, max };
  });
}

/** ¿La API la rechazó antes de generar? Entonces no se cobra (US$ 0). */
function rechazadaAntesDeGenerar(e) {
  const s = e?.status;
  return typeof s === "number" && ((s >= 400 && s < 500) || s === 529);
}
function reintentable(e) {
  const s = e?.status;
  return typeof s !== "number" || s === 429 || s === 529 || s >= 500;
}

/**
 * Llama al modelo con reserva, anotación y tope. `cliente` es el de `clientePruebas()` (o uno simulado en las pruebas).
 * Con `stream: true` usa `messages.stream(...).finalMessage()`.
 */
export async function llamar({ cliente, corrida, etiqueta, params, intentos = 3, stream = false, pausaMs = 1500, contarEntrada = false }) {
  precioDe(params.model);
  // Con `contarEntrada`, la entrada se cuenta con la API antes de reservar (gratis; sin `output_config` ni `max_tokens`, que no van ahí).
  const exactos = contarEntrada ? (await cliente.messages.countTokens({ model: params.model, system: params.system, messages: params.messages, ...(params.tools ? { tools: params.tools } : {}) })).input_tokens : null;
  for (let intento = 1; ; intento++) {
    const { id, max } = reservar(corrida, etiqueta, params, intento, exactos);
    try {
      const opciones = { maxRetries: 0 };
      const resp = stream ? await cliente.messages.stream(params, opciones).finalMessage() : await cliente.messages.create(params, opciones);
      anotar({ tipo: "cobro", id, estado: "ok", usd: redondo(costoDe(params.model, resp.usage)), usage: resp.usage ?? null });
      anotarCache(corrida, params.model, resp.usage);
      return resp;
    } catch (e) {
      if (e instanceof TopeExcedido) throw e;
      const antes = rechazadaAntesDeGenerar(e);
      anotar({ tipo: "cobro", id, estado: "fallo", usd: antes ? 0 : max, estimado: !antes, error: String(e?.status ?? e?.name ?? "error") });
      if (intento >= intentos || !reintentable(e)) throw e;
      await new Promise((r) => setTimeout(r, pausaMs * intento));
    }
  }
}

/** El cliente de las pruebas: SOLO con ANTHROPIC_API_KEY_PRUEBAS, nunca con la de producción, y sin reintentos propios del SDK. */
export async function clientePruebas() {
  const llave = process.env.ANTHROPIC_API_KEY_PRUEBAS;
  if (!llave) throw new Error("gasto: falta ANTHROPIC_API_KEY_PRUEBAS en el .env.local. Las corridas pagadas van solo con la llave de pruebas; la de producción no se usa.");
  if (llave === process.env.ANTHROPIC_API_KEY) throw new Error("gasto: ANTHROPIC_API_KEY_PRUEBAS es la misma llave que ANTHROPIC_API_KEY. La de pruebas tiene que ser otra, con su propio límite en la consola.");
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  return new Anthropic({ apiKey: llave, maxRetries: 0 });
}

// ── El resumen (CLI) ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const k = process.argv.indexOf("--dia");
  const dia = k > 0 ? process.argv[k + 1] : diaDe();
  const xs = llamadas().filter((x) => x.dia === dia);
  const total = xs.reduce((s, x) => s + x.usd, 0);
  console.log(`${dia}: US$ ${total.toFixed(2)} de US$ ${topeDia()} (${xs.length} llamadas) · registro: ${rutaBitacora()}`);
  const agrupar = (f) => { const m = {}; for (const x of xs) m[f(x)] = (m[f(x)] ?? 0) + x.usd; return m; };
  for (const [c, usd] of Object.entries(agrupar((x) => x.corrida))) console.log(`  corrida ${c}: US$ ${usd.toFixed(2)}`);
  for (const [m, usd] of Object.entries(agrupar((x) => x.modelo))) console.log(`  modelo ${m}: US$ ${usd.toFixed(2)}`);
  const fallos = xs.filter((x) => x.estado === "fallo");
  if (fallos.length) console.log(`  fallos: ${fallos.length} (US$ ${fallos.reduce((s, x) => s + x.usd, 0).toFixed(2)}, al máximo si no se sabe cuánto generaron)`);
  const sinCobro = xs.filter((x) => x.estado === "en_curso" || x.estado === "huerfana");
  if (sinCobro.length) console.log(`  reservas sin cobro: ${sinCobro.length} (US$ ${sinCobro.reduce((s, x) => s + x.usd, 0).toFixed(2)}, contadas al máximo)`);
}
