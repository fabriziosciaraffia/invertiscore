// ─────────────────────────────────────────────────────────────────────────────
// LA UF DEL DÍA DEL LISTADO (03-dic-2026). El listado guarda en pesos los avisos publicados en UF, convertidos con la UF del día en que
// se leyó (medido el 03-dic-2026: 21.452 de 24.735 candidatos son UF enteras con la UF de ese día; con la del día anterior no calzan).
// Para comparar precios entre noches (depurar.ts › precioCambiado) cada precio se lleva a UF con la UF de SU día, en hora de Chile.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";

/** El día (hora de Chile, AAAA-MM-DD) en que se leyó el listado. */
export function diaDelListado(iso: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

/** El precio en UF con la UF del día del listado, a 2 decimales (lo que se compara entre noches). null si no hay UF para ese día. */
export function precioEnUfDelDia(precio: number, moneda: string | null | undefined, scrapedAt: string, ufDelDia: (dia: string) => number | null): number | null {
  if (!(precio > 0)) return null;
  if (moneda === "UF") return Math.round(precio * 100) / 100;
  const uf = ufDelDia(diaDelListado(scrapedAt));
  return uf && uf > 0 ? Math.round((precio / uf) * 100) / 100 : null;
}

/** La UF de los últimos días (uf_diaria), como función por día. Una lectura chica: 40 filas. */
export async function leerUfDelListado(sb: SupabaseClient, dias = 30): Promise<(dia: string) => number | null> {
  const desde = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);
  const { data, error } = await sb.from("uf_diaria").select("fecha, valor").gte("fecha", desde).order("fecha", { ascending: true }).limit(60);
  if (error) throw new Error(`uf_diaria: ${error.message}`);
  const m = new Map(((data ?? []) as Array<{ fecha: string; valor: number | string }>).map((r) => [String(r.fecha).slice(0, 10), Number(r.valor)]));
  return (dia) => m.get(dia) ?? null;
}
