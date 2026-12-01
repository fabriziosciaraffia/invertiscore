// ============================================================================
// AUDITORÍA MANUAL · ARRIENDO-BANDA EN EL MAPA (30-nov / 01-dic-2026) — solo lectura
// ============================================================================
//   Con las funciones de PRODUCCIÓN de la rama (banda estricta, referencia comunal al tamaño, cascada de la marca)
//   recalcula en memoria cada aviso evaluado y activo y cuenta los Comprar visibles (pie 20 %, 30 años) antes y después,
//   en tres escenarios de la marca:
//     · «siempre»  — el arriendo que sale del estimado comunal por m² (fuente comuna-m2) se marca siempre;
//     · «cascada»  — ese arriendo pasa por la cascada como cualquier otro (zona-marca.ts);
//     · «corte140» — la regla VIGENTE desde el 01-dic-2026 (arriendoSospechoso con su fuente): bajo 140 m² por la
//                    cascada, desde 140 m² marcado siempre.
//   Para cada escenario: los que salen por la marca, por paso de la cascada; de los que salen solo por la fuente
//   comuna-m2, cuántos seguirían marcados por la cascada; una muestra al azar de 15 con semilla fija (la misma del
//   reporte del 30-nov-2026); y los Comprar con UF/m² bajo la mitad de la mediana de su comuna y tipología.
//   El backtest de la referencia comunal está en scripts/eval/golden/arriendo-banda-sonda.ts.
//
//   No escribe en la base. Corre con:
//     node --env-file=.env.local --import tsx scripts/audit/arriendo-banda-mapa.ts <salida.json>
// ============================================================================
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { elasticidadArriendo, filterOutliers, median, referenciaZonaPorTamano, resumirComparablesRadio, type FilaRadio } from "@/lib/services/comparables-radio";
import { entraComoComparable } from "@/lib/arriendo-tipo";
import { arriendoComunalDelDepto, medianaArriendoUFm2Mes, resolverReferenciaArriendo } from "@/lib/referencia-arriendo";
import { zonaDeLaMarca, MIN_ZONA_MARCA } from "@/lib/avisos/zona-marca";
import { arriendoSospechoso, SUPERFICIE_MARCA_COMUNAL_M2, type AvisoParaEvaluar } from "@/lib/avisos/evaluar-aviso";
import { candidatoDeEvaluacion, sondaDeCandidato } from "@/lib/avisos/estandar-deptos";

type Fila = FilaRadio & { id: string; comuna: string; lat: number; lng: number; dormitorios: number | null };
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
async function paginar<T>(f: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let o = 0; ; o += 1000) { const { data, error } = await f(o, o + 999); if (error) throw new Error(error.message); out.push(...(data ?? [])); if ((data ?? []).length < 1000) return out; }
}
const RADIOS = [500, 750, 1000, 1500, 2000], G = 0.02;
const dist = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r; const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(h)); };
type Escenario = "siempre" | "cascada" | "corte140";
const ESCENARIOS: Escenario[] = ["siempre", "cascada", "corte140"];

(async () => {
  const { data: cfgRows } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]);
  const m = new Map((cfgRows ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const cfg = { uf: m.get("uf_value")!, tasa: m.get("tasa_hipotecaria")! };
  const crudos = await paginar<{ id: string; precio: number; moneda: string | null; superficie_m2: number | null; dormitorios: number | null; lat: number | null; lng: number | null; comuna: string | null; url: string | null; titulo: string | null }>((a, b) =>
    sb.from("scraped_properties").select("id, precio, moneda, superficie_m2, dormitorios, lat, lng, comuna, url, titulo").eq("type", "arriendo").eq("is_active", true).order("id", { ascending: true }).range(a, b));
  const todos = crudos.filter((c) => c.comuna && entraComoComparable(c, false) && Number(c.precio) > 0).map((c) => ({ id: c.id, precio: c.moneda === "UF" ? Number(c.precio) * cfg.uf : Number(c.precio), superficie_m2: c.superficie_m2 == null ? null : Number(c.superficie_m2), dormitorios: c.dormitorios, lat: Number(c.lat), lng: Number(c.lng), comuna: c.comuna!, gastos_comunes: null }));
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
    const ref = resolverReferenciaArriendo({ dorms, tipologia: { n: propias.length, medianaCLP: propias.length ? median(propias.map((r) => r.precio)) : 0 }, comunal: { n: entran.length, ufM2Mes: medianaArriendoUFm2Mes(entran, cfg.uf) }, superficieRefM2: sup, ufCLP: cfg.uf });
    const mm = arriendoComunalDelDepto(ref, sup, propias.map((r) => Number(r.superficie_m2)), elasticidadArriendo(dorms));
    return mm ? { monto: Math.round(mm / 1000) * 1000, fuente: ref.fuente === "comunalPorM2" ? "comuna-m2" : "comuna" } : null;
  };

  type Ev = { aviso_id: string; condicion: string; precio_uf: number; antiguedad_anios: number | null; antiguedad_origen: string | null; arriendo: { monto: number; fuente: string; n: number; radio: number | null } | null; venta: unknown; gastos_comunes: number | null; mediana_comuna: unknown; arriendo_zona_m2: number | null; arriendo_sospechoso: boolean | null; veredicto_20: string | null };
  const evs = await paginar<Ev>((a, b) => sb.from("avisos_evaluados").select("aviso_id, condicion, precio_uf, antiguedad_anios, antiguedad_origen, arriendo, venta, gastos_comunes, mediana_comuna, arriendo_zona_m2, arriendo_sospechoso, veredicto_20").order("aviso_id", { ascending: true }).range(a, b));
  type P = { comuna: string; lat: number; lng: number; superficie_m2: number; dormitorios: number | null; banos: number | null; direccion: string | null; is_active: boolean };
  const props = new Map<string, P>();
  for (let i = 0; i < evs.length; i += 200) {
    const { data, error } = await sb.from("scraped_properties").select("id, comuna, lat, lng, superficie_m2, dormitorios, banos, direccion, is_active").in("id", evs.slice(i, i + 200).map((e) => e.aviso_id)).order("id", { ascending: true }).limit(1000);
    if (error) throw new Error(error.message);
    for (const p of (data ?? []) as Array<P & { id: string }>) props.set(p.id, { ...p, lat: Number(p.lat), lng: Number(p.lng), superficie_m2: Number(p.superficie_m2) });
  }
  // Mediana UF/m² por comuna × dormitorios × condición de los evaluados activos (para los precios muy bajos).
  const ufm2 = new Map<string, number[]>();
  for (const e of evs) { const p = props.get(e.aviso_id); if (!p?.is_active || !(p.superficie_m2 > 0)) continue; const k = `${p.comuna}|${p.dormitorios}|${e.condicion}`; if (!ufm2.has(k)) ufm2.set(k, []); ufm2.get(k)!.push(Number(e.precio_uf) / p.superficie_m2); }
  const medUfm2 = new Map([...ufm2].map(([k, xs]) => [k, xs.length >= 5 ? median(xs) : NaN]));

  type R = { salen: Array<Record<string, unknown>>; porPaso: Record<string, number>; despues: number; porVeredicto: number; porMarca: number; entran: number; baratos: Array<Record<string, unknown>> };
  const res: Record<Escenario, R> = { siempre: { salen: [], porPaso: {}, despues: 0, porVeredicto: 0, porMarca: 0, entran: 0, baratos: [] }, cascada: { salen: [], porPaso: {}, despues: 0, porVeredicto: 0, porMarca: 0, entran: 0, baratos: [] }, corte140: { salen: [], porPaso: {}, despues: 0, porVeredicto: 0, porMarca: 0, entran: 0, baratos: [] } };
  const pasosTodos: Record<string, number> = {};
  let antes = 0, baratosAntes = 0, soloFuente = 0, soloFuenteSiguen = 0;
  const marcadosPorFuente: Array<Record<string, unknown>> = [];
  const fuenteSiguenVigente = { chicos: 0, grandes: 0 }, fuenteVuelven = { chicos: 0, grandes: 0 };
  for (const e of evs) {
    const p = props.get(e.aviso_id);
    if (!p || !p.is_active || !e.arriendo || !(p.superficie_m2 > 0)) continue;
    const sup = p.superficie_m2, dorms = p.dormitorios && p.dormitorios > 0 ? p.dormitorios : null;
    const vec = cerca(p.lat, p.lng).filter((f) => f.comuna === p.comuna);
    // El arriendo de ahora: solo cambia el de radio (los de comuna y segmento quedan; los nuevos usan su propio camino).
    let monto = e.arriendo.monto, fuente = e.arriendo.fuente;
    if (e.arriendo.fuente === "radio") {
      const h = radio(vec, sup, dorms, false), a = radio(vec, sup, dorms, true);
      if (h) {
        if (a) monto = Math.round((e.arriendo.monto * a.monto / h.monto) / 1000) * 1000;
        else { const c = comunal(p.comuna, sup, dorms ?? 2); if (c) { monto = Math.round((e.arriendo.monto * c.monto / h.monto) / 1000) * 1000; fuente = c.fuente; } }
      }
    }
    // La zona de hoy (tipología, 2 km, comuna y respaldo sin comuna) y la cascada.
    const e2 = elasticidadArriendo(dorms);
    const porTam = (fs: Fila[]) => referenciaZonaPorTamano(filterOutliers(fs).filter((f) => Number(f.superficie_m2) > 0), sup, MIN_ZONA_MARCA, e2);
    const tip = (fs: Fila[]) => (dorms ? fs.filter((f) => f.dormitorios === dorms) : fs);
    const zona0 = porTam(tip(vec)) ?? porTam(tip(cerca(p.lat, p.lng)));
    const c = comunal(p.comuna, sup, dorms ?? 2);
    const z = await zonaDeLaMarca(zona0, sup, dorms, { zonaTodas: async () => vec, comuna: async () => ({ filas: porComuna.get(p.comuna) ?? [], fallo: false }), comunal: async () => c });
    pasosTodos[z.paso] = (pasosTodos[z.paso] ?? 0) + 1;
    // La cascada sola (sin la fuente) y la fuente comuna-m2 que marca siempre.
    const cascada = arriendoSospechoso(monto, sup, z.m2, null, z.paso);
    // «corte140» es la regla vigente desde el 01-dic-2026: la misma función que la evaluación de la noche.
    const vigente = arriendoSospechoso(monto, sup, z.m2, fuente, z.paso);
    const marca: Record<Escenario, boolean> = { siempre: fuente === "comuna-m2" || cascada, cascada, corte140: vigente };
    const a: AvisoParaEvaluar = { id: e.aviso_id, comuna: p.comuna, lat: p.lat, lng: p.lng, precioUF: Number(e.precio_uf), m2: sup, dormitorios: p.dormitorios as number, banos: p.banos as number, condicion: e.condicion === "nuevo" ? "nuevo" : "usado", direccion: p.direccion, fechaEntrega: null, antiguedadAnios: e.antiguedad_origen === "ficha" ? e.antiguedad_anios : null };
    const s = monto === e.arriendo.monto ? null : sondaDeCandidato(candidatoDeEvaluacion(a, { ...e, arriendo: { ...e.arriendo, monto } } as never), { piePct: 20, plazoAnios: 30 }, cfg);
    const v = s ? s.veredicto : e.veredicto_20;
    const visAntes = e.veredicto_20 === "COMPRAR" && e.arriendo_sospechoso !== true;
    if (visAntes) antes++;
    const med = medUfm2.get(`${p.comuna}|${p.dormitorios}|${e.condicion}`);
    const barato = med && Number(e.precio_uf) / sup < 0.5 * med;
    if (visAntes && barato) baratosAntes++;
    const datos = { id: e.aviso_id, comuna: p.comuna, tipologia: `${p.dormitorios}D${p.banos ?? "?"}B`, m2: Math.round(sup), precioUF: Math.round(Number(e.precio_uf)), ufm2: Math.round(Number(e.precio_uf) / sup * 10) / 10, arriendoHoy: e.arriendo.monto, arriendo: monto, fuente, arriendoM2: Math.round(monto / sup), ref: z.m2, paso: z.paso, ratio: z.m2 ? Math.round(monto / sup / z.m2 * 100) / 100 : null, zonaHoy: e.arriendo_zona_m2, marcaCascada: cascada, marcaVigente: vigente };
    if (visAntes && v === "COMPRAR" && fuente === "comuna-m2") { soloFuente += cascada ? 0 : 1; marcadosPorFuente.push(datos); if (cascada) soloFuenteSiguen++; if (vigente) fuenteSiguenVigente[sup >= SUPERFICIE_MARCA_COMUNAL_M2 ? "grandes" : "chicos"]++; else fuenteVuelven[sup >= SUPERFICIE_MARCA_COMUNAL_M2 ? "grandes" : "chicos"]++; }
    for (const esc of ESCENARIOS) {
      const o = res[esc];
      const visDespues = v === "COMPRAR" && !marca[esc];
      if (visDespues) o.despues++;
      if (visAntes && !visDespues) { if (v !== "COMPRAR") o.porVeredicto++; else { o.porMarca++; o.porPaso[z.paso] = (o.porPaso[z.paso] ?? 0) + 1; o.salen.push(datos); } }
      if (!visAntes && visDespues) o.entran++;
      if (visDespues && barato) o.baratos.push({ id: e.aviso_id, comuna: p.comuna, dormitorios: p.dormitorios, m2: Math.round(sup), precioUF: Math.round(Number(e.precio_uf)), ufm2: Math.round(Number(e.precio_uf) / sup * 10) / 10, medianaUfm2: Math.round(med! * 10) / 10, condicion: e.condicion });
    }
  }
  // Muestra al azar, con semilla fija (reproducible), sobre los que salen por la marca en el escenario «siempre».
  let semilla = 20261130; const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
  const muestra = [...res.siempre.salen].map((x) => ({ x, k: azar() })).sort((a, b) => a.k - b.k).slice(0, 15).map((o) => o.x);
  console.log(`Comprar visibles antes: ${antes}`);
  for (const esc of ESCENARIOS) {
    const o = res[esc];
    console.log(`[${esc}] después ${o.despues} · salen por veredicto ${o.porVeredicto} · por marca ${o.porMarca} · entran ${o.entran}`);
    console.log(`[${esc}] salen por marca, por paso: ${JSON.stringify(o.porPaso)}`);
    console.log(`[${esc}] Comprar con UF/m² bajo la mitad de la mediana de su comuna y tipología: ${o.baratos.length} (antes ${baratosAntes})`);
  }
  console.log(`Comprar (por veredicto) con arriendo de fuente comuna-m2: ${marcadosPorFuente.length} · la cascada marcaría ${soloFuenteSiguen} · solo los marca la fuente ${soloFuente}`);
  console.log(`Con la regla vigente (corte en ${SUPERFICIE_MARCA_COMUNAL_M2} m²): siguen marcados ${fuenteSiguenVigente.chicos + fuenteSiguenVigente.grandes} (bajo el corte ${fuenteSiguenVigente.chicos}, desde el corte ${fuenteSiguenVigente.grandes}) · vuelven ${fuenteVuelven.chicos + fuenteVuelven.grandes} (bajo ${fuenteVuelven.chicos}, desde ${fuenteVuelven.grandes})`);
  console.log(`pasos de la cascada en todos los evaluados: ${JSON.stringify(pasosTodos)}`);
  console.log("\nMUESTRA (marcaCascada = la fuente comuna-m2 por la cascada · marcaVigente = la regla del 01-dic-2026)\n" + muestra.map((x) => JSON.stringify(x)).join("\n"));
  writeFileSync(process.argv[2] ?? "arriendo-banda-mapa.json", JSON.stringify({ antes, baratosAntes, res, pasosTodos, marcadosPorFuente, muestra }, null, 1));
  process.exit(0);
})();
