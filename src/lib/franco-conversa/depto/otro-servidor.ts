// ─────────────────────────────────────────────────────────────────────────────
// A QUÉ OTRO DEPTO SE REFIERE (Franco dentro del depto, parte 3, 06-dic-2026). Los candidatos son SOLO los deptos que la persona tiene
// abiertos (sus informes de renta larga que salieron de un aviso y sus deptos de Mis deptos) y los del mapa que ya vio en ESTA conversación
// (los ids del estado: los 3, las tarjetas abiertas, el depto abierto y los 3 de antes). Nunca el universo entero: el universo solo pone la
// comuna de un id que ya está en la lista. El elegido se abre con datosDelDepto, que verifica el dueño: si no es suyo, solo su tarjeta.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Candidato } from "@/lib/asesoria/aporte";
import type { EstadoConversacion } from "@/lib/franco-conversa/base/estado";
import { avisoDelInforme } from "@/lib/guia/publicacion-portada";
import type { CandidatoOtro } from "./comparar";

export async function candidatosOtro(admin: SupabaseClient, userId: string | null, e: EstadoConversacion, universo: readonly Candidato[]): Promise<CandidatoOtro[]> {
  const out: CandidatoOtro[] = [];
  const vistos = new Set<string>();
  const comunaDe = (id: string) => universo.find((c) => c.id === id)?.comuna ?? null;
  if (userId) {
    const [{ data: inv }, { data: an }] = await Promise.all([
      admin.from("inv_deptos").select("aviso_id").eq("user_id", userId).eq("estado", "elegido"),
      admin.from("analisis").select("id, comuna, input_data, tipo_analisis").eq("user_id", userId).order("created_at", { ascending: false }).limit(60),
    ]);
    const dirDe = new Map<string, { comuna: string | null; calle: string | null; precioUF: number | null }>();
    for (const f of (an ?? []) as Array<{ id: string; comuna: string | null; input_data: unknown; tipo_analisis: string | null }>) {
      if (f.tipo_analisis === "short-term") continue;
      const aviso = avisoDelInforme(f.input_data);
      if (!aviso) continue; // solo los informes de un aviso cuentan como «deptos abiertos» de la conversación
      const dir = typeof (f.input_data as { direccion?: unknown } | null)?.direccion === "string" ? ((f.input_data as { direccion: string }).direccion) : null;
      const precio = (f.input_data as { precio?: unknown } | null)?.precio;
      const precioUF = typeof precio === "number" && Number.isFinite(precio) && precio > 0 ? precio : null;
      if (!dirDe.has(aviso)) dirDe.set(aviso, { comuna: f.comuna, calle: dir, precioUF });
      if (vistos.has(aviso)) continue;
      vistos.add(aviso);
      out.push({ ref: { analisis: f.id }, avisoId: aviso, comuna: f.comuna ?? comunaDe(aviso), calle: dir, abierto: true, precioUF });
    }
    for (const f of (inv ?? []) as Array<{ aviso_id: string }>) {
      // Un aviso con informe y en Mis deptos: Mis deptos (la página usa la corrida de su informe).
      const i = out.findIndex((c) => c.avisoId === f.aviso_id);
      const d = dirDe.get(f.aviso_id);
      const c: CandidatoOtro = { ref: { aviso: f.aviso_id }, avisoId: f.aviso_id, comuna: d?.comuna ?? comunaDe(f.aviso_id), calle: d?.calle ?? null, abierto: true, precioUF: d?.precioUF ?? null };
      if (i >= 0) out[i] = c; else { out.push(c); vistos.add(f.aviso_id); }
    }
  }
  const m = e.mirando;
  const ids = [...m.tres, ...m.tarjetasAbiertas, ...(m.deptoAbierto ? [m.deptoAbierto] : []), ...(m.tresAntes?.ids ?? [])];
  for (const id of ids) {
    if (!/^[0-9a-f-]{36}$/i.test(id) || vistos.has(id)) continue;
    vistos.add(id);
    out.push({ ref: { aviso: id }, avisoId: id, comuna: comunaDe(id), calle: null, abierto: false });
  }
  return out.slice(0, 40);
}
