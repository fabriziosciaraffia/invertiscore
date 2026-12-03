import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { captureApiWarning } from "@/lib/observabilidad";
import { cerrarCron } from "@/lib/cron-resultado";
import { latirCron } from "@/lib/cron-heartbeat";
import { arriendoDeFila, calcularActivo, filaActivo, filaSinNivel, VERSION_ACTIVO } from "@/lib/activo/regla-activo";
import { capsMemo, usadosPorComuna } from "@/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "@/lib/activo/fila-activo";
import { cierreDeCorrida, filaDelDia, ordenarCola, type FilaComparacion, type FilaDia } from "@/lib/activo/cola-activo";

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
// LA COLA (03-dic-2026, arreglo de capacidad; la regla no cambia): la primera noche cortó por presupuesto con 3.476 avisos en cola y
// cerró «ok». Ahora corre 12 avisos en paralelo y cuatro veces por noche (05:10, 05:25, 05:40 y 05:55 UTC; vercel.json), cada una
// con su presupuesto; la que encuentra la cola vacía no hace nada. Primero los que la noche reevaluó, después los que nunca tuvieron
// cálculo; el aviso que no se puede calcular (sin arriendo guardado, sin superficie) se marca revisado sin nivel y sale de la cola.
// La corrida que termina con cola es «parcial» con cuántos quedaron (lib/activo/cola-activo.ts › cierreDeCorrida), y la fila del día
// guarda cuántos avisos tenían nivel viejo al escribirla y las transiciones de usados y de nuevos por separado.
// ─────────────────────────────────────────────────────────────────────────────

export const maxDuration = 800;
const RUTA = "GET /api/cron/activo-avisos";
const PRESUPUESTO_MS = 600_000;
const CONCURRENCIA = 12;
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

/** Los avisos de venta ACTIVOS con evaluación: la cola sale de acá y la fila del día también. */
async function leerDia(sb: SupabaseClient): Promise<FilaDia[]> {
  return paginar<FilaDia>((a, b) =>
    sb.from("avisos_evaluados").select("aviso_id, evaluado_at, activo_at, activo_version, condicion, veredicto_20, nivel_activo, scraped_properties!inner(id)")
      .eq("scraped_properties.type", "venta").eq("scraped_properties.is_active", true)
      .order("aviso_id", { ascending: true }).range(a, b) as unknown as PromiseLike<{ data: FilaDia[] | null; error: { message: string } | null }>);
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
    pendientes = ordenarCola(await leerDia(sb), VERSION_ACTIVO).map((f) => f.aviso_id);
    capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  } catch (e) {
    captureApiWarning(e, { ruta: RUTA, operacion: "leer" });
    return cerrarCron(sb, "activo-avisos", { procesados: 0, exitosos: 0, fallidos: 1 }, { error: `leer: ${String(e).slice(0, 200)}` }, { registrar: !dry });
  }

  const aTrabajar = dry ? pendientes.slice(0, TOPE_DRY) : pendientes;
  let i = 0, exitosos = 0, fallidos = 0, sinCalculo = 0;
  const muestra: unknown[] = [];
  const ahora = new Date();
  // Las filas completas se leen de a 100 (avisos de venta activos: los demás no se calculan).
  const lotes: string[][] = [];
  for (let k = 0; k < aTrabajar.length; k += 100) lotes.push(aTrabajar.slice(k, k + 100));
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
        const r = !arriendo || !(aviso.m2 > 0) ? null : calcularActivo({
          candidato, aviso, arriendoMensual: arriendo, capCelda: capDe(f.comuna, aviso.dormitorios), radioUF: await radioDeFila(f, aviso, cfg.uf), cfg,
          frenoPct: frenoPorComuna.get(normalizar(f.comuna)) ?? 0, asOf: ahora,
        });
        // Sin cálculo posible: se marca revisado, sin nivel, y sale de la cola (si no, la cola nunca llega a cero).
        if (!r) sinCalculo++;
        const fila = r ? filaActivo(r, ahora) : filaSinNivel(ahora);
        if (dry) { muestra.push({ aviso_id: f.aviso_id, ...fila }); exitosos++; continue; }
        const { error } = await sb.from("avisos_evaluados").update(fila).eq("aviso_id", f.aviso_id);
        if (error) { fallidos++; captureApiWarning(error, { ruta: RUTA, operacion: "update" }); } else exitosos++;
      } catch (e) {
        fallidos++;
        captureApiWarning(e, { ruta: RUTA, operacion: "calcular" });
      }
    }
  }));

  // La fila del día contra el veredicto del mapa (pie 20 %), leída DESPUÉS de escribir: la cola que quedó y cuántos avisos tienen
  // todavía un nivel viejo salen de la misma lectura. La escribe cada corrida; la última de la noche es la que queda.
  let comparacion: FilaComparacion | null = null;
  // Si la lectura final falla, la cola se estima con lo que esta corrida no alcanzó a escribir.
  let cola = Math.max(0, pendientes.length - exitosos);
  if (!dry) {
    try {
      comparacion = filaDelDia(await leerDia(sb), VERSION_ACTIVO, new Date());
      cola = comparacion.cola;
      await escribirFilaDelDia(sb, comparacion);
    } catch (e) {
      captureApiWarning(e, { ruta: RUTA, operacion: "comparacion" });
    }
  }

  // Con cola, la corrida es parcial (o fallo si no avanzó) y dice cuántos quedaron: la vigía la ve en rojo, no en verde.
  const cierre = cierreDeCorrida(exitosos, fallidos, dry ? 0 : cola);
  return cerrarCron(sb, "activo-avisos", cierre.conteo,
    { dry, pendientes: pendientes.length, cola, sinCalculo, nivelViejo: comparacion?.nivel_viejo ?? null, ...(cierre.error ? { error: cierre.error } : {}),
      cambianContraElMapa: comparacion?.cambian ?? null, ms: Date.now() - t0, ...(dry ? { muestra } : {}) }, { registrar: !dry });
}

/** La fila del día. Sin las columnas nuevas (nivel_viejo, cola, transiciones por usados y nuevos: SQL del 03-dic-2026 que aplica
 *  Claude), la escribe sin ellas para no perder el día. */
async function escribirFilaDelDia(sb: SupabaseClient, comparacion: FilaComparacion): Promise<void> {
  const { error } = await sb.from("activo_comparacion_diaria").upsert(comparacion, { onConflict: "fecha" });
  if (!error) return;
  const base = { fecha: comparacion.fecha, version: comparacion.version, avisos: comparacion.avisos, cambian: comparacion.cambian,
    por_nivel: comparacion.por_nivel, transiciones: comparacion.transiciones };
  const { error: e2 } = await sb.from("activo_comparacion_diaria").upsert(base, { onConflict: "fecha" });
  if (e2) captureApiWarning(e2, { ruta: RUTA, operacion: "comparacion" });
}
