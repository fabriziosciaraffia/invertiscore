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
import { AMPLIAR_FACTOR, AMPLIAR_MAX_VECINAS, AMPLIAR_MIN_SUMA, DIF_MIN_RINDE, HARIA_COPY, MIN_GRUPO_HARIA, POCOS_PARA_COMPARAR, conjuntoDelTope, loQueHariaFranco, sinDondeDeFila, textoLoQueHaria, type EntradaHaria, type LoQueHaria, type Recomienda } from "../../../src/lib/asesoria/lo-que-haria";
import { dentroDelTope } from "../../../src/lib/asesoria/mi-perfil-cuentas";

(globalThis as { React?: unknown }).React = React;
const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const UF = 39_600;
const NB = "\u00a0";
const callado = <T,>(fn: () => T): T => { const ce = console.error; console.error = (...a: unknown[]) => { if (!String(a[0]).includes("useLayoutEffect does nothing")) ce(...a); }; try { return fn(); } finally { console.error = ce; } };

let sec = 0;
/** Un depto con el rinde que se pide (arriendo = rinde × precio × UF ÷ 12), de fiar (20 comparables, sin m² para no tocar el p90). */
const d = (o: { comuna?: string; dorm?: number; rinde?: number; precio?: number; flujo?: number; comprar?: boolean; n?: number; m2?: number }): Candidato => {
  const precio = o.precio ?? 2800, rinde = o.rinde ?? 0.05;
  return {
    id: `h${++sec}`, comuna: o.comuna ?? "Ñuñoa", lat: -33.45 - sec * 0.001, lng: -70.6 - sec * 0.001, dormitorios: o.dorm ?? 2, precioUF: precio, m2: o.m2 ?? null, n: o.n ?? 20,
    score: 70, arriendo: Math.round((rinde * precio * UF) / 12), flujo: { 30: o.flujo ?? -50_000, 25: -90_000, 20: -140_000, 15: -230_000 },
    comprar: { 30: o.comprar ?? true, 25: true, 20: true, 15: false },
  };
};
const muchos = (k: number, o: Parameters<typeof d>[0]) => Array.from({ length: k }, () => d(o));
/** La primera forma, o null (para leer sus partes). */
const rec = (h: LoQueHaria | null): Recomienda | null => (h?.k === "recomienda" ? h : null);
const ent = (universo: Candidato[], o: Partial<EntradaHaria> = {}): EntradaHaria => ({ universo, topeUF: 3000, plazo: 30, comunas: [], aporte: null, uf: UF, ...o });

export function runLoQueHaria(F: (m: string) => void): void {
  // 18.1 · Los umbrales propuestos.
  if (MIN_GRUPO_HARIA !== 15) F("18.1 · el mínimo de muestra por grupo no es 15");
  if (DIF_MIN_RINDE !== 0.005) F("18.1 · la diferencia mínima para decirlo no es medio punto");
  // Revisión de Claude (19-dic-2026): «casi solo» no va; la segunda forma, con umbral propio.
  if (/casi solo|APORTE_CASI_SOLO/.test(sinComentarios(leer("src/lib/asesoria/lo-que-haria.ts")))) F("18.1 · todavía existe «casi solo»");
  if (AMPLIAR_FACTOR !== 2 || AMPLIAR_MIN_SUMA !== 30 || AMPLIAR_MAX_VECINAS !== 3 || POCOS_PARA_COMPARAR !== 30) F("18.1 · los umbrales de sumar vecinas no son los propuestos (el doble, 30 más, tres vecinas, menos de 30 para comparar)");

  // 18.2 · La tipología: el mejor grupo contra el que le sigue, con muestra y diferencia; si no, no se dice.
  const uTip = [...muchos(15, { dorm: 1, rinde: 0.054 }), ...muchos(15, { dorm: 2, rinde: 0.046 })];
  const hTip = rec(loQueHariaFranco(ent(uTip)));
  if (!hTip?.tipologia || hTip.tipologia.mejor.clave !== 1 || hTip.tipologia.sigue.clave !== 2) F("18.2 · con 1D a 5,4 % y 2D a 4,6 % no recomienda un dormitorio");
  else {
    const t = textoLoQueHaria(hTip);
    if (!t.frase.startsWith("Con tu perfil, yo partiría por un depto de un dormitorio")) F(`18.2 · la frase no dice el dormitorio: ${t.frase}`);
    const r = t.razones.find((x) => x.k === "tipologia");
    if (r?.t !== "Un dormitorio." || r.c !== `Dentro de tu tope rinden 5,4${NB}% al año; los de dos, 4,6${NB}%.`) F(`18.2 · la línea de la tipología no muestra las dos cifras: ${r?.t} ${r?.c}`);
  }
  if (rec(loQueHariaFranco(ent([...muchos(15, { dorm: 1, rinde: 0.052 }), ...muchos(15, { dorm: 2, rinde: 0.049 })])))?.tipologia) F("18.2 · con 0,3 puntos de diferencia igual dice la tipología");
  if (rec(loQueHariaFranco(ent([...muchos(14, { dorm: 1, rinde: 0.07 }), ...muchos(15, { dorm: 2, rinde: 0.046 })])))?.tipologia) F("18.2 · con 14 deptos en el grupo igual dice su mediana");
  // Los arriendos que no son de fiar no mueven la mediana (tres.ts › arriendoConfiable).
  const uFiar = [...uTip, ...muchos(30, { dorm: 2, rinde: 0.11, n: 3 })];
  if (rec(loQueHariaFranco(ent(uFiar)))?.tipologia?.mejor.clave !== 1) F("18.2 · arriendos de pocos comparables cambian la tipología recomendada");

  // 18.3 · Sus comunas: se dicen con cuántos hay (el mismo M de la tarjeta), solo las que tienen alguno.
  const uCom = [...muchos(10, { comuna: "Ñuñoa", dorm: 1, rinde: 0.054 }), ...muchos(10, { comuna: "Macul", dorm: 1, rinde: 0.054 }), ...muchos(20, { comuna: "Macul", dorm: 2, rinde: 0.046 }), ...muchos(25, { comuna: "Santiago", dorm: 1, rinde: 0.06 })];
  const eCom = ent(uCom, { comunas: ["Ñuñoa", "Macul", "Providencia"], aporte: 110_000 });
  // Algunos le exigen más que su aporte.
  for (const c of uCom.filter((x) => x.comuna === "Macul" && x.dormitorios === 2).slice(0, 7)) c.flujo[30] = -180_000;
  const hCom = rec(loQueHariaFranco(eCom));
  const mBoton = dentroDelTope(uCom.filter((c) => ["Ñuñoa", "Macul"].includes(c.comuna)), 3000, 30);
  if (!hCom || hCom.m !== mBoton || hCom.lugar?.k !== "elegidas" || hCom.lugar.comunas.join("|") !== "Ñuñoa|Macul") F(`18.3 · el lugar no son sus comunas con deptos o el M no es el del botón (${hCom?.m} contra ${mBoton})`);
  else {
    const t = textoLoQueHaria(hCom);
    if (t.frase !== "Con tu perfil, yo partiría por un depto de un dormitorio en Ñuñoa o Macul que no te exija más de $110.000 al mes.") F(`18.3 · la frase de la lámina no sale: ${t.frase}`);
    const l = t.razones.find((x) => x.k === "lugar"), pl = t.razones.find((x) => x.k === "plata");
    if (l?.t !== "Ñuñoa o Macul." || l.c !== `Son las que elegiste, y ahí hay ${mBoton} que convienen dentro de tu tope.`) F(`18.3 · la línea del lugar no es la de la lámina: ${l?.c}`);
    if (pl?.t !== "No más de $110.000 al mes." || pl.c !== `Es lo que dijiste que pondrías; ${mBoton - 7} de esos ${mBoton} te exigen menos.`) F(`18.3 · la línea de la plata no es la de la lámina: ${pl?.c}`);
    if (t.razones.find((x) => x.k === "tipologia")?.c !== `En esas comunas rinden 5,4${NB}% al año; los de dos, 4,6${NB}%.`) F("18.3 · con sus comunas la tipología no dice «En esas comunas»");
    if (t.razones.map((x) => x.k).join(",") !== "tipologia,lugar,plata") F("18.3 · las razones no van en el orden de la frase");
    if (t.accion !== null) F("18.3 · con sus comunas el bloque trae una acción");
  }
  // 18.4 · Solo sus comunas no es una recomendación: sin tipología ni plata, no hay bloque.
  const uSolo = muchos(20, { comuna: "Ñuñoa", dorm: 2, rinde: 0.05 });
  if (loQueHariaFranco(ent(uSolo, { comunas: ["Ñuñoa"] })) !== null) F("18.4 · con solo sus comunas igual arma el bloque");

  // 18.5 · Sin comunas elegidas, Franco NO recomienda una comuna por rinde (revisión de Claude, punto 2): la frase dice solo el tipo y la
  // plata; en «Por qué», una línea informativa con las que más rinden (con sus cifras) y la acción «Elegir dónde buscar».
  const uRin = [...muchos(15, { comuna: "Macul", dorm: 1, rinde: 0.058 }), ...muchos(15, { comuna: "Ñuñoa", dorm: 2, rinde: 0.048 }), ...muchos(15, { comuna: "Santiago", dorm: 2, rinde: 0.046 }), ...muchos(15, { comuna: "Maipú", dorm: 2, rinde: 0.044 })];
  const hRin = rec(loQueHariaFranco(ent(uRin, { sinDonde: true })));
  if (!hRin) F("18.5 · sin comunas y con tipología, no arma el bloque");
  else {
    const t = textoLoQueHaria(hRin);
    if (/ en (Macul|Ñuñoa|Santiago|Maipú)/.test(t.frase) || t.razones.some((x) => x.k === "lugar")) F(`18.5 · sin comunas recomienda una comuna: ${t.frase}`);
    const z = t.razones.find((x) => x.k === "zonas");
    if (z?.t !== "No me dijiste dónde." || z.c !== `Dentro de tu tope rinden más Macul (5,8${NB}%), Ñuñoa (4,8${NB}%) y Santiago (4,6${NB}%).`) F(`18.5 · la línea informativa no es la pedida: ${z?.t} ${z?.c}`);
    if (t.accion?.k !== "donde" || t.accion.t !== "Elegir dónde buscar") F("18.5 · sin comunas no ofrece «Elegir dónde buscar»");
  }
  // Una comuna con menos de 15 deptos no entra en la línea, aunque rinda más.
  const hChica = rec(loQueHariaFranco(ent([...uRin, ...muchos(14, { comuna: "Independencia", dorm: 2, rinde: 0.09 })], { sinDonde: true })));
  if (!hChica?.zonas || hChica.zonas.some((z) => z.clave === "Independencia")) F("18.5 · la línea informativa nombra una comuna con menos de 15 deptos");
  // La línea informativa sola no es una recomendación; y quien busca cerca del metro sí dijo dónde.
  if (loQueHariaFranco(ent(muchos(20, { comuna: "Macul", rinde: 0.058 }), { sinDonde: true })) !== null) F("18.5 · sin tipología ni plata, la línea informativa sola arma el bloque");
  const hMetro = rec(loQueHariaFranco(ent(uRin, { sinDonde: false })));
  if (!hMetro || hMetro.zonas || textoLoQueHaria(hMetro).accion) F("18.5 · cerca del metro igual dice «No me dijiste dónde»");
  if (sinDondeDeFila({ donde: "metro", comunas: [] }) || !sinDondeDeFila({ donde: "convenga", comunas: [] }) || sinDondeDeFila({ donde: "comuna", comunas: ["Ñuñoa"] })) F("18.5 · sinDondeDeFila no distingue metro, donde convenga y comunas");

  // 18.6 · La plata: solo si separa; con $0 «que se pague solo»; con cualquier monto, «que no te exija más de $X al mes».
  const uPl = [...muchos(10, { flujo: 20_000 }), ...muchos(10, { flujo: -80_000 }), ...muchos(10, { flujo: -250_000 })];
  const tx = (aporte: number) => { const h = loQueHariaFranco(ent(uPl, { aporte })); return h ? textoLoQueHaria(h) : null; };
  if (tx(0)?.razones.find((x) => x.k === "plata")?.c !== "Dijiste que no pondrías nada al mes; 10 de los 30 se pagan solos.") F("18.6 · con $0 no dice cuántos se pagan solos");
  if (!tx(0)?.frase.endsWith("que se pague solo.")) F("18.6 · con $0 la frase no dice «que se pague solo»");
  for (const [x, monto] of [[100_000, "$100.000"], [200_000, "$200.000"]] as const) {
    const t = tx(x), pl = t?.razones.find((r) => r.k === "plata");
    if (!t?.frase.endsWith(`que no te exija más de ${monto} al mes.`) || pl?.t !== `No más de ${monto} al mes.` || pl.c !== `Es lo que dijiste que pondrías; 20 de los 30 te exigen menos.`) F(`18.6 · con ${monto} la plata no dice «que no te exija más de ${monto} al mes» o su línea: ${t?.frase} ${pl?.c}`);
  }
  if (tx(300_000) !== null) F("18.6 · si todos calzan con su aporte igual dice la plata");
  if (loQueHariaFranco(ent(uPl, { aporte: null })) !== null) F("18.6 · sin aporte dicho igual habla de la plata");

  // 18.10 · LA SEGUNDA FORMA: en sus comunas hay pocos y sumar vecinas (comunas-vecinas.ts) sube de forma clara (al menos el doble y 30
  // más): «En Las Condes hay 13 que convienen dentro de tu tope. Si sumas Ñuñoa y Providencia, pasan a ser 48.» Revisión de Claude
  // (19-dic-2026): las vecinas se suman por PRECIO PARECIDO, no por cantidad (Providencia no suma Santiago Centro): se ordenan por lo cerca
  // que está su UF/m² (mediana de las que convienen dentro del tope) del de sus comunas, a no más de un 20 %, las justas, tres como mucho.
  // Con el precio 2.800: m2 50 → UF 56/m²; 48 → 58; 47 → 60; 80 → 35.
  const uAmp = [...muchos(13, { comuna: "Las Condes", m2: 50 }), ...muchos(20, { comuna: "Ñuñoa", m2: 48 }), ...muchos(15, { comuna: "Providencia", m2: 47 }), ...muchos(4, { comuna: "Vitacura", m2: 50 }),
    ...muchos(200, { comuna: "Lo Barnechea", m2: 80 }), ...muchos(200, { comuna: "Maipú", m2: 50 }), ...muchos(50, { comuna: "La Reina", precio: 3500, m2: 62 }), ...muchos(50, { comuna: "Peñalolén", comprar: false, m2: 50 })];
  const hAmp = loQueHariaFranco(ent(uAmp, { comunas: ["Las Condes"] }));
  if (hAmp?.k !== "ampliar") F(`18.10 · con 13 en su comuna y vecinas parecidas que suman, no recomienda ampliar (${hAmp?.k})`);
  else {
    const t = textoLoQueHaria(hAmp);
    if (t.frase !== "En Las Condes hay 13 que convienen dentro de tu tope. Si sumas Ñuñoa y Providencia, pasan a ser 48.") F(`18.10 · la frase no es la pedida (la vecina de 200 a otro precio no se suma): ${t.frase}`);
    if (t.accion?.k !== "sumar" || t.accion.t !== "Sumar estas comunas" || t.accion.comunas.join("|") !== "Las Condes|Ñuñoa|Providencia") F("18.10 · la acción no es «Sumar estas comunas» con sus comunas y las vecinas");
    if (t.razones.length) F("18.10 · la segunda forma trae razones (va sola, con sus números)");
  }
  // El orden es el del precio parecido, no el de la cantidad: Providencia trae más, Ñuñoa se parece más; con una basta.
  const hOrden = loQueHariaFranco(ent([...muchos(13, { comuna: "Las Condes", m2: 50 }), ...muchos(45, { comuna: "Providencia", m2: 54 }), ...muchos(40, { comuna: "Ñuñoa", m2: 50.5 })], { comunas: ["Las Condes"] }));
  if (hOrden?.k !== "ampliar" || hOrden.suma.map((x) => x.comuna).join("|") !== "Ñuñoa") F(`18.10 · no suma primero la vecina de precio más parecido (${hOrden?.k === "ampliar" ? hOrden.suma.map((x) => x.comuna).join(", ") : hOrden?.k})`);
  // «Parecida» tiene límite: a un 19 % se suma; a un 22 %, aunque sea la única, no.
  if (loQueHariaFranco(ent([...muchos(13, { comuna: "Las Condes", m2: 50 }), ...muchos(40, { comuna: "Ñuñoa", m2: 42 })], { comunas: ["Las Condes"] }))?.k !== "ampliar") F("18.10 · una vecina a un 19 % del precio no se suma");
  if (loQueHariaFranco(ent([...muchos(13, { comuna: "Las Condes", m2: 50 }), ...muchos(40, { comuna: "Ñuñoa", m2: 41 })], { comunas: ["Las Condes"] })) !== null) F("18.10 · una vecina a un 22 % del precio igual se suma");
  // Con muy pocos propios dentro del tope (3, sin mediana), la referencia es lo que conviene en sus comunas a cualquier precio.
  const hRef = loQueHariaFranco(ent([...muchos(3, { comuna: "Las Condes", m2: 50 }), ...muchos(20, { comuna: "Las Condes", precio: 3500, m2: 62.5 }), ...muchos(40, { comuna: "Ñuñoa", m2: 50 })], { comunas: ["Las Condes"] }));
  if (hRef?.k !== "ampliar" || textoLoQueHaria(hRef).frase !== "En Las Condes hay 3 que convienen dentro de tu tope. Si sumas Ñuñoa, pasan a ser 43.") F("18.10 · con pocos propios dentro del tope no compara con el precio de sus comunas");
  // Una vecina sin m² (sin mediana) no se compara.
  if (loQueHariaFranco(ent([...muchos(13, { comuna: "Las Condes", m2: 50 }), ...muchos(60, { comuna: "Ñuñoa" })], { comunas: ["Las Condes"] })) !== null) F("18.10 · suma una vecina sin precio por m²");
  // Sin subir de forma clara, no se dice (ni con tres vecinas): 13 + 5 + 5 + 5 no llega a 30 más.
  if (loQueHariaFranco(ent([...muchos(13, { comuna: "Las Condes", m2: 50 }), ...muchos(5, { comuna: "Ñuñoa", m2: 50 }), ...muchos(5, { comuna: "Providencia", m2: 50 }), ...muchos(5, { comuna: "Vitacura", m2: 50 }), ...muchos(40, { comuna: "Maipú", m2: 50 })], { comunas: ["Las Condes"] })) !== null) F("18.10 · sin subir de forma clara igual recomienda ampliar");
  // 30 más pero sin llegar al doble: 40 sin nada sólido + 30 vecinos = 70 < 80.
  if (loQueHariaFranco(ent([...muchos(40, { comuna: "Las Condes", m2: 50 }), ...muchos(30, { comuna: "Ñuñoa", m2: 50 })], { comunas: ["Las Condes"] })) !== null) F("18.10 · sin llegar al doble igual recomienda ampliar");
  // Doble pero con menos de 30 más: 10 → 25.
  if (loQueHariaFranco(ent([...muchos(10, { comuna: "Las Condes", m2: 50 }), ...muchos(15, { comuna: "Ñuñoa", m2: 50 })], { comunas: ["Las Condes"] })) !== null) F("18.10 · con menos de 30 más igual recomienda ampliar");
  // Con 30 o más en sus comunas y algo sólido, manda la primera forma aunque sumar subiera.
  const uMuchos = [...muchos(15, { comuna: "Las Condes", dorm: 1, rinde: 0.054 }), ...muchos(15, { comuna: "Las Condes", dorm: 2, rinde: 0.046 }), ...muchos(200, { comuna: "Ñuñoa", m2: 50 })];
  if (loQueHariaFranco(ent(uMuchos, { comunas: ["Las Condes"] }))?.k !== "recomienda") F("18.10 · con 30 en sus comunas y una tipología clara, igual recomienda ampliar");
  // Sin comunas elegidas no hay a qué sumar.
  if (loQueHariaFranco(ent(uAmp, { sinDonde: true }))?.k === "ampliar") F("18.10 · sin comunas recomienda ampliar");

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

  // 18.11 · LA PÁGINA CON LAS FORMAS NUEVAS. La segunda forma: el bloque con su frase, sin «Por qué», y «Sumar estas comunas» como enlace
  // (no un segundo botón negro); al tocarlo abre «Dónde buscas» con sus comunas y las vecinas marcadas, y no guarda hasta «Guardar». Sin
  // comunas: la línea informativa y «Elegir dónde buscar», que abre la misma hoja sin marcar nada nuevo.
  const FILA_LC = { ...FILA, comunas: ["Las Condes"] };
  const uAmpP = [...muchos(13, { comuna: "Las Condes", m2: 50 }), ...muchos(20, { comuna: "Ñuñoa", m2: 48 }), ...muchos(15, { comuna: "Providencia", m2: 47 })];
  const mpA = armarMiPerfil(FILA_LC, { m: { tasaPct: 4.5, uf: UF }, aprob: null, enRevision: false, universo: uAmpP, revisados: 19_231 });
  const espA = mpA.tope ? loQueHariaFranco({ universo: uAmpP, topeUF: mpA.tope.topeUF, plazo: mpA.tope.plazo as 30, comunas: ["Las Condes"], aporte: 110_000, uf: UF, sinDonde: false }) : null;
  if (mpA.haria?.forma !== "ampliar" || espA?.k !== "ampliar" || mpA.haria.frase !== textoLoQueHaria(espA).frase) F(`18.11 · Mi perfil no arma la segunda forma con la misma función (${mpA.haria?.frase})`);
  else {
    const hA = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: mpA }))));
    const bA = hA.slice(hA.indexOf('data-mi-perfil="haria"'), hA.indexOf('data-mi-perfil="tope"'));
    if (!bA.includes(`data-mi-perfil="haria-frase">${mpA.haria.frase}<`) || bA.includes(`>${HARIA_COPY.porQue}<`)) F("18.11 · la segunda forma no dice su frase o trae «Por qué»");
    if (!/<button type="button" class="mp-enlace-azul mp-haria-accion" data-mi-perfil="haria-accion-sumar">Sumar estas comunas<\/button>/.test(bA) || /mp-principal/.test(bA)) F("18.11 · «Sumar estas comunas» no es un enlace del bloque");
    const hS = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: mpA, inicial: { hoja: "donde-sumar" } }))));
    const marcadas = [...hS.matchAll(/<label class="mp-comuna" data-on="1"><input type="checkbox"[^>]*\bchecked=""[^>]*\/>([^<]+)<\/label>/g)].map((x) => x[1]).sort();
    const quiere = (mpA.haria.accion?.k === "sumar" ? mpA.haria.accion.comunas : []).slice().sort();
    if (!quiere.length || marcadas.join("|") !== quiere.join("|")) F(`18.11 · «Sumar estas comunas» no abre la hoja con esas comunas marcadas (${marcadas.join(", ")} contra ${quiere.join(", ")})`);
  }
  // Tocar «Sumar estas comunas» abre esa hoja (la de las marcadas), no la de siempre.
  if (!/onClick=\{\(\) => setHoja\(m\.haria!\.accion!\.k === "sumar" \? "donde-sumar" : "donde"\)\}/.test(sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx")))) F("18.11 · «Sumar estas comunas» no abre la hoja con las comunas marcadas");
  // Nada se guarda hasta «Guardar»: la hoja solo envía al tocar el botón (no al abrirse).
  const vistaSrc = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  const hojaDonde = (vistaSrc.match(/function HojaDonde\([^]*?\n\}\n/) ?? [""])[0];
  if (!/useState<string\[\]>\(marcadas \? \[\.\.\.marcadas\] :/.test(hojaDonde) || /useEffect/.test(hojaDonde) || (hojaDonde.match(/enviar\(/g) ?? []).length !== 2) F("18.11 · la hoja de «Sumar estas comunas» no parte con las marcadas o guarda sin que la persona confirme");
  // Sin comunas: la línea informativa y «Elegir dónde buscar».
  const uZ = [...muchos(15, { comuna: "Macul", dorm: 1, rinde: 0.058 }), ...muchos(15, { comuna: "Ñuñoa", dorm: 2, rinde: 0.048 })];
  const mpZ = armarMiPerfil({ ...FILA, donde: "convenga", comunas: [] }, { m: { tasaPct: 4.5, uf: UF }, aprob: null, enRevision: false, universo: uZ, revisados: 19_231 });
  const hZ = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: mpZ }))));
  if (!/data-mi-perfil="haria-zonas"><b>No me dijiste dónde\.<\/b> Dentro de tu tope rinden más /.test(hZ) || !/data-mi-perfil="haria-accion-donde">Elegir dónde buscar</.test(hZ)) F("18.11 · sin comunas no dibuja la línea informativa o «Elegir dónde buscar»");
  const mpM = armarMiPerfil({ ...FILA, donde: "metro", comunas: [] }, { m: { tasaPct: 4.5, uf: UF }, aprob: null, enRevision: false, universo: uZ, revisados: 19_231 });
  if (mpM.haria?.razones.some((r) => r.k === "zonas") || mpM.haria?.accion) F("18.11 · cerca del metro Mi perfil dice «No me dijiste dónde»");

  // 18.13 · LA HOJA «DÓNDE BUSCAS» NO SE CONTRADICE (revisión de Claude, 19-dic-2026): el cuadro de arriba dice lo que está marcado y vuelve
  // a «Donde convenga» (que se puede tocar) solo sin ninguna marcada. Desde «Sumar estas comunas», desde la fila y desde «Elegir dónde buscar».
  const hoja = (m: typeof mp, h: string) => { const x = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m, inicial: { hoja: h as never } })))); return x.slice(x.indexOf('data-mi-perfil="hoja-donde"')); };
  const cuadro = (x: string) => (x.match(/data-mi-perfil="donde-(marcadas|convenga)"[^>]*>([^<]*)</) ?? []).slice(1).join(":");
  if (mpA.haria?.accion?.k === "sumar") { const q = cuadro(hoja(mpA, "donde-sumar")); if (q !== `marcadas:${mpA.haria.accion.comunas.length <= 2 ? mpA.haria.accion.comunas.join(" y ") : `${mpA.haria.accion.comunas[0]} y ${mpA.haria.accion.comunas.length - 1} más`}`) F(`18.13 · desde «Sumar estas comunas» el cuadro no dice las marcadas («${q}»)`); }
  if (cuadro(hoja(mp, "donde")) !== "marcadas:Ñuñoa y Macul") F(`18.13 · desde la fila el cuadro no dice sus comunas («${cuadro(hoja(mp, "donde"))}»)`);
  const hZ2 = hoja(mpZ, "donde");
  if (cuadro(hZ2) !== "convenga:Donde convenga" || !/<button type="button" class="mp-opcion-b" data-on="1" data-mi-perfil="donde-convenga">/.test(hZ2)) F(`18.13 · sin comunas («Elegir dónde buscar») el cuadro no es «Donde convenga», marcado y tocable («${cuadro(hZ2)}»)`);
  // A 360 × 740 sin comunas, el botón negro entero sin bajar: el enlace del bloque se monta sobre el aire (sin perder sus 44 px).
  const cssH = leer("src/app/explorar/perfil/perfil.css");
  if (!/\.mp-haria-accion \{ align-self: flex-start; margin: -10px 0 -12px;/.test(cssH) || !/\.mp-enlace-azul \{[^}]*min-height: 44px;/.test(cssH)) F("18.13 · el enlace del bloque volvió a ocupar su fila entera (o perdió sus 44 px)");
  if (/data-mi-perfil="donde-convenga"/.test(hoja(mp, "donde"))) F("18.13 · con comunas marcadas igual se ofrece «Donde convenga» como si estuviera elegido");

  // 18.12 · MI PERFIL EN COMPUTADOR (lámina 24) Y EL CÍRCULO EN LA ESQUINA (revisión de Claude, puntos 4 y 5, 19-dic-2026). Desde 1024 px,
  // dos columnas con un ancho máximo de 1080: a la izquierda el resultado (lo que haría Franco, el tope, el botón negro y los 3), a la
  // derecha los datos; bajo 1024, una columna como siempre (las columnas no forman caja y los 3 van al final). La izquierda queda fija solo
  // si cabe en el alto de la ventana; al guardar, el tope dice «Calculando tu tope…». El círculo, a 24 px de la esquina, con la frase a su
  // izquierda, nunca sobre la columna de los datos ni sobre un texto.
  const cssP = sinComentarios(leer("src/app/explorar/perfil/perfil.css"));
  const ultimaMedia = cssP.slice(cssP.lastIndexOf("@media (min-width: 1024px) {"));
  const regla = (sel: string, bloque = cssP) => (bloque.match(new RegExp(`(?:^|\\n)\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`)) ?? [])[1] ?? "";
  if (!/display: contents;/.test(regla(".mp-cols, .mp-col-res, .mp-col-datos")) || !/order: 1;/.test(regla(".mp-tres-bloque"))) F("18.12 · bajo 1024 px las columnas forman caja o los 3 no van al final");
  if (!/max-width: 1080px;/.test(regla(".mp-cuerpo", ultimaMedia)) || !/display: grid; grid-template-columns: minmax\(0, 500px\) minmax\(0, 1fr\);/.test(regla(".mp-cols", ultimaMedia))) F("18.12 · desde 1024 px no son dos columnas con un ancho máximo de 1080");
  if (!/order: 0;/.test(regla(".mp-tres-bloque", ultimaMedia)) || !/position: sticky; top: calc\(56px \+ 20px\);/.test(regla(".mp-col-res[data-fija]", ultimaMedia))) F("18.12 · en computador los 3 no van bajo el botón o la columna fija no queda bajo la barra");
  // Las reglas de computador ganan en la cascada: ninguna regla suelta de esos mismos selectores viene después del bloque.
  const despues = cssP.slice(cssP.lastIndexOf("@media (min-width: 1024px) {")).replace(/^[^]*?\n\}/, "");
  for (const sel of [...ultimaMedia.matchAll(/\n\s*([.][^{\n]+?) \{/g)].map((x) => x[1])) if (despues.includes(`\n${sel} {`)) F(`18.12 · «${sel}» se redefine después de las reglas de computador y les gana`);
  // La columna fija solo si cabe: el hook la mide contra el alto de la ventana menos la barra y su margen.
  const vistaC = sinComentarios(leer("src/app/explorar/perfil/vista-mi-perfil.tsx"));
  if (!/el\.getBoundingClientRect\(\)\.height <= window\.innerHeight - ALTO_BARRA_MP - 2 \* MARGEN_COLUMNA_FIJA/.test(vistaC) || !/window\.matchMedia\("\(min-width: 1024px\)"\)\.matches &&/.test(vistaC) || !/data-fija=\{colFija \? "1" : undefined\}/.test(vistaC)) F("18.12 · la columna del resultado queda fija sin medir si cabe");
  // El orden en la página: la izquierda lleva el resultado y los 3; la derecha, los datos.
  const hC = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: mp }))));
  const iRes = hC.indexOf('data-mi-perfil="col-resultado"'), iDat = hC.indexOf('data-mi-perfil="col-datos"');
  const izq = hC.slice(iRes, iDat), der = hC.slice(iDat);
  if (iRes < 0 || iDat < 0 || !['data-mi-perfil="haria"', 'data-mi-perfil="tope"', "mp-principal", "mp-tres-bloque"].every((x) => izq.includes(x)) || /mp-datos|mp-pasos/.test(izq) || !/mp-datos/.test(der) || /mp-principal|data-mi-perfil="tope"/.test(der)) F("18.12 · la columna de la izquierda no es el resultado o la de la derecha no son los datos");
  for (const c of ["medias", "lejos"] as const) {
    const fila = c === "medias" ? { ...FILA, pie_uf: null } : { ...FILA, pie_uf: 150 };
    const hx = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: armarMiPerfil(fila, { m: { tasaPct: 4.5, uf: UF }, aprob: null, enRevision: false, universo: uCom, revisados: 19_231 }) }))));
    if (!hx.includes('data-mi-perfil="col-resultado"') || !hx.includes('data-mi-perfil="col-datos"')) F(`18.12 · el estado «${c}» no va en dos columnas`);
  }
  // Calculando: el tope cambia su cifra por «Calculando tu tope…».
  const hCalc = callado(() => renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: ROUTER }, createElement(VistaMiPerfil, { m: mp, inicial: { calculando: true } }))));
  const tCalc = hCalc.slice(hCalc.indexOf('data-mi-perfil="tope"'), hCalc.indexOf("mp-principal"));
  if (!tCalc.includes(`data-mi-perfil="tope-calculando">${P.calculando}<`) || tCalc.includes('data-mi-perfil="tope-cifra"')) F("18.12 · al guardar, la tarjeta del tope no dice «Calculando tu tope…»");
  // El círculo: desde 768 px, a 24 px de la esquina; la frase a su izquierda (24 + 60 + 12); el cuerpo le deja su franja de 108 px.
  if (!/@media \(min-width: 768px\) \{\s*\.mp-franco \{ right: 24px; bottom: calc\(24px \+ var\(--alto-aviso-cookies, 0px\)\);/.test(cssP) || /calc\(50% - 280px/.test(cssP)) F("18.12 · en computador el círculo no va a 24 px de la esquina (o sigue junto a la columna)");
  if (!/@media \(min-width: 768px\) \{\s*\.mp-burbuja-caja \{ right: calc\(24px \+ 60px \+ 12px\);/.test(cssP) || /left: calc\(50% \+ 280px/.test(cssP)) F("18.12 · la frase no va a la izquierda del círculo de la esquina");
  if (!/padding-right: max\(24px, calc\(108px - \(100vw - 1080px\) \/ 2\)\);/.test(regla(".mp-cuerpo", ultimaMedia))) F("18.12 · entre 1024 y 1300 px el círculo puede quedar sobre la columna de los datos");
  // En computador la frase no tapa ningún texto (ya no solo las cifras): va sobre la página, no en el margen.
  const tapa = (vistaC.match(/function tapaAlgo\([^]*?\n\}/) ?? [""])[0];
  if (!/if \(!n\.textContent\?\.trim\(\)\) continue;/.test(tapa) || /ES_VALOR/.test(tapa)) F("18.12 · en computador la frase puede tapar un texto sin cifras");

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
