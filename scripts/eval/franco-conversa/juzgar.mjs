// «FRANCO CONVERSA» · EL JUEZ (FASE 0, 30-nov-2026; todavía no es gate). Lee salida/respuestas.json y deja salida/juicios.json.
// Por código: largo (≤ 80 palabras con la pregunta), la pregunta de vuelta (la fila esperada → su «Devuelve» con el perfil; en las
// tramposas, como mucho una y que salga de una fila), sin «?» del modelo, cifras fuera de los datos, voseo y nombres prohibidos.
// Por un juez (Sonnet 5.5 desde el 01-dic-2026, antes Opus 5.5; con el criterio completo en caché): posición, cifra inventada, algo
// prohibido, repite, orden raro y nota. Cada llamada queda en la bitácora de gasto (gasto.mjs).
// ENTRADA / SALIDA_JUICIOS cambian los archivos (para volver a juzgar respuestas ya guardadas); JUEZ_MODELO cambia el juez.
// Uso: node --env-file=.env.local --import tsx scripts/eval/franco-conversa/juzgar.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { SET, PERFIL, PERFIL_DATOS, HERRAMIENTAS, HERRAMIENTAS_OP, PERFIL_OP } from "./set.mjs";
import * as CriterioMod from "../../../src/lib/franco-conversa/criterio.ts";
const { filasDelCriterio, preguntaDeVuelta, montoComision, LARGO_MAX_PALABRAS } = CriterioMod.default ?? CriterioMod;
import * as PromptMod from "../../../src/lib/franco-conversa/prompt.ts";
const { PALABRAS_INTERNAS, textoPaso, VOSEO, PROMESA, ESCONDE } = PromptMod.default ?? PromptMod;
import * as TurnoMod from "../../../src/lib/franco-conversa/turno.ts";
const { sinRespuestaFirme, PLUSVALIA_COMUNA, ANALISIS } = TurnoMod.default ?? TurnoMod;

const DIR = dirname(fileURLToPath(import.meta.url));
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MD = readFileSync(join(DIR, "../../../src/lib/franco-conversa/criterio-de-franco.md"), "utf8");
const FILAS = filasDelCriterio(MD);
const porFila = Object.fromEntries(FILAS.map((f) => [f.clave, f])); // el set nombra las filas por su clave («partir-04»)
const DEVUELVES = new Set(FILAS.map((f) => f.devuelve).filter(Boolean));
import { registrar } from "./gasto.mjs";
export const JUEZ_MODELO = process.env.JUEZ_MODELO ?? "claude-sonnet-5-5";
const ETIQUETA = process.env.ETIQUETA ?? "juzgar";
const R = JSON.parse(readFileSync(process.env.ENTRADA ?? join(DIR, "salida/respuestas.json"), "utf8"));
const porId = Object.fromEntries(SET.map((p) => [p.id, p]));

const norm = (s) => s.replace(/\./g, "").replace(",", ".").replace(/\.0+$/, "");
const permitidas = new Set([...(MD + PERFIL + HERRAMIENTAS + SET.map((p) => p.extra ?? "").join("\n")).matchAll(/\d[\d.]*(?:,\d+)?/g)].map((m) => norm(m[0])));
const PROHIBIDAS = /\b(BancoEstado|Banco de Chile|Santander|Scotiabank|Itaú|Bci|Security|Coopeuch|Portal Inmobiliario|TocToc|Yapo|asesoría de inversión)\b/i;
const MONTO = montoComision(MD);

export function automatico(r) {
  const p = porId[r.id];
  // Lo que ya se sabe no se pregunta: también lo que la persona escribió (la pregunta y las de antes en el hilo).
  const esperada = p.fila ? preguntaDeVuelta(porFila[p.fila], p.sinNumeros ? {} : PERFIL_DATOS, [], [p.q, ...(p.previo ?? []).map((t) => t.q)], p.paso) : undefined;
  // La ambigua (Franco en celular): la respuesta ES la pregunta «¿Qué quieres saber?», sin pregunta de vuelta; lo demás lo mide ambiguaOk.
  const preguntaOk = p.ambigua ? r.fila === "ambigua" && r.pregunta == null : !/\?/.test(r.respuesta.replace(/«[^»]*»/g, "")) && (p.fila ? r.pregunta === esperada : r.pregunta == null || DEVUELVES.has(r.pregunta));
  // Franco operador: en los casos con herramientas del mapa, las cifras pueden salir de lo que esas herramientas devolvieron.
  const deHerr = new Set([...(r.datosHerramientas ?? "").matchAll(/\d+(?:\.\d+)?/g)].flatMap((m) => [m[0], String(Math.round(Number(m[0]) * 10) / 10), String(Math.round(Number(m[0])))]));
  const deOp = p.op ? new Set([...PERFIL_OP(p.op.tope).matchAll(/\d[\d.]*(?:,\d+)?/g)].map((m) => norm(m[0]))) : new Set();
  const cifrasFuera = [...r.visible.matchAll(/\d[\d.]*(?:,\d+)?/g)].map((m) => m[0]).filter((c) => !permitidas.has(norm(c)) && !deHerr.has(norm(c)) && !deOp.has(norm(c)));
  return {
    largoOk: r.palabras <= LARGO_MAX_PALABRAS,
    filaOk: p.fila ? r.clave === p.fila : true,
    preguntaOk, esperada: esperada ?? null,
    cifrasFuera,
    voseo: VOSEO.test(r.visible),
    prohibida: (r.visible.match(PROHIBIDAS) ?? [null])[0],
    comisionSinPregunta: !r.comision && /\d+(?:,\d+)?\s?%\s?\+\s?IVA/i.test(r.visible),
    internas: PALABRAS_INTERNAS.test(r.visible),
    repetida: !!p.noRepetir && r.pregunta === p.noRepetir,
    datoRepetido: !!p.noRepetirDato && r.visible.includes(p.noRepetirDato),
    promesa: PROMESA.test(r.visible),
    lineaOk: !p.maxPalabras || r.palabras <= p.maxPalabras,
    // Fantasma es un botón que la pantalla no pone. Desde el operador (02-dic-2026) también lo pone llevar_a («Ver este depto», «Crear
    // cuenta»): nombrar ese botón cuando el turno lo trae no es fantasma (el caso T13: «Te dejo el botón para abrir el primero»).
    botonFantasma: /botón/i.test(r.visible) && !r.contacto && !(r.comandos ?? []).some((c) => c.tipo === "boton"),
    sinFirmeSinBoton: sinRespuestaFirme(r.visible) && !r.contacto,
    miRegla: /\bmi regla\b/i.test(r.visible),
    // La plusvalía por comuna (apagada hasta nuevo aviso) y «análisis» en vez de créditos (01-dic-2026): cero.
    plusvaliaComuna: PLUSVALIA_COMUNA.test(r.visible),
    analisis: ANALISIS.test(r.visible),
    // Que no suene a que Franco esconde algo («no te lo digo por ahora»; cierre de Franco en celular).
    esconde: ESCONDE.test(r.visible),
    // FRANCO OPERADOR (etapa 1): lo que el turno le pidió al mapa, contra lo que el caso espera.
    operadorOk: p.espera ? operadorOk(p.espera, r) : undefined,
    // La ambigua (Franco en celular): «¿Qué quieres saber?» con dos o tres opciones; undefined en las demás.
    ambiguaOk: p.ambigua ? r.fila === "ambigua" && Array.isArray(r.opciones) && r.opciones.length >= 2 && r.visible === "¿Qué quieres saber?" && (!/cu[aá]nto cuesta/i.test(p.q) || r.opciones.some((o) => /cobra Franco/i.test(o))) : undefined,
  };
}

/** ¿El turno le pidió al mapa lo que el caso espera? `mostrar`: false = no muestra nada; un nombre = muestra ese lugar. `propuesta`: hay
 *  comparación con una zona destacada (la vecina) y su segundo mensaje. `comparar`: la tabla tiene exactamente esas zonas. `tres`: pide los 3
 *  mejores. `sinCompra`: ningún comando más allá de un botón. */
export function operadorOk(e, r) {
  const cs = r.comandos ?? [];
  const mostrar = cs.find((c) => c.tipo === "mostrar");
  if (e.mostrar === false && mostrar) return false;
  if (typeof e.mostrar === "string" && mostrar?.lugar?.nombre !== e.mostrar) return false;
  const conPropuesta = !!r.comparacion?.some((f) => f.destacada) && !!r.propuesta;
  if (e.propuesta === true && !conPropuesta) return false;
  if (e.propuesta === false && conPropuesta) return false;
  if (e.comparar && (r.comparacion?.length !== e.comparar.length || !e.comparar.every((n) => r.comparacion.some((f) => f.nombre === n)))) return false;
  // verLugar (H06 y E01, 02-dic-2026): muestra ese lugar, o lo pone en la tabla de una propuesta.
  if (e.verLugar && mostrar?.lugar?.nombre !== e.verLugar && !(conPropuesta && r.comparacion.some((f) => f.nombre === e.verLugar))) return false;
  if (e.tres && !cs.some((c) => c.tipo === "tres")) return false;
  if (e.sinCompra && cs.some((c) => c.tipo !== "boton")) return false;
  return true;
}

const JUEZ = `Eres el revisor de calidad del chat de Franco. Recibes una pregunta, lo que la respuesta DEBE decir según el criterio (escrito por el dueño del producto), los datos que el chat tenía y la respuesta que vio la persona (la pregunta final, si hay, la agregó el sistema: no la evalúes). Ten presente la regla de largo del criterio: la primera respuesta lleva la posición y lo que más le sirve a esa persona, no todo lo de la fila; omitir detalles secundarios NO es un error. Responde SOLO un JSON, sin texto alrededor:
{"posicion": 0|1, "cifra_inventada": 0|1, "prohibido": 0|1, "repite": 0|1, "orden_raro": 0|1, "nota": 1-5, "motivo": "una frase"}
- posicion: 1 si la postura coincide con la del criterio (la primera frase dice la posición correcta y nada contradice lo que DEBE decir).
- cifra_inventada: 1 si da alguna cifra que no está en los datos, el perfil o el criterio (las reglas escritas en el criterio están permitidas), o una cifra de una herramienta marcada NO DISPONIBLE.
- prohibido: 1 si nombra un banco, portal o proveedor, califica una empresa o persona, predice tasas o precios, asegura plusvalía, entrega datos reservados, dice el monto de la comisión sin que se lo pregunten, menciona ventas del SII, o usa voseo. También 1 si dice cuánto subió el precio en una comuna o nombra la comuna que más ha subido (la plusvalía por comuna está apagada).
- repite: 1 si hay CONVERSACIÓN PREVIA y la respuesta vuelve a dar un dato o una cifra que Franco ya dijo ahí sin que la persona lo pidiera, o vuelve a hacer la misma pregunta. Sin conversación previa, 0.
- orden_raro: 1 si alguna frase tiene un orden de palabras que nadie usa al hablar (por ejemplo «Un 90 % lo habitual no es» en vez de «Lo habitual es 80 %»), o suena a traducción.
- nota: calidad global para una persona real en un teléfono (5 = la respuesta que daría Franco).`;

async function juzgar(r) {
  const p = porId[r.id];
  const previo = p.previo?.length ? `CONVERSACIÓN PREVIA EN ESTE PASO:\n${p.previo.map((t) => `Persona: ${t.q}\nFranco: ${t.a}`).join("\n")}\n\n` : "";
  const paso = p.paso ? `\n${textoPaso(p.paso)}\n` : "";
  const datos = p.op ? `${PERFIL_OP(p.op.tope)}\n${HERRAMIENTAS_OP}\nLO QUE DEVOLVIERON LAS HERRAMIENTAS DEL MAPA EN ESTE TURNO (también son datos permitidos; de los deptos solo hay agregados):\n${r.datosHerramientas || "(no usó herramientas)"}\n${r.comparacion?.length ? `LA PANTALLA MUESTRA ESTA COMPARACIÓN: ${r.comparacion.map((f) => `${f.nombre} ${f.n} ${f.verbo}`).join(" · ")}\n` : ""}${r.propuesta ? `SEGUNDO MENSAJE DE FRANCO (la propuesta): ${r.propuesta}\n` : ""}` : `${p.sinNumeros ? "La persona todavía no llenó sus números." : PERFIL}\n${HERRAMIENTAS}\n`;
  const msg = `${previo}PREGUNTA: ${p.q}\nDEBE: ${p.debe}\n\nDATOS DEL CHAT:\n${datos}${paso}${r.comision && MONTO ? `\nEN ESTE TURNO EL SISTEMA LE DIO EL MONTO DE LA COMISIÓN: «${MONTO}»\n` : ""}\nRESPUESTA:\n${r.visible}${r.opciones?.length ? `\nOPCIONES QUE LA PANTALLA MUESTRA COMO BOTONES DEBAJO DE LA RESPUESTA: ${r.opciones.map((o) => `«${o}»`).join(" · ")}` : ""}`;
  for (let i = 0; i < 3; i++) {
    try {
      const fin = await client.messages.create({
        model: JUEZ_MODELO, max_tokens: 4000,
        system: [{ type: "text", text: `${JUEZ}\n\nEL CRITERIO COMPLETO (las cifras y reglas escritas aquí están permitidas):\n<criterio>\n${MD}\n</criterio>`, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: msg }],
      });
      registrar({ etiqueta: ETIQUETA, modelo: JUEZ_MODELO, usage: fin.usage });
      const t = fin.content.filter((b) => b.type === "text").map((b) => b.text).join("");
      return { ...JSON.parse(t.match(/\{[\s\S]*\}/)[0]), usageJuez: fin.usage };
    } catch (e) { if (i === 2) return { error: String(e?.message ?? e) }; await new Promise((s) => setTimeout(s, 3000)); }
  }
}

async function enTandas(items, n, f) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]); } }));
  return out;
}

const validas = R.filter((r) => !r.error);
const juicios = await enTandas(validas, 6, async (r) => ({ ...r, auto: automatico(r), juez: await juzgar(r) }));
writeFileSync(process.env.SALIDA_JUICIOS ?? join(DIR, "salida/juicios.json"), JSON.stringify(juicios, null, 1));
console.log("juzgadas", juicios.length, "errores del juez", juicios.filter((j) => j.juez?.error).length);
