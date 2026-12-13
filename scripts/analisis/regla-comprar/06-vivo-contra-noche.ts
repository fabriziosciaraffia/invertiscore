// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA NUEVA DE COMPRAR · 06 · EL VEREDICTO EN VIVO CONTRA EL DE LA NOCHE (13-dic-2026; docs/motor/regla-comprar-diseno.md §E y §C).
// Solo lectura y cálculo local: ningún insert/update, sin la API de Anthropic, sin leer fichas.
// Sobre una muestra con semilla fija de los usados activos con nivel de la regla:
//   1. `calcularActivo` en vivo con los MISMOS insumos que el cron (fila-activo › avisoYCandidato, caps-celda recalculados hoy,
//      radioDeFila, sii_freno_comuna, UF y tasa de config): ¿da el mismo nivel y el mismo g de empate que la noche?
//   2. lo mismo SIN el cap de la celda (el informe que no lo tuviera) y SIN el radio: cuánto cambia;
//   3. la persona cambia el arriendo (−10 % / +10 %) o el precio (−5 %): cuántos cambian de nivel;
//   4. el costo: ms por `calcularActivo` y por las seis TIR de la tabla de Franco (depto y plata propia × g 1, 3, 5).
// Uso (desde el worktree): node --env-file=<.env.local> --import tsx scripts/analisis/regla-comprar/06-vivo-contra-noche.ts <salida.json> [n]
// ─────────────────────────────────────────────────────────────────────────────
import { writeFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { runAnalysis } from "../../../src/lib/analysis";
import { payloadDeAviso, respuestasDeAviso } from "../../../src/lib/avisos/evaluar-aviso";
import { contextoDeFila } from "../../../src/lib/guia/guia-servidor";
import { arriendoDeFila, calcularActivo, tirConG, type Corrida, type Insumos } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "../../../src/lib/activo/fila-activo";
import type { AnalisisInput } from "../../../src/lib/types";
import { muestraConSemilla } from "../motor-nuevos/comun";

const SEMILLA = 20261213;
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

async function main() {
  const [salida, nArg] = process.argv.slice(2);
  const N = Number(nArg ?? 600);
  const sb = createServiceClient();
  const { data: cfgRows } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]).limit(2);
  const m = new Map((cfgRows ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const cfg = { uf: m.get("uf_value")!, tasa: m.get("tasa_hipotecaria")! };
  const { data: fr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: unknown }) => [normalizar(r.comuna), Number(r.freno_pct)]));

  // Los usados activos con nivel (paginado por id: PostgREST corta en 1.000).
  const ids: Array<{ aviso_id: string; nivel_activo: string; g_empate: number | null; rebaja_comprar_pct: number | null }> = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await sb.from("avisos_evaluados").select("aviso_id, nivel_activo, g_empate, rebaja_comprar_pct, scraped_properties!inner(id)")
      .eq("condicion", "usado").not("nivel_activo", "is", null).eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true)
      .order("aviso_id").range(off, off + 999);
    if (error) throw new Error(error.message);
    ids.push(...((data ?? []) as never[]));
    if (!data || data.length < 1000) break;
  }
  const noche = new Map(ids.map((r) => [r.aviso_id, r]));
  const muestra = muestraConSemilla(ids.map((r) => r.aviso_id).sort(), N, SEMILLA);
  const tCap = Date.now();
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  const msCaps = Date.now() - tCap;

  const asOf = new Date();
  const out: unknown[] = [];
  const msActivo: number[] = [], msTir: number[] = [];
  for (let k = 0; k < muestra.length; k += 100) {
    const { data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", muestra.slice(k, k + 100)).order("aviso_id").limit(100);
    if (error) throw new Error(error.message);
    for (const f of (data ?? []) as unknown as FilaCompleta[]) {
      const n0 = noche.get(f.aviso_id)!;
      const arriendo = arriendoDeFila(f.arriendo);
      const { aviso, candidato } = avisoYCandidato(f);
      if (!arriendo || !(aviso.m2 > 0)) { out.push({ id: f.aviso_id, noche: n0.nivel_activo, error: "sin arriendo o m2" }); continue; }
      const cap = capDe(f.comuna, aviso.dormitorios);
      const radio = await radioDeFila(f, aviso, cfg.uf);
      const base: Insumos = { candidato, aviso, arriendoMensual: arriendo, capCelda: cap, radioUF: radio, cfg, frenoPct: freno.get(normalizar(f.comuna)) ?? 0, asOf };
      const t1 = Date.now();
      const vivo = calcularActivo(base);
      msActivo.push(Date.now() - t1);
      const sinCap = calcularActivo({ ...base, capCelda: null });
      const sinRadio = calcularActivo({ ...base, radioUF: null });
      const arrMenos = calcularActivo({ ...base, arriendoMensual: Math.round(arriendo * 0.9) });
      const arrMas = calcularActivo({ ...base, arriendoMensual: Math.round(arriendo * 1.1) });
      const precioMenos = calcularActivo({ ...base, aviso: { ...aviso, precioUF: aviso.precioUF * 0.95 }, candidato: { ...candidato, precioUF: aviso.precioUF * 0.95 } });
      // Las seis TIR de la tabla de Franco: el depto (pie 100 %) y la plata propia (pie 20 %, 30 años), con g 1, 3 y 5 %.
      const t2 = Date.now();
      let tir: Record<string, number | null> | null = null;
      const ctx = contextoDeFila(candidato, cfg);
      if (ctx && vivo?.valorMedioUF) {
        const avisoM2 = { ...aviso, m2: Math.round(aviso.m2 * 10) / 10 };
        const correr = (pie: number): Corrida => {
          const body = payloadDeAviso(respuestasDeAviso(avisoM2, pie, cfg.tasa, arriendo), ctx);
          return { input: body as unknown as AnalisisInput, res: runAnalysis(body as never, cfg.uf, (candidato.medianaComuna ?? undefined) as never, asOf) };
        };
        const c100 = correr(100), c20 = correr(20);
        tir = {};
        for (const g of [1, 3, 5]) {
          tir[`depto_g${g}`] = tirConG(c100, cfg.uf, asOf, g / 100, vivo.valorMedioUF, aviso.condicion);
          tir[`plata_g${g}`] = tirConG(c20, cfg.uf, asOf, g / 100, vivo.valorMedioUF, aviso.condicion);
        }
      }
      msTir.push(Date.now() - t2);
      out.push({
        id: f.aviso_id, comuna: f.comuna, noche: n0.nivel_activo, gNoche: n0.g_empate == null ? null : Number(n0.g_empate), rebajaNoche: n0.rebaja_comprar_pct == null ? null : Number(n0.rebaja_comprar_pct),
        vivo: vivo?.nivel ?? null, gVivo: vivo?.gEmpate ?? null, rebajaVivo: vivo?.rebajaPct ?? null,
        sinCap: sinCap?.nivel ?? null, sinRadio: sinRadio?.nivel ?? null, arrMenos: arrMenos?.nivel ?? null, arrMas: arrMas?.nivel ?? null, precioMenos: precioMenos?.nivel ?? null,
        tir,
      });
    }
    console.log(`${Math.min(k + 100, muestra.length)} de ${muestra.length}`);
  }
  const q = (xs: number[], p: number) => { const v = xs.slice().sort((a, b) => a - b); return v[Math.floor((v.length - 1) * p)]; };
  const resumen = { n: out.length, cfg, msCaps, msActivo: { p50: q(msActivo, 0.5), p90: q(msActivo, 0.9), max: Math.max(...msActivo) }, msTir: { p50: q(msTir, 0.5), p90: q(msTir, 0.9) } };
  writeFileSync(salida, JSON.stringify({ calculadoAt: asOf.toISOString(), resumen, filas: out }));
  console.log(JSON.stringify(resumen));
}

main().catch((e) => { console.error(e); process.exit(1); });
