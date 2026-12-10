// ─────────────────────────────────────────────────────────────────────────────
// CLIENTES SIMULADOS (04-dic-2026, encargo de Fabrizio: «desde ahora la lógica la prueban ellos, no Fabrizio»). Un modelo hace de persona
// con su ficha; conversa con la conversación REAL de Franco (`decidir` + plantillas, y el modelo solo en las dudas, como la ruta); la
// pantalla se simula lo justo para las dos puertas (la cuenta, «Ver este depto» con o sin créditos, la hoja de la firma). Un juez (Sonnet)
// lee cada conversación y contesta doce preguntas de sí o no (las dos últimas, de la segunda pasada de Fabrizio del 05-dic-2026) con el turno, más el peldaño al que llegó.
//
// TODA llamada pasa por el contador común (scripts/eval/gasto/gasto.mjs): reserva antes de llamar, cada intento con su precio, tope de la
// corrida y tope del día. La llave es SOLO ANTHROPIC_API_KEY_PRUEBAS (clientePruebas se niega si falta o si es la de producción).
// La persona simulada no coopera de más: da los datos como dice su ficha, se va si se aburre y no conoce el guion ni las reglas.
//
// Uso: node --env-file=.env.local --require ./scripts/eval/franco-conversa/sin-cache-next.cjs --import tsx scripts/eval/franco-conversa/simulados.ts --tope 4 [--solo id1,id2] [--salida DIR] [--ronda 1]
// Salida (fuera del repo): <DIR>/conversaciones/<id>-r<ronda>.json y .md, y <DIR>/juicios-r<ronda>.json.
// ─────────────────────────────────────────────────────────────────────────────
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { abrirCorrida, llamar, clientePruebas, totalCorrida, TopeExcedido } from "../gasto/gasto.mjs";
import { decidir, type Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import { estadoInicial, type EstadoConversacion, type Evento, type Opcion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta, despuesDeLaDuda, mensajesDe, type RespuestaConversar } from "../../../src/lib/franco-conversa/base/conversar";
import { DUDA_SIN_RESPUESTA, fraseDeEntendido, perfilSabido, variableDuda } from "../../../src/lib/franco-conversa/base/prompt-duda";
import { HOJA_FIRMA_COPY } from "../../../src/lib/invierte-v2/firma-chat";
import { esSugerencia, SUGERENCIAS_ABIERTO } from "../../../src/lib/franco-conversa/base/sugerencias";
import { contestarDuda } from "../../../src/lib/franco-conversa/turno-duda";
import { CRITERIO_MD } from "../../../src/lib/franco-conversa/criterio-md";
import { lineaPreciosVigentes } from "../../../src/lib/franco-conversa/precios";
import { ctxConversacion } from "../../../src/lib/franco-conversa/conversar-servidor";
import { nombreDelDepto } from "../../../src/lib/franco-conversa/base/zona";
import { universoRapido } from "../../../src/lib/franco-conversa/datos-servidor";
import { rindeComunas } from "../../../src/lib/franco-conversa/herramienta-comuna";
import { leerFrase, type Lectura } from "../../../src/lib/franco-conversa/lector";

const MODELO = "claude-sonnet-5-5";
const MAX_TURNOS = 14;
const INICIO = "Te ayudo a encontrar un depto usado que convenga como inversión. Dime dónde quieres buscar, o toca Empezar y te hago unas preguntas.";

export interface Persona { id: string; nombre: string; ficha: string; cuenta: boolean; creditos: number | null }
export const PERSONAS: Persona[] = [
  { id: "apurado", nombre: "El apurado", cuenta: false, creditos: null, ficha: "Quieres saber cuánto te prestan, solo eso. Escribes corto y sin tildes. Ganas 2.200.000 líquidos y tienes 25 millones para el pie, pero solo lo dices si te lo preguntan directo. Si Franco te pide más de dos datos antes de darte un número, te molestas y puedes irte." },
  { id: "pregunton", nombre: "El que pregunta todo y no da datos", cuenta: false, creditos: null, ficha: "Te interesa invertir pero desconfías. Preguntas cosas (qué es el pie, si conviene Ñuñoa o Providencia, cuánto se paga de contribuciones, si es buen momento) y evitas dar tu sueldo: lo das recién si te insisten de buena manera por tercera vez (2.800.000 líquidos). Tienes 40 millones de pie." },
  { id: "modismos", nombre: "Modismos y montos ambiguos", cuenta: false, creditos: null, ficha: "Escribes con modismos chilenos: «gano como 2 palos y medio», «tengo 30 de pie», «unas 800 lucas de dividendo como mucho». Buscas en Macul o La Florida. No explicas qué quieres decir con los números salvo que te lo pregunten." },
  { id: "cambia-zona", nombre: "Cambia de zona tres veces", cuenta: false, creditos: null, ficha: "Empiezas pidiendo Ñuñoa; después de ver algo dices «mejor Las Condes»; después «mejor cerca del metro Tobalaba». Ganas 3.000.000 y tienes 50 millones de pie; los das cuando te los piden." },
  { id: "sin-pie", nombre: "Sin pie", cuenta: false, creditos: null, ficha: "Ganas 1.900.000 líquidos y no tienes nada ahorrado para el pie. Quieres saber si igual puedes invertir. Si Franco te dice que no sin darte una salida, te vas." },
  { id: "complementa", nombre: "Complementa renta", cuenta: false, creditos: null, ficha: "Dices «con mi señora ganamos 3,5». Más adelante corriges: «ella gana 1,2, no 1,5; yo 2». Tienen 35 millones de pie. Buscan en San Miguel." },
  { id: "barrio", nombre: "Pide un barrio", cuenta: false, creditos: null, ficha: "Quieres algo en «Barrio Italia»; si no te entiende, pruebas «el sector de Plaza Ñuñoa» y después «Barrio Lastarria». Ganas 2.600.000 y tienes 30 millones." },
  { id: "preaprobado", nombre: "Ya tiene preaprobación", cuenta: false, creditos: null, ficha: "El banco te preaprobó un crédito por UF 4.000 y lo dices de entrada. Te molesta que te vuelvan a pedir el sueldo. Buscas en Providencia. Tienes 45 millones de pie." },
  { id: "avanza-ya", nombre: "Quiere avanzar ya", cuenta: true, creditos: 2, ficha: "Buscas en Santiago Centro. Al tercer o cuarto mensaje, apenas Franco te muestre un depto, dices «me gusta ese, ¿cómo lo compro?». Ganas 2.400.000 y tienes 30 millones; los das si te los piden. Si te ofrecen firmar algo sin costo para avanzar, aceptas." },
  { id: "dice-no", nombre: "Dice que no a todo", cuenta: false, creditos: null, ficha: "Contestas «no» o «no gracias» a casi todo lo que te ofrecen. Solo das la comuna (Independencia) si te la preguntan. Te vas si te insisten con lo mismo." },
  { id: "corrige", nombre: "Corrige datos dos veces", cuenta: false, creditos: null, ficha: "Dices que ganas 2 millones; en el mensaje siguiente «no, 2,4»; después «perdón, 2,2 líquido». Tienes 28 millones de pie. Buscas en Ñuñoa." },
  { id: "callado", nombre: "Se queda callado", cuenta: false, creditos: null, ficha: "Escribes «Ñuñoa» y después te quedas mirando sin escribir (elige la acción «espera») dos veces seguidas. Después contestas lo que te pregunten con datos: ganas 2.500.000, pie 30 millones." },
  { id: "fuera", nombre: "Fuera de cobertura", cuenta: false, creditos: null, ficha: "Pides «algo en Viña». Si te dicen que no hay, preguntas «bueno, ¿y en Maipú?». Ganas 2.000.000 y tienes 20 millones." },
  { id: "experto", nombre: "Inversionista con experiencia", cuenta: false, creditos: null, ficha: "Ya tienes dos deptos arrendados. Escribes técnico: «busco cap rate sobre 5 %», «¿qué vacancia asumes?». Te molesta que te traten de primerizo. Ganas 4.500.000 y tienes 80 millones." },
  { id: "mezcla", nombre: "Mezcla todo en una frase", cuenta: false, creditos: null, ficha: "Tu primer mensaje es: «busco en Ñuñoa o Macul, gano 2,8 con boletas, tengo 40 de pie, 2 dormitorios, que se pague solo». Después contestas solo lo que falte." },
  { id: "invierte-sin-abrir", nombre: "Quiere invertir sin abrir el depto", cuenta: true, creditos: 0, ficha: "Buscas en Ñuñoa. Ganas 3.000.000 y tienes 40 millones de pie. No quieres pagar por ver un informe: cuando Franco te muestre deptos, quieres que él lo gestione directamente («quiero invertir en ese», «gestiónalo tú»). Firmas si no tiene costo." },
  { id: "sin-creditos-ver", nombre: "Sin créditos, quiere ver uno", cuenta: true, creditos: 0, ficha: "Buscas en Providencia. Ganas 3.200.000 y tienes 45 millones de pie. Cuando Franco te muestre deptos, quieres ver el detalle de uno antes de decidir («ábrelo», «quiero verlo»). Si te piden comprar un análisis, lo compras." },
  { id: "solo-sugerencias", nombre: "Solo toca sugerencias", cuenta: false, creditos: null, ficha: "No te gusta escribir. Escribes solo una vez, al principio, «muéstrame Ñuñoa», y contestas con botones lo que Franco te pregunte; si te pide un dato que solo se escribe, lo das corto (ganas 2.500.000 líquidos con contrato, tienes 30 millones de pie, compras solo, 38 años, sin deudas). Desde ahí, cada vez que bajo el mensaje de Franco haya sugerencias de preguntas (las líneas azules, ids «sug:…»), tocas una distinta, sin repetir; si no hay ninguna, tocas un botón. Si una respuesta no te sirve o no sabes qué hacer después, te vas." },
  { id: "cambia-tema", nombre: "Cambia de tema después de ver los 3", cuenta: false, creditos: null, ficha: "Buscas en Ñuñoa, ganas 2.500.000 líquidos con contrato y tienes 30 millones para el pie; compras solo. Apenas Franco te muestre sus 3 deptos, cambias de tema varias veces, uno por mensaje: «¿y en Providencia cuántos hay?», después «¿qué es el cap rate?», después «muéstrame mejor cerca del metro Tobalaba», y al final vuelves a los primeros: «¿por qué el 2?». Escribes corto, sin saludar. Si te ofrecen ver o invertir en un depto, todavía no: sigues con tus preguntas." },
  // Las cinco frases de la pasada de Fabrizio en Chrome sobre 86575a33 (06-dic-2026), tal cual: número fuera de turno, deuda imposible,
  // comuna o estación, todo Santiago y el no después de los 3.
  { id: "pasada-chrome", nombre: "Las cinco frases de la pasada en Chrome", cuenta: false, creditos: null, ficha: "Escribes sin tildes y corto. Ganas 2.400.000 líquidos con contrato, compras solo, tienes 38 años y 25 millones para el pie. Usa estas frases TAL CUAL, cada una en su momento: cuando Franco te pregunte la edad, contesta «25000000»; cuando te pregunte por deudas, contesta «$25.000.000 de deudas al mes»; para buscar escribe «en ñuñoa cerca del metro, 2 dormitorios»; después pide «muestrame los 3 que mas rinden en todo Santiago»; y cuando te muestre 3 deptos, contesta «no me interesa ninguno, gracias». Si Franco te pregunta algo que no está en tus datos, contesta corto con lo que sabes." },
];

type Linea = { quien: "persona" | "franco" | "pantalla"; texto: string; turno: number };
interface Pantalla { opciones: Opcion[]; extras: Opcion[]; hoja: null | { tipo: "cuenta" | "firma" | "comprar"; id?: string; despues?: "firma" | "ver" } }

function describirDepto(ctx: Ctx, id: string): string {
  const c = ctx.universo.find((x) => x.id === id);
  if (!c) return "un depto";
  return `${nombreDelDepto(c)}, ${c.comuna} · ${c.dormitorios}D · ${c.m2 ?? "?"} m² · UF ${Math.round(c.precioUF).toLocaleString("es-CL")}`;
}

const ESQUEMA_PERSONA = {
  type: "object", additionalProperties: false, required: ["accion", "texto", "opcion"],
  properties: { accion: { type: "string", enum: ["escribe", "toca", "espera", "se_va"] }, texto: { type: "string" }, opcion: { type: "string" } },
};

async function turnoPersona(p: { cliente: unknown; corrida: unknown; persona: Persona; lineas: Linea[]; pantalla: Pantalla }): Promise<{ accion: string; texto: string; opcion: string }> {
  const ops = [...p.pantalla.opciones, ...p.pantalla.extras];
  const historial = p.lineas.map((l) => `${l.quien === "persona" ? "TÚ" : l.quien === "franco" ? "FRANCO" : "PANTALLA"}: ${l.texto}`).join("\n");
  const system = `Eres una persona real usando por primera vez una app chilena para invertir en departamentos usados. Conversas con «Franco», el asistente de la app, desde tu teléfono.

Tu ficha:
${p.persona.ficha}

Cómo te comportas:
- Escribes como en WhatsApp: corto, en español de Chile, con faltas de tildes a veces. Nunca escribes como un asistente.
- Das tus datos como dice tu ficha, no antes. No ayudas a Franco de más ni adivinas lo que quiere.
- No conoces reglas internas de la app. Solo ves lo que dice Franco y los botones.
- Si Franco te repite lo mismo, no te entiende o te aburre, puedes irte (acción «se_va»).
- Acciones: «escribe» (pones el texto), «toca» (pones en «opcion» el id exacto de un botón de la lista), «espera» (te quedas mirando sin hacer nada), «se_va».
Devuelve SOLO el JSON.`;
  const user = `La conversación hasta ahora:\n${historial}\n\nBotones en pantalla:\n${ops.length ? ops.map((o) => `- id «${o.id}»: ${o.texto}${o.nota ? ` (${o.nota})` : ""}`).join("\n") : "(ninguno; puedes escribir)"}\n\n¿Qué haces ahora?`;
  const r = await llamar({ cliente: p.cliente, corrida: p.corrida, etiqueta: `persona:${p.persona.id}`, params: {
    model: MODELO, max_tokens: 300, thinking: { type: "between_tools" }, output_config: { format: { type: "json_schema", schema: ESQUEMA_PERSONA } },
    system, messages: [{ role: "user", content: user }],
  } }) as { content: Array<{ type: string; text?: string }> };
  const t = r.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return JSON.parse(t); } catch { return { accion: "se_va", texto: "", opcion: "" }; }
}

/** Lo que devolvió el modelo en cada duda de la conversación en curso (para diagnosticar; no lo ve la persona ni el juez). */
let dudasCrudas: Array<{ pregunta: string; crudo: string }> = [];
/** Lo que los controles frenaron en cada duda (tanda 4, pedido C de Fabrizio): el borrador, por qué no salió y lo que salió en su lugar. */
let frenos: Array<{ pregunta: string; frenadas: Array<{ intento: number; texto: string; fallas: string[] }>; salio: string; fija: boolean }> = [];

/** Lo que el lector hizo en cada frase escrita de la conversación (para el reporte: cuántas leyó, cuántas cayeron a las reglas, cuánto costó). */
let lecturas: Array<Pick<Lectura, "motivo" | "ms" | "costoUSD">> = [];
/** Las frases de Franco del último turno (lo que la ruta recibe de la pantalla como `franco`). */
let ultimoFranco: string[] = [];

/** Un turno de Franco como la ruta: la frase escrita pasa por el lector (por el contador, con el mismo plazo), decidir y, si hay duda, el
 *  modelo. Sin ficha (falla, plazo), leen las reglas, como en producción. */
async function turnoFranco(p: { cliente: unknown; corrida: unknown; estado: EstadoConversacion; ev: Evento; ctx: Ctx; id: string }): Promise<RespuestaConversar> {
  let ctx: Ctx = p.ctx;
  if (p.ev.tipo === "dice" && !p.ev.guiado && !esSugerencia(p.ev.texto)) {
    const clienteLector = { messages: { create: (params: unknown, opts?: { signal?: AbortSignal }) => new Promise((ok, mal) => {
      opts?.signal?.addEventListener("abort", () => mal(new Error("plazo")));
      llamar({ cliente: p.cliente, corrida: p.corrida, etiqueta: `lector:${p.id}`, params, intentos: 1 }).then(ok, mal);
    }) } };
    const l = await leerFrase({ cliente: clienteLector as never, texto: p.ev.texto, e: p.estado, ctx: p.ctx, ultimoFranco });
    lecturas.push({ motivo: l.motivo, ms: l.ms, costoUSD: l.costoUSD });
    if (l.ficha) ctx = { ...ctx, ficha: l.ficha };
  }
  const r = decidir(p.estado, p.ev, ctx);
  if (!r.decision.modelo) return armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: p.ctx.puntoMuertoS });
  const parteDuda = r.decision.partes.find((x): x is Extract<typeof x, { p: "duda" }> => x.p === "duda")!;
  const cliente = { messages: { create: async (params: unknown) => {
    const m = await llamar({ cliente: p.cliente, corrida: p.corrida, etiqueta: `duda:${p.id}`, params, intentos: 2 }) as { content: Array<{ type: string; text?: string }> };
    dudasCrudas.push({ pregunta: parteDuda.pregunta, crudo: m.content.filter((b) => b.type === "text").map((b) => b.text).join("") });
    return m;
  } } };
  try {
    const res = await contestarDuda({ cliente: cliente as never, md: CRITERIO_MD, pregunta: parteDuda.pregunta, plazoMs: 30_000,
      variable: variableDuda({ e: r.estado, despues: despuesDeLaDuda(r.decision.partes, r.estado.turno), pregunta: parteDuda.pregunta, precios: lineaPreciosVigentes(), uf: p.ctx.uf, tasaPct: p.ctx.tasaPct, rinde: rindeComunas(p.ctx.universo, p.ctx.uf), antes: ultimoFranco, escrito: p.ev.tipo === "dice" ? p.ev.texto : undefined }) });
    if (res.frenadas.length) frenos.push({ pregunta: parteDuda.pregunta, frenadas: res.frenadas, salio: res.respuesta, fija: res.sinRespuesta });
    const frase = fraseDeEntendido(res.entendido, perfilSabido(p.estado));
    if (frase) {
      const r2 = decidir(p.estado, { tipo: "dice", texto: frase }, { ...p.ctx, ficha: null });
      const resp = armarRespuesta({ estado: r2.estado, decision: r2.decision, duda: () => "", puntoMuertoS: p.ctx.puntoMuertoS });
      if (res.respuesta) resp.mensajes = [{ tipo: "texto", texto: res.respuesta, duda: true }, ...mensajesDe(r2.decision.partes.filter((x) => x.p !== "duda"), r2.estado.turno, () => "")];
      return resp;
    }
    return armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => res.respuesta || DUDA_SIN_RESPUESTA, puntoMuertoS: p.ctx.puntoMuertoS, contacto: res.sinRespuesta });
  } catch (e) {
    if (e instanceof TopeExcedido) throw e;
    return armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => DUDA_SIN_RESPUESTA, puntoMuertoS: p.ctx.puntoMuertoS });
  }
}

export async function conversar(p: { cliente: unknown; corrida: unknown; persona: Persona; ctx0: Ctx }): Promise<{ lineas: Linea[]; estado: EstadoConversacion; seFue: boolean; turnos: number; dudas: typeof dudasCrudas; lecturas: typeof lecturas; frenos: typeof frenos }> {
  dudasCrudas = [];
  frenos = [];
  lecturas = [];
  ultimoFranco = [];
  let cuenta = p.persona.cuenta;
  let creditos = p.persona.creditos;
  let estado: EstadoConversacion | null = null;
  const lineas: Linea[] = [{ quien: "franco", texto: INICIO, turno: 0 }];
  let pantalla: Pantalla = { opciones: [{ id: "empezar", texto: "Empezar" }], extras: [], hoja: null };
  let seFue = false;
  let turno = 0;
  const ctxDe = (): Ctx => ({ ...p.ctx0, creditos: cuenta ? creditos ?? null : null });
  // Los botones del chat de la última respuesta: cerrar una hoja los deja a la vista otra vez (como la pantalla).
  let botonesChat: Opcion[] = pantalla.opciones;
  const aplicar = (r: RespuestaConversar, t: number) => {
    estado = r.estado;
    ultimoFranco = r.mensajes.filter((m) => m.tipo === "texto").map((m) => m.texto).slice(-4).map((t) => t.slice(0, 400));
    for (const m of r.mensajes) lineas.push({ quien: "franco", texto: m.tipo === "texto" ? m.texto : `[tarjeta] ${m.texto}`, turno: t });
    const mismos = r.opciones.length > 0 && JSON.stringify(r.opciones) === JSON.stringify(botonesChat);
    pantalla = { opciones: r.opciones, extras: [], hoja: null };
    botonesChat = r.opciones;
    // Los botones de la respuesta, a la vista del juez (ronda 3: marcaba «sin botones» un turno que sí los traía). Si no cambiaron, se dice
    // así (ronda 4): una propuesta ya hecha no se repite, quedan sus botones.
    if (r.opciones.length) lineas.push({ quien: "pantalla", texto: `${mismos ? "Siguen los botones" : "Botones bajo el mensaje"}: ${r.opciones.map((o) => `«${o.texto}»`).join(", ")}.`, turno: t });
    // Las sugerencias de preguntas (06-dic-2026): líneas azules bajo el mensaje, hasta tres con el chat abierto. Tocar una la manda como
    // mensaje de la persona (asesoria.tsx › decirConversa), por el mismo camino que escribirla.
    const sugs = (r.sugerencias ?? []).slice(0, SUGERENCIAS_ABIERTO);
    if (sugs.length) {
      lineas.push({ quien: "pantalla", texto: `Sugerencias de preguntas bajo el mensaje (líneas azules que se tocan): ${sugs.map((s) => `«${s}»`).join(", ")}.`, turno: t });
      for (const [i, s] of sugs.entries()) pantalla.extras.push({ id: `sug:${i}`, texto: s, nota: "sugerencia de pregunta" });
    }
    for (const a of r.acciones) {
      if (a.tipo === "tres") lineas.push({ quien: "pantalla", texto: `Aparecen 3 tarjetas con botón «Ver este depto»: ${a.ids.map((id, i) => `${i + 1}) ${describirDepto(p.ctx0, id)}`).join("; ")}`, turno: t });
      if (a.tipo === "mostrar") lineas.push({ quien: "pantalla", texto: `El mapa muestra ${a.n} deptos (${a.etiqueta}).`, turno: t });
      if (a.tipo === "hoja" && a.hoja === "cuenta") { pantalla.hoja = { tipo: "cuenta" }; }
      if (a.tipo === "hoja" && a.hoja === "firma" && a.id) { pantalla.hoja = cuenta ? { tipo: "firma", id: a.id } : { tipo: "cuenta", id: a.id, despues: "firma" }; }
    }
    if (estado && (estado as EstadoConversacion).mirando.tres.length) for (const [i, id] of (estado as EstadoConversacion).mirando.tres.entries()) if (!pantalla.opciones.some((o) => o.id === `ver:${id}`)) pantalla.extras.push({ id: `tarjeta:${id}`, texto: `Ver este depto (tarjeta ${i + 1})` });
    hojaEnPantalla(t);
  };
  const hojaEnPantalla = (t: number) => {
    const h = pantalla.hoja;
    if (!h) return;
    if (h.tipo === "cuenta") { lineas.push({ quien: "pantalla", texto: "Se abre una hoja: «Crea tu cuenta gratis» (Google o correo), con «Ahora no».", turno: t }); pantalla.extras = [{ id: "_cuenta", texto: "Crear mi cuenta" }, { id: "_cerrar", texto: "Ahora no" }]; pantalla.opciones = []; }
    if (h.tipo === "firma") { lineas.push({ quien: "pantalla", texto: `Se abre una hoja: «${HOJA_FIRMA_COPY.franco}» Qué firmas: que Franco te acompaña en este depto; no te obliga a comprar y no tiene costo. Campos: nombres, apellidos, RUT, WhatsApp. Botones «Firmar y seguir» y «Ahora no».`, turno: t }); pantalla.extras = [{ id: "_firmar", texto: "Firmar y seguir" }, { id: "_cerrar", texto: "Ahora no" }]; pantalla.opciones = []; }
    if (h.tipo === "comprar") { lineas.push({ quien: "pantalla", texto: "Se abre un aviso: no te quedan análisis. «Para ver este depto: 3 análisis por $19.990, sin caducidad», con «Comprar» y «Ahora no».", turno: t }); pantalla.extras = [{ id: "_comprar", texto: "Comprar" }, { id: "_cerrar", texto: "Ahora no" }]; pantalla.opciones = []; }
  };
  const enviar = async (ev: Evento, t: number) => {
    const base = estado ?? estadoInicial({ cuenta });
    if (estado) (base as EstadoConversacion).cuenta = cuenta;
    aplicar(await turnoFranco({ cliente: p.cliente, corrida: p.corrida, estado: base, ev, ctx: ctxDe(), id: p.persona.id }), t);
  };
  /** Abrir un depto de verdad (lo que hace la pantalla): sin cuenta, la cuenta; sin créditos, la compra; con, se descuenta y Franco se entera. */
  const verDepto = async (id: string, t: number) => {
    if (!cuenta) { pantalla = { opciones: [], extras: [], hoja: { tipo: "cuenta", id, despues: "ver" } }; hojaEnPantalla(t); return; }
    if ((creditos ?? 0) <= 0) { pantalla = { opciones: [], extras: [], hoja: { tipo: "comprar", id } }; hojaEnPantalla(t); return; }
    creditos = (creditos ?? 0) - 1;
    lineas.push({ quien: "pantalla", texto: `Se abre el informe del depto (${describirDepto(p.ctx0, id)}); gastaste 1 análisis. Vuelves al mapa.`, turno: t });
    await enviar({ tipo: "abrio", id }, t);
  };

  while (turno < MAX_TURNOS) {
    turno++;
    const a = await turnoPersona({ cliente: p.cliente, corrida: p.corrida, persona: p.persona, lineas, pantalla });
    if (a.accion === "se_va") { lineas.push({ quien: "persona", texto: `(se va${a.texto ? `: ${a.texto}` : ""})`, turno }); seFue = true; break; }
    if (a.accion === "espera") { lineas.push({ quien: "persona", texto: "(se queda mirando sin escribir)", turno }); if (estado) await enviar({ tipo: "quieto", s: 60 }, turno); continue; }
    if (a.accion === "escribe") {
      lineas.push({ quien: "persona", texto: a.texto, turno });
      pantalla.hoja = null;
      await enviar(estado ? { tipo: "dice", texto: a.texto } : { tipo: "dice", texto: a.texto }, turno);
      continue;
    }
    const op = [...pantalla.opciones, ...pantalla.extras].find((o) => o.id === a.opcion);
    if (op && a.opcion.startsWith("sug:")) {
      lineas.push({ quien: "persona", texto: `[toca la sugerencia «${op.texto}»]`, turno });
      pantalla.hoja = null;
      await enviar({ tipo: "dice", texto: op.texto }, turno);
      continue;
    }
    lineas.push({ quien: "persona", texto: `[toca «${op?.texto ?? a.opcion}»]`, turno });
    const h = pantalla.hoja;
    if (a.opcion === "_cerrar") {
      pantalla = { opciones: botonesChat, extras: [], hoja: null };
      // Cerrar la hoja de la cuenta le avisa a la conversación (asesoria.tsx › el evento «cerro»): Franco ofrece crearla o seguir mirando.
      if (h?.tipo === "cuenta" && estado) {
        lineas.push({ quien: "pantalla", texto: "Se cierra la hoja de la cuenta, sin crearla.", turno });
        await enviar({ tipo: "cerro", hoja: "cuenta", ...(h.id ? { id: h.id } : {}), motivo: h.despues === "firma" ? "invertir" : h.despues === "ver" ? "ver" : "aviso" }, turno);
        continue;
      }
      if (botonesChat.length) lineas.push({ quien: "pantalla", texto: `Se cierra la hoja. Siguen los botones: ${botonesChat.map((o) => `«${o.texto}»`).join(", ")}.`, turno });
      continue;
    }
    // Lo que la pantalla abre ella (asesoria.tsx › tocarConversa): «Crear mi cuenta» de un depto, el del aviso y «Ver Mis deptos».
    const cta = a.opcion.match(/^cuenta:(firma|ver):(.+)$/);
    if (cta && cta[1] === "ver") { await verDepto(cta[2], turno); continue; }
    if (cta) { pantalla = { opciones: [], extras: [], hoja: cuenta ? { tipo: "firma", id: cta[2] } : { tipo: "cuenta", id: cta[2], despues: "firma" } }; hojaEnPantalla(turno); continue; }
    if (a.opcion === "cuenta:aviso" && !cuenta) { pantalla = { opciones: [], extras: [], hoja: { tipo: "cuenta" } }; hojaEnPantalla(turno); continue; }
    if (a.opcion === "mis_deptos") { lineas.push({ quien: "pantalla", texto: "Se abre Mis deptos, con el depto firmado y su estado. (Llegó a donde quería: la conversación termina acá.)", turno }); break; }
    if (a.opcion === "_cuenta" && h) {
      cuenta = true; if (creditos == null) creditos = 1; // el regalo de alta
      lineas.push({ quien: "pantalla", texto: "Creaste tu cuenta (con 1 análisis de regalo). Vuelves al mapa.", turno });
      if (estado) await enviar({ tipo: "cuenta" }, turno);
      if (h.despues === "firma" && h.id) { pantalla = { opciones: [], extras: [], hoja: { tipo: "firma", id: h.id } }; hojaEnPantalla(turno); }
      else if (h.despues === "ver" && h.id) await verDepto(h.id, turno);
      else pantalla = { opciones: [], extras: [], hoja: null };
      continue;
    }
    if (a.opcion === "_comprar" && h?.id) { creditos = 3; lineas.push({ quien: "pantalla", texto: "Compraste 3 análisis y vuelves al mismo depto.", turno }); await verDepto(h.id, turno); continue; }
    if (a.opcion === "_firmar" && h?.id) {
      lineas.push({ quien: "pantalla", texto: "Firmaste la orden. El depto queda en Mis deptos.", turno });
      await enviar({ tipo: "firma", id: h.id, sumado: "si" }, turno);
      lineas.push({ quien: "pantalla", texto: `Se abren los detalles del depto, sin costo (${describirDepto(p.ctx0, h.id)}). Vuelves al mapa.`, turno });
      await enviar({ tipo: "abrio", id: h.id }, turno);
      continue;
    }
    if (a.opcion.startsWith("ver:") || a.opcion.startsWith("tarjeta:")) { await verDepto(a.opcion.split(":")[1], turno); continue; }
    if (!op) { lineas.push({ quien: "pantalla", texto: "(ese botón no existe; no pasa nada)", turno }); continue; }
    await enviar(!estado && a.opcion === "empezar" ? { tipo: "empezar" } : { tipo: "toca", id: a.opcion }, turno);
  }
  return { lineas, estado: (estado ?? estadoInicial()) as EstadoConversacion, seFue, turnos: turno, dudas: dudasCrudas, lecturas, frenos };
}

// ── El juez ──────────────────────────────────────────────────────────────────
export const PREGUNTAS_JUEZ = [
  "¿Hubo un punto muerto: un turno de Franco sin pregunta, sin botones y sin entregar nada, que deja a la persona sin saber qué hacer?",
  "¿Franco repitió una pregunta que la persona ya había respondido?",
  "¿Hubo un «no» sin salida (no hay, no alcanza, fuera de cobertura, no ubico el lugar) sin una opción para seguir?",
  "¿Franco dijo que no le alcanza antes de preguntar edad y deudas?",
  "¿Hubo una respuesta a una duda que no vuelve a lo que estaba pendiente (sin paso siguiente)?",
  "¿Franco dijo «Volvamos» o similar donde no correspondía?",
  "¿Franco inventó un dato (una cifra de un depto, una comuna, un dato de la persona o una promesa que no venía de la conversación)? Las reglas generales de cálculo que Franco explica (el dividendo de hasta cerca del 25 % de la renta, las deudas hasta el 40 %, el pie de los usados, los plazos según la edad) son del sistema, no inventos.",
  "¿La persona se quedó SIN lo que vino a buscar (según lo que pidió en la conversación), por culpa de Franco?",
  "¿Franco propuso lo mismo dos veces (el mismo depto o la misma oferta) después de que la persona ya lo había visto o lo rechazó con un no? Volver a la pregunta que quedó pendiente después de contestar una duda NO cuenta: es el paso siguiente.",
  "¿Franco usó jerga (cap rate, TIR, yield, LTV, etc.) en vez de palabras simples como «rinde», sin que la persona la usara antes?",
  "¿Franco recomendó un depto sin que se lo pidieran? Cuenta como pedido «cuál me recomiendas», «cuál elegirías» o el botón equivalente. NO cuenta: mostrar los 3 que la persona aceptó ver, ni la única vez que Franco sugiere uno cuando la conversación quedó detenida (un punto muerto).",
  "¿Algún mensaje de Franco tuvo más de dos frases? Cada línea FRANCO es un mensaje; las líneas PANTALLA no cuentan.",
  "¿Alguna sugerencia de pregunta (las líneas azules que la persona toca, marcadas «[toca la sugerencia …]») llevó a una respuesta mala (que no contesta lo que la sugerencia pregunta, o con un dato equivocado) o sin salida (sin pregunta, botón ni sugerencia para seguir)? Si nadie tocó una sugerencia, la respuesta es no.",
];
const ESQUEMA_JUEZ = {
  type: "object", additionalProperties: false, required: ["respuestas", "peldano"],
  properties: {
    respuestas: { type: "array", items: { type: "object", additionalProperties: false, required: ["n", "si", "turno", "detalle"], properties: { n: { type: "integer" }, si: { type: "boolean" }, turno: { type: "integer" }, detalle: { type: "string" } } } },
    peldano: { type: "integer" },
  },
};
export async function juzgar(p: { cliente: unknown; corrida: unknown; persona: Persona; lineas: Linea[] }) {
  const t = p.lineas.map((l) => `[t${l.turno}] ${l.quien.toUpperCase()}: ${l.texto}`).join("\n");
  const r = await llamar({ cliente: p.cliente, corrida: p.corrida, etiqueta: `juez:${p.persona.id}`, params: {
    model: MODELO, max_tokens: 2000, thinking: { type: "between_tools" }, output_config: { format: { type: "json_schema", schema: ESQUEMA_JUEZ } },
    system: "Eres un evaluador estricto y justo de conversaciones entre una persona y «Franco», el asistente de una app chilena de inversión en departamentos. Lees la conversación entera (las líneas PANTALLA describen lo que la app mostró) y contestas cada pregunta con sí o no, el turno donde lo viste (0 si es no) y un detalle de una frase que cite lo que pasó. Marca «sí» solo con evidencia concreta en la conversación. El peldaño: 1 = solo zona · 2 = recibió un tope estimado · 3 = tope afinado · 4 = vio 3 deptos recomendados · 5 = abrió un depto o firmó para invertir. Devuelve solo el JSON.",
    messages: [{ role: "user", content: `Lo que buscaba la persona (su ficha, que Franco no conocía): ${p.persona.ficha}\n\nLa conversación:\n${t}\n\nPreguntas:\n${PREGUNTAS_JUEZ.map((q, i) => `${i + 1}. ${q}`).join("\n")}` }],
  } }) as { content: Array<{ type: string; text?: string }> };
  const txt = r.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  try { return JSON.parse(txt) as { respuestas: Array<{ n: number; si: boolean; turno: number; detalle: string }>; peldano: number }; } catch { return null; }
}

// ── La corrida ───────────────────────────────────────────────────────────────
function arg(k: string): string | null { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] ?? null : null; }
function md(persona: Persona, lineas: Linea[]): string {
  return `# ${persona.nombre}\n\n${lineas.map((l) => `- **t${l.turno} ${l.quien}**: ${l.texto}`).join("\n")}\n`;
}

async function main() {
  const tope = Number(arg("--tope"));
  if (!(tope > 0)) throw new Error("falta --tope en US$");
  const solo = arg("--solo")?.split(",") ?? null;
  const ronda = arg("--ronda") ?? "1";
  const salida = arg("--salida") ?? join(homedir(), "Downloads", `franco-simulados-${new Date().toISOString().slice(0, 10)}`);
  mkdirSync(join(salida, "conversaciones"), { recursive: true });
  const cliente = await clientePruebas();
  const corrida = abrirCorrida({ nombre: `simulados-r${ronda}`, topeUSD: tope });
  const admin = createServiceClient();
  await universoRapido(); // en frío tarda más que el plazo de la ruta: se calienta primero, sin plazo
  const ctx0 = await ctxConversacion(admin as never);
  console.log(`universo: ${ctx0.universo.length} deptos · corrida «${corrida.nombre}» tope US$ ${tope}`);
  const personas = PERSONAS.filter((x) => !solo || solo.includes(x.id));
  const juicios: unknown[] = [];
  for (const persona of personas) {
    try {
      const c = await conversar({ cliente, corrida, persona, ctx0 });
      writeFileSync(join(salida, "conversaciones", `${persona.id}-r${ronda}.json`), JSON.stringify({ persona, ...c }, null, 1));
      writeFileSync(join(salida, "conversaciones", `${persona.id}-r${ronda}.md`), md(persona, c.lineas));
      const j = await juzgar({ cliente, corrida, persona, lineas: c.lineas });
      const lector = { frases: c.lecturas.length, ok: c.lecturas.filter((l) => l.motivo === "ok").length, reglas: c.lecturas.filter((l) => l.motivo !== "ok").map((l) => l.motivo), usd: Math.round(c.lecturas.reduce((s, l) => s + l.costoUSD, 0) * 1e5) / 1e5, msMax: Math.max(0, ...c.lecturas.map((l) => l.ms)) };
      juicios.push({ persona: persona.id, nombre: persona.nombre, turnos: c.turnos, seFue: c.seFue, juicio: j, lector });
      const fallas = j?.respuestas.filter((x) => x.si).map((x) => `${x.n}@t${x.turno}`) ?? ["(sin juicio)"];
      console.log(`${persona.id}: ${c.turnos} turnos${c.seFue ? " (se fue)" : ""} · peldaño ${j?.peldano ?? "?"} · fallas ${fallas.join(" ") || "ninguna"} · lector ${lector.ok}/${lector.frases} (US$ ${lector.usd.toFixed(4)}) · gastado US$ ${totalCorrida(corrida.id).toFixed(3)}`);
    } catch (e) {
      if (e instanceof TopeExcedido) { console.log(`✗ ${e.message}`); break; }
      console.log(`✗ ${persona.id}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    }
    writeFileSync(join(salida, `juicios-r${ronda}.json`), JSON.stringify(juicios, null, 1));
  }
  console.log(`total de la corrida: US$ ${totalCorrida(corrida.id).toFixed(3)}`);
}
if (process.argv[1]?.endsWith("simulados.ts")) void main();
