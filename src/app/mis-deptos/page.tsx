import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { MIS_DEPTOS_COPY, PARAM_COMPARAR, PARAM_MARCAR, URL_MIS_DEPTOS } from "@/lib/mis-deptos/mis-deptos";
import { filasAComparar, idsCompararMis } from "@/lib/mis-deptos/comparar-mis";
import { accesoMisDeptos, leerMisDeptos } from "@/lib/mis-deptos/mis-deptos-servidor";
import { VistaMisDeptos } from "./vista";

// ─────────────────────────────────────────────────────────────────────────────
// /mis-deptos (15-dic-2026; láminas 21 y 21a). Fuera de /invierte, con su propia puerta: sin sesión pide entrar y vuelve; sin acceso
// (el interruptor `config.mis_deptos_modo`, o nada que mostrar), 404. No mira el interruptor de Invierte con Franco.
// ─────────────────────────────────────────────────────────────────────────────
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: MIS_DEPTOS_COPY.titulo, robots: { index: false, follow: false } };

export default async function MisDeptosPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent(URL_MIS_DEPTOS)}`);
  const admin = createServiceClient();
  if (!(await accesoMisDeptos(admin, user))) notFound();
  const filas = await leerMisDeptos(admin, user.id);
  if (!filas.length) notFound();
  // La comparación (lámina 15a): los informes de la dirección, solo los de la persona y de una modalidad; con menos de dos, la lista.
  const pedido = searchParams[PARAM_COMPARAR];
  // «Agregar otro depto» (lámina 25a): la lista con los de la comparación ya marcados (los mismos filtros que la comparación).
  if (pedido == null) return <VistaMisDeptos filas={filas} marcar={filasAComparar(filas, idsCompararMis(searchParams[PARAM_MARCAR])).map((f) => f.avisoId)} />;
  const comparar = filasAComparar(filas, idsCompararMis(pedido));
  if (!comparar.length) redirect(URL_MIS_DEPTOS);
  return <VistaMisDeptos filas={filas} comparar={comparar} />;
}
