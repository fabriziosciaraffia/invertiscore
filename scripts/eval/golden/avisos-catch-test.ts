// ============================================================================
// GOLDEN · AVISOS (30-sep-2026) — catch-test
// ============================================================================
//   Los avisos evaluados con el motor, FASE 1:
//   1 · EL SCRAPER GUARDA LA ENTREGA: el GraphQL de obra nueva pasa fechaEntrega a cada unidad y
//       propertyToRow la escribe en fecha_entrega; la migración crea la columna.
//   2 · LA ENTREGA SE LEE BIEN: «Inmediata», «Disponible», semestres, trimestres, meses; lo que ya pasó
//       es inmediato; lo vacío no inventa fecha.
//   3 · EL ARRIENDO DEL SEGMENTO: un bloque barato toma los arriendos baratos del radio; sin muestra, nada.
//   4 · LA EVALUACIÓN ES LA DEL WIZARD: buildLtrPayload desde un módulo sin "use client"; 25 años para el
//       usado sin año; pie 20% y 30%, 30 años, tasa de mercado; la entrega real de lo nuevo.
//   5 · QUÉ SE EVALÚA: completos, plausibles, sin duplicados, vistos en 3 días; primero los nunca
//       evaluados; se reevalúa por precio, por antigüedad (7 días) o por versión del motor.
//   6 · EL CRON: con CRON_SECRET, corta por presupuesto antes del maxDuration, escribe SOLO en
//       avisos_evaluados (dry no escribe), registrado en vercel.json y en el heartbeat; la tabla con RLS.
//   7 · LA FRESCURA (01-oct-2026): el pase completo de usados corre cada día; lo que desactiva sale de
//       avisos_evaluados y de la guía guardada, anotado en bajas_avisos con su veredicto y sus fechas.
//
// Verificado EN ROJO por mutación (acta al pie). Corre dentro del QUICK.
// Solo:  node --import tsx scripts/eval/golden/avisos-catch-test.ts
// ============================================================================
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parsearFechaEntrega } from "../../../src/lib/avisos/fecha-entrega";
import { arriendoSegmentado } from "../../../src/lib/avisos/arriendo-segmentado";
import { ANIOS_ANTIGUEDAD_SUPUESTA, ANTIGUEDAD_SUPUESTA, PERFILES_ESTANDAR, PLAZO_ESTANDAR, respuestasDeAviso, type AvisoParaEvaluar } from "../../../src/lib/avisos/evaluar-aviso";
import { avisosDeOtraVersion, avisosEvaluables, avisosPendientes, evaluablesDeLaNoche, precioCambiado, VENTANA_VISTOS_DIAS } from "../../../src/lib/avisos/depurar";
import { diaDelListado, precioEnUfDelDia } from "../../../src/lib/avisos/uf-del-listado";
import { parsearProyecto } from "../../../src/lib/services/scraper/toctoc-unidades";
import { propertyToRow } from "../../../src/lib/services/scraper/property-row";
import { antiguedadToNumber } from "../../../src/components/formulario-v4/helpers-wizard";

const RAIZ = join(__dirname, "..", "..", "..");
const leer = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/([^:"'`])\/\/[^\n]*$/gm, "$1");

export function runAvisosTier(): { hard: number } {
  const fallas: string[] = [];
  const F = (m: string) => fallas.push(m);
  console.log("\n─── TIER AVISOS (avisos evaluados con el motor · 0 tokens) ───");

  // ── 1 · el scraper ──
  // Desde el 02-oct-2026 la entrega sale de la ficha nueva (/property/<id>) y el pase la escribe en cada
  // unidad que sigue disponible.
  const uni = sinComentarios(leer("src/app/api/data/scrape-unidades-nuevas/route.ts"));
  if (!/vistasFilas\.push\(\{ id: f\.id, estimado_uf: [^\n]*, fecha_entrega: r\.fechaEntrega \}\)/.test(uni) || !/fecha_entrega = coalesce\(f\.fecha_entrega, s\.fecha_entrega\)/.test(leer("supabase/migrations/20261002_unidades_precio_estimado.sql"))) F("1 · el pase de unidades no pasa la fecha de entrega a cada unidad disponible");
  const ent = parsearProyecto({ data: { minimunPricesUF: 1, characteristics: [{ name: "Fecha de entrega: ", value: "2° Semestre 2026" }] } }).fechaEntrega;
  const inm = parsearProyecto({ data: { characteristics: [{ name: "Estado del proyecto: ", value: "Entrega inmediata" }] } }).fechaEntrega;
  if (ent !== "2° Semestre 2026" || inm !== "Inmediata") F(`1 · la ficha nueva no da la entrega (${ent} · ${inm})`);
  const base = { source: "toctoc", sourceId: "x#1", type: "venta" as const, comuna: "Ñuñoa", precio: 3000, moneda: "UF" as const };
  if (propertyToRow({ ...base, fechaEntrega: "2° Semestre 2026" }).fecha_entrega !== "2° Semestre 2026" || propertyToRow(base).fecha_entrega !== null) F("1 · propertyToRow no escribe fecha_entrega (o inventa una)");
  const mig = leer("supabase/migrations/20260930_avisos_evaluados.sql");
  if (!/alter table public\.scraped_properties\s+add column if not exists fecha_entrega text null;/.test(mig)) F("1 · la migración no crea scraped_properties.fecha_entrega");

  // ── 2 · la entrega ──
  const hoy = new Date("2026-09-30T12:00:00Z");
  const e = (t: string | null) => JSON.stringify(parsearFechaEntrega(t, hoy));
  const casos: Array<[string | null, string]> = [
    ["Inmediata", '{"inmediata":true,"anio":null,"mes":null}'],
    ["Disponible", '{"inmediata":true,"anio":null,"mes":null}'],
    ["2° Semestre 2026", '{"inmediata":false,"anio":2026,"mes":12}'],
    ["2do Semestre 2027", '{"inmediata":false,"anio":2027,"mes":12}'],
    ["4to Trimestre 2028", '{"inmediata":false,"anio":2028,"mes":12}'],
    ["1° Trimestre 2027", '{"inmediata":false,"anio":2027,"mes":3}'],
    ["Marzo 2027", '{"inmediata":false,"anio":2027,"mes":3}'],
    ["1° Semestre  2025", '{"inmediata":true,"anio":2025,"mes":6}'],
    ["", "null"],
    [null, "null"],
    ["Pronto", "null"],
  ];
  for (const [t, esperado] of casos) if (e(t) !== esperado) F(`2 · «${t}» se lee ${e(t)}, no ${esperado}`);

  // ── 3 · el arriendo del segmento ──
  {
    const uf = 40000;
    const ventas = Array.from({ length: 20 }, (_, i) => ({ precio: (30 + i * 3) * 50 * uf, superficie_m2: 50 })); // UF 30..87 /m²
    const arriendos = Array.from({ length: 20 }, (_, i) => ({ precio: 300000 + i * 20000, superficie_m2: 50 }));
    const barato = arriendoSegmentado(arriendos, ventas, 31, uf);
    const caro = arriendoSegmentado(arriendos, ventas, 86, uf);
    if (!barato || !caro || !(barato.monto < 400000) || !(caro.monto > 600000) || barato.percentil > 0.1) F(`3 · el segmento no sigue al precio del aviso (barato ${barato?.monto}, caro ${caro?.monto})`);
    if (arriendoSegmentado(arriendos, ventas.slice(0, 9), 31, uf) !== null) F("3 · con menos de 10 ventas cerca igual segmenta");
    if (arriendoSegmentado(arriendos.slice(0, 5), ventas, 31, uf) !== null) F("3 · con menos de 6 arriendos igual segmenta");
  }

  // ── 4 · la evaluación ──
  const ev = sinComentarios(leer("src/lib/avisos/evaluar-aviso.ts"));
  if (!/import \{ buildLtrPayload, type SubmitContext \} from "@\/components\/formulario-v4\/wizardV4Payload";/.test(ev)) F("4 · la evaluación no arma el payload con el módulo puro del wizard");
  const payload = leer("src/components/formulario-v4/wizardV4Payload.ts");
  if (/^"use client"/m.test(payload) || /from "\.\/NumericInput"/.test(leer("src/components/formulario-v4/derive.ts"))) F("4 · el armado del payload vuelve a depender de un módulo \"use client\" (no se puede llamar desde el cron)");
  if (!/export \{ buildLtrPayload, buildStrPayload, datosDfl2, type SubmitContext \} from "\.\/wizardV4Payload";/.test(leer("src/components/formulario-v4/wizardV4Submit.ts"))) F("4 · el wizard ya no usa el mismo buildLtrPayload que el cron");
  if (ANTIGUEDAD_SUPUESTA !== "20+" || antiguedadToNumber(ANTIGUEDAD_SUPUESTA) !== ANIOS_ANTIGUEDAD_SUPUESTA || ANIOS_ANTIGUEDAD_SUPUESTA !== 25) F("4 · la antigüedad supuesta no es 25 años");
  if (JSON.stringify(PERFILES_ESTANDAR) !== "[20,30]" || PLAZO_ESTANDAR !== 30) F("4 · el perfil estándar no es pie 20% y 30%, 30 años");
  const aviso: AvisoParaEvaluar = { id: "a", comuna: "Ñuñoa", lat: -33.45, lng: -70.6, precioUF: 3000, m2: 50, dormitorios: 2, banos: 1, condicion: "usado", direccion: null, fechaEntrega: null, antiguedadAnios: null };
  const u = respuestasDeAviso(aviso, 20, 4.04, 500000);
  if (u.antiguedad !== "20+" || u.tipoPropiedad !== "usado" || u.plazoCredito !== "30" || u.pieMonto !== "20" || u.pieUnidad !== "pct" || u.tasaInteres !== "4,04" || u.arriendo !== "500000") F("4 · un usado sin año no se evalúa con 25 años, pie, 30 años y tasa de mercado");
  if (respuestasDeAviso({ ...aviso, antiguedadAnios: 8 }, 20, 4.04, 1).antiguedad !== "6-10") F("4 · con año de la ficha no usa el real");
  // ⚠ ACTA (01-dic-2026, bombas de fecha) · «2do Semestre 2027» dejaba de ser futura con el reloj de verdad a fines de 2027 (lo
  // encontró el QUICK con el reloj corrido un año). La fecha va inyectada (`hoy`); la regla es la misma.
  const n = respuestasDeAviso({ ...aviso, condicion: "nuevo", fechaEntrega: "2do Semestre 2027" }, 30, 4.04, 1, { hoy: new Date("2026-12-01T12:00:00Z") });
  if (n.tipoPropiedad !== "nuevo" || n.estadoVenta !== "futura" || n.fechaEntregaMes !== "12" || n.fechaEntregaAnio !== "2027" || n.antiguedad !== undefined) F("4 · la obra nueva no se evalúa con su entrega real");
  if (respuestasDeAviso({ ...aviso, condicion: "nuevo", fechaEntrega: "Inmediata" }, 20, 4.04, 1).estadoVenta !== "inmediata") F("4 · la entrega inmediata no se lee como inmediata");
  if (!/for \(const pie of PERFILES_ESTANDAR\)/.test(ev) || !/runAnalysis\(body as never, cfg\.uf, mediana as never, new Date\(\)\)/.test(ev) || !/prefetchMedianaComunaVenta\(sb as never, body as never, cfg\.uf\)/.test(ev)) F("4 · la evaluación no corre el motor con la mediana comunal para los dos pies");

  // ── 5 · qué se evalúa ──
  const ahora = new Date("2026-09-30T12:00:00Z");
  const fila = (id: string, extra: Record<string, unknown> = {}) => ({ id, comuna: "Ñuñoa", lat: -33.45, lng: -70.6, precio: 120000000, moneda: "CLP", superficie_m2: 50, dormitorios: 2, banos: 1, condicion: "usado", direccion: null, scraped_at: "2026-09-29T12:00:00Z", ...extra });
  const ev1 = avisosEvaluables([fila("a"), fila("b", { lat: -33.4501 }), fila("c", { lat: -33.47 }), fila("d", { precio: 1000 }), fila("e", { superficie_m2: null }), fila("f", { scraped_at: "2026-09-26T00:00:00Z", lat: -33.49 })], 40000);
  if (ev1.map((x) => x.id).join(",") !== "a,c,f") F(`5 · la depuración no saca duplicados, implausibles e incompletos (${ev1.map((x) => x.id).join(",")})`);
  // EL GEMELO PUBLICADO (25-nov-2026, Fabrizio): «a» y «b» son el mismo aviso (misma clave) y «a», el primero, está despublicado.
  // Primero salen los despublicados y después los repetidos: entra «b». Con el orden de antes no entraba ninguno de los dos.
  const gem = evaluablesDeLaNoche([fila("a"), fila("b", { lat: -33.4501 }), fila("c", { lat: -33.47 })], 40000, new Set(["a"])).map((x) => x.id).join(",");
  if (gem !== "b,c") F(`5 · el gemelo publicado de un despublicado queda fuera de la noche (${gem})`);
  const sinDesp = evaluablesDeLaNoche([fila("a"), fila("b", { lat: -33.4501 })], 40000, new Set()).map((x) => x.id).join(",");
  if (sinDesp !== "a") F(`5 · sin despublicados, los repetidos ya no se sacan (${sinDesp})`);
  // ⚠ ACTA (02-dic-2026, decisión de Fabrizio: el precio se compara en la moneda del aviso, §5b) · la fila guardada lleva el precio
  // publicado con que se evaluó; sin él cuenta como cambiada. Los casos de siempre siguen iguales: «c» cambió de precio (80 millones
  // contra los 120 de la publicación) y los demás no.
  const g = (id: string, precio: number, dias: number, v = "v3") => ({ aviso_id: id, precio_uf: precio, evaluado_at: new Date(ahora.getTime() - dias * 864e5).toISOString(), motor_version: v, precio_publicado: precio === 3000 ? 120000000 : precio * 40000, moneda_publicada: "CLP" });
  // 30-sep-2026: la carga inicial la hace un script; el cron solo sigue lo nunca evaluado y lo que cambió de
  // precio, en una ventana de 7 días. h (evaluado hace 8 días) y k (otra versión del motor) ya no vuelven.
  const ev2 = avisosEvaluables([fila("a"), fila("c", { lat: -33.47 }), fila("f", { scraped_at: "2026-09-20T00:00:00Z", lat: -33.49 }), fila("h", { lat: -33.5 }), fila("k", { lat: -33.51 }), fila("m", { lat: -33.52 }), fila("p", { scraped_at: "2026-09-25T00:00:00Z", lat: -33.53 })], 40000);
  const pend = avisosPendientes(ev2, [g("a", 3000, 1), g("c", 2000, 1), g("h", 3000, 8), g("k", 3000, 1, "v2")], ahora).map((x) => x.id);
  if (pend.join(",") !== "m,p,c") F(`5 · los pendientes no son los que tocan, en su orden (${pend.join(",")})`);
  if (VENTANA_VISTOS_DIAS !== 7) F("5 · la ventana no es de 7 días vistos");
  // La versión del motor, de a poco (30-sep-2026): después de los pendientes, solo los de otra versión con
  // el mismo precio y vistos en la ventana, los evaluados hace más tiempo primero.
  const viejos = avisosDeOtraVersion(ev2, [g("a", 3000, 1), g("c", 2000, 1, "v2"), g("h", 3000, 2, "v2"), g("k", 3000, 8, "v2"), g("f", 3000, 1, "v2")], "v3", ahora).map((x) => x.id);
  if (viejos.join(",") !== "k,h") F(`5 · los de otra versión del motor no son los que tocan, en su orden (${viejos.join(",")})`);

  // ── 5b · el precio, en la moneda del aviso (02-dic-2026, decisión de Fabrizio) ──
  // Antes se comparaba el precio en UF con 0,5 de tolerancia: un aviso en pesos con el mismo precio volvía a la cola cada vez que se
  // movía la UF (≈ 96 % de lo que la noche reevaluaba el 02-dic-2026) y la cola de otra versión no avanzaba por m². Pesos contra
  // pesos, UF contra UF; cambiar de moneda es cambiar; una fila sin el precio publicado cuenta como cambiada.
  // Verificado EN ROJO por mutación (02-dic-2026): la fila vacía no cuenta · sin mirar la moneda · comparar como texto · pendientes u
  // otra versión con la UF de antes · el evaluable sin su precio · la noche sin guardarlo · el cron sin leerlo (8 de 8 rojas).
  const gp = (id: string, precio_publicado: number | null, moneda_publicada: string | null, precio_uf = 3000, v = "v3") => ({ aviso_id: id, precio_uf, evaluado_at: new Date(ahora.getTime() - 864e5).toISOString(), motor_version: v, precio_publicado, moneda_publicada });
  const ev5 = avisosEvaluables([fila("q1"), fila("q2", { lat: -33.461, precio: 125000000 }), fila("q3", { lat: -33.462, moneda: "UF", precio: 3000 }), fila("q4", { lat: -33.463, moneda: "UF", precio: 3100 }), fila("q5", { lat: -33.464 }), fila("q6", { lat: -33.465 })], 40000);
  const guard5 = [gp("q1", 120000000, "CLP", 2999.4), gp("q2", 120000000, "CLP"), gp("q3", 3000, "UF"), gp("q4", 3000, "UF"), gp("q5", 3000, "UF"), gp("q6", null, null)];
  const pend5 = avisosPendientes(ev5, guard5, ahora).map((x) => x.id);
  if (pend5.includes("q1")) F("5b · un aviso en pesos con el mismo precio y la UF de otro día queda pendiente");
  if (!pend5.includes("q2")) F("5b · un aviso en pesos con otro precio no queda pendiente");
  if (pend5.includes("q3") || !pend5.includes("q4")) F(`5b · un aviso en UF no se comporta como hoy: mismo precio fuera, otro precio dentro (${pend5.join(",")})`);
  if (!pend5.includes("q5")) F("5b · un aviso que cambió de moneda no queda pendiente");
  // El mismo número en otra moneda (verificado en rojo: sin mirar la moneda, q5 caía igual por el número).
  if (!precioCambiado({ precioPublicado: 3000, monedaPublicada: "UF" }, { precio_publicado: 3000, moneda_publicada: "CLP" })) F("5b · el mismo número en otra moneda no cuenta como cambio de precio");
  if (!pend5.includes("q6")) F("5b · una fila sin el precio publicado no queda pendiente");
  const otra5 = avisosDeOtraVersion(ev5, guard5.map((x) => ({ ...x, motor_version: "v2" })), "v3", ahora).map((x) => x.id);
  if (!otra5.includes("q1") || otra5.some((id) => id !== "q1" && id !== "q3")) F(`5b · la cola de otra versión no toma al que solo movió la UF, o toma a uno con el precio cambiado (${otra5.join(",")})`);
  if (precioCambiado({ precioPublicado: 120000000, monedaPublicada: "CLP" }, { precio_publicado: "120000000.0", moneda_publicada: "CLP" })) F("5b · el precio leído de la base como texto no se compara como número");
  const e5 = avisosEvaluables([fila("z")], 40000)[0];
  if (e5?.precioPublicado !== 120000000 || e5?.monedaPublicada !== "CLP") F("5b · el aviso evaluable no lleva su precio y su moneda publicados");
  const evC = sinComentarios(leer("src/lib/avisos/evaluar-aviso.ts"));
  if (!/precio_publicado: a\.precioPublicado \?\? null,/.test(evC) || !/moneda_publicada: a\.monedaPublicada \?\? null,/.test(evC)) F("5b · la noche no guarda el precio y la moneda publicados en la fila");
  const cronP = sinComentarios(leer("src/app/api/cron/evaluar-avisos/route.ts"));
  // ⚠ ACTA (03-dic-2026, §5c) · el cron lee además el precio en UF del día del listado; el resto del select sigue igual.
  if (!/select\("aviso_id, precio_uf, precio_publicado, moneda_publicada, precio_publicado_uf, evaluado_at, motor_version, antiguedad_anios, antiguedad_origen"\)/.test(cronP)) F("5b · el cron no lee el precio publicado guardado");

  // ── 5c · los avisos publicados en UF que el listado guarda en pesos (03-dic-2026, decisión de Fabrizio) ──
  // El 87 % de los candidatos está publicado en UF y el listado lo guarda en pesos con la UF del día: su precio en pesos cambia cada
  // noche (medido el 03-dic-2026: 11.846 pendientes falsos). Hay cambio solo si cambian los pesos Y TAMBIÉN el precio en UF con la UF
  // del día del listado (a 2 decimales), o la moneda, o la fila está vacía. Demostrado con el listado del 02-dic contra el del 03-dic:
  // 25 marcados, los 25 cambios reales.
  // Verificado EN ROJO por mutación (03-dic-2026): sin mirar la UF · sin redondear · la UF del día anterior · el día en UTC · la UF vacía
  // no cuenta · el cron sin la UF del día · la noche sin guardarla · el evaluable sin calcularla.
  const UF2 = 41453.67, UF3 = 41460.56;
  const ufDia = (d: string) => (d === "2026-12-02" ? UF2 : d === "2026-12-03" ? UF3 : null);
  if (diaDelListado("2026-12-03T03:20:00Z") !== "2026-12-03" || diaDelListado("2026-12-03T02:59:00Z") !== "2026-12-02") F("5c · el día del listado no se toma en hora de Chile");
  if (precioEnUfDelDia(41460560, "CLP", "2026-12-03T03:20:00Z", ufDia) !== 1000 || precioEnUfDelDia(2801.5, "UF", "2026-12-03T03:20:00Z", ufDia) !== 2801.5 || precioEnUfDelDia(100, "CLP", "2026-11-01T03:20:00Z", ufDia) !== null) F("5c · el precio en UF del día no sale con la UF de su día (o inventa una UF que no hay)");
  const guardUF = { precio_publicado: 41453670, moneda_publicada: "CLP", precio_publicado_uf: 1000 };
  if (precioCambiado({ precioPublicado: 41460560, monedaPublicada: "CLP", precioPublicadoUF: 1000 }, guardUF)) F("5c · un aviso publicado en UF, guardado en pesos con la UF de otro día, cuenta como precio cambiado");
  if (!precioCambiado({ precioPublicado: 76702036, monedaPublicada: "CLP", precioPublicadoUF: 1850 }, { precio_publicado: 82907340, moneda_publicada: "CLP", precio_publicado_uf: 2000 })) F("5c · una bajada real (UF 2.000 a 1.850) no cuenta como cambio");
  if (precioCambiado({ precioPublicado: 120000000, monedaPublicada: "CLP", precioPublicadoUF: 2894.31 }, { precio_publicado: 120000000, moneda_publicada: "CLP", precio_publicado_uf: 2895.12 })) F("5c · un aviso publicado en pesos con el mismo precio cuenta como cambiado porque su UF se movió");
  if (!precioCambiado({ precioPublicado: 117990000, monedaPublicada: "CLP", precioPublicadoUF: 2845.84 }, { precio_publicado: 118000000, moneda_publicada: "CLP", precio_publicado_uf: 2846.55 })) F("5c · un cambio chico real en pesos no cuenta");
  if (precioCambiado({ precioPublicado: 116131028.56, monedaPublicada: "CLP", precioPublicadoUF: 2801.5 }, { precio_publicado: 116116744.5, moneda_publicada: "CLP", precio_publicado_uf: 2801.5 })) F("5c · un aviso en UF con decimales cuenta como cambiado");
  // A 2 decimales: al volver de pesos a UF quedan restos en el tercer decimal; eso no es un cambio.
  if (precioCambiado({ precioPublicado: 41460560, monedaPublicada: "CLP", precioPublicadoUF: 1000.004 }, { precio_publicado: 41453670, moneda_publicada: "CLP", precio_publicado_uf: "1000.001" })) F("5c · la UF no se compara a 2 decimales (un resto del tercer decimal cuenta como cambio)");
  if (!precioCambiado({ precioPublicado: 41460560, monedaPublicada: "CLP", precioPublicadoUF: 1000 }, { precio_publicado: 41453670, moneda_publicada: "CLP", precio_publicado_uf: null })) F("5c · con los pesos distintos y sin la UF guardada no cuenta como cambiado (vacío = cambiado)");
  if (!precioCambiado({ precioPublicado: 41460560, monedaPublicada: "CLP", precioPublicadoUF: null }, guardUF)) F("5c · con los pesos distintos y sin la UF de hoy no cuenta como cambiado");
  const e5c = avisosEvaluables([fila("z5", { precio: 41460560, scraped_at: "2026-12-03T03:20:00Z" })], 40000, ufDia)[0];
  if (e5c?.precioPublicadoUF !== 1000 || avisosEvaluables([fila("z6")], 40000)[0]?.precioPublicadoUF !== null) F("5c · el aviso evaluable no lleva su precio en UF del día (o inventa uno sin la UF del día)");
  if (!/precio_publicado_uf: a\.precioPublicadoUF \?\? null,/.test(evC)) F("5c · la noche no guarda el precio en UF del día en la fila");
  if (!/const ufDelDia = await leerUfDelListado\(sb\);/.test(cronP) || !/evaluablesDeLaNoche\(filas, cfg\.uf, new Set\(despublicados\.map\(\(d\) => d\.aviso_id\)\), ufDelDia\)/.test(cronP)) F("5c · el cron no pasa la UF del día del listado a los evaluables");
  const cronV = sinComentarios(leer("src/app/api/cron/evaluar-avisos/route.ts"));
  // ⚠ ACTA (05-nov-2026, decisión de Fabrizio: la noche usa la edad real del edificio; tier EDAD-NOCHE) · la cola sale de los
  // evaluables CON la edad conocida (`conEdad`), no de `evaluables`: la regla es la misma —después de los pendientes, los de
  // otra versión—, cambia de qué lista salen. Lo que la edad agrega a la cola lo fija EDAD-NOCHE.
  if (!/otraVersion = avisosDeOtraVersion\(conEdad, guardadas, VERSION_EVALUACION\);/.test(cronV) || !/const cola = dry \? pendientes\.slice\(0, TOPE_DRY\) : \[\.\.\.pendientes, \.\.\.otraVersion\];/.test(cronV)) F("5 · el cron no reevalúa por versión después de los pendientes");

  // ── 6 · el cron ──
  const cron = sinComentarios(leer("src/app/api/cron/evaluar-avisos/route.ts"));
  if (!/if \(request\.headers\.get\("authorization"\) !== `Bearer \$\{cronSecret\}`\) return NextResponse\.json\(\{ error: "Unauthorized" \}, \{ status: 401 \}\);/.test(cron)) F("6 · el cron no exige CRON_SECRET");
  const maxD = Number((cron.match(/export const maxDuration = (\d+);/) ?? [])[1]);
  const pres = Number(((cron.match(/const PRESUPUESTO_MS = ([\d_]+);/) ?? [])[1] ?? "").replace(/_/g, ""));
  if (!(maxD > 0 && pres > 0 && pres <= maxD * 1000 - 90_000) || !/while \(i < cola\.length && Date\.now\(\) - t0 < PRESUPUESTO_MS\)/.test(cron)) F(`6 · el cron no corta por presupuesto con holgura antes del maxDuration (${pres} ms de ${maxD} s)`);
  for (const f of ["src/app/api/cron/evaluar-avisos/route.ts", "src/lib/avisos/evaluar-aviso.ts", "src/lib/avisos/depurar.ts"]) {
    const s = sinComentarios(leer(f));
    const escrituras = s.match(/\.from\("([a-z_]+)"\)[\s\S]{0,80}?\.(upsert|insert|update|delete)\(/g) ?? [];
    for (const w of escrituras) if (!/\.from\("avisos_evaluados"\)/.test(w)) F(`6 · ${f} escribe fuera de avisos_evaluados: ${w.slice(0, 60)}`);
  }
  if (!/if \(dry\) \{ muestraDry\.push\(fila\); exitosos\+\+; continue; \}\s*const \{ error \} = await sb\.from\("avisos_evaluados"\)\.upsert\(fila, \{ onConflict: "aviso_id" \}\);/.test(cron)) F("6 · el modo dry escribe (o el upsert no es idempotente por aviso)");
  // ⚠ ACTA (23-nov-2026, goal «no cobrar cuando el informe contradice lo mostrado») · la fila de la noche se arma en avisos/fila-evaluada.ts (la usa también
  // «Analizar este» al detectar un cambio): el cron la llama y la función evalúa sin segmento. Se exige lo mismo, donde vive.
  if (!/await filaEvaluadaCompleta\(sb, a, cfg\);/.test(cron) || !/await evaluarAviso\(sb, a, cfg, \{ segmentar: false,/.test(leer("src/lib/avisos/fila-evaluada.ts"))) F("6 · el cron evalúa con el arriendo del segmento, que el censo del 29-sep descartó");
  if (!/\.gte\("scraped_at", desde\)/.test(cron) || !/VENTANA_VISTOS_DIAS \* 864e5/.test(cron)) F("6 · el cron no lee solo los avisos vistos en la ventana");
  const vj = JSON.parse(leer("vercel.json")) as { crons: { path: string; schedule: string }[] };
  const c = vj.crons.find((x) => x.path === "/api/cron/evaluar-avisos");
  if (!c || c.schedule !== "20 4,8 * * *") F("6 · el cron no corre cada día después del pase de usados (03:00) y de la obra nueva (06:30)");
  if (!/\{ nombre: "evaluar-avisos", label: "[^"]+", intervaloHoras: 24[ ,}]/.test(leer("src/lib/cron-heartbeat.ts"))) F("6 · el cron no está vigilado en el heartbeat (diario)");

  // ── 7 · la frescura (01-oct-2026): el pase de usados es diario y lo que se da de baja sale ──
  // ⚠ ACTA (13-dic-2026, decisión de Fabrizio) · el pase diario de usados y la obra nueva diaria quedan PAUSADOS: fuera de
  // vercel.json, con su código y su entrada en CRONS_PAUSADOS (la misma que tenían en CRONS_VIGILADOS). Antes se exigía
  // «0 3 * * *»; ahora se exige que estén pausados de verdad (no programados, no vigilados) y que vuelvan enteros.
  for (const n of ["backfill-toctoc", "scrape-nuevos"]) {
    if (vj.crons.some((x) => x.path === `/api/data/${n}`)) F(`7 · ${n} sigue programado en vercel.json (está pausado desde el 13-dic)`);
    if (!existsSync(join(RAIZ, `src/app/api/data/${n}/route.ts`))) F(`7 · se borró el código de ${n}: la pausa lo conserva`);
  }
  const hb = leer("src/lib/cron-heartbeat.ts");
  const pausados = hb.slice(hb.indexOf("export const CRONS_PAUSADOS"));
  if (!/\{ nombre: "backfill-toctoc", pausadoDesde: "2026-12-13", label: "[^"]+", intervaloHoras: 24,(?: cadenciaDesde: "[^"]+",)?\s*frescura: \{ que: "avisos usados", maxHoras: 48,/.test(pausados)) F("7 · el pase diario no quedó en CRONS_PAUSADOS con su entrada (24 h, frescura 48 h)");
  if (!/export const DIAS_ATRASO_PASE = 2;/.test(leer("src/lib/admin-backfill-toctoc.ts"))) F("7 · el panel da por atrasado el pase diario recién a los 8 días");
  const bf = sinComentarios(leer("src/app/api/data/backfill-toctoc/route.ts"));
  // cerrar_bajas va DESPUÉS de una desactivación hecha, dentro de su rama: nunca en un pase parcial.
  if (!/const r = await desactivarNoVistas\(sb, plan\.pase\);[\s\S]{0,900}?cp\.desactivacion = \{[\s\S]{0,400}?await sb\.rpc\("cerrar_bajas"\)/.test(bf)) F("7 · el pase desactiva y no saca lo dado de baja de avisos_evaluados");
  if ((bf.match(/sb\.rpc\("cerrar_bajas"\)/g) ?? []).length !== 1) F("7 · el pase llama cerrar_bajas fuera de la desactivación");
  if (!/if \(!dry\) \{\s*const \{ data, error \} = await sb\.rpc\("cerrar_bajas"\);/.test(cron)) F("7 · el cron de evaluación no cierra las bajas (o las cierra en dry)");
  const migB = leer("supabase/migrations/20261001_bajas_avisos.sql");
  if (!/insert into bajas_avisos \(aviso_id,[\s\S]*?where sp\.is_active = false[\s\S]*?delete from avisos_evaluados ae\s*using scraped_properties sp\s*where sp\.id = ae\.aviso_id and sp\.is_active = false;/.test(migB)) F("7 · cerrar_bajas no anota antes de borrar, o borra lo que sigue activo");
  if (!/sp\.created_at, sp\.scraped_at, now\(\), ae\.precio_uf, ae\.veredicto_20/.test(migB)) F("7 · la baja no guarda cuándo se vio primero ni su veredicto (sin eso no se mide cuánto dura un Comprar)");
  if (!/alter table public\.bajas_avisos enable row level security;/.test(migB) || /create policy/i.test(migB) || !/grant execute on function public\.cerrar_bajas\(\) to service_role;/.test(migB) || !/revoke all on function public\.cerrar_bajas\(\) from public, anon, authenticated;/.test(migB)) F("7 · bajas_avisos sin RLS o cerrar_bajas abierta a anon");
  const gs = sinComentarios(leer("src/lib/guia/guia-servidor.ts"));
  if (!/from\("avisos_evaluados"\)\.select\("aviso_id"\)\.in\("aviso_id", ids\);\s*if \(e2 \|\| \(siguen\?\.length \?\? 0\) < ids\.length\) return null;/.test(gs)) F("7 · la guía guardada sigue mostrando un aviso que el listado dio de baja");
  if (!/create table if not exists public\.avisos_evaluados/.test(mig) || !/alter table public\.avisos_evaluados enable row level security;/.test(mig) || /create policy/i.test(mig)) F("6 · la tabla no existe en la migración, o no tiene RLS, o abre políticas");

  if (fallas.length) {
    console.log(`  ✗ AVISOS · ${fallas.length} falla(s):`);
    for (const f of fallas) console.log(`     · ${f}`);
  } else {
    console.log("  ✓ VERDE — la entrega se guarda y se lee; el arriendo del segmento sigue al precio; la evaluación es la del wizard con 25 años y el perfil estándar; los pendientes y el cron escriben solo en avisos_evaluados, cortan a tiempo y están vigilados");
  }
  return { hard: fallas.length };
}

// ── ACTA DE MUTACIONES ─────────────────────────────────────────────────────────
// 29-sep-2026, scratchpad mutar.py: 21/21 en rojo, restauradas byte a byte.
//   M1  la unidad de obra nueva sin fechaEntrega ............ 1 · el GraphQL no pasa la fecha
//   M2  propertyToRow sin fecha_entrega ...................... 1 · propertyToRow no escribe
//   M3  la migración crea otra columna ....................... 1 · la migración no crea la columna
//   M4  una entrega pasada no se lee inmediata ............... 2 · «1° Semestre 2025»
//   M5  el segmento con 5 ventas ............................. 3 · con menos de 10 ventas igual segmenta
//   M6  antigüedad supuesta «3-5» ............................ 4 · la antigüedad supuesta no es 25 años
//   M6b ANIOS_ANTIGUEDAD_SUPUESTA = 5 ........................ 4 · ídem
//   M7  "use client" en wizardV4Payload ...................... 4 · vuelve a depender de un módulo de cliente
//   M8  un solo perfil (pie 20%) ............................. 4 · el perfil estándar no es 20% y 30%
//   M9  ventana de 7 días .................................... 5 · los pendientes (f,m,c,h,k)
//   M10 no reevalúa por versión del motor .................... 5 · los pendientes (m,c,h)
//   M11 los ya evaluados primero ............................. 5 · los pendientes (c,h,k,m)
//   M12 sin dedup ............................................ 5 · la depuración (a,b,c,f)
//   M13 cron sin CRON_SECRET ................................. 6 · no exige CRON_SECRET
//   M14 presupuesto 790 s de 800 ............................. 6 · no corta con holgura
//   M15 el dry sigue al upsert ............................... 6 · el modo dry escribe
//   M16 el cron además actualiza scraped_properties .......... 6 · escribe fuera de avisos_evaluados
//   M17 ruta cambiada en vercel.json ......................... 6 · no está en vercel.json
//   M18 heartbeat con otro nombre ............................ 6 · no está vigilado
//   M19 la migración sin RLS ................................. 6 · sin RLS
//   M20 la obra nueva siempre inmediata ...................... 4 · sin su entrega real
//   M21 el cron con segmentar: true .......................... 6 · el arriendo del segmento, descartado
// 30-sep-2026: el cron solo sigue lo nuevo y lo que cambió de precio, en 7 días (M9 y M10 quedan
// reemplazadas: ya no hay reevaluación por antigüedad ni por versión). 4/4 en rojo.
//   A1 ventana de 3 días ..................................... 5 · los pendientes (m,c)
//   A2 vuelve a reevaluar por antigüedad ..................... 5 · los pendientes (m,p,c,h)
//   A3 vuelve a reevaluar por versión ........................ 5 · los pendientes (m,p,c,k)
//   A4 no sigue el cambio de precio .......................... 5 · los pendientes (m,p)
// 30-sep-2026 (versión del motor, de a poco): 5/5 en rojo.
//   V1 la misma versión también entra ........................ 5 · (k,h,a)
//   V2 fuera de la ventana también entra ..................... 5 · (k,h,f)
//   V3 sin orden por antigüedad (quedó VERDE: el orden de entrada coincidía; el test invirtió las edades)
//   V4 el cron no los toma ................................... 5 · no reevalúa por versión
//   V5 van antes que los pendientes .......................... 5 · ídem
// 01-oct-2026 (la frescura: pase diario y bajas): 16/16 en rojo. R1 el pase vuelve a los lunes · R2 el
// evaluador vuelve a los martes · R3 el evaluador antes del pase · R4 heartbeat del pase semanal · R5 frescura
// de 8 días · R6 heartbeat del evaluador semanal · R7 panel atrasado a los 8 días · B1 el pase no cierra bajas ·
// B2 cierra bajas en un pase parcial · B3 el evaluador no cierra bajas · B4 las cierra en dry · B5 borra sin
// anotar (quedó VERDE la primera vez: la regex aceptaba otra tabla con el mismo prefijo; se ajustó) · B6 borra
// lo activo · B7 la baja sin fecha de primera vista · B8 cerrar_bajas abierta a anon · G1 la guía guardada
// muestra dados de baja.

if (require.main === module) {
  const { hard } = runAvisosTier();
  process.exit(hard ? 1 : 0);
}
