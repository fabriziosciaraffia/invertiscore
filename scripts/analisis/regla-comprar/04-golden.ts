// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA NUEVA DE COMPRAR · 04 · EL GOLDEN SET (12-dic-2026; docs/motor/regla-comprar-medicion.md). Solo lectura.
// Cada caso fijo del Golden (GOLDEN_SEEDS y BORDE_SEEDS) con su veredicto de hoy y su nivel con la regla del activo, calculado con
// las funciones de PRODUCCIÓN del cron (src/lib/activo/regla-activo: tirConG, gDeEmpate, nivelActivo, valorBase, frenoGradual vía
// la tabla sii_freno_comuna) y el cap de la celda de hoy (caps-celda). Igual que el anexo 9 (39-anexo9-golden.ts): input y mediana
// congelados, la UF y la fecha del Golden; el radio en vivo (solo lectura de la base, no lee fichas). Para los Ajustar, la rebaja
// que los lleva a Comprar si es de 15 % o menos (la del cron).
// Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/04-golden.ts
// ─────────────────────────────────────────────────────────────────────────────
import { createServiceClient } from "../../../src/lib/supabase/service";
import { runAnalysis } from "../../../src/lib/analysis";
import { readVeredicto } from "../../../src/lib/results-helpers";
import { medianaDesdeSnapshot } from "../../../src/lib/analysis/mediana-snapshot";
import { getSugerencias } from "../../../src/lib/services/market-suggestions";
import { G_NORMAL, G_PESIMISTA, MARGEN_C2, REBAJA_MAX_OBJETIVO, PASOS_REBAJA, gDeEmpate, nivelActivo, tirConG, valorBase, type Corrida } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { GOLDEN_SEEDS, BORDE_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "../../eval/golden/seeds";
import type { AnalisisInput } from "../../../src/lib/types";

const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const fmt = (n: number | null | undefined, d = 0) => (n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d }));
const VEREDICTO_DE_NIVEL: Record<string, string> = { Comprar: "COMPRAR", Ajustar: "AJUSTA SUPUESTOS", "No conviene": "BUSCAR OTRA" };

async function main() {
  const sb = createServiceClient();
  const { data: cfgRows } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]).limit(2);
  const m = new Map((cfgRows ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const ufHoy = m.get("uf_value")!, tasa = m.get("tasa_hipotecaria")!;
  const uf = GOLDEN_UF, asOf = GOLDEN_ASOF, umbral = tasa + MARGEN_C2;
  const { data: fr, error: eFr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct").limit(100);
  if (eFr) throw new Error(eFr.message);
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));
  const capDe = capsMemo(await usadosPorComuna(sb), ufHoy);

  const casos = [...GOLDEN_SEEDS.map((s) => ({ key: s.key, input: s.input as AnalisisInput, uuid: s.uuid as string | null })),
    ...BORDE_SEEDS.map((s) => ({ key: s.key, input: (s as unknown as { input: AnalisisInput }).input, uuid: null as string | null }))];
  const filas: string[] = [];
  for (const caso of casos) {
    const input = caso.input as AnalisisInput & { lat?: number; lng?: number };
    let mediana: unknown = undefined;
    if (caso.uuid) {
      const { data } = await sb.from("analisis").select("mediana_comuna_snapshot, capref_comuna_snapshot").eq("id", caso.uuid).limit(1).maybeSingle();
      if (data?.mediana_comuna_snapshot) mediana = medianaDesdeSnapshot(data.mediana_comuna_snapshot as never, { capRefComuna: (data.capref_comuna_snapshot as never) ?? null });
    }
    const correr = (inp: AnalisisInput): Corrida => ({ input: inp, res: runAnalysis(inp, uf, mediana as never, asOf) });
    const hoy = correr(input);
    const est = { ...input, piePct: 20, plazoCredito: 30, tasaInteres: tasa, tasaMercado: tasa } as AnalisisInput;
    const cond: "usado" | "nuevo" = input.esNuevo ? "nuevo" : "usado";
    const cap = capDe(input.comuna, input.dormitorios);
    let radioUF: number | null = null;
    if (input.lat != null && input.lng != null) {
      const s = await getSugerencias(input.comuna, input.superficie, input.dormitorios, input.precio, Number(input.lat), Number(input.lng), 800, "venta", "usado").catch(() => null);
      if (s && s.source === "radio" && typeof s.precioM2 === "number") radioUF = (s.precioM2 / ufHoy) * input.superficie;
    }
    const evaluar = (precio: number) => {
      const c100 = correr({ ...est, piePct: 100, precio } as AnalisisInput);
      const ingresoUF = cap != null ? (c100.res.metrics.ingresoMensual * 12) / (cap / 100) / uf : null;
      return { c100, ...valorBase(precio, ingresoUF, radioUF) };
    };
    const e0 = evaluar(input.precio);
    const fz = freno.get(normalizar(input.comuna)) ?? 0;
    const gPes = G_PESIMISTA + fz, gNormal = G_NORMAL + fz;
    const tir = (g: number) => (e0.base == null ? null : tirConG(e0.c100, uf, asOf, g, e0.base, cond));
    const gEmp = e0.base == null ? null : gDeEmpate(tir, umbral);
    const nivel = nivelActivo(gEmp, gPes, gNormal);
    let reb = "—";
    if (nivel === "Ajustar") {
      const tirReb = (r: number) => { const e = evaluar(input.precio * (1 - r)); return e.base != null ? tirConG(e.c100, uf, asOf, gPes / 100, e.base, cond) : null; };
      const tMax = tirReb(REBAJA_MAX_OBJETIVO);
      if (tMax == null || tMax < umbral) reb = "más de 15 %";
      else { let lo = 0, hi = REBAJA_MAX_OBJETIVO; for (let i = 0; i < PASOS_REBAJA; i++) { const mid = (lo + hi) / 2; const t = tirReb(mid); if (t != null && t >= umbral) hi = mid; else lo = mid; } reb = `${fmt(hi * 100, 1)} %`; }
    }
    const v = readVeredicto(hoy.res as never) ?? "—";
    const flujo20 = Math.round(correr(est).res.metrics.flujoNetoMensual);
    filas.push(`| ${caso.key} | ${input.comuna} | ${cond} | ${v} · ${Math.round(hoy.res.score)} | UF ${fmt(e0.base)} (${e0.testigo}) | ${gEmp == null ? "no alcanza" : `${fmt(gEmp, 2)} %`} | ${fmt(gPes, 2)} · ${fmt(gNormal, 2)} % | ${nivel} | ${VEREDICTO_DE_NIVEL[nivel] === v ? "no" : "**sí**"} | ${reb} | ${fmt(flujo20)} |`);
  }
  console.log(`Tasa ${fmt(tasa, 2)} %, umbral ${fmt(umbral, 2)} %; UF y fecha del Golden.\n`);
  console.log("| caso | comuna | condición | veredicto de hoy | valor base | g de empate | g pesimista · normal | regla | cambia | rebaja para Comprar | flujo pie 20 % |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n" + filas.join("\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
