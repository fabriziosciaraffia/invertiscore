import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { estadoDePerfil, validarPedidoPerfil } from "@/lib/asesoria/perfil";
import { capRate } from "@/lib/asesoria/tres";
import { tarjetasDelPerfil } from "@/lib/asesoria/tarjetas";
import { chipsDePerfil } from "@/lib/asesoria/mi-perfil";
import { guardarPerfilAsesoria } from "@/lib/asesoria/guardar-perfil-servidor";
import { documentoParaElPerfil } from "@/lib/invierte-v2/preaprobacion-servidor";
import { preaprobadoSegunDocumentos } from "@/lib/invierte-v2/puente-perfil";

// GET /api/asesoria/perfil (asesoría e2, 30-nov-2026): las respuestas guardadas, para «Ajustar mis números» (también desde otro
// navegador: el estado del recorrido vive en sessionStorage). Con cuenta y la asesoría habilitada; sin perfil de la asesoría, 404.
export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "sin-sesion" }, { status: 401 });
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huellaDeRequest(request).dispositivo, userId: user.id });
  if (!acceso.habilitada) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  const { data: f } = await createServiceClient().from("inv_perfiles")
    .select("tipo_perfil, experiencia, objetivo, donde, comunas, aporte_mensual_clp, lupa, interes_nuevos, tope_supuestos, renta_liquida_clp, tipo_renta, rango_edad, pie_uf, otras_cuotas_clp, preaprobado")
    .eq("user_id", user.id).maybeSingle();
  const chips = f ? chipsDePerfil(f) : null;
  // La preaprobación vuelve al recorrido según inv_documentos (etapa 1 bis, 02-dic-2026): con una aprobada vigente, «Sí».
  const docs = chips ? await documentoParaElPerfil(createServiceClient(), user.id) : null;
  const estado = estadoDePerfil(f, chips && docs ? { ...chips, preaprobado: preaprobadoSegunDocumentos(docs, chips.preaprobado) } : chips);
  if (!estado) return NextResponse.json({ error: "sin-perfil" }, { status: 404 });
  return NextResponse.json(estado, { headers: { "Cache-Control": "no-store" } });
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/asesoria/perfil (27-nov-2026, el cierre de la asesoría): CON CUENTA. Recibe las respuestas que vivían en el navegador,
// recalcula la capacidad con la misma función (capacidad.ts), guarda el perfil declarado en inv_perfiles (sin orden), elige los 3
// deptos (tres.ts) con el flujo de SU plazo y devuelve el perfil, la prueba de estrés y los 3. Sin la asesoría habilitada, 404.
// ─────────────────────────────────────────────────────────────────────────────
export async function POST(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "sin-sesion" }, { status: 401 });
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huellaDeRequest(request).dispositivo, userId: user.id });
  if (!acceso.habilitada) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  const v = validarPedidoPerfil((await request.json().catch(() => null)) as Record<string, unknown> | null);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  const p = v.pedido;
  const admin = createServiceClient();
  try {
    // El guardado es uno solo (v2, 02-dic-2026): el mismo que corre en el alta desde «Ver este depto» (guardar-perfil-servidor.ts).
    const g = await guardarPerfilAsesoria(admin, user.id, p, { esPrueba: acceso.prueba });
    const { calc, tres, cfg } = g;
    const plazo = g.perfilTres.plazo;
    const conv = g.conveniencia, laPalanca = g.palanca;
    return NextResponse.json({
      tipo: calc.tipo,
      capacidad: calc.cap,
      // Los 3 elegidos como antes, mostrados por lo que dejan al mes, con sus etiquetas verdaderas y su prueba de tasa (tarjetas.ts).
      tres: tarjetasDelPerfil(tres.map((e) => ({ id: e.c.id, comuna: e.c.comuna, dormitorios: e.c.dormitorios, precioUF: e.c.precioUF, flujo: e.c.flujo[plazo], cap: capRate(e.c, cfg.uf), lat: e.c.lat, lng: e.c.lng })), { plazo, tasaPct: cfg.tasa, uf: cfg.uf }),
      plazo,
      conveniencia: conv,
      palanca: laPalanca,
      esPrueba: acceso.prueba,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/perfil", operacion: "perfil", userId: user.id });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
