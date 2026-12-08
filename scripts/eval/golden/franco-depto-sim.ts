// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO §7 · SIMULAR CON EL MOTOR (Franco dentro del depto, parte 2, 06-dic-2026). 0 tokens, sin red. Corre dentro del tier
// FRANCO-DEPTO (runFrancoDepto lo llama).
//   §7.1 Un guion por tipo de simulación (pie en %, en UF y en pesos; precio y rebaja; plazo; tasa y tasa preaprobada; subsidio; arriendo;
//        encadenar; volver al original): cada cifra del «antes» es la de la pantalla (deptoDelInforme sobre la misma corrida que dibuja
//        el informe) y cada cifra del «después», la del motor corrido DIRECTO con ese mismo cambio (recomputeResultsForLegacy, formatos
//        propios). Solo las cifras que cambian, y todas las que cambian. El chip «Pasa a X» solo si cambia el veredicto. Bajo 0,5 s.
//   §7.2 Un guion por caso raro: la frase exacta y el valor válido más cercano como botón, que corre el motor al tocarlo.
//   §7.3 El perfil: pie y plazo se ofrecen guardar y se guardan con «Sí, cámbialo»; la tasa solo preaprobada; el precio, el arriendo y el
//        subsidio NUNCA (ni tocando «Sí, cámbialo» a la fuerza). Lo que no se guarda no cambia el perfil, el tope ni nada de la base.
//        «Invertir con Franco» una vez tras simular un precio, nunca si ya está firmado.
//   §7.4 El lector con fichas fijas: cada ficha cerrada da los mismos pedidos que las reglas y la misma tarjeta; lo que no calza se
//        descarta. La ruta solo lo llama con una frase escrita, detrás del tope de costo, y anota el costo.
//   §7.5 Mis deptos: el «antes» es lo que dibuja la ficha (CuatroCifras) y lo que queda al mes del «después» es la sonda del motor fijo.
// Verificado en rojo por mutación (acta del 06-dic-2026 en docs/franco-operador/franco-en-el-depto-parte2.md).
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { recomputeResultsForLegacy } from "../../../src/lib/analysis/recompute-results-for-legacy";
import { sondaConPatch } from "../../../src/lib/analysis";
import { CuatroCifras } from "../../../src/components/invierte-v2/CuatroCifras";
import { deptoDelInforme, deptoDeMisDeptos, type DeptoAbierto } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { decidirEnDepto, DONDE_Y_PUNTAJE, SIN_MOTOR_COMPLETO, SUGERENCIA_PIE, sugerenciasDepto, vaAlLectorSim, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { motorDelInforme, motorDeMisDeptos } from "../../../src/lib/franco-conversa/depto/motor-sim";
import { leerPedidos, SIM_COPY, GUARDABLES, type MotorSim } from "../../../src/lib/franco-conversa/depto/simular";
import { pedidosDeFicha } from "../../../src/lib/franco-conversa/depto/prompt-sim";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta, frasesDe, MAX_FRASES, type MensajeFranco } from "../../../src/lib/franco-conversa/base/conversar";
import { perfilDeConversacion, filaDeConversacion } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { palabraProhibida } from "../../../src/lib/franco-conversa/base/voz";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

(globalThis as unknown as { React: typeof React }).React = React;
const leer = (p: string) => readFileSync(p, "utf8");

// ── FORMATOS PROPIOS (no los del módulo) ──
const mil = (n: number) => Math.round(n).toLocaleString("es-CL");
const pesos = (n: number) => `$${mil(Math.abs(n))}`;
const conSigno = (n: number) => `${Math.round(n) < 0 ? "−" : Math.round(n) > 0 ? "+" : ""}${pesos(n)}`;
const uf = (n: number) => `UF ${mil(n)}`;
const pct = (n: number) => `${String(Math.round(n * 10) / 10).replace(".", ",")} %`;
const rinde = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;

/** LO QUE DIBUJA LA PANTALLA con un input dado, corrido directo y escrito con formatos propios. */
function directo(inp: AnalisisInput, mediana: unknown) {
  const r = recomputeResultsForLegacy(inp, GOLDEN_UF, mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
  const m = r.metrics;
  const cs = m.capitalCashOnCash!;
  const div = m.dividendo ?? 0;
  return {
    r,
    cifras: {
      Dividendo: div > 0 ? pesos(div) : "$0",
      "Al mes": conSigno(m.flujoNetoMensual),
      "Para partir": pesos(cs.pieCLP + cs.gastosCompraCLP + Math.max(0, cs.capexCLP)),
      Rinde: rinde(m.rentabilidadBruta),
      Arriendo: pesos(m.ingresoMensual),
    } as Record<string, string>,
    score: Math.round(r.score),
    veredicto: r.veredicto as string,
  };
}

interface Turno { e: EstadoConversacion; texto: string; sim: Extract<MensajeFranco, { tipo: "simulacion" }> | null; opciones: { id: string; texto: string }[]; sugerencias: string[]; campo: string | null; enlaces: { tipo: string; href: string }[]; ms: number; mensajes: MensajeFranco[] }
function turno(e: EstadoConversacion, ctx: CtxDepto, ev: { dice?: string; toca?: string }): Turno {
  const t0 = performance.now();
  const r = decidirEnDepto(e, ev.toca ? { tipo: "toca", id: ev.toca } : { tipo: "dice", texto: ev.dice! }, ctx);
  const ms = performance.now() - t0;
  const resp = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 });
  const sim = (resp.mensajes.find((m) => m.tipo === "simulacion") ?? null) as Turno["sim"];
  return { e: r.estado, texto: resp.mensajes.map((m) => m.texto).join(" "), sim, opciones: resp.opciones as Turno["opciones"], sugerencias: resp.sugerencias, campo: resp.campo as string | null, enlaces: r.enlaces, ms, mensajes: resp.mensajes };
}

export async function runFrancoDeptoSim(F: (m: string) => void): Promise<string[]> {
  const todos: string[] = [];
  const AVISO = "11111111-2222-4333-8444-555555555555", ANALISIS = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const argsDe = (o: Partial<{ firmado: boolean; invertir: string | null }> = {}) => ({ analisisId: ANALISIS, avisoId: AVISO, lugar: "Ñuñoa", loQueVe: [], firmado: o.firmado ?? false, invertir: o.invertir === undefined ? "/invierte/contacto" : o.invertir });
  /** Un depto del informe y su motor, sobre un seed (o un fixture derivado de él). */
  const montar = (input: AnalisisInput, mediana: unknown, o: Partial<{ firmado: boolean; invertir: string | null }> = {}) => {
    const results = recomputeResultsForLegacy(input, GOLDEN_UF, mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
    const args = argsDe(o);
    const d = deptoDelInforme({ ...args, results, input, veredicto: (results.veredicto ?? null) as never });
    const motor = motorDelInforme({ input, results, ufFrozen: GOLDEN_UF, medianaComuna: mediana, asOf: GOLDEN_ASOF, args });
    return { d, motor, ctx: { depto: d, motor, mercado: { tasaPct: 4.5, uf: GOLDEN_UF } } as CtxDepto };
  };
  const s0 = GOLDEN_SEEDS[0], s3 = GOLDEN_SEEDS[3];
  const in0 = s0.input as AnalisisInput;
  const base = montar(in0, s0.mediana);
  const nuevo = () => estadoInicial({ cuenta: true });
  const precio0 = in0.precio, pie0UF = (in0.precio * in0.piePct) / 100;

  /** Revisa una tarjeta contra el motor corrido directo con `cambio`. */
  const revisar = (nombre: string, t: Turno, cambio: Partial<AnalisisInput>, o: { input?: AnalisisInput; mediana?: unknown; d?: DeptoAbierto; filasExtra?: Record<string, [string, string]>; motor?: MotorSim } = {}) => {
    const inp = o.input ?? in0, med = o.mediana ?? s0.mediana, d = o.d ?? base.d;
    if (!t.sim) { F(`7.1 · [${nombre}] no dibuja la tarjeta («${t.texto}»)`); return; }
    if (t.ms > 500) F(`7.1 · [${nombre}] tarda ${Math.round(t.ms)} ms (máximo 500)`);
    const antes = directo(inp, med), despues = directo({ ...inp, ...cambio }, med);
    // El «antes» es la pantalla: las mismas cifras que el depto abierto (que el §3 ata a Los números).
    const pantalla: Record<string, string | null> = { Dividendo: d.cifras.dividendo, "Al mes": d.cifras.queda, "Para partir": d.cifras.partir?.total ?? null, Rinde: d.cifras.rinde, Arriendo: d.cifras.arriendo };
    // La tarjeta NO lleva el puntaje (decisión de Fabrizio, 06-dic-2026): una fila «Puntaje» cae en «fila inesperada».
    const filas = new Map(t.sim.filas.map((f) => [f.k, f]));
    for (const k of Object.keys(antes.cifras)) {
      if (pantalla[k] != null && pantalla[k] !== antes.cifras[k]) F(`7.1 · [${nombre}] la pantalla dice ${k} ${pantalla[k]} y el motor directo ${antes.cifras[k]}`);
      const f = filas.get(k);
      const cambia = antes.cifras[k] !== despues.cifras[k];
      if (k === "Arriendo" && !("arriendo" in cambio)) { if (f) F(`7.1 · [${nombre}] muestra el arriendo sin que cambie`); continue; }
      if (cambia && !f) F(`7.1 · [${nombre}] ${k} cambia (${antes.cifras[k]} → ${despues.cifras[k]}) y la tarjeta no lo muestra`);
      if (!cambia && f) F(`7.1 · [${nombre}] la tarjeta muestra ${k} sin que cambie`);
      if (f && f.antes !== antes.cifras[k]) F(`7.1 · [${nombre}] el «antes» de ${k} es ${f.antes} y la pantalla dice ${antes.cifras[k]}`);
      if (f && f.despues !== despues.cifras[k]) F(`7.1 · [${nombre}] el «después» de ${k} es ${f.despues} y el motor directo da ${despues.cifras[k]}`);
    }
    for (const [k, [a, b]] of Object.entries(o.filasExtra ?? {})) {
      const f = filas.get(k);
      if (!f || f.antes !== a || f.despues !== b) F(`7.1 · [${nombre}] la fila ${k} no es ${a} → ${b} (${f ? `${f.antes} → ${f.despues}` : "no está"})`);
    }
    const conocidas = new Set([...Object.keys(antes.cifras), ...Object.keys(o.filasExtra ?? {})]);
    for (const f of t.sim.filas) if (!conocidas.has(f.k)) F(`7.1 · [${nombre}] fila inesperada «${f.k}»`);
    // El chip: solo si el veredicto cambia contra el que se ve.
    const chip = despues.veredicto !== antes.veredicto && despues.veredicto !== d.veredicto ? `Pasa a ${despues.veredicto}` : null;
    if (t.sim.chip !== chip) F(`7.1 · [${nombre}] el chip es «${t.sim.chip}» y debía ser «${chip}»`);
    todos.push(t.texto);
  };
  const SIN_OPC = (nombre: string, t: Turno) => { if (t.opciones.length) F(`7.3 · [${nombre}] ofrece guardar (${t.opciones.map((o) => o.texto).join(", ")})`); };
  const OFRECE = (nombre: string, t: Turno, que: string) => {
    if (t.opciones.map((o) => o.id).join() !== "sim_guardar_si,sim_guardar_no" || t.opciones[0].texto !== "Sí, cámbialo" || t.opciones[1].texto !== "Era solo una prueba") F(`7.3 · [${nombre}] no ofrece «Sí, cámbialo» / «Era solo una prueba»`);
    if (!t.texto.endsWith(`${SIM_COPY.motorInforme} ¿Dejo ${que} en tu perfil?`) && !t.texto.endsWith(`${SIM_COPY.sumadoInforme} ¿Dejo ${que} en tu perfil?`)) F(`7.3 · [${nombre}] la pregunta no es «Lo calculé con el mismo motor del informe. ¿Dejo ${que} en tu perfil?» («${t.texto}»)`);
  };

  // ── §7.1 UN GUION POR TIPO DE SIMULACIÓN ──
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y si pongo 30 % de pie?" });
    revisar("pie en %", t, { piePct: 30 }, { filasExtra: { Pie: [pct(in0.piePct), "30 %"] } });
    if (t.sim?.titulo !== "CON PIE DE 30 %") F(`7.1 · [pie en %] el título es «${t.sim?.titulo}»`);
    OFRECE("pie en %", t, "ese pie");
  }
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y con UF 200 más de pie?" });
    revisar("pie en UF, más", t, { piePct: ((pie0UF + 200) / precio0) * 100 }, { filasExtra: { Pie: [uf(pie0UF), uf(pie0UF + 200)] } });
    if (t.sim?.titulo !== "CON UF 200 MÁS DE PIE") F(`7.1 · [pie en UF] el título es «${t.sim?.titulo}»`);
  }
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y si pago 10 millones más de pie?" });
    const nuevoUF = pie0UF + 10_000_000 / GOLDEN_UF;
    revisar("pie en pesos, más", t, { piePct: (nuevoUF / precio0) * 100 }, { filasExtra: { Pie: [pesos(Math.round((pie0UF * GOLDEN_UF) / 1000) * 1000), pesos(Math.round((nuevoUF * GOLDEN_UF) / 1000) * 1000)] } });
  }
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y si lo compro en UF 2.500?" });
    revisar("precio", t, { precio: 2500 }, { filasExtra: { Precio: [uf(precio0), "UF 2.500"], Pie: [uf(pie0UF), uf(2500 * in0.piePct / 100)] } });
    SIN_OPC("precio", t);
    if (t.enlaces[0]?.tipo !== "invertir" || !t.texto.endsWith(`${SIM_COPY.motorInforme} ${SIM_COPY.ofertar}`)) F(`7.3 · [precio] no ofrece Invertir con Franco tras simular el precio («${t.texto}»)`);
    const t2 = turno(t.e, base.ctx, { dice: "¿y si me rebajan 5 %?" });
    if (t2.enlaces.some((x) => x.tipo === "invertir")) F("7.3 · [precio] Invertir con Franco se ofrece dos veces");
    const firmado = montar(in0, s0.mediana, { firmado: true });
    if (turno(nuevo(), firmado.ctx, { dice: "¿y si me rebajan 5 %?" }).enlaces.some((x) => x.tipo === "invertir")) F("7.3 · [precio] un depto firmado ofrece Invertir con Franco");
  }
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y si me rebajan 5 %?" });
    revisar("rebaja", t, { precio: precio0 * 0.95 }, { filasExtra: { Precio: [uf(precio0), uf(precio0 * 0.95)], Pie: [uf(pie0UF), uf(precio0 * 0.95 * in0.piePct / 100)] } });
    if (t.sim?.titulo !== "CON 5 % DE REBAJA") F(`7.1 · [rebaja] el título es «${t.sim?.titulo}»`);
  }
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y a 20 años?" });
    revisar("plazo", t, { plazoCredito: 20 }, { filasExtra: { Plazo: [`${in0.plazoCredito} años`, "20 años"] } });
    OFRECE("plazo", t, "ese plazo");
  }
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y con tasa 3,9 %?" });
    revisar("tasa", t, { tasaInteres: 3.9 }, { filasExtra: { Tasa: [pct(in0.tasaInteres), "3,9 %"] } });
    SIN_OPC("tasa sin preaprobación", t);
    const tp = turno(nuevo(), base.ctx, { dice: "me preaprobaron una tasa de 3,9 %" });
    revisar("tasa preaprobada", tp, { tasaInteres: 3.9 }, { filasExtra: { Tasa: [pct(in0.tasaInteres), "3,9 %"] } });
    OFRECE("tasa preaprobada", tp, "esa tasa");
  }
  {
    // FIXTURE: el GS-1 como depto nuevo (califica al subsidio: nuevo, bajo UF 6.000 y con tasa sobre la del subsidio).
    const inN = { ...in0, esNuevo: true } as AnalisisInput;
    const n = montar(inN, s0.mediana);
    const st = (recomputeResultsForLegacy(inN, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult).metrics.subsidioTasa!;
    if (!st.califica || st.aplicado) F("7.1 · [subsidio] el fixture nuevo no califica (o ya lo trae aplicado)");
    const t = turno(nuevo(), n.ctx, { dice: "¿y con el subsidio?" });
    revisar("subsidio", t, { tasaInteres: st.tasaConSubsidio }, { input: inN, d: n.d, filasExtra: { Tasa: [pct(inN.tasaInteres), pct(st.tasaConSubsidio)] } });
    SIN_OPC("subsidio", t);
  }
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y si lo arriendo en 850 mil?" });
    revisar("arriendo", t, { arriendo: 850_000 });
    SIN_OPC("arriendo", t);
  }
  {
    // ENCADENAR: el plazo se suma al pie y Franco lo dice; volver al original borra todo.
    const t1 = turno(nuevo(), base.ctx, { dice: "¿y si pongo 30 % de pie?" });
    const t2 = turno(t1.e, base.ctx, { dice: "¿y a 25 años?" });
    const plazo2 = in0.plazoCredito === 25 ? 20 : 25;
    const t2b = in0.plazoCredito === 25 ? turno(t1.e, base.ctx, { dice: "¿y a 20 años?" }) : t2;
    revisar("encadenado", t2b, { piePct: 30, plazoCredito: plazo2 }, { filasExtra: { Pie: [pct(in0.piePct), "30 %"], Plazo: [`${in0.plazoCredito} años`, `${plazo2} años`] } });
    if (!t2b.texto.startsWith(SIM_COPY.sumadoInforme)) F(`7.1 · [encadenado] no dice que lo sumó («${t2b.texto}»)`);
    if (t2b.sim?.titulo !== `CON PIE DE 30 % Y A ${plazo2} AÑOS`) F(`7.1 · [encadenado] el título es «${t2b.sim?.titulo}»`);
    if (in0.plazoCredito === 25 && !t2.texto.startsWith(SIM_COPY.igualSim)) F(`7.1 · [igual] pedir el plazo que ya está no dice «${SIM_COPY.igualSim}» («${t2.texto}»)`);
    if (in0.plazoCredito === 25 && t2.sim) F("7.1 · [igual] pedir el plazo que ya está dibuja una tarjeta");
    const t3 = turno(t2b.e, base.ctx, { dice: "vuelve al original" });
    if (t3.texto !== SIM_COPY.original || t3.e.simDepto) F(`7.1 · [original] no vuelve a las cifras del informe («${t3.texto}», ${JSON.stringify(t3.e.simDepto)})`);
    const t4 = turno(t3.e, base.ctx, { dice: "¿y a 20 años?" });
    if (!t4.texto.startsWith(SIM_COPY.motorInforme)) F("7.1 · [original] después de volver, la simulación sigue sumándose a la anterior");
    revisar("tras volver", t4, { plazoCredito: 20 }, { filasExtra: { Plazo: [`${in0.plazoCredito} años`, "20 años"] } });
    if (!t2b.sugerencias.length && !t2b.opciones.length) F("7.1 · [encadenado] la conversación queda sin salida");
    const tv = turno(t1.e, base.ctx, { toca: "sim_guardar_no" });
    if (tv.sugerencias[0] !== SIM_COPY.volverOriginal) F("7.1 · tras simular, la primera sugerencia no es «Vuelve al original»");
    if (turno(nuevo(), base.ctx, { dice: "vuelve al original" }).texto !== SIM_COPY.nadaQueVolver) F("7.1 · [original] sin cambios no dice que ya está viendo las cifras originales");
  }
  {
    // EL CHIP: una tasa que hace caer el veredicto lo lleva (GS-2, COMPRAR, a 7 % pasa a BUSCAR OTRA); una que no, no (GS-1 a 9 %).
    const s1 = GOLDEN_SEEDS[1], in1 = s1.input as AnalisisInput;
    const c1 = montar(in1, s1.mediana);
    const t = turno(nuevo(), c1.ctx, { dice: "¿y con tasa 7 %?" });
    revisar("chip", t, { tasaInteres: 7 }, { input: in1, mediana: s1.mediana, d: c1.d, filasExtra: { Tasa: [pct(in1.tasaInteres), "7 %"] } });
    if (t.sim?.chip !== "Pasa a BUSCAR OTRA") F(`7.1 · [chip] GS-2 a 7 % no lleva «Pasa a BUSCAR OTRA» («${t.sim?.chip}»): el guion no ejercita el chip`);
    const tsin = turno(nuevo(), base.ctx, { dice: "¿y con tasa 9 %?" });
    revisar("sin chip", tsin, { tasaInteres: 9 }, { filasExtra: { Tasa: [pct(in0.tasaInteres), "9 %"] } });
    if (tsin.sim?.chip) F("7.1 · [sin chip] el chip sale sin que cambie el veredicto");
    // BUSCAR OTRA: más pie, con su chip si sube.
    const b = montar(s3.input as AnalisisInput, s3.mediana);
    const tb = turno(nuevo(), b.ctx, { dice: "¿y si pongo 60 % de pie?" });
    revisar("BUSCAR OTRA, más pie", tb, { piePct: 60 }, { input: s3.input as AnalisisInput, mediana: s3.mediana, d: b.d, filasExtra: { Pie: [pct((s3.input as AnalisisInput).piePct), "60 %"] } });
  }
  {
    // «¿Y si pongo más pie?» sin cifra: el pie de hoy y el campo guiado; el monto corre el motor.
    const t = turno(nuevo(), base.ctx, { dice: SUGERENCIA_PIE });
    if (t.texto !== SIM_COPY.pidePie(uf(pie0UF)) || t.campo !== "pie") F(`7.1 · [pie sin cifra] no pide el pie con el campo («${t.texto}», ${t.campo})`);
    const t2 = turno(t.e, base.ctx, { dice: "UF 900" });
    revisar("pie por el campo", t2, { piePct: (900 / precio0) * 100 }, { filasExtra: { Pie: [uf(pie0UF), "UF 900"] } });
    if (!sugerenciasDepto(base.d).includes(SUGERENCIA_PIE) || sugerenciasDepto(base.d).includes("¿Cuánto me queda al mes?")) F("7.1 · la sugerencia «¿Y si pongo más pie?» no reemplaza a «¿Cuánto me queda al mes?»");
    if (turno(nuevo(), base.ctx, { dice: "¿y si cambio algo?" }).texto !== "Puedo simular otro pie, precio, plazo o tasa, el subsidio o un arriendo distinto. Dime qué cambio y a cuánto.") F("7.1 · «¿y si cambio algo?» no dice qué se puede simular");
    // Parte 3: lo que las reglas no ubican va a la duda (el modelo, en la ruta); la frase provisoria queda solo para ofertar.
    if (!decidirEnDepto(nuevo(), { tipo: "dice", texto: "¿qué tal el barrio?" }, base.ctx).duda) F("7.1 · lo que las reglas no ubican no va a la duda");
    // Parte 4: ofertar ya responde (franco-depto-p4.ts §9.6); nunca la frase provisoria ni el modelo.
    { const t = turno(nuevo(), base.ctx, { dice: "¿cuánto le ofrezco?" }); if (/todavía no puedo responderlo/i.test(t.texto) || decidirEnDepto(nuevo(), { tipo: "dice", texto: "¿cuánto le ofrezco?" }, base.ctx).duda) F("7.1 · ofertar dice la frase provisoria o va al modelo"); }
    if (turno(nuevo(), { ...base.ctx, motor: null }, { dice: "¿y a 20 años?" }).texto !== SIN_MOTOR_COMPLETO) F("7.1 · sin motor, la simulación no lo dice con lo que sí responde");
  }

  // ── §7.2 UN GUION POR CASO RARO ──
  const raro = (nombre: string, frase: string, texto: string, boton: string | null, ctx: CtxDepto = base.ctx, e: EstadoConversacion = nuevo()) => {
    const t = turno(e, ctx, { dice: frase });
    todos.push(t.texto);
    if (t.texto !== texto) F(`7.2 · [${nombre}] dice «${t.texto}» en vez de «${texto}»`);
    if (t.sim) F(`7.2 · [${nombre}] dibuja una tarjeta con un valor fuera de rango`);
    const b = t.opciones.find((o) => o.id === "sim_prop");
    if ((b?.texto ?? null) !== boton) F(`7.2 · [${nombre}] el botón es «${b?.texto ?? "ninguno"}» y debía ser «${boton ?? "ninguno"}»`);
    if (!boton && !t.sugerencias.length) F(`7.2 · [${nombre}] sin botón ni sugerencias: conversación muerta`);
    return t;
  };
  {
    const t = raro("pie mayor que el precio", "si pongo UF 3.000 de pie", `Ese pie es más que el precio: el depto cuesta ${uf(precio0)}. Lo más que puedes poner es el precio entero, al contado.`, "Simular al contado");
    const tp = turno(t.e, base.ctx, { toca: "sim_prop" });
    revisar("al contado", tp, { piePct: 100 }, { filasExtra: { Pie: [pct(in0.piePct), "100 %"] } });
    if (tp.sim?.titulo !== "AL CONTADO") F(`7.2 · [al contado] el título es «${tp.sim?.titulo}»`);
    if (tp.opciones.length) F("7.2 · [al contado] ofrece guardar un pie del 100 %");
  }
  // PIE DESDE 10 % (decisión de Fabrizio, 06-dic-2026): bajo 10 % es caso raro con propuesta de 10 %; entre 10 y 20 % se simula y se avisa.
  {
    const t = raro("pie bajo el mínimo", "¿y con 5 % de pie?", "Los bancos financian como mucho el 90 % del precio, así que el pie mínimo para este depto es 10 %.", "Simular con 10 %");
    const tp = turno(t.e, base.ctx, { toca: "sim_prop" });
    revisar("pie de 10 % (la propuesta)", tp, { piePct: 10 }, { filasExtra: { Pie: [pct(in0.piePct), "10 %"] } });
    if (tp.texto !== `${SIM_COPY.motorInforme.replace(/\.$/, `, ${SIM_COPY.pocosBancos}`)} ¿Dejo ese pie en tu perfil?`) F(`7.2 · [pie de 10 %] no avisa que pocos bancos financian más del 80 % («${tp.texto}»)`);
    const t2 = raro("pie bajo el mínimo en UF", "¿y con UF 100 de pie?", `Los bancos financian como mucho el 90 % del precio, así que el pie mínimo para este depto es ${uf(Math.ceil(precio0 * 0.1))}.`, `Simular con ${uf(Math.ceil(precio0 * 0.1))}`);
    void t2;
    const t15 = turno(nuevo(), base.ctx, { dice: "¿y con 15 % de pie?" });
    revisar("pie de 15 %", t15, { piePct: 15 }, { filasExtra: { Pie: [pct(in0.piePct), "15 %"] } });
    if (!t15.texto.includes(SIM_COPY.pocosBancos)) F(`7.2 · [pie de 15 %] simula sin avisar que pocos bancos financian más del 80 % («${t15.texto}»)`);
    const t30 = turno(nuevo(), base.ctx, { dice: "¿y con 30 % de pie?" });
    if (t30.texto.includes(SIM_COPY.pocosBancos)) F("7.2 · [pie de 30 %] avisa de los bancos sin que el pie baje del 20 %");
  }
  {
    const conEdad = { ...nuevo(), perfil: { edad: { valor: 60, fuente: "dicho" as const, turno: 0 } } } as EstadoConversacion;
    const t = raro("plazo por la edad", "¿y a 25 años?", "Con tu edad, el banco presta hasta 15 años.", "Simular a 15 años", base.ctx, conEdad);
    const tp = turno(t.e, base.ctx, { toca: "sim_prop" });
    revisar("plazo por la edad", tp, { plazoCredito: 15 }, { filasExtra: { Plazo: [`${in0.plazoCredito} años`, "15 años"] } });
  }
  raro("plazo sobre 30", "¿y a 40 años?", "Los bancos prestan hasta 30 años.", "Simular a 30 años");
  raro("plazo bajo 5", "¿y a 3 años?", "Los bancos no prestan a menos de 5 años.", "Simular a 5 años");
  {
    // TASA Y ARRIENDO FUERA DE RANGO: sin botón de propuesta (no se invita a simular un absurdo); el rango que sí simula, en palabras.
    // Parte 4b: sin «simulo» (Franco habla del mercado, no de su herramienta).
    const t = raro("tasa alta", "¿y con tasa 15 %?", `Una tasa de 15 % está fuera de lo que dan los bancos. El informe usa ${pct(in0.tasaInteres)}.`, null);
    if (t.e.simDepto?.propuesta) F("7.2 · [tasa alta] guarda una propuesta (un botón la simularía)");
  }
  raro("tasa baja", "¿y con tasa 1 %?", `Una tasa de 1 % está fuera de lo que dan los bancos. El informe usa ${pct(in0.tasaInteres)}.`, null);
  {
    // PARTE 4b: la semilla no trae comparables guardados (zonaRadio.muestraArriendo): queda el resguardo de la parte 3 (entre 50 % menos y
    // 30 % más) con la frase de que faltan comparables. El rango por comparables lo fija §10 (franco-depto-p4.ts).
    if (base.motor.rangoArriendo != null) F("7.2 · la semilla 0 trae un rango de comparables: este bloque ya no mide el caso sin comparables");
    const rango = `No tengo suficientes arriendos de deptos parecidos cerca para decir cuánto se paga en la zona. El informe estima ${pesos(in0.arriendo)} para este.`;
    const t = raro("arriendo absurdo", "¿y si lo arriendo en 20 millones?", rango, null);
    if (t.e.simDepto?.propuesta) F("7.2 · [arriendo absurdo] guarda una propuesta (un botón la simularía)");
    raro("arriendo bajo", "¿y si lo arriendo en 100 mil?", rango, null);
    raro("arriendo 200 % más", "¿y si lo arriendo en 200 % más?", rango, null);
    // EL ARRIENDO EN MONTO Y EN %, hacia arriba y hacia abajo, como el precio.
    const a10 = Math.round((in0.arriendo * 1.1) / 1000) * 1000, b5 = Math.round((in0.arriendo * 0.95) / 1000) * 1000;
    const tA = turno(nuevo(), base.ctx, { dice: "¿y si lo arriendo en 10 % más?" });
    revisar("arriendo 10 % más", tA, { arriendo: a10 });
    if (tA.sim?.titulo !== "CON EL ARRIENDO 10 % MÁS ALTO") F(`7.1 · [arriendo 10 % más] el título es «${tA.sim?.titulo}»`);
    const tB = turno(nuevo(), base.ctx, { dice: "¿y si el arriendo baja 5 %?" });
    revisar("arriendo 5 % menos", tB, { arriendo: b5 });
    const tC = turno(nuevo(), base.ctx, { dice: "¿y si lo arriendo en 100 mil más?" });
    revisar("arriendo 100 mil más", tC, { arriendo: in0.arriendo + 100_000 });
    const tD = turno(nuevo(), base.ctx, { dice: "¿y si lo arriendo en 50 mil menos?" });
    revisar("arriendo 50 mil menos", tD, { arriendo: in0.arriendo - 50_000 });
    // «10 % menos» también calza con la regla de la rebaja: con un arriendo pedido, el precio no se lee.
    const tE = turno(nuevo(), base.ctx, { dice: "¿y si lo arriendo en 10 % menos?" });
    revisar("arriendo 10 % menos", tE, { arriendo: Math.round((in0.arriendo * 0.9) / 1000) * 1000 });
    if (tE.sim?.filas.some((f) => f.k === "Precio")) F("7.1 · [arriendo 10 % menos] lo leyó también como una rebaja del precio");
    for (const [n, x] of [["10 % más", tA], ["5 % menos", tB], ["100 mil más", tC], ["50 mil menos", tD], ["10 % menos", tE]] as const) SIN_OPC(`arriendo ${n}`, x);
    // A1 (parte 3): cuando la simulación SUBE el arriendo, de dónde sale el de la pantalla; cuando lo baja, nada.
    const deDonde = SIM_COPY.arriendoInforme(pesos(in0.arriendo));
    for (const [n, x] of [["10 % más", tA], ["100 mil más", tC]] as const) if (!x.texto.endsWith(` ${deDonde}`)) F(`7.1 · [arriendo ${n}] la simulación sube el arriendo y no dice «${deDonde}» («${x.texto}»)`);
    for (const [n, x] of [["5 % menos", tB], ["50 mil menos", tD], ["10 % menos", tE]] as const) if (x.texto.includes("lo estima en")) F(`7.1 · [arriendo ${n}] la simulación baja el arriendo y dice de dónde sale el de la pantalla`);
  }
  raro("precio sobre el publicado", "¿y si lo compro en UF 2.900?", `Eso es más de lo que piden: está publicado en ${uf(precio0)}. ${SIM_COPY.igualInforme}`, null);
  {
    const e = turno(nuevo(), base.ctx, { dice: "¿y si me rebajan 5 %?" }).e;
    const t = raro("precio sobre el publicado, tras una rebaja", "¿y si lo compro en UF 2.900?", `Eso es más de lo que piden: está publicado en ${uf(precio0)}.`, `Simular con ${uf(precio0)}`, base.ctx, e);
    const tp = turno(t.e, base.ctx, { toca: "sim_prop" });
    if (tp.sim || tp.texto !== SIM_COPY.vuelveBase) F(`7.2 · [vuelve al publicado] no dice que queda en las cifras del informe («${tp.texto}»)`);
  }
  {
    const t = raro("rebaja excesiva", "¿y si me rebajan 40 %?", "Una rebaja de más del 30 % no es realista para este depto.", "Simular con 30 % de rebaja");
    revisar("rebaja de 30 %", turno(t.e, base.ctx, { toca: "sim_prop" }), { precio: precio0 * 0.7 }, { filasExtra: { Precio: [uf(precio0), uf(precio0 * 0.7)], Pie: [uf(pie0UF), uf(precio0 * 0.7 * in0.piePct / 100)] } });
  }
  raro("subsidio en un usado", "¿y con el subsidio?", `El subsidio a la tasa es solo para deptos nuevos en primera venta, y este es usado. ${SIM_COPY.otraCosa}`, null);
  {
    const caro = { ...in0, esNuevo: true, precio: 6500 } as AnalisisInput;
    raro("subsidio sobre el techo", "¿y con el subsidio?", `El subsidio a la tasa es para deptos nuevos de hasta UF 6.000, y este cuesta UF 6.500. ${SIM_COPY.otraCosa}`, null, montar(caro, s0.mediana).ctx);
    const ya = { ...in0, esNuevo: true, tasaInteres: 3.5 } as AnalisisInput;
    const stYa = (recomputeResultsForLegacy(ya, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult).metrics.subsidioTasa!;
    if (stYa.aplicado) raro("subsidio ya aplicado", "¿y con el subsidio?", "Este depto ya está calculado con la tasa con subsidio, 3,5 %.", null, montar(ya, s0.mediana).ctx);
    else F("7.2 · [subsidio ya aplicado] el fixture con la tasa del subsidio no sale como aplicado");
  }

  // ── §7.3 EL PERFIL ──
  {
    const perfil0 = JSON.stringify(nuevo().perfil);
    const guardar = (nombre: string, frases: string[]) => { let e = nuevo(); for (const f of frases) e = turno(e, base.ctx, { dice: f }).e; return turno(e, base.ctx, { toca: "sim_guardar_si" }); };
    const tp = guardar("pie", ["¿y si pongo 30 % de pie?"]);
    if (tp.e.perfil.pie?.valor !== Math.round(precio0 * 0.3) || tp.texto !== "Listo, dejé ese pie en tu perfil.") F(`7.3 · [pie] «Sí, cámbialo» no guarda el pie (${JSON.stringify(tp.e.perfil.pie)}, «${tp.texto}»)`);
    const tz = guardar("plazo", ["¿y a 20 años?"]);
    if (tz.e.perfil.plazo?.valor !== 20) F(`7.3 · [plazo] «Sí, cámbialo» no guarda el plazo (${JSON.stringify(tz.e.perfil.plazo)})`);
    const tt = guardar("tasa", ["me preaprobaron una tasa de 3,9 %"]);
    if (tt.e.perfil.tasaPre?.valor !== 3.9) F(`7.3 · [tasa preaprobada] «Sí, cámbialo» no la guarda (${JSON.stringify(tt.e.perfil.tasaPre)})`);
    // EN ROJO SI SE ROMPE: precio, arriendo y subsidio no pueden escribir en el perfil, ni con «Sí, cámbialo» a la fuerza.
    const inN = { ...in0, esNuevo: true } as AnalisisInput;
    const nCtx = montar(inN, s0.mediana).ctx;
    for (const [nombre, frases, ctx] of [["precio", ["¿y si lo compro en UF 2.500?"], base.ctx], ["rebaja", ["¿y si me rebajan 5 %?"], base.ctx], ["arriendo", ["¿y si lo arriendo en 850 mil?"], base.ctx], ["subsidio", ["¿y con el subsidio?"], nCtx], ["tasa sin preaprobación", ["¿y con tasa 3,9 %?"], base.ctx]] as const) {
      let e = nuevo();
      for (const f of frases) e = turno(e, ctx, { dice: f }).e;
      const t = turno(e, ctx, { toca: "sim_guardar_si" });
      if (JSON.stringify(t.e.perfil) !== perfil0) F(`7.3 · [${nombre}] escribe en el perfil (${JSON.stringify(t.e.perfil)})`);
      if (t.texto !== SIM_COPY.noGuardado) F(`7.3 · [${nombre}] «Sí, cámbialo» a la fuerza dice «${t.texto}»`);
      if (t.e.simDepto?.ofrecido?.length) F(`7.3 · [${nombre}] queda algo ofrecido para guardar`);
      if (JSON.stringify(t.e.tope ?? null) !== JSON.stringify(nuevo().tope ?? null)) F(`7.3 · [${nombre}] cambia el tope`);
    }
    // Encadenado pie + precio: «Sí, cámbialo» guarda SOLO el pie (en UF, el que se ve con el precio de la simulación).
    let e = turno(nuevo(), base.ctx, { dice: "¿y si me rebajan 5 %?" }).e;
    e = turno(e, base.ctx, { dice: "¿y si pongo 30 % de pie?" }).e;
    const tm = turno(e, base.ctx, { toca: "sim_guardar_si" });
    if (Object.keys(tm.e.perfil).join() !== "pie" || tm.e.perfil.pie?.valor !== Math.round(precio0 * 0.95 * 0.3)) F(`7.3 · [pie tras rebaja] guarda otra cosa que el pie (${JSON.stringify(tm.e.perfil)})`);
    // «Era solo una prueba» no toca nada.
    const tn = turno(turno(nuevo(), base.ctx, { dice: "¿y si pongo 30 % de pie?" }).e, base.ctx, { toca: "sim_guardar_no" });
    if (JSON.stringify(tn.e.perfil) !== perfil0 || tn.texto !== SIM_COPY.noGuardado) F("7.3 · «Era solo una prueba» cambia el perfil");
    // Lo simulado sin guardar no llega a la fila del perfil (perfilDeConversacion lee `perfil`, no `simDepto`).
    const sim = turno(turno(nuevo(), base.ctx, { dice: "¿y si pongo 30 % de pie?" }).e, base.ctx, { dice: "¿y si lo compro en UF 2.500?" }).e;
    if (perfilDeConversacion(sim)) F("7.3 · lo simulado sin guardar llega al perfil guardado");
    const fila = filaDeConversacion("u", perfilDeConversacion(tm.e)!, null, { tasaPct: 4.5, uf: GOLDEN_UF }, { esPrueba: true }).fila;
    if (/precio|arriendo|subsidio/i.test(Object.keys(fila).join(" ") + JSON.stringify(fila.tope_supuestos ?? {}))) F(`7.3 · la fila del perfil trae precio, arriendo o subsidio (${Object.keys(fila).join(", ")})`);
    if ((GUARDABLES as readonly string[]).join() !== "pie,plazo,tasa") F(`7.3 · lo guardable ya no es pie, plazo y tasa (${GUARDABLES.join(", ")})`);
    // La ruta: el modo depto solo escribe el perfil (y la bitácora del lector); nada del informe ni del mapa.
    const ruta = leer("src/app/api/asesoria/conversar/route.ts");
    const bloque = ruta.slice(ruta.indexOf("if (b.depto !== undefined)"), ruta.indexOf("let ctx;", ruta.indexOf("if (b.depto !== undefined)")));
    if (/\.(insert|update|upsert|delete)\(|from\("(analisis|inv_deptos|avisos_evaluados|scraped_properties)"\)\.(update|insert|upsert)/.test(bloque)) F("7.3 · el modo depto escribe en una tabla");
    if (!/guardarPerfilConversacion\(admin, user\.id, p,/.test(bloque) || !/huellaPerfil\(p\) !== huellaAntesDepto/.test(bloque)) F("7.3 · el modo depto guarda el perfil sin mirar si cambió");
    for (const f of ["simular.ts", "motor-sim.ts", "responder.ts"]) if (/supabase|\.from\(|fetch\(/.test(leer(`src/lib/franco-conversa/depto/${f}`))) F(`7.3 · depto/${f} toca la base o la red`);
  }

  // ── §7.4 EL LECTOR CON FICHAS FIJAS ──
  {
    const fichas: Array<[string, unknown]> = [
      ["¿y con UF 200 más de pie?", { cambios: [{ que: "pie", modo: "mas", valor: 200, unidad: "uf", preaprobada: false }] }],
      ["¿y si pongo 30 % de pie?", { cambios: [{ que: "pie", modo: "total", valor: 30, unidad: "pct", preaprobada: false }] }],
      ["¿y si pago 10 millones más de pie?", { cambios: [{ que: "pie", modo: "mas", valor: 10_000_000, unidad: "pesos", preaprobada: false }] }],
      ["¿y si lo compro en UF 2.500?", { cambios: [{ que: "precio", modo: "total", valor: 2500, unidad: "uf", preaprobada: false }] }],
      ["¿y si me rebajan 5 %?", { cambios: [{ que: "rebaja", modo: null, valor: 5, unidad: "pct", preaprobada: false }] }],
      ["¿y a 20 años?", { cambios: [{ que: "plazo", modo: null, valor: 20, unidad: "anios", preaprobada: false }] }],
      ["me preaprobaron una tasa de 3,9 %", { cambios: [{ que: "tasa", modo: null, valor: 3.9, unidad: "pct", preaprobada: true }] }],
      ["¿y si lo arriendo en 850 mil?", { cambios: [{ que: "arriendo", modo: null, valor: 850_000, unidad: "pesos", preaprobada: false }] }],
      ["¿y si lo arriendo en 10 % más?", { cambios: [{ que: "arriendo", modo: "mas", valor: 10, unidad: "pct", preaprobada: false }] }],
      ["¿y si lo arriendo en 100 mil más?", { cambios: [{ que: "arriendo", modo: "mas", valor: 100_000, unidad: "pesos", preaprobada: false }] }],
      ["vuelve al original", { cambios: [{ que: "original", modo: null, valor: null, unidad: null, preaprobada: false }] }],
    ];
    for (const [frase, ficha] of fichas) {
      const p = pedidosDeFicha(ficha);
      if (JSON.stringify(p) !== JSON.stringify(leerPedidos(frase))) F(`7.4 · la ficha de «${frase}» da ${JSON.stringify(p)} y las reglas ${JSON.stringify(leerPedidos(frase))}`);
      const conLector = turno(nuevo(), { ...base.ctx, pedidos: p }, { dice: "frase que las reglas no leen" });
      const conReglas = turno(nuevo(), base.ctx, { dice: frase });
      if (JSON.stringify(conLector.sim) !== JSON.stringify(conReglas.sim) || conLector.texto !== conReglas.texto) F(`7.4 · con la ficha de «${frase}» la respuesta no es la de las reglas`);
    }
    if (pedidosDeFicha({ cambios: [{ que: "barrio", modo: null, valor: 1, unidad: null, preaprobada: false }] }) !== null) F("7.4 · una ficha con un «que» fuera de la lista no se descarta");
    if (JSON.stringify(pedidosDeFicha({ cambios: [{ que: "plazo", modo: null, valor: "veinte", unidad: "anios", preaprobada: false }] })) !== "[]") F("7.4 · una ficha con un valor que no es número no se descarta");
    if (pedidosDeFicha({}) !== null || pedidosDeFicha("x") !== null) F("7.4 · una ficha sin «cambios» no se descarta");
    if (JSON.stringify(pedidosDeFicha({ cambios: [] })) !== "[]") F("7.4 · una ficha vacía no da cero pedidos");
    const ruta = leer("src/app/api/asesoria/conversar/route.ts");
    // Con los toques REALES (revisión visual de la parte 2: cada toque de «¿Y si pongo más pie?» pagaba una lectura, porque esSugerencia
    // solo conocía las del mapa y la guarda de antes miraba el texto de la ruta, no lo que hace).
    for (const v of ["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"] as const) for (const s of sugerenciasDepto({ veredicto: v }))
      if (vaAlLectorSim({ tipo: "dice", texto: s })) F(`7.4 · el toque «${s}» va al lector de la simulación (paga una lectura)`);
    if (vaAlLectorSim({ tipo: "dice", texto: "UF 1.800", guiado: true }) || vaAlLectorSim({ tipo: "dice", texto: "$2.500.000", guiado: true })) F("7.4 · el monto del campo guiado va al lector de la simulación");
    if (vaAlLectorSim({ tipo: "toca", id: "sim_guardar_no" } as never)) F("7.4 · un toque de botón va al lector de la simulación");
    if (!vaAlLectorSim({ tipo: "dice", texto: "¿y si pongo 30 % de pie?" }) || !vaAlLectorSim({ tipo: "dice", texto: "qué pasa si me rebajan un poco" })) F("7.4 · una frase escrita que pide simular no llega al lector");
    if (!/const escritaDepto = !!process\.env\.ANTHROPIC_API_KEY && vaAlLectorSim\(ev\);/.test(ruta)) F("7.4 · la ruta no decide el lector de la simulación con vaAlLectorSim");
    if (!/escritaDepto \? topeCosto\(admin, sesion\)/.test(ruta) || !/\(await pasaLectorSim\)\) \{\s*lecturaSim = await leerSimulacion\(/.test(ruta)) F("7.4 · el lector de la simulación no está detrás del tope de costo");
    // ⚠ ACTA (08-dic-2026, F): el costo se anota por `anotar`, que suma el costo del turno y llama a anotarPregunta(admin, …).
    if (!/const anotar = \(f: Parameters<typeof anotarPregunta>\[1\]\) => \{ costoTurno \+= [^}]*return anotarPregunta\(admin, f\); \};/.test(ruta)) F("7.4 · `anotar` no llama al contador");
    if (!/if \(lecturaSim\) await anotar\(\{[^}]*paso: "lector", fila: `sim:\$\{lecturaSim\.motivo\}`[^}]*costo_usd/.test(ruta)) F("7.4 · el costo del lector de la simulación no se anota en el contador");
    const lector = leer("src/lib/franco-conversa/depto/lector-sim.ts");
    if (!/maxRetries: 0/.test(lector) || !/PLAZO_LECTOR_MS/.test(lector)) F("7.4 · el lector de la simulación reintenta o no tiene plazo");
    for (const f of ["simular.ts", "prompt-sim.ts", "motor-sim.ts", "responder.ts"]) if (/@anthropic-ai|messages\.create/.test(leer(`src/lib/franco-conversa/depto/${f}`))) F(`7.4 · depto/${f} llama al modelo (solo lector-sim.ts puede)`);
    const prompt = leer("src/lib/franco-conversa/depto/prompt-sim.ts");
    const voseo = prompt.match(/\b(tenés|querés|podés|decí|mirá|revisá|devolvé|leé|arrancá)\b/);
    if (voseo) F(`7.4 · el prompt del lector tiene voseo («${voseo[0]}»)`);
  }

  // ── §7.5 MIS DEPTOS ──
  {
    const inp = { ...in0 } as AnalisisInput;
    const mf = { cuerpo: inp, uf: GOLDEN_UF, mediana: s0.mediana, asOf: GOLDEN_ASOF.toISOString() };
    const results = recomputeResultsForLegacy(inp, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF) as FullAnalysisResult;
    const motor = motorDeMisDeptos({ input: inp, results, motor: mf, avisoId: AVISO, lugar: "Ñuñoa", pocosComparables: false });
    const d = motor.base.depto;
    const html = renderToStaticMarkup(createElement(CuatroCifras, { c: { publicadoUF: inp.precio, arriendoCLP: inp.arriendo, capRatePct: d.num.rindePct!, flujoCLP: d.num.queda!, pocosComparables: false }, variante: "ficha" })).replace(/&nbsp;| | /g, " ");
    // La ficha dibuja el monto sin signo («Te sobran» / «Pones»); Franco lo lleva con signo, como el informe (parte 2b).
    const sinSigno = (v: string) => v.replace(/^[+−]/, "");
    if (!/^[+−]/.test(d.cifras.queda!)) F(`7.5 · Mis deptos: lo que queda al mes sale sin signo (${d.cifras.queda})`);
    for (const v of [sinSigno(d.cifras.queda!), d.cifras.rinde!]) if (!html.includes(v.replace(/ | /g, " "))) F(`7.5 · Mis deptos: el «antes» ${v} no es lo que dibuja la ficha`);
    const ctx: CtxDepto = { depto: d, motor, mercado: { tasaPct: 4.5, uf: GOLDEN_UF } };
    const t = turno(nuevo(), ctx, { dice: "¿y si pongo 30 % de pie?" });
    const sonda = sondaConPatch(inp, GOLDEN_UF, s0.mediana as never, GOLDEN_ASOF, { precio: inp.precio, piePct: 30, plazoCredito: inp.plazoCredito, tasaInteres: inp.tasaInteres, arriendo: inp.arriendo } as never);
    const f = t.sim?.filas.find((x) => x.k === "Al mes");
    const htmlD = renderToStaticMarkup(createElement(CuatroCifras, { c: { publicadoUF: inp.precio, arriendoCLP: inp.arriendo, capRatePct: d.num.rindePct!, flujoCLP: Math.round(Number(sonda.metricas?.flujoMensual)), pocosComparables: false }, variante: "ficha" })).replace(/&nbsp;| | /g, " ");
    if (!f || f.antes !== d.cifras.queda || !htmlD.includes(sinSigno(f.despues).replace(/ | /g, " "))) F(`7.5 · Mis deptos: lo que queda al mes simulado no es la sonda del motor fijo escrita como la ficha (${f ? `${f.antes} → ${f.despues}` : "sin fila"})`);
    if (!t.texto.startsWith(SIM_COPY.motorDepto)) F(`7.5 · Mis deptos: no dice «${SIM_COPY.motorDepto}» («${t.texto}»)`);
    if (turno(t.e, ctx, { dice: "vuelve al original" }).texto !== SIM_COPY.originalDepto) F("7.5 · Mis deptos: volver al original no dice «de esta página»");
    const sinMotor = deptoDeMisDeptos({ avisoId: AVISO, cifras: { publicadoUF: 3000, arriendoCLP: 600000, capRatePct: 5, flujoCLP: -10000, pocosComparables: false }, veredicto: "COMPRAR", score: 80, lugar: "Ñuñoa", loQueVe: [], motor: null });
    if (turno(nuevo(), { depto: sinMotor, motor: null }, { dice: "¿y a 20 años?" }).texto !== `${SIM_COPY.sinMotor} Sí puedo decirte cuánto te queda al mes o en cuánto se arrienda.`) F("7.5 · Mis deptos sin datos fijos: la simulación no dice que no puede");
  }

  // ── EL PUNTAJE, SI LO PREGUNTA (la tarjeta no lo lleva): con una simulación activa, el simulado y el del informe ──
  {
    const t = turno(nuevo(), base.ctx, { dice: "¿y a 20 años?" });
    const tq = turno(t.e, base.ctx, { dice: "¿y qué puntaje saca?" });
    const sc = directo({ ...in0, plazoCredito: 20 }, s0.mediana).score;
    if (sc === base.d.score) F("7.1 · el fixture del puntaje simulado no cambia el puntaje: la frase no se ejercita");
    const esp = DONDE_Y_PUNTAJE.puntajeSim(sc, base.d.score!);
    if (tq.texto !== esp) F(`7.1 · con una simulación, «qué puntaje saca» no dice el simulado y el del informe («${tq.texto}» en vez de «${esp}»)`);
    todos.push(tq.texto);
  }

  // ── LA VOZ DE LO NUEVO ──
  for (const t of [...todos, ...(Object.values(SIM_COPY) as unknown[]).filter((x): x is string => typeof x === "string")]) {
    const p = palabraProhibida(t);
    if (p) F(`7 · «${p.palabra}» (${p.grupo}) en «${t}»`);
    if (frasesDe(t).length > MAX_FRASES) F(`7 · más de dos frases: «${t}»`);
    if (/\b(tenés|querés|podés|ponés|pagás)\b/.test(t)) F(`7 · voseo en «${t}»`);
  }
  return todos;
}

if (process.argv[1]?.endsWith("franco-depto-sim.ts")) {
  const fallas: string[] = [];
  void runFrancoDeptoSim((m) => fallas.push(m)).then(() => {
    for (const f of fallas) console.log(`  ✗ ${f}`);
    console.log(fallas.length ? `  ${fallas.length} fallas` : "  ✓ verde");
    process.exit(fallas.length ? 1 : 0);
  }).catch((e) => { console.log(`  ✗ EXCEPCIÓN: ${(e as Error).stack?.slice(0, 500)}`); process.exit(1); });
}
