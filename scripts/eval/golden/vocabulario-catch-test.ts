// ─────────────────────────────────────────────────────────────────────────────
// TIER VOCABULARIO · LOS TEXTOS DEL PASO 6 (paso 6 del recorrido, primera parte, 15-dic-2026, decisión de Fabrizio). Corre dentro del
// QUICK. Puro y estático: no escribe en la base, no lee el mapa (ni gasta su cupo) ni llama al modelo. Cada grupo se verificó en rojo
// mutando la línea que vigila (el reporte de la rama dice cuál).
//  1 · «PIDE»: lo que cuesta o exige un depto no se dice con «pide» en las superficies que tocó el paso. Se quedan, por decisión de
//      Fabrizio, «¿Cuánto piden por él?» del asistente (13-dic) y lo que pide quien vende en la contraoferta de Invierte. «Precio pedido»
//      pasa a «Precio publicado».
//  2 · LAS MÉTRICAS: «Cap rate» y «Retorno bruto» pasan a «Rinde al año (bruto)» (una constante, `vocabulario.ts`); «Flujo mensual» pasa
//      a «Te sobran al mes» o «Pones al mes» según el signo; el cash on cash de /faq, a «lo que rinde la plata que pones».
//  3 · LOS MONTOS EN PESOS A MILES, con los helpers de cada superficie.
//  4 · LOS MONTOS SIN ROJO: en tinta. El rojo de un error de formulario se queda.
//  5 · SIN LENGUAJE INTERNO: ni «Lo que ve Franco» ni «lo que Franco notó».
//  6 · «CODEUDOR» pasa a «complementas renta» en todo texto de la app.
//  7 · EL TOPE EN CERO: ninguna tarjeta ni frase del chat dice «UF 0» (la tarjeta del tope, no_alcanza y la comparación de zonas).
//  8 · /deptos CON SESIÓN: la tarjeta del botón negro en vez de la banda de registro (la estructura la fija PUERTA-B §8).
// ─────────────────────────────────────────────────────────────────────────────
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { RINDE_BRUTO } from "../../../src/lib/vocabulario";
import { GUIA } from "../../../src/lib/guia/copy";
import { aMilesMes, alMesTexto, flujoTexto } from "../../../src/lib/explorar/explorar";
import { clpCifra } from "../../../src/lib/invierte-v2/cifras";
import { ETIQUETAS, fmtCLP, RESULTADO_COPY } from "../../../src/lib/invierte-v2/opciones";
import { lineaCambio } from "../../../src/lib/invierte-v2/cambios";
import { PLANTILLAS } from "../../../src/lib/franco-conversa/base/plantillas";
import { CARTEL_COPY } from "../../../src/lib/franco-conversa/base/comandos";
import { ZONAS_COPY } from "../../../src/lib/franco-conversa/base/comparar-zonas";
import { DEPTOS_COPY } from "../../../src/lib/deptos/respuesta";
import { ALTERNATIVAS_COPY } from "../../../src/lib/invierte-v2/alternativas";

(require as unknown as { extensions: Record<string, (m: { exports: unknown }) => void> }).extensions[".css"] = (m) => { m.exports = {}; };
(globalThis as { React?: unknown }).React = React;

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/\{\/\*[^]*?\*\/\}/g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
const sinComentariosCss = (s: string) => s.replace(/\/\*[^]*?\*\//g, "");
/** Los literales de texto de un archivo (comillas dobles, simples y plantillas), sin comentarios. */
const literales = (s: string) => Array.from(sinComentarios(s).matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)).map((m) => m[1] ?? m[2] ?? m[3] ?? "");
/** El texto de una plantilla del chat con sus datos (la primera variante). */
const plantilla = (k: keyof typeof PLANTILLAS, d: Record<string, unknown>) => (PLANTILLAS[k] as unknown as { variantes: ReadonlyArray<(d: Record<string, unknown>) => string> }).variantes[0](d);

/** Las superficies que tocó el paso 6 (las de los puntos 1 y 2). Lo que queda fuera por decisión de Fabrizio: el informe por dentro, la
 *  landing, los correos, el asistente («¿Cuánto piden por él?») y la contraoferta de Invierte. */
const TOCADAS = [
  "src/lib/franco-conversa/base/decidir.ts", "src/lib/franco-conversa/base/plantillas.ts", "src/lib/invierte-v2/cambios.ts",
  "src/lib/invierte-v2/detalles-modo.ts", "src/lib/invierte-v2/opciones.ts", "src/components/comunas/VeredictoCuota.tsx",
  "src/app/metodologia/page.tsx", "src/lib/metodologia.ts", "src/components/formulario-v4/screensActo2.tsx", "src/lib/plausibilidad.ts",
  "src/lib/guia/aviso-analizar.ts", "src/components/formulario-v4/screenResumen.tsx", "src/components/guia/AvisoAntesDeAnalizar.tsx",
  "src/lib/explorar/portal.ts", "src/lib/guia/copy.ts", "src/components/deptos/PrimeraSeleccion.tsx", "src/app/semanal/semanal-lista.tsx",
  "src/components/guia/GuiaBusqueda.tsx", "src/lib/explorar/explorar.ts", "src/lib/explorar/guardados.ts", "src/lib/lo-que-sigue/copy.ts",
  "src/lib/asesoria/recorrido.ts", "src/lib/faq-data.ts", "src/lib/invierte-v2/cifras.ts", "src/lib/invierte-v2/alternativas.ts",
  "src/lib/invierte-v2/depto-flujo.ts", "src/app/explorar/tarjeta-pin.tsx", "src/app/explorar/asesoria/tres.tsx", "src/lib/explorar/abierto.ts",
  "src/lib/explorar/comparar-mapa.ts", "src/lib/invierte-v2/lectura-franco.ts", "src/components/invierte-v2/LoQueVeFrancoDepto.tsx",
];

export async function runVocabulario(F: (m: string) => void): Promise<void> {
  const existe = (f: string) => { try { readFileSync(f); return true; } catch { return false; } };
  for (const f of TOCADAS) if (!existe(f)) F(`0 · la lista de superficies nombra un archivo que no existe: ${f}`);
  const lits = new Map(TOCADAS.filter(existe).map((f) => [f, literales(leer(f))] as const));
  // Piso de cobertura: el lector de literales tiene que ver textos (si devuelve vacío, el grupo pasaría por no medir).
  if ((lits.get("src/lib/franco-conversa/base/plantillas.ts")?.length ?? 0) < 50) F("0 · el lector de literales no ve los textos de las plantillas (el tier no mide)");

  // ── 1 · «PIDE» ──
  // Lo que no es el precio ni lo que exige un depto: pedir otro código, la cuenta que no se pide para mirar el mapa, lo que pide quien vende
  // en Invierte (se queda, decisión de Fabrizio) y el prompt del modelo (no se dibuja). «Exige» es la propuesta aprobada para /metodologia.
  const PIDE_OK = [/\bpide (otro|tu código|la visita)\b/i, /Quien vende pide/, /conversar conmigo no la piden\.$/, /^Piden\b/, /^Eres Franco, /, /la inmobiliaria pide registrarte/];
  for (const [f, ls] of lits) {
    const malo = ls.find((t) => /\bpiden?\b/i.test(t.replace(/\$\{[^}]*\}/g, "")) && !PIDE_OK.some((r) => r.test(t)));
    if (malo) F(`1 · «pide» para lo que cuesta un depto en ${f}: «${malo.slice(0, 120)}»`);
  }
  if (!/en un usado el pie se paga al contado/.test(plantilla("sin_pie_nuevos", { donde: "en Ñuñoa", n: 5 }))) F("1 · sin pie, la frase no dice «en un usado el pie se paga al contado»");
  if (ETIQUETAS.menos_al_mes !== "Con el que pones menos al mes") F(`1 · la etiqueta del que pone menos al mes dice «${ETIQUETAS.menos_al_mes}»`);
  const acto2 = sinComentarios(leer("src/components/formulario-v4/screensActo2.tsx"));
  if (!/"Precio publicado"/.test(acto2) || /Precio pedido/.test(acto2)) F("1 · el wizard no dice «Precio publicado» (o sigue «Precio pedido»)");
  // Lo que se queda, por decisión de Fabrizio (13-dic-2026): la pregunta del asistente.
  if (!/¿Cuánto piden por él\?/.test(leer("src/components/formulario-v4/wizardV4Nodes.ts"))) F("1 · «¿Cuánto piden por él?» salió del asistente (se queda, decisión de Fabrizio del 13-dic-2026)");

  // ── 2 · LAS MÉTRICAS ──
  if (RINDE_BRUTO !== "Rinde al año (bruto)") F(`2 · la constante dice «${RINDE_BRUTO}»`);
  for (const [f, ls] of lits) {
    const malo = ls.find((t) => /cap rate|retorno bruto|cash[- ]on[- ]cash|flujo mensual/i.test(t) && !/^Eres Franco, /.test(t));
    if (malo) F(`2 · una métrica vieja en ${f}: «${malo.slice(0, 120)}»`);
  }
  if (ALTERNATIVAS_COPY.capRate !== RINDE_BRUTO) F("2 · la etiqueta de la foto de las alternativas de Invierte no es «Rinde al año (bruto)»");
  if (GUIA.alMes(-1) !== "Pones al mes" || GUIA.alMes(1) !== "Te sobran al mes" || GUIA.alMes(0) !== "Te sobran al mes") F("2 · la guía no dice «Te sobran al mes» / «Pones al mes» según el signo");
  if (alMesTexto(-45120) !== "Pones $45.000 al mes" || alMesTexto(88363) !== "Te sobran $88.000 al mes") F(`2 · el mapa no dice «Pones / Te sobran $X al mes» (${alMesTexto(-45120)} · ${alMesTexto(88363)})`);
  if (!/lo que rinde la plata que pones/.test(leer("src/lib/faq-data.ts"))) F("2 · /faq no explica el cash on cash como «lo que rinde la plata que pones»");

  // ── 3 · A MILES ──
  const miles: Array<[string, string, string]> = [
    ["la guía", GUIA.montoAlMes(-45120), "$45.000"], ["el mapa (flujoTexto)", flujoTexto(-45120), "−$45.000"],
    ["el mapa (aMilesMes)", String(aMilesMes(142264)), "142000"], ["Invierte (clpCifra)", clpCifra(33931), "$34.000"],
    ["Invierte (fmtCLP)", fmtCLP(72058), "$72.000"], ["Invierte (cambios)", lineaCambio({ tipo: "ubicacion", antes: {}, despues: { flujoCLP: 179431 } }, "2026-12-15") ?? "", "Con la ubicación confirmada, el cálculo cambió: ahora te sobran $179.000 al mes."],
  ];
  for (const [d, tiene, debe] of miles) if (tiene !== debe) F(`3 · ${d} no va a miles: «${tiene}» (debía «${debe}»)`);
  const arch = sinComentarios(leer("src/app/dashboard/archive.tsx"));
  if ((arch.match(/fmtCLPSigned\(Math\.round\(flujo \/ 1000\) \* 1000 \|\| 0\)/g) ?? []).length !== 2 || /fmtCLPSigned\(flujo\)/.test(arch)) F("3 · el dashboard no dice el flujo a miles en sus dos lugares");

  // ── 4 · SIN ROJO EN LOS MONTOS ──
  const reglaDe = (css: string, sel: string) => Array.from(sinComentariosCss(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)).filter((m) => m[1].trim() === sel).map((m) => m[2]);
  const ROJO = /signal-red|#C8323C|--as-rojo/i;
  const ex = leer("src/app/explorar/explorar.css");
  for (const sel of [".ex-neg", ".ex-cifra > b.ex-neg"]) {
    const r = reglaDe(ex, sel);
    if (!r.length || r.some((x) => ROJO.test(x)) || !r.some((x) => /color:\s*var\(--franco-text\)/.test(x))) F(`4 · ${sel} no va en tinta en el mapa`);
  }
  const cm = reglaDe(leer("src/components/comunas/comunas.css"), ".cm-cifra.cm-negativo");
  if (!cm.length || cm.some((x) => ROJO.test(x))) F("4 · el monto negativo de /comunas sigue en rojo");
  if (/flujo < 0 \? "var\(--signal-red\)"/.test(arch)) F("4 · el dashboard pinta el flujo negativo en rojo");
  if (/text-\[#C8323C\][^"]*">\s*\n?\s*\{[^}]*formatCLP|font-medium text-\[#C8323C\]">/.test(sinComentarios(leer("src/app/perfil/page.tsx")))) F("4 · el monto de un pago en /perfil sigue en rojo");
  const as = leer("src/app/explorar/asesoria/asesoria.css");
  if (!reglaDe(as, '.as-tc-l3 b[data-neg="1"]').length || reglaDe(as, '.as-tc-l3 b[data-neg="1"]').some((x) => ROJO.test(x))) F("4 · la tarjeta de los 3 pinta «Pones» en rojo (o perdió su regla)");
  // Piso: el rojo de un error de formulario se queda.
  if (!reglaDe(as, ".as-firma-error").some((x) => ROJO.test(x))) F("4 · el error de formulario de la firma perdió su rojo (se queda)");

  // ── 5 · SIN LENGUAJE INTERNO ──
  for (const [f, ls] of lits) {
    const malo = ls.find((t) => /lo que ve franco|franco not[óo]/i.test(t) && !/^Eres Franco, /.test(t));
    if (malo) F(`5 · lenguaje interno en ${f}: «${malo.slice(0, 120)}»`);
  }

  // ── 6 · «CODEUDOR» ──
  if (/codeudor/i.test(RESULTADO_COPY.caso2.notaCredito) || !/complementas renta/.test(RESULTADO_COPY.caso2.notaCredito)) F(`6 · la nota del crédito de Invierte dice «${RESULTADO_COPY.caso2.notaCredito}»`);
  for (const f of ["src/lib/invierte-v2/opciones.ts", "src/lib/asesoria/mi-perfil.ts", "src/lib/asesoria/mi-perfil-pagina.ts", "src/lib/franco-conversa/base/plantillas.ts"]) {
    const malo = literales(leer(f)).find((t) => /codeudor/i.test(t));
    if (malo) F(`6 · «codeudor» en ${f}: «${malo.slice(0, 120)}»`);
  }

  // ── 7 · EL TOPE EN CERO ──
  const cero: Array<[string, string]> = [
    ["tarjeta_estimado", plantilla("tarjeta_estimado", { uf: 0, credito: 0 })], ["tarjeta_afinado", plantilla("tarjeta_afinado", { uf: 0, credito: 0 })],
    ["tarjeta_guion", plantilla("tarjeta_guion", { uf: 0, credito: 0 })],
    ["no_alcanza", plantilla("no_alcanza", { etiqueta: "en Providencia", convienen: 12, tope: 0 })],
    ["no_alcanza_alternativa", plantilla("no_alcanza_alternativa", { etiqueta: "en Providencia", convienen: 12, tope: 0, vecina: "cerca de Ñuble", distancia: "a 2 km", n: 3 })],
    ["la comparación de zonas", ZONAS_COPY.pie(0)],
  ];
  if (CARTEL_COPY.sinCreditoChat !== "Con tu perfil de hoy no te alcanza para un crédito.") F(`7 · la frase del tope en cero dice «${CARTEL_COPY.sinCreditoChat}»`);
  for (const [d, t] of cero) if (/UF 0\b/.test(t) || !/no te alcanza para un crédito/.test(t)) F(`7 · con el tope en cero, ${d} dice «${t}»`);
  // Piso: con tope, la cifra sigue.
  if (!/UF 3\.760/.test(plantilla("tarjeta_guion", { uf: 3760 })) || !/UF 3\.760/.test(plantilla("no_alcanza", { etiqueta: "en Providencia", convienen: 12, tope: 3760 })) || ZONAS_COPY.pie(3760) !== "Con tu perfil: llegas hasta UF 3.760.") F("7 · con tope, la tarjeta o la frase perdieron la cifra");
  const { TarjetaTope } = await import("../../../src/app/explorar/asesoria/conversacion");
  const h0 = renderToStaticMarkup(createElement(TarjetaTope, { m: { tipo: "tarjeta", tope: "estimado", uf: 0, texto: plantilla("tarjeta_estimado", { uf: 0 }), supuestos: "" } }));
  if (/UF\s*0\b/.test(h0.replace(/<[^>]+>/g, " ")) || !/data-asesoria="tope-sin-credito"/.test(h0)) F(`7 · la tarjeta del tope en cero dibuja «UF 0» o no dice que no alcanza: ${h0.slice(0, 200)}`);
  const h1 = renderToStaticMarkup(createElement(TarjetaTope, { m: { tipo: "tarjeta", tope: "estimado", uf: 3760, texto: plantilla("tarjeta_estimado", { uf: 3760 }), supuestos: "" } }));
  if (!/UF\s3\.760|UF&nbsp;3\.760|UF 3\.760/.test(h1) || /tope-sin-credito/.test(h1)) F("7 · con tope, la tarjeta perdió la cifra grande");

  // ── 8 · /deptos CON SESIÓN ──
  if (DEPTOS_COPY.conSesion.titulo !== "Te avisamos cuando haya nuevos" || DEPTOS_COPY.conSesion.boton !== "Ver mis deptos") F("8 · la tarjeta de /deptos con sesión no dice el texto propuesto");
  const dp = sinComentariosCss(leer("src/app/deptos/deptos.css"));
  if (!/\.dp-con-sesion\s*\{[^}]*margin-top/.test(dp) || !/\.dp-con-sesion \.dp-boton\s*\{[^}]*width:\s*100%/.test(dp)) F("8 · la tarjeta de /deptos con sesión no tiene su regla");
}

export async function runVocabularioTier(): Promise<{ hard: number }> {
  console.log("\n─── TIER VOCABULARIO (paso 6 del recorrido, los textos: sin «pide», «Rinde al año (bruto)», «Te sobran / Pones al mes», a miles, sin rojo, sin lenguaje interno, sin «codeudor», sin «UF 0», /deptos con sesión · 0 tokens) ───");
  const fallas: string[] = [];
  try {
    await runVocabulario((m) => fallas.push(m));
  } catch (e) {
    fallas.push(`el tier se cayó: ${(e as Error).message} ${((e as Error).stack ?? "").split("\n").slice(1, 3).join(" ")}`);
  }
  for (const f of fallas) console.log(`  ✗ ${f}`);
  console.log(fallas.length ? `  ${fallas.length} falla(s) dura(s)` : "  ✓ VOCABULARIO en orden");
  return { hard: fallas.length };
}

if (process.argv[1]?.endsWith("vocabulario-catch-test.ts")) {
  void runVocabularioTier().then((r) => process.exit(r.hard ? 1 : 0));
}
