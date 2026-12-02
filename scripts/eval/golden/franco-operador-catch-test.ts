// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-OPERADOR (02-dic-2026, «Franco operador: etapa 1, el mapa y dónde se busca»). Franco deja de solo responder: busca un
// lugar (estación o comuna, sin barrios), cuenta y compara zonas con el perfil de la persona, propone UNA alternativa con cifras, mueve
// el mapa y filtra hablando. Este tier fija lo que no puede depender del modelo:
//   §1 los lugares · §2 los conteos de una zona · §3 cuándo propone otra zona · §4 LO RESERVADO (al modelo no le llega ni un id ni una
//   cifra de un depto) · §5 los comandos que recibe el mapa · §6 los topes (3 vueltas, 12 s, US$ 0,50 al día) · §7 «rinde» es verbo ·
//   §8 el prompt · §9 la pantalla.
// Cada sección se escribió EN ROJO antes de su código. 0 tokens, sin base: el universo es sintético, armado alrededor de estaciones
// reales de la lista del repo.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { METRO_STATIONS } from "../../../src/lib/metro-stations";

const RAIZ = join(__dirname, "../../..");
const leer = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8") : "");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

const UF = 40_000;
type Cand = { id: string; comuna: string; lat: number; lng: number; dormitorios: number; precioUF: number; m2: number | null; n: number | null; score: number | null; arriendo: number | null; flujo: Record<30 | 25 | 20 | 15, number | null>; comprar: Record<30 | 25 | 20 | 15, boolean> };
let seq = 0;
const est = (n: string) => { const s = METRO_STATIONS.find((x) => x.name === n); if (!s) throw new Error(`no está la estación ${n}`); return s; };
/** n deptos a ~300 m de una estación (dentro del radio), con su precio, dormitorios, arriendo y flujo. */
function cerca(estacion: string, comuna: string, n: number, o: { precioUF: number; dorm?: number; capPct?: number; flujo?: number; plazo25?: boolean }): Cand[] {
  const s = est(estacion);
  return Array.from({ length: n }, (_, i) => {
    const ang = (i / Math.max(1, n)) * 2 * Math.PI;
    const precio = o.precioUF + i;
    const arriendo = o.capPct == null ? null : Math.round((precio * UF * (o.capPct / 100)) / 12);
    return {
      id: `aviso-${String(++seq).padStart(5, "0")}-${estacion.replace(/\s/g, "")}`, comuna, lat: s.lat + Math.sin(ang) * 0.0025, lng: s.lng + Math.cos(ang) * 0.0025,
      dormitorios: o.dorm ?? 2, precioUF: precio, m2: 50, n: 12, score: 70, arriendo,
      flujo: { 30: o.flujo ?? -50_000, 25: o.flujo ?? -80_000, 20: null, 15: null }, comprar: { 30: true, 25: o.plazo25 ?? true, 20: false, 15: false },
    };
  });
}

export async function runFrancoOperador(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-OPERADOR (Franco busca, cuenta, propone y mueve el mapa · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    let O: Record<string, any> = {};
    try { O = await import("../../../src/lib/franco-conversa/operador"); } catch (e) { F(`0 · no existe src/lib/franco-conversa/operador.ts (${(e as Error).message.slice(0, 80)})`); }
    const fn = (k: string) => { if (typeof O[k] !== "function") { F(`0 · operador no exporta ${k}`); return null; } return O[k]; };

    // ── 1 · LOS LUGARES: estaciones y comunas; ni barrios ni otras referencias ──
    const buscarLugar = fn("buscarLugar");
    if (buscarLugar) {
      const m = buscarLugar("cerca del metro Manquehue");
      if (m?.lugar?.tipo !== "estacion" || m.lugar.nombre !== "Manquehue" || m.lugar.operando !== true) F("1.1 · «cerca del metro Manquehue» no da la estación Manquehue en operación");
      const p = buscarLugar("Providencia");
      if (p?.lugar?.tipo !== "comuna" || p.lugar.nombre !== "Providencia") F("1.2 · «Providencia» no da la comuna");
      const ec = buscarLugar("Estación Central");
      if (ec?.lugar?.tipo !== "comuna") F("1.3 · «Estación Central» a secas es la comuna (la estación se pide con «metro»)");
      const ecm = buscarLugar("metro Estación Central");
      if (ecm?.lugar?.tipo !== "estacion" || ecm.lugar.nombre !== "Estación Central") F("1.3 · «metro Estación Central» no da la estación");
      const n = buscarLugar("la estación Ñuñoa");
      if (n?.lugar?.tipo !== "estacion" || n.lugar.nombre !== "Ñuñoa") F("1.4 · «la estación Ñuñoa» no da la estación (con «estación», manda la estación)");
      const sm = buscarLugar("Santa Isabel");
      if (sm?.lugar?.tipo !== "estacion") F("1.5 · un nombre de estación de dos palabras se reconoce sin decir «metro»");
      const b = buscarLugar("Barrio Italia");
      if (b?.lugar || b?.motivo !== "no_conozco") F("1.6 · un barrio no es un lugar que Franco busque: debe decir que no lo conoce");
      const golf = buscarLugar("cerca de El Golf");
      if (golf?.lugar?.tipo !== "estacion" || golf.lugar.nombre !== "El Golf") F("1.6 · «El Golf» es una estación (L1): se busca como estación");
      const fut = buscarLugar("metro Brasil");
      if (fut?.lugar?.tipo !== "estacion" || fut.lugar.operando !== false) F("1.7 · una estación de la Línea 7 sale como en operación");
      const sb = buscarLugar("San Bernardo");
      if (sb?.lugar || sb?.motivo !== "fuera") F("1.8 · una comuna fuera de las del mapa (San Bernardo) debe salir como fuera de cobertura, no como desconocida");
      const l7 = buscarLugar("y en la Línea 7?");
      if (l7?.lugar || l7?.motivo !== "linea" || l7?.operando !== false) F("1.10 · «la Línea 7» no sale como una línea que todavía no opera");
      const l1 = buscarLugar("algo en la linea 1");
      if (l1?.lugar || l1?.motivo !== "linea" || l1?.operando !== true) F("1.10 · «la línea 1» no sale como una línea en operación (se pide una estación)");
      const vacio = buscarLugar("");
      if (vacio?.lugar) F("1.9 · un texto vacío da un lugar");
    }

    // ── 2 · LOS CONTEOS DE UNA ZONA ──
    // convienen: todos los del universo en el lugar (Comprar a 30 años); le alcanzan: Comprar a SU plazo con precio bajo su tope (la
    // misma cuenta del contador del mapa); los ids que se muestran son los que le alcanzan (o los que convienen si todavía no hay tope).
    const medirZona = fn("medirZona");
    seq = 0;
    const U: Cand[] = [
      ...cerca("Manquehue", "Las Condes", 20, { precioUF: 5200, capPct: 5.3 }),
      ...cerca("Manquehue", "Las Condes", 1, { precioUF: 3300, capPct: 5.4, dorm: 1 }),
      ...cerca("Manuel Montt", "Providencia", 10, { precioUF: 3000, capPct: 6.2, dorm: 1, flujo: 10_000 }),
      ...cerca("Manuel Montt", "Providencia", 8, { precioUF: 3100, capPct: 6.3, dorm: 2 }),
      ...cerca("Manuel Montt", "Providencia", 4, { precioUF: 5500, capPct: 6.0, dorm: 2 }),
      ...cerca("Los Leones", "Providencia", 6, { precioUF: 3200, capPct: 5.0 }),
      ...cerca("Santa Isabel", "Santiago", 30, { precioUF: 2500, capPct: 6.5, plazo25: false }),
    ];
    const lugarDe = (t: string) => buscarLugar?.(t)?.lugar;
    const PERFIL = { topeUF: 3500, plazo: 30 as const };
    if (medirZona && buscarLugar) {
      const mq = medirZona(U, lugarDe("metro Manquehue"), PERFIL, {}, UF);
      if (mq.convienen !== 21 || mq.leAlcanzan !== 1) F(`2.1 · Manquehue: convienen ${mq.convienen} (21) y le alcanzan ${mq.leAlcanzan} (1)`);
      if (mq.ids?.length !== 1) F("2.1 · los ids que se muestran no son los que le alcanzan");
      const mm = medirZona(U, lugarDe("metro Manuel Montt"), PERFIL, {}, UF);
      if (mm.leAlcanzan !== 18 || mm.convienen !== 22) F(`2.2 · Manuel Montt: le alcanzan ${mm.leAlcanzan} (18), convienen ${mm.convienen} (22)`);
      if (mm.rindePct == null || Math.abs(mm.rindePct - 6.2) > 0.15) F(`2.2 · el rinde de la zona no es la mediana de los que convienen (${mm.rindePct})`);
      const d1 = medirZona(U, lugarDe("metro Manuel Montt"), PERFIL, { dormitorios: [1] }, UF);
      if (d1.leAlcanzan !== 10 || d1.ids.length !== 10) F("2.3 · el filtro de 1 dormitorio no deja los 10 de 1 dormitorio");
      const solos = medirZona(U, lugarDe("metro Manuel Montt"), PERFIL, { solos: true }, UF);
      if (solos.leAlcanzan !== 10) F("2.4 · «que se paguen solos» no deja los de flujo ≥ 0 a su plazo");
      const tope = medirZona(U, lugarDe("metro Manuel Montt"), PERFIL, { maxUF: 3005 }, UF);
      if (tope.leAlcanzan !== 6) F(`2.5 · «bajo UF 3.005» no corta por precio (${tope.leAlcanzan})`);
      const sinPerfil = medirZona(U, lugarDe("metro Manuel Montt"), null, {}, UF);
      if (sinPerfil.leAlcanzan !== null || sinPerfil.ids.length !== 22) F("2.6 · sin tope (guion a medias) muestra los que convienen y no inventa «le alcanzan»");
      const plazo25 = medirZona(U, lugarDe("Santiago"), { topeUF: 3500, plazo: 25 }, {}, UF);
      if (plazo25.leAlcanzan !== 0 || plazo25.convienen !== 30) F("2.7 · a 25 años, los que no son Comprar a 25 no le alcanzan");
      const pocos = medirZona(U, lugarDe("metro Los Leones"), PERFIL, {}, UF);
      if (pocos.rindePct !== null) F("2.8 · con menos deptos que el mínimo, la zona no tiene mediana de rinde (no se inventa)");
      const com = medirZona(U, lugarDe("Providencia"), PERFIL, {}, UF);
      if (com.convienen !== 28) F(`2.9 · una comuna cuenta los del universo con esa comuna (${com.convienen})`);
    }

    // ── 3 · CUÁNDO PROPONE OTRA ZONA (una sola, vecina, nunca dos veces la misma ni al mismo pedido) ──
    const alternativa = fn("alternativa");
    if (alternativa && buscarLugar) {
      const r = alternativa(U, lugarDe("metro Manquehue"), PERFIL, UF, []);
      // La vecina más cercana por paradas que gana: Pedro de Valdivia (a ~650 m de Manuel Montt, su radio de 1 km recoge esos deptos).
      // Los Leones queda antes en la línea pero tiene 6, menos que el mínimo para decir lo que rinde: no se propone sin esa cifra.
      if (!r?.propuesta || r.propuesta.lugar.nombre !== "Pedro de Valdivia") F(`3.1 · con 1 que le alcanza en Manquehue, debe proponer la vecina más cercana que gana, Pedro de Valdivia (propuso ${r?.propuesta?.lugar?.nombre ?? "nada"})`);
      if (r?.propuesta && (r.propuesta.leAlcanzan < 3 || r.propuesta.rindePct < 5.3)) F("3.1 · la propuesta no gana: menos de 3 o rinde menos que la pedida");
      if (r?.pedida?.leAlcanzan !== 1) F("3.1 · la alternativa no trae la zona pedida con sus cifras");
      const opP = fn("opcionesPropuesta")?.(r, PERFIL, UF) ?? [];
      if (!opP[0]?.afinar?.length) F("3.6 · «Ver Pedro de Valdivia» no trae opciones para afinar (1 y 2 dormitorios)");
      const r2 = alternativa(U, lugarDe("metro Manuel Montt"), PERFIL, UF, []);
      if (r2?.propuesta) F("3.2 · con 18 que le alcanzan y ninguna vecina que gane por los dos lados, no debe proponer otra zona");
      const r3 = alternativa(U, lugarDe("metro Manquehue"), PERFIL, UF, [{ pedido: "Manquehue", alternativa: "Manuel Montt" }]);
      if (r3?.propuesta) F("3.3 · si ya propuso para ese pedido en el hilo, no insiste");
      const r4 = alternativa(U, lugarDe("metro Manquehue"), PERFIL, UF, [{ pedido: "El Golf", alternativa: "Pedro de Valdivia" }]);
      if (r4?.propuesta?.lugar?.nombre === "Pedro de Valdivia") F("3.3 · una zona ya propuesta en el hilo vuelve a proponerse");
      if (r4?.propuesta?.lugar?.nombre !== "Manuel Montt") F("3.3 · sin Pedro de Valdivia, la siguiente vecina que gana es Manuel Montt");
      const lejos = alternativa(U, lugarDe("metro Manquehue"), PERFIL, UF, []);
      if (lejos?.propuesta?.lugar?.nombre === "Santa Isabel") F("3.4 · propone una estación de otra línea y lejos (no es vecina)");
      const sn = alternativa(U, lugarDe("metro Manquehue"), null, UF, []);
      // Sin tope (el guion a medias) no hay «le alcanzan» con que ganar: no propone (02-dic-2026, el caso O05 del gate propuso Las Condes).
      if (sn?.propuesta || sn?.motivo !== "sin_tope") F("3.5 · sin tope, la alternativa propone otra zona (debe decir sin_tope y no proponer)");
    }

    // ── 4 · LO RESERVADO: al modelo no llega ni un id ni una cifra de un depto ──
    const ejecutar = fn("ejecutarHerramienta");
    const ctxBase = { universo: U, uf: UF, perfil: PERFIL, faltan: [] as string[], vista: null, propuestas: [], guionCompleto: true, respondidas: ["renta", "edad", "pie", "deudas"], tresVistos: false };
    const ids = new Set(U.map((c) => c.id));
    const llamadas: Array<[string, Record<string, unknown>]> = [
      ["buscar_lugar", { texto: "metro Manquehue" }], ["contar_zona", { lugar: "metro Manuel Montt" }], ["comparar_zonas", { lugares: ["metro Manquehue", "metro Manuel Montt"] }],
      ["alternativas", { lugar: "metro Manquehue" }], ["mover_mapa", { lugar: "metro Manuel Montt" }], ["filtrar", { dormitorios: [1] }], ["mostrar_tres", {}],
      ["llevar_a", { accion: "ver_depto", cual: 1 }],
    ];
    if (ejecutar) {
      for (const [nombre, input] of llamadas) {
        const r = ejecutar(nombre, input, ctxBase);
        const txt = String(r?.paraModelo ?? "");
        if (!txt) { F(`4.0 · ${nombre} no devuelve nada para el modelo`); continue; }
        if (Array.from(ids).some((id) => txt.includes(id)) || /aviso-\d{5}/.test(txt)) F(`4.1 · ${nombre} le pasa ids de deptos al modelo`);
        if (/"?(arriendo|flujo|score|precioUF|cap_?rate_?depto)"?\s*:/i.test(txt)) F(`4.2 · ${nombre} le pasa cifras de un depto al modelo`);
      }
      const desconocida = ejecutar("comprar_creditos", {}, ctxBase);
      if (desconocida?.comando) F("4.3 · una herramienta desconocida produce un comando");
    }

    // ── 5 · LOS COMANDOS QUE RECIBE EL MAPA ──
    const validar = fn("validarComando");
    if (ejecutar) {
      const mv = ejecutar("mover_mapa", { lugar: "metro Manuel Montt" }, ctxBase);
      const c = mv?.comando;
      if (c?.tipo !== "mostrar" || c.ids?.length !== 18 || c.n !== 18 || !/Manuel Montt/.test(c.etiqueta ?? "")) F("5.1 · mover_mapa no manda al mapa los 18 que le alcanzan cerca de Manuel Montt");
      if (c && (typeof c.lugar?.lat !== "number" || c.lugar?.tipo !== "estacion")) F("5.1 · el comando no lleva el lugar (para el círculo de la estación)");
      const af = mv?.afinar ?? [];
      if (!Array.isArray(af) || af.length < 1 || af.length > 2) F(`5.2 · después de mostrar, entre una y dos opciones para afinar (${af?.length})`);
      for (const o of af) if (o?.comando?.tipo !== "mostrar" || !o.comando.ids.every((id: string) => c?.ids?.includes(id))) F("5.2 · una opción para afinar no es un subconjunto de lo que se muestra");
      if (af.length && !af.some((o: { texto: string }) => /dormitorio/.test(o.texto))) F("5.2 · con dos tipos de depto, las opciones para afinar no son por dormitorios");
      const cero = ejecutar("mover_mapa", { lugar: "metro Brasil" }, ctxBase);
      if (cero?.comando) F("5.3 · una estación que todavía no abre mueve el mapa");
      const fil = ejecutar("filtrar", { dormitorios: [1] }, { ...ctxBase, vista: { lugar: "metro Manuel Montt", filtro: {} } });
      if (fil?.comando?.tipo !== "mostrar" || fil.comando.n !== 10) F("5.4 · filtrar no se aplica sobre la vista de Franco (10 de 1 dormitorio cerca de Manuel Montt)");
      const est5 = ejecutar("filtrar", { estacionamiento: true }, ctxBase);
      if (est5?.comando || !/estacionamiento/i.test(String(est5?.paraModelo ?? ""))) F("5.5 · el estacionamiento no tiene dato: no filtra y lo dice");
      const tresMedio = ejecutar("mostrar_tres", {}, { ...ctxBase, guionCompleto: false, faltan: ["pie", "renta"] });
      if (tresMedio?.comando || !/pie/.test(String(tresMedio?.paraModelo ?? ""))) F("5.6 · los 3 mejores con el guion a medias no se muestran y dice qué falta");
      const tresOk = ejecutar("mostrar_tres", {}, ctxBase);
      if (tresOk?.comando?.tipo !== "tres") F("5.6 · con el guion completo, mostrar_tres pide los 3 mejores");
      const vd = ejecutar("llevar_a", { accion: "ver_depto", cual: 2 }, { ...ctxBase, tresVistos: true });
      if (vd?.comando?.tipo !== "boton" || vd.comando.accion !== "ver_depto" || vd.comando.cual !== 2) F("5.7 · «Ver este depto» es un botón, nunca una acción directa");
      const cc = ejecutar("llevar_a", { accion: "comprar_creditos" }, ctxBase);
      if (cc?.comando) F("5.7 · llevar_a acepta algo que no es «Ver este depto» ni «Crear cuenta»");
      const an = ejecutar("anotar", { campo: "pie", valor: 40_000_000, unidad: "$" }, { ...ctxBase, respondidas: ["renta", "edad"] });
      if (an?.comando?.tipo !== "anotar" || an.comando.clave !== "pie") F("5.8 · una respuesta del guion todavía sin responder se anota");
      const yaResp = ejecutar("anotar", { campo: "pie", valor: 40_000_000, unidad: "$" }, ctxBase);
      if (yaResp?.comando) F("5.8 · una respuesta ya dada se cambia desde una frase (eso es la etapa 3, con confirmación)");
    }
    if (validar) {
      if (!validar({ tipo: "mostrar", ids: ["a"], n: 1, etiqueta: "cerca de X", lugar: { tipo: "estacion", nombre: "X", lat: -33.4, lng: -70.6, radioM: 1000 } })) F("5.9 · un comando mostrar válido no pasa");
      if (validar({ tipo: "mostrar", ids: "a", n: 1, etiqueta: "x" })) F("5.9 · un comando mal formado pasa");
      if (validar({ tipo: "pagar" })) F("5.9 · un tipo de comando desconocido pasa");
      if (validar({ tipo: "boton", accion: "comprar" })) F("5.9 · un botón que no es ver_depto ni crear_cuenta pasa");
      if (validar({ tipo: "mostrar", ids: Array.from({ length: 5000 }, (_, i) => `x${i}`), n: 5000, etiqueta: "x", lugar: null })) F("5.9 · un comando con miles de ids pasa (tope)");
    }
    const lineaMostrar = fn("lineaMostrar"), chipVista = fn("chipVista");
    if (lineaMostrar && lineaMostrar(13, "cerca de Manuel Montt") !== "Te muestro los 13 cerca de Manuel Montt.") F("5.10 · la línea de lo que hizo no es la de la lámina 10");
    if (lineaMostrar && !/^Te muestro el único cerca de Manquehue\.$/.test(lineaMostrar(1, "cerca de Manquehue"))) F("5.10 · con uno, la línea no dice «el único»");
    if (chipVista) { const ch = chipVista(13, "cerca de Manuel Montt"); if (ch?.fuerte !== "13 deptos" || ch?.resto !== "cerca de Manuel Montt") F("5.11 · el chip no es «13 deptos · cerca de Manuel Montt»"); }
    if (chipVista && chipVista(1, "x")?.fuerte !== "1 depto") F("5.11 · el chip con uno dice «deptos»");

    // ── 6 · LOS TOPES ──
    const P = await import("../../../src/lib/franco-conversa/prompt");
    if ((P as Record<string, unknown>).LIMITE_MS !== 12_000) F("6.1 · el turno no tiene 12 segundos");
    if (O.MAX_VUELTAS_HERRAMIENTA !== 3) F("6.2 · el tope de vueltas de herramienta no es 3");
    if (O.TOPE_COSTO_DIA_USD !== 0.5) F("6.3 · el tope de gasto por dispositivo al día no es US$ 0,50");
    // El tope de vueltas se mide corriendo el turno con un modelo falso que SIEMPRE pide una herramienta.
    const T = await import("../../../src/lib/franco-conversa/turno");
    const pedidos: Array<Record<string, unknown>> = [];
    const respuestaTool = { content: [{ type: "tool_use", id: "t1", name: "contar_zona", input: { lugar: "metro Manuel Montt" } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } };
    const respuestaFin = (txt: string) => ({ content: [{ type: "text", text: JSON.stringify({ fila: "ninguna", respuesta: txt }) }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } });
    const falso = (siempreTool: boolean, textos: string[] = []) => ({ messages: { stream: (params: Record<string, unknown>) => {
      pedidos.push(params);
      // Sin tope el turno pediría herramientas para siempre: a las 10 llamadas el falso corta, y el tier sale ROJO en vez de colgarse.
      if (pedidos.length > 10) throw new Error("el turno no corta las vueltas de herramienta (más de 10 llamadas)");
      const sinTools = (params.tool_choice as { type?: string } | undefined)?.type === "none";
      const r = siempreTool && !sinTools ? respuestaTool : respuestaFin(textos.shift() ?? "Cerca de Manuel Montt te alcanzan 18.");
      return { on: () => undefined, finalMessage: async () => r };
    } } });
    const MD = (await import("../../../src/lib/franco-conversa/criterio-md")).CRITERIO_MD;
    const turno = (T as Record<string, any>).ejecutarTurno;
    if (typeof turno !== "function") F("6.4 · turno no exporta ejecutarTurno");
    else {
      const r = await turno({ cliente: falso(true), md: MD, partes: { fija: "x", variable: "y" }, pregunta: "Muéstrame Manuel Montt", perfil: {}, herramientas: { ctx: ctxBase } });
      const conTools = pedidos.filter((p) => Array.isArray(p.tools) && (p.tool_choice as { type?: string } | undefined)?.type !== "none").length;
      if (conTools !== 3) F(`6.4 · el turno hizo ${conTools} vueltas de herramienta (tope 3)`);
      if ((pedidos[pedidos.length - 1]?.tool_choice as { type?: string } | undefined)?.type !== "none") F("6.4 · pasado el tope, la última llamada no prohíbe herramientas");
      if (!r || typeof r.visible !== "string" || !r.visible) F("6.4 · pasado el tope, el turno no responde con lo que tiene");
      if (!Array.isArray(r?.comandos)) F("6.5 · el turno no devuelve los comandos para el mapa");
    }
    // 6.8 · Con una propuesta el mapa no se mueve, y lo que la persona comparó manda sobre una alternativa buscada de paso (02-dic-2026,
    // casos O01 y O03 del gate del juez). Un modelo falso con guion: primero las herramientas, después el JSON con la propuesta.
    const guion = (pasos: Array<Array<[string, Record<string, unknown>]>>, propuestaTxt: string) => {
      let k = 0;
      return { messages: { stream: () => {
        const p = pasos[k++];
        const r = p ? { content: p.map(([name, input], i) => ({ type: "tool_use", id: `g${k}${i}`, name, input })), stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } }
          : { content: [{ type: "text", text: JSON.stringify({ fila: "ninguna", respuesta: "En Manquehue te alcanza 1 y en Pedro de Valdivia más.", propuesta: propuestaTxt }) }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } };
        return { on: () => undefined, finalMessage: async () => r };
      } } };
    };
    if (typeof turno === "function") {
      const o1 = await turno({ cliente: guion([[["alternativas", { lugar: "metro Manquehue" }], ["mover_mapa", { lugar: "metro Manquehue" }]]], "¿Te los muestro?"), md: MD, partes: { fija: "x", variable: "y" }, pregunta: "Muéstrame Manquehue", perfil: {}, herramientas: { ctx: ctxBase } });
      if (!o1?.comparacion?.some((f: { destacada: boolean }) => f.destacada)) F("6.8 · con una alternativa y su propuesta, el turno no arma la comparación");
      if (o1?.comandos?.some((c: { tipo: string }) => c.tipo === "mostrar")) F("6.8 · con una propuesta en pantalla, el turno igual mueve el mapa (la persona elige con los botones)");
      const o3 = await turno({ cliente: guion([[["comparar_zonas", { lugares: ["metro Manuel Montt", "Santiago"] }], ["alternativas", { lugar: "metro Manquehue" }]]], "¿Te muestro alguna?"), md: MD, partes: { fija: "x", variable: "y" }, pregunta: "¿Manuel Montt o Santiago?", perfil: {}, herramientas: { ctx: ctxBase } });
      const nombres = (o3?.comparacion ?? []).map((f: { nombre: string }) => f.nombre).join(",");
      if (!/Manuel Montt/.test(nombres) || !/Santiago/.test(nombres) || /Pedro de Valdivia/.test(nombres)) F(`6.8 · al comparar dos lugares, la tabla no es la de esos dos (sale: ${nombres || "nada"})`);
    }
    // 6.9 · Si una herramienta dio el lugar por fuera del mapa, la primera frase lo dice: si el modelo abre con cifras, se pide otra versión.
    if (typeof turno === "function") {
      let k9 = 0;
      const textos9 = ["En San Miguel te alcanzan 223. San Bernardo queda fuera de las comunas donde busco hoy.", "San Bernardo queda fuera de las comunas donde busco hoy. En San Miguel te alcanzan 223."];
      const cli9 = { messages: { stream: () => {
        const r = k9++ === 0 ? { content: [{ type: "tool_use", id: "f1", name: "buscar_lugar", input: { texto: "San Bernardo" } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } }
          : { content: [{ type: "text", text: JSON.stringify({ fila: "ninguna", respuesta: textos9.shift() ?? "San Bernardo queda fuera de las comunas donde busco hoy." }) }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } };
        return { on: () => undefined, finalMessage: async () => r };
      } } };
      const r9 = await turno({ cliente: cli9, md: MD, partes: { fija: "x", variable: "y" }, pregunta: "Muéstrame San Bernardo", perfil: {}, herramientas: { ctx: ctxBase } });
      if (!/^San Bernardo queda fuera/.test(r9?.respuesta ?? "")) F(`6.9 · con un lugar fuera del mapa, la respuesta abre con otra cosa («${(r9?.respuesta ?? "").slice(0, 40)}»)`);
    }
    // 6.10 · Con el mapa mostrando un lugar, «solo los de 1 dormitorio que se paguen solos» es filtrar, no una pregunta ambigua: si el
    // modelo contesta «¿Qué quieres saber?», el turno le pide otra versión CON herramientas (02-dic-2026, revisión a 390: salió la ambigua).
    if (typeof turno === "function") {
      let k10 = 0;
      const pedidos10: Array<Record<string, unknown>> = [];
      const cli10 = { messages: { stream: (params: Record<string, unknown>) => {
        pedidos10.push(params);
        const sinTools = (params.tool_choice as { type?: string } | undefined)?.type === "none";
        const n = k10++;
        const r = n === 0 ? { content: [{ type: "text", text: JSON.stringify({ fila: "ambigua", respuesta: "¿Qué quieres saber?", opciones: ["¿Dónde te alcanzan 1 dormitorio?", "¿Cuántos se pagan solos?"] }) }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } }
          : n === 1 && !sinTools ? { content: [{ type: "tool_use", id: "f10", name: "filtrar", input: { dormitorios: [1], solos: true } }], stop_reason: "tool_use", usage: { input_tokens: 10, output_tokens: 10 } }
          : { content: [{ type: "text", text: JSON.stringify({ fila: "ninguna", respuesta: "Listo: dejé los de 1 dormitorio que se pagan solos." }) }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 10 } };
        return { on: () => undefined, finalMessage: async () => r };
      } } };
      const ctx10 = { ...ctxBase, vista: { lugar: "Manuel Montt", filtro: {} } };
      const r10 = await turno({ cliente: cli10, md: MD, partes: { fija: "x", variable: "y" }, pregunta: "solo los de 1 dormitorio que se paguen solos", perfil: {}, herramientas: { ctx: ctx10 } });
      if ((r10?.opciones ?? []).length > 0 || /Qué quieres saber/.test(r10?.visible ?? "")) F("6.10 · con el mapa mostrando un lugar, un pedido de filtro queda como pregunta ambigua");
      if (!r10?.comandos?.some((c: { tipo: string }) => c.tipo === "mostrar")) F("6.10 · el pedido de filtro no termina filtrando el mapa (no hay comando mostrar)");
      // Y sin vista, una pregunta ambigua de verdad sigue siendo ambigua.
      k10 = 0;
      const r10b = await turno({ cliente: cli10, md: MD, partes: { fija: "x", variable: "y" }, pregunta: "¿Cuánto cuesta?", perfil: {}, herramientas: { ctx: ctxBase } });
      if ((r10b?.opciones ?? []).length < 2) F("6.10 · sin vista, «¿Cuánto cuesta?» dejó de ser ambigua");
    }
    const ruta = sinComentarios(leer("src/app/api/asesoria/preguntar/route.ts"));
    if (!/topeCosto\(/.test(ruta)) F("6.6 · la ruta no mira el gasto del dispositivo en el día");
    if (!/t: "buscando"/.test(ruta)) F("6.7 · la ruta no avisa «Franco está buscando» mientras corre una herramienta");
    const topes = sinComentarios(leer("src/lib/franco-conversa/topes-servidor.ts"));
    if (!/export async function topeCosto/.test(topes) || !/costo_usd/.test(topes) || !/TOPE_COSTO_DIA_USD/.test(topes)) F("6.6 · topeCosto no suma costo_usd contra TOPE_COSTO_DIA_USD");

    // ── 7 · «RINDE» ES VERBO ──
    const RS = (T as Record<string, unknown>).RINDE_SUSTANTIVO as RegExp | undefined;
    if (!(RS instanceof RegExp)) F("7.1 · turno no exporta RINDE_SUSTANTIVO");
    else {
      for (const mal of ["Tiene un rinde de 5,6 %.", "con rinde 5,6 % al año", "el mejor rinde está en Ñuñoa", "Su rinde es bueno."]) if (!RS.test(mal)) F(`7.1 · no caza «${mal}»`);
      for (const bien of ["Rinde 5,6 % al año por arriendo.", "El A rinde 5,6 % al año.", "los de Manuel Montt rinden más", "lo que rinde al año"]) if (RS.test(bien)) F(`7.1 · caza «${bien}», que está bien`);
    }
    if (typeof turno === "function") {
      pedidos.length = 0;
      const r = await turno({ cliente: falso(false, ["El depto tiene un rinde de 5,6 %.", "El depto rinde 5,6 % al año por arriendo."]), md: MD, partes: { fija: "x", variable: "y" }, pregunta: "¿Cuánto rinde?", perfil: {} });
      if (pedidos.length < 2 || /un rinde/.test(r?.visible ?? "")) F("7.2 · con «un rinde de», el turno no pide otra versión");
    }
    const copys = ["src/lib/asesoria/copy.ts", "src/lib/asesoria/vista-perfil.ts", "src/lib/asesoria/recorrido.ts", "src/lib/franco-conversa/operador.ts"].map((f) => sinComentarios(leer(f))).join("\n");
    if (RS instanceof RegExp && RS.test(copys)) F(`7.3 · un texto de la pantalla usa «rinde» como sustantivo: «${copys.match(RS)?.[0]}»`);

    // ── 8 · EL PROMPT ──
    const reglas = String((P as Record<string, unknown>).REGLAS_FRANCO ?? "");
    if (/tú no cambias la búsqueda/i.test(reglas) || /yo no cambio la búsqueda/i.test(String((P as Record<string, any>).textoPaso?.("donde") ?? ""))) F("8.1 · el prompt sigue diciendo que Franco no cambia la búsqueda");
    if (!/barrio/i.test(reglas)) F("8.2 · el prompt no dice qué hacer con un barrio u otra referencia");
    if (!/no vet/i.test(reglas)) F("8.3 · el prompt no dice que Franco no veta (dice el hecho con cifras y pregunta)");
    if (!/estacionamiento/i.test(reglas)) F("8.4 · el prompt no dice que no hay dato de estacionamiento");
    const esq = JSON.stringify((P as Record<string, unknown>).ESQUEMA_RESPUESTA ?? {});
    if (!/propuesta/.test(esq)) F("8.5 · el esquema no tiene el segundo mensaje de la propuesta");
    const H = O.HERRAMIENTAS as Array<{ name: string }> | undefined;
    const nombres = (H ?? []).map((h) => h.name).sort().join(",");
    if (nombres !== ["alternativas", "anotar", "buscar_lugar", "comparar_zonas", "contar_zona", "filtrar", "llevar_a", "mostrar_tres", "mover_mapa"].sort().join(",")) F(`8.6 · las herramientas no son las de la etapa 1 (${nombres})`);

    // ── 9 · LA PANTALLA ──
    const as = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    if (!/m\.t === "buscando"/.test(as)) F("9.1 · la pantalla no muestra «Franco está buscando»");
    if (!/aplicarComando\(/.test(as)) F("9.2 · la pantalla no aplica los comandos de Franco");
    if (!/vistaFranco/.test(as) || !/VISTA_FRANCO_COPY\.volver/.test(as)) F("9.3 · la vista de Franco no tiene «Volver a mis deptos»");
    if (!/data-asesoria="comparacion"/.test(as)) F("9.4 · la comparación de dos zonas no se dibuja");
    if (!/data-asesoria="barra-operador"/.test(as)) F("9.5 · en el teléfono, la barra de lo que hizo Franco no existe");
    if (!/zona=\{/.test(sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"))) || !/zona\?: /.test(sinComentarios(leer("src/app/explorar/mapa-explorar.tsx")))) F("9.6 · el mapa no recibe la zona (el círculo de la estación)");
    // Cableado, no presencia: el fin del turno aplica los comandos validados; la vista de Franco gobierna el filtro (con la zona) aunque el
    // guion esté a medias; «Volver» la borra; el mapa encuadra la zona aunque no haya deptos y dibuja la estación punteada.
    if (!/\(m\.comandos \?\? \[\]\)\.filter\(validarComando\)/.test(as) || !/for \(const c of comandos\) if \(c\.tipo !== "boton"\) aplicarComando\(/.test(as)) F("9.7 · el fin del turno no aplica los comandos validados");
    if (!/const claveFiltro = conVistaFranco \?/.test(as) || !/ids: new Set\(vistaFranco\.ids\)[^\n]*zona: vistaFranco\.lugar/.test(as)) F("9.8 · la vista de Franco no manda sobre el filtro del mapa");
    if (!/const volverDeVistaFranco = \(\) => \{ setVistaFranco\(null\)/.test(as)) F("9.9 · «Volver a mis deptos» no borra la vista de Franco");
    const mp = sinComentarios(leer("src/app/explorar/mapa-explorar.tsx"));
    if (!/const ps = deZona\.length \? \[\.\.\.base, \.\.\.deZona\] : base;/.test(mp) || !/new g\.maps\.Polyline\(\{[^}]*icons:/.test(mp)) F("9.10 · el mapa no encuadra la zona o no puntea la estación");
    // 9.11 · Tocar una opción de la propuesta cierra la duda (vuelve la pregunta del guion), y no antes (02-dic-2026).
    const asx = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    if (!asx.includes("alComando={(c, af) => { aplicarComando(c, af); if (x.propuesta && !x.cerrada) cerrarDuda(); }}")) F("9.11 · tocar una opción de la propuesta no cierra la duda: el guion queda esperando sin su pregunta");
    // 9.12 · La opción de la propuesta lleva sus opciones para afinar hasta el mapa (lámina 10: «1 dormitorio», «2 dormitorios»).
    if (!asx.includes("onClick={() => alComando(o.comando, o.afinar)} data-asesoria=\"propuesta-opcion\"")) F("9.12 · tocar «Ver …» de la propuesta no pasa sus opciones para afinar");
  } catch (e) {
    F(`excepción: ${(e as Error).message}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (!fallas.length) console.log("  ✓ FRANCO-OPERADOR verde");
  return { hard: fallas.length };
}

if (require.main === module) void runFrancoOperador().then((r) => process.exit(r.hard ? 1 : 0));
