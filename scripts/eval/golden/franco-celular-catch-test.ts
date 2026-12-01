// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-CELULAR (01-dic-2026, encargo «Franco en celular: hilo, bandeja del paso y preguntas de a una», con la Parte A del
// financiamiento sobre 80 %). Lámina: lamina-chat-celular-01dic. Cada sección se escribió EN ROJO antes de su código.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import * as Estandar from "../../../src/lib/avisos/estandar-deptos";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8") : "");

export async function runFrancoCelular(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-CELULAR (la bandeja del paso, Tus números de a una, las dos rentas y el financiamiento por depto · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // ── 1 · LA NOCHE CON PIE 15 % Y 10 % (Parte A) ──
    // Las columnas veredicto_15 / veredicto_10 (pie 15 % y 10 % a 30 años) — NO las _20_15 de los plazos cortos (pie 20 % a 15 años).
    const E = Estandar as unknown as Record<string, unknown>;
    const pies = E.PIES_MENORES as readonly number[] | undefined;
    if (!pies || pies.join(",") !== "15,10") F("1 · no están los pies menores 15 y 10");
    if (typeof E.evaluarPiesMenores !== "function") F("1 · no existe evaluarPiesMenores");
    const vacio = E.PIES_MENORES_VACIO as Record<string, unknown> | undefined;
    if (!vacio || Object.keys(vacio).sort().join(",") !== "flujo_10,flujo_15,score_10,score_15,veredicto_10,veredicto_15") F("1 · las columnas de los pies menores no son veredicto/score/flujo _15 y _10");
    const est = leer("src/lib/avisos/estandar-deptos.ts");
    if (!/sondaDeCandidato\(c, \{ piePct: pie, plazoAnios: PLAZO_POR_DEFECTO \}/.test(est)) F("1 · los pies menores no se evalúan a 30 años con la misma sonda");
    const fila = leer("src/lib/avisos/fila-evaluada.ts");
    if (!/evaluarPiesMenores\(candidato, cfg\)/.test(fila)) F("1 · el cron de la noche no escribe los pies menores");
    const relleno = leer("scripts/rellenar-pies-menores.ts");
    if (!relleno || !/--seco/.test(relleno) || !/\.eq\("evaluado_at", f\.evaluado_at\)/.test(relleno) || !/HORAS_DEL_CRON/.test(relleno)) F("1 · falta el relleno por tandas (seco, sin pisar lo que el cron reevaluó y fuera de la hora del cron)");
    if (/veredicto_20_15|score_20_15/.test(relleno)) F("1 · el relleno de los pies menores toca las columnas de los plazos cortos");
  } catch (e) {
    F(`excepción: ${(e as Error).message}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (!fallas.length) console.log("  ✓ FRANCO-CELULAR verde");
  return { hard: fallas.length };
}

if (require.main === module) void runFrancoCelular().then((r) => process.exit(r.hard ? 1 : 0));
