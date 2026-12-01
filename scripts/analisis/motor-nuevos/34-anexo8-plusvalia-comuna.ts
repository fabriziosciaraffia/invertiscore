// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 8 · C2 CON PLUSVALÍA POR COMUNA Y g DE EMPATE (01-dic-2026). Solo en memoria: nada se escribe en la base ni en el motor.
// Sobre el universo limpio del anexo 7 (out/30-activo-*.json): por aviso, el motor real sin deuda (pie 100 %), con el MISMO «hoy»
// congelado, el mismo arriendo en memoria y el mismo valor del medio que el anexo 7. Después, la TIR a 10 años con el crecimiento g
// de cada variante (regla del tope para los gastos, como el anexo 7) y el g de empate: el g que deja la TIR sin deuda justo en la
// tasa del mapa + 0,5 (C2 margen 0,5).
// Variantes de g (de docs/sii/plusvalia-por-comuna.json, reventa a reventa a 5 años; Santiago junta 13101, 13134 y 13135):
//   a) 1 % parejo (el pesimista de hoy).
//   b) 1 % + diferencial de la comuna contra la RM con los pares que empiezan desde 2016. Con menos de 100 pares el diferencial se
//      mezcla con cero en proporción a los pares; tope ±2 puntos.
//   c) Lo que pasó desde 2019 en la comuna (pares que empiezan desde 2019), mezclado con la RM en proporción a los pares si son
//      menos de 100. Prueba de estrés.
//   d) 3 % + el mismo diferencial de (b): el escenario normal.
//   Nuevos, aparte: (b) y (d) con el diferencial medido en primera venta → reventa (comuna contra RM, desde 2016).
// Control: la TIR con g 1 % tiene que reproducir la t1 del anexo 7 (pie 100).
// Correr en paralelo: SHARD=k NSHARDS=n. Salida: out/34-anexo8-<k>.json.   TOPE=50 para probar.
// ─────────────────────────────────────────────────────────────────────────────
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { conHoyCongelado, conSuperficieDosDecimales, cuerpoDeFila, evaluarConMotor, fmt, leerConfig, universoActivo, type Config, type FilaUniverso, type ResultadoMotor } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { prefetchMedianaComunaVenta } from "../../../src/lib/api-helpers/analisis-pipeline";
import { proyeccionConG } from "./18-salida-ingreso";
import { valorBase } from "./27-anexo6-valor-medio";
import { tirConGastos, type FilaActivo } from "./30-anexo7-activo";
import type { FilaCompleta } from "./6-universo-completo";
import type { AnalisisInput } from "../../../src/lib/types";

const TOPE = Number(process.env.TOPE ?? Infinity);
const SHARD = Number(process.env.SHARD ?? 0), NSHARDS = Number(process.env.NSHARDS ?? 1);
const DIR = "scripts/analisis/motor-nuevos/out";
const JSON_PLUSVALIA = "docs/sii/plusvalia-por-comuna.json";
const LOG = `${DIR}/34-anexo8-${SHARD}.log`;
export const MARGEN = 0.5;
export const PARES_PLENO = 100, TOPE_DIF = 2;
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const log = (s: string) => { console.log(s); appendFileSync(LOG, s + "\n"); };

// ── La plusvalía por comuna ──────────────────────────────────────────────────
interface Cifra { pares: number; mediana_pct: number | null }
interface Serie { desde_2016: Cifra; desde_2019: Cifra }
interface FilaPlusvalia { comuna: string; reventa_a_reventa_5: Serie; primera_a_reventa_5: Serie }
export const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

export interface GComuna {
  pares2016: number; dif: number; difBruto: number; g2019: number; pares2019: number;
  difPrimera: number; paresPrimera2016: number;
  gA: number; gB: number; gC: number; gD: number; gBn: number; gDn: number;
}
/** El g de cada variante por comuna (en fracción, 0,01 = 1 %). */
export function gsPorComuna(): { porComuna: Map<string, GComuna>; rm: { r2016: number; r2019: number; p2016: number } } {
  const doc = JSON.parse(readFileSync(JSON_PLUSVALIA, "utf8")) as { comunas: FilaPlusvalia[] };
  const rmFila = doc.comunas.find((f) => f.comuna === "RM")!;
  const r2016 = rmFila.reventa_a_reventa_5.desde_2016.mediana_pct! / 100;
  const r2019 = rmFila.reventa_a_reventa_5.desde_2019.mediana_pct! / 100;
  const p2016 = rmFila.primera_a_reventa_5.desde_2016.mediana_pct! / 100;
  const porComuna = new Map<string, GComuna>();
  const mezclar = (c: Cifra, ref: number) => { const w = Math.min(1, c.pares / PARES_PLENO); return c.mediana_pct == null ? ref : w * (c.mediana_pct / 100) + (1 - w) * ref; };
  const tope = (x: number) => Math.max(-TOPE_DIF / 100, Math.min(TOPE_DIF / 100, x));
  for (const f of doc.comunas) {
    if (f.comuna === "RM") continue;
    const s16 = f.reventa_a_reventa_5.desde_2016, s19 = f.reventa_a_reventa_5.desde_2019, p16 = f.primera_a_reventa_5.desde_2016;
    const difBruto = s16.mediana_pct == null ? 0 : s16.mediana_pct / 100 - r2016;
    const dif = tope(mezclar(s16, r2016) - r2016);
    const difPrimera = tope(mezclar(p16, p2016) - p2016);
    const g2019 = mezclar(s19, r2019);
    porComuna.set(normalizar(f.comuna), {
      pares2016: s16.pares, dif, difBruto, g2019, pares2019: s19.pares, difPrimera, paresPrimera2016: p16.pares,
      gA: 0.01, gB: 0.01 + dif, gC: g2019, gD: 0.03 + dif, gBn: 0.01 + difPrimera, gDn: 0.03 + difPrimera,
    });
  }
  return { porComuna, rm: { r2016, r2019, p2016 } };
}
/** Comuna del aviso → fila del JSON. «Santiago» en los avisos es la fila que junta las tres. */
export function gDeComuna(porComuna: Map<string, GComuna>, comuna: string): GComuna | null {
  return porComuna.get(normalizar(comuna)) ?? null;
}

export interface FilaAnexo8 {
  id: string; cond: "usado" | "nuevo"; comuna: string; proyecto: string; entrega: string; precioUF: number; m2: number; dorms: number;
  base: number | null; medio: string; vHoy: string | null; f20: number | null; t1a7: number | null;
  t: Record<string, number | null>;   // TIR sin deuda (%) por variante
  gEmpate: number | null;             // % anual que deja la TIR sin deuda en tasa + margen; null = no se alcanza en [−10, 25]
  sinComuna?: boolean;
}

async function main() {
  writeFileSync(LOG, "");
  const sb = createServiceClient();
  const cfgHoy = await leerConfig(sb);
  // El «hoy», la UF y la tasa del anexo 7 (las del shard 0), para que la corrida sea la misma.
  const shards = readdirSync(DIR).filter((n) => /^30-activo-\d+\.json$/.test(n));
  const a7 = shards.map((n) => JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { cfg: Config; ahora: string; filas: FilaActivo[] });
  const cfg = a7[0].cfg;
  const ahora = new Date(a7[0].ahora);
  const umbral = cfg.tasa + MARGEN;
  const filasA7 = new Map(a7.flatMap((x) => x.filas).map((f) => [f.id, f]));
  const { porComuna, rm } = gsPorComuna();
  const cacheMediana = new Map<string, unknown>(Object.entries(JSON.parse(readFileSync(`${DIR}/1-medianas-celda.json`, "utf8")) as Record<string, unknown>));
  log(`shard ${SHARD}/${NSHARDS} · anexo 7: ${fmt(filasA7.size)} limpios · UF ${fmt(cfg.uf)} (hoy ${fmt(cfgHoy.uf)}) · tasa ${cfg.tasa} % · umbral C2 ${umbral} % · «hoy» ${ahora.toISOString()} · RM desde 2016 ${fmt(rm.r2016 * 100, 2)} %, desde 2019 ${fmt(rm.r2019 * 100, 2)} %`);

  // El universo con sus filas de la base (las mismas del anexo 7: activos + nuevos reactivados).
  const activas = await universoActivo(sb);
  const idsActivas = new Set(activas.map((f) => f.aviso_id));
  const completo = JSON.parse(readFileSync(`${DIR}/6-universo-completo.json`, "utf8")) as { filas: FilaCompleta[] };
  const faltan = completo.filas.filter((f) => !idsActivas.has(f.id) && filasA7.has(f.id));
  const reactivadas: FilaUniverso[] = faltan.map((f) => ({ ...(f.evaluacion as unknown as FilaUniverso), aviso_id: f.id, precio_uf: f.evaluacion.precio_uf, sp: f.sp }));
  const universo = new Map([...activas, ...reactivadas].map((f) => [f.aviso_id, f]));
  const ids = [...filasA7.keys()].sort().filter((_, i) => i % NSHARDS === SHARD).slice(0, TOPE);
  log(`este shard: ${fmt(ids.length)} · sin fila en la base hoy: ${fmt(ids.filter((id) => !universo.has(id)).length)}`);

  const salida: FilaAnexo8[] = [];
  let sinFila = 0, consultasMediana = 0;
  const t0 = Date.now();
  for (const [k, id] of ids.entries()) {
    const a = filasA7.get(id)!;
    const f = universo.get(id);
    if (!f) { sinFila++; continue; }
    const fila: FilaUniverso = { ...f, precio_uf: a.precioUF, arriendo: { ...(f.arriendo ?? { fuente: "radio", n: 0, radio: null, radioMonto: null, radioFuente: null, segmento: null }), monto: a.arr } as FilaUniverso["arriendo"] };
    let opts: Parameters<typeof evaluarConMotor>[3] = { asOf: ahora };
    if (a.sup0) {
      const sinGgcc = { asOf: ahora, ctxPatch: { ggccSugerido: null } };
      const clave = `${f.comuna}|${f.condicion}|${a.dorms}|${a.m2}`;
      if (!cacheMediana.has(clave)) {
        const bodyB = conHoyCongelado(ahora, () => conSuperficieDosDecimales(() => evaluarConMotor(fila, cfg, 20, sinGgcc)))!.body;
        consultasMediana++;
        cacheMediana.set(clave, await prefetchMedianaComunaVenta(sb as never, bodyB as never, cfg.uf).catch(() => null));
      }
      opts = { ...sinGgcc, medianaComuna: cacheMediana.get(clave) };
    }
    void cuerpoDeFila;
    const r: ResultadoMotor | null = conHoyCongelado(ahora, () => conSuperficieDosDecimales(() => evaluarConMotor(fila, cfg, 100, opts)));
    if (!r) { sinFila++; continue; }
    const m = r.resultado.metrics;
    const ingresoUF = a.capCelda != null ? (m.ingresoMensual * 12) / (a.capCelda / 100) / cfg.uf : null;
    const { base, medio } = valorBase(a.precioUF, ingresoUF, a.radioUF);
    const input = r.body as unknown as AnalisisInput;
    const tir = (g: number): number | null => (base == null ? null : conHoyCongelado(ahora, () => tirConGastos(r, cfg, ahora, g, base, a.cond, 1, "regla", proyeccionConG(input, r, cfg, ahora, g))));
    const gc = gDeComuna(porComuna, a.comuna);
    const t: Record<string, number | null> = { a: tir(0.01) };
    if (gc) {
      t.b = tir(gc.gB); t.c = tir(gc.gC); t.d = tir(gc.gD);
      if (a.cond === "nuevo") { t.bn = tir(gc.gBn); t.dn = tir(gc.gDn); }
    }
    // g de empate por bisección: la TIR sube con g.
    let gEmpate: number | null = null;
    if (base != null) {
      let lo = -0.10, hi = 0.25;
      const tLo = tir(lo), tHi = tir(hi);
      if (tLo != null && tLo >= umbral) gEmpate = lo * 100;
      else if (tHi != null && tHi >= umbral) {
        for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; const tm = tir(mid); if (tm != null && tm >= umbral) hi = mid; else lo = mid; }
        gEmpate = Math.round(hi * 10000) / 100;
      }
    }
    const r1 = (x: number | null) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);
    salida.push({
      id, cond: a.cond, comuna: a.comuna, proyecto: a.proyecto, entrega: a.entrega, precioUF: a.precioUF, m2: a.m2, dorms: a.dorms,
      base: base != null ? Math.round(base) : null, medio, vHoy: a.c.p20?.v ?? null, f20: a.c.p20?.f ?? null, t1a7: a.c.p100?.t1 ?? null,
      t: Object.fromEntries(Object.entries(t).map(([kk, v]) => [kk, r1(v)])), gEmpate, ...(gc ? {} : { sinComuna: true }),
    });
    if ((k + 1) % 500 === 0) log(`${fmt(k + 1)} / ${fmt(ids.length)} · ${((Date.now() - t0) / 60000).toFixed(1)} min · medianas en vivo ${consultasMediana}`);
  }
  log(`listo: ${fmt(salida.length)} · sin fila ${sinFila} · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  writeFileSync(`${DIR}/34-anexo8-${SHARD}.json`, JSON.stringify({ cfg, ahora: ahora.toISOString(), umbral, rm, shard: SHARD, nshards: NSHARDS, filas: salida }));
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("34-anexo8-plusvalia-comuna.ts")) main().catch((e) => { console.error(e); process.exit(1); });
