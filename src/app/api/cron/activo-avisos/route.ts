import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { captureApiWarning } from "@/lib/observabilidad";
import { cerrarCron } from "@/lib/cron-resultado";
import { latirCron } from "@/lib/cron-heartbeat";
import { arriendoDeFila, calcularActivo, filaActivo, VERSION_ACTIVO, type NivelActivo } from "@/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "@/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta, type FilaLista } from "@/lib/activo/fila-activo";

// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DEL ACTIVO EN PARALELO (02-dic-2026; aprobada por Fabrizio). Cada día a las 05:10 UTC, después de evaluar-avisos (04:20)
// y antes de la obra nueva (06:30): a cada aviso de venta activo con evaluación y sin el cálculo de esta versión (o reevaluado
// después de él), el g de empate, el nivel (Comprar / Ajustar / No conviene) con el freno gradual de su comuna y, para los Ajustar,
// la rebaja a Comprar solo si es de 15 % o menos (lib/activo/regla-activo.ts).
// CÁLCULO SIN MOSTRAR: nada cambia en el mapa ni en el informe. Escribe SOLO las columnas propias de avisos_evaluados
// (COLUMNAS_ACTIVO, por update) y una fila por día en activo_comparacion_diaria: cuántos avisos tienen un nivel distinto al veredicto
// del mapa (pie 20 %), para ver si es estable noche a noche. Nunca escribe en scraped_properties ni en scraped_properties_precios.
// Si las columnas o las tablas todavía no existen (el SQL lo aplica Claude), cierra sin trabajo y sin escribir nada.
// `?dry=1` calcula un puñado y no escribe.
// ─────────────────────────────────────────────────────────────────────────────

export const maxDuration = 800;
const RUTA = "GET /api/cron/activo-avisos";
const PRESUPUESTO_MS = 600_000;
const CONCURRENCIA = 4;
const TOPE_DRY = 5;
const PAGINA = 1000;

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

async function paginar<T>(consulta: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let off = 0; ; off += PAGINA) {
    const { data, error } = await consulta(off, off + PAGINA - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < PAGINA) break;
  }
  return out;
}

async function leerConfig(sb: SupabaseClient): Promise<{ uf: number; tasa: number }> {
  const { data } = await sb.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]);
  const m = new Map((data ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const uf = m.get("uf_value"), tasa = m.get("tasa_hipotecaria");
  if (!(uf && uf > 0) || !(tasa && tasa > 0)) throw new Error("config sin uf_value o tasa_hipotecaria");
  return { uf, tasa };
}

export async function GET(request: Request) {
  const t0 = Date.now();
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const dry = new URL(request.url).searchParams.get("dry") === "1";
  const sb = admin();
  if (!dry) await latirCron(sb, "activo-avisos");

  // Sin las columnas o las tablas (el SQL lo aplica Claude), no hay nada que hacer: se cierra sin trabajo y sin escribir.
  const sonda = await sb.from("avisos_evaluados").select("aviso_id, g_empate, nivel_activo, activo_version").limit(1);
  const freno = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const comp = await sb.from("activo_comparacion_diaria").select("fecha").limit(1);
  if (sonda.error || freno.error || comp.error) {
    return cerrarCron(sb, "activo-avisos", { procesados: 0, exitosos: 0, fallidos: 0 }, { sinEsquema: true, dry }, { registrar: !dry });
  }
  const frenoPorComuna = new Map((freno.data ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));

  let cfg: { uf: number; tasa: number };
  let pendientes: string[];
  let capDe: (comuna: string, dorms: number) => number | null;
  try {
    cfg = await leerConfig(sb);
    const lista = await paginar<FilaLista>((a, b) =>
      sb.from("avisos_evaluados").select("aviso_id, evaluado_at, activo_at, activo_version").order("aviso_id", { ascending: true }).range(a, b));
    pendientes = lista
      .filter((f) => f.activo_version !== VERSION_ACTIVO || !f.activo_at || Date.parse(f.evaluado_at) > Date.parse(f.activo_at))
      .map((f) => f.aviso_id);
    capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  } catch (e) {
    captureApiWarning(e, { ruta: RUTA, operacion: "leer" });
    return cerrarCron(sb, "activo-avisos", { procesados: 0, exitosos: 0, fallidos: 1 }, { error: `leer: ${String(e).slice(0, 200)}` }, { registrar: !dry });
  }

  const cola = dry ? pendientes.slice(0, TOPE_DRY) : pendientes;
  let i = 0, exitosos = 0, fallidos = 0, sinCalculo = 0;
  const muestra: unknown[] = [];
  const ahora = new Date();
  // Las filas completas se leen de a 100 (avisos de venta activos: los demás no se calculan).
  const lotes: string[][] = [];
  for (let k = 0; k < cola.length; k += 100) lotes.push(cola.slice(k, k + 100));
  let lote = 0;
  const cargadas: FilaCompleta[] = [];
  async function siguiente(): Promise<FilaCompleta | null> {
    while (i >= cargadas.length && lote < lotes.length) {
      const { data, error } = await sb.from("avisos_evaluados").select(COLS_FILA_ACTIVO).in("aviso_id", lotes[lote++])
        .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).order("aviso_id", { ascending: true }).limit(100);
      if (error) throw new Error(`filas: ${error.message}`);
      cargadas.push(...((data ?? []) as unknown as FilaCompleta[]));
    }
    return i < cargadas.length ? cargadas[i++] : null;
  }

  await Promise.all(Array.from({ length: CONCURRENCIA }, async () => {
    while (Date.now() - t0 < PRESUPUESTO_MS) {
      let f: FilaCompleta | null;
      try { f = await siguiente(); } catch (e) { fallidos++; captureApiWarning(e, { ruta: RUTA, operacion: "leer-lote" }); break; }
      if (!f) break;
      try {
        const arriendo = arriendoDeFila(f.arriendo);
        const { aviso, candidato } = avisoYCandidato(f);
        if (!arriendo || !(aviso.m2 > 0)) { sinCalculo++; continue; }
        const radioUF = await radioDeFila(f, aviso, cfg.uf);
        const r = calcularActivo({
          candidato, aviso, arriendoMensual: arriendo, capCelda: capDe(f.comuna, aviso.dormitorios), radioUF, cfg,
          frenoPct: frenoPorComuna.get(normalizar(f.comuna)) ?? 0, asOf: ahora,
        });
        if (!r) { sinCalculo++; continue; }
        const fila = filaActivo(r, ahora);
        if (dry) { muestra.push({ aviso_id: f.aviso_id, ...fila }); exitosos++; continue; }
        const { error } = await sb.from("avisos_evaluados").update(fila).eq("aviso_id", f.aviso_id);
        if (error) { fallidos++; captureApiWarning(error, { ruta: RUTA, operacion: "update" }); } else exitosos++;
      } catch (e) {
        fallidos++;
        captureApiWarning(e, { ruta: RUTA, operacion: "calcular" });
      }
    }
  }));

  // La comparación del día contra el veredicto del mapa (pie 20 %): cuántos avisos activos con cálculo cambian de nivel.
  let comparacion: Record<string, unknown> | null = null;
  if (!dry) {
    try {
      const filas = await paginar<{ veredicto_20: string | null; nivel_activo: NivelActivo | null; condicion: string }>((a, b) =>
        sb.from("avisos_evaluados").select("veredicto_20, nivel_activo, condicion, scraped_properties!inner(id)")
          .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true).not("nivel_activo", "is", null)
          .order("aviso_id", { ascending: true }).range(a, b) as unknown as PromiseLike<{ data: { veredicto_20: string | null; nivel_activo: NivelActivo | null; condicion: string }[] | null; error: { message: string } | null }>);
      const mapa = (v: string | null) => (v === "COMPRAR" ? "Comprar" : v === "AJUSTA SUPUESTOS" ? "Ajustar" : v === "BUSCAR OTRA" ? "No conviene" : "sin veredicto");
      const transiciones: Record<string, number> = {};
      const porNivel: Record<string, number> = {};
      let cambian = 0;
      for (const x of filas) {
        const k = `${mapa(x.veredicto_20)} → ${x.nivel_activo}`;
        transiciones[k] = (transiciones[k] ?? 0) + 1;
        const n = `${x.condicion}|${x.nivel_activo}`;
        porNivel[n] = (porNivel[n] ?? 0) + 1;
        if (mapa(x.veredicto_20) !== x.nivel_activo) cambian++;
      }
      comparacion = { fecha: ahora.toISOString().slice(0, 10), version: VERSION_ACTIVO, avisos: filas.length, cambian, por_nivel: porNivel, transiciones };
      const { error } = await sb.from("activo_comparacion_diaria").upsert(comparacion, { onConflict: "fecha" });
      if (error) captureApiWarning(error, { ruta: RUTA, operacion: "comparacion" });
    } catch (e) {
      captureApiWarning(e, { ruta: RUTA, operacion: "comparacion" });
    }
  }

  return cerrarCron(sb, "activo-avisos", { procesados: exitosos + fallidos, exitosos, fallidos },
    { dry, pendientes: pendientes.length, restantes: Math.max(0, cola.length - (exitosos + fallidos + sinCalculo)), sinCalculo,
      cambianContraElMapa: comparacion?.cambian ?? null, ms: Date.now() - t0, ...(dry ? { muestra } : {}) }, { registrar: !dry });
}
