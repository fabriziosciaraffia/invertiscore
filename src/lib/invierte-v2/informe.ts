// ─────────────────────────────────────────────────────────────────────────────
// LA PORTADA DEL INFORME Y EL FLUJO NUEVO (etapa 1 de Invierte con Franco, 18-nov-2026). Si la franja «Invierte con Franco» va
// (invierte-servidor.ts › invierteDelInforme decide eso, igual que hoy) y la persona tiene acceso y el depto es usado, la
// franja lleva al contacto del flujo nuevo (`flujoV2`). Si no, queda exactamente como hoy (Pronto).
// ─────────────────────────────────────────────────────────────────────────────
import type { InvierteInforme } from "@/lib/invierte/invierte-servidor";
import { condicionDeLinea } from "@/lib/invierte/invierte";
import { accesoInvierteV2 } from "./acceso-servidor";
import { destinoBoton, urlContacto } from "./destino";
import { createServiceClient } from "@/lib/supabase/service";

export async function conFlujoV2(invierte: InvierteInforme | null, user: { id?: string | null; email?: string | null } | null): Promise<InvierteInforme | null> {
  if (!invierte || !user) return invierte;
  const acceso = await accesoInvierteV2(user).catch(() => false);
  if (destinoBoton({ acceso, condicion: condicionDeLinea(invierte.depto.linea) }) !== "v2") return invierte;
  // INFORME DESPUÉS DE FIRMAR (06-dic-2026, Fabrizio): si el depto ya está en Mis deptos (la orden firmada lo eligió), la franja no ofrece
  // «Invertir con Franco» otra vez: dice «Ya está en Mis deptos» y lleva a ese depto. Sin dato (falla la consulta), la franja de siempre.
  const enMisDeptos = user.id ? await yaEnMisDeptos(user.id, invierte.depto.avisoId).catch(() => false) : false;
  return { ...invierte, flujoV2: urlContacto(invierte.depto.avisoId, "informe", invierte.depto.analysisId ?? null), enMisDeptos };
}

async function yaEnMisDeptos(userId: string, avisoId: string): Promise<boolean> {
  const { data, error } = await createServiceClient().from("inv_deptos").select("aviso_id").eq("user_id", userId).eq("aviso_id", avisoId).eq("estado", "elegido").limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}
