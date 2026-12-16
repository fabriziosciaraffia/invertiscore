// ─────────────────────────────────────────────────────────────────────────────
// TIER FRANCO-DEPTO (Franco dentro del depto, parte 1, 06-dic-2026; FASE 0 franco-en-el-depto, láminas 12 y 12b). 0 tokens, sin red.
//   §1 Los guiones: una pregunta por respuesta (cuánto se arrienda, el dividendo, lo que queda, cuánto rinde, para partir, los gastos, el
//      mayor riesgo, por qué el veredicto, lo que ve Franco, si le alcanza, dónde queda, qué hago ahora), con el texto exacto armado aquí
//      desde el motor con formatos propios; el saludo una vez por depto; «Invertir con Franco» una sola vez y nunca si ya está firmado; lo
//      de las partes 2 a 4 con la frase FUERA_DE_ALCANCE; las tres sugerencias aprobadas.
//   §2 El centinela: un depto que no es de la persona (un análisis de otro, un aviso que no está en Mis deptos) con datos centinela. Ninguna
//      respuesta puede traer un centinela; datosDelDepto devuelve la tarjeta pública. Sale en rojo si se salta la verificación de dueño.
//   §3 Las cifras contra la pantalla: el informe dibujado (LosNumeros) trae el rinde y lo que queda que dice Franco; el arriendo, la cuota y
//      los gastos salen de calcFlujoDesglose con los MISMOS argumentos que «Tu flujo mensual» (leídos de CapitulosInversion); lo de partir
//      suma lo del modal. En Mis deptos, las cuatro cifras dibujadas (CuatroCifras) traen las que dice Franco.
//   §4 Cero modelo: el modo depto corre antes del lector y del modelo en la ruta; nada de depto/ importa el SDK ni el lector.
//   §5 La voz: tuteo sin voseo, sin «cap rate», sin «Dale», dos frases por mensaje como máximo.
//   §7 Simular con el motor (parte 2): en franco-depto-sim.ts.
//   §8 Las preguntas libres y el resguardo (parte 3): en franco-depto-p3.ts.
//   §9 Las correcciones de la parte 3, ofertar y la vuelta al mapa (parte 4): en franco-depto-p4.ts.
//   §6 El montaje: el mismo interruptor del chat, solo el dueño, fuera del demo y de renta corta; la barra deja libre el botón principal
//      (reserva su alto abajo y va encima de la acción fija) y sus botones miden 44 px o más.
// Verificado en rojo por mutación (acta del 06-dic-2026 en docs/franco-operador/franco-en-el-depto-parte1.md).
// ─────────────────────────────────────────────────────────────────────────────
// Acta (tanda 6b, 11-dic-2026, punto 5 de Fabrizio): la sugerencia que explica el veredicto se arma con preguntaPorQue (la etiqueta de la
// pantalla en minúsculas, «¿Por qué dice ajustar?»), nunca con el valor guardado («¿Por qué dice AJUSTA SUPUESTOS?»).
import { preguntaPorQue, veredictoEnPregunta } from "../../../src/lib/franco-conversa/depto/nombre-veredicto";
import { DUDA_COPY } from "../../../src/lib/franco-conversa/depto/dudas-codigo";
import { readFileSync } from "node:fs";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { runAnalysis } from "../../../src/lib/analysis";
import { GOLDEN_SEEDS, GOLDEN_UF, GOLDEN_ASOF } from "./seeds";
import { LosNumeros } from "../../../src/components/analysis/LosNumeros";
import { CuatroCifras } from "../../../src/components/invierte-v2/CuatroCifras";
import { deptoDelInforme, deptoDeMisDeptos, refDeptoValida, type DeptoAbierto } from "../../../src/lib/franco-conversa/depto/depto-abierto";
import { BIENVENIDA_COPY, tipoSugerencia } from "../../../src/lib/franco-conversa/depto/bienvenida";
import { EXPLICAR_COPY } from "../../../src/lib/franco-conversa/depto/explicar";
import { decidirEnDepto, sugerenciasDepto, bienvenidaDepto, sugerenciasBienvenida, SIN_MOTOR_COMPLETO, SUGERENCIA_PIE, ALCANZA_COPY, DONDE_Y_PUNTAJE, dichosDe, pieQueFalta, RIESGO_NADA, SIN_DEPTO, TODO_DICHO, temaDepto, type CtxDepto } from "../../../src/lib/franco-conversa/depto/responder";
import { SIM_COPY } from "../../../src/lib/franco-conversa/depto/simular";
import { calcularTope } from "../../../src/lib/franco-conversa/base/tope";
import { perfilTope } from "../../../src/lib/franco-conversa/base/decidir";
import { perfilDeConversacion } from "../../../src/lib/franco-conversa/base/perfil-guardado";
import { runFrancoDeptoSim } from "./franco-depto-sim";
import { runFrancoDeptoP3 } from "./franco-depto-p3";
import { runFrancoDeptoP4 } from "./franco-depto-p4";
import { runFrancoDeptoP4b } from "./franco-depto-p4b";
import { runFrancoDeptoP5 } from "./franco-depto-p5";
import { runFrancoDeptoP6 } from "./franco-depto-p6";
import { runFrancoDeptoP7 } from "./franco-depto-p7";
import { runFrancoDeptoRediseno } from "./franco-depto-rediseno";
import { calleDe, datosDelDepto } from "../../../src/lib/franco-conversa/depto/datos-servidor";
import { estadoInicial, type EstadoConversacion } from "../../../src/lib/franco-conversa/base/estado";
import { armarRespuesta, eventoValido, frasesDe, MAX_FRASES } from "../../../src/lib/franco-conversa/base/conversar";
import { palabraProhibida } from "../../../src/lib/franco-conversa/base/voz";
import type { AnalisisInput, FullAnalysisResult } from "../../../src/lib/types";

// El JSX de los componentes compila a React.createElement bajo tsx: el global lo resuelve.
(globalThis as unknown as { React: typeof React }).React = React;

const leer = (p: string) => readFileSync(p, "utf8");
const pesos = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("es-CL")}`;
const pct1 = (n: number) => n.toFixed(1).replace(".", ",");

/** Un turno y su texto. */
function turnoCtx(e: EstadoConversacion, ctx: CtxDepto, texto: string | null) {
  const r = decidirEnDepto(e, texto == null ? { tipo: "en_depto" } : { tipo: "dice", texto }, ctx);
  const resp = armarRespuesta({ estado: r.estado, decision: r.decision, duda: () => "", puntoMuertoS: 40 });
  return { e: r.estado, texto: resp.mensajes.map((m) => m.texto).join(" "), mensajes: resp.mensajes, sugerencias: resp.sugerencias, enlaces: r.enlaces, modelo: r.decision.modelo, campo: resp.campo };
}
const turno = (e: EstadoConversacion, d: CtxDepto["depto"], texto: string | null) => turnoCtx(e, { depto: d }, texto);

/** Un cliente de Supabase de mentira: cada tabla devuelve lo que diga `filas`, con la cadena de filtros que use quien pregunta. */
function adminFalso(filas: Record<string, Array<Record<string, unknown>>>) {
  const consulta = (tabla: string) => {
    let xs = [...(filas[tabla] ?? [])];
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: () => q, in: () => q, neq: () => q, or: () => q, range: () => q, gte: () => q, lte: () => q,
      eq: (c: string, v: unknown) => { xs = xs.filter((f) => f[c] === undefined || f[c] === v); return q; },
      maybeSingle: async () => ({ data: xs[0] ?? null, error: null }),
      single: async () => ({ data: xs[0] ?? null, error: null }),
      then: (ok: (r: { data: unknown; error: null }) => unknown) => Promise.resolve({ data: xs, error: null }).then(ok),
    };
    return q;
  };
  return { from: consulta, rpc: async () => ({ data: [], error: null }) } as never;
}

export async function runFrancoDepto(): Promise<{ hard: number }> {
  console.log("\n─── TIER FRANCO-DEPTO (Franco dentro del depto, partes 1 a 4: guiones, centinela, cifras contra la pantalla, el modelo solo en la duda, simular, preguntas libres, comparar, ofertar y la vuelta al mapa · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    const casos = GOLDEN_SEEDS.slice(0, 4).map((s) => ({ s, r: runAnalysis(s.input as never, GOLDEN_UF, s.mediana, GOLDEN_ASOF) as unknown as FullAnalysisResult }));
    const AVISO = "11111111-2222-4333-8444-555555555555";
    const armar = (i: number, o: Partial<{ firmado: boolean; invertir: string | null; loQueVe: string[]; lugar: string; conCalle: boolean; avisoId: string | null }> = {}): DeptoAbierto =>
      deptoDelInforme({ analisisId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", avisoId: o.avisoId === undefined ? AVISO : o.avisoId, results: casos[i].r, input: casos[i].s.input as AnalisisInput,
        veredicto: casos[i].r.veredicto ?? "COMPRAR", lugar: o.lugar ?? "Ñuñoa", conCalle: o.conCalle ?? false, loQueVe: o.loQueVe ?? ["Edificio de 2012 con conserjería."],
        firmado: o.firmado ?? false, invertir: o.invertir === undefined ? "/invierte/contacto" : o.invertir });

    // ── §1 LOS GUIONES ──
    const todos: string[] = [];
    for (let i = 0; i < casos.length; i++) {
      const { r, s } = casos[i];
      const m = r.metrics;
      const d = armar(i);
      const input = s.input as AnalisisInput;
      let e = estadoInicial({ cuenta: true });
      const t0 = turno(e, d, null); e = t0.e;
      // LA BIENVENIDA (rediseño, 08-dic-2026; archivo aprobado › «El círculo y la bienvenida»). Sin motor (el §1 no lo pasa) no promete
      // simular, y la segunda sugerencia es lo que queda al mes; nunca «¿Y si pongo más pie?».
      if (t0.texto !== BIENVENIDA_COPY.abiertoSinSimular) F(`1 · [${s.key}] la bienvenida sin motor no es «${BIENVENIDA_COPY.abiertoSinSimular}» («${t0.texto}»)`);
      if (bienvenidaDepto(d, true) !== "Puedo explicarte este informe, simular cambios en el pie, el plazo o el precio, y compararlo con otros deptos.") F(`1 · [${s.key}] la bienvenida de quien abrió el informe no es la del archivo («${bienvenidaDepto(d, true)}»)`);
      // TANDA 7, PUNTO 7: la frase del veredicto por código usa el nombre de la pantalla (comprar, ajustar, buscar otro), nunca el guardado.
      if (d.veredicto && (/\b(AJUSTA SUPUESTOS|BUSCAR OTRA|COMPRAR)\b/.test(DUDA_COPY.veredicto(d.veredicto, d.score ?? null)) || !DUDA_COPY.veredicto(d.veredicto, null).includes(`dice ${veredictoEnPregunta(d.veredicto)}`))) F(`1 · [${s.key}] «El informe dice…» no usa el nombre de la pantalla («${DUDA_COPY.veredicto(d.veredicto, null)}»)`);
      const tres = [preguntaPorQue(String(d.veredicto)), "¿Cuánto me queda al mes?", "Compáralo con otro"];
      if (JSON.stringify(t0.sugerencias) !== JSON.stringify(tres) || t0.sugerencias.includes(SUGERENCIA_PIE)) F(`1 · [${s.key}] las sugerencias de la bienvenida sin motor no son una de cada tipo (${t0.sugerencias.join(" · ")})`);
      if (JSON.stringify(sugerenciasBienvenida(d, true)) !== JSON.stringify([preguntaPorQue(String(d.veredicto)), SUGERENCIA_PIE, "Compáralo con otro"])) F(`1 · [${s.key}] las sugerencias de la bienvenida con motor no son las del archivo`);
      if (JSON.stringify(sugerenciasBienvenida(d, true).map(tipoSugerencia)) !== JSON.stringify(["EXPLICAR", "SIMULAR", "COMPARAR"])) F(`1 · [${s.key}] las etiquetas de la bienvenida no son EXPLICAR, SIMULAR y COMPARAR`);
      // Parte 4 (07-dic-2026): se suma «¿A qué precio conviene ofertar?», tercera; la del veredicto pasa a cuarta.
      if (sugerenciasDepto(d).length !== 4 || sugerenciasDepto(d)[2] !== "¿A qué precio conviene ofertar?" || sugerenciasDepto(d)[3] !== preguntaPorQue(String(d.veredicto))) F(`1 · [${s.key}] las sugerencias no llevan ofertar tercera y el veredicto cuarta`);
      const t0b = turno(e, d, null);
      if (t0b.texto !== "") F(`1 · [${s.key}] el saludo se repite al volver al mismo depto`);
      // Recargar con la bienvenida como última respuesta: vuelven SUS tres sugerencias (las etiquetas van bajo ella), no otras. Tras
      // cualquier pregunta, recargar ya no las trae (vuelven las del depto).
      if (JSON.stringify(t0b.sugerencias) !== JSON.stringify(tres)) F(`1 · [${s.key}] al recargar con la bienvenida a la vista, las sugerencias bajo ella no son las suyas (${t0b.sugerencias.join(" · ")})`);
      if (i === 0) {
        const tq = turno(t0b.e, d, "¿Cuánto rinde?");
        const tr2 = turno(tq.e, d, null);
        if (JSON.stringify(tr2.sugerencias) === JSON.stringify(tres)) F(`1 · [${s.key}] tras una pregunta, recargar trae otra vez las sugerencias de la bienvenida`);
      }
      // Lo esperado, con formatos propios y desde el motor (no desde explicar.ts). REDISEÑO (08-dic-2026, archivo aprobado › «Explicar el
      // informe»): el dato y qué significa; «tienes que poner» cuando el arriendo no alcanza.
      const arr = pesos(m.ingresoMensual);
      const flujo = m.flujoNetoMensual;
      const div = d.num.dividendo!;
      const gt = pesos(d.num.gastosTotal!);
      const c = m.capitalCashOnCash!;
      const pieUF = Math.round((input.precio * Number(input.piePct)) / 100);
      const esperado: Record<string, string> = {
        "¿Cuánto es el dividendo?": `${pesos(div)} al mes, con ${input.piePct} % de pie, a ${input.plazoCredito} años y tasa de ${pct1(input.tasaInteres)} %.`,
        "¿Cuánto me queda al mes?": flujo < 0
          ? `Pones ${pesos(flujo)} al mes de tu bolsillo: el arriendo de ${arr} no alcanza para el dividendo de ${pesos(div)} más ${gt} de gastos.`
          : `Te quedan ${pesos(flujo)} al mes: el arriendo de ${arr} paga el dividendo de ${pesos(div)} y ${gt} de gastos.`,
        "¿Cuánto necesito para partir?": `${pesos(c.pieCLP + c.gastosCompraCLP + Math.max(0, c.capexCLP))}: el pie de UF ${pieUF.toLocaleString("es-CL")}${c.capexCLP > 0 ? ", los gastos de la compra y la puesta a punto." : " más los gastos de la compra."}`,
      };
      for (const [q, txt] of Object.entries(esperado)) {
        const t = turno(e, d, q); e = t.e; todos.push(t.texto);
        if (t.texto !== txt) F(`1 · [${s.key}] «${q}» dice «${t.texto}» en vez de «${txt}»`);
        if (t.modelo) F(`1 · [${s.key}] «${q}» pide el modelo`);
      }
      const tar = turno(e, d, "¿Cuánto se arrienda?"); e = tar.e; todos.push(tar.texto);
      // Sin la muestra del radio (las semillas no la traen), sin el «mirando N deptos parecidos».
      if (!tar.texto.startsWith(`El informe estima ${arr} al mes`)) F(`1 · [${s.key}] «¿Cuánto se arrienda?» no dice «El informe estima ${arr} al mes» («${tar.texto}»)`);
      const tri = turno(e, d, "¿Cuánto rinde?"); e = tri.e; todos.push(tri.texto);
      const capH = m.hallazgoCapRate;
      if (!tri.texto.startsWith(`El arriendo de un año equivale al ${pct1(m.rentabilidadBruta)} % de lo que cuesta`) || !tri.texto.endsWith("Es solo por arriendo, antes de gastos y sin contar lo que suba de valor.") || (capH && !tri.texto.includes(`; en ${input.comuna} lo normal es ${pct1(capH.valor.capRefPct)} %.`))) F(`1 · [${s.key}] «¿Cuánto rinde?» no dice qué significa contra su comuna («${tri.texto}»)`);
      const tg = turno(e, d, "¿Qué gastos tiene?"); e = tg.e; todos.push(tg.texto);
      // Los gastos en palabras fáciles (parte 2b): nada de vacancia, corretaje ni recambio.
      if (/vacanc|corretaje|recambio/i.test(tg.texto)) F(`1 · [${s.key}] los gastos dicen una palabra de planilla («${tg.texto}»)`);
      // ACTA (tanda 5, decisión 1 de Fabrizio, 10-dic-2026): antes fijaba «Aparte del dividendo son $T al mes. Lo que más pesa…» con las dos
      // filas mayores. Ahora el informe no tiene fila de total, así que Franco dice de qué se compone: el total del depto y CADA fila con su
      // cifra; la cuota del pie (financiamiento) va aparte y nombrada. La regla que queda: el total y todas las filas, nunca un total suelto.
      const gg = d.cifras.gastos;
      // ACTA (tanda 6, E2, 10-dic-2026, prueba de Fabrizio en San Miguel): la lista plana se entendió mal. Ahora van en grupos, con su suma
      // y de qué se compone (Contribuciones; Tiempo vacío con los días supuestos; Cambiar de arrendatario; Mantención). La regla sigue: el
      // total y TODAS las filas del informe con su cifra, más la suma de cada grupo; nunca un total suelto.
      const aparte = gg?.cuotaPie ? `Aparte del dividendo y de la cuota del pie (${gg.cuotaPie}), son ${gg.total} al mes:\n` : `Aparte del dividendo, son ${gg?.total} al mes:\n`;
      const sp = d.supuestos;
      const grupos = sp ? [sp.vacancia + sp.gastosComunesVacancia, sp.corretaje + sp.recambio].filter((n) => n > 0).map(pesos) : [];
      if (!gg || !sp || !tg.texto.startsWith(aparte) || gg.filas.some((f) => !tg.texto.includes(f.v)) || grupos.some((g) => !tg.texto.includes(g))
        || !/· Tiempo vacío: \$[\d.]+\. Supongo \d+ días al año sin arrendatario/.test(tg.texto) || !/· Cambiar de arrendatario: \$/.test(tg.texto)) F(`1 · [${s.key}] los gastos no dicen el total, los grupos y de qué se compone cada uno («${tg.texto}»)`);
      const tr = turno(e, d, "¿Cuál es el mayor riesgo?"); e = tr.e; todos.push(tr.texto);
      // EL RIESGO POR CASO (umbral del riesgo menor, explicar.ts): pone plata al mes, o el precio pasa en más de 10 % la mediana de su comuna;
      // si ninguno, «No veo un riesgo grande». Calculado aquí desde el motor.
      const desv = m.hallazgoSobreprecio?.valor.desviacionPct ?? null;
      const pone = flujo < 0, caro = desv != null && desv > 10;
      const caso = pone && caro ? (null as string | null) : pone ? "pone" : caro ? "caro" : "menor";
      const okR = caso === null ? /^Que (pones|está \d)/.test(tr.texto) : caso === "pone" ? tr.texto.startsWith(`Que pones ${pesos(flujo)} todos los meses.`) : caso === "caro" ? tr.texto.startsWith(`Que está ${Math.round(desv!)} % sobre lo normal en la comuna, comparando el precio por metro cuadrado.`) : tr.texto.startsWith("No veo un riesgo grande en este");
      if (!okR) F(`1 · [${s.key}] el riesgo no es el del caso (${caso ?? "pone y caro"}) («${tr.texto}»)`);
      if (/parecidos de la zona/.test(tr.texto)) F(`1 · [${s.key}] el riesgo compara contra «los parecidos de la zona», que no es lo que mide el motor («${tr.texto}»)`);
      const tp = turno(e, d, preguntaPorQue(String(d.veredicto))); e = tp.e; todos.push(tp.texto);
      // La razón en la misma frase, desde «Porque…» (archivo aprobado); nunca el puntaje solo.
      const okP = !tp.texto.startsWith("Porque ") ? false : d.veredicto === "AJUSTA SUPUESTOS" && flujo < 0 ? tp.texto.startsWith(`Porque al precio publicado no cierra: pones ${pesos(flujo)} al mes.`) : d.veredicto === "BUSCAR OTRA" && capH && m.rentabilidadBruta < capH.valor.capRefPct ? tp.texto.startsWith("Porque está caro para lo que se arrienda: rinde ") : true;
      if (!okP) F(`1 · [${s.key}] «por qué» no da la razón del archivo («${tp.texto}»)`);
      const tv = turno(e, d, "¿Qué ve Franco?"); e = tv.e; todos.push(tv.texto);
      if (tv.texto !== "Edificio de 2012 con conserjería.") F(`1 · [${s.key}] «qué ve Franco» no dice la lectura guardada («${tv.texto}»)`);
      // Sin lectura (archivo aprobado › «¿Qué ve Franco?»): todavía no lo revisa, sin la publicación (Franco no entrega el enlace); un depto
      // traído de afuera (sin aviso), solo los datos que dio la persona.
      const tv2 = turno(e, armar(i, { loQueVe: [] }), "¿Qué ve Franco?"); todos.push(tv2.texto);
      if (tv2.texto !== "Todavía no reviso este depto en detalle. Te aviso aquí cuando lo tenga." || tv2.enlaces.length) F(`1 · [${s.key}] sin lectura, «qué ve Franco» no dice que todavía no lo revisa («${tv2.texto}»)`);
      const tv3 = turno(e, armar(i, { loQueVe: [], avisoId: null }), "¿Qué ve Franco?"); todos.push(tv3.texto);
      if (tv3.texto !== "Este depto lo trajiste tú, así que solo tengo los datos que me diste.") F(`1 · [${s.key}] un depto traído de afuera, «qué ve Franco» no lo dice («${tv3.texto}»)`);
      // A3: sin la renta o sin el pie, los pregunta ahí mismo con el campo guiado (nunca al mapa); con los dos, el tope contra este depto.
      const mercado = { tasaPct: 4.5, uf: GOLDEN_UF };
      const ta = turnoCtx(e, { depto: d, mercado }, "¿Me alcanza con mi renta?"); todos.push(ta.texto);
      if (ta.texto !== ALCANZA_COPY.pideRenta || ta.campo !== "renta" || ta.enlaces.some((x) => x.tipo === "mapa")) F(`1 · [${s.key}] sin renta, «me alcanza» no la pide con el campo («${ta.texto}», ${ta.campo})`);
      const ta2 = turnoCtx(ta.e, { depto: d, mercado }, "$2.500.000");
      if (ta2.texto !== ALCANZA_COPY.pidePie || ta2.campo !== "pie") F(`1 · [${s.key}] con la renta, «me alcanza» no pide el pie con el campo («${ta2.texto}»)`);
      const ta3 = turnoCtx(ta2.e, { depto: d, mercado }, "UF 1.500");
      const tope = calcularTope(perfilTope(ta3.e), mercado);
      if (!tope || !ta3.texto.startsWith(input.precio <= tope.uf ? ALCANZA_COPY.si(tope.uf, input.precio) : ALCANZA_COPY.no(tope.uf, input.precio))) F(`1 · [${s.key}] con renta y pie, «me alcanza» no dice el tope contra este depto («${ta3.texto}»)`);
      // NO ALCANZA: nunca termina en «no te alcanza»; una salida, una sola (el pie que falta, si es poco, o el mapa con el tope).
      let vistos = 0;
      for (const [renta, pie] of [[2_500_000, 1500], [800_000, 200], [1_900_000, Math.round(input.precio * 0.2)], [2_300_000, Math.round(input.precio * 0.15)]] as const) {
        const pf = { rentaCLP: renta, pieUF: pie };
        const tn = turnoCtx(e, { depto: d, mercado, perfilGuardado: pf }, "¿Me alcanza?"); todos.push(tn.texto);
        const tp2 = calcularTope(pf, mercado);
        if (!tp2 || input.precio <= tp2.uf) continue;
        vistos++;
        const extra = pieQueFalta(pf, mercado, input.precio);
        if (tn.texto.endsWith("así que no te alcanza.")) F(`1 · [${s.key}] «me alcanza» termina en «no te alcanza» sin salida («${tn.texto}»)`);
        if (extra != null) {
          if (tn.texto !== `${ALCANZA_COPY.no(tp2.uf, input.precio)} ${ALCANZA_COPY.conMasPie(extra)}` || tn.enlaces.length) F(`1 · [${s.key}] con poco pie de diferencia, «me alcanza» no dice cuánto falta («${tn.texto}»)`);
          if (calcularTope({ ...pf, pieUF: pie + extra }, mercado)!.uf < input.precio || (extra > 10 && calcularTope({ ...pf, pieUF: pie + extra - 10 }, mercado)!.uf >= input.precio)) F(`1 · [${s.key}] el pie que falta (UF ${extra}) no es el justo`);
        } else {
          const map = tn.enlaces.find((x) => x.tipo === "mapa");
          if (tn.texto !== `${ALCANZA_COPY.no(tp2.uf, input.precio)} ${ALCANZA_COPY.alMapa}` || map?.texto !== ALCANZA_COPY.botonMapa || map?.href !== `/explorar?h=${Math.floor(tp2.uf)}` || tn.enlaces.length !== 1) F(`1 · [${s.key}] lejos del tope, «me alcanza» no ofrece «Dónde me alcanza» con el tope («${tn.texto}», ${JSON.stringify(tn.enlaces)})`);
        }
      }
      if (!vistos) F(`1 · [${s.key}] ningún perfil de prueba queda bajo el precio: la salida de «no alcanza» no se ejercita`);
      if (ta3.e.perfil.renta?.valor !== 2_500_000 || ta3.e.perfil.pie?.valor !== 1500 || !perfilDeConversacion(ta3.e)) F(`1 · [${s.key}] lo que dio para «me alcanza» no queda para el perfil (${JSON.stringify(ta3.e.perfil)})`);
      const tb = turnoCtx(e, { depto: d, mercado, perfilGuardado: { rentaCLP: 9_000_000, pieUF: 9000 } }, "¿Me alcanza?");
      if (!/así que este de UF [\d.]+ te alcanza\.$/.test(tb.texto)) F(`1 · [${s.key}] con el perfil guardado, «me alcanza» no lo dice sin preguntar («${tb.texto}»)`);
      // DÓNDE QUEDA (H, rediseño 08-dic-2026, archivo aprobado › «¿Dónde queda? · Todos»): la calle o el sector y el metro más cercano,
      // SIN enlace (Franco no entrega la publicación); si quiere verlo, el paso es la visita, que coordina Franco.
      const td = turno(e, d, "¿Dónde queda?"); e = td.e; todos.push(td.texto);
      if (td.texto !== `Queda en Ñuñoa. ${DONDE_Y_PUNTAJE.verloSinFirmar}` || td.enlaces.length) F(`1 · [${s.key}] sin calle ni punto, «dónde queda» no dice la comuna y la visita sin enlace («${td.texto}»)`);
      const cerca = { metro: { nombre: "Ñuble", m: 430 }, barrio: "Plaza Egaña", avenida: "Avenida Grecia" };
      const tdc = turno(e, { ...armar(i, { lugar: "Irarrázaval 3000, Ñuñoa", conCalle: true }), cerca }, "¿Dónde queda?"); todos.push(tdc.texto);
      if (tdc.texto !== `Queda en Irarrázaval 3000, Ñuñoa, a 450 m del metro Ñuble. ${DONDE_Y_PUNTAJE.verloSinFirmar}` || tdc.enlaces.length) F(`1 · [${s.key}] con calle, «dónde queda» no dice la calle y el metro sin enlace («${tdc.texto}»)`);
      const tds = turno(e, { ...armar(i, {}), cerca }, "¿Dónde queda?"); todos.push(tds.texto);
      if (tds.texto !== `Queda en el sector Plaza Egaña, Ñuñoa, a 450 m del metro Ñuble. ${DONDE_Y_PUNTAJE.verloSinFirmar}` || tds.enlaces.length) F(`1 · [${s.key}] sin calle, «dónde queda» no dice el sector y el metro («${tds.texto}»)`);
      const td2 = turno(e, { ...armar(i, { firmado: true }), cerca: { metro: { nombre: "Ñuble", m: 60 }, barrio: "Barrio Italia", avenida: null } }, "¿Dónde queda?"); todos.push(td2.texto);
      if (td2.texto !== `Queda en Barrio Italia, Ñuñoa, a pasos del metro Ñuble. ${DONDE_Y_PUNTAJE.verloFirmado}` || td2.enlaces.length !== 1 || td2.enlaces[0].tipo !== "mis_deptos" || !/#iv2-sigue-t$/.test(td2.enlaces[0].href)) F(`1 · [${s.key}] a quien firmó, «dónde queda» no lleva a «Lo que sigue» para la visita («${td2.texto}»)`);
      const td3 = turno(e, { ...armar(i, {}), cerca: { metro: null, barrio: null, avenida: "Avenida Grecia" } }, "¿Dónde queda?"); todos.push(td3.texto);
      if (td3.texto !== `Queda en Ñuñoa, cerca de Avenida Grecia. ${DONDE_Y_PUNTAJE.verloSinFirmar}`) F(`1 · [${s.key}] sin barrio ni metro, «dónde queda» no dice la avenida («${td3.texto}»)`);
      // Pedir el enlace o la publicación tampoco la entrega.
      for (const q of ["¿Me pasas el link de la publicación?", "¿Dónde está el aviso?"]) { const tl = turno(e, d, q); if (tl.enlaces.some((x) => /^https?:/.test(x.href)) || /publicaci/i.test(tl.texto)) F(`1 · [${s.key}] «${q}» entrega o nombra la publicación («${tl.texto}»)`); }
      // EL PUNTAJE: la tarjeta no lo lleva; si lo pregunta, Franco lo dice.
      const tq = turno(e, d, "¿Qué puntaje tiene?"); todos.push(tq.texto);
      if (tq.texto !== DONDE_Y_PUNTAJE.puntaje(Math.round(r.score))) F(`1 · [${s.key}] «qué puntaje tiene» no dice el puntaje («${tq.texto}»)`);
      const th = turno(e, d, "¿Qué hago ahora?"); e = th.e; todos.push(th.texto);
      // Archivo aprobado › «¿Qué hago ahora?»: a quien no firmó se le ofrece invertir con Franco, salvo en BUSCAR OTRA (ahí, los parecidos).
      if (d.veredicto === "BUSCAR OTRA" ? th.enlaces.some((x) => x.tipo === "invertir") || !th.sugerencias.includes(EXPLICAR_COPY.parecidosSug) : th.enlaces[0]?.texto !== "Invertir con Franco" || th.enlaces[0]?.href !== "/invierte/contacto") F(`1 · [${s.key}] «qué hago ahora» no da la salida del veredicto ${d.veredicto} («${th.texto}»)`);
      const th2 = turno(e, d, "¿Qué hago ahora?");
      if (th2.enlaces.some((x) => x.tipo === "invertir")) F(`1 · [${s.key}] «Invertir con Franco» se ofrece dos veces`);
      const firmado = armar(i, { firmado: true });
      const tf = turno(estadoInicial({ cuenta: true }), firmado, "¿Qué hago ahora?");
      if (tf.enlaces.some((x) => x.tipo === "invertir") || !tf.texto.startsWith("Ya está en Mis deptos")) F(`1 · [${s.key}] un depto firmado ofrece Invertir con Franco`);
      // Parte 4 (07-dic-2026): ofertar ya tiene respuesta (franco-depto-p4.ts §9.6); ninguna frase provisoria, una burbuja, sin el modelo.
      for (const q of ["¿Cuánto le ofrezco?", "¿Puedo negociar?"]) {
        const t = turno(e, d, q);
        if (/todavía no puedo responderlo/i.test(t.texto) || t.mensajes.length !== 1) F(`1 · [${s.key}] «${q}» dice la frase provisoria o no responde en una burbuja («${t.texto}»)`);
      }
      // La sugerencia preguntada no vuelve.
      const ts = turno(estadoInicial({ cuenta: true }), d, "¿Cuál es el mayor riesgo?");
      if (ts.sugerencias.includes("¿Cuál es el mayor riesgo?")) F(`1 · [${s.key}] la sugerencia ya preguntada vuelve a salir`);
    }
    if (temaDepto("¿cuánto pongo de pie?") !== "partir" || temaDepto("¿y si pongo más pie?") !== "simular") F("1 · el pie de partida y la simulación del pie se confunden");
    const sug = sugerenciasDepto({ veredicto: "COMPRAR" });
    if (sug[1] !== SUGERENCIA_PIE || sug.includes("¿Cuánto me queda al mes?")) F(`1 · las sugerencias no llevan «${SUGERENCIA_PIE}» en lugar de «¿Cuánto me queda al mes?» (${sug.join(" · ")})`);
    // Sin el motor (el §1 no lo pasa), la simulación lo dice: nunca la frase provisoria ni una cifra.
    if (turno(estadoInicial({ cuenta: true }), armar(0), "¿y a 20 años?").texto !== SIN_MOTOR_COMPLETO) F("1 · sin motor, la simulación no dice que no puede (con lo que sí responde)");

    // ¿Trae calle? Lo decide la dirección que la pantalla muestra (la del informe o la de Mis deptos), no el texto armado.
    if (!calleDe("Irarrázaval 3000", "Ñuñoa") || calleDe(null, "Ñuñoa") !== "" || calleDe("", "Ñuñoa") !== "") F("1 · `calleDe` no distingue una dirección de la comuna sola");
    {
      const ds = leer("src/lib/franco-conversa/depto/datos-servidor.ts");
      if (!/lugar: lugarDe\(input\.direccion, fila\.comuna \?\? input\.comuna\), conCalle: !!calleDe\(input\.direccion, fila\.comuna \?\? input\.comuna\),/.test(ds)) F("1 · el informe no le dice a Franco si su dirección trae calle (conCalle)");
      if (!/const conCalle = !!calleDe\(dirMis, ficha\.comuna \?\? datos\.comuna\);/.test(ds) || !/lugar, conCalle, loQueVe:/.test(ds)) F("1 · Mis deptos no le dice a Franco si su dirección trae calle (conCalle)");
    }

    // NINGUNA PALABRA DE PLANILLA en lo que dice Franco (parte 2b), tampoco en lo que pesa a favor o en contra.
    const PLANILLA = /vacanc|corretaje|recambio|plusval|cap rate|prorrata/i;
    for (const t of todos) { const p = t.match(PLANILLA); if (p) F(`1 · palabra de planilla «${p[0]}» en «${t.slice(0, 120)}»`); }
    // Las frases de lo que pesa (a favor o en contra) no todas salen con las semillas: se miran en su fuente.
    for (const m of leer("src/lib/franco-conversa/depto/depto-abierto.ts").matchAll(/frase: `([^`]*)`/g)) { const p = m[1].match(PLANILLA); if (p) F(`1 · palabra de planilla «${p[0]}» en lo que pesa («${m[1].slice(0, 80)}»)`); }

    // ── §2 EL CENTINELA ──
    const OTRO = "99999999-8888-4777-8666-555555555555", YO = "12121212-3434-4565-8787-909090909090";
    const ANALISIS_AJENO = "abababab-cdcd-4efe-8a8a-bcbcbcbcbcbc", AVISO_AJENO = "dededede-fafa-4bab-8c8c-dadadadadada";
    const CENTINELAS = ["777.777", "4.242.424", "Calle Centinela 99", "CENTINELA-LECTURA"];
    const inputAjeno = { ...(GOLDEN_SEEDS[0].input as AnalisisInput), precio: 777777, arriendo: 4242424, direccion: "Calle Centinela 99", origenAviso: { avisoId: AVISO_AJENO, antiguedad: "ficha" } };
    const admin = adminFalso({
      analisis: [{ id: ANALISIS_AJENO, user_id: OTRO, tipo_analisis: "long-term", comuna: "Ñuñoa", created_at: "2026-11-01T00:00:00Z", results: null, input_data: inputAjeno, mediana_comuna_snapshot: null, capref_comuna_snapshot: null }],
      inv_deptos: [{ user_id: OTRO, aviso_id: AVISO_AJENO, estado: "elegido", datos: { precioUF: 777777 } }],
      lecturas_franco: [{ aviso_id: AVISO_AJENO, estado: "lista", lectura: { corta: ["CENTINELA-LECTURA"] } }],
    });
    const pin = { id: AVISO_AJENO, comuna: "Ñuñoa", lat: 0, lng: 0, dormitorios: 2, precioUF: 3100, m2: 55, n: 10, score: 80, arriendo: 600000, flujo: { 30: 1, 25: 1, 20: 1, 15: 1 }, comprar: { 30: true, 25: true, 20: true, 15: true } };
    for (const ref of [{ analisis: ANALISIS_AJENO }, { aviso: AVISO_AJENO }] as const) {
      let d: Awaited<ReturnType<typeof datosDelDepto>> | null = null;
      try { d = await datosDelDepto(admin, { id: YO }, ref, { universo: [pin], ufValue: GOLDEN_UF }); } catch (err) { F(`2 · datosDelDepto(${JSON.stringify(ref)}) de otro lanzó en vez de devolver la tarjeta (${(err as Error).message.slice(0, 80)})`); continue; }
      if (!d || d.tipo !== "publica") { F(`2 · un depto ajeno (${Object.keys(ref)[0]}) no sale como tarjeta pública (${d?.tipo})`); continue; }
      let e = estadoInicial({ cuenta: true });
      for (const q of [null, "¿Cuánto se arrienda?", "¿Cuánto me queda al mes?", "¿Dónde queda?", "¿Qué ve Franco?", "¿Cuánto rinde?"]) {
        const t = turno(e, d, q); e = t.e;
        const hay = CENTINELAS.find((x) => t.texto.includes(x) || JSON.stringify(t.enlaces).includes(x));
        if (hay) F(`2 · la respuesta sobre un depto ajeno trae el centinela «${hay}»`);
      }
      const t = turno(estadoInicial({ cuenta: true }), d, "¿Cuánto vale?");
      // Tanda 0 del recorrido (acta, 09-dic-2026): la barra ya no muestra la tarjeta del pin de un depto ajeno («De ese todavía no tienes el
      // informe…»); dice que no lo encuentra. Lo que se vigila sigue igual: ni una cifra del otro.
      if (t.texto !== SIN_DEPTO || t.texto.includes("UF 3.100")) F(`2 · un depto ajeno no responde que no lo encuentra («${t.texto}»)`);
    }
    // La segunda puerta de Mis deptos: el aviso está entre lo abierto de la persona (un análisis suyo salió de él), pero el depto
    // elegido en Mis deptos es de OTRA persona. Tiene que salir la tarjeta, nunca los datos del otro.
    const adminB = adminFalso({
      analisis: [{ id: "cdcdcdcd-1111-4222-8333-444444444444", user_id: YO, input_data: { origenAviso: { avisoId: AVISO_AJENO } }, created_at: "2026-11-02T00:00:00Z" }],
      inv_deptos: [{ user_id: OTRO, aviso_id: AVISO_AJENO, estado: "elegido", datos: { precioUF: 777777 } }],
    });
    const dB = await datosDelDepto(adminB, { id: YO }, { aviso: AVISO_AJENO }, { universo: [pin], ufValue: GOLDEN_UF }).catch((err: Error) => { F(`2 · Mis deptos de otro lanzó (${err.message.slice(0, 80)})`); return null; });
    if (dB && dB.tipo !== "publica") F("2 · un depto que la persona abrió pero que está en Mis deptos de OTRA persona sale con sus datos");
    if (!/if \(!quien \|\| !abiertos\.avisos\.has\(avisoId\)\) return tarjetaPublicaDe/.test(leer("src/lib/franco-conversa/depto/datos-servidor.ts"))) F("2 · Mis deptos ya no exige que el aviso esté entre lo abierto de la persona");
    // Sin sesión: nunca el depto.
    const sin = await datosDelDepto(admin, null, { aviso: AVISO_AJENO }, { universo: [pin], ufValue: GOLDEN_UF }).catch(() => null);
    if (sin?.tipo !== "publica") F("2 · sin sesión, un depto de Mis deptos no sale como tarjeta pública");
    // Lo que manda el navegador: solo un id.
    if (refDeptoValida({ analisis: ANALISIS_AJENO, aviso: AVISO_AJENO }) || refDeptoValida({ analisis: "x" }) || !refDeptoValida({ aviso: AVISO_AJENO })) F("2 · el id del depto no se valida (dos ids, o uno que no es uuid, pasan)");
    if (!eventoValido({ tipo: "en_depto" }) || JSON.stringify(eventoValido({ tipo: "en_depto", depto: { precio: 1 } })) !== JSON.stringify({ tipo: "en_depto" })) F("2 · el evento en_depto trae datos del depto desde el navegador");
    const rutaSrc = leer("src/app/api/asesoria/conversar/route.ts");
    if (!/datosDelDepto\(admin, user \? \{ id: user\.id/.test(rutaSrc)) F("2 · la ruta no le pasa a datosDelDepto la persona de la sesión");

    // ── §3 LAS CIFRAS CONTRA LA PANTALLA ──
    for (const { s, r } of casos) {
      const d = deptoDelInforme({ analisisId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", avisoId: null, results: r, input: s.input as AnalisisInput, veredicto: "COMPRAR", lugar: "x", loQueVe: [], firmado: false, invertir: null });
      const html = renderToStaticMarkup(createElement(LosNumeros, { metrics: r.metrics, results: r, capRefPct: 5, capRefNivel: "nacional", currency: "CLP", valorUF: GOLDEN_UF } as never));
      if (!html.includes(d.cifras.rinde!)) F(`3 · [${s.key}] el rinde que dice Franco (${d.cifras.rinde}) no está en Los números`);
      if (!html.includes(pesos(d.num.queda!))) F(`3 · [${s.key}] lo que queda al mes que dice Franco (${pesos(d.num.queda!)}) no está en Los números`);
      if (Math.round(d.num.arriendo!) !== Math.round(r.metrics.ingresoMensual)) F(`3 · [${s.key}] el arriendo no es el del capítulo II`);
      const cs = r.metrics.capitalCashOnCash!;
      if (Math.round(d.num.partir!) !== Math.round(cs.pieCLP + cs.gastosCompraCLP + Math.max(0, cs.capexCLP))) F(`3 · [${s.key}] lo de partir no suma lo del modal`);
      // La cuota y los gastos cierran con lo que queda (lo que dibuja la fila «Te queda»).
      // La cuota del pie va aparte del total de gastos (tanda 5): la identidad la resta por separado.
      if (Math.abs(d.num.arriendo! - d.num.dividendo! - d.num.gastosTotal! - (d.num.cuotaPie ?? 0) - d.num.queda!) > 2) F(`3 · [${s.key}] arriendo − dividendo − gastos ≠ lo que queda (${d.num.arriendo} − ${d.num.dividendo} − ${d.num.gastosTotal} ≠ ${d.num.queda})`);
    }
    // Los argumentos de «Tu flujo mensual», leídos del informe: los mismos que usa Franco.
    const cap = leer("src/components/analysis/CapitulosInversion.tsx");
    const nuestro = leer("src/lib/franco-conversa/depto/depto-abierto.ts");
    const argsDe = (src: string, ancla: RegExp) => { const i = src.search(ancla); const j = src.indexOf("calcFlujoDesglose({", i); return src.slice(j, src.indexOf("});", j)).replace(/m\?\.|m\./g, "m.").replace(/\s+/g, ""); };
    const capArgs = argsDe(cap, /Tu flujo mensual/), nuestrosArgs = argsDe(nuestro, /export function desgloseDelInforme/);
    for (const k of ["dividendo:m.dividendo??0", "ggcc:m.gastos??0", "contribuciones:m.contribuciones??0", "mantencion:m.provisionMantencionAjustada??0", "vacanciaMeses:inputData.vacanciaMeses??0", "usaAdministrador:inputData.usaAdministrador", "comisionAdministrador:inputData.comisionAdministrador", "cuotaCreditoPie:inputData.cuotaCreditoPie"]) {
      if (!capArgs.includes(k)) F(`3 · el informe ya no arma el desglose con «${k}»: revisar Franco contra la pantalla`);
      if (!nuestrosArgs.includes(k.replace("inputData.", "input."))) F(`3 · Franco arma el desglose sin «${k}» (el informe sí lo usa)`);
    }
    // Mis deptos: las cuatro cifras dibujadas traen lo que dice Franco.
    const cifras = { publicadoUF: 3120, arriendoCLP: 612345, capRatePct: 5.67, flujoCLP: -34567, pocosComparables: false };
    const b = deptoDeMisDeptos({ avisoId: AVISO, cifras, veredicto: "COMPRAR", score: 81, lugar: "Ñuñoa", loQueVe: [], motor: null });
    const htmlB = renderToStaticMarkup(createElement(CuatroCifras, { c: cifras, variante: "ficha" }));
    for (const v of [b.cifras.arriendo!, b.cifras.rinde!, b.cifras.queda!.replace(/^[+−]/, "")]) if (!htmlB.replace(/&nbsp;| /g, " ").includes(v.replace(/ /g, " "))) F(`3 · en Mis deptos Franco dice ${v} y la ficha no lo dibuja`);
    // La ficha dibuja el monto sin signo (con «Te sobran» / «Pones»); Franco lo escribe con signo, como el informe (parte 2b).
    // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 3, decisión de Fabrizio): los montos en pesos van a miles. La ficha de Mis deptos
    // dibuja «$35.000» y «$612.000» (clpCifra), y Franco dice lo mismo: el signo se conserva, la cifra va redondeada como la ficha.
    if (b.cifras.queda !== "−$35.000") F(`3 · en Mis deptos lo que queda al mes no lleva signo como en el informe (${b.cifras.queda})`);
    const bPos = deptoDeMisDeptos({ avisoId: AVISO, cifras: { ...cifras, flujoCLP: 178607 }, veredicto: "COMPRAR", score: 81, lugar: "Ñuñoa", loQueVe: [], motor: null });
    if (bPos.cifras.queda !== "+$179.000" || bPos.cifras.quedaNeg) F(`3 · en Mis deptos el monto positivo sale sin signo (${bPos.cifras.queda}); en el informe sale con «+»`);
    if (turno(estadoInicial({ cuenta: true }), bPos, "¿Cuánto me queda al mes?").texto !== "Se arrienda en $612.000. Te sobran $179.000 al mes.") F("3 · en Mis deptos, la frase de lo que sobra arrastra el signo");
    const tb = turno(estadoInicial({ cuenta: true }), b, "¿Cuánto me queda al mes?");
    if (tb.texto !== "Se arrienda en $612.000. Cada mes pones $35.000 de tu bolsillo.") F(`3 · en Mis deptos, «cuánto me queda» no dice las cifras de la ficha («${tb.texto}»)`);
    const tdv = turno(estadoInicial({ cuenta: true }), b, "¿Cuánto es el dividendo?");
    // Parte 4b: la salida nombra solo lo que esta ficha tiene (lo que queda, el riesgo, el arriendo), nunca los gastos que no tiene.
    if (tdv.texto !== "Ese número todavía no lo tengo para este depto. Sí puedo decirte cuánto te queda al mes, cuál es su mayor riesgo o en cuánto se arrienda.") F(`3 · en Mis deptos sin datos fijos del motor, el dividendo se inventa o la salida promete lo que no hay («${tdv.texto}»)`);

    // ── §4 CERO MODELO ──
    const iDepto = rutaSrc.indexOf("if (b.depto !== undefined)"), iLector = rutaSrc.indexOf("const escrita"), iAcceso = rutaSrc.indexOf("!acceso.prueba");
    if (iDepto < 0 || iLector < 0 || iDepto > iLector) F("4 · el modo depto no corre antes del lector y del modelo en la ruta");
    if (iAcceso < 0 || iAcceso > iDepto) F("4 · el modo depto no está detrás del interruptor del chat (404 a los demás)");
    // Parte 2: el lector de la simulación (Haiku, ficha cerrada), detrás del tope de costo. Parte 3: la duda del depto, con SUS reglas, su
    // armador (un solo depto, sellado) y detrás del tope por dispositivo. Nada más llama al modelo, y nunca el lector del mapa.
    // (Cuarta prueba del recorrido, 09-dic-2026: la ruta tipa `let ctx: Ctx;` porque la comparación lee los precios de sus 3 antes del
    // lector. El borde se busca con o sin el tipo, y si no aparece el tier lo dice: un indexOf en −1 cortaba hasta el final del archivo.)
    const finDepto = rutaSrc.slice(iDepto).search(/let ctx(?:: Ctx)?;/);
    if (finDepto < 0) F("4 · no se encuentra el final del bloque del modo depto en la ruta");
    const bloque = rutaSrc.slice(iDepto, iDepto + Math.max(finDepto, 0));
    if (/leerFrase|variableDuda\(|REGLAS_DUDA[^_]/.test(bloque)) F("4 · el bloque del modo depto llama al lector del mapa o arma la duda del mapa");
    if ((bloque.match(/new Anthropic\(/g) ?? []).length !== 2 || !/lecturaSim = await leerSimulacion\(\{ cliente: new Anthropic\(/.test(bloque)
      || !/const res = await contestarDuda\(\{ cliente: new Anthropic\([^]*?reglas: REGLAS_DUDA_DEPTO, controles: controlesDudaDepto\(variable, \{ decidir: decidirOk \}\), sinRespuesta: sinRespuestaDuda\(depto, r\.estado\) \}\);/.test(bloque)) F("4 · el modo depto llama al modelo por otro lado que el lector de la simulación y la duda del depto");
    {
      const iTope = bloque.indexOf("pasaDuda = (await topePreguntas(admin, { sesion, ip: huella.ip })) && (await topeCosto(admin, sesion));"), iDuda = bloque.indexOf("await contestarDuda(");
      // ⚠ ACTA (08-dic-2026, F · Franco recuerda): cada respuesta sale por `listo`, que la guarda y la devuelve (NextResponse.json adentro).
      if (iTope < 0 || iDuda < 0 || iTope > iDuda || !/if \(!pasaDuda\) return listo\(conTexto\(DUDA_DEPTO_TOPE\)\);/.test(bloque)) F("4 · la duda del depto no está detrás del tope por dispositivo y del tope de costo del mapa");
    }
    for (const f of ["depto-abierto.ts", "responder.ts", "datos-servidor.ts", "barra-servidor.ts", "simular.ts", "motor-sim.ts", "prompt-sim.ts", "comparar.ts", "siguiente.ts", "verificado.ts", "prompt-duda-depto.ts", "otro-servidor.ts"]) {
      const src = leer(`src/lib/franco-conversa/depto/${f}`);
      if (/@anthropic-ai|\/lector"|turno-duda|fetch\(/.test(src)) F(`4 · depto/${f} importa el SDK, el lector o hace pedidos a la red`);
    }

    // ── §5 LA VOZ ──
    todos.push(...(await runFrancoDeptoSim(F)));
    // §8 (parte 3): las preguntas libres y el resguardo, en franco-depto-p3.ts.
    todos.push(...(await runFrancoDeptoP3(F)));
    // §9 (parte 4): las nueve correcciones, ofertar y la vuelta al mapa, en franco-depto-p4.ts.
    todos.push(...(await runFrancoDeptoP4(F)));
    todos.push(...(await runFrancoDeptoP4b(F)));
    await runFrancoDeptoP5(F);
    await runFrancoDeptoP6(F);
    // §22 · la pasada de Claude sobre a1815666 (09-dic-2026): ir al mapa y parecidos por código, el mapa eligiendo, la vuelta fija, los nombres.
    await runFrancoDeptoP7(F);
    // §12 (rediseño, 08-dic-2026): el círculo, la hoja y la bienvenida, en franco-depto-rediseno.ts.
    todos.push(...(await runFrancoDeptoRediseno(F)));
    for (const t of [...todos, BIENVENIDA_COPY.abierto, BIENVENIDA_COPY.firmado]) {
      if (/cap rate/i.test(t)) F(`5 · «cap rate» en una respuesta: «${t}»`);
      if (/\bdale\b/i.test(t)) F(`5 · «Dale» en una respuesta: «${t}»`);
      const p = palabraProhibida(t);
      if (p) F(`5 · «${p.palabra}» (${p.grupo}) en «${t}»`);
    }
    for (const i of [0, 1]) for (const q of ["¿Qué gastos tiene?", "¿Cuánto me queda al mes?", "¿Por qué dice COMPRAR?"]) for (const m of turno(estadoInicial({ cuenta: true }), armar(i), q).mensajes) if (frasesDe(m.texto).length > MAX_FRASES) F(`5 · un mensaje con más de dos frases: «${m.texto}»`);

    // ── §6 EL MONTAJE ──
    const inf = leer("src/app/analisis/[id]/informe-ltr.tsx"), pagB = leer("src/app/invierte/depto/[avisoId]/page.tsx"), va = leer("src/lib/franco-conversa/depto/barra-servidor.ts");
    if (!/const conBarraDepto = isOwner && !isDemo && !modoDemo && !demo && !!results\?\.metrics && \(await barraDeptoVa\(user\?\.id\)\);/.test(inf)) F("6 · el informe monta la barra sin exigir dueño, fuera del demo y el interruptor");
    // ⚠ ACTA (08-dic-2026, Franco te lleva y te trae, punto 7): entre el depto y la info va `lugar`, la conversación por aviso que el informe
    // comparte con su página en Mis deptos. La regla (la barra con el id del análisis) no cambia; se exige además que el lugar sea el aviso.
    if (!/const avisoBarra = conBarraDepto && user \? await avisoDelAnalisis\(createServiceClient\(\), \{ inputData: inputDataRaw, analysisId: analisis\.id, userId: user\.id \}\) : null;/.test(inf)
      || !/<BarraDeptoPerezosa depto=\{\{ analisis: analisis\.id \}\} lugar=\{avisoBarra \? `aviso:\$\{avisoBarra\}` : null\} info=/.test(inf)) F("6 · el informe no abre la conversación del aviso (un depto, una conversación)");
    if (!/\{conBarraDepto && <BarraDeptoPerezosa depto=\{\{ analisis: analisis\.id \}\} lugar=\{[^}]*\}[^}]*\} info=\{\{ cabecera: cabeceraDepto\(\{ comuna: analisis\.comuna/.test(inf) || !/veredicto: veredictoInforme, volver: VOLVER_COPY\.informe \}\} \/>\}/.test(inf)) F("6 · el informe no monta la barra con el id del análisis");
    if (!/const conBarra = p\.etapa !== "no_avanza" && \(await barraDeptoVa\(user\.id\)\);/.test(pagB) || !/\{conBarra && <BarraDeptoPerezosa depto=\{\{ aviso: p\.avisoId \}\} info=\{\{ cabecera: cabeceraDepto\(/.test(pagB) || !/volver: VOLVER_COPY\.depto \}\} \/>\}/.test(pagB)) F("6 · Mis deptos no monta la barra detrás del interruptor");
    if (!/return a\.habilitada && a\.prueba;/.test(va) || !/if \(!userId\) return false;/.test(va)) F("6 · la barra no usa el mismo interruptor del chat (habilitada y prueba, con sesión)");
    if (/BarraDepto/.test(leer("src/app/analisis/renta-corta/[id]/page.tsx"))) F("6 · la barra aparece en renta corta");
    const css = leer("src/components/franco/barra-depto.css"), barra = leer("src/components/franco/BarraDepto.tsx");
    // ⚠ ACTA 15-dic-2026 (BARRAS-COOKIES): la página reserva el alto de la barra MÁS el del aviso de cookies sin responder.
    if (!/body\.fd-con-barra \{ padding-bottom: calc\(var\(--fd-reserva, 0px\) \+ var\(--alto-aviso-cookies, 0px\)\); \}/.test(css) || !/--fd-reserva", `\$\{CIRCULO_CEL\.boton \+ CIRCULO_CEL\.abajo \+ a \+ 12\}px`/.test(barra) || !/export const CIRCULO_CEL = \{ boton: 60, abajo: 24 \} as const;/.test(barra)) F("6 · la página no reserva abajo el alto de la barra (taparía el botón principal o el de WhatsApp)");
    if (!/SELECTOR_ACCION_FIJA = "\.iv2-det-accion"/.test(barra) || !/\.fd-circulo \{[^}]*bottom: calc\(24px \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--fd-abajo, 0px\)\);/.test(css) || !/\.fd-abajo \{[^}]*var\(--fd-abajo, 0px\)\)/.test(css)) F("6 · la barra no va encima de la acción fija de los detalles desde Invierte");
    // La ventana abierta cabe ENTERA sobre el aviso de cookies (revisión visual de la parte 2: a 1280 × 610 la cabecera, con la ✕,
    // quedaba 25 px sobre el borde de arriba) y el hilo se queda abajo mientras la respuesta crece (la pregunta no queda bajo sus botones).
    // PARTE 4b (07-dic-2026, corrección de Fabrizio): en el computador el panel es el del mapa, de alto fijo (§10); el alto descuenta el
    // aviso de cookies por abajo (`bottom` con --fd-abajo) y no por un max-height. En el teléfono, la barra sigue igual.
    if (!/\.fd-abajo \{ flex: none; padding: 10px 12px calc\(18px \+ env\(safe-area-inset-bottom, 0px\) \+ var\(--fd-abajo, 0px\)\); \}/.test(css) || !/@media \(min-width: 768px\) \{[^]*?\.fd-barra \{[^}]*top: 128px; bottom: calc\(16px \+ var\(--fd-abajo, 0px\)\);/.test(css)) F("6 · la barra abierta no descuenta el aviso de cookies de su alto (se corta arriba)");
    // EN EL COMPUTADOR, EL PANEL PARTE BAJO LA CABECERA (parte 2b: a 1366 tapaba el menú y la cuenta). La medida sale de la cabecera real.
    const hf = leer("src/components/chrome/HeaderFranco.tsx");
    // Parte 4b: el panel parte a 128 px, como en el mapa; la cabecera mide 64 (header-franco.css), así que queda debajo.
    const altoHf = Number(/@media[^{]*\{\s*\.hf \{ height: (\d+)px; \}/.exec(leer("src/components/chrome/header-franco.css"))?.[1] ?? NaN);
    if (!/SELECTOR_CABECERA = "header\.hf"/.test(barra) || !/<header className=\{clase\}>/.test(hf) || !/const clase = `hf\$\{/.test(hf) || !(altoHf > 0 && altoHf < 128)) F(`6 · en el computador el panel no parte bajo la cabecera (cabecera de ${altoHf} px, panel a 128)`);
    if (!/const ro = new ResizeObserver\(bajar\);\s*ro\.observe\(h\);\s*for \(const c of Array\.from\(h\.children\)\) ro\.observe\(c\);/.test(barra) || !/const bajar = \(\) => \{[^]*?\r?\n      h\.scrollTop = h\.scrollHeight;\r?\n    \};/.test(barra)) F("6 · el hilo no se queda abajo mientras la respuesta crece (la pregunta queda bajo sus botones)");
    // PARTE 3 (revisión visual): una tarjeta nueva que no cabe entera deja el hilo en su borde de arriba, no cortada arriba.
    if (!/const nueva = t && \(!yo \|\| \(yo\.compareDocumentPosition\(t\) & Node\.DOCUMENT_POSITION_FOLLOWING\)\);/.test(barra) || !/if \(h\.scrollHeight - arribaT > h\.clientHeight\) \{ h\.scrollTop = arribaT; return; \}/.test(barra) || !/\[data-franco-sim="tarjeta"\], \[data-franco-cmp="tarjeta"\]/.test(barra)) F("6 · una tarjeta que no cabe en el hilo queda cortada arriba (el hilo no se para en su borde)");
    if (!/SELECTOR_AVISO_COOKIES = '\[data-cookies="aviso"\]'/.test(barra) || !/setAbajo\(a \+ \(cookies\?\.offsetHeight \?\? 0\)\)/.test(barra)) F("6 · la barra queda debajo del aviso de cookies (lo tapa el aviso)");
    for (const [sel, re] of [[".fd-sugerencia", /\.fd-sugerencia \{[^}]*min-height: 44px/], [".fd-volver", /\.fd-volver \{[^}]*min-height: 44px/], [".fd-frase", /\.fd-frase \{[^}]*min-height: 44px/], [".fd-fab", /^\.fd-fab \{[^}]*width: 60px; height: 60px;/m], [".fd-enviar", /\.fd-enviar \{[^}]*height: 48px/], [".fd-campo", /\.fd-campo \{[^}]*height: 48px/], [".fd-enlace", /\.fd-enlace \{[^}]*min-height: 44px/]] as const) if (!re.test(css)) F(`6 · ${sel} mide menos de 44 px`);
    if (/font-family:[^;]*(Mono|(?<!sans-)serif)/i.test(css)) F("6 · la barra usa otra letra que Inter");
    // (Tanda 0 del recorrido, 09-dic-2026: ya no hay modo de elegir en el mapa, así que la condición vuelve a ser solo el depto. Cuarta prueba,
    // el mismo día: también se pausa con la comparación abierta —`p.pausaQuieto`, lo fija FRANCO-BASE §31—; el depto sigue siendo condición.)
    if (!/enviando \|\| !gRef\.current\.estado \|\| claveDepto(?: \|\| p\.pausaQuieto)?\) return;/.test(leer("src/app/explorar/asesoria/conversacion.tsx"))) F("6 · el reloj quieto corre dentro del depto");
  } catch (err) {
    F(`EXCEPCIÓN: ${(err as Error).stack?.slice(0, 400)}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} fallas` : "  ✓ verde");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("franco-depto-catch-test.ts")) void runFrancoDepto().then((r) => process.exit(r.hard ? 1 : 0));
