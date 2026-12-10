// ─────────────────────────────────────────────────────────────────────────────
// TIER BANCO (el recorrido de la página, tanda contra el banco, 10-dic-2026; decisión 6 de Fabrizio del 09-dic: el banco entra al QUICK
// con rojas.json). La capa gratis del banco de preguntas (scripts/eval/banco), cero modelo y cero red:
//   §1 Nada cambia contra rojas.json: una falla nueva pone rojo, y una que ya no sale también (hay que sacarla de la lista: no se afloja).
//   §2 Cero fallas graves en las dos situaciones (decisión 5: con una falla grave no se entrega).
//   §3 Piso de cobertura: las dos situaciones corren, con todos sus casos y al menos una corrida cada uno.
//   §4 La ruta le pasa a la duda las cifras de la comparación abierta (decisión 4): el banco lo mide en su espejo (turno.ts); esto fija
//      que la ruta lo haga igual.
// Verificado en rojo por mutación (acta del 10-dic-2026 en el reporte de la tanda).
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contraRojas, correrBanco, esGrave } from "../banco/correr";
import { CASOS_MAPA_GUION } from "../banco/situaciones/mapa-guion";
import { CASOS_COMPARACION } from "../banco/situaciones/comparacion";

const RAIZ = join(__dirname, "..", "..", "..");
const sinComentarios = (t: string) => t.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

export async function runBanco(): Promise<{ hard: number }> {
  console.log("\n─── TIER BANCO (el banco de preguntas, capa gratis: rojas.json, cero graves y la comparación a la duda · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    const { rs, rojos, rojasAnotadas } = correrBanco();
    // §1
    const { nuevos, arreglados } = contraRojas(rojos, rojasAnotadas);
    for (const x of nuevos) F(`§1 · falla nueva (no está en rojas.json): ${x}`);
    for (const x of arreglados) F(`§1 · ya no falla y sigue en rojas.json (sácala de la lista): ${x}`);
    // §2
    for (const r of rs.filter((x) => x.fallas.some(esGrave))) F(`§2 · ${r.caso.id} «${r.caso.texto}» tiene una falla grave: ${r.fallas.filter(esGrave).map((f) => `${f.cat} (${f.detalle})`).join("; ")}`);
    // §3
    const mapa = rs.filter((r) => r.situacion === "Mapa, a mitad del guion");
    const cmp = rs.filter((r) => r.situacion === "Comparación abierta");
    if (mapa.length !== CASOS_MAPA_GUION.length || !CASOS_MAPA_GUION.length) F(`§3 · corrieron ${mapa.length} de ${CASOS_MAPA_GUION.length} casos del mapa`);
    if (cmp.length !== CASOS_COMPARACION.length || !CASOS_COMPARACION.length) F(`§3 · corrieron ${cmp.length} de ${CASOS_COMPARACION.length} casos de la comparación`);
    for (const r of rs) if (!r.corridas.length) F(`§3 · ${r.caso.id} no corrió en ninguna parte`);
    // §4
    const ruta = sinComentarios(readFileSync(join(RAIZ, "src/app/api/asesoria/conversar/route.ts"), "utf8"));
    const i = ruta.indexOf("variable: variableDuda({ e: r.estado");
    const llamada = i < 0 ? "" : ruta.slice(i, ruta.indexOf("})", i) + 2);
    if (!/\bcomparacion\b/.test(llamada)) F("§4 · la ruta no le pasa la comparación a variableDuda");
    if (!/comparacion = lineasComparacion\(rc\.cols/.test(ruta)) F("§4 · la ruta no arma la comparación de la duda con lineasComparacion y las cifras del servidor");
    const pd = sinComentarios(readFileSync(join(RAIZ, "src/lib/franco-conversa/base/prompt-duda.ts"), "utf8"));
    if (!/if \(p\.comparacion\) sabe\.push\(/.test(pd)) F("§4 · variableDuda no pone la comparación en lo que sabe Franco");
    console.log(`  mapa: ${mapa.filter((r) => r.pasa).length}/${mapa.length} · comparación: ${cmp.filter((r) => r.pasa).length}/${cmp.length} · rojos conocidos: ${Object.keys(rojasAnotadas).length}`);
  } catch (e) {
    F(`el banco no corrió: ${e instanceof Error ? e.message : String(e)}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ✗ ROJO — ${fallas.length} falla(s)` : "  ✓ BANCO verde");
  return { hard: fallas.length };
}
