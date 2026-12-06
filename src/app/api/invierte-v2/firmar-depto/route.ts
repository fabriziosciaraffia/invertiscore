import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { waitUntil } from "@vercel/functions";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiError } from "@/lib/observabilidad";
import { capturarServidor } from "@/lib/posthog-servidor";
import { EVENTOS_INV2 } from "@/lib/invierte-v2/flujo";
import { deptoDeEntrada, firmar, guardarContacto, leerPersona, ordenVigenteDe } from "@/lib/invierte-v2/servidor";
import { sumarDepto, vistaSumar } from "@/lib/invierte-v2/base-servidor";
import { leerPerfilInv } from "@/lib/invierte-v2/perfil-servidor";
import { contactoDeAsesoria } from "@/lib/invierte-v2/asesoria";
import { deptoDeLinea } from "@/lib/invierte-v2/orden";
import { esAvisoId } from "@/lib/invierte-v2/destino";
import { DEPS_FIRMA, NO_EXISTE, contextoDe, personaConAcceso } from "@/lib/invierte-v2/rutas";
import { chequearPublicacionInvierte } from "@/lib/invierte-v2/carril-servidor";
import { lecturaDe } from "@/lib/invierte-v2/lectura-franco-servidor";
import { validarFirmaChat, type EstadoFirmaChat, type SumadoChat } from "@/lib/invierte-v2/firma-chat";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validarPerfilConversacion } from "@/lib/franco-conversa/base/perfil-guardado";
import { guardarPerfilConversacion } from "@/lib/franco-conversa/perfil-servidor";
import { esCuentaDePrueba } from "@/lib/meta/servidor";

// ─────────────────────────────────────────────────────────────────────────────
// /api/invierte-v2/firmar-depto («Invertir con Franco» desde la conversación, las dos puertas de un depto, 04-dic-2026; lámina B).
//   GET ?avisoId=…  lo que la hoja necesita: si ya firmó, si el depto ya está en Mis deptos, si tiene el perfil de la asesoría, el
//                   WhatsApp que ya dio y el depto de la cláusula 1.
//   POST { avisoId, soloSumar: true }  quien ya firmó: el depto queda en Mis deptos (sin hoja).
//   POST { avisoId, nombres, apellidos, rut, whatsapp, acepto, leyoHastaElFinal, version }  la hoja: guarda el contacto (el pie sale
//        del perfil de la asesoría, la urgencia queda vacía), firma la orden vigente con `firmar` —la de siempre, con su PDF y su
//        copia— y suma el depto con `sumarDepto`. Sin perfil guardado, guarda el que trae la conversación (`conversacion`, 06-dic-2026);
//        409 solo si no hay ninguno.
// Sin sesión o sin acceso: 404. No toca el texto de la orden ni el cobro: los detalles se abren gratis por la regla que ya existe
// (`verGratisInvierte`). Lo fija el tier FRANCO-BASE §10.
// ─────────────────────────────────────────────────────────────────────────────

export const maxDuration = 180;

async function sumar(admin: SupabaseClient, user: { id: string; email: string | null }, avisoId: string, request: Request): Promise<SumadoChat> {
  const r = await sumarDepto(admin, user, avisoId, null, "mapa", contextoDe(request));
  if (r.ok) return r.ya ? "ya" : "si";
  return r.error === "fuera" ? "fuera" : r.error === "maximo" ? "maximo" : "otro";
}

export async function GET(request: Request) {
  const user = await personaConAcceso();
  if (!user) return NO_EXISTE();
  const avisoId = new URL(request.url).searchParams.get("avisoId");
  if (!esAvisoId(avisoId)) return NextResponse.json({ error: "depto" }, { status: 400 });
  const admin = createServiceClient();
  const [orden, persona, perfil, aviso, vista] = await Promise.all([
    ordenVigenteDe(admin, user.id), leerPersona(admin, user.id), leerPerfilInv(admin, user.id), deptoDeEntrada(admin, avisoId), vistaSumar(admin, user.id, avisoId),
  ]);
  if (!aviso) return NextResponse.json({ error: "depto" }, { status: 404 });
  const estado: EstadoFirmaChat = {
    // Cualquier perfil sirve para firmar (06-dic-2026): el de la asesoría, el de la conversación o el de Invierte; la hoja solo usa el pie.
    firmo: !!orden, enMisDeptos: vista.estado === "ya", conPerfil: !!perfil,
    whatsapp: persona?.whatsapp ?? "", deptoCorto: deptoDeLinea(aviso.linea),
  };
  return NextResponse.json(estado, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const user = await personaConAcceso();
  if (!user) return NO_EXISTE();
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const avisoId = b?.avisoId;
  if (!esAvisoId(avisoId)) return NextResponse.json({ error: "depto" }, { status: 400 });
  const admin = createServiceClient();
  const quien = { id: user.id, email: user.email ?? null };
  try {
    if (b?.soloSumar === true) {
      if (!(await ordenVigenteDe(admin, user.id))) return NextResponse.json({ error: "sin-orden" }, { status: 409 });
      return NextResponse.json({ ok: true, sumado: await sumar(admin, quien, avisoId, request) }, { headers: { "Cache-Control": "no-store" } });
    }
    const v = validarFirmaChat(b);
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
    const [guardado, aviso] = await Promise.all([leerPerfilInv(admin, user.id), deptoDeEntrada(admin, avisoId)]);
    if (!aviso) return NextResponse.json({ error: "depto" }, { status: 404 });
    // SIN PERFIL GUARDADO (06-dic-2026, decisión de Fabrizio: «Invertir con Franco no puede caer al perfil de dos pasos»): lo que sabe la
    // conversación se guarda acá mismo y se firma. El objetivo y el aporte no se piden: quedan pendientes para Mis deptos. 409 solo si
    // tampoco la conversación sabe nada (la conversación pide el pie o la renta antes de ofrecer la firma).
    let perfil = guardado;
    const conv = guardado ? null : validarPerfilConversacion(b?.conversacion);
    if (conv) {
      await guardarPerfilConversacion(admin, user.id, conv, { esPrueba: await esCuentaDePrueba(admin, user.id, user.email ?? null).catch(() => false) });
      perfil = await leerPerfilInv(admin, user.id);
    }
    if (!perfil) return NextResponse.json({ error: "sin-perfil" }, { status: 409 });
    const { pie } = contactoDeAsesoria({ preaprobado: perfil.preaprobado, topePieUF: perfil.topePieUF, pieTiene: perfil.pieTiene }, aviso.precioUF);
    const ctx = contextoDe(request);
    const c = await guardarContacto(admin, quien, { avisoId, origen: "explorar", urgencia: null, sinUrgencia: true, pie, whatsapp: v.pedido.whatsapp, permiso: true }, ctx, null);
    if (!c.ok) return NextResponse.json({ error: c.error }, { status: c.error === "depto" ? 404 : 500 });
    const r = await firmar(admin, quien, v.pedido.firma, ctx, DEPS_FIRMA);
    if (!r.ok) {
      if (r.error === "guardar") captureApiError(new Error("inv2: firma no guardada"), { ruta: "/api/invierte-v2/firmar-depto", operacion: "firmar", userId: user.id });
      return NextResponse.json({ error: r.error }, { status: r.error === "depto" ? 404 : r.error === "sin-correo" ? 400 : 500 });
    }
    if (!r.yaFirmada) {
      // Igual que la firma de siempre: la publicación del depto se lee por el carril de Invierte y se escribe «Lo que ve Franco».
      waitUntil((async () => {
        await chequearPublicacionInvierte(admin, { avisoId, userId: user.id, origen: "firma" }).catch(() => undefined);
        if (process.env.ANTHROPIC_API_KEY) await lecturaDe(admin, new Anthropic(), avisoId).catch(() => undefined);
      })());
      await capturarServidor({ event: EVENTOS_INV2.firma, distinctId: user.id, correo: user.email ?? null, properties: { aviso_id: avisoId, version: v.pedido.firma.version, pdf: r.pdf, copia: r.copia, desde: "conversacion" } }).catch(() => false);
    }
    if (!r.pdf || !r.copia) captureApiError(new Error(`inv2: orden incompleta (pdf ${r.pdf}, copia ${r.copia}${r.motivoCopia ? `: ${r.motivoCopia}` : ""})`), { ruta: "/api/invierte-v2/firmar-depto", operacion: "completar", userId: user.id, extra: { ordenId: r.ordenId, motivoCopia: r.motivoCopia } });
    return NextResponse.json({ ok: true, sumado: await sumar(admin, quien, avisoId, request) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    captureApiError(e, { ruta: "/api/invierte-v2/firmar-depto", operacion: "firmar", userId: user.id });
    return NextResponse.json({ error: "interno" }, { status: 500 });
  }
}
