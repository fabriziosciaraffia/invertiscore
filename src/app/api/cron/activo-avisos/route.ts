import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { captureApiWarning } from "@/lib/observabilidad";
import { cerrarCron } from "@/lib/cron-resultado";
import { latirCron } from "@/lib/cron-heartbeat";
import { arriendoDeFila, calcularActivo, filaActivo, filaSinNivel, tirPlataPropia, VERSION_ACTIVO } from "@/lib/activo/regla-activo";
import { capsMemo, filaCapCelda, usadosPorComuna } from "@/lib/activo/caps-celda";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "@/lib/activo/fila-activo";
import { cierreDeCorrida, esUltimaDelDia, filaDelDia, ordenarCola, type FilaComparacion, type FilaCorrida, type FilaDia } from "@/lib/activo/cola-activo";
import { resultadoCron } from "@/lib/cron-resultado";
import { guardarConvienenMapa } from "@/lib/explorar/convienen-guardado";

// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DEL ACTIVO EN PARALELO (02-dic-2026; aprobada por Fabrizio). Cada día desde las 10:10 UTC, después de update-market (la tasa
// y la UF del día; hasta el 13-dic-2026 corría a las 05:10, después de evaluar-avisos): a cada aviso de venta activo con evaluación y sin el cálculo de esta versión (o reevaluado
// después de él), el g de empate, el nivel (Comprar / Ajustar / No conviene) con el freno gradual de su comuna y, para los Ajustar,
// la rebaja a Comprar solo si es de 15 % o menos (lib/activo/regla-activo.ts).
// CÁLCULO SIN MOSTRAR: nada cambia en el mapa ni en el informe. Escribe SOLO las columnas propias de avisos_evaluados
// (COLUMNAS_ACTIVO, por update) y una fila por día en activo_comparacion_diaria: cuántos avisos tienen un nivel distinto al veredicto
// del mapa (pie 20 %), para ver si es estable noche a noche. Nunca escribe en scraped_properties ni en scraped_properties_precios.
// Si las columnas o las tablas todavía no existen (el SQL lo aplica Claude), cierra sin trabajo y sin escribir nada.
// `?dry=1` calcula un puñado y no escribe.
// LA COLA (03-dic-2026, arreglo de capacidad; la regla no cambia): la primera noche cortó por presupuesto con 3.476 avisos en cola y
// cerró «ok». Ahora corre 12 avisos en paralelo y ocho veces al día (cada 15 minutos de 10:10 a 11:55 UTC; vercel.json), cada una
// con su presupuesto; la que encuentra la cola vacía no hace nada. Primero los que la noche reevaluó, después los que nunca tuvieron
// cálculo; el aviso que no se puede calcular (sin arriendo guardado, sin superficie) se marca revisado sin nivel y sale de la cola.
// La corrida que termina con cola es «parcial» con cuántos quedaron (lib/activo/cola-activo.ts › cierreDeCorrida), y la fila del día
// guarda cuántos avisos tenían nivel viejo al escribirla y las transiciones de usados y de nuevos por separado.
// LO QUE FALTABA GUARDAR (13-dic-2026, regla de Comprar, tanda 1; docs/motor/regla-comprar-diseno.md §C):
//  · siete columnas más por aviso: la TIR del depto con g 3 y 5 %, la de la plata propia con pie 20 % a 30 años (g 1, 3 y 5 %) y la
//    tasa y la UF con que se calculó el nivel (regla-activo.ts › filaActivo);
//  · el cap de cada celda que usó la corrida, en activo_caps_celda, para que el informe use el mismo cap que la noche;
//  · el nivel de cada aviso de la noche en activo_nivel_noche (guardar_nivel_noche, 30 días), en la corrida que deja la cola en cero;
//  · a la cola entran también los avisos calculados con otra tasa que la de hoy (cola-activo.ts › enCola);
//  · corre DESPUÉS de update-market (10:00 UTC), con la tasa y la UF del día, OCHO veces (cada 15 minutos de 10:10 a 11:55): medido el
//    13-dic-2026, una corrida de Vercel calcula ~1.900 avisos en sus 10 minutos, y cuando cambia la tasa (la primera noche, por la
//    columna nueva, y cada vez que el Banco Central publica otra) entran los ~21.000; con cuatro corridas eran tres noches y media.
// LA CAPACIDAD, EL CIERRE Y EL REGISTRO (14-dic-2026, decisión de Fabrizio tras la primera mañana: 8 corridas calcularon 15.725 de
// 21.169 y quedaron 5.444):
//  · DOCE corridas, cada 15 minutos de 10:10 a 12:55 UTC (~1.950 avisos cada una, ~23.400 por mañana): un recálculo completo por
//    tasa nueva cabe en un día y el nivel de la noche se guarda ese mismo día. La hora de las 12 no choca con update-market (10:00),
//    con evaluar-avisos (04:20 y 08:20) ni con el lector (01:00 a 02:50);
//  · la corrida que encuentra la cola vacía y el nivel de la noche ya guardado hoy termina de inmediato, sin leer los usados;
//  · una corrida que para por su límite de 10 minutos con cola NO es una falla (cierra «ok» con una nota). Falla es un error de la
//    corrida, una corrida que no avanzó, o que la ÚLTIMA del día (12:55) termine con cola: esa avisa en el acto (cola-activo.ts ›
//    cierreDeCorrida);
//  · una fila por corrida en activo_corridas (inicio, fin, avisos, fallidos reales, cola que dejó), porque el resultado del día se
//    sobrescribe en cada corrida. Sin la tabla (el SQL lo aplica Claude), la corrida sigue igual y no la escribe.
// DIECISÉIS CORRIDAS (15-dic-2026, decisión de Fabrizio, con el margen): cada 15 minutos de 10:10 a 13:55 UTC. Con el margen cada aviso
// tarda ~30 % más (docs/motor/regla-comprar-margen.md): ~1.500 por corrida, ~24.000 por mañana. La última del día es la de las 13:55.
// EL MARGEN EN EL ARRIENDO (15-dic-2026, decisión de Fabrizio; regla-activo.ts y docs/motor/regla-comprar-margen.md): el nivel, el g de
// empate y la rebaja se deciden con el arriendo × 0,9 y la fila suma nivel_sin_margen, g_empate_sin_margen y margen_arriendo_pct. La
// versión sube, así que la cola toma todos los avisos. Sin esas columnas (el SQL lo aplica Claude) la sonda falla y la corrida cierra
// sin trabajo: nunca escribe una fila a medias. La fila del día compara solo los avisos de esta versión y cuenta aparte los de otra.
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
    sb.from("avisos_evaluados").select("aviso_id, evaluado_at, activo_at, activo_version, activo_tasa, condicion, veredicto_20, nivel_activo, scraped_properties!inner(id)")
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
  const sonda = await sb.from("avisos_evaluados").select("aviso_id, g_empate, nivel_activo, activo_version, activo_tasa, tir_pie20_g1, nivel_sin_margen").limit(1);
  const freno = await sb.from("sii_freno_comuna").select("comuna, freno_pct");
  const comp = await sb.from("activo_comparacion_diaria").select("fecha").limit(1);
  if (sonda.error || freno.error || comp.error) {
    return cerrarCron(sb, "activo-avisos", { procesados: 0, exitosos: 0, fallidos: 0 }, { sinEsquema: true, dry }, { registrar: !dry });
  }
  const frenoPorComuna = new Map((freno.data ?? []).map((r: { comuna: string; freno_pct: number | string }) => [normalizar(r.comuna), Number(r.freno_pct)]));

  const inicio = new Date(t0);
  const ultima = esUltimaDelDia(inicio);
  const falloAlLeer = async (e: unknown) => {
    captureApiWarning(e, { ruta: RUTA, operacion: "leer" });
    const error = `leer: ${String(e).slice(0, 200)}`;
    if (!dry) await registrarCorrida(sb, { inicio: inicio.toISOString(), fin: new Date().toISOString(), avisos: 0, fallidos: 0, sin_calculo: 0,
      pendientes: 0, cola: null, ultima, resultado: "fallo", motivo: error, termino: "error" });
    return cerrarCron(sb, "activo-avisos", { procesados: 0, exitosos: 0, fallidos: 1 }, { error }, { registrar: !dry });
  };

  let cfg: { uf: number; tasa: number };
  let pendientes: string[];
  try {
    cfg = await leerConfig(sb);
    pendientes = ordenarCola(await leerDia(sb), VERSION_ACTIVO, cfg.tasa).map((f) => f.aviso_id);
  } catch (e) {
    return falloAlLeer(e);
  }

  // La cola vacía con el nivel de la noche ya guardado hoy (14-dic-2026): no queda nada que hacer, se termina de inmediato. Sin el
  // nivel guardado (la cola amaneció vacía, o la corrida que la vació no alcanzó a guardarlo) sigue hasta guardarlo.
  if (!dry && pendientes.length === 0) {
    const ya = await sb.from("activo_nivel_noche").select("aviso_id", { count: "exact", head: true }).eq("fecha", inicio.toISOString().slice(0, 10));
    if (!ya.error && ya.count && ya.count > 0) {
      await registrarCorrida(sb, { inicio: inicio.toISOString(), fin: new Date().toISOString(), avisos: 0, fallidos: 0, sin_calculo: 0,
        pendientes: 0, cola: 0, ultima, resultado: "ok", motivo: null, termino: "nada-que-hacer" });
      return cerrarCron(sb, "activo-avisos", { procesados: 0, exitosos: 0, fallidos: 0 },
        { pendientes: 0, cola: 0, colaVacia: true, tasa: cfg.tasa, uf: cfg.uf, ms: Date.now() - t0 });
    }
  }

  let capDe: ReturnType<typeof capsMemo>;
  try {
    capDe = capsMemo(await usadosPorComuna(sb), cfg.uf);
  } catch (e) {
    return falloAlLeer(e);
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
        const x = !arriendo || !(aviso.m2 > 0) ? null : {
          candidato, aviso, arriendoMensual: arriendo, capCelda: capDe(f.comuna, aviso.dormitorios), radioUF: await radioDeFila(f, aviso, cfg.uf), cfg,
          frenoPct: frenoPorComuna.get(normalizar(f.comuna)) ?? 0, asOf: ahora,
        };
        const r = x ? calcularActivo(x) : null;
        // Sin cálculo posible: se marca revisado, sin nivel, y sale de la cola (si no, la cola nunca llega a cero).
        if (!r) sinCalculo++;
        const plata = r ? tirPlataPropia(x!, r.valorMedioUF) : null;
        const fila = r ? filaActivo(r, plata!, cfg, ahora) : filaSinNivel(cfg, ahora);
        if (dry) { muestra.push({ aviso_id: f.aviso_id, ...fila }); exitosos++; continue; }
        const { error } = await sb.from("avisos_evaluados").update(fila).eq("aviso_id", f.aviso_id);
        if (error) { fallidos++; captureApiWarning(error, { ruta: RUTA, operacion: "update" }); } else exitosos++;
      } catch (e) {
        fallidos++;
        captureApiWarning(e, { ruta: RUTA, operacion: "calcular" });
      }
    }
  }));

  // Las celdas del cap que usó esta corrida (13-dic-2026): el informe las lee para recalcular con el mismo cap que la noche.
  const celdas = capDe.celdas().map((c) => filaCapCelda(c, VERSION_ACTIVO, ahora));
  let capsGuardadas = 0;
  if (!dry && celdas.length) {
    const { error } = await sb.from("activo_caps_celda").upsert(celdas, { onConflict: "comuna,dormitorios" });
    if (error) captureApiWarning(error, { ruta: RUTA, operacion: "caps-celda" }); else capsGuardadas = celdas.length;
  }

  // La fila del día contra el veredicto del mapa (pie 20 %), leída DESPUÉS de escribir: la cola que quedó y cuántos avisos tienen
  // todavía un nivel viejo salen de la misma lectura. La escribe cada corrida; la última de la noche es la que queda.
  let comparacion: FilaComparacion | null = null;
  // Si la lectura final falla, la cola se estima con lo que esta corrida no alcanzó a escribir.
  let cola = Math.max(0, pendientes.length - exitosos);
  if (!dry) {
    try {
      comparacion = filaDelDia(await leerDia(sb), VERSION_ACTIVO, new Date(), cfg.tasa);
      cola = comparacion.cola;
      await escribirFilaDelDia(sb, comparacion);
    } catch (e) {
      captureApiWarning(e, { ruta: RUTA, operacion: "comparacion" });
    }
  }

  // El nivel de la noche (13-dic-2026, 30 días): lo guarda la corrida que deja la cola en cero. Si una corrida anterior ya lo guardó
  // hoy y esta no calculó nada, no se repite (la función es idempotente por fecha y aviso, pero son ~21.000 filas).
  let nivelNoche: number | null = null;
  if (!dry && comparacion && cola === 0) {
    const fecha = ahora.toISOString().slice(0, 10);
    const ya = await sb.from("activo_nivel_noche").select("aviso_id", { count: "exact", head: true }).eq("fecha", fecha);
    if (exitosos > 0 || ya.error || !(ya.count && ya.count > 0)) {
      const { data, error } = await sb.rpc("guardar_nivel_noche", { p_fecha: fecha });
      if (error) captureApiWarning(error, { ruta: RUTA, operacion: "nivel-noche" }); else nivelNoche = Number(data);
    }
  }
  // Y el número de «convienen» con la regla (13-dic-2026, tanda 2; explorar/convienen-guardado.ts): con el nivel de hoy completo, se
  // cuenta sobre el mismo universo que el número de siempre y se guarda en su propia fila, aunque el interruptor esté apagado. Si
  // falla queda el anterior y la corrida no cambia de resultado.
  const convienenRegla = !dry && comparacion && cola === 0 ? await guardarConvienenMapa(sb, ahora, true).catch(() => null) : null;

  // Con cola, la corrida que paró por su límite cierra ok con una nota; la última del día (o la que no avanzó) es falla y dice cuántos
  // quedaron, y la última además declara la acción que avisa en el acto.
  const cierre = cierreDeCorrida(exitosos, fallidos, dry ? 0 : cola, ultima);
  if (!dry) await registrarCorrida(sb, { inicio: inicio.toISOString(), fin: new Date().toISOString(), avisos: exitosos, fallidos, sin_calculo: sinCalculo,
    pendientes: pendientes.length, cola, ultima, resultado: resultadoCron(cierre.conteo), motivo: cierre.error ?? cierre.nota ?? null,
    termino: cola === 0 ? (pendientes.length ? "cola-vacia" : "nada-que-hacer") : Date.now() - t0 >= PRESUPUESTO_MS ? "presupuesto" : "error" });
  return cerrarCron(sb, "activo-avisos", cierre.conteo,
    { dry, pendientes: pendientes.length, cola, sinCalculo, nivelViejo: comparacion?.nivel_viejo ?? null, ...(cierre.error ? { error: cierre.error } : {}),
      ...(cierre.nota ? { nota: cierre.nota } : {}), ...(cierre.accion ? { accion: cierre.accion } : {}),
      cambianContraElMapa: comparacion?.cambian ?? null, capsGuardadas, nivelNoche, convienenRegla, tasa: cfg.tasa, uf: cfg.uf, ms: Date.now() - t0,
      ...(dry ? { muestra, celdas: celdas.slice(0, 10), celdasTotal: celdas.length } : {}) }, { registrar: !dry });
}

/** Una fila por corrida en activo_corridas (14-dic-2026). Sin la tabla (PGRST205 / 42P01: el SQL lo aplica Claude) no se avisa
 *  nada; cualquier otro error va a Sentry. Nunca corta la corrida. */
async function registrarCorrida(sb: SupabaseClient, fila: FilaCorrida): Promise<void> {
  const { error } = await sb.from("activo_corridas").insert(fila);
  if (error && error.code !== "PGRST205" && error.code !== "42P01") captureApiWarning(error, { ruta: RUTA, operacion: "registro" });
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
