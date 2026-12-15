import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { leerConversacion, leerHilo, leerUltimaDeQuien, lugarDeClave, MAPA } from "@/lib/franco-conversa/memoria/memoria-servidor";
import { debeRetomar, fraseRetomarMapa } from "@/lib/franco-conversa/memoria/recuerdo";
import { topeDeHoy } from "@/lib/asesoria/mi-perfil-servidor";

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/asesoria/conversacion?en=mapa|<clave del depto> (F · Franco recuerda entre visitas, 08-dic-2026). La conversación guardada de
// quien pregunta —con cuenta, la suya; si no, la de su dispositivo—: los últimos 30 turnos (ya filtrados por sinDatos al guardarse) y lo
// que había en pantalla tras el último. En el mapa, si pasaron más de 6 horas, la frase con que Franco retoma, armada por el código desde
// el recuerdo (recuerdo.ts › fraseRetomarMapa). En un depto la frase llega con su bienvenida (`en_depto`, en /api/asesoria/conversar).
// Solo para los dispositivos habilitados en /admin/asesoria, como conversar; a los demás, 404. Sin conversación: { conversacion: null }.
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const huella = huellaDeRequest(request);
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huella.dispositivo, userId: user?.id ?? null });
  if (!acceso.habilitada || !acceso.prueba) return NextResponse.json({ error: "no-existe" }, { status: 404 });
  const en = new URL(request.url).searchParams.get("en") ?? "mapa";
  // FRANCO TE LLEVA Y TE TRAE (08-dic-2026): el hilo es el del lugar (el mapa o ese depto); la clave solo elige entre las conversaciones
  // de quien pregunta (memoria-servidor.ts › deQuien), así que una clave ajena devuelve nada, nunca la de otro.
  const lugar = en === "mapa" ? MAPA : lugarDeClave(en);
  if (!lugar) return NextResponse.json({ error: "lugar" }, { status: 400 });
  const admin = createServiceClient();
  const quien = { userId: user?.id ?? null, disp: huella.dispositivo };
  const [conv, ultima] = await Promise.all([leerConversacion(admin, quien, lugar), leerUltimaDeQuien(admin, quien)]);
  if (!conv) return NextResponse.json({ conversacion: null, retomar: null }, { headers: { "Cache-Control": "no-store" } });
  const hilo = await leerHilo(admin, conv);
  // Lo que Franco recuerda de la persona viene del lugar donde habló último (el perfil o el tope pueden haber cambiado en un depto).
  const masNueva = ultima && ultima.id !== conv.id && Date.parse(ultima.actualizadaAt) > Date.parse(conv.actualizadaAt) ? ultima : null;
  if (hilo && masNueva?.estado) hilo.estado = masNueva.estado;
  // En el mapa, la frase de retomar sabe si lo último fue en un depto (su conversación es otra).
  const rm = masNueva?.origen === "depto" && masNueva.recuerdo.mapa?.depto ? { ...conv.recuerdo.mapa, depto: masNueva.recuerdo.mapa.depto, enDepto: true } : conv.recuerdo.mapa;
  // El tope del saludo es el de HOY, el mismo de Mi perfil (decisión de Fabrizio al aprobar el paso 5, 15-dic-2026): el guardado en el
  // recuerdo es el de otro día, con otro mercado («UF 3.760» contra «UF 3.750»). Sin cuenta no hay página con qué discrepar: queda el guardado.
  const toca = lugar.origen === "mapa" && debeRetomar(masNueva?.actualizadaAt ?? conv.actualizadaAt);
  const rmHoy = toca && user && rm?.tope ? { ...rm, tope: await topeDeHoy(admin, user.id) } : rm;
  const retomar = toca ? fraseRetomarMapa(rmHoy) : null;
  return NextResponse.json({ conversacion: hilo, retomar }, { headers: { "Cache-Control": "no-store" } });
}
