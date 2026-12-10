// ─────────────────────────────────────────────────────────────────────────────
// BANCO DE PREGUNTAS · LA CAPA GRATIS (fase 0, 09-dic-2026). Todo por código, con el lector simulado: cero modelo, cero red.
//   node --import tsx scripts/eval/banco/correr.ts            → corre y escribe la página (salida/banco.md) y salida/banco.json
//   node --import tsx scripts/eval/banco/correr.ts --gate     → además falla si un caso suma un tipo de falla que no está en rojas.json, o si
//                                                               una falla de rojas.json ya no sale (hay que sacarla de la lista: el banco no afloja)
//   node --import tsx scripts/eval/banco/correr.ts --anotar   → escribe rojas.json con los rojos de hoy (el punto de partida)
// Cada caso corre:
//   · «mapa, a mitad del guion»: en cada paso del guion, con cuenta y sin cuenta (y con sus 3 a la vista si el caso lo pide);
//   · «comparación abierta»: en la comparación de dos, de tres, en renta corta o con pie 30 %, según el caso.
// Un caso pasa si pasa en TODAS sus corridas. La nota de la situación es la parte de casos que pasan, en escala de 1 a 7.
// Además corre todo SIN LECTOR (las reglas solas, como cuando el lector falla o se pasa del tope) y cuenta solo las graves.
// ─────────────────────────────────────────────────────────────────────────────
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { decidir, type Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, type EstadoConversacion, type Evento } from "../../../src/lib/franco-conversa/base/estado";
import { buscarLugar } from "../../../src/lib/franco-conversa/base/zona";
import type { DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { ctxBanco } from "./universo";
import { fichaDe, turno, type Pantalla, type SalidaTurno } from "./turno";
import { GRAVES, juzgar, NOMBRE_CATEGORIA, type Caso, type Categoria, type Falla } from "./caso";
import { CASOS_MAPA_GUION, type CasoMapa } from "./situaciones/mapa-guion";
import { CASOS_COMPARACION, COL_A, COL_B, COL_C, type CasoCmp, type Variante } from "./situaciones/comparacion";

const DIR = __dirname;
const SALIDA = join(DIR, "salida");
const ROJAS = join(DIR, "rojas.json");
const RESPUESTA: Record<string, string> = { renta: "1.800.000", renta2: "1.000.000", edad: "35", pie: "UF 400" };

/** Los pasos del guion (como §30 de FRANCO-BASE), con cuenta o sin cuenta. */
export function pasos(ctx: Ctx, cuenta: boolean): Array<{ clave: string; e: EstadoConversacion }> {
  let e = estadoInicial({ cuenta });
  let r = decidir(e, { tipo: "empezar" }, ctx);
  e = r.estado;
  const out: Array<{ clave: string; e: EstadoConversacion }> = [];
  for (let i = 0; i < 16 && e.modo === "guion" && e.preguntaAbierta?.tipo === "dato"; i++) {
    const k = e.preguntaAbierta.clave;
    out.push({ clave: k, e });
    const op = r.decision.opciones[0];
    const ev: Evento = RESPUESTA[k] ? { tipo: "dice", texto: RESPUESTA[k] } : op ? { tipo: "toca", id: op.id } : { tipo: "dice", texto: "Ñuñoa" };
    r = decidir(e, ev, ctx);
    e = r.estado;
  }
  return out;
}
/** El mismo paso con sus 3 a la vista: Los Leones, UF 2.500, 2.700 y 2.900. */
function conTres(e: EstadoConversacion): EstadoConversacion {
  const lugar = buscarLugar("muéstrame en metro Los Leones")?.lugar ?? null;
  return { ...e, mirando: { ...e.mirando, lugar, lugarFuente: "persona", tres: ["ll-01", "ll-02", "ll-03"] } } as unknown as EstadoConversacion;
}

interface Corrida { donde: string; salida: SalidaTurno; fallas: Falla[] }
interface Resultado { caso: Caso; situacion: string; corridas: Corrida[]; fallas: Falla[]; gravesSinLector: Falla[]; pasa: boolean }

const unicas = (fs: Falla[]) => { const v = new Set<string>(); return fs.filter((f) => { const k = `${f.cat}|${f.detalle}`; if (v.has(k)) return false; v.add(k); return true; }); };

function correrMapa(c: CasoMapa, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  for (const cuenta of [true, false]) {
    for (const p of pasos(ctx, cuenta)) {
      if (c.paso && p.clave !== c.paso) continue;
      const estados: Array<{ e: EstadoConversacion; tres: boolean }> = [];
      if (c.tres !== "solo") estados.push({ e: p.e, tres: false });
      if (c.tres) estados.push({ e: conTres(p.e), tres: true });
      for (const { e, tres } of estados) {
        let est = e;
        for (const a of c.antes ?? []) est = turno(est, { tipo: "dice", texto: a }, ctx).estado;
        const opcionesGuion = est.opciones.map((o) => o.texto);
        const ev: Evento = { tipo: "dice", texto: c.texto };
        const s = turno(est, ev, ctx, { ficha: c.lee ? fichaDe(c.lee) : null });
        const donde = `${p.clave}${cuenta ? "" : " · sin cuenta"}${tres ? " · con sus 3" : ""}`;
        corridas.push({ donde, salida: s, fallas: juzgar(c, s, { enGuion: true, opcionesGuion, cuenta, antes: est }) });
        const s0 = turno(est, ev, ctx, { ficha: null });
        graves.push(...juzgar(c, s0, { enGuion: true, opcionesGuion, cuenta, antes: est }).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${donde}: ${f.detalle}` })));
      }
    }
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: "Mapa, a mitad del guion", corridas, fallas, gravesSinLector: unicas(graves), pasa: corridas.length > 0 && !fallas.length };
}

function pantallaDe(v: Variante): Pantalla {
  if (v === "tres") return { ids: [COL_A.avisoId, COL_B.avisoId, COL_C.avisoId], cols: [COL_A, COL_B, COL_C], str: false, pie: 20, plazo: 30 };
  if (v === "str") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, arriendo: 1_050_000, rindePct: 8.2, flujo: null }, { ...COL_B, arriendo: 980_000, rindePct: 8.8, flujo: null }], str: true, pie: 20, plazo: 30 };
  if (v === "pie30") return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [{ ...COL_A, flujo: -40_000 }, { ...COL_B, flujo: -120_000 }], str: false, pie: 30, plazo: 30 };
  return { ids: [COL_A.avisoId, COL_B.avisoId], cols: [COL_A, COL_B], str: false, pie: 20, plazo: 30 };
}
function correrCmp(c: CasoCmp, ctx: Ctx): Resultado {
  const corridas: Corrida[] = [];
  const graves: Falla[] = [];
  const enGuion = pasos(ctx, true).find((p) => p.clave === "tipoRenta")!.e;
  for (const v of c.en) {
    const pant = pantallaDe(v);
    // La comparación queda en el hilo (evento «comparo»), con el guion pendiente detrás.
    let e = turno(enGuion, { tipo: "comparo" }, ctx, { pantalla: pant }).estado;
    for (const a of c.antes ?? []) e = turno(e, { tipo: "dice", texto: a }, ctx, { pantalla: pant }).estado;
    const ev: Evento = { tipo: "dice", texto: c.texto };
    const o = { antes: e, enGuion: false, opcionesGuion: enGuion.opciones.map((x) => x.texto), cols: pant.cols as DeptoCmpMapa[], pie: pant.pie, plazo: pant.plazo, cuenta: true };
    const s = turno(e, ev, ctx, { pantalla: pant, ficha: c.lee ? fichaDe(c.lee) : null });
    corridas.push({ donde: { dos: "de dos", tres: "de tres", str: "renta corta", pie30: "pie 30 %" }[v], salida: s, fallas: juzgar(c, s, o) });
    const s0 = turno(e, ev, ctx, { pantalla: pant, ficha: null });
    graves.push(...juzgar(c, s0, o).filter((f) => (GRAVES as readonly string[]).includes(f.cat)).map((f) => ({ ...f, detalle: `${v}: ${f.detalle}` })));
  }
  const fallas = unicas(corridas.flatMap((x) => x.fallas));
  return { caso: c, situacion: "Comparación abierta", corridas, fallas, gravesSinLector: unicas(graves), pasa: !fallas.length };
}

// ── La página ────────────────────────────────────────────────────────────────
const nota = (pasan: number, total: number) => (1 + (6 * pasan) / total).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const esGrave = (f: Falla) => (GRAVES as readonly string[]).includes(f.cat);
function respuestaDe(r: Resultado): string {
  // La corrida que muestra la primera falla (o la primera, si pasa).
  const k = r.corridas.find((x) => x.fallas.length) ?? r.corridas[0];
  if (!k) return "(no corrió)";
  const s = k.salida;
  const partes = [...s.bloques.map((b) => `[${b === "comparacion_mapa" ? "la tabla de la comparación" : b}]`), ...s.burbujas.map((b) => `«${b}»`)];
  const extra = [s.opciones.length ? `botones: ${s.opciones.join(" · ")}` : "", s.sugerencias.length ? `sugerencias: ${s.sugerencias.join(" · ")}` : "", s.campo ? `campo: ${s.campo}` : ""].filter(Boolean).join("; ");
  return `(${k.donde}) ${partes.join(" ")}${extra ? ` — ${extra}` : ""}`;
}
function esperadoDe(c: Caso): string {
  const e = c.espera;
  const acc = (Array.isArray(e.accion) ? e.accion : [e.accion]).map((a) => ({ mapa: "mover el mapa", comparar_pedir: "dejar el mapa eligiendo para comparar", cmp: "contestar con la comparación", modelo: "pasarla al modelo", dato: "tomar la respuesta del guion", aclara: "preguntar de cuál depto habla", codigo: "contestar por código", cualquiera: "cualquier respuesta" } as Record<string, string>)[a] ?? `contestar con ${a.slice(5)}`).join(" o ");
  const mas = [e.lugar ? `a ${e.lugar}` : "", e.quienGana ? "con la frase de quién gana" : "", ...(e.si ?? []).map((x) => x.pide ?? x.por ?? `que diga ${x.re}`).map((x) => x.replace(/^no (dice|nombra|habla)/, (m) => m.replace("no ", ""))), ...(e.no ?? []).map((x) => `que no diga ${x.re.source}`), ...(e.temaNo ?? []).map((t) => `sin ${t}`), e.boton ? `con el botón ${e.boton}` : ""].filter(Boolean);
  return `${acc}${mas.length ? `; ${mas.join("; ")}` : ""}. Una sola respuesta, sin el guion intercalado, sin palabras internas.`;
}

function pagina(rs: Resultado[], sha: string): string {
  const L: string[] = [];
  const graves = rs.filter((r) => r.fallas.some(esGrave));
  L.push(`# Banco de preguntas · capa gratis`, "", `Commit \`${sha}\` · ${new Date().toISOString().slice(0, 10)} · todo por código, con el lector simulado (cero modelo).`, "");
  L.push(graves.length ? `**${graves.length} casos con falla grave: así no se entrega a Fabrizio.**` : "**Sin fallas graves.**", "");
  L.push("| Situación | Casos | Pasan | Nota (1 a 7) | Con falla grave | Graves sin lector |", "|---|---|---|---|---|---|");
  for (const sit of Array.from(new Set(rs.map((r) => r.situacion)))) {
    const xs = rs.filter((r) => r.situacion === sit);
    const p = xs.filter((r) => r.pasa).length;
    L.push(`| ${sit} | ${xs.length} | ${p} (${Math.round((100 * p) / xs.length)} %) | ${nota(p, xs.length)} | ${xs.filter((r) => r.fallas.some(esGrave)).length} | ${xs.filter((r) => r.gravesSinLector.length).length} |`);
  }
  L.push("", "## Fallas por tipo", "", "| Tipo | Grave | Casos |", "|---|---|---|");
  const cats = new Map<Categoria, Set<string>>();
  for (const r of rs) for (const f of r.fallas) { if (!cats.has(f.cat)) cats.set(f.cat, new Set()); cats.get(f.cat)!.add(r.caso.id); }
  for (const [k, v] of Array.from(cats.entries()).sort((a, b) => Number(esGrave({ cat: b[0], detalle: "" })) - Number(esGrave({ cat: a[0], detalle: "" })) || b[1].size - a[1].size)) L.push(`| ${NOMBRE_CATEGORIA[k]} | ${esGrave({ cat: k, detalle: "" }) ? "sí" : "no"} | ${v.size}: ${Array.from(v).join(", ")} |`);
  for (const sit of Array.from(new Set(rs.map((r) => r.situacion)))) {
    L.push("", `## ${sit}: las fallas`, "");
    const xs = rs.filter((r) => r.situacion === sit && !r.pasa).sort((a, b) => Number(b.fallas.some(esGrave)) - Number(a.fallas.some(esGrave)));
    if (!xs.length) L.push("Todos pasan.");
    for (const r of xs) {
      L.push(`### ${r.caso.id} · «${r.caso.texto}»${r.fallas.some(esGrave) ? " · GRAVE" : ""}`, "");
      L.push(`- **Fuente:** ${r.caso.fuente}${r.caso.variante_de ? ` (variante de ${r.caso.variante_de})` : ""}${r.caso.nota ? ` — ${r.caso.nota}` : ""}`);
      if (r.caso.antes?.length) L.push(`- **Antes:** ${r.caso.antes.map((a) => `«${a}»`).join(", ")}`);
      L.push(`- **Esperado:** ${esperadoDe(r.caso)}`);
      L.push(`- **Respondió Franco:** ${respuestaDe(r)}`);
      const fallanEn = r.corridas.filter((x) => x.fallas.length).map((x) => x.donde);
      L.push(`- **Falla en:** ${fallanEn.length === r.corridas.length ? `todas sus corridas (${r.corridas.length})` : `${fallanEn.length} de ${r.corridas.length} corridas: ${fallanEn.join(", ")}`}`);
      for (const f of r.fallas) L.push(`- ${esGrave(f) ? "⛔" : "·"} ${NOMBRE_CATEGORIA[f.cat]}: ${f.detalle}`);
      L.push("");
    }
    const sl = rs.filter((r) => r.situacion === sit && r.gravesSinLector.length && !r.fallas.some(esGrave));
    if (sl.length) {
      L.push(`### Graves solo sin lector (las reglas solas)`, "");
      for (const r of sl) L.push(`- ${r.caso.id} «${r.caso.texto}»: ${r.gravesSinLector.slice(0, 2).map((f) => `${NOMBRE_CATEGORIA[f.cat]} (${f.detalle})`).join("; ")}${r.gravesSinLector.length > 2 ? ` y ${r.gravesSinLector.length - 2} más` : ""}`);
    }
  }
  // Los verdes también con su respuesta: un verde falso solo se ve leyéndolo (la regla de los instrumentos, CLAUDE.md § Testing).
  L.push("", "## Los que pasan, con lo que respondió Franco", "");
  const verdes = rs.filter((r) => r.pasa);
  if (!verdes.length) L.push("Ninguno.");
  for (const r of verdes) L.push(`- **${r.caso.id}** «${r.caso.texto}» → ${respuestaDe(r)}`);
  L.push("");
  return L.join("\n");
}

/** `--listado`: los casos con su resultado esperado, en tablas de markdown (para el documento; sin correr nada). */
function listado(): string {
  const fila = (c: Caso & { paso?: string; tres?: string; en?: string[] }) => `| ${c.id} | «${c.texto.replace(/\|/g, "/")}»${c.antes?.length ? ` (después de ${c.antes.map((a) => `«${a}»`).join(", ")})` : ""} | ${c.fuente}${c.variante_de ? ` (de ${c.variante_de})` : ""} | ${c.paso ? `paso ${c.paso}` : c.tres === "solo" ? "con sus 3" : c.tres ? "todos los pasos, también con sus 3" : c.en ? c.en.join(", ") : "todos los pasos"} | ${esperadoDe(c).replace(/ Una sola respuesta, sin el guion intercalado, sin palabras internas\.$/, "").replace(/\|/g, "/")} |`;
  const cab = "| Caso | Frase | Fuente | Dónde corre | Resultado esperado |\n|---|---|---|---|---|";
  return [`### Mapa, a mitad del guion (${CASOS_MAPA_GUION.length} casos)`, "", cab, ...CASOS_MAPA_GUION.map(fila), "", `### Comparación abierta (${CASOS_COMPARACION.length} casos)`, "", cab, ...CASOS_COMPARACION.map(fila), ""].join("\n");
}

/** Corre el banco entero (sin escribir nada). Lo usan esta línea de comandos y el tier BANCO del QUICK. */
export function correrBanco(): { rs: Resultado[]; rojos: Record<string, string[]>; rojasAnotadas: Record<string, string[]> } {
  const ctx = ctxBanco();
  const rs: Resultado[] = [...CASOS_MAPA_GUION.map((c) => correrMapa(c, ctx)), ...CASOS_COMPARACION.map((c) => correrCmp(c, ctx))];
  const ids = rs.map((r) => r.caso.id);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) throw new Error(`ids repetidos: ${dup.join(", ")}`);
  const rojos: Record<string, string[]> = Object.fromEntries(rs.filter((r) => !r.pasa).map((r) => [r.caso.id, Array.from(new Set(r.fallas.map((f) => f.cat))).sort()]));
  const rojasAnotadas = existsSync(ROJAS) ? (JSON.parse(readFileSync(ROJAS, "utf8")) as { rojos: Record<string, string[]> }).rojos : {};
  return { rs, rojos, rojasAnotadas };
}
/** Lo que cambió contra rojas.json: fallas nuevas y fallas que ya no salen (las dos ponen rojo: el banco no afloja). */
export function contraRojas(rojos: Record<string, string[]>, ant: Record<string, string[]>): { nuevos: string[]; arreglados: string[] } {
  const nuevos = Object.entries(rojos).flatMap(([id, cs]) => cs.filter((c) => !(ant[id] ?? []).includes(c)).map((c) => `${id} (${c})`));
  const arreglados = Object.entries(ant).flatMap(([id, cs]) => cs.filter((c) => !(rojos[id] ?? []).includes(c)).map((c) => `${id} (${c})`));
  return { nuevos, arreglados };
}
export { esGrave, nota };

function main() {
  if (process.argv.includes("--listado")) { console.log(listado()); return; }
  const { rs, rojos, rojasAnotadas } = correrBanco();
  let sha = "sin-git";
  try { sha = execSync("git rev-parse --short HEAD", { cwd: DIR }).toString().trim() + (execSync("git status --porcelain -- src", { cwd: DIR }).toString().trim() ? " (con cambios en src)" : ""); } catch { /* sin git */ }
  mkdirSync(SALIDA, { recursive: true });
  if (!existsSync(join(SALIDA, ".gitignore"))) writeFileSync(join(SALIDA, ".gitignore"), "*\n");
  writeFileSync(join(SALIDA, "banco.md"), pagina(rs, sha));
  writeFileSync(join(SALIDA, "banco.json"), JSON.stringify(rs.map((r) => ({ id: r.caso.id, situacion: r.situacion, pasa: r.pasa, fallas: r.fallas, gravesSinLector: r.gravesSinLector.length, corridas: r.corridas.length })), null, 1));
  // Los rojos de hoy van con los TIPOS de falla de cada caso (correrBanco): un caso ya rojo que suma otro tipo de falla también es un
  // rojo nuevo (con la lista por caso, romper «Quiero comparar» quedaba tapado porque ese caso ya estaba rojo por los botones del guion).
  for (const sit of Array.from(new Set(rs.map((r) => r.situacion)))) {
    const xs = rs.filter((r) => r.situacion === sit);
    const p = xs.filter((r) => r.pasa).length;
    console.log(`${sit}: ${p}/${xs.length} pasan · nota ${nota(p, xs.length)} · ${xs.filter((r) => r.fallas.some(esGrave)).length} con falla grave`);
  }
  console.log(`Página: ${join(SALIDA, "banco.md")}`);
  if (process.argv.includes("--anotar")) { writeFileSync(ROJAS, JSON.stringify({ commit: sha, rojos }, null, 1) + "\n"); console.log(`rojas.json: ${Object.keys(rojos).length} casos`); }
  if (process.argv.includes("--gate")) {
    const { nuevos, arreglados } = contraRojas(rojos, rojasAnotadas);
    if (nuevos.length) console.log(`⛔ fallas nuevas (no están en rojas.json): ${nuevos.join(", ")}`);
    if (arreglados.length) console.log(`⛔ fallas que ya no están y siguen en rojas.json (sácalas de la lista): ${arreglados.join(", ")}`);
    if (nuevos.length || arreglados.length) process.exit(1);
    console.log(`Banco: igual que rojas.json (${Object.keys(rojos).length} casos rojos conocidos).`);
  }
}
if (require.main === module) main();
