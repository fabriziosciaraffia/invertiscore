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
import { alcanzanEnMapa, brechaPorComuna, plusvaliaComuna, redondeoHaciaAbajo, rindeComunas, BRECHA, type AvisoBrecha } from "../../../src/lib/franco-conversa/herramienta-comuna";
import type { Candidato } from "../../../src/lib/asesoria/aporte";
import { CRITERIO_MD } from "../../../src/lib/franco-conversa/criterio-md";
import { ASESORIA_COPY } from "../../../src/lib/asesoria/copy";
import {
  REGLAS_FRANCO, sistemaFranco, INTERRUPTORES, sinDatos, TOPES_PREGUNTAS, LIMITE_MS, MAX_LARGO_PREGUNTA, respuestaParcial, MODELO_CHAT,
} from "../../../src/lib/franco-conversa/prompt";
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
    // ⚠ ACTA (01-dic-2026, entrega 2): 42 filas con «¿Y si no tengo pie?» (el mismo texto de Tus números).
    if (filas.length !== 42) F(`1 · el criterio no tiene 42 filas de preguntas (${filas.length})`);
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
    // ⚠ ACTA (01-dic-2026, entrega 2): el turno vive en turno.ts (lo usan la ruta y la medición); el largo se mide ahí.
    const turnoTs = readFileSync(join(RAIZ, "src/lib/franco-conversa/turno.ts"), "utf8");
    if (!/visible = armarRespuesta\(json\.respuesta, pregunta\);/.test(turnoTs) || !/if \(palabras\(visible\) <= LARGO_MAX_PALABRAS \|\| intentos > REINTENTOS_LARGO\) break;/.test(turnoTs)) F("4 · el turno no cuenta el largo con la pregunta o no pide otra versión");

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
    // El siguiente tramo se cuenta como el contador del mapa: Comprar a su plazo y precio bajo el tope (sin las reglas del perfil).
    const am = alcanzanEnMapa([...u, { ...cand("C", 3000, 100_000, 2, 0), comprar: { 30: false, 25: true, 20: true, 15: true } } as unknown as Candidato], 30, 2500, 3500);
    if (am.hoy !== 30 || am.conMas !== 30 || alcanzanEnMapa(u, 30, 1000, null).hoy !== 0) F(`5 · el siguiente tramo no se cuenta como el contador del mapa (${JSON.stringify(am)})`);

    // ── 6 · EL CRITERIO TIENE LA RESPUESTA DE PIE EN CUOTAS (la misma de Tus números) ──
    const cuotas = filas.find((f) => f.pregunta === "¿Y si no tengo pie? ¿Puedo pagarlo en cuotas?");
    if (!cuotas || cuotas.seccion !== "partir" || cuotas.devuelve !== "¿Cuánto podrías poner al mes para el pie?") F("6 · falta la fila de pie en cuotas (o su pregunta de vuelta)");
    const lineaCuotas = MD.split(/\r?\n/).find((l) => l.startsWith("| ¿Y si no tengo pie?")) ?? "";
    if (!lineaCuotas.includes("En un nuevo, la entrada depende de las condiciones de cada proyecto") || !lineaCuotas.includes("guardo tu cuota y te aviso cuando tenga proyectos que te calcen") || !ASESORIA_COPY.cuotasNuevos.sinCuota.startsWith("En un nuevo, la entrada depende de las condiciones de cada proyecto")) F("6 · la fila de pie en cuotas no dice lo mismo que Tus números");
    if (preguntaDeVuelta(cuotas, { cuotaCLP: 200_000 }) !== null || preguntaDeVuelta(cuotas, {}) !== "¿Cuánto podrías poner al mes para el pie?") F("6 · pregunta la cuota aunque Tus números ya la tiene");

    // ── 7 · EL PROMPT ES UNO SOLO (la ruta y la medición usan el mismo) y los interruptores van apagados ──
    if (MODELO_CHAT !== "claude-sonnet-5-5") F("7 · el chat no usa Sonnet 5.5");
    if (CRITERIO_MD !== MD.split(String.fromCharCode(13)).join("")) F("7 · el criterio que viaja con la ruta (criterio-md.ts) no es el del .md: corre scripts/franco-conversa/generar-criterio-md.mjs");
    if (INTERRUPTORES.ventasSII !== false || INTERRUPTORES.bonoPieRecalculo !== false) F("7 · un interruptor (ventas del SII o bono pie) está prendido");
    const sis = sistemaFranco({ md: MD, herramientas: "HERR", perfil: "PERF", paso: "PASO" });
    if (!sis.startsWith(REGLAS_FRANCO) || !sis.includes("<criterio>") || /2 % \+ IVA/.test(sis) || !sis.includes("HERR") || !sis.includes("PERF")) F("7 · el sistema no son las reglas + el criterio sin el monto + herramientas y perfil");
    if (!/ventas_reales_sii: NO CARGADAS/.test(sis) || !/recalculo_con_y_sin_bono_pie: NO DISPONIBLE/.test(sis)) F("7 · el sistema no dice que los interruptores están apagados");
    if (/asesoría de inversión/i.test(REGLAS_FRANCO.replace("«asesoría de inversión»", ""))) F("7 · el prompt usa «asesoría de inversión»");
    const medir7 = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/medir.mjs"), "utf8");
    if (!/partesSistema|sistemaFranco/.test(medir7) || /export const REGLAS = `/.test(medir7) || !/ejecutarTurno/.test(medir7)) F("7 · la medición no usa el mismo prompt y el mismo turno que la ruta");

    // ── 8 · NADA IDENTIFICABLE AL PROVEEDOR; TOPES; 8 SEGUNDOS ──
    const crudo = "Soy Ana, mi rut es 12.345.678-9, escríbeme a ana.perez@correo.cl o al +56 9 8765 4321. Tengo UF 600 de pie.";
    const limpio = sinDatos(crudo);
    if (/12\.345\.678-9|ana\.perez@correo\.cl|8765 4321/.test(limpio) || !/UF 600/.test(limpio)) F(`8 · sinDatos deja pasar un dato identificable (o borra una cifra útil): «${limpio}»`);
    if (TOPES_PREGUNTAS.porHoraDispositivo !== 20 || TOPES_PREGUNTAS.porDiaDispositivo !== 60 || TOPES_PREGUNTAS.porHoraIp !== 60) F("8 · los topes por dispositivo no son 20 por hora y 60 al día (60 por hora por IP)");
    if (LIMITE_MS !== 8000 || MAX_LARGO_PREGUNTA !== 300) F("8 · el límite no es 8 s (o la pregunta pasa de 300 caracteres)");
    if (respuestaParcial('{"fila":"F27","respuesta":"Hola, \\"Franco\\"') !== 'Hola, "Franco"' || respuestaParcial('{"fila":"F2') !== "") F("8 · la respuesta no se lee mientras llega");
    const ruta = readFileSync(join(RAIZ, "src/app/api/asesoria/preguntar/route.ts"), "utf8");
    if (!/accesoAsesoriaDe\(/.test(ruta) || !/if \(!acceso\.habilitada \|\| !acceso\.prueba\) return NextResponse\.json\(\{ error: "no-existe" \}, \{ status: 404 \}\);/.test(ruta)) F("8 · la ruta no se cierra fuera de los dispositivos habilitados (modo lista)");
    if (!/const pregunta = sinDatos\(/.test(ruta) || /user\.id[^\n]*messages|email[^\n]*messages/.test(ruta)) F("8 · la pregunta no pasa por sinDatos (o algo de la cuenta viaja al modelo)");
    if (!/setTimeout\(\(\) => corte\.abort\(\), LIMITE_MS\)/.test(ruta) || !/topePreguntas\(/.test(ruta)) F("8 · la ruta no corta a los 8 s o no aplica los topes");
    if (!/sin_respuesta: sinRespuesta/.test(ruta) || !/pregunta: sinRespuesta \? pregunta : null/.test(ruta)) F("8 · las preguntas sin respuesta no quedan anotadas (o se guarda el texto de todas)");
    const mig = readFileSync(join(RAIZ, "supabase/migrations/20261201_franco_preguntas.sql"), "utf8");
    if (!/create table if not exists public\.franco_preguntas/.test(mig) || !/enable row level security/.test(mig) || !/revoke all on public\.franco_preguntas from anon, authenticated/.test(mig)) F("8 · la tabla de preguntas no tiene RLS o queda abierta");

    // ── 9 · LA PANTALLA: solo en modo lista, campo fijo, respuesta en vivo, nunca pegada ──
    const app = readFileSync(join(RAIZ, "src/app/explorar/asesoria/asesoria.tsx"), "utf8");
    if (!/\{prueba && charlaVisible && <Preguntar/.test(app)) F("9 · el campo aparece fuera de los dispositivos habilitados");
    const preg = (app.split("function Preguntar(")[1] ?? "").split("\nfunction ")[0];
    if (!/maxLength=\{MAX_LARGO_PREGUNTA\}/.test(preg) || !/data-asesoria="preguntar"/.test(preg) || !/placeholder=\{C\.charla\.campo\}/.test(preg)) F("9 · el campo «Pregúntale a Franco» no está como se pidió");
    if (ASESORIA_COPY.charla.campo !== "Pregúntale a Franco" || !ASESORIA_COPY.charla.noPude.startsWith("No pude responder ahora")) F("9 · los textos del chat no son los aprobados");
    if (!/window\.setTimeout\(\(\) => corte\.abort\(\), LIMITE_MS \+ 1000\)/.test(app) || !/C\.charla\.noPude/.test(app) || !/C\.charla\.escribiendo/.test(app)) F("9 · la pantalla no muestra que Franco responde, o puede quedar pegada");
    const css = readFileSync(join(RAIZ, "src/app/explorar/asesoria/asesoria.css"), "utf8");
    if (!/\.as-preguntar input \{[^}]*font-size: 16px;/.test(css)) F("9 · el campo hace zoom en iPhone (menos de 16 px)");
    if (!/\.as-conv > \.as-charla \{ order: 99; \}/.test(css)) F("9 · el hilo puede quedar a mitad del chat (sin order al final)");

    // ── 10 · PREGUNTAS SIN RESPUESTA EN EL ADMIN; EL SET COMO GATE ──
    const adm = readFileSync(join(RAIZ, "src/app/admin/asesoria/page.tsx"), "utf8");
    if (!/data-admin="preguntas-sin-respuesta"/.test(adm) || !/\.eq\("sin_respuesta", true\)/.test(adm)) F("10 · el admin no lista las preguntas sin respuesta");
    const pkg = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8")) as { scripts: Record<string, string> };
    if (!/franco-conversa\/gate\.mjs/.test(pkg.scripts["gate:franco-conversa"] ?? "")) F("10 · el set no es un gate (npm run gate:franco-conversa)");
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
// Entrega 2 (01-dic-2026), §6–§10: escritas EN ROJO antes del código (el tier no cargaba sin prompt.ts) y 16 mutaciones, las 16 en
// ROJO: un interruptor prendido; sinDatos sin RUT; 15 s en vez de 8; otro modelo; la respuesta en vivo sin decodificar; la ruta abierta
// fuera del modo lista; la pregunta sin sinDatos; el texto de toda pregunta guardado; el campo para todos; el corte del navegador a 60 s;
// el hilo sin «order»; el campo a 14 px; el admin sin filtrar las sin respuesta; la cuota de Tus números sin apagar su pregunta; el
// siguiente tramo sin el plazo; el criterio del bundle distinto del .md.
