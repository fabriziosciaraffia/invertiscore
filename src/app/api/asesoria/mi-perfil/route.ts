import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { huellaDeRequest } from "@/lib/regalo-alta-servidor";
import { accesoAsesoriaDe } from "@/lib/asesoria/acceso-servidor";
import { tienePerfilInversion } from "@/lib/asesoria/mi-perfil-servidor";

// GET /api/asesoria/mi-perfil (asesoría e2, 30-nov-2026): ¿el menú de la cuenta lleva «Mi perfil de inversión»? Solo con la asesoría
// habilitada y un perfil de la asesoría guardado. Sin sesión, «no», sin error: el header la consulta una vez por sesión del navegador.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ tiene: false }, { headers: { "Cache-Control": "no-store" } });
  const acceso = await accesoAsesoriaDe({ dispositivoHash: huellaDeRequest(request).dispositivo, userId: user.id });
  const tiene = acceso.habilitada ? await tienePerfilInversion(createServiceClient(), user.id).catch(() => false) : false;
  return NextResponse.json({ tiene }, { headers: { "Cache-Control": "no-store" } });
}
