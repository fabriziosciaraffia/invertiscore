// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 7 · H, LA CAÍDA DE LOS USADOS COMPRAR (6.540 el 07-nov → 4.496 el 23-nov). Solo lectura.
// Sigue uno por uno los usados Comprar de la corrida del 07-nov (out/18-salida-ingreso.json) y los del 23-nov (out/27-valor-medio.json):
// qué fue de cada uno el 23-nov, con evidencia de la base — la baja (bajas_avisos, con su fecha), la publicación despublicada
// (publicacion_avisos), la marca de arriendo sospechoso y el radio degradado (avisos_evaluados), los gemelos (claveAviso) y la
// versión del motor con que se evaluó.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { fmt, tablaMd } from "./comun";
import type { FilaIngreso } from "./18-salida-ingreso";
import type { FilaMedio } from "./27-anexo6-valor-medio";

const DIR = "scripts/analisis/motor-nuevos/out";

async function main() {
  const sb = createServiceClient();
  const f18 = (JSON.parse(readFileSync(`${DIR}/18-salida-ingreso.json`, "utf8")) as { filas: FilaIngreso[] }).filas;
  const f27 = (JSON.parse(readFileSync(`${DIR}/27-valor-medio.json`, "utf8")) as { filas: FilaMedio[] }).filas;
  const comprar7 = f18.filter((f) => f.cond === "usado" && f.v === "COMPRAR").map((f) => f.id);
  const usados23 = new Map(f27.filter((f) => f.cond === "usado").map((f) => [f.id, f]));
  const comprar23 = new Set(f27.filter((f) => f.cond === "usado" && f.v === "COMPRAR").map((f) => f.id));
  console.log(`usados Comprar 07-nov: ${fmt(comprar7.length)} · usados limpios 23-nov: ${fmt(usados23.size)} · Comprar 23-nov: ${fmt(comprar23.size)}`);

  type Est = { activo: boolean | null; baja: string | null; despub: boolean; sosp: boolean | null; degr: boolean | null; ver: string | null; v20: string | null; eval: string | null };
  const est = new Map<string, Est>();
  for (let i = 0; i < comprar7.length; i += 200) {
    const ids = comprar7.slice(i, i + 200);
    const [sp, ae, bj, pb] = await Promise.all([
      sb.from("scraped_properties").select("id, is_active").in("id", ids).order("id").limit(1000),
      sb.from("avisos_evaluados").select("aviso_id, arriendo_sospechoso, radio_degradado, motor_version, veredicto_20, evaluado_at").in("aviso_id", ids).order("aviso_id").limit(1000),
      sb.from("bajas_avisos").select("aviso_id, baja_at").in("aviso_id", ids).order("aviso_id").limit(1000),
      sb.from("publicacion_avisos").select("aviso_id, estado").in("aviso_id", ids).order("aviso_id").limit(1000),
    ]);
    for (const e of [sp.error, ae.error, bj.error, pb.error]) if (e) throw new Error(e.message);
    for (const id of ids) est.set(id, { activo: null, baja: null, despub: false, sosp: null, degr: null, ver: null, v20: null, eval: null });
    for (const r of (sp.data ?? []) as Array<{ id: string; is_active: boolean }>) est.get(r.id)!.activo = r.is_active;
    for (const r of (ae.data ?? []) as Array<{ aviso_id: string; arriendo_sospechoso: boolean | null; radio_degradado: boolean | null; motor_version: string; veredicto_20: string | null; evaluado_at: string }>) Object.assign(est.get(r.aviso_id)!, { sosp: r.arriendo_sospechoso, degr: r.radio_degradado, ver: r.motor_version, v20: r.veredicto_20, eval: r.evaluado_at });
    for (const r of (bj.data ?? []) as Array<{ aviso_id: string; baja_at: string }>) { const e = est.get(r.aviso_id)!; if (!e.baja || r.baja_at < e.baja) e.baja = r.baja_at; }
    for (const r of (pb.data ?? []) as Array<{ aviso_id: string; estado: string }>) if (r.estado === "despublicado") est.get(r.aviso_id)!.despub = true;
  }
  const corte = "2026-11-24";
  const cat = new Map<string, number>();
  const sum = (k: string) => cat.set(k, (cat.get(k) ?? 0) + 1);
  for (const id of comprar7) {
    const e = est.get(id)!;
    if (comprar23.has(id)) { sum("1 · sigue Comprar el 23-nov"); continue; }
    if (usados23.has(id)) { sum(`2 · en el universo del 23-nov pero ya no Comprar (${usados23.get(id)!.v})`); continue; }
    if (e.baja && e.baja < corte) { sum("3 · dado de baja entre el 07 y el 23-nov (bajas_avisos)"); continue; }
    if (e.despub) { sum("4 · despublicado según la ficha (publicacion_avisos)"); continue; }
    if (e.sosp) { sum("5 · publicado, fuera del universo limpio: arriendo sospechoso"); continue; }
    if (e.degr) { sum("6 · publicado, fuera del universo limpio: radio degradado"); continue; }
    if (e.ver == null) { sum("7 · sin fila de evaluación (gemelo o sin evaluar)"); continue; }
    if (e.activo === false) { sum("8 · inactivo sin baja registrada antes del 24-nov"); continue; }
    sum("9 · otro");
  }
  console.log(tablaMd(["qué fue de los 6.540 usados Comprar del 07-nov, al 23-nov", "avisos"], [...cat.entries()].sort().map(([k, n]) => [k, fmt(n)])));
  const entraron = [...comprar23].filter((id) => !comprar7.includes(id)).length;
  console.log(`entraron como Comprar el 23-nov sin serlo el 07-nov: ${fmt(entraron)}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
