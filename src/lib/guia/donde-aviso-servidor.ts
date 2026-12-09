// ─────────────────────────────────────────────────────────────────────────────
// DÓNDE QUEDA UN DEPTO QUE NO DIO (textos del enlace, decisión de Fabrizio, 08-dic-2026). El pop-up «no da» y la tarjeta del
// semanal ya no llevan el enlace a la publicación: dicen la calle o el sector y el metro más cercano, con la misma frase que Franco
// usa en la conversación del depto («Queda en el sector Barrio Italia, Providencia, a 450 m del metro Santa Isabel.»;
// responder.ts › dondeQueda). Solo lee (el punto del aviso y su barrio guardado); nunca lee la ficha.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { cercaDeAviso } from "@/lib/explorar/lugar-servidor";
import { dondeQueda } from "@/lib/franco-conversa/depto/responder";

export async function dondeDeAviso(admin: SupabaseClient, avisoId: string, comuna: string | null): Promise<string | null> {
  const [cerca, lugar] = await Promise.all([
    cercaDeAviso(admin, avisoId).catch(() => null),
    comuna ? Promise.resolve(comuna) : admin.from("scraped_properties").select("comuna").eq("id", avisoId).order("id").limit(1)
      .then(({ data }) => ((data?.[0] as { comuna?: string | null } | undefined)?.comuna ?? null), () => null),
  ]);
  return lugar ? dondeQueda({ lugar, conCalle: false, cerca }) : null;
}

/** Los de una lista (la tarjeta del semanal de los que no dieron). Un error en uno lo deja sin frase, no rompe la página. */
export async function dondesDeAvisos(admin: SupabaseClient, avisos: readonly { avisoId: string; comuna: string | null }[]): Promise<Record<string, string>> {
  const pares = await Promise.all(avisos.map(async (a) => [a.avisoId, await dondeDeAviso(admin, a.avisoId, a.comuna).catch(() => null)] as const));
  const r: Record<string, string> = {};
  for (const [id, d] of pares) if (d) r[id] = d;
  return r;
}
