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
//       (vercel.json y CRONS_VARIAS_AL_DIA; ocho desde el 13-dic-2026); la corrida que deja cola es parcial (o fallo) con cuántos quedaron; la fila del día cuenta
//       el nivel viejo y la cola, y separa las transiciones de usados y de nuevos.
//   7 · LO QUE FALTABA GUARDAR (13-dic-2026, regla de Comprar, tanda 1): las siete columnas nuevas (TIR del depto con g 3 y 5 %, la
//       de la plata propia con pie 20 % a 30 años y la tasa y la UF del cálculo), también en el aviso sin nivel; la cola por tasa; el
//       cap de cada celda en activo_caps_celda; el nivel de la noche solo en la corrida que deja la cola en cero; y el horario
//       después de update-market. Verificado en rojo con 9 mutaciones (acta en docs/motor/regla-comprar-tanda-1-2.md).
//   8 · LA CAPACIDAD, EL CIERRE Y EL REGISTRO (14-dic-2026, decisión de Fabrizio): doce corridas (10:10 a 12:55 UTC) sin chocar con
//       update-market, evaluar-avisos ni el lector; la corrida con la cola vacía y el nivel de la noche guardado termina antes de leer
//       los usados; la que para por su límite con cola cierra ok (no suma fallas); falla es el error, la corrida sin avance y la
//       ÚLTIMA del día con cola, que declara la acción y avisa en el acto; una fila por corrida en activo_corridas con los fallidos
//       reales. Acta y mutaciones en docs/motor/activo-avisos-capacidad.md.
//   9 · EL MARGEN EN EL ARRIENDO (15-dic-2026, decisión de Fabrizio): el nivel, el g de empate y la rebaja se deciden con el arriendo
//       × 0,9 (flujo y valor por ingreso); el valor del medio y las TIR de pantalla, sin margen; una rebaja de menos de 1 % es Comprar
//       (0,9 sí, 1,0 no); la fila lleva nivel_sin_margen, g_empate_sin_margen y margen_arriendo_pct; la versión sube; la fila del día
//       compara solo los avisos de la versión de hoy; la sonda pide las columnas nuevas; la migración y guardar_nivel_noche las guardan.
//       Acta y mutaciones en docs/motor/regla-comprar-margen.md.
// Verificado en rojo con mutaciones (ver el acta en docs/sii/etapa-carga-regla-union.md).
// Solo:  node --import tsx scripts/eval/golden/activo-avisos-catch-test.ts
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ACCION_COLA_DEL_DIA, cierreDeCorrida, enCola, esUltimaDelDia, filaDelDia, ordenarCola, ULTIMA_CORRIDA_UTC, type FilaDia } from "../../../src/lib/activo/cola-activo";
import { accionDe, resultadoCron } from "../../../src/lib/cron-resultado";
import { alCerrar, CRONS_VARIAS_AL_DIA, esperaResumen } from "../../../src/lib/cron-alertas";
import { COLUMNAS_ACTIVO, conMargen, conRebajaMinima, MARGEN_ARRIENDO_PCT, REBAJA_MIN_AJUSTAR_PCT, type Insumos, filaActivo, filaSinNivel, VERSION_ACTIVO, frenoGradual, gDeEmpate, nivelActivo, REBAJA_MAX_OBJETIVO, PASOS_REBAJA, PIE_PLATA, PLAZO_PLATA } from "../../../src/lib/activo/regla-activo";
import { capsMemo, filaCapCelda, type FilaUsado } from "../../../src/lib/activo/caps-celda";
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
  // ⚠ ACTA 15-dic-2026 (el margen): la rebaja se busca en decidir(), solo en la corrida que la pide (la del margen) y solo para un Ajustar.
  if (!/if \(conRebaja && nivel === "Ajustar"\) \{/.test(regla)) F("4 · la rebaja no se limita a los Ajustar");

  // 5 · la escritura del cron
  const CFG = { uf: 41534.4, tasa: 4.138 };
  const fila = filaActivo({ gEmpate: 1, tirSinDeudaG1: 4, valorMedioUF: 1, testigo: "precio", gPes: 1, gNormal: 3, nivel: "Comprar", rebajaPct: null, rebajaSobre15: null,
    tirSinDeudaG3: 6, tirSinDeudaG5: 8, nivelSinMargen: "Comprar", gEmpateSinMargen: 0.5, margenPct: 10 }, { g1: 9, g3: 14, g5: 18 }, CFG, new Date());
  const claves = Object.keys(fila).sort().join(","), esperadas = [...COLUMNAS_ACTIVO].sort().join(",");
  if (claves !== esperadas) F(`5 · la fila del cron escribe ${claves}, no las columnas propias`);
  const ruta = leer("src/app/api/cron/activo-avisos/route.ts");
  const escrituras = ruta.match(/\.(update|upsert|insert|delete)\(/g) ?? [];
  // ⚠ ACTA 14-dic-2026: la quinta es el insert del registro de la corrida en activo_corridas (§8 vigila su tabla).
  if (escrituras.length !== 5) F(`5 · el cron tiene ${escrituras.length} escrituras, no 5 (el update de avisos_evaluados, el upsert de la comparación con y sin las columnas nuevas, el de las celdas del cap y el registro de la corrida)`);
  if (!/sb\.from\("avisos_evaluados"\)\.update\(fila\)\.eq\("aviso_id", f\.aviso_id\)/.test(ruta)) F("5 · el cron no escribe avisos_evaluados por update de su fila");
  if (!/const fila = r \? filaActivo\(r, plata!, cfg, ahora\) : filaSinNivel\(cfg, ahora\);/.test(ruta)) F("5 · la fila del update no sale de filaActivo (o de filaSinNivel sin cálculo), con la tasa y la UF de la corrida");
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
  // ⚠ ACTA 15-dic-2026 (el margen): el aviso de otra versión sale de la comparación y se cuenta aparte (otra_version); antes contaba
  // en avisos y en las transiciones de usados, y el día del cambio de versión se habría leído como inestabilidad.
  if (dia.otra_version !== 1) F(`6 · la fila del día cuenta ${dia.otra_version} avisos de otra versión, no 1`);
  if (dia.avisos !== 2) F(`6 · la fila del día cuenta ${dia.avisos} avisos con nivel de esta versión, no 2`);
  if (JSON.stringify(dia.transiciones_nuevos) !== JSON.stringify({ "No conviene → Ajustar": 1 })) F(`6 · las transiciones de nuevos son ${JSON.stringify(dia.transiciones_nuevos)}`);
  if (JSON.stringify(dia.transiciones_usados) !== JSON.stringify({ "Comprar → Comprar": 1 })) F(`6 · las transiciones de usados son ${JSON.stringify(dia.transiciones_usados)}`);
  if (dia.cambian !== 1) F(`6 · la fila del día cuenta ${dia.cambian} que cambian, no 1`);
  // ⚠ ACTA 14-dic-2026 (capacidad, cierre y registro): una corrida que para por su límite con cola ya no es parcial; la que es
  // falla con cola es la última del día (y la que no avanzó). Los casos de la última están en el §8.
  const conCola = cierreDeCorrida(2271, 0, 3476, false), sinAvance = cierreDeCorrida(0, 0, 10, false), vacia = cierreDeCorrida(500, 0, 0, true);
  if (resultadoCron(conCola.conteo) !== "ok" || conCola.error || !/quedaron 3476 avisos en cola/.test(conCola.nota ?? "")) F(`6 · una corrida de media mañana que deja 3.476 en cola cierra «${resultadoCron(conCola.conteo)}» (${conCola.error ?? conCola.nota})`);
  if (resultadoCron(sinAvance.conteo) !== "fallo") F(`6 · una corrida sin avance y con cola cierra «${resultadoCron(sinAvance.conteo)}»`);
  if (resultadoCron(vacia.conteo) !== "ok" || vacia.error) F("6 · una corrida que vacía la cola no cierra ok");
  const sinNivel = filaSinNivel(CFG, new Date());
  if (Object.keys(sinNivel).sort().join(",") !== [...COLUMNAS_ACTIVO].sort().join(",") || sinNivel.nivel_activo !== null || sinNivel.activo_version !== V)
    F("6 · el aviso sin cálculo no sale de la cola marcado sin nivel con la versión");
  // el cableado del cron
  const conc = Number(/const CONCURRENCIA = (\d+);/.exec(ruta)?.[1] ?? 0);
  if (!(conc >= 12)) F(`6 · el cron corre ${conc} avisos en paralelo, no 12 o más`);
  if (!/pendientes = ordenarCola\(await leerDia\(sb\), VERSION_ACTIVO, cfg\.tasa\)\.map\(\(f\) => f\.aviso_id\);/.test(ruta)) F("6 · la cola del cron no sale de ordenarCola sobre los avisos del día, con la tasa de hoy");
  const leerDiaCuerpo = /async function leerDia\([^]*?\n\}/.exec(ruta)?.[0] ?? "";
  if (!/\.eq\("scraped_properties\.type", "venta"\)\.eq\("scraped_properties\.is_active", true\)/.test(leerDiaCuerpo)) F("6 · la cola incluye avisos que no son de venta activos (nunca llegaría a cero)");
  // ⚠ ACTA 14-dic-2026: entre el cierre y cerrarCron va el registro de la corrida; el §8 lo vigila.
  if (!/const cierre = cierreDeCorrida\(exitosos, fallidos, dry \? 0 : cola, ultima\);/.test(ruta) || !/return cerrarCron\(sb, "activo-avisos", cierre\.conteo,/.test(ruta))
    F("6 · el cierre del cron no pasa por cierreDeCorrida con la cola y si es la última del día");
  if (!/comparacion = filaDelDia\(await leerDia\(sb\), VERSION_ACTIVO, new Date\(\), cfg\.tasa\);\s*cola = comparacion\.cola;/.test(ruta)) F("6 · la cola del cierre no es la que cuenta la fila del día (con la tasa de hoy)");
  const vj = JSON.parse(readFileSync(join(RAIZ, "vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };
  const sched = vj.crons.filter((c) => c.path === "/api/cron/activo-avisos").map((c) => c.schedule);
  const corridas = sched.length === 1 && /^([\d,]+) ([\d,]+) \* \* \*$/.exec(sched[0]);
  const nCorridas = corridas ? corridas[1].split(",").length * corridas[2].split(",").length : 0;
  // ⚠ ACTA 14-dic-2026: doce desde la primera mañana real (8 corridas calcularon 15.725 de 21.169).
  // ⚠ ACTA 15-dic-2026 (el margen): dieciséis, porque con el margen una corrida calcula ~1.500 avisos y no ~1.950.
  if (nCorridas < 16) F(`6 · el cron corre ${sched.join(" | ")} (${nCorridas} corridas), no dieciséis o más por mañana (la cola completa son ~21.000 avisos a ~1.500 por corrida con el margen)`);
  if (!CRONS_VARIAS_AL_DIA.has("activo-avisos")) F("6 · el cron no está entre los de varias corridas al día (una cola de la primera corrida avisaría como falla)");

  // 7 · lo que faltaba guardar
  for (const c of ["tir_sin_deuda_g3", "tir_sin_deuda_g5", "tir_pie20_g1", "tir_pie20_g3", "tir_pie20_g5", "activo_tasa", "activo_uf"])
    if (!(COLUMNAS_ACTIVO as readonly string[]).includes(c)) F(`7 · ${c} no está entre las columnas que escribe el cron`);
  if (fila.activo_tasa !== 4.14 || fila.activo_uf !== 41534.4) F(`7 · la fila guarda tasa ${fila.activo_tasa} y UF ${fila.activo_uf}, no las de la corrida (4,14 y 41.534,4)`);
  if (fila.tir_sin_deuda_g3 !== 6 || fila.tir_sin_deuda_g5 !== 8 || fila.tir_pie20_g1 !== 9 || fila.tir_pie20_g3 !== 14 || fila.tir_pie20_g5 !== 18)
    F("7 · la fila no lleva las TIR del depto (g 3 y 5 %) y de la plata propia (g 1, 3 y 5 %) que calculó");
  if (sinNivel.activo_tasa !== 4.14 || sinNivel.activo_uf !== 41534.4 || sinNivel.tir_pie20_g1 !== null)
    F("7 · el aviso sin cálculo no lleva la tasa y la UF de la corrida (la cola por tasa lo volvería a meter cada noche)");
  const alDia = fd("f-tasa", 4, 5, V, "usado", "COMPRAR", "Comprar");
  const tasas: [number | string | null | undefined, number | undefined, boolean, string][] = [
    [4.14, 4.14, false, "con la tasa de hoy"], ["4.14", 4.138, false, "con la tasa de hoy guardada como texto"], [4.1, 4.14, true, "con otra tasa"],
    [null, 4.14, true, "sin tasa guardada"], [4.1, undefined, false, "sin pedir la tasa (la cola de antes)"]];
  for (const [guardada, hoy, esperado, txt] of tasas)
    if (enCola({ ...alDia, activo_tasa: guardada }, V, hoy) !== esperado) F(`7 · un aviso al día ${txt} ${esperado ? "no entra" : "entra"} a la cola`);
  const diaTasa = filaDelDia([{ ...alDia, activo_tasa: 4.1 }], V, new Date(t(7)), 4.14);
  if (diaTasa.cola !== 1 || diaTasa.nivel_viejo !== 1) F("7 · la fila del día no cuenta como cola el nivel calculado con otra tasa");
  if (PIE_PLATA !== 20 || PLAZO_PLATA !== 30) F(`7 · «De tu plata» sin perfil va con pie ${PIE_PLATA} y ${PLAZO_PLATA} años, no 20 % y 30`);
  // ⚠ ACTA 14-dic-2026 (tanda 4 de la regla de Comprar): la corrida de «De tu plata» se mudó a `plataYFlujo`, que devuelve además lo que
  // se pone al mes de esa misma corrida (la tabla de Franco), y `tirPlataPropia` la envuelve (`return plataYFlujo(…).tir`). La regla que se
  // fija es la misma —el motor con el pie y el plazo, sobre el valor del medio, con g 1, 3 y 5 %—, leída en el cuerpo de `plataYFlujo`; y que
  // el cron siga pasando por esa función lo fija REGLA-COMPRAR §11.
  const tirPlata = /export function plataYFlujo\([^]*?\n\}/.exec(regla)?.[0] ?? "";
  if (!/export function tirPlataPropia\([^)]*\): TirPlata \{\s*return plataYFlujo\(x, baseUF, pie, plazo\)\.tir;/.test(regla)) F("7 · tirPlataPropia no pasa por la corrida de plataYFlujo");
  if (!/corridaConPie\(x, x\.aviso\.precioUF, pie, plazo\)/.test(tirPlata) || !/tirConG\(c, x\.cfg\.uf, x\.asOf, g, baseUF, x\.aviso\.condicion\)/.test(tirPlata)
    || !/g1: t\(0\.01\), g3: t\(0\.03\), g5: t\(0\.05\)/.test(tirPlata)) F("7 · la TIR de la plata propia no corre el motor con el pie y el plazo, sobre el valor del medio, con g 1, 3 y 5 %");
  const conPie = /export function corridaConPie\([^]*?\n\}/.exec(regla)?.[0] ?? "";
  if (!/respuestasDeAviso\(aviso, pie, x\.cfg\.tasa, x\.arriendoMensual, \{ plazo \}\)/.test(conPie)) F("7 · la corrida con pie no pasa el pie y el plazo al motor");
  if (!/return corridaConPie\(x, precioUF, 100\);/.test(regla)) F("7 · la corrida sin deuda no es la corrida con pie 100 %");
  if (!/const plata = r \? tirPlataPropia\(x!, r\.valorMedioUF\) : null;/.test(ruta)) F("7 · el cron no calcula la TIR de la plata propia sobre el valor del medio del nivel");
  // las celdas del cap: el memo las recuerda con la cascada y el cron las guarda
  const hoyMs = Date.UTC(2026, 11, 13);
  const u = (lado: "venta" | "arriendo", n: number, d: number): FilaUsado[] => Array.from({ length: n }, (_, k) => ({ comuna: "Ñuñoa", precio: lado === "venta" ? 4000 + k : 15 + k * 0.01, moneda: "UF", superficie_m2: 50, dormitorios: d, scraped_at: new Date(hoyMs - k * 864e5).toISOString() }));
  const memo = capsMemo(new Map([["Ñuñoa", { venta: u("venta", 60, 2), arriendo: u("arriendo", 60, 2) }]]), 41534);
  memo("Ñuñoa", 2); memo("Ñuñoa", 2); memo("Vitacura", 1);
  const celdas = memo.celdas();
  if (celdas.length !== 2) F(`7 · el memo recuerda ${celdas.length} celdas, no las 2 calculadas`);
  const filaCap = filaCapCelda(celdas.find((c) => c.comuna === "Vitacura") ?? { comuna: "Vitacura", dormitorios: 1, cap: null }, V, new Date());
  if (Object.keys(filaCap).sort().join(",") !== "calculado_at,cap,comuna,dormitorios,n_arriendo,n_venta,nivel,ventana,version" || filaCap.nivel !== "sin" || filaCap.cap !== null)
    F(`7 · la fila de activo_caps_celda es ${JSON.stringify(filaCap)}`);
  if (!/const celdas = capDe\.celdas\(\)\.map\(\(c\) => filaCapCelda\(c, VERSION_ACTIVO, ahora\)\);/.test(ruta)
    || !/if \(!dry && celdas\.length\) \{\s*const \{ error \} = await sb\.from\("activo_caps_celda"\)\.upsert\(celdas, \{ onConflict: "comuna,dormitorios" \}\);/.test(ruta))
    F("7 · el cron no guarda en activo_caps_celda las celdas que usó (o las guarda en dry)");
  // el nivel de la noche: solo con la cola en cero y nunca en dry
  const nivelNoche = /let nivelNoche[^]*?\n {2}\}\n/.exec(ruta)?.[0] ?? "";
  if (!/if \(!dry && comparacion && cola === 0\) \{/.test(nivelNoche) || !/sb\.rpc\("guardar_nivel_noche", \{ p_fecha: fecha \}\)/.test(nivelNoche)) F("7 · guardar_nivel_noche no se llama solo en la corrida que deja la cola en cero");
  if ((ruta.match(/guardar_nivel_noche/g) ?? []).length !== 1) F("7 · guardar_nivel_noche se llama fuera de la condición de la cola en cero");
  // el horario: después de update-market
  const hora = (path: string) => { const c = vj.crons.find((x) => x.path === path); const m = c && /^(\S+) (\S+) /.exec(c.schedule); return m ? { min: Math.min(...m[1].split(",").map(Number)), h: Math.min(...m[2].split(",").map(Number)) } : null; };
  const ha = hora("/api/cron/activo-avisos"), hm = hora("/api/data/update-market");
  if (!ha || !hm || ha.h * 60 + ha.min <= hm.h * 60 + hm.min) F(`7 · activo-avisos corre ${JSON.stringify(ha)} y update-market ${JSON.stringify(hm)}: la regla tiene que correr después, con la tasa del día`);

  // 8 · la capacidad, el cierre y el registro (14-dic-2026)
  // el horario: la última corrida de vercel.json es ULTIMA_CORRIDA_UTC, y ninguna hora choca con evaluar-avisos ni con el lector
  const horas = corridas ? corridas[2].split(",").map(Number) : [], minutos = corridas ? corridas[1].split(",").map(Number) : [];
  if (Math.max(...horas) !== ULTIMA_CORRIDA_UTC.h || Math.max(...minutos) !== ULTIMA_CORRIDA_UTC.min)
    F(`8 · la última corrida de vercel.json (${Math.max(...horas)}:${Math.max(...minutos)}) no es ULTIMA_CORRIDA_UTC (${ULTIMA_CORRIDA_UTC.h}:${ULTIMA_CORRIDA_UTC.min})`);
  const horasDe = (path: string) => { const c = vj.crons.find((x) => x.path === path); return c ? (c.schedule.split(" ")[1] ?? "").split(",").flatMap((p) => { const r = /^(\d+)-(\d+)$/.exec(p); return r ? Array.from({ length: +r[2] - +r[1] + 1 }, (_, k) => +r[1] + k) : [Number(p)]; }) : []; };
  for (const otro of ["/api/cron/evaluar-avisos", "/api/cron/lector-noche", "/api/data/update-market"]) {
    const choque = horasDe(otro).filter((h) => horas.includes(h) && !(otro === "/api/data/update-market" && h === 10 && Math.min(...minutos) > 0));
    if (!horasDe(otro).length || choque.length) F(`8 · activo-avisos corre a las ${horas.join(", ")} UTC y ${otro} a las ${horasDe(otro).join(", ")}: chocan en ${choque.join(", ") || "(no se encontró el cron)"}`);
  }
  // NINGÚN CRON NUEVO AL MISMO MINUTO (15-dic-2026, al sumar las 13): las horas que se agregan no ponen a activo-avisos en el mismo minuto
  // que un cron con el que no coincidía ya en las horas de antes (10 a 12). Lee todo vercel.json, sin lista a mano.
  const expandir = (campo: string, max: number): number[] => campo.split(",").flatMap((p) => {
    const [rango, paso] = p.split("/"); const s = paso ? Number(paso) : 1;
    const [a, b] = rango === "*" ? [0, max] : rango.includes("-") ? rango.split("-").map(Number) : [Number(rango), paso ? max : Number(rango)];
    return Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, k) => a + k * s);
  });
  const minutosActivo = new Set(horas.flatMap((h) => minutos.map((m) => h * 60 + m)));
  const juntos = (desde: number, hasta: number) => new Set(vj.crons.filter((c) => c.path !== "/api/cron/activo-avisos").filter((c) => {
    const [mi, ho] = c.schedule.split(" ");
    return expandir(ho, 23).some((h) => h >= desde && h <= hasta && expandir(mi, 59).some((m) => minutosActivo.has(h * 60 + m)));
  }).map((c) => c.path));
  const antes = juntos(10, 12), nuevas = [...juntos(13, 23)].filter((p) => !antes.has(p));
  if (nuevas.length) F(`8 · las corridas nuevas de activo-avisos caen en el mismo minuto que ${nuevas.join(", ")}, que antes no coincidía`);
  if (expandir("5-55/10", 59).join(",") !== "5,15,25,35,45,55" || expandir("*/10", 59).length !== 6 || expandir("0,30", 59).join(",") !== "0,30") F("8 · el lector de horarios de vercel.json no lee bien los pasos");
  // la última del día
  const en = (h: number, m: number, s = 0) => new Date(Date.UTC(2026, 11, 15, h, m, s));
  // ⚠ ACTA 15-dic-2026 (el margen, decisión de Fabrizio): dieciséis corridas; la última es la de las 13:55, y la de las 12:55 ya no.
  for (const [d, esperado] of [[en(13, 55, 24), true], [en(13, 54, 59), false], [en(12, 55, 24), false], [en(11, 55, 24), false], [en(10, 10, 24), false], [en(15, 0), true]] as [Date, boolean][])
    if (esUltimaDelDia(d) !== esperado) F(`8 · una corrida que parte a las ${d.toISOString().slice(11, 19)} ${esperado ? "no es" : "es"} la última del día`);
  // el cierre: la última con cola es falla, declara la acción y avisa en el acto aunque el cron sea de varias corridas al día
  const ultimaConCola = cierreDeCorrida(1928, 0, 5444, true), ultimaVacia = cierreDeCorrida(1200, 0, 0, true), conErrores = cierreDeCorrida(1900, 3, 200, false);
  if (resultadoCron(ultimaConCola.conteo) === "ok" || !/5444 avisos en cola/.test(ultimaConCola.error ?? "") || ultimaConCola.accion?.codigo !== ACCION_COLA_DEL_DIA)
    F(`8 · la última corrida con 5.444 en cola cierra «${resultadoCron(ultimaConCola.conteo)}» sin la acción que avisa`);
  if (resultadoCron(ultimaVacia.conteo) !== "ok" || ultimaVacia.accion) F("8 · la última corrida que vacía la cola no cierra ok");
  if (resultadoCron(conErrores.conteo) !== "parcial") F(`8 · una corrida con 3 avisos que no se pudieron escribir cierra «${resultadoCron(conErrores.conteo)}», no parcial`);
  const base = { fallasSeguidas: 0, abiertaAt: null, ultimaBuena: null, causa: null, alertas: [] as string[] };
  const media = alCerrar({ ...base, fallasSeguidas: 3 }, { ok: resultadoCron(conCola.conteo) === "ok", causa: null, accion: accionDe({ ...(conCola.accion ? { accion: conCola.accion } : {}) }) }, new Date(), esperaResumen("activo-avisos"));
  if (media.estado.fallasSeguidas !== 0 || media.avisos.length) F(`8 · una corrida de media mañana con cola deja ${media.estado.fallasSeguidas} fallas seguidas y ${media.avisos.length} avisos`);
  const fin = alCerrar(base, { ok: false, causa: ultimaConCola.error ?? null, accion: accionDe({ accion: ultimaConCola.accion }) }, new Date(), esperaResumen("activo-avisos"));
  if (fin.estado.fallasSeguidas !== 1 || fin.avisos.length !== 1) F(`8 · la última corrida con cola deja ${fin.estado.fallasSeguidas} fallas y ${fin.avisos.length} avisos en el acto, no 1 y 1`);
  if (!/const ultima = esUltimaDelDia\(inicio\);/.test(ruta) || !/const inicio = new Date\(t0\);/.test(ruta)) F("8 · el cron no decide si es la última del día por su hora de inicio");
  if (!/\.\.\.\(cierre\.accion \? \{ accion: cierre\.accion \} : \{\}\)/.test(ruta)) F("8 · el cron no le pasa a cerrarCron la acción de la última corrida con cola");
  // la salida inmediata: cola vacía y nivel de la noche guardado, antes de leer los usados
  const salida = /if \(!dry && pendientes\.length === 0\) \{[^]*?\n {2}\}\n/.exec(ruta)?.[0] ?? "";
  if (!/from\("activo_nivel_noche"\)[^;]*\.eq\("fecha", inicio\.toISOString\(\)\.slice\(0, 10\)\);\s*if \(!ya\.error && ya\.count && ya\.count > 0\) \{/.test(salida)
    || !/return cerrarCron\(/.test(salida) || !/termino: "nada-que-hacer"/.test(salida))
    F("8 · la corrida con la cola vacía no termina de inmediato cuando el nivel de la noche ya está guardado");
  const iSalida = ruta.indexOf("if (!dry && pendientes.length === 0)"), iUsados = ruta.indexOf("usadosPorComuna(sb)");
  if (iSalida < 0 || iUsados < 0 || iSalida > iUsados) F("8 · la salida con la cola vacía va después de leer los usados (no termina de inmediato)");
  // el registro: una fila por corrida, con los fallidos reales, también en la salida inmediata y en la lectura que falla
  const registros = (ruta.match(/await registrarCorrida\(sb, \{/g) ?? []).length;
  if (registros < 3) F(`8 · el cron registra la corrida en ${registros} de sus tres salidas (cierre, cola vacía, lectura que falla)`);
  const mRegistro = /if \(!dry\) await registrarCorrida\(sb, \{ inicio: inicio\.toISOString\(\), fin: new Date\(\)\.toISOString\(\), avisos: exitosos, fallidos, sin_calculo: sinCalculo,/.exec(ruta);
  const iRegistro = mRegistro?.index ?? -1, iCierreCalc = ruta.indexOf("const cierre = cierreDeCorrida("), iCierre = ruta.lastIndexOf('return cerrarCron(sb, "activo-avisos", cierre.conteo,');
  if (iRegistro < 0 || iRegistro < iCierreCalc || iRegistro > iCierre) F("8 · el cierre no registra la corrida entre el cierre y cerrarCron, con los avisos escritos y los fallidos reales");
  if (!/await sb\.from\("activo_corridas"\)\.insert\(fila\)/.test(ruta)) F("8 · el registro no escribe en activo_corridas");
  const sql = readFileSync(join(RAIZ, "supabase/migrations/20261214_activo_corridas.sql"), "utf8");
  for (const c of ["inicio", "fin", "avisos", "fallidos", "sin_calculo", "pendientes", "cola", "ultima", "resultado", "motivo", "termino"])
    if (!new RegExp(`\\n  ${c} `).test(sql.replace(/\r\n/g, "\n"))) F(`8 · activo_corridas no tiene la columna ${c} que escribe el cron`);
  if (!/enable row level security/.test(sql) || !/revoke all on public\.activo_corridas from anon, authenticated/.test(sql)) F("8 · activo_corridas no queda solo para el service role");

  // 9 · el margen en el arriendo (15-dic-2026)
  if (MARGEN_ARRIENDO_PCT !== 10) F(`9 · el margen en el arriendo es ${MARGEN_ARRIENDO_PCT} %, no 10 %`);
  if (REBAJA_MIN_AJUSTAR_PCT !== 1) F(`9 · la rebaja mínima de un Ajustar es ${REBAJA_MIN_AJUSTAR_PCT} %, no 1 %`);
  if ((VERSION_ACTIVO as string) === "activo-2026-12-02") F("9 · la versión no subió con el margen: la cola no recalcularía los avisos de antes");
  // el borde de la rebaja mínima: 0,9 es Comprar (sin rebaja); 1,0 es Ajustar; el resto no se toca
  const bordes: [Parameters<typeof conRebajaMinima>, string, number | null][] = [
    [["Ajustar", 0.9, false], "Comprar", null], [["Ajustar", 0.2, false], "Comprar", null], [["Ajustar", 1.0, false], "Ajustar", 1.0],
    [["Ajustar", 4.5, false], "Ajustar", 4.5], [["Ajustar", null, true], "Ajustar", null], [["Comprar", null, null], "Comprar", null],
    [["No conviene", null, null], "No conviene", null]];
  for (const [args, nivel, rebaja] of bordes) {
    const r = conRebajaMinima(...args);
    if (r.nivel !== nivel || r.rebajaPct !== rebaja) F(`9 · ${args[0]} con rebaja ${args[1]} % queda ${r.nivel} con ${r.rebajaPct}, no ${nivel} con ${rebaja}`);
    if (r.nivel === "Comprar" && (r.rebajaPct !== null || r.rebajaSobre15 !== null)) F(`9 · un Comprar por la rebaja mínima conserva la rebaja`);
  }
  // el margen baja SOLO el arriendo
  const xBase = { candidato: {} as Insumos["candidato"], aviso: {} as Insumos["aviso"], arriendoMensual: 1_000_000, capCelda: 5.2, radioUF: 4100,
    cfg: CFG, frenoPct: -0.3, asOf: new Date() } satisfies Insumos;
  const xm = conMargen(xBase);
  if (xm.arriendoMensual !== 900_000) F(`9 · con el margen el arriendo de $1.000.000 queda en ${xm.arriendoMensual}, no 900.000`);
  if (xm.capCelda !== xBase.capCelda || xm.radioUF !== xBase.radioUF || xm.frenoPct !== xBase.frenoPct || xm.cfg !== xBase.cfg || xm.aviso !== xBase.aviso)
    F("9 · el margen toca algo más que el arriendo");
  // el cableado de calcularActivo: decide con el margen, muestra sin él
  const calc = /export function calcularActivo\([^]*?\n\}/.exec(regla)?.[0] ?? "";
  if (!calc) F("9 · no se encontró calcularActivo");
  if (!/const sin = decidir\(x, false\);/.test(calc) || !/const con = decidir\(conMargen\(x\), true\);/.test(calc)) F("9 · calcularActivo no decide una vez sin margen (sin rebaja) y otra con el margen (con rebaja)");
  if (!/= conRebajaMinima\(con\.nivel, con\.rebajaPct, con\.rebajaSobre15\);/.test(calc)) F("9 · el nivel no sale de la corrida con margen pasada por la rebaja mínima");
  if (!/gEmpate: con\.gEmpate,/.test(calc)) F("9 · el g de empate que decide no es el del margen");
  if (!/tirSinDeudaG1: dos\(sin\.tir\(0\.01\)\), valorMedioUF: sin\.e0\.base == null \? null : Math\.round\(sin\.e0\.base\),/.test(calc)
    || !/tirSinDeudaG3: dos\(sin\.tir\(0\.03\)\), tirSinDeudaG5: dos\(sin\.tir\(0\.05\)\),/.test(calc) || !/testigo: sin\.e0\.testigo,/.test(calc))
    F("9 · el valor del medio o las TIR de pantalla no salen de la corrida sin margen");
  if (!/nivelSinMargen: sin\.nivel, gEmpateSinMargen: sin\.gEmpate, margenPct: MARGEN_ARRIENDO_PCT,/.test(calc)) F("9 · el resultado no lleva el nivel y el g sin margen y el margen usado");
  const conM = /export function conMargen\([^]*?\n\}/.exec(regla)?.[0] ?? "";
  if (!/arriendoMensual: Math\.round\(x\.arriendoMensual \* \(1 - margenPct \/ 100\)\)/.test(conM)) F("9 · conMargen no baja el arriendo en el margen");
  // el valor por ingreso sale del arriendo de los insumos que recibe (variante A: el margen también lo baja)
  const evalCon = /function evaluarCon\([^]*?\n\}/.exec(regla)?.[0] ?? "";
  if (!/const c = corridaSinDeuda\(x, precioUF\);/.test(evalCon) || !/c\.res\.metrics\.ingresoMensual \* 12/.test(evalCon)) F("9 · el valor por ingreso no sale de la corrida con los insumos recibidos");
  const decid = /function decidir\([^]*?\n\}/.exec(regla)?.[0] ?? "";
  if (!/const e0 = evaluarCon\(x, x\.aviso\.precioUF\);/.test(decid) || !/const e = evaluarCon\(x, x\.aviso\.precioUF \* \(1 - r\)\);/.test(decid)) F("9 · decidir no evalúa con los insumos que recibe (el margen no llegaría a la rebaja)");
  // la fila
  for (const c of ["nivel_sin_margen", "g_empate_sin_margen", "margen_arriendo_pct"]) if (!(COLUMNAS_ACTIVO as readonly string[]).includes(c)) F(`9 · ${c} no está entre las columnas del cron`);
  const filaM = filaActivo({ gEmpate: 1.3, tirSinDeudaG1: 4, valorMedioUF: 7491, testigo: "ingreso", gPes: 1, gNormal: 3, nivel: "Ajustar", rebajaPct: 2.6, rebajaSobre15: false,
    tirSinDeudaG3: 6, tirSinDeudaG5: 8, nivelSinMargen: "Comprar", gEmpateSinMargen: 0.4, margenPct: 10 }, { g1: 9, g3: 14, g5: 18 }, CFG, new Date());
  if (filaM.nivel_activo !== "Ajustar" || filaM.nivel_sin_margen !== "Comprar" || filaM.g_empate !== 1.3 || filaM.g_empate_sin_margen !== 0.4 || filaM.margen_arriendo_pct !== 10 || filaM.rebaja_comprar_pct !== 2.6)
    F(`9 · la fila del margen es ${JSON.stringify(filaM)}`);
  if (sinNivel.nivel_sin_margen !== null || sinNivel.g_empate_sin_margen !== null || sinNivel.margen_arriendo_pct !== null) F("9 · el aviso sin cálculo lleva columnas del margen");
  // la sonda: sin las columnas nuevas, la corrida cierra sin trabajo en vez de fallar aviso por aviso
  if (!/sb\.from\("avisos_evaluados"\)\.select\("[^"]*\bnivel_sin_margen\b[^"]*"\)\.limit\(1\)/.test(ruta)) F("9 · la sonda del cron no pide nivel_sin_margen (sin la migración, fallaría cada update)");
  // la migración
  const mig = readFileSync(join(RAIZ, "supabase/migrations/20261217_regla_comprar_margen.sql"), "utf8").replace(/\r\n/g, "\n");
  for (const c of ["nivel_sin_margen text", "g_empate_sin_margen numeric", "margen_arriendo_pct numeric"])
    if (!new RegExp(`alter table public\\.avisos_evaluados\\n(  add column if not exists \\w+ [^\\n]+\\n)*  add column if not exists ${c}`).test(mig)) F(`9 · la migración no agrega ${c} a avisos_evaluados`);
  if (!/alter table public\.activo_nivel_noche\n  add column if not exists nivel_sin_margen text/.test(mig)) F("9 · la migración no agrega nivel_sin_margen a activo_nivel_noche");
  if (!/alter table public\.activo_comparacion_diaria\n  add column if not exists otra_version int/.test(mig)) F("9 · la migración no agrega otra_version a la fila del día");
  const guardar = /CREATE OR REPLACE FUNCTION public\.guardar_nivel_noche[^]*?\$function\$;/.exec(mig)?.[0] ?? "";
  if (!/insert into activo_nivel_noche \([^)]*\bnivel_sin_margen\)/.test(guardar) || !/ae\.activo_version, ae\.nivel_sin_margen\n/.test(guardar)
    || !/nivel_sin_margen = excluded\.nivel_sin_margen;/.test(guardar)) F("9 · guardar_nivel_noche no guarda el nivel sin margen (ni en el insert ni en el conflicto)");
  if (!/SET search_path TO 'public', 'pg_temp'/.test(guardar) || !/grant execute on function public\.guardar_nivel_noche\(date, integer\) to service_role;/.test(mig))
    F("9 · guardar_nivel_noche pierde su search_path o su permiso");

  if (fallas.length) { console.log(`  ✗ ACTIVO-AVISOS · ${fallas.length} falla(s):`); for (const f of fallas) console.log(`     · ${f}`); }
  else console.log("  ✓ VERDE — freno gradual, niveles, g de empate y rebaja ≤ 15 % como la regla; el cron escribe solo sus columnas y su comparación");
  return { hard: fallas.length };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("activo-avisos-catch-test.ts")) process.exitCode = runActivoAvisosTier().hard ? 1 : 0;
