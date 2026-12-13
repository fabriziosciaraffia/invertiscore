// ─────────────────────────────────────────────────────────────────────────────
// TANDA 1 DE LA REGLA DE COMPRAR (13-dic-2026): el cron activo-avisos con lo que faltaba guardar. SOLO LECTURA.
//   1 · llama a la ruta del cron con `?dry=1` (calcula 5 avisos y no escribe: ni avisos_evaluados, ni activo_caps_celda, ni
//       guardar_nivel_noche, ni el latido) y muestra las columnas nuevas de la muestra y las celdas del cap que guardaría;
//   2 · mide cuánto se alarga la corrida: sobre una muestra de la cola completa (todos los avisos de venta activos con evaluación),
//       el tiempo por aviso de lo de hoy (calcularActivo) contra lo de la tanda 1 (calcularActivo + la TIR de la plata propia), con la
//       misma concurrencia del cron, y lo lleva a los ~21.000 avisos de la primera noche (la cola por tasa los mete a todos).
// Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/07-cron-tanda1.ts [n=240]
// ─────────────────────────────────────────────────────────────────────────────
import { createClient } from "@supabase/supabase-js";
import { GET } from "../../../src/app/api/cron/activo-avisos/route";
import { arriendoDeFila, calcularActivo, tirPlataPropia, type Insumos } from "../../../src/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "../../../src/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "../../../src/lib/activo/fila-activo";

const N = Number(process.argv[2] ?? 240);
const CONCURRENCIA = 12;
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

async function main() {
  // 1 · la ruta en dry
  const t0 = Date.now();
  const res = await GET(new Request("http://local/api/cron/activo-avisos?dry=1", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }));
  const cuerpo = await res.json();
  console.log("── DRY de la ruta (", Date.now() - t0, "ms ) ──");
  console.log(JSON.stringify(cuerpo, null, 1).slice(0, 6000));

  // 2 · el tiempo por aviso, hoy contra la tanda 1
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: conf } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]);
  const m = new Map((conf ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const cfg = { uf: m.get("uf_value")!, tasa: m.get("tasa_hipotecaria")! };
  const { data: fr } = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const freno = new Map((fr ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));
  const capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  // Muestra al azar estable de los avisos de venta activos con evaluación (usados y nuevos, como la cola).
  const ids: string[] = [];
  for (let off = 0; ; off += 1000) {
    const { data } = await sb.from("avisos_evaluados").select("aviso_id, scraped_properties!inner(id)").eq("scraped_properties.type", "venta")
      .eq("scraped_properties.is_active", true).order("aviso_id").range(off, off + 999);
    ids.push(...(data ?? []).map((r: { aviso_id: string }) => r.aviso_id));
    if (!data || data.length < 1000) break;
  }
  let semilla = 20261213;
  const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const muestra = ids.map((id) => [azar(), id] as const).sort((a, b) => a[0] - b[0]).slice(0, N).map((x) => x[1]);
  const filas: FilaCompleta[] = [];
  for (let k = 0; k < muestra.length; k += 100) {
    const { data } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", muestra.slice(k, k + 100))
      .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).limit(100);
    filas.push(...((data ?? []) as unknown as FilaCompleta[]));
  }
  const ahora = new Date();
  const insumos: (Insumos | null)[] = [];
  for (const f of filas) {
    const arriendo = arriendoDeFila(f.arriendo);
    const { aviso, candidato } = avisoYCandidato(f);
    insumos.push(!arriendo || !(aviso.m2 > 0) ? null : { candidato, aviso, arriendoMensual: arriendo, capCelda: capDe(f.comuna, aviso.dormitorios),
      radioUF: await radioDeFila(f, aviso, cfg.uf), cfg, frenoPct: freno.get(normalizar(f.comuna)) ?? 0, asOf: ahora });
  }
  // El cálculo es síncrono (CPU): la concurrencia del cron solapa las lecturas, no el cálculo. Se mide el cálculo en serie.
  const medir = (conPlata: boolean) => {
    const ms: number[] = [];
    const t = Date.now();
    for (const x of insumos) {
      const a = Date.now();
      if (x) { const r = calcularActivo(x); if (r && conPlata) tirPlataPropia(x, r.valorMedioUF); }
      ms.push(Date.now() - a);
    }
    return { total: Date.now() - t, ms: ms.sort((p, q) => p - q) };
  };
  medir(false); // calentamiento
  const hoy = medir(false), tanda = medir(true);
  const p = (xs: number[], q: number) => xs[Math.min(xs.length - 1, Math.floor(xs.length * q))];
  const porAviso = (r: { total: number }) => r.total / insumos.length;
  console.log("── TIEMPO (cálculo en serie, esta máquina) ──");
  console.log(JSON.stringify({
    n: insumos.length, sinCalculo: insumos.filter((x) => !x).length, cfg, concurrencia: CONCURRENCIA,
    hoy: { msPorAviso: +porAviso(hoy).toFixed(1), p50: p(hoy.ms, 0.5), p90: p(hoy.ms, 0.9), max: hoy.ms.at(-1) },
    tanda1: { msPorAviso: +porAviso(tanda).toFixed(1), p50: p(tanda.ms, 0.5), p90: p(tanda.ms, 0.9), max: tanda.ms.at(-1) },
    alargaPct: +((porAviso(tanda) / porAviso(hoy) - 1) * 100).toFixed(1),
    avisosCola: ids.length,
    minutosCPUColaCompleta: { hoy: +(porAviso(hoy) * ids.length / 60000).toFixed(1), tanda1: +(porAviso(tanda) * ids.length / 60000).toFixed(1) },
  }, null, 1));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
