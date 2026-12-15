// ─────────────────────────────────────────────────────────────────────────────
// EL AVISO DEL `?a=`, EN EL SERVIDOR (15-dic-2026; abrir-aviso.ts tiene la regla). Solo sin enlace compartido (ése tiene su propia
// lectura, compartidoDe). Lee la base, nunca la ficha de la fuente: no gasta el cupo de lecturas del mapa.
//   · ¿Salió del mapa? fichaCompartida sin veredicto: despublicado, o sin evaluación (null).
//   · Si salió y hay cuenta: el informe más reciente que la persona tiene de ese aviso, en la modalidad del mapa.
//   · La línea del depto, para los parecidos: la de la ficha; si el aviso ya no tiene evaluación (un despublicado sale de
//     avisos_evaluados y con eso pierde su precio), la del informe, con las coordenadas del aviso si siguen en la base; sin informe, la
//     de la fila guardada del aviso (comuna, tipología, m², coordenadas y precio; solo lectura, 15-dic-2026).
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { tipologiaDe } from "@/lib/lo-que-sigue/perfil";
import { fichaCompartida } from "./compartir-servidor";
import type { DeptoCompartido } from "./compartir";
import { compartidoDeUrl, esAvisoId } from "./enlace-compartido";
import { hrefInforme, type AvisoDelEnlace } from "./abrir-aviso";
import { deptoDeFilaGuardada, type FilaGuardadaAviso } from "./fila-guardada";

export async function avisoDelEnlace(admin: SupabaseClient, sp: URLSearchParams, userId: string | null, modalidad: "ltr" | "str"): Promise<AvisoDelEnlace | null> {
  if (compartidoDeUrl(sp)) return null;
  const a = sp.get("a");
  if (!esAvisoId(a)) return null;
  const avisoId = a.toLowerCase();
  const f = await fichaCompartida(admin, avisoId, modalidad, { veredicto: false }).catch(() => undefined);
  // Si la lectura falló, no se afirma nada: el mapa hace lo de siempre (abre el pin si está, o limpia la selección).
  if (f === undefined) return null;
  const fuera = !f || f.estado === "despublicado";
  if (!fuera) return { avisoId, fuera: false, depto: null, informe: null };
  const inf = userId ? await informeDe(admin, userId, avisoId, modalidad).catch(() => null) : null;
  const depto = f?.depto ?? (inf ? await deptoDelInforme(admin, avisoId, inf.input).catch(() => null) : null) ?? (await deptoGuardado(admin, avisoId).catch(() => null));
  return { avisoId, fuera: true, depto, informe: inf ? { id: inf.id, href: inf.href } : null };
}

async function informeDe(admin: SupabaseClient, userId: string, avisoId: string, modalidad: "ltr" | "str"): Promise<{ id: string; href: string; input: Record<string, unknown> } | null> {
  const { data } = await admin.from("analisis").select("id, input_data")
    .eq("user_id", userId).eq("tipo_analisis", modalidad === "str" ? "short-term" : "long-term").eq("input_data->origenAviso->>avisoId", avisoId)
    .order("created_at", { ascending: false }).limit(1);
  const fila = data?.[0] as { id?: string; input_data?: Record<string, unknown> | null } | undefined;
  return fila?.id ? { id: fila.id, href: hrefInforme(fila.id, modalidad), input: fila.input_data ?? {} } : null;
}

/** La línea del depto desde la fila guardada del aviso (sin informe). Solo lectura; la UF del día para un precio en pesos. */
async function deptoGuardado(admin: SupabaseClient, avisoId: string): Promise<DeptoCompartido | null> {
  const [{ data }, cfg] = await Promise.all([
    admin.from("scraped_properties").select("comuna, dormitorios, banos, superficie_m2, precio, moneda, lat, lng").eq("id", avisoId).order("id").limit(1).maybeSingle(),
    admin.from("config").select("value").eq("key", "uf_value").maybeSingle(),
  ]);
  const uf = Number((cfg.data as { value?: unknown } | null)?.value);
  return deptoDeFilaGuardada(data as FilaGuardadaAviso | null, Number.isFinite(uf) && uf > 0 ? uf : null);
}

/** La línea del depto desde el informe (precio en UF, comuna, dormitorios, baños, superficie) y las coordenadas del aviso. */
async function deptoDelInforme(admin: SupabaseClient, avisoId: string, i: Record<string, unknown>): Promise<DeptoCompartido | null> {
  const num = (v: unknown) => (typeof v === "number" ? v : Number(v));
  const precio = num(i.precio), comuna = typeof i.comuna === "string" ? i.comuna : null;
  if (!comuna || !(precio > 0)) return null;
  const { data } = await admin.from("scraped_properties").select("lat, lng").eq("id", avisoId).order("id").limit(1).maybeSingle();
  const c = data as { lat?: unknown; lng?: unknown } | null;
  const dorm = Math.max(0, Math.round(num(i.dormitorios) || 0));
  const lat = c?.lat != null ? Number(c.lat) : null, lng = c?.lng != null ? Number(c.lng) : null;
  return { comuna, tipologia: tipologiaDe(dorm, i.banos), m2: Math.round(num(i.superficie) || 0), precioUF: Math.round(precio), dormitorios: dorm, lat, lng };
}
