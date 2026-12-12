// La ventana vigente desde la base (12-dic-2026; la regla, en ventana-lectura.ts). La última lectura es el `scraped_at`
// más reciente de los usados en venta activos —lo que escribe la lectura de cada noche—: ~35 ms, recordado 5 minutos por
// instancia. Si no se puede leer, la ventana es la de siempre (7 días): la protección nunca rompe una página.
import type { SupabaseClient } from "@supabase/supabase-js";
import { desdeParaConsulta, fechaDeLectura, lineaDeLectura, ventanaDeLectura, type VentanaLectura } from "./ventana-lectura";

const MEMORIA_MS = 5 * 60_000;
let memoria: { en: number; ultima: Date | null } | null = null;

/** El `scraped_at` más reciente de la lectura de usados en venta. null si no se pudo leer. */
export async function leerUltimaLectura(admin: SupabaseClient): Promise<Date | null> {
  const { data, error } = await admin
    .from("scraped_properties").select("scraped_at")
    .eq("type", "venta").eq("condicion", "usado").eq("is_active", true).not("scraped_at", "is", null)
    .order("scraped_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return null;
  return fechaDeLectura((data as { scraped_at?: string } | null)?.scraped_at);
}

/** La ventana vigente, con la última lectura recordada 5 minutos. */
export async function ventanaVigente(admin: SupabaseClient, ahora: Date = new Date()): Promise<VentanaLectura> {
  if (!memoria || ahora.getTime() - memoria.en > MEMORIA_MS) {
    const ultima = await leerUltimaLectura(admin).catch(() => null);
    memoria = { en: ahora.getTime(), ultima };
  }
  return ventanaDeLectura(memoria.ultima, ahora);
}

/** El `desde` vigente, como lo comparan las RPC. */
export async function desdeVigente(admin: SupabaseClient, ahora: Date = new Date()): Promise<string> {
  return desdeParaConsulta(await ventanaVigente(admin, ahora));
}

/** La línea visible de la ventana vigente, o null. Nunca lanza: sin poder leer, no hay línea. */
export async function lineaVigente(ahora: Date = new Date()): Promise<string | null> {
  try {
    const { createServiceClient } = await import("@/lib/supabase/service");
    return lineaDeLectura(await ventanaVigente(createServiceClient(), ahora));
  } catch {
    return null;
  }
}
