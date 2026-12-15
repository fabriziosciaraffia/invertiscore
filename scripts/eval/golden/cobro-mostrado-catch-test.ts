// ============================================================================
// GOLDEN · COBRO-MOSTRADO (23-nov-2026) — catch-test
// ============================================================================
//   No cobrar cuando el informe contradice lo que mostramos (decisión de Fabrizio tras el caso e828d352: el semanal mostró
//   Comprar 80 con una evaluación de la noche desactualizada, la persona pagó y el informe dio Ajustar 63).
//   1 · LA REGLA (cobro-mostrado.ts): distinto = otro veredicto, en cualquier dirección; solo el puntaje no cuenta; lo mostrado
//       cuenta 14 días; con `aceptoCambio` se sigue; el respaldo devuelve si no hubo aviso y el cobro gastó algo.
//   2 · EL ORQUESTADOR (analizar-una-vez.ts, con piezas falsas que cuentan los cobros):
//       · el aviso: con otro veredicto y sin aceptar, NO se cobra, no se crea y la fila se suelta (estado «cambio»);
//       · la vuelta del pago (punto 7): el crédito comprado no se gasta si cambió;
//       · aceptado, se cobra una vez y no se devuelve;
//       · EL RESPALDO: un informe con otro veredicto que lo mostrado, sin aviso, NO puede quedar cobrado (devolverPorCambio);
//       · Invierte / ilimitado (devolución «nada»): no hay qué devolver.
//   3 · LA RUTA: lo mostrado se reconstruye en el servidor (el token del correo o la sonda de la pantalla), nunca del cuerpo
//       del pedido; el veredicto de hoy sale del MISMO cuerpo y la MISMA mediana que crea el informe; «cambio» responde 412 antes
//       de cualquier cobro; el respaldo deja el lote `devolucion_cobro` y la fila del admin.
//   4 · EL AVISO APARECE: el pop-up y la vuelta del pago lo dibujan (con «Analizarlo igual» / «Usarlo en este depto»), y las cinco
//       superficies que llaman a «Analizar este» lo manejan y mandan `aceptoCambio`.
//   5 · EL INFORME LO DICE: la portada lleva «No te cobramos este análisis…» o qué cambió.
//
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK. 0 tokens, 0 lecturas.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/cobro-mostrado-catch-test.ts
// ============================================================================
import "./als-de-next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React, { createElement, type FC } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as cm from "../../../src/lib/guia/cobro-mostrado";
import * as ie from "../../../src/lib/guia/informe-en-camino";
import { analizarUnaVez, type PiezasAnalizar, type Reclamo } from "../../../src/lib/guia/analizar-una-vez";
import type { Devolucion } from "../../../src/lib/access-devolucion";
import { mostradoDeGuia } from "../../../src/lib/guia/mostrado-servidor";
import { analizarStrDeSemanal } from "../../../src/lib/guia/semanal-str";

(globalThis as { React?: unknown }).React = React;
(require as unknown as { extensions: Record<string, (m: { exports: unknown }) => void> }).extensions[".css"] = (m) => { m.exports = {}; };
const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => (existsSync(join(RAIZ, p)) ? readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n") : "");
const sinComentarios = (s: string) =>
  s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/([^:"'`])\/\/[^\n]*$/gm, "$1");
const codigo = (p: string) => sinComentarios(leer(p));
const ENTIDADES: Record<string, string> = { "&amp;": "&", "&#x27;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">", "&nbsp;": " " };
const texto = (html: string) => html.replace(/<style[^>]*>[^<]*<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&[#\w]+;/g, (e) => ENTIDADES[e] ?? e).replace(/\s+/g, " ").replace(/ ([.,])/g, "$1").trim();
function cuerpo(src: string, firma: string): string {
  const i = src.indexOf(firma);
  if (i < 0) return "";
  const sangria = i - (src.lastIndexOf("\n", i) + 1);
  const resto = src.slice(i + firma.length);
  const j = resto.search(new RegExp(`\\n {0,${sangria}}(?:export |async function |function |const [A-Za-z]+ = |let [A-Za-z]+ = )`));
  return src.slice(i, j < 0 ? undefined : i + firma.length + j);
}
function dibujar(el: React.ReactElement): string {
  const { AppRouterContext } = require("next/dist/shared/lib/app-router-context.shared-runtime");
  const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: router }, el)).replace(/<!-- -->/g, "");
}

// ⚠ ACTA (01-dic-2026, bombas de fecha) · AHORA era el 23-nov-2026 fijo. Las funciones puras lo reciben (`ahora: AHORA`), pero
// §2 y §7 pasan por el código real del cobro, que mira el reloj del sistema con la ventana de 14 días: desde el 07-dic-2026 lo
// «mostrado» habría quedado viejo y el tier saldría rojo sobre código sano (lo encontró el QUICK con el reloj corrido 30 días).
// AHORA es el instante de la corrida: lo mostrado se arma relativo a él y las puras lo siguen recibiendo inyectado.
const AHORA = new Date();
const M = (veredicto: string, diasAtras = 0, fuente: cm.Mostrado["fuente"] = "correo"): cm.Mostrado => ({ veredicto, score: 80, at: new Date(AHORA.getTime() - diasAtras * 86_400_000).toISOString(), fuente });
const H = (veredicto: string | null, score: number | null = 63): cm.VeredictoHoy => ({ veredicto, score });

/** Piezas falsas: cuentan cobros, creaciones, devoluciones por cambio y si la fila quedó tomada. */
function banco(o: { veredictoInforme: string; devolucion?: Devolucion; cotejo?: PiezasAnalizar["cotejo"]; sinCredito?: boolean; conRespaldo?: boolean }) {
  const c = { cobros: 0, creados: 0, devPorCambio: 0, soltadas: 0, marca: null as cm.MarcaCambio | null, fila: false };
  const piezas: PiezasAnalizar = {
    async reclamar(): Promise<Reclamo> { c.fila = true; return { nueva: true }; },
    async retomar() { return false; },
    async cobrar() { if (o.sinCredito) return { ok: false, status: 402, error: "sin-creditos" }; c.cobros++; return { ok: true, mode: "paid", devolucion: o.devolucion ?? { tipo: "lote", loteId: "L1" } }; },
    async devolver() {},
    async marcarCobrado() {},
    async crear() { c.creados++; return { id: "inf-1", veredicto: o.veredictoInforme }; },
    async marcarCreado() {},
    async soltar() { c.soltadas++; c.fila = false; },
    cotejo: o.cotejo ?? null,
    ...(o.conRespaldo === false ? {} : { async devolverPorCambio(_id: string, _d: Devolucion, marca: cm.MarcaCambio) { c.devPorCambio++; c.marca = marca; return true; } }),
  };
  return { piezas, c };
}

export async function runCobroMostradoTier(): Promise<{ hard: number }> {
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  console.log("\n─── TIER COBRO-MOSTRADO (no se cobra cuando el informe contradice lo mostrado: el aviso antes de cobrar, el respaldo que devuelve, lo mostrado desde el servidor · 0 tokens) ───");

  // ══ §1 · LA REGLA ═══════════════════════════════════════════════════════════
  {
    if (cm.VENTANA_MOSTRADO_DIAS !== 14) F("1 · la ventana de lo mostrado no es de 14 días");
    if (cm.decidirAntesDeCobrar({ mostrado: M("COMPRAR"), hoy: H("AJUSTA SUPUESTOS"), aceptoCambio: false, ahora: AHORA }) !== "avisar") F("1 · Comprar mostrado y Ajustar hoy no avisa antes de cobrar");
    if (cm.decidirAntesDeCobrar({ mostrado: M("BUSCAR OTRA"), hoy: H("COMPRAR"), aceptoCambio: false, ahora: AHORA }) !== "avisar") F("1 · el cambio hacia arriba (Buscar otro → Comprar) no avisa: distinto es en cualquier dirección");
    if (cm.decidirAntesDeCobrar({ mostrado: M("COMPRAR"), hoy: H("COMPRAR", 71), aceptoCambio: false, ahora: AHORA }) !== "seguir") F("1 · solo otro puntaje, con el mismo veredicto, frena el cobro");
    if (cm.decidirAntesDeCobrar({ mostrado: M("COMPRAR"), hoy: H("AJUSTA SUPUESTOS"), aceptoCambio: true, ahora: AHORA }) !== "seguir") F("1 · con «Analizarlo igual», sigue avisando en vez de cobrar");
    if (cm.decidirAntesDeCobrar({ mostrado: M("COMPRAR", 14.5), hoy: H("AJUSTA SUPUESTOS"), aceptoCambio: false, ahora: AHORA }) !== "seguir") F("1 · lo mostrado hace más de 14 días todavía frena el cobro");
    if (cm.decidirAntesDeCobrar({ mostrado: M("COMPRAR", 13.9), hoy: H("AJUSTA SUPUESTOS"), aceptoCambio: false, ahora: AHORA }) !== "avisar") F("1 · lo mostrado dentro de los 14 días no cuenta");
    if (cm.decidirAntesDeCobrar({ mostrado: M("COMPRAR"), hoy: H(null), aceptoCambio: false, ahora: AHORA }) !== "seguir") F("1 · sin veredicto de hoy, inventa un cambio");
    if (cm.decidirAntesDeCobrar({ mostrado: null, hoy: H("AJUSTA SUPUESTOS"), aceptoCambio: false, ahora: AHORA }) !== "seguir") F("1 · sin nada mostrado, frena el cobro");
    if (!cm.avisadoDelCambio({ mostrado: M("COMPRAR"), hoy: H("AJUSTA SUPUESTOS"), aceptoCambio: true, ahora: AHORA }) || cm.avisadoDelCambio({ mostrado: M("COMPRAR"), hoy: H("COMPRAR"), aceptoCambio: true, ahora: AHORA })) F("1 · «avisado» no es exactamente: aceptó y el veredicto cambió");
    const tras = (informe: string, avisado: boolean, cobroGasto: boolean, mostrado = M("COMPRAR")) => cm.decidirTrasCrear({ mostrado, informe, avisado, cobroGasto, ahora: AHORA });
    if (tras("AJUSTA SUPUESTOS", false, true) !== "devolver") F("1 · el respaldo no devuelve un informe distinto sin aviso");
    if (tras("AJUSTA SUPUESTOS", true, true) !== "cobrado") F("1 · el respaldo devuelve aunque la persona fue avisada");
    if (tras("COMPRAR", false, true) !== "cobrado") F("1 · el respaldo devuelve un informe con el mismo veredicto");
    if (tras("AJUSTA SUPUESTOS", false, false) !== "nada") F("1 · el respaldo «devuelve» un cobro que no gastó nada (Invierte, ilimitado)");
    if (tras("AJUSTA SUPUESTOS", false, true, M("COMPRAR", 20)) !== "cobrado") F("1 · el respaldo devuelve por algo mostrado hace más de 14 días");
    if (cm.COBRO_MOSTRADO_COPY.cambio("AJUSTA SUPUESTOS") !== "Este depto cambió desde que te lo mostramos: ahora sale Ajustar. ¿Quieres analizarlo igual?") F(`1 · el aviso no dice el texto de Fabrizio: «${cm.COBRO_MOSTRADO_COPY.cambio("AJUSTA SUPUESTOS")}»`);
    if (cm.COBRO_MOSTRADO_COPY.devuelto !== "No te cobramos este análisis: salió distinto a lo que te mostramos.") F("1 · la línea del respaldo no dice el texto de Fabrizio");
    // ⚠ ACTA (23-nov-2026, Fabrizio corrige: «el veredicto es Ajustar, no Ajusta supuestos; ideal el chip de Ajustar con el color de
    // la tríada») · los textos nuevos usan la etiqueta de la casa (Comprar · Ajustar · Buscar otro) y el aviso dibuja el chip.
    const NOMBRES: Array<[string, string]> = [["COMPRAR", "Comprar"], ["AJUSTA SUPUESTOS", "Ajustar"], ["BUSCAR OTRA", "Buscar otro"]];
    for (const [v, nombre] of NOMBRES) {
      const t = cm.COBRO_MOSTRADO_COPY.cambio(v);
      if (!t.includes(`ahora sale ${nombre}.`) || /Ajusta supuestos|Buscar otra/.test(t)) F(`1 · el aviso no nombra ${v} con su nombre de siempre: «${t}»`);
      for (const [w, otro] of NOMBRES) {
        const l = cm.lineaCambioAvisado({ mostrado: { veredicto: w, score: 80, at: AHORA.toISOString(), fuente: "correo" }, hoy: { veredicto: v, score: 60 } });
        if (!l.includes(`salía ${otro}, ahora sale ${nombre}.`) || /Ajusta supuestos|Buscar otra/.test(l)) F(`1 · la línea del informe no nombra los veredictos con su nombre de siempre: «${l}»`);
      }
    }
  }

  // ══ §2 · EL ORQUESTADOR ═════════════════════════════════════════════════════
  {
    const cot = (mostrado: string, hoy: string, aceptoCambio = false) => ({ mostrado: M(mostrado, 0.5), hoy: H(hoy), aceptoCambio });
    // El aviso: sin cobrar, sin crear, fila suelta.
    {
      const { piezas, c } = banco({ veredictoInforme: "AJUSTA SUPUESTOS", cotejo: cot("COMPRAR", "AJUSTA SUPUESTOS") });
      const r = await analizarUnaVez(piezas);
      if (r.estado !== "cambio" || c.cobros !== 0 || c.creados !== 0 || c.fila) F(`2 · con otro veredicto y sin aviso aceptado, igual cobra o crea (${r.estado}, ${c.cobros} cobros, ${c.creados} creados, fila ${c.fila ? "tomada" : "suelta"})`);
      if (r.estado === "cambio" && r.hoy.veredicto !== "AJUSTA SUPUESTOS") F("2 · el aviso no lleva el veredicto de hoy");
    }
    // Punto 7 — la vuelta del pago: el crédito recién comprado no se gasta si cambió.
    {
      const { piezas, c } = banco({ veredictoInforme: "AJUSTA SUPUESTOS", cotejo: cot("COMPRAR", "AJUSTA SUPUESTOS") });
      const r = await analizarUnaVez(piezas);
      if (r.estado !== "cambio" || c.cobros !== 0) F("2 · punto 7: con el pago hecho y el veredicto cambiado, el crédito comprado se gasta igual");
    }
    // Sin crédito y con cambio: el aviso va ANTES de mandar a pagar.
    {
      const { piezas } = banco({ veredictoInforme: "AJUSTA SUPUESTOS", cotejo: cot("COMPRAR", "AJUSTA SUPUESTOS"), sinCredito: true });
      const r = await analizarUnaVez(piezas);
      if (r.estado !== "cambio") F(`2 · sin crédito y con el veredicto cambiado, la manda a pagar antes de avisar (${r.estado})`);
    }
    // Aceptado: cobra una vez, crea, no devuelve.
    {
      const { piezas, c } = banco({ veredictoInforme: "AJUSTA SUPUESTOS", cotejo: cot("COMPRAR", "AJUSTA SUPUESTOS", true) });
      const r = await analizarUnaVez(piezas);
      if (r.estado !== "creado" || c.cobros !== 1 || c.devPorCambio !== 0) F(`2 · tras «Analizarlo igual» no cobra normal o devuelve igual (${r.estado}, ${c.cobros} cobros, ${c.devPorCambio} devoluciones)`);
    }
    // EL RESPALDO — un análisis con veredicto distinto que igual gasta el crédito: hoy dio igual que lo mostrado (pasó el aviso), pero el
    // informe salió distinto. No puede quedar cobrado.
    {
      const { piezas, c } = banco({ veredictoInforme: "AJUSTA SUPUESTOS", cotejo: cot("COMPRAR", "COMPRAR") });
      const r = await analizarUnaVez(piezas);
      if (r.estado !== "creado" || c.devPorCambio !== 1 || r.devuelto !== true) F(`2 · un análisis con veredicto distinto al mostrado, sin aviso, queda cobrado (${c.devPorCambio} devoluciones, devuelto=${r.estado === "creado" ? r.devuelto : "—"})`);
      if (c.marca?.mostrado.veredicto !== "COMPRAR" || c.marca?.hoy.veredicto !== "AJUSTA SUPUESTOS") F("2 · la marca del respaldo no guarda lo mostrado y lo que salió");
    }
    // Mismo veredicto, otro puntaje: cobra normal.
    {
      const { piezas, c } = banco({ veredictoInforme: "COMPRAR", cotejo: { mostrado: M("COMPRAR"), hoy: H("COMPRAR", 71), aceptoCambio: false } });
      const r = await analizarUnaVez(piezas);
      if (r.estado !== "creado" || c.cobros !== 1 || c.devPorCambio !== 0) F("2 · solo otro puntaje frena o devuelve el cobro");
    }
    // Invierte / ilimitado: nada que devolver.
    {
      const { piezas, c } = banco({ veredictoInforme: "AJUSTA SUPUESTOS", devolucion: { tipo: "nada" }, cotejo: cot("COMPRAR", "COMPRAR") });
      await analizarUnaVez(piezas);
      if (c.devPorCambio !== 0) F("2 · «devuelve» un cobro que no gastó nada");
    }
    // Sin cotejo (renta corta, precio negociado): nada cambia.
    {
      const { piezas, c } = banco({ veredictoInforme: "AJUSTA SUPUESTOS" });
      const r = await analizarUnaVez(piezas);
      if (r.estado !== "creado" || c.cobros !== 1) F("2 · sin cotejo, el orquestador ya no cobra y crea como antes");
    }
    // El orden en el código: el aviso va antes de `cobrar`, y el respaldo después de `marcarCreado`.
    const orq = codigo("src/lib/guia/analizar-una-vez.ts");
    const una = cuerpo(orq, "export async function analizarUnaVez(");
    const iAviso = una.indexOf('decidirAntesDeCobrar(p.cotejo) === "avisar"'), iCobrar = una.indexOf("await p.cobrar()"), iCreado = una.indexOf("await p.marcarCreado(id)"), iResp = una.indexOf("p.devolverPorCambio(");
    if (iAviso < 0 || iCobrar < 0 || iAviso > iCobrar) F("2 · en el código, el aviso no va antes del cobro");
    if (iResp < 0 || iCreado < 0 || iResp < iCreado) F("2 · en el código, el respaldo no va después de crear el informe");
  }

  // ══ §3 · LA RUTA ════════════════════════════════════════════════════════════
  {
    const ruta = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
    // Lo mostrado, nunca del pedido: ningún veredicto ni puntaje leído del cuerpo.
    // Positivo (un guard solo negativo se evade con otra grafía, p. ej. `(b as …).mostrado`): lo mostrado es EXACTAMENTE el correo o
    // la sonda, sin nada antes; y negativo, ninguna lectura de esos campos sobre el cuerpo, con cualquier forma.
    // ⚠ ACTA (23-nov-2026, Fabrizio: la guía compara contra la tarjeta que vio) · desde la guía, primero la guía guardada.
    // ⚠ ACTA (15-dic-2026, regla de Comprar tanda 7, diseño §E): con la regla encendida para la persona, lo mostrado es el NIVEL (el del
    // correo o la guía con la marca «activo», o el de la noche: mostradoDeNivel) y lo de hoy, el nivel con el mismo cuerpo del informe
    // (reglaParaInforme); sin el cálculo de la noche no se coteja. Sin la regla, la rama de siempre, exacta. Lo mostrado sigue saliendo
    // del servidor, nunca del cuerpo del pedido. Las mismas reglas: lo cambia la forma (`reglaPersona ? … : desdeCorreo ? …`).
    if (!/const mostrado = reglaPersona\s*\?\s*\(reglaHoy \? \(desdeCorreo \? mostradoCorreo : mostradoGuia \?\? await mostradoDeNivel\(admin, aviso\.avisoId\)\.catch\(\(\) => null\)\) : null\)\s*:\s*desdeCorreo\s*\?\s*mostradoCorreo\s*:\s*mostradoGuia \?\? mostradoDePantalla\(/.test(ruta) || /\bb\b[^;\n]{0,40}\.(?:mostrado|veredicto|score|vista|esperado)\b/.test(ruta)) F("3 · la ruta lee lo mostrado desde el cuerpo del pedido (el navegador)");
    if (!/mostradoDelCorreo\(admin, b\.semanal!, user\.id, b\.avisoId, \{ regla: reglaPersona \}\)/.test(ruta) || !/mostradoDePantalla\(aviso, \{ piePct: combinacion\.piePct, plazoAnios: combinacion\.plazoAnios, tasa: tasaElegida \?\? \(desde === "guia" \? origen\.tasa : null\) \}, \{ uf: ufValue, tasa: cfg\.tasa \}\)/.test(ruta)) F("3 · la ruta no reconstruye lo mostrado desde el correo o la sonda de la pantalla con la misma combinación y tasa");
    if (!/const desdeCorreo = typeof b\.semanal === "string" && !elegida && negociadoUF == null;/.test(ruta)) F("3 · el correo cuenta como lo mostrado aunque la persona eligió otra combinación (o con el precio negociado)");
    // El veredicto de hoy: del mismo cuerpo y la misma mediana que usa `crear`.
    // ⚠ ACTA (15-dic-2026, tanda 7): entre la mediana y el resultado del informe va el nivel de la regla, que se calcula UNA vez con el mismo
    // cuerpo (el del cotejo) y se guarda en `results.regla`; el motor sigue con el mismo cuerpo y la misma mediana.
    if (!/medianaDeHoy = medianaDeHoy \?\? await prefetchMedianaComunaVenta\(admin, body, ufValue\);\s*const r0 = runAnalysis\(body, ufValue, medianaDeHoy\);/.test(ruta) || !/const medianaComuna = medianaDeHoy \?\? await prefetchMedianaComunaVenta\(admin, body, ufValue\);\s*const regla = reglaHoy !== undefined \? reglaHoy : await reglaParaInforme\([^;]*\);\s*const result = regla \? \{ \.\.\.runAnalysis\(body, ufValue, medianaComuna\), regla \} : runAnalysis\(body, ufValue, medianaComuna\);/.test(ruta)) F("3 · el veredicto de hoy no sale del mismo cuerpo y la misma mediana que el informe");
    if (!/cotejo = \{ mostrado, hoy, aceptoCambio: b\.aceptoCambio === true \|\| modoInvierte \};/.test(ruta)) F("3 · «aceptoCambio» no viene de la persona (o Invierte, que prepara en segundo plano, se frena)");
    if (!/return \{ ok: true, piezas: \{\s*async reclamar\(\)[\s\S]*?\n {10}cotejo,\n[\s\S]*?\n {8}\} \};/.test(ruta) ||!/async devolverPorCambio\(id: string, _d, marca: MarcaCambio\) \{\s*const grantId = await devolverCobroPorCambio\(admin,/.test(ruta)) F("3 · las piezas de la ruta no llevan el cotejo o el respaldo");
    if (!/return \{ id, veredicto: veredictoInforme \};/.test(ruta)) F("3 · `crear` no devuelve el veredicto del informe (el respaldo no tiene con qué comparar)");
    // ⚠ ACTA (23-nov-2026, Fabrizio: «la respuesta de cambio va como respuesta normal con su estado, no como error 412»).
    if (!/if \(r\.estado === "cambio"\) return salir\(NextResponse\.json\(\{ estado: "cambio", mostrado: \{ veredicto: r\.mostrado\.veredicto, score: r\.mostrado\.score \}, ahora: \{ \.\.\.r\.hoy, flujo: flujoHoy \} \}\)\);/.test(ruta) || /estado: "cambio"[^\n]*status: 4\d\d/.test(ruta)) F("3 · el cambio no responde normal (200) con su estado y lo de hoy");
    const srv = codigo("src/lib/guia/cobro-mostrado-servidor.ts");
    if (!/grantCredits\(p\.userId, FUENTE_DEVOLUCION_COBRO, 1, \{ noExpire: true \}\)/.test(srv) || !/from\("admin_audit_log"\)\.insert\(/.test(srv) || !/automatica: true/.test(srv)) F("3 · el respaldo no deja el lote `devolucion_cobro` sin vencimiento y la fila del admin");
    const mos = codigo("src/lib/guia/mostrado-servidor.ts");
    // La sonda de la pantalla es la MISMA del mapa y del pop-up.
    if (!/sondaDeCandidato\(c, \{ piePct: combo\.piePct, plazoAnios: combo\.plazoAnios, tasa: combo\.tasa \}, cfg, ahora\)/.test(mos) || !/sondaDeCandidato\(c, \{ piePct: Number\(b\.piePct\), plazoAnios: Number\(b\.plazoAnios\), tasa \}, cfg\)/.test(codigo("src/app/api/explorar/recalcular/route.ts"))) F("3 · lo mostrado de la pantalla no es la misma sonda que dibuja el pop-up");
    if (!/if \(!sel \|\| sel\.user_id !== userId \|\| !sel\.enviadaAt\) return null;/.test(mos) || !/at: sel\.enviadaAt, fuente: "correo"/.test(mos)) F("3 · lo mostrado del correo no valida a la persona o no fecha con el envío");
  }

  // ══ §4 · EL AVISO APARECE ═══════════════════════════════════════════════════
  {
    let modPop: { PopupInforme: FC<Record<string, unknown>>; VueltaInforme: FC<Record<string, unknown>> } | null = null;
    try { modPop = require(join(RAIZ, "src/components/guia/InformeEnCamino")); } catch (e) { F(`4 · no carga InformeEnCamino: ${(e as Error).message}`); }
    const gen = ie.informeGenerando("Las Condes · 2D1B · 52 m²", { veredicto: "COMPRAR", score: 80 });
    const cam = ie.informeCambio(gen, { veredicto: "AJUSTA SUPUESTOS", score: 63 });
    if (cam.paso !== "cambio" || !ie.cerrable(cam) || ie.alCerrarQueda(cam)) F("4 · el paso «cambio» no se puede cerrar o deja un informe que no existe");
    if (modPop) {
      const h = dibujar(createElement(modPop.PopupInforme, { paso: cam, ahora: Date.now(), alCerrar: () => {}, alAnalizarIgual: () => {} }));
      if (!/data-informe="cambio"[\s\S]*?class="chip-v a"[^>]*data-veredicto="AJUSTA SUPUESTOS"[^>]*>− Ajustar<\/span>/.test(h)) F(`4 · el aviso no dibuja el veredicto con el chip de la casa (− Ajustar, ciruela): «${texto(h)}»`);
      if (!texto(h).includes("Este depto cambió desde que te lo mostramos: ahora sale − Ajustar. ¿Quieres analizarlo igual?") || !h.includes('aria-label="Este depto cambió desde que te lo mostramos: ahora sale Ajustar. ¿Quieres analizarlo igual?"') || !/data-informe="analizar-igual"[^>]*>Analizarlo igual</.test(h) || !/data-informe="cambio-volver"[^>]*>Volver</.test(h)) F(`4 · el pop-up no dice el aviso con «Analizarlo igual» y «Volver»: «${texto(h)}»`);
      const pag = dibujar(createElement(modPop.PopupInforme, { paso: ie.informeCambio(gen, { veredicto: "AJUSTA SUPUESTOS", score: 63 }, true), ahora: Date.now(), alCerrar: () => {}, alAnalizarIgual: () => {} }));
      if (!texto(pag).includes(cm.COBRO_MOSTRADO_COPY.pagadoQueda)) F("4 · recién pagado, el pop-up no dice que el análisis queda en la cuenta");
      const v = dibujar(createElement(modPop.VueltaInforme, { paso: ie.informeCambio(gen, { veredicto: "AJUSTA SUPUESTOS", score: 63 }, true), ahora: Date.now(), saldo: 1, alAnalizarIgual: () => {} }));
      if (!texto(v).includes("ahora sale − Ajustar") || !texto(v).includes(cm.COBRO_MOSTRADO_COPY.pagadoQueda) || !/data-informe="analizar-igual"[^>]*>Usarlo en este depto</.test(v) || !/<a [^>]*href="\/dashboard"[^>]*>Elegir otro depto<\/a>/.test(v)) F(`4 · la vuelta del pago no dice el aviso con «Usarlo en este depto» y «Elegir otro depto»: «${texto(v)}»`);
    }
    // Las cinco superficies que llaman a «Analizar este» manejan el 412 «cambio» y mandan `aceptoCambio` al seguir.
    const SUPERFICIES: Array<[string, string]> = [
      ["Explorar", "src/app/explorar/explorar-cliente.tsx"],
      ["la selección del dashboard", "src/app/semanal/semanal-lista.tsx"],
      ["/deptos (primera selección)", "src/components/deptos/PrimeraSeleccion.tsx"],
      ["la guía de búsqueda", "src/components/guia/GuiaBusqueda.tsx"],
      ["la vuelta del pago", "src/app/payments/return/page.tsx"],
    ];
    for (const [nombre, f] of SUPERFICIES) {
      const src = codigo(f);
      // ⚠ ACTA (15-dic-2026, tanda 7): el aviso lleva además la frase de la regla («Cambió desde que lo viste: ahora conviene desde UF X.»),
      // `frase`, que el servidor manda solo con la regla. La lectura de la respuesta «cambio» es la misma.
      if (!/if \(res\.ok && d\.estado === "cambio" && d\.ahora\?\.veredicto\) \{[^\n]*setInforme\(informeCambio\(paso0, \{ veredicto: (?:d\.ahora\.veredicto, score: d\.ahora\.score \?\? null, frase: typeof d\.ahora\.frase === "string" \? d\.ahora\.frase : undefined|ahora\.veredicto, score: ahora\.score, frase: ahora\.frase) \}/.test(src) || /status === 412 && d\.error === "cambio"/.test(src)) F(`4 · ${nombre}: el aviso de cambio no aparece (no lee la respuesta «cambio»)`);
      // ⚠ ACTA (11-dic-2026, avisos mal publicados) · lo aceptado viaja con `...aceptosDelPedido(aceptados.current)`: el aviso del precio bajo y el del cambio se acumulan, y un sí al del precio no es un sí al cambio (lo prueba PB-01 en el banco y PRECIO-BAJO-BORDES).
      if (!/\.\.\.aceptosDelPedido\(aceptados\.current\)/.test(src)) F(`4 · ${nombre}: «Analizarlo igual» no manda aceptoCambio`);
      if (!/d\.estado === "cambio" && d\.ahora\?\.veredicto\) \{ avisoVisto\.current = "cambio";/.test(src)) F(`4 · ${nombre}: el aviso de cambio no queda anotado como visto (el siguiente pedido no lo acepta)`);
      if (!/devuelto: d\.devuelto \?\? null/.test(src)) F(`4 · ${nombre}: no le pasa al pop-up si el cobro se devolvió`);
    }
    // Lo que viaja (11-dic-2026): el cambio aceptado es `aceptoCambio: true`; el precio aceptado no lo es (ni al revés).
    if (JSON.stringify(ie.aceptosDelPedido(new Set(["cambio"]))) !== '{"aceptoCambio":true}' || JSON.stringify(ie.aceptosDelPedido(new Set(["precio-bajo"]))) !== '{"aceptoPrecioBajo":true}' || JSON.stringify(ie.aceptosDelPedido(new Set())) !== "{}") F("4 · aceptosDelPedido no manda aceptoCambio solo cuando se aceptó el cambio");
    const FR = String.raw`, frase: typeof d\.ahora\.frase === "string" \? d\.ahora\.frase : undefined`;
    if (!new RegExp(String.raw`informeCambio\(paso0, \{ veredicto: d\.ahora\.veredicto, score: d\.ahora\.score \?\? null${FR} \}, true\)`).test(codigo("src/app/payments/return/page.tsx")) || !new RegExp(String.raw`informeCambio\(paso0, \{ veredicto: d\.ahora\.veredicto, score: d\.ahora\.score \?\? null${FR} \}, recienPagado\)`).test(codigo("src/app/semanal/semanal-lista.tsx"))) F("4 · punto 7: la vuelta del pago no dice que el crédito comprado queda en la cuenta");
  }

  // ══ §5 · EL INFORME LO DICE ═════════════════════════════════════════════════
  {
    const marca: cm.MarcaCambio = { mostrado: { veredicto: "COMPRAR", score: 80, at: AHORA.toISOString(), fuente: "correo" }, hoy: { veredicto: "AJUSTA SUPUESTOS", score: 63 } };
    if (cm.lineaCambioPortada({ origenAviso: { cobroDevuelto: { ...marca, grantId: "g", at: "x" } } }) !== cm.COBRO_MOSTRADO_COPY.devuelto) F("5 · el informe del respaldo no dice «No te cobramos este análisis…»");
    if (cm.lineaCambioPortada({ origenAviso: { cambioAvisado: marca } }) !== "Este depto cambió desde que te lo mostramos: salía Comprar, ahora sale Ajustar.") F("5 · el informe avisado no dice qué cambió");
    if (cm.lineaCambioPortada({ origenAviso: { avisoId: "a" } }) !== null || cm.lineaCambioPortada(null) !== null) F("5 · un informe sin marca dice algo");
    if (!/lineaCambio=\{lineaCambioPortada\(inputData\)\}/.test(codigo("src/components/analysis/SubjectCardGrid.tsx")) || !/\{lineaCambio && <p className="doc-hero-tasa" data-portada="cambio-mostrado"/.test(codigo("src/components/analysis/portada/PortadaInforme.tsx"))) F("5 · la portada no dibuja la línea del cambio");
  }

  // ══ §6 · LA GUÍA: LO QUE VIO, NO LA SONDA DE HOY ═════════════════════════════
  // El caso de Fabrizio: la guía guardada (12 h) mostró Comprar; esa noche la fila se reevaluó a Ajusta supuestos y en vivo también.
  // Comparar contra la sonda de hoy diría «sin cambio» y cobraría; lo mostrado tiene que ser la tarjeta guardada.
  {
    const fila = { resultado: { disponible: true, combinacion: { piePct: 20, plazoAnios: 30 }, items: [{ avisoId: "av-1", veredicto: "COMPRAR", score: 82 }] }, calculada_at: AHORA.toISOString() };
    const falso = (row: unknown) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row }) }) }) }) }) as never;
    const m = await mostradoDeGuia(falso(fila), "an-1", "av-1", { piePct: 20, plazoAnios: 30 });
    if (!m || m.veredicto !== "COMPRAR" || m.at !== AHORA.toISOString()) F("6 · desde la guía, lo mostrado no es la tarjeta guardada con su fecha");
    if (m && cm.decidirAntesDeCobrar({ mostrado: m, hoy: H("AJUSTA SUPUESTOS"), aceptoCambio: false, ahora: AHORA }) !== "avisar") F("6 · la guía mostró Comprar, hoy da Ajusta supuestos y no avisa");
    if (await mostradoDeGuia(falso(fila), "an-1", "av-1", { piePct: 10, plazoAnios: 30 })) F("6 · la guía guardada con otra combinación cuenta como lo mostrado");
    if (await mostradoDeGuia(falso(fila), "an-1", "av-2", { piePct: 20, plazoAnios: 30 })) F("6 · un aviso que no está en la guía guardada cuenta como mostrado");
    if (await mostradoDeGuia(falso(null), "an-1", "av-1", { piePct: 20, plazoAnios: 30 })) F("6 · sin guía guardada inventa lo mostrado");
    const ruta = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
    if (!/const mostradoGuia = !desdeCorreo && desde === "guia" && origen\.analysisId\s*\?\s*await mostradoDeGuia\(admin, origen\.analysisId, aviso\.avisoId, combinacion, \{ regla: reglaPersona \}\)/.test(ruta)) F("6 · la ruta no lee la guía guardada cuando se analiza desde la guía");
  }

  // ══ §7 · RENTA CORTA: EL RESPALDO ════════════════════════════════════════════════
  // El «no da» ya frena el cobro antes cuando la medición fina no da Comprar. El respaldo: si igual el informe de renta corta sale con
  // otro veredicto que lo mostrado, sin «Analizar igual», el crédito vuelve.
  {
    const corre = async (o: { fino: string; informe: string; igual?: boolean }) => {
      const { piezas, c } = banco({ veredictoInforme: o.informe, cotejo: { mostrado: M("COMPRAR", 0.5), hoy: H(o.fino, 70), aceptoCambio: o.igual === true } });
      const r = await analizarStrDeSemanal({
        igual: o.igual, yaCreado: async () => null, chequear: async () => "publicado", alDespublicar: async () => {}, registrar: async () => {}, alternativas: async () => [],
        preparar: async () => ({ ok: true, m: { mostrado: { veredicto: "COMPRAR", score: 80 }, zona: null, fino: { veredicto: o.fino, score: 70, adr: null, ocupacion: null }, piezas } as never }),
      });
      return { r, c };
    };
    const a = await corre({ fino: "COMPRAR", informe: "AJUSTA SUPUESTOS" });
    if (a.r.estado !== "creado" || a.c.devPorCambio !== 1) F(`7 · un informe de renta corta con otro veredicto que lo mostrado, sin aviso, queda cobrado (${a.r.estado}, ${a.c.devPorCambio} devoluciones)`);
    const b = await corre({ fino: "AJUSTA SUPUESTOS", informe: "AJUSTA SUPUESTOS" });
    if (b.r.estado !== "no-da" || b.c.cobros !== 0) F("7 · la medición fina no da Comprar y se cobra igual (sin «no da»)");
    const g = await corre({ fino: "AJUSTA SUPUESTOS", informe: "AJUSTA SUPUESTOS", igual: true });
    if (g.c.cobros !== 1 || g.c.devPorCambio !== 0) F("7 · con «Analizar igual» no se cobra normal o se devuelve igual");
    const str = codigo("src/app/api/semanal/analizar-str/route.ts");
    if (!/cotejo: \{\s*mostrado: \{ veredicto: item\.veredicto!, score: item\.score \?\? null, at: sel\?\.enviadaAt \?\? new Date\(\)\.toISOString\(\)/.test(str) || !/hoy: \{ veredicto: fino\.veredicto, score: fino\.score \},\s*aceptoCambio: b\.igual === true,/.test(str)) F("7 · la ruta de renta corta no coteja lo mostrado contra la medición fina");
    if (!/async devolverPorCambio\(id: string, _d, marca: MarcaCambio\) \{\s*const grantId = await devolverCobroPorCambio\(admin,/.test(str) || !/return \{ id, veredicto: readVeredicto\(data\.results as never\) \?\? null \};/.test(str)) F("7 · la ruta de renta corta no devuelve el cobro o no dice el veredicto del informe");
    if (!/lineaCambio=\{lineaCambioPortada\(inputData\)\}/.test(codigo("src/app/analisis/renta-corta/[id]/results-client.tsx"))) F("7 · el informe de renta corta no dice la línea del cambio");
  }

  // ══ §8 · LO DE HOY PARA TODOS: LA FILA Y LA TARJETA ═════════════════════════════════════
  // Decisión de Fabrizio (23-nov-2026): si el recálculo en vivo da otro veredicto que lo guardado, la fila se actualiza en ese momento
  // con la MISMA función de la noche (el mapa y los correos dejan de mostrar el número viejo a todos), y al volver al mapa la tarjeta
  // de ese depto muestra el veredicto de hoy.
  {
    const ruta = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
    if (!/if \(cambioDeVeredicto\(mostrado, hoy\.veredicto\)\) \{\s*waitUntil\(reevaluarYGuardarFila\(admin, avisoDeCandidato\(aviso\), cfg, sugLeidas \? \{ sug: sugLeidas \} : \{\}\)/.test(ruta)) F("8 · al detectar el cambio, la fila guardada no se actualiza");
    const fila = codigo("src/lib/avisos/fila-evaluada.ts");
    if (!/await evaluarAviso\(sb, a, cfg, \{ segmentar: false,/.test(fila) || !/evaluarEstandar25\(candidato, cfg\)/.test(fila) || !/evaluarNegociar\(candidato, evaluada, cfg\)/.test(fila) || !/\.from\("avisos_evaluados"\)\.upsert\(fila, \{ onConflict: "aviso_id" \}\)/.test(fila)) F("8 · la fila que se guarda no es la completa de la noche (evaluación, 25 años y descuento)");
    const cron = codigo("src/app/api/cron/evaluar-avisos/route.ts");
    if (!/const \{ fila, msNegociar: ms \} = await filaEvaluadaCompleta\(sb, a, cfg\);/.test(cron) || /evaluarAviso\(sb, a, cfg/.test(cron)) F("8 · el cron y la actualización no usan la misma función (la noche arma su fila por otro lado)");
    const exp = codigo("src/app/explorar/explorar-cliente.tsx");
    if (!/setHoyAqui\(\(m\) => \(\{ \.\.\.m, \[it\.avisoId\]: ahora \}\)\)/.test(exp) || !/\.map\(\(p\) => \(hoyAqui\[p\.avisoId\] \? \{ \.\.\.p, \.\.\.hoyAqui\[p\.avisoId\]/.test(exp)) F("8 · al volver al mapa, la tarjeta sigue con el veredicto viejo");
  }

  // ══ §9 · RÁPIDO Y SIN DOBLE TOQUE ════════════════════════════════════════════════════
  {
    const ruta = codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts");
    const iTemp = ruta.indexOf("const sugTemprana = negociadoUF == null"), iOrq = ruta.indexOf("const r = await analizarAvisoDeGuia({");
    if (iTemp < 0 || iOrq < 0 || iTemp > iOrq || !/const ufTemprana = getUFValue\(\)\.catch\(\(\) => null\);/.test(ruta)) F("9 · los comparables y la UF no arrancan en paralelo con la lectura de la ficha");
    if (!/const sugLeidas = precioNegociado \? null : await sugTemprana;/.test(ruta) || !/\{ uf: ufValue, tasa: cfg\.tasa \}, sugLeidas \?\? undefined\);/.test(ruta)) F("9 · el informe vuelve a leer los comparables en vez de usar los adelantados");
    const comp = codigo("src/components/guia/InformeEnCamino.tsx");
    // ⚠ ACTA (11-dic-2026, avisos mal publicados) · la vuelta del pago suma un tercer «Analizarlo igual» (el del precio muy bajo): TODO botón con `onClick={igual}` va deshabilitado y ocupado mientras envía, y están al menos los tres (el pop-up y los dos de la vuelta).
    if ((comp.match(/onClick=\{igual\} disabled=\{enviando\} \{\.\.\.botonOcupado\(enviando\)\}/g) ?? []).length !== (comp.match(/onClick=\{igual\}/g) ?? []).length || (comp.match(/onClick=\{igual\}/g) ?? []).length < 3 || (comp.match(/const igual = \(\) => \{ if \(enviando \|\| !alAnalizarIgual\) return; setEnviando\(true\); alAnalizarIgual\(\); \};/g) ?? []).length !== 2) F("9 · «Analizarlo igual» se puede tocar dos veces (o no queda ocupado)");
    if (!/@media \(max-width: 767px\) \{ button\.wz-disco \{ width: 44px; height: 44px; \} \}/.test(leer("src/components/formulario-v4/wizard-v4.css"))) F("9 · la X de los pop-ups no llega a 44 px en celular");
  }

  // ══ §11 · EL AVISO DE CAMBIO, CONTADO EN POSTHOG ════════════════════════════════════════════
  // Decisión de Fabrizio (24-nov-2026): cada aviso de cambio visto, con el origen y lo que eligió la persona (volver o analizarlo igual).
  {
    const casos: Array<[ie.DesdeInforme, boolean, string]> = [["explorar", false, "mapa"], ["semanal", false, "semanal"], ["semanal", true, "inmediato"], ["guia", false, "guia"], ["pago", false, "vuelta_pago"], ["dashboard", false, "dashboard"], ["seleccion", false, "seleccion"]];
    for (const [d, inm, esperado] of casos) if (ie.origenAvisoCambio(d, inm) !== esperado) F(`11 · el origen de ${d}${inm ? " (inmediato)" : ""} sale ${ie.origenAvisoCambio(d, inm)}, no ${esperado}`);
    const gen = ie.informeGenerando("Las Condes · 3D", { veredicto: "COMPRAR", score: 82 }, 1000);
    const cambio = ie.informeCambio(gen, { veredicto: "BUSCAR OTRA", score: 39 });
    const visto = ie.propsAvisoCambio(cambio, "mapa");
    if (!visto || visto.origen !== "mapa" || visto.mostrado !== "COMPRAR" || visto.mostrado_score !== 82 || visto.ahora !== "BUSCAR OTRA" || visto.ahora_score !== 39 || visto.pagado !== false || "eleccion" in visto) F(`11 · el evento del aviso visto no lleva origen, lo mostrado y lo de hoy: ${JSON.stringify(visto)}`);
    const eleg = ie.propsAvisoCambio(cambio, "inmediato", "analizar_igual");
    if (eleg?.eleccion !== "analizar_igual" || eleg?.origen !== "inmediato") F(`11 · la elección no lleva lo que eligió la persona: ${JSON.stringify(eleg)}`);
    if (ie.propsAvisoCambio(gen, "mapa") !== null) F("11 · se cuenta un aviso de cambio sin aviso de cambio (generando)");
    if (ie.EVENTO_AVISO_CAMBIO_VISTO !== "aviso_cambio_visto" || ie.EVENTO_AVISO_CAMBIO_ELECCION !== "aviso_cambio_eleccion") F("11 · los nombres de los eventos cambiaron");
    // El cableado: el hook manda el visto en un efecto y la elección en los dos envoltorios; Volver/✕/Escape cuentan como volver.
    const comp = codigo("src/components/guia/InformeEnCamino.tsx");
    if (!/useEffect\(\(\) => \{\s*const props = propsAvisoCambio\(paso, origen\);\s*if \(props\) \{ try \{ posthog\?\.capture\(EVENTO_AVISO_CAMBIO_VISTO, props\); \}/.test(comp)) F("11 · el aviso visto no se manda a PostHog");
    if (!/const props = propsAvisoCambio\(paso, origen, eleccion\);\s*if \(props\) \{ try \{ posthog\?\.capture\(EVENTO_AVISO_CAMBIO_ELECCION, props\); \}/.test(comp)) F("11 · la elección no se manda a PostHog");
    const pop = comp.slice(comp.indexOf("export function InformeEnCamino("), comp.indexOf("export function PopupInforme("));
    if (!/const elegir = useAvisoCambioMedido\(paso, origenAvisoCambio\(desdeDeRuta\(window\.location\.pathname\), inmediato\)\);/.test(pop)
      || !/const alCerrar = useCallback\(\(\) => \{ elegir\("volver"\); alCerrarFuera\(\); \}, \[elegir, alCerrarFuera\]\);/.test(pop)
      || !/const alAnalizarIgual = alAnalizarIgualFuera \? \(\) => \{ elegir\("analizar_igual"\); alAnalizarIgualFuera\(\); \} : null;/.test(pop)
      || !/<PopupInforme [^\n]*alCerrar=\{alCerrar\} alReintentar=\{alReintentar\} alAnalizarIgual=\{alAnalizarIgual\}/.test(pop)
      || !/if \(puedeCerrar\) alCerrar\(\);/.test(pop)) F("11 · el pop-up no cuenta lo que eligió la persona (volver, la ✕, Escape o analizarlo igual)");
    const vuelta = comp.slice(comp.indexOf("export function InformeEnLaVuelta("), comp.indexOf("export function VueltaInforme("));
    if (!/const elegir = useAvisoCambioMedido\(paso, origenAvisoCambio\("pago"\)\);/.test(vuelta) || !/alAnalizarIgual=\{alAnalizarIgual \? \(\) => \{ elegir\("analizar_igual"\); alAnalizarIgual\(\); \} : null\} alElegirOtro=\{\(\) => elegir\("volver"\)\}/.test(vuelta)
      || !/data-informe="cambio-otro"/.test(comp) || !/onClick=\{alElegirOtro\} data-informe="cambio-otro"/.test(comp)) F("11 · la vuelta del pago no cuenta lo que eligió la persona");
    if (!/inmediato=\{inmediato\} saldo=/.test(codigo("src/components/guia/AvisoAntesDeAnalizar.tsx")) || !/<AvisoAntesDeAnalizar\s+modalidad=\{modalidad\}\s+inmediato=\{inmediato\}/.test(codigo("src/app/semanal/semanal-lista.tsx"))) F("11 · el aviso inmediato se cuenta como semanal (no llega `inmediato`)");
  }

  if (fallas.length === 0) console.log("  ✓ COBRO-MOSTRADO: todo en orden");
  for (const f of fallas) console.log(`  ✗ ${f}`);
  if (fallas.length) console.log(`  ${fallas.length} falla(s) dura(s)`);
  return { hard: fallas.length };
}

if (require.main === module) {
  runCobroMostradoTier().then((r) => process.exit(r.hard ? 1 : 0));
}

// ============================================================================
// ACTA DE VERIFICACIÓN EN ROJO (23-nov-2026) — cada mutación, revertida después, puso el tier en rojo:
//   M1 el aviso antes de cobrar apagado (analizar-una-vez.ts) ............. §2 «igual cobra o crea (1 cobros, 1 creados)»
//   M2 el respaldo apagado ................................................. §2 «queda cobrado (0 devoluciones)»
//   M3 aceptoCambio ignorado (cobro-mostrado.ts) ............................ §1 «con «Analizarlo igual», sigue avisando»
//   M4 el puntaje solo cuenta como cambio ................................... §1 «solo otro puntaje… frena el cobro»
//   M5 ventana de 30 días ................................................... §1 «no es de 14 días»
//   M6 la ruta no responde 412 «cambio» ..................................... §3
//   M7 lo mostrado leído del pedido con `(b as …).mostrado` .................. §3 — la primera versión del guard, solo negativa
//      (`/b\.mostrado/`), quedó VERDE con esta grafía: se agregó la afirmación positiva de la asignación exacta.
//   M8 Explorar sin el manejo del 412 (el aviso que no aparece) .............. §4
//   M9 el pop-up sin la rama «cambio» ........................................ §4 «no dice el aviso…»
//   M10 punto 7: la vuelta del pago sin `pagado` ............................. §4 «punto 7…»
//   M11 la portada sin la línea ............................................... §5
//   M12 `crear` sin el veredicto del informe .................................. §3
//   12/12 en rojo (runner local: scripts/of-mutar-cobro-mostrado.mjs, untracked; restaura cada archivo desde su copia).
//   M13 (23-nov-2026) el aviso vuelto a la forma «frase» («ahora sale Ajustar») ... §1 «no nombra AJUSTA SUPUESTOS con su nombre de siempre».
//   M14 (23-nov) desde la guía, la sonda en vez de la guía guardada ............ §3 / §6
//   M15 la guía guardada con otra combinación cuenta como mostrada ................ §6
//   M16 renta corta sin respaldo (aceptoCambio siempre true) ....................... §7
//   M17 (23-nov, Fabrizio: «el veredicto es Ajustar … el chip de Ajustar») el aviso sin el chip ........ §4 «no dibuja el veredicto con el chip»
//   (M13 queda superado: la forma «nombre» se retiró y los textos usan la etiqueta de la casa.)
//   M18 sin actualizar la fila al detectar el cambio ................ §8
//   M19 la tarjeta del mapa sin lo de hoy ........................... §8
//   M20 la respuesta de cambio vuelve a ser 412 ..................... §3
//   M21 comparables en serie (sin adelantar) ........................ §9
//   M22 «Analizarlo igual» sin freno al doble toque ................. §9
//   M23 la X vuelve a 32 px en celular .............................. §9
//   M24 el cron vuelve a armar su fila por su cuenta ................ §8 (una primera versión de la mutación quedó verde por débil: se rehízo)
// ============================================================================
