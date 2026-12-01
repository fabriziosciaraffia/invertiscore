// ============================================================================
// SONDA MANUAL · ARRIENDO-BANDA (30-nov-2026) — backtest contra arriendos publicados
// ============================================================================
//   Lee la base (solo lectura) y predice cada arriendo activo sin amoblar con sus vecinos —sin él ni sus duplicados—,
//   replicando en memoria el loop del radio (500 → 2.000 m, misma comuna, conDorms y después sinDorms, gana el de más
//   comparables y corta en 20) con el resumen de PRODUCCIÓN (`resumirComparablesRadio`): con la banda de siempre («hoy»)
//   y con la banda estricta («ahora»). Sin radio, la referencia comunal con la escala por tamaño (`arriendoComunalDelDepto`).
//
//   UMBRALES (decisión de Fabrizio, 30-nov-2026), sobre los que tienen estimación por radio con la banda estricta:
//     · 100 m² o más: error mediano ≤ 16 %, sobreestimados en más de 30 % ≤ 12 %, sesgo entre −5 % y +5 %.
//     · bajo 75 m²: el error mediano no empeora más de 0,5 puntos contra «hoy».
//   Sale con 1 si alguno no se cumple. Además informa (sin umbral) LA MARCA EN CASCADA: con qué frecuencia cada paso de
//   la cascada (avisos/zona-marca.ts, la misma función) salta sobre un arriendo BIEN estimado (falso positivo: la
//   estimación queda a ±15 % del arriendo publicado y aun así supera 1,25 × la referencia) y cuánto atrapa de los
//   sobreestimados en más de 30 %. Cada paso se mide forzado sobre todos los arriendos donde da referencia, y además en
//   su asignación natural (el primer paso que alcanza).
//
//   ACTA (01-dic-2026, decisión de Fabrizio): el umbral de 16 % para 100 m² o más SE MANTIENE y no se afloja. Con la
//   rama de la banda estricta la sonda da 16,2 % y queda ROJA como META PENDIENTE para los grandes: no bloqueó el merge,
//   porque todas las cifras mejoran o quedan igual contra «hoy» y el sesgo es +0,5 %. Esta sonda no corre en el QUICK.
//
//   ACTA (01-dic-2026): LA REFERENCIA COMUNAL COMO ESTIMACIÓN. Se mide (a) forzada sobre todos los arriendos y (b) solo
//   sobre los que caen de verdad a ella con la banda estricta, por variante. Regla de decisión de Fabrizio: si en (b) la
//   fuente que hoy se marca sola (comuna-m2, el estimado comunal por m²) tiene error mediano ≤ 20 %, sesgo dentro de ±5 %
//   y sobreestimados en más de 30 % ≤ 12 %, deja de marcarse siempre y pasa por la cascada. Medido el 01-dic-2026:
//   (b) comuna-m2 n=91 · error 15,7 % · sesgo −8,5 % · sobre +30 % 3,3 % → NO cumple (sesgo), la regla queda como está
//   (evaluar-aviso.ts › arriendoSospechoso, `fuente === "comuna-m2"`). Las dos variantes juntas (n=188) darían 14,6 % ·
//   −3,4 % · 6,4 %; la mediana de la tipología llevada al tamaño (comuna, n=97) 13,6 % · 0,0 % · 9,3 %.
//
//   ACTA (01-dic-2026, decisión de Fabrizio, REEMPLAZA la conclusión anterior): EL CRITERIO SE CORRIGE. La marca existe
//   para atajar arriendos INFLADOS, así que lo que se vigila es la SOBREESTIMACIÓN (sobre +30 %), no el sesgo simétrico:
//   el −8,5 % de comuna-m2 va hacia abajo, que no fabrica Comprar. Por tramo, en (b): bajo 140 m² sobreestima en más de
//   30 % al 0 % (<75: 0 % de 41 · 75-99: 0 % de 9 · 100-139: 0 % de 19); desde 140 m², al 13,6 % (de 22). Regla nueva
//   (evaluar-aviso.ts › SUPERFICIE_MARCA_COMUNAL_M2): bajo 140 m² comuna-m2 pasa por la cascada; desde 140 m² se marca
//   siempre. Lo fija el tier ARRIENDO-BANDA §3 (mutaciones K1-K6 en rojo).
//
//   No escribe nada. Corre con:  node --env-file=.env.local --import tsx scripts/eval/golden/arriendo-banda-sonda.ts
// ============================================================================
import { createClient } from "@supabase/supabase-js";
import { elasticidadArriendo, filterOutliers, median, referenciaZonaPorTamano, resumirComparablesRadio, type FilaRadio } from "../../../src/lib/services/comparables-radio";
import { entraComoComparable } from "../../../src/lib/arriendo-tipo";
import { arriendoComunalDelDepto, medianaArriendoUFm2Mes, resolverReferenciaArriendo } from "../../../src/lib/referencia-arriendo";
import { MIN_ZONA_MARCA, zonaDeLaMarca, type PasoZona } from "../../../src/lib/avisos/zona-marca";
import { UMBRAL_SOSPECHOSO_ZONA } from "../../../src/lib/avisos/evaluar-aviso";

type Fila = FilaRadio & { id: string; comuna: string; lat: number; lng: number; dormitorios: number | null };
const RADIOS = [500, 750, 1000, 1500, 2000];
const G = 0.02;
const dist = (a: number, b: number, c: number, d: number) => {
  const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r;
  const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
};
const tramo = (m2: number) => (m2 < 50 ? "a <50" : m2 < 75 ? "b 50-74" : m2 < 100 ? "c 75-99" : m2 < 140 ? "d 100-139" : "e 140+");
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; };

export async function correrSonda(): Promise<{ fallas: string[] }> {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data: cfgRows } = await sb.from("config").select("key, value").eq("key", "uf_value");
  const uf = Number((cfgRows ?? [])[0]?.value);
  const crudos: Array<{ id: string; precio: number; moneda: string | null; superficie_m2: number | null; dormitorios: number | null; lat: number | null; lng: number | null; comuna: string | null; url: string | null; titulo: string | null }> = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await sb.from("scraped_properties").select("id, precio, moneda, superficie_m2, dormitorios, lat, lng, comuna, url, titulo")
      .eq("type", "arriendo").eq("is_active", true).not("lat", "is", null).not("lng", "is", null).order("id", { ascending: true }).range(off, off + 999);
    if (error) throw new Error(error.message);
    crudos.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  const arr: Fila[] = crudos.filter((c) => c.comuna && entraComoComparable(c, false) && Number(c.precio) > 0).map((c) => ({
    id: c.id, precio: c.moneda === "UF" ? Number(c.precio) * uf : Number(c.precio), superficie_m2: c.superficie_m2 == null ? null : Number(c.superficie_m2),
    dormitorios: c.dormitorios, lat: Number(c.lat), lng: Number(c.lng), comuna: c.comuna!, gastos_comunes: null,
  }));
  const grilla = new Map<string, Fila[]>();
  for (const f of arr) { const k = `${Math.floor(f.lat / G)}|${Math.floor(f.lng / G)}`; if (!grilla.has(k)) grilla.set(k, []); grilla.get(k)!.push(f); }
  const cerca = (la: number, lo: number) => {
    const out: Fila[] = [];
    const i = Math.floor(la / G), j = Math.floor(lo / G);
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (const f of grilla.get(`${i + x}|${j + y}`) ?? []) {
      const d = dist(la, lo, f.lat, f.lng);
      if (d <= 2000) out.push({ ...f, distance_meters: d });
    }
    return out.sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0));
  };
  const porComuna = new Map<string, Fila[]>();
  for (const f of arr) { const s = Number(f.superficie_m2), d = Number(f.dormitorios); if (!(s > 0 && s <= 300 && d >= 1 && d <= 4)) continue; if (!porComuna.has(f.comuna)) porComuna.set(f.comuna, []); porComuna.get(f.comuna)!.push(f); }

  const radio = (vecinos: Fila[], sup: number, dorms: number | null, estricta: boolean) => {
    let best: { monto: number; n: number } | null = null;
    for (const r of RADIOS) {
      const enR = vecinos.filter((f) => (f.distance_meters ?? 0) <= r);
      let res = resumirComparablesRadio(dorms ? enR.filter((f) => f.dormitorios === dorms) : enR, sup, { modo: "conDorms", factorCierre: 1, dormitorios: dorms, bandaEstricta: estricta });
      if (!res && dorms) res = resumirComparablesRadio(enR, sup, { modo: "sinDorms", factorCierre: 1, bandaEstricta: estricta });
      if (!res) continue;
      if (!best || res.sampleSize > best.n) best = { monto: res.arriendo, n: res.sampleSize };
      if (res.sampleSize >= 20) break;
    }
    return best;
  };
  const comunal = (entran: Fila[], sup: number, dorms: number) => {
    const propias = entran.filter((r) => Number(r.dormitorios) === dorms);
    const ref = resolverReferenciaArriendo({ dorms, tipologia: { n: propias.length, medianaCLP: propias.length ? median(propias.map((r) => r.precio)) : 0 }, comunal: { n: entran.length, ufM2Mes: medianaArriendoUFm2Mes(entran, uf) }, superficieRefM2: sup, ufCLP: uf });
    const m = arriendoComunalDelDepto(ref, sup, propias.map((r) => Number(r.superficie_m2)), elasticidadArriendo(dorms));
    return m ? { monto: m, fuente: ref.fuente === "comunalPorM2" ? "comuna-m2" : "comuna" } : null;
  };

  const err: Record<string, Record<string, number[]>> = { hoy: {}, ahora: {} };
  // La referencia comunal como estimación (01-dic-2026): (a) forzada sobre todos los arriendos y (b) solo sobre los que con
  // la banda estricta caen de verdad a ella (sin comparables de su tamaño en ningún radio), por variante y por tramo.
  const errCom: Record<string, Record<string, number[]>> = {};
  const sumaCom = (grupo: string, fuente: string, t: string, e: number) => {
    for (const g of [`${grupo}·${fuente}`, `${grupo}·todas`]) { const o = (errCom[g] ??= {}); for (const k of [t, "total"]) (o[k] ??= []).push(e); }
  };
  const PASOS: PasoZona[] = ["zona", "zona-todas", "comuna-tipologia", "comuna-todas", "comunal", "comunal-m2"];
  const forzado: Record<string, { bien: number; fpBien: number; sobre: number; tpSobre: number; n: number }> = {};
  const natural: Record<string, { bien: number; fpBien: number; sobre: number; tpSobre: number; n: number }> = {};
  const suma = (t: typeof forzado, p: string, est: number, real: number, sup: number, ref: number | null) => {
    const o = (t[p] ??= { bien: 0, fpBien: 0, sobre: 0, tpSobre: 0, n: 0 });
    o.n++;
    const marca = ref != null && ref > 0 && est / sup > UMBRAL_SOSPECHOSO_ZONA * ref;
    const e = est / real - 1;
    if (Math.abs(e) <= 0.15) { o.bien++; if (marca) o.fpBien++; }
    if (e > 0.3) { o.sobre++; if (marca) o.tpSobre++; }
  };
  for (const r of arr) {
    const sup = Number(r.superficie_m2);
    if (!(sup >= 15 && sup <= 300)) continue;
    const dorms = r.dormitorios && r.dormitorios > 0 ? r.dormitorios : null;
    const dup = (f: Fila) => f.id === r.id || (Math.abs(f.precio - r.precio) < 1000 && Math.abs(Number(f.superficie_m2) - sup) < 1 && dist(f.lat, f.lng, r.lat, r.lng) < 50);
    const vecinos = cerca(r.lat, r.lng).filter((f) => f.comuna === r.comuna && !dup(f));
    const t = tramo(sup);
    const h = radio(vecinos, sup, dorms, false), a = radio(vecinos, sup, dorms, true);
    if (h) (err.hoy[t] ??= []).push(h.monto / r.precio - 1);
    if (a) (err.ahora[t] ??= []).push(a.monto / r.precio - 1);
    const entranCom = (porComuna.get(r.comuna) ?? []).filter((f) => !dup(f));
    const cc = entranCom.length ? comunal(entranCom, sup, dorms ?? 2) : null;
    if (cc) {
      const t4 = sup < 75 ? "1 <75" : sup < 100 ? "2 75-99" : sup < 140 ? "3 100-139" : "4 140+";
      sumaCom("a forzada", cc.fuente, t4, cc.monto / r.precio - 1);
      if (!a) sumaCom("b cae", cc.fuente, t4, cc.monto / r.precio - 1);
    }
    if (!a) continue;
    // La marca: cada paso forzado y la cascada natural, contra la estimación de AHORA.
    const e = elasticidadArriendo(dorms);
    const porTam = (fs: Fila[]) => referenciaZonaPorTamano(filterOutliers(fs).filter((f) => Number(f.superficie_m2) > 0), sup, MIN_ZONA_MARCA, e);
    const entran = (porComuna.get(r.comuna) ?? []).filter((f) => !dup(f));
    const zonaTip = dorms ? vecinos.filter((f) => f.dormitorios === dorms) : vecinos;
    const ref0 = porTam(zonaTip);
    const refs: Record<string, number | null> = {
      zona: ref0,
      "zona-todas": porTam(vecinos),
      "comuna-tipologia": dorms ? porTam(entran.filter((f) => Number(f.dormitorios) === dorms)) : null,
      "comuna-todas": porTam(entran),
    };
    const c = comunal(entran, sup, dorms ?? 2);
    refs[c?.fuente === "comuna-m2" ? "comunal-m2" : "comunal"] = c ? Math.round(c.monto / sup) : null;
    for (const p of PASOS) if (refs[p] != null) suma(forzado, p, a.monto, r.precio, sup, refs[p]!);
    const z = await zonaDeLaMarca(ref0, sup, dorms, { zonaTodas: async () => vecinos, comuna: async () => ({ filas: entran, fallo: false }), comunal: async () => c });
    suma(natural, z.paso, a.monto, r.precio, sup, z.m2);
  }

  const fila = (k: string, xs: number[]) => {
    const abs = xs.map(Math.abs);
    return { k, n: xs.length, error: pct(abs, 0.5), sesgo: pct(xs, 0.5), sobre30: xs.filter((x) => x > 0.3).length / xs.length };
  };
  const f = (x: number) => `${(x * 100).toFixed(1)} %`;
  console.log("\n== BACKTEST (error mediano · sesgo · sobre +30 %) ==");
  const tabla: Record<string, Record<string, ReturnType<typeof fila>>> = { hoy: {}, ahora: {} };
  for (const m of ["hoy", "ahora"]) for (const t of Object.keys(err[m]).sort()) { tabla[m][t] = fila(t, err[m][t]); const x = tabla[m][t]; console.log(`${m}\t${t}\tn=${x.n}\t${f(x.error)}\t${f(x.sesgo)}\t${f(x.sobre30)}`); }
  const grandes = [...(err.ahora["d 100-139"] ?? []), ...(err.ahora["e 140+"] ?? [])];
  const chicosA = [...(err.ahora["a <50"] ?? []), ...(err.ahora["b 50-74"] ?? [])], chicosH = [...(err.hoy["a <50"] ?? []), ...(err.hoy["b 50-74"] ?? [])];
  const g = fila("100+", grandes), ca = fila("<75", chicosA), ch = fila("<75", chicosH);
  console.log(`100 m² o más (ahora): n=${g.n} · error ${f(g.error)} · sobre +30 % ${f(g.sobre30)} · sesgo ${f(g.sesgo)}`);
  console.log(`bajo 75 m²: hoy ${f(ch.error)} → ahora ${f(ca.error)}`);
  const fallas: string[] = [];
  if (!(g.error <= 0.16)) fallas.push(`100 m² o más: error mediano ${f(g.error)} > 16 %`);
  if (!(g.sobre30 <= 0.12)) fallas.push(`100 m² o más: sobreestimados en más de 30 % ${f(g.sobre30)} > 12 %`);
  if (!(Math.abs(g.sesgo) <= 0.05)) fallas.push(`100 m² o más: sesgo ${f(g.sesgo)} fuera de ±5 %`);
  if (!(ca.error <= ch.error + 0.005)) fallas.push(`bajo 75 m²: el error empeora más de 0,5 puntos (${f(ch.error)} → ${f(ca.error)})`);

  console.log(`\n== LA MARCA EN CASCADA (contra la estimación de ahora; umbral ${UMBRAL_SOSPECHOSO_ZONA}×) ==`);
  console.log("paso\tmodo\tn\tbien estimados\tfalsos positivos\tsobre +30 %\tatrapados");
  for (const [modo, t] of [["forzado", forzado], ["natural", natural]] as const) for (const p of Object.keys(t)) {
    const o = t[p];
    console.log(`${p}\t${modo}\t${o.n}\t${o.bien}\t${o.fpBien} (${o.bien ? f(o.fpBien / o.bien) : "—"})\t${o.sobre}\t${o.tpSobre} (${o.sobre ? f(o.tpSobre / o.sobre) : "—"})`);
  }
  console.log("\n== LA REFERENCIA COMUNAL COMO ESTIMACIÓN (error mediano · sesgo · sobre +30 %) ==");
  console.log("  comuna = mediana de la tipología llevada al tamaño · comuna-m2 = estimado comunal por m² (la que se marca sola)");
  for (const g of Object.keys(errCom).sort()) for (const t of Object.keys(errCom[g]).sort()) {
    const x = fila(t, errCom[g][t]);
    console.log(`${g}\t${t}\tn=${x.n}\t${f(x.error)}\t${f(x.sesgo)}\t${f(x.sobre30)}`);
  }
  console.log(fallas.length ? `\n✗ ROJA — ${fallas.join(" · ")}` : "\n✓ VERDE — los umbrales del backtest se cumplen");
  return { fallas };
}

if (require.main === module) {
  correrSonda().then(({ fallas }) => process.exit(fallas.length ? 1 : 0), (e) => { console.error(e); process.exit(2); });
}
