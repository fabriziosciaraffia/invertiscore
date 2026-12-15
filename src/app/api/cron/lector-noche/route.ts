import { NextResponse } from "next/server";
import { createServiceClientSinCache } from "@/lib/supabase/service";
import { cerrarCron, CORRIDA_FALLIDA } from "@/lib/cron-resultado";
import { latirCron } from "@/lib/cron-heartbeat";
import { capturarFallaDeCron } from "@/lib/observabilidad";
import { correrLector } from "@/lib/avisos/lector-abierto/escribir";
import { depsCorrida, registrarBitacora } from "@/lib/avisos/lector-abierto/escribir-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR POR PÁGINAS ABIERTAS, ENCENDIDO (14-dic-2026, decisión de Fabrizio; diseño en
// docs/lectura/lector-paginas-abiertas-diseno.md). Cada 10 minutos de 01:00 a 02:50 UTC: hasta 6 rutas de la noche que toca,
// con 8 s entre página y página, y escribe con las reglas del primer encendido (src/lib/avisos/lector-abierto/escribir.ts).
// Se apaga sin deploy con la fila `lector_abierto_encendido` = 'apagado' de `config` (noche.ts). Ante un control se detiene sin
// escribir, deja el fusible de 24 horas y avisa. Cada corrida que lee deja su fila en `lecturas_lector`.
// Auth: Vercel Cron, `Authorization: Bearer ${CRON_SECRET}`.
// ─────────────────────────────────────────────────────────────────────────────

export const maxDuration = 300;
export const dynamic = "force-dynamic";
// Ninguna lectura de la base sale de la caché de datos de Next (15-dic-2026): con `force-dynamic` y solo GET, Next 14.2
// guardaba para siempre cada GET de supabase-js, y la noche 1 repitió doce veces las mismas 6 rutas. Lo fija el tier LECTOR-NOCHE §8.
export const fetchCache = "force-no-store";
const NOMBRE = "lector-noche";

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${secreto}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sb = createServiceClientSinCache();
  await latirCron(sb, "lector-noche");
  const inicio = new Date();
  try {
    const r = await correrLector(depsCorrida(sb));
    const leyo = r.estado === "ok" || r.estado === "control";
    if (leyo) await registrarBitacora(sb, inicio, {
      noche: r.noche, rutas: r.rutas, paginas: r.paginas, bytesRed: r.bytesRed, control: r.control,
      estado: r.estado === "control" ? "control" : "ok", resumen: { ...r },
    });
    // La guarda del estado deja su fila como error (sin rutas): la vigilancia no da por resuelto el aviso mientras siga así.
    if (r.estado === "incoherente") await registrarBitacora(sb, inicio, { noche: r.noche, rutas: 0, paginas: 0, bytesRed: 0, control: r.control, estado: "error", resumen: { ...r } });
    // Un control, o un estado que no cuadra, es una corrida fallida (va al resumen del día; el aviso inmediato ya salió por
    // alertas-lectura).
    const conteo = r.estado === "control" || r.estado === "incoherente"
      ? { procesados: Math.max(1, r.paginas), exitosos: 0, fallidos: 1 }
      : { procesados: Math.max(1, r.paginas), exitosos: Math.max(1, r.paginas), fallidos: 0 };
    return cerrarCron(sb, NOMBRE, conteo, {
      estado: r.estado, noche: r.noche, rutas: r.rutas, paginas: r.paginas, leyo,
      escrito: r.escrito, distintasDe200: r.distintasDe200.length, sinRespuesta: r.sinRespuesta.length,
      revisar: r.revisar.length, nocheCompleta: r.nocheCompleta,
      ...(r.estado === "control" ? { error: `el lector se detuvo ante un control: ${r.control}` } : {}),
      ...(r.estado === "incoherente" ? { error: `el lector se detuvo sin pedir nada: ${r.control}` } : {}),
    });
  } catch (e) {
    capturarFallaDeCron(e, { ruta: `GET /api/cron/${NOMBRE}`, operacion: "corrida" });
    await registrarBitacora(sb, inicio, { noche: null, rutas: 0, paginas: 0, bytesRed: 0, control: null, estado: "error", resumen: { error: e instanceof Error ? e.message : String(e) } }).catch(() => {});
    return cerrarCron(sb, NOMBRE, CORRIDA_FALLIDA, { error: e instanceof Error ? e.message : String(e) });
  }
}
