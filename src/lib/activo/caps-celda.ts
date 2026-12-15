// ─────────────────────────────────────────────────────────────────────────────
// EL CAP BRUTO DE CADA CELDA COMUNA × DORMITORIOS (02-dic-2026), para el valor por ingreso de la regla del activo. El mismo cálculo
// del anexo 2 (scripts/analisis/motor-nuevos/18-salida-ingreso.ts › capDe): avisos usados activos de venta y arriendo de los
// últimos 180 días, con la cascada de capref-comuna (celda → comuna, ventanas) y su mínimo de avisos. Solo lectura.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { CASCADA_CAPREF, MIN_AVISOS_CAPREF, brutoDeMuestra } from "@/lib/capref-comuna";

export interface FilaUsado { comuna: string | null; precio: unknown; moneda: unknown; superficie_m2: unknown; dormitorios: unknown; scraped_at: string }
export interface Cap { cap: number | null; nivel: "celda" | "comuna" | "sin"; ventana: number | null; nArr: number; nVenta: number }

/** El cap bruto de una celda con la cascada. Puro sobre las filas de la comuna ya traídas. */
export function capDe(arr: FilaUsado[], venta: FilaUsado[], dorms: number, uf: number, ahora = Date.now()): Cap {
  const ufm2 = (xs: FilaUsado[], ventana: number, conDorms: boolean) => xs
    .filter((r) => ahora - Date.parse(r.scraped_at) <= ventana * 864e5 && (!conDorms || Number(r.dormitorios) === dorms))
    .map((r) => { const s = Number(r.superficie_m2), p = Number(r.precio); return (r.moneda === "UF" ? p : p / uf) / s; })
    .filter((x) => Number.isFinite(x) && x > 0);
  let nA = 0, nV = 0;
  for (const paso of CASCADA_CAPREF) {
    const a = ufm2(arr, paso.ventana, paso.nivel === "celda"), v = ufm2(venta, paso.ventana, paso.nivel === "celda");
    nA = Math.max(nA, a.length); nV = Math.max(nV, v.length);
    if (a.length >= MIN_AVISOS_CAPREF && v.length >= MIN_AVISOS_CAPREF) {
      const b = brutoDeMuestra({ arriendoUFm2Mes: a, ventaUFm2: v });
      if (b != null) return { cap: b, nivel: paso.nivel, ventana: paso.ventana, nArr: a.length, nVenta: v.length };
    }
  }
  return { cap: null, nivel: "sin", ventana: null, nArr: nA, nVenta: nV };
}

/** Los usados activos de venta y arriendo de los últimos 180 días, de todas las comunas, agrupados por comuna. */
export async function usadosPorComuna(sb: SupabaseClient, pagina = 1000): Promise<Map<string, { venta: FilaUsado[]; arriendo: FilaUsado[] }>> {
  const desde = new Date(Date.now() - 180 * 864e5).toISOString();
  const out = new Map<string, { venta: FilaUsado[]; arriendo: FilaUsado[] }>();
  for (const lado of ["venta", "arriendo"] as const) {
    for (let off = 0; ; off += pagina) {
      const { data, error } = await sb.from("scraped_properties").select("comuna, precio, moneda, superficie_m2, dormitorios, scraped_at")
        .eq("type", lado).eq("is_active", true).gte("scraped_at", desde).gt("precio", 0).gt("superficie_m2", 0)
        .or("condicion.is.null,condicion.eq.usado").order("id", { ascending: true }).range(off, off + pagina - 1);
      if (error) throw new Error(`usados ${lado}: ${error.message}`);
      for (const r of (data ?? []) as FilaUsado[]) {
        const k = r.comuna ?? "";
        if (!out.has(k)) out.set(k, { venta: [], arriendo: [] });
        out.get(k)![lado].push(r);
      }
      if (!data || data.length < pagina) break;
    }
  }
  return out;
}

/** Un memo de caps por «comuna|dormitorios» sobre las filas ya traídas. `celdas()` devuelve las celdas calculadas en la corrida, con
 *  la cascada completa: el cron las guarda en activo_caps_celda (13-dic-2026) para que el informe use el mismo cap que la noche. */
export function capsMemo(usados: Map<string, { venta: FilaUsado[]; arriendo: FilaUsado[] }>, uf: number) {
  const memo = new Map<string, { comuna: string; dormitorios: number; cap: Cap | null }>();
  const capDeCelda = (comuna: string, dorms: number): number | null => {
    const k = `${comuna}|${dorms}`;
    if (!memo.has(k)) {
      const u = usados.get(comuna);
      memo.set(k, { comuna, dormitorios: dorms, cap: u ? capDe(u.arriendo, u.venta, dorms, uf) : null });
    }
    return memo.get(k)!.cap?.cap ?? null;
  };
  return Object.assign(capDeCelda, { celdas: () => Array.from(memo.values()) });
}

/** La fila de activo_caps_celda de una celda calculada (sin filas de la comuna: «sin», con cero avisos). */
export function filaCapCelda(c: { comuna: string; dormitorios: number; cap: Cap | null }, version: string, ahora: Date) {
  const x = c.cap ?? { cap: null, nivel: "sin" as const, ventana: null, nArr: 0, nVenta: 0 };
  return { comuna: c.comuna, dormitorios: c.dormitorios, cap: x.cap == null ? null : Math.round(x.cap * 1000) / 1000, nivel: x.nivel,
    ventana: x.ventana, n_arriendo: x.nArr, n_venta: x.nVenta, version, calculado_at: ahora.toISOString() };
}
