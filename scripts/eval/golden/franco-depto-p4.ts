// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO §9 · PARTE 4 (07-dic-2026): las nueve correcciones de la parte 3 y ofertar / la vuelta al mapa. Corre dentro de
// franco-depto-catch-test.ts (QUICK). 0 tokens.
//   §9.1 A1 Comparar en botones: cuatro como máximo, los más recientes primero, con lugar, tipología y precio; «Otro» si quedan más; nunca
//        dos «¿Con cuál?» seguidas (once informes, cuatro y cinco en la misma comuna).
//   §9.2 A2 El par recién comparado: queda en la conversación y «los dos» / «cuál me recomiendas» se refieren a él (también en la ruta).
//   §9.3 A3 La comparación usa el precio de las cifras; si el publicado cambió, una frase.
//   §9.4 B4/B5 Guardar, «Deshacer» y el cambio del perfil con palabras (con confirmación); el efecto en el tope, antes y después.
//   §9.5 C7-C10 Los controles de la duda: la muletilla (una vez, solo si pidió decidir), dónde se ve, sin abrir negando, primera persona.
//   §9.6 G1 Ofertar: la frase del capítulo III (Invertir con Franco una vez) o el rango de su oferta; la sugerencia.
//   §9.7 G2 La vuelta al mapa: «¿Seguimos con el de …?» una vez; lo simulado sin guardar no cambia el perfil ni el tope.
//   §9.8 G4 «Eso todavía no puedo responderlo aquí» no está en el código.
//   §10 PARTE 4b: el panel del computador es el del mapa (botón redondo cerrado, tamaño fijo abierto, se corre el contenido y no la
//        cabecera); las opciones de «¿Con cuál?» todas iguales; el rango del arriendo sale de los comparables del informe, sin «simulo».
// ─────────────────────────────────────────────────────────────────────────────
// Acta (tanda 6b, 11-dic-2026, punto 5 de Fabrizio): la sugerencia que explica el veredicto se arma con preguntaPorQue (la etiqueta de la
// pantalla en minúsculas, «¿Por qué dice ajustar?»), nunca con el valor guardado («¿Por qué dice AJUSTA SUPUESTOS?»).
import { preguntaPorQue } from "../../../src/lib/franco-conversa/depto/nombre-veredicto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme, type DeptoAbierto } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { EXPLICAR_COPY } from "../../../src/lib/franco-conversa/depto/explicar";
import { B4_COPY } from "../../../src/lib/invierte-v2/b4";
import { situacionDe, SITUACION_COPY } from "../../../src/lib/franco-conversa/depto/situacion";
import { decidirEnDepto, sugerenciasDepto, pedidoPerfil, temaDepto, esDuda, vueltaDe, PERFIL_COPY, PUEDO_DECIR, OPC_DESHACER, OPC_CMP_OTRO, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { motorDelInforme } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { CMP_COPY, elegirOtro, etiquetaOtro, refierePar, tarjetaComparacion, type CandidatoOtro } from "../../../src/lib/franco-conversa/depto/comparar";
import { controlesDudaDepto, pideDecidir, dondeSeVe, REGLAS_DUDA_DEPTO, DECISION_TUYA } from "../../../src/lib/franco-conversa/depto/prompt-duda-depto";
import { ofertaDelInforme, fraseOferta, OFERTAR_COPY, type OfertaDepto } from "../../../src/lib/franco-conversa/depto/ofertar";
import { vueltaAlMapa, VUELTA_COPY, OPC_VOLVER_DEPTO, hrefVuelta } from "../../../src/lib/franco-conversa/depto/vuelta";
import { SIM_COPY } from "../../../src/lib/franco-conversa/depto/simular";
import { POSTURA_COPY } from "../../../src/lib/invierte-v2/rango";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta } from "../../../src/lib/franco-conversa/base/conversar";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

const leer = (p: string) => readFileSync(p, "utf8");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

export async function runFrancoDeptoP4(F: (m: string) => void): Promise<string[]> {
  const dichos: string[] = [];
  const AVISO = "11111111-2222-4333-8444-555555555555", ANALISIS = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const s0 = GOLDEN_SEEDS[0];
  const in0 = s0.input as AnalisisInput;
  const r0 = recomputeResultsForLegacy(in0, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
  const args = (o: Partial<{ firmado: boolean; invertir: string | null }> = {}) => ({
    analisisId: ANALISIS, avisoId: AVISO, lugar: "Ñuñoa", conCalle: false, loQueVe: [],
    firmado: o.firmado ?? false, invertir: o.invertir === undefined ? "/invierte/contacto" : o.invertir,
  });
  const depto = (o: Parameters<typeof args>[0] & { oferta?: OfertaDepto | null; publicadoUF?: number; veredicto?: string; limiteInforme?: number } = {}): DeptoAbierto =>
    ({ ...deptoDelInforme({ ...args(o), results: r0, input: in0, veredicto: (o.veredicto ?? r0.veredicto ?? "COMPRAR") as never }), comuna: "Ñuñoa", oferta: o.oferta, ...(o.publicadoUF != null ? { publicadoUF: o.publicadoUF } : {}), ...(o.limiteInforme != null ? { limiteInforme: o.limiteInforme } : {}) });
  const motor0 = motorDelInforme({ input: in0, results: r0, ufFrozen: GOLDEN_UF, medianaComuna: s0.mediana, asOf: GOLDEN_ASOF, args: args() });
  const nuevo = () => estadoInicial({ cuenta: true });
  const turno = (e: EstadoConversacion, ctx: CtxDepto, ev: { dice?: string; toca?: string }) => {
    const r = decidirEnDepto(e, ev.toca ? { tipo: "toca", id: ev.toca } : { tipo: "dice", texto: ev.dice! }, ctx);
    const resp = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 });
    const texto = resp.mensajes.map((m) => m.texto).join(" ");
    if (texto) dichos.push(texto);
    return { e: r.estado, r, texto, opciones: resp.opciones, sugerencias: resp.sugerencias, enlaces: r.enlaces };
  };

  // ── §9.1 A1: COMPARAR EN BOTONES ──
  {
    // Once informes (la cuenta de la matriz): cuatro en Estación Central, cinco en Providencia, dos sueltos. Fechas distintas.
    const comunas = ["Estación Central", "Providencia", "Estación Central", "Providencia", "La Florida", "Providencia", "Estación Central", "Providencia", "Macul", "Estación Central", "Providencia"];
    const cands: CandidatoOtro[] = comunas.map((c, i) => ({
      ref: { analisis: `a${String(i).padStart(7, "0")}-bbbb-4ccc-8ddd-eeeeeeeeeeee` }, avisoId: `b${String(i).padStart(7, "0")}-bbbb-4ccc-8ddd-eeeeeeeeeeee`, comuna: c,
      calle: i === 3 ? "Avenida Pedro de Valdivia 1200" : null, metro: i % 3 === 0 ? "Los Leones" : null, abierto: true, precioUF: 2000 + i * 111, dormitorios: (i % 3) + 1,
      fecha: `2026-11-${String(10 + i).padStart(2, "0")}T12:00:00Z`,
    }));
    const act = { avisoId: AVISO, clave: `analisis:${ANALISIS}` };
    const recientes = [...cands].sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
    const e1 = elegirOtro("compáralo con el otro", act, cands);
    if (e1.tipo !== "botones" || e1.cs.length !== 4 || !e1.otro || e1.texto !== CMP_COPY.cual) F(`9.1 · con once abiertos, «compáralo con el otro» no da cuatro botones con «Otro» y «¿Con cuál?» (${JSON.stringify(e1.tipo === "botones" ? { n: e1.cs.length, otro: e1.otro, t: e1.texto } : e1.tipo)})`);
    if (e1.tipo === "botones" && e1.cs.map((c) => c.avisoId).join() !== recientes.slice(0, 4).map((c) => c.avisoId).join()) F("9.1 · los botones no son los cuatro abiertos más recientes, en ese orden");
    // La etiqueta: lugar (comuna + metro o calle), tipología y precio, distintas entre sí.
    for (const c of cands) {
      const t = etiquetaOtro(c);
      if (!t.includes(c.comuna!) || !t.includes(`${c.dormitorios}D`) || !/UF \d/.test(t)) F(`9.1 · el botón «${t}» no lleva comuna, tipología y precio`);
      if (c.metro && !t.includes(`metro ${c.metro}`)) F(`9.1 · el botón «${t}» no lleva el metro`);
      if (!c.metro && c.calle && !t.includes("Pedro de Valdivia")) F(`9.1 · el botón «${t}» no lleva la calle`);
    }
    if (new Set(cands.map(etiquetaOtro)).size !== cands.length) F("9.1 · dos botones dicen lo mismo");
    // Cinco de Providencia: los cuatro más recientes de esa comuna, sin «Otro» y sin volver a preguntar «¿Con cuál?».
    const e2 = elegirOtro("el de Providencia", act, cands);
    const prov = recientes.filter((c) => c.comuna === "Providencia");
    if (e2.tipo !== "botones" || e2.otro || e2.texto === CMP_COPY.cual || e2.texto !== CMP_COPY.deComuna("Providencia", true) || e2.cs.map((c) => c.avisoId).join() !== prov.slice(0, 4).map((c) => c.avisoId).join()) F(`9.1 · con cinco en Providencia no da los cuatro más recientes de la comuna sin «¿Con cuál?» (${e2.tipo === "botones" ? e2.texto : e2.tipo})`);
    // Cuatro de Estación Central, tras los botones (prev): nunca otra «¿Con cuál?».
    const e3 = elegirOtro("el de Estación Central", act, cands, { botones: true });
    if (e3.tipo !== "botones" || e3.cs.length !== 4 || e3.texto === CMP_COPY.cual || e3.cs.some((c) => c.comuna !== "Estación Central")) F(`9.1 · tras los botones, «el de Estación Central» vuelve a preguntar «¿Con cuál?» o mezcla comunas (${e3.tipo === "botones" ? e3.texto : e3.tipo})`);
    for (const t of ["el otro", "compáralo", "con el de Macul no, otro"]) { const x = elegirOtro(t, act, cands, { botones: true }); if (x.tipo === "botones" && x.texto === CMP_COPY.cual) F(`9.1 · «${t}» tras los botones repite «¿Con cuál?»`); }
    // «Otro» y luego la comuna o el precio: ese, o los de la comuna; nunca «¿Con cuál?».
    const e4 = elegirOtro("Macul", act, cands, { botones: true, pideOtro: true });
    if (e4.tipo !== "uno" || e4.c.comuna !== "Macul") F(`9.1 · tras «Otro», «Macul» no elige ese (${e4.tipo})`);
    const e5 = elegirOtro(`el de UF ${(2000 + 4 * 111).toLocaleString("es-CL")}`, act, cands, { botones: true, pideOtro: true });
    if (e5.tipo !== "uno" || e5.c.comuna !== "La Florida") F(`9.1 · tras «Otro», el precio no elige ese (${e5.tipo})`);
    const e6 = elegirOtro("uno de Vitacura", act, cands, { botones: true, pideOtro: true });
    if (e6.tipo !== "botones" || e6.texto === CMP_COPY.cual || e6.otro) F("9.1 · tras «Otro», algo que no calza vuelve a preguntar «¿Con cuál?» o muestra «Otro»");
    // El turno: botones dep_cmp_0..3 (+ «Otro»), la conversación recuerda a qué lleva cada uno, y «Otro» pide la comuna o el precio.
    const d = depto();
    const opciones = recientes.slice(0, 4).map((c) => ({ clave: `analisis:${(c.ref as { analisis: string }).analisis}`, texto: etiquetaOtro(c) }));
    const t1 = turno(nuevo(), { depto: d, motor: motor0, otro: { tipo: "botones", texto: CMP_COPY.cual, otro: true, opciones } }, { dice: "compáralo con el otro" });
    if (t1.opciones.map((o) => o.id).join() !== `dep_cmp_0,dep_cmp_1,dep_cmp_2,dep_cmp_3,${OPC_CMP_OTRO}` || t1.opciones[4].texto !== CMP_COPY.otro || t1.opciones[0].texto !== opciones[0].texto) F(`9.1 · el turno no muestra cuatro botones y «Otro» (${t1.opciones.map((o) => o.texto).join(" | ")})`);
    if (t1.e.deptoCmp?.otros.join() !== opciones.map((o) => o.clave).join() || t1.e.deptoCmp?.clave !== d.clave) F("9.1 · la conversación no recuerda a qué depto lleva cada botón");
    if (t1.sugerencias.length) F("9.1 · con botones de comparar, aparecen sugerencias que compiten");
    const t2 = turno(t1.e, { depto: d, motor: motor0 }, { toca: OPC_CMP_OTRO });
    if (t2.texto !== CMP_COPY.pideOtro || !t2.e.deptoCmp?.pideOtro) F(`9.1 · «Otro» no pide la comuna o el precio («${t2.texto}»)`);
    const t3 = turno(t1.e, { depto: d, motor: motor0, otro: { tipo: "botones", texto: CMP_COPY.cual, otro: false, opciones: opciones.slice(0, 2) } }, { dice: "compáralo" });
    if (t3.opciones.some((o) => o.id === OPC_CMP_OTRO)) F("9.1 · con dos opciones aparece «Otro»");
    if (CMP_COPY.cual !== "¿Con cuál? Estos son los más recientes." || CMP_COPY.pideOtro !== "Dime la comuna o el precio del otro." || CMP_COPY.otro !== "Otro") F("9.1 · los textos de comparar no son los aprobados");
    // En la ruta: un botón abre la clave que recuerda la conversación, no lo que diga el texto.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const refBoton = boton && cmpPrev \? refDeClave\(cmpPrev\.otros\[Number\(boton\[1\]\)\] \?\? ""\) : null;/.test(ruta) || !/if \(refBoton\) await abrirOtro\(refBoton\);/.test(ruta)) F("9.1 · la ruta no abre el depto del botón tocado");
    if (!/elegirOtro\(ev\.texto, \{ avisoId: depto\.avisoId, clave: depto\.clave \}, cands, \{ botones: !!cmpPrev, pideOtro: !!cmpPrev\?\.pideOtro \}\)/.test(ruta)) F("9.1 · la ruta no le pasa a elegirOtro que ya mostró botones o que pidió «Otro»");
  }

  // ── §9.2 A2: EL PAR RECIÉN COMPARADO ──
  {
    const d = depto();
    const otroD: DeptoAbierto = { ...depto(), clave: "analisis:cccccccc-bbbb-4ccc-8ddd-eeeeeeeeeeee", avisoId: "cccccccc-3333-4444-8555-666666666666", comuna: "Providencia" };
    const t1 = turno(nuevo(), { depto: d, motor: motor0, otro: { tipo: "uno", depto: otroD } }, { dice: "compáralo con el de Providencia" });
    if (t1.e.deptoPar?.clave !== d.clave || t1.e.deptoPar?.otro !== otroD.clave) F("9.2 · tras comparar, el par no queda en la conversación");
    for (const q of ["¿cuál me recomiendas de los dos?", "¿y entre estos cuál conviene?", "¿cuál es mejor?", "¿cuál de los dos me conviene?", "y los dos, ¿cuánto dejan?"]) if (!refierePar(q)) F(`9.2 · «${q}» no se lee como el par recién comparado`);
    for (const q of ["¿cuánto me queda al mes?", "¿qué gastos tiene?", "¿y si pongo más pie?"]) if (refierePar(q)) F(`9.2 · «${q}» se lee como el par`);
    // Con el par abierto, el juicio va al modelo CON los dos; una pregunta de cifras del par, la tarjeta lado a lado.
    const t2 = turno(t1.e, { depto: d, motor: motor0, otro: { tipo: "uno", depto: otroD } }, { dice: "¿cuál me recomiendas?" });
    if (!t2.r.duda?.conOtro) F("9.2 · «¿cuál me recomiendas?» tras comparar no va al modelo con los dos");
    const t3 = turno(t1.e, { depto: d, motor: motor0, otro: { tipo: "uno", depto: otroD } }, { dice: "y los dos, ¿cuánto dejan?" });
    // ⚠ ACTA (07-dic-2026, parte 4b, A4): con la tarjeta ya mostrada, «y los dos, ¿cuánto dejan?» contesta el dato de los dos en una frase
    // (no repite la tarjeta); la primera comparación sigue siendo la tarjeta (t1).
    if (!t1.r.decision.partes.some((p) => p.p === "depto_cmp")) F("9.2 · la primera comparación no muestra la tarjeta por código");
    if (t3.r.duda || t3.r.decision.partes.some((p) => p.p === "depto_cmp") || !/^Con este .+ al mes; con el de Providencia, /.test(t3.texto)) F(`9.2 · «los dos» tras comparar no da el dato de los dos sin repetir la tarjeta («${t3.texto}»)`);
    // La ruta: «los dos» abre el par recordado ANTES de buscar entre los candidatos.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    const iPar = ruta.search(/else if \(refPar\) await abrirOtro\(refPar\);/), iElegir = ruta.search(/elegirOtro\(ev\.texto/);
    if (!/const refPar = ev\.tipo === "dice" && parPrev && refiereAlPar\(ev\.texto\) \? refDeClave\(parPrev\.otro\) : null;/.test(ruta) || iPar < 0 || iElegir < 0 || iPar > iElegir) F("9.2 · la ruta no abre el par recordado antes de elegir entre los candidatos");
  }

  // ── §9.3 A3: EL MISMO PRECIO QUE LAS CIFRAS ──
  {
    const a = depto({ publicadoUF: (r0 as unknown as { _x?: number })._x ?? Math.round(in0.precio) + 150 });
    const b: DeptoAbierto = { ...depto(), clave: "analisis:cccccccc-bbbb-4ccc-8ddd-eeeeeeeeeeee", avisoId: "cccccccc-3333-4444-8555-666666666666", comuna: "Providencia" };
    const { tarjeta, texto } = tarjetaComparacion(a, b);
    const filaPrecio = tarjeta.filas.find((f) => /precio/i.test(f.k));
    if (!filaPrecio || !filaPrecio.a.includes(Math.round(a.precioUF!).toLocaleString("es-CL"))) F(`9.3 · la fila del precio no es el precio de las cifras (${JSON.stringify(filaPrecio)})`);
    if (a.precioUF !== in0.precio) F(`9.3 · el precio del depto no es el del informe (${a.precioUF} vs ${in0.precio})`);
    if (!texto.includes(CMP_COPY.publicado("Este", a.publicadoUF!, Math.round(a.precioUF!)))) F(`9.3 · con el publicado distinto, la comparación no lo dice («${texto}»)`);
    const igual = tarjetaComparacion(depto({ publicadoUF: Math.round(in0.precio) }), b).texto;
    if (/hoy se publica/.test(igual)) F("9.3 · con el publicado igual, igual dice que cambió");
    if (/hoy se publica/.test(tarjetaComparacion(depto(), b).texto)) F("9.3 · sin publicado, dice que cambió");
  }

  // ── §9.4 B4/B5: GUARDAR, DESHACER, EL PERFIL CON PALABRAS Y EL EFECTO EN EL TOPE ──
  {
    const d = depto();
    // La renta limita (el pie sobra): así el plazo mueve el tope. Con el pie limitando, el plazo no lo mueve y Franco no dice efecto.
    const ctx: CtxDepto = { depto: d, motor: motor0, perfilGuardado: { rentaCLP: 1_500_000, pieUF: 3000, plazoAnios: 30 }, mercado: { tasaPct: 4.5, uf: GOLDEN_UF } };
    const efectoRe = /^Con (.+) te alcanza hasta UF ([\d.]+), antes UF ([\d.]+)\.$/;
    const num = (s: string) => Number(s.replace(/\./g, ""));
    // Simular y guardar: «Listo, dejé…», el efecto en el tope y «Deshacer».
    let e = turno(nuevo(), ctx, { dice: "¿y a 20 años?" }).e;
    const g = turno(e, ctx, { toca: "sim_guardar_si" });
    const frases = g.texto.split(/(?<=\.)\s+/);
    const ef = frases.map((x) => efectoRe.exec(x)).find(Boolean);
    if (!g.texto.startsWith("Listo, dejé") || !ef || num(ef[2]) >= num(ef[3])) F(`9.4 · guardar el plazo en 20 no dice el efecto en el tope («${g.texto}»)`);
    if (g.e.tope && ef && Math.round(g.e.tope.uf) !== num(ef[2])) F("9.4 · el tope de la frase no es el que queda en la conversación");
    if (!g.opciones.some((o) => o.id === OPC_DESHACER.id && o.texto === "Deshacer")) F("9.4 · tras «Listo, dejé…» no aparece «Deshacer»");
    if (!g.sugerencias.length) F("9.4 · «Deshacer» deja la conversación sin sugerencias");
    // Deshacer: el perfil y el tope como estaban, con el efecto al revés.
    const u = turno(g.e, ctx, { toca: OPC_DESHACER.id });
    const ef2 = u.texto.split(/(?<=\.)\s+/).map((x) => efectoRe.exec(x)).find(Boolean);
    if (!u.texto.startsWith(PERFIL_COPY.deshecho) || u.e.perfil.plazo?.valor !== 30 || !ef2 || !ef || num(ef2[2]) !== num(ef[3])) F(`9.4 · «Deshacer» no deja el plazo y el tope como estaban («${u.texto}», plazo ${u.e.perfil.plazo?.valor})`);
    if (u.opciones.some((o) => o.id === OPC_DESHACER.id)) F("9.4 · tras deshacer, sigue «Deshacer»");
    if (turno(u.e, ctx, { toca: OPC_DESHACER.id }).texto !== PERFIL_COPY.nadaQueDeshacer) F("9.4 · «Deshacer» dos veces deshace algo");
    // El perfil con palabras: se lee como cambio de perfil, con confirmación; nada cambia hasta el «Sí».
    const lee: Array<[string, string, number | null]> = [["vuelve a dejar mi plazo en 30 años", "plazo", 30], ["deja mi pie como estaba", "pie", null], ["cambia mi tasa a 4,2 %", "tasaPre", 4.2], ["pon mi plazo en 25 años", "plazo", 25], ["deja mi plazo como antes", "plazo", null]];
    for (const [q, k, v] of lee) { const p = pedidoPerfil(q); if (!p || p.k !== k || p.valor !== v) F(`9.4 · «${q}» no se lee como cambio del perfil (${JSON.stringify(p)})`); }
    for (const q of ["¿y a 20 años?", "¿y si pongo 30 % de pie?", "¿cuánto me queda al mes?", "¿qué plazo tiene?"]) if (pedidoPerfil(q)) F(`9.4 · «${q}» se lee como cambio del perfil`);
    const p1 = turno(g.e, ctx, { dice: "vuelve a dejar mi plazo en 30 años" });
    if (p1.texto !== PERFIL_COPY.pregunta("el plazo en 30 años") || p1.opciones.map((o) => o.texto).join() !== "Sí, cámbialo,No, déjalo" || p1.e.perfil.plazo?.valor !== 20) F(`9.4 · el cambio del perfil con palabras no confirma o cambia antes del «Sí» («${p1.texto}»)`);
    const p2 = turno(p1.e, ctx, { toca: "dep_perfil_si" });
    if (p2.e.perfil.plazo?.valor !== 30 || !p2.opciones.some((o) => o.id === OPC_DESHACER.id) || !efectoRe.test(p2.texto.split(/(?<=\.)\s+/).pop() ?? "")) F(`9.4 · «Sí, cámbialo» no deja el plazo, «Deshacer» o el efecto («${p2.texto}»)`);
    const p3 = turno(p1.e, ctx, { toca: "dep_perfil_no" });
    if (p3.e.perfil.plazo?.valor !== 20) F("9.4 · «No, déjalo» cambia el perfil");
    // «Como estaba» toma lo de antes del último cambio guardado aquí.
    const c1 = turno(g.e, ctx, { dice: "deja mi plazo como estaba" });
    if (c1.texto !== PERFIL_COPY.pregunta("el plazo en 30 años")) F(`9.4 · «deja mi plazo como estaba» no propone lo de antes («${c1.texto}»)`);
    if (turno(nuevo(), ctx, { dice: "deja mi pie como estaba" }).texto !== PERFIL_COPY.nadaQueDeshacer) F("9.4 · «como estaba» sin un cambio previo inventa un valor");
    if (turno(g.e, ctx, { dice: "pon mi plazo en 40 años" }).e.perfilPend) F("9.4 · un plazo fuera de 5 a 30 años queda pendiente de guardar");
    // Una frase cualquiera después de la pregunta la descarta (los botones valen un turno).
    if (turno(p1.e, ctx, { dice: "¿qué gastos tiene?" }).e.perfilPend) F("9.4 · la confirmación del perfil sobrevive a otra pregunta");
    if (PERFIL_COPY.deshecho !== "Listo, dejé tu perfil como estaba." || PERFIL_COPY.efecto("ese plazo", 4000, 4500) !== "Con ese plazo te alcanza hasta UF 4.000, antes UF 4.500.") F("9.4 · los textos de deshacer o del efecto no son los aprobados");
  }

  // ── §9.5 C7-C10: LOS CONTROLES DE LA DUDA ──
  {
    const datos = "Precio: UF 3.200. Dividendo: $650.000.";
    const c = controlesDudaDepto(datos), cd = controlesDudaDepto(datos, { decidir: true });
    const tiene = (xs: string[], re: RegExp) => xs.some((x) => re.test(x));
    for (const t of ["Eso depende de tu pie. La decisión es tuya.", "Al final, tú decides.", "La decisión final es tuya.", "Eso lo decides tú."]) {
      if (!tiene(c(t, "¿qué me conviene?"), /decisi[oó]n es tuya/)) F(`9.5 · C7 · «${t}» sin que pidiera decidir pasa`);
      if (tiene(cd(t, "decide tú por mí"), /decisi[oó]n es tuya/)) F(`9.5 · C7 · «${t}» cuando pidió decidir se rechaza`);
    }
    for (const q of ["decide tú por mí", "¿tú qué harías?", "dime cuál compro", "elígelo tú"]) if (!pideDecidir(q)) F(`9.5 · C7 · «${q}» no se lee como pedir que decida`);
    for (const q of ["¿cuál me recomiendas?", "¿me conviene?", "¿qué gastos tiene?"]) if (pideDecidir(q)) F(`9.5 · C7 · «${q}» se lee como pedir que decida`);
    // La ruta: una vez por conversación (decisionDicha), y solo si pidió decidir.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const decidirOk = pideDecidir\(r\.duda\.pregunta\) && !r\.estado\.decisionDicha;/.test(ruta) || !/if \(res\.respuesta && DECISION_TUYA\.test\(res\.respuesta\)\) r\.estado\.decisionDicha = true;/.test(ruta)) F("9.5 · C7 · la ruta no limita «la decisión es tuya» a una vez y a cuando pidió decidir");
    if (!DECISION_TUYA.test("la decisión es tuya") || DECISION_TUYA.test("la decisión del banco")) F("9.5 · C7 · la muletilla no se reconoce bien");
    // C8: no sabe → dónde se ve, sin cifras de relleno.
    if (!tiene(c("No lo sé, pero el dividendo es de $650.000.", "¿el edificio tiene ascensor?"), /d[oó]nde se ve/)) F("9.5 · C8 · «no lo sé» con cifras de relleno pasa");
    if (tiene(c("No lo sé: eso se ve en la visita.", "¿el edificio tiene ascensor?"), /d[oó]nde se ve/)) F("9.5 · C8 · «no lo sé» sin cifras se rechaza");
    const dd = depto();
    const donde = dondeSeVe(dd as never);
    // H (rediseño 08-dic-2026): lo que no está en los datos se ve en la visita, nunca en la publicación.
    if (/publicaci[oó]n/.test(donde) || !/en la visita/.test(donde)) F(`9.5 · C8 · «dónde se ve» nombra la publicación o no dice la visita («${donde}»)`);
    const dF = dondeSeVe({ invertir: "/invierte/x", firmado: true } as never), dI = dondeSeVe({ invertir: "/invierte/x", firmado: false } as never);
    if (/si inviertes conmigo/.test(dF) || !/en la visita/.test(dF) || !/si inviertes conmigo/.test(dI)) F(`9.5 · C8 · con el depto firmado le ofrece invertir para verlo en la visita («${dF}»)`);
    const ctx: CtxDepto = { depto: dd, motor: motor0 };
    const te = turno(nuevo(), ctx, { dice: "¿el edificio tiene ascensor?" });
    if (te.enlaces.length) F("9.5 · C8 · lo que solo se ve en el depto trae un botón a quien no firmó (la publicación o Invertir)");
    const tf = turno(nuevo(), { depto: depto({ firmado: true }), motor: motor0 }, { dice: "¿el edificio tiene ascensor?" });
    if (tf.enlaces.length !== 1 || !/#iv2-sigue-t$/.test(tf.enlaces[0].href)) F("9.5 · C8 · a quien firmó, lo que solo se ve en el depto no lleva a «Lo que sigue» (la visita)");
    // C9: el juicio no abre con una negativa.
    for (const t of ["No te puedo recomendar uno. Este deja más al mes.", "No puedo elegir por ti: este rinde más."]) if (!tiene(c(t, "¿cuál me recomiendas?"), /negativa/)) F(`9.5 · C9 · «${t}» pasa`);
    if (tiene(c("Este deja más al mes; el otro tiene menos gastos. Depende de cuánto pie tengas.", "¿cuál me recomiendas?"), /negativa/)) F("9.5 · C9 · un juicio que abre con lo que distingue se rechaza");
    // C10: primera persona y redacción.
    for (const t of ["La tasa subirá.", "Los precios van a bajar, así que espera."]) if (!tiene(c(t, "¿va a subir?"), /predigas/)) F(`9.5 · «${t}» (una predicción) pasa`);
    for (const t of ["Franco no predice tasas.", "Franco calcula con el informe."]) if (!tiene(c(t, "¿va a subir?"), /primera persona/)) F(`9.5 · C10 · «${t}» pasa`);
    for (const t of ["Con ese alza el dividendo sube.", "Los que parten con poco pie pagan más."]) if (!tiene(c(t, "¿y si sube?"), /esa alza/)) F(`9.5 · C10 · «${t}» pasa`);
    if (tiene(c("No predigo tasas. Con esa alza, para partir necesitas más pie.", "¿y si sube?"), /primera persona|esa alza/)) F("9.5 · C10 · la redacción correcta se rechaza");
    // Las reglas del prompt lo piden en positivo (lo que el modelo lee).
    for (const re of [/primera persona/i, /esa alza/i, /para partir necesitas/i, /d[oó]nde se ve/i]) if (!re.test(REGLAS_DUDA_DEPTO)) F(`9.5 · las reglas de la duda no piden ${re}`);
  }

  // ── §9.6 G1: OFERTAR ──
  {
    // Sin la palabra «ofertar» también (la mutación del 07-dic: «a qué precio …» quitado pasaba verde con la sugerencia sola).
    for (const q of ["¿a qué precio lo compro?", "¿a qué precio conviene?", "¿a qué precio cierro?", "¿cuánto ofrezco?"]) if (temaDepto(q) !== "ofertar" || esDuda(q)) F(`9.6 · «${q}» no es el tema ofertar`);
    if (temaDepto("¿A qué precio conviene ofertar?") !== "ofertar" || esDuda("¿A qué precio conviene ofertar?") || temaDepto("¿cuánto le ofrezco?") !== "ofertar") F("9.6 · «¿A qué precio conviene ofertar?» no es el tema ofertar o va a la duda");
    if (OFERTAR_COPY.sugerencia !== "¿A qué precio conviene ofertar?" || !sugerenciasDepto(depto()).includes(OFERTAR_COPY.sugerencia)) F("9.6 · falta la sugerencia «¿A qué precio conviene ofertar?»");
    // El capítulo III por veredicto, sobre los seeds: el caso calza con el veredicto y la frase es la del caso.
    const vistos = new Set<string>();
    for (const s of GOLDEN_SEEDS.slice(0, 12)) {
      const inp = s.input as AnalisisInput;
      const r = recomputeResultsForLegacy(inp, GOLDEN_UF, s.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
      let o: OfertaDepto;
      try { o = ofertaDelInforme(r, inp, GOLDEN_UF); } catch (err) { F(`9.6 · [${s.key}] ofertaDelInforme lanza (${(err as Error).message})`); continue; }
      if (o.tipo !== "informe") { F(`9.6 · [${s.key}] la oferta del informe no es del informe`); continue; }
      vistos.add(o.caso);
      if ((r.veredicto === "COMPRAR") !== (o.caso === "comprar")) F(`9.6 · [${s.key}] ${r.veredicto} da el caso «${o.caso}»`);
      const f = fraseOferta(o);
      const esperada = o.caso === "comprar" ? (o.uf != null ? OFERTAR_COPY.comprar(o.uf) : OFERTAR_COPY.comprarSinTope) : o.caso === "desde" ? OFERTAR_COPY.desde(o.uf!) : o.caso === "sin_descuento" ? OFERTAR_COPY.sinDescuento : OFERTAR_COPY.sinSalida;
      if (f !== esperada) F(`9.6 · [${s.key}] la frase de ofertar no es la del caso («${f}»)`);
      if (o.caso === "desde" && !(o.uf! < inp.precio)) F(`9.6 · [${s.key}] «conviene desde UF ${o.uf}» no es menor que el precio (${inp.precio})`);
      dichos.push(f);
    }
    if (vistos.size < 2) F(`9.6 · los seeds no ejercitan más de un caso de ofertar (${[...vistos].join()})`);
    // Quien abrió con crédito: la frase y, una vez por depto, Invertir con Franco.
    const oi: OfertaDepto = { tipo: "informe", caso: "desde", uf: 2900 };
    const d = depto({ oferta: oi });
    const t1 = turno(nuevo(), { depto: d, motor: motor0 }, { dice: "¿A qué precio conviene ofertar?" });
    if (t1.texto !== `${OFERTAR_COPY.desde(2900)} ${EXPLICAR_COPY.ofertarInvertir}` || !t1.enlaces.some((x) => x.tipo === "invertir") || t1.r.duda) F(`9.6 · ofertar en el informe no dice la frase con Invertir con Franco («${t1.texto}»)`);
    const t2 = turno(t1.e, { depto: d, motor: motor0 }, { dice: "¿cuánto le ofrezco?" });
    if (t2.texto !== OFERTAR_COPY.desde(2900) || t2.enlaces.length) F(`9.6 · Invertir con Franco sale dos veces por depto («${t2.texto}»)`);
    if (turno(nuevo(), { depto: depto({ oferta: oi, invertir: null }), motor: motor0 }, { dice: "¿cuánto le ofrezco?" }).enlaces.length) F("9.6 · sin la puerta de Invertir con Franco, igual la ofrece");
    // BUSCAR OTRA: no se ofrece invertir en un depto que Franco dice que no conviene (rediseño 08-dic-2026).
    { const tb = turno(nuevo(), { depto: depto({ oferta: { tipo: "informe", caso: "sin_salida", uf: null }, veredicto: "BUSCAR OTRA" }), motor: motor0 }, { dice: "¿cuánto le ofrezco?" }); if (tb.enlaces.some((x) => x.tipo === "invertir")) F(`9.6 · en BUSCAR OTRA se ofrece invertir con Franco («${tb.texto}»)`); }
    // En pausa (firmó y la oferta espera): dice hasta dónde sigue conviniendo según el informe (`limiteInforme`).
    { const dp = { ...depto({ oferta: { tipo: "sin_rango" }, firmado: true, limiteInforme: 3100 }), siguiente: { chip: B4_COPY.pausaChip } } as unknown as DeptoAbierto; const tp = turno(nuevo(), { depto: dp, motor: motor0 }, { dice: "¿cuánto le ofrezco?" }); if (!tp.texto.includes("pausa") || !tp.texto.includes("hasta UF 3.100 sigue conviniendo")) F(`9.6 · con el rango en pausa no dice el límite del informe («${tp.texto}»)`); }
    // Quien invierte con Franco: el rango, el recomendado, la postura y las razones, como su página; «Ver mi depto» desde el informe.
    const or: OfertaDepto = { tipo: "rango", recomendadoUF: 3050, pisoUF: 2950, altoUF: 3150, postura: Object.keys(POSTURA_COPY)[0] as never, razones: ["Lleva 90 días publicado", "Hay dos parecidos más baratos"], firmadaUF: null };
    const df = depto({ oferta: or, firmado: true });
    const t3 = turno(nuevo(), { depto: df, motor: motor0 }, { dice: "¿A qué precio conviene ofertar?" });
    const pos = POSTURA_COPY[or.postura as keyof typeof POSTURA_COPY];
    if (!t3.texto.startsWith(OFERTAR_COPY.rango(3050, 2950, 3150, pos.charAt(0).toLowerCase() + pos.slice(1))) || /: [A-ZÁÉÍÓÚ]/.test(t3.texto) || !t3.texto.includes("Lleva 90 días publicado.") || !t3.texto.includes("Hay dos parecidos más baratos.") || t3.enlaces.some((x) => x.tipo === "invertir")) F(`9.6 · ofertar con Invertir con Franco no da el rango, la postura y las razones («${t3.texto}»)`);
    if (!t3.enlaces.some((x) => x.tipo === "mis_deptos" && x.href === `/invierte/depto/${AVISO}`)) F("9.6 · desde el informe, el rango no lleva a su página");
    const t4 = turno(nuevo(), { depto: depto({ oferta: { ...or, firmadaUF: 3000 }, firmado: true }), motor: motor0 }, { dice: "¿cuánto le ofrezco?" });
    if (!t4.texto.startsWith(OFERTAR_COPY.firmada(3000))) F("9.6 · con la oferta firmada, no lo dice primero");
    if (turno(nuevo(), { depto: depto({ oferta: { tipo: "sin_rango" }, firmado: true }), motor: motor0 }, { dice: "¿cuánto le ofrezco?" }).texto !== OFERTAR_COPY.sinRango) F("9.6 · sin rango todavía, no dice dónde lo verá");
    // Sin oferta armada (el armado falló): lo dice y, en la misma burbuja, lo que sí responde (la regla A4 de la parte 3: nunca sola).
    { const t = turno(nuevo(), { depto: depto({ oferta: null }), motor: motor0 }, { dice: "¿cuánto le ofrezco?" }).texto; if (!/todavía no lo tengo/.test(t) || !t.endsWith(PUEDO_DECIR)) F(`9.6 · sin oferta armada, inventa o queda sin salida («${t}»)`); }
    // El servidor la arma en los tres caminos (informe, Mis deptos con informe y Mis deptos con datos fijos o ficha).
    const ds = sinComentarios(leer("src/lib/franco-conversa/depto/datos-servidor.ts"));
    if ((ds.match(/siguiente, oferta(, limiteInforme: limiteDe\(|\s*\}\))/g) ?? []).length < 3 || (ds.match(/limiteInforme: limiteDe\(/g) ?? []).length < 2 || !/args\.firmado && avisoId \? await rangoDelDepto\([^)]*\) : delInforme/.test(ds) || !/delInforme = ofertaSegura\(\(\) => ofertaDelInforme\(results, input,/.test(ds)) F("9.6 · datos-servidor no arma la oferta (y el límite del informe) en los tres caminos");
  }

  // ── §9.8 LAS SUGERENCIAS SON EL PASO NATURAL DE LO QUE SE RESPONDIÓ (rediseño 08-dic-2026, archivo aprobado › «Sugerencias») ──
  // Escritas aquí a mano desde el archivo, no leídas de `sugerenciasTras`: tras el dividendo, más pie y lo que queda; tras el arriendo, lo que queda
  // y lo que rinde; tras lo que rinde, el porqué y lo que queda. Y nunca una que ya preguntó.
  {
    const ctx: CtxDepto = { depto: depto(), motor: motor0 };
    const v = (ctx.depto as DeptoAbierto).veredicto;
    const casos: Array<[string, string[]]> = [
      ["¿Cuánto es el dividendo?", ["¿Y si pongo más pie?", "¿Cuánto me queda al mes?"]],
      ["¿Cuánto se arrienda?", ["¿Cuánto me queda al mes?", "¿Cuánto rinde?"]],
      ["¿Cuánto rinde?", [preguntaPorQue(String(v)), "¿Cuánto me queda al mes?"]],
    ];
    for (const [q, esp] of casos) {
      const t = turno(nuevo(), ctx, { dice: q });
      if (JSON.stringify(t.sugerencias.slice(0, 2)) !== JSON.stringify(esp)) F(`9.8 · tras «${q}» las sugerencias no son el paso natural (${t.sugerencias.join(" · ")})`);
    }
    const t1 = turno(nuevo(), ctx, { dice: "¿Cuánto me queda al mes?" });
    const t2 = turno(t1.e, ctx, { dice: "¿Cuánto es el dividendo?" });
    if (t2.sugerencias.includes("¿Cuánto me queda al mes?")) F(`9.8 · tras preguntar lo que queda, se le vuelve a sugerir (${t2.sugerencias.join(" · ")})`);
  }

  // ── §13 D · LA SITUACIÓN ES LA FUENTE DEL PASO (rediseño 08-dic-2026, archivo aprobado › «Las situaciones principales» y «Situaciones
  // que cambian la respuesta»). Lo esperado se escribe aquí desde el archivo; los deptos son fixtures sobre el mismo informe.
  {
    const conSig = (etapa: string, chip: string | null, o: Parameters<typeof depto>[0] = {}) =>
      ({ ...depto({ firmado: true, invertir: null, ...o }), pantalla: "mis_deptos", siguiente: { etapa, chip, titulo: chip ? "Tienes un acuerdo por otro depto. Este depto queda en pausa." : null, texto: null, noAvanzaMotivo: null } }) as unknown as DeptoAbierto;
    // La situación, leída del depto.
    const sI = situacionDe(depto()), sF = situacionDe(conSig("en_pausa", B4_COPY.pausaChip)), sA = situacionDe({ ...depto(), avisoId: null });
    if (sI.principal !== "informe" || sF.principal !== "firmado" || !sF.cambios.includes("pausa") || sA.principal !== "de_afuera") F(`13 · la situación no sale del depto (${sI.principal} · ${sF.principal}/${sF.cambios} · ${sA.principal})`);
    if (!situacionDe(conSig("en_firme", "Te toca a ti")).cambios.includes("acuerdo") || situacionDe(conSig("listo", "Te toca a ti")).cambios.includes("acuerdo")) F("13 · el acuerdo no se lee de la etapa");
    // Traído de afuera: «¿Qué hago ahora?» explica que no hay orden posible y ofrece parecidos; nunca invertir.
    const tA = turno(nuevo(), { depto: { ...depto(), avisoId: null }, motor: motor0 }, { dice: "¿Qué hago ahora?" });
    if (tA.texto !== SITUACION_COPY.deAfueraAhora || tA.enlaces.some((x) => x.tipo === "invertir") || !tA.sugerencias.includes(EXPLICAR_COPY.parecidosSug)) F(`13 · traído de afuera, «qué hago ahora» no es el del archivo («${tA.texto}»)`);
    // En pausa, en su página: la etapa con las palabras de la página y la alternativa más parecida.
    const tP = turno(nuevo(), { depto: conSig("en_pausa", B4_COPY.pausaChip), motor: motor0 }, { dice: "¿Qué hago ahora?" });
    if (!tP.texto.startsWith("Está en pausa") || !tP.sugerencias.includes(EXPLICAR_COPY.parecidosSug)) F(`13 · en pausa, «qué hago ahora» no da el estado y la alternativa («${tP.texto}» · ${tP.sugerencias.join(" · ")})`);
    // Con un acuerdo, el precio no se simula como si siguiera abierto; el pie sí.
    const dAc = conSig("en_firme", "Te toca a ti");
    const tAc = turno(nuevo(), { depto: dAc, motor: motor0 }, { dice: "¿y si lo compro en UF 2.500?" });
    if (tAc.texto !== SITUACION_COPY.acuerdoPrecio) F(`13 · con un acuerdo, se simula el precio como si siguiera abierto («${tAc.texto}»)`);
    if (turno(nuevo(), { depto: dAc, motor: motor0 }, { dice: "¿y si pongo 30 % de pie?" }).texto === SITUACION_COPY.acuerdoPrecio) F("13 · con un acuerdo, tampoco deja simular el pie");
    // La publicación cambió de precio: lo dice antes de la respuesta, en su burbuja, una vez por depto, con los dos precios.
    const pub = Math.round((in0.precio * 1.08) / 10) * 10;
    const dPc = depto({ publicadoUF: pub });
    const r1 = decidirEnDepto(nuevo(), { tipo: "dice", texto: "¿Cuánto es el dividendo?" }, { depto: dPc, motor: motor0 });
    const p0 = (r1.decision.partes[0] as { d?: { texto?: string } } | undefined)?.d?.texto ?? "";
    if (p0 !== SITUACION_COPY.precioCambio(pub, in0.precio) || r1.decision.partes.length < 2 || !p0.includes(pub.toLocaleString("es-CL")) || !p0.includes(in0.precio.toLocaleString("es-CL"))) F(`13 · con el precio cambiado no lo dice primero, con los dos precios («${p0}»)`);
    const r2 = decidirEnDepto(r1.estado, { tipo: "dice", texto: "¿Cuánto rinde?" }, { depto: dPc, motor: motor0 });
    if (r2.decision.partes.length !== 1) F("13 · el aviso del precio cambiado se repite en el mismo depto");
    if (decidirEnDepto(nuevo(), { tipo: "dice", texto: "¿Cuánto rinde?" }, { depto: depto(), motor: motor0 }).decision.partes.length !== 1) F("13 · sin precio cambiado, igual sale el aviso");
    // Nunca manda a donde no ha estado: a quien no firmó, ninguna respuesta le habla de Mis deptos ni de «Lo que sigue», ni lo lleva ahí.
    let e = nuevo();
    const ctxNF: CtxDepto = { depto: depto(), motor: motor0 };
    for (const q of ["¿Qué hago ahora?", "¿puedo ir a verlo?", "¿Dónde queda?", "¿A qué precio conviene ofertar?", "¿Me conviene?", "¿Cuál es el mayor riesgo?", "¿Por qué dice COMPRAR?", "¿Qué ve Franco?", "¿cuándo lo visito?", "¿Y si pongo más pie?"]) {
      const t = turno(e, ctxNF, { dice: q }); e = t.e;
      if (/Mis deptos|Lo que sigue|tu depto/.test(t.texto) || t.enlaces.some((x) => x.tipo === "mis_deptos")) F(`13 · a quien no firmó, «${q}» lo manda a donde no ha estado («${t.texto}»)`);
    }
  }

  // ── §9.7 G2: LA VUELTA AL MAPA ──
  {
    const d = depto();
    const ctx: CtxDepto = { depto: d, motor: motor0, perfilGuardado: { rentaCLP: 3_500_000, pieUF: 800, plazoAnios: 30 }, mercado: { tasaPct: 4.5, uf: GOLDEN_UF } };
    const e0 = nuevo();
    const sim = turno(e0, ctx, { dice: "¿y si pongo 30 % de pie?" });
    if (JSON.stringify(sim.e.perfil) !== JSON.stringify(e0.perfil) || JSON.stringify(sim.e.tope ?? null) !== JSON.stringify(e0.tope ?? null)) F("9.7 · simular sin guardar cambia el perfil o el tope (el mapa)");
    const v = vueltaDe(d, sim.e, null);
    if (v.clave !== d.clave || !v.simulado || v.dicha || v.nombre !== "Ñuñoa") F(`9.7 · la vuelta no recuerda el depto o lo simulado (${JSON.stringify(v)})`);
    if (vueltaDe(d, e0, null).simulado) F("9.7 · sin simular, la vuelta dice que simuló");
    const est = { ...sim.e, vueltaDepto: v };
    const a = vueltaAlMapa(est, d.clave);
    if (!a || a.texto !== `${VUELTA_COPY.pregunta("Ñuñoa")} ${VUELTA_COPY.simulado}` || !a.estado.vueltaDepto?.dicha) F(`9.7 · al volver al mapa no pregunta «¿Seguimos con el de Ñuñoa?» con lo simulado («${a?.texto}»)`);
    if (a && vueltaAlMapa(a.estado, d.clave)) F("9.7 · la vuelta se dice dos veces");
    if (vueltaAlMapa(est, "analisis:cccccccc-bbbb-4ccc-8ddd-eeeeeeeeeeee") || vueltaAlMapa(est, null)) F("9.7 · la vuelta se dice viniendo de otro lugar");
    if (vueltaAlMapa({ ...est, vueltaDepto: { ...v, simulado: false } }, d.clave)?.texto !== VUELTA_COPY.pregunta("Ñuñoa")) F("9.7 · sin simular, la vuelta agrega lo de la simulación");
    if (vueltaDe(d, a!.estado, a!.estado.vueltaDepto ?? null).dicha !== true) F("9.7 · un turno más en el mismo depto vuelve a habilitar la vuelta");
    if (hrefVuelta(d.clave) !== `/analisis/${ANALISIS}` || hrefVuelta(`aviso:${AVISO}`) !== `/invierte/depto/${AVISO}` || hrefVuelta("x:1")) F("9.7 · el botón no vuelve al informe o a su página");
    // La pantalla del mapa: la vuelta como mensaje, con su botón, UNA vez; los botones del depto no viajan al mapa.
    // La pantalla del mapa importa CSS (sus tarjetas): se ignora, como en los otros tiers que la cargan.
    (require as unknown as { extensions: Record<string, (m: { exports: unknown }) => void> }).extensions[".css"] = (m) => { m.exports = {}; };
    const { enEsteLugar } = await import("../../../src/app/explorar/asesoria/conversacion");
    type G = Parameters<typeof enEsteLugar>[0];
    const g: G = { estado: est, hilo: [{ id: 1, quien: "franco", m: { tipo: "texto", texto: "hola" } }], opciones: [{ id: "dep_deshacer", texto: "Deshacer" }, { id: "sim_guardar_si", texto: "Sí" }], campo: null, esperaMapa: false, puntoMuertoS: 40, contacto: false, sugerencias: ["x"], enDepto: d.clave } as unknown as G;
    const m1 = enEsteLugar(g, null);
    const ult = m1.hilo[m1.hilo.length - 1] as unknown as { m: { texto: string } };
    if (m1.hilo.length !== 2 || ult.m.texto !== a?.texto || m1.opciones.map((o) => o.id).join() !== OPC_VOLVER_DEPTO || m1.opciones[0].texto !== VUELTA_COPY.boton) F("9.7 · en el mapa la vuelta no aparece con su botón");
    const m2 = enEsteLugar({ ...m1, enDepto: d.clave } as G, null);
    if (m2.hilo.length !== 2) F("9.7 · en el mapa la vuelta aparece dos veces");
    const m3 = enEsteLugar({ ...g, estado: { ...est, vueltaDepto: null } } as G, null);
    if (m3.opciones.some((o) => o.id.startsWith("dep_") || o.id.startsWith("sim_"))) F("9.7 · los botones del depto viajan al mapa");
    const ase = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    if (!/if \(o\.id === OPC_VOLVER_DEPTO\) \{ const h = cv\.estado\?\.vueltaDepto \? hrefVuelta\(cv\.estado\.vueltaDepto\.clave\) : null; if \(h\) router\.push\(h\); return; \}/.test(ase)) F("9.7 · el botón «Volver a él» no lleva al depto");
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/if \(depto\.tipo === "abierto"\) r\.estado\.vueltaDepto = vueltaDe\(depto, r\.estado, estado\.vueltaDepto \?\? null\);/.test(ruta)) F("9.7 · la ruta no recuerda el depto para la vuelta");
  }

  // ── §9.8 G4: LA FRASE PROVISORIA NO ESTÁ EN EL CÓDIGO ──
  {
    const archivos: string[] = [];
    const walk = (p: string) => { for (const x of readdirSync(p)) { const q = join(p, x); if (statSync(q).isDirectory()) walk(q); else if (/\.(ts|tsx)$/.test(x)) archivos.push(q); } };
    walk("src");
    const con = archivos.filter((p) => /todav[ií]a no puedo responderlo/i.test(leer(p)));
    if (con.length) F(`9.8 · «Eso todavía no puedo responderlo aquí» sigue en ${con.join(", ")}`);
    if (archivos.length < 100) F(`9.8 · el barrido de src no corrió (${archivos.length} archivos)`);
  }

  // ── §10 PARTE 4b (07-dic-2026, correcciones de Fabrizio sobre la pasada en computador) ──
  // §10.1 EL PANEL DEL COMPUTADOR ES EL DEL MAPA: cerrado, el botón redondo; abierto, el mismo ancho y alto, de tamaño fijo con el hilo con
  // scroll adentro. Se ata al CSS del mapa (asesoria.css): si el mapa cambia, esto se pone rojo.
  {
    const css = sinComentarios(leer("src/components/franco/barra-depto.css"));
    const mapa = sinComentarios(leer("src/app/explorar/asesoria/asesoria.css"));
    const med = (src: string) => [...src.matchAll(/@media \(min-width: 768px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]).join("\n");
    const regla = (src: string, sel: string) => (new RegExp(`(?:^|\\s)${sel.replace(/[.[\]()]/g, "\\$&")} \\{([^}]*)\\}`).exec(src)?.[1] ?? "");
    const prop = (r: string, p: string) => new RegExp(`(?:^|[;{\\s])${p}: ([^;]+);`).exec(r)?.[1]?.trim() ?? null;
    const hojaM = /\.as-hoja \{ (left: auto;[^}]*)\}/.exec(mapa)?.[1] ?? "", fabM = regla(mapa, ".as-fab"), fabM768 = /@media \(min-width: 768px\) \{ \.as-fab \{([^}]*)\} \}/.exec(mapa)?.[1] ?? "";
    const panelD = regla(med(css), ".fd-barra"), fabD = regla(med(css), ".fd-fab"), circD = regla(med(css), ".fd-circulo"), circ = regla(css, ".fd-circulo");
    if (!hojaM || !fabM || !panelD || !fabD || !circD) F(`10.1 · no encuentro el panel o el botón (mapa: ${!!hojaM}/${!!fabM}; depto: ${!!panelD}/${!!fabD}/${!!circD})`);
    else {
      for (const p of ["right", "top", "width", "border-radius", "box-shadow"]) if (prop(hojaM, p) !== prop(panelD, p)) F(`10.1 · el panel del depto tiene ${p} «${prop(panelD, p)}» y el del mapa «${prop(hojaM, p)}»`);
      if (prop(hojaM, "bottom") !== "16px" || prop(panelD, "bottom") !== "calc(16px + var(--fd-abajo, 0px))") F(`10.1 · el panel no termina a 16 px de abajo como el del mapa (${prop(panelD, "bottom")})`);
      if (/(?:^|[;{\s])(max-)?height: /.test(panelD)) F("10.1 · el panel del computador cambia de alto con el contenido (max-height o height propios)");
      for (const p of ["width", "height", "border-radius", "background", "box-shadow"]) if (prop(fabM, p) !== prop(fabD, p)) F(`10.1 · el botón del depto tiene ${p} «${prop(fabD, p)}» y el del mapa «${prop(fabM, p)}»`);
      if (prop(fabM768, "right") !== prop(circ, "right") || prop(circD, "bottom") !== "calc(16px + var(--fd-abajo, 0px))") F("10.1 · el botón no queda en la esquina del mapa (16 px)");
    }
    const tsx = sinComentarios(leer("src/components/franco/BarraDepto.tsx"));
    // REDISEÑO (08-dic-2026, láminas 13 y 13a): cerrado, en el teléfono y en el computador, solo el círculo; la hoja no se dibuja.
    if (!/\{!abierta && \(\s*<div ref=\{boton\} className="fd-circulo"/.test(tsx) || !/\{abierta && \(\s*<div ref=\{raiz\} className="fd-barra"/.test(tsx) || /\.fd-barra:not\(\[data-abierta\]\)/.test(css)) F("10.1 · cerrado queda algo más que el círculo (o la hoja se dibuja plegada)");
    if (!/^\.fd-hilo \{ (position: relative; )?flex: 1 1 auto; min-height: 0;[^}]*overflow-y: auto;/m.test(css)) F("10.1 · el hilo de la hoja no ocupa el alto con su scroll adentro");
    if (!/<button type="button" className="fd-fab" onClick=\{\(\) => setAbierta\(true\)\}/.test(tsx)) F("10.1 · el botón redondo no abre la hoja");
    const { PANEL_COMPU, correrContenido } = await import("../../../src/components/franco/BarraDepto");
    if (PANEL_COMPU.ancho !== 400 || PANEL_COMPU.arriba !== 128 || PANEL_COMPU.margen !== 16 || PANEL_COMPU.boton !== 56 || PANEL_COMPU.desde !== 768) F(`10.1 · PANEL_COMPU no es el del mapa (${JSON.stringify(PANEL_COMPU)})`);
    if (prop(hojaM, "width") !== `${PANEL_COMPU.ancho}px` || prop(hojaM, "top") !== `${PANEL_COMPU.arriba}px`) F("10.1 · PANEL_COMPU no calza con el CSS del mapa");
    // §10.2 SE CORRE EL CONTENIDO, NO LA CABECERA: solo si algo queda bajo el panel, y la cabecera no lleva la clase.
    if (correrContenido(1440, [1100, 600]) !== 432) F("10.2 · con contenido bajo el panel, no se corre el ancho del panel con sus márgenes");
    if (correrContenido(1440, [1023, 900]) !== 0) F("10.2 · sin contenido bajo el panel, igual se corre la página");
    if (correrContenido(1920, [1510]) !== 432) F("10.2 · a 1920 el contenido que roza el panel no se corre");
    if (!/body\.fd-panel-abierto \.fd-corre \{ padding-right: var\(--fd-correr, 0px\) !important;/.test(css)) F("10.2 · el contenido no se corre con el panel abierto");
    if (/body\.fd-panel-abierto \{[^}]*padding-right/.test(css) || /header\.hf \{[^}]*margin-right/.test(css)) F("10.2 · se corre la página entera (la cabecera queda cortada, con la franja blanca)");
    if (!/for \(let e: Element = cabecera; e !== body && e\.parentElement; e = e\.parentElement\) \{\s*for \(const h of Array\.from\(e\.parentElement\.children\)\) if \(h !== e && sirve\(h\)\) out\.push\(h\);/.test(tsx)) F("10.2 · lo que se corre no excluye la cadena de la cabecera");
    if (!/for \(const x of contenidoACorrer\(document\.querySelector\(SELECTOR_CABECERA\), b\)\) x\.classList\.add\("fd-corre"\);/.test(tsx) || !/if \(x\.closest\(`\$\{SELECTOR_CABECERA\}, \.fd-barra, \.fd-fab`\)\) continue;/.test(tsx)) F("10.2 · el contenido que se mide o se corre incluye la cabecera o el panel");
    // Mis deptos corrido (~750 px en un notebook): el tablero de Invierte, hecho para la ventana de computador, pasa a una columna, la cabeza a
    // dos filas y el camino con los textos partidos (medido: sin esto se montaban los pasos y se cortaban las cifras).
    const angosto = /@media \(min-width: 768px\) and \(max-width: 1499px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    if (!/body\.fd-panel-abierto \.fd-corre \.iv2-dp-tablero \{ grid-template-columns: minmax\(0, 1fr\); grid-template-areas: "cab" "cam" "izq" "der"; \}/.test(angosto)) F("10.2 · con el panel abierto en un notebook, el tablero de Mis deptos sigue en dos columnas apretadas");
    if (!/\.iv2-dp-info \{ grid-column: 1 \/ -1; grid-row: 1; \}/.test(angosto) || !/:not\(:has\(\.iv2-dp-fotos:not\(\[data-buscando\]\) img\)\) \.iv2-dp-mapa-fila \{ grid-column: 1 \/ -1; \}/.test(angosto)) F("10.2 · la cabeza de Mis deptos no pasa a dos filas (o el mapa queda a medias sin fotos)");
    if (!/\.iv2-dp-paso-t, body\.fd-panel-abierto \.fd-corre \.iv2-dp-paso-s \{ white-space: normal; \}/.test(angosto)) F("10.2 · los textos del camino no se parten con el contenido corrido (se montan)");
    // REDISEÑO (08-dic-2026, lámina 13b): en el teléfono, la hoja abierta es la del chat del mapa (asesoria.css › .as-hoja): de 76 px
    // arriba hasta abajo, de borde a borde, de tamaño fijo, con el lugar del teclado abajo.
    const hojaCel = regla(mapa, ".as-hoja"), fdCel = regla(css, ".fd-barra");
    for (const p of ["left", "right", "top", "bottom"]) if (!prop(hojaCel, p) || prop(hojaCel, p) !== prop(fdCel, p)) F(`10.2 · la hoja del depto en el teléfono tiene ${p} «${prop(fdCel, p)}» y la del mapa «${prop(hojaCel, p)}»`);
    if (prop(fdCel, "padding-bottom") !== "var(--fd-teclado, 0px)" || !/h\.style\.setProperty\("--fd-teclado", `\$\{Math\.round\(tapa\)\}px`\)/.test(tsx)) F("10.2 · con el teclado del celular, la hoja no deja su lugar abajo (el campo queda tapado)");
    // §10.3 LAS OPCIONES PARA ELEGIR, TODAS IGUALES: de borde, una por línea, sin ninguna destacada.
    if (!/const eleccion = opciones\.length > 0 && opciones\.every\(\(o\) => o\.id\.startsWith\("dep_cmp_"\)\);/.test(tsx) || !/className=\{eleccion \? "fd-opcion fd-eleccion" : i === 0 \? "fd-opcion fd-opcion-principal" : "fd-opcion"\}/.test(tsx)) F("10.3 · en «¿Con cuál?» una opción sale destacada");
    // ⚠ ACTA (08-dic-2026, pasada A5): con «Ver ese depto» en negro, ninguna opción sale principal (un solo botón principal); ver §A5.
    const el = regla(css, ".fd-eleccion");
    if (prop(el, "background") !== "#FFFFFF" || prop(el, "width") !== "100%" || prop(el, "white-space") !== "normal" || !/\.fd-opciones\[data-eleccion\] \{ flex-direction: column;/.test(css)) F("10.3 · las opciones de «¿Con cuál?» no van de borde, una por línea, con el texto partido adentro");
  }

  // §10.4 EL RANGO DEL ARRIENDO SALE DE LOS COMPARABLES: del percentil 10 al 90 de la muestra del informe, llevada al depto como la mediana.
  {
    const { rangoArriendoDe, arriendosLlevados, RANGO_ARRIENDO } = await import("../../../src/lib/franco-conversa/depto/rango-arriendo");
    const A = in0.arriendo, sup = in0.superficie;
    const m2Med = Math.round(sup * 0.9 * 10) / 10, elas = 0.6, fac = Math.pow(sup / m2Med, elas);
    const llevadosEsperados = Array.from({ length: 12 }, (_, i) => A * (0.7 + 0.05 * i));
    const conMuestra = (n: number, o: { modo?: "conDorms" | "sinDorms"; premio?: number; sinAjuste?: true } = {}) => {
      const avisos = llevadosEsperados.slice(0, n).map((v, i) => o.modo === "sinDorms" ? { distanciaM: 100 + i, precio: Math.round((v / sup) * (sup + i)), m2: sup + i } : { distanciaM: 100 + i, precio: Math.round(o.sinAjuste ? v : v / fac), m2: sup });
      return { ...in0, zonaRadio: { arriendoPromedio: A, sampleSizeArriendo: n, arriendoFuente: "radio", radioMetros: 800, ...(o.premio ? { premioNuevoPct: o.premio } : {}),
        muestraArriendo: { modo: o.modo ?? "conDorms", avisos, ...(o.modo === "sinDorms" || o.sinAjuste ? {} : { ajuste: { medianaMensual: Math.round(A / fac), m2Mediano: m2Med, elasticidad: elas } }) } } } as unknown as AnalisisInput;
    };
    const pct = (xs: number[], q: number) => { const o = [...xs].sort((a, b) => a - b), k = (o.length - 1) * q, a = Math.floor(k), b = Math.ceil(k); return o[a] + (o[b] - o[a]) * (k - a); };
    const esperado = (xs: number[]) => ({ min: Math.floor(pct(xs, 0.1) / 1000) * 1000, max: Math.ceil(pct(xs, 0.9) / 1000) * 1000 });
    const r12 = rangoArriendoDe(conMuestra(12)), e12 = esperado(llevadosEsperados);
    if (!r12 || r12.como !== "p10p90" || r12.n !== 12 || Math.abs(r12.min - e12.min) > 1000 || Math.abs(r12.max - e12.max) > 1000) F(`10.4 · con 12 comparables el rango no es del percentil 10 al 90 llevado al depto (${JSON.stringify(r12)} contra ${JSON.stringify(e12)})`);
    const ll = arriendosLlevados(conMuestra(12)) ?? [];
    if (ll.length !== 12 || ll.some((x, i) => Math.abs(x - llevadosEsperados[i]) > 2)) F("10.4 · los comparables no se llevan al depto con el mismo factor que la mediana");
    const r7 = rangoArriendoDe(conMuestra(7));
    if (!r7 || r7.como !== "extremos" || Math.abs(r7.min - Math.floor(llevadosEsperados[0] / 1000) * 1000) > 1000 || Math.abs(r7.max - Math.ceil(llevadosEsperados[6] / 1000) * 1000) > 1000) F(`10.4 · con 7 comparables el rango no va del más bajo al más alto (${JSON.stringify(r7)})`);
    if (rangoArriendoDe(conMuestra(RANGO_ARRIENDO.minimo - 1)) !== null || rangoArriendoDe(in0) !== null) F("10.4 · con menos de 5 comparables, o sin muestra, igual hay rango");
    const rs = rangoArriendoDe(conMuestra(12, { modo: "sinDorms" }));
    if (!rs || Math.abs(rs.min - e12.min) > 2000 || Math.abs(rs.max - e12.max) > 2000) F(`10.4 · sin dormitorios el rango no sale del precio por m² × los m² del depto (${JSON.stringify(rs)})`);
    const rp = rangoArriendoDe(conMuestra(12, { premio: 10 }));
    if (!rp || Math.abs(rp.max - Math.ceil((pct(llevadosEsperados, 0.9) * 1.1) / 1000) * 1000) > 1000) F("10.4 · en obra nueva el rango no lleva el premio de la referencia");
    // El motor lo lleva; dentro se simula, fuera se dice el rango y el arriendo del informe, sin simular.
    const inR = conMuestra(12);
    const rR = recomputeResultsForLegacy(inR, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
    const mR = motorDelInforme({ input: inR, results: rR, ufFrozen: GOLDEN_UF, medianaComuna: s0.mediana, asOf: GOLDEN_ASOF, args: args() });
    if (JSON.stringify(mR.rangoArriendo) !== JSON.stringify(r12)) F("10.4 · el motor del informe no lleva el rango de sus comparables");
    const dR = { ...deptoDelInforme({ ...args(), results: rR, input: inR, veredicto: (rR.veredicto ?? "COMPRAR") as never }), comuna: "Ñuñoa" } as DeptoAbierto;
    const ctxR: CtxDepto = { depto: dR, motor: mR, mercado: { tasaPct: 4.5, uf: GOLDEN_UF } };
    const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;
    const fuera = SIM_COPY.arriendoFuera(pesos(r12!.min), pesos(r12!.max), pesos(A));
    for (const q of ["¿y si lo arriendo en 30 % más?", "¿y si lo arriendo en 40 % menos?", "¿y si lo arriendo en 20 millones?"]) {
      const t = turno(nuevo(), ctxR, { dice: q });
      if (t.texto !== fuera || t.r.decision.partes.some((p) => p.p === "depto_sim")) F(`10.4 · [${q}] fuera del rango de la zona no dice «${fuera}» o simula («${t.texto}»)`);
    }
    for (const q of ["¿y si lo arriendo en 10 % más?", "¿y si lo arriendo en 20 % menos?"]) {
      const t = turno(nuevo(), ctxR, { dice: q });
      if (!t.r.decision.partes.some((p) => p.p === "depto_sim")) F(`10.4 · [${q}] dentro del rango de la zona no simula («${t.texto}»)`);
    }
    if (SIM_COPY.arriendoFuera("$1", "$2", "$3") !== "Los deptos parecidos de la zona se arriendan entre $1 y $2. El informe estima $3 para este.") F("10.4 · la frase del rango no es la de Fabrizio");
    // «Simulo» no aparece en lo que dice Franco dentro del depto: habla del mercado, no de su herramienta.
    for (const f of ["simular.ts", "responder.ts", "comparar.ts", "ofertar.ts", "vuelta.ts"]) {
      const src = sinComentarios(leer(`src/lib/franco-conversa/depto/${f}`));
      const m = /[`"'][^`"'\n]*\b[Ss]imulo\b[^`"'\n]*[`"']/.exec(src);
      if (m) F(`10.4 · ${f} dice «simulo»: ${m[0].slice(0, 80)}`);
    }
    for (const t of dichos) if (/\b[Ss]imulo\b/.test(t)) F(`10.4 · Franco dijo «simulo»: «${t}»`);
  }

  // §10.5 LA SALIDA DE UN «NO LO TENGO» NOMBRA SOLO LO QUE EL DEPTO TIENE (la matriz con las filas reales de qa-puertac: el depto de Mis deptos
  // sin informe ni datos fijos solo tiene arriendo y rentabilidad; antes prometía lo que queda al mes y los gastos, y ofrecía preguntarlo).
  {
    const { loQueSi } = await import("../../../src/lib/franco-conversa/depto/responder");
    const pelado = { cifras: { arriendo: "$327.000", rinde: "6,6 %", queda: null, dividendo: null, gastos: null, partir: null } } as unknown as DeptoAbierto;
    if (loQueSi(pelado, null) !== "Sí puedo decirte cuál es su mayor riesgo, en cuánto se arrienda o cuánto rinde.") F(`10.5 · sin lo que queda ni gastos, la salida promete lo que no hay («${loQueSi(pelado, null)}»)`);
    const lleno = { cifras: { arriendo: "$1", rinde: "1 %", queda: "$1", dividendo: "$1", gastos: { total: "$1", filas: [] }, partir: null } } as unknown as DeptoAbierto;
    if (loQueSi(lleno, "ofertar") !== PUEDO_DECIR) F("10.5 · con todas las cifras la salida ya no es la de siempre");
    const sug = sugerenciasDepto({ veredicto: "COMPRAR", cifras: { queda: null } }, false);
    if (sug.includes("¿Cuánto me queda al mes?")) F(`10.5 · sin lo que queda al mes, igual se sugiere preguntarlo (${sug.join(" · ")})`);
    if (!sugerenciasDepto({ veredicto: "COMPRAR", cifras: { queda: "$1" } }, false).includes("¿Cuánto me queda al mes?")) F("10.5 · con lo que queda al mes, ya no se sugiere");
    // La ronda de simulados (07-dic-2026) vio «Rinde 6,6  % al año»: la cifra de Mis deptos (`pctCifra`) trae un espacio duro antes del %, y
    // la regex solo sacaba el espacio común. Lo mismo vale para lo que recibe el modelo en la duda.
    const { respuestaDepto } = await import("../../../src/lib/franco-conversa/depto/responder");
    const { variableDudaDepto } = await import("../../../src/lib/franco-conversa/depto/prompt-duda-depto");
    const conNbsp = { ...pelado, cifras: { ...(pelado as unknown as { cifras: object }).cifras, rinde: "6,6 %" } } as unknown as DeptoAbierto;
    const tRinde = respuestaDepto("rinde", conNbsp, nuevo()).texto;
    if (!tRinde.startsWith("El arriendo de un año equivale al 6,6 % de lo que cuesta") || /\s\s/.test(tRinde)) F(`10.5 · el rinde de Mis deptos sale con doble espacio («${tRinde}»)`);
    const { sellarVerificado } = await import("../../../src/lib/franco-conversa/depto/verificado");
    const lineaRinde = /- Rinde [^\n]*/.exec(variableDudaDepto({ depto: sellarVerificado({ ...conNbsp, tipo: "abierto", clave: "analisis:x", lugar: "San Miguel", precioUF: 1423, loQueVe: [] } as unknown as DeptoAbierto), perfil: {}, pregunta: "x" }))?.[0] ?? "";
    if (lineaRinde !== "- Rinde 6,6 % al año, antes de gastos.") F(`10.5 · la duda recibe el rinde con doble espacio («${lineaRinde}»)`);
  }

  return dichos;
}
