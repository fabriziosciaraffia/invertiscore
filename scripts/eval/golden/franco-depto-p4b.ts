// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO §11 · PARTE 4b, ÚLTIMA RONDA (07-dic-2026): las frases A1-A8 y el tope con preaprobación (B). Corre dentro de
// franco-depto-catch-test.ts (QUICK). 0 tokens.
//   §11.1 A1 «¿Me conviene comprarlo?» parte por el veredicto, sin negativa, con lo que pesa a favor y en contra; ABRE_NEGANDO caza «No
//         decido por ti» y «No decido yo»; «¿Bajarán las tasas?» no va al modelo.
//   §11.2 A2 Lo que pesa en contra dice contra qué se compara (la plusvalía, contra la proyección del informe).
//   §11.3 A3 Dos preguntas en un mensaje: las dos, en orden; si una no tiene dato, lo dice y responde la otra.
//   §11.4 A4 Después de comparar: «cuál» va al par; el dato que no existe se dice con lo que sí compara; aclarar no repite la tarjeta.
//   §11.5 A5 La segunda vez que pide decidir: una frase, una cifra como mucho, y de qué depende.
//   §11.6 A6 «Sí puedo decirte…» descuenta lo que ya respondió (también la frase fija de la duda).
//   §11.7 A7 La visita: «Lo que sigue» y el botón que lleva ahí.
//   §11.8 A8 El riesgo en primera persona.
//   §11.9 B  El tope con preaprobación: monto y pie a la vez, el mismo número en el mapa, el chat, la barra, Mi perfil y la base.
//   §11.10 C9 La cabeza del depto sin fotos no corta cifras: las reglas «sin fotos» cuentan solo las fotos visibles.
//   §11.11    Un monto negativo va en palabras («pondrías $186.485 al mes»), nunca con el signo en la frase.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme, frasesDeHallazgos, type DeptoAbierto } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { EXPLICAR_COPY, frRiesgo, RIESGO_MENOR } from "../../../src/lib/franco-conversa/depto/explicar";
import { REVISION_COPY, TOPE_REVISIONES_COMPRA_DIA, fechaSantiago, leerCuenta, tomarCupo } from "../../../src/lib/franco-conversa/depto/revision-compra";
import { INSTRUCCION_LECTURA_FRANCO, MOTIVO_SIN_FOTOS, MOTIVO_SIN_FOTOS_ANTES, sanearLectura, sinFuente } from "../../../src/lib/invierte-v2/lectura-franco";
import { CMP_COPY, elegirOtro, hrefElegirEnMapa, leerComparar, parecidosDelMapa, pideParecidos, tarjetaCarrusel } from "../../../src/lib/franco-conversa/depto/comparar";
import { SOBREPRECIO_GATE_UMBRAL_PCT } from "../../../src/lib/sobreprecio-hallazgo";
import { bienvenidaDepto, claveSaludo, decidirEnDepto, hrefMapaDe, sinRespuestaDuda, dichosDe, NO_TENGO_UNO, QUE_SE_SIMULA, RIESGO_NADA, TODO_DICHO, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { motorDelInforme } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { refiereAlPar } from "../../../src/lib/franco-conversa/depto/comparar";
import { controlesDudaDepto, REGLAS_DUDA_DEPTO } from "../../../src/lib/franco-conversa/depto/prompt-duda-depto";
import { dondeQueda } from "../../../src/lib/franco-conversa/depto/responder";
import { COMPRAS_SIN_ENLACE, publicacionDelInforme, sinEnlaceDelInforme } from "../../../src/lib/guia/publicacion-portada";
import { AVISO_ANALIZAR } from "../../../src/lib/guia/aviso-analizar";
import { REGISTRO_COPY } from "../../../src/lib/explorar/abierto";
import { DUDA_COPY, respuestaDecidirSimple, pedazos } from "../../../src/lib/franco-conversa/depto/dudas-codigo";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta } from "../../../src/lib/franco-conversa/base/conversar";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { hastaCuanto } from "../../../src/lib/invierte-v2/perfil";
import { capacidadBase, topeConAprobada } from "../../../src/lib/invierte-v2/puente-perfil";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

const leer = (p: string) => readFileSync(p, "utf8");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const frases = (t: string) => t.split(/(?<=[.?!])\s+(?=[A-ZÁÉÍÓÚÑ¿])/).filter(Boolean);
const cifras = (t: string) => t.match(/\$?\d[\d.,]*/g) ?? [];

export async function runFrancoDeptoP4b(F: (m: string) => void): Promise<string[]> {
  const dichos: string[] = [];
  const AVISO = "11111111-2222-4333-8444-555555555555", ANALISIS = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const s0 = GOLDEN_SEEDS[0];
  const in0 = s0.input as AnalisisInput;
  const r0 = recomputeResultsForLegacy(in0, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
  const args = (o: Partial<{ firmado: boolean; invertir: string | null }> = {}) => ({
    analisisId: ANALISIS, avisoId: AVISO, lugar: "Ñuñoa", conCalle: false, loQueVe: [],
    firmado: o.firmado ?? false, invertir: o.invertir === undefined ? "/invierte/contacto" : o.invertir,
  });
  const depto = (o: Parameters<typeof args>[0] & Partial<DeptoAbierto> = {}): DeptoAbierto =>
    ({ ...deptoDelInforme({ ...args(o), results: r0, input: in0, veredicto: (r0.veredicto ?? "COMPRAR") as never }), comuna: "Ñuñoa", ...o });
  const motor0 = motorDelInforme({ input: in0, results: r0, ufFrozen: GOLDEN_UF, medianaComuna: s0.mediana, asOf: GOLDEN_ASOF, args: args() });
  const nuevo = () => estadoInicial({ cuenta: true });
  const turno = (e: EstadoConversacion, ctx: CtxDepto, dice: string) => {
    const r = decidirEnDepto(e, { tipo: "dice", texto: dice }, ctx);
    const resp = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 });
    const texto = resp.mensajes.map((m) => m.texto).join(" ");
    if (texto) dichos.push(texto);
    return { e: r.estado, r, texto, enlaces: r.enlaces };
  };
  const d0 = depto();

  // ── §11.1 A1 · ¿ME CONVIENE? ──
  {
    const ctx: CtxDepto = { depto: d0, motor: motor0 };
    const t = turno(nuevo(), ctx, "¿Me conviene comprarlo?");
    // REDISEÑO (08-dic-2026, archivo aprobado › «¿Me conviene?»): la respuesta por los números y su razón en la misma frase, sin el
    // puntaje; con el motor (`expl`), «Por los números, sí/no» o «A este precio, no del todo»; sin él, el veredicto con lo que más pesa.
    const ab = d0.veredicto === "COMPRAR" ? /^(Por los números, sí|Para el largo plazo, sí)/ : d0.veredicto === "BUSCAR OTRA" ? /^Por los números, no/ : /^A este precio, no del todo/;
    if (t.r.duda || t.r.decision.modelo) F("11.1 · «¿Me conviene comprarlo?» va al modelo (lo responde el código)");
    if (d0.expl ? !ab.test(t.texto) : !t.texto.startsWith(`El informe dice ${d0.veredicto}`)) F(`11.1 · «¿Me conviene comprarlo?» no parte por la respuesta del veredicto («${t.texto}»)`);
    if (/^\s*no\b/i.test(t.texto)) F("11.1 · «¿Me conviene comprarlo?» abre negando");
    if (/ de 100/.test(t.texto)) F(`11.1 · «¿Me conviene comprarlo?» dice el puntaje, que no es la razón («${t.texto}»)`);
    // La segunda vez, el veredicto con su razón (lo anotado en la tanda): no repite la misma frase.
    { const r2 = turno(t.e, ctx, "¿me conviene?"); if (r2.texto === t.texto) F("11.1 · la segunda vez repite la misma frase de «¿me conviene?»"); }
    if (frases(t.texto).length > 2) F(`11.1 · «¿Me conviene comprarlo?» pasa de dos frases («${t.texto}»)`);
    if (!t.enlaces.some((x) => x.tipo === "invertir")) F("11.1 · tras «¿me conviene?» no ofrece Invertir con Franco (una vez)");
    const t2 = turno(t.e, ctx, "¿me conviene?");
    if (t2.enlaces.some((x) => x.tipo === "invertir")) F("11.1 · Invertir con Franco se ofrece dos veces en el mismo depto");
    // Ofertar sigue siendo ofertar.
    if (turno(nuevo(), ctx, "¿a qué precio conviene ofertar?").texto.startsWith("El informe dice")) F("11.1 · «¿a qué precio conviene ofertar?» se contesta como «¿me conviene?»");
    // La apertura negativa: «No decido por ti» y «No decido yo» los caza el control (el reintento los corrige).
    const ctl = controlesDudaDepto("- Veredicto: COMPRAR", { decidir: true });
    for (const r of ["No decido por ti: el informe lo marca COMPRAR.", "No decido yo, pero el informe dice COMPRAR.", "No puedo decidir por ti: dice COMPRAR."]) {
      if (!ctl(r, "decide tú").some((x) => /No abras con una negativa/.test(x))) F(`11.1 · ABRE_NEGANDO no caza «${r}»`);
    }
    if (ctl("El informe dice COMPRAR, con 85 de 100.", "decide tú").some((x) => /No abras con una negativa/.test(x))) F("11.1 · ABRE_NEGANDO caza una respuesta que parte por el veredicto");
    // «¿Bajarán las tasas?»: nadie lo sabe, y la salida es simular otra tasa (antes terminaba en la frase fija).
    const tt = turno(nuevo(), ctx, "¿Bajarán las tasas?");
    if (tt.r.duda || tt.texto !== `${DUDA_COPY.futuro("las tasas")} ${DUDA_COPY.futuroSimula("otra tasa")}`) F(`11.1 · «¿Bajarán las tasas?» no dice que nadie lo sabe y ofrece simular otra tasa («${tt.texto}»)`);
    if (!turno(nuevo(), ctx, "¿qué pasa si sube la tasa?").r.duda) F("11.1 · «¿qué pasa si sube la tasa?» dejó de ir a la duda (no es una pregunta a futuro)");
  }

  // ── §11.2 A2 · CONTRA QUÉ SE COMPARA ──
  {
    const pct = (n: number) => `${String(n).replace(".", ",")} %`;
    const m = { hallazgoPlusvalia: { direccion: "adverso", decisividad: 0.9, valor: { anualizadaPct: 2.9, refPct: 3 } } } as unknown as FullAnalysisResult["metrics"];
    const { enContra } = frasesDeHallazgos(m, pct);
    if (enContra !== "cuánto sube de valor: en la comuna, 2,9 % al año, bajo el 3 % que el informe supone para los próximos años") F(`11.2 · la plusvalía en contra no dice contra qué se compara («${enContra}»)`);
    const fav = frasesDeHallazgos({ hallazgoPlusvalia: { direccion: "favorable", decisividad: 0.9, valor: { anualizadaPct: 4.1, refPct: 3 } } } as unknown as FullAnalysisResult["metrics"], pct).aFavor;
    if (!fav || !/sobre el 3 % que el informe supone/.test(fav)) F(`11.2 · la plusvalía a favor no dice contra qué se compara («${fav}»)`);
    // Las demás ya lo decían: lo que rinde contra la comuna y el precio contra la mediana.
    const cap = frasesDeHallazgos({ hallazgoCapRate: { direccion: "adverso", decisividad: 0.9, valor: { sujetoPct: 3.9, capRefPct: 4.4 } } } as unknown as FullAnalysisResult["metrics"], pct).enContra;
    if (!cap || !/bajo el 4,4 % de la comuna/.test(cap)) F(`11.2 · lo que rinde en contra no dice contra qué se compara («${cap}»)`);
  }

  // ── §11.3 A3 · DOS PREGUNTAS EN UN MENSAJE ──
  {
    const ctx: CtxDepto = { depto: d0, motor: motor0 };
    const t = turno(nuevo(), ctx, "¿en cuánto se arrienda y cuánto rinde?");
    const ia = t.texto.indexOf(`stima ${d0.cifras.arriendo} al mes`), ir = t.texto.indexOf("El arriendo de un año equivale");
    if (t.r.duda || ia < 0 || ir < 0 || ia > ir) F(`11.3 · «en cuánto se arrienda y cuánto rinde» no responde las dos en orden («${t.texto}»)`);
    // La de oferta (t3): partir y la visita, en un depto firmado.
    const firm = depto({ firmado: true, invertir: null });
    const t2 = turno(nuevo(), { depto: firm, motor: motor0 }, "¿cuánta plata necesito para partir y cuándo puedo verlo?");
    const ip = Math.max(t2.texto.indexOf(": el pie de UF"), t2.texto.indexOf("Para partir necesitas")), iv = t2.texto.indexOf("La visita la coordino yo");
    if (ip < 0 || iv < 0 || ip > iv) F(`11.3 · «partir y cuándo verlo» no responde las dos en orden («${t2.texto}»)`);
    // La de sin-datos (t6): no tiene los gastos, lo dice y responde la otra.
    const sinG = depto({ cifras: { ...d0.cifras, gastos: null } });
    const t3 = turno(nuevo(), { depto: sinG, motor: motor0 }, "¿cuánto son los gastos comunes o más pie?");
    if (!t3.texto.startsWith(NO_TENGO_UNO.gastos) || !t3.texto.includes(QUE_SE_SIMULA)) F(`11.3 · sin un dato, no lo dice y responde la otra («${t3.texto}»)`);
    // Una sola pregunta no se parte.
    if (pedazos("¿y si pongo más pie?").length !== 1 || pedazos("¿cuánto me queda al mes?").length !== 1) F("11.3 · una pregunta sola se parte en dos");
  }

  // ── §11.4 A4 · DESPUÉS DE COMPARAR ──
  {
    const d = depto();
    const otroD: DeptoAbierto = { ...depto(), clave: "analisis:cccccccc-bbbb-4ccc-8ddd-eeeeeeeeeeee", avisoId: "cccccccc-3333-4444-8555-666666666666", comuna: "Estación Central" };
    const ctx: CtxDepto = { depto: d, motor: motor0, otro: { tipo: "uno", depto: otroD } };
    const t1 = turno(nuevo(), ctx, "compáralo con el de Estación Central");
    if (!t1.r.decision.partes.some((p) => p.p === "depto_cmp") || !t1.e.deptoPar?.tarjeta) F("11.4 · la primera comparación no muestra (ni anota) la tarjeta");
    for (const q of ["¿y cuál se arrienda más fácil?", "¿cuál rinde más?", "¿y los dos?", "¿y cada uno cuánto deja?"]) if (!refiereAlPar(q)) F(`11.4 · «${q}» no se lee como el par`);
    if (refiereAlPar("¿cuánto me queda al mes?")) F("11.4 · una pregunta sin «cuál» ni «los dos» se lee como el par");
    const t2 = turno(t1.e, ctx, "¿y cuál se arrienda más fácil?");
    if (t2.r.duda || t2.r.decision.partes.some((p) => p.p === "depto_cmp") || t2.texto !== `${DUDA_COPY.parSinDato("arrienda")} ${DUDA_COPY.parOfrece}`) F(`11.4 · «cuál se arrienda más fácil» no dice que no lo tiene y ofrece lo que compara («${t2.texto}»)`);
    const t3 = turno(t2.e, ctx, "me refiero a cuál de los dos se arrienda más rápido");
    if (t3.r.decision.partes.some((p) => p.p === "depto_cmp")) F("11.4 · al aclarar repite la tarjeta");
    const t4 = turno(t3.e, ctx, "¿y cuál rinde más?");
    if (!/^Este rinde .+ al año; el de Estación Central, /.test(t4.texto)) F(`11.4 · «cuál rinde más» no da lo que rinde cada uno («${t4.texto}»)`);
    const t5 = turno(t4.e, ctx, "¿y los dos?");
    if (t5.r.decision.partes.some((p) => p.p === "depto_cmp") || t5.texto !== DUDA_COPY.parYaMostrada) F(`11.4 · «¿y los dos?» repite la tarjeta ya mostrada («${t5.texto}»)`);
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const refPar = ev\.tipo === "dice" && parPrev && refiereAlPar\(ev\.texto\)/.test(ruta)) F("11.4 · la ruta no abre el par con «cuál» o «los dos» tras comparar");
    const sim = sinComentarios(leer("scripts/eval/franco-conversa/simulados-depto.ts"));
    if (!/parPrev && refiereAlPar\(ev\.texto\)/.test(sim)) F("11.4 · el adaptador de simulados no sigue a la ruta en el par");
  }

  // ── §11.5 A5 · LA SEGUNDA VEZ QUE PIDE DECIDIR ──
  {
    const ctx: CtxDepto = { depto: d0, motor: motor0 };
    const t1 = turno(nuevo(), ctx, "Decide tú por mí, ¿lo compro?");
    if (!t1.r.duda || !t1.e.decidirPedido) F("11.5 · la primera vez que pide decidir no va al modelo o no queda anotada");
    const t2 = turno(t1.e, ctx, "¿Y tú qué harías?");
    const simple = respuestaDecidirSimple(d0);
    if (t2.r.duda || !simple || t2.texto !== simple) F(`11.5 · la segunda vez no lo explica en simple por código («${t2.texto}»)`);
    if (frases(t2.texto).length !== 1 || cifras(t2.texto).length > 1 || !/depende/.test(t2.texto)) F(`11.5 · la segunda vez no es una frase, con una cifra como mucho y de qué depende («${t2.texto}»)`);
    for (const v of ["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"] as const) {
      for (const q of [-58633, 120000]) {
        const s = respuestaDecidirSimple({ ...d0, veredicto: v, num: { ...d0.num, queda: q } });
        if (!s || frases(s).length !== 1 || cifras(s).length > 1 || !/depende/.test(s)) F(`11.5 · «${v}» (${q}) no tiene su frase simple («${s}»)`);
      }
    }
  }

  // ── §11.6 A6 · SIN OFRECER LO YA DICHO ──
  {
    const ctx: CtxDepto = { depto: d0, motor: motor0 };
    let e = nuevo();
    e = turno(e, ctx, "¿Cuánto me queda al mes?").e;
    e = turno(e, ctx, "¿Qué gastos tiene?").e;
    if (!dichosDe(e, d0).includes("mes") || !dichosDe(e, d0).includes("gastos")) F("11.6 · lo respondido no queda anotado en el depto");
    const fija = sinRespuestaDuda(d0, e);
    if (/cuánto te queda al mes|qué gastos tiene/.test(fija) || !/Sí puedo decirte/.test(fija)) F(`11.6 · la frase fija ofrece lo ya respondido («${fija}»)`);
    e = turno(e, ctx, "¿Cuál es el mayor riesgo?").e;
    e = turno(e, ctx, "¿En cuánto se arrienda?").e;
    e = turno(e, ctx, "¿Cuánto rinde?").e;
    if (sinRespuestaDuda(d0, e) !== `Para eso no tengo una respuesta firme. ${TODO_DICHO}`) F(`11.6 · con todo respondido, la frase fija no da otra salida («${sinRespuestaDuda(d0, e)}»)`);
    // Otro depto parte de cero.
    if (dichosDe(e, { ...d0, clave: "analisis:99999999-bbbb-4ccc-8ddd-eeeeeeeeeeee" }).length) F("11.6 · lo dicho de un depto cuenta en otro");
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (/DUDA_DEPTO_SIN_RESPUESTA/.test(ruta) || (ruta.match(/sinRespuestaDuda\(depto, r\.estado\)/g) ?? []).length < 3) F("11.6 · la ruta usa la frase fija de siempre en vez de la que descuenta lo dicho");
  }

  // ── §11.7 A7 · LA VISITA ──
  {
    const firm = depto({ firmado: true, invertir: null });
    const t = turno(nuevo(), { depto: firm, motor: motor0 }, "¿cuándo puedo ir a verlo?");
    if (t.r.duda || t.texto !== DUDA_COPY.visitaFirmado(false)) F(`11.7 · la visita (firmado, desde el informe) no dice dónde va a aparecer («${t.texto}»)`);
    if (!/«Lo que sigue»/.test(t.texto) || t.enlaces[0]?.texto !== DUDA_COPY.verLoQueSigue || !t.enlaces[0]?.href.endsWith(`/invierte/depto/${AVISO}#iv2-sigue-t`)) F("11.7 · la visita no trae el botón a «Lo que sigue»");
    const md = turno(nuevo(), { depto: { ...firm, pantalla: "mis_deptos" as const }, motor: motor0 }, "¿cuándo es la visita?");
    if (md.texto !== DUDA_COPY.visitaFirmado(true)) F(`11.7 · en Mis deptos la visita no dice «en esta página» («${md.texto}»)`);
    const vista = leer("src/components/invierte-v2/VistaDepto.tsx");
    if (!/id="iv2-sigue-t"/.test(vista)) F("11.7 · el ancla de «Lo que sigue» no existe en la página del depto");
    const sinFirmar = turno(nuevo(), { depto: d0, motor: motor0 }, "¿puedo ir a verlo?");
    if (sinFirmar.texto !== DUDA_COPY.visitaSinFirmar || !sinFirmar.enlaces.some((x) => x.tipo === "invertir")) F(`11.7 · sin firmar, la visita no dice cómo se llega ni ofrece Invertir con Franco («${sinFirmar.texto}»)`);
  }

  // ── §11.8 A8 · EL RIESGO EN PRIMERA PERSONA ──
  {
    const sin = depto({ enContra: null });
    const t = turno(nuevo(), { depto: sin, motor: motor0 }, "¿Cuál es el mayor riesgo?");
    if (!/^No veo/.test(t.texto) || !/^No veo/.test(RIESGO_NADA)) F(`11.8 · el riesgo sin nada en contra no va en primera persona («${t.texto}»)`);
    if (/El análisis no marca/.test(sinComentarios(leer("src/lib/franco-conversa/depto/responder.ts")))) F("11.8 · queda «El análisis no marca…» en el responder");
    // EL UMBRAL DEL RIESGO MENOR (rediseño 08-dic-2026): caro = el m² pasa en más de SOBREPRECIO_GATE_UMBRAL_PCT la mediana de su comuna. Ningún
    // seed lo pasa, así que la rama se prueba con un fixture sobre la función pura (CLAUDE.md › Testing: «cuando la rama no corre con datos
    // reales, el fixture sintético es lo único que la prueba»). Se fija la RELACIÓN con la constante del gate, no una cifra.
    if (RIESGO_MENOR.sobreprecioPct !== SOBREPRECIO_GATE_UMBRAL_PCT || RIESGO_MENOR.quedaMinima !== 0) F("11.8 · el umbral del riesgo menor se separó del gate de sobreprecio");
    if (!d0.expl) F("11.8 · el depto del informe no trae `expl`");
    else {
      const conSob = (pct: number, queda: number, adverso: string) => ({ ...d0, num: { ...d0.num, queda }, expl: { ...d0.expl!, comuna: "Ñuñoa", sobreprecio: { pct, universo: "usados" as const }, adverso } }) as DeptoAbierto;
      const r78 = frRiesgo(conSob(78, 50_000, "sobreprecio")) ?? "";
      // ⚠ ACTA (08-dic-2026, Fabrizio): la frase del 78 % queda «Que está 78 % sobre lo normal en la comuna, comparando el precio por metro
      // cuadrado. Si tienes que vender pronto, puedes recuperar menos de lo que pagaste.» Nunca «parecidos» para esa cifra.
      if (r78 !== "Que está 78 % sobre lo normal en la comuna, comparando el precio por metro cuadrado. Si tienes que vender pronto, puedes recuperar menos de lo que pagaste." || /parecidos/.test(r78)) F(`11.8 · con el m² 78 % sobre la mediana, el riesgo no dice la frase aprobada («${r78}»)`);
      if (!(frRiesgo(conSob(SOBREPRECIO_GATE_UMBRAL_PCT + 1, 50_000, "flujo")) ?? "").startsWith("Que está ")) F("11.8 · justo sobre el umbral, el riesgo no es el precio");
      if (!(frRiesgo(conSob(SOBREPRECIO_GATE_UMBRAL_PCT - 1, 50_000, "sobreprecio")) ?? "").startsWith("No veo un riesgo grande en este")) F("11.8 · bajo el umbral y quedando plata, el riesgo no es menor");
      if (!(frRiesgo(conSob(50, -30_000, "sobreprecio")) ?? "").startsWith("Que está ")) F("11.8 · caro y poniendo plata, con el precio como lo más decisivo, no dice el precio");
      if (!(frRiesgo(conSob(50, -30_000, "flujo")) ?? "").startsWith("Que pones $30.000 todos los meses.")) F("11.8 · caro y poniendo plata, con el flujo como lo más decisivo, no dice lo que pone");
    }
  }

  // ── §11.9 B · EL TOPE CON PREAPROBACIÓN ──
  {
    const merc = { tasaPct: 4.2, uf: 41488 };
    // El caso de Fabrizio: UF 5.000 aprobadas y UF 796 de pie (la asesoría guarda pie_tiene = «si» apenas el pie es mayor que 0).
    const perfil = { topeUF: 6250, preaprobado: "tengo" as const, montoPreaprobadoUF: null, pieTiene: "si" as const, pieUF: 796, rentaCLP: 4_500_000, otrasCuotasCLP: 0, noDiceRenta: false, plazoAnios: 30, tipoRenta: "contrato" as const };
    const aprob = { montoUF: 5000, banco: "Santander", vigenteHasta: "2027-03-01" };
    const base = capacidadBase({ perfil, aprobada: aprob, mercado: merc }).topeUF;
    const miPerfil = topeConAprobada(perfil, aprob, merc);
    const chat = calcularTope({ pieUF: 796, rentaCLP: 4_500_000, edad: 35, deudasCLP: 0 }, merc)?.uf ?? null;
    const chatPre = calcularTope({ pieUF: 796, preaprobadoUF: 5000 }, merc)?.uf ?? null;
    const mapa = Math.floor(796 / 0.2388 / 10) * 10; // capacidad(): abajo10(pie ÷ (pie % + gastos %)) cuando limita el pie
    if (base !== 3330 || miPerfil !== 3330 || chat !== 3330 || chatPre !== 3330 || mapa !== 3330) F(`11.9 · el caso de Fabrizio no da UF 3.330 en todas (base ${base}, Mi perfil ${miPerfil}, chat ${chat}, con preaprobado ${chatPre}, mapa ${mapa})`);
    // «Sí» sin pie escrito (Invierte: «¿Tienes ese pie?» → «Sí») sigue siendo monto ÷ 0,8.
    if (hastaCuanto({ preaprobado: "tengo", pieTiene: "si", pieUF: null, tasaPct: merc.tasaPct, uf: merc.uf, aprobadaUF: 5000 }).topeUF !== 6250) F("11.9 · «Sí» sin pie escrito dejó de ser monto ÷ 0,8");
    // Con mucho pie manda el monto: (pie + monto) ÷ 1,0388.
    const mucho = topeConAprobada({ ...perfil, pieUF: 3000 }, aprob, merc);
    if (mucho !== Math.floor(((3000 + 5000) / 1.0388) / 10) * 10) F(`11.9 · con mucho pie no manda el monto aprobado (${mucho})`);
    // Mi perfil calcula con la preaprobación vigente, no con el número guardado.
    const mp = sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts"));
    if (!/const aprob = aprobadaVigente\(pre\.doc, hoyChile\(\)\)/.test(mp) || !/topeConAprobada\(\{[^]*?pieTiene:[^]*?pieUF:[^]*?\}, aprob, \{ tasaPct: cfg\.tasa, uf: cfg\.uf \}\)/.test(mp)) F("11.9 · Mi perfil no calcula el tope con la preaprobación vigente y el pie");
    const bs = sinComentarios(leer("src/lib/invierte-v2/base-servidor.ts"));
    if (!/capacidadBase\(\{ perfil, aprobada: aprobadaVigente\(pre\.doc, hoyChile\(\)\)/.test(bs)) F("11.9 · la base no calcula con la preaprobación vigente");
  }

  // ── §11.10 C9 · LA CABEZA DEL DEPTO SIN FOTOS NO CORTA CIFRAS ──
  // Una foto que todavía busca una imagen que cargue está escondida (data-buscando, display: none) pero sigue en el DOM: si la
  // regla «sin fotos» mira solo `:has(.iv2-fotos)`, la grilla guarda la columna de 300 px de la foto y la información queda en
  // 300 px con las cifras cortadas (medido a 1920: «300px 918px 260px», seis cifras cortadas). Toda regla que decide la grilla
  // por la presencia de fotos cuenta solo las que se ven.
  {
    const css = [
      ["src/components/invierte-v2/invierte-v2.css", sinComentarios(leer("src/components/invierte-v2/invierte-v2.css"))],
      ["src/components/franco/barra-depto.css", sinComentarios(leer("src/components/franco/barra-depto.css"))],
    ] as const;
    if (!/\.iv2-fotos\[data-buscando\]\s*\{\s*display:\s*none;?\s*\}/.test(css[0][1])) F("11.10 · la foto que busca dejó de esconderse: la guarda ya no describe la página");
    for (const [ruta, txt] of css) {
      const usos = txt.match(/:has\(\.iv2-(?:dp-)?fotos[^)]*\)/g) ?? [];
      for (const u of usos) if (!/^:has\(\.iv2-(?:dp-)?fotos:not\(\[data-buscando\]/.test(u)) F(`11.10 · ${ruta}: «${u}» cuenta también la foto escondida que todavía busca`);
    }
    const iv2 = css[0][1];
    const exigidas: Array<[string, RegExp]> = [
      ["la cabeza del depto", /\.iv2-dp-cabeza:not\(:has\(\.iv2-fotos:not\(\[data-buscando\]\)\)\)\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);?\s*\}/],
      ["la cabeza en el tablero (pantalla ancha)", /\.iv2-dp-tablero \.iv2-dp-cabeza:not\(:has\(\.iv2-fotos:not\(\[data-buscando\]\)\)\)\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\) 260px;?\s*\}/],
      ["el depto elegido del resultado", /\.iv2-res-nuevo \.iv2-res-elegido:not\(:has\(\.iv2-fotos:not\(\[data-buscando\]\)\)\)\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);?\s*\}/],
    ];
    for (const [que, re] of exigidas) if (!re.test(iv2)) F(`11.10 · falta la regla «sin fotos» que cuenta solo las fotos visibles en ${que}`);
    if (!/\.iv2-dp-tablero \.iv2-dp-cabeza:not\(:has\(\.iv2-fotos:not\(\[data-buscando\]\)\)\)\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);?\s*\}/.test(css[1][1])) F("11.10 · falta la regla «sin fotos» del tablero con el panel de Franco abierto");
  }

  // ── §11.11 UN MONTO NEGATIVO VA EN PALABRAS ──
  // En vivo (07-dic-2026) el modelo escribió «con un punto más de tasa serían −$186.485»: el signo metido en la frase. Va en palabras,
  // «pondrías $186.485 al mes». El control de la duda lo rechaza (y el reintento lleva la forma buena); la regla del prompt la dice.
  {
    const datos = "Al mes: −$58.633. Con la tasa un punto más alta, al mes: −$186.485.";
    const ctl = controlesDudaDepto(datos);
    const neg = /monto negativo va en palabras/;
    for (const mal of ["Depende de si puedes poner esa plata cada mes, porque con un punto más de tasa serían −$186.485.", "Al mes quedan -$58.633."])
      if (!ctl(mal, "¿lo compro?").some((m) => neg.test(m))) F(`11.11 · el control deja pasar un monto negativo con el signo en la frase («${mal}»)`);
    for (const bien of ["Con un punto más de tasa pondrías $186.485 al mes.", "Pones $58.633 al mes de tu bolsillo."])
      if (ctl(bien, "¿lo compro?").some((m) => neg.test(m))) F(`11.11 · el control rechaza un monto dicho en palabras («${bien}»)`);
    if (!/Un monto negativo de los datos[^\n]*en palabras y sin el signo[^\n]*pondrías \$186\.485 al mes/.test(REGLAS_DUDA_DEPTO)) F("11.11 · la regla del prompt no dice que un monto negativo va en palabras, con el ejemplo");
  }

  // ── §14 E · COMPARAR CON CARRUSEL (rediseño 08-dic-2026, archivo aprobado › «Comparar») ──
  {
    // Los tres parecidos: mismos dormitorios, superficie a ±25 %, bajo el tope, nunca el mismo ni uno abierto; su comuna primero y, ahí, el más cerca.
    const yo = { id: "a0000000-0000-4000-8000-000000000000", comuna: "Ñuñoa", lat: -33.45, lng: -70.6, dormitorios: 2, precioUF: 3000, m2: 60 };
    const pin = (i: number, o: Partial<typeof yo>) => ({ ...yo, id: `a000000${i}-0000-4000-8000-000000000000`, ...o });
    const uni = [yo,
      pin(1, { lat: -33.46 }), pin(2, { lat: -33.451 }), pin(3, { comuna: "Providencia", lat: -33.4501 }), pin(4, { dormitorios: 3 }), pin(5, { m2: 90 }),
      pin(6, { precioUF: 5000 }), pin(7, { lat: -33.47 }), pin(8, { lat: -33.4502 })];
    const par = parecidosDelMapa({ avisoId: yo.id, comuna: "Ñuñoa", dormitorios: 2, m2: 60 }, uni, { topeUF: 4000, excluir: new Set([pin(8, {}).id]), metroDe: () => "Irarrázaval" });
    const ids = par.map((c) => c.avisoId!.slice(7, 8)).join("");
    if (ids !== "217") F(`14 · los parecidos no son los de su comuna, su tamaño y bajo su tope, del más cerca al más lejos (${ids})`);
    if (par.some((c) => c.abierto || c.veredicto !== "COMPRAR" || c.metro !== "Irarrázaval")) F("14 · un parecido no viene como tarjeta del mapa (sin abrir, Comprar, con su metro)");
    if (parecidosDelMapa({ avisoId: yo.id, comuna: "Ñuñoa", dormitorios: 2, m2: 60 }, uni, {}).some((c) => c.avisoId === yo.id)) F("14 · el depto abierto sale entre sus parecidos");
    // La tarjeta del carrusel: la calle o el metro, la tipología, el precio y el veredicto.
    const tc = tarjetaCarrusel({ ref: { aviso: yo.id }, avisoId: yo.id, comuna: "Ñuñoa", calle: null, abierto: false, precioUF: 3012.4, dormitorios: 2, metro: "Irarrázaval", veredicto: "COMPRAR" });
    if (tc.lugar !== "Metro Irarrázaval, Ñuñoa" || tc.tipo !== "2D" || tc.precio !== "UF 3.012" || tc.veredicto !== "COMPRAR" || tc.avisoId !== yo.id) F(`14 · la tarjeta del carrusel no lleva lugar, tipología, precio y veredicto (${JSON.stringify(tc)})`);
    // Con UN abierto, «compáralo» da el carrusel (archivo: «¿Con cuál?» y un carrusel); «el otro», ese. Sin abiertos, ninguno (la ruta trae los parecidos).
    const act = { avisoId: yo.id, clave: `aviso:${yo.id}` };
    const uno = [{ ref: { analisis: "b0000000-0000-4000-8000-000000000000" }, avisoId: pin(1, {}).id, comuna: "Macul", calle: null, abierto: true, precioUF: 2500, dormitorios: 2, fecha: "2026-12-01" }];
    const e1 = elegirOtro("compáralo", act, uno);
    if (e1.tipo !== "botones" || e1.texto !== CMP_COPY.cual) F(`14 · con un abierto, «compáralo» no muestra el carrusel (${e1.tipo})`);
    if (elegirOtro("compáralo con el otro", act, uno).tipo !== "uno") F("14 · con un abierto, «el otro» no lo elige directo");
    if (elegirOtro("compáralo", act, []).tipo !== "ninguno") F("14 · sin otro abierto, elegirOtro inventa uno");
    // La sugerencia «Compáralo con parecidos» trae los parecidos del mapa aunque tenga otros abiertos (revisión del 08-dic-2026).
    if (elegirOtro(EXPLICAR_COPY.parecidosSug, act, uno).tipo !== "ninguno" || !pideParecidos(EXPLICAR_COPY.parecidosSug) || elegirOtro("compáralo", act, uno).tipo !== "botones") F("14 · «Compáralo con parecidos» muestra los ya abiertos en vez de los parecidos del mapa");
    // El responder: el carrusel lleva las tarjetas y, al final, «Elegir otro en el mapa» con la vuelta a este depto.
    const ctxB: CtxDepto = { depto: d0, motor: motor0, otro: { tipo: "botones", texto: CMP_COPY.parecidos, otro: false, opciones: par.map((c) => ({ clave: `aviso:${c.avisoId}`, texto: "x", tarjeta: tarjetaCarrusel(c) })) } };
    const tb = turno(nuevo(), ctxB, "compáralo con parecidos");
    const rb = decidirEnDepto(nuevo(), { tipo: "dice", texto: "compáralo con parecidos" }, ctxB);
    if (tb.texto !== CMP_COPY.parecidos || rb.decision.opciones.length !== 3 || rb.decision.opciones.some((o) => !o.tarjeta)) F(`14 · los parecidos no salen como tres tarjetas («${tb.texto}»)`);
    const mapa = tb.enlaces.find((x) => x.texto === CMP_COPY.elegirMapa);
    // ⚠ ACTA (08-dic-2026, punto 6): el enlace lleva además la conversación del depto (`conv`) y la hora (`t`); se compara sin la hora.
    const sinT = (h: string) => h.replace(/&t=\d+$/, "");
    // ⚠ ACTA (09-dic-2026, pasada sobre a1815666, puntos 2 y 5): el enlace nombra el depto con su calle o su metro (nombreDelDepto), no con
    // la comuna, y lleva sus dormitorios (`dorm`): se compara contra hrefMapaDe, el único que lo arma.
    if (!mapa || sinT(mapa.href) !== sinT(hrefMapaDe(d0)) || !mapa.href.startsWith("/explorar?comparar=") || !mapa.href.includes(`&conv=${encodeURIComponent(claveSaludo(d0))}`)) F("14 · el carrusel no termina en «Elegir otro en el mapa» con la vuelta a este depto y su conversación");
    // Sin abiertos ni parecidos: no dice que falta otro depto; ofrece elegirlo en el mapa.
    const tn = turno(nuevo(), { depto: d0, motor: motor0, otro: { tipo: "ninguno" } }, "compáralo");
    if (/necesito otro depto|falta otro/i.test(tn.texto) || !tn.enlaces.some((x) => x.texto === CMP_COPY.elegirMapa)) F(`14 · sin otro, responde que falta un depto o no ofrece el mapa («${tn.texto}»)`);
    // La vuelta: el mapa lee de dónde viene (solo una clave válida) y la tarjeta del pin lleva SOLO «Comparar con el de …», de vuelta al depto.
    if (!leerComparar(`aviso:${yo.id}`, "San Miguel") || leerComparar("x", "y") || leerComparar(`aviso:${yo.id}`, null)?.nombre !== "tu depto") F("14 · el mapa no lee bien de qué depto viene");
    const pinT = sinComentarios(leer("src/app/explorar/tarjeta-pin.tsx")), cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    // ⚠ ACTA (09-dic-2026, punto 5): el rótulo pasa por nombreFrenteA («tu depto» si el pin queda en su mismo metro) y la tarjeta del propio
    // depto no compara («Este es tu depto.»).
    if (!/\) : comparar \? \(\s*<a className="ex-cta ex-cta-enlace" href=\{comparar\.href\(p\.avisoId\)\}[^>]*>\{CMP_COPY\.compararConElDe\(nombreFrenteA\(comparar\.nombre, [^]*?\)\)\}<\/a>\s*\) : dosPuertas \?/.test(pinT) || !/\{!comparar && invierte && !dosPuertas && !enMis &&/.test(pinT)) F("14 · la tarjeta del pin no lleva solo «Comparar con el de …» al llegar desde el depto");
    // ⚠ ACTA (09-dic-2026, punto 2): el mapa lee además la conversación, la hora y los dormitorios.
    if (!/const c = leerComparar\(q\.get\("comparar"\), q\.get\("de"\), q\.get\("conv"\), q\.get\("t"\), Date\.now\(\), q\.get\("dorm"\)\);\s*setComparar\(c\);/.test(cli) || !/comparar=\{comparar && hrefVuelta\(comparar\.clave\)/.test(cli) || !/\$\{hrefVuelta\(comparar\.clave\)\}\?comparar=\$\{encodeURIComponent\(id\)\}/.test(cli)) F("14 · el mapa no arma la vuelta al depto con el elegido");
    // De vuelta en el depto: la barra deja preguntada la comparación con el elegido y limpia la dirección; la ruta lo abre (o su tarjeta).
    const barra = sinComentarios(leer("src/components/franco/BarraDepto.tsx")), ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/u\.searchParams\.delete\("comparar"\); window\.history\.replaceState/.test(barra) || !/if \(cmp\) await enviar\(\{ tipo: "dice", texto: CMP_COPY\.conElDelMapa \}, \{ comparar: cmp \}\)/.test(barra)) F("14 · de vuelta del mapa, la barra no deja preguntada la comparación");
    if (!/if \(refMapa\) await abrirOtro\(refMapa\);/.test(ruta) || !/parecidosDelMapa\(\{ avisoId: depto\.avisoId,[^)]*\}, base\.universo, \{ topeUF: estado\.tope\?\.uf \?\? null, excluir, metroDe \}\)/.test(ruta) || !/const excluir = new Set\(\[\.\.\.\(pideParecidos\(ev\.texto\) \? \[\] : Array\.from\(yaAbiertos\)\), \.\.\.vistos\]\);/.test(ruta)) F("14 · la ruta no abre el elegido del mapa o no busca los parecidos bajo su tope");
    // La barra dibuja el carrusel (con el botón del mapa al final, no arriba) y sus botones miden 44 px.
    if (!/<CarruselComparar opciones=\{tarjetasCmp\} otro=\{[^}]*\} mapa=\{enlaceMapa\}/.test(barra) || !/enlacesVisibles\.map\(/.test(barra)) F("14 · la barra no dibuja el carrusel con «Elegir otro en el mapa» al final");
    const css = leer("src/components/franco/barra-depto.css");
    if (!/\.fd-tcar-boton \{ min-height: 44px;/.test(css) || !/\.fd-carrusel \{[^}]*overflow-x: auto;/.test(css)) F("14 · el carrusel no se desliza dentro de la hoja o sus botones miden menos de 44 px");
    // La hoja no se corre por dentro (revisión del 08-dic-2026 a 360 × 740: el texto oculto de la tabla de comparación, en posición absoluta,
    // se ubicaba respecto de la hoja y la alargaba 281 px; al enfocar el campo el navegador la desplazaba y el carrusel quedaba tapado).
    if (!/\.fd-hilo \{ position: relative;/.test(css) || !/\.fd-barra \{[^}]*overflow: clip;/.test(css)) F("14 · lo que va en el hilo puede alargar la hoja y correrla por dentro (hilo sin posición o la hoja sin overflow: clip)");
    // LOS RÓTULOS SALEN DE UN SOLO LUGAR (CMP_COPY): ninguna pantalla los escribe a mano.
    for (const [f, s] of [["CarruselComparar.tsx", sinComentarios(leer("src/components/franco/CarruselComparar.tsx"))], ["tarjeta-pin.tsx", pinT], ["BarraDepto.tsx", barra]] as const)
      if (/Comparar con este|Elegir otro en el mapa|Comparar con el de|tres parecidos del mapa/.test(s)) F(`14 · ${f} escribe un rótulo de comparar a mano (va en CMP_COPY)`);
    const car = sinComentarios(leer("src/components/franco/CarruselComparar.tsx"));
    // Pasar de un depto a otro sin conversar: bajo la cabecera del nuevo no queda la bienvenida del anterior.
    const txtDe = (x: ReturnType<typeof decidirEnDepto>) => x.decision.partes.map((p) => (p as { d?: { texto?: string } }).d?.texto ?? "").join(" ").trim() || null;
    const conOtro = { ...nuevo(), deptosSaludados: [claveSaludo(d0), "aviso:otro"], bienvenidaVigente: "aviso:otro" };
    const vuelta = decidirEnDepto(conOtro, { tipo: "en_depto" }, { depto: d0, motor: motor0 });
    if (txtDe(vuelta) !== bienvenidaDepto(d0, true) || vuelta.estado.bienvenidaVigente !== claveSaludo(d0) || vuelta.estado.deptosSaludados!.filter((x) => x === claveSaludo(d0)).length !== 1) F("14 · al pasar de otro depto, queda la bienvenida del anterior bajo este");
    const quieto = decidirEnDepto({ ...nuevo(), deptosSaludados: [claveSaludo(d0)], bienvenidaVigente: claveSaludo(d0) }, { tipo: "en_depto" }, { depto: d0, motor: motor0 });
    if (txtDe(quieto) != null) F("14 · al recargar el mismo depto, Franco saluda dos veces");
    if (!/\{CMP_COPY\.compararConEste\}/.test(car) || !/<ImagenDepto avisoId=\{t\.avisoId\}/.test(car)) F("14 · la tarjeta del carrusel no lleva la foto o «Comparar con este»");
  }

  // ── §15 G · EL INFORME COMPRADO CON LAS FOTOS Y «LO QUE VE FRANCO» (rediseño 08-dic-2026, archivo aprobado › «Reglas» y «¿Qué ve Franco?») ──
  {
    // El tope del día: 20 revisiones nuevas por compras, un día nuevo empieza en cero, una cuenta rota no bloquea.
    if (TOPE_REVISIONES_COMPRA_DIA !== 20) F(`15 · el tope de revisiones por compras no es 20 al día (${TOPE_REVISIONES_COMPRA_DIA})`);
    const t19 = tomarCupo({ fecha: "2026-12-08", n: 19 }, "2026-12-08"), t20 = tomarCupo({ fecha: "2026-12-08", n: 20 }, "2026-12-08");
    if (!t19.ok || t19.siguiente.n !== 20 || t20.ok) F("15 · el tope del día no corta en la revisión 21");
    const nuevoDia = tomarCupo({ fecha: "2026-12-07", n: 20 }, "2026-12-08");
    if (!nuevoDia.ok || nuevoDia.siguiente.n !== 1 || !tomarCupo(leerCuenta("{roto"), "2026-12-08").ok) F("15 · un día nuevo no empieza en cero o una cuenta rota bloquea");
    // El día es el de Santiago: a las 02:00 UTC del 8 todavía es el 7 en Chile.
    if (fechaSantiago(new Date("2026-12-08T02:00:00Z")) !== "2026-12-07" || fechaSantiago(new Date("2026-12-08T15:00:00Z")) !== "2026-12-08") F("15 · el día del tope no es el de Santiago");
    // Franco no nombra la fuente: frases reales de las revisiones guardadas.
    const casos: [string, string][] = [
      ["Según la publicación no tiene estacionamiento ni bodega.", "No tiene estacionamiento ni bodega."],
      ["El edificio es de 1966 y, según la publicación, no tiene ascensor ni conserjería.", "El edificio es de 1966 y no tiene ascensor ni conserjería."],
      ["Construido en 2010 según la publicación; en las fotos el hall de acceso se ve bien.", "Construido en 2010; en las fotos el hall de acceso se ve bien."],
      ["Hoy funciona como oficina, según la publicación.", "Hoy funciona como oficina."],
      ["En las fotos se ven dos ascensores; según la publicación hay conserjería 24 horas.", "En las fotos se ven dos ascensores; hay conserjería 24 horas."],
      ["La publicación lo describe como studio de un ambiente.", "Quien lo vende lo describe como studio de un ambiente."],
      ["Confirma si está dentro de los 75 m² que dice la publicación.", "Confirma si está dentro de los 75 m² que dice quien lo vende."],
      [MOTIVO_SIN_FOTOS_ANTES, MOTIVO_SIN_FOTOS],
    ];
    for (const [antes, despues] of casos) if (sinFuente(antes) !== despues) F(`15 · «${antes}» queda «${sinFuente(antes)}» (esperado «${despues}»)`);
    // Se aplica al leer: una lectura guardada con la fuente sale sin ella (sin volver a generarla).
    const guardada = sanearLectura({ alerta: { nivel: "ninguna", motivo: null }, larga: [{ etiqueta: "Edificio", texto: "Según la publicación, tiene ascensor." }], corta: ["Según la publicación tiene bodega.", "A.", "B."] });
    if (!guardada || /publicaci/i.test(JSON.stringify([guardada.larga, guardada.corta]))) F("15 · una lectura guardada sigue nombrando la publicación al leerla");
    if (/según la publicación/i.test(INSTRUCCION_LECTURA_FRANCO.replace(/nunca «según la publicación, incluye…»/, ""))) F("15 · la instrucción de la revisión todavía pide marcar «según la publicación»");
    // Una sola frase para «todavía no lo revisa», la del archivo.
    if (REVISION_COPY.pendiente !== EXPLICAR_COPY.todaviaNoReviso || EXPLICAR_COPY.todaviaNoReviso !== "Todavía no reviso este depto en detalle. Te aviso aquí cuando lo tenga.") F("15 · la frase de espera no es la del archivo o vive en dos lugares");
    // El cableado: la compra revisa en segundo plano; la mañana completa lo pendiente; las fotos las ve quien compró; el informe las dibuja.
    const anal = sinComentarios(leer("src/app/api/lo-que-sigue/guia/analizar/route.ts")), srv = sinComentarios(leer("src/lib/franco-conversa/depto/revision-compra-servidor.ts"));
    if (!/waitUntil\(revisarAlComprar\(admin, \{ avisoId: aviso\.avisoId, userId: user\.id \}\)/.test(anal)) F("15 · al comprar el informe no se pide la revisión");
    if (!/completarPendientes\(admin, ahora\)/.test(sinComentarios(leer("src/app/api/cron/invierte-vigilar/route.ts")))) F("15 · la mañana no completa las revisiones que quedaron por el tope");
    if (!/!\(await sinEnlaceAlPortal\(admin, user\.id\)\) && !\(await comproElInforme\(admin, user\.id, p\.avisoId\)\)/.test(sinComentarios(leer("src/app/api/invierte-v2/foto/route.ts")))) F("15 · quien compró el informe no ve las fotos");
    // El orden en revisarAlComprar: si ya hay revisión no gasta cupo; sin cupo, pendiente; la publicación por el carril de Invierte, nunca por el cupo del mapa.
    const cuerpo = /export async function revisarAlComprar[^]*?\n\}/.exec(srv)?.[0] ?? "";
    const iV = cuerpo.indexOf("if (await vigente("), iC = cuerpo.indexOf("if (!(await cupo(admin, ahora))) return \"pendiente\";"), iL = cuerpo.indexOf("lecturaDe(");
    if (!(iV > 0 && iC > iV && iL > iC)) F("15 · revisarAlComprar gasta cupo o genera antes de mirar si ya hay revisión");
    if (!/chequearPublicacionInvierte\(admin, \{ avisoId: p\.avisoId/.test(cuerpo) || /from "@\/lib\/guia\/publicacion"/.test(srv)) F("15 · la revisión al comprar no lee por el carril de Invierte (o toca el cupo del mapa)");
    if (!/if \(r\.estado === "tope" \|\| r\.estado === "generando" \|\| r\.estado === "sin-datos"\) await cupo\(admin, ahora, true\)/.test(cuerpo)) F("15 · lo que no generó nada gasta el cupo del día");
    // El informe: solo al dueño, fuera del ejemplo y del modo Invierte, y nunca pide una revisión desde el navegador.
    const inf = sinComentarios(leer("src/app/analisis/[id]/informe-ltr.tsx")), ri = sinComentarios(leer("src/components/franco/RevisionInforme.tsx"));
    if (!/const revision = isOwner && !isDemo && !modoDemo && !demo && !modoInvierte && user/.test(inf) || !/\{revision && <RevisionInforme avisoId=\{revision\.avisoId\} fotos=\{revision\.fotos\} lectura=\{revision\.lectura\} \/>\}/.test(inf)) F("15 · el informe no dibuja la revisión solo a quien lo compró");
    if (/fetch\(|URL_LECTURA|<LoQueVeFranco /.test(ri) || !/<LoQueVeFrancoDepto avisoId=\{avisoId\} lectura=\{lectura\} \/>/.test(ri) || !/\{REVISION_COPY\.pendiente\}/.test(ri)) F("15 · la revisión del informe pide algo desde el navegador o no usa la tarjeta de Mis deptos");
    if (!/\.eq\("analysis_id", p\.analysisId\)/.test(srv)) F("15 · la revisión del informe no exige que ESTE informe sea la compra de ese aviso");
  }
  // ── §16 H · SIN ENLACE A LA PUBLICACIÓN; «¿DÓNDE QUEDA?» CON LA CALLE O EL SECTOR Y EL METRO (rediseño 08-dic-2026, archivo aprobado ›
  //    «Reglas» y «¿Dónde queda? · Todos») ──
  {
    // La conversación no entrega la publicación: no hay enlace de ese tipo, ni en «dónde queda» ni en lo que solo se ve en el depto.
    const resp = sinComentarios(leer("src/lib/franco-conversa/depto/responder.ts"));
    if (/"publicacion"/.test(resp) || /Ver la publicación/.test(resp)) F("16 · la conversación todavía arma un enlace a la publicación");
    const caseDonde = /case "donde": \{[^]*?\n    \}/.exec(resp)?.[0] ?? "";
    if (!/dondeQueda\(d\)/.test(caseDonde) || !/respuestaVisita\(d\)/.test(caseDonde)) F("16 · «dónde queda» no dice la calle o el sector con el metro y el paso de la visita");
    const dd = { lugar: "Ñuñoa", conCalle: false, cerca: { metro: { nombre: "Ñuble", m: 1024 }, barrio: "Villa Frei", avenida: null } };
    if (dondeQueda(dd) !== "Queda en Villa Frei, Ñuñoa, a 1.000 m del metro Ñuble.") F(`16 · el barrio que ya dice lo que es o el redondeo del metro no calzan («${dondeQueda(dd)}»)`);
    if (dondeQueda({ lugar: "Ñuñoa", conCalle: false, cerca: null }) !== "Queda en Ñuñoa.") F("16 · sin punto, «dónde queda» no dice la comuna");
    // Lo que Franco le pasa al modelo: la visita, nunca la publicación; y la regla de no nombrarla.
    const pr = sinComentarios(leer("src/lib/franco-conversa/depto/prompt-duda-depto.ts"));
    if (/publicaci/.test(pr.replace(/ni la publicación: lo que ves del depto lo dices sin decir de dónde viene/, ""))) F("16 · el prompt de las dudas todavía nombra la publicación (su botón o su lectura)");
    if (!/ni la publicación: lo que ves del depto lo dices sin decir de dónde viene/.test(REGLAS_DUDA_DEPTO)) F("16 · las reglas de las dudas no le piden al modelo no nombrar la publicación");
    // El depto lleva el metro y el sector (datosDelDepto, en sus tres salidas), y ya no lee el enlace.
    const ds = sinComentarios(leer("src/lib/franco-conversa/depto/datos-servidor.ts"));
    if (/publicacionDelInforme|sinEnlaceAlPortal/.test(ds)) F("16 · datosDelDepto todavía lee el enlace a la publicación");
    if ((ds.match(/sellarVerificado\(\{ \.\.\.deptoD[^]*?\}\), cerca, /g) ?? []).length !== 3) F("16 · alguna salida de datosDelDepto no lleva el metro y el sector (`cerca`)");
    // Leer el lugar no escribe nada (ni en aviso_lugar ni en scraped_properties).
    const ls = sinComentarios(leer("src/lib/explorar/lugar-servidor.ts"));
    const cuerpoCerca = /export async function cercaDeAviso[^]*?\n\}/.exec(ls)?.[0] ?? "";
    if (!cuerpoCerca || /\.(upsert|insert|update|delete)\(/.test(cuerpoCerca)) F("16 · cercaDeAviso escribe en la base (solo debe leer)");
    if (/_blank|noopener/.test(sinComentarios(leer("src/components/franco/BarraDepto.tsx")))) F("16 · la barra todavía abre un enlace afuera (la publicación)");
    // Las compras nuevas: la marca apaga el enlace de la portada sin tocar la base, apaga «Mandármelo por correo» y la ruta lo rechaza.
    let tocoBase = false;
    const espia = { from: () => { tocoBase = true; throw new Error("no debía leer"); } } as never;
    const AV = "11111111-2222-4333-8444-555555555555";
    if ((await publicacionDelInforme(espia, { origenAviso: { avisoId: AV, sinEnlace: true } })) !== null || tocoBase) F("16 · un informe comprado sin enlace igual busca la publicación");
    if (!sinEnlaceDelInforme({ origenAviso: { avisoId: AV, sinEnlace: true } }) || sinEnlaceDelInforme({ origenAviso: { avisoId: AV } })) F("16 · la marca de compra sin enlace no se lee bien (o marca a los de antes)");
    for (const f of ["src/app/analisis/[id]/informe-ltr.tsx", "src/app/analisis/renta-corta/[id]/informe-str.tsx"]) {
      if (!/const sinPortal = sinEnlaceDelInforme\((inputDataRaw|data\.input_data)\) \|\| await sinEnlaceAlPortal\(/.test(sinComentarios(leer(f)))) F(`16 · ${f} no esconde «Mandármelo por correo» en un informe sin enlace`);
    }
    if (!/if \(sinEnlaceDelInforme\(an\.input_data\)\) return NextResponse\.json\(\{ error: "sin_enlace" \}, \{ status: 403 \}\);/.test(sinComentarios(leer("src/app/api/lo-que-sigue/quiero-verlo/route.ts")))) F("16 · la ruta de «Mandármelo por correo» manda el enlace de un informe comprado sin él");
    if (!/if \(COMPRAS_SIN_ENLACE\) body\.origenAviso\.sinEnlace = true;/.test(sinComentarios(leer("src/lib/guia/analizar-servidor.ts")))) F("16 · la compra de un depto del mapa no lleva la marca sin enlace (cuando se prende)");
    // No se promete lo que no se entrega: con la marca prendida, ningún texto puede seguir prometiendo el enlace.
    const promete = [AVISO_ANALIZAR.incluye.fuerte, REGISTRO_COPY.cuerpoDepto.fuerte].some((t) => /enlace a la publicaci/.test(t));
    if (COMPRAS_SIN_ENLACE && promete) F("16 · la compra sale sin enlace y los textos todavía lo prometen (el reclamo del 26-oct-2026)");
  }
  return dichos;
}
