// ─────────────────────────────────────────────────────────────────────────────
// EL RELLENO CONTRA EL ANEXO 9 (02-dic-2026). Solo lectura. Lee lo que el relleno escribió (avisos_evaluados.g_empate, nivel_activo) y lo
// compara con el g de empate del anexo 8 bajo los MISMOS umbrales (freno gradual de sii_freno_comuna): totales por nivel en usados y
// nuevos, el universo (avisos que entraron y salieron desde el 01-dic) y, en los avisos de los dos, cuántos cambian de nivel y por qué
// (el g de empate se movió más de 0,1 punto o no).
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { cuantil, fmt, paginar } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { nivelActivo, type NivelActivo } from "../../../src/lib/activo/regla-activo";
import type { FilaAnexo8 } from "./34-anexo8-plusvalia-comuna";

const DIR = "scripts/analisis/motor-nuevos/out";
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

async function main() {
  const sb = createServiceClient();
  const { data: fr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));
  const a8 = readdirSync(DIR).filter((n) => /^34-anexo8-\d+\.json$/.test(n)).flatMap((n) => (JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { filas: FilaAnexo8[] }).filas);
  const nivelA8 = (f: FilaAnexo8): NivelActivo => { const s = freno.get(normalizar(f.comuna)) ?? 0; return nivelActivo(f.gEmpate, 1 + s, 3 + s); };
  const hoy = await paginar<{ aviso_id: string; condicion: string; comuna: string; g_empate: number | null; nivel_activo: NivelActivo | null; activo_version: string | null }>((a, b) =>
    sb.from("avisos_evaluados").select("aviso_id, condicion, comuna, g_empate, nivel_activo, activo_version, scraped_properties!inner(id)")
      .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).order("aviso_id", { ascending: true }).range(a, b) as never);
  const conNivel = hoy.filter((f) => f.nivel_activo);
  const tabla = (xs: { condicion: string; nivel: NivelActivo }[]) => Object.fromEntries(["usado", "nuevo"].flatMap((c) =>
    (["Comprar", "Ajustar", "No conviene"] as NivelActivo[]).map((n) => [`${c}|${n}`, xs.filter((x) => x.condicion === c && x.nivel === n).length])));
  console.log("relleno (avisos activos de hoy):", JSON.stringify(tabla(conNivel.map((f) => ({ condicion: f.condicion, nivel: f.nivel_activo! })))));
  console.log("anexo 8 con el freno gradual (universo del 01-dic):", JSON.stringify(tabla(a8.map((f) => ({ condicion: f.cond, nivel: nivelA8(f) })))));
  const idsA8 = new Map(a8.map((f) => [f.id, f]));
  const comunes = conNivel.filter((f) => idsA8.has(f.aviso_id));
  const soloHoy = conNivel.filter((f) => !idsA8.has(f.aviso_id)).length;
  const soloA8 = a8.filter((f) => !conNivel.some((h) => h.aviso_id === f.id)).length;
  console.log(`universo: en los dos ${fmt(comunes.length)} · solo hoy ${fmt(soloHoy)} · solo el 01-dic ${fmt(soloA8)}`);
  console.log("en los dos, con el nivel del anexo 8:", JSON.stringify(tabla(comunes.map((f) => ({ condicion: f.condicion, nivel: nivelA8(idsA8.get(f.aviso_id)!) })))));
  console.log("en los dos, con el nivel del relleno:", JSON.stringify(tabla(comunes.map((f) => ({ condicion: f.condicion, nivel: f.nivel_activo! })))));
  const difs = comunes.map((f) => Math.abs((f.g_empate ?? 99) - (idsA8.get(f.aviso_id)!.gEmpate ?? 99)));
  const cambian = comunes.filter((f) => f.nivel_activo !== nivelA8(idsA8.get(f.aviso_id)!));
  const porG = cambian.filter((f) => Math.abs((f.g_empate ?? 99) - (idsA8.get(f.aviso_id)!.gEmpate ?? 99)) > 0.1).length;
  console.log(`en los dos: |g de empate hoy − anexo 8| mediana ${fmt(cuantil(difs, 0.5), 2)} · p75 ${fmt(cuantil(difs, 0.75), 2)} · p90 ${fmt(cuantil(difs, 0.9), 2)} · `
    + `igual a ±0,1: ${fmt(difs.filter((d) => d <= 0.1).length)} · cambian de nivel ${fmt(cambian.length)} (${fmt(porG)} porque el g de empate se movió más de 0,1)`);
  const t: Record<string, number> = {}; for (const f of cambian) { const k = `${nivelA8(idsA8.get(f.aviso_id)!)} → ${f.nivel_activo}`; t[k] = (t[k] ?? 0) + 1; }
  console.log("de dónde a dónde:", JSON.stringify(t));
}
main().catch((e) => { console.error(e); process.exit(1); });
