// LOS CASOS t7 COMO INFORME (tanda 7, segunda parte): el aviso real de muestras-t7.json y el motor recalculado con sus datos. Lo usan la
// página del informe (tanda7.tsx), la imagen para compartir de muestra (og/route.tsx) y el panel de muestra (panel-t7.tsx). Puro: no lee
// la base ni escribe nada.
import type { FullAnalysisResult } from "@/lib/types";
import { recomputeResultsForLegacy } from "@/lib/analysis/recompute-results-for-legacy";
import fixtures from "@/app/dev/drawers-pixel/fixtures.json";
import type { ReglaInforme } from "@/lib/regla-comprar/informe";
import muestras from "./muestras-t7.json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const FIX = fixtures as Record<string, any>;

export interface Muestra { comuna: string; precioUF: number; arriendo: number; m2: number; dormitorios: number; banos: number; lat: number; lng: number; antiguedad: number | null; gastos: number | null; flujo2030: number | null; regla: ReglaInforme }
const MUESTRAS = muestras as unknown as Record<string, Muestra>;

/** El aviso real de cada caso; t7-cambio es el Ajustar con el arriendo cambiado por la persona. */
export function muestraDe(caso: string): Muestra | null {
  if (caso === "t7-cambio") {
    const m = MUESTRAS["t7-ajustar"];
    return m ? { ...m, regla: { ...m.regla, cambio: "arriendo", fuente: "vivo" } } : null;
  }
  return MUESTRAS[caso] ?? null;
}

/** El informe del aviso: el de muestra con el precio, el arriendo, el tamaño, la comuna y la tasa del aviso real; el motor recalcula. */
export function informeDeMuestra(caso: string) {
  const fix = FIX.nunoaLtr;
  const m = muestraDe(caso);
  const base = fix.input_data;
  const input = m
    ? { ...base, precio: m.precioUF, arriendo: m.arriendo, superficie: m.m2, dormitorios: m.dormitorios, banos: m.banos, comuna: m.comuna, lat: m.lat, lng: m.lng,
        gastos: m.gastos ?? base.gastos, contribuciones: Math.round((base.contribuciones * m.precioUF) / base.precio), piePct: m.regla.piePct, plazoCredito: m.regla.plazo,
        tasaInteres: m.regla.insumos.tasa, ...(m.antiguedad != null ? { antiguedad: m.antiguedad } : {}) }
    : base;
  const persisted = fix.results as FullAnalysisResult;
  const uf: number = m ? m.regla.insumos.uf : persisted?.metrics?.precioCLP && base.precio ? persisted.metrics.precioCLP / base.precio : 38800;
  const snap = fix.medianaSnapshot;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const results = (recomputeResultsForLegacy(input as any, uf, (snap && !m ? { mediana: snap.mediana, n: snap.n ?? 0 } : undefined) as any, new Date(fix.created_at)) ?? persisted) as FullAnalysisResult;
  return { fix, m, input, uf, snap, results, regla: m?.regla ?? null, comuna: (m?.comuna ?? fix.comuna) as string };
}
