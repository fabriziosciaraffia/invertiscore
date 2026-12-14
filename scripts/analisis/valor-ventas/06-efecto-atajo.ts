// ─────────────────────────────────────────────────────────────────────────────
// VALOR CON VENTAS REALES · TERCERA VUELTA (14-dic-2026) · 06 · el efecto del atajo por comuna en TODOS los usados evaluados,
// SIN CAMBIAR NADA. Solo lectura. Para cada usado recalcula la regla nueva de Comprar dos veces, con la misma cadena del cron
// activo-avisos (cap de la celda en vivo, freno de la comuna, tasa y UF de hoy):
//   · con el radio de hoy (la venta que guardó la noche), y
//   · con el radio dividido por la brecha publicado/cerrado de su comuna y tipología (factores-atajo.json de 05-atajo.py).
// Cuenta también la regla de precio bajo del radio (precio < 0,6 × UF/m² × m², con 10 o más comparables), hoy y corregida.
// Se corre en partes para ir en paralelo:
//   node --env-file=.env.local --import tsx scripts/analisis/valor-ventas/06-efecto-atajo.ts <carpeta-cache> <parte> <de>
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { arriendoDeFila, calcularActivo } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "../../../src/lib/activo/fila-activo";

const [CACHE, PARTE, DE] = [process.argv[2], Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 1)];
type Factor = { f: number; bandas: Record<string, number> };
const FACT = JSON.parse(readFileSync(join(CACHE, "factores-atajo.json"), "utf8")) as Record<string, Factor>;
const banda = (m2: number) => (m2 < 40 ? "<40" : m2 < 55 ? "40-55" : m2 < 75 ? "55-75" : m2 < 100 ? "75-100" : "100+");
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const warn = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warn(...a); };

async function main() {
  const sb = createServiceClient();
  const { data: c } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]);
  const m = new Map((c ?? []).map((r: { key: string; value: string }) => [r.key, Number(r.value)]));
  const cfg = { uf: m.get("uf_value")!, tasa: m.get("tasa_hipotecaria")! };
  const { data: fr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  // Los ids de los usados evaluados, por llave (PostgREST corta en 1.000).
  const ids: string[] = [];
  for (let ultimo = ""; ; ) {
    let q = sb.from("avisos_evaluados").select("aviso_id").eq("condicion", "usado").order("aviso_id").limit(1000);
    if (ultimo) q = q.gt("aviso_id", ultimo);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    ids.push(...(data ?? []).map((r: { aviso_id: string }) => r.aviso_id));
    if (!data || data.length < 1000) break;
    ultimo = data[data.length - 1].aviso_id;
  }
  const mios = ids.filter((_, i) => i % DE === PARTE);
  const asOf = new Date();
  const res: Array<Record<string, unknown>> = [];
  for (let k = 0; k < mios.length; k += 100) {
    const { data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", mios.slice(k, k + 100)).order("aviso_id").limit(100);
    if (error) throw new Error(error.message);
    for (const f of (data ?? []) as unknown as FilaCompleta[]) {
      const arriendo = arriendoDeFila(f.arriendo);
      const { aviso, candidato } = avisoYCandidato(f);
      if (!arriendo || !(aviso.m2 > 0)) { res.push({ id: f.aviso_id, comuna: f.comuna, sinCalculo: true }); continue; }
      const fc = FACT[f.comuna];
      const factor = fc ? (fc.bandas[banda(aviso.m2)] ?? fc.f) : null;
      const base = { candidato, aviso, arriendoMensual: arriendo, capCelda: capDe(f.comuna, aviso.dormitorios), cfg, frenoPct: freno.get(normalizar(f.comuna)) ?? 0, asOf };
      const radio = await radioDeFila(f, aviso, cfg.uf);
      const hoy = calcularActivo({ ...base, radioUF: radio });
      const cor = factor && radio ? calcularActivo({ ...base, radioUF: radio / factor }) : hoy;
      const v = f.venta as { fuente?: string; precioM2UF?: number; n?: number } | null;
      const n = Number(v?.n ?? 0), pm2 = v?.fuente === "radio" ? Number(v?.precioM2UF ?? 0) : 0, precio = Number(f.precio_uf);
      const bajoHoy = n >= 10 && pm2 > 0 && precio < 0.6 * pm2 * aviso.m2;
      const bajoCor = n >= 10 && pm2 > 0 && !!factor && precio < 0.6 * (pm2 / factor) * aviso.m2;
      res.push({ id: f.aviso_id, comuna: f.comuna, banda: banda(aviso.m2), factor, conRadio: !!radio, nivelHoy: hoy?.nivel ?? null, nivelCor: cor?.nivel ?? null,
        testigoHoy: hoy?.testigo ?? null, testigoCor: cor?.testigo ?? null, bajoHoy, bajoCor: factor ? bajoCor : bajoHoy });
    }
  }
  writeFileSync(join(CACHE, `efecto-atajo-${PARTE}de${DE}.json`), JSON.stringify(res));
  console.log(`parte ${PARTE}/${DE}: ${mios.length} ids, ${res.length} filas`);
}
main().catch((e) => { console.error(e); process.exit(1); });
