// ============================================================================
// TIER EXPLORAR-PORTAL — Explorar como portal (28-oct-2026, docs/puerta-b-mockups/5b-explorar-portal.html, estados A-D)
//
//   1 · LA VISTA GLOBAL SIN FILTROS DEL PERFIL: sin nada en la URL, todo Gran Santiago, arriendo tradicional, pie 20 % y
//       25 años (los supuestos del número de anoche), todas las comunas, tipologías y precios; la página no lee el perfil
//       para abrir y el primer pintado dice «N convienen en Gran Santiago» con la línea de los supuestos, aunque la cuenta
//       tenga una búsqueda guardada. «Mi búsqueda» aplica el perfil entero de una vez, solo si se toca.
//   2 · LA TARJETA DEL PIN SIN LAS LÍNEAS RETIRADAS: la imagen, comuna · tipología · m² · Usado/Nuevo, el precio, el
//       veredicto con el puntaje, el flujo, cap rate y UF por m², el corazón y «Ver este depto»; sin «visto publicado», sin
//       «revisado con pie y plazo», sin la caja gris.
//   3 · LA FOTO DE CALLE SOLO A MENOS DE 40 METROS, Y SI NO EL MAPA CHICO: metadata por coordenadas (exterior, 40 m), de
//       Google, cámara hacia el punto, etiqueta «Vista de la calle» y nunca «el edificio»; lo demás, el mapa estático con el
//       pin; la respuesta queda guardada 30 días y un rechazo de Google no se guarda.
//   4 · SIN SALDO SE EXPLORA Y EL COBRO SALE AL ANALIZAR: nada se cierra sin saldo; «Ver este depto» abre el pop-up de compra
//       de siempre; el aviso «Para explorar necesitas análisis disponibles» y el mapa cerrado ya no existen.
//   5 · «AVÍSAME DE NUEVOS» GUARDA EL PERFIL: los filtros activos pasan a `perfil_busqueda` (lo que leen el semanal y la
//       selección diaria), la confirmación dice cuál reemplaza, y sin comunas no guarda.
//   6 · LOS FILTROS, LA URL Y EL ORDEN (en el navegador, al instante) · 7 · EL UNIVERSO (la noche en un pedido, lo calculado
//       por comuna, la renta corta por zona) · 8 · EL PIN CON ZOOM · 9 · EL PLAN DONDE SE USA · 10 · LA MEDICIÓN ·
//   11 · LOS GUARDADOS EN EL DASHBOARD · 12 · EL PRIMER PINTADO LIVIANO.
// ⚠ ACTA (30-oct-2026, goal del recorrido real de Fabrizio) · el financiamiento por defecto es pie 20 % y 30 años; la línea de los
// supuestos y la tarjeta del número se retiraron (el número va abajo con el chip, los supuestos en «¿Cómo se calcula?»);
// «Ordenar» vive solo en la lista y «Mi búsqueda», dentro de Filtros. Lo nuevo lo vigila el tier EXPLORAR-RECORRIDO.
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK.
// Solo:  node --env-file=.env.local --import tsx scripts/eval/golden/explorar-portal-catch-test.ts
// ============================================================================
import "./als-de-next";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import React, { createElement, type FC } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as po from "../../../src/lib/explorar/portal";
import * as calle from "../../../src/lib/explorar/calle";
import * as gu from "../../../src/lib/explorar/guardados";
import { PIE_DEPTOS, PLAZO_DEPTOS } from "../../../src/lib/deptos/estandar";
import { COMUNAS_DISPONIBLES } from "../../../src/lib/comunas-disponibles";
import { PLAN_ANALISIS_MES, PLAN_PRECIO_CLP, RUTA_PLAN } from "../../../src/lib/planes";
import { validarCambiosPerfil } from "../../../src/lib/perfil-busqueda";
import { comprasDeExplorar } from "../../../src/lib/guia/compra-desde-depto";

(globalThis as { React?: unknown }).React = React;
(require as unknown as { extensions: Record<string, (m: { exports: unknown }) => void> }).extensions[".css"] = (m) => { m.exports = {}; };
const RAIZ = join(__dirname, "..", "..", "..");
const existe = (p: string) => existsSync(join(RAIZ, p));
const leer = (p: string) => (existe(p) ? readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n") : "");
const sinComentarios = (s: string) =>
  s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/([^:"'`])\/\/[^\n]*$/gm, "$1");
const codigo = (p: string) => sinComentarios(leer(p));
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
function dibujar(el: React.ReactElement): string {
  const { AppRouterContext } = require("next/dist/shared/lib/app-router-context.shared-runtime");
  const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
  return renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: router }, el));
}
/** El pop-up va por un portal del navegador: acá el portal se dibuja en línea (como PUERTA-B-DASHBOARD). */
function dibujarPopup(el: React.ReactElement): string {
  const rd = require("react-dom") as { createPortal: unknown };
  const g = globalThis as { document?: unknown };
  const portal = rd.createPortal, doc = g.document;
  rd.createPortal = (hijo: React.ReactNode) => hijo;
  g.document = { body: {} };
  try { return dibujar(el); } finally { rd.createPortal = portal; if (doc === undefined) delete g.document; else g.document = doc; }
}

/** Una base de mentira: filtra por eq/in sobre las filas dadas, anota lo escrito y los filtros, responde las RPC. */
function baseFalsa(tablas: Record<string, Array<Record<string, unknown>>>, rpcRes: Record<string, unknown> = {}) {
  const escrito: Array<{ tabla: string; op: string; filas: unknown; opts?: unknown }> = [];
  const filtros: Array<[string, string, string, unknown]> = [];
  const rpcs: Array<{ nombre: string; params: Record<string, unknown> }> = [];
  const from = (tabla: string) => {
    let filas = [...(tablas[tabla] ?? [])];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const api: any = {
      select: () => api,
      eq: (c: string, v: unknown) => { filtros.push([tabla, "eq", c, v]); if (!c.includes("->")) filas = filas.filter((r) => r[c] === v); return api; },
      in: (c: string, vs: unknown[]) => { filtros.push([tabla, "in", c, vs]); filas = filas.filter((r) => vs.includes(r[c])); return api; },
      gte: (c: string, v: unknown) => { filtros.push([tabla, "gte", c, v]); return api; },
      order: () => api, limit: () => api, not: () => api, range: () => api,
      maybeSingle: async () => ({ data: filas[0] ?? null, error: null }),
      single: async () => ({ data: filas[0] ?? null, error: null }),
      upsert: async (f: unknown, opts?: unknown) => { escrito.push({ tabla, op: "upsert", filas: f, opts }); return { error: null }; },
      insert: async (f: unknown) => { escrito.push({ tabla, op: "insert", filas: f }); return { error: null }; },
      delete: () => ({ match: async (m: unknown) => { escrito.push({ tabla, op: "delete", filas: m }); return { error: null }; } }),
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve({ data: filas, error: null, count: filas.length }).then(ok, ko),
    };
    return api;
  };
  const rpc = (nombre: string, params: Record<string, unknown>) => {
    rpcs.push({ nombre, params });
    const r = rpcRes[nombre];
    return Promise.resolve(typeof r === "function" ? (r as (p: Record<string, unknown>) => unknown)(params) : { data: r ?? null, error: null });
  };
  return { admin: { from, rpc } as never, escrito, filtros, rpcs };
}

const PIN: po.PinMapa = { avisoId: "a1111111-1111-4111-8111-111111111111", comuna: "Providencia", lat: -33.4263, lng: -70.617, m2: 79, dormitorios: 2, banos: 2, tipologia: "2D2B", precioUF: 4591, veredicto: "COMPRAR", score: 84, flujo: 142264, arriendo: 865_000, condicion: "usado", alta: null };
const UF = 39000;
const SALDO_CON = { tipo: "con", n: 2, noVencen: false } as const;
const cuentaBase = (o: Partial<Record<string, unknown>> = {}) => ({
  analizados: {}, guardados: [], saldo: SALDO_CON, suscrito: false, ticket: false, cuentaCreadaAt: null, finanzas: { uf: UF, tasa: 4.2 },
  miBusqueda: po.validarPortal({ comunas: ["Ñuñoa"], tipologias: ["2"], ufMax: 4000, pie: 30, plazo: 30 }), busquedaActual: "Ñuñoa · 2D · hasta UF 4.000", explorarEnMes: 0, ...o,
});

export async function runExplorarPortalTier(): Promise<{ hard: number }> {
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  console.log("\n─── TIER EXPLORAR-PORTAL (vista global sin perfil, la tarjeta sin lo retirado, la calle a 40 m, sin saldo se explora, «Avísame» guarda el perfil · 0 tokens) ───");
  const cli = codigo("src/app/explorar/explorar-cliente.tsx");
  const pag = codigo("src/app/explorar/page.tsx");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const modCli = (() => { try { return require(join(RAIZ, "src/app/explorar/explorar-cliente")) as any; } catch (e) { F(`0 · no carga explorar-cliente: ${(e as Error).message}`); return null; } })();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const modTar = (() => { try { return require(join(RAIZ, "src/app/explorar/tarjeta-pin")) as any; } catch (e) { F(`0 · no carga tarjeta-pin: ${(e as Error).message}`); return null; } })();

  // ── 1 · la vista global sin filtros del perfil ──
  const g = po.portalDeUrl(new URLSearchParams(""));
  if (JSON.stringify(g.filtros) !== JSON.stringify(po.FILTROS_GLOBALES) || g.orden !== "puntaje") F(`1 · sin nada en la URL no abre la vista global: ${JSON.stringify(g)}`);
  const G = po.FILTROS_GLOBALES;
  if (G.comunas.length || G.tipologias.length || G.ufMin != null || G.ufMax != null || G.modalidad !== "ltr" || G.flujoPositivo || G.publicados !== "todos" || G.zona) F(`1 · la vista global filtra algo: ${JSON.stringify(G)}`);
  if (G.pie !== PIE_DEPTOS || G.plazo !== PLAZO_DEPTOS) F(`1 · la vista global no tiene los supuestos del número de anoche (pie ${PIE_DEPTOS} %, ${PLAZO_DEPTOS} años): ${G.pie}/${G.plazo}`);
  if (!po.esVistaGlobal(G) || po.filtrosActivos(G) !== 0 || po.urlDePortal(G) !== "") F("1 · la vista global cuenta filtros o deja algo en la URL");
  // ⚠ ACTA (30-oct-2026, «convienen» explicado) · la línea dice el crédito con la tasa del motor (tier CONVIENEN-UNO).
  // ⚠ ACTA (30-oct-2026, goal del recorrido real de Fabrizio) · la línea y la tarjeta del número se retiraron: abajo, «4.807 deptos» y
  // el chip ✓ Comprar (en PC, la píldora «Ver lista · 4.807» y el chip).
  // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar») · la píldora del PC se retiró: en el teléfono y en el PC va la misma
  // barra con el desglose (tier EXPLORAR-PASADA §4); acá, que su primera línea sea «4.807 deptos».
  if (po.deptosN(4807) !== "4.807 deptos" || po.deptosN(1) !== "1 depto" || po.desgloseBarra(4807, 0).titulo !== "4.807 deptos") F(`1 · el número de abajo: ${po.deptosN(4807)} / ${po.desgloseBarra(4807, 0).titulo}`);
  // La página abre con la URL y nada más: el perfil no decide los filtros iniciales.
  // ⚠ ACTA (29-oct-2026, goal «puerta E», mockup docs/puerta-b-mockups/6-puerta-e.html) · la página tiene ahora dos ramas: con cuenta
  // (ExplorarConDatos) la regla es la misma —la URL tal cual—; sin cuenta (ExplorarAbierto) la URL pasa por filtrosAbiertos (pie
  // 20 % y 25 años, sin «Solo flujo positivo»: decisión de Fabrizio) y tampoco mira ningún perfil.
  const conCuentaPag = pag.slice(pag.indexOf("async function ExplorarConDatos"));
  const abiertaPag = pag.slice(pag.indexOf("async function ExplorarAbierto"), pag.indexOf("async function ExplorarConDatos"));
  const asignaFiltros = conCuentaPag.match(/\bfiltros\s*[=:]/g) ?? [];
  // ⚠ ACTA (30-oct-2026, «convienen» explicado) · `inicial` lleva además la tasa del motor (las dos ramas) y, sin cuenta, el
  // número de todo el sitio para la bienvenida (tier CONVIENEN-UNO).
  // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar») · `inicial` lleva además los − Ajustar con estos filtros (`nAjustar`,
  // para el desglose del primer pintado) y, sin cuenta, los de la vista global para la bienvenida (`negociadosGlobal`).
  // ⚠ ACTA (03-nov-2026, «una sola caché, con una sola edad») · y el sello de la noche que contó esas cifras (`sello`), para que la
  // API le traiga al navegador esa misma (EXPLORAR-PASADA §9).
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 3): antes fijaba `inicial` sin `nNo`; ahora lleva además los No
  // conviene que contó el servidor (el tercer chip del contador). La regla —la URL tal cual, sin perfil— no cambia.
  if (!/const \{ filtros, orden \} = portalDeUrl\(sp\);/.test(conCuentaPag) || !/inicial=\{\{ filtros, orden, n, cuenta, tasa, convienen: null, negociadosGlobal: null, nAjustar, nNo, sello: noche\?\.sello \?\? null \}\}/.test(conCuentaPag) || asignaFiltros.length !== 0) F("1 · la página no abre con portalDeUrl(sp) tal cual (o reasigna los filtros)");
  if (!/const filtros = filtrosAbiertos\(base\.filtros\);/.test(abiertaPag) || !/inicial=\{\{ filtros, orden, n, cuenta: null, tasa, convienen, negociadosGlobal, nAjustar, nNo, sello: noche\?\.sello \?\? null \}\}/.test(abiertaPag)) F("1 · sin cuenta la página no abre con el financiamiento por defecto (o le pasa una cuenta)");
  if (/filtrosDeLaCuenta|filtrosDePerfil|leerPerfilBusqueda|miBusqueda/.test(pag)) F("1 · la página lee el perfil para abrir");
  if (!/const \[filtros, setFiltros\] = useState\(inicial\.filtros\);/.test(cli)) F("1 · el cliente no arranca con los filtros que mandó el servidor");
  if (modCli) {
    // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisiones 3 y 5): antes fijaba «4.807 deptos» con el chip ✓ Comprar en la
    // barra de abajo; ahora el primer pintado dice el contador «4.807 de N convienen» con lo que contó el servidor (n, nAjustar, nNo)
    // y su chip «4.807 Comprar». La regla —el perfil guardado no decide el primer pintado— sigue (la línea de «Ñuñoa», abajo).
    const html = dibujar(createElement(modCli.ExplorarCliente as FC<Record<string, unknown>>, { inicial: { filtros: G, orden: "puntaje", n: 4807, cuenta: cuentaBase(), tasa: { tasa: 4.07 }, convienen: null, negociadosGlobal: null, nAjustar: 0, nNo: 0 } }));
    const t = texto(html);
    // ⚠ ACTA 26-nov-2026 (revisión del preview, cambio 6): antes «4.807 de 4.807 convienen» y el chip «4.807 Comprar»; ahora el número
    // grande y «de 4.807 deptos convienen», y la casilla «Comprar · 4.807» (con su check, prendida).
    if (!t.includes("4.807 de 4.807 deptos convienen") || !/<button[^>]*data-clase="comprar"[^>]*><span class="ex-ck"[^>]*>(?:<svg[\s\S]*?<\/svg>)?<\/span><span class="ex-vc-t">Comprar<span class="ex-vc-sep"> · <\/span><span class="ex-vc-n">4\.807<\/span><\/span><\/button>/.test(html)) F("1 · el primer pintado no dice «4.807 de 4.807 deptos convienen» con la casilla «Comprar · 4.807» (con una búsqueda guardada en la cuenta)");
    if (/Ñuñoa/.test(t) || /Filtros · \d/.test(t)) F("1 · el primer pintado trae los filtros del perfil");
    // ⚠ ACTA (30-oct-2026, goal del recorrido real de Fabrizio) · arriba, solo «Filtros» y «¿Cómo se calcula?»: «Ordenar» vive en la lista
    // y «Mi búsqueda», dentro de Filtros (decisión de Fabrizio).
    if (!/data-explorar="filtros"/.test(html) || !/data-explorar="como-se-calcula"/.test(html) || /data-explorar="ordenar"|data-explorar="mi-busqueda"/.test(html)) F("1 · la fila de arriba no es «Filtros» y «¿Cómo se calcula?» (o trae Ordenar o Mi búsqueda)");
    // ⚠ ACTA (02-nov-2026, goal «Filtros v2 y negociar», tier EXPLORAR-NEGOCIAR) · abajo, el chip de Comprar va con «al precio publicado».
    // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar») · abajo, el desglose, el mismo en el teléfono y en el PC (sin la
    // píldora): «4.807 deptos», «4.807 ✓ Comprar al precio publicado» y «Ver lista»; con − Ajustar contados por el servidor, su línea.
    // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 5): antes fijaba la barra de abajo con el desglose («4.807 deptos ·
    // 4.807 ✓ Comprar al precio publicado · Ver lista») y su línea de − Ajustar; la barra de abajo ya no se monta (BarraAbajo) y en
    // su lugar flota arriba el contador con los tres chips y «Ver lista». Se fija que no vuelva la barra (ni la píldora) y que el
    // primer pintado cuente las tres clases que contó el servidor.
    if (/data-explorar="hoja"|data-explorar="desglose"|ex-pildora/.test(html) || /<BarraAbajo\b/.test(cli)) F("1 · vuelve la barra de abajo con el desglose (o la píldora del PC)");
    const conNegHtml = dibujar(createElement(modCli.ExplorarCliente as FC<Record<string, unknown>>, { inicial: { filtros: G, orden: "puntaje", n: 4807, cuenta: cuentaBase(), tasa: { tasa: 4.07 }, convienen: null, negociadosGlobal: null, nAjustar: 1234, nNo: 9000 } }));
    const conNeg = texto(conNegHtml);
    // «Ver lista» es el botón flotante (ex-ver-lista), fuera de la tarjeta del contador.
    { const iC = conNegHtml.indexOf('data-explorar="contador"'), fin = conNegHtml.indexOf("</section>", iC); if (iC < 0 || /ver-lista/.test(conNegHtml.slice(iC, fin)) || !/<button type="button" class="ex-ver-lista" data-explorar="ver-lista">/.test(conNegHtml.slice(fin))) F("1 · «Ver lista» no es el botón flotante fuera de la tarjeta del contador"); }
    // ⚠ ACTA 26-nov-2026 (revisión del preview, cambios 6 y 8): el texto del contador y de sus casillas cambió de orden («Comprar ·
    // 4.807»); «Ver lista» flota aparte, a continuación de la tarjeta.
    // ⚠ ACTA 26-nov-2026 (que se note que las casillas se tocan, segunda vuelta): la línea de ayuda bajo las casillas se sacó (decisión
    // de Fabrizio: la tarjeta se achica); vuelve el texto exacto de antes, chips y «Ver lista» sin nada en el medio.
    if (!conNeg.includes("4.807 de 15.041 deptos convienen Comprar · 4.807 Ajustar · 1.234 No conviene · 9.000 Ver lista")) F("1 · con los − Ajustar y los No conviene que contó el servidor, el contador del primer pintado no cuenta las tres clases");
  }
  const mb = po.filtrosDeMiBusqueda({ comunas: ["Ñuñoa", "Santiago"], dormitorios: [1, 2], precioMinUf: 1500, precioMaxUf: 3000, piePct: 30, plazoAnios: 30, modalidad: "str" });
  if (!mb || mb.comunas.join() !== "Ñuñoa,Santiago" || mb.tipologias.join() !== "1,2" || mb.ufMin !== 1500 || mb.ufMax !== 3000 || mb.pie !== 30 || mb.plazo !== 30 || mb.modalidad !== "str" || mb.zona || mb.flujoPositivo) F(`1 · «Mi búsqueda» no aplica comunas, tipología, rango, pie, plazo y modalidad de una vez: ${JSON.stringify(mb)}`);
  // El tope que «Avísame» guarda sin «hasta» vuelve como «cualquier precio» (cazado en el QA: «Mi búsqueda» filtraba h=60000).
  if (po.filtrosDeMiBusqueda({ comunas: ["Ñuñoa"], dormitorios: [2], precioMinUf: null, precioMaxUf: po.TOPE_PERFIL_UF, piePct: 20, plazoAnios: 25, modalidad: "ltr" })?.ufMax !== null) F("1 · «Mi búsqueda» convierte el tope de «cualquier precio» en un precio máximo");
  // ⚠ ACTA (30-oct-2026, goal del recorrido real de Fabrizio) · el botón vive en Filtros: la hoja se cierra y aplica el perfil.
  // ⚠ ACTA (02-nov-2026, goal «Filtros v2 y negociar», tier EXPLORAR-NEGOCIAR) · el botón es «Aplicar» en la tarjeta «Aplicar mi perfil de búsqueda», que recibe además el perfil
  // para mostrar su resumen antes de tocarlo.
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 8): antes fijaba que «Aplicar mi perfil de búsqueda» vivía en Filtros y
  // aplicaba el perfil de una vez; esa tarjeta se fue del panel (con las comunas, «Solo flujo positivo» y «Publicados»). Se retira
  // el invariante y queda su negativo: ni el panel la dibuja ni el cliente le pasa el perfil. filtrosDeMiBusqueda (arriba) sigue
  // siendo la regla pura que traduce un perfil, por si vuelve.
  if (/data-explorar="mi-busqueda"|miBusqueda/.test(codigo("src/app/explorar/hoja-filtros.tsx")) || /miBusqueda=\{/.test(cli)) F("1 · vuelve «Aplicar mi perfil de búsqueda» al panel de Filtros");

  // ── 2 · la tarjeta del pin sin las líneas retiradas ──
  if (modTar) {
    const html = dibujar(createElement(modTar.TarjetaPin as FC<Record<string, unknown>>, { pines: [PIN, { ...PIN, avisoId: "b2222222-2222-4222-8222-222222222222", comuna: "Ñuñoa" }], seleccionado: PIN.avisoId, uf: UF, analizados: {}, guardados: new Set(), generando: null, error: null, alCambiar() {}, alCerrar() {}, alGuardar() {}, alAnalizar() {} }));
    const t = texto(html);
    const una = html.slice(html.indexOf(`data-aviso="${PIN.avisoId}"`), html.indexOf('data-aviso="b2222222'));
    for (const [que, ok] of [
      // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 7): antes fijaba la línea «Providencia · 2D2B · 79 m² · Usado», el
      // flujo «+$142.264 al mes» y «Cap rate 5,8 % · 58 UF/m²»; ahora el título es la comuna en mayúsculas, debajo tipología y m²
      // (sin «· Usado»), y la franja de cuatro cifras: Publicado, Arriendo est., Cap rate y Te sobran al mes. La UF por m² salió
      // de la tarjeta (queda como barra del panel).
      // ⚠ ACTA 26-nov-2026 (la tarjeta se arma de una vez): la línea trae el metro desde el primer pintado (el pin está a 311 m de
      // Pedro de Valdivia; sale de la lista del repo, no del servidor), con la tipología y los m² en su propia pieza.
      ["el título «PROVIDENCIA» y la línea «Metro Pedro de Valdivia · 2D2B · 79 m²»", /data-explorar="comuna">PROVIDENCIA</.test(una) && /data-explorar="linea"><span class="ex-lugar" data-explorar="lugar">Metro Pedro de Valdivia<\/span><span class="ex-linea-resto"><span class="ex-sep"> · <\/span>2D2B · 79 m²<\/span>/.test(una) && !/Usado/.test(una)],
      ["el precio «UF 4.591»", /<span>Publicado<\/span><b data-explorar="precio">UF 4\.591<\/b>/.test(una)],
      ["el veredicto y el puntaje «Comprar · 84»", t.includes("Comprar · 84")],
      // ⚠ ACTA (27-nov-2026, tercera vuelta de la asesoría): la etiqueta del flujo lleva su plazo («a 30 años» sin perfil).
      // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 3): el flujo de la tarjeta va a miles (142.264 → $142.000).
      ["el flujo «Te sobran al mes · a 30 años $142.000»", /<span>Te sobran al mes <span class="ex-cifra-plazo" data-explorar="flujo-plazo">a 30 años<\/span><\/span><b data-explorar="flujo">\$142\.000<\/b>/.test(una)],
      // ACTA 26-nov-2026 (ajuste de Fabrizio): antes fijaba la etiqueta «Cap rate»; ahora dice «Cap rate bruto» (el informe muestra el neto).
      // ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 2): «Rinde» y «Rinde al año» del mapa y de Comparar pasan a «Rinde al año (bruto)» (RINDE_BRUTO); la tarjeta lleva la cifra sola («5,8 %»).
      // ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 3): «Mayor flujo» en Ordenar pasa a «Menos pones al mes».
      // ⚠ ACTA 18-dic-2026 (la prueba de Fabrizio en su iPhone, punto 4): y «Menos pones al mes» pasa a «Flujo mensual», con el mismo orden.
      ["lo que rinde «Rinde al año (bruto) 5,8 %» (pasada de Claude, 09-dic-2026, punto 8) y el arriendo «$865.000»", /<span>Rinde al año \(bruto\)<\/span><b data-explorar="cap-rate">5,8 %<\/b>/.test(una) && /<span>Arriendo est\.<\/span><b data-explorar="arriendo">\$865\.000<\/b>/.test(una)],
      ["«Ver este depto»", /data-explorar="analizar"[^>]*>\s*Ver este depto/.test(una)],
      ["el corazón", /data-explorar="corazon"/.test(una)],
      ["la imagen", /data-explorar="imagen"/.test(una) && /\/api\/explorar\/calle\//.test(una)],
      ["los puntos para deslizar entre los cercanos", /class="ex-puntos"/.test(html) && /scroll-snap-type: x mandatory/.test(leer("src/app/explorar/explorar.css"))],
    ] as const) if (!ok) F(`2 · la tarjeta no tiene ${que}`);
    if (/visto publicado|visto anoche|revisado con|ex-revisado|ex-cifras/i.test(html)) F("2 · la tarjeta trae «visto publicado», «revisado con pie y plazo» o la caja gris de cifras");
  }
  const tarSrc = codigo("src/app/explorar/tarjeta-pin.tsx");
  if (/marcaDePin|textoRevisado|vistoAt|ex-revisado/.test(tarSrc) || /\.ex-revisado|\.ex-cifras/.test(leer("src/app/explorar/explorar.css"))) F("2 · quedan en la tarjeta (o en su CSS) las líneas retiradas");
  if (!/\.ex-tarjeta-caja \{[^}]*background: var\(--franco-card\)/.test(leer("src/app/explorar/explorar.css"))) F("2 · la caja de la tarjeta no es la superficie de card (la caja gris volvió)");
  // ⚠ ACTA (29-oct-2026, decisión de Fabrizio) · EL CORAZÓN SIN ROJO: contorno gris y, guardado, relleno en tinta —el token del
  // fondo de «Ver este depto»—. El rojo queda para comprar, la oferta y el regalo. Un SVG y no el carácter ♥ (en iPhone puede
  // salir como emoji rojo).
  {
    const css = leer("src/app/explorar/explorar.css");
    const reglasCorazon = (css.match(/\.ex-corazon[^{]*\{[^}]*\}/g) ?? []).join("\n");
    if (/signal-red|#C8323C|--verdict/i.test(reglasCorazon)) F("2 · el corazón lleva rojo (o un color de veredicto)");
    if (!/\.ex-corazon-svg \{[^}]*fill: none; stroke: var\(--franco-text-muted\);/.test(css) || !/\.ex-corazon\[data-guardado="1"\] \.ex-corazon-svg \{ fill: var\(--franco-text\); stroke: var\(--franco-text\); \}/.test(css) || !/\.ex-cta \{[^}]*background: var\(--franco-text\);/.test(css)) F("2 · el corazón no es contorno gris y, guardado, relleno en la tinta de los botones");
    if (modTar) {
      const si = dibujar(createElement(modTar.Corazon as FC<Record<string, unknown>>, { guardado: true, alTocar: () => {} }));
      const no = dibujar(createElement(modTar.Corazon as FC<Record<string, unknown>>, { guardado: false, alTocar: () => {} }));
      if (!/<svg class="ex-corazon-svg"/.test(si) || !/<svg class="ex-corazon-svg"/.test(no) || /[♥♡❤]/.test(si + no) || !/data-guardado="1"/.test(si) || /data-guardado/.test(no)) F("2 · el corazón no es el SVG marcado al guardar (o vuelve el carácter ♥)");
    }
  }

  // ── 3 · la foto de calle solo a menos de 40 m; si no, el mapa chico ──
  const P = { lat: -33.4263, lng: -70.617 };
  const aMetros = (m: number, dirLat = -1) => ({ lat: P.lat + dirLat * (m / 111_195), lng: P.lng });
  const meta = (m: number, copyright = "© 2026 Google", status = "OK") => ({ status, pano_id: "PANO1", location: aMetros(m), copyright, date: "2025-03" });
  const d39 = calle.decidirCalle(meta(39), P), d41 = calle.decidirCalle(meta(41), P), d40 = calle.decidirCalle(meta(40.05), P);
  if (d39?.estado !== "foto" || d41?.estado !== "mapa" || d40?.estado !== "mapa") F(`3 · la regla de los 40 m: 39 m → ${d39?.estado}, 40,05 m → ${d40?.estado}, 41 m → ${d41?.estado}`);
  if (d39?.estado === "foto" && Math.abs(d39.rumbo - 0) > 1) F(`3 · con el panorama al sur del aviso la cámara no mira al norte (hacia el punto): ${d39.rumbo}°`);
  const alOeste = calle.decidirCalle({ status: "OK", pano_id: "P2", location: { lat: P.lat, lng: P.lng - 20 / 93_000 }, copyright: "© Google" }, P);
  if (alOeste?.estado !== "foto" || Math.abs(alOeste.rumbo - 90) > 1) F(`3 · con el panorama al oeste la cámara no mira al este: ${JSON.stringify(alOeste)}`);
  if (calle.decidirCalle(meta(10, "© Omar Propiedades"), P)?.estado !== "mapa") F("3 · un panorama que no es de Google (un particular, una corredora) da foto");
  if (calle.decidirCalle({ status: "ZERO_RESULTS" }, P)?.estado !== "mapa") F("3 · sin panorama no es el mapa chico");
  if (calle.decidirCalle({ status: "REQUEST_DENIED" }, P) !== null || calle.decidirCalle({ status: "OVER_QUERY_LIMIT" }, P) !== null || calle.decidirCalle(null, P) !== null) F("3 · un rechazo de Google se decide (y se guardaría como «sin foto»)");
  const um = calle.urlMetadataCalle(P, "K");
  if (!/streetview\/metadata\?location=-33\.426300,-70\.617000&radius=40&source=outdoor/.test(um)) F(`3 · la metadata no es por coordenadas, a 40 m y de exterior: ${um}`);
  const uf = calle.urlFotoCalle({ panoId: "PANO1", rumbo: 12.5 }, "K");
  if (!/\/streetview\?/.test(uf) || !/pano=PANO1/.test(uf) || !/heading=12\.5/.test(uf) || /location=/.test(uf)) F(`3 · la foto no es ESE panorama con la cámara hacia el punto: ${uf}`);
  // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar», «Rojo en ningún pin») · el pin del mapa chico va en el azul de ✓
  // Comprar (o la ciruela de − Ajustar, EXPLORAR-PASADA §5); hasta el 03-nov era 0xC8323C.
  if (!/staticmap\?center=-33\.426300,-70\.617000&zoom=17/.test(calle.urlMapaChico(P, "K")) || !/markers=color:0x2B558F/.test(calle.urlMapaChico(P, "K"))) F("3 · el mapa chico no es la cuadra con el pin");
  if (/direccion|address/i.test(codigo("src/lib/explorar/calle.ts") + codigo("src/lib/explorar/calle-servidor.ts"))) F("3 · la vista de la calle usa la dirección (va por coordenadas)");
  if (calle.CALLE_COPY.etiqueta !== "Vista de la calle" || /edificio/i.test(codigo("src/lib/explorar/calle.ts") + codigo("src/app/explorar/tarjeta-pin.tsx") + JSON.stringify(calle.CALLE_COPY))) F("3 · la etiqueta no es «Vista de la calle» (o dice «edificio»)");
  if (modTar) {
    const foto = dibujar(createElement(modTar.ImagenDepto as FC<Record<string, unknown>>, { avisoId: PIN.avisoId, tipo: "foto", clase: "ex-img" }));
    const mapa = dibujar(createElement(modTar.ImagenDepto as FC<Record<string, unknown>>, { avisoId: PIN.avisoId, tipo: "mapa", clase: "ex-img" }));
    if (!/data-explorar="vista-calle"[^>]*>Vista de la calle/.test(foto) || /Vista de la calle/.test(mapa)) F("3 · la etiqueta «Vista de la calle» no va solo con la foto");
  }
  try {
    const srvCalle = require(join(RAIZ, "src/lib/explorar/calle-servidor")) as typeof import("../../../src/lib/explorar/calle-servidor");
    const ahora = new Date("2026-10-28T12:00:00Z");
    const ids = ["c1", "c2", "c3", "c4", "c5", "c6"];
    const avisos = ids.map((id) => ({ id, lat: P.lat, lng: P.lng }));
    const { admin, escrito } = baseFalsa({
      scraped_properties: avisos,
      calle_avisos: [
        { aviso_id: "c4", lat: P.lat, lng: P.lng, estado: "foto", pano_id: "X", rumbo: 3, consultado_at: "2026-10-20T00:00:00Z" },
        { aviso_id: "c5", lat: P.lat, lng: P.lng, estado: "foto", pano_id: "X", rumbo: 3, consultado_at: "2026-09-20T00:00:00Z" },
        { aviso_id: "c6", lat: P.lat + 0.01, lng: P.lng, estado: "mapa", pano_id: null, rumbo: null, consultado_at: "2026-10-27T00:00:00Z" },
      ],
    });
    const consultados: string[] = [];
    const respuestas: Record<string, unknown> = { c1: meta(15), c2: { status: "ZERO_RESULTS" }, c3: { status: "REQUEST_DENIED" }, c5: meta(80), c6: meta(5) };
    let i = 0;
    const orden = ["c1", "c2", "c3", "c5", "c6"];
    const r = await srvCalle.decisionesDeCalle(admin, ids, ahora, { key: "K", metadata: async () => { const id = orden[i++]; consultados.push(id); return respuestas[id] as never; } });
    if (r.c1 !== "foto" || r.c2 !== "mapa" || r.c3 !== "mapa" || r.c4 !== "foto" || r.c5 !== "mapa" || r.c6 !== "foto") F(`3 · las decisiones por aviso: ${JSON.stringify(r)}`);
    if (consultados.join() !== "c1,c2,c3,c5,c6") F(`3 · se consultó ${consultados.join()} (lo guardado y vigente no se consulta; lo vencido a los 30 días o con el aviso movido, sí)`);
    const guardadas = ((escrito.find((e) => e.tabla === "calle_avisos")?.filas ?? []) as Array<{ aviso_id: string; estado: string; rumbo: number | null }>);
    if (guardadas.map((x) => x.aviso_id).sort().join() !== "c1,c2,c5,c6" || guardadas.some((x) => x.aviso_id === "c3")) F(`3 · lo guardado: ${guardadas.map((x) => `${x.aviso_id}:${x.estado}`).join(",")} (el rechazo de Google no se guarda)`);
    const { admin: a2 } = baseFalsa({ calle_avisos: [{ aviso_id: "f", lat: P.lat, lng: P.lng, estado: "foto", pano_id: "PANO9", rumbo: 45, consultado_at: ahora.toISOString() }, { aviso_id: "m", lat: P.lat, lng: P.lng, estado: "mapa", pano_id: null, rumbo: null, consultado_at: ahora.toISOString() }] });
    const imF = await srvCalle.imagenDeCalle(a2, "f", [], ahora, { key: "K" }), imM = await srvCalle.imagenDeCalle(a2, "m", [], ahora, { key: "K" });
    if (imF?.tipo !== "foto" || !/pano=PANO9/.test(imF.url) || imM?.tipo !== "mapa" || !/staticmap/.test(imM.url)) F(`3 · la imagen servida: ${JSON.stringify([imF, imM])}`);
    // UN RECHAZO NO SE QUEDA EN EL CDN (29-oct-2026): el mapa por un rechazo de Google no sale de una decisión guardada, y la
    // ruta no lo puede cachear 30 días (taparía la foto cuando Google responda).
    const { admin: a3 } = baseFalsa({ scraped_properties: [{ id: "x", lat: P.lat, lng: P.lng }], calle_avisos: [] });
    const imX = await srvCalle.imagenDeCalle(a3, "x", [], ahora, { key: "K", metadata: async () => ({ status: "REQUEST_DENIED" }) as never });
    if (imF?.guardada !== true || imM?.guardada !== true || imX?.tipo !== "mapa" || imX.guardada !== false) F(`3 · la imagen no dice si sale de una decisión guardada: ${JSON.stringify([imF?.guardada, imM?.guardada, imX])}`);
  } catch (e) {
    F(`3 · la decisión del servidor explotó: ${(e as Error).message}`);
  }
  const rutaImg = codigo("src/app/api/explorar/calle/[avisoId]/route.ts");
  if (!/s-maxage=2592000/.test(rutaImg) || /createClient\(\)/.test(rutaImg)) F("3 · la imagen no queda en la caché del CDN (o pide sesión y no se puede guardar)");
  if (!/"Cache-Control": img\.guardada \? CACHE : CACHE_SIN_DECIDIR/.test(rutaImg) || !/const CACHE_SIN_DECIDIR = "public, max-age=300, s-maxage=300";/.test(rutaImg)) F("3 · el mapa por un rechazo de Google queda 30 días en el CDN (tapa la foto cuando Google responda)");
  // LA LLAVE DE STREET VIEW ES DE SERVIDOR (29-oct-2026): la metadata y la foto se piden desde el servidor; la pública está en
  // el HTML. Primero la de servidor; la pública solo mientras no exista. El mapa chico, con la pública.
  const srvSrc = codigo("src/lib/explorar/calle-servidor.ts");
  // ⚠ ACTA (02-nov-2026, COMPARTIR-DEPTO) · `imagenDeCalle` acepta el tamaño (la vista previa de un depto compartido pide la
  // imagen grande): el mapa chico sigue con la llave pública, ahora con `lado?.mapa`.
  if (!/export const llaveCalle = \(\): string \| undefined => process\.env\.GOOGLE_STREET_VIEW_API_KEY \|\| process\.env\.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;/.test(srvSrc) || !/urlMapaChico\(punto, keyMapa, estilo, lado\?\.mapa, pin\)/.test(srvSrc) || /NEXT_PUBLIC_GOOGLE_STREET/.test(srvSrc)) F("3 · Street View no va primero con la llave de servidor (o la expone al navegador)");

  // ── 4 · sin saldo se explora; el cobro sale al analizar ──
  if (modCli) {
    // (03-nov-2026) Con los − Ajustar que contó el servidor (`nAjustar`): sin ellos, la barra espera la capa.
    // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisiones 3 y 5): antes la señal de «el mapa se ve» era «4.807 deptos» en la
    // barra de abajo; ahora es el contador «4.807 de 4.807 convienen» (con los nAjustar y nNo que contó el servidor).
    const html = dibujar(createElement(modCli.ExplorarCliente as FC<Record<string, unknown>>, { inicial: { filtros: G, orden: "puntaje", n: 4807, cuenta: cuentaBase({ saldo: { tipo: "sin" } }), nAjustar: 0, nNo: 0 } }));
    const t = texto(html);
    // ⚠ ACTA 26-nov-2026 (revisión del preview, cambio 6): «4.807 de 4.807 deptos convienen».
    if (!t.includes("4.807 de 4.807 deptos convienen") || /disabled=""/.test(html.slice(0, html.indexOf("ex-cuerpo")))) F("4 · sin saldo el mapa o la fila de arriba quedan cerrados");
    if (/necesitas análisis disponibles|Para explorar|data-explorar="cerrado"|data-hoja="cerrada"/.test(html)) F("4 · sin saldo aparece el aviso «Para explorar necesitas análisis disponibles» o el mapa cerrado");
  }
  if (existe("src/app/explorar/aviso-sin-saldo.tsx")) F("4 · el aviso sin saldo de Explorar sigue en el repo");
  for (const p of ["src/lib/explorar/explorar.ts", "src/lib/explorar/servidor.ts", "src/lib/explorar/portal.ts", "src/lib/explorar/portal-servidor.ts", "src/app/explorar/page.tsx", "src/app/explorar/explorar-cliente.tsx", "src/app/api/explorar/route.ts"]) {
    if (/explorarCerrado|pinCerrado|AVISO_SIN_SALDO|cerrado: true/.test(codigo(p))) F(`4 · ${p} todavía cierra Explorar sin saldo`);
  }
  const ruta = codigo("src/app/api/explorar/route.ts");
  if (/status: 403|leerSaldo|estadoSaldo/.test(ruta)) F("4 · la API del mapa mira el saldo (sin saldo se explora igual)");
  // ⚠ ACTA (29-oct-2026, goal «puerta E», mockup docs/puerta-b-mockups/6-puerta-e.html) · sin cuenta, «Ver este depto» es «Regístrate
  // gratis para ver este depto» y abre la hoja de registro; con cuenta y sin saldo, el pop-up de compra de siempre.
  if (!/function pedirAnalisis\(it: PinMapa\) \{\s*if \(sinCuenta\) \{ pedirRegistro\("analizar", it\); return; \}\s*setError\(null\);\s*setConfirmar\(\{ it, sin: cuenta\.saldo\.tipo === "sin" \}\);/.test(cli) || !/uso=\{confirmar\.sin \? \{ tipo: "sin" \} : cuenta\.saldo\}/.test(cli) || !/compras=\{compras\(confirmar\.it\.avisoId\)\}/.test(cli)) F("4 · «Ver este depto» sin saldo no abre el pop-up de compra de siempre");
  if (!/alAnalizar=\{pedirAnalisis\}/.test(cli)) F("4 · la tarjeta no pide el análisis por el pop-up");
  try {
    const { AvisoAntesDeAnalizar } = require(join(RAIZ, "src/components/guia/AvisoAntesDeAnalizar")) as typeof import("../../../src/components/guia/AvisoAntesDeAnalizar");
    const compras = comprasDeExplorar({ filtros: "", avisoId: PIN.avisoId, ticket: false });
    const base = { depto: PIN, combinacion: { piePct: 20, plazoAnios: 25 }, finanzas: { tasa: 4.2, uf: UF, arriendo: PIN.arriendo }, compras, rutaCompra: compras.pack.href, alAnalizar() {}, alCancelar() {} };
    const sin = texto(dibujarPopup(createElement(AvisoAntesDeAnalizar as unknown as FC<Record<string, unknown>>, { ...base, uso: { tipo: "sin" } })));
    if (!sin.includes("No te quedan créditos.") || !sin.includes(compras.pack.label) || !sin.includes(compras.suelto.label)) F(`4 · el pop-up sin saldo no ofrece la compra de siempre: «${sin.slice(0, 160)}»`);
    // ── 9 (acá, con el pop-up a mano) · la línea del plan, sin frenar: una nota con su enlace bajo el uso del saldo.
    const conPlan = dibujarPopup(createElement(AvisoAntesDeAnalizar as unknown as FC<Record<string, unknown>>, { ...base, uso: SALDO_CON, compras: null, planLinea: po.lineaPlan(3, false) }));
    if (!/data-modal-plan[^>]*>Llevas 3 este mes\. Con el Plan Franco, 20 al mes por \$39\.990\.</.test(conPlan.replace(/href="[^"]*"\s*/g, "")) || !conPlan.includes(`href="${RUTA_PLAN}"`) || !/¿Ver este depto\?/.test(texto(conPlan))) F("9 · el pop-up con saldo no suma la línea del plan con el enlace a la compra (o la línea frena el análisis)");
    const sinPlan = dibujarPopup(createElement(AvisoAntesDeAnalizar as unknown as FC<Record<string, unknown>>, { ...base, uso: SALDO_CON, compras: null, planLinea: null }));
    if (/data-modal-plan/.test(sinPlan)) F("9 · sin la línea del plan el pop-up igual la dibuja");
  } catch (e) {
    F(`4 · el pop-up sin saldo explotó: ${(e as Error).message}`);
  }

  // ── 5 · «Avísame de nuevos» guarda el perfil ──
  const fA = po.validarPortal({ comunas: ["Ñuñoa", "Santiago"], tipologias: ["1", "2"], ufMin: 1500, ufMax: 3000, pie: 30, plazo: 20, modalidad: "str", flujoPositivo: true, publicados: "7d" });
  const pA = po.perfilDeFiltros(fA);
  if (!pA.ok || pA.cambios.comunas.join() !== "Ñuñoa,Santiago" || pA.cambios.dormitorios.join() !== "1,2" || pA.cambios.precioMinUf !== 1500 || pA.cambios.precioMaxUf !== 3000 || pA.cambios.piePct !== 30 || pA.cambios.plazoAnios !== 20 || pA.cambios.modalidad !== "str") F(`5 · los filtros activos no pasan enteros al perfil: ${JSON.stringify(pA)}`);
  else if (!validarCambiosPerfil(pA.cambios as never).ok) F("5 · lo que «Avísame» guardaría no lo acepta el perfil (validarCambiosPerfil)");
  // ⚠ ACTA (30-oct-2026, QA de la tasa editable en el preview) · «Avísame» con todas las tipologías (dormitorios 0 a 5) daba 422:
  // el perfil aceptaba hasta cinco dormitorios.
  const todas = po.perfilDeFiltros({ ...G, comunas: ["Providencia"] });
  if (!todas.ok || !validarCambiosPerfil(todas.cambios as never).ok) F("5 · «Avísame» con todas las tipologías no se puede guardar (el perfil rechaza los dormitorios)");
  if (po.perfilDeFiltros(G).ok || po.perfilDeFiltros({ ...G, comunas: (COMUNAS_DISPONIBLES as readonly string[]).slice(0, 9) }).ok) F("5 · sin comunas (o con más de ocho) igual guarda un perfil");
  try {
    const srv = require(join(RAIZ, "src/lib/explorar/portal-servidor")) as typeof import("../../../src/lib/explorar/portal-servidor");
    const { admin, escrito } = baseFalsa({});
    const r = await srv.guardarBusquedaComoPerfil(admin, "u1", fA, new Date("2026-10-28T12:00:00Z"));
    const up = escrito.find((e) => e.tabla === "perfil_busqueda" && e.op === "upsert");
    const fila = (up?.filas ?? {}) as Record<string, unknown>;
    if (!r.ok || !up || fila.user_id !== "u1" || JSON.stringify(fila.comunas) !== '["Ñuñoa","Santiago"]' || JSON.stringify(fila.dormitorios) !== "[1,2]" || fila.precio_min_uf !== 1500 || fila.precio_max_uf !== 3000 || fila.pie_pct !== 30 || fila.plazo_anios !== 20 || fila.modalidad !== "str" || (up.opts as { onConflict?: string })?.onConflict !== "user_id") F(`5 · «Avísame» no escribe el perfil de búsqueda: ${JSON.stringify({ r, up })}`);
    // Desde ahí el semanal y la selección diaria buscan con eso: los dos leen el perfil por leerPerfilBusqueda.
    const { leerPerfilBusqueda } = require(join(RAIZ, "src/lib/perfil-busqueda-servidor")) as typeof import("../../../src/lib/perfil-busqueda-servidor");
    const { admin: a2 } = baseFalsa({ perfil_busqueda: [fila] });
    const pp = await leerPerfilBusqueda(a2, "u1");
    const p = pp.perfilStr;
    if (!p || p.comunas.join() !== "Ñuñoa,Santiago" || p.dormitorios.join() !== "1,2" || p.precioMinUf !== 1500 || p.precioMaxUf !== 3000 || p.piePct !== 30 || p.plazoAnios !== 20) F(`5 · el perfil que leen el semanal y la selección diaria no es la búsqueda guardada: ${JSON.stringify(p)}`);
    const { admin: a3, escrito: e3 } = baseFalsa({});
    const r3 = await srv.guardarBusquedaComoPerfil(a3, "u1", G);
    if (r3.ok || e3.length) F("5 · con la vista global (sin comunas) «Avísame» escribe igual");
  } catch (e) {
    F(`5 · «Avísame» explotó: ${(e as Error).message}`);
  }
  for (const p of ["src/lib/guia/semanal-servidor.ts", "src/lib/guia/inmediato-servidor.ts"]) if (!/leerPerfilBusqueda/.test(codigo(p))) F(`5 · ${p} no lee el perfil de búsqueda (el semanal o la diaria no usarían lo de «Avísame»)`);
  const rAv = codigo("src/app/api/explorar/avisame/route.ts");
  if (!/const filtros = validarPortal\(b\.filtros \?\? null\);\s*const r = await guardarBusquedaComoPerfil\(createServiceClient\(\), user\.id, filtros\);/.test(rAv)) F("5 · la ruta de «Avísame» no guarda los filtros activos como perfil");
  try {
    const { AvisameDialogo } = require(join(RAIZ, "src/app/explorar/avisame-dialogo")) as typeof import("../../../src/app/explorar/avisame-dialogo");
    const h1 = texto(dibujar(createElement(AvisameDialogo as unknown as FC<Record<string, unknown>>, { filtros: fA, busquedaActual: "Providencia · 2D · hasta UF 4.000", alElegirComunas() {}, alCerrar() {} })));
    if (!h1.includes(po.PORTAL_COPY.aviso.reemplaza) || !h1.includes("Providencia · 2D · hasta UF 4.000") || !h1.includes(po.lineaBusqueda((pA as { cambios: Parameters<typeof po.lineaBusqueda>[0] }).cambios)) || !h1.includes("Guardar y avisarme")) F("5 · la confirmación no muestra la búsqueda nueva y cuál reemplaza");
    const h2 = texto(dibujar(createElement(AvisameDialogo as unknown as FC<Record<string, unknown>>, { filtros: G, busquedaActual: null, alElegirComunas() {}, alCerrar() {} })));
    if (!h2.includes(po.PORTAL_COPY.aviso.faltanComunas) || h2.includes("Guardar y avisarme")) F("5 · sin comunas la confirmación ofrece guardar");
  } catch (e) {
    F(`5 · la confirmación de «Avísame» explotó: ${(e as Error).message}`);
  }
  // Los filtros no tocan el perfil: el cliente solo lo escribe con la casilla del pop-up; «Avísame», por su ruta.
  if ((cli.match(/\/api\/perfil-busqueda/g) ?? []).length !== 1 || !/if \(eleccion\?\.guardarPerfil\) \{\s*await fetch\("\/api\/perfil-busqueda", \{ method: "PUT"/.test(cli) || /\/api\/explorar\/avisame/.test(cli + codigo("src/app/explorar/hoja-filtros.tsx"))) F("5 · los filtros escriben el perfil fuera de la casilla del pop-up y de «Avísame»");
  for (const p of ["src/app/api/explorar/route.ts", "src/lib/explorar/portal-cache.ts"]) if (/perfil_busqueda|\.upsert\(|\.insert\(|\.delete\(/.test(codigo(p))) F(`5 · ${p} escribe (el mapa no toca nada)`);

  // ── 6 · los filtros, la URL y el orden ──
  const ahora = new Date("2026-10-28T12:00:00Z");
  const s = ahora.getTime() / 1000;
  const pin = (id: string, o: Partial<po.PinMapa>): po.PinMapa => ({ ...PIN, avisoId: id, ...o });
  const pines = [
    pin("p1", { comuna: "Santiago", dormitorios: 1, precioUF: 2390, flujo: 168400, score: 91, alta: s - 3600 }),
    pin("p2", { comuna: "Ñuñoa", dormitorios: 2, precioUF: 2980, flujo: -5000, score: 88, alta: s - 3 * 86400 }),
    pin("p3", { comuna: "Santiago", dormitorios: 6, precioUF: 6100, flujo: 140900, score: 86, alta: s - 20 * 86400, lat: -33.40 }),
    pin("p4", { comuna: "Independencia", dormitorios: 0, precioUF: 2150, flujo: 121500, score: 85, alta: null, arriendo: 900_000 }),
  ];
  const ids = (xs: po.PinMapa[]) => xs.map((x) => x.avisoId).join(",");
  const cas: Array<[string, Partial<po.FiltrosPortal>, string]> = [
    ["comunas", { comunas: ["Santiago"] }, "p1,p3"],
    ["tipología (4D+ incluye 6)", { tipologias: ["4"] }, "p3"],
    ["estudio", { tipologias: ["0"] }, "p4"],
    ["precio desde y hasta", { ufMin: 2200, ufMax: 3000 }, "p1,p2"],
    ["solo flujo positivo", { flujoPositivo: true }, "p1,p3,p4"],
    ["publicados hoy", { publicados: "hoy" }, "p1"],
    ["publicados 7 días", { publicados: "7d" }, "p1,p2"],
    ["la zona del mapa", { zona: [-33.45, -70.7, -33.41, -70.6] }, "p1,p2,p4"],
  ];
  for (const [que, parche, esperado] of cas) {
    const r = ids(po.filtrar(pines, po.validarPortal({ ...G, ...parche }), ahora));
    if (r !== esperado) F(`6 · el filtro de ${que}: ${r} (esperado ${esperado})`);
  }
  if (ids(po.filtrar([pin("z0", { flujo: 0 }), pin("zn", { flujo: null }), pin("z1", { flujo: 1 })], po.validarPortal({ ...G, flujoPositivo: true }), ahora)) !== "z1") F("6 · «Solo con flujo positivo» deja pasar el flujo cero o el que no se sabe");
  const ord = (o: po.OrdenPortal) => ids(po.ordenar(pines, o, UF));
  if (ord("puntaje") !== "p1,p2,p3,p4" || ord("flujo") !== "p1,p3,p4,p2" || ord("precio") !== "p4,p1,p2,p3" || ord("recientes") !== "p1,p2,p3,p4" || !ord("caprate").startsWith("p4")) F(`6 · el orden: puntaje ${ord("puntaje")} · flujo ${ord("flujo")} · precio ${ord("precio")} · recientes ${ord("recientes")} · cap rate ${ord("caprate")}`);
  // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, punto 2, decisión de Fabrizio): «Cap rate» pasa a «Rinde al año (bruto)».
  if (po.ORDENES.map((o) => o.etiqueta).join(" · ") !== "Puntaje · Flujo mensual · Rinde al año (bruto) · Menor precio · Más recientes" || po.ORDEN_POR_DEFECTO !== "puntaje") F("6 · las opciones de «Ordenar» no son las del mockup, o el puntaje no es el por defecto");
  const ida = po.urlDePortal(fA, "flujo");
  const vuelta = po.portalDeUrl(new URLSearchParams(ida));
  if (JSON.stringify(vuelta.filtros) !== JSON.stringify(fA) || vuelta.orden !== "flujo") F(`6 · la URL no vuelve a los mismos filtros: ${ida}`);
  if (po.filtrosActivos(fA) !== 7 || po.etiquetaFiltros(fA) !== "Filtros · 7") F(`6 · «Filtros · N»: ${po.etiquetaFiltros(fA)}`);
  // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar») · el botón dice las dos cuentas con los chips de la casa («Ver 1.236
  // ✓ Comprar + 48 − Ajustar», EXPLORAR-PASADA §3): botonVer devuelve las cifras y el chip lo pone la hoja.
  { const v = po.botonVer(1236, 48), v0 = po.botonVer(1, 0); if (v.tipo !== "cuentas" || v.comprar !== "1.236" || v.ajustar !== "48" || v0.tipo !== "cuentas" || v0.ajustar !== null || po.botonVer(null).tipo !== "contando" || po.botonVer(0, 0).tipo !== "ninguno") F("6 · el botón «Ver N ✓ Comprar + M − Ajustar»"); }
  if (po.PORTAL_COPY.hoja.cortaNota !== "Estimado por zona; se mide al abrir sus detalles.") F("6 · la renta corta no dice «Estimado por zona; se mide al abrir sus detalles»");
  const hoja = codigo("src/app/explorar/hoja-filtros.tsx");
  // ⚠ ACTA (02-nov-2026, goal «Filtros v2 y negociar», tier EXPLORAR-NEGOCIAR) · el botón separa las dos cuentas («Ver 201 + 48 si negocias»); sin negociados es «Ver N deptos».
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 8): antes fijaba `contar(b)` con botonVer (Comprar + Ajustar) y la nota
  // de la renta corta solo al elegirla; ahora el panel cuenta las tres clases a cada toque (`contarTodos(b)`), el botón dice
  // «Ver N deptos» (PANEL_COPY.ver) y bajo el tipo de arriendo va siempre «La renta corta se estima por zona, no por depto.».
  if (!/const n = contarTodos\(b\);/.test(hoja) || !/data-explorar="ver-n" data-n=\{n \?\? undefined\}>\s*\{n == null \? PANEL_COPY\.contando : n === 0 \? PANEL_COPY\.ninguno : PANEL_COPY\.ver\(n\)\}/.test(hoja) || !/data-explorar="renta-corta">\{PANEL_COPY\.rentaCorta\}<\/button>\s*<\/div>\s*<p className="ex-nota" data-explorar="nota-corta">\{PANEL_COPY\.cortaPorZona\}<\/p>/.test(hoja)
    // ⚠ ACTA (02-dic-2026, Franco en celular v2.1, punto 9): con el perfil del chat puesto el panel cuenta sobre sus deptos
    // (contarPanel); sin perfil, contarPanel ES contarTodos (las tres clases), que es lo que esta regla fija.
    || !/contarTodos=\{contarPanel\}/.test(cli) || !/if \(!ids \|\| !perfil\) return contarTodos\(f\);/.test(cli) ||!/const a = contar\(f\), b = contarNegociados\(f\), c = contarNo\(f\);\s*return a == null \|\| b == null \|\| c == null \? null : a \+ b \+ c;/.test(cli)) F("6 · la hoja no cuenta «Ver N deptos» (las tres clases) a cada toque, o la renta corta va sin su línea");
  if (!/return u \? filtrar\(u, f\)/.test(cli)) F("6 · el número de la hoja no sale del universo cargado (filtrar)");

  // ── 7 · el universo ──
  try {
    const srv = require(join(RAIZ, "src/lib/explorar/portal-servidor")) as typeof import("../../../src/lib/explorar/portal-servidor");
    const fila = [PIN.avisoId, "Providencia", -33.42, -70.61, 79, 2, 2, 4591, 84, 142264, 865000, "usado", s - 100];
    const { admin, rpcs } = baseFalsa({}, { explorar_mapa: [fila, fila] });
    const u = await srv.universoDeLaNoche(admin, 20, 25, ahora);
    if (rpcs.length !== 1 || rpcs[0].nombre !== "explorar_mapa" || (rpcs[0].params.comunas as string[]).length !== (COMUNAS_DISPONIBLES as readonly string[]).length || rpcs[0].params.pie !== 20 || rpcs[0].params.plazo !== 25) F(`7 · la noche no sale de UN pedido a explorar_mapa con todo Gran Santiago: ${JSON.stringify(rpcs.map((r) => r.nombre))}`);
    if (u.length !== 2 || u[0].precioUF !== 4591 || u[0].condicion !== "usado" || u[0].tipologia !== "2D2B" || u[0].alta !== s - 100) F(`7 · el pin de la noche: ${JSON.stringify(u[0])}`);
    // Renta corta por zona: la clave str-pie-plazo, solo los Comprar, el ingreso guardado para el cap rate.
    const filaU = (id: string, combo: unknown) => ({ id, comuna: "Providencia", lat: -33.43, lng: -70.61, superficie_m2: 50, dormitorios: 1, banos: 1, precio_uf: 3000, arriendo_monto: 500000, evaluado_at: "2026-10-28T03:00:00Z", combo, pub_estado: null, pub_at: null, condicion: "usado", alta: s - 50 });
    const pesada = (id: string) => ({ id, comuna: "Providencia", lat: -33.43, lng: -70.61, superficie_m2: 50, dormitorios: 1, banos: 1, condicion: "usado", precio_uf: 3000 });
    const guardados: unknown[] = [];
    const { admin: a2, rpcs: r2 } = baseFalsa({}, {
      explorar_universo_liviano: (p: Record<string, unknown>) => ({ data: p.clave === "str-20-25" ? [filaU("A", null), filaU("B", null), filaU("C", { v: "COMPRAR", s: 70, f: 1000, i: 900000, at: "2026-10-28T10:00:00Z" })] : [], error: null }),
      explorar_filas_para_sonda: (p: Record<string, unknown>) => ({ data: (p.ids as string[]).map(pesada), error: null }),
      explorar_guardar_combos: (p: Record<string, unknown>) => { guardados.push(...(p.filas as unknown[])); return { data: 1, error: null }; },
    });
    const cuenta = { calculados: 0, ms: 0 };
    const str = await srv.universoCalculado(a2, { comunas: ["Providencia"], modalidad: "str", pie: 20, plazo: 25 }, ahora, cuenta, {
      cfg: { uf: UF, tasa: 4.2 }, zonas: async () => new Map([[1, { n: 5 } as never]]),
      sondaStr: (f) => (f.id === "A" ? { v: "COMPRAR", s: 80, f: 50000, i: 1_200_000 } : { v: "AJUSTA SUPUESTOS", s: 60, f: -1, i: 700_000 }),
    });
    if (str.map((p) => p.avisoId).join() !== "A,C" || str[0].arriendo !== 1_200_000 || cuenta.calculados !== 2) F(`7 · la renta corta por zona: ${JSON.stringify(str.map((p) => [p.avisoId, p.score, p.arriendo]))}, calculados ${cuenta.calculados}`);
    if (!r2.some((r) => r.nombre === "explorar_universo_liviano" && r.params.clave === "str-20-25") || guardados.length !== 2 || !guardados.every((g) => Object.keys((g as { combo: object }).combo).join() === "str-20-25")) F("7 · la renta corta no se guarda bajo su propia clave (str-pie-plazo) en combos");
    // ⚠ ACTA (02-nov-2026, goal de los cortes por statement_timeout) · UNA ZONA QUE FALLA hace fallar el pedido de esa comuna
    // sin guardar nada (antes se tomaba como zona vacía y los avisos quedaban 24 horas sin veredicto: Santiago, 5.394 el 02-nov),
    // y CON `diferir` la respuesta no espera al guardado (va después, sin competir con la comuna siguiente).
    // ⚠ ACTA (04-nov-2026, después de la caída de la base del 04-nov; goal de Fabrizio, tier EXPLORAR-TURNOS) · AL REVÉS: la
    // respuesta ESPERA al guardado (dentro del turno), así la comuna siguiente empieza cuando terminó el guardado de la anterior.
    // `diferir` se retiró.
    const guardadosZ: unknown[] = [];
    const { admin: a3 } = baseFalsa({}, {
      explorar_universo_liviano: () => ({ data: [filaU("A", null)], error: null }),
      explorar_filas_para_sonda: (p: Record<string, unknown>) => ({ data: (p.ids as string[]).map(pesada), error: null }),
      explorar_guardar_combos: (p: Record<string, unknown>) => { guardadosZ.push(...(p.filas as unknown[])); return { data: 1, error: null }; },
    });
    const lanzo = await srv.universoCalculado(a3, { comunas: ["Providencia"], modalidad: "str", pie: 20, plazo: 25 }, ahora, undefined, {
      cfg: { uf: UF, tasa: 4.2 }, zonas: async () => { throw new Error("canceling statement due to statement timeout"); },
      sondaStr: () => ({ v: "COMPRAR", s: 80, f: 1, i: 1 }),
    }).then(() => false, () => true);
    if (!lanzo || guardadosZ.length) F(`7 · una zona que falla no hace fallar el pedido (o se guardan avisos sin veredicto: ${guardadosZ.length})`);
    let liberar: (() => void) | null = null;
    const { admin: a4 } = baseFalsa({}, {
      explorar_universo_liviano: () => ({ data: [filaU("A", null)], error: null }),
      explorar_filas_para_sonda: (p: Record<string, unknown>) => ({ data: (p.ids as string[]).map(pesada), error: null }),
      explorar_guardar_combos: () => new Promise((ok) => { liberar = () => ok({ data: 1, error: null }); }),
    });
    const enCurso = srv.universoCalculado(a4, { comunas: ["Providencia"], modalidad: "str", pie: 20, plazo: 25 }, ahora, undefined, {
      cfg: { uf: UF, tasa: 4.2 }, zonas: async () => new Map([[1, { n: 5 } as never]]), sondaStr: () => ({ v: "COMPRAR", s: 80, f: 1, i: 1 }),
    });
    const antes = await Promise.race([enCurso.then(() => "respondio"), new Promise<"espera">((ok) => setTimeout(() => ok("espera"), 300))]);
    (liberar as (() => void) | null)?.();
    const pinesD = await Promise.race([enCurso, new Promise<null>((ok) => setTimeout(() => ok(null), 2000))]);
    if (antes !== "espera" || !pinesD || pinesD.length !== 1) F(`7 · la respuesta no espera al guardado (${antes}; ${pinesD?.length ?? "sin respuesta"} pines después de guardar)`);
    // ── 7b · EL MAPA A 25 AÑOS DESDE LA NOCHE (15-dic-2026, decisión de Fabrizio, opción «a» del recálculo) ──
    // Las tres clases salen de las columnas de 25 años de la noche en UN pedido (explorar_mapa_25), con la clave «pie-25»; el motor
    // solo calcula el «Conviene desde UF X» de los Ajustar que no lo tienen guardado; el que no llega a Comprar va a No conviene; y sin la
    // función en la base todo sigue por el cálculo de siempre (null).
    const enHora = new Date(ahora.getTime() - 3600_000).toISOString();
    const f25 = (id: string, clase: number, combo: unknown = null) => [id, "Providencia", -33.43, -70.61, 50, 1, 1, 3000, clase, clase === 2 ? null : 70, clase === 2 ? null : 1000, clase === 2 ? null : 500000, s - 10, 5, null, 3, clase === 1 ? combo : null, clase === 1 ? "2026-10-01T00:00:00Z" : null];
    const filas25 = [f25("A", 0), f25("B", 1, { v: "AJUSTA SUPUESTOS", s: 70, f: 1000, n: { d: 4, p: 2880, s: 72, f: 9000 }, at: enHora }), f25("C", 1), f25("D", 2)];
    const llamadas: Array<{ id: string; pie: number; combo: unknown }> = [];
    const guardados25: Array<{ aviso_id: string; combo: Record<string, unknown> }> = [];
    const base25 = (negocia: boolean) => baseFalsa({}, {
      explorar_mapa_25: (p: Record<string, unknown>) => ({ data: (p.comunas as string[]).length === 1 || (p.comunas as string[]).length === (COMUNAS_DISPONIBLES as readonly string[]).length ? filas25 : [], error: null }),
      explorar_filas_para_sonda: (p: Record<string, unknown>) => ({ data: (p.ids as string[]).map(pesada), error: null }),
      explorar_guardar_combos: (p: Record<string, unknown>) => { guardados25.push(...(p.filas as typeof guardados25)); return { data: 1, error: null }; },
    });
    const negFalso = (negocia: boolean) => ((c: { avisoId: string }, pie: number, _cfg: unknown, _a: unknown, _t: unknown, combo: unknown) => { llamadas.push({ id: c.avisoId, pie, combo }); return negocia ? { d: 6, p: 2820, s: 71, f: 5000 } : null; }) as never;
    const { admin: a25, rpcs: r25 } = base25(true);
    const n25 = await srv.nocheA25(a25, 20, undefined, ahora);
    if (!n25 || r25[0]?.nombre !== "explorar_mapa_25" || r25[0].params.clave !== "20-25" || r25[0].params.pie !== 20 || (r25[0].params.comunas as string[]).length !== (COMUNAS_DISPONIBLES as readonly string[]).length) F(`7b · el mapa a 25 años no sale de UN pedido a explorar_mapa_25 con la clave 20-25: ${JSON.stringify(r25.map((r) => [r.nombre, r.params.clave]))}`);
    if (n25 && (n25.pines.map((p) => p.avisoId).join() !== "A" || n25.ajustar.map((a) => a.pin.avisoId).join() !== "B,C" || n25.noConviene.map((p) => p.avisoId).join() !== "D" || n25.noConviene[0].score !== null)) F(`7b · las tres clases a 25 años: ${JSON.stringify(n25 && [n25.pines.length, n25.ajustar.length, n25.noConviene.length])}`);
    const cuenta25 = { calculados: 0, ms: 0 };
    const capa = await srv.capaA25(a25, { pie: 30, comuna: "Providencia" }, ahora, cuenta25, { cfg: { uf: UF, tasa: 4.2 }, negociarLtr: negFalso(true) });
    const sondas = r25.filter((r) => r.nombre === "explorar_filas_para_sonda").flatMap((r) => r.params.ids as string[]);
    if (!capa || sondas.join() !== "C" || llamadas.map((l) => l.id).join() !== "C") F(`7b · el motor no calcula SOLO los Ajustar sin descuento guardado (leyó ${sondas.join() || "nada"}, calculó ${llamadas.map((l) => l.id).join() || "nada"})`);
    const l0 = llamadas[0] as { pie: number; combo: { plazo?: number; tasa?: unknown; alPublicado?: unknown } } | undefined;
    if (!l0 || l0.pie !== 30 || l0.combo.plazo !== 25 || l0.combo.tasa !== null || l0.combo.alPublicado !== "AJUSTA SUPUESTOS") F(`7b · el descuento no se calcula a 25 años con el pie pedido y el veredicto de la noche: ${JSON.stringify(l0)}`);
    if (!r25.some((r) => r.nombre === "explorar_mapa_25" && r.params.clave === "30-25" && (r.params.comunas as string[]).join() === "Providencia")) F("7b · la capa de una comuna no pide solo esa comuna con su clave (30-25)");
    if (!capa || capa.negociados.map((p) => p.avisoId).join() !== "B,C" || capa.negociados[0].neg.d !== 4 || capa.negociados[1].neg.d !== 6 || capa.noConviene.length !== 0) F(`7b · la capa a 25 años: ${JSON.stringify(capa && [capa.negociados.map((p) => [p.avisoId, p.neg.d]), capa.noConviene.length])}`);
    if (guardados25.length !== 1 || guardados25[0].aviso_id !== "C" || Object.keys(guardados25[0].combo).join() !== "30-25" || (guardados25[0].combo["30-25"] as { n?: { d: number } }).n?.d !== 6 || cuenta25.calculados !== 1) F(`7b · lo calculado no se guarda bajo «30-25» con su descuento (${JSON.stringify(guardados25)})`);
    llamadas.length = 0; guardados25.length = 0;
    const { admin: a25b } = base25(false);
    const capaNo = await srv.capaA25(a25b, { pie: 20, comuna: "Providencia" }, ahora, undefined, { cfg: { uf: UF, tasa: 4.2 }, negociarLtr: negFalso(false) });
    if (!capaNo || capaNo.negociados.map((p) => p.avisoId).join() !== "B" || capaNo.noConviene.map((p) => p.avisoId).join() !== "C" || capaNo.noConviene[0].score !== null) F(`7b · el Ajustar que no llega a Comprar no va a No conviene: ${JSON.stringify(capaNo && [capaNo.negociados.length, capaNo.noConviene.map((p) => p.avisoId)])}`);
    const faltante = baseFalsa({}, { explorar_mapa_25: () => ({ data: null, error: { code: "PGRST202", message: "Could not find the function public.explorar_mapa_25" } }) });
    if ((await srv.nocheA25(faltante.admin, 20, undefined, ahora)) !== null || (await srv.capaA25(faltante.admin, { pie: 20, comuna: "Providencia" }, ahora)) !== null) F("7b · sin la función en la base, el mapa a 25 años no vuelve al cálculo de siempre (debe dar null)");
    const roto = baseFalsa({}, { explorar_mapa_25: () => ({ data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } }) });
    if (await srv.nocheA25(roto.admin, 20, undefined, ahora).then(() => true, () => false)) F("7b · un corte de la base a 25 años se toma como «sin la función» (debe fallar, no esconderse)");
    if (srv.claveComboPortal("ltr", 15, 20) !== "15-20") F("7 · la clave de renta larga cambió (pisaría lo calculado por el pop-up)");
  } catch (e) {
    F(`7 · el universo explotó: ${(e as Error).message}`);
  }
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 10): antes fijaba que pie 30 a 25 años salía de la noche; ahora la noche
  // es solo a 30 años (pie 20 o 30, explorar_mapa_todos) y pie 20/30 a 25 años va por el cálculo por comuna.
  // ⚠ ACTA 15-dic-2026 (decisión de Fabrizio, opción «a» del recálculo): a 25 años con pie 20 o 30 vuelve a salir de la noche (las
  // columnas de 25 años, explorar_mapa_25); el «Conviene desde UF X» de sus Ajustar sigue por comuna (capaA25, §7b). 20 años, no.
  if (!po.universoDeLaNoche({ modalidad: "ltr", pie: 30, plazo: 30 }) || !po.universoDeLaNoche({ modalidad: "ltr", pie: 20, plazo: 30 }) || !po.universoDeLaNoche({ modalidad: "ltr", pie: 30, plazo: 25 }) || !po.universoDeLaNoche({ modalidad: "ltr", pie: 20, plazo: 25 }) || po.universoDeLaNoche({ modalidad: "ltr", pie: 20, plazo: 20 }) || po.universoDeLaNoche({ modalidad: "ltr", pie: 20, plazo: 25, tasa: 4.5 }) || po.universoDeLaNoche({ modalidad: "str", pie: 20, plazo: 30 }) || po.universoDeLaNoche({ modalidad: "ltr", pie: 15, plazo: 30 })) F("7 · qué sale de la noche y qué se calcula");
  // 7b · el navegador: la capa de cada comuna a 25 años trae sus No conviene y se suman a los de la noche sin repetir; la ruta usa la
  // capa a 25 años antes que el cálculo de la comuna entera.
  { const pn = (id: string) => ({ ...PIN, avisoId: id });
    const u = po.noConCapa([pn("x"), pn("y")], [pn("y"), pn("z")]);
    if (u.map((p) => p.avisoId).join() !== "x,y,z" || po.noConCapa([pn("x")], undefined).length !== 1) F("7b · los No conviene de la capa no se suman a los de la noche (o se repiten)"); }
  if (!/noConCapa\(u\.no, capaDeLaNoche\(filtros\) \? undefined : capasCalc\[claveUniverso\(filtros\)\]\?\.no\)/.test(cli) || !/setCapasCalc\(\(cs\) => agregarCapa\(cs, clave, comuna, negs, no\)\)/.test(cli) || !/const no = d\.noConviene \? noDe\(d\.noConviene\) : \[\];/.test(cli)) F("7b · el navegador no suma a No conviene los Ajustar de la capa a 25 años");
  { const ruta = codigo("src/app/api/explorar/negociar/route.ts");
    if (!/const a25 = plazo === 25 && tasa == null && \(PIES_NOCHE as readonly number\[\]\)\.includes\(pie\)\s*\? await capaA25\(admin, \{ pie, comuna: comunas\[0\] \}/.test(ruta) || !/= a25 \?\? await universoYCapaCalculados\(/.test(ruta) || !/noConviene: compactar\(noConviene\)/.test(ruta)) F("7b · la ruta de la capa no usa la noche a 25 años antes del cálculo de la comuna entera, o no devuelve los No conviene"); }
  { const cache = codigo("src/lib/explorar/portal-cache.ts");
    if (!/const a25 = plazo === 25 \? await nocheA25\(admin, pie\) : null;\s*if \(a25\) return \{ n, universo: compactar\(a25\.pines\), negociados: null \};/.test(cache) || !/noConvieneDeSello\(n, pie, plazo >= 30 \? 30 : 25\)/.test(cache) || !/return compactar\(a25 \? a25\.noConviene : \[\]\);/.test(cache)) F("7b · la caché de la noche no lee los Comprar y los No conviene a 25 años de explorar_mapa_25"); }
  // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar») · la noche sale de respuestaDeLaNoche (portal-cache.ts), que lee el
  // universo de la misma caché y, con capa, los − Ajustar en el mismo pedido (EXPLORAR-PASADA §3).
  // ⚠ ACTA (03-nov-2026, «una sola caché, con una sola edad») · respuestaDeLaNoche lee la noche con nocheExplorar (el universo y la
  // capa juntos, en una entrada por sello: EXPLORAR-PASADA §9), con el sello que trae el pedido. La caché ya no es «diez minutos por
  // entrada» sino un sello de diez minutos (sello-noche.ts) y su entrada, que no cambia mientras el sello vale.
  const cacheSrc = codigo("src/lib/explorar/portal-cache.ts");
  // ⚠ ACTA 26-nov-2026 (entrega 2 › A, el pedido partido): la noche viaja en dos partes —sin `parte`, ✓ Comprar y − Ajustar; con `parte=no`, los No conviene—; la regla de esta línea no cambia, solo la forma de la llamada (lleva `parte`).
  if (!/if \(esDeLaNoche\(q\)\) \{\s*(?:\/\/[^\n]*\n\s*)?return NextResponse\.json\(await respuestaDeLaNoche\(pie, plazo, \{ sello: sp\.get\("s"\), parte: parteDelPedido\(sp\) \}\)/.test(ruta) || !/= \(p, z, s, parte\) => nocheExplorar\(p, z, s, FUENTES, parte\),/.test(cacheSrc) || !/comunas\.length === 0 \|\| comunas\.length > MAX_COMUNAS_POR_PEDIDO/.test(ruta)) F("7 · la API no sirve la noche de la caché, o calcula sin acotar por comuna");
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 11): antes fijaba UNA entrada («explorar-noche-v2»); ahora la noche va
  // en dos entradas de unstable_cache —nocheDeSello sin los No conviene y noConvieneDeSello— porque juntas pasaban de 2 MB. Las dos
  // con la vida del sello, y nocheCompleta las lee juntas.
  // ⚠ ACTA 15-dic-2026 (decisión de Fabrizio, opción «a» del recálculo): antes los No conviene se pedían solo a 30 años; ahora también a
  // 25 (de explorar_mapa_25), con el plazo en la llave de su entrada.
  if (!/const nocheDeSello = unstable_cache\([\s\S]*?\["explorar-noche-v\d+"\],\s*\{ revalidate: VIDA_SELLO_S \* 2 \},\s*\);/.test(cacheSrc) || !/const noConvieneDeSello = unstable_cache\([\s\S]*?\["explorar-noche-no-v\d+"\],\s*\{ revalidate: VIDA_SELLO_S \* 2 \},\s*\);/.test(cacheSrc)
    || !/Promise\.all\(\[\s*parte !== "no" \? nocheDeSello\(n, pie, plazo\) : Promise\.resolve\(null\),\s*parte !== "base" && plazo >= 25 \? noConvieneDeSello\(n, pie, plazo >= 30 \? 30 : 25\)/.test(cacheSrc) || !/export const VENTANA_SELLO_S = 600;/.test(codigo("src/lib/explorar/sello-noche.ts"))) F("7 · el universo de la noche no queda en caché diez minutos (en sus dos entradas)");
  // LA FORMA DE LA RESPUESTA (28-oct-2026, cazado en el QA: la noche esparcía el universo en la raíz y pisaba su tabla de
  // comunas; el navegador leía `universo` y el mapa decía «0 convienen»). Las dos ramas arman RespuestaUniverso y el
  // navegador lee eso; y lo compacto ida y vuelta por JSON da los mismos pines.
  // ⚠ ACTA (03-nov-2026) · la rama de la noche la arma respuestaDeLaNoche: `universo` con su tabla y, aparte, `negociados`.
  // ⚠ ACTA (03-nov-2026, «una sola caché») · el universo sale de la noche leída (`noche.universo`).
  // ⚠ ACTA (04-nov-2026, después de la caída de la base; tier EXPLORAR-TURNOS) · la rama calculada lee RespuestaUniverso por la cola
  // de a una comuna (`recalcularEnCola<RespuestaUniverso>`, que hace el `res.json()`); la de la noche, como siempre.
  if (!/Promise<RespuestaUniverso> \{/.test(cacheSrc) || !/clave: claveUniverso\(q\), comunas: \[\], universo: o\.sinCifras \? universoSinCifras\(noche\.universo\) : noche\.universo,/.test(cacheSrc) || /\.\.\.u[,}]/.test(ruta + cacheSrc) || (cli.match(/\(await res\.json\(\)\) as RespuestaUniverso;/g) ?? []).length !== 2 || !/const asegurarNoConviene = useCallback\([\s\S]{0,900}?\(await res\.json\(\)\) as RespuestaUniverso;[\s\S]{0,200}?no: noDe\(d\.noConviene\)/.test(cli) || (cli.match(/await recalcularEnCola<RespuestaUniverso>\(\{/g) ?? []).length !== 1 || (cli.match(/descompactar\(d\.universo\)/g) ?? []).length !== 2) F("7 · la respuesta del universo no tiene la forma que lee el navegador (`universo` con su tabla de comunas)");
  try {
    const srv = require(join(RAIZ, "src/lib/explorar/portal-servidor")) as typeof import("../../../src/lib/explorar/portal-servidor");
    const ida = JSON.parse(JSON.stringify(srv.respuestaUniverso([PIN, { ...PIN, avisoId: "z9", comuna: "Ñuñoa" }], { modalidad: "ltr", pie: 15, plazo: 20, comunas: ["Providencia"] })));
    const vuelta = po.descompactar(ida.universo);
    if (vuelta.length !== 2 || vuelta[1].comuna !== "Ñuñoa" || vuelta[0].precioUF !== PIN.precioUF || vuelta[0].condicion !== "usado" || ida.clave !== "ltr-15-20") F(`7 · el universo compacto no vuelve igual por JSON: ${JSON.stringify(vuelta[1])}`);
  } catch (e) {
    F(`7 · la respuesta del universo explotó: ${(e as Error).message}`);
  }
  const sql = leer("supabase/migrations/20261028_explorar_portal.sql");
  if (!/create or replace function public\.explorar_mapa\(/.test(sql) || !/returns jsonb/.test(sql) || !/revoke execute on function public\.explorar_mapa\(/.test(sql) || !/= 'COMPRAR'\s*\) u;/.test(sql) || !/ae\.arriendo_sospechoso is not true/.test(sql)) F("7 · explorar_mapa no es un jsonb del mismo universo, solo Comprar y solo para el service role");

  // ── 8 · el pin con zoom ──
  if (po.flujoCorto(142264) !== "+$142 mil" || po.flujoCorto(-22100) !== "−$22 mil" || po.flujoCorto(400) !== "+$400") F(`8 · el flujo del pin: ${po.flujoCorto(142264)} / ${po.flujoCorto(-22100)} / ${po.flujoCorto(400)}`);
  if (po.textoPin({ flujo: 1, alta: s - 60 }, { analizado: true, ahora }).texto !== "✓ En tu cuenta" || po.textoPin({ flujo: 142264, alta: s - 3600 }, { analizado: false, ahora }).texto !== "Nuevo hoy" || po.textoPin({ flujo: 142264, alta: s - 2 * 86400 }, { analizado: false, ahora }).texto !== "+$142 mil") F("8 · lo que dice el pin: «✓ En tu cuenta», «Nuevo hoy» o el flujo");
  if (po.esNuevoHoy({ alta: s - 86401 }, ahora) || !po.esNuevoHoy({ alta: s - 86000 }, ahora)) F("8 · «Nuevo hoy» no son las últimas 24 horas");
  const mapa = codigo("src/app/explorar/mapa-explorar.tsx");
  // ⚠ ACTA (30-oct-2026, goal del recorrido real de Fabrizio), punto 9) · el elegido toma el color del tema (tinta en claro, papel en oscuro).
  // ⚠ ACTA (03-nov-2026, goal «la pasada real de /explorar», «Rojo en ningún pin») · con zoom, el texto del pin sobre el color de su
  // clase: tinta el analizado, azul ✓ Comprar el resto; el elegido, el mismo color más grande (EXPLORAR-PASADA §5). Antes: el
  // analizado en azul, el resto en rojo y el elegido en tinta.
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 6): antes fijaba marcadores de Google con textoPin («✓ En tu cuenta»,
  // «Nuevo hoy», el flujo) y el analizado en tinta; ahora la capa es un canvas: lejos (zoom < ZOOM_CIFRAS) grupos y puntos, cerca
  // la cifra de cada depto, que el cliente arma con textoCifraPin (el precio por defecto, o la barra que se movió) y el mapa compone
  // con el zoom de Google. Sin «✓ En tu cuenta» ni «Nuevo hoy» como etiqueta.
  const capaSrc = codigo("src/lib/explorar/capa-canvas.ts");
  if (!/texto: textoCifraPin\(p, clase, filtros\.cifra, uf, sinCuenta\)/.test(cli) || !/items=\{items\}/.test(cli) || !/componerCapa\(itemsRef\.current, \{\s*zoom, elegido: selRef\.current,/.test(mapa)
    // ⚠ ACTA 26-nov-2026 (revisión del preview, cambio 1): antes fijaba dos distancias (grupos bajo ZOOM_CIFRAS = 15, cifras desde 15);
    // ahora son tres: hasta 12 grupos negros con número, de 13 a 15 puntos de color sin precio (ZOOM_PUNTOS = 13) y desde 16 el precio
    // (ZOOM_CIFRAS = 16). Se fija en el código y en la función pura: a zoom 14 todo es punto, a 12 los cercanos van en un grupo.
    || !/if \(o\.zoom >= ZOOM_PUNTOS && o\.zoom < ZOOM_CIFRAS\) \{/.test(capaSrc) || !/\} else if \(o\.zoom < ZOOM_PUNTOS\) \{/.test(capaSrc) || !/export const ZOOM_PUNTOS = 13;/.test(capaSrc) || !/export const ZOOM_CIFRAS = 16;/.test(capaSrc) || /textoPin\(/.test(cli + mapa)) F("8 · el mapa no muestra grupos lejos, puntos a media distancia y la cifra de cada pin de cerca (textoCifraPin)");
  try {
    const cc = require(join(RAIZ, "src/lib/explorar/capa-canvas")) as typeof import("../../../src/lib/explorar/capa-canvas");
    const items = Array.from({ length: 12 }, (_, i) => ({ id: `z${i}`, lat: -33.43 + i * 0.00002, lng: -70.61, clase: "comprar" as const, texto: "UF 2.800", puntaje: 70 }));
    const comp = (zoom: number) => cc.componerCapa(items, { zoom, elegido: null, aPixel: (lat, lng) => { const w = (require(join(RAIZ, "src/lib/explorar/explorar")) as typeof import("../../../src/lib/explorar/explorar")).proyectar(lat, lng, zoom); const o = (require(join(RAIZ, "src/lib/explorar/explorar")) as typeof import("../../../src/lib/explorar/explorar")).proyectar(-33.43, -70.61, zoom); return { x: 200 + w.x - o.x, y: 200 + w.y - o.y }; }, ancho: (t) => t.length * 7, vista: { w: 400, h: 400 } });
    const z14 = comp(14), z12 = comp(12), z16 = comp(16);
    if (z14.length !== 12 || z14.some((d) => d.tipo !== "punto") || !z12.some((d) => d.tipo === "grupo") || !z16.some((d) => d.tipo === "etiqueta")) F(`8 · las tres distancias no dibujan grupos (12), puntos (14) y cifras (16): ${[z12, z14, z16].map((z) => z.map((d) => d.tipo[0]).join("")).join(" / ")}`);
  } catch (e) {
    F(`8 · la capa explotó: ${(e as Error).message}`);
  }
  // ⚠ ACTA 25-nov-2026 (mapa con todos los deptos, decisión 6): antes la marca era `tocado.current`; con el canvas `tocado` es la
  // función de capa-canvas.ts que dice qué se tocó, y la marca de «la persona movió el mapa» pasó a `tocadoRef`. Misma regla.
  // ⚠ ACTA 26-nov-2026 (revisión del preview, cambio 4): se retira «Buscar en esta zona» (el botón que aparecía al mover el mapa): no
  // hay zonaPendiente ni data-explorar="buscar-zona", y nadie le pasa onMovido al mapa. Queda el negativo, y que la zona que llega
  // en la URL siga filtrando.
  // ⚠ ACTA (27-nov-2026, la asesoría en el mapa, decisión de Fabrizio «la burbuja aparece cuando ya miró deptos»): el cliente vuelve a
  // escuchar el movimiento del mapa SOLO para contar movimientos con la asesoría habilitada (la burbuja), nunca para una zona. Esa
  // única forma se quita antes de buscar; cualquier otro onMovido sigue en rojo.
  // ACTA v2.1 (02-dic-2026): el contador de «ya miró» se retiró, así que ya no hay excepción: ningún onMovido en el cliente.
  if (/zonaPendiente|buscar-zona|onMovido=/.test(cli)) F("8 · vuelve «Buscar en esta zona» (o el cliente vuelve a escuchar el movimiento del mapa)");
  {
    const conZona = po.portalDeUrl(new URLSearchParams(po.urlDePortal({ ...G, zona: [-33.45, -70.62, -33.42, -70.6] }))).filtros;
    const dentroZ = { ...PIN, avisoId: "zd", lat: -33.43, lng: -70.61 }, fueraZ = { ...PIN, avisoId: "zf", lat: -33.5, lng: -70.7 };
    if (po.filtrar([dentroZ, fueraZ], conZona).map((p) => p.avisoId).join() !== "zd") F("8 · la zona que viene en la URL ya no filtra");
  }

  // ── 9 · el plan donde se usa ──
  const lp = po.lineaPlan(3, false);
  const esperado = `Llevas 3 este mes. Con el Plan Franco, ${PLAN_ANALISIS_MES} al mes por $${PLAN_PRECIO_CLP.toLocaleString("es-CL")}.`;
  if (po.lineaPlan(2, false) !== null || lp?.texto !== esperado || lp.href !== RUTA_PLAN || po.lineaPlan(5, true) !== null || po.lineaPlan(4, false)?.texto.startsWith("Llevas 4") !== true) F(`9 · la línea del plan: ${JSON.stringify([po.lineaPlan(2, false), lp, po.lineaPlan(5, true)])}`);
  if (esperado !== "Llevas 3 este mes. Con el Plan Franco, 20 al mes por $39.990.") F(`9 · el plan no es 20 al mes por $39.990: ${esperado}`);
  try {
    const srv = require(join(RAIZ, "src/lib/explorar/portal-servidor")) as typeof import("../../../src/lib/explorar/portal-servidor");
    const { admin, filtros } = baseFalsa({ analisis: [{ id: "x", user_id: "u1" }] });
    await srv.analisisDesdeExplorar(admin, "u1", ahora);
    const gte = filtros.find((f) => f[0] === "analisis" && f[1] === "gte");
    if (!filtros.some((f) => f[0] === "analisis" && f[2] === "input_data->origenAviso->>desde" && f[3] === "explorar") || !gte || Math.abs(Date.parse(String(gte[3])) - (ahora.getTime() - 30 * 864e5)) > 1000) F("9 · la cuenta del plan no son los informes desde Explorar de los últimos 30 días");
  } catch (e) {
    F(`9 · la cuenta del plan explotó: ${(e as Error).message}`);
  }
  if (!/planLinea=\{plan\}/.test(cli) || !/const plan = lineaPlan\(cuenta\.explorarEnMes, cuenta\.suscrito\);/.test(cli)) F("9 · el pop-up de Explorar no lleva la línea del plan");
  if (!/\{planLinea && <EnlaceCarga href=\{planLinea\.href\} className="wz-modal-nota-enlace" data-modal-plan>\{planLinea\.texto\}<\/EnlaceCarga>\}/.test(codigo("src/components/guia/AvisoAntesDeAnalizar.tsx"))) F("9 · el pop-up no dibuja la línea del plan con su enlace (sin frenar: es una nota)");

  // ── 10 · la medición ──
  const E = po.EVENTOS_PORTAL;
  if ([E.vista, E.filtro, E.pin, E.guardar, E.avisame, E.analiza, E.planVisto].join() !== "explorar_vista,explorar_filtro,explorar_pin,explorar_guardar,explorar_avisame,explorar_analiza,explorar_plan_visto") F("10 · los nombres de los eventos");
  const props = po.propsDeFiltros(fA, "flujo");
  if (props.orden !== "flujo" || props.modalidad !== "str" || props.pie !== 30 || JSON.stringify(props.comunas) !== '["Ñuñoa","Santiago"]' || props.global !== false) F(`10 · «explorar_vista» no lleva los filtros y el orden: ${JSON.stringify(props)}`);
  if (!/posthog\?\.capture\(EVENTOS_PORTAL\.vista, \{ \.\.\.propsDeFiltros\(f, o\), n, fuente \}\)/.test(cli) || !/posthog\?\.capture\(EVENTOS_PORTAL\.filtro, \{ cambiados,/.test(cli) || !/posthog\?\.capture\(EVENTOS_PORTAL\.pin,/.test(cli) || !/posthog\?\.capture\(EVENTOS_PORTAL\.planVisto,/.test(cli)) F("10 · el navegador no deja explorar_vista, explorar_filtro, explorar_pin o explorar_plan_visto");
  if (!/void capturarServidor\(eventoPortalVista\(\{ userId: user\.id, filtros, orden, n, robot: robotDeVisita\(headers\(\)\.get\("user-agent"\), headers\(\)\), llegada: llegadaDeExplorar\(sp\.get\("desde"\)\) \}\)\)/.test(pag)) F("10 · la página no deja «explorar_vista» al entrar");
  if (!/eventoPortal\(EVENTOS_PORTAL\.guardar,/.test(codigo("src/app/api/explorar/guardados/route.ts")) || !/eventoPortal\(EVENTOS_PORTAL\.avisame,/.test(rAv)) F("10 · guardar y «Avísame» no dejan su evento");
  if (!/if \(desdeExplorar\) waitUntil\(capturarServidor\(eventoExplorarAnaliza\(/.test(codigo("src/app/api/semanal/analizar-str/route.ts")) || !/if \(desdeExplorar\) \{\s*waitUntil\(capturarServidor\(eventoExplorarAnaliza\(/.test(codigo("src/app/api/lo-que-sigue/guia/analizar/route.ts"))) F("10 · analizar desde Explorar (renta larga o corta) no deja «explorar_analiza»");
  if (po.filtrosCambiados(G, fA).join() !== "comunas,tipologia,precio,pie_plazo,modalidad,flujo,publicados") F(`10 · qué cambió: ${po.filtrosCambiados(G, fA).join()}`);

  // ── 11 · los guardados en el dashboard ──
  const dg = (id: string, o: Partial<gu.DeptoGuardado> = {}): gu.DeptoGuardado => ({ avisoId: id, comuna: "Providencia", m2: 79, tipologia: "2D2B", condicion: "usado", precioUF: 4591, veredicto: "COMPRAR", score: 84, flujo: 142264, arriendo: 865000, activo: true, informeId: null, ...o });
  const tab = gu.tablaComparacion([dg("a"), dg("b", { precioUF: 3000, flujo: -1000 })], UF);
  // ⚠ ACTA 15-dic-2026 (paso 6 del recorrido, puntos 2 y 3): la fila «Flujo mensual» pasa a «Te sobran o pones al mes» y el valor dice
  // «Pones $1.000» / «Te sobran $142.000», a miles, sin signo.
  if (tab.map((f) => f.dato).join() !== "Depto,Precio,UF por m²,Veredicto,Te sobran o pones al mes,Rinde al año (bruto),Arriendo estimado" || tab[1].valores.join() !== "UF 4.591,UF 3.000" || tab[4].valores[1] !== "Pones $1.000" || tab[4].valores[0] !== "Te sobran $142.000") F(`11 · la tabla de «Comparar»: ${JSON.stringify(tab)}`);
  if (gu.COMPARAR_MIN_GUARDADOS !== 2 || gu.COMPARAR_MAX_GUARDADOS !== 4 || gu.lineaGuardado(dg("x", { activo: false })) !== "Ya no está publicado") F("11 · los topes de «Comparar» o el aviso dado de baja");
  try {
    const { GuardadosCasa } = require(join(RAIZ, "src/app/dashboard/guardados-casa")) as typeof import("../../../src/app/dashboard/guardados-casa");
    const h = dibujar(createElement(GuardadosCasa as unknown as FC<Record<string, unknown>>, { inicial: [dg("a"), dg("b")], uf: UF }));
    if (!/data-casa="guardados"/.test(h) || !texto(h).includes("Guardados") || !/data-casa="guardados-comparar"/.test(h) || (h.match(/data-casa="guardado"/g) ?? []).length !== 2) F("11 · el dashboard no muestra la fila «Guardados» con sus deptos y «Comparar»");
    if (dibujar(createElement(GuardadosCasa as unknown as FC<Record<string, unknown>>, { inicial: [], uf: UF })) !== "") F("11 · sin guardados la fila aparece igual");
  } catch (e) {
    F(`11 · la fila «Guardados» explotó: ${(e as Error).message}`);
  }
  if (!/<GuardadosCasa inicial=\{guardados\} uf=\{cfgGuia\?\.uf \?\? null\} \/>/.test(codigo("src/app/dashboard/page.tsx"))) F("11 · el dashboard no monta «Guardados»");
  if (!/explorar_guardados/.test(sql) || !/primary key \(user_id, aviso_id\)/.test(sql) || !/alter table public\.explorar_guardados enable row level security/.test(sql)) F("11 · la tabla de guardados no es una por persona y aviso, con RLS");

  // ── 12 · el primer pintado liviano ──
  if (!/const MapaExplorar = dynamic\(\(\) => import\("\.\/mapa-explorar"\), \{ ssr: false/.test(cli) || !/cuandoLaPaginaEsteQuieta\(\(\) => \{\s*setMapaListo\(true\);\s*if \(universoDeLaNoche\(inicial\.filtros\)\) void asegurar\(inicial\.filtros\);/.test(cli)) F("12 · el mapa o el universo de la noche no esperan a la página quieta");
  if (!/vivo\.current = true;\s*if \(!universoDeLaNoche\(inicial\.filtros\)\) void asegurar\(inicial\.filtros\);\s*const cancelar = cuandoLaPaginaEsteQuieta\(/.test(cli)) F("12 · el universo de la noche se pide antes de la página quieta (compite con el LCP)");
  // ⚠ ACTA 27-nov-2026 (opciones A y C): la página precarga Maps desde el HTML (se baja con prioridad baja, no se ejecuta) y el cliente
  // lo pide con la página quieta, junto con el código del mapa; lo fija EXPLORAR §5. Acá: que nada lo EJECUTE en el primer pintado.
  if (/loadGoogleMaps|maps\.googleapis/.test(pag + codigo("src/lib/explorar/portal.ts")) || (cli.match(/loadGoogleMaps\(\)/g) ?? []).length !== 1) F("12 · Google Maps entra al primer pintado");
  if (/universo=|pines=\{/.test(pag)) F("12 · la página manda los pines en el HTML (rompe el LCP)");
  if (!/<img src=\{MAPA_QUIETO_M\} alt="" width=\{560\} height=\{426\} fetchPriority="high"/.test(pag)) F("12 · falta el mapa quieto incrustado (el LCP del teléfono)");
  // EN EL MISMO CUADRO QUE EL PRIMER PINTADO (28-oct-2026, medido en producción): con decoding="async" el mapa quieto se pintaba
  // 11 ms después del FCP y Lighthouse le sumaba al LCP el JS que arrancaba entremedio (2,54 s de mediana).
  if (!/<img src=\{MAPA_QUIETO_M\} alt="" width=\{560\} height=\{426\} fetchPriority="high" decoding="sync" \/>/.test(pag)) F("12 · el mapa quieto se decodifica aparte (se pinta un cuadro después del primer pintado y el LCP sube)");
  // EL ESQUELETO NO ESPERA LA CUENTA (28-oct-2026, medido en producción: esperando perfil, saldo, guardados, informes y el número
  // antes de mandar el HTML, el LCP del teléfono daba 2,53 s de mediana con 1,3 s de «load delay»). La página manda el esqueleto
  // con el mapa quieto apenas valida la sesión; la cuenta y el número llegan en el mismo pedido, dentro de Suspense.
  // ⚠ ACTA (29-oct-2026, goal «puerta E», mockup docs/puerta-b-mockups/6-puerta-e.html) · dos ramas dentro del MISMO Suspense: con
  // cuenta ExplorarConDatos, sin cuenta ExplorarAbierto (el número de la noche). Ninguna espera antes del esqueleto.
  const cuerpoPagina = pag.slice(pag.indexOf("export default async function ExplorarPage"), pag.indexOf("async function ExplorarAbierto"));
  // ⚠ ACTA (30-oct-2026, goal del recorrido real de Fabrizio) · el esqueleto ya no lleva la línea de los supuestos: no recibe nada.
  if (!cuerpoPagina || /cuentaPortal\(|universoDeLaNocheCacheado\(|await Promise\.all/.test(cuerpoPagina) || !/<Suspense fallback=\{<EsqueletoExplorar \/>\}>\s*\{user \? <ExplorarConDatos consulta=\{consulta\} user=\{user\} \/> : <ExplorarAbierto consulta=\{consulta\} \/>\}\s*<\/Suspense>/.test(cuerpoPagina)) F("12 · la página espera la cuenta antes de mandar el mapa quieto (el LCP)");
  // UNA SOLA IMAGEN, PRIMERA EN EL HTML (28-oct-2026, candidatos a LCP medidos en Chromium: el header se pintaba antes y el mapa
  // quieto un cuadro después, o se pintaba en el esqueleto y se quitaba al llegar el cliente). La capa va en la página, antes del
  // header, y ni el esqueleto ni el cliente la dibujan.
  const iCapa = cuerpoPagina.indexOf("{mapaQuieto}"), iHead = cuerpoPagina.indexOf("<HeaderFranco");
  if ((pag.match(/\{mapaQuieto\}/g) ?? []).length !== 1 || iCapa < 0 || iHead < 0 || iCapa > iHead || /mapaQuieto|MAPA_QUIETO/.test(codigo("src/app/explorar/esqueleto.tsx") + cli)) F("12 · el mapa quieto no es una sola capa antes del header (se repite, se reemplaza o va después)");
  if (!/\.ex-mapa-quieto \{ position: absolute; inset: 0; grid-row: 2; grid-column: 1; z-index: 2;/.test(leer("src/app/explorar/explorar.css")) || !/\.ex-pagina \{ position: relative;/.test(leer("src/app/explorar/explorar.css"))) F("12 · la capa del mapa quieto no queda detrás del header y la fila de arriba y encima del mapa real");
  // NUNCA A PANTALLA COMPLETA (28-oct-2026, medido en producción): Chrome toma por fondo una imagen que cubre todo el viewport y
  // no la cuenta como LCP; con la capa sobre la página entera el LCP pasó a una tesela de Google (10,1 s de mediana). La capa va
  // en la fila de abajo del header, y la página es una grilla de dos filas: el header y lo de abajo.
  if (!/\.ex-pagina \{[^}]*display: grid; grid-template-rows: auto minmax\(0, 1fr\); grid-template-columns: minmax\(0, 1fr\);/.test(leer("src/app/explorar/explorar.css")) || /\.ex-mapa-quieto \{[^}]*grid-row: 1/.test(leer("src/app/explorar/explorar.css"))) F("12 · el mapa quieto cubre la pantalla entera (Chrome no lo cuenta como LCP)");
  // EL 404 SIN next/link (28-oct-2026, medido en producción): el not-found raíz viaja en el payload de toda página, y su referencia
  // a next/link —que /explorar no usa por su cuenta— se resolvía con los chunks de la landing: 30 kB de JS antes del primer
  // pintado. Ni el `<Link>` ni el `href` de FrancoLogo (que adentro es un `<Link>`).
  // LA PÁGINA CON LA FUENTE DE LA INTERFAZ (29-oct-2026, medido en producción por bisección): el mapa quieto cuelga directo de
  // la página, y con la fuente del <body> (IBM Plex) Chrome bajaba sus 40 kB para la línea de la imagen antes del pintado.
  if (!/\.ex-pagina \{[^}]*font-family: var\(--font-ui\)/.test(leer("src/app/explorar/explorar.css"))) F("12 · la página hereda la IBM Plex del <body> (el mapa quieto la hace bajar antes del primer pintado)");
  const nf = codigo("src/app/not-found.tsx");
  if (!nf || /from "next\/link"/.test(nf) || /<FrancoLogo[^>]*\bhref=/.test(nf) || !/<a href="\/">\s*<FrancoLogo size="lg" showTagline \/>\s*<\/a>/.test(nf)) F("12 · el 404 raíz renderiza next/link (cada página que no lo usa baja los chunks de la landing)");
  try {
    const { EsqueletoExplorar } = require(join(RAIZ, "src/app/explorar/esqueleto")) as typeof import("../../../src/app/explorar/esqueleto");
    const e = dibujar(createElement(EsqueletoExplorar as unknown as FC<Record<string, unknown>>, {}));
    // ⚠ ACTA (03-nov-2026, la pasada real, cazado en producción al cerrar) · el esqueleto lleva la fila de arriba de hoy: «Filtros»,
    // «Ver solo [✓ Comprar]» y el botón de «¿Cómo se calcula?» con sus dos caras (la ⓘ del PC y la «i» del botón redondo del
    // teléfono). Que sean las clases del cliente lo fija EXPLORAR-PASADA §8; acá, el texto.
    // ACTA 25-nov-2026 (mapa con todos los deptos, decisiones 4 y 5): antes fijaba «Filtros Ver solo ✓ Comprar ⓘ i ¿Cómo se calcula?»;
    // ahora la fila de arriba es «Usados» y «Filtros», y la (i) de «¿Cómo se calcula?» va en la tarjeta del contador, calculando.
    // ⚠ ACTA 26-nov-2026 (revisión del preview, cambios 7, 8 y 10): antes la (i) iba en el contador; ahora la fila de arriba es
    // «Usados», «Filtros» y «¿Cómo se calcula?» (span.ex-como2), y sobre el mapa el contador calculando y «Ver lista» flotante.
    if (/ex-mapa-quieto|data:image/.test(e) || !/Usados Filtros ¿Cómo se calcula\?/.test(texto(e)) || !/<span class="ex-como2">/.test(e) || /Ver solo/.test(texto(e)) || !/Calculando…/.test(texto(e)) || !/<span class="ex-ver-lista">Ver lista<\/span>/.test(e) || /Ordenar|Con pie/.test(texto(e)) || !/class="ex-mapa-wrap"/.test(e) || !/class="ex-barra"/.test(e)) F("12 · el esqueleto no trae la fila de arriba de hoy, «Filtros» y «¿Cómo se calcula?» (o repite el mapa quieto)");
  } catch (err) {
    F(`12 · el esqueleto explotó: ${(err as Error).message}`);
  }
  // CON LA LISTA EL MAPA NO SE ESCONDE (28-oct-2026, cazado en el QA en WebKit 390): con display:none el mapa de Google queda sin
  // tamaño y al volver se descuadra («Buscar en esta zona» caía a 50 km). La lista lo cubre entera.
  // ⚠ ACTA (30-oct-2026, goal del recorrido real de Fabrizio) · la lista es una hoja casi a pantalla completa (teléfono) o un panel a la
  // derecha (PC), sobre su velo; el mapa sigue debajo, con su tamaño. ⚠ ACTA (30-oct-2026, QA en WebKit 390) · en el teléfono el velo es de la pantalla
  // entera (la hoja arranca a 24 px, como Filtros); en el PC, del cuerpo.
  if (/data-mapa=\{mapa\}[^>]*hidden=\{/.test(cli.replace(/aria-hidden=/g, "")) || /\.ex-mapa-wrap\[hidden\]/.test(leer("src/app/explorar/explorar.css")) || !/^\.ex-lista-velo \{ position: fixed; inset: 0; z-index: 50;/m.test(leer("src/app/explorar/explorar.css"))) F("12 · con la lista abierta el mapa se esconde (y se descuadra al volver)");
  // EL AVISO DE COOKIES NO TAPA LA PANTALLA FIJA (28-oct-2026, cazado en el QA en WebKit 390: tapaba la hoja «Ver lista» y el botón
  // «Mapa» a quien todavía no eligió): la barra publica su alto y Explorar lo resta.
  const css = leer("src/app/explorar/explorar.css");
  if (!/\.ex-pagina \{[^}]*height: calc\(100dvh - var\(--alto-aviso-cookies, 0px\)\);/.test(css) || !/\.ex-boton-mapa \{[^}]*bottom: calc\(18px \+ var\(--alto-aviso-cookies, 0px\)/.test(css) || !/raiz\.style\.setProperty\("--alto-aviso-cookies", `\$\{h\}px`\);/.test(codigo("src/components/consentimiento/AvisoCookies.tsx")) || !/raiz\.style\.removeProperty\("--alto-aviso-cookies"\)/.test(codigo("src/components/consentimiento/AvisoCookies.tsx"))) F("12 · el aviso de cookies tapa la hoja de abajo o el botón «Mapa» de Explorar");

  if (fallas.length) {
    console.log(`  ✗ EXPLORAR-PORTAL · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`     · ${f}`);
  } else {
    console.log("  ✓ VERDE — la vista global sin el perfil; la tarjeta sin lo retirado; la calle a menos de 40 m o el mapa chico; sin saldo se explora y se cobra al analizar; «Avísame» guarda el perfil; filtros, universo, pin, plan, medición, guardados y primer pintado");
  }
  return { hard: fallas.length };
}

// ACTA DE MUTACIÓN (28-oct-2026; 29-oct). 73 mutaciones, cada una restaurada byte a byte con su hash (scratchpad mutar-portal.cjs),
// todas ROJAS. La primera pasada dio 49 de 52: tres gates flojos que se afirmaron —4D+ sin un 6D en el fixture (M32), el flujo
// positivo sin un flujo cero (M34) y el primer pintado sin mirar la línea de antes de la página quieta (M52)—. Después del QA
// en WebKit 390 y PC, seis más por lo que el QA cazó: M53 la noche esparce el universo en la raíz (el mapa decía «0
// convienen») · M54 el cliente lee otra forma (verde la primera vez: se afirmó con `descompactar(d.universo)`) · M55 el aviso
// de cookies tapa la pantalla · M56 la barra no publica su alto · M57 la lista esconde el mapa · M58 «Mi búsqueda» filtra el
// tope de «cualquier precio».
// Y por el LCP medido en producción (2,53 s esperando la cuenta): M59 la página espera la cuenta (sin esqueleto) · M61 el mapa
// quieto con decoding async. Y por los candidatos a LCP medidos en Chromium (el header pintaba antes y el mapa quieto se
// reemplazaba al llegar el cliente), la capa única de la página: M60 el mapa quieto después del header · M62 el mapa quieto
// bajo el mapa real · M63 el esqueleto repite el mapa quieto. Y por el LCP de 10,1 s (la capa a pantalla completa, que Chrome
// toma por fondo): M64 la capa sin su fila · M65 la página sin la grilla. Y por los 30 kB de la landing que traía el 404 raíz:
// M66 el logo del 404 con href · M67 el 404 vuelve a next/link. Y por la IBM Plex que el mapa quieto hacía bajar: M68 la
// página sin la fuente de la interfaz. Y el 29-oct: M69 el corazón guardado en rojo · M70 el corazón vuelve al carácter ♥ ·
// M71 el rechazo de Google 30 días en el CDN · M72 Street View solo con la llave pública · M73 el rechazo se marca como
// guardado.
//   1 · VISTA GLOBAL: M1 el cliente abre con el perfil · M2 la global filtra Santiago · M3 la página pasa el perfil · M4 pie 30 ·
//       M5 «Mi búsqueda» sin modalidad.
//   2 · TARJETA: M6 «Visto publicado» · M7 «Revisado con pie» · M8 sin cap rate · M9 la caja gris · M10 sin corazón.
//   3 · CALLE: M11 hasta 60 m · M12 cualquier copyright · M13 el rechazo de Google se guarda · M14 la cámara al revés ·
//       M15 «el edificio» · M16 lo guardado no vence · M17 sin exterior · M18 la etiqueta con el mapa · M19 sin caché del CDN.
//   4 · SIN SALDO: M20 el pop-up sin compra · M21 el aviso «Para explorar» · M22 la API corta · M23 la barra apagada ·
//       M24 el pop-up con el saldo en vez de «sin».
//   5 · AVÍSAME: M25 no escribe · M26 sin modalidad · M27 sin comunas · M28 la ruta guarda la global · M29 sin «reemplaza» ·
//       M30 sin el piso · M31 los filtros escriben el perfil.
//   6-12: M32 4D+ · M33 «hoy» = 7 días · M34 flujo cero · M35 menor precio al revés · M36 renta corta sin su línea · M37 la noche
//       de a páginas · M38 la clave de renta corta · M39 sale lo que no da · M40 «Nuevo hoy» sobre el analizado · M41 el flujo
//       sin redondear · M42 sin «Buscar en esta zona» · M43 el plan desde el segundo · M44 el plan al suscrito · M45 el pop-up
//       sin el plan · M46 60 días · M47 sin explorar_filtro · M48 la vista sin el orden · M49 guardar sin evento · M50 el
//       dashboard sin «Guardados» · M51 comparar hasta 6 · M52 el universo antes de la página quieta.

if (require.main === module) {
  runExplorarPortalTier().then((r) => process.exit(r.hard ? 1 : 0));
}

// ACTA DE MUTACIÓN (30-oct-2026, goal del recorrido real). Los predicados reescritos, 8 de 8 en ROJO (runner `mutar-recorrido.cjs` en el scratchpad de la sesión cb466df3; cada archivo restaurado byte a byte): P1 abajo dice
// «que convienen» · P2 la píldora sin el número · P3 «Mi búsqueda» vuelve a la barra · P4 «Mi búsqueda» no cierra Filtros ·
// P5 el esqueleto con la línea · P6 el elegido en tinta fija · P7 la lista no tapa el mapa · P8 el esqueleto con «Ordenar».

// ACTA DE MUTACIÓN (30-oct-2026, QA de la tasa editable): el perfil vuelve a aceptar solo cinco dormitorios → «Avísame» con
// todas las tipologías no se puede guardar, en ROJO; restaurado.

// ACTA DE MUTACIÓN (02-nov-2026, goal «la puerta a Explorar en los correos»): X2 —la página sin «explorar_vista», con la llegada en la vista—, en ROJO (runner `mutar-puerta.cjs` en el scratchpad de la sesión cb466df3; cada archivo restaurado byte a byte).

// ── ACTA DE MUTACIONES (02-nov-2026, goal de los cortes por statement_timeout) ──
// §7, la zona que falla y el guardado diferido: E3 y E4 en ROJO (runner `mutar-fase2.cjs` en el scratchpad de la sesión b526f69b; cada archivo restaurado byte a byte, con hash).
