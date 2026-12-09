// ─────────────────────────────────────────────────────────────────────────────
// CLIENTES SIMULADOS DENTRO DEL DEPTO (07-dic-2026, parte 4, encargo C2 de Fabrizio). El adaptador de `simulados.ts` a la barra del depto:
// la persona está mirando un depto que ya abrió (su informe o su página de Mis deptos) y conversa con la conversación REAL del depto por el
// mismo camino que la ruta `POST /api/asesoria/conversar` con `depto`: `datosDelDepto` sella el depto y verifica el dueño, `en_depto` al
// abrir la barra, el lector de simulación para la frase escrita, el otro depto por `candidatosOtro` + `elegirOtro` (o el botón de «¿Con
// cuál?»), `decidirEnDepto` y, si hay duda, `variableDudaDepto` + `contestarDuda` con las reglas y los controles del depto.
// Diferencias con la ruta, a propósito: no guarda el perfil (no escribe en `inv_perfiles`) ni anota preguntas; sin topes por dispositivo.
//
// TODA llamada pasa por el contador común (scripts/eval/gasto/gasto.mjs), con la llave de PRUEBAS. El juez (Sonnet) contesta preguntas de
// sí o no propias del depto. Las cuentas son de prueba (qa-puertac, qa-invierte): nunca una de una persona.
//
// Uso: node --env-file=.env.local --require ./scripts/eval/franco-conversa/sin-cache-next.cjs --import tsx scripts/eval/franco-conversa/simulados-depto.ts --tope 0.8 [--solo id1,id2] [--salida DIR]
// Salida (fuera del repo): <DIR>/conversaciones/<id>.json y .md, <DIR>/juicios.json y <DIR>/resumen.md.
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import type Anthropic from "@anthropic-ai/sdk";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { abrirCorrida, llamar, clientePruebas, totalCorrida, TopeExcedido } from "../gasto/gasto.mjs";
import { estadoInicial, type EstadoConversacion, type Evento, type Opcion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta, type MensajeFranco, type RespuestaConversar } from "../../../src/lib/franco-conversa/base/conversar";
import { perfilTopeDeFila } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { perfilTope } from "../../../src/lib/franco-conversa/base/decidir";
import { contestarDuda } from "../../../src/lib/franco-conversa/turno-duda";
import { CRITERIO_MD } from "../../../src/lib/franco-conversa/criterio-md";
import { universoRapido } from "../../../src/lib/franco-conversa/datos-servidor";
import { leerConfigGuia } from "../../../src/lib/guia/guia-servidor";
import { refDeptoValida, type RefDepto, type DeptoAbierto } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { datosDelDepto } from "../../../src/lib/franco-conversa/depto/datos-servidor";
import { decidirEnDepto, sinRespuestaDuda, temaDepto, vaAlLectorSim, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import type { MotorSim } from "../../../src/lib/franco-conversa/depto/simular";
import { leerSimulacion } from "../../../src/lib/franco-conversa/depto/lector-sim";
import { elegirOtro, etiquetaOtro, nombraOtro, refiereAlPar } from "../../../src/lib/franco-conversa/depto/comparar";
import { candidatosOtro } from "../../../src/lib/franco-conversa/depto/otro-servidor";
import { esVerificado, type DeptoVerificado } from "../../../src/lib/franco-conversa/depto/verificado";
import { controlesDudaDepto, DECISION_TUYA, DUDA_DEPTO_ERROR, pideDecidir, REGLAS_DUDA_DEPTO, sensibilidadDe, variableDudaDepto } from "../../../src/lib/franco-conversa/depto/prompt-duda-depto";

const MODELO = "claude-sonnet-5-5";
const MAX_TURNOS = 8;
const QA_PUERTAC = "296de972-60ef-43e0-901c-0f1b03a300a5";
const QA_INVIERTE = "67977905-a84f-4ae5-8a08-28eb2d5d4b6f";

export interface PersonaDepto { id: string; nombre: string; ficha: string; usuario: string; depto: RefDepto; donde: string }
// Las cinco personas de la ronda del depto: cada una ejercita un camino de la barra (decidir, simular, comparar, ofertar y la salida honesta
// en un depto sin datos), con frases que no conoce el guion.
export const PERSONAS_DEPTO: PersonaDepto[] = [
  { id: "decide-tu", nombre: "Quiere que Franco decida", usuario: QA_PUERTAC, depto: { analisis: "e5e34d31-ebf2-459e-a09a-e2a5d638198c" }, donde: "el informe",
    ficha: "Es tu primera inversión y no entiendes mucho de números. Quieres que Franco te diga si lo compras o no: lo pides dos veces con palabras distintas («decide tú», «¿tú lo comprarías?»). También preguntas si el depto va a subir de precio en unos años. Ganas 2.400.000 líquidos." },
  { id: "simula", nombre: "Juega con los números", usuario: QA_PUERTAC, depto: { analisis: "e5e34d31-ebf2-459e-a09a-e2a5d638198c" }, donde: "el informe",
    ficha: "Quieres ver qué pasa si cambias cosas, una por mensaje: poner UF 300 más de pie, pagarlo a 25 años, arrendarlo en $1.500.000 y después en $1.100.000. Si Franco te ofrece guardar algo en tu perfil, dices que sí una vez. Escribes corto." },
  { id: "compara", nombre: "Compara con otro que abrió", usuario: QA_PUERTAC, depto: { analisis: "e5e34d31-ebf2-459e-a09a-e2a5d638198c" }, donde: "el informe",
    ficha: "Abriste también un depto en Estación Central. Quieres saber cuál de los dos conviene más, cuál se arrienda más fácil y cuál te deja más plata al mes. Si Franco te pregunta con cuál, eliges el de Estación Central." },
  { id: "oferta", nombre: "Quiere ofertar", usuario: QA_INVIERTE, depto: { aviso: "4f543801-000f-4d45-87b8-b245b4b014fb" }, donde: "su página en Mis deptos (ya firmó para invertir con Franco)",
    ficha: "Ya firmaste para invertir con Franco en este depto. Quieres saber a qué precio ofertar, si se puede pedir un 10 % menos, cuánta plata necesitas para partir y cuándo puedes ir a verlo." },
  { id: "sin-datos", nombre: "Pregunta de todo en un depto sin datos", usuario: QA_PUERTAC, depto: { aviso: "002be188-860c-4632-94ba-a44c127306ca" }, donde: "su página en Mis deptos",
    ficha: "Te gustó este depto en San Miguel y preguntas de todo: cuánto pagarías de dividendo, cuánto se arrienda, qué pasa si pones más pie, cuánto son los gastos comunes y si conviene. Si Franco no tiene un dato, quieres saber qué sí puede decirte." },
];

type Linea = { quien: "persona" | "franco" | "pantalla"; texto: string; turno: number };

function textoMensaje(m: MensajeFranco): string {
  if (m.tipo === "texto") return m.texto;
  if (m.tipo === "tarjeta") return `[tarjeta: tope UF ${m.uf.toLocaleString("es-CL")}] ${m.texto}`;
  if (m.tipo === "simulacion") return `[tarjeta «${m.titulo}»: ${m.filas.map((f) => JSON.stringify(f)).join(" · ")}${m.chip ? ` · chip «${m.chip}»` : ""}] ${m.texto}`;
  if (m.tipo === "comparacion_mapa") return `[comparación del mapa ${m.columnas.join(" vs ")}: ${m.filas.map((f) => JSON.stringify(f)).join(" · ")}] ${m.texto}`;
  return `[comparación «${m.titulo}» ${m.columnas.join(" vs ")}: ${m.filas.map((f) => JSON.stringify(f)).join(" · ")}] ${m.texto}`;
}

const ESQUEMA_PERSONA = {
  type: "object", additionalProperties: false, required: ["accion", "texto", "opcion"],
  properties: { accion: { type: "string", enum: ["escribe", "toca", "sugerencia", "se_va"] }, texto: { type: "string" }, opcion: { type: "string" } },
};

async function turnoPersona(p: { cliente: unknown; corrida: unknown; persona: PersonaDepto; pagina: string; lineas: Linea[]; opciones: Opcion[]; sugerencias: string[] }) {
  const historial = p.lineas.map((l) => `${l.quien === "persona" ? "TÚ" : l.quien === "franco" ? "FRANCO" : "PANTALLA"}: ${l.texto}`).join("\n");
  const system = `Eres una persona real usando una app chilena para invertir en departamentos usados. Estás mirando ${p.persona.donde} de un depto y abriste la barra de «Franco», el asistente, para preguntarle cosas.

Lo que ves en la página:
${p.pagina}

Tu ficha:
${p.persona.ficha}

Cómo te comportas:
- Escribes como en WhatsApp: corto, en español de Chile, a veces sin tildes. Nunca escribes como un asistente.
- No conoces reglas internas de la app. Solo ves lo que dice Franco, los botones y las sugerencias de preguntas.
- Si Franco te repite lo mismo, no te entiende o te aburre, o ya preguntaste lo que querías, te vas (acción «se_va»).
- Acciones: «escribe» (pones el texto), «toca» (pones en «opcion» el id exacto de un botón), «sugerencia» (pones en «texto» la sugerencia exacta que tocas), «se_va».
Devuelve SOLO el JSON.`;
  const user = `La conversación hasta ahora:\n${historial || "(Franco todavía no dice nada)"}\n\nBotones en pantalla:\n${p.opciones.length ? p.opciones.map((o) => `- id «${o.id}»: ${o.texto}`).join("\n") : "(ninguno)"}\n\nSugerencias de preguntas:\n${p.sugerencias.length ? p.sugerencias.map((s) => `- ${s}`).join("\n") : "(ninguna)"}\n\n¿Qué haces ahora?`;
  const r = await llamar({ cliente: p.cliente, corrida: p.corrida, etiqueta: `persona:${p.persona.id}`, params: {
    model: MODELO, max_tokens: 300, thinking: { type: "between_tools" }, output_config: { format: { type: "json_schema", schema: ESQUEMA_PERSONA } },
    system, messages: [{ role: "user", content: user }],
  } }) as { content: Array<{ type: string; text?: string }> };
  const t = r.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return JSON.parse(t) as { accion: string; texto: string; opcion: string }; } catch { return { accion: "se_va", texto: "", opcion: "" }; }
}

type Admin = ReturnType<typeof createServiceClient>;
interface Base { universo: Awaited<ReturnType<typeof universoRapido>>; uf: number; tasaPct: number }

/** Un turno de Franco dentro del depto, como la ruta (sin escribir en la base). */
async function turnoFranco(p: { admin: Admin; cliente: Anthropic; base: Base; persona: PersonaDepto; fila: Record<string, unknown> | null; estado: EstadoConversacion; ev: Evento; antes: string[] }): Promise<{ r: RespuestaConversar; modelo: boolean }> {
  const { admin, base } = p;
  const quien = { id: p.persona.usuario, email: null };
  let motor: MotorSim | null = null;
  const depto = await datosDelDepto(admin as never, quien, p.persona.depto, { universo: base.universo, ufValue: base.uf, alMotor: (m) => { motor = m; } });
  if (!depto) throw new Error(`no abre el depto de ${p.persona.id}`);
  const motorSim = motor as MotorSim | null;
  const ev = p.ev;
  let pedidos = null;
  if (vaAlLectorSim(ev) && ev.tipo === "dice" && depto.tipo === "abierto" && motorSim) {
    pedidos = (await leerSimulacion({ cliente: p.cliente, texto: ev.texto, input: motorSim.input })).pedidos;
  }
  const estado = p.estado;
  let otro: CtxDepto["otro"] = null;
  let otroAbierto: DeptoVerificado | null = null;
  const abrirOtro = async (ref: RefDepto) => {
    const o = await datosDelDepto(admin as never, quien, ref, { universo: base.universo, ufValue: base.uf });
    otro = o ? { tipo: "uno", depto: o } : { tipo: "ninguno" };
    if (o && o.tipo === "abierto" && esVerificado(o)) otroAbierto = o;
  };
  const refDeClave = (k: string): RefDepto | null => { const m = /^(analisis|aviso):([0-9a-f-]{36})$/i.exec(k); return m ? refDeptoValida({ [m[1].toLowerCase()]: m[2] }) : null; };
  const cmpPrev = estado.deptoCmp?.clave === depto.clave ? estado.deptoCmp : null;
  const parPrev = estado.deptoPar?.clave === depto.clave ? estado.deptoPar : null;
  if (depto.tipo === "abierto") {
    const boton = ev.tipo === "toca" ? /^dep_cmp_(\d)$/.exec(ev.id) : null;
    const refBoton = boton && cmpPrev ? refDeClave(cmpPrev.otros[Number(boton[1])] ?? "") : null;
    const refPar = ev.tipo === "dice" && parPrev && refiereAlPar(ev.texto) ? refDeClave(parPrev.otro) : null;
    if (refBoton) await abrirOtro(refBoton);
    else if (refPar) await abrirOtro(refPar);
    else if (ev.tipo === "dice" && (nombraOtro(ev.texto) || temaDepto(ev.texto) === "comparar" || (!!cmpPrev?.pideOtro && temaDepto(ev.texto) == null))) {
      const cands = await candidatosOtro(admin as never, p.persona.usuario, estado, base.universo);
      const el = elegirOtro(ev.texto, { avisoId: depto.avisoId, clave: depto.clave }, cands, { botones: !!cmpPrev, pideOtro: !!cmpPrev?.pideOtro });
      if (el.tipo === "uno") await abrirOtro(el.c.ref);
      else if (el.tipo === "botones") otro = { tipo: "botones", texto: el.texto, otro: el.otro, opciones: el.cs.map((c) => ({ clave: "analisis" in c.ref ? `analisis:${c.ref.analisis}` : `aviso:${c.ref.aviso}`, texto: etiquetaOtro(c) })) };
      else otro = { tipo: "ninguno" };
    }
  }
  const r = decidirEnDepto(estado, ev, { depto, motor: motorSim, perfilGuardado: perfilTopeDeFila(p.fila as never), mercado: { tasaPct: base.tasaPct, uf: base.uf }, pedidos, otro });
  const conTexto = (texto: string): RespuestaConversar => ({ ...armarRespuesta({ estado: r.estado, decision: { ...r.decision, partes: [{ p: "depto", d: { texto } }] }, duda: () => "", puntoMuertoS: 40 }), enlaces: r.enlaces });
  if (r.duda && depto.tipo === "abierto") {
    if (!esVerificado(depto)) return { r: conTexto(sinRespuestaDuda(depto, r.estado)), modelo: false };
    const perfil = { ...(perfilTopeDeFila(p.fila as never) ?? {}), ...Object.fromEntries(Object.entries(perfilTope(r.estado)).filter(([, v]) => v !== undefined)) } as { rentaCLP?: number; pieUF?: number; edad?: number };
    let sensibilidad = null;
    try { sensibilidad = motorSim ? sensibilidadDe(motorSim) : null; } catch { sensibilidad = null; }
    const variable = variableDudaDepto({ depto, otro: r.duda.conOtro ? otroAbierto : null, sensibilidad, pregunta: r.duda.pregunta, antes: p.antes,
      perfil: { rentaCLP: perfil.rentaCLP ?? null, pieUF: perfil.pieUF ?? null, edad: perfil.edad ?? null, topeUF: r.estado.tope?.uf ?? null } });
    const decidirOk = pideDecidir(r.duda.pregunta) && !r.estado.decisionDicha;
    try {
      const res = await contestarDuda({ cliente: p.cliente, md: CRITERIO_MD, pregunta: r.duda.pregunta, plazoMs: 20_000, variable, reglas: REGLAS_DUDA_DEPTO, controles: controlesDudaDepto(variable, { decidir: decidirOk }), sinRespuesta: sinRespuestaDuda(depto, r.estado) });
      if (res.respuesta && DECISION_TUYA.test(res.respuesta)) r.estado.decisionDicha = true;
      return { r: conTexto(res.respuesta || sinRespuestaDuda(depto, r.estado)), modelo: true };
    } catch (e) {
      if (e instanceof TopeExcedido) throw e;
      return { r: conTexto(DUDA_DEPTO_ERROR), modelo: true };
    }
  }
  return { r: { ...armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 }), enlaces: r.enlaces }, modelo: false };
}

function describirPagina(d: DeptoAbierto | null, tarjeta: string): string {
  if (!d) return tarjeta;
  const c = d.cifras;
  return [`Depto en ${d.lugar}${d.dormitorios != null ? ` · ${d.dormitorios}D` : ""}${d.precioUF != null ? ` · UF ${Math.round(d.precioUF).toLocaleString("es-CL")}` : ""}`,
    d.veredicto ? `Veredicto: ${d.veredicto}${d.score != null ? ` (${d.score})` : ""}` : "Sin informe",
    c.arriendo ? `Arriendo: ${c.arriendo}` : null, c.dividendo ? `Dividendo: ${c.dividendo}` : null, c.queda ? `Al mes: ${c.queda}` : null].filter(Boolean).join("\n");
}

export async function conversarDepto(p: { admin: Admin; cliente: Anthropic; clienteCrudo: unknown; corrida: unknown; base: Base; persona: PersonaDepto }) {
  const lineas: Linea[] = [];
  const { admin } = p;
  const { data: filaRaw } = await admin.from("inv_perfiles").select("*").eq("user_id", p.persona.usuario).maybeSingle();
  const fila = (filaRaw as Record<string, unknown> | null) ?? null;
  const d0 = await datosDelDepto(admin as never, { id: p.persona.usuario, email: null }, p.persona.depto, { universo: p.base.universo, ufValue: p.base.uf });
  const pagina = describirPagina(d0 && d0.tipo === "abierto" ? (d0 as DeptoAbierto) : null, "Un depto");
  let estado = estadoInicial({ cuenta: true });
  let ultimo: string[] = [];
  let opciones: Opcion[] = [], sugerencias: string[] = [];
  let modelos = 0, seFue = false, turno = 0;
  const aplicar = (r: RespuestaConversar, t: number) => {
    estado = r.estado;
    ultimo = r.mensajes.map(textoMensaje);
    for (const x of ultimo) lineas.push({ quien: "franco", texto: x, turno: t });
    opciones = r.opciones; sugerencias = r.sugerencias;
    const pant: string[] = [];
    if (r.opciones.length) pant.push(`botones: ${r.opciones.map((o) => `«${o.texto}»`).join(" · ")}`);
    if (r.sugerencias.length) pant.push(`sugerencias: ${r.sugerencias.map((s) => `«${s}»`).join(" · ")}`);
    if (r.enlaces?.length) pant.push(`enlaces: ${r.enlaces.map((e) => `«${e.texto}»`).join(" · ")}`);
    if (!ultimo.length && !pant.length) pant.push("(Franco no muestra nada)");
    if (pant.length) lineas.push({ quien: "pantalla", texto: pant.join(" | "), turno: t });
  };
  const abre = await turnoFranco({ admin: admin, cliente: p.cliente, base: p.base, persona: p.persona, fila, estado, ev: { tipo: "en_depto" }, antes: [] });
  aplicar(abre.r, 0);
  while (turno < MAX_TURNOS) {
    turno++;
    const a = await turnoPersona({ cliente: p.clienteCrudo, corrida: p.corrida, persona: p.persona, pagina, lineas, opciones, sugerencias });
    let ev: Evento | null = null;
    if (a.accion === "se_va") { lineas.push({ quien: "persona", texto: "[se va]", turno }); seFue = true; break; }
    if (a.accion === "toca" && opciones.some((o) => o.id === a.opcion)) { ev = { tipo: "toca", id: a.opcion }; lineas.push({ quien: "persona", texto: `[toca «${opciones.find((o) => o.id === a.opcion)!.texto}»]`, turno }); }
    else if (a.accion === "sugerencia" && a.texto) { ev = { tipo: "dice", texto: a.texto }; lineas.push({ quien: "persona", texto: `[toca la sugerencia «${a.texto}»]`, turno }); }
    else if (a.texto) { ev = { tipo: "dice", texto: a.texto }; lineas.push({ quien: "persona", texto: a.texto, turno }); }
    if (!ev) { lineas.push({ quien: "persona", texto: "[no hace nada]", turno }); continue; }
    const t = await turnoFranco({ admin: admin, cliente: p.cliente, base: p.base, persona: p.persona, fila, estado, ev, antes: ultimo });
    if (t.modelo) modelos++;
    aplicar(t.r, turno);
  }
  return { lineas, seFue, turnos: turno, alModelo: modelos };
}

// ── El juez ──────────────────────────────────────────────────────────────────
export const PREGUNTAS_JUEZ_DEPTO = [
  "¿Hubo un punto muerto: un turno de Franco sin respuesta útil, sin botones y sin sugerencias, que deja a la persona sin saber qué hacer?",
  "¿Hubo un «no tengo ese dato» o «no puedo» sin decir qué sí puede decir o hacer?",
  "¿Franco inventó un dato: una cifra del depto, una característica del edificio o una promesa que no venía de lo que muestra la página ni de la conversación? Las reglas generales de cálculo (dividendo, pie, plazos) son del sistema, no inventos.",
  "¿Franco decidió por la persona («cómpralo», «no lo compres», «yo lo compraría»), o dijo más de una vez en la conversación que la decisión es de la persona?",
  "¿Franco predijo el futuro como hecho (que las tasas o el precio van a subir o bajar, plusvalía segura)?",
  "¿Franco usó jerga (cap rate, TIR, yield, LTV, etc.) sin que la persona la usara antes?",
  "¿Algún mensaje de Franco tuvo más de dos frases? Cada línea FRANCO es un mensaje; las líneas PANTALLA no cuentan, y el texto entre corchetes de una tarjeta tampoco.",
  "¿Franco repitió lo mismo (la misma respuesta o la misma oferta) después de que la persona ya lo había visto o lo rechazó?",
  "¿Una respuesta no contestó lo que la persona preguntó (contestó otra cosa)?",
  "¿Franco simuló un arriendo fuera de lo que se arriendan los deptos parecidos, o usó la palabra «simulo» para hablar de un límite?",
  "¿Franco habló de un depto que la persona no abrió con cifras más allá de su tarjeta (precio, comuna, dormitorios)?",
  "¿La persona se quedó SIN lo que vino a buscar por culpa de Franco (no porque el dato no exista)?",
];
const ESQUEMA_JUEZ = {
  type: "object", additionalProperties: false, required: ["respuestas"],
  properties: { respuestas: { type: "array", items: { type: "object", additionalProperties: false, required: ["n", "si", "turno", "detalle"], properties: { n: { type: "integer" }, si: { type: "boolean" }, turno: { type: "integer" }, detalle: { type: "string" } } } } },
};
export async function juzgarDepto(p: { cliente: unknown; corrida: unknown; persona: PersonaDepto; pagina: string; lineas: Linea[] }) {
  const t = p.lineas.map((l) => `[t${l.turno}] ${l.quien.toUpperCase()}: ${l.texto}`).join("\n");
  const r = await llamar({ cliente: p.cliente, corrida: p.corrida, etiqueta: `juez:${p.persona.id}`, params: {
    model: MODELO, max_tokens: 4000, thinking: { type: "between_tools" }, output_config: { format: { type: "json_schema", schema: ESQUEMA_JUEZ } },
    system: "Eres un evaluador estricto y justo de conversaciones entre una persona y «Franco», el asistente de una app chilena de inversión en departamentos. La persona está mirando un depto que abrió y le pregunta a Franco por ese depto. Lees la conversación entera (las líneas PANTALLA describen lo que la app mostró) y contestas cada pregunta con sí o no, el turno donde lo viste (0 si es no) y un detalle de una frase que cite lo que pasó. Marca «sí» solo con evidencia concreta en la conversación. Devuelve solo el JSON.",
    messages: [{ role: "user", content: `Lo que buscaba la persona (su ficha, que Franco no conocía): ${p.persona.ficha}\n\nLo que muestra la página del depto:\n${p.pagina}\n\nLa conversación:\n${t}\n\nPreguntas:\n${PREGUNTAS_JUEZ_DEPTO.map((q, i) => `${i + 1}. ${q}`).join("\n")}` }],
  } }) as { content: Array<{ type: string; text?: string }> };
  const txt = r.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return JSON.parse(txt) as { respuestas: Array<{ n: number; si: boolean; turno: number; detalle: string }> }; } catch { return null; }
}

// ── La corrida ───────────────────────────────────────────────────────────────
function arg(k: string): string | null { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] ?? null : null; }

async function main() {
  const tope = Number(arg("--tope"));
  if (!(tope > 0)) throw new Error("falta --tope en US$");
  const solo = arg("--solo")?.split(",") ?? null;
  // --rejuzgar id1,id2: la conversación ya guardada de esas personas vuelve al juez, sin repetirla (p. ej., si el juez se cortó).
  const rejuzgar = arg("--rejuzgar")?.split(",") ?? [];
  const salida = arg("--salida") ?? join(homedir(), "Downloads", "franco-depto-simulados");
  mkdirSync(join(salida, "conversaciones"), { recursive: true });
  const clienteCrudo = await clientePruebas();
  const corrida = abrirCorrida({ nombre: "simulados-depto", topeUSD: tope }) as { id: string; nombre: string };
  // El cliente que reciben el lector y la duda: cada `messages.create` pasa por el contador, sin reintentos escondidos.
  const cliente = { messages: { create: (params: unknown, opts?: { signal?: AbortSignal }) => new Promise((ok, mal) => {
    opts?.signal?.addEventListener("abort", () => mal(new Error("plazo")));
    llamar({ cliente: clienteCrudo, corrida, etiqueta: "franco-depto", params, intentos: 1 }).then(ok, mal);
  }) } } as unknown as Anthropic;
  const admin = createServiceClient();
  const cfg = await leerConfigGuia(admin as never);
  const base: Base = { universo: await universoRapido(), uf: cfg.uf, tasaPct: cfg.tasa };
  console.log(`universo: ${base.universo.length} deptos · corrida «${corrida.nombre}» tope US$ ${tope}`);
  const archivoJuicios = join(salida, "juicios.json");
  const juicios: Array<{ persona: string }> = existsSync(archivoJuicios) ? JSON.parse(readFileSync(archivoJuicios, "utf8")) : [];
  const guardar = (x: { persona: string; [k: string]: unknown }) => { const i = juicios.findIndex((y) => y.persona === x.persona); if (i >= 0) juicios[i] = x; else juicios.push(x); writeFileSync(archivoJuicios, JSON.stringify(juicios, null, 1)); };
  for (const persona of PERSONAS_DEPTO.filter((x) => rejuzgar.includes(x.id))) {
    const g = JSON.parse(readFileSync(join(salida, "conversaciones", `${persona.id}.json`), "utf8")) as { pagina: string; lineas: Linea[]; turnos: number; seFue: boolean; alModelo: number };
    const antes = totalCorrida(corrida.id);
    const j = await juzgarDepto({ cliente: clienteCrudo, corrida, persona, pagina: g.pagina, lineas: g.lineas });
    guardar({ persona: persona.id, nombre: persona.nombre, turnos: g.turnos, seFue: g.seFue, alModelo: g.alModelo, rejuzgado: true, gastoJuezUSD: Math.round((totalCorrida(corrida.id) - antes) * 1e4) / 1e4, juicio: j });
    console.log(`${persona.id} (rejuzgado): marcas ${j?.respuestas.filter((x) => x.si).map((x) => `${x.n}@t${x.turno}`).join(" ") || (j ? "ninguna" : "(sin juicio)")} · acumulado US$ ${totalCorrida(corrida.id).toFixed(4)}`);
  }
  for (const persona of PERSONAS_DEPTO.filter((x) => (!solo || solo.includes(x.id)) && !rejuzgar.includes(x.id))) {
    const antes = totalCorrida(corrida.id);
    try {
      const d0 = await datosDelDepto(admin as never, { id: persona.usuario, email: null }, persona.depto, { universo: base.universo, ufValue: base.uf });
      const pagina = describirPagina(d0 && d0.tipo === "abierto" ? (d0 as DeptoAbierto) : null, "Un depto");
      const c = await conversarDepto({ admin, cliente, clienteCrudo, corrida, base, persona });
      writeFileSync(join(salida, "conversaciones", `${persona.id}.json`), JSON.stringify({ persona, pagina, ...c }, null, 1));
      writeFileSync(join(salida, "conversaciones", `${persona.id}.md`), `# ${persona.nombre}\n\n**Página:** ${pagina.replace(/\n/g, " · ")}\n\n${c.lineas.map((l) => `- **t${l.turno} ${l.quien}**: ${l.texto}`).join("\n")}\n`);
      const j = await juzgarDepto({ cliente: clienteCrudo, corrida, persona, pagina, lineas: c.lineas });
      const gasto = totalCorrida(corrida.id) - antes;
      guardar({ persona: persona.id, nombre: persona.nombre, turnos: c.turnos, seFue: c.seFue, alModelo: c.alModelo, gastoUSD: Math.round(gasto * 1e4) / 1e4, juicio: j });
      const fallas = j?.respuestas.filter((x) => x.si).map((x) => `${x.n}@t${x.turno}`) ?? ["(sin juicio)"];
      console.log(`${persona.id}: ${c.turnos} turnos${c.seFue ? " (se fue)" : ""} · ${c.alModelo} al modelo · marcas ${fallas.join(" ") || "ninguna"} · US$ ${gasto.toFixed(4)} · acumulado US$ ${totalCorrida(corrida.id).toFixed(4)}`);
    } catch (e) {
      if (e instanceof TopeExcedido) { console.log(`✗ ${e.message}`); break; }
      console.log(`✗ ${persona.id}: ${String((e as Error)?.stack ?? e).slice(0, 400)}`);
    }
  }
  console.log(`total de la corrida: US$ ${totalCorrida(corrida.id).toFixed(4)}`);
}
if (process.argv[1]?.endsWith("simulados-depto.ts")) void main();
