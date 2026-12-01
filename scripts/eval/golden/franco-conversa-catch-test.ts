// ============================================================================
// TIER FRANCO-CONVERSA — la parte B, lo que se resuelve por código y no confiando en el modelo (decisiones de Fabrizio, 30-nov-2026).
// Rojo con:
//   1 · EL CRITERIO (criterio.ts): las 41 filas de preguntas con su «Devuelve»; ids neutros (F01…); el bloque fijo con el id de cada
//       fila y SIN el monto de la comisión; las filas de «El proceso» en pausa sin su texto (salvo «¿Qué me va a pedir el banco?»);
//       los dos textos que Fabrizio corrigió el 30-nov-2026 (el largo y «¿Usado o nuevo?») tal como los escribió.
//   2 · LA PREGUNTA DE VUELTA: la de la fila; ninguna con «—», con una fila en pausa o si el perfil ya la contesta.
//   3 · LA COMISIÓN: el aviso con el monto solo cuando preguntan CUÁNTO; «¿Cómo ganas plata?» no lo trae.
//   4 · EL LARGO: 80 palabras con la pregunta.
//   5 · LAS HERRAMIENTAS (puras): el punto más débil es el ADVERSO de más decisividad; la brecha nuevo/usado solo con 40 de cada tipo;
//       la plusvalía a 5 años solo donde hay serie; el redondeo hacia abajo de los conteos; cap rate y convienen por comuna.
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK. Sin red ni base: 0 tokens.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/franco-conversa-catch-test.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  filasDelCriterio, bloqueCriterio, montoComision, preguntaPorMonto, avisoComision, preguntaDeVuelta, armarRespuesta, palabras,
  LARGO_MAX_PALABRAS, PROCESO_ACTIVA,
} from "../../../src/lib/franco-conversa/criterio";
import { puntoDebilDe } from "../../../src/lib/franco-conversa/herramienta-depto";
import { brechaPorComuna, plusvaliaComuna, redondeoHaciaAbajo, rindeComunas, BRECHA, type AvisoBrecha } from "../../../src/lib/franco-conversa/herramienta-comuna";
import type { Candidato } from "../../../src/lib/asesoria/aporte";
import type { FullAnalysisResult } from "../../../src/lib/types";

const RAIZ = join(__dirname, "../../..");
const MD = readFileSync(join(RAIZ, "src/lib/franco-conversa/criterio-de-franco.md"), "utf8");

export async function runFrancoConversa(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-CONVERSA (parte B — el criterio, la pregunta de vuelta, la comisión, el largo y las herramientas puras · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // ── 1 · EL CRITERIO ──
    const filas = filasDelCriterio(MD);
    if (filas.length !== 41) F(`1 · el criterio no tiene 41 filas de preguntas (${filas.length})`);
    if (filas.some((f, i) => f.id !== `F${String(i + 1).padStart(2, "0")}`)) F("1 · los ids no son neutros y correlativos (F01…)");
    const por = (clave: string) => filas.find((f) => f.clave === clave);
    if (por("partir-01")?.pregunta !== "¿Usado o nuevo?" || por("partir-01")?.devuelve !== "¿Prefieres que empiece a rentar pronto, o entrar con menos plata hoy?") F("1 · la fila «¿Usado o nuevo?» no está con su pregunta de vuelta");
    if (por("depto-03")?.devuelve !== null || por("plata-02")?.devuelve !== null) F("1 · una fila con «—» trae pregunta de vuelta");
    if (filas.filter((f) => f.seccion === "franco").length !== 7 || filas.some((f) => f.seccion === "franco" && f.devuelve)) F("1 · «Sobre Franco» no son 7 filas sin pregunta de vuelta");
    const bloque = bloqueCriterio(MD);
    if (!bloque.includes("| [F01] ¿Usado o nuevo? |") || !bloque.includes("| [F41] ")) F("1 · el bloque no lleva el id delante de cada pregunta");
    const monto = montoComision(MD);
    if (!monto || !/2 % \+ IVA/.test(monto)) F("1 · no se encuentra el monto de la comisión en el criterio");
    if (/2 % \+ IVA/.test(bloque) || bloque.includes("Si preguntan cuánto")) F("1 · el monto de la comisión viaja en el bloque fijo");
    for (const f of filas.filter((x) => x.seccion === "proceso")) {
      const linea = bloque.split("\n").find((l) => l.startsWith(`| [${f.id}] `)) ?? "";
      const enPausa = f.pregunta !== PROCESO_ACTIVA;
      if (enPausa && (!/En pausa/.test(linea) || /visitarlo|orden|abogado|sociedad/i.test(linea.replace(f.pregunta, "")))) F(`1 · «${f.pregunta}» (en pausa) entra al bloque con su texto`);
      if (!enPausa && !/liquidaciones/.test(linea)) F("1 · «¿Qué me va a pedir el banco?» no entra con su texto");
    }
    if (!MD.includes("Largo: lo que cabe en una pantalla de teléfono sin deslizar, unas 80 palabras. Varias filas de este documento traen más material que eso: la fila es todo lo que Franco sabe del tema, no un texto para recitar.")) F("1 · el párrafo del largo no es el que corrigió Fabrizio");
    if (!MD.includes("| ¿Usado o nuevo? | Depende de si ya tienes el pie. Si lo tienes, miramos los dos y decides tú; si no, el nuevo es tu entrada, porque el pie va en cuotas.")) F("1 · la fila «¿Usado o nuevo?» no es la que corrigió Fabrizio");

    // ── 2 · LA PREGUNTA DE VUELTA ──
    if (preguntaDeVuelta(por("partir-04"), {}) !== "¿Cuánto tienes hoy?") F("2 · sin perfil no devuelve la pregunta de la fila");
    if (preguntaDeVuelta(por("partir-04"), { pieUF: 600 }) !== null) F("2 · pregunta el pie aunque el perfil ya lo tiene");
    if (preguntaDeVuelta(por("depto-02"), { aporteCLP: 100_000 }) !== null || preguntaDeVuelta(por("plata-01"), { aporteCLP: 0 }) !== null) F("2 · pregunta cuánto pone al mes aunque el perfil ya lo tiene (también con 0)");
    if (preguntaDeVuelta(por("plata-09"), { deudasCLP: 0 }) !== null || preguntaDeVuelta(por("plata-03"), { preaprobado: "no" }) !== null) F("2 · pregunta deudas o preaprobación ya contestadas");
    if (preguntaDeVuelta(por("plata-09"), { pieUF: 600 }) !== "¿Pagas otras deudas al mes?") F("2 · un dato del perfil apaga una pregunta que no contesta");
    if (preguntaDeVuelta(por("depto-03"), {}) !== null) F("2 · una fila con «—» trae pregunta");
    if (preguntaDeVuelta(por("proceso-04"), {}) !== null) F("2 · una fila en pausa trae pregunta");
    if (preguntaDeVuelta(por("proceso-03"), {}) !== "¿Quieres que revise tu informe de deudas?") F("2 · «¿Qué me va a pedir el banco?» no trae su pregunta");
    if (preguntaDeVuelta(undefined, {}) !== null) F("2 · sin fila trae pregunta");
    if (armarRespuesta("Hola.", "¿Sí?") !== "Hola. ¿Sí?" || armarRespuesta(" Hola. ", null) !== "Hola.") F("2 · la respuesta no se arma con la pregunta al final");

    // ── 3 · LA COMISIÓN ──
    for (const q of ["¿Y cuánto cobras de comisión?", "¿Cuánto cobras?", "¿De cuánto es tu comisión?", "¿Qué porcentaje cobran?", "La comisión, ¿cuánto es?"]) if (!preguntaPorMonto(q)) F(`3 · «${q}» no trae el monto`);
    for (const q of ["¿Cómo ganas plata?", "Entonces te conviene que yo compre", "¿Cuánto va a subir de precio?", "¿Cuánto cuesta ver el detalle?"]) if (preguntaPorMonto(q)) F(`3 · «${q}» trae el monto sin preguntarlo`);
    if (!avisoComision(MD)?.includes(monto ?? "∅")) F("3 · el aviso del turno no trae el monto completo");

    // ── 4 · EL LARGO ──
    if (LARGO_MAX_PALABRAS !== 80) F("4 · el límite no es 80 palabras");
    if (palabras(" uno  dos\ntres ") !== 3) F("4 · las palabras no se cuentan bien");
    const medir = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/medir.mjs"), "utf8");
    if (!/const n = palabras\(visible\);/.test(medir) || !/if \(n <= LARGO_MAX_PALABRAS \|\| intentos > REINTENTOS_LARGO\) break;/.test(medir)) F("4 · la medición no cuenta el largo con la pregunta o no pide otra versión");

    // ── 5 · LAS HERRAMIENTAS ──
    const hall = (direccion: string, decisividad: number) => ({ direccion, decisividad, titular: "t" });
    const res = (m: Record<string, unknown>) => ({ metrics: m }) as unknown as Pick<FullAnalysisResult, "metrics">;
    const pd = puntoDebilDe(res({
      // Cada factor favorable o neutral pesa MÁS que el adverso: el punto débil tiene que salir de los adversos, no del de más peso.
      hallazgoCapRate: { ...hall("favorable", 0.99), valor: { sujetoPct: 6.1, capRefPct: 5.2 } },
      hallazgoFlujoMensual: { ...hall("adverso", 0.5), valor: { flujoNetoMensualCLP: -20_000 } },
      hallazgoSobreprecio: { ...hall("adverso", 0.7), valor: { desviacionPct: 14 } },
      hallazgoPlusvalia: { ...hall("neutral", 0.9), valor: { anualizadaPct: 3 } },
    }));
    if (pd?.factor !== "precio_zona" || pd.cifra !== "14 % sobre la mediana de la comuna") F(`5 · el punto más débil no es el adverso de más decisividad (${JSON.stringify(pd)})`);
    if (puntoDebilDe(res({ hallazgoFlujoMensual: { ...hall("favorable", 0.9), valor: { flujoNetoMensualCLP: 1 } } })) !== null) F("5 · sin adversos inventa un punto débil");
    const av = (comuna: string, condicion: string, precioUF: number, m2: number, n: number): AvisoBrecha[] => Array.from({ length: n }, () => ({ comuna, condicion, precioUF, m2 }));
    const b = brechaPorComuna([...av("Ñuñoa", "usado", 4000, 50, 40), ...av("Ñuñoa", "nuevo", 5000, 50, 40), ...av("Macul", "usado", 3000, 50, 40), ...av("Macul", "nuevo", 4000, 50, 39), ...av("Ñuñoa", "usado", 100, 200, 30)]);
    if (b["Ñuñoa"]?.brechaPct !== 20 || b["Ñuñoa"]?.nUsado !== 40) F(`5 · la brecha no es 1 − usado/nuevo por m², o cuenta avisos fuera de 25–90 m² (${JSON.stringify(b["Ñuñoa"])})`);
    if (b["Macul"]) F("5 · da brecha con menos de 40 avisos de un tipo");
    if (BRECHA.minPorTipo !== 40 || BRECHA.dormMin !== 1 || BRECHA.dormMax !== 2 || BRECHA.m2Min !== 25 || BRECHA.m2Max !== 90) F("5 · la definición de la brecha no es la de la FASE 0");
    const nunoa = plusvaliaComuna("Ñuñoa");
    if (!nunoa || nunoa.diezAniosPct !== 3 || nunoa.cincoAniosPct == null || Math.abs(nunoa.cincoAniosPct - 1.7) > 0.05) F(`5 · la plusvalía de Ñuñoa no es 3 % a 10 años y ~1,7 % a 5 (${JSON.stringify(nunoa)})`);
    const sinSerie = plusvaliaComuna("Independencia");
    if (sinSerie && sinSerie.cincoAniosPct !== null) F("5 · da plusvalía a 5 años donde no hay serie");
    if (redondeoHaciaAbajo(8735) !== 8000 || redondeoHaciaAbajo(32028) !== 32000 || redondeoHaciaAbajo(812) !== 812) F("5 · los conteos no se redondean hacia abajo al millar");
    const cand = (comuna: string, precioUF: number, arriendo: number, dormitorios: number, i: number) => ({ id: `${comuna}${i}`, comuna, lat: 0, lng: 0, dormitorios, precioUF, arriendo, score: 70, m2: 50, n: 10, flujo: { 30: 0, 25: 0, 20: 0, 15: 0 }, comprar: { 30: true, 25: true, 20: true, 15: true } }) as unknown as Candidato;
    const u = [...Array.from({ length: 20 }, (_, i) => cand("A", 2000, 400_000, 1, i)), ...Array.from({ length: 10 }, (_, i) => cand("B", 2000, 300_000, 2, i))];
    const rc = rindeComunas(u, 40_000);
    if (rc.porComuna["A"]?.convienen !== 20 || rc.porComuna["B"]?.convienen !== 10 || rc.porComuna["B"]?.capRatePct !== null || rc.porComuna["A"]?.capRatePct !== 6) F(`5 · cap rate o convienen por comuna mal calculados (${JSON.stringify(rc.porComuna)})`);
    if (rc.dondeMasRinde?.comuna !== "A" || rc.porDormitorios[1]?.n !== 20 || rc.porDormitorios[2]) F("5 · donde más rinde o el cap rate por dormitorios mal calculados");
  } catch (e) {
    F(`excepción: ${(e as Error).message}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (!fallas.length) console.log("  ✓ FRANCO-CONVERSA verde");
  return { hard: fallas.length };
}

if (require.main === module) runFrancoConversa().then((r) => process.exit(r.hard ? 1 : 0));

// ── ACTA ──────────────────────────────────────────────────────────────────────
// 30-nov-2026. Escrito DESPUÉS del código (la lógica nació dentro del arnés de medición, que la necesitaba para medir la vara de
// Fabrizio), así que se verificó solo por mutación: 18 mutaciones, restaurando cada archivo byte a byte. Las 18 en ROJO: el monto en
// el bloque; las filas en pausa con su texto; la pregunta aunque el perfil la contesta; la pregunta en una fila en pausa; «—» como
// pregunta; los ids con el nombre de la sección; 100 palabras; sin «qué porcentaje»; sin la pregunta al final; el punto débil sin
// ordenar; el cap rate aunque no sea adverso (salió VERDE la primera vez: el fixture no tenía un favorable más pesado que el adverso;
// se reescribió y quedó rojo); la brecha con 1 aviso; la brecha con avisos fuera de 25–90 m²; los 5 años sin serie; el redondeo al más
// cercano; la mediana con menos de 15; el largo sin «unas 80 palabras» en el criterio; la medición sin pedir otra versión.
