// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA NUEVA DE COMPRAR · 05 · LAS TABLAS CON MOTOR (12-dic-2026; docs/motor/regla-comprar-medicion.md). Sin base: lee los dos
// JSON locales (01-universo.ts y 03-motor.ts) y arma los puntos 3 (las dos TIR), 4 (informe en vivo contra el mapa), 5 (los
// frenos del gate 1) y 8 (las diez fichas, con semilla fija).
// Uso: node --import tsx scripts/analisis/regla-comprar/05-tablas-motor.ts <universo.json> <motor.json>
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { muestraConSemilla } from "../motor-nuevos/comun";
import type { FilaUniverso } from "./01-universo";
import type { SalidaMotor } from "./03-motor";

const VEREDICTO_DE_NIVEL: Record<string, string> = { Comprar: "COMPRAR", Ajustar: "AJUSTA SUPUESTOS", "No conviene": "BUSCAR OTRA" };
const SEMILLA = 20261212;
const fmt = (n: number | null | undefined, d = 0) => (n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pct = (a: number, b: number) => (b > 0 ? `${fmt((a / b) * 100, 1)} %` : "—");
const tabla = (cab: string[], filas: (string | number)[][]) => [`| ${cab.join(" | ")} |`, `| ${cab.map(() => "---").join(" | ")} |`, ...filas.map((f) => `| ${f.join(" | ")} |`)].join("\n");
function cuantil(xs: number[], q: number): number | null {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return null;
  const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}
const num = (v: unknown): number | null => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);

function main() {
  const [u, mo] = process.argv.slice(2);
  const { filas } = JSON.parse(readFileSync(u, "utf8")) as { filas: FilaUniverso[] };
  const motor = JSON.parse(readFileSync(mo, "utf8")) as { calculadoAt: string; cfg: { uf: number; tasa: number }; muestra: string[]; filas: SalidaMotor[] };
  const M = new Map(motor.filas.map((x) => [x.id, x]));
  const nivel = (f: FilaUniverso) => (f.ae.nivel_activo as string | null) ?? "sin nivel";
  const usados = filas.filter((f) => f.condicion === "usado" && f.enMapa20);
  const out: string[] = [`Motor en vivo: ${motor.calculadoAt}, UF ${fmt(motor.cfg.uf)}, tasa ${fmt(motor.cfg.tasa, 2)} %. Con error: ${fmt(motor.filas.filter((x) => x.error).length)} de ${fmt(motor.filas.length)}.`];

  // Control: el motor en vivo contra la noche (mismo pie, mismo plazo).
  for (const pie of [20, 30] as const) {
    const xs = usados.filter((f) => M.get(f.id)?.[pie === 20 ? "p20" : "p30"]);
    const igual = xs.filter((f) => M.get(f.id)![pie === 20 ? "p20" : "p30"]!.veredicto === f.ae[`veredicto_${pie}`]).length;
    out.push(`Control pie ${pie}: el veredicto en vivo es el de la noche en ${fmt(igual)} de ${fmt(xs.length)} (${pct(igual, xs.length)}).`);
  }

  // ── 3 · Las dos TIR ──
  const mu = motor.muestra.map((id) => M.get(id)).filter((x): x is SalidaMotor => !!x?.tir);
  const filas3: (string | number)[][] = [];
  for (const g of ["g1", "g3", "g5"]) {
    const sc = mu.map((x) => x.tir!.sinCredito[g]).filter((v): v is number => v != null);
    const pc = mu.map((x) => x.tir!.pie20[g]).filter((v): v is number => v != null);
    const d = mu.map((x) => (x.tir!.pie20[g] ?? NaN) - (x.tir!.sinCredito[g] ?? NaN)).filter(Number.isFinite);
    filas3.push([g.replace("g", "") + " %", `${fmt(cuantil(sc, 0.5), 2)} % (${fmt(cuantil(sc, 0.1), 2)} a ${fmt(cuantil(sc, 0.9), 2)})`, `${fmt(cuantil(pc, 0.5), 2)} % (${fmt(cuantil(pc, 0.1), 2)} a ${fmt(cuantil(pc, 0.9), 2)})`,
      `${fmt(cuantil(d, 0.5), 2)} · ${fmt(cuantil(d, 0.1), 2)} · ${fmt(cuantil(d, 0.9), 2)}`]);
  }
  const pes = mu.map((x) => x.tir!.pie20.g1);
  const bajo5 = pes.filter((v) => v != null && v < 5).length, neg = pes.filter((v) => v != null && v < 0).length, nulas = pes.filter((v) => v == null).length;
  const pesSC = mu.map((x) => x.tir!.sinCredito.g1);
  const bajo5SC = pesSC.filter((v) => v != null && v < 5).length;
  out.push(`#### 3 · Las dos TIR (muestra de ${mu.length} Comprar de la regla, semilla ${SEMILLA}; mediana, p10 a p90)\n` +
    tabla(["g (escenario)", "TIR del depto sin crédito", "TIR de la plata propia (pie 20 %, 30 años)", "plata propia − sin crédito, en puntos: mediana · p10 · p90"], filas3) +
    `\n\nEn el pesimista (g = 1 %), la de la plata propia queda bajo 5 % en ${fmt(bajo5)} de ${mu.length} (${pct(bajo5, mu.length)}) y negativa en ${fmt(neg)}${nulas ? ` (sin TIR calculable: ${nulas})` : ""}. ` +
    `La del depto sin crédito queda bajo 5 % en ${fmt(bajo5SC)}.`);

  // ── 4 · El informe en vivo contra el mapa con la regla ──
  for (const pie of [20, 30] as const) {
    const k = pie === 20 ? "p20" : "p30";
    const xs = usados.filter((f) => M.get(f.id)?.[k] && nivel(f) !== "sin nivel");
    const distinto = xs.filter((f) => VEREDICTO_DE_NIVEL[nivel(f)] !== M.get(f.id)![k]!.veredicto);
    const tr = ["Comprar", "Ajustar", "No conviene"].map((n) => [n, ...["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"].map((v) => fmt(xs.filter((f) => nivel(f) === n && M.get(f.id)![k]!.veredicto === v).length))]);
    out.push(`#### 4 · Informe en vivo (pie ${pie}, 30 años) contra la regla: dirían otra cosa ${fmt(distinto.length)} de ${fmt(xs.length)} (${pct(distinto.length, xs.length)})\n` +
      tabla(["mapa con la regla \\ informe", "COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"], tr));
  }

  // ── 5 · Los frenos del gate 1 sobre los Comprar de la regla (pie 20) ──
  const comprar = usados.filter((f) => nivel(f) === "Comprar" && M.get(f.id)?.p20);
  const BRAZOS: [string, string][] = [["flujoSevero", "flujo negativo sobre la mitad del dividendo"], ["cocSevero", "retorno sobre el pie bajo −30 %"], ["breakEvenImposible", "tasa de equilibrio imposible"], ["sobreprecioComunalConFlujo", "sobreprecio comunal con flujo negativo"]];
  const alguno = comprar.filter((f) => M.get(f.id)!.p20!.gate1.length > 0).length;
  out.push(`#### 5 · Los cuatro brazos del gate 1 en los Comprar de la regla (${fmt(comprar.length)}, pie 20 %, 30 años, motor en vivo)\n` +
    tabla(["brazo", "disparan", "%", "solo ese brazo"], BRAZOS.map(([k, n]) => {
      const xs = comprar.filter((f) => M.get(f.id)!.p20!.gate1.includes(k));
      return [n, fmt(xs.length), pct(xs.length, comprar.length), fmt(xs.filter((f) => M.get(f.id)!.p20!.gate1.length === 1).length)];
    })) + `\n\nAl menos un brazo: ${fmt(alguno)} (${pct(alguno, comprar.length)}). Con pie 30: ${fmt(comprar.filter((f) => (M.get(f.id)!.p30?.gate1.length ?? 0) > 0).length)}.`);

  // ── 8 · Diez fichas ──
  const codigo = (f: FilaUniverso) => f.id;
  const ficha = (f: FilaUniverso, grupo: string) => {
    const x = M.get(f.id)!.p20!;
    const precio = num(f.ae.precio_uf)!, arr = x.arriendo;
    const bruto = (arr * 12) / (precio * motor.cfg.uf) * 100;
    const pones = x.flujo < 0 ? `Pones $${fmt(-x.flujo)} al mes` : `Te sobran $${fmt(x.flujo)} al mes`;
    return [grupo, codigo(f), f.comuna, `${f.dormitorios}D · ${fmt(f.m2)} m²`, `UF ${fmt(precio)}`, `${f.ae.veredicto_20} · ${f.ae.score_20} → ${nivel(f)}`,
      `$${fmt(arr)}`, `${fmt(bruto, 1)} %`, `$${fmt(x.egresos)} (dividendo $${fmt(x.dividendo)}, GGCC $${fmt(x.gastosComunes)})`, pones,
      nivel(f) === "Ajustar" ? (num(f.ae.rebaja_comprar_pct) != null ? `conviene desde UF ${fmt(precio * (1 - num(f.ae.rebaja_comprar_pct)! / 100))} (−${fmt(num(f.ae.rebaja_comprar_pct), 1)} %)` : "rebaja sobre 15 %") : "—",
      `${fmt(num(f.ae.g_empate), 2)} % · ${fmt(num(f.ae.g_pesimista), 2)} %`];
  };
  const elegir = (xs: FilaUniverso[], n: number, s: number) => muestraConSemilla(xs.filter((f) => M.get(f.id)?.p20).sort((a, b) => a.id.localeCompare(b.id)), n, s);
  const grupos: [string, FilaUniverso[]][] = [
    ["Ajustar → Comprar", elegir(usados.filter((f) => f.ae.veredicto_20 === "AJUSTA SUPUESTOS" && nivel(f) === "Comprar"), 3, SEMILLA)],
    ["Comprar → Ajustar", elegir(usados.filter((f) => f.ae.veredicto_20 === "COMPRAR" && nivel(f) === "Ajustar"), 3, SEMILLA + 1)],
    ["Comprar que pone más de $100.000", elegir(usados.filter((f) => nivel(f) === "Comprar" && (num(f.ae.flujo_20) ?? 0) < -100_000), 2, SEMILLA + 2)],
    ["nuevo", elegir(filas.filter((f) => f.condicion === "nuevo" && nivel(f) === "Comprar"), 2, SEMILLA + 3)],
  ];
  out.push("#### 8 · Diez fichas (los ids; el código F se le pone al escribir el documento)\n" +
    tabla(["grupo", "aviso", "comuna", "tipología", "precio", "mapa hoy → regla", "arriendo", "rinde al año (bruto)", "costo mensual", "lo que pones", "precio objetivo", "g de empate · pesimista"], grupos.flatMap(([g, xs]) => xs.map((f) => ficha(f, g)))));
  console.log(out.join("\n\n"));
}

main();
