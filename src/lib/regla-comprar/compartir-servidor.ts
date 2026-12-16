// ─────────────────────────────────────────────────────────────────────────────
// LO QUE SE COMPARTE DE UN INFORME CON LA REGLA (tanda 7, segunda parte, 15-dic-2026): la imagen de /api/og y la descripción de la vista
// previa (analisis/[id]/page.tsx) leen `results.regla` como el informe: mientras la regla siga encendida para el dueño, dicen el nivel y su
// titular, sin el Franco Score. Sin regla (o apagada), lo de siempre. Solo lee. Lo fija el tier REGLA-COMPRAR §20.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { reglaDeResults, type ReglaInforme } from "./informe";
import { reglaEncendida } from "./interruptor";

/** La regla del informe, si se muestra (la misma condición que informe-ltr.tsx: guardada y encendida para el dueño). */
export async function reglaVisibleDeFila(admin: SupabaseClient, fila: { user_id?: string | null; regla?: unknown }): Promise<ReglaInforme | null> {
  const r = reglaDeResults({ regla: fila.regla });
  if (!r || !fila.user_id) return null;
  return (await reglaEncendida(admin, fila.user_id).catch(() => false)) ? r : null;
}
