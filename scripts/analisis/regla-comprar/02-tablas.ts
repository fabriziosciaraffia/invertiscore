// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA NUEVA DE COMPRAR · 02 · LAS TABLAS SIN MOTOR (12-dic-2026; docs/motor/regla-comprar-medicion.md). Solo lectura.
// Sobre el universo de 01-universo.ts: transiciones (1), el flujo en el perfil (2), informe contra mapa (4, con el veredicto de la
// noche como sustituto del informe), Ajustar con precio objetivo (6), el número de la landing (A), los tres órdenes (B) y los enlaces
// compartidos (C). Lee además activo_comparacion_diaria, config y firmas_compartido (paginado). No escribe en ninguna tabla.
// Uso: node --env-file=.env.local --import tsx scripts/analisis/regla-comprar/02-tablas.ts <universo.json>
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { createServiceClient } from "../../../src/lib/supabase/service";
import type { FilaUniverso } from "./01-universo";

const PAGINA = 1000;
const VEREDICTO_DE_NIVEL: Record<string, string> = { Comprar: "COMPRAR", Ajustar: "AJUSTA SUPUESTOS", "No conviene": "BUSCAR OTRA" };
const CORTES_APORTE = [0, 25_000, 50_000, 75_000, 100_000, 150_000, 200_000, 300_000];
const fmt = (n: number | null | undefined, d = 0) => (n == null || !Number.isFinite(n) ? "—" : n.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pct = (a: number, b: number) => (b > 0 ? `${fmt((a / b) * 100, 1)} %` : "—");
const tabla = (cab: string[], filas: (string | number)[][]) => [`| ${cab.join(" | ")} |`, `| ${cab.map(() => "---").join(" | ")} |`, ...filas.map((f) => `| ${f.join(" | ")} |`)].join("\n");
function cuantil(xs: number[], q: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}
const num = (v: unknown): number | null => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);

async function main() {
  const { filas } = JSON.parse(readFileSync(process.argv[2], "utf8")) as { filas: FilaUniverso[] };
  const sb = createServiceClient();
  const nivel = (f: FilaUniverso) => (f.ae.nivel_activo as string | null) ?? "sin nivel";
  const v20 = (f: FilaUniverso) => (f.ae.veredicto_20 as string | null) ?? "sin veredicto";
  const v30 = (f: FilaUniverso) => (f.ae.veredicto_30 as string | null) ?? "sin veredicto";
  const usados = filas.filter((f) => f.condicion === "usado" && f.enMapa20);
  const nuevos = filas.filter((f) => f.condicion === "nuevo");

  // ── 1 · Transiciones ──
  const out: string[] = [];
  const NIVELES = ["Comprar", "Ajustar", "No conviene", "sin nivel"];
  const VEREDICTOS = ["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"];
  for (const [nombre, xs, ver] of [["usados · pie 20", usados, v20], ["usados · pie 30", filas.filter((f) => f.condicion === "usado" && f.enMapa30), v30], ["nuevos · pie 20", nuevos, v20]] as const) {
    const t = VEREDICTOS.map((v) => [v, ...NIVELES.map((n) => xs.filter((f) => ver(f) === v && nivel(f) === n).length), xs.filter((f) => ver(f) === v).length]);
    t.push(["total", ...NIVELES.map((n) => xs.filter((f) => nivel(f) === n).length), xs.length]);
    const cambian = xs.filter((f) => VEREDICTO_DE_NIVEL[nivel(f)] !== ver(f)).length;
    out.push(`#### 1 · ${nombre} (${fmt(xs.length)} avisos; cambian ${fmt(cambian)}, ${pct(cambian, xs.length)})\n` + tabla(["veredicto del mapa \\ regla", ...NIVELES, "total"], t.map((r) => r.map((c) => (typeof c === "number" ? fmt(c) : c)))));
  }
  // Por comuna (usados del mapa, pie 20).
  const comunas = [...new Set(usados.map((f) => f.comuna))].sort();
  const porComuna = comunas.map((c) => {
    const xs = usados.filter((f) => f.comuna === c);
    const hoy = xs.filter((f) => v20(f) === "COMPRAR").length, regla = xs.filter((f) => nivel(f) === "Comprar").length;
    const ambos = xs.filter((f) => v20(f) === "COMPRAR" && nivel(f) === "Comprar").length;
    return [c, xs.length, hoy, regla, regla - hoy, ambos, hoy - ambos, regla - ambos] as (string | number)[];
  }).sort((a, b) => Number(b[3]) - Number(a[3]));
  out.push("#### 1 · Por comuna (usados del mapa, pie 20)\n" + tabla(["comuna", "avisos", "Comprar hoy", "Comprar regla", "diferencia", "en los dos", "salen", "entran"], porComuna.map((r) => r.map((c) => (typeof c === "number" ? fmt(c) : c)))));

  // Estabilidad: activo_comparacion_diaria noche a noche.
  const { data: dias, error: eDias } = await sb.from("activo_comparacion_diaria").select("fecha, avisos, cambian, por_nivel").gte("fecha", "2026-12-02").order("fecha").limit(400);
  if (eDias) throw new Error(eDias.message);
  const claves = ["usado|Comprar", "usado|Ajustar", "usado|No conviene", "nuevo|Comprar", "nuevo|Ajustar", "nuevo|No conviene"];
  const est = (dias ?? []).map((d: { fecha: string; avisos: number; cambian: number; por_nivel: Record<string, number> }, i: number, arr: { por_nivel: Record<string, number> }[]) =>
    [d.fecha, fmt(d.avisos), fmt(d.cambian), ...claves.map((k) => { const v = d.por_nivel?.[k] ?? 0; const a = i ? arr[i - 1].por_nivel?.[k] ?? 0 : null; return a == null ? fmt(v) : `${fmt(v)} (${v - a >= 0 ? "+" : ""}${fmt(v - a)})`; })]);
  out.push("#### 1 · Estabilidad noche a noche (activo_comparacion_diaria; todos los avisos de venta activos con evaluación, no solo el mapa)\n" + tabla(["noche", "avisos", "distintos del mapa", ...claves], est));

  // ── 2 · El flujo en el perfil ──
  for (const [nombre, campo] of [["pie 20 %, 30 años", "flujo_20"], ["pie 30 %, 30 años", "flujo_30"]] as const) {
    const xs = usados.filter((f) => nivel(f) === "Comprar").map((f) => num(f.ae[campo])).filter((x): x is number => x != null);
    const aporte = xs.map((x) => Math.max(0, -x));
    const solos = xs.filter((x) => x >= 0).length;
    const filasCorte = CORTES_APORTE.map((c) => { const color = aporte.filter((a) => a <= c).length; return [`$${fmt(c)}`, fmt(color), pct(color, xs.length), fmt(xs.length - color), pct(xs.length - color, xs.length)]; });
    const ponen = aporte.filter((a) => a > 0);
    out.push(`#### 2 · ${nombre}: Comprar de la regla (usados del mapa) = ${fmt(xs.length)}; se pagan solos ${fmt(solos)} (${pct(solos, xs.length)})\n` +
      tabla(["quiere poner hasta", "en color", "%", "en gris", "%"], filasCorte) +
      `\n\nLo que se pone al mes (todos los Comprar, 0 si se paga solo): p25 $${fmt(cuantil(aporte, 0.25))} · mediana $${fmt(cuantil(aporte, 0.5))} · p75 $${fmt(cuantil(aporte, 0.75))}. ` +
      `Solo los que ponen algo (${fmt(ponen.length)}): p25 $${fmt(cuantil(ponen, 0.25))} · mediana $${fmt(cuantil(ponen, 0.5))} · p75 $${fmt(cuantil(ponen, 0.75))}.`);
  }

  // ── 4 · Informe contra mapa (sustituto: el veredicto de la noche con el mismo pie y plazo) ──
  for (const [nombre, xs, ver] of [["pie 20", usados, v20], ["pie 30", filas.filter((f) => f.condicion === "usado" && f.enMapa30), v30]] as const) {
    const con = xs.filter((f) => nivel(f) !== "sin nivel");
    const distinto = con.filter((f) => VEREDICTO_DE_NIVEL[nivel(f)] !== ver(f));
    const mapaComprarInformeNo = con.filter((f) => nivel(f) === "Comprar" && ver(f) !== "COMPRAR").length;
    const mapaNoInformeComprar = con.filter((f) => nivel(f) !== "Comprar" && ver(f) === "COMPRAR").length;
    out.push(`#### 4 · ${nombre}: con nivel ${fmt(con.length)}; dirían otra cosa ${fmt(distinto.length)} (${pct(distinto.length, con.length)}). Mapa Comprar e informe no: ${fmt(mapaComprarInformeNo)}; mapa no Comprar e informe Comprar: ${fmt(mapaNoInformeComprar)}.`);
  }

  // ── 6 · Ajustar con precio objetivo y la capa Negociar ──
  const ajustar = usados.filter((f) => nivel(f) === "Ajustar");
  const conObj = ajustar.filter((f) => num(f.ae.rebaja_comprar_pct) != null);
  const sinObj = ajustar.filter((f) => f.ae.rebaja_sobre_15 === true);
  const negociar = usados.filter((f) => v20(f) === "AJUSTA SUPUESTOS" && f.ae.negociar_20 != null);
  const conObjEnNeg = conObj.filter((f) => f.ae.negociar_20 != null && v20(f) === "AJUSTA SUPUESTOS");
  const negDe = (f: FilaUniverso) => num((f.ae.negociar_20 as { d?: unknown } | null)?.d);
  const dif = conObjEnNeg.map((f) => (negDe(f) ?? NaN) - (num(f.ae.rebaja_comprar_pct) ?? NaN)).filter(Number.isFinite);
  const negPorNivel = ["Comprar", "Ajustar", "No conviene", "sin nivel"].map((n) => {
    const xs = negociar.filter((f) => nivel(f) === n);
    return [n, fmt(xs.length), n === "Ajustar" ? `${fmt(xs.filter((f) => num(f.ae.rebaja_comprar_pct) != null).length)} con objetivo` : ""];
  });
  const rebajas = conObj.map((f) => num(f.ae.rebaja_comprar_pct)!);
  out.push(`#### 6 · Ajustar de la regla (usados del mapa): ${fmt(ajustar.length)}; con precio objetivo (rebaja ≤ 15 %) ${fmt(conObj.length)} (${pct(conObj.length, ajustar.length)}); rebaja sobre 15 % ${fmt(sinObj.length)}. ` +
    `Rebaja objetivo: p25 ${fmt(cuantil(rebajas, 0.25), 1)} % · mediana ${fmt(cuantil(rebajas, 0.5), 1)} % · p75 ${fmt(cuantil(rebajas, 0.75), 1)} %.\n\n` +
    `La capa Negociar de hoy (Ajusta supuestos con negociado, pie 20): ${fmt(negociar.length)}. De los Ajustar con objetivo, ${fmt(conObjEnNeg.length)} están hoy en Negociar. ` +
    `Descuento de Negociar menos rebaja de la regla, en puntos: p10 ${fmt(cuantil(dif, 0.1), 1)} · mediana ${fmt(cuantil(dif, 0.5), 1)} · p90 ${fmt(cuantil(dif, 0.9), 1)}.\n\n` +
    "Dónde caen los de Negociar con la regla:\n" + tabla(["nivel de la regla", "de Negociar", "nota"], negPorNivel));

  // ── A · El número de la landing ──
  const { data: cfg } = await sb.from("config").select("key, value").eq("key", "explorar_convienen_mapa").limit(1);
  const guardado = cfg?.[0] ? JSON.parse(String(cfg[0].value)) as { convienenMapa: number; calculadoAt: string } : null;
  const hoyComprar = usados.filter((f) => v20(f) === "COMPRAR").length, reglaComprar = usados.filter((f) => nivel(f) === "Comprar").length;
  out.push(`#### A · La landing: guardado por la noche ${fmt(guardado?.convienenMapa)} (${guardado?.calculadoAt ?? "—"}); Comprar del mapa hoy (contado aquí) ${fmt(hoyComprar)}; con la regla ${fmt(reglaComprar)} (${reglaComprar - hoyComprar >= 0 ? "+" : ""}${fmt(reglaComprar - hoyComprar)}, ${pct(reglaComprar - hoyComprar, hoyComprar)}).`);

  // ── B · Tres órdenes ──
  const top3 = (xs: FilaUniverso[], clave: (f: FilaUniverso) => number) => [...xs].sort((a, b) => clave(b) - clave(a) || a.id.localeCompare(b.id)).slice(0, 3).map((f) => f.id);
  const score = (f: FilaUniverso) => num(f.ae.score_20) ?? -1;
  const holgura = (f: FilaUniverso) => (num(f.ae.g_pesimista) ?? 0) - (num(f.ae.g_empate) ?? 99);
  const flujo = (f: FilaUniverso) => num(f.ae.flujo_20) ?? -1e9;
  const ordenes: [string, (f: FilaUniverso) => number][] = [["puntaje de hoy", score], ["holgura de la regla", holgura], ["lo que se pone al mes", flujo]];
  const res = ordenes.map(() => ({ coinciden: 0, posibles: 0, comunasIguales: 0 }));
  let comunasCon = 0;
  for (const c of comunas) {
    const xs = usados.filter((f) => f.comuna === c);
    const deHoy = top3(xs.filter((f) => v20(f) === "COMPRAR"), score);
    const regla = xs.filter((f) => nivel(f) === "Comprar");
    if (!deHoy.length && !regla.length) continue;
    comunasCon++;
    ordenes.forEach(([, k], i) => { const t = top3(regla, k); const n = t.filter((id) => deHoy.includes(id)).length; res[i].coinciden += n; res[i].posibles += Math.min(3, deHoy.length); if (n === Math.min(3, deHoy.length, t.length) && t.length === deHoy.length) res[i].comunasIguales++; });
  }
  out.push(`#### B · Los 3 primeros por comuna (${comunasCon} comunas con Comprar; los 3 de hoy = Comprar del mapa por puntaje)\n` +
    tabla(["orden sobre los Comprar de la regla", "coinciden con los 3 de hoy", "de", "%", "comunas con los mismos 3"], ordenes.map(([n], i) => [n, fmt(res[i].coinciden), fmt(res[i].posibles), pct(res[i].coinciden, res[i].posibles), fmt(res[i].comunasIguales)])));

  // ── C · Enlaces compartidos ──
  const firmas: { aviso_id: string }[] = [];
  for (let off = 0; ; off += PAGINA) {
    const { data, error } = await sb.from("firmas_compartido").select("aviso_id").order("id", { ascending: true }).range(off, off + PAGINA - 1);
    if (error) throw new Error(`firmas_compartido: ${error.message}`);
    firmas.push(...((data ?? []) as { aviso_id: string }[]));
    if (!data || data.length < PAGINA) break;
  }
  const porId = new Map(usados.map((f) => [f.id, f]));
  const avisosFirmados = new Set(firmas.map((f) => f.aviso_id));
  const vivos = [...avisosFirmados].filter((id) => porId.has(id));
  const cambian = vivos.filter((id) => { const f = porId.get(id)!; return VEREDICTO_DE_NIVEL[nivel(f)] !== v20(f); });
  const firmasCambian = firmas.filter((f) => cambian.includes(f.aviso_id)).length;
  out.push(`#### C · Enlaces compartidos firmados: ${fmt(firmas.length)} firmas de ${fmt(avisosFirmados.size)} avisos; ${fmt(vivos.length)} avisos siguen en el mapa; de ellos cambian de veredicto con la regla ${fmt(cambian.length)} (${fmt(firmasCambian)} firmas).`);

  console.log(out.join("\n\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
