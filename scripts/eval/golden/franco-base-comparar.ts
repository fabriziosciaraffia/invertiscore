// ─────────────────────────────────────────────────────────────────────────────
// §31 DE FRANCO-BASE · COMPARAR EN LA CONVERSACIÓN DEL MAPA, EL GUION QUE SE RETOMA Y EL PERFIL GUARDADO (el recorrido de la página,
// tercera prueba de Fabrizio, 09-dic-2026). Todo por código, cero modelo.
//  A · la comparación abierta en el mapa queda en la conversación con la tabla y la frase de la vista (quienGana); la misma, seguida, no.
//  B · con la comparación a la vista: «¿cuál me conviene?», «¿y el más barato?», «¿y ese?», «¿y el otro?», «el que rinde más», «el que
//      deja más al mes». Siempre una respuesta, nunca «no puedo»; sin cifras (renta corta), dice lo que sabe.
//  C · «Quiero comparar deptos» deja el mapa eligiendo el primero; con los deptos nombrados (de los 3), abre la comparación; sin cuenta,
//      pide la cuenta.
//  D · un pedido a mitad del guion se atiende y la pregunta del guion se retoma UNA vez; el segundo pedido ya no la retoma.
//  E · la conversación del mapa lee el perfil guardado: no vuelve a preguntar la primera inversión ni los ingresos; lo dicho manda.
// Más el cableado: la ruta decide comparar ANTES del lector y siembra el perfil ANTES de la huella; la pantalla manda solo ids y
// condiciones, y el servidor lee las cifras de la noche.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { decidir, type Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { textoDe } from "../../../src/lib/franco-conversa/base/plantillas";
import { sembrarDesdeFila } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { validarComando } from "../../../src/lib/franco-conversa/base/comandos";
import { eventoValido, estadoValido } from "../../../src/lib/franco-conversa/base/conversar";
import { CMP_CHARLA_COPY, planComparar, preguntaCmp, respuestaComparar, RETOMA_GUION } from "../../../src/lib/franco-conversa/base/comparar-mapa-charla";
import { quienGana, type DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { pasosDelGuion, PEDIDOS_LUGAR } from "./franco-base-matriz";

const RAIZ = join(__dirname, "..", "..", "..");
const sinComentarios = (t: string) => t.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const leer = (p: string) => sinComentarios(readFileSync(join(RAIZ, p), "utf8"));
function cuerpoDe(fuente: string, firma: string): string {
  const i = fuente.indexOf(firma);
  if (i < 0) return "";
  const j = fuente.indexOf("{", i + firma.length);
  let n = 0;
  for (let k = j; k < fuente.length; k++) { if (fuente[k] === "{") n++; else if (fuente[k] === "}" && --n === 0) return fuente.slice(j, k + 1); }
  return "";
}

const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333";
/** Dos deptos con cifras distintas en cada fila: el más barato (B) no es el que rinde más ni el que deja más al mes (A). */
const COLS: DeptoCmpMapa[] = [
  { avisoId: A, nombre: "Metro Ñuble", dormitorios: 2, precioUF: 3100, arriendo: 560000, rindePct: 5.5, flujo: -20000, clase: "comprar", score: 72 },
  { avisoId: B, nombre: "Metro Irarrázaval", dormitorios: 1, precioUF: 2600, arriendo: 400000, rindePct: 4.7, flujo: -70000, clase: "ajustar", score: 61, convieneDesdeUF: 2450 },
];
const O = { str: false, pie: 20, plazo: 30, puntoMuertoS: 40 };
const NO_PUEDO = /no puedo|no s[eé] decir|no tengo c[oó]mo/i;
const textos = (r: { mensajes: Array<{ tipo: string; texto?: string }> }) => r.mensajes.map((m) => m.texto ?? "").join(" ");

export function compararCharla(ctx: Ctx): string[] {
  const fallas: string[] = [];
  const F = (m: string) => { fallas.push(m); };
  const pasos = pasosDelGuion(ctx);
  const enGuion = pasos.find((p) => p.clave === "tipoRenta")?.e ?? pasos[0].e;

  // ── A · la tabla en la conversación ──
  const pa = planComparar({ tipo: "comparo" }, enGuion, [A, B]);
  if (pa?.tipo !== "comparo") F(`§31 A · «comparo» con la comparación abierta no arma la tabla (${JSON.stringify(pa)})`);
  else {
    const r = respuestaComparar(pa, enGuion, COLS, O);
    const m = r.mensajes[0];
    if (r.mensajes.length !== 1 || m?.tipo !== "comparacion_mapa") F(`§31 A · la comparación no queda como un mensaje con la tabla (${r.mensajes.map((x) => x.tipo).join("+")})`);
    else {
      if (m.texto !== quienGana(COLS)) F(`§31 A · la frase del hilo no es la de la vista: «${m.texto}»`);
      if (m.ids.join() !== [A, B].join() || m.columnas.join() !== "Metro Ñuble,Metro Irarrázaval") F(`§31 A · la tabla no lleva los ids y los nombres de la comparación`);
      const fila = (k: string) => m.filas.find((f) => f.k === k);
      if (fila("Publicado")?.mejor !== 1 || fila("Rinde al año")?.mejor !== 0 || fila("Al mes")?.mejor !== 0) F(`§31 A · la mejor de cada fila no es la que corresponde`);
      if (m.filas.length < 5) F(`§31 A · la tabla del hilo tiene menos filas que la vista (${m.filas.length})`);
    }
    if (r.sugerencias.join("|") !== CMP_CHARLA_COPY.sugerencias.join("|")) F(`§31 A · las sugerencias no son «¿Cuál me conviene?» y «¿Y el más barato?» (${r.sugerencias.join(", ")})`);
    if (r.estado.turno !== enGuion.turno + 1 || r.estado.cmpMapa?.turno !== r.estado.turno) F(`§31 A · el turno o la comparación guardada no quedan alineados`);
    if (r.estado.preguntaAbierta?.tipo !== "dato" || r.opciones.length === 0) F(`§31 A · al dejar la tabla se pierde la pregunta del guion o sus botones`);
    // La misma comparación seguida (en otro orden) no se repite.
    const otra = respuestaComparar(planComparar({ tipo: "comparo" }, r.estado, [B, A])!, r.estado, COLS, O);
    if (!otra.nada || otra.mensajes.length) F(`§31 A · la misma comparación dos veces seguidas se repite en el hilo`);
    // Otra comparación sí.
    const tres = respuestaComparar(planComparar({ tipo: "comparo" }, r.estado, [A, B, C])!, r.estado, [...COLS, { ...COLS[0], avisoId: C, nombre: "Metro Santa Isabel", precioUF: 2900 }], O);
    if (tres.nada || tres.mensajes[0]?.tipo !== "comparacion_mapa") F(`§31 A · una comparación distinta no queda en el hilo`);
    // Sin cifras del servidor (renta corta, o no se pudieron leer), no se guarda una tabla vacía.
    if (!respuestaComparar(pa, enGuion, null, O).nada) F(`§31 A · sin cifras del servidor deja una tabla igual`);

    // ── B · las preguntas sobre la comparación ──
    let e: EstadoConversacion = r.estado;
    const pide = (t: string, ids: string[] | null = [A, B], cols: DeptoCmpMapa[] | null = COLS) => {
      const pl = planComparar({ tipo: "dice", texto: t }, e, ids);
      if (pl?.tipo !== "pregunta") { F(`§31 B · «${t}» con la comparación a la vista no se contesta por código (${JSON.stringify(pl)})`); return ""; }
      const rr = respuestaComparar(pl, e, cols, O);
      e = rr.estado;
      const t2 = textos(rr);
      if (!t2.trim() || NO_PUEDO.test(t2)) F(`§31 B · «${t}» → respuesta vacía o «no puedo»: «${t2}»`);
      return t2;
    };
    const conv = pide("¿Cuál me conviene?");
    if (!conv.startsWith(quienGana(COLS))) F(`§31 B · «¿Cuál me conviene?» no dice la frase de quién gana: «${conv}»`);
    if (!conv.includes(RETOMA_GUION)) F(`§31 B/D · tras contestar sobre la comparación, la pregunta del guion no se retoma: «${conv}»`);
    // El retome va en una burbuja de dos frases como mucho: sin la explicación de la pregunta (en el navegador salía «Complementar renta
    // sube lo que te prestan.» como tercera burbuja).
    const enCompra = pasos.find((p) => p.clave === "compra")?.e;
    if (enCompra) {
      const ec = respuestaComparar({ tipo: "comparo", ids: [A, B] }, enCompra, COLS, O).estado;
      const rc = respuestaComparar({ tipo: "pregunta", q: "conviene", ids: [A, B] }, ec, COLS, O);
      const vuelta = rc.mensajes.filter((x) => x.tipo === "texto" && (x.texto.includes(RETOMA_GUION) || /Complementar renta/.test(x.texto)));
      if (vuelta.length !== 1 || /Complementar renta/.test(vuelta[0].texto ?? "")) F(`§31 D · tras la comparación, el retome trae la explicación entera de la pregunta (${rc.mensajes.map((x) => x.texto).join(" ‖ ")})`);
    }
    const conv2 = pide("¿y cuál es mejor?");
    if (conv2.includes(RETOMA_GUION)) F(`§31 D · la pregunta del guion se retoma DOS veces: «${conv2}»`);
    if (!/m[aá]s barato es el de Metro Irarr[aá]zaval/.test(pide("¿Y el más barato?"))) F(`§31 B · «el más barato» no nombra al de menor precio`);
    if (!/Irarr[aá]zaval: UF 2\.600/.test(pide("¿y ese?"))) F(`§31 B · «ese» no se refiere al último que nombró Franco (el más barato)`);
    if (!/^El de Metro Ñuble: UF 3\.100/.test(pide("¿y el otro?"))) F(`§31 B · «el otro» no habla del otro depto`);
    if (!/rinde m[aá]s es el de Metro Ñuble/.test(pide("¿Cuál rinde más?"))) F(`§31 B · «el que rinde más» no nombra al de mayor rinde`);
    if (!/rinde m[aá]s es el de Metro Ñuble/.test(pide("¿Y el que rinde más?"))) F(`§31 B · «¿Y el que rinde más?» no se contesta`);
    if (!/deja m[aá]s al mes es el de Metro Ñuble/.test(pide("¿Cuál deja más al mes?"))) F(`§31 B · «el que deja más al mes» no nombra al de mejor flujo`);
    if (!pide("cual").startsWith(quienGana(COLS))) F(`§31 B · «¿cuál?» solo no dice quién gana`);
    // Sin una cifra (el flujo con otro pie), dice lo que sabe.
    const sinFlujo = COLS.map((c) => ({ ...c, flujo: null }));
    if (!pide("¿Cuál deja más al mes?", [A, B], sinFlujo).trim()) F(`§31 B · sin el flujo, «deja más al mes» queda sin respuesta`);
    // Renta corta: el servidor no tiene las cifras; responde igual.
    pide("¿Cuál me conviene?", [A, B], null);
    // Sin la comparación a la vista: la pregunta habla de la última solo si fue lo último que pasó.
    const recien = respuestaComparar(planComparar({ tipo: "comparo" }, { ...enGuion, cmpMapa: null }, [A, B])!, { ...enGuion, cmpMapa: null }, COLS, O).estado;
    if (planComparar({ tipo: "dice", texto: "¿Cuál me conviene?" }, recien, null)?.tipo !== "pregunta") F(`§31 B · cerrada la comparación, la pregunta seguida ya no habla de ella`);
    if (planComparar({ tipo: "dice", texto: "¿Cuál me conviene?" }, { ...recien, turno: recien.turno + 2 }, null) !== null) F(`§31 B · una pregunta dos turnos después todavía se toma como sobre la comparación`);
    if (planComparar({ tipo: "dice", texto: "¿Cuál me conviene?" }, enGuion, null) !== null) F(`§31 B · sin comparación, «¿Cuál me conviene?» se contesta como si hubiera una`);
    for (const t of ["Muéstrame en metro Los Leones", "1.800.000", "Con contrato", "¿Hasta cuánto me alcanza?"]) if (preguntaCmp(t)) F(`§31 B · «${t}» se toma como pregunta sobre la comparación`);
  }

  // ── C · «Quiero comparar» ──
  const conTres: EstadoConversacion = { ...enGuion, mirando: { ...enGuion.mirando, tres: [A, B, C] } };
  for (const t of ["Quiero comparar deptos", "quiero comparar", "¿Puedo comparar dos deptos?", "comparemos"]) {
    const pl = planComparar({ tipo: "dice", texto: t }, conTres, null);
    if (pl?.tipo !== "pedir") { F(`§31 C · «${t}» no se reconoce como pedir comparar`); continue; }
    const r = respuestaComparar(pl, conTres, null, O);
    if (textos(r) !== CMP_CHARLA_COPY.elegir || r.acciones.length !== 1 || r.acciones[0].tipo !== "comparar" || (r.acciones[0] as { ids: string[] }).ids.length) F(`§31 C · «${t}» no dice «${CMP_CHARLA_COPY.elegir}» con el mapa eligiendo (${textos(r)} ${JSON.stringify(r.acciones)})`);
    if (!validarComando(r.acciones[0])) F(`§31 C · el comando «comparar» no pasa validarComando`);
  }
  for (const [t, ids] of [["compara los tres", [A, B, C]], ["compara el 1 y el 3", [A, C]], ["compárame el primero y el segundo", [A, B]]] as const) {
    const pl = planComparar({ tipo: "dice", texto: t }, conTres, null);
    const r = pl && respuestaComparar(pl, conTres, null, O);
    if (!r || textos(r) !== CMP_CHARLA_COPY.abro || JSON.stringify(r.acciones) !== JSON.stringify([{ tipo: "comparar", ids }])) F(`§31 C · «${t}» no abre la comparación de los nombrados (${r ? textos(r) + " " + JSON.stringify(r.acciones) : "sin plan"})`);
  }
  const sin = respuestaComparar({ tipo: "pedir", ids: [] }, { ...conTres, cuenta: false }, null, O);
  if (textos(sin) !== CMP_CHARLA_COPY.sinCuenta || sin.acciones[0]?.tipo !== "comparar") F(`§31 C · sin cuenta, comparar no pide la cuenta (${textos(sin)})`);
  if (eventoValido({ tipo: "comparo" })?.tipo !== "comparo") F(`§31 · eventoValido no deja pasar «comparo»`);
  if (validarComando({ tipo: "comparar", ids: [A, B, C, A] })) F(`§31 · validarComando deja pasar más de tres ids`);
  const ev = estadoValido({ ...enGuion, cmpMapa: { ids: [A, "x"], turno: 1, ultimo: null } }, true);
  if (ev.cmpMapa) F(`§31 · estadoValido deja pasar una comparación con ids que no son de deptos`);

  // ── D · el guion se retoma una vez ──
  for (const { clave, e } of pasos) {
    if (["financiamiento", "deudas"].includes(clave)) continue;
    for (const ped of PEDIDOS_LUGAR.filter((x) => x.lugar)) {
      const r1 = decidir(e, { tipo: "dice", texto: ped.texto }, ctx);
      const ps = r1.decision.partes.map((x) => x.p);
      if (!ps.includes("retoma_guion")) { F(`§31 D · ${clave} · «${ped.texto}» no retoma la pregunta del guion (${ps.join("+")})`); continue; }
      if (ps.includes("ofrecer_alcance")) F(`§31 D · ${clave} · «${ped.texto}» retoma y además ofrece el alcance`);
      if (r1.estado.preguntaAbierta?.tipo !== "dato" || r1.estado.preguntaAbierta.clave !== clave) F(`§31 D · ${clave} · tras retomar, la pregunta abierta no es la del guion`);
      const t = r1.decision.partes.map((x) => textoDe(x, r1.estado.turno)).join(" ");
      if (t.split(RETOMA_GUION).length !== 2) F(`§31 D · ${clave} · «${ped.texto}» dice el retome más de una vez`);
      const r2 = decidir(r1.estado, { tipo: "dice", texto: "Muéstrame deptos en Ñuñoa" }, ctx);
      if (r2.decision.partes.some((x) => x.p === "retoma_guion")) F(`§31 D · ${clave} · el segundo pedido vuelve a retomar la pregunta`);
      break;
    }
  }
  // Un «no» al dato no es un pedido: no se retoma (P39).
  const renta = pasos.find((p) => p.clave === "renta")?.e;
  if (renta && decidir(renta, { tipo: "dice", texto: "no gracias, prefiero no decirlo" }, ctx).decision.partes.some((x) => x.p === "retoma_guion")) F(`§31 D · un «no» al dato se toma como pedido y retoma la pregunta`);

  // ── E · el perfil guardado ──
  const es = estadoInicial({ cuenta: true });
  sembrarDesdeFila(es, { experiencia: "primera", renta_liquida_clp: 1_800_000, tipo_renta: "contrato", pie_uf: 400, rango_edad: "hasta_39" });
  if (!es.perfilLeido) F(`§31 E · sembrar no marca el perfil como leído`);
  let r = decidir(es, { tipo: "empezar" }, ctx);
  const preguntadas: string[] = [];
  for (let i = 0; i < 12 && r.estado.preguntaAbierta?.tipo === "dato"; i++) {
    const k = r.estado.preguntaAbierta.clave;
    preguntadas.push(k);
    const op = r.decision.opciones[0];
    r = decidir(r.estado, op ? { tipo: "toca", id: op.id } : { tipo: "dice", texto: k === "deudas" ? "0" : "35" }, ctx);
  }
  for (const k of ["experiencia", "tipoRenta", "renta", "pie", "edad"]) if (preguntadas.includes(k)) F(`§31 E · con el perfil guardado, el guion vuelve a preguntar «${k}» (${preguntadas.join(", ")})`);
  const dicho = estadoInicial({ cuenta: true });
  dicho.perfil.renta = { valor: 2_500_000, fuente: "dicho", turno: 1 };
  sembrarDesdeFila(dicho, { renta_liquida_clp: 1_800_000 });
  if (dicho.perfil.renta?.valor !== 2_500_000) F(`§31 E · el perfil guardado pisa lo dicho en la conversación`);

  // ── el cableado ──
  const ruta = leer("src/app/api/asesoria/conversar/route.ts");
  const iPlan = ruta.indexOf("planComparar(ev, estado"), iLector = ruta.indexOf("await leerFrase("), iSembrar = ruta.indexOf("sembrarDesdeFila(estado"), iHuella = ruta.indexOf("const huellaAntes = huellaPerfil(");
  if (iPlan < 0 || iLector < 0 || iPlan > iLector) F(`§31 · la ruta no decide comparar antes del lector (gastaría modelo)`);
  if (!/if \(planC\) \{[^]*?return listo\(respuestaComparar\(planC, estado, cols/.test(ruta)) F(`§31 · la ruta no contesta comparar con respuestaComparar`);
  if (!/columnasDelServidor\(admin, p, /.test(ruta) || !/pantallaCmpValida\(b\.pantalla\)/.test(ruta)) F(`§31 · las cifras de la comparación no salen del servidor`);
  if (iSembrar < 0 || iHuella < 0 || iSembrar > iHuella || !/if \(user && !estado\.perfilLeido\)/.test(ruta)) F(`§31 E · la ruta no siembra el perfil guardado antes de la huella`);
  const srv = leer("src/lib/franco-conversa/comparar-mapa-servidor.ts");
  const valida = cuerpoDe(srv, "export function pantallaCmpValida(");
  if (/precio|arriendo|flujo|rinde|score|veredicto/i.test(valida)) F(`§31 B · el contexto de la pantalla trae cifras: el servidor tiene que recalcularlas`);
  if (!/from\("avisos_evaluados"\)/.test(srv.slice(srv.indexOf("export async function columnasDelServidor(")))) F(`§31 B · las columnas no se leen de avisos_evaluados`);
  const conv = leer("src/app/explorar/asesoria/conversacion.tsx");
  if (!/pantalla: \{ comparando: cbRef\.current\.comparando \}/.test(conv)) F(`§31 B · la conversación no manda la comparación abierta`);
  if (!/x\.m\.tipo === "comparacion_mapa"[^]{0,400}<TarjetaComparacionMapa m=\{x\.m\} alAbrir=\{alAbrirComparacion\}/.test(conv)) F(`§31 A · el hilo no dibuja la tabla con «Abrir la comparación»`);
  const ase = leer("src/app/explorar/asesoria/asesoria.tsx");
  if (!/cv\.enviar\(\{ tipo: "comparo" \}/.test(ase.slice(ase.indexOf("export function Asesoria(")))) F(`§31 A · la pantalla no avisa «comparo» al abrir la comparación`);
  if (!/c\.tipo === "comparar"\) \{ p\.alComparar\?\.\(c\.ids\)/.test(ase)) F(`§31 C · el comando «comparar» no llega al mapa`);
  if (!/comparando: p\.comparando/.test(ase)) F(`§31 B · Asesoria no le pasa la comparación a la conversación`);
  const exp = leer("src/app/explorar/explorar-cliente.tsx");
  if (!/comparando=\{comparandoChat\}/.test(exp) || !/alComparar=\{compararDesdeFranco\}/.test(exp)) F(`§31 · el mapa no conecta la comparación con Franco`);
  const desde = cuerpoDe(exp, "const compararDesdeFranco = (ids: string[]) =>");
  if (!/if \(sinCuenta\) \{ pedirRegistro\("comparar", null\); return; \}/.test(desde) || !/setArmandoCmp\(true\)/.test(desde)) F(`§31 C · desde Franco, sin cuenta no pide la cuenta o sin ids no deja el mapa eligiendo`);
  return fallas;
}
