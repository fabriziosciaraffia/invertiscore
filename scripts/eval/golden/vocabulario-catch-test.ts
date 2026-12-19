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
//  9 · LOS AJUSTES DEL 16-dic-2026 (Fabrizio, sobre la primera parte): (a) el pop-up «¿Ver este depto?» y la hoja de registro nombran
//      «fotos» una sola vez («… y lo que revisamos en su publicación»); (b) «Rinde» y «Rinde al año» del mapa y de Comparar pasan a
//      «Rinde al año (bruto)», la constante única, y la tarjeta lleva la cifra sola; (c) «Mayor flujo» en Ordenar pasa a «Menos pones
//      al mes»; (d) el monto de cada fila de la lista, del enlace compartido y de Guardados va con su rótulo («Te sobran al mes
//      +$87.000» / «Pones al mes $45.000»), en su propia línea y sin el «·» que quedaba colgando.
// 10 · EL BOTÓN PRINCIPAL ES NEGRO (segunda parte, decisión de Fabrizio del 16-dic-2026): el asistente, la plausibilidad, Invierte, la
//      bienvenida del inicio, la selección semanal, /about, /aprende, el error global, el cierre del compartir, el llamado del enlace
//      compartido del mapa y «Ver este depto». El rojo queda SOLO en las cuatro ofertas de compra: «Aprovechar · 3 por $14.990», el
//      ticket del pack, el regalo de /deptos y la oferta de la casa. El informe, su portada, la landing y los correos no se tocan.
// 11 · LA LETRA: --font-body vale lo mismo que --font-ui (Inter), el pie diferido usa la reserva de Inter y los títulos de la app dejan
//      la serifa (la única que queda es la marca).
// 12 · LOS AJUSTES DEL 17-dic-2026: el rótulo de las cifras del mapa en dos líneas si no cabe, y «Ver este depto» del mapa a 44 px.
// 13 · «Ver este depto» donde se gasta un crédito y «Ver el depto» donde ya está pagado (acta 17-dic-2026, al pasar la regla a CLAUDE.md).
// 14 · El área de toque de 44 px en Filtros, Entrar, Compartir, Guardar y los botones del aviso de cookies, sin cambiar cómo se ven.
// 15 · LA LISTA DEL MAPA (acta 18-dic-2026, la prueba de Fabrizio en su iPhone): arriba, una sola línea con el total («7.223 deptos»),
//      sin el desglose de los chips; sin «Avísame de nuevos» (la función y su diálogo se quedan: solo sale la entrada de la lista); y
//      cada fila sin Compartir ni el corazón, que siguen en la tarjeta del depto. La lista es la misma en el teléfono y en el PC.
// 16 · SIN CORAZÓN (acta 18-dic-2026, decisión de Fabrizio: nadie lo usa, cero guardados de personas reales): la tarjeta del depto queda
//      con Compartir solo; «Guardados» deja de montarse en el inicio y el mapa deja de leer los guardados al entrar. Se quedan el motivo
//      de registro «guardar» (un enlace de vuelta viejo no se rompe), la ruta /api/explorar/guardados y la tabla con sus datos.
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
import { AVISO_ANALIZAR } from "../../../src/lib/guia/aviso-analizar";
import { ABIERTO_COPY, REGISTRO_COPY } from "../../../src/lib/explorar/abierto";
import { BARRA_COPY, TARJETA_COPY, textoComoSeCalcula } from "../../../src/lib/explorar/mapa-todos";
import { COMPARAR_MAPA_COPY } from "../../../src/lib/explorar/comparar-mapa";
import { lineaGuardado, tablaComparacion, type DeptoGuardado } from "../../../src/lib/explorar/guardados";
import { ORDENES, desgloseBarra, type PinMapa } from "../../../src/lib/explorar/portal";
import { ListaPortal } from "../../../src/app/explorar/lista-portal";
import { TarjetaPin } from "../../../src/app/explorar/tarjeta-pin";
import { MOTIVOS_REGISTRO } from "../../../src/lib/explorar/abierto";
import { flujoConRotulo } from "../../../src/lib/explorar/explorar";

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
  const PIDE_OK = [/\bpide (otro|tu código|la visita)\b/i, /Quien vende pide/, /^Piden\b/, /^Eres Franco, /];
  for (const [f, ls] of lits) {
    const malo = ls.find((t) => /\bpiden?\b/i.test(t.replace(/\$\{[^}]*\}/g, "")) && !PIDE_OK.some((r) => r.test(t)));
    if (malo) F(`1 · «pide» para lo que cuesta un depto en ${f}: «${malo.slice(0, 120)}»`);
  }
  // Los textos del chat que dejaron «pide» (19-dic-2026, decisión de Fabrizio; «Si me pides uno» se queda: lo pide la persona).
  if (plantilla("tema_cuenta", {}) !== "Para ver un depto creas tu cuenta: es gratis y el primero va de regalo. Para mirar el mapa y conversar conmigo no necesitas cuenta.") F(`1 · tema_cuenta dice «${plantilla("tema_cuenta", {})}»`);
  if (!plantilla("consentimiento", {}).includes("la inmobiliaria necesita registrarte")) F("1 · el consentimiento no dice «la inmobiliaria necesita registrarte»");
  if (!/Si me pides uno/.test(leer("src/lib/franco-conversa/base/plantillas.ts"))) F("1 · «Si me pides uno» salió de proponer_4 (se queda)");
  if (plantilla("tres_sin_aporte", { clp: 0 }) !== "De los que te alcanzan, ninguno se paga solo. Si pones algo al mes, o miramos otra zona, aparecen."
    || plantilla("tres_sin_aporte", { clp: 100_000 }) !== "De los que te alcanzan, todos te exigen más de $100.000 al mes. Si pones algo más, o miramos otra zona, aparecen.") F("1 · tres_sin_aporte no dice los textos aprobados");
  if (!/en un usado el pie se paga al contado/.test(plantilla("sin_pie_nuevos", { donde: "en Ñuñoa", n: 5 }))) F("1 · sin pie, la frase no dice «en un usado el pie se paga al contado»");
  if (ETIQUETAS.menos_al_mes !== "Con el que pones menos al mes") F(`1 · la etiqueta del que pone menos al mes dice «${ETIQUETAS.menos_al_mes}»`);
  const acto2 = sinComentarios(leer("src/components/formulario-v4/screensActo2.tsx"));
  if (!/"Precio publicado"/.test(acto2) || /Precio pedido/.test(acto2)) F("1 · el wizard no dice «Precio publicado» (o sigue «Precio pedido»)");
  // Lo que se queda, por decisión de Fabrizio (13-dic-2026): la pregunta del asistente.
  if (!/¿Cuánto piden por él\?/.test(leer("src/components/formulario-v4/wizardV4Nodes.ts"))) F("1 · «¿Cuánto piden por él?» salió del asistente (se queda, decisión de Fabrizio del 13-dic-2026)");

  // ── 2 · LAS MÉTRICAS ──
  if (RINDE_BRUTO !== "Rinde al año (bruto)") F(`2 · la constante dice «${RINDE_BRUTO}»`);
  for (const [f, ls] of lits) {
    // ⚠ ACTA 18-dic-2026 (la prueba de Fabrizio en su iPhone, punto 4): la opción de Ordenar del mapa se llama «Flujo mensual»; la excepción es ese literal exacto en portal.ts
    // (y §9c exige que esté una sola vez, en ORDENES). El monto de las filas sigue «Te sobran / Pones al mes».
    const malo = ls.find((t) => /cap rate|retorno bruto|cash[- ]on[- ]cash|flujo mensual/i.test(t) && !/^Eres Franco, /.test(t) && !(f === "src/lib/explorar/portal.ts" && t === "Flujo mensual"));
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

  // ── 9 · LOS AJUSTES DEL 16-dic-2026 ──
  // (a) «fotos» una sola vez en cada promesa, y la parte en negrita es la publicación.
  const junto = (t: { antes: string; fuerte: string; despues: string }) => `${t.antes}${t.fuerte}${t.despues}`;
  for (const [d, t] of [["el pop-up de renta larga", AVISO_ANALIZAR.incluye], ["el de renta corta", AVISO_ANALIZAR.incluyeCorta], ["el de renta corta comprando", AVISO_ANALIZAR.incluyeCortaComprando], ["la hoja de registro", REGISTRO_COPY.cuerpoDepto]] as const) {
    if ((junto(t).match(/fotos/g) ?? []).length !== 1 || t.fuerte !== "lo que revisamos en su publicación") F(`9a · ${d} repite «fotos» o no dice «lo que revisamos en su publicación»: «${junto(t)}»`);
  }
  if (junto(AVISO_ANALIZAR.incluye) !== "Al abrirlo ves sus fotos, cuánto te queda al mes, cuánto rinde y lo que revisamos en su publicación.") F("9a · el pop-up no dice el texto de Fabrizio");
  // (b) Cada rótulo del rinde en el mapa y en Comparar es la constante; la tarjeta no repite «al año» en la cifra.
  const rotulosRinde: Array<[string, string]> = [
    ["la barra de Filtros", BARRA_COPY.cap], ["«¿Cómo se calcula?»", textoComoSeCalcula(3.9, false).capRate.nombre], ["la tarjeta del pin", TARJETA_COPY.capRate],
    ["la tarjeta sin cuenta", ABIERTO_COPY.capRate], ["Comparar del mapa", COMPARAR_MAPA_COPY.rinde], ["la comparación de zonas", ZONAS_COPY.filas.rinde],
    ["la tabla de Guardados", tablaComparacion([], 39000).find((x) => /^Rinde/.test(x.dato))?.dato ?? "(sin fila)"],
  ];
  for (const [d, t] of rotulosRinde) if (t !== RINDE_BRUTO) F(`9b · ${d} dice «${t}», no «${RINDE_BRUTO}»`);
  if (TARJETA_COPY.alAnio("5,8 %") !== "5,8 %") F(`9b · la cifra de la tarjeta repite el año: «${TARJETA_COPY.alAnio("5,8 %")}»`);
  const cmpChat = sinComentarios(leer("src/lib/franco-conversa/depto/comparar.ts"));
  if (!/fila\(RINDE_BRUTO, rindeTxt\(a\.cifras\.rinde\)/.test(cmpChat)) F("9b · la comparación de dos deptos del chat no rotula el rinde con RINDE_BRUTO");
  for (const p of ["src/lib/explorar/mapa-todos.ts", "src/lib/explorar/abierto.ts", "src/lib/explorar/comparar-mapa.ts", "src/lib/explorar/guardados.ts", "src/lib/franco-conversa/depto/comparar.ts", "src/lib/franco-conversa/base/comparar-zonas.ts"]) {
    const malos = literales(leer(p)).filter((x) => x === "Rinde" || x === "Rinde al año");
    if (malos.length) F(`9b · ${p} conserva el rótulo «${malos[0]}»`);
  }
  // (c) Ordenar.
  // ⚠ ACTA 18-dic-2026 (la prueba de Fabrizio en su iPhone, punto 4): «Menos pones al mes» pasa a «Flujo mensual», con el mismo id (el mismo orden); una sola vez en portal.ts, y la fila
  // de la lista sigue rotulando su monto con flujoConRotulo («Te sobran al mes» / «Pones al mes»).
  const litPortal = literales(leer("src/lib/explorar/portal.ts"));
  if (ORDENES.find((o) => o.id === "flujo")?.etiqueta !== "Flujo mensual" || litPortal.filter((x) => /flujo mensual/i.test(x)).length !== 1 || litPortal.some((x) => /Mayor flujo|Menos pones al mes/.test(x))) F("9c · Ordenar no dice «Flujo mensual» (o el literal se usa fuera de ORDENES)");
  if (!/data-explorar="fila-mes">\{flujoConRotulo\(p\.flujo\)\.et\}/.test(sinComentarios(leer("src/app/explorar/lista-portal.tsx")))) F("9c · la fila de la lista dejó de decir «Te sobran al mes» / «Pones al mes»");
  // (d) El monto de la fila con su rótulo.
  const pos = flujoConRotulo(87210), neg = flujoConRotulo(-45200);
  if (`${pos.et} ${pos.v}` !== "Te sobran al mes +$87.000" || `${neg.et} ${neg.v}` !== "Pones al mes $45.000") F(`9d · el rótulo de la fila dice «${pos.et} ${pos.v}» / «${neg.et} ${neg.v}»`);
  const g = { activo: true, porRevisar: false, veredicto: "COMPRAR", score: 84, flujo: 142264 } as unknown as DeptoGuardado;
  if (lineaGuardado(g) !== "Comprar · 84 · Te sobran al mes +$142.000") F(`9d · la fila de Guardados dice «${lineaGuardado(g)}»`);
  for (const p of ["src/app/explorar/lista-portal.tsx", "src/app/explorar/compartido-caido.tsx", "src/app/explorar/compartido-hoja.tsx"]) {
    const src = sinComentarios(leer(p));
    if (/flujoTexto\(/.test(src) || /<> · <(Borroso|b)\b/.test(src)) F(`9d · ${p} deja el monto suelto o tras un «·» colgando`);
    if (!/flujoConRotulo\(p\.flujo\)\.et\}? <b[^>]*>\{flujoConRotulo\(p\.flujo\)\.v\}<\/b>/.test(src)) F(`9d · ${p} no dibuja el rótulo antes del monto`);
  }

  // ── 10 · EL BOTÓN PRINCIPAL ES NEGRO ──
  const regla = (css: string, sel: string): string => { const m = css.match(new RegExp(`(^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)); return m ? m[2] : ""; };
  const ROJO_BTN = /#C8323C|--signal-red|--wz-rojo|--as-rojo/i;
  const wz = sinComentariosCss(leer("src/components/formulario-v4/wizard-v4.css"));
  const cta = regla(wz, ".wz-cta");
  if (!cta || ROJO_BTN.test(cta) || !/background:\s*var\(--tx\)/.test(cta)) F(`10 · el botón del asistente (.wz-cta) no es negro: «${cta.trim().slice(0, 120)}»`);
  if (!ROJO_BTN.test(regla(wz, ".wz-cta.wz-cta-oferta:not(:disabled)"))) F("10 · la oferta de compra del pop-up perdió su rojo (.wz-cta-oferta)");
  const aviso = sinComentarios(leer("src/components/guia/AvisoAntesDeAnalizar.tsx"));
  if (!/ctaOferta=\{sin && conTicket && !!ticketVence\}/.test(aviso)) F("10 · el rojo del pop-up no está atado a «Aprovechar · 3 por $14.990» (sin saldo, con ticket)");
  if (!/className=\{ctaOferta \? "wz-cta wz-cta-modal wz-cta-oferta" : "wz-cta wz-cta-modal"\}/.test(sinComentarios(leer("src/components/formulario-v4/ModalPlausibilidad.tsx")))) F("10 · la plausibilidad no elige el rojo solo con ctaOferta");
  const inv = regla(sinComentariosCss(leer("src/components/invierte/invierte.css")), ".inv-principal");
  if (!inv || ROJO_BTN.test(inv) || !/background:\s*var\(--franco-text\)/.test(inv)) F(`10 · el botón principal de Invierte (.inv-principal) no es negro`);
  if (ROJO_BTN.test(regla(sinComentariosCss(leer("src/components/invierte-v2/invierte-v2.css")), '.iv2-accion-roja, [data-theme="light"] .iv2-accion-roja'))) F("10 · «Subir» de Tus documentos sigue en rojo");
  const triada = regla(sinComentariosCss(leer("src/app/explorar/explorar.css")), ".ex-cta-triada");
  if (!triada || /gradient|verdict/.test(triada) || !/background:\s*var\(--franco-text\)/.test(triada)) F("10 · el llamado del enlace compartido del mapa conserva el degradado");
  const negros: Array<[string, RegExp]> = [
    ["src/app/dashboard/bienvenida.tsx", /data-bienvenida="accion"[^>]*style=\{\{ background: "var\(--franco-text\)"/],
    ["src/app/semanal/semanal-lista.tsx", /<EnlaceCarga href=\{comprarSeleccion\.href\}[^>]*background: "var\(--franco-text\)"/],
    ["src/app/about/page.tsx", /bg-\[var\(--franco-text\)\] text-\[var\(--franco-card\)\]/], ["src/app/aprende/page.tsx", /bg-\[var\(--franco-text\)\] text-\[var\(--franco-card\)\]/],
    ["src/app/global-error.tsx", /backgroundColor: "var\(--franco-text\)"/],
    ["src/components/chrome/SharedConversionCTA.tsx", /const CAMPO = "#0F0F0F";[^]*background: CAMPO/],
  ];
  for (const [p, re] of negros) { const src = sinComentarios(leer(p)); if (!re.test(src) || /bg-\[#C8323C\]|bg-signal-red|background(Color)?: "(#C8323C|var\(--signal-red\))"/.test(src)) F(`10 · ${p} no tiene su botón principal en negro (o le queda rojo)`); }
  // Las cuatro ofertas de compra conservan el rojo.
  const ofertas: Array<[string, string]> = [["src/components/lo-que-sigue/lo-que-sigue.css", ".lqs-tk .lqs-rojo"], ["src/app/deptos/deptos.css", ".dp-regalo"], ["src/app/dashboard/casa.css", ".ca-oferta"], ["src/components/formulario-v4/wizard-v4.css", ".av-ticket"]];
  for (const [p, sel] of ofertas) if (!ROJO_BTN.test(regla(sinComentariosCss(leer(p)), sel))) F(`10 · la oferta de compra ${sel} perdió el rojo`);
  // Las dos reglas escritas que decían «el rojo es el botón principal», reescritas.
  if (/rojo es solo el\s*\n?\s*\*?\s*botón principal/.test(leer("src/lib/invierte-v2/cifras.ts").replace(/⚠ ACTA 16-dic-2026[^]*?VOCABULARIO §10\./, ""))) F("10 · cifras.ts todavía dice que el rojo es el botón principal");
  if (/el único rojo ──/.test(leer("src/components/formulario-v4/wizard-v4.css"))) F("10 · wizard-v4.css todavía dice que el botón de avanzar es «el único rojo»");

  // ── 11 · LA LETRA ──
  const fu = sinComentariosCss(leer("src/app/fuentes.css"));
  const fb = fu.match(/\.fuentes-franco\s*\{[^}]*--font-body:\s*([^;]+);[^}]*--font-ui:\s*([^;]+);/);
  if (!fb || fb[1].trim() !== fb[2].trim()) F(`11 · --font-body no vale lo mismo que --font-ui: «${fb?.[1] ?? "(no está)"}» / «${fb?.[2] ?? "(no está)"}»`);
  if (!/footer\[data-fuente-diferida\]\s*\{\s*--font-body:\s*'Inter Franco Fallback'/.test(fu)) F("11 · el pie diferido no usa la reserva de Inter");
  const SERIFA = /var\(--font-heading\)|Source Serif|Georgia|\bfont-heading\b|\bfont-serif\b/;
  for (const p of ["src/app/deptos/deptos.css", "src/components/guia/guia.css", "src/app/dashboard/bienvenida.tsx", "src/components/comunas/comunas.css", "src/components/metodologia/metodologia.css", "src/components/lo-que-sigue/lo-que-sigue.css", "src/components/invitacion/invita.css", "src/app/pricing/planes.css", "src/app/terms/page.tsx", "src/app/privacy/page.tsx", "src/app/aprende/page.tsx", "src/app/faq/faq-cliente.tsx", "src/app/comparar/comparar-vista.tsx", "src/app/not-found.tsx", "src/app/cuenta/page.tsx", "src/app/contact/page.tsx", "src/app/about/page.tsx", "src/components/chrome/SharedConversionCTA.tsx", "src/app/global-error.tsx", "src/components/leverage-section.tsx"]) {
    const src = p.endsWith(".css") ? sinComentariosCss(leer(p)) : sinComentarios(leer(p));
    const m = src.match(SERIFA);
    if (m) F(`11 · ${p} conserva la serifa («${m[0]}»)`);
  }
  // La «i» tiene dos reglas (oculta en el teléfono, dibujada en el PC): se revisan todas las que declaran fuente, y tiene que haber una.
  const ies = Array.from(sinComentariosCss(leer("src/app/explorar/explorar.css")).matchAll(/\.ex-como-i\s*\{([^}]*)\}/g)).map((m) => m[1]).filter((c) => /font-family/.test(c));
  if (!ies.length || ies.some((c) => /Georgia|Serif|font-heading/.test(c)) || !ies.some((c) => /font-family: var\(--font-ui\)/.test(c))) F("11 · la «i» de «¿Cómo se calcula?» sigue en serifa (o no declara Inter)");

  // ── 12 · LOS AJUSTES DEL 17-dic-2026 (Fabrizio, al aprobar el paso 6) ──
  // 12a · El rótulo de las cifras del mapa puede bajar a dos líneas («Rinde al año (bruto)» a 360), sin achicar la letra; la cifra no.
  const exCss = sinComentariosCss(leer("src/app/explorar/explorar.css"));
  const rot = regla(exCss, ".ex-cifra > span"), cifra = regla(exCss, ".ex-cifra > b");
  if (!rot || /nowrap/.test(rot) || !/font-size: 11px/.test(rot) || !/white-space: nowrap/.test(cifra)) F(`12a · el rótulo de las cifras del mapa no puede bajar de línea, cambió de letra o la cifra se parte: «${rot.trim()}»`);
  // 12b · Los botones «Ver este depto» del mapa miden 44 px como mínimo (antes 42).
  const alto = Number((regla(exCss, ".ex-cta").match(/(?:^|;)\s*height:\s*(\d+)px/) ?? [])[1]);
  if (!(alto >= 44)) F(`12b · el botón del mapa (.ex-cta) mide ${alto || "?"} px: el mínimo es 44`);

  // ── 13 · «VER ESTE DEPTO» / «VER EL DEPTO» (acta 17-dic-2026, al pasar la regla a CLAUDE.md): «Ver este depto» en el botón que gasta un
  // crédito (abre el informe de un depto nuevo); «Ver el depto» donde ya está pagado (Mis deptos, los correos de Invierte, la vuelta
  // desde Franco). Se lee la constante de cada superficie por su clave, en el archivo que la define.
  const pareja: Array<[string, string, string]> = [
    ["src/app/dashboard/casa-copy.ts", "analizar", "Ver este depto"],
    ["src/lib/explorar/explorar.ts", "analizar", "Ver este depto"],
    ["src/lib/explorar/portal.ts", "analizar", "Ver este depto"],
    ["src/lib/explorar/abierto.ts", "verDepto", "Ver este depto"],
    ["src/lib/explorar/comparar-mapa.ts", "ver", "Ver este depto"],
    ["src/lib/email/correo-semanal.ts", "verDepto", "Ver este depto"],
    ["src/lib/mis-deptos/comparar-mis.ts", "verDepto", "Ver el depto"],
    ["src/lib/franco-conversa/depto/bienvenida.ts", "depto", "Ver el depto"],
  ];
  for (const [f, clave, debe] of pareja) {
    const tiene = (sinComentarios(leer(f)).match(new RegExp(`\\b${clave}: "([^"]*)"`)) ?? [])[1];
    if (tiene !== debe) F(`13 · ${f} › ${clave} dice «${tiene ?? "?"}» (debía «${debe}»)`);
  }
  const botonesB4 = Array.from(sinComentarios(leer("src/lib/invierte-v2/b4-correo.ts")).matchAll(/boton: "(Ver [^"]*depto[^"]*)"/g)).map((m) => m[1]);
  if (!botonesB4.length || botonesB4.some((t) => t !== "Ver el depto")) F(`13 · los correos de Invierte (b4-correo.ts) dicen «${botonesB4.join(" / ") || "?"}»: lo pagado es «Ver el depto»`);

  // ── 14 · EL ÁREA DE TOQUE DE 44 PX (acta 17-dic-2026, Fabrizio, punto 4): Filtros y Entrar (36), Compartir y Guardar (32) y los botones
  // del aviso de cookies (40) se ven igual, pero un pseudo-elemento transparente lleva el área de toque a 44 de alto. Se suma el alto
  // del botón (su regla), MENOS su borde (un pseudo absoluto se mide desde adentro del borde: así faltaba 1 px por lado, medido en el
  // navegador), con lo que sale el pseudo arriba y abajo; el botón tiene que ser `position: relative` para que el pseudo lo siga. En la
  // tarjeta, arriba de Compartir y Guardar está la cabecera de la hoja (con la ✕), que gana: para ellos cuenta solo lo de abajo.
  const decls = (css: string, sel: string) => Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g)).filter((m) => m[1].split(",").map((x) => x.trim()).includes(sel)).map((m) => m[2]).join(";");
  const px = (d: string, prop: string) => { const m = d.match(new RegExp(`(?:^|[;\\s])${prop}:\\s*(-?\\d+)px`)); return m ? Number(m[1]) : null; };
  // ⚠ ACTA 18-dic-2026: sin corazón (§16), Compartir queda solo con su área de toque.
  for (const sel of [".ex-boton", ".ex-entrar", ".ex-compartir"]) {
    const base = decls(exCss, sel), tras = decls(exCss, `${sel}::after`);
    const alto = px(base, "height") ?? px(base, "min-height") ?? 0;
    const arriba = -(px(tras, "top") ?? px(tras, "inset") ?? 0), abajo = -(px(tras, "bottom") ?? px(tras, "inset") ?? 0);
    const borde = Number((base.match(/(?:^|[;\s])border:\s*(\d+)px/) ?? [])[1] ?? 0), adentro = alto - 2 * borde;
    const icono = sel === ".ex-compartir";
    const toque = icono ? adentro + abajo : adentro + arriba + abajo;
    if (!/position:\s*relative/.test(base) || !/content:\s*""/.test(tras) || !/position:\s*absolute/.test(tras) || toque < 44)
      F(`14 · ${sel} tiene ${toque} px de área de toque (${adentro} adentro del borde + ${icono ? 0 : arriba} + ${abajo}): el mínimo es 44`);
  }
  const ck = sinComentarios(leer("src/components/consentimiento/AvisoCookies.tsx"));
  const boton = (ck.match(/const BOTON = "([^"]*)"/) ?? [])[1] ?? "";
  const altoCk = Number((boton.match(/(?:^| )h-(\d+)(?: |$)/) ?? [])[1]) * 4, salidaCk = Number((boton.match(/before:-inset-y-\[(\d+)px\]/) ?? [])[1]);
  if (!/(^| )relative( |$)/.test(boton) || !/before:absolute/.test(boton) || !/before:content-\[''\]/.test(boton) || !(altoCk - 2 + 2 * salidaCk >= 44) || !/(^| )border( |$)/.test(boton) || !/className=\{`\$\{BOTON\} \$\{BORDE\}`\}/.test(ck) || !/className=\{`\$\{BOTON\} \$\{LLENO\}`\}/.test(ck))
    F(`14 · los botones del aviso de cookies no llegan a 44 px de área de toque («${boton}»)`);

  // ── 15 · LA LISTA DEL MAPA (acta 18-dic-2026) ──
  const PIN_L: PinMapa = { avisoId: "a1111111-1111-4111-8111-111111111111", comuna: "Providencia", lat: -33.4263, lng: -70.617, m2: 79, dormitorios: 2, banos: 2, tipologia: "2D2B", precioUF: 4591, veredicto: "COMPRAR", score: 84, flujo: 142264, arriendo: 865_000, condicion: "usado", alta: null } as unknown as PinMapa;
  const PIN_L2 = { ...PIN_L, avisoId: "b2222222-2222-4222-8222-222222222222", comuna: "Ñuñoa", flujo: -45200 } as PinMapa;
  const html = (sinCuenta: boolean) => renderToStaticMarkup(createElement(ListaPortal as unknown as React.FC<Record<string, unknown>>, {
    pines: [PIN_L, PIN_L2], desglose: desgloseBarra(4123, 3100), calculando: null, orden: "puntaje", uf: 39000, analizados: {}, guardados: new Set(),
    alOrden() {}, alAbrir() {}, alGuardar() {}, alCompartir() {}, alCerrar() {}, sinCuenta,
  }));
  for (const sinCuenta of [false, true]) {
    const l = html(sinCuenta);
    const arriba = l.slice(l.indexOf('class="ex-lista-arriba"'), l.indexOf('class="ex-lista-scroll"'));
    const filas = l.slice(l.indexOf('class="ex-lista-scroll"'));
    const quien = sinCuenta ? "sin cuenta" : "con cuenta";
    if (!/<h2[^>]*data-explorar="titulo-hoja"[^>]*>7\.223 deptos<\/h2>/.test(arriba)) F(`15 · arriba de la lista (${quien}) no está la línea «7.223 deptos»`);
    if (/data-explorar="linea-(comprar|ajustar)"|data-veredicto=/.test(arriba)) F(`15 · arriba de la lista (${quien}) sigue el desglose con los chips`);
    if (/data-explorar="avisame"|Avísame de nuevos/.test(l)) F(`15 · la lista (${quien}) sigue con «Avísame de nuevos»`);
    if (!/data-explorar="ordenar"/.test(arriba)) F(`15 · la lista (${quien}) perdió «Ordenar»`);
    if ((filas.match(/data-explorar="fila"/g) ?? []).length !== 2) F(`15 · la lista (${quien}) no dibuja sus dos filas (la prueba no mide nada)`);
    if (/ex-compartir|ex-corazon|data-explorar="(compartir|corazon)"/.test(filas)) F(`15 · las filas de la lista (${quien}) siguen con Compartir o el corazón`);
  }
  // Lo que se queda: la tarjeta del depto con los dos íconos, y la función de «Avísame» con su diálogo y la vuelta del registro.
  const tarjeta = sinComentarios(leer("src/app/explorar/tarjeta-pin.tsx"));
  const iconos = tarjeta.slice(tarjeta.indexOf("<span className=\"ex-iconos\">"), tarjeta.indexOf("</span>", tarjeta.indexOf("<span className=\"ex-iconos\">")));
  if (!iconos || !/<BotonCompartir alTocar=\{\(\) => alCompartir\(p\)\}/.test(iconos) ) F("15 · la tarjeta del depto perdió Compartir"); // ⚠ ACTA 18-dic-2026: el corazón salió también de la tarjeta (§16)
  const cli = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
  if (!/\{avisame && \(\s*<AvisameDialogo/.test(cli) || !/if \(v\.motivo === "avisame"\)/.test(cli) || !/export function AvisameDialogo\(/.test(leer("src/app/explorar/avisame-dialogo.tsx"))) F("15 · se borró la función de «Avísame de nuevos» (solo sale su entrada de la lista)");
  const lis = sinComentarios(leer("src/app/explorar/lista-portal.tsx"));
  if (/alAvisame|BotonCompartir|<Corazon|alGuardar|alCompartir|LineasDesglose/.test(lis)) F("15 · lista-portal.tsx todavía cablea «Avísame», Compartir, el corazón o el desglose");

  // ── 16 · SIN CORAZÓN (acta 18-dic-2026) ──
  for (const sinCuenta of [false, true]) {
    const t = renderToStaticMarkup(createElement(TarjetaPin as unknown as React.FC<Record<string, unknown>>, {
      pines: [PIN_L, PIN_L2], seleccionado: PIN_L.avisoId, uf: 39000, analizados: {}, generando: null, error: null,
      alCambiar() {}, alCerrar() {}, alAnalizar() {}, alCompartir() {}, sinCuenta,
      guardados: new Set<string>(), alGuardar() {}, // las props de antes: la tarjeta sin corazón las ignora (así el rojo de hoy mide, no se cae)
    }));
    const quien = sinCuenta ? "sin cuenta" : "con cuenta";
    const nComp = (t.match(/data-explorar="compartir"/g) ?? []).length;
    if (nComp !== 2) F(`16 · la tarjeta (${quien}) no lleva Compartir en cada depto (${nComp} de 2)`);
    if (/data-explorar="corazon"|ex-corazon/.test(t)) F(`16 · la tarjeta (${quien}) sigue con el corazón`);
  }
  const tarjetaSrc = sinComentarios(leer("src/app/explorar/tarjeta-pin.tsx"));
  if (/function Corazon\b|<Corazon\b|alGuardar|guardados/.test(tarjetaSrc)) F("16 · tarjeta-pin.tsx todavía define o cablea el corazón");
  if (/\.ex-corazon/.test(sinComentariosCss(exCss))) F("16 · explorar.css conserva reglas del corazón");
  const casa = sinComentarios(leer("src/app/dashboard/page.tsx"));
  if (/<GuardadosCasa\b|guardadosParaCasa\(/.test(casa)) F("16 · el inicio sigue montando «Guardados» o leyéndolos");
  const ps = sinComentarios(leer("src/lib/explorar/portal-servidor.ts"));
  const cuentaFn = ps.slice(ps.indexOf("export async function cuentaPortal"), ps.indexOf("\n}\n", ps.indexOf("export async function cuentaPortal")));
  if (!cuentaFn || /guardadosDe\(|explorar_guardados|guardados/.test(cuentaFn)) F("16 · el mapa sigue leyendo los guardados al entrar (cuentaPortal)");
  const cliG = sinComentarios(leer("src/app/explorar/explorar-cliente.tsx"));
  if (/\/api\/explorar\/guardados|alternarGuardado|setGuardados/.test(cliG)) F("16 · el mapa todavía guarda o lleva el estado de los guardados");
  // Lo que se queda.
  if (!MOTIVOS_REGISTRO.includes("guardar") || !/v\.motivo === "guardar"/.test(cliG)) F("16 · se perdió el motivo de registro «guardar» (un enlace de vuelta viejo se rompería)");
  if (!/export async function POST/.test(leer("src/app/api/explorar/guardados/route.ts")) || !/from\("explorar_guardados"\)\.upsert/.test(ps)) F("16 · se borró la ruta de los guardados o su escritura (se quedan)");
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
