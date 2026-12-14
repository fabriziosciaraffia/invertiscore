// ─────────────────────────────────────────────────────────────────────────────
// LO QUE `decidir` NECESITA DEL SERVIDOR (base de la conversación, parte 2, 03-dic-2026): el universo de la asesoría (en memoria, el mismo
// del chat), la UF y la tasa DEL DÍA (config `uf_value` y `tasa_hipotecaria`, que actualiza el cron del mercado: nunca una UF fija) y los
// segundos del punto muerto (config `franco_punto_muerto_s`; sin la clave, 40). Los nuevos con pie en cuotas van vacíos mientras el mapa
// no los muestre (PROYECTOS_VISIBLE = false en mapa-todos.ts; cuando se prendan, se cargan acá): Franco no ofrece lo que la persona no puede ver. Lo fija el tier FRANCO-BASE §8.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { universoRapido } from "./datos-servidor";
import type { Ctx } from "./base/decidir";
import { CLAVE_PUNTO_MUERTO, puntoMuertoS } from "./base/supuestos";

/** El universo frío tarda unos 5 s; la conversación no puede decidir sin él, así que espera más que el chat de antes. */
export const PLAZO_UNIVERSO_CONVERSAR_MS = 7000;

async function aTiempo<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p.catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), ms))]);
}

export async function leerPuntoMuerto(admin: SupabaseClient): Promise<number> {
  const { data } = await admin.from("config").select("value").eq("key", CLAVE_PUNTO_MUERTO).maybeSingle();
  return puntoMuertoS((data as { value?: unknown } | null)?.value);
}

/** El contexto de `decidir`. Lanza si no hay UF del día o si el universo no llega a tiempo (la ruta responde 503 y la pantalla repite sola dos veces, conversacion.tsx › reintentaConversar; el universo sigue cargando en
 *  la instancia, así que el reintento lo encuentra en camino o listo). */
export async function ctxConversacion(admin: SupabaseClient, regla = false): Promise<Ctx> {
  const [cfg, s, universo] = await Promise.all([leerConfigGuia(admin), leerPuntoMuerto(admin), aTiempo(universoRapido(regla), PLAZO_UNIVERSO_CONVERSAR_MS)]);
  if (!universo) throw new Error("universo a destiempo");
  // `regla` solo cuando vale (tanda 4): sin ella el contexto es byte a byte el de hoy.
  return { universo, uf: cfg.uf, tasaPct: cfg.tasa, puntoMuertoS: s, nuevos: [], ...(regla ? { regla: true } : {}) };
}
