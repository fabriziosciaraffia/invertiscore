// ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO · §22 LA PASADA DE CLAUDE SOBRE a1815666 (09-dic-2026, a tamaño teléfono: seis arreglos y el agregado). Corre dentro de
// franco-depto-catch-test.ts (el QUICK). Puro y estático: no escribe en la base ni llama al modelo. Cada bloque se verificó en rojo mutando
// la línea que vigila (el reporte de la rama dice cuál).
//  1 · ir al mapa y pedir parecidos van por código (sin el modelo), los parecidos no se repiten y, sin más, el mapa; lo que el modelo
//      escribe con «mapa» lleva su botón, y nunca dice que no tiene deptos a la vista.
//  2 · el mapa eligiendo abre centrado en el depto, con su pin «Tu depto» y el filtro de sus dormitorios (un chip lo quita), sin tocar la
//      dirección ni los filtros guardados.
//  3 · «Volver al de X» fijo en la cabecera de la hoja, abierta o plegada; ya no es un botón del hilo.
//  4 · mientras elige, lo que se escribe lo contesta el depto de origen (nunca el guion del perfil); plegada, «Elige uno para compararlo…».
//  5 · el nombre del depto: la calle o el metro, no la comuna; «tu depto» si coincide.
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
import { conBotonDelMapa, decidirEnDepto, hrefMapaDe, temaDepto, vueltaDe, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { estadoValido } from "../../../src/lib/franco-conversa/base/conversar";
import { CMP_COPY, TU_DEPTO, leerComparar, nombreDelDepto, nombreFrenteA, pideMapa, pideVerParecidos } from "../../../src/lib/franco-conversa/depto/comparar";
import { INFORME_DE_AVISO } from "../../../src/lib/guia/copy";
import { VER_TODO } from "../../../src/components/invierte-v2/LoQueVeFrancoDepto";
import { TARJETA_COPY } from "../../../src/lib/explorar/mapa-todos";
import { respuestaTarjeta, SIN_DEPTO } from "../../../src/lib/franco-conversa/depto/responder";
import { REGLAS_DUDA_DEPTO } from "../../../src/lib/franco-conversa/depto/prompt-duda-depto";
import { notaVer } from "../../../src/lib/franco-conversa/base/puertas";
import { SITUACION_COPY } from "../../../src/lib/franco-conversa/depto/situacion";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

/** El texto de una decisión del depto (su primera parte). */
const txt = (d: { partes: ReadonlyArray<unknown> }): string => (((d.partes[0] as { d?: { texto?: string } } | undefined)?.d)?.texto ?? "");
const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/** Las formas de pedir que la matriz fija (docs/franco-operador/rediseno-depto-situaciones.md › «Ir al mapa y pedir parecidos»). */
export const PIDE_MAPA = ["Quiero elegir otro en el mapa", "llévame al mapa", "Busco otro en el mapa", "¿Puedo ver otros en el mapa?", "Volver al mapa", "elegir otro depto en el mapa", "Muéstrame el mapa"];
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
  const botones = (ids: string[]): CtxDepto["otro"] => ({ tipo: "botones", texto: CMP_COPY.parecidos, otro: false, opciones: ids.map((id, i) => ({ clave: `aviso:${id}`, texto: `Parecido ${i + 1}` })) });

  // ── 1 · IR AL MAPA Y PEDIR PARECIDOS, POR CÓDIGO ──
  {
    for (const t of PIDE_MAPA) {
      if (!pideMapa(t) || temaDepto(t) !== "mapa") { F(`22 · 1 · «${t}» no se reconoce como ir al mapa`); continue; }
      const r = decidirEnDepto(nuevo(), { tipo: "dice", texto: t }, ctxBase);
      const mapa = r.enlaces.find((x) => x.tipo === "mapa");
      if (r.duda || !mapa || mapa.texto !== CMP_COPY.elegirMapa || !mapa.href.startsWith("/explorar?comparar=")) F(`22 · 1 · «${t}» no responde «Elegir otro en el mapa» por código (duda: ${!!r.duda})`);
      if (o.mostrar) console.log(`     «${t}» → «${txt(r.decision)}» + [${r.enlaces.map((x) => x.texto).join(", ")}]`);
    }
    for (const t of PIDE_PARECIDOS) {
      if (!pideVerParecidos(t) || temaDepto(t) !== "comparar") { F(`22 · 1 · «${t}» no se reconoce como pedir parecidos`); continue; }
      const r = decidirEnDepto(nuevo(), { tipo: "dice", texto: t }, { ...ctxBase, otro: botones([P1, P2, P3]) });
      if (r.duda || txt(r.decision) !== CMP_COPY.parecidos || (r.decision.opciones ?? []).length !== 3) F(`22 · 1 · «${t}» no muestra el carrusel de parecidos por código`);
      if (o.mostrar) console.log(`     «${t}» → «${txt(r.decision)}» + ${(r.decision.opciones ?? []).length} tarjetas + [${r.enlaces.map((x) => x.texto).join(", ")}]`);
    }
    for (const t of NO_ES) if (pideMapa(t) || pideVerParecidos(t)) F(`22 · 1 · «${t}» se confunde con ir al mapa o pedir parecidos`);
    // Los parecidos que mostró quedan anotados (y el estado los valida); sin más, «Ya te mostré…» con el mapa.
    const r1 = decidirEnDepto(nuevo(), { tipo: "dice", texto: "Muéstrame otros parecidos" }, { ...ctxBase, otro: botones([P1, P2, P3]) });
    const vistos = r1.estado.parecidosVistos;
    if (vistos?.clave !== d0.clave || vistos.ids.join() !== [P1, P2, P3].map((x) => `aviso:${x}`).join()) F(`22 · 1 · los parecidos mostrados no quedan anotados: ${JSON.stringify(vistos)}`);
    const v = estadoValido(JSON.parse(JSON.stringify(r1.estado)), true);
    if (v?.parecidosVistos?.ids.length !== 3) F("22 · 1 · el estado pierde los parecidos vistos al validarse");
    const r2 = decidirEnDepto(r1.estado, { tipo: "dice", texto: "Muéstrame otros parecidos" }, { ...ctxBase, otro: { tipo: "ninguno" } });
    if (txt(r2.decision) !== CMP_COPY.sinMasParecidos || !r2.enlaces.some((x) => x.tipo === "mapa")) F(`22 · 1 · sin más parecidos no dice «${CMP_COPY.sinMasParecidos}» con el mapa: «${txt(r2.decision)}»`);
    if (o.mostrar) console.log(`     (sin más) «Muéstrame otros parecidos» → «${txt(r2.decision)}» + [${r2.enlaces.map((x) => x.texto).join(", ")}]`);
    // La ruta excluye los ya vistos.
    const ruta = sinComentarios(leer("src/app/api/asesoria/conversar/route.ts"));
    if (!/const vistos = estado\.parecidosVistos\?\.clave === depto\.clave \? estado\.parecidosVistos\.ids\.map/.test(ruta) || !/\{ topeUF: estado\.tope\?\.uf \?\? null, excluir, metroDe \}/.test(ruta)) F("22 · 1 · la ruta no excluye los parecidos ya mostrados");
    // Lo que escribe el modelo: con «mapa», el botón; «no tengo otros deptos a la vista» se cambia por el mapa.
    const n1 = conBotonDelMapa("No tengo otros deptos a la vista ahora.", d0, []);
    if (/a la vista/.test(n1.texto) || !n1.enlaces.some((x) => x.tipo === "mapa")) F("22 · 1 · el modelo puede decir que no tiene deptos a la vista");
    if (!conBotonDelMapa("Puedes buscar otro en el mapa.", d0, []).enlaces.some((x) => x.tipo === "mapa")) F("22 · 1 · el modelo nombra el mapa sin su botón");
    if (conBotonDelMapa("El arriendo te cubre el dividendo.", d0, []).enlaces.length !== 0) F("22 · 1 · un texto sin mapa recibe el botón");
    if (!/const cb = conBotonDelMapa\(res\.respuesta \|\| sinRespuestaDuda\(depto, r\.estado\), depto, r\.enlaces\);/.test(ruta)) F("22 · 1 · la ruta no pasa la respuesta del modelo por conBotonDelMapa");
  }

  // ── 2 · EL MAPA ELIGIENDO: CENTRADO, «TU DEPTO» Y LOS DORMITORIOS ──
  {
    const href = hrefMapaDe({ ...d0, dormitorios: 2 });
    const q = new URLSearchParams(href.split("?")[1]);
    const c = leerComparar(q.get("comparar"), q.get("de"), q.get("conv"), q.get("t"), Date.now(), q.get("dorm"));
    if (q.get("dorm") !== "2" || c?.dorm !== 2 || c?.aviso !== AVISO) F(`22 · 2 · «Elegir otro en el mapa» no lleva los dormitorios ni el aviso: ${href}`);
    const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
    const ef = cli.slice(cli.indexOf("const [dormEleg, setDormEleg]"), cli.indexOf("const quitarDormEleg"));
    if (!/setFiltros\(\(f\) => validarPortal\(\{ \.\.\.f, tipologias: \[tipo\] \}\)\); setDormEleg\(tipo\);/.test(ef) || /ponerEnUrl|aplicar\(|guardarPerfil|perfil-busqueda/.test(ef)) F("22 · 2 · el filtro de dormitorios no se pone, o toca la dirección o los filtros guardados");
    if (!/data-explorar="filtro-dorm"[^]*?onClick=\{quitarDormEleg\}/.test(cli)) F("22 · 2 · el filtro de dormitorios no se ve como chip que se quita");
    if (!/const id = compartido\?\.avisoId \?\? abrir \?\? comparar\?\.aviso \?\? null;/.test(cli)) F("22 · 2 · el mapa eligiendo no se centra en el depto");
    // Medido en el navegador (09-dic-2026): sin enlace compartido ni pin abierto el foco nacía «usado» y nunca se centraba; y el depto de
    // origen puede ser un Ajustar o un No conviene que no está entre los visibles.
    if (!/setComparar\(c\);\s*(?:\/\/[^\n]*\n\s*)?if \(c\?\.aviso\) setFocoUsado\(false\);/.test(cli)) F("22 · 2 · mientras elige, el foco nace usado y el mapa no se centra");
    if (!/porId\.get\(id\) \?\? \(comparar\?\.aviso === id \? \[\.\.\.universo, \.\.\.\(universoNo \?\? \[\]\)\]\.find\(\(x\) => x\.avisoId === id\)/.test(cli)) F("22 · 2 · el depto de origen fuera de lo visible no centra el mapa");
    if (!/propio=\{comparar\?\.aviso \? \{ id: comparar\.aviso, texto: CMP_COPY\.pinPropio \} : null\}/.test(cli) || CMP_COPY.pinPropio !== "Tu depto") F("22 · 2 · el pin del depto no se marca «Tu depto»");
    const mapa = sinComentarios(leer("src/app/explorar/mapa-explorar.tsx"));
    if (!/const pr = propioRef\.current;[^]*?ctx\.fillText\(pr\.texto, dp\.x/.test(mapa)) F("22 · 2 · el mapa no dibuja el rótulo del pin propio");
  }

  // ── 3 · LA VUELTA FIJA EN LA CABECERA ──
  {
    // conversacion.tsx no se importa en node (trae CSS): se lee.
    const cv0 = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    const fr = cv0.slice(cv0.indexOf("export function conFraseElegir("), cv0.indexOf("export function enEsteLugar("));
    if (!/return \{ \.\.\.x, hilo, opciones: \[\], sugerencias: \[\], enlaces: \[\], campo: null, enDepto: null \};/.test(fr) || /OPC_VOLVER_ELEGIR/.test(fr)) F("22 · 3 · «Volver al de X» sigue como botón del hilo");
    const as = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    if (!/\{elegir \? <VolverElegir nombre=\{elegir\.nombre\} alVolver=\{volverDeElegir\} \/> : <p className="as-quien-n" data-asesoria="encabezado">/.test(as)) F("22 · 3 · la cabecera de la hoja abierta no lleva la vuelta fija");
    if ((as.match(/<CabPlegada alAbrir=\{abrirChat\} volver=\{elegir \? \{ nombre: elegir\.nombre, alVolver: volverDeElegir \} : null\} \/>/g) ?? []).length !== 4) F("22 · 3 · alguna cabecera plegada no lleva la vuelta fija");
    if (!/\{volver \? <VolverElegir nombre=\{volver\.nombre\} alVolver=\{volver\.alVolver\} \/> : <p className="as-quien-n">/.test(as)) F("22 · 3 · CabPlegada no dibuja la vuelta");
  }

  // ── 4 · MIENTRAS ELIGE, CONTESTA EL DEPTO DE ORIGEN ──
  {
    const rc = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    if (!/return !m \? null : m\[1\]\.toLowerCase\(\) === "analisis" \? \{ analisis: m\[2\] \} : \{ aviso: m\[2\] \};/.test(rc)) F("22 · 4 · refDeClave no arma la referencia del depto");
    const cv = sinComentarios(leer("src/app/explorar/asesoria/conversacion.tsx"));
    // (09-dic, acta: el toque en una opción de la hoja también va al depto; un parecido tocado caía al guion del mapa.)
    if (!/const deptoEleg = eligiendo && \(ev\.tipo === "dice" \|\| ev\.tipo === "toca"\) \? refDeClave\(eligiendo\.clave\) : null;\s*const depto = depto0 \?\? deptoEleg;/.test(cv)) F("22 · 4 · mientras elige, lo que se escribe o se toca va al guion del mapa (el que pregunta el líquido)");
    if (!/\.\.\.\(depto \? \{ depto \} : \{\}\)/.test(cv) || !/enDepto: claveDeptoBarra\(cbRef\.current\.depto\)/.test(cv)) F("22 · 4 · el depto de origen no viaja en el pedido, o la hoja deja de estar eligiendo");
    const as = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    if (!/if \(iF < 0 \|\| !tras\) return <p data-asesoria=\{dataAsesoria\} data-eligiendo="1">\{frase\}<\/p>;/.test(as)) F("22 · 4 · plegada, mientras elige, no dice «Elige uno para compararlo…»");
  }

  // ── 5 · EL NOMBRE DEL DEPTO ──
  {
    if (nombreDelDepto({ lugar: "Av. Matta 1234, San Miguel", conCalle: true, comuna: "San Miguel" }) !== "Av. Matta") F("22 · 5 · con calle, el nombre no es la calle");
    if (nombreDelDepto({ lugar: "Av. Matta 1234, San Miguel", conCalle: true, comuna: "San Miguel", cerca: { metro: { nombre: "El Llano" } } }) !== "Av. Matta") F("22 · 5 · con calle y metro, el nombre no es la calle");
    if (nombreDelDepto({ lugar: "San Miguel", conCalle: false, comuna: "San Miguel", cerca: { metro: { nombre: "El Llano" } } }) !== "metro El Llano") F("22 · 5 · sin calle, el nombre no es el metro");
    if (nombreDelDepto({ lugar: "San Miguel", conCalle: false, comuna: "San Miguel" }) !== "San Miguel") F("22 · 5 · sin calle ni metro, la comuna");
    if (nombreFrenteA("metro El Llano", { avisoId: P1, metro: "El Llano" }, AVISO) !== TU_DEPTO || nombreFrenteA("metro El Llano", { avisoId: P1, metro: "Lo Vial" }, AVISO) !== "metro El Llano") F("22 · 5 · en el mismo metro no dice «tu depto»");
    if (CMP_COPY.compararConElDe(TU_DEPTO) !== "Comparar con tu depto" || CMP_COPY.volverAlDe(TU_DEPTO) !== "Volver a tu depto" || CMP_COPY.volverAlDe("Av. Matta") !== "Volver al de Av. Matta") F("22 · 5 · los rótulos con «tu depto» no se leen bien");
    const vd = vueltaDe(d0, nuevo(), null);
    const q = new URLSearchParams(hrefMapaDe(d0).split("?")[1]);
    if (vd?.nombre !== "Av. Matta" || q.get("de") !== "Av. Matta") F(`22 · 5 · la vuelta y el mapa nombran el depto con la comuna: ${vd?.nombre} / ${q.get("de")}`);
    if (/d\.comuna \?\? null, claveSaludo\(d\)/.test(sinComentarios(leer("src/lib/franco-conversa/depto/responder.ts")))) F("22 · 5 · algún «Elegir otro en el mapa» sigue con la comuna");
  }

  // ── 6 · LOS TEXTOS APROBADOS ──
  {
    if (INFORME_DE_AVISO.antiguedadSupuesta["no-dice"] !== "No sabemos la antigüedad; Franco supuso 25 años.") F("22 · 6 · la nota de la antigüedad no dice el texto aprobado");
    if (VER_TODO !== "Ver todo lo que Franco notó") F("22 · 6 · «Ver todo lo que Franco notó» no está aplicado");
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
    if (TARJETA_COPY.capRate !== "Rinde" || TARJETA_COPY.alAnio("9,5 %") !== "9,5 % al año") F("22 · 8 · la tarjeta del mapa no dice «Rinde 9,5 % al año»");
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
    const t1 = respuestaTarjeta({ tipo: "publica", clave: "aviso:x", comuna: "Ñuñoa", dormitorios: 2, m2: 50, precioUF: 3100 });
    if (t1 !== "De ese todavía no tienes el informe, así que te muestro lo que se ve en el mapa: UF 3.100, 2D, 50 m², Ñuñoa.") F(`23 · 1 · un depto sin informe no se nombra «todavía no tienes el informe» («${t1}»)`);
    const t0 = respuestaTarjeta({ tipo: "publica", clave: "aviso:x", comuna: null, dormitorios: null, m2: null, precioUF: null });
    if (t0 !== "De ese todavía no tienes el informe, y en el mapa no tengo sus datos.") F(`23 · 1 · sin datos del mapa («${t0}»)`);
    if (CMP_COPY.soloTarjeta !== "Del otro te muestro lo que se ve en el mapa, porque todavía no tienes su informe. Para saber por qué conviene y qué riesgos tiene, toca Ver ese depto.") F(`23 · 2 · la comparación con uno sin informe («${CMP_COPY.soloTarjeta}»)`);
    // 3 · lo demás que Franco dice o muestra, y la instrucción del modelo: ninguna de las cuatro palabras (solo la regla que las prohíbe las nombra).
    const prohib = /\b(abrir|abiert[oa]s?|[áa]brel[oa]s?|abrirl[oa]s?|tarjetas?)(?![\wáéíóúñ])/i;
    const dichos: Array<[string, string]> = [["SIN_DEPTO", SIN_DEPTO], ["noEncuentro", CMP_COPY.noEncuentro], ["notaVer", notaVer({ cuenta: true, creditos: 0 })], ["acuerdoPrecio", SITUACION_COPY.acuerdoPrecio]];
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
