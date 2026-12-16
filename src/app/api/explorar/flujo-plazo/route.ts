import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { MAX_FLUJOS_POR_PEDIDO } from "@/lib/explorar/flujo-plazo-servidor";
import { tasaElegidaDe } from "@/lib/deptos/estandar";
import { flujosDelPedido } from "@/lib/regla-comprar/tasa-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/explorar/flujo-plazo { ids } (tercera vuelta de la asesoría, 27-nov-2026): el flujo de los deptos de la tarjeta al plazo
// del perfil de la cuenta. El plazo lo lee el servidor de SU perfil (lib/explorar/flujo-plazo-servidor.ts); el cuerpo solo trae ids.
// CON LA TASA ELEGIDA (tanda 9 de la regla de Comprar, 16-dic-2026): { ids, tasa } con una tasa de la lista calcula lo que se pone al mes
// a ese plazo con esa tasa, con la sonda del motor (regla-comprar/tasa-servidor.ts): la combinación del plazo del perfil con la tasa del
// mapa. Sin `tasa`, el camino de antes, idéntico: la columna de la noche. Una tasa que no es de la lista: 400.
// ─────────────────────────────────────────────────────────────────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const { data: { user } } = await createClient().auth.getUser();
  if (!user) return NextResponse.json({ error: "sin-sesion" }, { status: 401 });
  const b = (await request.json().catch(() => ({}))) as { ids?: unknown; tasa?: unknown };
  const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, MAX_FLUJOS_POR_PEDIDO) : [];
  if (!ids.length) return NextResponse.json({ error: "datos" }, { status: 400 });
  const tasa = tasaElegidaDe(b.tasa);
  if (b.tasa != null && tasa == null) return NextResponse.json({ error: "tasa" }, { status: 400 });
  try {
    const admin = createServiceClient();
    const { data } = await admin.from("inv_perfiles").select("plazo_anios").eq("user_id", user.id).maybeSingle();
    const plazo = data?.plazo_anios == null ? null : Number(data.plazo_anios);
    if (plazo == null || plazo >= 30) return NextResponse.json({ plazo: 30, flujos: {} });
    return NextResponse.json({ plazo, ...(tasa != null ? { tasa } : {}), flujos: await flujosDelPedido(admin, ids, plazo, tasa) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/explorar/flujo-plazo", operacion: "flujos", userId: user.id });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
