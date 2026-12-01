// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 7 · EL GOLDEN CON LAS REGLAS DEL ACTIVO (01-dic-2026). Solo lectura.
// Cada caso del Golden (GS-* y BE-*), con su input y su mediana congelada (la fila sembrada) y la UF congelada:
//   · hoy: el veredicto con su propio input (lo que fija el baseline);
//   · C1: la regla del 23-nov con el crédito estándar (pie 20 %, 30 años, tasa del mapa) y los gastos de la regla del tope;
//   · C2: la TIR sin deuda (pie 100 %) con g = 1 % contra la tasa del mapa más cada margen.
// El valor base del medio: precio, valor por ingreso (cap de la celda del anexo 2) y valor del radio (en vivo si hay coordenadas).
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { evalGate1Brazos, runAnalysis } from "../../../src/lib/analysis";
import { readVeredicto } from "../../../src/lib/results-helpers";
import { medianaDesdeSnapshot } from "../../../src/lib/analysis/mediana-snapshot";
import { getSugerencias } from "../../../src/lib/services/market-suggestions";
import { GOLDEN_SEEDS, BORDE_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "../../eval/golden/seeds";
import { fmt, leerConfig, tablaMd, type ResultadoMotor } from "./comun";
import { valorBase } from "./27-anexo6-valor-medio";
import { tirConGastos } from "./30-anexo7-activo";
import type { Cap } from "./18-salida-ingreso";
import type { AnalisisInput } from "../../../src/lib/types";

const DIR = "scripts/analisis/motor-nuevos/out";
const MARGENES = [0, 0.5, 1, 1.5];
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };

async function main() {
  const sb = createServiceClient();
  const cfgHoy = await leerConfig(sb);
  const cfg = { uf: GOLDEN_UF, tasa: cfgHoy.tasa };
  const caps = (JSON.parse(readFileSync(`${DIR}/18-salida-ingreso.json`, "utf8")) as { caps: Record<string, Cap> }).caps;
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
    const t1c1 = base != null ? tirConGastos(c1, cfg, GOLDEN_ASOF, 0.01, base, cond) : null;
    const t1c2 = base != null ? tirConGastos(c2, cfg, GOLDEN_ASOF, 0.01, base, cond) : null;
    const g = evalGate1Brazos(c1.resultado.metrics, c1.resultado.breakEvenTasa);
    const grave = !!(g.cocSevero || g.sobreprecioComunalConFlujo);
    const pasaC1 = t1c1 != null && t1c1 >= 5 && !grave;
    filas.push([caso.key, cond, hoy.veredicto ?? "—", `UF ${fmt(base)} (${medio})`, t1c1 != null ? `${fmt(t1c1, 1)} %` : "—", grave ? "sí" : "no", pasaC1 ? "Comprar" : "no", t1c2 != null ? `${fmt(t1c2, 1)} %` : "—", ...MARGENES.map((m) => (t1c2 != null && t1c2 >= cfg.tasa + m ? "Comprar" : "no")), `${fmt(c1.flujo)}`]);
  }
  console.log(tablaMd(["caso", "condición", "veredicto de hoy (su input)", "valor base", "C1: TIR g 1 %", "señal grave", "C1", "C2: TIR sin deuda g 1 %", ...MARGENES.map((m) => `C2 +${fmt(m, 1)}`), "flujo con pie 20 %"], filas));
}
main().catch((e) => { console.error(e); process.exit(1); });
