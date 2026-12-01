// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 9 · LA REGLA CON EL g DE EMPATE Y EL FRENO DE LA COMUNA (02-dic-2026). Solo en memoria: nada a la base ni al motor.
// Los niveles salen del g de empate del anexo 8 (out/34-anexo8-*.json): Comprar si g de empate ≤ g pesimista, Ajustar si está entre el
// pesimista y el normal, No conviene si pasa el normal. g pesimista = 1 %, g normal = 3 %, más el FRENO: si el diferencial de la
// comuna contra la RM desde 2016 es negativo y tiene 300 pares o más, se suma la mitad (tope 1 punto); nunca un diferencial positivo.
// Esta corrida calcula lo único que necesita el motor: la REBAJA de precio que lleva a Comprar a cada Ajustar (la TIR sin deuda con el
// g pesimista de su comuna llega a tasa + 0,5). Bisección sobre la rebaja en [0, 40 %]; el valor del medio se recalcula con el precio
// rebajado (el precio es uno de sus testigos), el arriendo y los otros testigos no cambian.
// Correr en paralelo: SHARD=k NSHARDS=n. Salida: out/37-anexo9-<k>.json.   TOPE=20 para probar.
// ─────────────────────────────────────────────────────────────────────────────
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { conHoyCongelado, conSuperficieDosDecimales, evaluarConMotor, fmt, universoActivo, type Config, type FilaUniverso, type ResultadoMotor } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { prefetchMedianaComunaVenta } from "../../../src/lib/api-helpers/analisis-pipeline";
import { proyeccionConG } from "./18-salida-ingreso";
import { valorBase } from "./27-anexo6-valor-medio";
import { tirConGastos, type FilaActivo } from "./30-anexo7-activo";
import { normalizar, type FilaAnexo8 } from "./34-anexo8-plusvalia-comuna";
import type { FilaCompleta } from "./6-universo-completo";
import type { AnalisisInput } from "../../../src/lib/types";

const TOPE = Number(process.env.TOPE ?? Infinity);
const SHARD = Number(process.env.SHARD ?? 0), NSHARDS = Number(process.env.NSHARDS ?? 1);
const DIR = "scripts/analisis/motor-nuevos/out";
const LOG = `${DIR}/37-anexo9-${SHARD}.log`;
export const G_PES = 1, G_NORMAL = 3, PARES_FRENO = 300, TOPE_FRENO = 1;
export const REBAJA_MAX = 0.4, ITER = 8;
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const log = (s: string) => { console.log(s); appendFileSync(LOG, s + "\n"); };

export type Freno = "mitad" | "completo" | "sin";
export interface FrenoComuna { pares: number; dif: number; suma: Record<Freno, number> }
/** El freno de cada comuna, en puntos porcentuales (negativo o cero). */
export function frenos(): Map<string, FrenoComuna> {
  const doc = JSON.parse(readFileSync("docs/sii/plusvalia-por-comuna.json", "utf8")) as { comunas: { comuna: string; reventa_a_reventa_5: { desde_2016: { pares: number; mediana_pct: number | null } } }[] };
  const rm = doc.comunas.find((c) => c.comuna === "RM")!.reventa_a_reventa_5.desde_2016.mediana_pct!;
  const out = new Map<string, FrenoComuna>();
  for (const c of doc.comunas) {
    if (c.comuna === "RM") continue;
    const s = c.reventa_a_reventa_5.desde_2016;
    const dif = s.mediana_pct == null ? 0 : s.mediana_pct - rm;
    const aplica = dif < 0 && s.pares >= PARES_FRENO;
    out.set(normalizar(c.comuna), { pares: s.pares, dif, suma: { mitad: aplica ? Math.max(-TOPE_FRENO, dif / 2) : 0, completo: aplica ? Math.max(-TOPE_FRENO, dif) : 0, sin: 0 } });
  }
  return out;
}
export type Nivel = "Comprar" | "Ajustar" | "No conviene";
export function gsDe(fr: Map<string, FrenoComuna>, comuna: string, modo: Freno) { const s = fr.get(normalizar(comuna))?.suma[modo] ?? 0; return { pes: G_PES + s, normal: G_NORMAL + s, freno: s }; }
export function nivel(f: { gEmpate: number | null; comuna: string }, fr: Map<string, FrenoComuna>, modo: Freno = "mitad"): Nivel {
  const g = gsDe(fr, f.comuna, modo);
  if (f.gEmpate == null) return "No conviene";
  return f.gEmpate <= g.pes ? "Comprar" : f.gEmpate <= g.normal ? "Ajustar" : "No conviene";
}

export interface FilaAnexo9 { id: string; rebaja: number | null; tirPes0: number | null; tirPesRebajada: number | null; medio0: string; medioRebajado: string | null }

async function main() {
  writeFileSync(LOG, "");
  const sb = createServiceClient();
  const a7 = readdirSync(DIR).filter((n) => /^30-activo-\d+\.json$/.test(n)).map((n) => JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { cfg: Config; ahora: string; filas: FilaActivo[] });
  const cfg = a7[0].cfg, ahora = new Date(a7[0].ahora), umbral = cfg.tasa + 0.5;
  const filasA7 = new Map(a7.flatMap((x) => x.filas).map((f) => [f.id, f]));
  const a8 = readdirSync(DIR).filter((n) => /^34-anexo8-\d+\.json$/.test(n)).flatMap((n) => (JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { filas: FilaAnexo8[] }).filas);
  const fr = frenos();
  const objetivo = a8.filter((f) => nivel(f, fr) === "Ajustar").map((f) => f.id).sort();
  const ids = objetivo.filter((_, i) => i % NSHARDS === SHARD).slice(0, TOPE);
  const cacheMediana = new Map<string, unknown>(Object.entries(JSON.parse(readFileSync(`${DIR}/1-medianas-celda.json`, "utf8")) as Record<string, unknown>));
  const activas = await universoActivo(sb);
  const idsActivas = new Set(activas.map((f) => f.aviso_id));
  const completo = JSON.parse(readFileSync(`${DIR}/6-universo-completo.json`, "utf8")) as { filas: FilaCompleta[] };
  const reactivadas: FilaUniverso[] = completo.filas.filter((f) => !idsActivas.has(f.id) && filasA7.has(f.id)).map((f) => ({ ...(f.evaluacion as unknown as FilaUniverso), aviso_id: f.id, precio_uf: f.evaluacion.precio_uf, sp: f.sp }));
  const universo = new Map([...activas, ...reactivadas].map((f) => [f.aviso_id, f]));
  log(`shard ${SHARD}/${NSHARDS} · Ajustar (freno a la mitad): ${fmt(objetivo.length)} · este shard ${fmt(ids.length)} · umbral ${umbral} %`);

  const salida: FilaAnexo9[] = [];
  const t0 = Date.now();
  for (const [k, id] of ids.entries()) {
    const a = filasA7.get(id)!, f = universo.get(id);
    if (!f) continue;
    const gPes = gsDe(fr, a.comuna, "mitad").pes / 100;
    let opts: Parameters<typeof evaluarConMotor>[3] = { asOf: ahora };
    const filaBase: FilaUniverso = { ...f, precio_uf: a.precioUF, arriendo: { ...(f.arriendo ?? { fuente: "radio", n: 0, radio: null, radioMonto: null, radioFuente: null, segmento: null }), monto: a.arr } as FilaUniverso["arriendo"] };
    if (a.sup0) {
      const sinGgcc = { asOf: ahora, ctxPatch: { ggccSugerido: null } };
      const clave = `${f.comuna}|${f.condicion}|${a.dorms}|${a.m2}`;
      if (!cacheMediana.has(clave)) {
        const bodyB = conHoyCongelado(ahora, () => conSuperficieDosDecimales(() => evaluarConMotor(filaBase, cfg, 20, sinGgcc)))!.body;
        cacheMediana.set(clave, await prefetchMedianaComunaVenta(sb as never, bodyB as never, cfg.uf).catch(() => null));
      }
      opts = { ...sinGgcc, medianaComuna: cacheMediana.get(clave) };
    }
    /** TIR sin deuda con el g pesimista y el precio rebajado en r. */
    const tirCon = (r: number): { tir: number | null; medio: string } => {
      const precio = a.precioUF * (1 - r);
      const res: ResultadoMotor | null = conHoyCongelado(ahora, () => conSuperficieDosDecimales(() => evaluarConMotor({ ...filaBase, precio_uf: precio }, cfg, 100, opts)));
      if (!res) return { tir: null, medio: "sin motor" };
      const ingresoUF = a.capCelda != null ? (res.resultado.metrics.ingresoMensual * 12) / (a.capCelda / 100) / cfg.uf : null;
      const { base, medio } = valorBase(precio, ingresoUF, a.radioUF);
      if (base == null) return { tir: null, medio };
      const input = res.body as unknown as AnalisisInput;
      return { tir: conHoyCongelado(ahora, () => tirConGastos(res, cfg, ahora, gPes, base, a.cond, 1, "regla", proyeccionConG(input, res, cfg, ahora, gPes))), medio };
    };
    const t0r = tirCon(0);
    let rebaja: number | null = null, tirFinal: number | null = null, medioFinal: string | null = null;
    const tMax = tirCon(REBAJA_MAX);
    if (tMax.tir != null && tMax.tir >= umbral) {
      let lo = 0, hi = REBAJA_MAX, mejor = tMax;
      for (let i = 0; i < ITER; i++) { const mid = (lo + hi) / 2; const tm = tirCon(mid); if (tm.tir != null && tm.tir >= umbral) { hi = mid; mejor = tm; } else lo = mid; }
      rebaja = Math.round(hi * 1000) / 10; tirFinal = mejor.tir; medioFinal = mejor.medio;
    }
    const r2 = (x: number | null) => (x == null ? null : Math.round(x * 100) / 100);
    salida.push({ id, rebaja, tirPes0: r2(t0r.tir), tirPesRebajada: r2(tirFinal), medio0: t0r.medio, medioRebajado: medioFinal });
    if ((k + 1) % 250 === 0) log(`${fmt(k + 1)} / ${fmt(ids.length)} · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  }
  log(`listo: ${fmt(salida.length)} · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  writeFileSync(`${DIR}/37-anexo9-${SHARD}.json`, JSON.stringify({ cfg, ahora: ahora.toISOString(), umbral, shard: SHARD, nshards: NSHARDS, filas: salida }));
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("37-anexo9-regla.ts")) main().catch((e) => { console.error(e); process.exit(1); });
