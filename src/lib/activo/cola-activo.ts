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
  /** Avisos con nivel de OTRA versión (15-dic-2026, el margen): no entran a avisos, por_nivel, transiciones ni cambian; se cuentan acá.
   *  Así el día del cambio de versión no se lee como inestabilidad. */
  otra_version: number;
}

/** La fila del día contra el veredicto del mapa (pie 20 %), sobre los avisos de venta activos. */
export function filaDelDia(filas: FilaDia[], version: string, ahora: Date, tasa?: number): FilaComparacion {
  const out: FilaComparacion = { fecha: ahora.toISOString().slice(0, 10), version, avisos: 0, cambian: 0, por_nivel: {}, transiciones: {},
    transiciones_usados: {}, transiciones_nuevos: {}, nivel_viejo: 0, cola: 0, otra_version: 0 };
  const sumar = (m: Record<string, number>, k: string) => { m[k] = (m[k] ?? 0) + 1; };
  for (const f of filas) {
    const pendiente = enCola(f, version, tasa);
    if (pendiente) out.cola++;
    if (!f.nivel_activo) continue;
    if (pendiente) out.nivel_viejo++;
    if (f.activo_version !== version) { out.otra_version++; continue; }
    out.avisos++;
    const t = `${DEL_MAPA(f.veredicto_20)} → ${f.nivel_activo}`;
    sumar(out.transiciones, t);
    sumar(f.condicion === "nuevo" ? out.transiciones_nuevos : out.transiciones_usados, t);
    sumar(out.por_nivel, `${f.condicion}|${f.nivel_activo}`);
    if (DEL_MAPA(f.veredicto_20) !== f.nivel_activo) out.cambian++;
  }
  return out;
}

/** La última corrida del día en UTC (14-dic-2026, decisión de Fabrizio): la de las 12:55; desde el 15-dic-2026 (el margen en el arriendo,
 *  decisión de Fabrizio), la de las 13:55: con el margen cada aviso tarda ~30 % más y 12 corridas no alcanzan a recalcular los ~21.000
 *  cuando cambia la versión o la tasa. El tier ACTIVO-AVISOS la ata al último minuto y la última hora de vercel.json. */
export const ULTIMA_CORRIDA_UTC = { h: 13, min: 55 } as const;

/** Si la corrida que partió en `inicio` es la última del día: la de las 13:55 UTC (Vercel la larga con segundos de atraso, nunca
 *  antes) o cualquiera que se corra a mano más tarde. */
export function esUltimaDelDia(inicio: Date): boolean {
  return inicio.getUTCHours() * 60 + inicio.getUTCMinutes() >= ULTIMA_CORRIDA_UTC.h * 60 + ULTIMA_CORRIDA_UTC.min;
}

/** Lo que pide a una persona la última corrida que deja cola: el nivel de la noche no se guardó (cron-resultado › accionDe). */
export const ACCION_COLA_DEL_DIA = "cola-del-dia";

/**
 * El cierre de una corrida (14-dic-2026, decisión de Fabrizio: una corrida que para por su límite con cola pendiente NO es una
 * falla). Falla es:
 *  · un error de la corrida (avisos que no se pudieron escribir, la lectura que revienta);
 *  · una corrida que no avanzó nada y dejó cola (algo la trabó: nunca pasa por el límite);
 *  · que la ÚLTIMA corrida del día termine con cola: suma un fallido, dice cuántos quedaron y declara la acción, que avisa en el
 *    acto (cron-alertas.ts, regla 2) aunque el cron sea de varias corridas al día.
 * Una corrida de antes de la última que deja cola cierra «ok» y dice en `nota` cuántos quedaron para la siguiente.
 */
export function cierreDeCorrida(exitosos: number, fallidos: number, cola: number, ultima: boolean): {
  conteo: { procesados: number; exitosos: number; fallidos: number }; error?: string; nota?: string; accion?: { codigo: string; texto: string };
} {
  const conteo = { procesados: exitosos + fallidos, exitosos, fallidos };
  if (cola <= 0) return { conteo };
  const sinAvance = exitosos === 0 && fallidos === 0;
  if (!ultima && !sinAvance) return { conteo, nota: `quedaron ${cola} avisos en cola para la siguiente corrida` };
  const marcado = { procesados: conteo.procesados + 1, exitosos, fallidos: fallidos + 1 };
  if (!ultima) return { conteo: marcado, error: `no avanzó y quedaron ${cola} avisos en cola` };
  return {
    conteo: marcado,
    error: `la última corrida del día terminó con ${cola} avisos en cola`,
    accion: { codigo: ACCION_COLA_DEL_DIA, texto: `La última corrida del día terminó con ${cola} avisos en cola: el nivel de la noche no se guardó hoy.` },
  };
}

/** El registro de una corrida (14-dic-2026): una fila por corrida en activo_corridas, para que la hora de fin y los fallidos de
 *  cada una no se pierdan cuando la siguiente sobrescribe el resultado del día. `fallidos` son los reales, sin la marca del cierre. */
export interface FilaCorrida {
  inicio: string; fin: string; avisos: number; fallidos: number; sin_calculo: number; pendientes: number; cola: number | null;
  ultima: boolean; resultado: "ok" | "parcial" | "fallo"; motivo: string | null; termino: "cola-vacia" | "presupuesto" | "nada-que-hacer" | "error";
}
