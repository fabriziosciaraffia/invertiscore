// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 9 · LAS TABLAS (02-dic-2026). Lee out/34-anexo8-*.json (g de empate) y out/37-anexo9-*.json (rebaja); no toca la base.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { cuantil, fmt, pct, tablaMd } from "./comun";
import type { FilaAnexo8 } from "./34-anexo8-plusvalia-comuna";
import { frenos, gsDe, nivel, type FilaAnexo9, type Freno, type Nivel } from "./37-anexo9-regla";

const DIR = "scripts/analisis/motor-nuevos/out";
const leer = <T>(re: RegExp) => readdirSync(DIR).filter((n) => re.test(n)).flatMap((n) => (JSON.parse(readFileSync(`${DIR}/${n}`, "utf8")) as { filas: T[] }).filas);
const filas = leer<FilaAnexo8>(/^34-anexo8-\d+\.json$/);
const rebaja = new Map(leer<FilaAnexo9>(/^37-anexo9-\d+\.json$/).map((r) => [r.id, r]));
const fr = frenos();
const p = (s: string) => console.log(s);
const NIVELES: Nivel[] = ["Comprar", "Ajustar", "No conviene"];
const HOY = ["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"] as const;
const nombreHoy = (v: string | null) => (v === "COMPRAR" ? "Comprar" : v === "AJUSTA SUPUESTOS" ? "Ajusta supuestos" : v === "BUSCAR OTRA" ? "Buscar otra" : "sin veredicto");
const proyectos = (xs: FilaAnexo8[]) => new Set(xs.map((f) => f.proyecto)).size;
const sola = (f: FilaAnexo8) => f.f20 != null && f.f20 >= 0;
const niv = new Map(filas.map((f) => [f.id, nivel(f, fr, "mitad")]));
const N = (f: FilaAnexo8) => niv.get(f.id)!;

p(`universo: ${fmt(filas.length)} · rebajas calculadas: ${fmt(rebaja.size)} (Ajustar con el freno a la mitad: ${fmt(filas.filter((f) => N(f) === "Ajustar").length)})`);

// ── 2. El freno ──
p("\n### El freno por comuna (diferencial negativo desde 2016 con 300 pares o más)");
const conFreno = [...fr.entries()].filter(([, v]) => v.suma.mitad !== 0);
p(tablaMd(["fila del JSON", "pares desde 2016", "diferencial contra la RM", "freno a la mitad", "g pesimista", "g normal", "freno completo"],
  conFreno.map(([k, v]) => [k, fmt(v.pares), `${fmt(v.dif, 2)} pt`, `${fmt(v.suma.mitad, 2)} pt`, `${fmt(1 + v.suma.mitad, 2)} %`, `${fmt(3 + v.suma.mitad, 2)} %`, `${fmt(v.suma.completo, 2)} pt`])));
const cerca = [...fr.entries()].filter(([, v]) => v.dif < 0 && v.suma.mitad === 0 && v.pares >= 50).sort((a, b) => a[1].dif - b[1].dif);
p(`diferencial negativo con menos de 300 pares (sin freno): ${cerca.map(([k, v]) => `${k} ${fmt(v.dif, 2)} (${v.pares})`).join(" · ")}`);

// ── 1. Niveles ──
p("\n### Niveles con la regla (freno a la mitad)");
const fila = (xs: FilaAnexo8[], etiqueta: string) => [etiqueta, ...NIVELES.map((n) => { const u = xs.filter((f) => f.cond === "usado" && N(f) === n), nu = xs.filter((f) => f.cond === "nuevo" && N(f) === n); return `${fmt(u.length)} · ${fmt(nu.length)} (${fmt(proyectos(nu))})`; })];
p(tablaMd(["", ...NIVELES.map((n) => `${n}: usados · nuevos (proyectos)`)], [fila(filas, "regla")]));
p(tablaMd(["mapa de hoy", "usados · nuevos (proyectos)"], [...HOY, null].map((h) => { const x = filas.filter((f) => (h ? f.vHoy === h : !HOY.includes(f.vHoy as never))); const nu = x.filter((f) => f.cond === "nuevo"); return [nombreHoy(h), `${fmt(x.filter((f) => f.cond === "usado").length)} · ${fmt(nu.length)} (${fmt(proyectos(nu))})`]; })));
p("\nDe dónde a dónde (filas: el mapa de hoy; columnas: la regla). Usados · nuevos:");
p(tablaMd(["mapa de hoy", ...NIVELES, "total"], [...HOY, null].map((h) => { const x = filas.filter((f) => (h ? f.vHoy === h : !HOY.includes(f.vHoy as never)));
  return [nombreHoy(h), ...NIVELES.map((n) => `${fmt(x.filter((f) => f.cond === "usado" && N(f) === n).length)} · ${fmt(x.filter((f) => f.cond === "nuevo" && N(f) === n).length)}`), `${fmt(x.filter((f) => f.cond === "usado").length)} · ${fmt(x.filter((f) => f.cond === "nuevo").length)}`]; })));
const igual = filas.filter((f) => (f.vHoy === "COMPRAR" && N(f) === "Comprar") || (f.vHoy === "AJUSTA SUPUESTOS" && N(f) === "Ajustar") || (f.vHoy === "BUSCAR OTRA" && N(f) === "No conviene")).length;
p(`mantienen su nivel: ${fmt(igual)} de ${fmt(filas.length)} (${pct(igual, filas.length)}); cambian: ${fmt(filas.length - igual)}`);

p("\n### Por comuna (usados · nuevos)");
const comunas = [...new Set(filas.map((f) => f.comuna))].sort((a, b) => filas.filter((f) => f.comuna === b).length - filas.filter((f) => f.comuna === a).length);
p(tablaMd(["comuna", "avisos", "g pesimista · normal", "hoy Comprar", "regla Comprar", "regla Ajustar", "regla No conviene", "pierden Comprar", "ganan Comprar"],
  comunas.map((c) => { const x = filas.filter((f) => f.comuna === c); const g = gsDe(fr, c, "mitad"); const u = (fx: (f: FilaAnexo8) => boolean) => `${fmt(x.filter((f) => f.cond === "usado" && fx(f)).length)} · ${fmt(x.filter((f) => f.cond === "nuevo" && fx(f)).length)}`;
    return [c, fmt(x.length), `${fmt(g.pes, 2)} · ${fmt(g.normal, 2)} %`, u((f) => f.vHoy === "COMPRAR"), u((f) => N(f) === "Comprar"), u((f) => N(f) === "Ajustar"), u((f) => N(f) === "No conviene"), u((f) => f.vHoy === "COMPRAR" && N(f) !== "Comprar"), u((f) => f.vHoy !== "COMPRAR" && N(f) === "Comprar")]; })));

// ── 3. Los que pierden Comprar ──
const pierden = filas.filter((f) => f.vHoy === "COMPRAR" && N(f) !== "Comprar");
const rb = (xs: FilaAnexo8[]) => xs.map((f) => rebaja.get(f.id)?.rebaja).filter((r): r is number => r != null);
const resumenRebaja = (xs: FilaAnexo8[]) => { const r = rb(xs); const sinR = xs.filter((f) => rebaja.has(f.id) && rebaja.get(f.id)!.rebaja == null).length;
  return [fmt(xs.length), `${fmt(cuantil(r, 0.1), 1)} · ${fmt(cuantil(r, 0.25), 1)} · ${fmt(cuantil(r, 0.5), 1)} · ${fmt(cuantil(r, 0.75), 1)} · ${fmt(cuantil(r, 0.9), 1)}`, `${fmt(r.filter((x) => x <= 5).length)} (${pct(r.filter((x) => x <= 5).length, xs.length)})`, `${fmt(r.filter((x) => x <= 10).length)} (${pct(r.filter((x) => x <= 10).length, xs.length)})`, fmt(sinR)]; };
const cabR = ["avisos", "rebaja para Comprar p10 · p25 · mediana · p75 · p90 (%)", "con 5 % o menos", "con 10 % o menos", "ni con 40 %"];
p(`\n### Los que pierden Comprar frente al mapa de hoy: ${fmt(pierden.length)} (usados ${fmt(pierden.filter((f) => f.cond === "usado").length)}, nuevos ${fmt(pierden.filter((f) => f.cond === "nuevo").length)}); van a Ajustar ${fmt(pierden.filter((f) => N(f) === "Ajustar").length)} y a No conviene ${fmt(pierden.filter((f) => N(f) === "No conviene").length)}`);
p(`se pagan solos con pie 20 %: ${fmt(pierden.filter(sola).length)} (${pct(pierden.filter(sola).length, pierden.length)})`);
p(tablaMd(["", ...cabR], [["todos", ...resumenRebaja(pierden)], ["Santiago", ...resumenRebaja(pierden.filter((f) => f.comuna === "Santiago"))], ["otras comunas", ...resumenRebaja(pierden.filter((f) => f.comuna !== "Santiago"))]]));
p(`por comuna: ${JSON.stringify(cuenta(pierden))}`);

// ── 4. La rebaja de los Ajustar ──
const ajustar = filas.filter((f) => N(f) === "Ajustar");
p("\n### Ajustar: la rebaja de precio que los lleva a Comprar");
p(tablaMd(["", ...cabR], [["todos", ...resumenRebaja(ajustar)], ["usados", ...resumenRebaja(ajustar.filter((f) => f.cond === "usado"))], ["nuevos", ...resumenRebaja(ajustar.filter((f) => f.cond === "nuevo"))]]));
p("\npor comuna (10 o más Ajustar):");
p(tablaMd(["comuna", ...cabR], comunas.filter((c) => ajustar.filter((f) => f.comuna === c).length >= 10).map((c) => [c, ...resumenRebaja(ajustar.filter((f) => f.comuna === c))])));
const medios = new Map<string, number>(); for (const f of ajustar) { const r = rebaja.get(f.id); if (r?.rebaja != null) { const k = `${r.medio0} → ${r.medioRebajado}`; medios.set(k, (medios.get(k) ?? 0) + 1); } }
p(`el testigo del valor del medio, antes → con la rebaja: ${JSON.stringify(Object.fromEntries([...medios].sort((a, b) => b[1] - a[1]).slice(0, 8)))}`);

// ── 6. Sensibilidad ──
p("\n### Sensibilidad: el freno a la mitad, completo y sin freno");
const modos: [Freno, string][] = [["mitad", "freno a la mitad (la regla)"], ["completo", "freno completo"], ["sin", "sin freno"]];
p(tablaMd(["variante", ...NIVELES.map((n) => `${n}: usados · nuevos (proyectos)`), "Comprar que se pagan solos"], modos.map(([m, l]) => [l, ...NIVELES.map((n) => { const u = filas.filter((f) => f.cond === "usado" && nivel(f, fr, m) === n), nu = filas.filter((f) => f.cond === "nuevo" && nivel(f, fr, m) === n); return `${fmt(u.length)} · ${fmt(nu.length)} (${fmt(proyectos(nu))})`; }), (() => { const c = filas.filter((f) => nivel(f, fr, m) === "Comprar"); return `${fmt(c.filter(sola).length)} (${pct(c.filter(sola).length, c.length)})`; })()])));

// ── 7. Diez ejemplos por cambio de nivel ──
p("\n### Diez ejemplos de cada cambio de nivel");
const ficha = (f: FilaAnexo8) => { const g = gsDe(fr, f.comuna, "mitad"); const r = rebaja.get(f.id);
  return [f.comuna, f.cond, `UF ${fmt(f.precioUF)}`, `${fmt(f.m2, 1)} m² · ${f.dorms}D`, `UF ${fmt(f.base)} (${f.medio})`, `${fmt(f.t.a, 2)} %`, `${fmt(f.gEmpate, 2)} %`, `${fmt(g.pes, 2)} · ${fmt(g.normal, 2)} %`, r ? (r.rebaja == null ? "más de 40 %" : `${fmt(r.rebaja, 1)} %`) : "—", fmt(f.f20)]; };
const cabF = ["comuna", "condición", "precio", "superficie", "valor base (medio)", "TIR sin deuda con 1 %", "g de empate", "g pesimista · normal", "rebaja para Comprar", "flujo pie 20 %"];
for (const h of HOY) for (const n of NIVELES) {
  const x = filas.filter((f) => f.vHoy === h && N(f) === n);
  const mismo = (h === "COMPRAR" && n === "Comprar") || (h === "AJUSTA SUPUESTOS" && n === "Ajustar") || (h === "BUSCAR OTRA" && n === "No conviene");
  if (mismo || x.length === 0) continue;
  const m = [...x].sort((a, b) => a.id.localeCompare(b.id)).filter((_, i, arr) => i % Math.max(1, Math.floor(arr.length / 10)) === 0).slice(0, 10);
  p(`\n**${nombreHoy(h)} → ${n}** (${fmt(x.length)}: usados ${fmt(x.filter((f) => f.cond === "usado").length)}, nuevos ${fmt(x.filter((f) => f.cond === "nuevo").length)}; por comuna ${JSON.stringify(Object.fromEntries(Object.entries(cuenta(x)).slice(0, 5)))})`);
  p(tablaMd(cabF, m.map(ficha)));
}
function cuenta(xs: FilaAnexo8[]) { const o: Record<string, number> = {}; for (const f of xs) o[f.comuna] = (o[f.comuna] ?? 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1])); }
