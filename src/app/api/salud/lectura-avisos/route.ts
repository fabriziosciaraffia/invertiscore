import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { leerUltimaLectura } from "@/lib/avisos/ventana-lectura-servidor";
import { saludDeLectura } from "@/lib/avisos/alertas-lectura";

// ─────────────────────────────────────────────────────────────────────────────
// LA SALUD DE LA LECTURA DE AVISOS, PARA UN VIGILANTE EXTERNO (12-dic-2026, Parte C4 del arreglo de la lectura). Responde 200
// con la lectura al día (30 horas o menos desde la última: no faltó ninguna noche del calendario semanal, 13-dic-2026) y 503
// si está más vieja, sin lectura, o si no se pudo leer la base.
// Dice SOLO {ok}: la fecha de la última lectura es un dato de adentro (13-dic-2026, decisión de Fabrizio: vive en
// /admin/operacion, no a la vista del público), y al vigilante le basta el código. Sin caché: cada pedido mira la base (una consulta,
// ~56 ms). El vigilante no se configura acá. Lo prueba el tier ALERTAS-LECTURA.
// ─────────────────────────────────────────────────────────────────────────────

export const dynamic = "force-dynamic";
// Sin la caché de datos de Next (15-dic-2026): con `force-dynamic` y solo GET, Next 14.2 guardaba para siempre la consulta
// de la última lectura, y la salud habría respondido siempre lo del primer pedido.
export const fetchCache = "force-no-store";
export const maxDuration = 10;

export async function GET() {
  const cabeceras = { "Cache-Control": "no-store" };
  try {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const { ok } = saludDeLectura(await leerUltimaLectura(sb), new Date());
    return NextResponse.json({ ok }, { status: ok ? 200 : 503, headers: cabeceras });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: cabeceras });
  }
}
