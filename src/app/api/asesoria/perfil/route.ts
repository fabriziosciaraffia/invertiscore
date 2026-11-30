import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { calcularPerfil, filaPerfil, validarPedidoPerfil } from "@/lib/asesoria/perfil";
import { capRate, elegirTres } from "@/lib/asesoria/tres";
import { cercaDelMetro } from "@/lib/asesoria/lugar";
import { tarjetasDelPerfil } from "@/lib/asesoria/tarjetas";
import { universoAsesoria } from "@/lib/asesoria/servidor";
import { conveniencia, palanca } from "@/lib/asesoria/palanca";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import type { PlazoMascara } from "@/lib/asesoria/aporte";
import { estadoDePerfil } from "@/lib/asesoria/perfil";
import { chipsDePerfil, elegidosAjustados } from "@/lib/asesoria/mi-perfil";
import { universoDe } from "@/lib/asesoria/tres";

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
  const estado = estadoDePerfil(f, f ? chipsDePerfil(f) : null);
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
    const cfg = await leerConfigGuia(admin);
    const calc = calcularPerfil(p, { tasaPct: cfg.tasa, uf: cfg.uf });
    const plazo = calc.cap.plazo as PlazoMascara;
    const enLugar = p.donde.modo === "metro" ? cercaDelMetro : undefined;
    const universo = await universoAsesoria();
    const perfilTres = { plazo, aporte: p.aporteLibre ? Number.MAX_SAFE_INTEGER : p.aporte, topeUF: calc.cap.topeUF, comunas: p.donde.modo === "comunas" || p.donde.modo === "rinde" ? p.donde.comunas : [], enLugar, uf: cfg.uf };
    let tres = calc.cap.topeUF > 0 ? elegirTres(universo, perfilTres) : [];
    // Menos de 3: no se rellena; la palanca que más mueve (palanca.ts). Plazo corto: cuántos convienen con su plazo.
    const laPalanca = tres.length < 3 && calc.cap.topeUF > 0 ? palanca(universo, perfilTres, p.numeros, { tasaPct: cfg.tasa, uf: cfg.uf }) : null;
    const conv = plazo < 30 ? conveniencia(universo, plazo) : null;
    const { data: previo } = await admin.from("inv_perfiles").select("user_id, elegidos").eq("user_id", user.id).maybeSingle();
    // AJUSTAR MIS NÚMEROS (asesoría e2, decisión de Fabrizio): se quedan los elegidos de antes que siguen calzando, y el resto se completa
    // con las reglas de siempre y la variedad (arreglos antes del merge, 10a: entran fijos a elegirTres). Solo los del perfil: los deptos
    // de Invierte con Franco (inv_deptos) no se tocan.
    if (p.ajuste && Array.isArray(previo?.elegidos) && previo.elegidos.length && calc.cap.topeUF > 0) {
      const calzanAhora = universoDe(universo, perfilTres);
      const porId = new Map(calzanAhora.map((c) => [c.id, c]));
      const fijos = elegidosAjustados(previo.elegidos as string[], new Set(porId.keys()), []).map((id) => porId.get(id)!);
      tres = elegirTres(universo, perfilTres, fijos);
    }
    const fila = filaPerfil(user.id, p, calc, { esPrueba: acceso.prueba, existe: !!previo, elegidos: tres.map((e) => e.c.id) });
    const { error } = await admin.from("inv_perfiles").upsert(fila, { onConflict: "user_id" });
    if (error) throw new Error(`inv_perfiles: ${error.message}`);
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
