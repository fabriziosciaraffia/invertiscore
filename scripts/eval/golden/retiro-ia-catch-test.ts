/* eslint-disable @typescript-eslint/no-explicit-any */
// ============================================================================
// GOLDEN · RETIRO DE LA IA — catch-test (25-sep-2026)
// ============================================================================
// Decisión de Fabrizio: la IA salió de lo que el usuario ve en el informe (el titular lo escribe
// el motor) y la maquinaria que la genera se retira por partes. Esta es la primera:
//   · se cierran las exposiciones: los endpoints de IA del informe sin llamador y los parsers de
//     avisos y cotizaciones (parse-quotation no tenía límite de uso);
//   · la generación se apaga detrás de un interruptor (`prosa-ia-interruptor.ts`), sin borrar
//     código: crear LTR, crear STR, post-pago, el cron de precalentado y la comparativa AMBAS;
//   · lo que se rompería se ajusta en el mismo cambio: el PDF STR se apaga como el LTR (410), la
//     imagen del correo cae al texto del motor sin la caja de la prosa, y AMBAS deja de pedir y
//     dibujar su prosa (web, share y PDF), sin exigirla para el PDF.
//
// ⚠ ACTA (25-sep-2026) · PARTE 2 (retiro del código, seis commits): se borraron los generadores,
// los guards, las props de prosa, AMBAS, los símbolos de prompt y, al final, el interruptor
// (`prosa-ia-interruptor.ts`) con la ruta de la narrativa de AMBAS. La regla dejó de ser «detrás
// del interruptor»: es «no existe, y nadie lo importa».
//
// FIJA, verificado EN ROJO por mutación:
//   1 · LOS ENDPOINTS NO EXISTEN y nada del código de producción los llama.
//   3 · NADA EN src/ LLAMA A UN GENERADOR: ni la generación LTR/STR/AMBAS ni `messages.create`.
//   4 · EL PDF STR RESPONDE 410, como el LTR: el guard va antes del acceso y del render, sin el 425
//       que exigía prosa; el documento redirige al informe; ningún botón lo ofrece.
//   5 · LA IMAGEN DEL CORREO no lee la prosa ni pinta la caja «LO QUE VERÍAS».
//   6 · AMBAS no pide ni dibuja prosa, y su PDF no la exige.
//   7 · (PARTE 2, 25-sep-2026) LO BORRADO NO VUELVE Y NADIE LO IMPORTA: cada archivo de
//       `RETIRADOS` no existe, y ningún archivo trackeado de `src/` o `scripts/` lo importa ni
//       lo lee por su ruta (import, import dinámico, require o `leer("…")`).
// Corre dentro del QUICK. Solo:  node --import tsx scripts/eval/golden/retiro-ia-catch-test.ts
// ============================================================================
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, relative, posix } from "node:path";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
/** Sin comentarios: la prosa de un acta no puede satisfacer ni romper un predicado. */
const sinComentarios = (s: string) =>
  s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/([^:"'`])\/\/.*$/gm, "$1");

function archivos(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...archivos(p));
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
}

/** Las llamadas que generan prosa del informe o de la comparativa. */
const LLAMADA = /\b(generateAiAnalysis|generarYPersistirProsaStr|generateStrProse|generateComparativaAI)\(|\.messages\.create\(/g;

/**
 * Lo que el retiro de la IA BORRÓ, por parte. Crece con cada parte; nunca se achica: si algo de
 * acá vuelve, vuelve a propósito y con este tier en rojo.
 */
export const RETIRADOS: Record<string, string[]> = {
  "parte 2 · generadores LTR/STR y evals que gastan tokens": [
    "src/lib/ai-generation.ts",
    "src/lib/ai-generation-str.ts",
    "src/lib/str-prosa-persist.ts",
    "src/app/api/cron/precalentar-prosa/route.ts",
    "scripts/eval/judge.ts",
    "scripts/eval/golden/generate.ts",
    "scripts/eval/golden/semantic.ts",
    "scripts/eval/golden/str-generate.ts",
    "scripts/eval/golden/str-semantic.ts",
    "scripts/eval/golden/ambas-semantic.ts",
    "scripts/eval/golden/magnitud-sample.ts",
    "scripts/eval/editorial/juez.ts",
    "scripts/eval/editorial/censo.ts",
    "scripts/eval/editorial/censo-ambas.ts",
    "scripts/eval/editorial/prosa-fresca.ts",
    "scripts/eval/editorial/ensamblar.ts",
    "scripts/eval/editorial/ensamblar-ambas.ts",
    "scripts/eval/editorial/evaluar.ts",
    "scripts/eval/editorial/agregar.ts",
    "scripts/lib/audit-prompt-builder.ts",
    "scripts/regen-corpus-str.ts",
    "scripts/regenerate-ai-analysis.ts",
    "scripts/regen-prosa-hallazgo.ts",
    "scripts/eval/golden/prompt-v25-catch-test.ts",
    "scripts/eval/golden/prompt-v20-str-catch-test.ts",
    "scripts/eval/golden/vocabulario-prompt-str-catch-test.ts",
    "scripts/eval/golden/niega-salida-str-catch-test.ts",
    "scripts/eval/golden/guards-contables-catch-test.ts",
    "scripts/eval/golden/timeout.ts",
    "scripts/eval/golden/str-guards-baseline.ts",
  ],
  "parte 2 · guards y helpers que solo usaban los generadores": [
    "src/lib/str-guards.ts",
    "src/lib/cifras-guard.ts",
    "src/lib/prosa-presupuesto.ts",
    "src/lib/retry-quirurgico.ts",
    "src/lib/titular-retry.ts",
    // Exportaba OTRO `titularMotor`, distinto del vivo (`titular-motor.ts`): el chequeo 7 cuida
    // que nadie lo vuelva a importar por error.
    "src/lib/titular-final.ts",
    "src/lib/hero-claim-core.ts",
    "src/lib/copia-frase.ts",
    "src/lib/precio-jerarquia.ts",
    "src/lib/referencias-zona.ts",
    "scripts/eval/golden/engineism-str-catch-test.ts",
    "scripts/eval/golden/estructural-str-catch-test.ts",
    "scripts/eval/golden/hero-claim-str-catch-test.ts",
    "scripts/eval/golden/palabras-internas-str-catch-test.ts",
    "scripts/eval/golden/titular-final-catch-test.ts",
    "scripts/eval/golden/jerarquia-catch-test.ts",
    "scripts/eval/golden/ambitos-zona-catch-test.ts",
    "scripts/eval/golden/referencias-zona-catch-test.ts",
  ],
  "parte 2 · componentes y props muertos": [
    // Lo único vivo, `hasAiV2`, se mudó a `src/lib/prosa-guardada.ts`.
    "src/components/analysis/AIInsightSection.tsx",
  ],
  "parte 2 · el generador de AMBAS y su prompt": [
    "src/lib/ai-generation-ambas.ts",
    "src/lib/ai-generation-ambas-generate.ts",
    "src/lib/voz-chilena.ts",
    "src/lib/candado-generacion.ts",
    "src/components/comparativa/use-comparativa-ai.ts",
    "src/components/analysis/ProsaSkeleton.tsx",
    "scripts/eval/golden/voseo-catch-test.ts",
    "scripts/eval/golden/candado-catch-test.ts",
    "scripts/test-voz-chilena.ts",
  ],
  "parte 2 · símbolos de prompt en módulos compartidos": [
    "src/lib/ai-usage.ts",
  ],
  "parte 2 · el interruptor y el último disparador": [
    "src/lib/prosa-ia-interruptor.ts",
  ],
};

/**
 * Los SÍMBOLOS de prompt que vivían dentro de módulos que siguen vivos. No se pueden vigilar por
 * archivo: el módulo existe. Se vigila el nombre: ninguno aparece en `src/` fuera de comentarios.
 */
export const SIMBOLOS_RETIRADOS: Record<string, string> = {
  prosaIaActiva: "src/lib/prosa-ia-interruptor.ts",
  PROSA_IA_ENABLED: "src/lib/prosa-ia-interruptor.ts",
  MICRO_CHECK_MODEL: "src/lib/ai-config.ts",
  PATHS_SIN_RENDER_LTR: "src/lib/analysis.ts",
  NO_APLICA_PROMPT: "src/lib/no-aplica-copy.ts",
  razonSinCapitalPrompt: "src/lib/no-aplica-copy.ts",
  buildReestructuracionFinanciera: "src/lib/financing-health.ts",
  ReestructuracionFinanciera: "src/lib/financing-health.ts",
  aperturaWordCount: "src/lib/comparativa-apertura.ts",
  evaluarTitular: "src/lib/prosa-marcas.ts",
  NivelTitular: "src/lib/prosa-marcas.ts",
  piramideLayout: "src/lib/orden-hallazgos.ts",
  nuevoRegistroLlamadas: "src/lib/pipeline-timing.ts",
  RegistroLlamadas: "src/lib/pipeline-timing.ts",
  MetaLlamada: "src/lib/pipeline-timing.ts",
  caminosQueAbren: "src/lib/salida-por-mix.ts",
  CaminosQueAbren: "src/lib/salida-por-mix.ts",
  movimientoDeRespuesta: "src/lib/salida-por-mix.ts",
};

/**
 * ¿El archivo `rel` (con fuente `src`) nombra a `ruta` como módulo —import, import dinámico o
 * require— o la lee por su ruta del repo? Los especificadores se RESUELVEN: `@/x` es `src/x`, y
 * uno relativo se resuelve contra la carpeta de `rel`; así `./generate` en `scripts/eval/golden`
 * es `scripts/eval/golden/generate` y no calza con otro `generate` de otra carpeta, y
 * `ai-generation` no calza con `ai-generation-ambas` porque se compara la ruta entera.
 */
export function nombraRuta(rel: string, src: string, ruta: string): boolean {
  const sinExt = (x: string) => x.replace(/\.(tsx?|mjs|js)$/, "").replace(/\/index$/, "");
  const objetivo = sinExt(ruta);
  for (const m of src.matchAll(/(?:\bfrom|\bimport\(|\brequire\()\s*["']([^"']+)["']/g)) {
    const spec = m[1];
    let res: string | null = null;
    if (spec.startsWith("@/")) res = "src/" + spec.slice(2);
    else if (spec.startsWith(".")) res = posix.normalize(posix.join(posix.dirname(rel), spec));
    if (res && sinExt(res) === objetivo) return true;
  }
  // Por su ruta: el texto literal de la ruta del repo, como la usa un `leer("src/lib/…")`.
  const esc = ruta.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`["'\`]${esc}["'\`]`).test(src);
}

export function runRetiroIaTier(): { hard: number } {
  console.log("\n─── TIER RETIRO-IA (endpoints cerrados · lo borrado no vuelve ni se importa · PDF STR 410 · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);

  // ── 1 · los endpoints no existen y nadie los llama ──
  const BORRADOS = [
    "src/app/api/analisis/ai/route.ts",
    "src/app/api/analisis/short-term/ai/route.ts",
    "src/app/api/analisis/[id]/ai-status/route.ts",
    "src/app/api/analisis/short-term/[id]/ai-status/route.ts",
    "src/app/api/scraping/parse-listing/route.ts",
    "src/app/api/scraping/parse-quotation/route.ts",
    // Parte 2 · 6: la narrativa de AMBAS (respondía 410 desde la parte 1).
    "src/app/api/analisis/comparativa/ai/route.ts",
  ];
  for (const p of BORRADOS) if (existsSync(join(RAIZ, p))) F(`1 · ${p} volvió a existir: era una exposición sin llamador`);
  const SRC = archivos(join(RAIZ, "src")).map((a) => ({ rel: relative(RAIZ, a).replace(/\\/g, "/"), src: sinComentarios(readFileSync(a, "utf8").replace(/\r\n/g, "\n")) }));
  const LLAMA_BORRADO = /["'`]\/api\/analisis\/(short-term\/|comparativa\/)?ai["'`?]|\/ai-status["'`]|\/api\/scraping\//;
  for (const { rel, src } of SRC) if (LLAMA_BORRADO.test(src)) F(`1 · ${rel} llama a un endpoint retirado (${src.match(LLAMA_BORRADO)![0]})`);

  // ── 2 · RETIRADO (parte 2 · 6): el interruptor se borró; no queda generación que prender. ──

  // ── 3 · nada en src/ llama a un generador ──
  // ⚠ ACTA (25-sep-2026) · PARTE 2: hasta la parte 1 esto medía que cada llamada estuviera
  // DENTRO del interruptor. Los cuatro generadores (LTR, STR, persistencia STR y AMBAS) se
  // borraron, así que la regla se vuelve absoluta: ninguna llamada, en ningún archivo.
  // ⚠ ACTA (20-oct-2026, goal de Fabrizio «la prosa de las páginas de comuna se regenera sola») · UNA excepción, y solo
  // una: la prosa de las comunas no es del informe —la decisión del 24-sep-2026 la deja fuera expresamente— y hasta
  // hoy se generaba desde scripts/; el cron semanal la necesita en src/. Se permite UNA llamada al modelo, en ese
  // archivo, sin ninguno de los generadores del informe; cualquier otra llamada en src/ sigue siendo falla.
  const PROSA_COMUNAS = "src/lib/data/comuna-prosa-generador.ts";
  // ⚠ ACTA (19-nov-2026, Invierte con Franco entrega 3, encargo de Fabrizio: «lectura con IA» de la preaprobación) · UNA
  // excepción más, y solo una: leer el documento que sube la persona (banco, monto, vigencia, titular) no es el informe ni
  // escribe prosa; propone datos que una persona de Franco aprueba. Se permite UNA llamada al modelo, en ese archivo, sin
  // ninguno de los generadores del informe; cualquier otra llamada en src/ sigue siendo falla.
  const LECTURA_PREAPROBACION = "src/lib/invierte-v2/preaprobacion-ia.ts";
  // ⚠ ACTA (19-nov-2026, Invierte con Franco entrega 4 de las láminas del 19-nov, textos aprobados por Fabrizio) · UNA excepción
  // más, y solo una: «Lo que ve Franco» lee las fotos y el texto de una publicación para quien firmó la orden; no es el informe
  // (no lo reemplaza ni lo juzga: no cita cifras ni el precio) y vive en su propio archivo. Se permite UNA llamada al modelo, ahí,
  // sin ninguno de los generadores del informe; cualquier otra llamada en src/ sigue siendo falla.
  const LECTURA_FRANCO = "src/lib/invierte-v2/lectura-franco-ia.ts";
  // ⚠ ACTA (03-dic-2026, base de la conversación parte 2, encargo de Fabrizio: «el modelo solo para dudas y frases que el código no
  // entiende») · UNA excepción más, y solo una: la respuesta a una duda del chat de la asesoría. No es el informe ni lo reemplaza; lo que
  // decide la conversación es código (base/decidir.ts) y lo que el modelo cree entender vuelve a pasar por él. Se permite UNA llamada al
  // modelo, en ese archivo, sin ninguno de los generadores del informe; cualquier otra llamada en src/ sigue siendo falla.
  const DUDA_CONVERSACION = "src/lib/franco-conversa/turno-duda.ts";
  // ⚠ ACTA (05-dic-2026, encargo de Fabrizio «el modelo lee cada frase escrita, el código decide») · UNA excepción más, y solo una:
  // el lector del chat de la asesoría. Lee la frase y devuelve una ficha (intención, datos, lugar, depto, pregunta); no escribe nada que
  // la persona lea, no es el informe ni lo reemplaza, y lo que decide la conversación sigue siendo código (base/lectura.ts cruza la ficha
  // con las reglas). Se permite UNA llamada al modelo, en ese archivo, sin ninguno de los generadores del informe.
  const LECTOR_CONVERSACION = "src/lib/franco-conversa/lector.ts";
  // ⚠ ACTA (06-dic-2026, Franco dentro del depto parte 2, encargo de Fabrizio: «el lector lee la frase con una ficha cerrada; el código
  // valida, corre el motor y una plantilla responde») · UNA excepción más, y solo una: el lector de la simulación. Devuelve qué cambiar
  // (pie, precio, plazo, tasa, subsidio, arriendo) en una ficha cerrada; no escribe nada que la persona lea y las cifras salen del motor.
  // Se permite UNA llamada al modelo, en ese archivo, sin ninguno de los generadores del informe.
  const LECTOR_SIMULACION = "src/lib/franco-conversa/depto/lector-sim.ts";
  for (const { rel, src } of SRC) {
    const llamadas = Array.from(src.matchAll(LLAMADA));
    if (rel === PROSA_COMUNAS && llamadas.length === 1 && llamadas[0][0] === ".messages.create(") continue;
    if (rel === LECTURA_PREAPROBACION && llamadas.length === 1 && llamadas[0][0] === ".messages.create(" && !/generar(LTR|STR|Ambas)|ai-generation/.test(src)) continue;
    if (rel === DUDA_CONVERSACION && llamadas.length === 1 && llamadas[0][0] === ".messages.create(" && !/generar(LTR|STR|Ambas)|ai-generation/.test(src)) continue;
    if (rel === LECTOR_CONVERSACION && llamadas.length === 1 && llamadas[0][0] === ".messages.create(" && !/generar(LTR|STR|Ambas)|ai-generation/.test(src)) continue;
    if (rel === LECTOR_SIMULACION && llamadas.length === 1 && llamadas[0][0] === ".messages.create(" && !/generar(LTR|STR|Ambas)|ai-generation/.test(src)) continue;
    if (rel === LECTURA_FRANCO && llamadas.length === 1 && llamadas[0][0] === ".messages.create(" && !/generar(LTR|STR|Ambas)|ai-generation/.test(src)) continue;
    for (const m of llamadas) {
      F(`3 · ${rel} llama a la generación (${m[0]}): los generadores se retiraron`);
    }
  }
  if (SRC.length < 400) F(`3 · el barrido leyó ${SRC.length} archivos de src/: no está leyendo el repo`);

  // ── 7 · lo borrado no vuelve y nadie lo importa ──
  const ESTE = "scripts/eval/golden/retiro-ia-catch-test.ts";
  const trackeados = execSync("git ls-files src scripts", { cwd: RAIZ, encoding: "utf8" })
    .split("\n").filter((f) => /\.(ts|tsx|mjs|js)$/.test(f) && !f.startsWith("scripts/_archivo/") && f !== ESTE && existsSync(join(RAIZ, f)))
    .map((f) => ({ rel: f, src: sinComentarios(readFileSync(join(RAIZ, f), "utf8").replace(/\r\n/g, "\n")) }));
  let retirados = 0;
  for (const [parte, rutas] of Object.entries(RETIRADOS)) {
    for (const r of rutas) {
      retirados++;
      if (existsSync(join(RAIZ, r))) F(`7 · ${r} volvió a existir (${parte})`);
      for (const { rel, src } of trackeados) if (nombraRuta(rel, src, r)) F(`7 · ${rel} importa o lee ${r}, borrado en la ${parte}`);
    }
  }
  if (trackeados.length < 500) F(`7 · el barrido leyó ${trackeados.length} archivos: no está leyendo el repo`);
  for (const [sym, dondeVivia] of Object.entries(SIMBOLOS_RETIRADOS)) {
    retirados++;
    const re = new RegExp(`\\b${sym}\\b`);
    for (const { rel, src } of SRC) if (re.test(src)) F(`7 · ${rel} vuelve a nombrar «${sym}» (vivía en ${dondeVivia}, retirado en la parte 2)`);
  }

  // ── 4 · el PDF STR responde 410, como el LTR ──
  const PDF_STR = sinComentarios(leer("src/app/api/analisis/renta-corta/[id]/pdf/route.ts"));
  if (!/const PDF_STR_VISIBLE = false;/.test(PDF_STR)) F("4 · el PDF STR no está apagado (PDF_STR_VISIBLE = false)");
  const g410 = PDF_STR.search(/if \(!PDF_STR_VISIBLE\) \{\s*return NextResponse\.json\([\s\S]{0,300}?\{ status: 410 \}/);
  if (g410 < 0) F("4 · el PDF STR no responde 410 con el guard apagado");
  else {
    for (const [paso, re] of [["el acceso", /accesoPdf\(/], ["el render", /renderPdf\(/]] as const) {
      const i = PDF_STR.search(re);
      if (i >= 0 && i < g410) F(`4 · el PDF STR corre ${paso} antes del 410`);
    }
  }
  if (/status: 425/.test(PDF_STR)) F("4 · el PDF STR volvió a exigir la prosa (425)");
  const DOC_STR = sinComentarios(leer("src/app/analisis/renta-corta/[id]/documento/page.tsx"));
  const redir = DOC_STR.search(/if \(!PDF_STR_VISIBLE\) \{\s*redirect\(`\/analisis\/renta-corta\/\$\{params\.id\}/);
  if (redir < 0 || !/const PDF_STR_VISIBLE = false;/.test(DOC_STR)) F("4 · el documento STR no redirige al informe con el PDF apagado");
  else if (DOC_STR.search(/createClient\(\)/) < redir) F("4 · el documento STR consulta la base antes de redirigir");
  const RC_STR = sinComentarios(leer("src/app/analisis/renta-corta/[id]/results-client.tsx"));
  if (/pdfUrl=/.test(RC_STR)) F("4 · el informe STR vuelve a ofrecer «Descargar PDF»");
  const HELP = sinComentarios(leer("src/app/dashboard/dashboard-helpers.ts"));
  if (!/export function hrefPdf\(\): string \| null \{\s*return null;\s*\}/.test(HELP)) F("4 · el dashboard vuelve a ofrecer un PDF (hrefPdf no devuelve null)");
  const ROW = sinComentarios(leer("src/app/dashboard/row-actions.tsx"));
  // ⚠ ACTA (22-oct-2026, estándar de carga · tier CARGA) · el PDF de la fila ya no es un <a href> sino un botón que lo pide con
  // fetch y se ve ocupado mientras baja (descargarPdf); la regla sigue siendo la misma: solo se pinta si hay PDF.
  const enlacesPdf = (ROW.match(/onClick=\{descargarPdf\}/g) ?? []).length;
  const gateados = (ROW.match(/\{hrefPdf && \(\s*<button\s+type="button"\s+onClick=\{descargarPdf\}/g) ?? []).length;
  if (enlacesPdf === 0 || enlacesPdf !== gateados) F(`4 · RowActions pinta ${enlacesPdf - gateados} botón(es) de PDF sin mirar si hay PDF`);

  // ── 5 · la imagen del correo no lee la prosa ──
  const OG = sinComentarios(leer("src/app/api/og/veredicto/route.tsx"));
  if (/ai_analysis|conviene\?*\.|cajaAccionable|reencuadre|veredictoFrase/.test(OG)) F("5 · la imagen del correo volvió a leer la prosa de la IA");
  if (/LO QUE VERÍAS/.test(OG)) F("5 · la imagen del correo volvió a pintar la caja «LO QUE VERÍAS»");
  if (!/const frase = clamp\(results\?\.resumenEjecutivo \|\| defaultFrase\(veredicto\), 150\);/.test(OG)) F("5 · la frase de la imagen no es la del motor");

  // ── 6 · AMBAS no pide ni dibuja prosa, y su PDF no la exige ──
  // ⚠ ACTA (25-sep-2026) · PARTE 2: el hero y el documento de AMBAS ya no TIENEN prop de prosa
  // (antes se les pasaba `ai={null}`); la ruta de la narrativa responde 410 sin generar nada.
  for (const p of ["src/app/analisis/comparativa/comparativa-client.tsx", "src/app/share/comparativa/[token]/shared-client.tsx"]) {
    const s = sinComentarios(leer(p));
    if (/useComparativaAI|\/api\/analisis\/comparativa\/ai/.test(s)) F(`6 · ${p} vuelve a pedir la prosa de la comparativa`);
    if (!/<HeroComparativa\b/.test(s)) F(`6 · ${p} ya no monta el hero de la comparativa: el tier no lo mide`);
    if (/<HeroComparativa\b[^>]*?\sai(Loading)?=/.test(s)) F(`6 · ${p} le pasa prosa (o espera) al hero de la comparativa`);
    if (/Análisis comparativo no disponible/.test(s)) F(`6 · ${p} vuelve a mostrar el error de la prosa`);
  }
  const HERO_AMBAS = sinComentarios(leer("src/components/comparativa/HeroComparativa.tsx"));
  if (/\bai(Loading)?\s*[:?]|p\.ai\b|ProgresoGeneracion|SkeletonLine/.test(HERO_AMBAS)) F("6 · HeroComparativa vuelve a recibir o esperar prosa");
  if (!/renderProsaMono\(p\.aperturaMotor\)/.test(HERO_AMBAS)) F("6 · «Cuál te conviene» no lo carga la apertura del motor");
  const PDF_AMBAS = sinComentarios(leer("src/app/api/share/comparativa/[token]/pdf/route.ts"));
  if (/status: 425|comparativaAI/.test(PDF_AMBAS)) F("6 · el PDF de AMBAS vuelve a exigir la prosa");
  const DOC_AMBAS = sinComentarios(leer("src/app/share/comparativa/[token]/documento/DocumentoAmbas.tsx"));
  if (/\bai\??\.conviene|\bai:\s*AIAnalysisComparativa/.test(DOC_AMBAS)) F("6 · el documento de AMBAS vuelve a dibujar la prosa");

  if (fallas.length) {
    console.log(`  ✗ RETIRO-IA · ${fallas.length} falla(s):`);
    for (const f of fallas.slice(0, 30)) console.log(`     · ${f}`);
  } else {
    console.log(`  ✓ VERDE — ${retirados} archivos y símbolos retirados que nadie importa ni lee; ${BORRADOS.length} endpoints fuera y sin llamador; ninguna llamada a la generación en ${SRC.length} archivos de src/ (salvo la prosa de comunas); el PDF STR responde 410 como el LTR y ningún botón lo ofrece; el correo y AMBAS no leen prosa`);
  }
  return { hard: fallas.length };
}

if (require.main === module) {
  const { hard } = runRetiroIaTier();
  process.exit(hard ? 1 : 0);
}
