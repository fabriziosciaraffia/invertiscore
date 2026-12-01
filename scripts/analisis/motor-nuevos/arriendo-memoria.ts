// ─────────────────────────────────────────────────────────────────────────────
// EL ARRIENDO DE LA NOCHE, EN MEMORIA, CON LAS FUNCIONES DE MASTER (01-dic-2026). Solo lectura.
// La base tarda unas 7 noches en reevaluarse con la versión s5 (banda estricta, referencia comunal al tamaño, marca en cascada),
// así que las mediciones no leen el arriendo guardado: lo recalculan como la noche, con los arriendos activos de hoy.
//   · Radio: la misma escalera que getSugerencias (500 → 2.000 m, se queda con la mayor muestra, corta en 20), misma comuna,
//     sin amoblados ni temporada (entraComoComparable), resumirComparablesRadio con la banda estricta y factor de cierre 1 (el
//     arriendo no lleva factor); con dormitorios y, si no alcanza, sin ellos.
//   · Sin radio: la referencia comunal del depto (resolverReferenciaArriendo + arriendoComunalDelDepto).
//   · Obra nueva: +3 % (arriendoSugeridoObraNueva), como la noche.
//   · La marca de arriendo sospechoso: la cascada de zona-marca.ts con lectores en memoria y arriendoSospechoso de master.
// Es la emulación de scripts/audit/arriendo-banda-mapa.ts; la distancia es haversine (la RPC usa PostGIS: difieren en metros).
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { elasticidadArriendo, filterOutliers, median, referenciaZonaPorTamano, resumirComparablesRadio, type FilaRadio } from "../../../src/lib/services/comparables-radio";
import { entraComoComparable } from "../../../src/lib/arriendo-tipo";
import { arriendoComunalDelDepto, medianaArriendoUFm2Mes, resolverReferenciaArriendo } from "../../../src/lib/referencia-arriendo";
import { zonaDeLaMarca, MIN_ZONA_MARCA } from "../../../src/lib/avisos/zona-marca";
import { arriendoSospechoso } from "../../../src/lib/avisos/evaluar-aviso";
import { arriendoSugeridoObraNueva } from "../../../src/lib/obra-nueva";
import { paginar } from "./comun";

type Fila = FilaRadio & { id: string; comuna: string; lat: number; lng: number; dormitorios: number | null };
const RADIOS = [500, 750, 1000, 1500, 2000], G = 0.02;
const dist = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r; const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(h)); };

export interface ArriendoMemoria {
  monto: number;
  /** "radio" | "comuna" | "comuna-m2" */
  fuente: string;
  n: number;
  sospechoso: boolean;
  paso: string;
}

export async function prepararArriendos(sb: SupabaseClient, uf: number) {
  type Crudo = { id: string; precio: number; moneda: string | null; superficie_m2: number | null; dormitorios: number | null; lat: number | null; lng: number | null; comuna: string | null; url: string | null; titulo: string | null };
  const crudos = await paginar<Crudo>((a, b) => sb.from("scraped_properties").select("id, precio, moneda, superficie_m2, dormitorios, lat, lng, comuna, url, titulo").eq("type", "arriendo").eq("is_active", true).order("id", { ascending: true }).range(a, b));
  const todos = crudos.filter((c) => c.comuna && entraComoComparable(c, false) && Number(c.precio) > 0).map((c) => ({ id: c.id, precio: c.moneda === "UF" ? Number(c.precio) * uf : Number(c.precio), superficie_m2: c.superficie_m2 == null ? null : Number(c.superficie_m2), dormitorios: c.dormitorios, lat: Number(c.lat), lng: Number(c.lng), comuna: c.comuna!, gastos_comunes: null }));
  const arr: Fila[] = todos.filter((f) => Number.isFinite(f.lat) && f.lat !== 0);
  const grilla = new Map<string, Fila[]>();
  for (const f of arr) { const k = `${Math.floor(f.lat / G)}|${Math.floor(f.lng / G)}`; if (!grilla.has(k)) grilla.set(k, []); grilla.get(k)!.push(f); }
  const cerca = (la: number, lo: number) => { const out: Fila[] = []; const i = Math.floor(la / G), j = Math.floor(lo / G); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (const f of grilla.get(`${i + x}|${j + y}`) ?? []) { const d = dist(la, lo, f.lat, f.lng); if (d <= 2000) out.push({ ...f, distance_meters: d }); } return out.sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0)); };
  const porComuna = new Map<string, Fila[]>();
  for (const f of todos as Fila[]) { const s = Number(f.superficie_m2), d = Number(f.dormitorios); if (!(s > 0 && s <= 300 && d >= 1 && d <= 4)) continue; if (!porComuna.has(f.comuna)) porComuna.set(f.comuna, []); porComuna.get(f.comuna)!.push(f); }

  const radio = (vec: Fila[], sup: number, dorms: number | null) => {
    let best: { monto: number; n: number } | null = null;
    for (const r of RADIOS) {
      const enR = vec.filter((f) => (f.distance_meters ?? 0) <= r);
      let res = resumirComparablesRadio(dorms ? enR.filter((f) => f.dormitorios === dorms) : enR, sup, { modo: "conDorms", factorCierre: 1, dormitorios: dorms, bandaEstricta: true });
      if (!res && dorms) res = resumirComparablesRadio(enR, sup, { modo: "sinDorms", factorCierre: 1, bandaEstricta: true });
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

  /** El arriendo con que la noche evaluaría el depto hoy, y su marca. null si no hay arriendo (la noche tampoco evalúa). */
  async function arriendo(p: { comuna: string; lat: number; lng: number; sup: number; dorms: number | null; condicion: string }, factor = 1): Promise<ArriendoMemoria | null> {
    const vec = cerca(p.lat, p.lng).filter((f) => f.comuna === p.comuna);
    const r = radio(vec, p.sup, p.dorms);
    const c = comunal(p.comuna, p.sup, p.dorms ?? 2);
    const base = r ? { monto: r.monto, fuente: "radio", n: r.n } : c ? { monto: c.monto, fuente: c.fuente, n: 0 } : null;
    if (!base) return null;
    const monto = Math.round((arriendoSugeridoObraNueva(base.monto, p.condicion) ?? base.monto) * factor);
    const e2 = elasticidadArriendo(p.dorms);
    const porTam = (fs: Fila[]) => referenciaZonaPorTamano(filterOutliers(fs).filter((f) => Number(f.superficie_m2) > 0), p.sup, MIN_ZONA_MARCA, e2);
    const tip = (fs: Fila[]) => (p.dorms ? fs.filter((f) => f.dormitorios === p.dorms) : fs);
    const zona0 = porTam(tip(vec)) ?? porTam(tip(cerca(p.lat, p.lng)));
    const z = await zonaDeLaMarca(zona0, p.sup, p.dorms, { zonaTodas: async () => vec, comuna: async () => ({ filas: porComuna.get(p.comuna) ?? [], fallo: false }), comunal: async () => c });
    return { monto, fuente: base.fuente, n: base.n, paso: z.paso, sospechoso: arriendoSospechoso(monto, p.sup, z.m2, base.fuente, z.paso) };
  }
  return { arriendo, arriendosActivos: arr.length };
}
