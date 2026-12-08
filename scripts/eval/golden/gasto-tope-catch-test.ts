// ─────────────────────────────────────────────────────────────────────────────
// TIER GASTO-TOPE (03-dic-2026, decisión de Fabrizio: «construye el arreglo antes de cualquier corrida pagada»). Fija las cuatro
// reglas de scripts/eval/gasto/gasto.mjs con un cliente SIMULADO (0 tokens, sin red, sin llave):
//   1. la reserva del costo máximo se anota ANTES de llamar, y el tope corta durante la corrida (la llamada que pasaría no sale);
//   2. cada llamada queda con su precio, también los reintentos y los fallos (al máximo si no se sabe cuánto generó); el SDK va sin
//      reintentos propios; un modelo sin precio no se llama;
//   3. un solo registro común fuera del repo (~/.franco-gasto), que suma lo de otras corridas y otros worktrees;
//   4. el tope del día cuenta todas las corridas, y una reserva sin cobro cuenta al máximo;
//   y la llave: solo ANTHROPIC_API_KEY_PRUEBAS, nunca la de producción.
// Verificado en rojo por mutación (acta del 03-dic en el reporte).
// ─────────────────────────────────────────────────────────────────────────────
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { abrirCorrida, clientePruebas, costoDe, costoMaximo, diaDe, dirGasto, llamar, rutaBitacora, totalCorrida, totalDia, TopeExcedido } from "../gasto/gasto.mjs";

type Params = { model: string; max_tokens: number; messages: { role: string; content: string }[] };
type Llamada = { params: Params; opciones: { maxRetries?: number } | undefined; reservasAntes: number };

const SONNET = "claude-sonnet-5-5";
const usage = { input_tokens: 1000, output_tokens: 500, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
const params = (max_tokens = 1000): Params => ({ model: SONNET, max_tokens, messages: [{ role: "user", content: "hola" }] });

function lineasLog(): { tipo: string; id?: string; estado?: string; usd?: number; estimado?: boolean; corrida?: string }[] {
  try { return readFileSync(rutaBitacora(), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; }
}

/** Cliente simulado: responde según el guion de resultados (un error con `status` o «ok») y anota cuántas reservas había al llamar. */
function simulado(resultados: (number | "ok" | "red")[]) {
  const llamadas: Llamada[] = [];
  let i = 0;
  const responder = async (p: Params, opciones?: { maxRetries?: number }) => {
    llamadas.push({ params: p, opciones, reservasAntes: lineasLog().filter((x) => x.tipo === "reserva").length });
    const r = resultados[Math.min(i++, resultados.length - 1)];
    if (r === "ok") return { usage };
    if (r === "red") throw new Error("ECONNRESET");
    throw Object.assign(new Error(`HTTP ${r}`), { status: r });
  };
  return {
    llamadas,
    cliente: {
      messages: {
        create: (p: Params, o?: { maxRetries?: number }) => responder(p, o),
        stream: (p: Params, o?: { maxRetries?: number }) => ({ finalMessage: () => responder(p, o) }),
      },
    },
  };
}

export async function runGastoTopeTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER GASTO-TOPE (el contador de las corridas pagadas · scripts/eval/gasto/gasto.mjs, cliente simulado, 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  const antes = { dir: process.env.FRANCO_GASTO_DIR, dia: process.env.FRANCO_GASTO_TOPE_DIA, pr: process.env.ANTHROPIC_API_KEY_PRUEBAS, k: process.env.ANTHROPIC_API_KEY };

  // 3. El registro común vive fuera del repo por defecto.
  delete process.env.FRANCO_GASTO_DIR;
  const RAIZ = resolve(__dirname, "../../..").toLowerCase();
  if (dirGasto() !== join(homedir(), ".franco-gasto")) F(`3 · el registro por defecto no es ~/.franco-gasto: ${dirGasto()}`);
  if (resolve(dirGasto()).toLowerCase().startsWith(RAIZ)) F("3 · el registro por defecto queda dentro del repo (sería uno por worktree)");

  const tmp = mkdtempSync(join(tmpdir(), "gasto-tope-"));
  process.env.FRANCO_GASTO_DIR = tmp;
  process.env.FRANCO_GASTO_TOPE_DIA = "100";
  try {
    const c1 = costoDe(SONNET, usage);
    if (Math.abs(c1 - (1000 * 2 + 500 * 10) / 1e6) > 1e-12) F(`2 · el precio de Sonnet 5.5 no es 2/10 por millón: ${c1}`);

    // 1 y 2. Una llamada que sale bien: reserva antes, cobro con su usage, el SDK sin reintentos.
    const ok = simulado(["ok"]);
    const cA = abrirCorrida({ nombre: "A", topeUSD: 5 });
    await llamar({ cliente: ok.cliente, corrida: cA, etiqueta: "uno", params: params() });
    if (ok.llamadas[0]?.reservasAntes !== 1) F(`1 · al llamar había ${ok.llamadas[0]?.reservasAntes} reservas anotadas (debía haber 1: la reserva va ANTES)`);
    if (ok.llamadas[0]?.opciones?.maxRetries !== 0) F("2 · el SDK se llamó con reintentos propios (debe ir maxRetries: 0)");
    const cobros = lineasLog().filter((x) => x.tipo === "cobro");
    if (cobros.length !== 1 || Math.abs((cobros[0].usd ?? 0) - c1) > 1e-6) F(`2 · la llamada no quedó con su precio (${JSON.stringify(cobros)})`);
    if (Math.abs(totalCorrida(cA.id) - c1) > 1e-6) F("2 · la corrida no suma el cobro (suma la reserva o nada)");

    // 2. Reintentos y fallos: 500 → 529 → ok. Tres líneas: el 500 al máximo (estimado), el 529 en 0, el ok con su precio.
    const re = simulado([500, 529, "ok"]);
    const cB = abrirCorrida({ nombre: "B", topeUSD: 5 });
    await llamar({ cliente: re.cliente, corrida: cB, etiqueta: "re", params: params(), pausaMs: 0 });
    const max = Math.round(costoMaximo(params()) * 1e6) / 1e6;
    if (re.llamadas.length !== 3) F(`2 · con 500, 529 y ok se llamó ${re.llamadas.length} veces (debían ser 3, cada reintento por llamar())`);
    const esperado = max + 0 + c1;
    if (Math.abs(totalCorrida(cB.id) - esperado) > 1e-6) F(`2 · los reintentos no quedaron todos: la corrida suma ${totalCorrida(cB.id).toFixed(6)}, esperado ${esperado.toFixed(6)} (500 al máximo + 529 en 0 + ok)`);
    const fallo500 = lineasLog().find((x) => x.tipo === "cobro" && x.estado === "fallo" && (x.usd ?? 0) > 0);
    if (!fallo500?.estimado) F("2 · el fallo que pudo generar no quedó al máximo y marcado como estimado");

    // 2. Un error de red sin status también se cobra al máximo, y un 400 se anota en 0 y no se reintenta.
    const red = simulado(["red"]);
    const cR = abrirCorrida({ nombre: "R", topeUSD: 5 });
    try { await llamar({ cliente: red.cliente, corrida: cR, etiqueta: "red", params: params(), intentos: 1 }); F("2 · el error de red no salió"); } catch { /* esperado */ }
    if (Math.abs(totalCorrida(cR.id) - max) > 1e-6) F("2 · el corte de red no quedó al máximo reservado");
    const malo = simulado([400]);
    const cM = abrirCorrida({ nombre: "M", topeUSD: 5 });
    try { await llamar({ cliente: malo.cliente, corrida: cM, etiqueta: "400", params: params(), pausaMs: 0 }); F("2 · el 400 no salió"); } catch { /* esperado */ }
    if (malo.llamadas.length !== 1) F(`2 · el 400 se reintentó (${malo.llamadas.length} llamadas)`);
    if (totalCorrida(cM.id) !== 0) F("2 · el 400 (rechazado antes de generar) se contó como gasto");

    // 2. Un modelo sin precio no se llama.
    const nada = simulado(["ok"]);
    try { await llamar({ cliente: nada.cliente, corrida: cA, etiqueta: "x", params: { ...params(), model: "claude-desconocido" } }); F("2 · un modelo sin precio se llamó igual"); } catch { /* esperado */ }
    if (nada.llamadas.length) F("2 · el modelo sin precio llegó al cliente");

    // 1. El tope de la corrida corta DURANTE: con tope para dos reservas, la tercera no sale.
    const tres = simulado(["ok"]);
    const cC = abrirCorrida({ nombre: "C", topeUSD: max * 2 + max / 2 });
    for (let k = 0; k < 4; k++) {
      try { await llamar({ cliente: tres.cliente, corrida: cC, etiqueta: `c${k}`, params: params(), stream: k === 1 }); } catch (e) { if (!(e instanceof TopeExcedido)) F(`1 · C cortó por otra cosa: ${String(e)}`); break; }
    }
    // Los cobros reales (c1) son menores que la reserva: después de dos, queda lugar para otra reserva. Lo que se fija es que la
    // reserva se mira contra lo que queda, no que corte en un número fijo: con lo gastado + la reserva sobre el tope, no se llama.
    if (totalCorrida(cC.id) > cC.topeUSD + 1e-9) F(`1 · la corrida C pasó su tope: ${totalCorrida(cC.id)} > ${cC.topeUSD}`);
    const cD = abrirCorrida({ nombre: "D", topeUSD: max * 1.5 });
    const dos = simulado([500]);
    let llamadasD = 0;
    try { await llamar({ cliente: dos.cliente, corrida: cD, etiqueta: "d", params: params(), pausaMs: 0 }); } catch (e) { if (!(e instanceof TopeExcedido)) F(`1 · la corrida D no cortó por tope sino por ${String(e)}`); }
    llamadasD = dos.llamadas.length;
    if (llamadasD !== 1) F(`1 · tras un fallo al máximo, el reintento que pasaría el tope salió igual (${llamadasD} llamadas; debía ser 1)`);

    // 1. Una llamada más grande que el tope no sale nunca.
    const grande = simulado(["ok"]);
    try { await llamar({ cliente: grande.cliente, corrida: abrirCorrida({ nombre: "G", topeUSD: 0.01 }), etiqueta: "g", params: params(64000) }); F("1 · la llamada que pasaba el tope no cortó"); } catch (e) { if (!(e instanceof TopeExcedido)) F(`1 · cortó por otra cosa: ${String(e)}`); }
    if (grande.llamadas.length) F("1 · la llamada que pasaba el tope llegó al cliente");

    // 4 y 3. El tope del día suma las corridas de otro worktree que escriben en el mismo registro, y una reserva huérfana cuenta.
    const dia = diaDe();
    const hoyAntes = totalDia(dia);
    const vieja = new Date(Date.now() - 60 * 60_000).toISOString();
    writeFileSync(rutaBitacora(), readFileSync(rutaBitacora(), "utf8") + JSON.stringify({ t: vieja, tipo: "reserva", id: "otro-worktree-1", dia, corrida: "otro", etiqueta: "x", modelo: SONNET, intento: 1, usd: 3 }) + "\n");
    if (Math.abs(totalDia(dia) - (hoyAntes + 3)) > 1e-6) F("4 · la reserva sin cobro de otra corrida no cuenta en el día");
    process.env.FRANCO_GASTO_TOPE_DIA = String(totalDia(dia) + max / 2);
    const dial = simulado(["ok"]);
    try { await llamar({ cliente: dial.cliente, corrida: abrirCorrida({ nombre: "H", topeUSD: 50 }), etiqueta: "h", params: params() }); F("4 · el tope del día no cortó"); } catch (e) { if (!(e instanceof TopeExcedido)) F(`4 · cortó por otra cosa: ${String(e)}`); }
    if (dial.llamadas.length) F("4 · con el día lleno, la llamada llegó al cliente");
    process.env.FRANCO_GASTO_TOPE_DIA = "100";

    // 5 · LA CACHÉ TIBIA (07-dic-2026): lo que la corrida dejó en caché se reserva a precio de lectura, así una corrida que cabe en su tope
    // no se corta antes (las dudas del depto: la primera escribe ~16.600 tokens; las siguientes los leen por ~US$ 0,005).
    {
      const largo = "x".repeat(40_000);
      const pc = (): Params => ({ model: SONNET, max_tokens: 500, system: [{ type: "text", text: largo, cache_control: { type: "ephemeral" } }], messages: [{ role: "user", content: "hola" }] } as unknown as Params);
      const fria = costoMaximo(pc()), tibia = costoMaximo(pc(), 20_000);
      if (!(tibia < fria) || Math.abs(fria - tibia - 20_000 * (2.5 - 0.1) / 1e6) > 1e-9) F(`5 · los tokens tibios no se reservan a precio de lectura (${fria} → ${tibia})`);
      if (costoMaximo(params(), 20_000) !== costoMaximo(params())) F("5 · sin cache_control, la reserva cuenta caché que la llamada no pide");
      const conCache = { usage: { input_tokens: 700, output_tokens: 200, cache_creation_input_tokens: 16_000, cache_read_input_tokens: 0 } };
      const cl = { messages: { create: async () => conCache } };
      const cT = abrirCorrida({ nombre: "T", topeUSD: 1 });
      await llamar({ cliente: cl as never, corrida: cT, etiqueta: "t1", params: pc() });
      await llamar({ cliente: cl as never, corrida: cT, etiqueta: "t2", params: pc() });
      const rs = lineasLog().filter((x) => x.tipo === "reserva" && x.corrida === cT.id).map((x) => x.usd ?? 0);
      if (rs.length !== 2 || !(rs[1] < rs[0] - 0.03)) F(`5 · la segunda llamada de la corrida no reserva con la caché tibia (${rs.join(" → ")})`);
      const cU = abrirCorrida({ nombre: "U", topeUSD: 1 });
      await llamar({ cliente: cl as never, corrida: cU, etiqueta: "u1", params: pc() });
      const ru = lineasLog().filter((x) => x.tipo === "reserva" && x.corrida === cU.id).map((x) => x.usd ?? 0);
      if (Math.abs((ru[0] ?? 0) - rs[0]) > 1e-6) F("5 · la caché de una corrida abarata la reserva de OTRA corrida");
    }

    // 6. Llamadas con fotos (08-dic-2026, la revisión «Lo que ve Franco»): con `contarEntrada`, la entrada se cuenta con la API (gratis)
    // antes de reservar. Sin eso, el base64 de una foto (cientos de miles de caracteres) reservaría dólares por una llamada de centavos.
    {
      const foto = "A".repeat(400_000);
      const pf = (): Params => ({ model: SONNET, max_tokens: 1000, messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: foto } }, { type: "text", text: "lee" }] }] } as unknown as Params);
      const porCaracteres = costoMaximo(pf());
      const exacta = costoMaximo(pf(), 0, 1_600);
      if (Math.abs(exacta - (1_600 * 2 + 1000 * 10) / 1e6) > 1e-9) F(`6 · con la entrada contada, la reserva no usa ese conteo (${exacta})`);
      if (!(porCaracteres > 0.3)) F(`6 · el fixture no ejercita la foto: por caracteres reserva solo ${porCaracteres}`);
      const contadas: unknown[] = [];
      const cf = { messages: { create: async () => ({ usage }), countTokens: async (q: unknown) => { contadas.push(q); return { input_tokens: 1_600 }; } } };
      const cF = abrirCorrida({ nombre: "F", topeUSD: 0.05 });
      try { await llamar({ cliente: cf as never, corrida: cF, etiqueta: "foto", params: pf(), contarEntrada: true }); } catch (e) { F(`6 · con la entrada contada, una llamada de centavos no cupo en US$ 0,05: ${String(e).slice(0, 90)}`); }
      if (contadas.length !== 1) F(`6 · contarEntrada no le preguntó a la API (${contadas.length} conteos)`);
      const rf = lineasLog().filter((x) => x.tipo === "reserva" && x.corrida === cF.id).map((x) => x.usd ?? 0);
      if (rf.length !== 1 || Math.abs(rf[0] - exacta) > 1e-6) F(`6 · la reserva no es la de la entrada contada (${rf.join(", ")} vs ${exacta})`);
      const cG = abrirCorrida({ nombre: "G", topeUSD: 0.05 });
      let corto = false;
      try { await llamar({ cliente: cf as never, corrida: cG, etiqueta: "foto-sin-contar", params: pf() }); } catch (e) { corto = e instanceof TopeExcedido; }
      if (!corto) F("6 · sin contarEntrada, la llamada con foto no se reserva por caracteres (el conteo se volvió el de siempre)");
    }

    // La llave: sin la de pruebas no hay cliente, aunque exista la de producción; y la misma llave en las dos se rechaza.
    delete process.env.ANTHROPIC_API_KEY_PRUEBAS;
    process.env.ANTHROPIC_API_KEY = "sk-prod-falsa";
    try { await clientePruebas(); F("llave · sin ANTHROPIC_API_KEY_PRUEBAS se armó el cliente (¿con la de producción?)"); } catch (e) {
      if (!/falta ANTHROPIC_API_KEY_PRUEBAS/.test(String(e))) F(`llave · sin la de pruebas no cortó por faltar ella (¿tomó la de producción?): ${String(e).slice(0, 80)}`);
    }
    process.env.ANTHROPIC_API_KEY_PRUEBAS = "sk-prod-falsa";
    try { await clientePruebas(); F("llave · la de pruebas igual a la de producción se aceptó"); } catch (e) {
      if (!/es la misma llave/.test(String(e))) F(`llave · la misma llave no se rechazó por ser la misma: ${String(e).slice(0, 80)}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    for (const [k, v] of [["FRANCO_GASTO_DIR", antes.dir], ["FRANCO_GASTO_TOPE_DIA", antes.dia], ["ANTHROPIC_API_KEY_PRUEBAS", antes.pr], ["ANTHROPIC_API_KEY", antes.k]] as const) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }

  if (fallas.length === 0) console.log("  ✓ GASTO-TOPE: reserva antes, tope durante la corrida, reintentos y fallos con su precio, registro común, tope del día y la llave de pruebas");
  else for (const f of fallas) console.log(`  ✗ ${f}`);
  return { hard: fallas.length };
}

if (require.main === module) {
  runGastoTopeTier().then(({ hard }) => process.exit(hard ? 1 : 0));
}
