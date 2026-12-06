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
import { plazoMascara } from "./base/tope";
import { filaDeConversacion, perfilTopeDeFila, type PerfilConversacion } from "./base/perfil-guardado";

export async function guardarPerfilConversacion(admin: SupabaseClient, userId: string, p: PerfilConversacion, o: { esPrueba: boolean }): Promise<void> {
  const [cfg, pre, { data: previo }] = await Promise.all([
    leerConfigGuia(admin), leerPreaprobacion(admin, userId), admin.from("inv_perfiles").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  const mercado = { tasaPct: cfg.tasa, uf: cfg.uf };
  const aprob = aprobadaVigente(pre.doc, hoyChile());
  const enRevision = pre.estado === "en_revision" || pre.otra?.estado === "en_revision";
  const dicho = p.preaprobado ?? ((previo?.preaprobado as PerfilConversacion["preaprobado"]) || "no");
  const docs = aprob || enRevision ? preaprobadoSegunDocumentos({ aprobada: !!aprob, enRevision }, dicho) : null;
  const junto = { ...perfilTopeDeFila(previo as Record<string, unknown> | null), ...p };
  const aprobadaTopeUF = aprob ? topeConAprobada({
    preaprobado: "tengo", pieTiene: (junto.pieUF ?? 0) > 0 ? "si" : "no", pieUF: junto.pieUF ?? 0, rentaCLP: junto.rentaCLP ?? null,
    otrasCuotasCLP: junto.deudasCLP ?? 0, noDiceRenta: junto.rentaCLP == null, plazoAnios: plazoMascara(junto.edad), tipoRenta: junto.tipoRenta ?? "contrato",
  }, aprob, mercado) : null;
  const { fila } = filaDeConversacion(userId, p, (previo as Record<string, unknown> | null) ?? null, mercado, { esPrueba: o.esPrueba, aprobadaTopeUF, preaprobadoDocs: docs });
  const { error } = await admin.from("inv_perfiles").upsert(fila, { onConflict: "user_id" });
  if (error) throw new Error(`inv_perfiles (conversación): ${error.message}`);
}
