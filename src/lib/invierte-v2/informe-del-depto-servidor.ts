// ─────────────────────────────────────────────────────────────────────────────
// EL INFORME DEL DEPTO (Franco dentro del depto, parte 3, 06-dic-2026; decisión de Fabrizio sobre «dos pantallas, un depto»). Cuando la
// persona tiene un informe de renta larga de ese aviso, Mis deptos usa la corrida de ESE informe —la misma UF congelada, la misma mediana
// y la misma fecha con que lo dibuja /analisis/[id]— para las cifras de la página, de la base y para Franco: así las dos pantallas dicen lo
// mismo. Sin informe, queda lo de siempre (el motor con los datos fijos al precio publicado, o las cifras de la noche). Solo lee.
// El precio publicado de la página no cambia: lo que cambian son el arriendo, lo que rinde y lo que queda al mes.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalisisInput, FullAnalysisResult } from "@/lib/types";
import { COLUMNAS_INFORME, resultadosDelInforme, type FilaInforme } from "@/lib/analysis/resultados-del-informe";
import type { CifrasDepto } from "./cifras";

export interface InformeDelDepto {
  /** `results.regla` de la fila guardada (tanda 7), tal cual; quien lo usa lo lee con reglaDeResults. */
  reglaGuardada?: unknown;
  analisisId: string;
  comuna: string | null;
  inputData: unknown;
  results: FullAnalysisResult;
  input: AnalisisInput;
  ufFrozen: number;
  medianaComuna: unknown;
  asOf: Date;
}

/** El informe más reciente de la persona para ese aviso (renta larga), con su corrida; null si no hay. */
export async function informeDelDepto(admin: SupabaseClient, userId: string, avisoId: string, ufValue: number): Promise<InformeDelDepto | null> {
  const { data } = await admin.from("analisis").select(`${COLUMNAS_INFORME}, tipo_analisis, comuna`).eq("user_id", userId)
    .eq("input_data->origenAviso->>avisoId", avisoId).order("created_at", { ascending: false }).limit(5);
  const fila = ((data ?? []) as unknown as (FilaInforme & { tipo_analisis: string | null; comuna: string | null })[]).find((f) => f.tipo_analisis !== "short-term");
  if (!fila) return null;
  const r = await resultadosDelInforme(admin, fila, ufValue);
  if (!r.results?.metrics || !fila.input_data) return null;
  // La regla de Comprar del informe (tanda 7): sale de la fila GUARDADA, porque el recálculo no la conserva.
  return { analisisId: fila.id, comuna: fila.comuna, inputData: fila.input_data, results: r.results, input: fila.input_data as AnalisisInput, ufFrozen: r.ufFrozen, medianaComuna: r.medianaComuna, asOf: r.asOf ?? new Date(fila.created_at), reglaGuardada: (fila as { results?: { regla?: unknown } | null }).results?.regla ?? null };
}

/** Las cuatro cifras con las del informe: el arriendo, lo que rinde y lo que queda al mes de su corrida; el precio publicado, el de siempre. */
export function cifrasConInforme(base: CifrasDepto, results: FullAnalysisResult): CifrasDepto {
  const m = results.metrics;
  const fin = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  return {
    ...base,
    arriendoCLP: fin(m?.ingresoMensual) ? Math.round(m.ingresoMensual) : base.arriendoCLP,
    capRatePct: fin(m?.rentabilidadBruta) ? m.rentabilidadBruta : base.capRatePct,
    flujoCLP: fin(m?.flujoNetoMensual) ? Math.round(m.flujoNetoMensual) : base.flujoCLP,
  };
}

/** La UF guardada en `config` (respaldo de un informe sin UF propia). Se llamó ufGuardada hasta el 15-dic-2026: master trajo otra
 *  ufGuardada, pura, en lector-abierto/plan.ts, y CONFIG-PUBLICA las confundía por el nombre. */
export async function ufDeLaConfig(admin: SupabaseClient): Promise<number> {
  const { data } = await admin.from("config").select("value").eq("key", "uf_value").maybeSingle();
  const uf = Number(data?.value);
  return Number.isFinite(uf) && uf > 0 ? uf : 0;
}

/** A las fichas de Mis deptos de una persona, las cifras de su informe donde lo tenga (la página y la base dicen lo mismo que el informe). */
export async function fichasConInforme<T extends { cifras: CifrasDepto; capRatePct: number | null }>(admin: SupabaseClient, userId: string, fichas: Record<string, T>, avisoIds: readonly string[]): Promise<Record<string, InformeDelDepto>> {
  const ids = avisoIds.filter((id) => fichas[id]);
  if (!ids.length) return {};
  const uf = await ufDeLaConfig(admin);
  const out: Record<string, InformeDelDepto> = {};
  await Promise.all(ids.map(async (id) => {
    const inf = await informeDelDepto(admin, userId, id, uf).catch(() => null);
    if (!inf) return;
    out[id] = inf;
    const f = fichas[id];
    f.cifras = cifrasConInforme(f.cifras, inf.results);
    f.capRatePct = f.cifras.capRatePct;
  }));
  return out;
}
