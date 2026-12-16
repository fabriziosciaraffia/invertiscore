// ─────────────────────────────────────────────────────────────────────────────
// EL PANEL DE ANÁLISIS CON LA REGLA DE COMPRAR (tanda 7, segunda parte, 15-dic-2026). La vista `analisis_dashboard` trae el veredicto y el
// puntaje del motor, guardados en la fila al crear el informe. Un informe creado con la regla trae además `results.regla`: con la regla
// encendida para la persona, la fila del panel dice el nivel de la regla (el mismo de la portada) y no muestra el puntaje. Apagada, el
// panel de siempre. Solo lee, y solo las filas de la página. Lo fija el tier REGLA-COMPRAR §20.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AnalisisDashboardRow } from "@/lib/dashboard-query";
import { nivelVisible, reglaDeResults } from "./informe";

/** El nivel que se muestra de cada informe con regla, por id (los demás no aparecen). */
export async function nivelesDeRegla(admin: SupabaseClient, userId: string, ids: string[]): Promise<Record<string, "Comprar" | "Ajustar" | "No conviene">> {
  const out: Record<string, "Comprar" | "Ajustar" | "No conviene"> = {};
  const unicos = ids.filter((v, i, a) => a.indexOf(v) === i);
  for (let i = 0; i < unicos.length; i += 200) {
    const { data, error } = await admin.from("analisis").select("id, regla:results->regla").eq("user_id", userId).in("id", unicos.slice(i, i + 200));
    if (error) { console.error("[regla-comprar/panel] niveles:", error.message); return out; }
    for (const f of (data ?? []) as Array<{ id: string; regla: unknown }>) {
      const r = reglaDeResults({ regla: f.regla });
      if (r) out[f.id] = nivelVisible(r);
    }
  }
  return out;
}

/** Las filas con su nivel de la regla (sin tocar las que no lo tienen). */
export function conNivel<T extends Pick<AnalisisDashboardRow, "id">>(rows: T[], niveles: Record<string, "Comprar" | "Ajustar" | "No conviene">): T[] {
  return rows.map((r) => (niveles[r.id] ? { ...r, regla_nivel: niveles[r.id] } : r));
}
