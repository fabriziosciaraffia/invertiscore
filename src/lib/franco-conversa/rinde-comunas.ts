// LO QUE RINDE CADA COMUNA: la mediana del cap rate bruto de los deptos que convienen, por comuna y por dormitorios. Pura y sin tablas
// grandes: la usa el servidor (datos-servidor › herramienta-comuna) y la conversación por código («¿qué comuna me recomiendas?», tanda 5).
import { capRate, CAP_RATE_MAX_MEDIANAS } from "@/lib/asesoria/tres";
import type { Candidato } from "@/lib/asesoria/aporte";

const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
export interface RindeComunas {
  /** Por comuna: mediana del cap rate bruto de los que convienen (sin los sobre 12 %) y cuántos convienen. */
  porComuna: Record<string, { capRatePct: number | null; convienen: number }>;
  /** Por dormitorios, entre todos los que convienen (0 = estudio). */
  porDormitorios: Record<number, { capRatePct: number; n: number }>;
  medianaPct: number | null;
  dondeMasRinde: { comuna: string; capRatePct: number } | null;
  total: number;
}
/** Mínimo de deptos para dar la mediana de una comuna o de un tipo (el de la asesoría: MIN_DEPTOS_COMUNA_RINDE). */
export const MIN_MEDIANA = 15;
const pct1 = (x: number) => Math.round(x * 1000) / 10;
export function rindeComunas(universo: readonly Candidato[], uf: number): RindeComunas {
  const caps = new Map<string, number[]>(), conv = new Map<string, number>(), dorm = new Map<number, number[]>();
  const todos: number[] = [];
  for (const c of universo) {
    conv.set(c.comuna, (conv.get(c.comuna) ?? 0) + 1);
    const k = capRate(c, uf);
    if (k == null || k > CAP_RATE_MAX_MEDIANAS) continue;
    todos.push(k);
    caps.set(c.comuna, [...(caps.get(c.comuna) ?? []), k]);
    const d = Math.min(c.dormitorios, 4);
    dorm.set(d, [...(dorm.get(d) ?? []), k]);
  }
  const porComuna: RindeComunas["porComuna"] = {};
  for (const [comuna, n] of Array.from(conv)) {
    const xs = caps.get(comuna) ?? [];
    porComuna[comuna] = { capRatePct: xs.length >= MIN_MEDIANA ? pct1(mediana(xs)) : null, convienen: n };
  }
  const porDormitorios: RindeComunas["porDormitorios"] = {};
  for (const [d, xs] of Array.from(dorm)) if (xs.length >= MIN_MEDIANA) porDormitorios[d] = { capRatePct: pct1(mediana(xs)), n: xs.length };
  const ranking = Object.entries(porComuna).filter(([, v]) => v.capRatePct != null).sort((a, b) => b[1].capRatePct! - a[1].capRatePct!);
  return { porComuna, porDormitorios, medianaPct: todos.length ? pct1(mediana(todos)) : null, dondeMasRinde: ranking[0] ? { comuna: ranking[0][0], capRatePct: ranking[0][1].capRatePct! } : null, total: universo.length };
}
