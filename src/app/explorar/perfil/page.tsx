import { redirect } from "next/navigation";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { huellaDeCabeceras } from "@/lib/regalo-alta-servidor";
import { miPerfilDe } from "@/lib/asesoria/mi-perfil-servidor";
import { MI_PERFIL_COPY } from "@/lib/asesoria/mi-perfil";
import { VistaMiPerfil } from "./vista";

// ─────────────────────────────────────────────────────────────────────────────
// /explorar/perfil · MI PERFIL DE INVERSIÓN (asesoría e2, lámina MovilLimpio, 30-nov-2026). Con cuenta, la asesoría habilitada y un
// perfil de la asesoría guardado; si no, al mapa. Desde el 15-dic-2026 (láminas 16, 16a y 16b) basta una fila de perfil, aunque esté
// a medias: sin tipo de perfil ni aporte entra igual. No toca /perfil (el de la cuenta) ni /invierte/perfil (Invierte con Franco).
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: MI_PERFIL_COPY.titulo, robots: { index: false, follow: false } };

export default async function MiPerfilPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/explorar");
  const m = await miPerfilDe({ userId: user.id, dispositivoHash: huellaDeCabeceras(headers()).dispositivo });
  if (!m) redirect("/explorar");
  return <VistaMiPerfil m={m} />;
}
