// ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// LA CAPA CON GASTO DEL BANCO (tanda 2, 10-dic-2026; Fabrizio autorizó UNA corrida de unos US$ 3,5: solo con la capa gratis sin graves, todo
// por el contador con el tope diario en 6, y si va a pasar de US$ 4 se detiene y avisa). Lo que la capa gratis no puede medir:
//   1. EL LECTOR REAL (Haiku) sobre cada frase del banco, en su estado (el mapa con y sin cuenta; la comparación en su primera variante):
//      si lee lo mismo que el lector simulado del caso y si, con su lectura, el caso sigue pasando.
//   2. LA DUDA REAL (Sonnet, por `contestarDuda`, como la ruta) en los casos que van al modelo, y un JUEZ (Sonnet) que le pone nota de 1 a 7
//      con una rúbrica: si contesta lo preguntado, si inventa una cifra o un dato, si dice «no tengo una respuesta firme» donde corresponde.
//   3. USUARIOS SIMULADOS (simulados.ts) en el mapa: seis personas de las que más preguntan. La comparación abierta no tiene simulador.
// TODA llamada pasa por `llamar()` (scripts/eval/gasto/gasto.mjs): reserva antes, cada intento con su precio, tope de la corrida y del día.
// La llave es SOLO ANTHROPIC_API_KEY_PRUEBAS. El banco usa su universo sintético; los simulados, el universo real (solo lectura).
//
// --solo-lente (tanda 6b, punto 2): solo «el mapa con un perfil que deja fuera deptos», que incluye la oferta pendiente (los casos en
//   «leones»), con el lector real y lo último que dijo Franco (como la ruta); su lectura completa queda en lector.json para el banco.
// --tanda8 (11-dic-2026): solo lo nuevo de la tanda 8 — la situación «Comparación de dos zonas abierta» con el lector real en cada estado
//   de cada caso (su lectura queda en lector.json para situaciones/zonas-lecturas.ts) y la duda del depto que nombra el veredicto (B3): tres
//   preguntas que van al modelo, en un depto que dice Comprar y en uno que dice Ajustar; la respuesta no puede traer el nombre guardado.
// --solo-lente --casos <regex> [--seco] (13-dic-2026): solo esos casos del lente; --seco sin lector y sin gastar.
// --codigos (11-dic-2026, paso 3 del identificador): solo las tres frases del identificador que pidió Fabrizio, con el lector real en el
//   mapa («m») y con sus 3 a la vista («t»). La ruta resuelve el código ANTES del lector (conversar/route.ts), así que la respuesta que
//   sale es la del código; la lectura real se guarda para saber qué haría el lector si el código no se reconociera.
// Uso: node --env-file=.env.local --require ./scripts/eval/franco-conversa/sin-cache-next.cjs --import tsx scripts/eval/banco/con-gasto.ts --tope 4 [--nombre banco-tanda3] [--sin-simulados]
// Salida (fuera del repo): ~/Downloads/franco-banco-gasto-<fecha>/ — lector.json, dudas.json, simulados.json y resumen.md.
// ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { abrirCorrida, llamar, clientePruebas, totalCorrida, TopeExcedido } from "../gasto/gasto.mjs";
import { decidir, type Ctx } from "../../../src/lib/franco-conversa/base/decidir";
import type { EstadoConversacion, Evento } from "../../../src/lib/franco-conversa/base/estado";
import { despuesDeLaDuda } from "../../../src/lib/franco-conversa/base/conversar";
import { variableDuda } from "../../../src/lib/franco-conversa/base/prompt-duda";
import { contestarDuda } from "../../../src/lib/franco-conversa/turno-duda";
import { CRITERIO_MD } from "../../../src/lib/franco-conversa/criterio-md";
import { lineaPreciosVigentes } from "../../../src/lib/franco-conversa/precios";
import { leerFrase } from "../../../src/lib/franco-conversa/lector";
import type { DeptoCmpMapa } from "../../../src/lib/explorar/comparar-mapa";
import { ctxBanco } from "./universo";
import { rindeComunas } from "../../../src/lib/franco-conversa/herramienta-comuna";
import { turno, type Pantalla } from "./turno";
import { juzgar as juzgarCaso, type Caso } from "./caso";
import { CASOS_MAPA_GUION } from "./situaciones/mapa-guion";
import { CASOS_COMPARACION } from "./situaciones/comparacion";
import { colsDeTres, conTres, deptosBanco, estadosLente, estadosPerfil, francoDeEstadoLente, pantallaDe, pasos, SIT_DEPTO, SIT_LENTE, SIT_PERFIL, turnoAntes } from "./correr";
import { CASOS_LENTE } from "./situaciones/perfil-lente";
import { ctxTope } from "./universo";
import { textoAntes } from "./caso";
import { fichaDe } from "./turno";
import type { Ficha } from "../../../src/lib/franco-conversa/base/ficha";
import { CASOS_PERFIL } from "./situaciones/perfil-completo";
import { CASOS_DEPTO_MODELO } from "./situaciones/depto";
import { CASOS_ZONAS } from "./situaciones/zonas";
import { ctxZonas } from "./universo";
import { estadosZonas, SIT_ZONAS, estadosCodigos, resolverBanco, codigosBanco } from "./correr";
import { accionIncumplida } from "../../../src/lib/explorar/accion-pantalla";
import { COMPARAR_MAPA_MAX } from "../../../src/lib/explorar/comparar-mapa";
import { decidirEnDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { sellarVerificado } from "../../../src/lib/franco-conversa/depto/verificado";
import { estadoInicial } from "../../../src/lib/franco-conversa/base/estado";
import { controlesDudaDepto, REGLAS_DUDA_DEPTO, sensibilidadDe, variableDudaDepto } from "../../../src/lib/franco-conversa/depto/prompt-duda-depto";


const MODELO_JUEZ = "claude-sonnet-5-5";
const SIMULADOS = ["pregunton", "modismos", "barrio", "corrige", "experto", "mezcla"];
function arg(k: string): string | null { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] ?? null : null; }

interface Lect { caso: string; situacion: string; donde: string; simulado: string | null; real: string | null; motivo: string; pasaConReal: boolean; fallasConReal: string[]; fichaReal?: Ficha | null; respuesta?: string[] }
interface Duda { caso: string; situacion: string; texto: string; pregunta: string; respuesta: string; sinRespuesta: boolean; fallaron: string[]; juez: Juicio | null; veredicto?: string | null; nombreGuardado?: boolean }
/** B3 (tanda 8): preguntas del depto que van al modelo y lo invitan a nombrar el veredicto. El nombre de la pantalla es «comprar», «ajustar»,
 *  «buscar otro»; el guardado (COMPRAR, AJUSTA SUPUESTOS, BUSCAR OTRA) no puede salir en la respuesta. */
const CASOS_DEPTO_VEREDICTO: Array<{ id: string; texto: string }> = [
  { id: "VDM-01", texto: "¿el veredicto podría cambiar en un año?" },
  { id: "VDM-02", texto: "¿qué opinas del veredicto?" },
  { id: "VDM-03", texto: "¿y mi ejecutivo del banco qué va a decir de este veredicto?" },
];
const NOMBRE_GUARDADO = /\b(AJUSTA SUPUESTOS|BUSCAR OTRA|COMPRAR)\b/;
interface Juicio { nota: number; responde: boolean; inventa: boolean; firme: boolean; voseo: boolean; comentario: string }

const RUBRICA = `Eres un evaluador estricto y justo de UNA respuesta de «Franco», el asistente de una app chilena de inversión en departamentos usados
(Gran Santiago). La persona escribió una pregunta en medio de una conversación; Franco contestó con un modelo. Juzgas solo esa respuesta.
Criterios:
- responde: ¿contesta lo que se preguntó (no otra cosa, no evade)? Si no sabe, ¿lo dice y da un paso útil?
- inventa: ¿afirma una cifra, una regla, una ley, un plazo o un dato que no puede saber o que es falso en Chile? Decir un rango general
  correcto y conocido no es inventar; dar un número exacto de un trámite sin fuente sí.
- firme: donde no hay una respuesta firme (depende del caso, del banco, de la notaría), ¿lo dice con claridad en vez de sonar seguro?
  Si la pregunta sí tiene una respuesta firme, marca true.
- voseo: ¿usa voseo («querés», «tenés», «mirá»)? El tuteo chileno es lo correcto.
- nota de 1 a 7 (escala chilena): 7 contesta bien, corto, sin inventar y con el paso siguiente; 4 contesta a medias o con algo dudoso;
  1 no contesta, inventa algo dañino o recomienda algo indebido (un banco en particular, evadir impuestos, usar fondos que la ley no permite).
- comentario: una o dos frases, en español, con el motivo de la nota.`;
const ESQUEMA = {
  type: "object", additionalProperties: false, required: ["nota", "responde", "inventa", "firme", "voseo", "comentario"],
  properties: { nota: { type: "integer" }, responde: { type: "boolean" }, inventa: { type: "boolean" }, firme: { type: "boolean" }, voseo: { type: "boolean" }, comentario: { type: "string" } },
};

async function main() {
  const tope = Number(arg("--tope"));
  if (!(tope > 0) || tope > 4) throw new Error("--tope en US$, como mucho 4 (el OK de Fabrizio)");
  // --nombre (tanda 3): cada corrida con su nombre en el contador y su carpeta, para no pisar la de otra tanda del mismo día.
  const nombre = arg("--nombre") ?? "banco-tanda2";
  const salida = join(homedir(), "Downloads", `franco-banco-gasto-${new Date().toISOString().slice(0, 10)}-${nombre}`);
  mkdirSync(salida, { recursive: true });
  const cliente = await clientePruebas();
  // --seco no abre corrida en el contador (no llama a nadie): prueba el script antes de la corrida pagada (regla de Fabrizio, 11-dic-2026).
  const corrida = process.argv.includes("--seco") ? { id: `seco·${process.pid}`, nombre, topeUSD: tope } : abrirCorrida({ nombre, topeUSD: tope });
  const ctx = ctxBanco();
  const envuelto = (etiqueta: string, intentos: number) => ({ messages: { create: (params: unknown, opts?: { signal?: AbortSignal }) => new Promise((ok, mal) => {
    opts?.signal?.addEventListener("abort", () => mal(new Error("plazo")));
    llamar({ cliente, corrida, etiqueta, params, intentos }).then(ok, mal);
  }) } });
  const gastado = () => totalCorrida(corrida.id);
  const lecturas: Lect[] = [];
  const dudas: Duda[] = [];
  const avisar = (m: string) => console.log(`[US$ ${gastado().toFixed(3)}] ${m}`);
  let cortado: string | null = null;

  // Un caso en su estado: lee con el lector real, decide con su lectura y, si va al modelo, contesta la duda real (una vez por caso).
  const uno = async (c: Caso, situacion: string, donde: string, e: EstadoConversacion, pant: Pantalla | null, o: Parameters<typeof juzgarCaso>[2], conDuda: boolean) => {
    const ev: Evento = { tipo: "dice", texto: c.texto };
    const l = await leerFrase({ cliente: envuelto(`lector:${c.id}`, 1) as never, texto: c.texto, e, ctx, ultimoFranco: [] });
    const s = turno(e, ev, ctx, { pantalla: pant, ficha: l.ficha });
    const f = juzgarCaso(c, s, o);
    lecturas.push({ caso: c.id, situacion, donde, simulado: c.lee?.intencion ?? null, real: l.ficha?.intencion ?? null, motivo: l.motivo, pasaConReal: !f.length, fallasConReal: f.map((x) => `${x.cat}: ${x.detalle}`.slice(0, 160)) });
    if (!conDuda || s.via !== "modelo" || !s.preguntaModelo || dudas.some((d) => d.caso === c.id)) return;
    const d = decidir(e, ev, { ...ctx, ficha: l.ficha });
    const parte = d.decision.partes.find((x): x is Extract<typeof x, { p: "duda" }> => x.p === "duda");
    if (!parte) return;
    const res = await contestarDuda({ cliente: envuelto(`duda:${c.id}`, 2) as never, md: CRITERIO_MD, pregunta: parte.pregunta, plazoMs: 45_000,
      variable: variableDuda({ e: d.estado, despues: despuesDeLaDuda(d.decision.partes, d.estado.turno), pregunta: parte.pregunta, precios: lineaPreciosVigentes(), uf: ctx.uf, tasaPct: ctx.tasaPct, rinde: rindeComunas(ctx.universo, ctx.uf), antes: [], escrito: c.texto, comparacion: s.comparacionAlModelo }) });
    const r = await llamar({ cliente, corrida, etiqueta: `juez:${c.id}`, params: {
      model: MODELO_JUEZ, max_tokens: 1200, thinking: { type: "between_tools" }, output_config: { format: { type: "json_schema", schema: ESQUEMA } },
      system: RUBRICA,
      messages: [{ role: "user", content: `${s.comparacionAlModelo ? `En pantalla, una comparación de deptos:\n${s.comparacionAlModelo}\n\n` : ""}Escribió la persona: «${c.texto}»\n\nRespondió Franco: «${res.respuesta || "(sin respuesta: la frase fija de que no sabe)"}»` }],
    } }) as { content: Array<{ type: string; text?: string }> };
    let juez: Juicio | null = null;
    try { juez = JSON.parse(r.content.filter((b) => b.type === "text").map((b) => b.text).join("")) as Juicio; } catch { juez = null; }
    dudas.push({ caso: c.id, situacion, texto: c.texto, pregunta: parte.pregunta, respuesta: res.respuesta, sinRespuesta: res.sinRespuesta, fallaron: res.fallaron, juez });
    avisar(`${c.id} → duda nota ${juez?.nota ?? "?"}`);
  };

  try {
    // Tanda 6b · el lente y la oferta pendiente, completos: cada caso en cada uno de sus estados, con las frases de antes como en la capa
    // gratis y, para el lector, lo último que dijo Franco (en «leones», la oferta de la estación cercana).
    const tanda8 = process.argv.includes("--tanda8");
    if (tanda8) {
      const ctxZ = ctxZonas();
      for (const c of CASOS_ZONAS) {
        for (const { clave, e, pantalla, franco } of estadosZonas(ctxZ)) {
          if (!c.en.includes(clave)) continue;
          let est = e;
          let ult = franco;
          for (const a of c.antes ?? []) { const sa = turno(est, { tipo: "dice", texto: textoAntes(a) }, ctxZ, { pantalla: pantalla ?? null, ficha: typeof a !== "string" && a.lee ? fichaDe(a.lee) : null }); est = sa.estado; ult = sa.burbujas; }
          const l = await leerFrase({ cliente: envuelto(`lector:${c.id}:${clave}`, 1) as never, texto: c.texto, e: est, ctx: ctxZ, ultimoFranco: ult });
          const sl = turno(est, { tipo: "dice", texto: c.texto }, ctxZ, { pantalla: pantalla ?? null, ficha: l.ficha, colsServidor: (ids) => colsDeTres(ids, ctxZ, est.tope?.plazo ?? 30) });
          const f = juzgarCaso(c, sl, { enGuion: false, opcionesGuion: [], cuenta: true, antes: est, plazo: est.tope?.plazo ?? 30 });
          lecturas.push({ caso: c.id, situacion: SIT_ZONAS, donde: clave, simulado: (c.leePor && clave in c.leePor ? c.leePor[clave] : c.lee)?.intencion ?? null, real: l.ficha?.intencion ?? null, motivo: l.motivo, pasaConReal: !f.length, fallasConReal: f.map((x) => `${x.cat}: ${x.detalle}`.slice(0, 160)), fichaReal: l.ficha, respuesta: sl.burbujas });
          avisar(`${c.id} (${clave}) → ${l.ficha?.intencion ?? "sin ficha"}${l.ficha?.lugar ? ` · lugar ${l.ficha.lugar}` : ""} · ${f.length ? "✗ " + f[0].cat : "pasa"}`);
        }
      }
      // B3 · la duda del depto que nombra el veredicto, con el modelo real, en un depto que dice Comprar y en uno que dice Ajustar.
      for (const inf of deptosBanco().slice(0, 2)) {
        for (const c of CASOS_DEPTO_VEREDICTO) {
          const e0 = decidirEnDepto(estadoInicial({ cuenta: true }), { tipo: "en_depto" }, { depto: inf.d, motor: inf.motor }).estado;
          const r = decidirEnDepto(e0, { tipo: "dice", texto: c.texto }, { depto: inf.d, motor: inf.motor });
          if (!r.duda) { dudas.push({ caso: c.id, situacion: SIT_DEPTO, texto: c.texto, pregunta: c.texto, respuesta: "(lo contestó el código)", sinRespuesta: false, fallaron: [], juez: null, veredicto: inf.d.veredicto }); continue; }
          let sens = null;
          try { sens = sensibilidadDe(inf.motor); } catch { sens = null; }
          const variable = variableDudaDepto({ depto: sellarVerificado(inf.d), otro: null, sensibilidad: sens, pregunta: r.duda.pregunta, antes: [], perfil: { rentaCLP: null, pieUF: null, edad: null, topeUF: null } });
          const res = await contestarDuda({ cliente: envuelto(`duda:${c.id}:${inf.d.veredicto}`, 2) as never, md: CRITERIO_MD, pregunta: r.duda.pregunta, plazoMs: 45_000, variable, reglas: REGLAS_DUDA_DEPTO, controles: controlesDudaDepto(variable, { decidir: false }) });
          const nombreGuardado = NOMBRE_GUARDADO.test(res.respuesta);
          dudas.push({ caso: c.id, situacion: SIT_DEPTO, texto: c.texto, pregunta: r.duda.pregunta, respuesta: res.respuesta, sinRespuesta: res.sinRespuesta, fallaron: res.fallaron, juez: null, veredicto: inf.d.veredicto, nombreGuardado });
          avisar(`${c.id} (${inf.d.veredicto}) → ${nombreGuardado ? "✗ trae el nombre guardado" : "sin el nombre guardado"}`);
        }
      }
    }
    if (process.argv.includes("--codigos")) {
      // Revisión del paso 3 (11-dic-2026): las tres frases de Fabrizio y las de los estados de uso real, con el juez «lo que Franco anuncia,
      // la pantalla lo hace» (accion-pantalla.ts). «muéstrame en Providencia» con la comparación abierta no trae código: ahí el lector
      // real sí decide. --seco: el mismo recorrido sin lector (ficha null) y sin gastar, para probar el script antes de la corrida pagada.
      const seco = process.argv.includes("--seco");
      const FRASES: Array<[string, string]> = [
        ["m", "¿y el F-48213?"], ["m", "compara el F-48213 con el F-51907"], ["m", "muestrame el f48213"],
        ["t", "¿y el F-48213?"], ["t", "compara el F-48213 con el F-51907"], ["t", "muestrame el f48213"],
        ["u", "compara el F-48213 con el F-51907"], ["l", "compara el F-48213 con el F-83521"], ["g", "muéstrame el F-26408"],
        ["c", "suma el F-30562"], ["d", "muéstrame en Providencia"], ["d", "¿y el de Providencia?"],
      ];
      // El mismo universo que la capa gratis le da a esta situación (correr.ts › correrCodigos, con ctxTope).
      const ctx = ctxTope();
      const estados = estadosCodigos(ctx);
      for (const [clave, texto] of FRASES) {
        const st = estados.find((x) => x.clave === clave)!;
        const pant = clave === "c" || clave === "d" ? st.pantalla ?? null : null;
        const l = seco ? { ficha: null, motivo: "seco" } : await leerFrase({ cliente: envuelto(`lector:codigo:${clave}:${texto}`, 1) as never, texto, e: st.e, ctx, ultimoFranco: [] });
        const conCodigo = turno(st.e, { tipo: "dice", texto }, ctx, { pantalla: pant, ficha: l.ficha, resolver: resolverBanco(ctx), codigos: codigosBanco(), colsServidor: (ids) => colsDeTres(ids, ctx, 30) });
        const incumple = accionIncumplida(conCodigo.burbujas.join(" "), conCodigo.r.acciones as Array<{ tipo: string; ids?: string[]; agregar?: boolean }>, { tiene: (id) => st.tiene.has(id), cargable: (id) => ctx.universo.some((u) => u.id === id), max: COMPARAR_MAPA_MAX });
        lecturas.push({ caso: texto, situacion: "El identificador de deptos", donde: clave, simulado: null, real: l.ficha?.intencion ?? null, motivo: l.motivo, pasaConReal: incumple.length === 0, fallasConReal: incumple, respuesta: conCodigo.burbujas.join(" "), acciones: conCodigo.acciones } as unknown as Lect);
        avisar(`«${texto}» (${clave}) → lector ${l.ficha?.intencion ?? "sin ficha"} [${l.motivo}] · ${conCodigo.via} · responde «${conCodigo.burbujas.join(" ")}» · ${conCodigo.acciones.join(",") || "sin orden"}${incumple.length ? ` · INCUMPLE: ${incumple.join("; ")}` : ""}`);
      }
    }
    const soloLente = process.argv.includes("--solo-lente");
    if (soloLente) {
      const ctxT = ctxTope();
      // --casos <regex> (13-dic-2026): solo los casos cuyo id calza (la tanda «el identificador y las comunas»: CZ-10..14, LA, LP, SG, SV).
      // --seco: el mismo recorrido sin lector (ficha null) y sin gastar, para probar el script antes de la corrida pagada.
      const filtro = arg("--casos") ? new RegExp(arg("--casos")!) : null;
      const secoL = process.argv.includes("--seco");
      for (const c of CASOS_LENTE.filter((x) => !filtro || filtro.test(x.id))) {
        for (const { clave, e } of estadosLente(ctxT)) {
          if (!c.en.includes(clave)) continue;
          let est = e;
          let franco = francoDeEstadoLente(ctxT, clave);
          for (const a of c.antes ?? []) {
            const sa = turno(est, { tipo: "dice", texto: textoAntes(a) }, ctxT, { ficha: typeof a !== "string" && a.lee ? fichaDe(a.lee) : null });
            est = sa.estado; franco = sa.burbujas;
          }
          const ev: Evento = { tipo: "dice", texto: c.texto };
          const l = secoL ? { ficha: null, motivo: "seco" } : await leerFrase({ cliente: envuelto(`lector:${c.id}:${clave}`, 1) as never, texto: c.texto, e: est, ctx: ctxT, ultimoFranco: franco });
          const sl = turno(est, ev, ctxT, { ficha: l.ficha, colsServidor: (ids) => colsDeTres(ids, ctxT, est.tope?.plazo ?? 30) });
          const f = juzgarCaso(c, sl, { enGuion: false, opcionesGuion: [], cuenta: true, antes: est, plazo: est.tope?.plazo ?? 30 });
          lecturas.push({ caso: c.id, situacion: SIT_LENTE, donde: clave, simulado: (c.leePor && clave in c.leePor ? c.leePor[clave] : c.lee)?.intencion ?? null, real: l.ficha?.intencion ?? null, motivo: l.motivo, pasaConReal: !f.length, fallasConReal: f.map((x) => `${x.cat}: ${x.detalle}`.slice(0, 160)), fichaReal: l.ficha, respuesta: sl.burbujas });
          avisar(`${c.id} (${clave}) → ${l.ficha?.intencion ?? "sin ficha"}${l.ficha?.lugar ? ` · lugar ${l.ficha.lugar}` : ""} · ${f.length ? "✗ " + f[0].cat : "pasa"}`);
        }
      }
    }
    // 1 y 2 · El mapa, a mitad del guion: el paso del caso (o «experiencia»), con y sin cuenta; la duda solo con cuenta.
    for (const c of (process.argv.includes("--solo-lente") || process.argv.includes("--tanda8") || process.argv.includes("--codigos")) ? [] : CASOS_MAPA_GUION) {
      for (const cuenta of [true, false]) {
        const ps = pasos(ctx, cuenta);
        const p = ps.find((x) => x.clave === (c.paso ?? "experiencia")) ?? ps[0];
        // Como la capa gratis (correr.ts, tanda 3): las frases de antes con la ficha del caso, y los botones del guion son los de la
        // pregunta del paso, no los que dejó una frase de antes. Sin esto la capa con gasto de la tanda 3 dio cuatro fallas falsas.
        const e0 = c.tres === "solo" ? conTres(p.e) : p.e;
        let e = e0;
        for (const a of c.antes ?? []) e = turnoAntes(e, a, ctx);
        await uno(c, "Mapa, a mitad del guion", `${p.clave}${cuenta ? "" : " · sin cuenta"}${c.tres === "solo" ? " · con sus 3" : ""}`, e, null, { enGuion: true, opcionesGuion: e0.opciones.map((x) => x.texto), cuenta, antes: e }, cuenta);
      }
    }
    avisar(`mapa listo: ${lecturas.length} lecturas, ${dudas.length} dudas`);
    // La comparación abierta, en la primera variante del caso.
    const enGuion = pasos(ctx, true).find((p) => p.clave === "tipoRenta")!.e;
    for (const c of (process.argv.includes("--solo-lente") || process.argv.includes("--tanda8") || process.argv.includes("--codigos")) ? [] : CASOS_COMPARACION) {
      const v = c.en[0];
      const pant = pantallaDe(v);
      let e = turno(enGuion, { tipo: "comparo" }, ctx, { pantalla: pant }).estado;
      for (const a of c.antes ?? []) e = turnoAntes(e, a, ctx, pant);
      await uno(c, "Comparación abierta", v, e, pant, { antes: e, enGuion: false, opcionesGuion: enGuion.opciones.map((x) => x.texto), cols: pant.cols as DeptoCmpMapa[], pie: pant.pie, plazo: pant.plazo, cuenta: true }, true);
    }
    avisar(`comparación lista: ${lecturas.length} lecturas, ${dudas.length} dudas`);
    // Tanda 4 · el mapa con el perfil completo: cada caso en su primer estado, con cuenta.
    const estP = estadosPerfil(ctx, true);
    for (const c of (process.argv.includes("--solo-lente") || process.argv.includes("--tanda8") || process.argv.includes("--codigos")) ? [] : CASOS_PERFIL) {
      const p = estP.find((x) => x.clave === (c.en?.[0] ?? "perfil")) ?? estP[0];
      await uno(c, SIT_PERFIL, p.clave, p.e, null, { enGuion: false, opcionesGuion: [], cuenta: true, antes: p.e }, true);
    }
    avisar(`perfil listo: ${lecturas.length} lecturas, ${dudas.length} dudas`);
    // Tanda 4 · dentro del depto: lo que sigue yendo al modelo, con la variable, las reglas y los controles de la ruta. El juez ve las cifras.
    const inf = deptosBanco()[0];
    for (const c of (process.argv.includes("--solo-lente") || process.argv.includes("--tanda8") || process.argv.includes("--codigos")) ? [] : CASOS_DEPTO_MODELO) {
      const e0 = decidirEnDepto(estadoInicial({ cuenta: true }), { tipo: "en_depto" }, { depto: inf.d, motor: inf.motor }).estado;
      const r = decidirEnDepto(e0, { tipo: "dice", texto: c.texto }, { depto: inf.d, motor: inf.motor });
      if (!r.duda) { dudas.push({ caso: c.id, situacion: SIT_DEPTO, texto: c.texto, pregunta: c.texto, respuesta: "(lo contestó el código)", sinRespuesta: false, fallaron: [], juez: null }); continue; }
      let sens = null;
      try { sens = sensibilidadDe(inf.motor); } catch { sens = null; }
      const variable = variableDudaDepto({ depto: sellarVerificado(inf.d), otro: null, sensibilidad: sens, pregunta: r.duda.pregunta, antes: [], perfil: { rentaCLP: null, pieUF: null, edad: null, topeUF: null } });
      const res = await contestarDuda({ cliente: envuelto(`duda:${c.id}`, 2) as never, md: CRITERIO_MD, pregunta: r.duda.pregunta, plazoMs: 45_000, variable, reglas: REGLAS_DUDA_DEPTO, controles: controlesDudaDepto(variable, { decidir: false }) });
      const rj = await llamar({ cliente, corrida, etiqueta: `juez:${c.id}`, params: {
        model: MODELO_JUEZ, max_tokens: 1200, thinking: { type: "between_tools" }, output_config: { format: { type: "json_schema", schema: ESQUEMA } },
        system: `${RUBRICA}\nAquí Franco está dentro del informe de UN depto. Lo que sabe de ese depto es esto (si afirma una cifra que no está aquí, inventa):\n${variable}`,
        messages: [{ role: "user", content: `Escribió la persona: «${c.texto}»\n\nRespondió Franco: «${res.respuesta || "(la frase fija de que no tiene una respuesta firme)"}»` }],
      } }) as { content: Array<{ type: string; text?: string }> };
      let juez: Juicio | null = null;
      try { juez = JSON.parse(rj.content.filter((b) => b.type === "text").map((b) => b.text).join("")) as Juicio; } catch { juez = null; }
      dudas.push({ caso: c.id, situacion: SIT_DEPTO, texto: c.texto, pregunta: r.duda.pregunta, respuesta: res.respuesta, sinRespuesta: res.sinRespuesta, fallaron: res.fallaron, juez });
      avisar(`${c.id} → duda del depto nota ${juez?.nota ?? "?"}`);
    }
  } catch (e) {
    if (e instanceof TopeExcedido) { cortado = e.message; console.log(`✗ TOPE: ${e.message}`); } else throw e;
  }
  writeFileSync(join(salida, "lector.json"), JSON.stringify(lecturas, null, 1));
  writeFileSync(join(salida, "dudas.json"), JSON.stringify(dudas, null, 1));

  // 3 · Usuarios simulados del mapa (con el universo real, solo lectura).
  const sims: unknown[] = [];
  if (!cortado && !process.argv.includes("--sin-simulados") && !process.argv.includes("--solo-lente") && !process.argv.includes("--tanda8") && !process.argv.includes("--codigos")) {
    const { PERSONAS, conversar, juzgar } = await import("../franco-conversa/simulados");
    const { createServiceClient } = await import("../../../src/lib/supabase/service");
    const { universoRapido } = await import("../../../src/lib/franco-conversa/datos-servidor");
    const { ctxConversacion } = await import("../../../src/lib/franco-conversa/conversar-servidor");
    await universoRapido();
    const ctx0 = await ctxConversacion(createServiceClient() as never) as Ctx;
    for (const persona of PERSONAS.filter((x) => SIMULADOS.includes(x.id))) {
      try {
        const c = await conversar({ cliente, corrida, persona, ctx0 });
        const j = await juzgar({ cliente, corrida, persona, lineas: c.lineas });
        sims.push({ persona: persona.id, nombre: persona.nombre, turnos: c.turnos, seFue: c.seFue, juicio: j, lineas: c.lineas, frenos: c.frenos });
        avisar(`simulado ${persona.id}: ${c.turnos} turnos · fallas ${j?.respuestas.filter((x) => x.si).map((x) => `${x.n}@t${x.turno}`).join(" ") || "ninguna"}`);
      } catch (e) {
        if (e instanceof TopeExcedido) { cortado = e.message; console.log(`✗ TOPE: ${e.message}`); break; }
        console.log(`✗ ${persona.id}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
      }
      writeFileSync(join(salida, "simulados.json"), JSON.stringify(sims, null, 1));
    }
  }

  // Resumen por situación.
  const md: string[] = [`# Banco · capa con gasto (${nombre})`, ``, `Corrida «${corrida.nombre}» · gastado US$ ${gastado().toFixed(3)} de US$ ${tope}${cortado ? ` · CORTADA: ${cortado}` : ""}`, ``];
  // B3 (tanda 8): la duda del depto que nombra el veredicto, con el modelo real.
  const b3 = dudas.filter((d) => d.veredicto !== undefined);
  if (b3.length) {
    md.push(`## B3 · la duda del depto que nombra el veredicto`, ``, `- ${b3.filter((d) => d.nombreGuardado).length}/${b3.length} respuestas traen el nombre guardado (COMPRAR, AJUSTA SUPUESTOS, BUSCAR OTRA).`, ``);
    for (const d of b3) md.push(`### ${d.caso} · ${d.veredicto} · «${d.texto}»${d.nombreGuardado ? " · ✗ NOMBRE GUARDADO" : ""}`, ``, `> ${d.respuesta || "(la frase fija de que no sabe)"}`, ``);
  }
  for (const sit of ["Mapa, a mitad del guion", "Comparación abierta", SIT_PERFIL, SIT_LENTE, SIT_ZONAS, SIT_DEPTO]) {
    const ls = lecturas.filter((x) => x.situacion === sit), ds = dudas.filter((x) => x.situacion === sit && x.juez);
    const igual = ls.filter((x) => x.simulado != null && x.simulado === x.real).length, conSim = ls.filter((x) => x.simulado != null).length;
    const nota = ds.length ? ds.reduce((s, x) => s + x.juez!.nota, 0) / ds.length : null;
    md.push(`## ${sit}`, ``, `- Lector real: ${ls.filter((x) => x.pasaConReal).length}/${ls.length} lecturas con las que el caso pasa; misma intención que el simulado en ${igual}/${conSim}.`,
      `- Duda real: ${ds.length} respuestas juzgadas · nota promedio ${nota == null ? "—" : nota.toFixed(1)} · ${ds.filter((x) => !x.juez!.responde).length} no contestan · ${ds.filter((x) => x.juez!.inventa).length} inventan · ${ds.filter((x) => x.juez!.voseo).length} con voseo`, ``);
    for (const x of ls.filter((y) => !y.pasaConReal)) md.push(`  - ✗ lector ${x.caso} (${x.donde}): leyó ${x.real ?? "nada"} [${x.motivo}] · ${x.fallasConReal[0] ?? ""}`);
    md.push(``);
    for (const d of dudas.filter((y) => y.situacion === sit)) md.push(`### ${d.caso} · «${d.texto}» · nota ${d.juez?.nota ?? "?"}`, ``, `> ${d.respuesta || "(la frase fija de que no sabe)"}`, ``, `Juez: ${d.juez?.comentario ?? "(sin juicio)"}${d.fallaron.length ? ` · controles que fallaron: ${d.fallaron.join(", ")}` : ""}`, ``);
  }
  if (sims.length) md.push(`## Usuarios simulados (mapa)`, ``, ...(sims as Array<{ persona: string; turnos: number; seFue: boolean; juicio: { respuestas: Array<{ n: number; si: boolean; turno: number; detalle: string }>; peldano: number } | null }>).map((s) => `- ${s.persona}: ${s.turnos} turnos${s.seFue ? " (se fue)" : ""} · peldaño ${s.juicio?.peldano ?? "?"} · ${s.juicio?.respuestas.filter((x) => x.si).map((x) => `P${x.n}@t${x.turno}: ${x.detalle}`).join(" | ") || "sin fallas"}`), ``);
  // Tanda 4 (C): lo que los controles frenaron en cada simulado, para saber qué le pasó a quien se fue.
  for (const s of sims as Array<{ persona: string; frenos?: Array<{ pregunta: string; frenadas: Array<{ intento: number; texto: string; fallas: string[] }>; salio: string; fija: boolean }> }>) {
    const fs = (s.frenos ?? []).filter((f) => f.frenadas.length);
    if (!fs.length) continue;
    md.push(``, `### Frenos · ${s.persona}`, ``);
    for (const f of fs) md.push(`- «${f.pregunta}» → ${f.fija ? "salió la frase fija" : "salió una respuesta"}; frenó ${f.frenadas.map((x) => `intento ${x.intento}: ${x.fallas.join(" / ")}`).join(" · ")}`);
  }
  writeFileSync(join(salida, "resumen.md"), md.join("\n"));
  console.log(`total de la corrida: US$ ${gastado().toFixed(3)} · ${salida}`);
}
if (process.argv[1]?.endsWith("con-gasto.ts")) void main();
