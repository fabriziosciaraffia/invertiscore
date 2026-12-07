// ─────────────────────────────────────────────────────────────────────────────
// EL RANGO DEL ARRIENDO QUE SE SIMULA (parte 4b, 07-dic-2026, corrección de Fabrizio): sale de los arriendos de los comparables que el
// informe ya usa para ese depto, no de una regla fija. Franco no simula por regla: dice lo que se paga en el mercado.
//
// La muestra es `input.zonaRadio.muestraArriendo`: los avisos de arriendo guardados al crear el informe, la MISMA muestra de la mediana de
// referencia y de «Ver los comparables» (arriendo-referencia.ts › leerMuestraArriendo exige que calce con el n guardado). Cada aviso se lleva
// al depto igual que la mediana (comparables-radio.ts › resumirComparablesRadio):
//   · «conDorms» con ajuste: el precio × (m² del depto / m² mediano)^elasticidad, el mismo factor que la mediana;
//   · «conDorms» sin ajuste (muestras de antes del 03-oct-2026): el precio tal cual, como la mediana de entonces;
//   · «sinDorms»: el precio por m² de cada aviso × los m² del depto.
// Y en obra nueva, el mismo premio que la referencia (`premioNuevoPct`).
//
// El rango: del percentil 10 al 90 con 10 avisos o más; con 5 a 9, del más bajo al más alto (con tan pocos, el 10 y el 90 son casi los
// extremos y se diría una precisión que no hay); con menos de 5 o sin muestra, no hay rango (MIN_COMPARABLES_RADIO = 5 es el mínimo con
// que el informe arma su mediana). Los bordes van a $1.000, hacia afuera.
// ─────────────────────────────────────────────────────────────────────────────
import { leerMuestraArriendo, resolverArriendoReferencia } from "@/lib/arriendo-referencia";

export const RANGO_ARRIENDO = { conPercentiles: 10, minimo: 5, bajo: 0.1, alto: 0.9 } as const;

export interface RangoArriendo {
  min: number;
  max: number;
  /** Cuántos avisos hay detrás. */
  n: number;
  /** «p10p90» con 10 o más; «extremos» con 5 a 9. */
  como: "p10p90" | "extremos";
}

/** El percentil `q` (0-1) de una lista ordenada, con interpolación lineal. */
export function percentil(orden: readonly number[], q: number): number {
  if (orden.length === 0) return NaN;
  const i = (orden.length - 1) * q;
  const a = Math.floor(i), b = Math.ceil(i);
  return orden[a] + (orden[b] - orden[a]) * (i - a);
}

/** Los arriendos de la muestra llevados al depto, como la mediana del informe. null si el informe no tiene muestra. */
export function arriendosLlevados(input: unknown): number[] | null {
  const m = leerMuestraArriendo(input);
  if (!m) return null;
  const sup = Number((input as { superficie?: unknown } | null)?.superficie);
  const ref = resolverArriendoReferencia(input);
  const premio = 1 + (ref?.premioNuevoPct ?? 0) / 100;
  let xs: number[];
  if (m.modo === "sinDorms") {
    if (!(sup > 0)) return null;
    xs = m.avisos.filter((a) => a.m2 != null && a.m2 > 0).map((a) => (a.precio / a.m2!) * sup);
  } else {
    const f = m.ajuste && sup > 0 ? Math.pow(sup / m.ajuste.m2Mediano, m.ajuste.elasticidad) : 1;
    xs = m.avisos.map((a) => a.precio * f);
  }
  return xs.filter((x) => Number.isFinite(x) && x > 0).map((x) => x * premio).sort((a, b) => a - b);
}

/** El rango del mercado para este depto, o null si no hay comparables suficientes. */
export function rangoArriendoDe(input: unknown): RangoArriendo | null {
  const xs = arriendosLlevados(input);
  if (!xs || xs.length < RANGO_ARRIENDO.minimo) return null;
  const con = xs.length >= RANGO_ARRIENDO.conPercentiles;
  const lo = con ? percentil(xs, RANGO_ARRIENDO.bajo) : xs[0];
  const hi = con ? percentil(xs, RANGO_ARRIENDO.alto) : xs[xs.length - 1];
  return { min: Math.floor(lo / 1000) * 1000, max: Math.ceil(hi / 1000) * 1000, n: xs.length, como: con ? "p10p90" : "extremos" };
}
