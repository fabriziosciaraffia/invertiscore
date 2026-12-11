// ─────────────────────────────────────────────────────────────────────────────
// LOS CÓDIGOS DE DEPTO, EN EL SERVIDOR (lib/explorar/codigo.ts; migración 20261213_codigos_deptos). Solo lee, con el service role:
// `deptos_avisos` y `deptos_codigos` tienen RLS sin políticas y nada de esto viaja al navegador salvo el número de cada aviso.
// · codigosDeAvisos: el número de cada aviso (la tarjeta, sus 3, la comparación, Mis deptos, el informe). Un aviso sin fila no tiene
//   código todavía (la noche lo sumó y el cron codigos-deptos aún no corre): queda fuera del resultado y la pantalla lo muestra sin él.
// · resolverCodigos: lo que la persona escribe en el chat («¿y el F-48213?»), por aviso_de_codigo (sigue la fusión y dice si sigue
//   publicado). Lo que se dice con eso lo arma franco-conversa/base/codigos-charla.ts. Un aviso publicado con la marca de precio bajo el
//   radio (11-dic-2026; avisos/precio-bajo-radio.ts) sale como no publicado: «Ese depto ya no está en el mapa.» (codigoConMarca).
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { esCodigo } from "@/lib/explorar/codigo";
import { metroCercano } from "@/lib/explorar/lugar";
import { codigoConMarca, type CodigoResuelto } from "@/lib/franco-conversa/base/codigos-charla";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Cuántos avisos por pedido (la tarjeta del mapa pide de a lo que se ve, como el lugar). */
export const MAX_CODIGOS_POR_PEDIDO = 40;

/** El código de cada aviso que lo tiene. Lanza si la lectura falla (quien llama decide si sigue sin códigos). */
export async function codigosDeAvisos(admin: SupabaseClient, ids: readonly string[]): Promise<Record<string, number>> {
  const validos = Array.from(new Set(ids.filter((id) => UUID.test(id)))).slice(0, 200);
  if (!validos.length) return {};
  const { data, error } = await admin.from("deptos_avisos").select("aviso_id, codigo").in("aviso_id", validos);
  if (error) throw new Error(`codigos: ${error.message}`);
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as Array<{ aviso_id: string; codigo: number }>) if (esCodigo(Number(r.codigo))) out[r.aviso_id] = Number(r.codigo);
  return out;
}

/** Cómo se nombra el lugar de un depto en lo que dice Franco: el metro a menos de 1 km sin «Metro» («La Moneda»), o la comuna. */
export function lugarDelDepto(lat: unknown, lng: unknown, comuna: unknown): string | null {
  const la = Number(lat), ln = Number(lng);
  const m = Number.isFinite(la) && Number.isFinite(ln) && lat != null && lng != null ? metroCercano(la, ln) : null;
  return m?.nombre ?? (typeof comuna === "string" && comuna.trim() ? comuna.trim() : null);
}

/** Lo que es cada código escrito: un depto publicado (con su lugar y su precio de hoy), uno que ya no está publicado o uno que no existe. */
export async function resolverCodigos(admin: SupabaseClient, nums: readonly number[]): Promise<CodigoResuelto[]> {
  return Promise.all(nums.filter(esCodigo).slice(0, 3).map(async (pedido): Promise<CodigoResuelto> => {
    const { data, error } = await admin.rpc("aviso_de_codigo", { c: pedido });
    if (error) throw new Error(`aviso_de_codigo: ${error.message}`);
    const r = ((data ?? []) as Array<{ codigo: number; aviso_id: string | null; fusionado_de: number | null; publicado: boolean }>)[0];
    if (!r) return { pedido, tipo: "no_existe" };
    const avisoId = r.aviso_id;
    const [{ data: sp }, { data: ae }] = avisoId
      ? await Promise.all([
          // Una fila por su id: va con orden y tope explícitos (tier LECTURA-PAGINADA).
          admin.from("scraped_properties").select("lat, lng, comuna, superficie_m2").eq("id", avisoId).order("id").limit(1).maybeSingle(),
          admin.from("avisos_evaluados").select("precio_uf, venta").eq("aviso_id", avisoId).maybeSingle(),
        ])
      : [{ data: null }, { data: null }];
    const s = (sp ?? null) as { lat?: unknown; lng?: unknown; comuna?: unknown; superficie_m2?: unknown } | null;
    const lugar = s ? lugarDelDepto(s.lat, s.lng, s.comuna) : null;
    const precio = Number((ae as { precio_uf?: unknown } | null)?.precio_uf);
    const precioUF = Number.isFinite(precio) && precio > 0 ? Math.round(precio) : null;
    if (!r.publicado || !avisoId) return { pedido, tipo: "no_publicado", codigo: r.codigo, lugar };
    const venta = ((ae as { venta?: unknown } | null)?.venta ?? null) as { precioM2UF?: number | null; n?: number | null } | null;
    return codigoConMarca({ pedido, tipo: "existe", codigo: r.codigo, avisoId, lugar, precioUF, fusionadoDe: r.fusionado_de ?? null }, { precioUF: Number.isFinite(precio) ? precio : null, m2: Number(s?.superficie_m2) || null, venta });
  }));
}
