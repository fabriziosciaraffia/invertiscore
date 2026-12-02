// ─────────────────────────────────────────────────────────────────────────────
// CONTROL DE LA REGLA DEL ACTIVO EN PRODUCCIÓN (02-dic-2026). Solo lectura. src/lib/activo/regla-activo.ts tiene que reproducir el g de
// empate del anexo 8 (out/34-anexo8-*.json) con los MISMOS insumos: el arriendo en memoria, el cap de la celda y el radio del anexo 7
// (out/30-activo-*.json), la misma fila y el mismo «hoy». Muestra al azar (semilla) de N avisos.   N=300 por defecto.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { avisoDeFila, candidatoDeFila, conHoyCongelado, fmt, muestraConSemilla, universoActivo, type Config, type FilaUniverso } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { calcularActivo } from "../../../src/lib/activo/regla-activo";
import type { FilaActivo } from "./30-anexo7-activo";
import type { FilaAnexo8 } from "./34-anexo8-plusvalia-comuna";
import type { FilaCompleta } from "./6-universo-completo";

const DIR = "scripts/analisis/motor-nuevos/out";
const N = Number(process.env.N ?? 300);
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };

async function main() {
  const sb = createServiceClient();
  const a7 = readdirSync(DIR).filter((n) => /^30-activo-\d+\.json$/.test(n)).map((n) => JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { cfg: Config; ahora: string; filas: FilaActivo[] });
  const cfg = a7[0].cfg, ahora = new Date(a7[0].ahora);
  const filasA7 = new Map(a7.flatMap((x) => x.filas).map((f) => [f.id, f]));
  const a8 = readdirSync(DIR).filter((n) => /^34-anexo8-\d+\.json$/.test(n)).flatMap((n) => (JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { filas: FilaAnexo8[] }).filas);
  const muestra = muestraConSemilla(a8.filter((f) => !filasA7.get(f.id)?.sup0), N, 20261202);
  const activas = await universoActivo(sb, { ids: muestra.map((f) => f.id), incluirInactivos: true });
  const completo = JSON.parse(readFileSync(`${DIR}/6-universo-completo.json`, "utf8")) as { filas: FilaCompleta[] };
  const extra: FilaUniverso[] = completo.filas.filter((f) => muestra.some((m) => m.id === f.id) && !activas.some((a) => a.aviso_id === f.id))
    .map((f) => ({ ...(f.evaluacion as unknown as FilaUniverso), aviso_id: f.id, precio_uf: f.evaluacion.precio_uf, sp: f.sp }));
  const universo = new Map([...activas, ...extra].map((f) => [f.aviso_id, f]));
  let iguales = 0, cerca = 0, n = 0, nivelIgual = 0;
  const difs: string[] = [];
  for (const m of muestra) {
    const a = filasA7.get(m.id)!, f = universo.get(m.id);
    if (!f) continue;
    const fila: FilaUniverso = { ...f, precio_uf: a.precioUF };
    const aviso = avisoDeFila(fila), candidato = { ...candidatoDeFila(fila), arriendo: { ...(fila.arriendo as object), monto: a.arr } as never };
    const r = conHoyCongelado(ahora, () => calcularActivo({ candidato, aviso, arriendoMensual: a.arr, capCelda: a.capCelda, radioUF: a.radioUF, cfg, frenoPct: 0, asOf: ahora }));
    if (!r) continue;
    n++;
    const d = r.gEmpate != null && m.gEmpate != null ? Math.abs(r.gEmpate - m.gEmpate) : (r.gEmpate == null && m.gEmpate == null ? 0 : 99);
    if (d <= 0.011) iguales++;
    if (d <= 0.1) cerca++;
    const nivelA8 = m.gEmpate == null ? "No conviene" : m.gEmpate <= 1 ? "Comprar" : m.gEmpate <= 3 ? "Ajustar" : "No conviene";
    if (nivelA8 === r.nivel) nivelIgual++;
    if (d > 0.1 && difs.length < 10) difs.push(`${m.id.slice(0, 8)} ${m.cond} anexo 8 ${m.gEmpate} · producción ${r.gEmpate} (testigo ${m.medio} / ${r.testigo})`);
  }
  console.log(`control: ${fmt(n)} avisos · g de empate igual (±0,01): ${fmt(iguales)} · a ±0,1: ${fmt(cerca)} · nivel igual (sin freno): ${fmt(nivelIgual)}`);
  for (const d of difs) console.log("  " + d);
  if (cerca < n) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
