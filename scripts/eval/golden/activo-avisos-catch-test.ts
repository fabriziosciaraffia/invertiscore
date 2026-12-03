// ─────────────────────────────────────────────────────────────────────────────
// TIER ACTIVO-AVISOS (02-dic-2026, 0 tokens, sin base): la regla del activo en paralelo.
//   1 · el freno gradual: mitad del diferencial negativo × pares / (pares + 300), tope 1 punto, nunca uno positivo;
//   2 · el nivel: Comprar hasta el pesimista, Ajustar hasta el normal, No conviene sobre él (y sin g de empate, No conviene);
//   3 · el g de empate por bisección encuentra la raíz de una TIR creciente y devuelve null si no se alcanza;
//   4 · la rebaja a Comprar solo hasta 15 % (el precio objetivo solo se muestra así);
//   5 · el cron escribe SOLO las columnas propias de avisos_evaluados (por update), una fila en activo_comparacion_diaria, y nunca
//       en scraped_properties ni en scraped_properties_precios; sin el esquema, cierra sin trabajo;
//   6 · LA COLA (03-dic-2026): la cola es la de los avisos de venta activos sin el cálculo al día, primero los reevaluados y después
//       los que nunca lo tuvieron; el que no se puede calcular sale marcado sin nivel; 12 en paralelo y cuatro corridas por noche
//       (vercel.json y CRONS_VARIAS_AL_DIA); la corrida que deja cola es parcial (o fallo) con cuántos quedaron; la fila del día cuenta
//       el nivel viejo y la cola, y separa las transiciones de usados y de nuevos.
// Verificado en rojo con mutaciones (ver el acta en docs/sii/etapa-carga-regla-union.md).
// Solo:  node --import tsx scripts/eval/golden/activo-avisos-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cierreDeCorrida, enCola, filaDelDia, ordenarCola, type FilaDia } from "../../../src/lib/activo/cola-activo";
import { resultadoCron } from "../../../src/lib/cron-resultado";
import { CRONS_VARIAS_AL_DIA } from "../../../src/lib/cron-alertas";
import { COLUMNAS_ACTIVO, filaActivo, filaSinNivel, VERSION_ACTIVO, frenoGradual, gDeEmpate, nivelActivo, REBAJA_MAX_OBJETIVO, PASOS_REBAJA } from "../../../src/lib/activo/regla-activo";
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
  if (escrituras.length !== 3) F(`5 · el cron tiene ${escrituras.length} escrituras, no 3 (el update de avisos_evaluados y el upsert de la comparación, con y sin las columnas nuevas)`);
  if (!/sb\.from\("avisos_evaluados"\)\.update\(fila\)\.eq\("aviso_id", f\.aviso_id\)/.test(ruta)) F("5 · el cron no escribe avisos_evaluados por update de su fila");
  if (!/const fila = r \? filaActivo\(r, ahora\) : filaSinNivel\(ahora\);/.test(ruta)) F("5 · la fila del update no sale de filaActivo (o de filaSinNivel sin cálculo)");
  if (!/sb\.from\("activo_comparacion_diaria"\)\.upsert\(comparacion, \{ onConflict: "fecha" \}\)/.test(ruta)) F("5 · la comparación del día no queda en activo_comparacion_diaria");
  if (/from\("scraped_properties(_precios)?"\)/.test(ruta)) F("5 · el cron toca scraped_properties directamente");
  for (const p of ["src/lib/activo/caps-celda.ts", "src/lib/activo/fila-activo.ts", "src/lib/activo/regla-activo.ts", "src/lib/activo/cola-activo.ts"]) {
    if (/\.(update|upsert|insert|delete)\(/.test(leer(p))) F(`5 · ${p} escribe en la base`);
  }
  if (!/if \(sonda\.error \|\| freno\.error \|\| comp\.error\) \{\s*return cerrarCron\(sb, "activo-avisos", \{ procesados: 0, exitosos: 0, fallidos: 0 \}/.test(ruta)) F("5 · sin el esquema, el cron no cierra sin trabajo");

  // 6 · la cola
  const V = VERSION_ACTIVO;
  const t = (h: number) => new Date(Date.UTC(2026, 11, 3, h)).toISOString();
  const fd = (id: string, ev: number, act: number | null, ver: string | null, cond: string, ver20: string | null, nivel: FilaDia["nivel_activo"]): FilaDia =>
    ({ aviso_id: id, evaluado_at: t(ev), activo_at: act == null ? null : t(act), activo_version: ver, condicion: cond, veredicto_20: ver20, nivel_activo: nivel });
  const filas: FilaDia[] = [
    fd("a-nunca", 4, null, null, "usado", "COMPRAR", null),             // nunca calculado → cola, al final
    fd("b-al-dia", 4, 5, V, "usado", "COMPRAR", "Comprar"),             // al día
    fd("c-reevaluado", 6, 5, V, "nuevo", "BUSCAR OTRA", "Ajustar"),     // la noche lo reevaluó después → cola, nivel viejo
    fd("d-otra-version", 4, 5, "vieja", "usado", "AJUSTA SUPUESTOS", "Ajustar"), // otra versión → cola, nivel viejo
    fd("e-sin-nivel-al-dia", 4, 5, V, "usado", "BUSCAR OTRA", null),    // revisado sin nivel → fuera de la cola
  ];
  const casosCola: [string, boolean][] = [["a-nunca", true], ["b-al-dia", false], ["c-reevaluado", true], ["d-otra-version", true], ["e-sin-nivel-al-dia", false]];
  for (const [id, esperado] of casosCola) if (enCola(filas.find((f) => f.aviso_id === id)!, V) !== esperado) F(`6 · ${id} ${esperado ? "no está" : "está"} en la cola`);
  const orden = ordenarCola(filas, V).map((f) => f.aviso_id).join(",");
  if (orden !== "c-reevaluado,d-otra-version,a-nunca") F(`6 · la cola va en el orden ${orden}: primero los reevaluados, después los que nunca tuvieron cálculo`);
  const dia = filaDelDia(filas, V, new Date(t(7)));
  if (dia.cola !== 3) F(`6 · la fila del día cuenta ${dia.cola} en cola, no 3`);
  if (dia.nivel_viejo !== 2) F(`6 · la fila del día cuenta ${dia.nivel_viejo} con nivel viejo, no 2`);
  if (dia.avisos !== 3) F(`6 · la fila del día cuenta ${dia.avisos} avisos con nivel, no 3`);
  if (JSON.stringify(dia.transiciones_nuevos) !== JSON.stringify({ "No conviene → Ajustar": 1 })) F(`6 · las transiciones de nuevos son ${JSON.stringify(dia.transiciones_nuevos)}`);
  if (JSON.stringify(dia.transiciones_usados) !== JSON.stringify({ "Comprar → Comprar": 1, "Ajustar → Ajustar": 1 })) F(`6 · las transiciones de usados son ${JSON.stringify(dia.transiciones_usados)}`);
  if (dia.cambian !== 1) F(`6 · la fila del día cuenta ${dia.cambian} que cambian, no 1`);
  const conCola = cierreDeCorrida(2271, 0, 3476), sinAvance = cierreDeCorrida(0, 0, 10), vacia = cierreDeCorrida(500, 0, 0);
  if (resultadoCron(conCola.conteo) !== "parcial" || !/quedaron 3476 avisos en cola/.test(conCola.error ?? "")) F(`6 · una corrida que deja 3.476 en cola cierra «${resultadoCron(conCola.conteo)}» (${conCola.error})`);
  if (resultadoCron(sinAvance.conteo) !== "fallo") F(`6 · una corrida sin avance y con cola cierra «${resultadoCron(sinAvance.conteo)}»`);
  if (resultadoCron(vacia.conteo) !== "ok" || vacia.error) F("6 · una corrida que vacía la cola no cierra ok");
  const sinNivel = filaSinNivel(new Date());
  if (Object.keys(sinNivel).sort().join(",") !== [...COLUMNAS_ACTIVO].sort().join(",") || sinNivel.nivel_activo !== null || sinNivel.activo_version !== V)
    F("6 · el aviso sin cálculo no sale de la cola marcado sin nivel con la versión");
  // el cableado del cron
  const conc = Number(/const CONCURRENCIA = (\d+);/.exec(ruta)?.[1] ?? 0);
  if (!(conc >= 12)) F(`6 · el cron corre ${conc} avisos en paralelo, no 12 o más`);
  if (!/pendientes = ordenarCola\(await leerDia\(sb\), VERSION_ACTIVO\)\.map\(\(f\) => f\.aviso_id\);/.test(ruta)) F("6 · la cola del cron no sale de ordenarCola sobre los avisos del día");
  const leerDiaCuerpo = /async function leerDia\([^]*?\n\}/.exec(ruta)?.[0] ?? "";
  if (!/\.eq\("scraped_properties\.type", "venta"\)\.eq\("scraped_properties\.is_active", true\)/.test(leerDiaCuerpo)) F("6 · la cola incluye avisos que no son de venta activos (nunca llegaría a cero)");
  if (!/const cierre = cierreDeCorrida\(exitosos, fallidos, dry \? 0 : cola\);\s*return cerrarCron\(sb, "activo-avisos", cierre\.conteo,/.test(ruta)) F("6 · el cierre del cron no pasa por cierreDeCorrida con la cola");
  if (!/comparacion = filaDelDia\(await leerDia\(sb\), VERSION_ACTIVO, new Date\(\)\);\s*cola = comparacion\.cola;/.test(ruta)) F("6 · la cola del cierre no es la que cuenta la fila del día");
  const vj = JSON.parse(readFileSync(join(RAIZ, "vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };
  const sched = vj.crons.filter((c) => c.path === "/api/cron/activo-avisos").map((c) => c.schedule);
  if (sched.join("|") !== "10,25,40,55 5 * * *") F(`6 · el cron corre ${sched.join(" | ")}, no cuatro veces por noche`);
  if (!CRONS_VARIAS_AL_DIA.has("activo-avisos")) F("6 · el cron no está entre los de varias corridas al día (una cola de la primera corrida avisaría como falla)");

  if (fallas.length) { console.log(`  ✗ ACTIVO-AVISOS · ${fallas.length} falla(s):`); for (const f of fallas) console.log(`     · ${f}`); }
  else console.log("  ✓ VERDE — freno gradual, niveles, g de empate y rebaja ≤ 15 % como la regla; el cron escribe solo sus columnas y su comparación");
  return { hard: fallas.length };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("activo-avisos-catch-test.ts")) process.exitCode = runActivoAvisosTier().hard ? 1 : 0;
