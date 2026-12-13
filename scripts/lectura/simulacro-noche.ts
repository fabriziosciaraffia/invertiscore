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
import { bajasDeLaPasada, numeroDe, planDeLaNoche, rutasDe, type EstadoAviso, type FilaBase } from "../../src/lib/avisos/lector-abierto/plan";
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

async function leerBase(): Promise<{ base: Map<string, FilaBase[]>; activos: number }> {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const base = new Map<string, FilaBase[]>();
  let activos = 0;
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await sb.from("scraped_properties")
      .select("id, source_id, type, condicion, precio, moneda, superficie_m2, dormitorios, banos, lat, lng, is_active")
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
  const { base, activos } = await leerBase();
  const plan = planDeLaNoche(lectura.paginas, base, ahora);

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

  const cambios10 = plan.precio.filter((p) => p.cambioPct != null && Math.abs(p.cambioPct) > 10 && !p.dolares).length;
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
      precio: plan.precio.length, precioCambiaMasDe10: cambios10,
      precioCambiaHasta1: plan.precio.filter((p) => p.cambioPct != null && Math.abs(p.cambioPct) <= 1 && !p.dolares).length,
      precioCambia1a10: plan.precio.filter((p) => p.cambioPct != null && Math.abs(p.cambioPct) > 1 && Math.abs(p.cambioPct) <= 10 && !p.dolares).length,
      precioMonedaDistinta: plan.precio.filter((p) => p.cambioPct == null && !p.dolares).length,
      filasConFechaReactivables: plan.fecha.filter((f) => f.reactivar).length, precioDolares: plan.precio.filter((p) => p.dolares).length,
      precioRaro: plan.precioRaro, nuevos: plan.nuevos.length, fuera: plan.fuera, difieren: plan.difieren, numerosRepetidosEnBase: plan.numerosRepetidosEnBase,
    },
    bajas,
  };
  writeFileSync(join(DIR, "escritura.json"), JSON.stringify({ fecha: plan.fecha, precio: plan.precio, nuevos: plan.nuevos }, null, 1));
  writeFileSync(join(DIR, "resumen.json"), JSON.stringify(resumen, null, 2));
  const usd = plan.precio.filter((p) => p.dolares).sort((a, b) => a.numero - b.numero);
  writeFileSync(join(DIR, "precios-dolares.tsv"), ["id\tnumero\tguardado\tescribiria", ...usd.map((p) => `${p.id}\t${p.numero}\t${p.antes}\t${p.despues}`)].join("\n"));
  console.log(JSON.stringify(resumen, null, 2));
  console.log(`archivos en ${DIR}`);
})().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
