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
//   §9.9 D11 El panel abierto en el computador no tapa los botones de la página (le reserva su ancho).
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme, type DeptoAbierto } from "../../../src/lib/franco-conversa/depto/depto-abierto";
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
  const args = (o: Partial<{ firmado: boolean; invertir: string | null; publicacion: string | null }> = {}) => ({
    analisisId: ANALISIS, avisoId: AVISO, lugar: "Ñuñoa", conCalle: false, loQueVe: [], publicacion: o.publicacion === undefined ? "https://ejemplo.cl/aviso" : o.publicacion,
    firmado: o.firmado ?? false, invertir: o.invertir === undefined ? "/invierte/contacto" : o.invertir,
  });
  const depto = (o: Parameters<typeof args>[0] & { oferta?: OfertaDepto | null; publicadoUF?: number } = {}): DeptoAbierto =>
    ({ ...deptoDelInforme({ ...args(o), results: r0, input: in0, veredicto: (r0.veredicto ?? "COMPRAR") as never }), comuna: "Ñuñoa", oferta: o.oferta, ...(o.publicadoUF != null ? { publicadoUF: o.publicadoUF } : {}) });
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
    if (!t3.r.decision.partes.some((p) => p.p === "depto_cmp") || t3.r.duda) F("9.2 · «los dos» tras comparar no muestra la comparación por código");
    // La ruta: «los dos» abre el par recordado ANTES de buscar entre los candidatos.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    const iPar = ruta.search(/else if \(refPar\) await abrirOtro\(refPar\);/), iElegir = ruta.search(/elegirOtro\(ev\.texto/);
    if (!/const refPar = ev\.tipo === "dice" && parPrev && refierePar\(ev\.texto\) \? refDeClave\(parPrev\.otro\) : null;/.test(ruta) || iPar < 0 || iElegir < 0 || iPar > iElegir) F("9.2 · la ruta no abre el par recordado antes de elegir entre los candidatos");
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
    if (tiene(c("No lo sé: eso se ve en la publicación.", "¿el edificio tiene ascensor?"), /d[oó]nde se ve/)) F("9.5 · C8 · «no lo sé» sin cifras se rechaza");
    const dd = depto();
    const donde = dondeSeVe(dd as never);
    if (!/publicaci[oó]n/.test(donde)) F(`9.5 · C8 · «dónde se ve» no nombra la publicación («${donde}»)`);
    const ctx: CtxDepto = { depto: dd, motor: motor0 };
    const te = turno(nuevo(), ctx, { dice: "¿el edificio tiene ascensor?" });
    if (!te.enlaces.some((x) => x.tipo === "publicacion" && x.href === dd.publicacion) || te.enlaces.some((x) => x.tipo === "invertir")) F("9.5 · C8 · lo que solo se ve en el depto no trae «Ver la publicación»");
    if (turno(nuevo(), { depto: depto({ publicacion: null }), motor: motor0 }, { dice: "¿el edificio tiene ascensor?" }).enlaces.some((x) => x.tipo === "publicacion")) F("9.5 · C8 · sin publicación, igual ofrece el botón");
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
    if (t1.texto !== `${OFERTAR_COPY.desde(2900)} ${SIM_COPY.ofertar}` || !t1.enlaces.some((x) => x.tipo === "invertir") || t1.r.duda) F(`9.6 · ofertar en el informe no dice la frase con Invertir con Franco («${t1.texto}»)`);
    const t2 = turno(t1.e, { depto: d, motor: motor0 }, { dice: "¿cuánto le ofrezco?" });
    if (t2.texto !== OFERTAR_COPY.desde(2900) || t2.enlaces.length) F(`9.6 · Invertir con Franco sale dos veces por depto («${t2.texto}»)`);
    if (turno(nuevo(), { depto: depto({ oferta: oi, invertir: null }), motor: motor0 }, { dice: "¿cuánto le ofrezco?" }).enlaces.length) F("9.6 · sin la puerta de Invertir con Franco, igual la ofrece");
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
    if ((ds.match(/siguiente, oferta \}\)/g) ?? []).length < 3 || !/args\.firmado && avisoId \? await rangoDelDepto\(/.test(ds) || !/ofertaDelInforme\(results, input,/.test(ds)) F("9.6 · datos-servidor no arma la oferta en los tres caminos");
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

  // ── §9.9 D11: EL PANEL NO TAPA LOS BOTONES ──
  {
    const css = sinComentarios(leer("src/components/franco/barra-depto.css"));
    const bloques = [...css.matchAll(/@media \(min-width: 1024px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1]);
    const barra = bloques.map((b) => /\.fd-barra \{[^}]*\bright: (\d+)px;[^}]*\bwidth: (\d+)px;/.exec(b)).find(Boolean);
    const reserva = bloques.map((b) => /body\.fd-panel-abierto \{[^}]*padding-right: (\d+)px;/.exec(b)).find(Boolean);
    if (!barra || !reserva) F("9.9 · falta el panel del computador o la reserva de su ancho (body.fd-panel-abierto)");
    else if (Number(reserva[1]) < Number(barra[1]) + Number(barra[2])) F(`9.9 · la reserva (${reserva[1]} px) no cubre el panel (${barra[2]} + ${barra[1]} px)`);
    const tsx = sinComentarios(leer("src/components/franco/BarraDepto.tsx"));
    if (!/document\.body\.classList\.toggle\("fd-panel-abierto", abierta\);/.test(tsx) || !/return \(\) => document\.body\.classList\.remove\("fd-panel-abierto"\);/.test(tsx)) F("9.9 · la barra no reserva su ancho al abrirse o no lo devuelve al cerrarse");
  }

  return dichos;
}
