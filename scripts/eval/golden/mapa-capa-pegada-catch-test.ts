// ============================================================================
// TIER MAPA-CAPA-PEGADA — la capa del mapa (puntos, grupos, zonas y metro) va pegada al mapa al arrastrar y al hacer zoom (03-dic-2026).
// El salto: Google llama a `ov.draw` en cada cuadro del gesto, pero el dibujo se pedía para el cuadro SIGUIENTE (requestAnimationFrame),
// y además se redibujaba con `bounds_changed`. La capa quedaba un cuadro o más atrás del mapa base y después se acomodaba.
//   1 · `ov.draw` pinta en el acto (`pintarYa()`), sin pasar por el cuadro siguiente.
//   2 · Nada redibuja con `bounds_changed` (ov.draw ya cubre cada cuadro del gesto).
//   3 · Los cambios de datos (filtros, el elegido, el tema, el tamaño) siguen juntándose en un cuadro con requestAnimationFrame.
//   4 · El toque mira los dibujos del último pintado, que ahora es el del mismo cuadro.
// LA FLUIDEZ (03-dic-2026, segunda vuelta): el dibujo costaba ~190 ms (medido en el preview) por pasar los ~19 mil deptos por la proyección
// de Google; y al arrastrar se pintaba cada cuadro.
//   5 · El dibujo proyecta con la cuenta propia (Mercator lineal sacado de dos esquinas), no depto por depto con Google.
//   6 · CANVAS CON MARGEN: ov.draw solo corre el canvas si se puede (correrLienzo: misma escala y lo que se ve dentro de lo pintado);
//       si no, pinta. Mientras el zoom cambia pinta sin margen, y con el mapa quieto (idle) vuelve a pintar con margen.
//   7 · El toque resta dónde quedó la esquina del canvas (los dibujos están en píxeles del canvas).
//   8 · El orden de los deptos no depende del orden en que llegan (se ordena una vez por lista, no en cada dibujo).
//   9 · La grilla de los nombres responde lo mismo que recorrer todas las cajas.
//  10 · Tercera vuelta (bajo 16 ms): la capa proyecta desde el lugar de cada depto en el mundo ya calculado (`lineal`, la misma cuenta que
//       aPixel) y da el mismo dibujo; las cifras puestas van en una grilla que responde lo mismo que preguntarle a cada una; y los anchos
//       de las cifras se guardan entre dibujos solo con las fuentes cargadas.
//  11 · Antes del merge (03-dic-2026): la proyección propia en los extremos. Con el mundo entero a la vista (zoom 0 a 2) las dos esquinas
//       caían en otra copia del mundo y la capa se corría cientos de píxeles (medido en el preview: 768 px a zoom 0). escalaDeVista,
//       contra una proyección de prueba que repite el mundo como Google, cae donde mismo en zoom 0 a 22, cerca del antimeridiano y en
//       ventanas de varios tamaños; y el mapa ubica el canvas con su `esquina`.
//  12 · El tope al alejarse (03-dic-2026): el mapa no baja de ZOOM_MIN_MAPA, y con ese zoom el Gran Santiago (la caja de los deptos medida
//       ese día, sin recortar) cabe con margen en un celular de 360 × 600 y en un notebook de 1366 × 500.
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK. 0 tokens, 0 lecturas.
// Solo:  node --import tsx scripts/eval/golden/mapa-capa-pegada-catch-test.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sinComentarios } from "./lectura-paginada-catch-test";
import { componerCapa, GrillaEtiquetas, type ItemCapa } from "../../../src/lib/explorar/capa-canvas";
import { choca, GrillaCajas } from "../../../src/lib/explorar/capas-referencia";
import { proyectar } from "../../../src/lib/explorar/explorar";
import { escalaDeVista, type LatLngMapa, type PuntoMapa } from "../../../src/lib/explorar/escala-mapa";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (f: string) => readFileSync(join(RAIZ, f), "utf8");

export async function runMapaCapaPegadaTier(): Promise<{ hard: number }> {
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  console.log("\n─── TIER MAPA-CAPA-PEGADA (la capa del mapa pinta en el mismo cuadro que Google, sin redibujo por bounds_changed · 0 tokens) ───");
  const src = sinComentarios(leer("src/app/explorar/mapa-explorar.tsx"));

  // 1 · El cuerpo de ov.draw (una sola asignación, en una línea): llama a pintarYa() y no al dibujo del cuadro siguiente.
  const asign = [...src.matchAll(/\bov\.draw\s*=\s*\(\)\s*=>\s*\{([^\n]*)\};/g)];
  if (asign.length !== 1) F(`1 · no encuentro UNA asignación de ov.draw en una línea (hay ${asign.length}): el instrumento no corrió`);
  else {
    const cuerpo = asign[0][1];
    if (!/\bpintarYa\(\)/.test(cuerpo)) F("1 · ov.draw no pinta en el acto (no llama a pintarYa())");
    if (/dibujarRef\.current\(\)|requestAnimationFrame/.test(cuerpo)) F("1 · ov.draw deja el dibujo para el cuadro siguiente");
  }
  // pintarYa existe y es la que dibuja (no un nombre vacío).
  if (!/const pintarYa = \(\) => \{/.test(src)) F("1 · no existe pintarYa");

  // 2 · Sin redibujo por bounds_changed.
  if (/addListener\(\s*"bounds_changed"/.test(src)) F("2 · el mapa sigue redibujando con bounds_changed (llega después del cuadro de Google)");

  // 3 · Los cambios de datos se juntan en un cuadro: dibujarRef pide requestAnimationFrame y llama a pintarYa.
  const dib = src.match(/dibujarRef\.current = \(\) => \{([^\n]*)\};/);
  if (!dib) F("3 · no encuentro el dibujo de los cambios de datos (dibujarRef): el instrumento no corrió");
  else if (!/requestAnimationFrame/.test(dib[1]) || !/pintarYa\(\)/.test(dib[1])) F("3 · los cambios de datos ya no se juntan en un cuadro (dibujarRef sin requestAnimationFrame → pintarYa)");

  // 4 · El toque mira los dibujos del último pintado.
  if (!/tocado\(dibujosRef\.current,/.test(src)) F("4 · el toque no mira los dibujos del último pintado");

  // 5 · La proyección propia: el cuerpo del dibujo no llama a Google por depto, y el aPixel que reciben la capa y las referencias es la cuenta.
  const iCuerpo = src.indexOf("const pintarCuerpo = () => {"), fCuerpo = src.indexOf("dibujarRef.current = () =>", iCuerpo);
  const cuerpoDib = iCuerpo < 0 || fCuerpo < 0 ? "" : src.slice(iCuerpo, fCuerpo);
  if (!cuerpoDib) F("5 · no encuentro el cuerpo del dibujo (pintarCuerpo): el instrumento no corrió");
  else {
    if (/fromLatLngToContainerPixel\(/.test(cuerpoDib)) F("5 · el dibujo vuelve a proyectar con Google (fromLatLngToContainerPixel)");
    if (!/const aPixel = \(lat: number, lng: number\) => \{ const m = proyectar\(lat, lng, 0\);/.test(cuerpoDib)) F("5 · el aPixel del dibujo no es la proyección propia");
    if (!/componerCapa\(itemsRef\.current, \{[^}]*\baPixel,/.test(cuerpoDib) || !/componerReferencias\(refs, \{[^\n]*\baPixel \}\)/.test(cuerpoDib)) F("5 · la capa o las referencias no reciben la proyección propia");
    if (!/const margen = pintada && \(!mismaEscala\(esc\.ax, pintada\.ax\) \|\| !mismaEscala\(esc\.ay, pintada\.ay\)\) \? 0 : MARGEN_LIENZO_PX;/.test(cuerpoDib)) F("6 · el dibujo no elige el margen (sin margen mientras cambia el zoom, con margen si no)");
  }
  // La cuenta propia es la de Google: Mercator lineal. Dos puntos cualquiera y su escala reproducen un tercero.
  {
    const a = proyectar(-33.40, -70.70, 0), b = proyectar(-33.50, -70.55, 0), c = proyectar(-33.45, -70.62, 0);
    const z14a = proyectar(-33.40, -70.70, 14), z14b = proyectar(-33.50, -70.55, 14), z14c = proyectar(-33.45, -70.62, 14);
    const ax = (z14b.x - z14a.x) / (b.x - a.x), ay = (z14b.y - z14a.y) / (b.y - a.y);
    if (Math.hypot(ax * (c.x - a.x) + z14a.x - z14c.x, ay * (c.y - a.y) + z14a.y - z14c.y) > 1e-6) F("5 · la proyección propia no es lineal entre zooms (no reproduce a Google)");
  }

  // 6 · ov.draw corre el canvas cuando puede y si no pinta; correrLienzo mira la escala y que lo que se ve quede dentro de lo pintado.
  if (asign.length === 1 && !/if \(pendiente \|\| !correrLienzo\(\)\) pintarYa\(\);/.test(asign[0][1])) F("6 · ov.draw no usa el canvas con margen (correrLienzo antes de pintar, y pinta si había datos pendientes)");
  const iCorrer = src.indexOf("const correrLienzo = (): boolean => {"), fCorrer = src.indexOf("\n      };", iCorrer);
  const correr = iCorrer < 0 || fCorrer < 0 ? "" : src.slice(iCorrer, fCorrer);
  if (!correr) F("6 · no encuentro correrLienzo: el instrumento no corrió");
  else {
    if (!/!mismaEscala\(esc\.ax, pintada\.ax\) \|\| !mismaEscala\(esc\.ay, pintada\.ay\)\) return false;/.test(correr)) F("6 · correrLienzo corre el canvas aunque cambió el zoom");
    if (!/if \(ox > 0\.5 \|\| oy > 0\.5 \|\| ox \+ pintada\.wc < w - 0\.5 \|\| oy \+ pintada\.hc < h - 0\.5\) return false;/.test(correr)) F("6 · correrLienzo corre el canvas aunque lo que se ve salió de lo pintado");
    if (!/origen = \{ x: ox, y: oy \};/.test(correr)) F("7 · correrLienzo no anota dónde quedó la esquina del canvas (el toque caería corrido)");
  }
  if (!/map\.addListener\("idle", \(\) => \{ if \(pintada\?\.margen === 0\) dibujarRef\.current\(\); \}\);/.test(src)) F("6 · después de un zoom no se vuelve a pintar con margen (idle)");

  // 7 · El toque resta la esquina del canvas.
  if (!/tocado\(dibujosRef\.current, p\.x - origen\.x, p\.y - origen\.y\)/.test(src)) F("7 · el toque no resta la esquina del canvas (con el canvas corrido, caería en otro depto)");

  // 8 · El orden no depende del orden de llegada (a media distancia y cerca), con la proyección propia a zoom 14 y 16.
  {
    const items: ItemCapa[] = [];
    let semilla = 7;
    const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    for (let i = 0; i < 600; i++) items.push({ id: `d${String(i).padStart(4, "0")}-${Math.floor(azar() * 1e6)}`, lat: -33.44 + (azar() - 0.5) * 0.02, lng: -70.64 + (azar() - 0.5) * 0.03, clase: (["comprar", "ajustar", "no"] as const)[i % 3], texto: `UF ${2000 + i}`, puntaje: i % 5 ? 40 + (i % 50) : null } as ItemCapa);
    const revuelto = [...items].sort(() => azar() - 0.5);
    for (const zoom of [14, 16]) {
      const c0 = proyectar(-33.433, -70.656, zoom);
      const o = { zoom, elegido: null, ancho: (t: string) => t.length * 7, vista: { w: 1200, h: 700 }, aPixel: (lat: number, lng: number) => { const p = proyectar(lat, lng, zoom); return { x: p.x - c0.x, y: p.y - c0.y }; } };
      const a = JSON.stringify(componerCapa(items, o)), b = JSON.stringify(componerCapa(revuelto, o));
      if (a !== b) F(`8 · a zoom ${zoom} el dibujo cambia según el orden en que llegan los deptos (se perdió el orden fijo)`);
      if (componerCapa(items, o).length < 50) F(`8 · a zoom ${zoom} la prueba no dibuja casi nada: el instrumento no corrió`);
    }
  }

  // 9 · La grilla responde igual que recorrer todas las cajas (1.500 cajas, 3.000 preguntas).
  {
    let semilla = 11;
    const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    const caja = () => { const x = azar() * 1400 - 100, y = azar() * 800 - 100, w = 4 + azar() * 120, h = 4 + azar() * 30; return { x0: x, y0: y, x1: x + w, y1: y + h }; };
    const cajas = Array.from({ length: 1500 }, caja), grilla = new GrillaCajas();
    for (const c of cajas) grilla.push(c);
    let distintas = 0, si = 0;
    for (let i = 0; i < 3000; i++) { const q = caja(), lineal = cajas.some((c) => choca(c, q)); if (lineal) si++; if (grilla.some(q) !== lineal) distintas++; }
    if (distintas) F(`9 · la grilla de los nombres responde distinto que recorrer todas las cajas en ${distintas} de 3.000 preguntas`);
    if (si === 0 || si === 3000) F("9 · la prueba de la grilla no tiene choques y no-choques: el instrumento no corrió");
  }

  // 10 · Con `lineal` el dibujo es el mismo que con aPixel (lejos, a media distancia y cerca; con y sin elegido), y el mapa le pasa la
  //      misma cuenta que a aPixel.
  {
    const items: ItemCapa[] = [];
    let semilla = 23;
    const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    for (let i = 0; i < 1500; i++) items.push({ id: `l${String(i).padStart(4, "0")}`, lat: -33.44 + (azar() - 0.5) * 0.03, lng: -70.64 + (azar() - 0.5) * 0.04, clase: (["comprar", "ajustar", "no"] as const)[i % 3], texto: `UF ${2000 + (i % 400)}`, puntaje: i % 7 ? 30 + (i % 60) : null } as ItemCapa);
    const m0 = proyectar(-33.43, -70.66, 0);
    let dibujaron = 0;
    for (const zoom of [12, 14, 16, 17]) for (const elegido of [null, items[3].id]) {
      const k = 2 ** zoom, lineal = { ax: k, ay: k, mx: m0.x, my: m0.y, dx: 40, dy: 30 };
      const aPixel = (lat: number, lng: number) => { const m = proyectar(lat, lng, 0); return { x: k * (m.x - m0.x) + 40, y: k * (m.y - m0.y) + 30 }; };
      const o = { zoom, elegido, ancho: (t: string) => t.length * 7, vista: { w: 1300, h: 760 }, aPixel };
      const a = componerCapa(items, o), b = componerCapa(items, { ...o, lineal });
      if (JSON.stringify(a) !== JSON.stringify(b)) F(`10 · a zoom ${zoom}${elegido ? " con elegido" : ""} la capa con la cuenta ya calculada (lineal) dibuja distinto que con aPixel`);
      dibujaron += a.length;
      if (zoom >= 16 && !a.some((d) => d.tipo === "etiqueta")) F(`10 · a zoom ${zoom} la prueba no pone cifras: el instrumento no corrió`);
      if (zoom === 16 && !a.some((d) => d.tipo === "punto")) F(`10 · a zoom ${zoom} la prueba no tiene cifras que chocan: el instrumento no corrió`);
    }
    if (dibujaron < 300) F("10 · la prueba de lineal no dibuja casi nada: el instrumento no corrió");
  }
  {
    // La grilla de las cifras: 1.200 cifras puestas al azar y 4.000 preguntas, contra preguntarle a cada una.
    let semilla = 31;
    const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    const et = () => ({ x: azar() * 1500 - 50, y: azar() * 900 - 50, w: 30 + azar() * 140, h: 18 + azar() * 16 });
    const puestas = Array.from({ length: 1200 }, et), g = new GrillaEtiquetas();
    for (const e of puestas) g.push(e);
    let distintas = 0, si = 0;
    for (let i = 0; i < 4000; i++) {
      const e = et(), uno = puestas.some((q) => Math.abs(q.x - e.x) * 2 < q.w + e.w && Math.abs(q.y - e.y) * 2 < q.h + e.h);
      if (uno) si++;
      if (g.choca(e) !== uno) distintas++;
    }
    if (distintas) F(`10 · la grilla de las cifras responde distinto que preguntarle a cada una en ${distintas} de 4.000 preguntas`);
    if (si === 0 || si === 4000) F("10 · la prueba de la grilla de cifras no tiene choques y no-choques: el instrumento no corrió");
  }
  if (!/aPixel, lineal: \{ ax: esc\.ax, ay: esc\.ay, mx: esc\.mx, my: esc\.my, dx: margen, dy: margen \},/.test(cuerpoDib)) F("10 · el mapa no le pasa a la capa la cuenta ya calculada, o no es la misma que aPixel");
  if (!/const anchos = fuentesListas \? anchosPin : new Map<string, number>\(\);/.test(cuerpoDib) || !/const fuentesListas = typeof document !== "undefined" && document\.fonts\?\.status === "loaded";/.test(cuerpoDib)) F("10 · los anchos de las cifras se guardan entre dibujos sin esperar las fuentes (o no se guardan)");

  // 11 · La proyección propia en los extremos, contra una proyección de prueba que se porta como la de Google: el mundo se repite cada
  //      256 · 2^zoom px, un punto se ubica en la copia más cercana al centro, la lng vuelve a [-180, 180) y la capa está corrida de la vista.
  {
    const latLng = (lat: number, lng: number): LatLngMapa => ({ lat: () => lat, lng: () => lng });
    const punto = (x: number, y: number): PuntoMapa => ({ x, y });
    const falsa = (zoom: number, centro: { lat: number; lng: number }, w: number, h: number, corrCapa: PuntoMapa) => {
      const W0 = 256 * 2 ** zoom, c = proyectar(centro.lat, centro.lng, zoom), x0 = c.x - w / 2, y0 = c.y - h / 2;
      const aVista = (ll: LatLngMapa) => { const m = proyectar(ll.lat(), ll.lng(), zoom); const k = Math.round((c.x - m.x) / W0); return { x: m.x + k * W0 - x0, y: m.y - y0 }; };
      return {
        fromContainerPixelToLatLng: (p: PuntoMapa) => {
          const x = x0 + p.x, y = Math.min(Math.max(y0 + p.y, 0), W0);
          const lng = (((x / W0) * 360 + 180) % 360 + 360) % 360 - 180;
          const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / W0))) * 180) / Math.PI;
          return latLng(lat, lng);
        },
        fromLatLngToContainerPixel: aVista,
        fromLatLngToDivPixel: (ll: LatLngMapa) => { const v = aVista(ll); return { x: v.x + corrCapa.x, y: v.y + corrCapa.y }; },
      };
    };
    const REF = { lat: -33.4489, lng: -70.6393 };
    const deptos = Array.from({ length: 200 }, (_, i) => ({ lat: -33.62 + (i % 20) * 0.017, lng: -70.85 + Math.floor(i / 20) * 0.04 }));
    let casos = 0, peor = 0, peorCaso = "";
    for (const zoom of [0, 1, 2, 3, 5, 9, 12, 14, 16, 19, 22]) for (const centro of [REF, { lat: -33.40, lng: -70.55 }, { lat: 10, lng: 175 }, { lat: -20, lng: -178 }, { lat: 60, lng: 100 }]) for (const [w, h] of [[1440, 494], [390, 700], [1920, 980], [2600, 400]]) {
      const corr = { x: 1234.5, y: -77.25 }, proy = falsa(zoom, centro, w, h, corr);
      const esc = escalaDeVista(proy, w, h, zoom, REF, { punto, latLng });
      if (!esc) { F(`11 · escalaDeVista no da escala a zoom ${zoom} (${w}×${h})`); continue; }
      casos++;
      if (Math.hypot(esc.esquina.x - corr.x, esc.esquina.y - corr.y) > 1e-6) F(`11 · a zoom ${zoom} la esquina del canvas no es la de la capa de Google`);
      for (const d of deptos) {
        const m = proyectar(d.lat, d.lng, 0), g = proy.fromLatLngToContainerPixel(latLng(d.lat, d.lng));
        const e = Math.hypot(esc.ax * (m.x - esc.mx) - g.x, esc.ay * (m.y - esc.my) - g.y);
        if (e > peor) { peor = e; peorCaso = `zoom ${zoom}, centro ${centro.lat},${centro.lng}, ${w}×${h}`; }
      }
    }
    if (peor > 1e-3) F(`11 · la proyección propia se aleja de la de Google hasta ${peor.toFixed(3)} px (${peorCaso})`);
    if (casos < 200) F("11 · la prueba de los extremos casi no corrió");
  }
  if (!/const escalaDe = \(proy: any, w: number, h: number\) => escalaDeVista\(proy, w, h, map\.getZoom\(\) \?\? 0, CENTRO_SANTIAGO,/.test(src)) F("11 · el mapa no saca la escala de escalaDeVista (con Santiago de referencia)");
  if ((src.match(/const esquina = esc\.esquina;/g) ?? []).length !== 2 || /fromLatLngToDivPixel\(esc\./.test(src)) F("11 · el canvas no se ubica con la esquina de escalaDeVista (al pintar y al correrse)");

  // 12 · El tope al alejarse.
  {
    const mZ = src.match(/const ZOOM_MIN_MAPA = (\d+);/), zMin = mZ ? Number(mZ[1]) : NaN;
    if (!mZ) F("12 · no encuentro ZOOM_MIN_MAPA: el instrumento no corrió");
    else {
      if (!/center: CENTRO_SANTIAGO, zoom: 11, minZoom: ZOOM_MIN_MAPA,/.test(src)) F("12 · el mapa no usa ZOOM_MIN_MAPA como zoom mínimo (se puede alejar hasta ver el mundo repetido)");
      // La caja de los 18.844 deptos del 03-dic-2026, sin recortar. Con margen: cabe al menos 1,3 veces en cada pantalla.
      const a = proyectar(-33.282, -70.798, zMin), b = proyectar(-33.632, -70.486, zMin), cw = b.x - a.x, ch = b.y - a.y;
      for (const [w, h] of [[360, 600], [1366, 500]]) if (Math.min(w / cw, h / ch) < 1.3) F(`12 · con zoom ${zMin} el Gran Santiago no cabe con margen en ${w} × ${h}`);
      if (zMin < 9) F("12 · el zoom mínimo deja ver mucho más que Santiago");
    }
  }

  // ACTA (03-dic-2026): verificado EN ROJO mutando el código que vigila; el resultado de cada mutación va en el reporte del arreglo.
  console.log(fallas.length ? fallas.map((f) => `  ✗ ${f}`).join("\n") : "  ✓ MAPA-CAPA-PEGADA verde");
  return { hard: fallas.length };
}

if (require.main === module) runMapaCapaPegadaTier().then((r) => process.exit(r.hard ? 1 : 0));
