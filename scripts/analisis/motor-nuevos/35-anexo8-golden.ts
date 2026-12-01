// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 8 · EL GOLDEN CON C2 Y LA PLUSVALÍA POR COMUNA (01-dic-2026). Solo lectura.
// Igual que 33-anexo7-golden.ts (input y mediana congelados, UF del golden, valor base del medio), pero C2 margen 0,5 con el g de
// cada variante del anexo 8 para la comuna del caso, y el g de empate.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { runAnalysis } from "../../../src/lib/analysis";
import { readVeredicto } from "../../../src/lib/results-helpers";
import { medianaDesdeSnapshot } from "../../../src/lib/analysis/mediana-snapshot";
import { getSugerencias } from "../../../src/lib/services/market-suggestions";
import { GOLDEN_SEEDS, BORDE_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "../../eval/golden/seeds";
import { fmt, leerConfig, tablaMd, type ResultadoMotor } from "./comun";
import { valorBase } from "./27-anexo6-valor-medio";
import { tirConGastos } from "./30-anexo7-activo";
import { gDeComuna, gsPorComuna, MARGEN } from "./34-anexo8-plusvalia-comuna";
import type { Cap } from "./18-salida-ingreso";
import type { AnalisisInput } from "../../../src/lib/types";

const DIR = "scripts/analisis/motor-nuevos/out";
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };

async function main() {
  const sb = createServiceClient();
  const cfgHoy = await leerConfig(sb);
  const cfg = { uf: GOLDEN_UF, tasa: cfgHoy.tasa };
  const umbral = cfg.tasa + MARGEN;
  const caps = (JSON.parse(readFileSync(`${DIR}/18-salida-ingreso.json`, "utf8")) as { caps: Record<string, Cap> }).caps;
  const { porComuna } = gsPorComuna();
  const casos = [...GOLDEN_SEEDS.map((s) => ({ key: s.key, input: s.input, uuid: s.uuid as string | null })), ...BORDE_SEEDS.map((s) => ({ key: s.key, input: (s as unknown as { input: AnalisisInput }).input, uuid: null }))];
  const filas: (string | number)[][] = [];
  for (const caso of casos) {
    const input = caso.input as AnalisisInput & { lat?: number; lng?: number };
    let mediana: unknown = undefined;
    if (caso.uuid) {
      const { data } = await sb.from("analisis").select("mediana_comuna_snapshot, capref_comuna_snapshot").eq("id", caso.uuid).single();
      if (data?.mediana_comuna_snapshot) mediana = medianaDesdeSnapshot(data.mediana_comuna_snapshot as never, { capRefComuna: (data.capref_comuna_snapshot as never) ?? null });
    }
    const correr = (inp: AnalisisInput): ResultadoMotor => {
      const res = runAnalysis(inp, cfg.uf, mediana as never, GOLDEN_ASOF);
      return { veredicto: readVeredicto(res as never) ?? null, score: Math.round(res.score), flujo: Math.round(res.metrics.flujoNetoMensual), resultado: res, body: inp as unknown as Record<string, unknown> };
    };
    const hoy = correr(input);
    const est = { ...input, piePct: 20, plazoCredito: 30, tasaInteres: cfg.tasa, tasaMercado: cfg.tasa } as AnalisisInput;
    const c1 = correr(est);
    const c2 = correr({ ...est, piePct: 100 } as AnalisisInput);
    const cond: "usado" | "nuevo" = input.esNuevo ? "nuevo" : "usado";
    const cap = caps[`${input.comuna}|${input.dormitorios}`]?.cap ?? null;
    const ingresoUF = cap != null ? (c1.resultado.metrics.ingresoMensual * 12) / (cap / 100) / cfg.uf : null;
    let radioUF: number | null = null;
    if (input.lat != null && input.lng != null) {
      const s = await getSugerencias(input.comuna, input.superficie, input.dormitorios, input.precio, Number(input.lat), Number(input.lng), 800, "venta", "usado").catch(() => null);
      if (s && s.source === "radio" && typeof s.precioM2 === "number") radioUF = (s.precioM2 / cfgHoy.uf) * input.superficie;
    }
    const { base, medio } = valorBase(input.precio, ingresoUF, radioUF);
    const g = gDeComuna(porComuna, input.comuna);
    const tir = (gg: number) => (base != null ? tirConGastos(c2, cfg, GOLDEN_ASOF, gg, base, cond) : null);
    const vs: [string, number | null][] = [["a", 0.01], ["b", g?.gB ?? null], ["c", g?.gC ?? null], ["d", g?.gD ?? null]];
    const res = vs.map(([, gg]) => (gg == null ? null : tir(gg)));
    let gEmp: number | null = null;
    if (base != null) {
      let lo = -0.1, hi = 0.25;
      if ((tir(lo) ?? -99) >= umbral) gEmp = lo * 100;
      else if ((tir(hi) ?? -99) >= umbral) { for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if ((tir(m) ?? -99) >= umbral) hi = m; else lo = m; } gEmp = hi * 100; }
    }
    filas.push([caso.key, input.comuna, cond, hoy.veredicto ?? "—", `UF ${fmt(base)} (${medio})`,
      ...res.map((t, i) => (t == null ? "—" : `${fmt(t, 2)} % → ${t >= umbral ? "Comprar" : "no"}${i > 0 && vs[i][1] != null ? ` (g ${fmt(vs[i][1]! * 100, 2)})` : ""}`)),
      gEmp == null ? "no alcanza" : `${fmt(gEmp, 2)} %`]);
  }
  console.log(tablaMd(["caso", "comuna", "condición", "veredicto de hoy", "valor base", "a) 1 %", "b) 1 % + dif.", "c) desde 2019", "d) 3 % + dif.", "g de empate"], filas));
}
main().catch((e) => { console.error(e); process.exit(1); });
