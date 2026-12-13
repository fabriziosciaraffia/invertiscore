// ─────────────────────────────────────────────────────────────────────────────
// VALOR CON VENTAS REALES · FASE 0 (14-dic-2026) · 03 · el efecto en los veredictos, SIN CAMBIAR NADA. Solo lectura.
// Para cada aviso unido a su edificio (valores-avisos.json de 02-medir.py) recalcula la regla nueva de Comprar dos veces, con la
// misma cadena del cron activo-avisos (cap de la celda en vivo, freno de la comuna, tasa y UF de hoy):
//   · con el radio de hoy (la venta que guardó la noche), y
//   · con el radio reemplazado por el valor de ventas reales (UF/m² × m²).
// Cuenta también la regla de precio bajo del radio (precio < 0,6 × UF/m² × m², con 10 o más comparables), hoy y con ventas.
//   node --env-file=.env.local --import tsx scripts/analisis/valor-ventas/03-efecto.ts <carpeta-cache> [modo]
// modo (segunda vuelta): «paquete» o «limpia» lee valores-avisos-<modo>.json de 02-medir.py y escribe efecto-<modo>*.json.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { arriendoDeFila, calcularActivo } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "../../../src/lib/activo/fila-activo";

const CACHE = process.argv[2];
const SUF = process.argv[3] && process.argv[3] !== "depto" ? `-${process.argv[3]}` : "";
type V = { aviso_id: string; comuna: string; nivel: string; n: number; ventas_m2: number | null; radio_m2: number | null; radio_n: number; m2: number; precio_uf: number };
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const warn = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warn(...a); };

async function main() {
  const vals = (JSON.parse(readFileSync(join(CACHE, `valores-avisos${SUF}.json`), "utf8")) as V[]).filter((v) => v.ventas_m2 != null);
  const sb = createServiceClient();
  const { data: c } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]);
  const m = new Map((c ?? []).map((r: { key: string; value: string }) => [r.key, Number(r.value)]));
  const cfg = { uf: m.get("uf_value")!, tasa: m.get("tasa_hipotecaria")! };
  const { data: fr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  const porId = new Map(vals.map((v) => [v.aviso_id, v]));
  const filas: FilaCompleta[] = [];
  const ids = vals.map((v) => v.aviso_id);
  for (let k = 0; k < ids.length; k += 100) {
    const { data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", ids.slice(k, k + 100)).order("aviso_id").limit(100);
    if (error) throw new Error(error.message);
    filas.push(...((data ?? []) as unknown as FilaCompleta[]));
  }
  const asOf = new Date();
  const res: Array<Record<string, unknown>> = [];
  for (const f of filas) {
    const v = porId.get(f.aviso_id)! as V & { estac?: string };
    const arriendo = arriendoDeFila(f.arriendo);
    const { aviso, candidato } = avisoYCandidato(f);
    if (!arriendo || !(aviso.m2 > 0)) continue;
    const base = { candidato, aviso, arriendoMensual: arriendo, capCelda: capDe(f.comuna, aviso.dormitorios), cfg, frenoPct: freno.get(normalizar(f.comuna)) ?? 0, asOf };
    const hoy = calcularActivo({ ...base, radioUF: await radioDeFila(f, aviso, cfg.uf) });
    const ven = calcularActivo({ ...base, radioUF: v.ventas_m2! * aviso.m2 });
    const bajoHoy = v.radio_n >= 10 && !!v.radio_m2 && v.precio_uf < 0.6 * v.radio_m2 * v.m2;
    const bajoVentas = v.n >= 10 && v.precio_uf < 0.6 * v.ventas_m2! * v.m2;
    res.push({ id: f.aviso_id, comuna: v.comuna, cascada: v.nivel, estac: v.estac ?? null, nivelHoy: hoy?.nivel ?? null, nivelVentas: ven?.nivel ?? null, testigoHoy: hoy?.testigo, testigoVentas: ven?.testigo,
      baseHoy: hoy?.valorMedioUF, baseVentas: ven?.valorMedioUF, bajoHoy, bajoVentas });
  }
  writeFileSync(join(CACHE, `efecto${SUF}.json`), JSON.stringify(res));
  const cuenta = (p: (r: Record<string, unknown>) => boolean) => res.filter(p).length;
  const trans: Record<string, number> = {};
  for (const r of res) { const k = `${r.nivelHoy} → ${r.nivelVentas}`; trans[k] = (trans[k] ?? 0) + 1; }
  const porComuna: Record<string, { n: number; cambian: number }> = {};
  for (const r of res) { const x = (porComuna[r.comuna as string] ??= { n: 0, cambian: 0 }); x.n++; if (r.nivelHoy !== r.nivelVentas) x.cambian++; }
  const out = {
    calculados: res.length, cambianNivel: cuenta((r) => r.nivelHoy !== r.nivelVentas), transiciones: trans, porComuna,
    precioBajo: { hoy: cuenta((r) => r.bajoHoy === true), conVentas: cuenta((r) => r.bajoVentas === true),
      salen: cuenta((r) => r.bajoHoy === true && r.bajoVentas !== true), entran: cuenta((r) => r.bajoHoy !== true && r.bajoVentas === true) },
    cfg: { tasa: cfg.tasa },
  };
  writeFileSync(join(CACHE, `efecto${SUF}-resumen.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
