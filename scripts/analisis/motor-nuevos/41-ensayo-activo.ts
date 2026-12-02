// ─────────────────────────────────────────────────────────────────────────────
// ENSAYO EN SECO DEL CRON activo-avisos (02-dic-2026). Solo lectura: la cadena entera del cron —la fila de la noche, el cap de la
// celda en vivo, el radio, el freno 0— sobre una muestra de avisos, sin escribir nada. Compara el g de empate con el del anexo 8
// (out/34-anexo8-*.json): no tiene que ser igual (el cron usa el arriendo GUARDADO por la noche y el cap de hoy; el anexo 8, el
// arriendo en memoria y el cap del 07-nov), pero sí parecido, y mide el tiempo por aviso.   N=60 por defecto.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { cuantil, fmt, leerConfig, muestraConSemilla } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { arriendoDeFila, calcularActivo } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "../../../src/lib/activo/fila-activo";
import type { FilaAnexo8 } from "./34-anexo8-plusvalia-comuna";

const DIR = "scripts/analisis/motor-nuevos/out";
const N = Number(process.env.N ?? 60);
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };

async function main() {
  const sb = createServiceClient();
  const cfg = await leerConfig(sb);
  const a8 = readdirSync(DIR).filter((n) => /^34-anexo8-\d+\.json$/.test(n)).flatMap((n) => (JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { filas: FilaAnexo8[] }).filas);
  const muestra = [...muestraConSemilla(a8.filter((f) => f.cond === "usado"), Math.round(N * 0.7), 7), ...muestraConSemilla(a8.filter((f) => f.cond === "nuevo"), Math.round(N * 0.3), 7)];
  const t0 = Date.now();
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  const tCaps = Date.now() - t0;
  const filas: FilaCompleta[] = [];
  for (let k = 0; k < muestra.length; k += 100) {
    const { data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", muestra.slice(k, k + 100).map((m) => m.id))
      .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).order("aviso_id", { ascending: true }).limit(100);
    if (error) throw new Error(error.message);
    filas.push(...((data ?? []) as unknown as FilaCompleta[]));
  }
  const ref = new Map(muestra.map((m) => [m.id, m]));
  const difs: number[] = [], tiempos: number[] = [];
  let nivelIgual = 0, n = 0, sinCalc = 0;
  const ejemplos: string[] = [];
  for (const f of filas) {
    const t = Date.now();
    const arriendo = arriendoDeFila(f.arriendo);
    const { aviso, candidato } = avisoYCandidato(f);
    if (!arriendo || !(aviso.m2 > 0)) { sinCalc++; continue; }
    const radioUF = await radioDeFila(f, aviso, cfg.uf);
    const r = calcularActivo({ candidato, aviso, arriendoMensual: arriendo, capCelda: capDe(f.comuna, aviso.dormitorios), radioUF, cfg, frenoPct: 0, asOf: new Date() });
    tiempos.push(Date.now() - t);
    if (!r) { sinCalc++; continue; }
    n++;
    const m = ref.get(f.aviso_id)!;
    if (r.gEmpate != null && m.gEmpate != null) difs.push(r.gEmpate - m.gEmpate);
    const nivelA8 = m.gEmpate == null ? "No conviene" : m.gEmpate <= 1 ? "Comprar" : m.gEmpate <= 3 ? "Ajustar" : "No conviene";
    if (nivelA8 === r.nivel) nivelIgual++;
    if (ejemplos.length < 6) ejemplos.push(`${f.aviso_id.slice(0, 8)} ${f.condicion} g ${r.gEmpate} (anexo 8 ${m.gEmpate}) · ${r.nivel} · rebaja ${r.rebajaPct ?? (r.rebajaSobre15 ? "más de 15 %" : "—")} · testigo ${r.testigo}`);
  }
  const abs = difs.map(Math.abs);
  console.log(`ensayo: ${fmt(filas.length)} filas activas de ${fmt(muestra.length)} · calculados ${fmt(n)} · sin cálculo ${fmt(sinCalc)} · caps en ${fmt(tCaps / 1000, 1)} s`);
  console.log(`g de empate contra el anexo 8: |dif| mediana ${fmt(cuantil(abs, 0.5), 2)} · p90 ${fmt(cuantil(abs, 0.9), 2)} punto · nivel igual (sin freno) ${fmt(nivelIgual)} de ${fmt(n)}`);
  console.log(`tiempo por aviso (local): mediana ${fmt(cuantil(tiempos, 0.5))} ms · p90 ${fmt(cuantil(tiempos, 0.9))} ms · máximo ${fmt(Math.max(...tiempos))} ms`);
  for (const e of ejemplos) console.log("  " + e);
}
main().catch((e) => { console.error(e); process.exit(1); });
