// ─────────────────────────────────────────────────────────────────────────────
// LO QUE PONES AL MES CON LA TASA ELEGIDA (tanda 9 de la regla de Comprar, 16-dic-2026; docs/motor/regla-comprar-tanda-9.md).
// Con una tasa elegida en Filtros, las cifras que antes salían de la columna de la noche —la tarjeta y los grises al plazo del perfil, la
// comparación de Franco a ese plazo y sus 3— se calculan con la MISMA sonda del motor con que el mapa calcula su combinación
// (portal-servidor.ts › universoYCapaCalculados → sondaDeCandidato), así la persona ve una sola cifra en todas partes. Sin tasa elegida,
// nadie llama a este módulo: cada lector toma el camino de hoy, idéntico.
//   · Solo lectura: lee lo que la sonda necesita (explorar_filas_para_sonda) y la config (UF y tasa del motor); no guarda nada.
//   · El pie al plazo del perfil es el de las columnas de la noche de ese plazo (flujo_20_25, _20_20, _20_15): 20 %.
//   · El universo de Franco y de los grises (los Comprar de la noche, unos miles) se calcula una vez por tasa, plazo y pie, con uno de
//     los dos turnos del sitio (turnos-recalculo.ts, el mismo fusible del mapa), y se guarda 10 minutos en la instancia.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { filasParaSonda } from "@/lib/explorar/servidor";
import { candidatoDeFila, type FilaRpc } from "@/lib/guia/semanal-candidatos";
import { sondaDeCandidato } from "@/lib/avisos/estandar-deptos";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { almacenDeConfig, RecalculoEnEspera, TurnosRecalculo, type Turno } from "@/lib/explorar/turnos-recalculo";
import type { Candidato, PlazoMascara } from "@/lib/asesoria/aporte";
import { flujosAPlazo } from "@/lib/explorar/flujo-plazo-servidor";

/** El pie de lo que pones al mes al plazo del perfil: el de las columnas de la noche de ese plazo (flujo-plazo-servidor.ts). */
export const PIE_PLAZO_PERFIL = 20;
/** Cuánto vale lo calculado para el universo (Franco y los grises), en la instancia. */
export const VIDA_UNIVERSO_TASA_MS = 600_000;
/** Cada cuántos avisos el cálculo del universo le cede el hilo a los demás pedidos (como el mapa). */
const CEDER_CADA = 100;

export interface ComboTasa { pie: number; plazo: number; tasa: number }

/** Lo que se puede reemplazar en las pruebas (datos de muestra, sin base). */
export interface DepsTasa {
  filas?: (ids: string[], notar?: (ms: number, e: unknown) => void) => Promise<Map<string, FilaRpc>>;
  cfg?: () => Promise<{ uf: number; tasa: number }>;
  sonda?: typeof sondaDeCandidato;
  ahora?: Date;
  notar?: (ms: number, e: unknown) => void;
}

/** Lo que se pone al mes en cada uno de estos avisos con ese pie, ese plazo y esa tasa: la sonda del motor, la misma del mapa. Un aviso
 *  que la sonda no puede evaluar (sin arriendo o sin mediana) da null. Solo lectura. */
export async function flujosConTasa(admin: SupabaseClient, ids: string[], combo: ComboTasa, deps: DepsTasa = {}): Promise<Record<string, number | null>> {
  if (!ids.length) return {};
  const [filas, cfg] = await Promise.all([
    (deps.filas ?? ((x, n) => filasParaSonda(admin, x, n)))(ids, deps.notar),
    (deps.cfg ?? (() => leerConfigGuia(admin)))(),
  ]);
  const sonda = deps.sonda ?? sondaDeCandidato;
  const ahora = deps.ahora ?? new Date();
  const out: Record<string, number | null> = {};
  let hechos = 0;
  for (const id of ids) {
    if (++hechos % CEDER_CADA === 0) await new Promise<void>((ok) => setImmediate(ok));
    const f = filas.get(id);
    const s = f ? sonda(candidatoDeFila(f), { piePct: combo.pie, plazoAnios: combo.plazo, tasa: combo.tasa }, cfg, ahora) : null;
    out[id] = s?.flujo ?? null;
  }
  return out;
}

/** Lo que responde /api/explorar/flujo-plazo: sin tasa, LA MISMA llamada de antes (`flujosAPlazo(admin, ids, plazo)`, la columna de la
 *  noche); con tasa, la sonda con el plazo del perfil y esa tasa. */
export function flujosDelPedido(admin: SupabaseClient, ids: string[], plazo: number, tasa: number | null,
  deps: { aPlazo?: typeof flujosAPlazo; conTasa?: typeof flujosConTasa } = {}): Promise<Record<string, number | null>> {
  if (tasa == null) return (deps.aPlazo ?? flujosAPlazo)(admin, ids, plazo);
  return (deps.conTasa ?? flujosConTasa)(admin, ids, { pie: PIE_PLAZO_PERFIL, plazo, tasa });
}

/** El universo de Franco con la tasa elegida: cada candidato con lo que pone al mes a ese plazo calculado con la tasa. Los otros plazos
 *  quedan como vienen (Franco habla de uno solo: el de la persona). Un candidato sin cálculo queda sin cifra a ese plazo. */
export function universoConFlujos(universo: readonly Candidato[], plazo: PlazoMascara, flujos: ReadonlyMap<string, number | null>): Candidato[] {
  return universo.map((c) => ({ ...c, flujo: { ...c.flujo, [plazo]: flujos.has(c.id) ? flujos.get(c.id)! : null } }));
}

/** Los Comprar del universo que piden al mes más que el aporte, con lo calculado (el gris por aporte; regla-comprar/tarjeta.ts). */
export function grisesConFlujos(ids: readonly string[], flujos: ReadonlyMap<string, number | null>, aporte: number): string[] {
  return ids.filter((id) => { const f = flujos.get(id); return f != null && f < -aporte; });
}

// ── El universo, una vez por tasa, plazo y pie (en la instancia) ─────────────
const memo = new Map<string, { t: number; flujos: Map<string, number | null> }>();
const enCurso = new Map<string, Promise<Map<string, number | null>>>();
export const claveUniversoTasa = (regla: boolean, c: ComboTasa) => `${regla ? "regla" : "hoy"}|${c.pie}|${c.plazo}|t${c.tasa}`;

/** Lo que pone al mes cada aviso de estos ids con esa combinación, calculado una vez y guardado 10 minutos en la instancia. Pide uno
 *  de los dos turnos del sitio: sin turno, RecalculoEnEspera («ocupado» o «pausado»), como el mapa. */
export async function flujosDelUniverso(admin: SupabaseClient, regla: boolean, ids: readonly string[], c: ComboTasa, deps: DepsTasa & { turnos?: Pick<TurnosRecalculo, "pedir" | "soltar" | "notar">; reloj?: () => number } = {}): Promise<Map<string, number | null>> {
  const k = claveUniversoTasa(regla, c);
  const ahora = (deps.reloj ?? Date.now)();
  const m = memo.get(k);
  if (m && ahora - m.t < VIDA_UNIVERSO_TASA_MS) return m.flujos;
  const ya = enCurso.get(k);
  if (ya) return ya;
  const p = (async () => {
    const turnos = deps.turnos ?? new TurnosRecalculo(almacenDeConfig(admin));
    const t = await turnos.pedir("tasa-universo");
    if (t === "ocupado" || t === "pausado") throw new RecalculoEnEspera(t);
    try {
      const r = await flujosConTasa(admin, [...ids], c, { ...deps, notar: (ms, e) => turnos.notar(ms, e) });
      const flujos = new Map(Object.entries(r));
      memo.set(k, { t: (deps.reloj ?? Date.now)(), flujos });
      return flujos;
    } finally { await turnos.soltar(t as Turno); }
  })().finally(() => enCurso.delete(k));
  enCurso.set(k, p);
  return p;
}

/** Solo para las pruebas: vacía lo guardado en la instancia. */
export function olvidarUniversosTasa(): void { memo.clear(); enCurso.clear(); }
