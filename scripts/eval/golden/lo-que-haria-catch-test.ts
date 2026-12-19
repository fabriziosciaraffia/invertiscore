// ─────────────────────────────────────────────────────────────────────
// TIER MI-PERFIL §18 · LO QUE HARÍA FRANCO (lámina 23, parte A, 19-dic-2026). Corre dentro de runMiPerfil (QUICK).
// Fija las reglas de Fabrizio: cada parte de la frase solo con un dato que la sostiene (y ese dato a la vista), sin diferencia clara no
// se dice, sin nada sólido no hay bloque; el conjunto es el del botón negro; la tarjeta del tope dice «Revisé N deptos. Te alcanzan y
// convienen M.» con el M de ese mismo conjunto; y la página lo dibuja arriba del tope, con el círculo de la marca.
// ─────────────────────────────────────────────────────────────────────
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { VistaMiPerfil } from "../../../src/app/explorar/perfil/vista-mi-perfil";
import { armarMiPerfil } from "../../../src/lib/asesoria/mi-perfil-armar";
import { PERFIL_PAGINA as P } from "../../../src/lib/asesoria/mi-perfil-pagina";
import type { Candidato } from "../../../src/lib/asesoria/aporte";
import { APORTE_CASI_SOLO, DIF_MIN_RINDE, HARIA_COPY, MIN_GRUPO_HARIA, conjuntoDelTope, loQueHariaFranco, textoLoQueHaria, type EntradaHaria } from "../../../src/lib/asesoria/lo-que-haria";
import { dentroDelTope } from "../../../src/lib/asesoria/mi-perfil-cuentas";

(globalThis as { React?: unknown }).React = React;
const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const UF = 39_600;
const NB = "\u00a0";
const callado = <T,>(fn: () => T): T => { const ce = console.error; console.error = (...a: unknown[]) => { if (!String(a[0]).includes("useLayoutEffect does nothing")) ce(...a); }; try { return fn(); } finally { console.error = ce; } };

let sec = 0;
/** Un depto con el rinde que se pide (arriendo = rinde × precio × UF ÷ 12), de fiar (20 comparables, sin m² para no tocar el p90). */
const d = (o: { comuna?: string; dorm?: number; rinde?: number; precio?: number; flujo?: number; comprar?: boolean; n?: number }): Candidato => {
  const precio = o.precio ?? 2800, rinde = o.rinde ?? 0.05;
  return {
    id: `h${++sec}`, comuna: o.comuna ?? "Ñuñoa", lat: -33.45 - sec * 0.001, lng: -70.6 - sec * 0.001, dormitorios: o.dorm ?? 2, precioUF: precio, m2: null, n: o.n ?? 20,
    score: 70, arriendo: Math.round((rinde * precio * UF) / 12), flujo: { 30: o.flujo ?? -50_000, 25: -90_000, 20: -140_000, 15: -230_000 },
    comprar: { 30: o.comprar ?? true, 25: true, 20: true, 15: false },
  };
};
const muchos = (k: number, o: Parameters<typeof d>[0]) => Array.from({ length: k }, () => d(o));
const ent = (universo: Candidato[], o: Partial<EntradaHaria> = {}): EntradaHaria => ({ universo, topeUF: 3000, plazo: 30, comunas: [], aporte: null, uf: UF, ...o });

export function runLoQueHaria(F: (m: string) => void): void {
  // 18.1 · Los umbrales propuestos.
  if (MIN_GRUPO_HARIA !== 15) F("18.1 · el mínimo de muestra por grupo no es 15");
  if (DIF_MIN_RINDE !== 0.005) F("18.1 · la diferencia mínima para decirlo no es medio punto");
  if (APORTE_CASI_SOLO !== 150_000) F("18.1 · el corte de «casi solo» no es $150.000");

  // 18.2 · La tipología: el mejor grupo contra el que le sigue, con muestra y diferencia; si no, no se dice.
  const uTip = [...muchos(15, { dorm: 1, rinde: 0.054 }), ...muchos(15, { dorm: 2, rinde: 0.046 })];
  const hTip = loQueHariaFranco(ent(uTip));
  if (!hTip?.tipologia || hTip.tipologia.mejor.clave !== 1 || hTip.tipologia.sigue.clave !== 2) F("18.2 · con 1D a 5,4 % y 2D a 4,6 % no recomienda un dormitorio");
  else {
    const t = textoLoQueHaria(hTip);
    if (!t.frase.startsWith("Con tu perfil, yo partiría por un depto de un dormitorio")) F(`18.2 · la frase no dice el dormitorio: ${t.frase}`);
    const r = t.razones.find((x) => x.k === "tipologia");
    if (r?.t !== "Un dormitorio." || r.c !== `Dentro de tu tope rinden 5,4${NB}% al año; los de dos, 4,6${NB}%.`) F(`18.2 · la línea de la tipología no muestra las dos cifras: ${r?.t} ${r?.c}`);
  }
  if (loQueHariaFranco(ent([...muchos(15, { dorm: 1, rinde: 0.052 }), ...muchos(15, { dorm: 2, rinde: 0.049 })]))?.tipologia) F("18.2 · con 0,3 puntos de diferencia igual dice la tipología");
  if (loQueHariaFranco(ent([...muchos(14, { dorm: 1, rinde: 0.07 }), ...muchos(15, { dorm: 2, rinde: 0.046 })]))?.tipologia) F("18.2 · con 14 deptos en el grupo igual dice su mediana");
  // Los arriendos que no son de fiar no mueven la mediana (tres.ts › arriendoConfiable).
  const uFiar = [...uTip, ...muchos(30, { dorm: 2, rinde: 0.11, n: 3 })];
  if (loQueHariaFranco(ent(uFiar))?.tipologia?.mejor.clave !== 1) F("18.2 · arriendos de pocos comparables cambian la tipología recomendada");

  // 18.3 · Sus comunas: se dicen con cuántos hay (el mismo M de la tarjeta), solo las que tienen alguno.
  const uCom = [...muchos(10, { comuna: "Ñuñoa", dorm: 1, rinde: 0.054 }), ...muchos(10, { comuna: "Macul", dorm: 1, rinde: 0.054 }), ...muchos(20, { comuna: "Macul", dorm: 2, rinde: 0.046 }), ...muchos(25, { comuna: "Santiago", dorm: 1, rinde: 0.06 })];
  const eCom = ent(uCom, { comunas: ["Ñuñoa", "Macul", "Providencia"], aporte: 110_000 });
  // Algunos le exigen más que su aporte.
  for (const c of uCom.filter((x) => x.comuna === "Macul" && x.dormitorios === 2).slice(0, 7)) c.flujo[30] = -180_000;
  const hCom = loQueHariaFranco(eCom);
  const mBoton = dentroDelTope(uCom.filter((c) => ["Ñuñoa", "Macul"].includes(c.comuna)), 3000, 30);
  if (!hCom || hCom.m !== mBoton || hCom.lugar?.k !== "elegidas" || hCom.lugar.comunas.join("|") !== "Ñuñoa|Macul") F(`18.3 · el lugar no son sus comunas con deptos o el M no es el del botón (${hCom?.m} contra ${mBoton})`);
  else {
    const t = textoLoQueHaria(hCom);
    if (t.frase !== "Con tu perfil, yo partiría por un depto de un dormitorio en Ñuñoa o Macul que se pague casi solo.") F(`18.3 · la frase de la lámina no sale: ${t.frase}`);
    const l = t.razones.find((x) => x.k === "lugar"), pl = t.razones.find((x) => x.k === "plata");
    if (l?.t !== "Ñuñoa o Macul." || l.c !== `Son las que elegiste, y ahí hay ${mBoton} que convienen dentro de tu tope.`) F(`18.3 · la línea del lugar no es la de la lámina: ${l?.c}`);
    if (pl?.t !== "Que se pague casi solo." || pl.c !== `Dijiste que pondrías hasta $110.000 al mes; ${mBoton - 7} de esos ${mBoton} te exigen menos.`) F(`18.3 · la línea de la plata no es la de la lámina: ${pl?.c}`);
    if (t.razones.find((x) => x.k === "tipologia")?.c !== `En esas comunas rinden 5,4${NB}% al año; los de dos, 4,6${NB}%.`) F("18.3 · con sus comunas la tipología no dice «En esas comunas»");
    if (t.razones.map((x) => x.k).join(",") !== "tipologia,lugar,plata") F("18.3 · las razones no van en el orden de la frase");
  }
  // 18.4 · Solo sus comunas no es una recomendación: sin tipología ni plata, no hay bloque.
  const uSolo = muchos(20, { comuna: "Ñuñoa", dorm: 2, rinde: 0.05 });
  if (loQueHariaFranco(ent(uSolo, { comunas: ["Ñuñoa"] })) !== null) F("18.4 · con solo sus comunas igual arma el bloque");

  // 18.5 · Sin comunas: la que más rinde dentro del tope, frente a la que le sigue; sin diferencia, no.
  const uRin = [...muchos(15, { comuna: "Macul", rinde: 0.058 }), ...muchos(15, { comuna: "Ñuñoa", rinde: 0.05 })];
  const hRin = loQueHariaFranco(ent(uRin));
  if (hRin?.lugar?.k !== "rinde" || hRin.lugar.mejor.clave !== "Macul") F("18.5 · sin comunas no recomienda la que más rinde");
  else if (textoLoQueHaria(hRin).razones.find((x) => x.k === "lugar")?.c !== `Dentro de tu tope es donde más rinden: 5,8${NB}% al año; le sigue Ñuñoa, con 5,0${NB}%.`) F("18.5 · la línea de la comuna no muestra las dos cifras");
  if (loQueHariaFranco(ent([...muchos(15, { comuna: "Macul", rinde: 0.052 }), ...muchos(15, { comuna: "Ñuñoa", rinde: 0.05 })])) !== null) F("18.5 · con 0,2 puntos entre comunas igual recomienda una");

  // 18.6 · La plata: solo si separa; $0 «se pague solo»; sobre $150.000, sin «casi».
  const uPl = [...muchos(10, { flujo: 20_000 }), ...muchos(10, { flujo: -80_000 }), ...muchos(10, { flujo: -250_000 })];
  const tx = (aporte: number) => { const h = loQueHariaFranco(ent(uPl, { aporte })); return h ? textoLoQueHaria(h) : null; };
  if (tx(0)?.razones.find((x) => x.k === "plata")?.c !== "Dijiste que no pondrías nada al mes; 10 de los 30 que convienen dentro de tu tope se pagan solos.") F("18.6 · con $0 no dice cuántos se pagan solos");
  if (!tx(0)?.frase.endsWith("que se pague solo.")) F("18.6 · con $0 la frase no dice «que se pague solo»");
  if (!tx(100_000)?.frase.endsWith("que se pague casi solo.")) F("18.6 · con $100.000 la frase no dice «casi solo»");
  const t200 = tx(200_000);
  if (!t200?.frase.endsWith("que no te exija más de $200.000 al mes.") || t200.razones.find((x) => x.k === "plata")?.c !== "Dijiste que pondrías hasta $200.000 al mes; 20 de los 30 que convienen dentro de tu tope te exigen menos.") F("18.6 · sobre $150.000 dice «casi solo» o no muestra el conteo");
  if (tx(300_000) !== null) F("18.6 · si todos calzan con su aporte igual dice la plata");
  if (loQueHariaFranco(ent(uPl, { aporte: null })) !== null) F("18.6 · sin aporte dicho igual habla de la plata");

  // 18.7 · El conjunto es el del botón: Comprar a su plazo, precio hasta el tope redondeado, comunas del mapa o todo Santiago.
  const uCj = [d({ precio: 3000 }), d({ precio: 3001 }), d({ comprar: false }), d({ comuna: "Lo Barnechea" })];
  const cj = conjuntoDelTope({ universo: uCj, topeUF: 3000.4, plazo: 30, comunas: ["Comuna que no existe"] });
  if (cj.deptos.length !== dentroDelTope(uCj, 3000.4, 30) || cj.enComunas !== null) F("18.7 · el conjunto no es el del botón negro");
  if (loQueHariaFranco(ent(uTip, { topeUF: 0 })) !== null) F("18.7 · sin tope arma el bloque");

  // 18.8 · La página: el bloque arriba del tope, con el círculo de la marca, «Lo que haría Franco» y «Por qué»; la tarjeta dice «Revisé
  // N deptos. Te alcanzan y convienen M.» con el M del botón.
  const FILA = { experiencia: "primera", donde: "comuna", comunas: ["Ñuñoa", "Macul"], renta_liquida_clp: 3_000_000, tipo_renta: "contrato", pie_uf: 900, aporte_mensual_clp: 110_000, preaprobado: "no", objetivo: "arriendo", tope_supuestos: { dicho: { experiencia: true, donde: true, renta: true, pie: true, preaprobado: true }, chips: { montos: { edad: 37 } } } };
  const mp = armarMiPerfil(FILA, { m: { tasaPct: 4.5, uf: UF }, aprob: null, enRevision: false, universo: uCom, revisados: 19_231 });
  if (mp.estado.k !== "con_tope") { F(`18.8 · la muestra no tiene tope (${mp.estado.k})`); return; }
  if (!mp.haria) { F("18.8 · Mi perfil no arma «Lo que haría Franco»"); return; }
  const esperado = textoLoQueHaria(loQueHariaFranco({ universo: uCom, topeUF: mp.tope!.topeUF, plazo: mp.tope!.plazo as 30, comunas: ["Ñuñoa", "Macul"], aporte: 110_000, uf: UF })!);
  if (mp.haria.frase !== esperado.frase) F("18.8 · Mi perfil no usa la misma función con los mismos datos");
  const ROUTER = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} } as unknown as React.ContextType<typeof AppRouterContext>;
  const html = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: mp }))));
  const iH = html.indexOf('data-mi-perfil="haria"'), iT = html.indexOf('data-mi-perfil="tope"');
  if (iH < 0 || iT < 0 || iH > iT) F("18.8 · el bloque no va arriba de la tarjeta del tope");
  const bloque = iH < 0 ? "" : html.slice(iH, iT);
  if (!bloque.includes(`>${HARIA_COPY.k}<`) || !bloque.includes(`>${HARIA_COPY.porQue}<`) || !/mp-haria-marca[^>]*>[^]*?data-marca="f"/.test(bloque)) F("18.8 · el bloque no lleva «Lo que haría Franco», «Por qué» o el círculo de la marca");
  if (!bloque.includes(`data-mi-perfil="haria-frase">${mp.haria.frase}<`)) F("18.8 · el bloque no dice la frase");
  for (const r of mp.haria.razones) if (!bloque.includes(`<b>${r.t}</b> ${r.c}`)) F(`18.8 · la razón «${r.t}» no se dibuja con su dato`);
  if (/<button|mp-principal/.test(bloque)) F("18.8 · el bloque trae un botón (la pantalla tiene uno solo, el negro)");
  const lineaTope = (html.match(/data-mi-perfil="dentro">([^]*?)<\/p>/) ?? [])[1]?.replace(/<[^>]+>/g, "") ?? "";
  if (lineaTope !== `Revisé 19.231 deptos. Te alcanzan y convienen ${mp.dentro}.` || mp.dentro !== loQueHariaFranco({ universo: uCom, topeUF: mp.tope!.topeUF, plazo: 30, comunas: ["Ñuñoa", "Macul"], aporte: 110_000, uf: UF })!.m) F(`18.8 · la tarjeta no dice «Revisé N deptos. Te alcanzan y convienen M.» con el M del bloque: ${lineaTope}`);
  if (!/data-mi-perfil="dentro">Revisé <b>19\.231 deptos<\/b>\. Te alcanzan y convienen <b>\d+<\/b>\.<\/p>/.test(html)) F("18.8 · las cifras de la tarjeta no van en negrita como en la lámina");
  if (P.revise(null, 1).map((x) => x.t).join("") !== "Te alcanza y conviene 1.") F("18.8 · sin el resumen de la noche o con uno solo, la línea no se arregla");
  // Sin nada sólido o sin tope, no hay bloque.
  const sin = armarMiPerfil(FILA, { m: { tasaPct: 4.5, uf: UF }, aprob: null, enRevision: false, universo: uSolo, revisados: 19_231 });
  if (sin.haria !== null || callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: sin })))).includes('data-mi-perfil="haria"')) F("18.8 · sin nada sólido igual dibuja el bloque");
  const medias = armarMiPerfil({ ...FILA, pie_uf: null }, { m: { tasaPct: 4.5, uf: UF }, aprob: null, enRevision: false, universo: uCom, revisados: 19_231 });
  if (medias.haria !== null) F("18.8 · a medias arma el bloque");
  // El servidor le pasa el resumen de la noche (el mismo de la landing y /deptos) y el universo.
  const srv = sinComentarios(leer("src/lib/asesoria/mi-perfil-servidor.ts"));
  if (!/resumenDeLaNoche\(admin\)/.test(srv) || !/revisados: resumen\?\.revisados \?\? null/.test(srv)) F("18.8 · el servidor no le pasa a la página los revisados de la noche");

  // 18.9 · EL CÍRCULO NO TAPA EL BOTÓN NEGRO. Con el bloque arriba, el botón baja hasta el círculo de Franco a 360 × 740 y con el aviso de
  // cookies (medido en el navegador: lo cruzaba). Mientras lo cruzaría, el círculo y su frase no se dibujan. La geometría la mide la revisión
  // visual; acá, lo que la sostiene: el gancho mide ESOS dos elementos, con el cruce en los dos ejes, y vuelve a medir al moverse la página,
  // al cambiar el tamaño y con el aviso de cookies; la vista se lo pasa al círculo, y el CSS lo esconde.
  const vista = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  const gancho = (vista.match(/function useCirculoTapaPrincipal\(\)[^]*?\n\}\n/) ?? [""])[0];
  if (!gancho) F("18.9 · no encuentro el gancho que mide si el círculo cruza el botón negro");
  else {
    if (!gancho.includes('querySelector<HTMLElement>("[data-mi-perfil=franco]")') || !gancho.includes('querySelector<HTMLElement>("[data-mi-perfil=ver-alcanzan]")')) F("18.9 · el gancho no mide el círculo contra el botón negro");
    if (!gancho.includes("x.left < a.right && x.right > a.left && x.top < a.bottom && x.bottom > a.top")) F("18.9 · el cruce no mira los dos ejes");
    if (!/addEventListener\("scroll", medir/.test(gancho) || !/addEventListener\("resize", medir/.test(gancho) || !/attributeFilter: \["style"\]/.test(gancho)) F("18.9 · el gancho no vuelve a medir al moverse la página, al cambiar el tamaño o con el aviso de cookies");
  }
  const cuerpoVista = vista.slice(vista.indexOf("export function VistaMiPerfil("));
  if (!/const circuloTapa = useCirculoTapaPrincipal\(\);/.test(cuerpoVista) || !/<BotonCirculo clase="mp-franco"[^\n]*\.\.\.\(circuloTapa \? \{ "data-sobre-principal": "1" \} : \{\}\)/.test(cuerpoVista)) F("18.9 · la vista no le dice al círculo que cruza el botón negro");
  if (!html.includes('class="mp-principal" href=') || !/class="mp-principal"[^>]*data-mi-perfil="ver-alcanzan"/.test(html) || !/class="mp-franco"[^>]*data-mi-perfil="franco"/.test(html)) F("18.9 · el botón negro o el círculo no llevan la marca que mide el gancho");
  const css = leer("src/app/explorar/perfil/perfil.css").replace(/\/\*[^]*?\*\//g, "");
  if (!/\.mp-franco\[data-sobre-principal\], \.mp-franco\[data-sobre-principal\] ~ \.mp-burbuja-caja \{ visibility: hidden; \}/.test(css)) F("18.9 · el CSS no esconde el círculo y su frase cuando cruzan el botón negro");
}
