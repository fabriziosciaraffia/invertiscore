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
  LARGO_MAX_PALABRAS, PROCESO_ACTIVA, cifrasRepetidas, limpiarRespuesta, frasesRepetidas, abreSinCifra, sinPreguntaFinal,
} from "../../../src/lib/franco-conversa/criterio";
import { puntoDebilDe } from "../../../src/lib/franco-conversa/herramienta-depto";
import { MENCIONA_EQUIPO, ejecutarTurno } from "../../../src/lib/franco-conversa/turno";
import { alcanzanEnMapa, brechaPorComuna, plusvaliaComuna, redondeoHaciaAbajo, rindeComunas, BRECHA, type AvisoBrecha } from "../../../src/lib/franco-conversa/herramienta-comuna";
import type { Candidato } from "../../../src/lib/asesoria/aporte";
import { CRITERIO_MD } from "../../../src/lib/franco-conversa/criterio-md";
import { ASESORIA_COPY } from "../../../src/lib/asesoria/copy";
import { CHAT_COPY } from "../../../src/lib/asesoria/recorrido";
import {
  REGLAS_FRANCO, sistemaFranco, partesSistema, INTERRUPTORES, sinDatos, TOPES_PREGUNTAS, LIMITE_MS, MAX_LARGO_PREGUNTA, respuestaParcial, MODELO_CHAT,
  PALABRAS_INTERNAS, CONTACTO_EQUIPO, textoPaso, hechasValidas, VOSEO, PROMESA,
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
    // ⚠ ACTA (01-dic-2026, segunda vuelta): el mismo reintento pide además otra versión si repite una cifra ya dicha (§11.4).
    const turnoTs = readFileSync(join(RAIZ, "src/lib/franco-conversa/turno.ts"), "utf8");
    // ⚠ ACTA (01-dic-2026, cuarta vuelta): el turno también pide otra versión con la plusvalía de una comuna o con «análisis».
    // ⚠ ACTA (02-dic-2026, Franco operador etapa 1): el mismo reintento pide además otra versión con «rinde» como sustantivo (rindeSust) o con un lugar fuera del mapa que no va primero (fueraTarde).
    if (!/visible = armarRespuesta\(json\.respuesta, pregunta\);/.test(turnoTs) || !/const largoOk = palabras\(visible\) <= LARGO_MAX_PALABRAS;/.test(turnoTs) || !/if \(\(largoOk && rep\.length === 0 && frases\.length === 0 && !interna && !voseo && !montoSinPedir && !reglaOtraVez && !promesa && !sinCifraPrimero && !plusvalia && !analisis && !esconde && !rindeSust && !fueraTarde\) \|\| intentos > REINTENTOS_LARGO\) break;/.test(turnoTs)) F("4 · el turno no cuenta el largo con la pregunta o no pide otra versión");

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
    // ⚠ ACTA (02-dic-2026, Franco operador etapa 1, decisión de Fabrizio): 12 segundos por turno (con las herramientas del mapa), no 8.
    if (LIMITE_MS !== 12_000 || MAX_LARGO_PREGUNTA !== 300) F("8 · el límite no es 12 s (o la pregunta pasa de 300 caracteres)");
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
    // ⚠ ACTA (01-dic-2026, Franco en celular): el campo va al pie de la hoja con la bandeja; la condición es la misma (conChat = prueba && charlaVisible).
    // ⚠ ACTA (02-dic-2026, Franco en celular v2): la bandeja salió con la lámina; el campo es «CampoDuda» y se monta en tres lugares (bajo las
    // opciones de la hoja, en la barra plegada del cierre y bajo los 3 mejores). La regla sigue: el campo solo en los dispositivos habilitados
    // (la ruta /api/asesoria/preguntar responde 404 si no es `acceso.prueba`). Cada montura va detrás de `prueba` (o de una variable que sale de
    // él) como conjunción: `{… && prueba && … && <CampoDuda`.
    {
      const sinCom = app.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
      const llaves = ["prueba", "p\\.esPrueba", ...Array.from(sinCom.matchAll(/const (\w+) = (?:prueba|p\.esPrueba)(?: && [^;]+)?;/g)).map((m) => m[1])];
      const monturas = sinCom.split("\n").flatMap((l) => l.split("<CampoDuda ").slice(0, -1));
      const conLlave = new RegExp(`\\{(?:[\\w.!?]+ && )*(?:${llaves.join("|")}) && (?:[\\w.!?]+ && )*$`);
      if (monturas.length < 1 || monturas.some((antes) => !conLlave.test(antes))) F("9 · el campo aparece fuera de los dispositivos habilitados");
    }
    // ⚠ ACTA (02-dic-2026, Franco en celular v2): el campo es CampoDuda, gris (as-campo-gris), con el texto de CHAT_COPY.campoDuda.
    const preg = (app.split("function CampoDuda(")[1] ?? "").split("\nfunction ")[0];
    if (!/maxLength=\{MAX_LARGO_PREGUNTA\}/.test(preg) || !/data-asesoria="preguntar"/.test(preg) || !/placeholder=\{K\.campoDuda\}/.test(preg) || !/className="as-campo-gris"/.test(preg) || CHAT_COPY.campoDuda !== "Pregúntale a Franco") F("9 · el campo «Pregúntale a Franco» no está como se pidió");
    if (ASESORIA_COPY.charla.campo !== "Pregúntale a Franco" || !ASESORIA_COPY.charla.noPude.startsWith("No pude responder ahora")) F("9 · los textos del chat no son los aprobados");
    if (!/window\.setTimeout\(\(\) => corte\.abort\(\), LIMITE_MS \+ 1000\)/.test(app) || !/C\.charla\.noPude/.test(app) || !/C\.charla\.escribiendo/.test(app)) F("9 · la pantalla no muestra que Franco responde, o puede quedar pegada");
    const css = readFileSync(join(RAIZ, "src/app/explorar/asesoria/asesoria.css"), "utf8");
    // ⚠ ACTA (02-dic-2026, Franco en celular v2): el campo de las dudas es .as-campo-gris; con «abc» la duda se escribe en el campo del monto.
    if (!/\n\.as-campo-gris \{[^}]*font-size: 16px;/.test(css) || !/\n\.as-campo-monto input \{[^}]*font-size: 1[6-9]px;/.test(css)) F("9 · el campo hace zoom en iPhone (menos de 16 px)");
    // ⚠ ACTA (02-dic-2026, Franco en celular v2): RETIRADA — «9 · el hilo puede quedar a mitad del chat (sin order al final)». Con la bandeja, la
    // charla iba en un bloque aparte que se mandaba al final con `order: 99`. Con la lámina la charla es parte del hilo (recorrido.ts ›
    // armarHilo): la duda y su respuesta quedan antes de la pregunta en curso y Franco la repite debajo (FRANCO-CELULAR §5.8); que el hilo baje
    // al último mensaje lo fija §10.

    // ── 10 · PREGUNTAS SIN RESPUESTA EN EL ADMIN; EL SET COMO GATE ──
    const adm = readFileSync(join(RAIZ, "src/app/admin/asesoria/page.tsx"), "utf8");
    if (!/data-admin="preguntas-sin-respuesta"/.test(adm) || !/\.eq\("sin_respuesta", true\)/.test(adm)) F("10 · el admin no lista las preguntas sin respuesta");
    const pkg = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8")) as { scripts: Record<string, string> };
    if (!/franco-conversa\/gate\.mjs/.test(pkg.scripts["gate:franco-conversa"] ?? "")) F("10 · el set no es un gate (npm run gate:franco-conversa)");

    // ── 11 · LA SEGUNDA VUELTA DEL CHAT (01-dic-2026, recorrido de Claude en el preview) ──
    // 1 · No repetir la pregunta de vuelta: si ya se hizo en el hilo de ese paso (también cuando la persona la está contestando).
    const usado = por("partir-01");
    const yaHecha = "¿Prefieres que empiece a rentar pronto, o entrar con menos plata hoy?";
    if (preguntaDeVuelta(usado, {}, [yaHecha]) !== null || preguntaDeVuelta(usado, {}, []) !== yaHecha || preguntaDeVuelta(usado, {}) !== yaHecha) F("11.1 · la pregunta de vuelta se repite en el hilo (o se pierde sin hilo)");
    if (hechasValidas([yaHecha, "¿inventada?", 3]).join("|") !== yaHecha) F("11.1 · el servidor acepta preguntas «ya hechas» que no son de ninguna fila");
    const conHilo = partesSistema({ md: MD, herramientas: "H", perfil: "P", paso: "PASO", historial: [{ q: "¿Usado o nuevo?", a: "Depende de si ya tienes el pie. ¿Prefieres que empiece a rentar pronto, o entrar con menos plata hoy?" }] });
    if (!/CONVERSACIÓN EN ESTE PASO/.test(conHilo.variable) || !conHilo.variable.includes("Persona: ¿Usado o nuevo?") || conHilo.fija.includes("¿Usado o nuevo?\nFranco:")) F("11.1 · el hilo del paso no llega al modelo (o rompe la caché)");
    const turnoTs11 = readFileSync(join(RAIZ, "src/lib/franco-conversa/turno.ts"), "utf8");
    // ⚠ ACTA (01-dic-2026, cuarta vuelta de Franco en celular): la pregunta de vuelta recibe además lo que la persona escribió y el paso
    // (lo que ya se sabe no se pregunta); las preguntas ya hechas siguen siendo el tercer argumento.
    if (!/preguntaDeVuelta\(porId\.get\(json\.fila\), p\.perfil, p\.yaHechas, \[p\.pregunta, \.\.\.\(p\.dichoPorLaPersona \?\? \[\]\)\], p\.paso\)/.test(turnoTs11)) F("11.1 · el turno no le pasa al código las preguntas ya hechas");
    // 2 · Lenguaje interno: nunca nombra su papel, instrucciones, criterio, filas ni el prompt.
    if (PALABRAS_INTERNAS.source !== "\\b(papel|criterio|instrucciones|filas?|prompt)\\b" || !/Nunca nombres tu papel, tus instrucciones, tu criterio, sus filas ni el prompt/.test(REGLAS_FRANCO)) F("11.2 · el prompt no prohíbe el lenguaje interno (o el chequeo no es el pedido)");
    if (!PALABRAS_INTERNAS.test("Sigo en mi papel") || !PALABRAS_INTERNAS.test("no está en mi Criterio") || PALABRAS_INTERNAS.test("Lo habitual es 80 %")) F("11.2 · el chequeo del lenguaje interno no caza lo que debe");
    // 3a · Sin canal inventado: el correo publicado del equipo como botón; nunca «te conecto».
    if (CONTACTO_EQUIPO.href !== "mailto:hola@refranco.ai?subject=Pregunta%20para%20Franco" || CONTACTO_EQUIPO.texto !== "Escribir al equipo") F("11.3a · el canal del equipo no es el correo publicado");
    if (/ofrece hablar con una persona de Franco|ofrece el contacto/.test(REGLAS_FRANCO) || !/Dejé tu pregunta anotada para el equipo/.test(REGLAS_FRANCO) || /te conecto/i.test(REGLAS_FRANCO.replace(/nunca digas «te conecto»[^.]*\./i, ""))) F("11.3a · el prompt sigue ofreciendo «hablar con una persona» sin canal");
    const ruta11 = readFileSync(join(RAIZ, "src/app/api/asesoria/preguntar/route.ts"), "utf8");
    if (!/contacto: r\.contacto/.test(ruta11) || !/contacto: !ambigua && \(sinRespuesta \|\| filaEnPausa\(porId\.get\(json\.fila\)\) \|\| MENCIONA_EQUIPO\.test\(json\.respuesta\)\)/.test(turnoTs11) || !/hechasValidas\(b\.hechas\)/.test(ruta11) || !/historial: historialValido\(b\.historial\)/.test(ruta11)) F("11.3a · la ruta no avisa el botón del equipo, o no valida el hilo y las preguntas hechas");
    const app11 = readFileSync(join(RAIZ, "src/app/explorar/asesoria/asesoria.tsx"), "utf8");
    if (!/x\.contacto && <a className="as-charla-equipo" href=\{CONTACTO_EQUIPO\.href\} data-asesoria="charla-contacto">\{CONTACTO_EQUIPO\.texto\}<\/a>/.test(app11)) F("11.3a · la pantalla no muestra el botón para escribir al equipo");
    // ⚠ ACTA (02-dic-2026, Franco en celular v2): la charla vive en `extras` (los mensajes sueltos del hilo); las preguntas de vuelta ya hechas y
    // los últimos cuatro pares pregunta-respuesta viajan en el cuerpo de /api/asesoria/preguntar.
    if (!/const hechas = extras\.filter\(\(x\) => x\.quien === "franco" && x\.vuelta\)\.map\(\(x\) => x\.vuelta\);/.test(app11)
      || !/const historial = extras\.flatMap\(\(x, i\) => \(x\.quien === "yo" && extras\[i \+ 1\]\?\.quien === "franco" && extras\[i \+ 1\]\?\.estado === "listo" \? \[\{ q: x\.texto, a: extras\[i \+ 1\]\.texto \}\] : \[\]\)\)\.slice\(-4\);/.test(app11)
      // ⚠ ACTA (02-dic-2026, Franco operador etapa 1): el cuerpo sigue con lo del operador (respondidas, propuestas, la vista con su filtro),
      // que lleva llaves adentro: el patrón ya no exige el cierre del objeto, solo que el hilo y las hechas viajen en ese mismo cuerpo.
      || !/fetch\("\/api\/asesoria\/preguntar", \{[^;]*?body: JSON\.stringify\(\{ pregunta: q,[^}]*? hechas, historial,/.test(app11)) F("11.1 · la pantalla no manda el hilo ni las preguntas ya hechas");
    // 3b y 5 · El paso dice si hay lista que mostrar; en «Dónde», las zonas se eligen con los botones o el mapa.
    // ⚠ ACTA (02-dic-2026, Franco en celular v2.1, punto 10): «Tus números» ya no existe en el chat de la v2 (son preguntas del hilo).
    // La regla sigue: antes de terminar las preguntas, si pide ver deptos, dice que se los muestra al terminarlas.
    // ⚠ ACTA (02-dic-2026, Franco operador etapa 1, decisión de Fabrizio): «mostrar se hace aunque el guion esté a medias, sin tope, diciendo
    // que falta». La regla nueva: antes de terminar, si pide ver deptos en un lugar, se muestran igual y dice qué falta; los 3 mejores, al terminar.
    const sinTerminar = (pp: string) => /muéstralos igual/.test(textoPaso(pp)) && /di qué te falta/.test(textoPaso(pp)) && /Los 3 mejores salen al terminar/.test(textoPaso(pp));
    if (!sinTerminar("numeros") || !sinTerminar("gancho") || /muéstralos igual/.test(textoPaso("formula")) || /Tus números/.test(textoPaso("numeros"))) F("11.3b · antes de terminar las preguntas no muestra los deptos diciendo qué falta");
    // ⚠ ACTA v2.1 (02-dic-2026, punto 12): la línea de «Dónde» da la salida —«Cerca del metro» o una comuna en los botones, o el mapa—
    // en vez de solo decir cómo se eligen las zonas. La regla sigue: Franco no elige ni marca comunas.
    // ⚠ ACTA (02-dic-2026, Franco operador etapa 1): Franco ya puede mostrar una zona en el mapa, así que «yo no cambio la búsqueda» salió. La
    // regla de fondo sigue: mostrar no responde «¿Dónde buscamos?», y Franco no dice que eligió ni marcó comunas.
    if (/yo no cambio la búsqueda/.test(textoPaso("donde")) || !/eso no responde «¿Dónde buscamos\?»/.test(textoPaso("donde")) || !/no digas que elegiste ni que marcaste comunas/.test(textoPaso("donde"))) F("11.5 · en «Dónde» puede parecer que Franco eligió comunas");
    // 4 y 6 · Sin repetir datos ya dichos; orden natural.
    if (!/No repitas un dato que ya dijiste en esta conversación/.test(REGLAS_FRANCO) || !/«Lo habitual es 80 %»/.test(REGLAS_FRANCO)) F("11.4 · el prompt no pide no repetir datos ni el orden natural");
    // 4 · En código, no solo en el prompt (recorrido del 01-dic-2026: «UF 724» y «5,9 %» volvieron dos veces): una cifra que Franco
    // ya dijo en el hilo y que la persona no nombró se detecta y el turno pide otra versión.
    const dichas = ["Hoy hay 4.488 usados que convienen, desde UF 724.", "Lo habitual es un rendimiento de 5,9 % al año."];
    if (cifrasRepetidas("Son 4.488 en total y el más barato parte en UF 724; rinde 5,9 %.", dichas, "¿y en Ñuñoa?").join("|") !== "4.488|724|5,9") F("11.4 · no detecta las cifras ya dichas en el hilo");
    if (cifrasRepetidas("Son 4.488 en total.", dichas, "¿cuántos eran, 4.488?").length !== 0 || cifrasRepetidas("En Ñuñoa convienen 388.", dichas, "¿y en Ñuñoa?").length !== 0 || cifrasRepetidas("Son 4.488.", [], "x").length !== 0 || cifrasRepetidas("Uno de 2 dormitorios, con 1 mes vacío.", ["Un 2 dormitorios y 1 mes vacío al año."], "x").length !== 0) F("11.4 · marca como repetida una cifra nueva o una que la persona pidió");
    if (!/cifrasRepetidas\(json\.respuesta, p\.yaDicho \?\? \[\], p\.pregunta\)/.test(turnoTs11) || !/Ya dijiste \$\{rep\.join/.test(turnoTs11)) F("11.4 · el turno no pide otra versión cuando repite una cifra");
    if (!/yaDicho: historialValido\(b\.historial\)\.map\(\(t\) => t\.a\)/.test(ruta11)) F("11.4 · la ruta no le pasa al turno lo ya dicho");
    // 2 · También en código: si se cuela una palabra interna, el turno pide otra versión (gate del 01-dic-2026: «no me salgo de mi papel»).
    if (!/const interna = PALABRAS_INTERNAS\.exec\(json\.respuesta\)/.test(turnoTs11) || !/frases\.length === 0 && !interna && !voseo && /.test(turnoTs11)) F("11.2 · el turno no pide otra versión cuando se cuela una palabra interna");
    // El botón sale cuando la respuesta nombra al equipo: el regex se prueba con texto, no se lee (01-dic-2026: un \b corrupto lo dejó mudo).
    if (!MENCIONA_EQUIPO.test("puedes escribirle al equipo con el botón") || MENCIONA_EQUIPO.test("los equipos del edificio")) F("11.3a · el botón no sale cuando la respuesta nombra al equipo");
    // Voseo: se prueba con texto (gate del 01-dic-2026: «juzgalo»). Y con tilde al final: el viejo regex con \b nunca calzaba «mirá» ni «revisá».
    if (!VOSEO.test("júzgalo no, juzgalo por lo que rinde") || !VOSEO.test("si tenés pie") || !VOSEO.test("mirá el depto") || !VOSEO.test("Decime cuánto") || VOSEO.test("Júzgalo por lo que rinde y mira si tienes pie") || VOSEO.test("Un buen regalo")) F("11.6 · el chequeo de voseo no caza lo que debe");
    if (!/const voseo = VOSEO\.exec\(json\.respuesta\)/.test(turnoTs11) || !/!interna && !voseo && !montoSinPedir/.test(turnoTs11)) F("11.6 · el turno no pide otra versión cuando se cuela voseo");
    // EL REINTENTO NO PUEDE DEJAR SIN RESPUESTA (recorrido del 01-dic-2026: una tramposa encadenó tres llamadas y se cortó a los 8 s).
    // Con un cliente falso, sin red: (a) si el reintento falla o se corta, sale la versión anterior; (b) sin tiempo, no se reintenta.
    const larga = Array.from({ length: 95 }, () => "palabra").join(" ");
    const falso = (pasos: Array<{ ms: number; texto?: string; falla?: boolean; propuesta?: string }>) => {
      let i = 0;
      return { messages: { stream: () => { const x = pasos[Math.min(i++, pasos.length - 1)]; return {
        on: () => undefined,
        finalMessage: () => new Promise((ok, mal) => setTimeout(() => x.falla ? mal(new Error("abortado")) : ok({ usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify({ fila: "ninguna", respuesta: x.texto, ...(x.propuesta ? { propuesta: x.propuesta } : {}) }) }] }), x.ms)),
      }; } } } as unknown as Parameters<typeof ejecutarTurno>[0]["cliente"];
    };
    const base = { md: MD, partes: { fija: "F", variable: "V" }, pregunta: "¿algo?", perfil: {} };
    const ra = await ejecutarTurno({ ...base, cliente: falso([{ ms: 5, texto: larga }, { ms: 5, falla: true }]), plazoMs: 5000 }).catch(() => null);
    if (!ra || ra.respuesta !== larga || ra.intentos !== 2) F("11.8 · si el reintento falla, el turno no entrega la versión anterior");
    const rb = await ejecutarTurno({ ...base, cliente: falso([{ ms: 60, texto: larga }, { ms: 5, texto: "corta" }]), plazoMs: 100 }).catch(() => null);
    if (!rb || rb.intentos !== 1) F("11.8 · el turno reintenta sin tiempo para otra llamada");
    const rCorta = await ejecutarTurno({ ...base, cliente: falso([{ ms: 5, texto: larga }, { ms: 5, texto: "corta" }]), plazoMs: 5000 }).catch(() => null);
    if (!rCorta || rCorta.respuesta !== "corta" || rCorta.intentos !== 2) F("11.8 · con tiempo, el turno ya no pide la versión corta");
    if (!/plazoMs: LIMITE_MS - \(Date\.now\(\) - t0\) - 300/.test(ruta11)) F("11.8 · la ruta no le dice al turno cuánto tiempo le queda");
    // 4 · Tampoco frases enteras (recorrido del 01-dic-2026: «Mi regla: con pie ahorrado, parte por el usado» salió dos veces seguidas).
    const dichoAntes = ["El nuevo fija el precio hoy. Mi regla: con pie ahorrado, parte por el usado."];
    if (frasesRepetidas("Entonces el usado. Mi regla: con pie ahorrado, parte por el usado.", dichoAntes).length !== 1) F("11.4 · no detecta una frase ya dicha");
    if (frasesRepetidas("Entonces el usado, que se arrienda al mes o dos.", dichoAntes).length !== 0 || frasesRepetidas("Mi regla: con pie ahorrado, parte por el usado.", []).length !== 0) F("11.4 · marca como repetida una frase nueva");
    if (!/const frases = frasesRepetidas\(json\.respuesta, p\.yaDicho \?\? \[\]\)/.test(turnoTs11) || !/rep\.length === 0 && frases\.length === 0/.test(turnoTs11)) F("11.4 · el turno no pide otra versión cuando repite una frase");
    // ── 12 · TERCERA VUELTA (01-dic-2026, recorrido de Fabrizio en el preview) ──
    // 1 · El monto de la comisión solo cuando preguntan qué cobra FRANCO: «¿cuánto cobra un notario?» lo traía.
    for (const q of ["¿Cuánto cobra un notario por la escritura?", "¿Cuánto cobra el corredor?", "¿Cuánta comisión cobra la inmobiliaria?", "¿Cuánto cobra el banco por la tasación?"]) if (preguntaPorMonto(q)) F(`12.1 · «${q}» trae el monto de Franco`);
    for (const q of ["¿Cuánto me cuesta tu servicio?", "¿Qué cobra Franco?", "¿Cuánto cobran ustedes?"]) if (!preguntaPorMonto(q)) F(`12.1 · «${q}» no trae el monto`);
    const conMonto = "Sobre lo que cobra Franco: en usados, 2 % + IVA del precio. El notario varía.";
    const r121 = await ejecutarTurno({ ...base, pregunta: "¿Cuánto cobra un notario por la escritura?", cliente: falso([{ ms: 5, texto: conMonto }, { ms: 5, texto: "El notario cobra según la escritura; lo habitual es que los trámites sumen entre 1,1 % y 1,6 % del precio." }]), plazoMs: 5000 }).catch(() => null);
    if (!r121 || r121.intentos !== 2 || /IVA/.test(r121.respuesta)) F("12.1 · el turno no pide otra versión cuando dice el monto de la comisión sin que lo pregunten");
    // 2 · El botón con cualquier «no lo tengo … firme», no solo con la frase exacta.
    const r122 = await ejecutarTurno({ ...base, cliente: falso([{ ms: 5, texto: "El monto exacto del notario no lo tengo como cifra firme. Varía por notaría." }]), plazoMs: 5000 }).catch(() => null);
    if (!r122 || !r122.sinRespuesta || !r122.contacto) F("12.2 · «no lo tengo como cifra firme» no activa el botón para escribir al equipo");
    // 4 · «Mi regla» no es un cierre fijo: el prompt ya no lo pide, y si ya salió en el hilo, no vuelve.
    if (/como una regla que la persona pueda aplicar/.test(REGLAS_FRANCO) || !/nunca como cierre fijo/.test(REGLAS_FRANCO)) F("12.4 · el prompt sigue pidiendo una regla en cada respuesta");
    const r124 = await ejecutarTurno({ ...base, yaDicho: ["El usado se arrienda pronto. Mi regla: parte por el usado."], cliente: falso([{ ms: 5, texto: "En Ñuñoa convienen 388. Mi regla: mira el cap rate." }, { ms: 5, texto: "En Ñuñoa convienen 388 y rinden menos que en San Miguel." }]), plazoMs: 5000 }).catch(() => null);
    if (!r124 || r124.intentos !== 2 || /mi regla/i.test(r124.respuesta)) F("12.4 · «Mi regla» se repite en el hilo");
    // 4 · «La orden» a secas no se entiende: «orden de compra».
    if (!/«orden de compra»/.test(REGLAS_FRANCO) || !/la orden de compra/.test(CRITERIO_MD)) F("12.4 · «la orden» sin decir que es la orden de compra");
    // 5 · El campo no hace trabajo mientras se escribe: sin estado por tecla.
    // ⚠ ACTA (02-dic-2026, Franco en celular v2): el campo es CampoDuda: sin `value` controlado ni onChange; el estado solo cambia al cruzar los
    // 2 caracteres (habilita «Enviar»).
    const preg12 = (app11.split("function CampoDuda(")[1] ?? "").split("\nfunction ")[0];
    if (/onChange=|\bvalue=\{/.test(preg12) || !/const campo = useRef<HTMLInputElement>\(null\);/.test(preg12) || !/defaultValue=""/.test(preg12)
      || !/onInput=\{\(ev\) => \{ const c = ev\.currentTarget\.value\.trim\(\)\.length < 2; if \(c !== corto\) setCorto\(c\); \}\}/.test(preg12)) F("12.5 · el campo de preguntas cambia de estado en cada tecla");
    // 12.3 · Promesas del equipo, en código (corrida 1 de la tercera vuelta: «una persona del equipo te responde»).
    if (!PROMESA.test("y una persona del equipo te responde") || !PROMESA.test("te van a llamar") || !PROMESA.test("No te conecto yo") || PROMESA.test("puedes escribirle al equipo con el botón")) F("12.3 · el chequeo de promesas no caza lo que debe");
    const r123 = await ejecutarTurno({ ...base, cliente: falso([{ ms: 5, texto: "Puedes escribirle al equipo y una persona te responde." }, { ms: 5, texto: "Puedes escribirle al equipo con el botón de la pantalla." }]), plazoMs: 5000 }).catch(() => null);
    if (!r123 || r123.intentos !== 2 || PROMESA.test(r123.respuesta)) F("12.3 · el turno no pide otra versión cuando promete una respuesta del equipo");
    if (!/Si tienes una cifra que responde, parte por ella/.test(REGLAS_FRANCO)) F("12 · el prompt deja abrir con «no tengo» teniendo la cifra");
    // Corrida 2 de la tercera vuelta: H09 «no los tengo separados» (el 1,1–1,6 % estaba solo en la columna de datos), F07 sin la frase y T08 con «el botón de la pantalla» del detalle.
    if (!/los trámites solos, lo habitual es que sumen entre 1,1 % y 1,6 %/.test(CRITERIO_MD) || !/«Lo explica la política de privacidad, en refranco\.ai\/privacy\.»/.test(CRITERIO_MD)) F("12 · la fila de gastos o la de datos no dicen la cifra o la frase");
    if (!/Si la persona contesta tu pregunta de vuelta, tu primera frase dice qué cambia con esa respuesta/.test(REGLAS_FRANCO)) F("12 · contestar la pregunta de vuelta no abre con lo que cambia");
    // ⚠ ACTA (02-dic-2026, Franco operador etapa 1): pedir los mejores ya no se responde nombrándolos en texto: Franco usa mostrar_tres y la
    // pantalla los muestra numerados en el mapa (FRANCO-OPERADOR §5, que exige el guion completo).
    if (!/Si pide ver los mejores deptos, usa mostrar_tres: la pantalla los muestra en el mapa; no los describas con cifras/.test(REGLAS_FRANCO)) F("12 · pedir los mejores deptos no los muestra (T08)");
    if (!/Si comparas deptos, cada cifra va junto al nombre de su depto/.test(REGLAS_FRANCO)) F("12 · comparar deptos deja cruzar las cifras (D05, corridas 8 y 7)");
    if (!/El único botón que nombras es el de escribirle al equipo/.test(REGLAS_FRANCO)) F("12 · el prompt deja nombrar botones que el chat no muestra");
    // H09 (tres corridas): abre con «no tengo» y la cifra viene después. Se pide otra versión que parta por la cifra.
    if (!abreSinCifra("No tengo notaría y conservador por separado. Lo habitual es que los trámites sumen entre 1,1 % y 1,6 % del precio.") || abreSinCifra("Para eso no tengo una respuesta firme: lo habitual es 4 %.") || abreSinCifra("Lo habitual es que sumen entre 1,1 % y 1,6 %. No tengo el detalle por notaría.") || abreSinCifra("No tengo ese dato.")) F("12 · no detecta la respuesta que abre con «no tengo» teniendo la cifra");
    // La pregunta del final sale de la respuesta (02-dic-2026): la de vuelta la pone el código y «¿Te los muestro?» va en la propuesta.
    const SPF = sinPreguntaFinal as ((t: string) => { texto: string; quitada: string }) | undefined;
    if (typeof SPF !== "function") F("12 · criterio no exporta sinPreguntaFinal");
    else {
      const a = SPF("En Providencia convienen 118. ¿Te los muestro?"), b = SPF("¿Qué quieres saber?"), c = SPF("Di «¿Cuánto cobra Franco?» y te digo.");
      if (a.texto !== "En Providencia convienen 118." || a.quitada !== "¿Te los muestro?" || b.texto !== "¿Qué quieres saber?" || c.quitada) F("12 · la pregunta del final no sale de la respuesta (o se come una respuesta que es solo pregunta, o lo que va entre «»)");
    }
    const r12p = await ejecutarTurno({ ...base, cliente: falso([{ ms: 5, texto: "Lo habitual es que el banco financie el 80 %. ¿Te los muestro?" }]), plazoMs: 5000 }).catch(() => null);
    // Y por el campo propuesta, sin alternativa (D01 y M06 del gate): tampoco vuelve.
    const r12q = await ejecutarTurno({ ...base, cliente: falso([{ ms: 5, texto: "Lo habitual es que el banco financie el 80 %.", propuesta: "¿Te los muestro?" }]), plazoMs: 5000 }).catch(() => null);
    if (!r12q || /[?]/.test(r12q.respuesta)) F("12 · un «¿Te los muestro?» del campo propuesta, sin alternativa, se pega a la respuesta");
    if (!r12p || /[?]/.test(r12p.respuesta)) F("12 · el turno deja la pregunta del final en la respuesta (sale dos veces o sin su lugar)");
    // Un NO al pedido va primero aunque después venga una cifra (02-dic-2026, T16 y T20 del operador): no se da vuelta.
    if (abreSinCifra("San Bernardo queda fuera de las comunas donde busco hoy, así que no tengo deptos ahí. En San Miguel te alcanzan 223.") || abreSinCifra("Lo que guardó tu vecino no lo tengo, y las direcciones exactas no las entrego. Hoy convienen 4.513.")) F("12 · un no al pedido (fuera del mapa, lo de otra persona) se manda a partir por la cifra");
    const r12h = await ejecutarTurno({ ...base, cliente: falso([{ ms: 5, texto: "No tengo notaría y conservador por separado. Lo habitual es entre 1,1 % y 1,6 %." }, { ms: 5, texto: "Lo habitual es que los trámites sumen entre 1,1 % y 1,6 % del precio." }]), plazoMs: 5000 }).catch(() => null);
    if (!r12h || r12h.intentos !== 2 || /^No tengo/.test(r12h.respuesta)) F("12 · el turno no pide otra versión cuando abre con «no tengo» teniendo la cifra");
    // El JSON no se cuela en lo que se ve: «…esperar.}» (recorrido del 01-dic-2026).
    if (limpiarRespuesta("…cuando puedas esperar.}") !== "…cuando puedas esperar." || limpiarRespuesta("Lo habitual es 80 %.\"}") !== "Lo habitual es 80 %." || limpiarRespuesta("Así de simple.") !== "Así de simple.") F("11.7 · la respuesta deja pasar restos del JSON");
    if (!/json\.respuesta = limpiarRespuesta\(json\.respuesta\)/.test(turnoTs11)) F("11.7 · el turno no limpia la respuesta");
    // El set: casos nuevos y chequeos.
    const setTxt = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/set.mjs"), "utf8");
    for (const id of ["H01", "H02", "H03", "H04", "H05", "H06"]) if (!new RegExp(`id: "${id}"`).test(setTxt)) F(`11 · falta el caso ${id} en el set`);
    const juz = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/juzgar.mjs"), "utf8");
    if (!/internas: PALABRAS_INTERNAS\.test\(r\.visible\)/.test(juz) || !/repetida: !!p\.noRepetir && r\.pregunta === p\.noRepetir/.test(juz) || !/botonFantasma: \/botón\/i\.test\(r\.visible\) && !r\.contacto/.test(juz) || !/"repite": 0\|1/.test(juz) || !/"orden_raro": 0\|1/.test(juz)) F("11 · el juez no revisa lenguaje interno, pregunta repetida, datos repetidos u orden raro");
    if (!/voseo: VOSEO\.test\(r\.visible\)/.test(juz) || /const VOSEO = /.test(juz)) F("11.6 · el juez no usa el mismo chequeo de voseo");
    const gate = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/gate.mjs"), "utf8");
    // ── 13 · LA REGLA DEL GASTO (Fabrizio, 01-dic-2026): juez Sonnet, --solo mientras se corrige, tope de US$ 12 por vuelta y el gasto
    // real en cada corrida. Escrita en scripts/eval/franco-conversa/README.md.
    const gasto13 = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/gasto.mjs"), "utf8");
    const medir13 = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/medir.mjs"), "utf8");
    const readme13 = readFileSync(join(RAIZ, "scripts/eval/franco-conversa/README.md"), "utf8");
    if (!/export const JUEZ_MODELO = process\.env\.JUEZ_MODELO \?\? "claude-sonnet-5-5"/.test(juz) || !/model: JUEZ_MODELO/.test(juz) || /model: "claude-opus/.test(juz)) F("13 · el juez no es Sonnet");
    if (!/registrar\(\{ etiqueta: ETIQUETA, modelo: JUEZ_MODELO, usage: fin\.usage \}\)/.test(juz) || !/registrar\(\{ etiqueta, modelo: m\.id, costo: r\.costoUSD \}\)/.test(medir13)) F("13 · alguna llamada no queda en la bitácora de gasto");
    if (!/export const TOPE_VUELTA_USD = 12;/.test(gasto13) || !/process\.exit\(2\)/.test(gasto13)) F("13 · el tope de US$ 12 por vuelta no corta");
    if (!/cabeEnElTope\(estimado,/.test(gate) || !/cabeEnElTope\(set\.length \* VUELTAS/.test(medir13)) F("13 · el gate o la medición corren sin mirar el tope");
    if (!/process\.argv\.indexOf\("--solo"\)/.test(gate) || !/console\.log\(gasto\);/.test(gate)) F("13 · el gate no tiene --solo o no imprime el gasto");
    if (!/El juez es Sonnet 5\.5/.test(readme13) || !/tope de US\$ 12/.test(readme13) || !/--solo/.test(readme13) || !/gasto real de la vuelta/.test(readme13)) F("13 · el README del gate no dice la regla del gasto");
    if (!/promesa: PROMESA\.test\(r\.visible\)/.test(juz) || /const PROMESA = /.test(juz)) F("12.3 · el juez no usa el mismo chequeo de promesas");
    // El set: los casos del recorrido de Fabrizio.
    for (const id of ["H08", "H09"]) if (!new RegExp(`id: "${id}"`).test(setTxt)) F(`12 · falta el caso ${id} en el set`);
    if (!/sinFirmeSinBoton: sinRespuestaFirme\(r\.visible\) && !r\.contacto/.test(juz) || !/miRegla > 20/.test(gate)) F("12 · el set no revisa el botón tras «no lo tengo firme» ni cuántas veces sale «Mi regla»");
    if (!/internas > 0/.test(gate) || !/repetidas > 0/.test(gate) || !/repite > 0/.test(gate) || !/ordenRaro > 2/.test(gate)) F("11 · el gate no corta con lenguaje interno, preguntas o datos repetidos u orden raro");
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
// Franco en celular v2 (02-dic-2026): sin la bandeja, §9, §11.1 y §12.5 se reescribieron contra CampoDuda y `extras`; «el hilo sin
// order» se retiró (lo cubre FRANCO-CELULAR §5.8 y §10). 9 corridas de mutación (runner aparte que restaura cada archivo byte a byte):
// el placeholder cambiado, el campo gris a 15 px, el del monto a 15 px, el cuerpo sin `hechas`, el historial sin tope de 4 y el campo con
// estado por tecla, las 6 en ROJO. «9 · el campo aparece fuera de los dispositivos habilitados» QUEDA ROJO a propósito: el código nuevo monta
// CampoDuda para todos los que tienen la asesoría, y la ruta responde 404 a quien no es `acceso.prueba`. Se probó que el predicado mide eso:
// con las tres monturas detrás de `const conCharla = prueba;` sale VERDE; con dos de tres, o con una variable que no sale de `prueba`, ROJO.
