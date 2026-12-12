// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA NUEVA DE COMPRAR · 03 · LO QUE NECESITA EL MOTOR (12-dic-2026; docs/motor/regla-comprar-medicion.md). Solo lectura y
// cálculo local: el motor corre en esta máquina (runAnalysis es puro), sin la API de Anthropic y sin leer fichas.
// Para cada aviso del universo de 01-universo.ts, con la misma cadena de la noche y del cron activo-avisos (fila-activo ›
// avisoYCandidato, guia-servidor › contextoDeFila, evaluar-aviso › respuestasDeAviso + payloadDeAviso), la tasa y la UF de hoy:
//   · el motor EN VIVO con pie 20 % y con pie 30 % a 30 años: su veredicto (el que daría el informe con el financiamiento por
//     defecto) y los cuatro brazos del gate 1 (analysis › evalGate1Brazos);
//   · las cifras de la tarjeta: dividendo, gastos comunes, contribuciones al mes, egresos del mes, arriendo y flujo;
//   · en una muestra de 300 Comprar de la regla (semilla fija 20261212): la TIR a 10 años del depto sin crédito (pie 100 %) y la de
//     la plata propia con pie 20 % a 30 años, con g = 1, 3 y 5 %, la venta = valor del medio guardado × (1 + g)^10 y los gastos de
//     la regla (regla-activo › tirConG, la misma función del cron).
// Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/03-motor.ts <universo.json> <salida.json>
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { evalGate1Brazos, runAnalysis } from "../../../src/lib/analysis";
import { readVeredicto } from "../../../src/lib/results-helpers";
import { payloadDeAviso, respuestasDeAviso } from "../../../src/lib/avisos/evaluar-aviso";
import { contextoDeFila } from "../../../src/lib/guia/guia-servidor";
import { arriendoDeFila, tirConG, type Corrida } from "../../../src/lib/activo/regla-activo";
import { avisoYCandidato, COLS_FILA_ACTIVO, type FilaCompleta } from "../../../src/lib/activo/fila-activo";
import type { AnalisisInput } from "../../../src/lib/types";
import { muestraConSemilla } from "../motor-nuevos/comun";
import type { FilaUniverso } from "./01-universo";

const LOTE_IDS = 100;
const SEMILLA = 20261212, N_MUESTRA = 300;
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };

export interface SalidaMotor {
  id: string;
  p20?: { veredicto: string | null; score: number; flujo: number; dividendo: number; egresos: number; gastosComunes: number; contribucionesMes: number; arriendo: number; gate1: string[] };
  p30?: { veredicto: string | null; score: number; flujo: number; gate1: string[] };
  tir?: { sinCredito: Record<string, number | null>; pie20: Record<string, number | null> };
  error?: string;
}

async function main() {
  const [entrada, salida] = process.argv.slice(2);
  const { filas } = JSON.parse(readFileSync(entrada, "utf8")) as { filas: FilaUniverso[] };
  const sb = createServiceClient();
  const { data: cfgRows } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]).limit(2);
  const m = new Map((cfgRows ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const cfg = { uf: m.get("uf_value")!, tasa: m.get("tasa_hipotecaria")! };
  if (!(cfg.uf > 0 && cfg.tasa > 0)) throw new Error("config sin uf o tasa");
  const asOf = new Date();

  const comprarRegla = filas.filter((f) => f.condicion === "usado" && f.enMapa20 && f.ae.nivel_activo === "Comprar").map((f) => f.id).sort();
  const muestra = new Set(muestraConSemilla(comprarRegla, N_MUESTRA, SEMILLA));

  const ids = filas.map((f) => f.id);
  const porId = new Map(filas.map((f) => [f.id, f]));
  const out: SalidaMotor[] = [];
  const t0 = Date.now();
  for (let k = 0; k < ids.length; k += LOTE_IDS) {
    const { data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", ids.slice(k, k + LOTE_IDS)).order("aviso_id").limit(LOTE_IDS);
    if (error) throw new Error(`filas: ${error.message}`);
    for (const f of (data ?? []) as unknown as FilaCompleta[]) {
      const s: SalidaMotor = { id: f.aviso_id };
      try {
        const arriendo = arriendoDeFila(f.arriendo);
        const { aviso, candidato } = avisoYCandidato(f);
        if (!arriendo || !(aviso.m2 > 0)) throw new Error("sin arriendo o sin superficie");
        const avisoM2 = { ...aviso, m2: Math.round(aviso.m2 * 10) / 10 };
        const ctx = contextoDeFila(candidato, cfg);
        if (!ctx) throw new Error("sin contexto");
        const correr = (pie: number): Corrida => {
          const body = payloadDeAviso(respuestasDeAviso(avisoM2, pie, cfg.tasa, arriendo), ctx);
          return { input: body as unknown as AnalisisInput, res: runAnalysis(body as never, cfg.uf, (candidato.medianaComuna ?? undefined) as never, asOf) };
        };
        const brazos = (c: Corrida) => Object.entries(evalGate1Brazos(c.res.metrics, c.res.breakEvenTasa)).filter(([, v]) => v).map(([k2]) => k2);
        const c20 = correr(20), c30 = correr(30);
        const mt = c20.res.metrics as unknown as Record<string, number>;
        const inp = c20.input as unknown as Record<string, number>;
        s.p20 = { veredicto: readVeredicto(c20.res as never) ?? null, score: Math.round(c20.res.score), flujo: Math.round(c20.res.metrics.flujoNetoMensual),
          dividendo: Math.round(mt.dividendo), egresos: Math.round(mt.egresosMensuales), gastosComunes: Math.round(Number(inp.gastos) || 0),
          contribucionesMes: Math.round((Number(inp.contribuciones) || 0) / 3), arriendo: Math.round(mt.ingresoMensual), gate1: brazos(c20) };
        s.p30 = { veredicto: readVeredicto(c30.res as never) ?? null, score: Math.round(c30.res.score), flujo: Math.round(c30.res.metrics.flujoNetoMensual), gate1: brazos(c30) };
        if (muestra.has(f.aviso_id)) {
          const base = Number(porId.get(f.aviso_id)!.ae.valor_medio_uf);
          const c100 = correr(100);
          const g = (c: Corrida) => Object.fromEntries([1, 3, 5].map((gg) => [`g${gg}`, Number.isFinite(base) && base > 0 ? tirConG(c, cfg.uf, asOf, gg / 100, base, aviso.condicion) : null]));
          s.tir = { sinCredito: g(c100), pie20: g(c20) };
        }
      } catch (e) { s.error = String((e as Error).message ?? e).slice(0, 120); }
      out.push(s);
    }
    if ((k / LOTE_IDS) % 20 === 0) console.log(`${k + LOTE_IDS} de ${ids.length} · ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  writeFileSync(salida, JSON.stringify({ calculadoAt: asOf.toISOString(), cfg, muestra: [...muestra], filas: out }));
  console.log(`listo: ${out.length} avisos, ${out.filter((x) => x.error).length} con error, ${Math.round((Date.now() - t0) / 1000)} s`);
}

main().catch((e) => { console.error(e); process.exit(1); });
