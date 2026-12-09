// ─────────────────────────────────────────────────────────────────────────────
// TIER HOJAS-ARRASTRE · LA BARRITA DE UNA HOJA SE ARRASTRA (09-dic-2026, pedido F de Fabrizio en el recorrido de la página). En su teléfono,
// tirar hacia abajo la barrita de la hoja de Franco no hacía nada y el navegador recargaba la página. Corre dentro del QUICK; puro y
// estático (no abre un navegador, no escribe en la base, no llama al modelo). Cada bloque se verificó en rojo mutando lo que vigila.
//  1 · el umbral: soltar a más de 80 px cierra, a menos vuelve; una tirada rápida cierra desde 24 px (src/components/hoja/arrastre.ts).
//  2 · el gancho: con el dedo y no con el mouse, nada que se toque adentro arrastra, la zona no le deja el gesto al navegador
//      (touch-action: none) y mientras está abierta la hoja, `html.hoja-abierta` apaga el «tirar para actualizar» (globals.css).
//  3 · TODA barrita del código (una clase cuyo tramo es «asa») está en una hoja que se arrastra: con la zona del gancho en el mismo
//      elemento, o con el arrastre propio de esa hoja (la tarjeta del depto, la lista, el glosario del informe, la barra de abajo del mapa,
//      que se tira hacia arriba). Una barrita nueva sin arrastre pone rojo el tier; la hoja que no se arrastra no lleva barrita.
//  4 · Franco en el mapa y en el informe se arrastran desde la barrita Y desde la cabecera, y el hilo hace scroll sin recargar.
//  5 · las hojas abiertas sin arrastre propio del gancho (filtros, lista, tarjeta, glosario) tampoco recargan la página.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { cierraAlSoltar, UMBRAL_CIERRE_PX } from "../../../src/components/hoja/arrastre";

const leer = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[^]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
function archivos(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) archivos(p, out);
    else if (f.endsWith(".tsx")) out.push(p.replace(/\\/g, "/"));
  }
  return out;
}

/** Las hojas con su propio arrastre (anterior al gancho) y lo que lo prueba en el mismo elemento de la barrita o en su contenedor. */
const ARRASTRE_PROPIO: Record<string, RegExp> = {
  "src/app/explorar/tarjeta-pin.tsx": /<section ref=\{hoja\} className="ex-tarjeta-wrap".*onPointerDown=\{alBajar\} onPointerMove=\{alMover\} onPointerUp=\{alSoltar\}/,
  "src/app/explorar/lista-portal.tsx": /<div className="ex-lista-arriba" onTouchStart=\{alEmpezar\} onTouchMove=\{alMover\} onTouchEnd=\{alSoltar\}[^>]*>\s*<span className="ex-asa ex-lista-asa"/,
  "src/components/analysis/hallazgos/vocabulario.tsx": /hoja\.addEventListener\("touchstart", onStart/,
  "src/app/explorar/desglose.tsx": /<button type="button" className="ex-hoja"[^]{0,400}?onPointerUp=\{\(e\) => \{ const y = y0\.current; y0\.current = null; if \(y != null && y - e\.clientY > SUBIR_PARA_ABRIR_PX\) alVerLista\(\); \}\}>\s*<span className="ex-asa"/,
};

export async function runHojasArrastre(): Promise<{ hard: number }> {
  console.log("\n─── TIER HOJAS-ARRASTRE (la barrita se arrastra y la hoja abierta no recarga la página · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  try {
    // 1 · el umbral
    if (UMBRAL_CIERRE_PX !== 80) F(`1 · el umbral de cierre es ${UMBRAL_CIERRE_PX} px (se fijó en 80)`);
    if (cierraAlSoltar(79, 0) || !cierraAlSoltar(81, 0)) F("1 · soltar a 79 px cierra, o a 81 px no cierra");
    if (!cierraAlSoltar(30, 0.6) || cierraAlSoltar(20, 1) || cierraAlSoltar(60, 0.3)) F("1 · la tirada rápida no cierra desde 24 px (o cierra un arrastre lento y corto)");

    // 2 · el gancho
    const gancho = sinComentarios(leer("src/components/hoja/arrastre.ts"));
    if (!/if \(!activo \|\| e\.pointerType === "mouse"\) return;/.test(gancho)) F("2 · el arrastre responde al mouse (en el computador las hojas son paneles)");
    if (!/if \(\(e\.target as HTMLElement\)\.closest\(INTERACTIVO\)\) return;/.test(gancho) || !/const INTERACTIVO = "button, a, input, textarea, select/.test(gancho)) F("2 · tocar un botón o un campo de la cabecera arrastra la hoja");
    if (!/style: activo \? \{ touchAction: "none" \} : \{\}/.test(gancho)) F("2 · la zona le deja el gesto al navegador (sin touch-action: none, recarga la página)");
    if (!/useSinRecargar\(activo\);/.test(gancho) || !/document\.documentElement\.classList\.add\("hoja-abierta"\)/.test(gancho)) F("2 · la hoja que se arrastra no apaga el «tirar para actualizar»");
    if (!/if \(!cancelado && cierraAlSoltar\(x\.dy, x\.vel\)\)/.test(gancho) || !/else poner\(0, true\);/.test(gancho)) F("2 · al soltar no decide con cierraAlSoltar (o el arrastre corto no vuelve a su lugar)");
    const css = leer("src/app/globals.css");
    if (!/html\.hoja-abierta,\nhtml\.hoja-abierta body \{\n {2}overscroll-behavior-y: none;\n\}/.test(css)) F("2 · globals.css no apaga el «tirar para actualizar» con html.hoja-abierta");

    // 3 · toda barrita se arrastra
    const conAsa: string[] = [];
    for (const f of archivos("src")) {
      const src = sinComentarios(leer(f));
      // Cada elemento con una clase cuyo tramo es «asa» (as-asa-fija, ex-hoja-asa, lqs-asa…; no «tasa» ni «casa»).
      for (const m of Array.from(src.matchAll(/<(span|div)\b[^>]*className="([^"]*)"[^>]*\/?>/g))) {
        if (!m[2].split(/\s+/).some((c) => c.split("-").includes("asa"))) continue;
        conAsa.push(f);
        const propia = ARRASTRE_PROPIO[f];
        if (/\{\.\.\.zonaArrastre\}/.test(m[0])) { if (!/const zonaArrastre = useArrastrarParaCerrar\(/.test(src)) F(`3 · ${f}: la barrita lleva una zona que no sale del gancho`); }
        else if (!propia || !propia.test(src)) F(`3 · ${f}: una barrita («${m[2]}») en una hoja que no se arrastra`);
      }
    }
    if (conAsa.length < 10) F(`3 · solo ${conAsa.length} barritas en el código (se esperaban 10: ¿cambió la búsqueda?)`);

    // 4 · Franco en el mapa y en el informe: la barrita y la cabecera
    const as = sinComentarios(leer("src/app/explorar/asesoria/asesoria.tsx"));
    if (!/<span className="as-asa-fija" aria-hidden="true" data-asesoria="asa" \{\.\.\.zonaArrastre\} \/>\s*<div className="as-cab" \{\.\.\.zonaArrastre\}>/.test(as)) F("4 · Franco en el mapa no se arrastra desde la barrita y la cabecera");
    if (!/useArrastrarParaCerrar\(\{ hoja: hojaRef, alCerrar: \(\) => plegarRef\.current\(\), activo: chatAbierto && !esPC \}\)/.test(as)) F("4 · arrastrar la hoja de Franco en el mapa no la pliega al círculo (o corre en el computador)");
    const fd = sinComentarios(leer("src/components/franco/BarraDepto.tsx"));
    if (!/<span className="fd-asa" aria-hidden="true" data-franco-depto="asa" \{\.\.\.zonaArrastre\} \/>\s*<div className="fd-cab" \{\.\.\.zonaArrastre\}>/.test(fd) || !/useArrastrarParaCerrar\(\{ hoja: raiz, alCerrar: \(\) => setAbierta\(false\), activo: abierta \}\)/.test(fd)) F("4 · Franco en el informe no se arrastra desde la barrita y la cabecera");
    if (!/\.as-hilo \{[^}]*overscroll-behavior: contain;/.test(leer("src/app/explorar/asesoria/asesoria.css")) || !/\.fd-hilo \{[^}]*overscroll-behavior: contain;/.test(leer("src/components/franco/barra-depto.css"))) F("4 · el hilo de Franco deja pasar el scroll a la página (recarga al llegar arriba)");

    // 5 · las otras hojas abiertas tampoco recargan
    for (const f of ["src/app/explorar/hoja-filtros.tsx", "src/app/explorar/lista-portal.tsx", "src/app/explorar/tarjeta-pin.tsx"]) if (!/\n {2}useSinRecargar\(true\);/.test(sinComentarios(leer(f)))) F(`5 · ${f}: abierta, tirar hacia abajo recarga la página`);
    if (!/useSinRecargar\(abierto\);\n {2}if \(!abierto\) return null;/.test(sinComentarios(leer("src/components/analysis/hallazgos/vocabulario.tsx")))) F("5 · el glosario del informe abierto deja recargar la página");
  } catch (err) {
    F(`el tier reventó: ${(err as Error).stack ?? err}`);
  }
  for (const m of fallas) console.log(`  ✗ ${m}`);
  console.log(fallas.length ? `  HOJAS-ARRASTRE: ${fallas.length} fallas duras` : "  ✓ HOJAS-ARRASTRE: el umbral, el gancho, las 10 barritas se arrastran y ninguna hoja abierta recarga la página");
  return { hard: fallas.length };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("hojas-arrastre-catch-test.ts")) void runHojasArrastre().then((r) => process.exit(r.hard ? 1 : 0));
