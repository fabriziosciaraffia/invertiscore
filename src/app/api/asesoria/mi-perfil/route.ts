import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { tienePerfilInversion, topeDeHoy } from "@/lib/asesoria/mi-perfil-servidor";
import { actualizacionAvisoAlcance, comunasParaAvisar, estadoAvisoAlcance, filaAvisoAlcance, fueraDelSemanal } from "@/lib/asesoria/avisar-alcance";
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
//   · «Avísame cuando me alcance» (paso 6, parte E, 19-dic-2026): { avisar: true } escribe en perfil_busqueda el tope de la página, sus
//     comunas (de 1 a 8; si no, 409 «comunas»), todos los dormitorios y la marca `avisar_alcance_at` (nunca el horizonte); sin tope, 409
//     «sin-tope». { avisar: false } («Dejar de recibirlos») borra la marca. Y con el aviso activo, cada guardado actualiza su tope y sus
//     comunas (avisar-alcance.ts › actualizacionAvisoAlcance). Quien no tenía perfil de búsqueda ni recibía el semanal queda con la marca
//     de solo el aviso (19-dic-2026: recibe el aviso y los demás correos, no el semanal; avisar-alcance.ts › fueraDelSemanal).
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
    if ("avisar" in pedido) {
      const ahora = new Date();
      if (!pedido.avisar) {
        const { error } = await admin.from("perfil_busqueda").update({ avisar_alcance_at: null }).eq("user_id", user.id);
        if (error) throw new Error(`perfil_busqueda (dejar el aviso): ${error.message}`);
        await admin.from("inv_perfiles").update({ avisar_cuando_alcance: false }).eq("user_id", user.id);
        return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
      }
      const { data: fila } = await admin.from("inv_perfiles").select("donde, comunas").eq("user_id", user.id).maybeSingle();
      const comunas = comunasParaAvisar({ donde: (fila?.donde as string | null) ?? null, comunas: (fila?.comunas as string[] | null) ?? [] });
      if (!comunas) return NextResponse.json({ error: "comunas" }, { status: 409 });
      const tope = await topeDeHoy(admin, user.id);
      if (tope == null) return NextResponse.json({ error: "sin-tope" }, { status: 409 });
      // Quien no tenía perfil de búsqueda (ni recibía el semanal por otra vía) recibe solo el aviso (avisar-alcance.ts › fueraDelSemanal).
      const [{ data: previa, error: ePrevia }, { count: nInformes, error: eInformes }, { count: nLoQueSigue, error: eLoQueSigue }] = await Promise.all([
        admin.from("perfil_busqueda").select("comunas, dormitorios, precio_max_uf, semanal_baja_at, semanal_solo_aviso_at").eq("user_id", user.id).maybeSingle(),
        admin.from("analisis").select("id", { count: "exact", head: true }).eq("user_id", user.id).in("tipo_analisis", ["long-term", "short-term"]),
        admin.from("perfiles_inversion").select("user_id", { count: "exact", head: true }).eq("user_id", user.id),
      ]);
      if (ePrevia || eInformes || eLoQueSigue) throw new Error(`avisar (semanal): ${(ePrevia ?? eInformes ?? eLoQueSigue)!.message}`);
      const fuera = fueraDelSemanal({
        previa: previa ? { comunas: previa.comunas as string[] | null, dormitorios: previa.dormitorios as number[] | null, precio_max_uf: previa.precio_max_uf as number | null, semanal_baja_at: previa.semanal_baja_at as string | null, semanal_solo_aviso_at: previa.semanal_solo_aviso_at as string | null } : null,
        otraVia: (nInformes ?? 0) + (nLoQueSigue ?? 0) > 0,
      });
      const { error } = await admin.from("perfil_busqueda").upsert({ user_id: user.id, ...filaAvisoAlcance({ topeUF: tope, comunas, ahora, fueraDelSemanal: fuera }) }, { onConflict: "user_id" });
      if (error) throw new Error(`perfil_busqueda (avisar): ${error.message}`);
      // El panel lo sigue viendo (antes era lo único que hacía el botón de Invierte).
      await admin.from("inv_perfiles").update({ avisar_cuando_alcance: true }).eq("user_id", user.id);
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    }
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
    await actualizarAvisoAlcance(admin, user.id);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/mi-perfil", operacion: "guardar", userId: user.id });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}

/** Con «Avísame cuando me alcance» activo, el tope (y las comunas, si siguen siendo de 1 a 8) del aviso siguen a Mi perfil en el mismo
 *  guardado (decisión 4). Nunca rompe el guardado: si falla, queda en Sentry y el aviso sigue con lo que tenía. */
async function actualizarAvisoAlcance(admin: ReturnType<typeof createServiceClient>, userId: string): Promise<void> {
  try {
    const { data: pb } = await admin.from("perfil_busqueda").select("*").eq("user_id", userId).maybeSingle();
    const r = (pb ?? null) as Record<string, unknown> | null;
    const estado = estadoAvisoAlcance({ avisarAlcanceAt: (r?.avisar_alcance_at as string | null) ?? null, inmediatoBajaAt: (r?.inmediato_baja_at as string | null) ?? null, yaPreguntaAt: (r?.ya_pregunta_at as string | null) ?? null });
    if (estado !== "activo") return;
    const { data: fila } = await admin.from("inv_perfiles").select("donde, comunas").eq("user_id", userId).maybeSingle();
    const cambio = actualizacionAvisoAlcance({ estado, topeUF: await topeDeHoy(admin, userId), datos: { donde: (fila?.donde as string | null) ?? null, comunas: (fila?.comunas as string[] | null) ?? [] } });
    if (!cambio) return;
    const { error } = await admin.from("perfil_busqueda").update(cambio).eq("user_id", userId);
    if (error) throw new Error(`perfil_busqueda (tope del aviso): ${error.message}`);
  } catch (e) {
    captureApiError(e, { ruta: "POST /api/asesoria/mi-perfil", operacion: "tope-del-aviso", userId });
  }
}
