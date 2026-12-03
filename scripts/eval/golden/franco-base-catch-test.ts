// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-BASE (base de la conversación, parte 1, 03-dic-2026; FASE 0 aprobada por Fabrizio). La capa gratis: el código lleva la
// conversación (estado, clasificar, decidir y las plantillas) y estos guiones lo fijan turno a turno, sin red y sin modelo.
//   §1 El universo sintético está donde dice (distancias a las estaciones, comunas del mapa).
//   §2 Los guiones (scripts/eval/franco-conversa/guiones/*.json): las seis conversaciones de la FASE 0, los casos 1, 3, 4, 5, 7, 10
//      (sin pie), 14 y 20, y «con contrato le alcanza justo» (KJ). Cada turno: las partes exactas, en orden; lo que no puede salir; las opciones, el campo, las acciones, el estado y el texto.
//   §3 Lo que vale en TODOS los turnos: termina con un paso; no pide un dato que ya tiene; no hay «Volvamos» después de mostrar lo
//      pedido; un «no hay» o un «fuera» siempre trae salida; el modelo solo cuando hay una duda; decidir no toca el estado de entrada.
//   §4 Los cuatro supuestos en un solo lugar (supuestos.ts) y el estimado igual a la regla de master con esos cuatro.
//   §5 Las variantes: estables (misma conversación, mismo texto) y de verdad distintas.
//   §6 La voz de las plantillas: tuteo chileno sin voseo, «rinde» como verbo, «complementar renta», nada «a firme».
//   §7 Cero modelo: nada de la base importa el SDK, la ruta del chat ni hace pedidos a la red.
// Verificado en rojo por mutación (ver el acta del 03-dic en el reporte). FRANCO_BASE_TRANSCRIPCION=<archivo> escribe las conversaciones.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Candidato, PlazoMascara } from "../../../src/lib/asesoria/aporte";
import { distanciaM } from "../../../src/lib/asesoria/tres";
import { METRO_STATIONS } from "../../../src/lib/metro-stations";
import { creditoPorRentaRegla, topesDeCompra, piePctDe, CAMINO_DE_HOY } from "../../../src/lib/tope/regla";
import { decidir, type Ctx, type Decision } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, type EstadoConversacion, type Evento } from "../../../src/lib/franco-conversa/base/estado";
import { PLANTILLAS, GUION_TEXTO, REENCAUCE_TEXTO, lineaSupuestos, textoDe, terminaConPaso, variante, type IdPlantilla } from "../../../src/lib/franco-conversa/base/plantillas";
import { SUPUESTOS, SUPUESTO_TEXTO } from "../../../src/lib/franco-conversa/base/supuestos";
import { palabraProhibida, RIOPLATENSES, VOSEO as VOSEO_DOCTRINA } from "../../../src/lib/franco-conversa/base/voz";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { buscarLugar, RADIO_ESTACION_M } from "../../../src/lib/franco-conversa/base/zona";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const DIR_GUIONES = join(RAIZ, "scripts/eval/franco-conversa/guiones");
const DIR_BASE = "src/lib/franco-conversa/base";

export const UF = 39_700;
export const TASA = 4.1;

// ── El universo sintético ────────────────────────────────────────────────────
const est = (n: string) => METRO_STATIONS.find((s) => s.name === n)!;
function depto(id: string, comuna: string, lat: number, lng: number, dorm: number, precioUF: number, cap: number, flujoPos: boolean, score: number): Candidato {
  const m2 = dorm === 0 ? 30 : dorm === 1 ? 40 : dorm === 2 ? 58 : 78;
  const flujo: Record<PlazoMascara, number | null> = { 30: flujoPos ? 25_000 : -160_000, 25: flujoPos ? 5_000 : -190_000, 20: -230_000, 15: -320_000 };
  return { id, comuna, lat, lng, dormitorios: dorm, precioUF, m2, n: 12, score, arriendo: Math.round((cap * precioUF * UF) / 12), flujo, comprar: { 30: true, 25: true, 20: true, 15: true } };
}
export function universo(): Candidato[] {
  const out: Candidato[] = [];
  // Manquehue (Las Condes): 36 que convienen, 14 de 2 dormitorios, todos sobre UF 3.300 (sobre el tope de C1).
  const mq = est("Manquehue");
  for (let i = 0; i < 36; i++) {
    const dorm = i < 14 ? 2 : 1;
    out.push(depto(`mq-${String(i + 1).padStart(2, "0")}`, "Las Condes", mq.lat - 0.0012 + (Math.floor(i / 6) * 0.0024) / 5, mq.lng - 0.0012 + ((i % 6) * 0.0024) / 5, dorm, (dorm === 2 ? 4200 : 3300) + i * 20, 0.046 + (i % 5) * 0.001, false, 60 + (i % 10)));
  }
  // Los Leones (Providencia): 10 de 2 dormitorios, 4 bajo el tope (UF 2.500 a 3.100) y que rinden más que Manquehue.
  const ll = est("Los Leones");
  const cLL = { lat: ll.lat - 0.0015, lng: ll.lng - 0.004 };
  const preciosLL = [2500, 2700, 2900, 3100, 3400, 3500, 3600, 3700, 3800, 3900];
  preciosLL.forEach((p, i) => out.push(depto(`ll-${String(i + 1).padStart(2, "0")}`, "Providencia", cLL.lat - 0.0008 + (Math.floor(i / 4) * 0.0016) / 2, cLL.lng - 0.0008 + ((i % 4) * 0.0016) / 3, 2, p, 0.054 + (i % 3) * 0.001, i < 2, 65 + i)));
  // Ñuñoa, al poniente de Irarrázaval: 15 de 1, 2 y 3 dormitorios entre UF 1.900 y 3.000; los que rinden 6 % o más se pagan solos.
  const ir = est("Irarrázaval");
  for (let i = 0; i < 15; i++) {
    const dorm = [1, 2, 3][i % 3];
    const cap = 0.055 + (i % 5) * 0.002;
    out.push(depto(`nu-${String(i + 1).padStart(2, "0")}`, "Ñuñoa", ir.lat - 0.003 + (Math.floor(i / 5) * 0.006) / 2, ir.lng - 0.0005 - (i % 5) * 0.0008, dorm, 1900 + dorm * 200 + i * 30, cap, cap >= 0.06, 62 + i));
  }
  return out;
}

/** Los nuevos con pie en cuotas del tier: 5 en Ñuñoa (cerca de Irarrázaval), ninguno en Providencia. */
export const nuevos = () => [0, 1, 2, 3, 4].map((i) => ({ lat: est("Irarrázaval").lat + 0.001 * i, lng: est("Irarrázaval").lng - 0.001, comuna: "Ñuñoa" }));

// ── Correr un guion ──────────────────────────────────────────────────────────
interface Espera {
  partes?: string[]; no?: string[]; acciones?: string[]; opciones?: string[]; campo?: string | null; nada?: boolean; modelo?: boolean;
  estado?: Record<string, unknown>; texto?: string[];
  /** Con `texto_alguno`, basta con que esté uno de los textos (las variantes). */
  texto_alguno?: boolean;
  /** Lo que el mensaje NO dice (lo supuesto va en la tarjeta, no en el mensaje). */
  no_texto?: string[];
  /** La línea chica de la tarjeta: lo que supuso, en ese orden. */
  supuestos?: string[];
}
interface Turno { hace: Record<string, unknown>; previo?: boolean; espera?: Espera }
export interface Guion { id: string; titulo: string; turnos: Turno[]; /** El mapa sin nuevos con pie en cuotas (como hoy). */ sinNuevos?: boolean }
export const guiones = (): Guion[] => readdirSync(DIR_GUIONES).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(DIR_GUIONES, f), "utf8")) as Guion);

function evento(h: Record<string, unknown>): Evento {
  if (h.empezar) return { tipo: "empezar" };
  if (typeof h.dice === "string") return { tipo: "dice", texto: h.dice };
  if (typeof h.toca === "string") return { tipo: "toca", id: h.toca };
  if (h.mapa) return { tipo: "mapa", ...(h.mapa as object) };
  if (typeof h.abre === "string") return { tipo: "abre", id: h.abre };
  if (typeof h.quieto === "number") return { tipo: "quieto", s: h.quieto };
  if (h.avanzar) return { tipo: "avanzar", depto: h.avanzar as { id: string; nuevo: boolean } };
  if (h.firma) return { tipo: "firma" };
  if (h.cuenta) return { tipo: "cuenta" };
  throw new Error(`evento desconocido: ${JSON.stringify(h)}`);
}
const ruta = (o: unknown, p: string): unknown => p.split(".").reduce<unknown>((x, k) => (x == null ? undefined : (x as Record<string, unknown>)[k]), o);
const ids = (d: Decision) => d.partes.map((x) => x.p);
export const textoDecision = (d: Decision, turno: number) => d.partes.map((x) => textoDe(x, turno)).join(" ");

export interface PasoCorrido { hace: Record<string, unknown>; antes: EstadoConversacion; despues: EstadoConversacion; decision: Decision; texto: string }
export function correr(g: Guion, ctx: Ctx): PasoCorrido[] {
  let e = estadoInicial();
  const out: PasoCorrido[] = [];
  for (const t of g.turnos) {
    const r = decidir(e, evento(t.hace), ctx);
    out.push({ hace: t.hace, antes: e, despues: r.estado, decision: r.decision, texto: textoDecision(r.decision, r.estado.turno) });
    e = r.estado;
  }
  return out;
}

/** Lo que vale en todos los turnos (§3). Devuelve las faltas. */
export function invariantes(p: PasoCorrido): string[] {
  const f: string[] = [];
  const d = p.decision, ps = ids(d);
  if (!d.nada && !(terminaConPaso(d.partes[d.partes.length - 1]) || d.opciones.length > 0 || d.campo != null)) f.push(`termina sin paso: ${ps.join(" + ")}`);
  if (d.nada && d.partes.length) f.push("«nada» con partes");
  const PIDE: Record<string, string> = { pedir_renta: "renta", pedir_pie: "pie", pedir_edad: "edad", pedir_deudas: "deudas", pedir_deudas_monto: "deudas", pedir_tipo_renta: "tipoRenta" };
  for (const x of ps) {
    const k = PIDE[x];
    if (k && p.despues.perfil[k as keyof EstadoConversacion["perfil"]] != null) f.push(`pide ${k} que ya tiene`);
  }
  for (const x of d.partes) if (x.p === "guion" && p.despues.perfil[x.d?.clave as keyof EstadoConversacion["perfil"]] != null) f.push(`el guion pide ${x.d?.clave} que ya tiene`);
  if (ps.includes("reencauce") && d.acciones.some((a) => a.tipo === "mostrar")) f.push("«Volvamos» después de mostrar lo pedido");
  if (ps.some((x) => /^(fuera_|no_alcanza|zona_vacia|no_conozco)/.test(x)) && d.opciones.length === 0) f.push("un «no» sin salida");
  if (d.modelo !== ps.includes("duda")) f.push("el modelo sin una duda (o una duda sin el modelo)");
  if (ps.filter((x) => x.startsWith("acuse_")).length > 1) f.push("más de un acuse en el turno");
  if (ps.filter((x) => x.startsWith("proponer_")).length > 1) f.push("dos propuestas en el turno");
  if (JSON.stringify(p.antes) === JSON.stringify(p.despues) && !d.nada) f.push("decidió sin avanzar el turno");
  return f;
}

function chequearEspera(g: Guion, i: number, p: PasoCorrido, es: Espera, F: (m: string) => void) {
  const pre = `${g.id} t${i + 1}`;
  const d = p.decision, ps = ids(d);
  if (es.nada != null && d.nada !== es.nada) F(`${pre} · nada ${d.nada}, se esperaba ${es.nada} (${ps.join(" + ")})`);
  if (es.partes && ps.join(" + ") !== es.partes.join(" + ")) F(`${pre} · partes [${ps.join(" + ")}], se esperaba [${es.partes.join(" + ")}]`);
  for (const x of es.no ?? []) if (ps.includes(x as IdPlantilla) || d.acciones.some((a) => a.tipo === x)) F(`${pre} · salió «${x}», que no debía`);
  if (es.acciones && d.acciones.map((a) => a.tipo).join(",") !== es.acciones.join(",")) F(`${pre} · acciones [${d.acciones.map((a) => a.tipo).join(",")}], se esperaba [${es.acciones.join(",")}]`);
  if (es.opciones) {
    const tres = p.despues.mirando.tres;
    const esperadas = es.opciones.map((o) => (o === "ver:$tres" ? `ver:` : o));
    const reales = d.opciones.map((o) => o.id);
    const ok = reales.length === esperadas.length && esperadas.every((o, k) => (o === "ver:" ? reales[k].startsWith("ver:") && tres.includes(reales[k].slice(4)) : reales[k] === o));
    if (!ok) F(`${pre} · opciones [${reales.join(", ")}], se esperaba [${es.opciones.join(", ")}]`);
  }
  if (es.campo !== undefined && d.campo !== es.campo) F(`${pre} · campo ${d.campo}, se esperaba ${es.campo}`);
  if (es.modelo != null && d.modelo !== es.modelo) F(`${pre} · modelo ${d.modelo}, se esperaba ${es.modelo}`);
  for (const [k, v] of Object.entries(es.estado ?? {})) {
    const real = ruta(p.despues, k);
    if (v === null ? real != null : JSON.stringify(real) !== JSON.stringify(v)) F(`${pre} · estado ${k} = ${JSON.stringify(real)}, se esperaba ${JSON.stringify(v)}`);
  }
  if (es.texto_alguno) { if (!(es.texto ?? []).some((t) => p.texto.includes(t))) F(`${pre} · el texto no dice ninguno de [${(es.texto ?? []).join(" | ")}]: «${p.texto}»`); }
  else for (const t of es.texto ?? []) if (!p.texto.includes(t)) F(`${pre} · el texto no dice «${t}»: «${p.texto}»`);
  for (const t of es.no_texto ?? []) if (p.texto.includes(t)) F(`${pre} · el mensaje dice «${t}», que va en la tarjeta: «${p.texto}»`);
  if (es.supuestos) {
    const tarjeta = d.acciones.find((a) => a.tipo === "tarjeta_tope") as { supuestos: string[] } | undefined;
    if (!tarjeta || tarjeta.supuestos.join(" · ") !== es.supuestos.join(" · ")) F(`${pre} · la tarjeta lleva [${tarjeta?.supuestos.join(" · ") ?? "sin tarjeta"}], se esperaba [${es.supuestos.join(" · ")}]`);
    else if (lineaSupuestos(tarjeta.supuestos) !== `Supuse ${es.supuestos.length > 1 ? `${es.supuestos.slice(0, -1).join(", ")} y ${es.supuestos[es.supuestos.length - 1]}` : es.supuestos[0]}.`) F(`${pre} · la línea chica de la tarjeta no es «Supuse …»: «${lineaSupuestos(tarjeta.supuestos)}»`);
  }
}

// ── La voz ───────────────────────────────────────────────────────────────────
const VOSEO = /\b(ten[ée]s|quer[ée]s|pod[ée]s|sab[ée]s|sos|deb[ée]s|ven[ií]s|ped[ií]s|mir[áa]te|mir[á]|dec[ií]me|dec[ií]|cont[áa]me|fij[áa]te|and[á]|ven[í]|hac[é]|ten[é]|busc[á]|eleg[í]|toc[á]|escrib[í]|cre[á]|mov[é]|llev[á]|avis[á]|registr[á]|abr[í]|segu[í]|pregunt[á]|dej[á]|esper[á])\b/i;
const VOSEO_AGUDO = /\b[a-záéíóúñ]+(ás|és|ís)\b/gi;
const AGUDAS_OK = new Set(["más", "después", "además", "atrás", "país", "interés", "inglés", "jamás", "detrás", "través", "estás", "quizás"]);
function muestraDatos(): Record<string, unknown> {
  return { uf: 3160, n: 14, donde: "cerca de Manquehue", vecina: "cerca de Los Leones", etiqueta: "de 2 dormitorios cerca de Manquehue", supuestos: ["a 30 años", "sin deudas", "con contrato", "con 80 % de financiamiento"], tipo: "con contrato", monto: "$2.500.000", dato: "renta", valor: "$2.500.000", primera: true, precio: 3100, rinde: 6.1, que: "estacionamiento", nombre: "Irarrázaval", razones: ["es el más barato", "se paga solo con su arriendo"], lugar: "Ñuñoa", otra: "en Ñuñoa", a: "$300.000.000", b: "UF 300", clave: "renta" };
}
export function todosLosTextos(): Array<{ id: string; v: number; texto: string }> {
  const out: Array<{ id: string; v: number; texto: string }> = [];
  for (const [id, pl] of Object.entries(PLANTILLAS)) {
    if (id === "guion" || id === "reencauce") continue;
    pl.variantes.forEach((fn: (d: Record<string, unknown>) => string, v: number) => out.push({ id, v, texto: fn(muestraDatos()) }));
  }
  for (const [k, t] of Object.entries(GUION_TEXTO)) out.push({ id: `guion:${k}`, v: 0, texto: t });
  for (const [k, t] of Object.entries(REENCAUCE_TEXTO)) out.push({ id: `reencauce:${k}`, v: 0, texto: t });
  return out;
}

export async function runFrancoBase(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-BASE (la conversación la lleva el código: 19 guiones, invariantes, supuestos, variantes y voz · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    const U = universo();
    const ctx: Ctx = { universo: U, uf: UF, tasaPct: TASA, puntoMuertoS: 40, nuevos: nuevos() };
    const ctxDe = (g: Guion): Ctx => (g.sinNuevos ? { ...ctx, nuevos: [] } : ctx);

    // ── §1 · el universo está donde dice ──
    const a = (id: string) => U.find((c) => c.id === id)!;
    const lejos = (pre: string, est0: string) => U.filter((c) => c.id.startsWith(pre)).every((c) => distanciaM(c, est(est0)) > RADIO_ESTACION_M);
    const cerca = (pre: string, est0: string) => U.filter((c) => c.id.startsWith(pre)).every((c) => distanciaM(c, est(est0)) <= RADIO_ESTACION_M);
    if (!cerca("mq-", "Manquehue") || !lejos("mq-", "Escuela Militar") || !lejos("mq-", "Hernando de Magallanes")) F("§1 · los de Manquehue no están solo cerca de Manquehue");
    if (!cerca("ll-", "Los Leones") || !lejos("ll-", "Tobalaba") || !lejos("ll-", "El Golf") || !lejos("ll-", "Alcántara")) F("§1 · los de Los Leones no están solo cerca de Los Leones (entre Manquehue y Los Leones no puede haber otra vecina con deptos)");
    if (!cerca("nu-", "Irarrázaval") || !lejos("nu-", "Monseñor Eyzaguirre") || !lejos("nu-", "Ñuñoa") || !U.filter((c) => c.id.startsWith("nu-")).every((c) => distanciaM(c, est("Plaza Egaña")) > RADIO_ESTACION_M)) F("§1 · los de Ñuñoa no están solo cerca de Irarrázaval");
    for (const n of ["Las Condes", "Providencia", "Ñuñoa"]) if (buscarLugar(n)?.lugar?.tipo !== "comuna") F(`§1 · «${n}» no es una comuna del mapa`);
    if (buscarLugar("Iquique")?.motivo !== "otra_ciudad") F("§1 · Iquique no sale como otra ciudad");
    if (!a("ll-01") || !a("nu-01")) F("§1 · faltan los deptos que usan los guiones");

    // ── §2 y §3 · los guiones, con lo que vale en todos los turnos ──
    const gs = guiones();
    const esperados = ["C1", "C2", "C3", "C4", "C5", "C5b", "C6", "K01", "K03", "K04", "K05", "K07", "K10", "K10b", "K10c", "K14", "K20", "KJ", "KJb"];
    const hay = gs.map((g) => g.id).sort();
    for (const id of esperados) if (!hay.includes(id)) F(`§2 · falta el guion ${id}`);
    const transcripcion: string[] = [];
    let turnosChequeados = 0;
    for (const g of gs) {
      let pasos: PasoCorrido[];
      try { pasos = correr(g, ctxDe(g)); } catch (err) { F(`${g.id} · revienta: ${(err as Error).message}`); continue; }
      transcripcion.push(`\n## ${g.id} — ${g.titulo}`);
      pasos.forEach((p, i) => {
        const t = g.turnos[i];
        const hace = Object.entries(p.hace).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(" ");
        transcripcion.push(`${t.previo ? "(previo) " : ""}PERSONA ${hace}\nFRANCO  [${ids(p.decision).join(" + ") || "—"}] ${p.texto || "(nada)"}${p.decision.opciones.length ? `\n        opciones: ${p.decision.opciones.map((o) => o.texto).join(" · ")}` : ""}${p.decision.campo ? `\n        campo: ${p.decision.campo}` : ""}`);
        for (const m of invariantes(p)) F(`${g.id} t${i + 1} · ${m}`);
        if (JSON.stringify(p.antes) !== JSON.stringify(i === 0 ? estadoInicial() : pasos[i - 1].despues)) F(`${g.id} t${i + 1} · decidir tocó el estado de entrada`);
        if (t.espera) { chequearEspera(g, i, p, t.espera, F); turnosChequeados++; }
        else if (!t.previo) F(`${g.id} t${i + 1} · turno sin «espera» ni «previo»`);
      });
      // El modelo, solo donde hay una duda: una llamada en C2 y una en K20 (las dudas), cero en el resto.
      const llamadas = pasos.filter((p) => p.decision.modelo).length;
      if (llamadas !== (({ C2: 1, K20: 1 } as Record<string, number>)[g.id] ?? 0)) F(`${g.id} · ${llamadas} llamadas al modelo`);
    }
    if (turnosChequeados < 60) F(`§2 · solo ${turnosChequeados} turnos con espera`);
    // C1 y C6: el tope afinado es el estimado con los mismos supuestos (34 años = 30 años de plazo, sin deudas).
    if (process.env.FRANCO_BASE_TRANSCRIPCION) writeFileSync(process.env.FRANCO_BASE_TRANSCRIPCION, transcripcion.join("\n") + "\n", "utf8");

    // ── §4 · los cuatro supuestos, en un solo lugar ──
    if (SUPUESTOS.plazoAnios !== 30 || SUPUESTOS.deudasCLP !== 0 || SUPUESTOS.tipoRenta !== "contrato" || SUPUESTOS.financiamiento !== 80) F("§4 · los supuestos no son 30 años, sin deudas, con contrato y 80 %");
    if (SUPUESTO_TEXTO.edad !== "a 30 años" || SUPUESTO_TEXTO.deudas !== "sin deudas" || SUPUESTO_TEXTO.tipoRenta !== "con contrato" || SUPUESTO_TEXTO.financiamiento !== "con 80 % de financiamiento") F("§4 · la tarjeta no dice los cuatro supuestos como se acordó");
    const topeTs = leer(`${DIR_BASE}/tope.ts`);
    for (const k of ["plazoAnios", "deudasCLP", "tipoRenta", "financiamiento"]) if (!new RegExp(`SUPUESTOS\\.${k}`).test(topeTs)) F(`§4 · tope.ts no toma ${k} de SUPUESTOS`);
    for (const f of readdirSync(join(RAIZ, DIR_BASE)).filter((x) => x.endsWith(".ts") && x !== "supuestos.ts")) {
      const s = leer(`${DIR_BASE}/${f}`).split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
      if (/plazoAnios:\s*30\b|(?<![:\w])financiamiento:\s*80\b|(?<!datos: \{ )deudasCLP:\s*0\b|tipoRenta:\s*"contrato"/.test(s)) F(`§4 · ${f} repite un supuesto en vez de leerlo de supuestos.ts`);
    }
    for (const [renta, pie] of [[3_000_000, 756], [2_500_000, 1008], [1_800_000, 600], [5_000_000, 400]] as const) {
      const t = calcularTope({ rentaCLP: renta, pieUF: pie }, { tasaPct: TASA, uf: UF });
      const cr = creditoPorRentaRegla({ rentaCLP: renta, tipoRenta: "contrato", otrasCuotasCLP: 0, plazoAnios: 30, tasaPct: TASA, uf: UF });
      const r = topesDeCompra({ pieUF: pie, creditoUF: cr.creditoUF, camino: CAMINO_DE_HOY, piePct: piePctDe(80) });
      const esperado = Math.floor(r.topeUF / 10) * 10;
      if (!t || t.tipo !== "estimado" || t.uf !== esperado || t.supuestos.join(",") !== "edad,deudas,tipoRenta,financiamiento") F(`§4 · el estimado con renta ${renta} y pie UF ${pie} da ${JSON.stringify(t)}; la regla de master con los cuatro supuestos da UF ${esperado}`);
    }
    if (calcularTope({ rentaCLP: 3_000_000 }, { tasaPct: TASA, uf: UF }) !== null || calcularTope({ pieUF: 700 }, { tasaPct: TASA, uf: UF }) !== null) F("§4 · hay tope sin renta o sin pie");
    const af = calcularTope({ rentaCLP: 3_000_000, pieUF: 756, edad: 34, deudasCLP: 0 }, { tasaPct: TASA, uf: UF });
    if (af?.tipo !== "afinado" || af.supuestos.join(",") !== "tipoRenta,financiamiento") F("§4 · con edad y deudas el tope no es «afinado» con contrato y 80 % todavía supuestos");

    // ── §5 · las variantes ──
    const otra = gs.map((g) => correr(g, ctxDe(g)).map((p) => p.texto).join("|")).join("\n");
    const una = gs.map((g) => correr(g, ctxDe(g)).map((p) => p.texto).join("|")).join("\n");
    if (otra !== una) F("§5 · la misma conversación no dice lo mismo dos veces");
    for (const [id, pl] of Object.entries(PLANTILLAS)) {
      if (pl.variantes.length < 2) continue;
      const vistas = new Set(Array.from({ length: 40 }, (_, t) => variante(id, t + 1, pl.variantes.length)));
      if (vistas.size !== pl.variantes.length) F(`§5 · ${id}: en 40 turnos salen ${vistas.size} de sus ${pl.variantes.length} variantes`);
      const textos = new Set(pl.variantes.map((fn: (d: Record<string, unknown>) => string) => fn(muestraDatos())));
      if (textos.size !== pl.variantes.length) F(`§5 · ${id}: dos variantes dicen lo mismo`);
    }
    for (const id of ["acuse_anotado", "acuse_corrige", "pedir_renta", "pedir_pie", "pedir_edad", "pedir_deudas", "proponer_2", "proponer_3", "proponer_4", "proponer_5"]) if ((PLANTILLAS as Record<string, { variantes: readonly unknown[] }>)[id].variantes.length < 2) F(`§5 · ${id} se repite mucho y tiene una sola variante`);

    // ── §6 · la voz ──
    for (const { id, v, texto } of todosLosTextos()) {
      const tag = `§6 · ${id}${v ? ` (variante ${v + 1})` : ""}`;
      if (VOSEO.test(texto)) F(`${tag} tiene voseo: «${texto}»`);
      const prohibida = palabraProhibida(texto);
      if (prohibida) F(`${tag} dice «${prohibida.palabra}» (${prohibida.grupo}, prohibida por la doctrina): «${texto}»`);
      for (const m of texto.match(VOSEO_AGUDO) ?? []) if (!AGUDAS_OK.has(m.toLowerCase())) F(`${tag} tiene una forma aguda sospechosa («${m}»): «${texto}»`);
      if (/a firme/i.test(texto)) F(`${tag} dice «a firme»`);
      if (/\b(el|un|su|del|al|buen|mal)\s+rinde\b/i.test(texto) || /\brinde\s+(de|del|es|anual)\b/i.test(texto)) F(`${tag} usa «rinde» como sustantivo: «${texto}»`);
      if (/\\u[0-9a-f]{4}/i.test(texto)) F(`${tag} trae un escape \\u`);
      if (/rentabilidad|cap rate|ltv|dividendo/i.test(texto)) F(`${tag} usa lenguaje interno: «${texto}»`);
    }
    // La lista de la doctrina está completa y el detector la caza (también sin tildes y con mayúscula).
    for (const w of ["dale", "che", "ponele", "barbaro"]) if (!(RIOPLATENSES as readonly string[]).includes(w)) F(`§6 · falta «${w}» en la lista de la doctrina`);
    for (const w of ["vos", "tenes", "queres", "podes"]) if (!(VOSEO_DOCTRINA as readonly string[]).includes(w)) F(`§6 · falta «${w}» en el voseo de la doctrina`);
    for (const [t, debe] of [["Dale, te dejo el mapa.", true], ["Che, mira esto", true], ["¿Tenés pie?", true], ["Vos sabés", true], ["Mirá este depto", true], ["Cachai, po", true], ["Hermano, compra", true], ["Vamos al grano", true],
      ["Mira este depto", false], ["¿Sabes cuánto tienes?", false], ["Toca uno para verlo", false], ["Avísame cuando quieras", false], ["Bueno, te dejo el mapa", false], ["por ahora", false], ["Dalet", false]] as const) {
      if (!!palabraProhibida(t) !== debe) F(`§6 · el detector de la doctrina ${debe ? "no caza" : "caza de más"} «${t}»`);
    }
    if (!/Complementar renta/.test(GUION_TEXTO.compra) || !/complementa/.test(GUION_TEXTO.renta2)) F("§6 · el guion no dice «complementar renta»");

    // ── §7 · cero modelo, y nada invisible en el código ──
    // Un `\b` escrito desde Python sin escapar queda como un retroceso (U+0008): la regex deja de pedir el borde EN SILENCIO
    // (03-dic-2026: «no tengo pie» se leía como un «no»). Ningún archivo de la base lleva caracteres de control.
    for (const f of readdirSync(join(RAIZ, DIR_BASE)).filter((x) => x.endsWith(".ts"))) if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(leer(`${DIR_BASE}/${f}`))) F(`§7 · ${f} trae un carácter de control (¿un \\b que se escribió como retroceso?)`);
    for (const f of readdirSync(join(RAIZ, DIR_BASE)).filter((x) => x.endsWith(".ts"))) {
      const s = leer(`${DIR_BASE}/${f}`);
      if (/@anthropic-ai|from "\.\.\/turno"|from "@\/lib\/franco-conversa\/turno"|\bfetch\(|createClient|supabase/i.test(s)) F(`§7 · ${f} llama al modelo, a la red o a la base`);
    }
  } catch (err) {
    F(`el tier reventó: ${(err as Error).stack ?? err}`);
  }
  for (const m of fallas) console.log(`  ✗ ${m}`);
  console.log(fallas.length ? `  FRANCO-BASE: ${fallas.length} fallas duras` : "  ✓ FRANCO-BASE: los 19 guiones, los invariantes, los supuestos, las variantes y la voz");
  return { hard: fallas.length };
}

if (require.main === module) void runFrancoBase().then((r) => process.exit(r.hard ? 1 : 0));
