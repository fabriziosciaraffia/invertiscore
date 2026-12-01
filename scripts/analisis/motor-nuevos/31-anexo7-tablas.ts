// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 7 · LAS TABLAS (lee out/30-activo-*.json, out/27-valor-medio.json y la noche). Solo lectura.
//   A · línea base rehecha (hoy y la regla del 23-nov) contra 118 / 357 y 4.496 / 5.996, con la descomposición
//   B · el sesgo del pie (regla del 23-nov con pie 10, 15, 20 y 30 %)
//   C · C1 (crédito estándar) y C2 (sin crédito, márgenes 0 / 0,5 / 1 / 1,5): conteos, coincidencias, comuna, precio, flujo
//   D · estabilidad (arriendo ±10 %, venta ±10 %) por tamaño
//   E · lo que piden al mes contra su arriendo y la propuesta de señal grave
//   F · la capa del financiamiento (pie 10/15/20/30: flujo y TIR de la plata propia, pesimista y normal)
//   G · el IVA (nuevos de entrega inmediata con precio −6 % y −10 %, con y sin subsidio)
// ─────────────────────────────────────────────────────────────────────────────
import { readdirSync, readFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { cuantil, fmt, mediana, pct, tablaMd, type Config } from "./comun";
import type { Corrida, FilaActivo } from "./30-anexo7-activo";
import type { FilaMedio } from "./27-anexo6-valor-medio";

const DIR = "scripts/analisis/motor-nuevos/out";
const MARGENES = [0, 0.5, 1, 1.5];
const UMBRAL = 5;
const med = (xs: number[]) => mediana(xs.filter((x) => Number.isFinite(x)));
const q = (xs: number[], p: number) => cuantil(xs.filter((x) => Number.isFinite(x)), p);
const $ = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? "—" : `$${fmt(Math.round(x / 1000) * 1000)}`);
const pf = (x: number | null | undefined, d = 1) => (x == null || !Number.isFinite(x) ? "—" : fmt(x, d) + " %");
const tramoM2 = (m2: number) => (m2 < 75 ? "bajo 75 m²" : m2 < 140 ? "75 a 139 m²" : "140 m² o más");
const TRAMOS_M2 = ["bajo 75 m²", "75 a 139 m²", "140 m² o más"];
const tramoPrecio = (uf: number) => (uf < 3000 ? "1 · bajo UF 3.000" : uf < 5000 ? "2 · UF 3.000 a 4.999" : uf < 8000 ? "3 · UF 5.000 a 7.999" : "4 · UF 8.000 o más");

type Regla = (f: FilaActivo) => boolean;
const pasa23 = (c: Corrida | null | undefined) => !!c && c.t1 != null && c.t1 >= UMBRAL && !c.grave;

async function main() {
  const archivos = readdirSync(DIR).filter((a) => /^30-activo-\d+\.json$/.test(a)).sort();
  let cfg!: Config; let ahora = "";
  const filas: FilaActivo[] = [];
  const motivos: Record<string, number> = {};
  let universo: { activas: number; reactivadas: number; nuevosActivos: number } | null = null;
  for (const a of archivos) {
    const j = JSON.parse(readFileSync(`${DIR}/${a}`, "utf8")) as { cfg: Config; ahora: string; filas: FilaActivo[]; motivos: Record<string, number>; universo: typeof universo };
    cfg = j.cfg; ahora = j.ahora; universo = j.universo; filas.push(...j.filas);
    for (const [k, n] of Object.entries(j.motivos)) motivos[k] = (motivos[k] ?? 0) + n;
  }
  const tasa = cfg.tasa;
  const nuevos = filas.filter((f) => f.cond === "nuevo"), usados = filas.filter((f) => f.cond === "usado");
  console.log(`## universo · ${archivos.length} partes · «hoy» ${ahora} · UF ${fmt(cfg.uf)} · tasa ${tasa} %`);
  console.log(`${fmt(universo!.activas)} activos con evaluación (nuevos ${fmt(universo!.nuevosActivos)}) + ${fmt(universo!.reactivadas)} nuevos reactivados · limpios ${fmt(filas.length)}: nuevos ${fmt(nuevos.length)} en ${fmt(new Set(nuevos.map((f) => f.proyecto)).size)} proyectos, usados ${fmt(usados.length)} · fuera: ${Object.entries(motivos).map(([k, n]) => `${k} ${fmt(n)}`).join(" · ")}`);
  console.log(`arriendo: radio ${fmt(filas.filter((f) => f.arrFuente === "radio").length)} · comuna ${fmt(filas.filter((f) => f.arrFuente === "comuna").length)} · comuna-m2 ${fmt(filas.filter((f) => f.arrFuente === "comuna-m2").length)} · cambia más de 10 % contra el guardado ${fmt(filas.filter((f) => f.arrGuardado && Math.abs(f.arr / f.arrGuardado - 1) > 0.1).length)} · superficie corregida ${fmt(filas.filter((f) => f.sup0).length)}`);

  const REGLAS: Array<[string, Regla]> = [
    ["hoy (mapa: pie 20 %, 30 años, tasa sin subsidio)", (f) => f.c.p20?.v === "COMPRAR"],
    ["hoy con subsidio por defecto (como el anexo 6)", (f) => (f.c.sub ?? f.c.p20)?.v === "COMPRAR"],
    ["23-nov (TIR g 1 % ≥ 5 % y sin señal grave, subsidio por defecto)", (f) => pasa23(f.c.sub ?? f.c.p20)],
    ["23-nov con los gastos del motor (para medir la corrección)", (f) => { const c = f.c.sub ?? f.c.p20; return !!c && (f.c.sub ? pasa23(c) : c.t1m != null && c.t1m >= UMBRAL && !c.grave); }],
    ["C1 · crédito estándar (pie 20 %, 30 años, tasa del mapa)", (f) => pasa23(f.c.p20)],
    ...MARGENES.map((m) => [`C2 · sin crédito, TIR g 1 % ≥ ${fmt(tasa + m, 1)} % (margen ${fmt(m, 1)})`, (f: FilaActivo) => !!f.c.p100 && f.c.p100.t1 != null && f.c.p100.t1 >= tasa + m] as [string, Regla]),
  ];
  const cuenta = (r: Regla) => {
    const n = nuevos.filter(r), u = usados.filter(r);
    return { n: n.length, p: new Set(n.map((f) => f.proyecto)).size, u: u.length, set: new Set([...n, ...u].map((f) => f.id)) };
  };
  const res = new Map(REGLAS.map(([k, r]) => [k, cuenta(r)]));

  // ── A ──
  console.log("\n## A · línea base rehecha");
  console.log(tablaMd(["regla", "nuevos (proyectos)", "usados", "anexo 6 (23-nov)"], REGLAS.slice(0, 4).map(([k]) => {
    const x = res.get(k)!;
    const ref = k.startsWith("hoy con") ? "118 (43) · 4.496" : k.startsWith("23-nov (") ? "357 (117) · 5.996" : "—";
    return [k, `${fmt(x.n)} (${fmt(x.p)})`, fmt(x.u), ref];
  })));
  // Descomposición contra el 23-nov, aviso por aviso.
  const f27 = new Map((JSON.parse(readFileSync(`${DIR}/27-valor-medio.json`, "utf8")) as { filas: FilaMedio[] }).filas.map((f) => [f.id, f]));
  const hoyMap = new Map(filas.map((f) => [f.id, f]));
  const grave27 = (f: FilaMedio) => f.gate1.cocSevero || f.gate1.sobreprecioComunalConFlujo;
  const r23_27 = (f: FilaMedio) => f.tir.g1 != null && f.tir.g1 >= UMBRAL && !grave27(f);
  for (const cond of ["nuevo", "usado"] as const) {
    const antes = [...f27.values()].filter((f) => f.cond === cond && r23_27(f));
    const ya = antes.filter((f) => !hoyMap.has(f.id)).length;
    const siguen = antes.filter((f) => hoyMap.has(f.id));
    const r23m = (f: FilaActivo) => { const c = f.c.sub ?? f.c.p20; return !!c && (f.c.sub ? pasa23(c) : c.t1m != null && c.t1m >= UMBRAL && !c.grave); };
    const r23 = (f: FilaActivo) => pasa23(f.c.sub ?? f.c.p20);
    const porArriendo = siguen.filter((f) => !r23m(hoyMap.get(f.id)!)).length;
    const porGastos = siguen.filter((f) => r23m(hoyMap.get(f.id)!) && !r23(hoyMap.get(f.id)!)).length;
    const entranNuevos = filas.filter((f) => f.cond === cond && !f27.has(f.id) && r23(f)).length;
    const entranMismos = filas.filter((f) => f.cond === cond && f27.has(f.id) && !r23_27(f27.get(f.id)!) && r23(f)).length;
    console.log(`descomposición ${cond}s, regla del 23-nov: el 23-nov ${fmt(antes.length)} · ya no están en el universo limpio ${fmt(ya)} · siguen y caen por el arriendo y los datos de hoy ${fmt(porArriendo)} · caen solo por los gastos corregidos ${fmt(porGastos)} · siguen pasando ${fmt(siguen.length - porArriendo - porGastos)} · entran avisos que no estaban ${fmt(entranNuevos)} · entran de los que estaban ${fmt(entranMismos)}`);
  }
  // El veredicto recalculado contra el que guarda la noche (el arriendo de master contra el guardado).
  const sb = createServiceClient();
  const v20 = new Map<string, string | null>();
  const ids = filas.filter((f) => f.origen === "activa").map((f) => f.id);
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await sb.from("avisos_evaluados").select("aviso_id, veredicto_20").in("aviso_id", ids.slice(i, i + 300)).order("aviso_id").limit(1000);
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as Array<{ aviso_id: string; veredicto_20: string | null }>) v20.set(r.aviso_id, r.veredicto_20);
  }
  for (const cond of ["nuevo", "usado"] as const) {
    const xs = filas.filter((f) => f.cond === cond && v20.has(f.id));
    const nocheC = xs.filter((f) => v20.get(f.id) === "COMPRAR").length, hoyC = xs.filter((f) => f.c.p20?.v === "COMPRAR").length;
    const salen = xs.filter((f) => v20.get(f.id) === "COMPRAR" && f.c.p20?.v !== "COMPRAR").length, entran = xs.filter((f) => v20.get(f.id) !== "COMPRAR" && f.c.p20?.v === "COMPRAR").length;
    console.log(`noche contra hoy (${cond}s con fila, mismo pie y tasa, distinto arriendo): la noche ${fmt(nocheC)} Comprar · hoy ${fmt(hoyC)} · salen ${fmt(salen)} · entran ${fmt(entran)}`);
  }

  // ── B ──
  console.log("\n## B · el sesgo del pie (regla del 23-nov con cada pie, tasa del mapa)");
  console.log(tablaMd(["pie", "nuevos (proyectos)", "usados", "TIR g 1 % mediana de los nuevos", "de los usados"], [10, 15, 20, 30].map((p) => {
    const r: Regla = (f) => pasa23(f.c[`p${p}`]);
    const x = cuenta(r);
    return [`${p} %`, `${fmt(x.n)} (${fmt(x.p)})`, fmt(x.u), pf(med(nuevos.map((f) => f.c[`p${p}`]?.t1 ?? NaN))), pf(med(usados.map((f) => f.c[`p${p}`]?.t1 ?? NaN)))];
  })));

  // ── C ──
  console.log("\n## C · solo el activo");
  const hoy = res.get(REGLAS[0][0])!.set, r23 = res.get(REGLAS[2][0])!.set;
  const reglasC = REGLAS.filter(([k]) => k.startsWith("C"));
  console.log(tablaMd(["regla", "nuevos (proyectos)", "usados", "coinciden con hoy", "coinciden con 23-nov", "se pagan solos con pie 20 %", "piden al mes los que no: mediana · p75 · p90"], reglasC.map(([k, r]) => {
    const x = res.get(k)!;
    const xs = filas.filter(r);
    const neg = xs.filter((f) => (f.c.p20?.f ?? 0) < 0).map((f) => -(f.c.p20!.f!));
    return [k, `${fmt(x.n)} (${fmt(x.p)})`, fmt(x.u), fmt([...x.set].filter((id) => hoy.has(id)).length), fmt([...x.set].filter((id) => r23.has(id)).length), fmt(xs.filter((f) => (f.c.p20?.f ?? -1) >= 0).length), `${$(med(neg))} · ${$(q(neg, 0.75))} · ${$(q(neg, 0.9))}`];
  })));
  // Por comuna y por tramo de precio, para C1 y cada margen de C2 (más hoy y 23-nov de referencia).
  const reglasTabla = [REGLAS[0], REGLAS[2], ...reglasC];
  const corto = (k: string) => k.split(" (")[0].split(",")[0].replace("C2 · sin crédito", "C2").replace(" (margen", "");
  for (const [titulo, clave] of [["comuna", (f: FilaActivo) => f.comuna], ["tramo de precio", (f: FilaActivo) => tramoPrecio(f.precioUF)]] as const) {
    const grupos = [...new Set(filas.map(clave))].sort((a, b) => (titulo === "comuna" ? filas.filter((f) => clave(f) === b).length - filas.filter((f) => clave(f) === a).length : a.localeCompare(b)));
    console.log(`\n**C por ${titulo}** (nuevos (proyectos) / usados)`);
    console.log(tablaMd([titulo, "avisos", ...reglasTabla.map(([k]) => corto(k) + (k.includes("margen") ? ` +${k.match(/margen ([\d,]+)/)![1]}` : ""))], grupos.map((g) => {
      const xs = filas.filter((f) => clave(f) === g);
      return [g, fmt(xs.length), ...reglasTabla.map(([, r]) => { const n = xs.filter((f) => f.cond === "nuevo" && r(f)); return `${fmt(n.length)} (${fmt(new Set(n.map((f) => f.proyecto)).size)}) / ${fmt(xs.filter((f) => f.cond === "usado" && r(f)).length)}`; })];
    })));
  }

  // ── D ──
  console.log("\n## D · estabilidad: Comprar que se dan vuelta");
  const hoyV = (c: Corrida | null | undefined) => c?.v === "COMPRAR";
  const c2 = (m: number) => (c: Corrida | null | undefined, k: "t1" | "t1vMas" | "t1vMenos" = "t1") => !!c && c[k] != null && (c[k] as number) >= tasa + m;
  type Shock = { base: Regla; menos: Regla; mas: Regla };
  const shocks: Array<[string, Shock, Shock]> = [
    ["hoy", { base: (f) => hoyV(f.c.p20), menos: (f) => hoyV(f.c.a90), mas: (f) => hoyV(f.c.a110) }, { base: (f) => hoyV(f.c.p20), menos: (f) => hoyV(f.c.p20), mas: (f) => hoyV(f.c.p20) }],
    ["23-nov / C1", { base: (f) => pasa23(f.c.p20), menos: (f) => pasa23(f.c.a90), mas: (f) => pasa23(f.c.a110) }, { base: (f) => pasa23(f.c.p20), menos: (f) => !!f.c.p20 && f.c.p20.t1vMenos != null && f.c.p20.t1vMenos >= UMBRAL && !f.c.p20.grave, mas: (f) => !!f.c.p20 && f.c.p20.t1vMas != null && f.c.p20.t1vMas >= UMBRAL && !f.c.p20.grave }],
    ...MARGENES.map((m) => [`C2 margen ${fmt(m, 1)}`, { base: (f: FilaActivo) => c2(m)(f.c.p100), menos: (f: FilaActivo) => c2(m)(f.c.u90), mas: (f: FilaActivo) => c2(m)(f.c.u110) }, { base: (f: FilaActivo) => c2(m)(f.c.p100), menos: (f: FilaActivo) => c2(m)(f.c.p100, "t1vMenos"), mas: (f: FilaActivo) => c2(m)(f.c.p100, "t1vMas") }] as [string, Shock, Shock]),
  ];
  const filasD: (string | number)[][] = [];
  for (const [k, arr, vta] of shocks) {
    for (const t of TRAMOS_M2) {
      const xs = filas.filter((f) => tramoM2(f.m2) === t);
      const base = xs.filter(arr.base);
      const sale = (s: Shock) => base.filter((f) => !s.menos(f)).length;
      const entra = (s: Shock) => xs.filter((f) => !s.base(f) && s.mas(f)).length;
      filasD.push([k, t, fmt(base.length), `${fmt(sale(arr))} (${pct(sale(arr), base.length)})`, fmt(entra(arr)), `${fmt(sale(vta))} (${pct(sale(vta), base.length)})`, fmt(entra(vta))]);
    }
  }
  console.log(tablaMd(["regla", "tamaño", "Comprar", "arriendo −10 %: salen", "arriendo +10 %: entran", "venta −10 %: salen", "venta +10 %: entran"], filasD));
  console.log("(«hoy» no mira el valor de venta del medio: con la venta ±10 % no se da vuelta ninguno por construcción. «23-nov / C1» con pie 20 % y tasa del mapa.)");

  // ── E ──
  console.log("\n## E · lo que piden al mes contra su arriendo (pie 20 %)");
  const ratio = (f: FilaActivo) => (f.c.p20?.f != null && f.c.p20.f < 0 ? -f.c.p20.f / f.arr : 0);
  const reglasE = [REGLAS[4], ...reglasC.slice(1)];
  console.log(tablaMd(["regla", "Comprar", "piden > 20 % del arriendo", "> 30 %", "> 50 %", "con señal grave de hoy (CoC severo o sobreprecio con flujo)", "propuesta: > 30 % o sobreprecio con flujo"], reglasE.map(([k, r]) => {
    const xs = filas.filter(r);
    return [corto(k) + (k.includes("margen") ? ` +${k.match(/margen ([\d,]+)/)![1]}` : ""), fmt(xs.length), fmt(xs.filter((f) => ratio(f) > 0.2).length), fmt(xs.filter((f) => ratio(f) > 0.3).length), fmt(xs.filter((f) => ratio(f) > 0.5).length), fmt(xs.filter((f) => f.c.p20?.grave).length), fmt(xs.filter((f) => ratio(f) > 0.3 || f.c.p20?.grave).length)];
  })));

  // ── F ──
  console.log("\n## F · la capa del financiamiento (medianas de los Comprar de cada regla; tasa del mapa)");
  for (const [k, r] of reglasE) {
    const xs = filas.filter(r);
    console.log(`\n**${corto(k)}${k.includes("margen") ? ` +${k.match(/margen ([\d,]+)/)![1]}` : ""}** (${fmt(xs.length)} Comprar)`);
    console.log(tablaMd(["pie", "pone al mes (mediana)", "se pagan solos", "TIR de su plata, pesimista (g 1 %)", "normal (g 3 %)"], [10, 15, 20, 30].map((p) => {
      const cs = xs.map((f) => f.c[`p${p}`]).filter((c): c is Corrida => !!c);
      return [`${p} %`, $(med(cs.map((c) => -(c.f ?? 0)))), pct(cs.filter((c) => (c.f ?? -1) >= 0).length, cs.length), pf(med(cs.map((c) => c.t1 ?? NaN))), pf(med(cs.map((c) => c.t3 ?? NaN)))];
    })));
  }

  // ── G ──
  console.log("\n## G · el IVA: nuevos de entrega inmediata con precio más bajo");
  const inm = nuevos.filter((f) => f.entrega === "inmediata");
  const gC1 = (c?: Corrida | null) => pasa23(c);
  const gC2 = (m: number) => (c?: Corrida | null) => !!c && c.t1 != null && c.t1 >= tasa + m;
  const filasG: (string | number)[][] = [];
  for (const [et, s, ss, su] of [["precio de lista", "p20", "sub", "p100"], ["precio −6 %", "iva6", "iva6s", "iva6u"], ["precio −10 %", "iva10", "iva10s", "iva10u"]] as const) {
    const proyN = (xs: FilaActivo[]) => `${fmt(xs.length)} (${fmt(new Set(xs.map((f) => f.proyecto)).size)})`;
    filasG.push([et, fmt(inm.length), proyN(inm.filter((f) => gC1(f.c[s]))), proyN(inm.filter((f) => gC1(f.c[ss] ?? f.c[s]))), ...MARGENES.map((m) => proyN(inm.filter((f) => gC2(m)(f.c[su]))))]);
  }
  console.log(tablaMd(["precio", "nuevos inmediatos", "C1 sin subsidio", "C1 con subsidio", ...MARGENES.map((m) => `C2 +${fmt(m, 1)}`)], filasG));
}
main().catch((e) => { console.error(e); process.exit(1); });
