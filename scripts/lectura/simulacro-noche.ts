// ─────────────────────────────────────────────────────────────────────────────
// SIMULACRO DE UNA NOCHE DEL LECTOR POR PÁGINAS ABIERTAS (FASE 0, 13-dic-2026). NO ESCRIBE EN LA BASE: solo la lee (select) y
// deja en disco el archivo de lo que escribiría.
//
//   node --env-file=.env.local --import tsx scripts/lectura/simulacro-noche.ts --noche 1 [--pausa 8000] [--previa a.jsonl b.jsonl …]
//   node --env-file=.env.local --import tsx scripts/lectura/simulacro-noche.ts --solo-plan <paginas.jsonl …>   (sin leer la fuente)
//
// Lee robots.txt al comenzar, solo las rutas del calendario (todas del sitemap), una a la vez con 8 segundos de pausa, sin sesión
// ni proxy, y se detiene ante el primer control. `--previa` son las páginas de una pasada anterior (la corrida en seco del 12 y
// 13-dic) para contar las faltas que daría esta pasada. Las credenciales se leen del entorno al ejecutar y no se muestran.
// ─────────────────────────────────────────────────────────────────────────────
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { Control, leerPagina, leerRobots, permitida, type PaginaListado } from "../../src/lib/avisos/lector-abierto/pagina";
import { bajasDeLaPasada, numeroDe, planDeLaNoche, reactivacionesDeLaNoche, rutasDe, type CambioPrecio, type EstadoAviso, type FilaBase } from "../../src/lib/avisos/lector-abierto/plan";
import calendario from "../../src/lib/avisos/lector-abierto/calendario.json";

const args = process.argv.slice(2);
const val = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const lista = (k: string) => { const i = args.indexOf(k); if (i < 0) return []; const out: string[] = []; for (const a of args.slice(i + 1)) { if (a.startsWith("--")) break; out.push(a); } return out; };
const NOCHE = Number(val("--noche") ?? 1);
const PAUSA = Number(val("--pausa") ?? 8000);
const SOLO_PLAN = lista("--solo-plan");
const PREVIA = lista("--previa");
const ahora = new Date();
const dia = ahora.toISOString().slice(0, 10);
const DIR = join(__dirname, "..", "..", "qa-lectura", "simulacro", SOLO_PLAN.length ? `${dia}-solo-plan` : `${dia}-noche-${NOCHE}`);
mkdirSync(DIR, { recursive: true });

const leerJsonl = (f: string): PaginaListado[] =>
  readFileSync(f, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)).filter((p) => Array.isArray(p.items))
    .map((p) => ({ ruta: p.ruta, status: p.status, total: p.total, items: p.items, bytesRed: p.bytesRed ?? 0, bytes: p.bytes ?? 0, ms: p.ms ?? 0 }));

const cliente = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

/** La UF por día (uf_diaria, solo lectura). Un día sin fila toma la última UF conocida antes de él. */
async function leerUf(): Promise<(dia: string) => number | null> {
  const { data, error } = await cliente().from("uf_diaria").select("fecha, valor").gte("fecha", "2026-09-01").order("fecha", { ascending: true }).limit(400);
  if (error) throw new Error(`uf_diaria: ${error.message}`);
  const filas = ((data ?? []) as Array<{ fecha: string; valor: number | string }>).map((r) => [String(r.fecha).slice(0, 10), Number(r.valor)] as const);
  return (dia) => { let v: number | null = null; for (const [f, u] of filas) { if (f <= dia) v = u; else break; } return v; };
}

async function leerBase(): Promise<{ base: Map<string, FilaBase[]>; activos: number }> {
  const sb = cliente();
  const base = new Map<string, FilaBase[]>();
  let activos = 0;
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await sb.from("scraped_properties")
      .select("id, source_id, type, condicion, comuna, precio, moneda, superficie_m2, dormitorios, banos, lat, lng, is_active, scraped_at")
      .in("type", ["venta", "arriendo"]).order("id").range(desde, desde + 999);
    if (error) throw new Error(`scraped_properties: ${error.message}`);
    for (const f of (data ?? []) as FilaBase[]) {
      const n = numeroDe(f.source_id);
      if (f.is_active && f.condicion === "usado") activos++;
      if (!n) continue;
      const k = `${f.type}:${n}`;
      const v = base.get(k);
      if (v) v.push(f); else base.set(k, [f]);
    }
    if (!data || data.length < 1000) break;
  }
  return { base, activos };
}

async function leerNoche(): Promise<{ paginas: PaginaListado[]; control: string | null; distintas200: Array<{ ruta: string; status: number }>; robotsNo: string[] }> {
  const noche = (calendario as Array<{ noche: number; rutas: string[] }>).find((n) => n.noche === NOCHE);
  if (!noche) throw new Error(`no hay noche ${NOCHE} en el calendario`);
  const prohibidas = await leerRobots();
  console.log(`robots: ${prohibidas.length} prohibidas · noche ${NOCHE}: ${noche.rutas.length} rutas · pausa ${PAUSA} ms`);
  const paginas: PaginaListado[] = [];
  const distintas200: Array<{ ruta: string; status: number }> = [];
  const robotsNo: string[] = [];
  const log = join(DIR, "paginas.jsonl");
  for (const [i, ruta] of noche.rutas.entries()) {
    if (!permitida(ruta, prohibidas)) { robotsNo.push(ruta); continue; }
    try {
      const p = await leerPagina(ruta);
      paginas.push(p);
      appendFileSync(log, JSON.stringify(p) + "\n");
      if (p.status !== 200) distintas200.push({ ruta, status: p.status });
      if ((i + 1) % 10 === 0) console.log(`${i + 1}/${noche.rutas.length} ${ruta} ${p.status} total ${p.total} items ${p.items.length}`);
    } catch (e) {
      if (e instanceof Control) { console.log(`CONTROL — corrida detenida: ${e.message}`); return { paginas, control: e.message, distintas200, robotsNo }; }
      distintas200.push({ ruta, status: -1 });
      console.log(`error ${ruta}: ${e instanceof Error ? e.message : e}`);
    }
    if (i < noche.rutas.length - 1) await new Promise((r) => setTimeout(r, PAUSA));
  }
  return { paginas, control: null, distintas200, robotsNo };
}

(async () => {
  const t0 = Date.now();
  const lectura = SOLO_PLAN.length ? { paginas: SOLO_PLAN.flatMap(leerJsonl), control: null, distintas200: [], robotsNo: [] } : await leerNoche();
  const durMin = (Date.now() - t0) / 60_000;
  const [{ base, activos }, ufDelDia] = await Promise.all([leerBase(), leerUf()]);
  const plan = planDeLaNoche(lectura.paginas, base, ahora, { ufDelDia });
  const react = reactivacionesDeLaNoche(plan.reactivables, activos, true);

  // Bajas: la pasada anterior (la corrida en seco) como estado de partida; las de esta pasada serían su PRIMERA falta.
  let bajas: Record<string, unknown> = { previa: "sin pasada previa" };
  if (PREVIA.length) {
    const antes = new Map<string, EstadoAviso>();
    for (const r of Array.from(rutasDe(PREVIA.flatMap(leerJsonl)).values())) for (const n of Array.from(r.numeros)) antes.set(`${r.ruta.split("/")[1]}:${n}`, { ruta: r.ruta, faltas: 0 });
    const hoy = rutasDe(lectura.paginas);
    const primera = bajasDeLaPasada(antes, hoy, { primeraPasada: true, activos });
    const segunda = bajasDeLaPasada(new Map(Array.from(antes).map(([k, v]) => [k, { ...v, faltas: 1 }])), hoy, { primeraPasada: false, activos });
    bajas = {
      rutasLeidas: hoy.size, rutasAptas: primera.rutasAptas, faltasDeEstaPasada: primera.faltas.length,
      siFueraLaSegundaFalta: segunda.freno ? 0 : segunda.bajas.length, candidatasSegunda: segunda.faltas.length,
      frenoSaltaria: segunda.freno, topeDelFreno: Math.floor(0.03 * activos), activos,
    };
  }

  const sinCorr = (x: CambioPrecio) => x.cambioPct != null && !x.correccion;
  const todosCambios = [...plan.precio, ...plan.revisar];
  const mas10 = todosCambios.filter((x) => sinCorr(x) && Math.abs(x.cambioPct!) > 10).sort((a, b) => Math.abs(b.cambioPct!) - Math.abs(a.cambioPct!));
  // El historial: ~96 bytes por fila (72 de datos con la ruta como smallint, medido con pg_column_size el 13-dic, más 24 de
  // cabecera) y ~52 de su clave primaria: ~150 bytes.
  const BYTES_FILA_HISTORIAL = 150;
  const resumen = {
    fecha: ahora.toISOString(), noche: SOLO_PLAN.length ? null : NOCHE,
    lectura: {
      paginas: lectura.paginas.length, control: lectura.control, distintasDe200: lectura.distintas200, robotsNo: lectura.robotsNo,
      megasRed: +(lectura.paginas.reduce((s, p) => s + p.bytesRed, 0) / 1e6).toFixed(1),
      megasDescomprimidos: +(lectura.paginas.reduce((s, p) => s + p.bytes, 0) / 1e6).toFixed(1),
      minutos: +durMin.toFixed(1),
    },
    escritura: {
      avisosVistosConNumero: plan.vistos,
      fecha: plan.fecha.length, fechaVenta: plan.fecha.filter((f) => f.op === "venta").length, fechaArriendo: plan.fecha.filter((f) => f.op === "arriendo").length,
      inactivosVistos: plan.inactivosVistos,
      precioSeEscribe: plan.precio.length,
      precioCorrecciones: plan.precio.filter((x) => x.correccion).length,
      precioCambiaHasta1: plan.precio.filter((x) => sinCorr(x) && Math.abs(x.cambioPct!) <= 1).length,
      precioCambia1a10: plan.precio.filter((x) => sinCorr(x) && Math.abs(x.cambioPct!) > 1 && Math.abs(x.cambioPct!) <= 10).length,
      precioCambia10a30: plan.precio.filter((x) => sinCorr(x) && Math.abs(x.cambioPct!) > 10).length,
      precioSinPorcentaje: plan.precio.filter((x) => x.cambioPct == null && !x.correccion).length,
      precioSoloSeMovioLaUf: plan.soloUf,
      precioARevisarMasDe30: plan.revisar.length,
      precioCambiaMasDe10Total: mas10.length,
      precioRaro: plan.precioRaro,
      nuevos: plan.nuevos.length, nuevosVenta: plan.nuevos.filter((n) => n.type === "venta").length, nuevosArriendo: plan.nuevos.filter((n) => n.type === "arriendo").length,
      fuera: plan.fuera, difieren: plan.difieren, numerosRepetidosEnBase: plan.numerosRepetidosEnBase,
      historialFilas: plan.historial.length, historialMegas: +((plan.historial.length * BYTES_FILA_HISTORIAL) / 1e6).toFixed(2),
      reactivables: { filas: new Set(plan.reactivables).size, frenoAlReves: react.freno, encendido: false },
    },
    bajas,
  };
  writeFileSync(join(DIR, "escritura.json"), JSON.stringify({ fecha: plan.fecha, precio: plan.precio, revisar: plan.revisar, nuevos: plan.nuevos }, null, 1));
  const fmt = (n: number | null) => (n == null ? "" : String(n));
  writeFileSync(join(DIR, "cambios-mas-de-10.tsv"), ["numero\tcomuna\tguardado_pesos\tguardado_uf\tlistado_pesos\tlistado_uf\tdiferencia_pct\tse_escribe",
    ...mas10.map((x) => [x.numero, x.comuna ?? "", fmt(x.antes), fmt(x.ufAntes), x.despues, fmt(x.ufDespues), x.cambioPct, Math.abs(x.cambioPct!) > 30 ? "no: revisar" : "sí"].join("\t"))].join("\n"));
  writeFileSync(join(DIR, "resumen.json"), JSON.stringify(resumen, null, 2));
  const usd = plan.precio.filter((p) => p.correccion).sort((a, b) => a.numero - b.numero);
  writeFileSync(join(DIR, "precios-dolares.tsv"), ["id\tnumero\tguardado\tescribiria", ...usd.map((p) => `${p.id}\t${p.numero}\t${p.antes}\t${p.despues}`)].join("\n"));
  console.log(JSON.stringify(resumen, null, 2));
  console.log(`archivos en ${DIR}`);
})().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
