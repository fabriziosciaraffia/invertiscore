// ============================================================================
// GOLDEN · ARRIENDO-BANDA (30-nov-2026) — catch-test
// ============================================================================
//   Los Comprar de 140 m² o más salían de un arriendo inflado: sin 4 comparables de ±30 % de m² en el radio, la banda
//   caía a TODOS los tamaños, y en el modo sin dormitorios el arriendo era el $/m² de los deptos chicos × los m² del
//   depto (245 de 382 Comprar de ese tramo). Decisión de Fabrizio (30-nov-2026, tras el diagnóstico y su FASE 0):
//   1 · LA BANDA ESTRICTA: el arriendo nunca usa todos los tamaños. Con menos de los que pide el resumen, no hay mediana
//       por radio y el depto sigue al radio siguiente o a la referencia comunal. La venta sigue como estaba.
//   2 · LA REFERENCIA COMUNAL se lleva al tamaño del depto: la mediana de su tipología × (m² / m² mediano)^e, con la
//       elasticidad del radio. Solo el informe y la evaluación; la página de comuna publica la mediana tal cual.
//   3 · LA MARCA DE SOSPECHOSO en cascada (avisos/zona-marca.ts): sin zona, la zona con todas las tipologías, la
//       comuna con su tipología, la comuna entera, la referencia comunal; sin nada de eso, se marca. Una lectura que
//       falla no marca. Cada paso se lee solo si el anterior no alcanzó. Los pasos que marcan son PASOS_QUE_MARCAN.
//   4 · LA COLA de otra versión, de mayor a menor m² (a igual m², la evaluada hace más tiempo).
//   5 · LA VERSIÓN de las sugerencias sube a s5: el cron reevalúa.
//   El backtest contra arriendos publicados es la sonda manual `arriendo-banda-sonda.ts` (con base), no este tier.
//
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK. Sin red y sin base.
// Solo:  node --import tsx scripts/eval/golden/arriendo-banda-catch-test.ts
// ============================================================================
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { filterBySurface, resumirComparablesRadio, type FilaRadio } from "../../../src/lib/services/comparables-radio";
import { arriendoComunalDelDepto, type ReferenciaArriendo } from "../../../src/lib/referencia-arriendo";
import { PASOS_QUE_MARCAN, MIN_ZONA_MARCA, zonaDeLaMarca, type LectoresZona, type PasoZona } from "../../../src/lib/avisos/zona-marca";
import { arriendoSospechoso, SUPERFICIE_MARCA_COMUNAL_M2, UMBRAL_SOSPECHOSO_ZONA, VERSION_EVALUACION } from "../../../src/lib/avisos/evaluar-aviso";
import { avisosDeOtraVersion } from "../../../src/lib/avisos/depurar";
import { SUGERENCIAS_VERSION } from "../../../src/lib/services/market-suggestions";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/^\s*\/\*[\s\S]*?\*\//gm, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/[^\n"`]*$/gm, "");
/** El cuerpo de una función (de su firma a la llave que la cierra en la columna 0). */
const cuerpo = (src: string, firma: RegExp): string => {
  const m = firma.exec(src);
  if (!m) return "";
  const fin = src.indexOf("\n}\n", m.index);
  return fin < 0 ? "" : src.slice(m.index, fin + 2);
};

export async function runArriendoBandaTier(): Promise<{ hard: number }> {
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  console.log("\n─── TIER ARRIENDO-BANDA (el arriendo de los deptos grandes, la referencia comunal y la marca en cascada · 0 tokens) ───");

  const fila = (precio: number, sup: number, dormitorios = 2): FilaRadio => ({ precio, superficie_m2: sup, gastos_comunes: null, dormitorios, lat: -33.45, lng: -70.65, distance_meters: 300 });
  // El caso del 7a96f6c9: 189 estudios y 1D de 30 a 48 m² a ~$10.000/m², y tres deptos grandes.
  const chicos = Array.from({ length: 189 }, (_, i) => fila(Math.round((30 + (i % 19)) * (9500 + (i % 7) * 150)), 30 + (i % 19), 1));
  const grandes = (n: number) => Array.from({ length: n }, (_, i) => fila(1250000 + i * 20000, 135 + i * 4, 4));

  // ── 1 · la banda estricta ──
  {
    const tres = [...chicos, ...grandes(3)];
    const conD = resumirComparablesRadio(tres, 143, { modo: "conDorms", factorCierre: 1, dormitorios: 4, bandaEstricta: true });
    const sinD = resumirComparablesRadio(tres, 143, { modo: "sinDorms", factorCierre: 1, bandaEstricta: true });
    if (conD !== null || sinD !== null) F(`1 · con 3 comparables de su tamaño el arriendo usa todos los tamaños (con dormitorios ${conD?.arriendo}, sin ${sinD?.arriendo}; se esperaba sin mediana)`);
    const cinco = [...chicos, ...grandes(5)];
    const r5 = resumirComparablesRadio(cinco, 143, { modo: "sinDorms", factorCierre: 1, bandaEstricta: true });
    if (!r5 || r5.sampleSize !== 5 || r5.arriendo < 1250000 || r5.arriendo > 1400000) F(`1 · con 5 de su tamaño el arriendo no sale de esos 5 (${r5?.arriendo}, n ${r5?.sampleSize})`);
    // La venta (sin banda estricta) conserva la caída, y el filtro por defecto también.
    const venta = resumirComparablesRadio(tres, 143, { modo: "sinDorms", factorCierre: 1 });
    if (!venta || venta.sampleSize < 150) F("1 · sin banda estricta (la venta) se perdió la caída a todos los tamaños");
    if (filterBySurface(tres, 143).length !== tres.length || filterBySurface(tres, 143, true).length !== 3) F("1 · filterBySurface no distingue la banda estricta de la de siempre");
    const ms = sinComentarios(leer("src/lib/services/market-suggestions.ts"));
    const radio = cuerpo(ms, /async function getSugerenciasPorRadio\(/);
    const llamadas = radio.match(/resumirComparablesRadio\([\s\S]*?\}\);/g) ?? [];
    if (!/const bandaEstricta = propType === "arriendo";/.test(radio) || llamadas.length !== 2 || llamadas.some((l) => !/\bbandaEstricta,/.test(l)))
      F(`1 · el radio no le pide la banda estricta al arriendo en sus dos resúmenes (${llamadas.length} llamadas)`);
  }

  // ── 2 · la referencia comunal llevada al tamaño ──
  {
    const tip: ReferenciaArriendo = { fuente: "porTipologia", n: 25, medianaCLP: 1_000_000 };
    const m2s = [55, 58, 60, 62, 65];
    const grande = arriendoComunalDelDepto(tip, 120, m2s, 0.5);
    const igual = arriendoComunalDelDepto(tip, 60, m2s, 0.5);
    if (grande !== 1_414_000 || igual !== 1_000_000) F(`2 · la mediana de la tipología no se lleva a los m² del depto (120 m² ${grande}, 60 m² ${igual}; se esperaba 1.414.000 y 1.000.000)`);
    if (arriendoComunalDelDepto(tip, 0, m2s, 0.5) !== 1_000_000 || arriendoComunalDelDepto(tip, 120, [], 0.5) !== 1_000_000) F("2 · sin m² (del depto o de la muestra) la referencia se inventa una escala");
    const m2ref: ReferenciaArriendo = { fuente: "comunalPorM2", nComunal: 40, ufM2Mes: 0.3, superficieRefM2: 120, factorTipologia: 0.9, errorResidualPct: 15, estimadoCLP: 1_200_000, rangoCLP: { min: 1_020_000, max: 1_380_000 } };
    if (arriendoComunalDelDepto(m2ref, 240, m2s, 0.5) !== 1_200_000 || arriendoComunalDelDepto({ fuente: "insuficiente", nComunal: 3, motivo: "comunal-bajo-umbral" }, 120, m2s, 0.5) !== null) F("2 · la escala toca el estimado por m² o inventa un número sin referencia");
    const ms = sinComentarios(leer("src/lib/services/market-suggestions.ts"));
    const ref = cuerpo(ms, /async function getReferenciaComunalArriendo\(/);
    if (!/const arriendo = arriendoComunalDelDepto\(ref, superficie, propias\.map\(\(r\) => Number\(r\.superficie_m2\)\), elasticidadArriendo\(dormitorios\)\);/.test(ref)
      || !/arriendo: Math\.round\(\(arriendo \?\? ref\.medianaCLP\) \/ 1000\) \* 1000,/.test(ref)) F("2 · la referencia comunal del informe no se lleva al tamaño del depto");
    const usos = ["src/lib/data/comunas-seo.ts", "src/lib/alternativa-comunas.ts", "src/lib/data/comuna-prosa.ts"].filter((p) => { try { return /arriendoComunalDelDepto/.test(leer(p)); } catch { return false; } });
    if (usos.length) F(`2 · la página de comuna usa la escala del depto (${usos.join(", ")})`);
  }

  // ── 3 · la marca en cascada ──
  {
    const sup = 140, d = 3;
    const parecidos = (n: number, pm2: number, dorms = d) => Array.from({ length: n }, (_, i) => fila(Math.round((130 + i) * pm2), 130 + i, dorms));
    const lecturas: string[] = [];
    const lect = (o: { zonaTodas?: FilaRadio[] | Error; comuna?: FilaRadio[]; falloComuna?: boolean; comunal?: { monto: number; fuente: string } | null }): LectoresZona => ({
      zonaTodas: async () => { lecturas.push("zona"); if (o.zonaTodas instanceof Error) throw o.zonaTodas; return o.zonaTodas ?? []; },
      comuna: async () => { lecturas.push("comuna"); return { filas: o.comuna ?? [], fallo: !!o.falloComuna }; },
      comunal: async () => { lecturas.push("comunal"); return o.comunal ?? null; },
    });
    const caso = async (zonaM2: number | null, o: Parameters<typeof lect>[0]) => { lecturas.length = 0; const z = await zonaDeLaMarca(zonaM2, sup, d, lect(o)); return { ...z, lecturas: lecturas.join(",") }; };

    const c0 = await caso(12000, { zonaTodas: parecidos(20, 9000) });
    if (c0.paso !== "zona" || c0.m2 !== 12000 || c0.lecturas !== "") F(`3 · con zona se lee la cascada o se cambia la referencia (${JSON.stringify(c0)})`);
    const c1 = await caso(null, { zonaTodas: parecidos(MIN_ZONA_MARCA, 9000, 2), comuna: parecidos(30, 5000) });
    if (c1.paso !== "zona-todas" || Math.abs((c1.m2 ?? 0) - 9000) > 300 || c1.lecturas !== "zona") F(`3 · la zona con todas las tipologías no es el primer respaldo (${JSON.stringify(c1)})`);
    const c2 = await caso(null, { zonaTodas: parecidos(MIN_ZONA_MARCA - 1, 9000), comuna: [...parecidos(MIN_ZONA_MARCA, 8000), ...parecidos(30, 4000, 1)] });
    if (c2.paso !== "comuna-tipologia" || Math.abs((c2.m2 ?? 0) - 8000) > 300 || c2.lecturas !== "zona,comuna") F(`3 · sin zona, la comuna con su tipología no es el segundo respaldo (${JSON.stringify(c2)})`);
    const c3 = await caso(null, { zonaTodas: [], comuna: parecidos(MIN_ZONA_MARCA, 7000, 2) });
    if (c3.paso !== "comuna-todas" || Math.abs((c3.m2 ?? 0) - 7000) > 300 || c3.lecturas !== "zona,comuna") F(`3 · la comuna entera no es el tercer respaldo (${JSON.stringify(c3)})`);
    const c4 = await caso(null, { zonaTodas: [], comuna: parecidos(4, 7000), comunal: { monto: 1_400_000, fuente: "comuna" } });
    if (c4.paso !== "comunal" || c4.m2 !== 10000 || c4.lecturas !== "zona,comuna,comunal") F(`3 · la referencia comunal no es el último respaldo (${JSON.stringify(c4)})`);
    const c4m = await caso(null, { zonaTodas: [], comuna: [], comunal: { monto: 1_400_000, fuente: "comuna-m2" } });
    if (c4m.paso !== "comunal-m2") F(`3 · el estimado comunal por m² no se distingue (${c4m.paso})`);
    const c5 = await caso(null, { zonaTodas: [], comuna: [], comunal: null });
    if (c5.paso !== "sin-referencia" || c5.m2 !== null) F(`3 · sin nada contra qué comparar no queda «sin-referencia» (${JSON.stringify(c5)})`);
    const e1 = await caso(null, { zonaTodas: new Error("corte") });
    const e2 = await caso(null, { zonaTodas: [], comuna: [], falloComuna: true, comunal: { monto: 1_400_000, fuente: "comuna" } });
    if (e1.paso !== "sin-lectura" || e2.paso !== "sin-lectura" || e2.lecturas.includes("comunal")) F(`3 · una lectura que falla se toma como «sin referencia» (o sigue a la comunal con datos a medias): ${e1.paso} · ${e2.paso} ${e2.lecturas}`);

    // La marca: sin referencia marca, sin lectura no, y cada paso con referencia marca solo si está en PASOS_QUE_MARCAN.
    const alto = 15000 * sup, ref = 10000; // 50 % sobre la referencia
    if (!arriendoSospechoso(alto, sup, null, "radio", "sin-referencia") || arriendoSospechoso(alto, sup, null, "radio", "sin-lectura") || arriendoSospechoso(alto, sup, null, "radio")) F("3 · «sin-referencia» no marca, o «sin-lectura» (o sin paso) marca");
    if (!PASOS_QUE_MARCAN.has("zona") || PASOS_QUE_MARCAN.has("sin-lectura") || PASOS_QUE_MARCAN.has("sin-referencia")) F("3 · PASOS_QUE_MARCAN perdió la zona de siempre o incluye un paso sin referencia");
    const conRef: PasoZona[] = ["zona", "zona-todas", "comuna-tipologia", "comuna-todas", "comunal", "comunal-m2"];
    const mal = conRef.filter((p) => arriendoSospechoso(alto, sup, ref, "radio", p) !== PASOS_QUE_MARCAN.has(p) || arriendoSospechoso(ref * 1.1 * sup, sup, ref, "radio", p));
    if (mal.length) F(`3 · la marca no sigue a PASOS_QUE_MARCAN (o marca bajo el umbral ${UMBRAL_SOSPECHOSO_ZONA}) en: ${mal.join(", ")}`);
    // El estimado comunal por m² (01-dic-2026, decisión de Fabrizio): bajo SUPERFICIE_MARCA_COMUNAL_M2 pasa por la cascada como
    // cualquier arriendo; desde ese tamaño se marca siempre (ahí sobreestima en más de 30 % al 13,6 % de los arriendos).
    const T = SUPERFICIE_MARCA_COMUNAL_M2, bajo = T - 1, r0 = 10000;
    if (T !== 140) F(`3 · el corte de tamaño del estimado comunal por m² cambió (${T}; se esperaba 140)`);
    if (arriendoSospechoso(r0 * 1.1 * bajo, bajo, r0, "comuna-m2", "comunal-m2") || arriendoSospechoso(r0 * bajo, bajo, null, "comuna-m2", "sin-lectura"))
      F("3 · bajo 140 m² el estimado comunal por m² se marca aunque la cascada no lo sostenga");
    if (!arriendoSospechoso(r0 * 1.5 * bajo, bajo, r0, "comuna-m2", "comuna-todas") || !arriendoSospechoso(r0 * bajo, bajo, null, "comuna-m2", "sin-referencia"))
      F("3 · bajo 140 m² el estimado comunal por m² no pasa por la cascada (no marca sobre el umbral o sin referencia)");
    if (!arriendoSospechoso(r0 * 1.1 * T, T, r0, "comuna-m2", "comunal-m2") || !arriendoSospechoso(r0 * T, T, null, "comuna-m2"))
      F("3 · desde 140 m² el estimado comunal por m² dejó de marcarse siempre");
    if (arriendoSospechoso(r0 * 1.1 * T, T, r0, "radio", "zona")) F("3 · desde 140 m² se marca cualquier fuente, no solo el estimado comunal por m²");

    const ev = sinComentarios(leer("src/lib/avisos/evaluar-aviso.ts"));
    const evalua = cuerpo(ev, /export async function evaluarAviso\(/);
    if (!/const zona: ZonaMarca = arriendo\s*\? await zonaDeLaMarca\(zonaM2, a\.m2, a\.dormitorios \|\| null, lectoresZonaMarca\(a\.lat, a\.lng, a\.dormitorios \|\| null, a\.comuna, a\.m2\)\)/.test(evalua)
      || !/arriendo_zona_m2: zona\.m2,/.test(evalua)
      || !/arriendo_sospechoso: arriendoSospechoso\(arriendo\?\.monto \?\? null, a\.m2, zona\.m2, arriendo\?\.fuente \?\? null, zona\.paso\),/.test(evalua)
      || !/arriendo: arriendo \? \{ \.\.\.arriendo, zonaPaso: zona\.paso \} : null,/.test(evalua)) F("3 · la fila evaluada no guarda la referencia de la cascada, su paso y la marca contra ella");
    const ms = sinComentarios(leer("src/lib/services/market-suggestions.ts"));
    const lz = cuerpo(ms, /export function lectoresZonaMarca\(/);
    if (!/argsRadioZona\(lat, lng, null, comuna\)/.test(lz) || !/if \(error\) throw new Error\(error\.message\);/.test(lz) || !/arriendosDeLaComuna\(comuna, false\)/.test(lz) || !/getReferenciaComunalArriendo\(comuna, superficie,/.test(lz))
      F("3 · las lecturas de la cascada no son la zona de todas las tipologías (con su error), la comuna y su referencia comunal");
  }

  // ── 4 · la cola, de mayor a menor m² ──
  {
    const ahora = new Date("2026-11-30T12:00:00Z");
    // ⚠ ACTA (02-dic-2026, decisión de Fabrizio: el precio se compara en la moneda del aviso; tier AVISOS §5b) · el aviso y la fila
    // guardada llevan el mismo precio publicado (120 millones en pesos): sin él la fila contaría como precio cambiado y saldría de esta
    // cola. El orden que se prueba no cambia.
    const av = (id: string, m2: number) => ({ id, comuna: "Ñuñoa", lat: -33.45, lng: -70.6, precioUF: 3000, m2, dormitorios: 2, banos: 1, condicion: "usado" as const, direccion: null, fechaEntrega: null, antiguedadAnios: null, precioPublicado: 120000000, monedaPublicada: "CLP", scrapedAt: "2026-11-29T12:00:00Z" });
    const g = (id: string, dias: number) => ({ aviso_id: id, precio_uf: 3000, evaluado_at: new Date(ahora.getTime() - dias * 864e5).toISOString(), motor_version: "viejo", precio_publicado: 120000000, moneda_publicada: "CLP" });
    const orden = avisosDeOtraVersion([av("chico-viejo", 40), av("grande", 180), av("medio-nuevo", 90), av("medio-viejo", 90)], [g("chico-viejo", 30), g("grande", 1), g("medio-nuevo", 2), g("medio-viejo", 9)], "nuevo", ahora).map((a) => a.id).join(",");
    if (orden !== "grande,medio-viejo,medio-nuevo,chico-viejo") F(`4 · la cola de otra versión no va de mayor a menor m² (y a igual m², la evaluada hace más tiempo): ${orden}`);
  }

  // ── 5 · la versión ──
  if (SUGERENCIAS_VERSION !== "s5" || !VERSION_EVALUACION.endsWith("+s5")) F(`5 · la versión de las sugerencias no sube a s5 (${SUGERENCIAS_VERSION}, ${VERSION_EVALUACION})`);

  if (fallas.length) {
    console.log(`  ✗ ARRIENDO-BANDA · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`     · ${f}`);
  } else {
    console.log("  ✓ VERDE — el arriendo nunca usa todos los tamaños; la referencia comunal sigue al tamaño del depto; la marca de sospechoso tiene siempre contra qué comparar (y una lectura fallida no marca); la cola va de mayor a menor m²; sugerencias s5");
  }
  return { hard: fallas.length };
}

if (require.main === module) {
  runArriendoBandaTier().then(({ hard }) => process.exit(hard ? 1 : 0));
}

// ACTA · verificado EN ROJO (scratchpad mutar_banda.py, restauradas byte a byte), 30-nov-2026: 28/28.
//   B1 la banda cae a todos los tamaños aunque sea estricta ........ 1
//   B2 el resumen ignora la banda estricta ......................... 1
//   B3 el radio no la pide ......................................... 1
//   B4 el resumen sin dormitorios no la recibe ..................... 1
//   B5 la venta también estricta ................................... 1
//   C1 la referencia comunal sin escala ............................ 2
//   C2 la escala devuelve la mediana ............................... 2
//   C3 la escala lineal (elasticidad 1) ............................ 2
//   Z1 sin el paso de la zona con todas las tipologías ............. 3
//   Z2 sin el paso de la comuna con su tipología ................... 3
//   Z3 sin el paso de la comuna entera ............................. 3
//   Z4 con la comuna a medias sigue a la comunal ................... 3
//   Z5 sin nada queda «sin-lectura» ................................ 3
//   Z6 una lectura fallida es «sin referencia» ..................... 3
//   Z7 la comuna se lee aunque la zona alcance ..................... 3
//   Z8 la cascada con 5 parecidos .................................. 3
//   S1 sin referencia no marca ..................................... 3
//   S2 sin lectura marca ........................................... 3
//   S3 la fila marca sin el paso ................................... 3
//   S4 la fila guarda la zona de antes ............................. 3
//   S5 la fila no guarda el paso ................................... 3
//   S6 la zona de todas las tipologías filtra por la del depto ...... 3
//   S7 la lectura de la zona se traga el error ..................... 3
//   S8 la marca sin el umbral ...................................... 3
//   Q1 la cola por antigüedad, sin m² .............................. 4
//   Q2 la cola de menor a mayor m² ................................. 4
//   Q3 a igual m², la evaluada hace menos .......................... 4
//   V1 la versión no sube .......................................... 5
//   ── 01-dic-2026 · el estimado comunal por m² bajo 140 m² pasa por la cascada (decisión de Fabrizio) ──
//   La prueba nueva de §3 se escribió primero y salió ROJA (3 fallas) sobre la regla de siempre. Mutaciones:
//   K1 sin el corte de tamaño (marca siempre) ...................... 3
//   K2 sin la regla de la fuente ................................... 3
//   K3 corte estricto (> 140) ...................................... 3
//   K4 corte en 150 ................................................ 3
//   K5 «o» en vez de «y» (marca cualquier fuente desde 140) ......... 3
//   K6 el corte al revés ........................................... 3
//   ARRIENDO-AMOBLADO §3 reescrito con su acta: el caso del estimado comunal va a 140 m² (rojo en K2, K3, K4 y K6).
//   Lo que NO prueba una mutación hoy: sacar el chequeo de PASOS_QUE_MARCAN de arriendoSospechoso no cambia nada mientras
//   todos los pasos con referencia marquen (decisión del 30-nov-2026); el invariante «marca ⇔ el paso está en el conjunto»
//   lo cazará en cuanto un paso salga del conjunto.
// Tiers reescritos con su acta (mutar_viejos.py, 4/4 en rojo): ARRIENDO-AMOBLADO §3 (la marca contra la referencia de la
// cascada, y sin cascada) y la versión; ZONA-COMUNA §4 (la versión baja de s4).
