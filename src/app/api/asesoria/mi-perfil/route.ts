import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { tienePerfilInversion } from "@/lib/asesoria/mi-perfil-servidor";
import { pedidoMiPerfil, pendientesSinAporte } from "@/lib/asesoria/mi-perfil-cuentas";
import { guardarPerfilConversacion } from "@/lib/franco-conversa/perfil-servidor";

// GET /api/asesoria/mi-perfil (asesoría e2, 30-nov-2026): ¿el menú de la cuenta lleva «Mi perfil de inversión»? Solo con la asesoría
// habilitada y una fila de perfil (desde el 15-dic-2026, aunque esté a medias). Sin sesión, «no», sin error: el header la consulta una
// vez por sesión del navegador.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ tiene: false }, { headers: { "Cache-Control": "no-store" } });
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huellaDeRequest(request).dispositivo, userId: user.id });
  const tiene = acceso.habilitada ? await tienePerfilInversion(createServiceClient(), user.id).catch(() => false) : false;
  return NextResponse.json({ tiene }, { headers: { "Cache-Control": "no-store" } });
}

// POST /api/asesoria/mi-perfil (paso 4 del recorrido, 15-dic-2026): lo que se cambia desde la página, una cosa a la vez.
//   · { aporte }: lo que pondría al mes, de $0 a $300.000 (decisión 2). Va a aporte_mensual_clp y sale de los pendientes.
//   · { tipoRenta }: dentro de «Cambiar mis datos» (decisión 3). Pasa por el MISMO guardado de la conversación
//     (guardarPerfilConversacion), que recalcula el tope con la regla de siempre: el mapa y Franco leen lo mismo.
//   · Afinar (paso 5, 15-dic-2026): { deudas }, { renta2, tipoRenta2 }, { compraSolo } o { edad }, por el mismo guardado y con su hora
//     en `tope_supuestos.afinado`, para que Franco lo vuelva a sembrar en su próximo turno (perfil-guardado.ts › resembrarAfinado).
//   · Tu perfil (paso 6, parte B, 18-dic-2026): { experiencia }, { donde } (con sus comunas, o «convenga»), { renta, tipoRenta }, { pie }
//     y { preaprobado }, por el mismo guardado, que además marca lo dicho (tope_supuestos.dicho). El aporte, hasta el tope técnico.
// Con cuenta, la asesoría habilitada y una fila de perfil; si no, 404. Nunca crea una fila.
export async function POST(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "sin-sesion" }, { status: 401 });
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huellaDeRequest(request).dispositivo, userId: user.id });
  if (!acceso.habilitada) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  const pedido = pedidoMiPerfil(await request.json().catch(() => null));
  if (!pedido) return NextResponse.json({ error: "pedido" }, { status: 400 });
  const admin = createServiceClient();
  try {
    const { data: f } = await admin.from("inv_perfiles").select("user_id, tope_supuestos").eq("user_id", user.id).maybeSingle();
    if (!f) return NextResponse.json({ error: "sin-perfil" }, { status: 404 });
    if ("aporte" in pedido) {
      const { error } = await admin.from("inv_perfiles")
        .update({ aporte_mensual_clp: pedido.aporte, tope_supuestos: pendientesSinAporte(f.tope_supuestos), updated_at: new Date().toISOString() })
        .eq("user_id", user.id);
      if (error) throw new Error(`inv_perfiles (aporte): ${error.message}`);
    } else if ("experiencia" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, experiencia: pedido.experiencia }, { esPrueba: acceso.prueba });
    } else if ("donde" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: pedido.donde === "comuna" ? pedido.comunas : [], donde: pedido.donde }, { esPrueba: acceso.prueba });
    } else if ("renta" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, rentaCLP: pedido.renta, tipoRenta: pedido.tipoRenta }, { esPrueba: acceso.prueba });
    } else if ("pie" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, pieUF: pedido.pie }, { esPrueba: acceso.prueba });
    } else if ("preaprobado" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, preaprobado: pedido.preaprobado }, { esPrueba: acceso.prueba });
    } else if ("tipoRenta" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, tipoRenta: pedido.tipoRenta }, { esPrueba: acceso.prueba });
    } else if ("deudas" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, deudasCLP: pedido.deudas }, { esPrueba: acceso.prueba, afinado: ["deudas"] });
    } else if ("renta2" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, renta2CLP: pedido.renta2, tipoRenta2: pedido.tipoRenta2 }, { esPrueba: acceso.prueba, afinado: ["renta2"] });
    } else if ("compraSolo" in pedido) {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, compraSolo: true }, { esPrueba: acceso.prueba, afinado: ["renta2"] });
    } else {
      await guardarPerfilConversacion(admin, user.id, { comunas: [], donde: null, edad: pedido.edad }, { esPrueba: acceso.prueba, afinado: ["edad"] });
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/mi-perfil", operacion: "guardar", userId: user.id });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
