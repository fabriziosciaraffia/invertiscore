// ============================================================================
// AUDITORÍA MANUAL · ARRIENDO POR SECTOR CONTRA ARRIENDO POR RADIO (01-dic-2026) — solo lectura, en memoria
// ============================================================================
//   Pregunta de Fabrizio: los pines de los avisos son imprecisos y el arriendo sale de comparables por radio alrededor del pin;
//   ¿estimar por sector (barrio) erraría menos o sería más estable?
//   Sectores: hexágonos de ~500 m y ~1 km de ancho (de lado a lado), en metros proyectados alrededor de Santiago. Las unidades
//   vecinales o zonas censales no van: piden descargar un archivo de límites (permiso aparte).
//   Sobre los arriendos activos, dejando uno fuera (sin él ni sus duplicados):
//     (a) radio  — el de hoy: escalera 500 → 2.000 m, misma comuna, banda de tamaño estricta (resumirComparablesRadio);
//     (b) sector — los arriendos del mismo hexágono con la MISMA función (misma banda, mismo mínimo);
//     (c) mezcla — el sector como base; con 5 o más comparables del radio, s × (1 + w·(r/s − 1)), w = nRadio/(nRadio + nSector).
//   Además: el pin movido 100 y 200 m en una dirección al azar (semilla 20261201) y el error de los deptos a menos de 100 m de un
//   borde de sector. Escribe el detalle en <salida.json> para el efecto en el veredicto (arriendo-sector-veredicto.ts).
//   No escribe en la base. Corre con:  node --env-file=.env.local --import tsx scripts/audit/arriendo-sector.ts <salida.json>
// ============================================================================
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { resumirComparablesRadio, type FilaRadio } from "@/lib/services/comparables-radio";
import { entraComoComparable } from "@/lib/arriendo-tipo";

export type Fila = FilaRadio & { id: string; comuna: string; lat: number; lng: number; dormitorios: number | null };
const RADIOS = [500, 750, 1000, 1500, 2000], G = 0.02;
const LAT0 = -33.45, LNG0 = -70.65, MX = 111320 * Math.cos((LAT0 * Math.PI) / 180), MY = 110540;
export const ANCHOS = [500, 1000] as const;
export const dist = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r; const h = Math.sin(x / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(h)); };

/** El hexágono (punta arriba) de ancho W (de lado a lado) que contiene el punto, y la distancia al borde más cercano en metros. */
export function hexDe(lat: number, lng: number, W: number): { clave: string; borde: number } {
  const x = (lng - LNG0) * MX, y = (lat - LAT0) * MY;
  const s = W / Math.sqrt(3);
  const qf = ((Math.sqrt(3) / 3) * x - y / 3) / s, rf = ((2 / 3) * y) / s;
  let q = Math.round(qf), r = Math.round(rf); const sf = -qf - rf; let z = Math.round(sf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), dz = Math.abs(z - sf);
  if (dq > dr && dq > dz) q = -r - z; else if (dr > dz) r = -q - z; else z = -q - r;
  const cx = s * Math.sqrt(3) * (q + r / 2), cy = s * 1.5 * r;
  const px = x - cx, py = y - cy;
  const a = W / 2;
  const borde = a - Math.max(Math.abs(px), Math.abs(px / 2 + (py * Math.sqrt(3)) / 2), Math.abs(-px / 2 + (py * Math.sqrt(3)) / 2));
  return { clave: `${W}|${q}|${r}`, borde };
}
export function moverPin(lat: number, lng: number, m: number, ang: number) { return { lat: lat + (Math.sin(ang) * m) / MY, lng: lng + (Math.cos(ang) * m) / MX }; }

export async function cargarArriendos() {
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
  const arr: Fila[] = crudos.filter((c) => c.comuna && entraComoComparable(c, false) && Number(c.precio) > 0 && Number(c.lat)).map((c) => ({
    id: c.id, precio: c.moneda === "UF" ? Number(c.precio) * uf : Number(c.precio), superficie_m2: c.superficie_m2 == null ? null : Number(c.superficie_m2),
    dormitorios: c.dormitorios, lat: Number(c.lat), lng: Number(c.lng), comuna: c.comuna!, gastos_comunes: null,
  }));
  return { sb, uf, arr };
}

/** Los estimadores sobre un universo de arriendos: radio, sector por ancho y mezcla. `excluir` deja fuera al sujeto y sus duplicados. */
export function estimadores(arr: Fila[]) {
  const grilla = new Map<string, Fila[]>();
  for (const f of arr) { const k = `${Math.floor(f.lat / G)}|${Math.floor(f.lng / G)}`; if (!grilla.has(k)) grilla.set(k, []); grilla.get(k)!.push(f); }
  const cerca = (la: number, lo: number) => { const out: Fila[] = []; const i = Math.floor(la / G), j = Math.floor(lo / G); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (const f of grilla.get(`${i + x}|${j + y}`) ?? []) { const d = dist(la, lo, f.lat, f.lng); if (d <= 2000) out.push({ ...f, distance_meters: d }); } return out.sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0)); };
  const porHex = new Map<string, Fila[]>();
  for (const W of ANCHOS) for (const f of arr) { const k = hexDe(f.lat, f.lng, W).clave; if (!porHex.has(k)) porHex.set(k, []); porHex.get(k)!.push(f); }
  const resumir = (fs: Fila[], sup: number, dorms: number | null) => {
    let res = resumirComparablesRadio(dorms ? fs.filter((f) => f.dormitorios === dorms) : fs, sup, { modo: "conDorms", factorCierre: 1, dormitorios: dorms, bandaEstricta: true });
    if (!res && dorms) res = resumirComparablesRadio(fs, sup, { modo: "sinDorms", factorCierre: 1, bandaEstricta: true });
    return res ? { monto: res.arriendo, n: res.sampleSize } : null;
  };
  function radio(p: { lat: number; lng: number; comuna: string; sup: number; dorms: number | null }, excluir: (f: Fila) => boolean = () => false) {
    const vec = cerca(p.lat, p.lng).filter((f) => f.comuna === p.comuna && !excluir(f));
    let best: { monto: number; n: number } | null = null;
    for (const r of RADIOS) {
      const res = resumir(vec.filter((f) => (f.distance_meters ?? 0) <= r), p.sup, p.dorms);
      if (!res) continue;
      if (!best || res.n > best.n) best = res;
      if (res.n >= 20) break;
    }
    return best;
  }
  function sector(p: { lat: number; lng: number; sup: number; dorms: number | null }, W: number, excluir: (f: Fila) => boolean = () => false) {
    const h = hexDe(p.lat, p.lng, W);
    const res = resumir((porHex.get(h.clave) ?? []).filter((f) => !excluir(f)), p.sup, p.dorms);
    return res ? { ...res, borde: h.borde } : null;
  }
  const mezcla = (s: { monto: number; n: number } | null, r: { monto: number; n: number } | null) => {
    if (!s) return r ? { monto: r.monto, n: r.n } : null;
    if (!r || r.n < 5) return s;
    const w = r.n / (r.n + s.n);
    return { monto: Math.round(s.monto * (1 + w * (r.monto / s.monto - 1))), n: s.n + r.n };
  };
  return { radio, sector, mezcla, porHex };
}

const pct = (xs: number[], p: number) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; };
const f1 = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(1).replace(".", ",")} %` : "—");
const nf = (n: number) => n.toLocaleString("es-CL");
const tramo = (m2: number) => (m2 < 50 ? "1 · bajo 50" : m2 < 75 ? "2 · 50-74" : m2 < 100 ? "3 · 75-99" : m2 < 140 ? "4 · 100-139" : "5 · 140+");

async function main() {
  const { arr } = await cargarArriendos();
  const E = estimadores(arr);
  const METODOS = ["radio", "sector 500", "sector 1000", "mezcla 500", "mezcla 1000"] as const;
  type M = (typeof METODOS)[number];

  // 1 · Arriendos por sector, por comuna.
  console.log(`arriendos activos que entran como comparables: ${nf(arr.length)}`);
  for (const W of ANCHOS) {
    const porComuna = new Map<string, number[]>();
    const enHex = new Map<string, Map<string, number>>();
    for (const f of arr) { const k = hexDe(f.lat, f.lng, W).clave; if (!enHex.has(f.comuna)) enHex.set(f.comuna, new Map()); enHex.get(f.comuna)!.set(k, (enHex.get(f.comuna)!.get(k) ?? 0) + 1); }
    for (const [c, m] of enHex) porComuna.set(c, [...m.values()].map((k) => E.porHex.get(k)?.length ?? 0).length ? [...m.keys()].map((k) => E.porHex.get(k)!.length) : []);
    const todos = [...E.porHex.entries()].filter(([k]) => k.startsWith(`${W}|`)).map(([, v]) => v.length);
    const vistoDesde = arr.map((f) => (E.porHex.get(hexDe(f.lat, f.lng, W).clave)?.length ?? 1) - 1);
    console.log(`\n(visto desde cada arriendo, ${W} m: otros arriendos en su sector, mediana ${pct(vistoDesde, 0.5)}, p10 ${pct(vistoDesde, 0.1)})`);
    console.log(`\n### Hexágonos de ${W} m: ${nf(todos.length)} sectores con arriendos · arriendos por sector: mediana ${pct(todos, 0.5)}, p10 ${pct(todos, 0.1)}, p90 ${pct(todos, 0.9)}`);
    console.log("| comuna | arriendos | sectores | arriendos por sector: mediana | p10 | visto desde cada arriendo: mediana | p10 |\n| --- | --- | --- | --- | --- | --- | --- |");
    for (const [c, xs] of [...porComuna.entries()].sort((a, b) => arr.filter((f) => f.comuna === b[0]).length - arr.filter((f) => f.comuna === a[0]).length)) {
      const n = arr.filter((f) => f.comuna === c).length;
      if (n < 30) continue;
      const vd = arr.filter((f) => f.comuna === c).map((f) => (E.porHex.get(hexDe(f.lat, f.lng, W).clave)?.length ?? 1) - 1);
      console.log(`| ${c} | ${nf(n)} | ${xs.length} | ${pct(xs, 0.5)} | ${pct(xs, 0.1)} | ${pct(vd, 0.5)} | ${pct(vd, 0.1)} |`);
    }
  }

  // 2 · Dejando uno fuera; 3 · pin movido; 5 · bordes.
  type Reg = { id: string; comuna: string; sup: number; real: number; est: Partial<Record<M, number>>; mov100: Partial<Record<M, number>>; mov200: Partial<Record<M, number>>; mov500: Partial<Record<M, number>>; borde: Record<number, number> };
  const regs: Reg[] = [];
  let semilla = 20261201; const azar = () => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return semilla / 2147483648; };
  for (const r of arr) {
    const sup = Number(r.superficie_m2);
    if (!(sup >= 15 && sup <= 300)) { azar(); continue; }
    const dorms = r.dormitorios && r.dormitorios > 0 ? r.dormitorios : null;
    const dup = (f: Fila) => f.id === r.id || (Math.abs(f.precio - r.precio) < 1000 && Math.abs(Number(f.superficie_m2) - sup) < 1 && dist(f.lat, f.lng, r.lat, r.lng) < 50);
    const ang = azar() * 2 * Math.PI;
    const todos = (lat: number, lng: number) => {
      const p = { lat, lng, comuna: r.comuna, sup, dorms };
      const rad = E.radio(p, dup);
      const s500 = E.sector(p, 500, dup), s1000 = E.sector(p, 1000, dup);
      const out: Partial<Record<M, number>> = {};
      if (rad) out.radio = rad.monto;
      if (s500) out["sector 500"] = s500.monto;
      if (s1000) out["sector 1000"] = s1000.monto;
      const m5 = E.mezcla(s500, rad), m10 = E.mezcla(s1000, rad);
      if (m5) out["mezcla 500"] = m5.monto;
      if (m10) out["mezcla 1000"] = m10.monto;
      return out;
    };
    const est = todos(r.lat, r.lng);
    const p1 = moverPin(r.lat, r.lng, 100, ang), p2 = moverPin(r.lat, r.lng, 200, ang), p5 = moverPin(r.lat, r.lng, 500, ang);
    regs.push({ id: r.id, comuna: r.comuna, sup, real: r.precio, est, mov100: todos(p1.lat, p1.lng), mov200: todos(p2.lat, p2.lng), mov500: todos(p5.lat, p5.lng), borde: { 500: hexDe(r.lat, r.lng, 500).borde, 1000: hexDe(r.lat, r.lng, 1000).borde } });
  }
  const err = (xs: Reg[], m: M) => xs.filter((x) => x.est[m] != null).map((x) => x.est[m]! / x.real - 1);
  const fila = (k: string, xs: Reg[], m: M) => { const e = err(xs, m); return `| ${k} | ${m} | ${nf(e.length)} | ${f1(pct(e.map(Math.abs), 0.5))} | ${f1(pct(e.map(Math.abs), 0.9))} | ${f1(pct(e, 0.5))} | ${f1(e.filter((x) => x > 0.3).length / Math.max(e.length, 1))} |`; };
  const comunes = regs.filter((x) => METODOS.every((m) => x.est[m] != null));
  console.log(`\n### Dejando uno fuera: ${nf(regs.length)} arriendos · con los cinco métodos ${nf(comunes.length)}`);
  console.log("| grupo | método | n | error absoluto mediano | p90 | sesgo (mediana del error) | sobre +30 % |\n| --- | --- | --- | --- | --- | --- | --- |");
  for (const m of METODOS) console.log(fila("todos (cada método donde da)", regs, m));
  for (const m of METODOS) console.log(fila("los que tienen los cinco", comunes, m));
  // Comparación pareada contra el radio, con intervalo bootstrap (500 remuestreos, semilla fija).
  console.log("\n**Pareado contra el radio (los que tienen los cinco): diferencia de error absoluto, negativa = el método erra menos**\n| método | mediana de |e método| − |e radio| | IC 95 % (bootstrap) | erra menos que el radio en | erra más en |\n| --- | --- | --- | --- | --- |");
  let sb2 = 7; const az2 = () => { sb2 = (sb2 * 1103515245 + 12345) % 2147483648; return sb2 / 2147483648; };
  for (const m of METODOS.filter((m) => m !== "radio")) {
    const d = comunes.map((x) => Math.abs(x.est[m]! / x.real - 1) - Math.abs(x.est.radio! / x.real - 1));
    const meds: number[] = [];
    for (let b = 0; b < 500; b++) { const xs = d.map(() => d[Math.floor(az2() * d.length)]); meds.push(pct(xs, 0.5)); }
    console.log(`| ${m} | ${f1(pct(d, 0.5))} | ${f1(pct(meds, 0.025))} a ${f1(pct(meds, 0.975))} | ${f1(d.filter((x) => x < -0.005).length / d.length)} | ${f1(d.filter((x) => x > 0.005).length / d.length)} |`);
  }
  console.log("\n**Por tramo de tamaño (los que tienen los cinco)**\n| tramo | método | n | error absoluto mediano | p90 | sesgo | sobre +30 % |\n| --- | --- | --- | --- | --- | --- | --- |");
  for (const t of [...new Set(comunes.map((x) => tramo(x.sup)))].sort()) for (const m of METODOS) console.log(fila(t, comunes.filter((x) => tramo(x.sup) === t), m));
  console.log("\n**Por comuna (los que tienen los cinco, comunas con 100 o más)**\n| comuna | método | n | error absoluto mediano | p90 | sesgo | sobre +30 % |\n| --- | --- | --- | --- | --- | --- | --- |");
  const comunas = [...new Set(comunes.map((x) => x.comuna))].map((c) => [c, comunes.filter((x) => x.comuna === c).length] as const).filter(([, n]) => n >= 100).sort((a, b) => b[1] - a[1]);
  for (const [c] of comunas) for (const m of METODOS) console.log(fila(c, comunes.filter((x) => x.comuna === c), m));

  console.log("\n### Estabilidad frente al pin (cambio de la estimación al mover el pin)\n| método | movido | n | cambio absoluto mediano | p90 | cambian más de 10 % |\n| --- | --- | --- | --- | --- | --- |");
  for (const m of METODOS) for (const [k, campo] of [["100 m", "mov100"], ["200 m", "mov200"], ["500 m", "mov500"]] as const) {
    const c = regs.filter((x) => x.est[m] != null && x[campo][m] != null).map((x) => Math.abs(x[campo][m]! / x.est[m]! - 1));
    const pierde = regs.filter((x) => x.est[m] != null && x[campo][m] == null).length;
    console.log(`| ${m} | ${k} | ${nf(c.length)} (pierden estimación ${nf(pierde)}) | ${f1(pct(c, 0.5))} | ${f1(pct(c, 0.9))} | ${f1(c.filter((x) => x > 0.1).length / Math.max(c.length, 1))} |`);
  }

  console.log("\n### Bordes: error del sector a menos de 100 m de un límite contra el resto\n| método | grupo | n | error absoluto mediano | p90 | sesgo |\n| --- | --- | --- | --- | --- | --- |");
  for (const W of ANCHOS) for (const m of [`sector ${W}`, `mezcla ${W}`] as M[]) for (const [g, sel] of [["a menos de 100 m del borde", (x: Reg) => x.borde[W] < 100], ["el resto", (x: Reg) => x.borde[W] >= 100]] as const) {
    const e = err(regs.filter(sel), m);
    console.log(`| ${m} | ${g} | ${nf(e.length)} | ${f1(pct(e.map(Math.abs), 0.5))} | ${f1(pct(e.map(Math.abs), 0.9))} | ${f1(pct(e, 0.5))} |`);
  }
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ regs: regs.length }));
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("arriendo-sector.ts")) main().catch((e) => { console.error(e); process.exit(1); });
