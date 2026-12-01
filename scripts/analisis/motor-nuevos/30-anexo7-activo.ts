// ─────────────────────────────────────────────────────────────────────────────
// ANEXO 7 · EL ACTIVO SEPARADO DEL FINANCIAMIENTO (01-dic-2026). Solo lectura: nada se escribe en la base.
// Universo: el del anexo 6 (activos con evaluación + nuevos reactivados que siguen publicados), limpios con la marca de master.
// Lo que cambia contra el anexo 6:
//   · EL ARRIENDO, recalculado en memoria con las funciones de master (arriendo-memoria.ts: banda estricta, referencia comunal al
//     tamaño, +3 % de obra nueva) y la MARCA de sospechoso en cascada; no el guardado, que tarda ~7 noches en reevaluarse.
//   · LOS GASTOS: compra con la regla del tope (tope/regla.ts › GASTOS_COMPRA: usado 1,5 % + 2,38 %, nuevo 1 %), venta al año 10
//     con corretaje 2,38 % (2 % + IVA) y 0,5 % de gastos de vender (supuesto). Se guarda también la TIR con los gastos del motor.
//   · LA TASA: la del mapa (config, sin subsidio) en todo; el subsidio por defecto queda como variante para los nuevos elegibles.
// Por aviso: el motor real por la cadena de la noche con pie 10, 15, 20, 30 y 100 % (100 % = sin deuda, el activo solo); con el
// arriendo ±10 % (pie 20 y 100); con subsidio (elegibles, pie 20); con precio −6 % y −10 % (nuevos de entrega inmediata). TIR a 10
// años con el valor del medio (anexo 6) × (1+g)^10, g = 1 % y 3 %; la venta ±10 % sobre la de g = 1 %.
// Correr en paralelo: SHARD=k NSHARDS=n (k = 0..n−1). Salida: out/30-activo-<k>.json.   TOPE=200 para probar.
// ─────────────────────────────────────────────────────────────────────────────
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { conHoyCongelado, conSuperficieDosDecimales, cuerpoDeFila, evaluarConMotor, fmt, leerConfig, universoActivo, type Config, type FilaUniverso, type ResultadoMotor } from "./comun";
import { createServiceClient } from "../../../src/lib/supabase/service";
import { calcExitScenario, evalGate1Brazos } from "../../../src/lib/analysis";
import { prefetchMedianaComunaVenta } from "../../../src/lib/api-helpers/analisis-pipeline";
import { getSugerencias } from "../../../src/lib/services/market-suggestions";
import { parsearFechaEntrega } from "../../../src/lib/avisos/fecha-entrega";
import { idProyectoDeUrl } from "../../../src/lib/services/scraper/toctoc-unidades";
import { REBAJA_SUBSIDIO, TECHO_UF_SUBSIDIO } from "../../../src/lib/constants/subsidio";
import { GASTOS_COMPRA } from "../../../src/lib/tope/regla";
import { exitValorMercado, proyeccionConG, type Cap } from "./18-salida-ingreso";
import { valorBase, type Medio } from "./27-anexo6-valor-medio";
import type { FilaAnexo } from "./14-anexo-salida";
import type { FilaCompleta } from "./6-universo-completo";
import type { AnalisisInput } from "../../../src/lib/types";
import { prepararArriendos } from "./arriendo-memoria";

const TOPE = Number(process.env.TOPE ?? Infinity);
const SHARD = Number(process.env.SHARD ?? 0), NSHARDS = Number(process.env.NSHARDS ?? 1);
const DIR = "scripts/analisis/motor-nuevos/out";
const LOG = `${DIR}/30-activo-${SHARD}.log`;
const HORIZONTE = 10;
const LIMITE_SUBSIDIO = new Date("2028-05-31T23:59:59Z");
const PAUSA_MS = 120;
export const COMISION_VENTA_IVA = 0.0238, GASTOS_VENDER = 0.005, COMISION_VENTA_MOTOR = 0.02, GASTOS_CIERRE_MOTOR = 0.02;
export const PIES = [10, 15, 20, 30, 100] as const;
const warnOriginal = console.warn;
console.warn = (...a: unknown[]) => { const s = String(a[0]); if (!s.startsWith("[calcIRR]") && !s.includes("UF")) warnOriginal(...a); };
const log = (s: string) => { console.log(s); appendFileSync(LOG, s + "\n"); };
const valorMetrica = (t: unknown): number | null => (typeof t === "number" ? t : t && typeof t === "object" && (t as { tipo?: string }).tipo === "valor" ? Number((t as { valor: number }).valor) : null);
const r1 = (x: number | null) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);

/** Una corrida del motor reducida a lo que usan las tablas. t1/t3 = TIR con g 1 % y 3 % (gastos de la regla); t1m = con los del motor. */
export interface Corrida {
  v: string | null; f: number | null; grave: boolean; base: number | null; medio: Medio;
  t1: number | null; t3: number | null; t1m?: number | null; t1vMas?: number | null; t1vMenos?: number | null;
}
export interface FilaActivo {
  id: string; cond: "usado" | "nuevo"; comuna: string; proyecto: string; entrega: "inmediata" | "futura" | "sin dato"; origen: string;
  precioUF: number; m2: number; dorms: number; elegible: boolean; sup0: boolean;
  arr: number; arrFuente: string; arrN: number; arrGuardado: number | null; capCelda: number | null; radioUF: number | null; ingresoUF: number | null;
  c: Partial<Record<string, Corrida | null>>;
}

/** La TIR a 10 años con la venta dada (UF hoy × (1+g)^10 × ajuste), con los gastos de la regla del tope o con los del motor. */
export function tirConGastos(r: ResultadoMotor, cfg: Config, asOf: Date, g: number, ventaHoyUF: number, cond: "usado" | "nuevo", ajusteVenta = 1, gastos: "regla" | "motor" = "regla", proj = proyeccionConG(r.body as unknown as AnalisisInput, r, cfg, asOf, g)): number | null {
  const input = r.body as unknown as AnalisisInput;
  const venta = ventaHoyUF * Math.pow(1 + g, HORIZONTE) * cfg.uf * ajusteVenta;
  if (gastos === "motor") return valorMetrica(exitValorMercado(input, r, proj, venta).tir);
  const m = r.resultado.metrics;
  const gc = GASTOS_COMPRA[cond];
  const gastosCompra = (gc.tramitesPct + gc.comisionPct) / 100;
  // calcExitScenario resta 2 % (COMISION_VENTA) y suma 2 % de gastos de cierre + corretajeInicialCLP: se compensa en los dos lados.
  const ventaEquivalente = Math.round(venta * (1 - COMISION_VENTA_IVA - GASTOS_VENDER) / (1 - COMISION_VENTA_MOTOR));
  const p = proj.map((x, i) => (i === HORIZONTE - 1 ? { ...x, valorPropiedad: ventaEquivalente } : x));
  const metrics = { ...m, precioVsComuna: null, corretajeInicialCLP: Math.round(m.precioCLP * (gastosCompra - GASTOS_CIERRE_MOTOR)) };
  return valorMetrica(calcExitScenario(input, metrics as never, p, HORIZONTE).tir);
}

async function main() {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(LOG, "");
  const sb = createServiceClient();
  const cfg = await leerConfig(sb);
  const ahora = new Date();
  const caps = (JSON.parse(readFileSync(`${DIR}/18-salida-ingreso.json`, "utf8")) as { caps: Record<string, Cap> }).caps;
  const radio14 = new Map((JSON.parse(readFileSync(`${DIR}/14-anexo-salida.json`, "utf8")) as { filas: FilaAnexo[] }).filas.filter((f) => f.fuente === "radio" && f.usadoUFm2).map((f) => [f.id, f.usadoUFm2!]));
  const cacheMediana = new Map<string, unknown>(Object.entries(JSON.parse(readFileSync(`${DIR}/1-medianas-celda.json`, "utf8")) as Record<string, unknown>));
  const cacheRadio = new Map<string, number | null>();
  const { arriendo, arriendosActivos } = await prepararArriendos(sb, cfg.uf);
  let consultasMediana = 0, consultasRadio = 0;
  log(`shard ${SHARD}/${NSHARDS} · UF ${fmt(cfg.uf)} · tasa ${cfg.tasa} % (subsidio ${fmt(cfg.tasa - REBAJA_SUBSIDIO, 2)} %) · arriendos activos ${fmt(arriendosActivos)} · «hoy» ${ahora.toISOString()}`);

  async function procesar(f: FilaUniverso, origen: string): Promise<FilaActivo | "sin arriendo" | "marcado" | null> {
    const m2 = Number(f.sp.superficie_m2), dorms = Number(f.sp.dormitorios);
    if (!(m2 > 0) || !Number.isFinite(Number(f.sp.lat)) || !Number(f.sp.lat)) return null;
    const am = await arriendo({ comuna: f.sp.comuna ?? f.comuna, lat: Number(f.sp.lat), lng: Number(f.sp.lng), sup: m2, dorms: dorms > 0 ? dorms : null, condicion: f.condicion });
    if (!am) return "sin arriendo";
    if (am.sospechoso) return "marcado";
    const fila: FilaUniverso = { ...f, arriendo: { ...(f.arriendo ?? { fuente: "radio", n: 0, radio: null, radioMonto: null, radioFuente: null, segmento: null }), monto: am.monto } as FilaUniverso["arriendo"] };
    const cuerpo = conHoyCongelado(ahora, () => cuerpoDeFila(fila, cfg, 20, { asOf: ahora }));
    let opts: Parameters<typeof evaluarConMotor>[3] = { asOf: ahora };
    const sup0 = !!cuerpo && Number(cuerpo.superficie) === 0;
    if (sup0) {
      const sinGgcc = { asOf: ahora, ctxPatch: { ggccSugerido: null } };
      const clave = `${f.comuna}|${f.condicion}|${dorms}|${m2}`;
      if (!cacheMediana.has(clave)) {
        const bodyB = conHoyCongelado(ahora, () => conSuperficieDosDecimales(() => evaluarConMotor(fila, cfg, 20, sinGgcc)))!.body;
        consultasMediana++;
        cacheMediana.set(clave, await prefetchMedianaComunaVenta(sb as never, bodyB as never, cfg.uf).catch(() => null));
        await new Promise((res) => setTimeout(res, PAUSA_MS));
      }
      opts = { ...sinGgcc, medianaComuna: cacheMediana.get(clave) };
    }
    const e = f.condicion === "nuevo" ? parsearFechaEntrega(f.sp.fecha_entrega, ahora) : null;
    const entrega: FilaActivo["entrega"] = !e ? "sin dato" : e.inmediata ? "inmediata" : e.anio != null ? "futura" : "sin dato";
    const fechaEntrega = entrega === "futura" && e ? new Date(Date.UTC(e.anio!, e.mes! - 1, 28)) : null;
    const elegible = f.condicion === "nuevo" && f.precio_uf <= TECHO_UF_SUBSIDIO && (!fechaEntrega || fechaEntrega.getTime() <= LIMITE_SUBSIDIO.getTime());
    const capCelda = caps[`${f.comuna}|${dorms}`]?.cap ?? null;
    // El valor del radio (venta, comparables usados): igual que el anexo 6.
    let radioUFm2: number | null = null;
    if (f.condicion === "usado") { const v = f.venta; if (v?.fuente === "radio" && v.precioM2UF) radioUFm2 = v.precioM2UF; }
    else if (radio14.has(f.aviso_id)) radioUFm2 = radio14.get(f.aviso_id)!;
    else {
      const k = `${Number(f.sp.lat).toFixed(5)}|${Number(f.sp.lng).toFixed(5)}|${dorms}|${m2}`;
      if (!cacheRadio.has(k)) {
        const s = await getSugerencias(f.comuna, m2, dorms, f.precio_uf, Number(f.sp.lat), Number(f.sp.lng), 800, "venta", "usado").catch(() => null);
        cacheRadio.set(k, s && s.source === "radio" && typeof s.precioM2 === "number" ? s.precioM2 / cfg.uf : null);
        consultasRadio++;
        await new Promise((res) => setTimeout(res, PAUSA_MS));
      }
      radioUFm2 = cacheRadio.get(k) ?? null;
    }
    const radioUF = radioUFm2 != null ? radioUFm2 * m2 : null;

    /** Una corrida: el motor con este pie, tasa, arriendo y precio; el valor del medio con sus propios testigos. */
    const correr = (pie: number, o: { tasa?: number; factorArr?: number; precioUF?: number; sensVenta?: boolean; gastosMotor?: boolean } = {}): Corrida | null => {
      const precio = o.precioUF ?? f.precio_uf;
      const fx: FilaUniverso = { ...fila, precio_uf: precio, arriendo: { ...fila.arriendo!, monto: Math.round(am.monto * (o.factorArr ?? 1)) } };
      const r = conHoyCongelado(ahora, () => conSuperficieDosDecimales(() => evaluarConMotor(fx, cfg, pie, { ...opts, ...(o.tasa != null ? { tasaCredito: o.tasa } : {}) })));
      if (!r) return null;
      const m = r.resultado.metrics;
      const ingresoUF = capCelda != null ? (m.ingresoMensual * 12) / (capCelda / 100) / cfg.uf : null;
      const radioX = radioUF;
      const { base, medio } = valorBase(precio, ingresoUF, radioX);
      const g1 = 0.01, g3 = 0.03;
      const input = r.body as unknown as AnalisisInput;
      const p1 = conHoyCongelado(ahora, () => proyeccionConG(input, r, cfg, ahora, g1));
      const p3 = conHoyCongelado(ahora, () => proyeccionConG(input, r, cfg, ahora, g3));
      const tir = (g: number, p: typeof p1, aj = 1, gastos: "regla" | "motor" = "regla") => (base == null ? null : conHoyCongelado(ahora, () => tirConGastos(r, cfg, ahora, g, base, f.condicion, aj, gastos, p)));
      const gate = evalGate1Brazos(m, r.resultado.breakEvenTasa);
      return {
        v: r.veredicto, f: r.flujo, grave: !!(gate.cocSevero || gate.sobreprecioComunalConFlujo), base: base != null ? Math.round(base) : null, medio,
        t1: r1(tir(g1, p1)), t3: r1(tir(g3, p3)),
        ...(o.gastosMotor ? { t1m: r1(tir(g1, p1, 1, "motor")) } : {}),
        ...(o.sensVenta ? { t1vMas: r1(tir(g1, p1, 1.1)), t1vMenos: r1(tir(g1, p1, 0.9)) } : {}),
      };
    };
    const c: FilaActivo["c"] = {};
    for (const pie of PIES) c[`p${pie}`] = correr(pie, { sensVenta: pie === 20 || pie === 100, gastosMotor: pie === 20 });
    c.a110 = correr(20, { factorArr: 1.1 }); c.a90 = correr(20, { factorArr: 0.9 });
    c.u110 = correr(100, { factorArr: 1.1 }); c.u90 = correr(100, { factorArr: 0.9 });
    if (elegible) c.sub = correr(20, { tasa: cfg.tasa - REBAJA_SUBSIDIO });
    if (f.condicion === "nuevo" && entrega === "inmediata") {
      for (const [k, d] of [["iva6", 0.94], ["iva10", 0.9]] as const) {
        const precioUF = f.precio_uf * d;
        const eleg = precioUF <= TECHO_UF_SUBSIDIO;
        c[k] = correr(20, { precioUF });
        if (eleg) c[`${k}s`] = correr(20, { precioUF, tasa: cfg.tasa - REBAJA_SUBSIDIO });
        c[`${k}u`] = correr(100, { precioUF });
      }
    }
    return {
      id: f.aviso_id, cond: f.condicion, comuna: f.comuna, proyecto: String(idProyectoDeUrl(f.sp.url) ?? (f.sp.source_id ?? f.aviso_id).split("#")[0]), entrega, origen,
      precioUF: f.precio_uf, m2, dorms, elegible, sup0, arr: am.monto, arrFuente: am.fuente, arrN: am.n, arrGuardado: f.arriendo?.monto ?? null,
      capCelda, radioUF: radioUF != null ? Math.round(radioUF) : null, ingresoUF: null, c,
    };
  }

  const activas = await universoActivo(sb);
  const idsActivas = new Set(activas.map((f) => f.aviso_id));
  const completo = JSON.parse(readFileSync(`${DIR}/6-universo-completo.json`, "utf8")) as { filas: FilaCompleta[] };
  const candidatas = completo.filas.filter((f) => !idsActivas.has(f.id));
  const siguen = new Set<string>();
  for (let i = 0; i < candidatas.length; i += 300) {
    const ids = candidatas.slice(i, i + 300).map((f) => f.id);
    const { data, error } = await sb.from("scraped_properties").select("id").in("id", ids).eq("is_active", true).order("id").limit(300);
    if (error) throw new Error(`is_active: ${error.message}`);
    for (const r of data ?? []) siguen.add(String((r as { id: string }).id));
  }
  const reactivadas: FilaUniverso[] = candidatas.filter((f) => siguen.has(f.id)).map((f) => ({ ...(f.evaluacion as unknown as FilaUniverso), aviso_id: f.id, precio_uf: f.evaluacion.precio_uf, sp: f.sp }));
  const todas = [...activas.map((f) => ({ f, origen: "activa" })), ...reactivadas.map((f) => ({ f, origen: "reactivada" }))];
  const filas = todas.filter((_, i) => i % NSHARDS === SHARD).slice(0, TOPE);
  log(`universo: ${fmt(activas.length)} activos con evaluación (nuevos ${fmt(activas.filter((f) => f.condicion === "nuevo").length)}, usados ${fmt(activas.filter((f) => f.condicion === "usado").length)}) + ${fmt(reactivadas.length)} nuevos reactivados = ${fmt(todas.length)}; este shard ${fmt(filas.length)}`);

  const salida: FilaActivo[] = [];
  const motivos: Record<string, number> = { "sin arriendo": 0, marcado: 0, "radio degradado": 0, "sin m² o coordenadas": 0, "sin evaluar": 0 };
  const t0 = Date.now();
  let k = 0;
  for (const { f, origen } of filas) {
    k++;
    if (f.radio_degradado) { motivos["radio degradado"]++; continue; }
    const x = await procesar(f, origen);
    if (x === null) motivos["sin m² o coordenadas"]++;
    else if (typeof x === "string") motivos[x]++;
    else salida.push(x);
    if (k % 500 === 0) log(`${fmt(k)} / ${fmt(filas.length)} · ${((Date.now() - t0) / 60000).toFixed(1)} min · medianas en vivo ${consultasMediana} · radio en vivo ${consultasRadio}`);
  }
  log(`listo: ${fmt(salida.length)} limpios (nuevos ${fmt(salida.filter((x) => x.cond === "nuevo").length)}, usados ${fmt(salida.filter((x) => x.cond === "usado").length)}) · fuera: ${JSON.stringify(motivos)} · ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  writeFileSync(`${DIR}/30-activo-${SHARD}.json`, JSON.stringify({ cfg, ahora: ahora.toISOString(), shard: SHARD, nshards: NSHARDS, motivos, filas: salida, universo: { activas: activas.length, reactivadas: reactivadas.length, nuevosActivos: activas.filter((f) => f.condicion === "nuevo").length } }));
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("30-anexo7-activo.ts")) main().catch((e) => { console.error(e); process.exit(1); });
