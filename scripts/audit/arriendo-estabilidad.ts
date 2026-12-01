// ============================================================================
// AUDITORÍA MANUAL · ¿CUÁNTO SE MUEVE EL ARRIENDO ESTIMADO DE UNA NOCHE A OTRA? (01-dic-2026) — solo lectura
// ============================================================================
//   Pregunta de Fabrizio (01-dic-2026, a raíz del 694ba67c): con pocos comparables, ¿el arriendo estimado salta solo porque
//   entra o sale un aviso? Reconstruye los arriendos activos de DOS noches seguidas con lo que guarda scraped_properties:
//     · «hoy»  — los activos;
//     · «ayer» — los creados antes del corte, activos hoy o vistos por última vez en las 24 horas anteriores al corte
//                (salieron del listado después de esa pasada).
//   Para cada aviso evaluado y activo calcula el arriendo de las dos noches con la MISMA función (la regla de hoy: banda
//   estricta y, sin radio, la referencia comunal llevada al tamaño) y también con la regla anterior (todos los tamaños),
//   y cuenta cuántos cambian en más de 30 %, por cantidad de comparables. Es la emulación de la auditoría del mapa
//   (arriendo-banda-mapa.ts): radio con factor de cierre 1, sin el resto de la cadena del informe.
//
//   No escribe en la base. Corre con:
//     node --env-file=.env.local --import tsx scripts/audit/arriendo-estabilidad.ts [corte ISO, por defecto hoy 00:00 UTC]
// ============================================================================
import { createClient } from "@supabase/supabase-js";
import { elasticidadArriendo, median, resumirComparablesRadio, type FilaRadio } from "@/lib/services/comparables-radio";
import { entraComoComparable } from "@/lib/arriendo-tipo";
import { arriendoComunalDelDepto, medianaArriendoUFm2Mes, resolverReferenciaArriendo } from "@/lib/referencia-arriendo";

type Fila = FilaRadio & { id: string; comuna: string; lat: number; lng: number; dormitorios: number | null };
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
async function paginar<T>(f: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let o = 0; ; o += 1000) { const { data, error } = await f(o, o + 999); if (error) throw new Error(error.message); out.push(...(data ?? [])); if ((data ?? []).length < 1000) return out; }
}
const RADIOS = [500, 750, 1000, 1500, 2000], G = 0.02;
const dist = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r; const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(h)); };

type Crudo = { id: string; precio: number; moneda: string | null; superficie_m2: number | null; dormitorios: number | null; lat: number | null; lng: number | null; comuna: string | null; url: string | null; titulo: string | null; is_active: boolean; created_at: string; scraped_at: string | null };

function universo(filas: Crudo[], uf: number) {
  const todos = filas.filter((c) => c.comuna && entraComoComparable(c, false) && Number(c.precio) > 0).map((c) => ({ id: c.id, precio: c.moneda === "UF" ? Number(c.precio) * uf : Number(c.precio), superficie_m2: c.superficie_m2 == null ? null : Number(c.superficie_m2), dormitorios: c.dormitorios, lat: Number(c.lat), lng: Number(c.lng), comuna: c.comuna!, gastos_comunes: null }));
  const arr: Fila[] = todos.filter((f) => Number.isFinite(f.lat) && f.lat !== 0);
  const grilla = new Map<string, Fila[]>();
  for (const f of arr) { const k = `${Math.floor(f.lat / G)}|${Math.floor(f.lng / G)}`; if (!grilla.has(k)) grilla.set(k, []); grilla.get(k)!.push(f); }
  const cerca = (la: number, lo: number) => { const out: Fila[] = []; const i = Math.floor(la / G), j = Math.floor(lo / G); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (const f of grilla.get(`${i + x}|${j + y}`) ?? []) { const d = dist(la, lo, f.lat, f.lng); if (d <= 2000) out.push({ ...f, distance_meters: d }); } return out.sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0)); };
  const porComuna = new Map<string, Fila[]>();
  for (const f of todos as Fila[]) { const s = Number(f.superficie_m2), d = Number(f.dormitorios); if (!(s > 0 && s <= 300 && d >= 1 && d <= 4)) continue; if (!porComuna.has(f.comuna)) porComuna.set(f.comuna, []); porComuna.get(f.comuna)!.push(f); }
  const radio = (vec: Fila[], sup: number, dorms: number | null, estricta: boolean) => {
    let best: { monto: number; n: number } | null = null;
    for (const r of RADIOS) {
      const enR = vec.filter((f) => (f.distance_meters ?? 0) <= r);
      let res = resumirComparablesRadio(dorms ? enR.filter((f) => f.dormitorios === dorms) : enR, sup, { modo: "conDorms", factorCierre: 1, dormitorios: dorms, bandaEstricta: estricta });
      if (!res && dorms) res = resumirComparablesRadio(enR, sup, { modo: "sinDorms", factorCierre: 1, bandaEstricta: estricta });
      if (!res) continue;
      if (!best || res.sampleSize > best.n) best = { monto: res.arriendo, n: res.sampleSize };
      if (res.sampleSize >= 20) break;
    }
    return best;
  };
  const comunal = (comuna: string, sup: number, dorms: number) => {
    const entran = porComuna.get(comuna) ?? []; if (!entran.length) return null;
    const propias = entran.filter((r) => Number(r.dormitorios) === dorms);
    const ref = resolverReferenciaArriendo({ dorms, tipologia: { n: propias.length, medianaCLP: propias.length ? median(propias.map((r) => r.precio)) : 0 }, comunal: { n: entran.length, ufM2Mes: medianaArriendoUFm2Mes(entran, uf) }, superficieRefM2: sup, ufCLP: uf });
    const mm = arriendoComunalDelDepto(ref, sup, propias.map((r) => Number(r.superficie_m2)), elasticidadArriendo(dorms));
    return mm ? { monto: Math.round(mm / 1000) * 1000, fuente: ref.fuente === "comunalPorM2" ? "comuna-m2" : "comuna" } : null;
  };
  /** El arriendo del depto: el radio (estricto o no) y, sin radio, la referencia comunal. */
  return (p: { comuna: string; lat: number; lng: number; sup: number; dorms: number | null }, estricta: boolean) => {
    const vec = cerca(p.lat, p.lng).filter((f) => f.comuna === p.comuna);
    const r = radio(vec, p.sup, p.dorms, estricta);
    if (r) return { monto: r.monto, n: r.n, fuente: "radio" };
    const c = comunal(p.comuna, p.sup, p.dorms ?? 2);
    return c ? { monto: c.monto, n: 0, fuente: c.fuente } : null;
  };
}

(async () => {
  const corte = new Date(process.argv[2] ?? new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").toISOString());
  const desde = new Date(corte.getTime() - 86400000);
  const { data: cfgRows } = await sb.from("config").select("key, value").in("key", ["uf_value"]);
  const uf = Number((cfgRows ?? [])[0]?.value);
  const sel = "id, precio, moneda, superficie_m2, dormitorios, lat, lng, comuna, url, titulo, is_active, created_at, scraped_at";
  const activos = await paginar<Crudo>((a, b) => sb.from("scraped_properties").select(sel).eq("type", "arriendo").eq("is_active", true).order("id", { ascending: true }).range(a, b));
  const salieron = await paginar<Crudo>((a, b) => sb.from("scraped_properties").select(sel).eq("type", "arriendo").eq("is_active", false).gte("scraped_at", desde.toISOString()).order("id", { ascending: true }).range(a, b));
  const ayerFilas = [...activos.filter((c) => new Date(c.created_at) < corte), ...salieron.filter((c) => new Date(c.created_at) < corte)];
  console.log(`corte ${corte.toISOString()} · activos hoy ${activos.length} · ayer ${ayerFilas.length} (salieron después de la pasada: ${salieron.length}, nuevos desde el corte: ${activos.filter((c) => new Date(c.created_at) >= corte).length})`);
  const hoy = universo(activos, uf), ayer = universo(ayerFilas, uf);

  const evs = await paginar<{ aviso_id: string }>((a, b) => sb.from("avisos_evaluados").select("aviso_id").order("aviso_id", { ascending: true }).range(a, b));
  type P = { id: string; comuna: string; lat: number; lng: number; superficie_m2: number; dormitorios: number | null; is_active: boolean };
  const props: P[] = [];
  for (let i = 0; i < evs.length; i += 200) {
    const { data, error } = await sb.from("scraped_properties").select("id, comuna, lat, lng, superficie_m2, dormitorios, is_active").in("id", evs.slice(i, i + 200).map((e) => e.aviso_id)).order("id", { ascending: true }).limit(1000);
    if (error) throw new Error(error.message);
    for (const p of (data ?? []) as P[]) if (p.is_active && Number(p.superficie_m2) > 0 && Number(p.lat)) props.push({ ...p, lat: Number(p.lat), lng: Number(p.lng), superficie_m2: Number(p.superficie_m2) });
  }

  const tramoN = (n: number) => (n === 0 ? "sin radio (comunal)" : n < 8 ? "radio n 5-7" : n < 20 ? "radio n 8-19" : "radio n 20+");
  for (const estricta of [true, false]) {
    const t: Record<string, { total: number; mas30: number }> = {};
    let total = 0, mas30 = 0, cambiaFuente = 0;
    const ejemplos: Array<Record<string, unknown>> = [];
    for (const p of props) {
      const d = p.dormitorios && p.dormitorios > 0 ? p.dormitorios : null;
      const q = { comuna: p.comuna, lat: p.lat, lng: p.lng, sup: p.superficie_m2, dorms: d };
      const a = ayer(q, estricta), b = hoy(q, estricta);
      if (!a || !b) continue;
      total++;
      const k = tramoN(a.n);
      t[k] ??= { total: 0, mas30: 0 };
      t[k].total++;
      if (a.fuente !== b.fuente) cambiaFuente++;
      if (Math.abs(b.monto / a.monto - 1) > 0.3) { mas30++; t[k].mas30++; if (ejemplos.length < 8) ejemplos.push({ id: p.id.slice(0, 8), comuna: p.comuna, d, m2: Math.round(p.superficie_m2), ayer: a, hoy: b }); }
    }
    console.log(`\n[${estricta ? "regla de hoy · banda estricta" : "regla anterior · todos los tamaños"}] avisos ${total} · cambian más de 30 %: ${mas30} (${(100 * mas30 / Math.max(total, 1)).toFixed(2)} %) · cambian de fuente: ${cambiaFuente}`);
    for (const [k, v] of Object.entries(t).sort()) console.log(`   ${k.padEnd(22)} ${String(v.total).padStart(6)} · más de 30 %: ${v.mas30} (${(100 * v.mas30 / Math.max(v.total, 1)).toFixed(2)} %)`);
    for (const e of ejemplos) console.log("   ej " + JSON.stringify(e));
  }
})();
