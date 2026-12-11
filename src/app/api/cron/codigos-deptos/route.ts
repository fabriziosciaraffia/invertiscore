import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { cerrarCron, CORRIDA_FALLIDA } from "@/lib/cron-resultado";
import { latirCron } from "@/lib/cron-heartbeat";
import { capturarFallaDeCron } from "@/lib/observabilidad";

// ─────────────────────────────────────────────────────────────────────────────
// LOS CÓDIGOS DE DEPTO (F-48213; decisión 3 de Fabrizio, 11-dic-2026): la asignación de cada noche, en una ruta aparte que corre
// después de la evaluación. No toca evaluar-avisos ni scraped_properties: llama a asignar_codigos_deptos (migración
// 20261213_codigos_deptos), que lee avisos_evaluados y escribe solo deptos_codigos y deptos_avisos, y después al control
// codigos_con_dos_activos: si un código quedó con dos avisos activos (un aviso de baja que volvió a activarse), la corrida falla y
// lo dice.
//
// ⚠ NO ESTÁ ACTIVA: no figura en vercel.json. Se activa cuando Claude haya aplicado el SQL y hecho la carga inicial, agregando a
// vercel.json › crons:
//     { "path": "/api/cron/codigos-deptos", "schedule": "50 4,8 * * *" }
// (después de cada pasada de evaluar-avisos, 4:20 y 8:20 UTC, que corta antes de los 800 s), y sus entradas en CRONS_VIGILADOS
// (src/lib/cron-heartbeat.ts) y CRONS_VARIAS_AL_DIA (src/lib/cron-alertas.ts), que los tiers CRONS y ALERTAS-CRONS exigen para
// todo cron del calendario.
// Auth: Vercel Cron, `Authorization: Bearer ${CRON_SECRET}`.
// ─────────────────────────────────────────────────────────────────────────────

export const maxDuration = 60;
const NOMBRE = "codigos-deptos";
/** Avisos por llamada: ~2 ms cada uno (medido en la simulación del 11-dic-2026), lejos de los 8 s de PostgREST. Una noche trae ~150. */
const LIMITE = 1000;
/** Llamadas por corrida, por si quedó un atraso (cada llamada es una transacción). */
const VUELTAS = 5;

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secreto}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createServiceClient();
  await latirCron(admin, NOMBRE);
  try {
    let nuevos = 0, republicados = 0, pendientes: number | null = null;
    for (let i = 0; i < VUELTAS; i++) {
      const { data, error } = await admin.rpc("asignar_codigos_deptos", { limite: LIMITE });
      if (error) throw new Error(`asignar: ${error.message}`);
      const r = (data as Array<{ nuevos: number; republicados: number; pendientes: number | null }> | null)?.[0];
      // pendientes null = otra corrida tenía el candado: no se insiste.
      if (!r || r.pendientes == null) break;
      nuevos += r.nuevos; republicados += r.republicados; pendientes = r.pendientes;
      if (r.pendientes === 0) break;
    }
    const { data: dobles, error: e2 } = await admin.rpc("codigos_con_dos_activos");
    if (e2) throw new Error(`control: ${e2.message}`);
    const conDos = (dobles as Array<{ codigo: number; activos: number }> | null) ?? [];
    const procesados = Math.max(1, nuevos + republicados);
    const detalle = { nuevos, republicados, pendientes, conDosActivos: conDos.length, ejemplos: conDos.slice(0, 5).map((x) => `F-${x.codigo} (${x.activos})`) };
    if (conDos.length) {
      return cerrarCron(admin, NOMBRE, { procesados, exitosos: procesados - 1, fallidos: 1 }, { ...detalle, error: `${conDos.length} código(s) con dos avisos activos: ${detalle.ejemplos.join(", ")}` });
    }
    return cerrarCron(admin, NOMBRE, { procesados, exitosos: procesados, fallidos: 0 }, detalle);
  } catch (e) {
    capturarFallaDeCron(e, { ruta: `GET /api/cron/${NOMBRE}`, operacion: "corrida" });
    return cerrarCron(admin, NOMBRE, CORRIDA_FALLIDA, { error: e instanceof Error ? e.message : String(e) });
  }
}
