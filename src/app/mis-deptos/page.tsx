import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { MIS_DEPTOS_COPY, URL_MIS_DEPTOS } from "@/lib/mis-deptos/mis-deptos";
import { accesoMisDeptos, leerMisDeptos } from "@/lib/mis-deptos/mis-deptos-servidor";
import { VistaMisDeptos } from "./vista";

// ─────────────────────────────────────────────────────────────────────────────
// /mis-deptos (15-dic-2026; láminas 21 y 21a). Fuera de /invierte, con su propia puerta: sin sesión pide entrar y vuelve; sin acceso
// (el interruptor `config.mis_deptos_modo`, o nada que mostrar), 404. No mira el interruptor de Invierte con Franco.
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: MIS_DEPTOS_COPY.titulo, robots: { index: false, follow: false } };

export default async function MisDeptosPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(URL_MIS_DEPTOS)}`);
  const admin = createServiceClient();
  if (!(await accesoMisDeptos(admin, user))) notFound();
  const filas = await leerMisDeptos(admin, user.id);
  if (!filas.length) notFound();
  return <VistaMisDeptos filas={filas} />;
}
