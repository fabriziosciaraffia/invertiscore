import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { codigosDeAvisos, MAX_CODIGOS_POR_PEDIDO } from "@/lib/explorar/codigo-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/explorar/codigo { ids } (el identificador, 11-dic-2026; lib/explorar/codigo.ts): el código de cada aviso que se ve en el
// mapa, en sus 3 o en la comparación («F-48213», al final de la línea del lugar). Con y sin sesión, como el lugar: solo dice el número
// de avisos que existen (hasta 40 por pedido). Un aviso sin código queda fuera y la pantalla lo muestra sin él.
// ─────────────────────────────────────────────────────────────────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, MAX_CODIGOS_POR_PEDIDO) : [];
  if (ids.length === 0) return NextResponse.json({ error: "datos" }, { status: 400 });
  try {
    return NextResponse.json(await codigosDeAvisos(createServiceClient(), ids));
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/explorar/codigo", operacion: "codigo" });
    return NextResponse.json({});
  }
}
