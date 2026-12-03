// ============================================================================
// TIER MAPA-CAPA-PEGADA — la capa del mapa (puntos, grupos, zonas y metro) va pegada al mapa al arrastrar y al hacer zoom (03-dic-2026).
// El salto: Google llama a `ov.draw` en cada cuadro del gesto, pero el dibujo se pedía para el cuadro SIGUIENTE (requestAnimationFrame),
// y además se redibujaba con `bounds_changed`. La capa quedaba un cuadro o más atrás del mapa base y después se acomodaba.
//   1 · `ov.draw` pinta en el acto (`pintarYa()`), sin pasar por el cuadro siguiente.
//   2 · Nada redibuja con `bounds_changed` (ov.draw ya cubre cada cuadro del gesto).
//   3 · Los cambios de datos (filtros, el elegido, el tema, el tamaño) siguen juntándose en un cuadro con requestAnimationFrame.
//   4 · El toque mira los dibujos del último pintado, que ahora es el del mismo cuadro.
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK. 0 tokens, 0 lecturas.
// Solo:  node --import tsx scripts/eval/golden/mapa-capa-pegada-catch-test.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sinComentarios } from "./lectura-paginada-catch-test";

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

  // ACTA (03-dic-2026): verificado EN ROJO mutando el código que vigila; el resultado de cada mutación va en el reporte del arreglo.
  console.log(fallas.length ? fallas.map((f) => `  ✗ ${f}`).join("\n") : "  ✓ MAPA-CAPA-PEGADA verde");
  return { hard: fallas.length };
}

if (require.main === module) runMapaCapaPegadaTier().then((r) => process.exit(r.hard ? 1 : 0));
