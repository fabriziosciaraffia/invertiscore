import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { pantallaCmpValida, pinesDelServidor } from "@/lib/franco-conversa/comparar-mapa-servidor";
import { reglaDelPedido, reglaPedidaDe } from "@/lib/regla-comprar/interruptor";
import { conRegla } from "@/lib/explorar/portal-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/explorar/pines { ids, pie, plazo, negociar, str, tasa } (el identificador, 11-dic-2026, punto 1): los pines de una
// comparación que Franco abrió con deptos que la pantalla no tiene cargados (otro lugar, otra comuna, fuera del lente del perfil). Las
// cifras son las de la vista (comparar-mapa-servidor.ts › pinesDelServidor); de 1 a 3 ids (uno: «muéstrame el F-…» de un depto que el
// mapa no tiene). Sin sesión, sin cifras (el flujo y el arriendo no viajan, como en /api/explorar/abierto). Si falta uno, 404: la pantalla
// no abre una comparación a medias.
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { data: { user } } = await createClient().auth.getUser();
  const p = pantallaCmpValida(await request.json().catch(() => null), 1);
  if (!p || p.ids.length === 0) return NextResponse.json({ error: "datos" }, { status: 400 });
  try {
    const admin = createServiceClient();
    // La regla de Comprar (tanda 3): la de la persona; sin sesión, la regla sin persona.
    const regla = await reglaDelPedido(admin, user?.id ?? null, reglaPedidaDe(new URL(request.url).searchParams.get("r")));
    const pines = await pinesDelServidor(admin, p, { uf: 0, userId: user?.id ?? null, ...conRegla(regla) });
    if (!pines) return NextResponse.json({ error: "falta" }, { status: 404 });
    return NextResponse.json({ pines: user ? pines : pines.map((x) => ({ ...x, flujo: null, arriendo: null })) });
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/explorar/pines", operacion: "pines", userId: user?.id ?? null });
    return NextResponse.json({ error: "error" }, { status: 500 });
  }
}
