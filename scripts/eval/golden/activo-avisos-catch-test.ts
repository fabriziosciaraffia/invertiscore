// ─────────────────────────────────────────────────────────────────────────────
// TIER ACTIVO-AVISOS (02-dic-2026, 0 tokens, sin base): la regla del activo en paralelo.
//   1 · el freno gradual: mitad del diferencial negativo × pares / (pares + 300), tope 1 punto, nunca uno positivo;
//   2 · el nivel: Comprar hasta el pesimista, Ajustar hasta el normal, No conviene sobre él (y sin g de empate, No conviene);
//   3 · el g de empate por bisección encuentra la raíz de una TIR creciente y devuelve null si no se alcanza;
//   4 · la rebaja a Comprar solo hasta 15 % (el precio objetivo solo se muestra así);
//   5 · el cron escribe SOLO las columnas propias de avisos_evaluados (por update), una fila en activo_comparacion_diaria, y nunca
//       en scraped_properties ni en scraped_properties_precios; sin el esquema, cierra sin trabajo.
// Verificado en rojo con mutaciones (ver el acta en docs/sii/etapa-carga-regla-union.md).
// Solo:  node --import tsx scripts/eval/golden/activo-avisos-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { COLUMNAS_ACTIVO, filaActivo, frenoGradual, gDeEmpate, nivelActivo, REBAJA_MAX_OBJETIVO, PASOS_REBAJA } from "../../../src/lib/activo/regla-activo";
import { sinComentarios } from "./lectura-paginada-catch-test";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => sinComentarios(readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n"));

export function runActivoAvisosTier(): { hard: number } {
  console.log("\n─── TIER ACTIVO-AVISOS (la regla del activo en paralelo: freno, nivel, g de empate, rebaja ≤ 15 % y escritura acotada · 0 tokens) ───");
  const fallas: string[] = [];
  const F = (s: string) => fallas.push(s);
  const cerca = (a: number, b: number, t = 1e-9) => Math.abs(a - b) <= t;

  // 1 · el freno
  if (!cerca(frenoGradual(-1.57, 1031), (-1.57 / 2) * (1031 / 1331))) F(`1 · el freno de Santiago (−1,57; 1.031 pares) da ${frenoGradual(-1.57, 1031)}`);
  if (frenoGradual(0.51, 476) !== 0) F("1 · un diferencial positivo frena");
  if (frenoGradual(-10, 100000) !== -1) F("1 · el freno pasa el tope de 1 punto");
  if (frenoGradual(-2.44, 0) !== 0) F("1 · sin pares, frena");

  // 2 · el nivel
  const casos: [number | null, number, number, string][] = [[0.5, 1, 3, "Comprar"], [1, 1, 3, "Comprar"], [1.01, 1, 3, "Ajustar"], [3, 1, 3, "Ajustar"],
    [3.01, 1, 3, "No conviene"], [null, 1, 3, "No conviene"], [0.3, 0.39, 2.39, "Comprar"], [0.4, 0.39, 2.39, "Ajustar"]];
  for (const [g, p, n, esperado] of casos) if (nivelActivo(g, p, n) !== esperado) F(`2 · g de empate ${g} con ${p} / ${n} da ${nivelActivo(g, p, n)}, no ${esperado}`);

  // 3 · la bisección: TIR = 3 + 50 × g (en %), umbral 4,6 → g = 3,2 %
  const g = gDeEmpate((x) => 3 + 50 * x, 4.6);
  if (g == null || !cerca(g, 3.2, 0.011)) F(`3 · el g de empate de una TIR lineal da ${g}, no 3,2`);
  if (gDeEmpate(() => 1, 4.6) !== null) F("3 · una TIR que nunca llega al umbral da un g de empate");
  if (gDeEmpate(() => 9, 4.6) !== -10) F("3 · una TIR que pasa el umbral aun con −10 % no da el piso");

  // 4 · la rebaja hasta 15 %
  if (REBAJA_MAX_OBJETIVO !== 0.15) F(`4 · la rebaja máxima del precio objetivo es ${REBAJA_MAX_OBJETIVO}, no 0,15`);
  if (!(PASOS_REBAJA >= 6)) F("4 · la bisección de la rebaja tiene menos de 6 pasos");
  const regla = leer("src/lib/activo/regla-activo.ts");
  if (!/tirRebajada\(REBAJA_MAX_OBJETIVO\)/.test(regla) || !/let lo = 0, hi = REBAJA_MAX_OBJETIVO;/.test(regla)) F("4 · la rebaja no se busca dentro de [0, 15 %]");
  if (!/if \(nivel === "Ajustar"\) \{/.test(regla)) F("4 · la rebaja no se limita a los Ajustar");

  // 5 · la escritura del cron
  const fila = filaActivo({ gEmpate: 1, tirSinDeudaG1: 4, valorMedioUF: 1, testigo: "precio", gPes: 1, gNormal: 3, nivel: "Comprar", rebajaPct: null, rebajaSobre15: null }, new Date());
  const claves = Object.keys(fila).sort().join(","), esperadas = [...COLUMNAS_ACTIVO].sort().join(",");
  if (claves !== esperadas) F(`5 · la fila del cron escribe ${claves}, no las columnas propias`);
  const ruta = leer("src/app/api/cron/activo-avisos/route.ts");
  const escrituras = ruta.match(/\.(update|upsert|insert|delete)\(/g) ?? [];
  if (escrituras.length !== 2) F(`5 · el cron tiene ${escrituras.length} escrituras, no 2 (el update de avisos_evaluados y el upsert de la comparación)`);
  if (!/sb\.from\("avisos_evaluados"\)\.update\(fila\)\.eq\("aviso_id", f\.aviso_id\)/.test(ruta)) F("5 · el cron no escribe avisos_evaluados por update de su fila");
  if (!/const fila = filaActivo\(r, ahora\);/.test(ruta)) F("5 · la fila del update no sale de filaActivo");
  if (!/sb\.from\("activo_comparacion_diaria"\)\.upsert\(comparacion, \{ onConflict: "fecha" \}\)/.test(ruta)) F("5 · la comparación del día no queda en activo_comparacion_diaria");
  if (/from\("scraped_properties(_precios)?"\)/.test(ruta)) F("5 · el cron toca scraped_properties directamente");
  for (const p of ["src/lib/activo/caps-celda.ts", "src/lib/activo/fila-activo.ts", "src/lib/activo/regla-activo.ts"]) {
    if (/\.(update|upsert|insert|delete)\(/.test(leer(p))) F(`5 · ${p} escribe en la base`);
  }
  if (!/if \(sonda\.error \|\| freno\.error \|\| comp\.error\) \{\s*return cerrarCron\(sb, "activo-avisos", \{ procesados: 0, exitosos: 0, fallidos: 0 \}/.test(ruta)) F("5 · sin el esquema, el cron no cierra sin trabajo");

  if (fallas.length) { console.log(`  ✗ ACTIVO-AVISOS · ${fallas.length} falla(s):`); for (const f of fallas) console.log(`     · ${f}`); }
  else console.log("  ✓ VERDE — freno gradual, niveles, g de empate y rebaja ≤ 15 % como la regla; el cron escribe solo sus columnas y su comparación");
  return { hard: fallas.length };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("activo-avisos-catch-test.ts")) process.exitCode = runActivoAvisosTier().hard ? 1 : 0;
