import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { capturarFallaDeCron } from "@/lib/observabilidad";
import { latirCron } from "@/lib/cron-heartbeat";
import { CORRIDA_FALLIDA, CORRIDA_OK, cerrarCron } from "@/lib/cron-resultado";
import { vencerConversaciones } from "@/lib/franco-conversa/memoria/memoria-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// Cron · franco-vencer (F · Franco recuerda entre visitas, 08-dic-2026). Una vez al día (vercel.json, 09:15 UTC) borra las conversaciones
// con Franco cuyo último turno tiene más de 90 días (decisión de Fabrizio: desde el ÚLTIMO turno), salvo las revisadas o convertidas en
// prueba. Lo hace la función SQL `franco_conversaciones_vencer` (migración 20261208_franco_conversaciones_y_turnos; los turnos se van en
// cascada). Auth: Vercel Cron con `Authorization: Bearer ${CRON_SECRET}`, como los demás. Late antes del trabajo y queda en el panel de
// crons (cron-heartbeat.ts › CRONS_VIGILADOS).
// ─────────────────────────────────────────────────────────────────────────────
const RUTA = "GET /api/cron/franco-vencer";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createServiceClient();
  await latirCron(admin, "franco-vencer");
  try {
    const borradas = await vencerConversaciones(admin);
    return cerrarCron(admin, "franco-vencer", CORRIDA_OK, { borradas });
  } catch (error) {
    capturarFallaDeCron(error, { ruta: RUTA, operacion: "vencer-conversaciones" });
    return cerrarCron(admin, "franco-vencer", CORRIDA_FALLIDA, { error: `Error venciendo conversaciones: ${String((error as { message?: string })?.message ?? error).slice(0, 200)}` });
  }
}
