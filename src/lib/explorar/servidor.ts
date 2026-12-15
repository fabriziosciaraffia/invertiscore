// ─────────────────────────────────────────────────────────────────────────────
// EXPLORAR del lado del servidor (23-oct-2026): los pines salen de la RPC `explorar_pines` —el mismo universo que
// deptos_conteo y el semanal, solo los Comprar con ese pie y ese plazo—, paginados con `range` (PostgREST corta en
// 1.000 sin avisar y una comuna puede pasar de mil); los ya analizados, de los informes de la cuenta hechos desde un
// aviso; el saldo, el ticket y la tasa y la UF para el aviso antes de gastar. NADA ACÁ ESCRIBE: explorar no gasta y no
// toca el perfil. Las reglas puras viven en explorar.ts.
// DESDE EL 28-OCT-2026 (Explorar como portal) la página y su API leen por portal-servidor.ts —la vista global en un pedido,
// lo calculado por comuna, la cuenta—; acá queda lo que comparten con el mapa del dashboard (pinesExplorar con los filtros
// del perfil) y el pop-up (candidatoExplorar). Se retiró la carga vieja de la página (cargarExplorar) y el corte sin saldo
// (explorarCerradoPara): sin saldo se explora todo.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { desdeVigente } from "@/lib/avisos/ventana-lectura-servidor";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { conTope } from "./turnos-recalculo";
import { tipologiaDe } from "@/lib/lo-que-sigue/perfil";
import { MEMORIA_SEMANAL_MS } from "@/lib/guia/semanal";
import { comunaDeAviso } from "@/lib/guia/semanal-candidatos";
import { condicionDe } from "@/lib/guia/linea-depto";
import { PAGINA_POSTGREST } from "@/lib/comuna-stats";
import { leerAvisoGuia } from "@/lib/guia/analizar-servidor";
import { leerConfigGuia, origenSintetico, type CandidatoGuia } from "@/lib/guia/guia-servidor";
import { candidatoDeFila, type FilaRpc } from "@/lib/guia/semanal-candidatos";
import { sondaDeCandidato, type SondaDeAviso } from "@/lib/avisos/estandar-deptos";
import { leerPerfilBusqueda } from "@/lib/perfil-busqueda-servidor";
import type { EventoServidor } from "@/lib/posthog-servidor";
import type { MotivoRobot } from "@/lib/vista-entrada";
import {
  claveCombo, comboVigente, dormsDe, esCombinacionDeLaNoche, FILTROS_POR_DEFECTO, filtrosDePerfil, pieDeLaNoche, plazoDeLaNoche, porPuntaje, soloComprar,
  type ComboGuardado, type FiltrosExplorar, type PinExplorar,
} from "./explorar";

const RUTA = "lib/explorar";
/** Lo que trae cada página de la RPC: el tope de PostgREST, pedido a propósito. */
export const PAGINA_PINES = 1000;
/** Un tope de cordura: ocho comunas con todo no llegan ni a la mitad. */
const TOPE_PINES = 20000;

const desdeVentana = (admin: SupabaseClient, ahora: Date) => desdeVigente(admin, ahora);

type FilaPin = {
  id: string; comuna: string; lat: number; lng: number; superficie_m2: number; dormitorios: number; banos: number | null;
  precio_uf: number; veredicto: string | null; score: number | null; flujo: number | null; arriendo: number | null;
  pub_estado: string | null; pub_at: string | null;
};

async function parametros(admin: SupabaseClient, f: FiltrosExplorar, ahora: Date) {
  return { comunas: f.comunas.map(comunaDeAviso), dorms: dormsDe(f.tipologias), uf_min: f.ufMin, uf_max: f.ufMax, desde: await desdeVentana(admin, ahora), pie: f.pie, plazo: f.plazo };
}

/** Cuánto costó una lectura: cuántos avisos se calcularon en el momento y los milisegundos. Lo llena pinesExplorar. */
export interface CuentaExplorar { calculados: number; ms: number }

/** Qué usa el cálculo al vuelo; se inyecta para probarlo sin motor ni base. */
export interface DepsCalculo {
  sonda?: (c: CandidatoGuia, combo: { piePct: number; plazoAnios: number }, cfg: { uf: number; tasa: number }, asOf: Date) => SondaDeAviso | null;
  cfg?: { uf: number; tasa: number };
}

/**
 * Todos los pines de una búsqueda, por puntaje: los Comprar con ese pie y ese plazo. Una combinación de la noche sale de
 * sus columnas (RPC explorar_pines); cualquier otra, de lo guardado en `combos` o del cálculo al vuelo (pinesCalculados).
 */
// LA REGLA DE COMPRAR (tanda 5, 16-dic-2026): `regla` va a `explorar_pines` (el nivel del activo en los usados). Solo en las combinaciones
// de la noche: las calculadas al vuelo (otro pie o plazo) siguen con el motor, como el mapa con la regla en esa vista.
export async function pinesExplorar(admin: SupabaseClient, f: FiltrosExplorar, ahora: Date = new Date(), cuenta?: CuentaExplorar, deps: DepsCalculo = {}, regla = false): Promise<PinExplorar[]> {
  const t0 = Date.now();
  const [pines, noUsados] = await Promise.all([
    esCombinacionDeLaNoche(f) ? pinesDeLaNoche(admin, f, ahora, regla) : pinesCalculados(admin, f, ahora, cuenta, deps),
    avisosNoUsados(admin, ahora),
  ]);
  if (cuenta) cuenta.ms = Date.now() - t0;
  return conCondicionDePines(pines, noUsados);
}

/**
 * NUEVO O USADO EN LOS PINES (28-oct-2026, la línea de la tarjeta y de la hoja, linea-depto.ts). Las RPC de los pines no
 * traen la condición, y pedirla por id serían decenas de pedidos con miles de pines. Pero los pines son siempre avisos de
 * venta activos de la ventana (`scraped_at >= desde`, las dos RPC), y casi todos dicen «usado»: se leen solo los de la
 * ventana que NO dicen «usado» —los nuevos y los que no dicen nada, unas pocas filas, 142 ms medido—, en paralelo con los
 * pines. Un pin que no está ahí dice «usado»; uno que está, «nuevo» o nada. Si la lectura falla (null), ningún pin lleva la
 * palabra: nunca se supone.
 */
export async function avisosNoUsados(admin: SupabaseClient, ahora: Date): Promise<Map<string, unknown> | null> {
  try {
    const out = new Map<string, unknown>();
    for (let desde = 0; ; desde += PAGINA_POSTGREST) {
      const { data, error } = await admin.from("scraped_properties").select("id, condicion")
        .eq("is_active", true).eq("type", "venta").gte("scraped_at", await desdeVentana(admin, ahora)).or("condicion.is.null,condicion.neq.usado")
        .order("id").range(desde, desde + PAGINA_POSTGREST - 1);
      if (error) { reportarFalloQuery(error, { ruta: RUTA, operacion: "no-usados" }); return null; }
      for (const r of (data ?? []) as Array<{ id: string; condicion: unknown }>) out.set(r.id, r.condicion);
      if ((data?.length ?? 0) < PAGINA_POSTGREST) return out;
    }
  } catch {
    return null;
  }
}

/** Cada pin con su condición, según los que no dicen «usado» (avisosNoUsados). */
export function conCondicionDePines(pines: PinExplorar[], noUsados: ReadonlyMap<string, unknown> | null): PinExplorar[] {
  if (!noUsados) return pines;
  return pines.map((p) => {
    const c = noUsados.has(p.avisoId) ? condicionDe(noUsados.get(p.avisoId)) : "usado";
    return c ? { ...p, condicion: c } : p;
  });
}

async function pinesDeLaNoche(admin: SupabaseClient, f: FiltrosExplorar, ahora: Date, regla = false): Promise<PinExplorar[]> {
  const params = { ...(await parametros(admin, f, ahora)), ...(regla ? { regla: true } : {}) };
  const filas: FilaPin[] = [];
  for (let desde = 0; desde < TOPE_PINES; desde += PAGINA_PINES) {
    const { data, error } = await admin.rpc("explorar_pines", params).range(desde, desde + PAGINA_PINES - 1);
    if (error) throw new Error(`explorar_pines: ${error.message}`);
    const pagina = (data ?? []) as FilaPin[];
    filas.push(...pagina);
    if (pagina.length < PAGINA_PINES) break;
  }
  const fresco = (f: FilaPin) => f.pub_estado === "publicado" && !!f.pub_at && ahora.getTime() - Date.parse(f.pub_at) < MEMORIA_SEMANAL_MS;
  const pines: PinExplorar[] = filas.map((f) => ({
    avisoId: f.id, comuna: f.comuna, lat: Number(f.lat), lng: Number(f.lng), m2: Math.round(Number(f.superficie_m2)),
    dormitorios: Number(f.dormitorios), tipologia: tipologiaDe(f.dormitorios, f.banos), precioUF: Math.round(Number(f.precio_uf)),
    veredicto: f.veredicto ?? "", score: f.score, flujo: f.flujo, arriendo: f.arriendo != null && f.arriendo > 0 ? f.arriendo : null,
    vistoAt: fresco(f) ? f.pub_at : null,
  }));
  return porPuntaje(soloComprar(pines));
}

/** Una fila liviana del universo: lo que el pin necesita y lo guardado para la combinación; sin los jsonb de la evaluación. */
export type FilaUniverso = {
  id: string; comuna: string; lat: number; lng: number; superficie_m2: number; dormitorios: number; banos: number | null; precio_uf: number;
  arriendo_monto: number | null; evaluado_at: string | null; combo: unknown; pub_estado: string | null; pub_at: string | null;
};
/** Pedidos a la vez contra la base para lo pesado (de a 500 avisos cada uno). De 12 a 3 el 02-nov-2026: con el navegador
 *  pidiendo comunas en paralelo eran unos 36 pedidos a la vez por persona, y la base se saturaba hasta cortar por timeout. */
const PEDIDOS_A_LA_VEZ = 3;
const LOTE = 500;
/** El guardado (02-nov-2026): de a un pedido. Un UPDATE de 500 filas tomaba hasta 5,9 s y bloqueaba esas filas.
 *  TANDAS CHICAS CON TOPE (04-nov-2026, después de la caída de la base): de a 100 avisos, cada tanda con 10 s como mucho; una que
 *  se corta se reintenta una vez, y si vuelve a cortarse el guardado para ahí (lo que falta se calcula la próxima vez) en vez de
 *  insistir y bloquear a los demás. Explorar lo espera dentro de su turno (turnos-recalculo.ts): ya no va en segundo plano. */
export const LOTE_GUARDADO = 100;
export const TANDA_GUARDADO_MS = 10_000;
const lotes = <T,>(xs: T[], n: number = LOTE): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, (i + 1) * n));

/** Cómo mide un recálculo sus pedidos a la base (el fusible, turnos-recalculo.ts). */
export type NotarRespuesta = (ms: number, error: unknown) => void;

/** Un pedido de supabase con tope: corta el pedido (abortSignal) y no espera más que `ms`. */
async function conCorte<T>(q: PromiseLike<T>, ms: number): Promise<T> {
  const conSenal = typeof (q as { abortSignal?: unknown }).abortSignal === "function" ? (q as unknown as { abortSignal(s: AbortSignal): PromiseLike<T> }).abortSignal(AbortSignal.timeout(ms)) : q;
  return conTope(conSenal, ms);
}

/** El universo de unos filtros (den lo que den), liviano, con lo guardado para esa combinación: UN solo pedido (la RPC
 *  devuelve un jsonb, no filas, así el tope de mil de PostgREST no corta; medido el 24-oct-2026: de a páginas, 2,5 s). */
export async function universoExplorar(admin: SupabaseClient, f: FiltrosExplorar, ahora: Date = new Date()): Promise<FilaUniverso[]> {
  const params = { ...(await parametros(admin, f, ahora)), pie: undefined, plazo: undefined, clave: claveCombo(f) };
  const { data, error } = await admin.rpc("explorar_universo_liviano", params);
  if (error) throw new Error(`explorar_universo_liviano: ${error.message}`);
  return Array.isArray(data) ? (data as FilaUniverso[]) : [];
}

/** Lo que la sonda necesita, solo para esos avisos, de a 500 y de a PEDIDOS_A_LA_VEZ pedidos. Con `notar`, cada pedido se mide
 *  (más de 2 s o un error abren el fusible). */
export async function filasParaSonda(admin: SupabaseClient, ids: string[], notar?: NotarRespuesta): Promise<Map<string, FilaRpc>> {
  const out = new Map<string, FilaRpc>();
  const todos = lotes(ids);
  for (let i = 0; i < todos.length; i += PEDIDOS_A_LA_VEZ) {
    const respuestas = await Promise.all(todos.slice(i, i + PEDIDOS_A_LA_VEZ).map((lote) => {
      const t0 = Date.now();
      return Promise.resolve(admin.rpc("explorar_filas_para_sonda", { ids: lote })).then(
        (r) => { notar?.(Date.now() - t0, r.error); return r; },
        (e) => { notar?.(Date.now() - t0, e); throw e; },
      );
    }));
    for (const { data, error } of respuestas) {
      if (error) throw new Error(`explorar_filas_para_sonda: ${error.message}`);
      for (const r of (data ?? []) as FilaRpc[]) out.set(r.id, r);
    }
  }
  return out;
}

/** Cómo se guarda: `notar` mide cada tanda (el fusible); `seguir` se mira antes de cada una (con el fusible abierto, para). */
export interface OpcionesGuardado { notar?: NotarRespuesta; seguir?: () => boolean; tandaMs?: number; pausaMs?: number }

/** Lo calculado, guardado en `combos` en tandas de 100 y de a una (sin pisar las otras combinaciones). Cada tanda tiene 10 s
 *  como mucho; si se corta, se reintenta una vez, y si vuelve a cortarse el guardado para (no insiste ni bloquea a los demás). */
export async function guardarCombos(admin: SupabaseClient, clave: string, nuevos: Array<{ avisoId: string; combo: ComboGuardado }>, op: OpcionesGuardado = {}): Promise<number> {
  let guardados = 0;
  const tope = op.tandaMs ?? TANDA_GUARDADO_MS;
  for (const lote of lotes(nuevos, LOTE_GUARDADO)) {
    if (op.seguir && !op.seguir()) break;
    let hecha = false;
    for (let intento = 0; intento < 2 && !hecha; intento++) {
      const t0 = Date.now();
      let error: unknown = null, data: unknown = null;
      try {
        const r = await conCorte(admin.rpc("explorar_guardar_combos", { filas: lote.map((n) => ({ aviso_id: n.avisoId, combo: { [clave]: n.combo } })) }), tope);
        error = r.error; data = r.data;
      } catch (e) {
        error = e;
      }
      op.notar?.(Date.now() - t0, error);
      if (error == null) { hecha = true; guardados += Number(data) || 0; }
      else if (intento === 0) await new Promise((ok) => setTimeout(ok, op.pausaMs ?? 500));
      else reportarFalloQuery(error as { message?: string }, { ruta: RUTA, operacion: "guardar-combos" });
    }
    if (!hecha) break;
  }
  return guardados;
}

/**
 * UNA COMBINACIÓN QUE LA NOCHE NO TIENE (24-oct-2026): se lee el universo de los filtros con lo guardado para esa clave;
 * lo vigente (menos de 24 horas y posterior a la evaluación de la fila) se usa tal cual; el resto se calcula con la misma
 * sonda del estándar (sondaDeCandidato) y se guarda. Solo salen los Comprar, por puntaje. La evaluación nocturna no cambia.
 */
export async function pinesCalculados(admin: SupabaseClient, f: FiltrosExplorar, ahora: Date = new Date(), cuenta?: CuentaExplorar, deps: DepsCalculo = {}): Promise<PinExplorar[]> {
  const clave = claveCombo(f);
  const combo = { piePct: f.pie, plazoAnios: f.plazo };
  const sonda = deps.sonda ?? sondaDeCandidato;
  const filas = await universoExplorar(admin, f, ahora);
  const porCalcular = filas.filter((r) => !comboVigente(r.combo, r.evaluado_at, ahora));
  // Los jsonb de la evaluación y la tasa/UF, solo si hay algo que calcular.
  const [cfg, pesadas] = porCalcular.length
    ? await Promise.all([deps.cfg ?? leerConfigGuia(admin), filasParaSonda(admin, porCalcular.map((r) => r.id))])
    : [null, new Map<string, FilaRpc>()];
  const nuevos: Array<{ avisoId: string; combo: ComboGuardado }> = [];
  const resultado = new Map<string, ComboGuardado>();
  for (const r of filas) {
    if (comboVigente(r.combo, r.evaluado_at, ahora)) { resultado.set(r.id, r.combo); continue; }
    const pesada = pesadas.get(r.id);
    const s = cfg && pesada ? sonda(candidatoDeFila(pesada), combo, cfg, ahora) : null;
    const c: ComboGuardado = { v: s?.veredicto ?? null, s: s?.score ?? null, f: s?.flujo ?? null, at: ahora.toISOString() };
    resultado.set(r.id, c);
    nuevos.push({ avisoId: r.id, combo: c });
  }
  if (nuevos.length) await guardarCombos(admin, clave, nuevos);
  if (cuenta) cuenta.calculados = nuevos.length;
  const fresco = (r: FilaUniverso) => r.pub_estado === "publicado" && !!r.pub_at && ahora.getTime() - Date.parse(r.pub_at) < MEMORIA_SEMANAL_MS;
  const pines: PinExplorar[] = filas.map((r) => {
    const c = resultado.get(r.id)!;
    return {
      avisoId: r.id, comuna: r.comuna, lat: Number(r.lat), lng: Number(r.lng), m2: Math.round(Number(r.superficie_m2)),
      dormitorios: Number(r.dormitorios), tipologia: tipologiaDe(r.dormitorios, r.banos), precioUF: Math.round(Number(r.precio_uf)),
      veredicto: c.v ?? "", score: c.s, flujo: c.f, arriendo: r.arriendo_monto != null && r.arriendo_monto > 0 ? r.arriendo_monto : null, vistoAt: fresco(r) ? r.pub_at : null,
    };
  });
  return porPuntaje(soloComprar(pines));
}

/** Cuántos convienen con una búsqueda (el botón del dashboard), con la combinación de la NOCHE más cercana: contar con
 *  otra obligaría a calcular toda la comuna al abrir el dashboard. 0 si falla. */
export async function conteoExplorar(admin: SupabaseClient, f: FiltrosExplorar, ahora: Date = new Date()): Promise<number> {
  const { data, error } = await admin.rpc("explorar_conteo", await parametros(admin, { ...f, pie: pieDeLaNoche(f.pie), plazo: plazoDeLaNoche(f.plazo) }, ahora));
  reportarFalloQuery(error, { ruta: RUTA, operacion: "conteo" });
  return error ? 0 : Number(data) || 0;
}

/** Los informes de renta larga de la cuenta hechos desde un aviso: aviso → informe (el más reciente). Los pines azules. */
export async function informesDeExplorar(admin: SupabaseClient, userId: string): Promise<Record<string, string>> {
  const { data, error } = await admin.from("analisis").select("id, aviso:input_data->origenAviso->>avisoId")
    .eq("user_id", userId).eq("tipo_analisis", "long-term").not("input_data->origenAviso->>avisoId", "is", null)
    .order("created_at", { ascending: true }).limit(1000);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "informes", userId });
  const out: Record<string, string> = {};
  for (const r of (data ?? []) as Array<{ id: string; aviso: string | null }>) if (r.aviso) out[r.aviso] = r.id;
  return out;
}

/** PASADA DE CLAUDE (09-dic-2026, punto 7): aviso → informe de RENTA CORTA, de los que ya analizó desde el mapa o el semanal
 *  (`semanal_str_analisis`, solo los que tienen informe). El mapa en renta corta usa éstos, no los de renta larga. */
export async function informesStrDeExplorar(admin: SupabaseClient, userId: string): Promise<Record<string, string>> {
  const { data, error } = await admin.from("semanal_str_analisis").select("aviso_id, analysis_id")
    .eq("user_id", userId).not("analysis_id", "is", null).order("reclamado_at", { ascending: true }).limit(1000);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "informes-str", userId });
  const out: Record<string, string> = {};
  for (const r of (data ?? []) as Array<{ aviso_id: string | null; analysis_id: string | null }>) if (r.aviso_id && r.analysis_id) out[r.aviso_id] = r.analysis_id;
  return out;
}

/** Con qué filtros abre el mapa: el perfil de la cuenta, o la búsqueda por defecto si el perfil no alcanza. */
export async function filtrosDeLaCuenta(admin: SupabaseClient, userId: string): Promise<{ filtros: FiltrosExplorar; desdePerfil: boolean }> {
  const pp = await leerPerfilBusqueda(admin, userId);
  const f = filtrosDePerfil(pp.perfilLtr ?? pp.perfil);
  return f ? { filtros: f, desdePerfil: true } : { filtros: FILTROS_POR_DEFECTO, desdePerfil: false };
}

/** Un aviso del mapa con su evaluación guardada, para recalcularlo con otro pie y otro plazo. null si no está. */
export function candidatoExplorar(admin: SupabaseClient, avisoId: string): Promise<CandidatoGuia | null> {
  return leerAvisoGuia(admin, avisoId, origenSintetico("", { piePct: null, plazoAnios: null, comunas: [], dormitorios: [] }, { tasa: 0 }));
}

// ── LA MEDICIÓN ──────────────────────────────────────────────────────────────
/** «explorar_vista»: una vista del mapa, con los filtros y cuántos pines. */
// `robot` (26-oct-2026): el escáner se marca en el evento, como en las otras páginas de entrada (vista-entrada.ts › robotDeVisita).
export function eventoExplorarVista(p: { userId: string; filtros: FiltrosExplorar; n: number | null; analizados: number; fuente: "pagina" | "cambio"; cuenta?: CuentaExplorar; robot?: MotivoRobot | null }): EventoServidor {
  return {
    event: "explorar_vista",
    distinctId: p.userId,
    properties: {
      comunas: p.filtros.comunas, tipologias: p.filtros.tipologias, uf_min: p.filtros.ufMin, uf_max: p.filtros.ufMax, pie: p.filtros.pie, plazo: p.filtros.plazo,
      n: p.n, analizados: p.analizados, fuente: p.fuente, de_la_noche: esCombinacionDeLaNoche(p.filtros),
      robot: !!p.robot, ...(p.robot ? { robot_motivo: p.robot } : {}),
      ...(p.cuenta ? { calculados: p.cuenta.calculados, ms: p.cuenta.ms } : {}),
    },
  };
}

/** «explorar_analiza»: un análisis pedido desde el mapa, con el depto. */
export function eventoExplorarAnaliza(p: { userId: string; analysisId: string; avisoId: string; comuna: string; precioUF: number; m2: number; piePct: number; plazoAnios: number }): EventoServidor {
  return {
    event: "explorar_analiza",
    distinctId: p.userId,
    uuid: undefined,
    properties: { analysis_id: p.analysisId, aviso_id: p.avisoId, comuna: p.comuna, precio_uf: p.precioUF, m2: p.m2, pie_pct: p.piePct, plazo_anios: p.plazoAnios },
  };
}
