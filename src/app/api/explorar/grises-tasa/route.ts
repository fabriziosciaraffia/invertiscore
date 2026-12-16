import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { tasaElegidaDe } from "@/lib/deptos/estandar";
import { plazoDelPerfil } from "@/lib/explorar/flujo-plazo-servidor";
import { esRecalculoEnEspera } from "@/lib/explorar/turnos-recalculo";
import { universoAsesoria } from "@/lib/asesoria/servidor";
import { reglaDelPedido, reglaPedidaDe } from "@/lib/regla-comprar/interruptor";
import { aporteDelPerfil } from "@/lib/regla-comprar/perfil-servidor";
import { flujosDelUniverso, grisesConFlujos, PIE_PLAZO_PERFIL } from "@/lib/regla-comprar/tasa-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/explorar/grises-tasa { tasa } (tanda 9 de la regla de Comprar, 16-dic-2026): los grises al plazo del perfil con la tasa elegida.
// Sin tasa elegida, la página trae los grises de siempre (perfil-servidor.ts › grisesAlPlazoDelPerfil, la columna de la noche) y nadie
// llama a esta ruta. Con ella: los Comprar del mapa (el universo de la regla, el mismo de Franco) en que lo que se pone al mes a ese plazo,
// calculado con esa tasa (regla-comprar/tasa-servidor.ts, la misma sonda de la tarjeta), pasa del aporte del perfil. El plazo y el aporte
// los lee el servidor del perfil de la cuenta; el cuerpo solo trae la tasa. Solo con la regla (r=1, interruptor.ts); si no, ninguno.
// Sin turno del sitio, 503 con Retry-After: el navegador vuelve a pedir.
// ─────────────────────────────────────────────────────────────────────────────
export async function POST(request: Request) {
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) return NextResponse.json({ error: "sin-sesion" }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as { tasa?: unknown };
  const tasa = tasaElegidaDe(b.tasa);
  if (tasa == null) return NextResponse.json({ error: "tasa" }, { status: 400 });
  const sinGrises = NextResponse.json({ ids: [] }, { headers: { "Cache-Control": "private, no-store" } });
  try {
    const admin = createServiceClient();
    const regla = await reglaDelPedido(admin, user.id, reglaPedidaDe(new URL(request.url).searchParams.get("r")));
    if (!regla) return sinGrises;
    const [plazo, aporte] = await Promise.all([plazoDelPerfil(admin, user.id), aporteDelPerfil(admin, user.id)]);
    if (plazo == null || plazo >= 30 || aporte == null) return sinGrises;
    const ids = (await universoAsesoria(true)).map((c) => c.id);
    const flujos = await flujosDelUniverso(admin, true, ids, { pie: PIE_PLAZO_PERFIL, plazo, tasa });
    return NextResponse.json({ plazo, tasa, ids: grisesConFlujos(ids, flujos, aporte) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (esRecalculoEnEspera(e)) return NextResponse.json({ error: e.motivo }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "3" } });
    captureApiError(e, { ruta: "POST /api/explorar/grises-tasa", operacion: "grises", userId: user.id });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
