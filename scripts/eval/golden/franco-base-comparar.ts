// ─────────────────────────────────────────────────────────────────────────────
// §31 DE FRANCO-BASE · COMPARAR EN LA CONVERSACIÓN DEL MAPA, EL GUION QUE SE RETOMA Y EL PERFIL GUARDADO (el recorrido de la página,
// tercera prueba de Fabrizio, 09-dic-2026). Todo por código, cero modelo.
//  A · la comparación abierta en el mapa queda en la conversación: «Esta es la comparación de los deptos que elegiste.» y la tabla (cuarta
//      prueba, punto 1: la frase de quién gana es la respuesta a «¿Cuál me conviene?»); la misma no se repite y una que cambia reemplaza a
//      la anterior al final del hilo (punto 3); se guarda aunque la conversación no haya empezado (punto 6).
//  Cuarta prueba, punto 2: mientras lo último es la comparación o una respuesta sobre ella, el guion no se mete: sin su pregunta retomada,
//      sin sus botones ni su campo, sin el reloj quieto. Puntos 4 y 5: renta corta y otro pie tienen cifras (las de la vista), nunca «—»
//      por la combinación.
//  B · con la comparación a la vista: «¿cuál me conviene?», «¿y el más barato?», «¿y ese?», «¿y el otro?», «el que rinde más», «el que
//      deja más al mes». Siempre una respuesta, nunca «no puedo»; sin cifras (renta corta), dice lo que sabe.
//  C · «Quiero comparar deptos» deja el mapa eligiendo el primero; con los deptos nombrados (de los 3), abre la comparación; sin cuenta,
//      pide la cuenta.
//  D · ⚠ ACTA (10-dic-2026, decisión 1 de Fabrizio del 09-dic: LA RESPUESTA VA SOLA; reemplaza la regla D, que retomaba la pregunta UNA
//      vez al final del turno): un pedido a mitad del guion se atiende solo. La pregunta del guion no vuelve en el mismo turno: queda
//      abierta, con un solo botón «Seguir con las preguntas» que la trae de vuelta con sus botones; si la respuesta deja su propia
//      pregunta con sus botones, esa manda. Ningún pedido trae el retome.
//  E · la conversación del mapa lee el perfil guardado: no vuelve a preguntar la primera inversión ni los ingresos; lo dicho manda.
//  Agregado a la cuarta prueba (09-dic-2026, de la prueba de Fabrizio en su teléfono: «Por qué el de uf 1589 se arrienda más caro?»
//  recibió «Te mostré tres. ¿De cuál te cuento?», «dejé tu pregunta anotada» y «Mueve el mapa…», con los botones del guion):
//   7 · una sola respuesta por turno: si Franco pregunta de cuál depto se habla, no sale además la duda, otra respuesta ni el guion;
//   8 · un depto se reconoce por su precio («el de uf 1589», «el de 1.589», «el de UF 1.589», «el de 1589 uf»), con margen por redondeo,
//       en la comparación y entre los deptos a la vista;
//   9 · «¿por qué se arrienda más caro?», «¿por qué rinde más?», «¿por qué deja más al mes?» se contestan con lo que se ve en el mapa;
//       ⚠ ACTA (10-dic-2026, decisión de Fabrizio del 09-dic: los porqués llevan el valor por metro): el arriendo, por tamaño y por metro
//       (en pesos, redondeado a $100); lo que rinde, por el precio por metro (en UF entera) y el arriendo por metro; sin la línea de
//       «cómo se estima», que ya no sale.
//  10 · «dejé tu pregunta anotada» sale sola.
// Más el cableado: la ruta decide comparar ANTES del lector y siembra el perfil ANTES de la huella; la pantalla manda solo ids y
// condiciones, y el servidor lee las cifras de la noche.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { decidir, deptosEnPantalla, soloLaAclaracion, unaSolaRespuesta, type Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import { clasificar } from "../../../src/lib/franco-conversa/base/clasificar";
import { deptoPorPrecio, precioNombrado } from "../../../src/lib/franco-conversa/base/depto-por-precio";
import { soloSinRespuesta } from "../../../src/lib/franco-conversa/base/sin-respuesta";
import { DUDA_SIN_RESPUESTA } from "../../../src/lib/franco-conversa/base/prompt-duda";
import { estadoInicial, OPC_SEGUIR_GUION, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { textoDe } from "../../../src/lib/franco-conversa/base/plantillas";
import { sembrarDesdeFila } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { validarComando } from "../../../src/lib/franco-conversa/base/comandos";
import { eventoValido, estadoValido } from "../../../src/lib/franco-conversa/base/conversar";
import { CMP_CHARLA_COPY, planComparar, preguntaCmp, quietoTrasComparar, respuestaComparar, RETOMA_GUION } from "../../../src/lib/franco-conversa/base/comparar-mapa-charla";
import { fuenteCifras } from "../../../src/lib/franco-conversa/comparar-mapa-servidor";
import { bloqueCmpEnHilo, sinBloquesViejos } from "../../../src/lib/franco-conversa/memoria/hilo-comparar";
import type { MensajeHilo } from "../../../src/lib/franco-conversa/memoria/pantalla";
import { type DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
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
  { avisoId: A, nombre: "Metro Ñuble", dormitorios: 2, m2: 52, banos: 1, precioUF: 3100, arriendo: 560000, rindePct: 5.5, flujo: -20000, clase: "comprar", score: 72 },
  { avisoId: B, nombre: "Metro Irarrázaval", dormitorios: 1, m2: 30, banos: 1, precioUF: 2600, arriendo: 400000, rindePct: 4.7, flujo: -70000, clase: "ajustar", score: 61, convieneDesdeUF: 2450 },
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
      if (m.texto !== CMP_CHARLA_COPY.entrada || CMP_CHARLA_COPY.entrada !== "Esta es la comparación de los deptos que elegiste.") F(`§31 A · el bloque no entra con «Esta es la comparación de los deptos que elegiste.»: «${m.texto}»`);
      if (m.ids.join() !== [A, B].join() || m.columnas.join() !== "Metro Ñuble,Metro Irarrázaval") F(`§31 A · la tabla no lleva los ids y los nombres de la comparación`);
      const fila = (k: string) => m.filas.find((f) => f.k === k);
      // ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 2): «Rinde» y «Rinde al año» del mapa y de Comparar pasan a «Rinde al año (bruto)» (RINDE_BRUTO); la tarjeta lleva la cifra sola («5,8 %»).
      if (fila("Publicado")?.mejor !== 1 || fila("Rinde al año (bruto)")?.mejor !== 0 || fila("Al mes")?.mejor !== 0) F(`§31 A · la mejor de cada fila no es la que corresponde`);
      if (m.filas.length < 5) F(`§31 A · la tabla del hilo tiene menos filas que la vista (${m.filas.length})`);
    }
    if (r.sugerencias.join("|") !== CMP_CHARLA_COPY.sugerencias.join("|")) F(`§31 A · las sugerencias no son «¿Cuál me conviene?» y «¿Y el más barato?» (${r.sugerencias.join(", ")})`);
    if (r.estado.turno !== enGuion.turno + 1 || r.estado.cmpMapa?.turno !== r.estado.turno) F(`§31 A · el turno o la comparación guardada no quedan alineados`);
    if (r.estado.preguntaAbierta?.tipo !== "dato") F(`§31 A · al dejar la tabla se pierde la pregunta pendiente del guion (tiene que volver cuando la persona responda)`);
    if (r.opciones.length || r.campo) F(`§31 · punto 2 · tras la tabla quedan los botones o el campo del guion (${r.opciones.map((o) => o.texto).join(", ")} ${r.campo ?? ""})`);
    if (textos(r).includes(RETOMA_GUION)) F(`§31 · punto 2 · la tabla trae la pregunta del guion retomada`);
    // El reloj quieto con la comparación como lo último: nada. Después de que la persona responde al guion, corre como siempre.
    const q = quietoTrasComparar({ tipo: "quieto", s: 40 }, r.estado, 40);
    if (!q?.nada || q.mensajes.length || q.opciones.length) F(`§31 · punto 2 · el reloj quieto trae algo con la comparación como lo último del hilo`);
    if (quietoTrasComparar({ tipo: "quieto", s: 40 }, { ...r.estado, turno: r.estado.turno + 1 }, 40)) F(`§31 · punto 2 · el reloj quieto queda callado aunque la conversación siguió`);
    // Renta corta: la tabla con su ingreso y la línea de la zona; sus respuestas, con cifras y la misma línea.
    const rs = respuestaComparar(pa, enGuion, COLS, { ...O, str: true });
    const ms = rs.mensajes[0];
    if (ms?.tipo !== "comparacion_mapa" || !ms.nota.includes(CMP_CHARLA_COPY.zonaStr) || CMP_CHARLA_COPY.zonaStr !== "El ingreso se estima por zona." || !ms.filas.some((f) => f.k === "Ingreso estimado")) F(`§31 · punto 4 · en renta corta la tabla no queda con su ingreso y «El ingreso se estima por zona.»`);
    const rsq = respuestaComparar({ tipo: "pregunta", q: "barato", ids: [A, B] }, rs.estado, COLS, { ...O, str: true });
    if (!/UF 2\.600/.test(textos(rsq)) || !textos(rsq).includes(CMP_CHARLA_COPY.zonaStr)) F(`§31 · punto 4 · en renta corta la respuesta no trae cifras o la línea de la zona: «${textos(rsq)}»`);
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
    // ⚠ ACTA (10-dic-2026, tanda 2 del banco, punto 3, decisión de Fabrizio; reemplaza a «la frase de quién gana»): si uno gana en las tres
    // cosas —lo que dice Franco del precio, lo que rinde y lo que pones al mes— Franco lo nombra con esas razones; nunca «dice Comprar».
    // En COLS el de Metro Ñuble gana en las tres. Los divididos los fija el banco (CP-60 a 64).
    const GANA = /^Te conviene el de Metro Ñuble: conviene al precio publicado, rinde 5,5 % contra 4,7 % y pones \$20\.000 contra \$70\.000 al mes\.$/;
    const conv = pide("¿Cuál me conviene?");
    if (!GANA.test(conv) || /dice Comprar/i.test(conv)) F(`§31 B · «¿Cuál me conviene?» no nombra al que gana en las tres con sus razones: «${conv}»`);
    // ⚠ ACTA (09-dic-2026, cuarta prueba, punto 2; reemplaza al retome de la tercera): lo que se responde sobre la comparación no trae la
    // pregunta del guion ni sus botones; van las sugerencias de la comparación.
    if (conv.includes(RETOMA_GUION)) F(`§31 · punto 2 · tras contestar sobre la comparación, se mete la pregunta del guion: «${conv}»`);
    const rq = respuestaComparar({ tipo: "pregunta", q: "conviene", ids: [A, B] }, r.estado, COLS, O);
    if (rq.opciones.length || rq.campo || rq.sugerencias.join() !== "¿Y el más barato?") F(`§31 · punto 2 · tras la respuesta quedan botones del guion o faltan las sugerencias (${rq.opciones.length} · ${rq.sugerencias.join(", ")})`);
    const conv2 = pide("¿y cuál es mejor?");
    if (conv2.includes(RETOMA_GUION)) F(`§31 D · la pregunta del guion se retoma DOS veces: «${conv2}»`);
    if (!/m[aá]s barato es el de Metro Irarr[aá]zaval/.test(pide("¿Y el más barato?"))) F(`§31 B · «el más barato» no nombra al de menor precio`);
    if (!/Irarr[aá]zaval: UF 2\.600/.test(pide("¿y ese?"))) F(`§31 B · «ese» no se refiere al último que nombró Franco (el más barato)`);
    if (!/^El de Metro Ñuble: UF 3\.100/.test(pide("¿y el otro?"))) F(`§31 B · «el otro» no habla del otro depto`);
    if (!/rinde m[aá]s es el de Metro Ñuble/.test(pide("¿Cuál rinde más?"))) F(`§31 B · «el que rinde más» no nombra al de mayor rinde`);
    if (!/rinde m[aá]s es el de Metro Ñuble/.test(pide("¿Y el que rinde más?"))) F(`§31 B · «¿Y el que rinde más?» no se contesta`);
    // ⚠ ACTA (10-dic-2026, tanda 2, punto 4): «deja» solo con el flujo positivo; en COLS los dos ponen plata.
    const dm = pide("¿Cuál deja más al mes?");
    if (!/^En el que pones menos al mes es el de Metro Ñuble/.test(dm) || /\bdeja\b/.test(dm)) F(`§31 B · «el que deja más al mes» no nombra al de mejor flujo, o dice «deja» con los dos poniendo plata: «${dm}»`);
    if (!GANA.test(pide("cual"))) F(`§31 B · «¿cuál?» solo no dice quién gana`);
    // Sin una cifra (el flujo con otro pie), dice lo que sabe.
    const sinFlujo = COLS.map((c) => ({ ...c, flujo: null }));
    if (!pide("¿Cuál deja más al mes?", [A, B], sinFlujo).trim()) F(`§31 B · sin el flujo, «deja más al mes» queda sin respuesta`);
    // Sin las cifras del servidor (no se pudieron leer): responde igual.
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

  // ── D · la respuesta va sola (acta del 10-dic-2026, decisión 1 de Fabrizio) ──
  const GUION_P = new Set(["guion", "guion_corto", "retoma_guion", "retomar_corto", "reencauce", "intro_dos_datos", "intro_afinar"]);
  let conBoton = 0, conPropia = 0;
  for (const { clave, e } of pasos) {
    // Acta 18-dic-2026 (paso 6): el aporte va después del pie, como el financiamiento y las deudas; con el tope estimado y nada que alcance
    // en el lugar, Franco pide los datos que lo confirman (edad, deudas) antes de seguir el guion, igual que en esos dos pasos.
    if (["aporte", "financiamiento", "deudas"].includes(clave)) continue;
    for (const ped of PEDIDOS_LUGAR.filter((x) => x.lugar)) {
      const r1 = decidir(e, { tipo: "dice", texto: ped.texto }, ctx);
      const ps = r1.decision.partes.map((x) => x.p);
      const t1 = r1.decision.partes.map((x) => textoDe(x, r1.estado.turno)).join(" ");
      if (ps.some((p) => GUION_P.has(p))) F(`§31 D · ${clave} · «${ped.texto}» trae la pregunta del guion en el mismo turno (${ps.join("+")})`);
      if (t1.includes(RETOMA_GUION)) F(`§31 D · ${clave} · «${ped.texto}» dice «${RETOMA_GUION}»`);
      const ids = r1.decision.opciones.map((o) => o.id);
      if (ids.some((id) => /^[gt]:/.test(id))) F(`§31 D · ${clave} · «${ped.texto}» deja los botones del guion sin su pregunta (${ids.join(", ")})`);
      if (ids.length === 1 && ids[0] === OPC_SEGUIR_GUION.id) {
        conBoton++;
        if (r1.estado.preguntaAbierta?.tipo !== "dato" || r1.estado.preguntaAbierta.clave !== clave) F(`§31 D · ${clave} · con «Seguir con las preguntas», la pregunta abierta no es la del guion`);
        if (r1.decision.campo) F(`§31 D · ${clave} · con «Seguir con las preguntas» queda el campo del guion abierto`);
        // El botón trae la pregunta de vuelta, con sus botones o su campo.
        const r2 = decidir(r1.estado, { tipo: "toca", id: OPC_SEGUIR_GUION.id }, ctx);
        const ps2 = r2.decision.partes.map((x) => x.p);
        if (!ps2.some((p) => GUION_P.has(p) || p.startsWith("pedir_"))) F(`§31 D · ${clave} · «Seguir con las preguntas» no trae la pregunta del guion (${ps2.join("+")})`);
        if (r2.estado.preguntaAbierta?.tipo !== "dato" || r2.estado.preguntaAbierta.clave !== clave) F(`§31 D · ${clave} · «Seguir con las preguntas» abre otra pregunta, no la de ${clave}`);
        if (!r2.decision.opciones.length && !r2.decision.campo) F(`§31 D · ${clave} · la pregunta que vuelve no trae sus botones ni su campo`);
      } else if (ids.length) {
        conPropia++;
        if (!/\?\s*$/.test(t1)) F(`§31 D · ${clave} · «${ped.texto}» deja botones (${ids.join(", ")}) sin una pregunta que los pida: «${t1}»`);
      } else F(`§31 D · ${clave} · «${ped.texto}» no deja ni «Seguir con las preguntas» ni su propia pregunta`);
      // El segundo pedido tampoco trae la pregunta.
      const r3 = decidir(r1.estado, { tipo: "dice", texto: "Muéstrame deptos en Ñuñoa" }, ctx);
      if (r3.decision.partes.some((x) => GUION_P.has(x.p))) F(`§31 D · ${clave} · el segundo pedido trae la pregunta del guion`);
    }
  }
  // Piso de cobertura: las dos ramas corren (el botón y la pregunta propia de la respuesta).
  if (!conBoton) F("§31 D · ningún pedido termina con «Seguir con las preguntas»: la rama del botón no corrió");
  if (!conPropia) F("§31 D · ningún pedido deja su propia pregunta: la rama de la pregunta propia no corrió");
  // Un «no» al dato no es un pedido: no se retoma ni deja el botón (P39).
  const renta = pasos.find((p) => p.clave === "renta")?.e;
  if (renta) {
    const rn = decidir(renta, { tipo: "dice", texto: "no gracias, prefiero no decirlo" }, ctx);
    if (rn.decision.partes.some((x) => x.p === "retoma_guion")) F(`§31 D · un «no» al dato se toma como pedido y retoma la pregunta`);
  }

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

  // ── punto 5 · de dónde salen las cifras: las de la vista, nunca una raya por la combinación ──
  const fu = (pie: number, plazo: number, str = false, tasa: number | null = null) => JSON.stringify(fuenteCifras({ pie, plazo, str, tasa }));
  if (fu(20, 30) !== JSON.stringify({ tipo: "noche", suf: "20" }) || fu(30, 30) !== JSON.stringify({ tipo: "noche", suf: "30" })) F(`§31 · punto 5 · con pie 20 o 30 a 30 años no se leen las columnas de la noche como el mapa`);
  if (fu(10, 30) !== JSON.stringify({ tipo: "combo", clave: "10-30" }) || fu(20, 25) !== JSON.stringify({ tipo: "combo", clave: "20-25" }) || fu(20, 30, true) !== JSON.stringify({ tipo: "combo", clave: "str-20-30" }) || fu(20, 30, false, 4.5) !== JSON.stringify({ tipo: "combo", clave: "20-30-t4.5" })) F(`§31 · punto 5 · otro pie, otro plazo, otra tasa o renta corta no leen la combinación que calculó el mapa`);

  // ── punto 3 · un solo bloque por comparación ──
  const blq = (id: number, ids: string[]): MensajeHilo => ({ id, quien: "franco", m: { tipo: "comparacion_mapa", columnas: ids, filas: [], texto: CMP_CHARLA_COPY.entrada, nota: "", ids } });
  const hilo: MensajeHilo[] = [blq(1, [A, B]), { id: 2, quien: "yo", texto: "¿Cuál me conviene?" }, blq(3, [C, "44444444-4444-4444-8444-444444444444"])];
  if (!bloqueCmpEnHilo(hilo, [B, A]) || bloqueCmpEnHilo(hilo, [A, B, C])) F(`§31 · punto 3 · no se reconoce el bloque de los mismos deptos (en cualquier orden) o se confunde con otro`);
  const tras = sinBloquesViejos(hilo, [blq(9, [A, B, C])]);
  if (tras.some((x) => x.quien === "franco" && x.m.tipo === "comparacion_mapa") || tras.length !== 1) F(`§31 · punto 3 · al sumar un depto queda el bloque viejo en el hilo`);
  if (sinBloquesViejos(hilo, [blq(9, ["55555555-5555-4555-8555-555555555555", "66666666-6666-4666-8666-666666666666"])]).length !== 3) F(`§31 · punto 3 · una comparación de otros deptos borra bloques que no son suyos`);

  // ── agregado 7 a 10 ──
  // 8 · el precio que nombra un depto, en las cuatro formas, con margen por redondeo.
  for (const t of ["Por qué el de uf 1589 se arrienda más caro?", "¿y el de 1.589?", "el de UF 1.589", "el de 1589 uf", "¿y 1.589 uf?", "¿Cuánto se arrienda el que cuesta UF 1.589?"]) if (precioNombrado(t)?.uf !== 1589) F(`§31 · punto 8 · «${t}» no nombra el depto de UF 1.589 (${JSON.stringify(precioNombrado(t))})`);
  if (precioNombrado("tengo UF 1.589 de pie", true) || precioNombrado("me quedan 1.589 meses")) F(`§31 · punto 8 · un monto se toma como el precio de un depto`);
  const lista = [{ precioUF: 1590, k: "a" }, { precioUF: 1640, k: "b" }];
  if (deptoPorPrecio(1589, lista)?.k !== "a" || deptoPorPrecio(1600, lista) || deptoPorPrecio(1615, lista)) F(`§31 · punto 8 · el margen por redondeo no es el de la tarjeta (0,5 % o una UF)`);
  // 8 y 9 · con la comparación todavía en el hilo (dos turnos después, sin la vista abierta), el porqué por precio se contesta por código.
  {
    const ec = respuestaComparar({ tipo: "comparo", ids: [A, B] }, enGuion, COLS, O).estado;
    const despues = { ...ec, turno: ec.turno + 2 };
    const pl = planComparar({ tipo: "dice", texto: "Por qué el de uf 3100 se arrienda más caro?" }, despues, null);
    if (pl?.tipo !== "pregunta" || pl.q !== "por_arriendo" || pl.precio !== 3100) F(`§31 · puntos 8 y 9 · con la comparación en el hilo, «¿por qué el de uf 3100 se arrienda más caro?» no va a la comparación (${JSON.stringify(pl)})`);
    else {
      const rr = respuestaComparar(pl, despues, COLS, O);
      const t = textos(rr);
      if (t !== "El de UF 3.100 tiene 52 m² contra 30 m² y es de 2 dormitorios contra 1 dormitorio. Por metro se arrienda más barato: $10.800 contra $13.300 por m².") F(`§31 · punto 9 · el porqué del arriendo no dice el tamaño y el arriendo por metro: «${t}»`);
      if (rr.opciones.length || rr.campo || /anotada|Mueve el mapa|¿De cuál/.test(t)) F(`§31 · punto 7 · el porqué trae otra respuesta, botones o el guion: «${t}»`);
    }
    // Un precio de uno de sus 3 que no está en la comparación: de ese habla `decidir`.
    if (planComparar({ tipo: "dice", texto: "¿y el de uf 1589?" }, despues, null, [{ id: C, precioUF: 1589 }]) !== null) F(`§31 · punto 8 · el precio de uno de sus 3 fuera de la comparación se toma como de la comparación`);
    // Lo que no se explica con lo que se ve, lo dice y ofrece el informe; la premisa falsa se corrige; el precio que no está, se dice.
    const iguales = COLS.map((c) => ({ ...c, m2: 40, dormitorios: 1 }));
    const ne = textos(respuestaComparar({ tipo: "pregunta", q: "por_arriendo", ids: [A, B], precio: 3100 }, despues, iguales, O));
    // Con la misma superficie, el valor por metro no agrega nada: sin él, y con el informe.
    if (!ne.startsWith(CMP_CHARLA_COPY.noSeExplica) || !/40 m² contra 40 m², los dos de 1 dormitorio/.test(ne) || !/el detalle está en su informe/i.test(ne) || /por m²/.test(ne)) F(`§31 · punto 9 · sin diferencia de tamaño, no dice que con el mapa no se explica: «${ne}»`);
    const falsa = textos(respuestaComparar({ tipo: "pregunta", q: "por_arriendo", ids: [A, B], precio: 2600 }, despues, COLS, O));
    if (falsa !== "El de UF 2.600 no se arrienda más: $400.000 contra $560.000.") F(`§31 · punto 9 · la premisa falsa no se corrige: «${falsa}»`);
    const nohay = textos(respuestaComparar({ tipo: "pregunta", q: "ficha", ids: [A, B], precio: 9999 }, despues, COLS, O));
    if (!/^En esta comparación no hay uno de UF 9\.999: están el de Metro Ñuble \(UF 3\.100\) y el de Metro Irarr/.test(nohay)) F(`§31 · punto 8 · un precio que no está en la comparación no se dice: «${nohay}»`);
    const ficha = textos(respuestaComparar(planComparar({ tipo: "dice", texto: "¿y el de 2.600?" }, despues, null)!, despues, COLS, O));
    if (!/^El de Metro Irarr[aá]zaval: UF 2\.600/.test(ficha)) F(`§31 · punto 8 · «¿y el de 2.600?» no habla del de UF 2.600: «${ficha}»`);
    const rinde = textos(respuestaComparar(planComparar({ tipo: "dice", texto: "¿por qué rinde más?" }, ec, [A, B])!, ec, COLS, O));
    if (rinde !== "El de Metro Ñuble cuesta menos por metro: UF 60 contra UF 87 por m². Su arriendo por metro también es más bajo, pero no tanto como su precio.") F(`§31 · punto 9 · «¿por qué rinde más?» no lo explica con el precio y el arriendo por metro: «${rinde}»`);
    // Al revés: «¿por qué rinde menos?» habla del otro, en el sentido que preguntó (la causa común de más/menos leído al revés).
    const rindeMenos = textos(respuestaComparar(planComparar({ tipo: "dice", texto: "¿por qué rinde menos?" }, ec, [A, B])!, ec, COLS, O));
    if (rindeMenos !== "El de Metro Irarrázaval cuesta más por metro: UF 87 contra UF 60 por m². Su arriendo por metro también es más alto, pero no alcanza a compensar.") F(`§31 · punto 9 · «¿por qué rinde menos?» no habla del que rinde menos: «${rindeMenos}»`);
    const mes = textos(respuestaComparar(planComparar({ tipo: "dice", texto: "¿por qué uno deja más al mes?" }, ec, [A, B])!, ec, COLS, O));
    if (!/^El de Metro Ñuble deja más al mes porque se arrienda en \$560\.000 contra \$400\.000\./.test(mes)) F(`§31 · punto 9 · «¿por qué deja más al mes?» no lo explica con lo que se ve: «${mes}»`);
    const strq = textos(respuestaComparar({ tipo: "pregunta", q: "por_arriendo", ids: [A, B], precio: 3100 }, despues, COLS, { ...O, str: true }));
    if (!/Por metro gana menos: \$10\.800 contra \$13\.300 por m²\./.test(strq) || !strq.includes(CMP_CHARLA_COPY.zonaStr)) F(`§31 · puntos 4 y 9 · en renta corta el porqué no habla del ingreso por metro: «${strq}»`);
  }
  // 7 · la secuencia exacta del teléfono: la pregunta de cuál, sola.
  const sec = soloLaAclaracion([{ p: "tres_cual" }, { p: "duda" }, { p: "donde_mapa" }]);
  if (JSON.stringify(sec) !== JSON.stringify([{ p: "tres_cual" }])) F(`§31 · punto 7 · «¿De cuál te cuento?» sale con la duda o el respaldo (${JSON.stringify(sec)})`);
  if (soloLaAclaracion([{ p: "tema_comision" }, { p: "duda" }])) F(`§31 · punto 7 · sin pregunta de cuál, se recorta una respuesta`);
  // 7 · lo que deja el lector (la ficha con una pregunta y un depto sin número): la duda antes, el retome y el respaldo después, y los
  // botones del guion pisando los de elegir. Queda la pregunta de cuál, con sus botones, y el retome no cuenta como hecho.
  {
    const pa0 = enGuion.preguntaAbierta;
    const e7: EstadoConversacion = { ...enGuion, modo: "guion", guionRetomado: pa0?.tipo === "dato" ? pa0.clave : undefined };
    const ops = [1, 2, 3].map((i) => ({ id: `tres:hablar:${i}`, texto: `El ${i}` }));
    const b7 = { partes: [{ p: "duda", pregunta: "¿por qué?", sobre: null }, { p: "tres_cual", d: { n: 3 } }, { p: "retoma_guion", d: {} }, { p: "donde_mapa" }] as Parameters<typeof unaSolaRespuesta>[2]["partes"], opciones: [{ id: "g", texto: "Con contrato" }], campo: "renta" as const, aclara: { pa: null, opciones: ops, campo: null } };
    unaSolaRespuesta(e7, enGuion, b7);
    if (b7.partes.map((x) => x.p).join("+") !== "tres_cual") F(`§31 · punto 7 · con la duda antes, «¿De cuál te cuento?» no sale sola (${b7.partes.map((x) => x.p).join("+")})`);
    if (b7.opciones.map((o) => o.id).join() !== ops.map((o) => o.id).join() || b7.campo || e7.preguntaAbierta) F(`§31 · punto 7 · tras «¿De cuál te cuento?» quedan los botones o el campo del guion`);
    if (e7.guionRetomado !== enGuion.guionRetomado || e7.modo !== "libre") F(`§31 · punto 7 · el retome sacado queda contado como hecho`);
  }
  // 7 · en vivo, con sus 3 a la vista: una respuesta a otra cosa de la frase no acompaña a «¿De cuál te cuento?», y los botones son los de elegir.
  {
    const U3 = ctx.universo.slice(0, 3);
    const conSus3 = { ...enGuion, mirando: { ...enGuion.mirando, tres: U3.map((x) => x.id) } };
    const rv = decidir(conSus3, { tipo: "dice", texto: "¿cuánto se arrienda y qué comisión cobras?" }, ctx);
    const ps = rv.decision.partes.map((x) => x.p);
    if (ps.join("+") !== "tres_cual" || !rv.decision.opciones.every((o) => o.id.startsWith("tres:hablar:"))) F(`§31 · punto 7 · con sus 3, «¿cuánto se arrienda y qué comisión cobras?» trae más que la pregunta de cuál (${ps.join("+")} · ${rv.decision.opciones.map((o) => o.texto).join(", ")})`);
    // 8 · entre los deptos a la vista, por su precio: es ese depto, no un monto.
    const pr = Math.round(U3[1].precioUF);
    const cl = clasificar(`¿cuánto se arrienda el de uf ${pr}?`, conSus3, ctx.uf, deptosEnPantalla(conSus3, ctx));
    if (cl.sobreDepto?.id !== U3[1].id || cl.datos.pieUF != null) F(`§31 · punto 8 · entre sus 3, «el de uf ${pr}» no es ese depto (${JSON.stringify({ sobre: cl.sobreDepto, datos: cl.datos })})`);
    const rp = decidir(conSus3, { tipo: "dice", texto: `¿cuánto se arrienda el de ${pr.toLocaleString("es-CL")}?` }, ctx);
    if (rp.decision.partes.some((x) => x.p === "duda" || x.p === "tres_cual" || x.p === "guion")) F(`§31 · puntos 7 y 8 · «el de ${pr.toLocaleString("es-CL")}» entre sus 3 no se contesta por código (${rp.decision.partes.map((x) => x.p).join("+")})`);
  }
  // 10 · «dejé tu pregunta anotada», sola: sin otras burbujas, sin botones ni sugerencias.
  {
    const rd = decidir(enGuion, { tipo: "dice", texto: "¿qué pasa si me cambio de trabajo?" }, ctx);
    const pd = rd.decision.partes.find((x): x is Extract<typeof x, { p: "duda" }> => x.p === "duda") ?? { p: "duda" as const, pregunta: "¿qué pasa si me cambio de trabajo?", sobre: null };
    const sola = soloSinRespuesta(rd.estado, { ...rd.decision, partes: [{ p: "tres_cual", d: { n: 3 } }, pd, { p: "donde_mapa" }] as typeof rd.decision.partes, opciones: [{ id: "x", texto: "Con contrato" }] }, pd, 40);
    if (sola.mensajes.length !== 1 || (sola.mensajes[0] as { texto?: string }).texto !== DUDA_SIN_RESPUESTA || sola.opciones.length || sola.campo || sola.sugerencias.length) F(`§31 · punto 10 · «dejé tu pregunta anotada» no sale sola (${sola.mensajes.length} mensajes · ${sola.opciones.length} botones)`);
  }

  // ── el cableado ──
  const ruta = leer("src/app/api/asesoria/conversar/route.ts");
  const iPlan = ruta.indexOf("planComparar(ev, estado"), iLector = ruta.indexOf("await leerFrase("), iSembrar = ruta.indexOf("sembrarDesdeFila(estado"), iHuella = ruta.indexOf("const huellaAntes = huellaPerfil(");
  if (iPlan < 0 || iLector < 0 || iPlan > iLector) F(`§31 · la ruta no decide comparar antes del lector (gastaría modelo)`);
  if (!/if \(planC\) \{[^]*?return listo\(respuestaComparar\(planC, estado, cols, \{ str: pantalla\?\.str \?\? false, pie, plazo,/.test(ruta) || !/if \(r\) \{ cols = r\.cols; plazo = r\.plazo; pie = r\.pie; \}/.test(ruta)) F(`§31 · la ruta no contesta comparar con respuestaComparar y las condiciones de la vista`);
  if (!/if \(res\.sinRespuesta \|\| !res\.respuesta\) return listo\(soloSinRespuesta\(r\.estado, r\.decision, parteDuda, ctx\.puntoMuertoS\)\);/.test(ruta) || /res\.respuesta \|\| DUDA_SIN_RESPUESTA/.test(ruta)) F(`§31 · punto 10 · la ruta no deja sola la respuesta sin respuesta`);
  if (!/const planC = planComparar\(ev, estado, pantalla\?\.ids \?\? null, aLaVista\);/.test(ruta)) F(`§31 · punto 8 · la ruta no le pasa a la comparación los precios de sus 3`);
  const dec = leer("src/lib/franco-conversa/base/decidir.ts");
  // ⚠ ACTA (10-dic-2026, tanda 3): opcionesDelMensaje ya no recibe ctx ni lo dicho (no retoma el depto: quita sus botones).
  if (!/opcionesDelMensaje\(e, b\);\s*unaSolaRespuesta\(e, e0, b\);/.test(dec)) F(`§31 · punto 7 · decidir no deja una sola respuesta al final del turno`);
  const iQuieto = ruta.indexOf("quietoTrasComparar(ev, estado, ctx.puntoMuertoS)");
  if (iQuieto < 0 || iQuieto > iLector || !/if \(quietoCmp\) return listo\(quietoCmp\);/.test(ruta)) F(`§31 · punto 2 · la ruta no calla el reloj quieto tras la comparación`);
  if (!/columnasDelServidor\(admin, p, /.test(ruta) || !/pantallaCmpValida\(b\.pantalla\)/.test(ruta)) F(`§31 · las cifras de la comparación no salen del servidor`);
  // ⚠ ACTA 15-dic-2026 (paso 5, Afinar; decisión 5 de Fabrizio: «lo que se afina en la página lo sabe Franco»): con sesión la ruta lee la
  // fila en cada turno; la siembra sigue siendo una sola vez (sin perfilLeido) y lo afinado después se vuelve a sembrar. Lo vigila además
  // el tier MI-PERFIL §8.
  if (iSembrar < 0 || iHuella < 0 || iSembrar > iHuella || !/if \(user\) \{[^]*?if \(!estado\.perfilLeido\) sembrarDesdeFila\(estado, fila\);\s*else if \(resembrarAfinado\(estado, fila\)\)/.test(ruta)) F(`§31 E · la ruta no siembra el perfil guardado antes de la huella`);
  const srv = leer("src/lib/franco-conversa/comparar-mapa-servidor.ts");
  const valida = cuerpoDe(srv, "export function pantallaCmpValida(");
  if (/precio|arriendo|flujo|rinde|score|veredicto/i.test(valida)) F(`§31 B · el contexto de la pantalla trae cifras: el servidor tiene que recalcularlas`);
  const colsSrv = srv.slice(srv.indexOf("export async function columnasDelServidor("));
  if (!/from\("avisos_evaluados"\)/.test(colsSrv)) F(`§31 B · las columnas no se leen de avisos_evaluados`);
  if (!/const fuente = fuenteCifras\(p\);/.test(colsSrv) || !/\(\(e\.combos as Record<string, unknown> \| null\) \?\? \{\}\)\[fuente\.clave\]/.test(colsSrv) || /p\.pie === 20 \?/.test(colsSrv) || /if \(p\.str\) return null/.test(colsSrv)) F(`§31 · puntos 4 y 5 · el servidor no saca las cifras de la vista (noche o combinación) o deja «—» por el pie o la renta corta`);
  const conv = leer("src/app/explorar/asesoria/conversacion.tsx");
  if (!/pantalla: \{ comparando: extra\?\.comparando \?\? cbRef\.current\.comparando \}/.test(conv)) F(`§31 B · la conversación no manda la comparación abierta`);
  if (!/const base = sinBloquesViejos\(base0, nuevos\);/.test(conv) || !/hilo: \[\.\.\.base, \.\.\.nuevos\]/.test(conv)) F(`§31 · punto 3 · el hilo no reemplaza el bloque viejo de la comparación`);
  if (!/if \(!p\.activa \|\| !armado \|\| enviando \|\| !gRef\.current\.estado \|\| claveDepto \|\| p\.pausaQuieto\) return;/.test(conv)) F(`§31 · punto 2 · el reloj quieto corre mientras el mapa compara`);
  if (!/x\.m\.tipo === "comparacion_mapa"[^]{0,400}<TarjetaComparacionMapa m=\{x\.m\} alAbrir=\{alAbrirComparacion\}/.test(conv)) F(`§31 A · el hilo no dibuja la tabla con «Abrir la comparación»`);
  const ase = leer("src/app/explorar/asesoria/asesoria.tsx");
  const aseF = ase.slice(ase.indexOf("export function Asesoria("));
  if (!/if \(bloqueCmpEnHilo\(cv\.hilo, c\.ids\)\) return;\s*void cv\.enviar\(\{ tipo: "comparo" \}/.test(aseF)) F(`§31 A · la pantalla no avisa «comparo» al abrir la comparación, o lo avisa aunque sus deptos ya tengan bloque (punto 3)`);
  if (!/if \(!cv\.listo \|\| cv\.enviando\) \{ guardarCmpPendiente\(almacen\(\), p\.comparando\); return; \}/.test(aseF) || !/const c = leerCmpPendiente\(almacen\(\)\);\s*if \(!c\) return;\s*borrarCmpPendiente\(almacen\(\)\);\s*mandarCmp\(c\);/.test(aseF)) F(`§31 · punto 6 · la comparación hecha antes de la conversación no queda pendiente o no se manda`);
  if (!/pausaQuieto: !!p\.comparandoActivo/.test(aseF)) F(`§31 · punto 2 · Asesoria no pausa el reloj quieto mientras se compara`);
  // ⚠ ACTA (10-dic-2026, tanda 2, punto 5): el comando lleva \`agregar\` (sumar a la comparación abierta).
  // ⚠ ACTA (11-dic-2026, el identificador, revisión del paso 3): la pantalla responde si pudo; si no, la conversación lo dice (§8 de
  // COMPARAR-MAPA fija el aviso). El comando sigue llegando con sus ids y «agregar».
  if (!/c\.tipo === "comparar"\) \{[^]{0,300}p\.alComparar\?\.\(c\.ids, c\.agregar === true\)/.test(ase)) F(`§31 C · el comando «comparar» no llega al mapa (con «agregar»)`);
  if (!/comparando: p\.comparando/.test(ase)) F(`§31 B · Asesoria no le pasa la comparación a la conversación`);
  const exp = leer("src/app/explorar/explorar-cliente.tsx");
  if (!/comparando=\{comparandoChat\} comparandoActivo=\{eligiendoCmp \|\| verComparar\}/.test(exp) || !/alComparar=\{compararDesdeFranco\}/.test(exp) || !/tasa: filtros\.tasa \?\? null/.test(exp)) F(`§31 · el mapa no conecta la comparación con Franco (con la tasa y el modo comparar)`);
  // ⚠ ACTA (11-dic-2026, el identificador, revisión del paso 3): compararDesdeFranco es asíncrona (trae del servidor los deptos que la
  // pantalla no tiene) y decide con planCompararDesdeFranco; las mismas tres salidas, ahora sobre `plan`.
  const desde = cuerpoDe(exp, "const compararDesdeFranco = async (ids: string[], agregar = false): Promise<boolean> =>");
  // «Compáralo con otro» con la comparación abierta: el mapa vuelve con los mismos marcados y la franja pide otro depto (tanda 2, punto 5).
  if (!/if \(agregar && plan\.ids\.length < COMPARAR_MAPA_MAX\) \{ setArmandoCmp\(false\); setMarcados\(plan\.ids\); setVerComparar\(false\); return true; \}/.test(desde)) F(`§31 C · «agregar» no deja el mapa con los marcados esperando otro depto`);
  if (!/if \(sinCuenta\) \{ pedirRegistro\("comparar", null\); return true; \}/.test(desde) || !/if \(plan\.tipo === "elegir"\) \{ setMarcados\(\[\]\); setVerComparar\(false\); setArmandoCmp\(true\); return true; \}/.test(desde)) F(`§31 C · desde Franco, sin cuenta no pide la cuenta o sin ids no deja el mapa eligiendo`);
  return fallas;
}
