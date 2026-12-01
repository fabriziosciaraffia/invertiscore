// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 8 · LAS TABLAS (01-dic-2026). Lee out/34-anexo8-*.json; no toca la base.
// Comprar con C2 margen 0,5 = TIR sin deuda a 10 años ≥ tasa del mapa + 0,5 (4,6 %), con el g de cada variante.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { cuantil, fmt, pct, tablaMd } from "./comun";
import { gDeComuna, gsPorComuna, type FilaAnexo8 } from "./34-anexo8-plusvalia-comuna";

const DIR = "scripts/analisis/motor-nuevos/out";
const partes = readdirSync(DIR).filter((n) => /^34-anexo8-\d+\.json$/.test(n)).map((n) => JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { umbral: number; filas: FilaAnexo8[] });
const umbral = partes[0].umbral;
const filas = partes.flatMap((p) => p.filas);
const { porComuna, rm } = gsPorComuna();
const VARS = [["a", "a) 1 % parejo (hoy)"], ["b", "b) 1 % + diferencial desde 2016"], ["c", "c) desde 2019 (estrés)"], ["d", "d) 3 % + diferencial"]] as const;
const pasa = (f: FilaAnexo8, v: string) => { const t = f.t[v]; return t != null && t >= umbral; };
const hoy = (f: FilaAnexo8) => f.vHoy === "COMPRAR";
const sola = (f: FilaAnexo8) => f.f20 != null && f.f20 >= 0;
const proyectos = (xs: FilaAnexo8[]) => new Set(xs.map((f) => f.proyecto)).size;
const p = (s: string) => console.log(s);

p(`universo: ${fmt(filas.length)} (nuevos ${fmt(filas.filter((f) => f.cond === "nuevo").length)}, usados ${fmt(filas.filter((f) => f.cond === "usado").length)}) · sin fila de plusvalía para su comuna: ${fmt(filas.filter((f) => f.sinComuna).length)} · umbral ${umbral} %`);
const control = filas.filter((f) => f.t.a != null && f.t1a7 != null);
p(`control g 1 % contra el anexo 7: ${fmt(control.filter((f) => Math.abs(f.t.a! - f.t1a7!) <= 0.051).length)} de ${fmt(control.length)} a menos de 0,05 punto · Comprar C2 +0,5 con la t1 del anexo 7: nuevos ${fmt(filas.filter((f) => f.cond === "nuevo" && f.t1a7 != null && f.t1a7 >= umbral).length)}, usados ${fmt(filas.filter((f) => f.cond === "usado" && f.t1a7 != null && f.t1a7 >= umbral).length)}`);

// ── El g de cada variante por comuna ──
p("\n### El g por comuna");
p(`RM, reventa a reventa a 5 años: desde 2016 ${fmt(rm.r2016 * 100, 2)} %, desde 2019 ${fmt(rm.r2019 * 100, 2)} % · primera venta a reventa desde 2016 ${fmt(rm.p2016 * 100, 2)} %`);
const comunas = [...new Set(filas.map((f) => f.comuna))].sort((x, y) => filas.filter((f) => f.comuna === y).length - filas.filter((f) => f.comuna === x).length);
p(tablaMd(["comuna", "avisos", "pares desde 2016", "diferencial bruto", "diferencial usado (mezcla y tope)", "g (b)", "pares desde 2019", "g (c)", "g (d)", "dif. primera venta (nuevos)"],
  comunas.map((c) => { const g = gDeComuna(porComuna, c); const n = filas.filter((f) => f.comuna === c).length;
    return g ? [c, fmt(n), fmt(g.pares2016), `${fmt(g.difBruto * 100, 2)}`, `${fmt(g.dif * 100, 2)}`, `${fmt(g.gB * 100, 2)} %`, fmt(g.pares2019), `${fmt(g.gC * 100, 2)} %`, `${fmt(g.gD * 100, 2)} %`, `${fmt(g.difPrimera * 100, 2)} (${fmt(g.paresPrimera2016)} pares)`] : [c, fmt(n), "sin fila", "", "", "", "", "", "", ""]; })));

// ── 1 y 2. Comprar por variante ──
p("\n### Comprar por variante (C2 margen 0,5)");
const filaVar = (v: string, label: string) => {
  const si = filas.filter((f) => pasa(f, v));
  const nu = si.filter((f) => f.cond === "nuevo"), us = si.filter((f) => f.cond === "usado");
  const entranA = si.filter((f) => !pasa(f, "a")).length, salenA = filas.filter((f) => pasa(f, "a") && !pasa(f, v)).length;
  const entranH = si.filter((f) => !hoy(f)).length, salenH = filas.filter((f) => hoy(f) && !pasa(f, v)).length;
  return [label, `${fmt(nu.length)} (${fmt(proyectos(nu))})`, fmt(us.length), v === "a" ? "—" : `+${fmt(entranA)} / −${fmt(salenA)}`, `+${fmt(entranH)} / −${fmt(salenH)}`, `${fmt(si.filter(sola).length)} (${pct(si.filter(sola).length, si.length)})`];
};
p(tablaMd(["variante", "nuevos (proyectos)", "usados", "frente a (a): entran / salen", "frente al mapa de hoy: entran / salen", "se pagan solos con pie 20 %"],
  [["mapa de hoy (veredicto del motor, pie 20 %)", `${fmt(filas.filter((f) => hoy(f) && f.cond === "nuevo").length)} (${fmt(proyectos(filas.filter((f) => hoy(f) && f.cond === "nuevo")))})`, fmt(filas.filter((f) => hoy(f) && f.cond === "usado").length), "", "", `${fmt(filas.filter((f) => hoy(f) && sola(f)).length)} (${pct(filas.filter((f) => hoy(f) && sola(f)).length, filas.filter(hoy).length)})`],
   ...VARS.map(([v, l]) => filaVar(v, l))]));

p("\n### Por comuna: usados Comprar (nuevos entre paréntesis)");
p(tablaMd(["comuna", "avisos", "hoy", ...VARS.map(([, l]) => l)],
  comunas.map((c) => { const x = filas.filter((f) => f.comuna === c); const n = (fx: (f: FilaAnexo8) => boolean) => `${fmt(x.filter((f) => f.cond === "usado" && fx(f)).length)} (${fmt(x.filter((f) => f.cond === "nuevo" && fx(f)).length)})`;
    return [c, fmt(x.length), n(hoy), ...VARS.map(([v]) => n((f) => pasa(f, v)))]; })));

// ── 3. g de empate ──
p("\n### g de empate (el crecimiento anual que necesita para pasar C2 margen 0,5)");
const resumenG = (x: FilaAnexo8[]) => {
  const gs = x.map((f) => f.gEmpate).filter((g): g is number => g != null);
  const sinAlcance = x.filter((f) => f.gEmpate == null).length;
  return [fmt(x.length), `${fmt(cuantil(gs, 0.25), 1)} · ${fmt(cuantil(gs, 0.5), 1)} · ${fmt(cuantil(gs, 0.75), 1)}`, ...[0, 1, 2, 3].map((g) => fmt(x.filter((f) => f.gEmpate != null && f.gEmpate <= g).length)), fmt(sinAlcance)];
};
const cabG = ["avisos", "g de empate p25 · mediana · p75 (%)", "pasan con g 0 %", "con 1 %", "con 2 %", "con 3 %", "no pasan ni con 25 %"];
p(tablaMd(["", ...cabG], [["usados", ...resumenG(filas.filter((f) => f.cond === "usado"))], ["nuevos", ...resumenG(filas.filter((f) => f.cond === "nuevo"))], ["todos", ...resumenG(filas)]]));
p("\nusados por comuna:");
p(tablaMd(["comuna", ...cabG], comunas.map((c) => [c, ...resumenG(filas.filter((f) => f.comuna === c && f.cond === "usado"))])));
p("\nnuevos por comuna (comunas con 20 o más nuevos):");
p(tablaMd(["comuna", ...cabG], comunas.filter((c) => filas.filter((f) => f.comuna === c && f.cond === "nuevo").length >= 20).map((c) => [c, ...resumenG(filas.filter((f) => f.comuna === c && f.cond === "nuevo"))])));

// ── 4. Diez que entran y diez que salen con (b) ──
const ficha = (f: FilaAnexo8) => { const g = gDeComuna(porComuna, f.comuna)!;
  return [f.comuna, f.cond, `UF ${fmt(f.precioUF)}`, `${fmt(f.m2, 1)} m² · ${f.dorms}D`, `UF ${fmt(f.base)} (${f.medio})`, `${fmt(f.t.a, 2)} %`, `${fmt(g.gB * 100, 2)} %`, `${fmt(f.t.b, 2)} %`, `${fmt(f.gEmpate, 2)} %`, f.vHoy ?? "—", fmt(f.f20)]; };
const cabF = ["comuna", "condición", "precio", "superficie", "valor base (medio)", "TIR sin deuda (a)", "g (b)", "TIR sin deuda (b)", "g de empate", "veredicto de hoy", "flujo pie 20 %"];
const entranB = filas.filter((f) => pasa(f, "b") && !pasa(f, "a"));
const salenB = filas.filter((f) => pasa(f, "a") && !pasa(f, "b"));
const muestra = (xs: FilaAnexo8[]) => [...xs].sort((x, y) => x.id.localeCompare(y.id)).filter((_, i, arr) => i % Math.max(1, Math.floor(arr.length / 10)) === 0).slice(0, 10);
p(`\n### Con (b): entran ${fmt(entranB.length)} y salen ${fmt(salenB.length)} frente a (a). Por comuna: entran ${JSON.stringify(Object.fromEntries(Object.entries(contar(entranB)).slice(0, 8)))} · salen ${JSON.stringify(Object.fromEntries(Object.entries(contar(salenB)).slice(0, 8)))}`);
p("\nDiez que entran:"); p(tablaMd(cabF, muestra(entranB).map(ficha)));
p("\nDiez que salen:"); p(tablaMd(cabF, muestra(salenB).map(ficha)));
function contar(xs: FilaAnexo8[]) { const o: Record<string, number> = {}; for (const f of xs) o[f.comuna] = (o[f.comuna] ?? 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1])); }

// ── 6. Nuevos con el diferencial de primera venta a reventa ──
const nuevos = filas.filter((f) => f.cond === "nuevo");
p("\n### Nuevos: el diferencial de la comuna con reventa a reventa (como los usados) o con primera venta a reventa");
p(tablaMd(["variante", "con el diferencial de reventa a reventa", "con el de primera venta a reventa", "entran / salen al cambiar"],
  [["b) 1 % + diferencial", `${fmt(nuevos.filter((f) => pasa(f, "b")).length)} (${fmt(proyectos(nuevos.filter((f) => pasa(f, "b"))))})`, `${fmt(nuevos.filter((f) => pasa(f, "bn")).length)} (${fmt(proyectos(nuevos.filter((f) => pasa(f, "bn"))))})`, `+${fmt(nuevos.filter((f) => pasa(f, "bn") && !pasa(f, "b")).length)} / −${fmt(nuevos.filter((f) => pasa(f, "b") && !pasa(f, "bn")).length)}`],
   ["d) 3 % + diferencial", `${fmt(nuevos.filter((f) => pasa(f, "d")).length)} (${fmt(proyectos(nuevos.filter((f) => pasa(f, "d"))))})`, `${fmt(nuevos.filter((f) => pasa(f, "dn")).length)} (${fmt(proyectos(nuevos.filter((f) => pasa(f, "dn"))))})`, `+${fmt(nuevos.filter((f) => pasa(f, "dn") && !pasa(f, "d")).length)} / −${fmt(nuevos.filter((f) => pasa(f, "d") && !pasa(f, "dn")).length)}`]]));
p("nuevos Comprar por comuna, (b) · (b) con primera venta · (d) · (d) con primera venta:");
p(tablaMd(["comuna", "nuevos", "(b)", "(b) primera", "(d)", "(d) primera"], comunas.filter((c) => nuevos.some((f) => f.comuna === c)).map((c) => { const x = nuevos.filter((f) => f.comuna === c); return [c, fmt(x.length), fmt(x.filter((f) => pasa(f, "b")).length), fmt(x.filter((f) => pasa(f, "bn")).length), fmt(x.filter((f) => pasa(f, "d")).length), fmt(x.filter((f) => pasa(f, "dn")).length)]; })));
