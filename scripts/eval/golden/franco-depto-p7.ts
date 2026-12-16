// ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO · §22 LA PASADA DE CLAUDE SOBRE a1815666 (09-dic-2026, a tamaño teléfono: seis arreglos y el agregado). Corre dentro de
// franco-depto-catch-test.ts (el QUICK). Puro y estático: no escribe en la base ni llama al modelo. Cada bloque se verificó en rojo mutando
// la línea que vigila (el reporte de la rama dice cuál).
//  1 · pedir parecidos (o elegir otro en el mapa) va por código y muestra los tres parecidos de la lámina 15b; los parecidos no se repiten
//      y, sin más, lo dice sin botón al mapa. Ninguna respuesta lleva al mapa a elegir.
//  2-4 · ⚠ ACTA (tanda 0 del recorrido de la página, 09-dic-2026, decisión de Fabrizio sobre la fase 0, sección A): el mapa eligiendo
//      (centrado, «Tu depto», el filtro de dormitorios), «Volver al de X» y la hoja que contesta por el depto de origen salen con el modo de
//      elegir en el mapa. Lo que se vigila ahora es que no quede ninguno de sus pedazos.
//  5 · el nombre del depto: la calle o el metro, no la comuna.
//  6 · los dos textos aprobados (y los de la página del depto y el correo de cambios que seguían nombrando la publicación).
//  7 · en renta corta, la tarjeta del mapa dice el estado de renta corta.
//  8 · «Rinde X % al año», no «Cap rate bruto», en el mapa.
//  · el visor de fotos: las flechas y el contador dentro del marco de la foto.
// §23 (09-dic-2026, Fabrizio: «"no lo tienes abierto" no se entiende»): «abierto», «ábrelo», «abrirlo» y «su tarjeta» son palabras
//      internas. De un depto sin informe se dice «todavía no tienes el informe», y lo que se muestra de él es «lo que se ve en el mapa».
// ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { deptoDelInforme } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { motorDelInforme } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { decidirEnDepto, temaDepto, vueltaDe, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { estadoValido } from "../../../src/lib/franco-conversa/base/conversar";
import { CMP_COPY, nombreDelDepto, pideVerParecidos } from "../../../src/lib/franco-conversa/depto/comparar";
import { INFORME_DE_AVISO } from "../../../src/lib/guia/copy";
import { VER_TODO } from "../../../src/components/invierte-v2/LoQueVeFrancoDepto";
import { TARJETA_COPY } from "../../../src/lib/explorar/mapa-todos";
import { SIN_DEPTO } from "../../../src/lib/franco-conversa/depto/responder";
import { REGLAS_DUDA_DEPTO } from "../../../src/lib/franco-conversa/depto/prompt-duda-depto";
import { notaVer } from "../../../src/lib/franco-conversa/base/puertas";
import { SITUACION_COPY } from "../../../src/lib/franco-conversa/depto/situacion";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

/** El texto de una decisión del depto (su primera parte). */
const txt = (d: { partes: ReadonlyArray<unknown> }): string => (((d.partes[0] as { d?: { texto?: string } } | undefined)?.d)?.texto ?? "");
const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Las formas de pedir que la matriz fija (docs/franco-operador/rediseno-depto-situaciones.md › «Ir al mapa y pedir parecidos»). */
export const PIDE_MAPA = ["Quiero elegir otro en el mapa", "Busco otro en el mapa", "¿Puedo ver otros en el mapa?", "elegir otro depto en el mapa"];
export const PIDE_PARECIDOS = ["Muéstrame otros parecidos", "¿Hay algo parecido?", "dame más opciones", "Muéstrame deptos similares", "¿Tienes otros como este?", "compáralo con parecidos", "Muéstrame más parecidos"];
export const NO_ES = ["¿En cuánto se arriendan los deptos parecidos?", "¿Cuánto rinde?", "¿Dónde queda?"];

export async function runFrancoDeptoP7(F: (m: string) => void, o: { mostrar?: boolean } = {}): Promise<void> {
  const AVISO = "11111111-2222-4333-8444-555555555555", ANALISIS = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const P1 = "21111111-2222-4333-8444-555555555555", P2 = "31111111-2222-4333-8444-555555555555", P3 = "41111111-2222-4333-8444-555555555555";
  const s0 = GOLDEN_SEEDS[0];
  const in0 = s0.input as AnalisisInput;
  const r0 = recomputeResultsForLegacy(in0, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
  const args = { analisisId: ANALISIS, avisoId: AVISO, lugar: "Av. Matta 1234, San Miguel", conCalle: true, loQueVe: [], firmado: false, invertir: "/invierte/contacto" };
  const d0 = { ...deptoDelInforme({ ...args, results: r0, input: in0, veredicto: (r0.veredicto ?? "COMPRAR") as never }), comuna: "San Miguel" };
  const motor0 = motorDelInforme({ input: in0, results: r0, ufFrozen: GOLDEN_UF, medianaComuna: s0.mediana, asOf: GOLDEN_ASOF, args });
  const nuevo = (): EstadoConversacion => ({ ...estadoInicial({ cuenta: true }), deptosSaludados: [`aviso:${AVISO}`] });
  const ctxBase: CtxDepto = { depto: d0, motor: motor0 };
  const parecidos = (ids: string[]): CtxDepto["otro"] => ({ tipo: "parecidos", tarjetas: ids.map((id, i) => ({ avisoId: id, lugar: `Parecido ${i + 1}`, dato: "1D · UF 3.000", rinde: "Rinde 6,0 % al año" })), nota: "1 crédito" });

  // ── 1 · PEDIR PARECIDOS Y ELEGIR OTRO EN EL MAPA, POR CÓDIGO: LOS TRES DE LA LÁMINA 15b ──
  {
    for (const t of [...PIDE_MAPA, ...PIDE_PARECIDOS]) {
      if (!pideVerParecidos(t) || temaDepto(t) !== "comparar") { F(`22 · 1 · «${t}» no se reconoce como pedir parecidos`); continue; }
      const r = decidirEnDepto(nuevo(), { tipo: "dice", texto: t }, { ...ctxBase, otro: parecidos([P1, P2, P3]) });
      if (r.duda || txt(r.decision) !== CMP_COPY.parecidos || r.enlaces.filter((x) => x.tipo === "parecido").length !== 3) F(`22 · 1 · «${t}» no muestra los tres parecidos por código`);
      if (r.enlaces.some((x) => /comparar=|conv=/.test(x.href))) F(`22 · 1 · «${t}» lleva al mapa a elegir`);
      if (o.mostrar) console.log(`     «${t}» → «${txt(r.decision)}» + [${r.enlaces.map((x) => x.texto).join(", ")}]`);
    }
    for (const t of NO_ES) if (pideVerParecidos(t)) F(`22 · 1 · «${t}» se confunde con pedir parecidos`);
    // Los parecidos que mostró quedan anotados (y el estado los valida); sin más, «Ya te mostré…», sin botón al mapa.
    const r1 = decidirEnDepto(nuevo(), { tipo: "dice", texto: "Muéstrame otros parecidos" }, { ...ctxBase, otro: parecidos([P1, P2, P3]) });
    const vistos = r1.estado.parecidosVistos;
    if (vistos?.clave !== d0.clave || vistos.ids.join() !== [P1, P2, P3].map((x) => `aviso:${x}`).join()) F(`22 · 1 · los parecidos mostrados no quedan anotados: ${JSON.stringify(vistos)}`);
    const v = estadoValido(JSON.parse(JSON.stringify(r1.estado)), true);
    if (v?.parecidosVistos?.ids.length !== 3) F("22 · 1 · el estado pierde los parecidos vistos al validarse");
    const r2 = decidirEnDepto(r1.estado, { tipo: "dice", texto: "Muéstrame otros parecidos" }, { ...ctxBase, otro: { tipo: "ninguno" } });
    if (txt(r2.decision) !== CMP_COPY.sinMasParecidos || r2.enlaces.length) F(`22 · 1 · sin más parecidos no dice «${CMP_COPY.sinMasParecidos}» o ofrece el mapa: «${txt(r2.decision)}»`);
    if (o.mostrar) console.log(`     (sin más) «Muéstrame otros parecidos» → «${txt(r2.decision)}»`);
    // La ruta excluye los ya vistos.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const vistos = estado\.parecidosVistos\?\.clave === depto\.clave \? estado\.parecidosVistos\.ids\.map/.test(ruta) || !/\{ topeUF: estado\.tope\?\.uf \?\? null, excluir, metroDe, rindeDe \}/.test(ruta)) F("22 · 1 · la ruta no excluye los parecidos ya mostrados");
    // Lo que escribe el modelo: la instrucción le dice que ofrezca «Compáralo con otro», nunca que no tiene deptos a la vista.
    if (!REGLAS_DUDA_DEPTO.includes("dices que con «Compáralo con otro» le muestro tres parecidos al suyo. Nunca dices que no tienes deptos a la vista.")) F("22 · 1 · el modelo no sabe ofrecer los parecidos cuando piden otros deptos o el mapa");
  }

  // ── 2-4 · NO QUEDA EL MODO DE ELEGIR EN EL MAPA ──
  {
    const piezas: Array<[string, RegExp]> = [
      ["src/app/explorar/explorar-cliente.tsx", /leerComparar|dormEleg|filtro-dorm|setComparar|CMP_COPY\.pinPropio/],
      ["src/app/explorar/mapa-explorar.tsx", /propioRef|data-propio|pr\.texto/],
      ["src/app/explorar/tarjeta-pin.tsx", /compararConElDe|esTuDepto|ex-nota-propio|comparar\.href/],
      ["src/app/explorar/asesoria/conversacion.tsx", /conFraseElegir|ELEGIR_COPY|OPC_VOLVER_ELEGIR|deptoEleg|eligiendo/],
      ["src/app/explorar/asesoria/asesoria.tsx", /VolverElegir|volverDeElegir|leerComparar|data-eligiendo/],
      ["src/components/franco/BarraDepto.tsx", /searchParams\.(get|delete)\("comparar"\)|conElDelMapa|enlaceMapa/],
      ["src/lib/franco-conversa/depto/responder.ts", /hrefMapaDe|elegirMapa|conBotonDelMapa|hrefElegirEnMapa/],
      ["src/lib/franco-conversa/depto/comparar.ts", /export function (hrefElegirEnMapa|leerComparar|nombreFrenteA|pideMapa)/],
    ];
    for (const [f, re] of piezas) { const m = sinComentarios(leer(f)).match(re); if (m) F(`22 · 2-4 · ${f} conserva un pedazo del modo de elegir en el mapa («${m[0]}»)`); }
    // Lo que se queda de verdad en su lugar: la hoja del mapa abre su propia conversación y el informe la de su depto.
    const cv = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    if (!/const lugar = claveDepto \? p\.lugarDepto \?\? claveDepto : null;/.test(cv)) F("22 · 2-4 · la hoja no abre la conversación de su lugar");
  }

  // ── 5 · EL NOMBRE DEL DEPTO ──
  {
    if (nombreDelDepto({ lugar: "Av. Matta 1234, San Miguel", conCalle: true, comuna: "San Miguel" }) !== "Av. Matta") F("22 · 5 · con calle, el nombre no es la calle");
    if (nombreDelDepto({ lugar: "Av. Matta 1234, San Miguel", conCalle: true, comuna: "San Miguel", cerca: { metro: { nombre: "El Llano" } } }) !== "Av. Matta") F("22 · 5 · con calle y metro, el nombre no es la calle");
    if (nombreDelDepto({ lugar: "San Miguel", conCalle: false, comuna: "San Miguel", cerca: { metro: { nombre: "El Llano" } } }) !== "metro El Llano") F("22 · 5 · sin calle, el nombre no es el metro");
    if (nombreDelDepto({ lugar: "San Miguel", conCalle: false, comuna: "San Miguel" }) !== "San Miguel") F("22 · 5 · sin calle ni metro, la comuna");
    const vd = vueltaDe(d0, nuevo(), null);
    if (vd?.nombre !== "Av. Matta") F(`22 · 5 · la vuelta al mapa nombra el depto con la comuna: ${vd?.nombre}`);
  }

  // ── 6 · LOS TEXTOS APROBADOS ──
  {
    if (INFORME_DE_AVISO.antiguedadSupuesta["no-dice"] !== "No sabemos la antigüedad; Franco supuso 25 años.") F("22 · 6 · la nota de la antigüedad no dice el texto aprobado");
    // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 5, decisión de Fabrizio): sin lenguaje interno, «Ver todo lo que vimos».
    if (VER_TODO !== "Ver todo lo que vimos") F("22 · 6 · «Ver todo lo que vimos» no está aplicado");
    const df = leer("src/lib/invierte-v2/depto-flujo.ts");
    if (/"[^"]*según la publicación[^"]*"|"Cambios en la publicación"|"Según la publicación"/.test(df)) F("22 · 6 · la página del depto sigue nombrando la publicación");
    if (/Cambió la publicación de/.test(leer("src/lib/email/correos.ts"))) F("22 · 6 · el correo de cambios sigue nombrando la publicación");
  }

  // ── 7 · LA TARJETA EN RENTA CORTA ──
  {
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    if (!/const analizadosVivos = useMemo\(\(\) => filtros\.modalidad === "str" \? \{ \.\.\.\(cuenta\.analizadosStr \?\? \{\}\), \.\.\.analizadosAquiStr \} : \{ \.\.\.cuenta\.analizados, \.\.\.analizadosAqui \}/.test(cli)) F("22 · 7 · en renta corta la tarjeta usa los informes de renta larga");
    const srv = sinComentarios(leer("src/lib/explorar/servidor.ts"));
    if (!/export async function informesStrDeExplorar[^]*?from\("semanal_str_analisis"\)\.select\("aviso_id, analysis_id"\)[^]*?\.not\("analysis_id", "is", null\)/.test(srv)) F("22 · 7 · los informes de renta corta no salen de su compra");
    const ps = sinComentarios(leer("src/lib/explorar/portal-servidor.ts"));
    if (!/informesStrDeExplorar\(admin, user\.id\),\s*\]\);/.test(ps) || !/analizados, analizadosStr, resumenes,/.test(ps)) F("22 · 7 · la cuenta del mapa no trae los informes de renta corta");
  }

  // ── 8 · «RINDE X % AL AÑO» ──
  {
    // ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 2): «Rinde» y «Rinde al año» del mapa y de Comparar pasan a «Rinde al año (bruto)» (RINDE_BRUTO); la tarjeta lleva la cifra sola («5,8 %»).
    if (TARJETA_COPY.capRate !== "Rinde al año (bruto)" || TARJETA_COPY.alAnio("9,5 %") !== "9,5 %") F("22 · 8 · la tarjeta del mapa no dice «Rinde al año (bruto) 9,5 %»");
    for (const f of ["src/lib/explorar/mapa-todos.ts", "src/lib/explorar/abierto.ts", "src/lib/asesoria/copy.ts", "src/lib/explorar/guardados.ts", "src/app/invierte/[avisoId]/sumar/page.tsx"]) {
      if (/["`][^"`]*\bcap rate\b[^"`]*["`]/i.test(sinComentarios(leer(f)))) F(`22 · 8 · ${f} sigue diciendo «cap rate» a la persona`);
    }
  }

  // ── EL VISOR: LAS FLECHAS Y EL CONTADOR DENTRO DE LA FOTO ──
  {
    const vz = sinComentarios(leer("src/components/invierte-v2/VisorFotos.tsx"));
    const marco = vz.slice(vz.indexOf('<span className="iv2-visor-marco"'), vz.indexOf("</span>\n        )}"));
    if (!/iv2-visor-img/.test(marco) || !/iv2-visor-flecha iv2-visor-ant/.test(marco) || !/iv2-visor-cuenta-foto/.test(marco)) F("22 · visor · las flechas o el contador quedan fuera del marco de la foto");
    const css = leer("src/components/invierte-v2/invierte-v2.css");
    if (!/\n\.iv2-visor-marco \{ position: relative; display: inline-flex;/.test(css) || !/\n\.iv2-visor-marco \.iv2-visor-img \{ max-height: calc\(100dvh - 190px\); \}/.test(css)) F("22 · visor · el marco no toma el ancho de la foto");
  }

  // ── §23 · SIN «ABIERTO» NI «TARJETA»: «TODAVÍA NO TIENES EL INFORME» Y «LO QUE SE VE EN EL MAPA» ──
  {
    // ⚠ ACTA (tanda 0, 09-dic-2026): 1 y 2 (la respuesta y la comparación con la tarjeta de un depto sin informe) salen con esas respuestas;
    // la frase de la lámina 15b nombra igual «el informe de otro depto».
    if (!/necesitas el informe de otro depto/.test(CMP_COPY.parecidos) || !/el informe de otro depto/.test(CMP_COPY.sinOtro)) F("23 · 1 · sin otro informe, Franco no lo dice con «el informe de otro depto»");
    // 3 · lo demás que Franco dice o muestra, y la instrucción del modelo: ninguna de las cuatro palabras (solo la regla que las prohíbe las nombra).
    const prohib = /\b(abrir|abiert[oa]s?|[áa]brel[oa]s?|abrirl[oa]s?|tarjetas?)(?![\wáéíóúñ])/i;
    const dichos: Array<[string, string]> = [["SIN_DEPTO", SIN_DEPTO], ["noEncuentro", CMP_COPY.noEncuentro], ["parecidos", CMP_COPY.parecidos], ["sinOtro", CMP_COPY.sinOtro], ["sinMasParecidos", CMP_COPY.sinMasParecidos], ["notaVer", notaVer({ cuenta: true, creditos: 0 })], ["acuerdoPrecio", SITUACION_COPY.acuerdoPrecio]];
    for (const [k, v] of dichos) if (prohib.test(v)) F(`23 · 3 · ${k} sigue diciendo una palabra interna («${v}»)`);
    const reglas = REGLAS_DUDA_DEPTO.split("\n");
    const esLaRegla = (l: string) => l.startsWith("- Nunca dices «abierto»");
    const regla = reglas.filter(esLaRegla);
    if (regla.length !== 1 || !regla[0].includes("«todavía no tienes el informe»") || !regla[0].includes("«lo que se ve en el mapa»")) F("23 · 3 · la instrucción del modelo no le dice cómo nombrar un depto sin informe");
    for (const l of reglas) if (!esLaRegla(l) && prohib.test(l)) F(`23 · 3 · la instrucción del modelo dice una palabra interna («${l.slice(0, 80)}»)`);
    const pdd = sinComentarios(leer("src/lib/franco-conversa/depto/prompt-duda-depto.ts"));
    if (/bloqueDepto\([^\n]*ABIERTO/.test(pdd)) F("23 · 3 · los bloques del modelo se titulan «ABIERTO»");
    // Las plantillas del mapa y las frases fijas del depto: ningún literal en prosa (con un espacio) con esas palabras.
    for (const f of ["src/lib/franco-conversa/base/plantillas.ts", "src/lib/franco-conversa/base/puertas.ts", "src/lib/franco-conversa/base/prompt-duda.ts", "src/lib/franco-conversa/depto/responder.ts", "src/lib/franco-conversa/depto/comparar.ts", "src/lib/franco-conversa/depto/situacion.ts", "src/lib/franco-conversa/depto/explicar.ts", "src/lib/franco-conversa/depto/dudas-codigo.ts"]) {
      const lits = sinComentarios(leer(f)).match(/"[^"\n]* [^"\n]*"|`[^`\n]* [^`\n]*`/g) ?? [];
      // (Lo que cae entre comillas de dos tipos distintos en una firma, como `Opcion["tarjeta"]`, es código, no prosa.)
      for (const x of lits) if (prohib.test(x) && !/Array<|\?: /.test(x)) F(`23 · 3 · ${f} dice a la persona «${x.slice(0, 90)}»`);
    }
  }
}

if (process.argv[1]?.endsWith("franco-depto-p7.ts")) {
  const fallas: string[] = [];
  void runFrancoDeptoP7((m) => fallas.push(m), { mostrar: process.argv.includes("--mostrar") }).then(() => {
    for (const f of fallas) console.log(`  ✗ ${f}`);
    console.log(fallas.length ? `  ${fallas.length} falla(s)` : "  ✓ §22 en orden");
    process.exit(fallas.length ? 1 : 0);
  });
}
