// ─────────────────────────────────────────────────────────────────────────────
// GUARDAR EL PERFIL DE LA CONVERSACIÓN (06-dic-2026): lee la fila de antes, la UF y la tasa del día y la preaprobación de inv_documentos
// (la fuente de verdad, puente-perfil.ts), arma la fila con `filaDeConversacion` (puro) y hace upsert en inv_perfiles. La usan el alta
// (alta-servidor.ts › guardarAsesoria), la ruta de la conversación con sesión y la hoja de la firma (firmar-depto). Lo fija el tier
// FRANCO-BASE §27.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { leerPreaprobacion } from "@/lib/invierte-v2/preaprobacion-servidor";
import { hoyChile } from "@/lib/invierte-v2/preaprobacion";
import { aprobadaVigente, preaprobadoSegunDocumentos, topeConAprobada } from "@/lib/invierte-v2/puente-perfil";
import { filaDeConversacion, perfilParaAprobada, perfilTopeDeFila, type DatoAfinar, type PerfilConversacion } from "./base/perfil-guardado";

/** `afinado` (paso 5, 15-dic-2026): los datos que la persona cambió en Mi perfil; quedan con su hora para que Franco los vuelva a sembrar. */
export async function guardarPerfilConversacion(admin: SupabaseClient, userId: string, p: PerfilConversacion, o: { esPrueba: boolean; afinado?: readonly DatoAfinar[] }): Promise<void> {
  const [cfg, pre, { data: previo }] = await Promise.all([
    leerConfigGuia(admin), leerPreaprobacion(admin, userId), admin.from("inv_perfiles").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  const mercado = { tasaPct: cfg.tasa, uf: cfg.uf };
  const aprob = aprobadaVigente(pre.doc, hoyChile());
  const enRevision = pre.estado === "en_revision" || pre.otra?.estado === "en_revision";
  const dicho = p.preaprobado ?? ((previo?.preaprobado as PerfilConversacion["preaprobado"]) || "no");
  const docs = aprob || enRevision ? preaprobadoSegunDocumentos({ aprobada: !!aprob, enRevision }, dicho) : null;
  const junto = { ...perfilTopeDeFila(previo as Record<string, unknown> | null), ...p };
  if (p.compraSolo && p.renta2CLP == null) { delete junto.renta2CLP; delete junto.tipoRenta2; }
  const aprobadaTopeUF = aprob ? topeConAprobada(perfilParaAprobada(junto), aprob, mercado) : null;
  const { fila } = filaDeConversacion(userId, p, (previo as Record<string, unknown> | null) ?? null, mercado, { esPrueba: o.esPrueba, aprobadaTopeUF, preaprobadoDocs: docs, afinado: o.afinado });
  const { error } = await admin.from("inv_perfiles").upsert(fila, { onConflict: "user_id" });
  if (error) throw new Error(`inv_perfiles (conversación): ${error.message}`);
}
