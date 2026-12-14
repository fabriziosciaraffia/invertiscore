import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { calcularPerfil, perfilTresDe, validarPedidoPerfil } from "@/lib/asesoria/perfil";
import { elegirTres } from "@/lib/asesoria/tres";
import { leerRindeMaxTres, sesionAsesoria, topeAporte, universoAsesoria } from "@/lib/asesoria/servidor";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/asesoria/tres (v2, 02-dic-2026, «Muéstrame los 3 mejores» sin cuenta): las respuestas del chat → los 3 id que elegiría
// el perfil, con la MISMA selección que el perfil guardado (perfil.ts › perfilTresDe + tres.ts › elegirTres). Devuelve SOLO los id:
// ni precio, ni flujo, ni arriendo, ni cap rate (lo borroso no llega al navegador). Sin cuenta: el tope por dispositivo y por IP es
// el mismo de la ruta del aporte (servidor.ts › topeAporte). Las respuestas no se guardan. Sin la asesoría habilitada, 404.
// ─────────────────────────────────────────────────────────────────────────────
export async function POST(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const huella = huellaDeRequest(request);
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huella.dispositivo, userId: user?.id ?? null });
  if (!acceso.habilitada) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  const v = validarPedidoPerfil((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  const admin = createServiceClient();
  try {
    const pasa = await topeAporte(admin, { sesion: sesionAsesoria(user?.id ?? null, huella.dispositivo), ip: huella.ip, aporte: v.pedido.aporte, conCuenta: !!user });
    if (!pasa) return NextResponse.json({ error: "tope" }, { status: 429 });
    const cfg = await leerConfigGuia(admin);
    const calc = calcularPerfil(v.pedido, { tasaPct: cfg.tasa, uf: cfg.uf });
    // Con la regla de Comprar (tanda 4; solo con sesión y si vale para la persona): el universo de la regla, en su entrada de la caché.
    const regla = user ? await reglaEncendida(admin, user.id).catch(() => false) : false;
    const tres = calc.cap.topeUF > 0 ? elegirTres(await universoAsesoria(regla), { ...perfilTresDe(v.pedido, calc.cap, cfg.uf), rindeMaxTres: await leerRindeMaxTres(admin) }) : [];
    return NextResponse.json({ ids: tres.map((e) => e.c.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/tres", operacion: "tres", userId: user?.id ?? null });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
