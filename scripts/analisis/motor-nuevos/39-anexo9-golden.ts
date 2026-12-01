// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 9 · EL GOLDEN CON LA REGLA DEL g DE EMPATE Y EL FRENO (02-dic-2026). Solo lectura.
// Igual que 35-anexo8-golden.ts (input y mediana congelados, UF del golden, valor base del medio): el g de empate del caso y su nivel
// con la regla (Comprar si g de empate ≤ g pesimista; Ajustar hasta el normal; No conviene sobre el normal), con el freno de su comuna
// a la mitad, completo y sin freno; y, si queda en Ajustar, la rebaja de precio que lo lleva a Comprar.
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
import { MARGEN } from "./34-anexo8-plusvalia-comuna";
import { frenos, gsDe, nivel, REBAJA_MAX, ITER } from "./37-anexo9-regla";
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
  const fr = frenos();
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
    const tir = (gg: number) => (base != null ? tirConGastos(c2, cfg, GOLDEN_ASOF, gg, base, cond) : null);
    let gEmp: number | null = null;
    if (base != null) {
      let lo = -0.1, hi = 0.25;
      if ((tir(lo) ?? -99) >= umbral) gEmp = lo * 100;
      else if ((tir(hi) ?? -99) >= umbral) { for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if ((tir(m) ?? -99) >= umbral) hi = m; else lo = m; } gEmp = hi * 100; }
    }
    const g = gsDe(fr, input.comuna, "mitad");
    const nv = nivel({ gEmpate: gEmp, comuna: input.comuna }, fr, "mitad");
    // Rebaja para Comprar (solo Ajustar): el motor sin deuda con el precio rebajado y el g pesimista de la comuna.
    let reb = "—";
    if (nv === "Ajustar") {
      const tirReb = (r: number) => {
        const precio = input.precio * (1 - r);
        const c2r = correr({ ...est, piePct: 100, precio } as AnalisisInput);
        const c1r = correr({ ...est, precio } as AnalisisInput);
        const ingR = cap != null ? (c1r.resultado.metrics.ingresoMensual * 12) / (cap / 100) / cfg.uf : null;
        const b = valorBase(precio, ingR, radioUF).base;
        return b != null ? tirConGastos(c2r, cfg, GOLDEN_ASOF, g.pes / 100, b, cond) : null;
      };
      if ((tirReb(REBAJA_MAX) ?? -99) >= umbral) { let lo = 0, hi = REBAJA_MAX; for (let i = 0; i < ITER; i++) { const m = (lo + hi) / 2; if ((tirReb(m) ?? -99) >= umbral) hi = m; else lo = m; } reb = `${fmt(hi * 100, 1)} %`; }
      else reb = "más de 40 %";
    }
    filas.push([caso.key, input.comuna, cond, hoy.veredicto ?? "—", `UF ${fmt(base)} (${medio})`, tir(0.01) == null ? "—" : `${fmt(tir(0.01)!, 2)} %`,
      gEmp == null ? "no alcanza" : `${fmt(gEmp, 2)} %`, `${fmt(g.pes, 2)} · ${fmt(g.normal, 2)} %`, nv,
      nivel({ gEmpate: gEmp, comuna: input.comuna }, fr, "completo"), nivel({ gEmpate: gEmp, comuna: input.comuna }, fr, "sin"), reb, fmt(c1.flujo)]);
  }
  console.log(tablaMd(["caso", "comuna", "condición", "veredicto de hoy", "valor base", "TIR sin deuda con 1 %", "g de empate", "g pesimista · normal", "regla (freno a la mitad)", "freno completo", "sin freno", "rebaja para Comprar", "flujo pie 20 %"], filas));
}
main().catch((e) => { console.error(e); process.exit(1); });
