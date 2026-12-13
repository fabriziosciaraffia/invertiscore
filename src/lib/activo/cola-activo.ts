// ─────────────────────────────────────────────────────────────────────────────
// LA COLA DEL CRON activo-avisos (03-dic-2026; arreglo de capacidad aprobado por Fabrizio, la regla no cambia). La primera noche
// (03-dic) el cron cortó por presupuesto con 3.476 avisos en cola y cerró «ok». Desde acá:
//  · la cola es la de los avisos de venta ACTIVOS cuyo cálculo no es de esta versión o es anterior a su última evaluación;
//  · primero los que la noche reevaluó (ya tenían cálculo), después los que nunca lo tuvieron;
//  · la corrida que termina con cola es «parcial» (o «fallo» si no avanzó), con cuántos quedaron;
//  · la fila del día cuenta cuántos avisos tenían nivel viejo al escribirla y separa usados y nuevos.
// Funciones puras: el cron (src/app/api/cron/activo-avisos/route.ts) las usa y el tier ACTIVO-AVISOS las prueba con datos armados.
// ─────────────────────────────────────────────────────────────────────────────
import type { NivelActivo } from "./regla-activo";

export interface FilaCola { aviso_id: string; evaluado_at: string; activo_at: string | null; activo_version: string | null;
  /** La tasa con que se calculó el nivel (13-dic-2026). Null en lo calculado antes de guardarla. */
  activo_tasa?: number | string | null }
export interface FilaDia extends FilaCola { condicion: string; veredicto_20: string | null; nivel_activo: NivelActivo | null }

/** En cola: sin cálculo, con el de otra versión, con uno anterior a la última evaluación de la noche o (13-dic-2026) calculado con
 *  otra tasa que la de hoy: el umbral de la regla es la tasa + 0,5, así que un nivel con la tasa vieja ya no es el de hoy. Sin la tasa
 *  guardada (lo calculado antes del 13-dic) también entra: la primera noche recalcula todo y llena las columnas nuevas. */
export function enCola(f: FilaCola, version: string, tasa?: number): boolean {
  if (f.activo_version !== version || !f.activo_at || Date.parse(f.evaluado_at) > Date.parse(f.activo_at)) return true;
  if (tasa == null) return false;
  const guardada = f.activo_tasa == null || f.activo_tasa === "" ? NaN : Number(f.activo_tasa);
  return !(Math.abs(guardada - Math.round(tasa * 100) / 100) < 0.005);
}

/** La cola en orden: primero los que ya tenían cálculo (la noche los reevaluó), después los que nunca lo tuvieron. */
export function ordenarCola<T extends FilaCola>(filas: T[], version: string, tasa?: number): T[] {
  const cola = filas.filter((f) => enCola(f, version, tasa));
  return [...cola.filter((f) => f.activo_at), ...cola.filter((f) => !f.activo_at)];
}

const DEL_MAPA = (v: string | null) => (v === "COMPRAR" ? "Comprar" : v === "AJUSTA SUPUESTOS" ? "Ajustar" : v === "BUSCAR OTRA" ? "No conviene" : "sin veredicto");

export interface FilaComparacion {
  fecha: string; version: string; avisos: number; cambian: number; por_nivel: Record<string, number>; transiciones: Record<string, number>;
  transiciones_usados: Record<string, number>; transiciones_nuevos: Record<string, number>;
  /** Avisos con nivel calculado ANTES de su última evaluación (o de otra versión) al escribir la fila: si no es 0, el día no cuenta para la estabilidad. */
  nivel_viejo: number;
  /** Avisos que seguían en cola al escribir la fila (con nivel viejo o sin nivel todavía). */
  cola: number;
}

/** La fila del día contra el veredicto del mapa (pie 20 %), sobre los avisos de venta activos. */
export function filaDelDia(filas: FilaDia[], version: string, ahora: Date, tasa?: number): FilaComparacion {
  const out: FilaComparacion = { fecha: ahora.toISOString().slice(0, 10), version, avisos: 0, cambian: 0, por_nivel: {}, transiciones: {},
    transiciones_usados: {}, transiciones_nuevos: {}, nivel_viejo: 0, cola: 0 };
  const sumar = (m: Record<string, number>, k: string) => { m[k] = (m[k] ?? 0) + 1; };
  for (const f of filas) {
    const pendiente = enCola(f, version, tasa);
    if (pendiente) out.cola++;
    if (!f.nivel_activo) continue;
    if (pendiente) out.nivel_viejo++;
    out.avisos++;
    const t = `${DEL_MAPA(f.veredicto_20)} → ${f.nivel_activo}`;
    sumar(out.transiciones, t);
    sumar(f.condicion === "nuevo" ? out.transiciones_nuevos : out.transiciones_usados, t);
    sumar(out.por_nivel, `${f.condicion}|${f.nivel_activo}`);
    if (DEL_MAPA(f.veredicto_20) !== f.nivel_activo) out.cambian++;
  }
  return out;
}

/** El cierre de una corrida: con cola, «parcial» (o «fallo» si no avanzó nada), y cuántos quedaron en `error`. */
export function cierreDeCorrida(exitosos: number, fallidos: number, cola: number): { conteo: { procesados: number; exitosos: number; fallidos: number }; error?: string } {
  const conteo = { procesados: exitosos + fallidos, exitosos, fallidos };
  if (cola <= 0) return { conteo };
  return { conteo: { procesados: conteo.procesados + 1, exitosos, fallidos: fallidos + 1 }, error: `quedaron ${cola} avisos en cola` };
}
