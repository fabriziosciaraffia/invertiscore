import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { universoAsesoria } from "@/lib/asesoria/servidor";
import { marcasPiesMenores } from "@/lib/asesoria/tramos-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/asesoria/tramos (Parte A, 01-dic-2026): de los Comprar de hoy (el universo de la asesoría), cuáles siguen siendo Comprar con
// pie 15 % y con pie 10 % (marca 1 y 2). Solo id y marca: el tope, el tramo de cada depto y el conteo los calcula el navegador
// (financiamiento.ts › alcanzaDepto). Se pide una vez, cuando la persona elige 85 % o 90 %. Sin la asesoría habilitada, 404.
// ─────────────────────────────────────────────────────────────────────────────
export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const huella = huellaDeRequest(request);
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huella.dispositivo, userId: user?.id ?? null });
  if (!acceso.habilitada) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  try {
    const [universo, marcas] = await Promise.all([universoAsesoria(), marcasPiesMenores()]);
    const i: string[] = [], m: number[] = [];
    for (const c of universo) { const k = marcas.get(c.id); if (k) { i.push(c.id); m.push(k); } }
    return NextResponse.json({ i, m }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "GET /api/asesoria/tramos", operacion: "marcas", userId: user?.id ?? null });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
