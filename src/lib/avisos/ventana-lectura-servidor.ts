// La ventana de los avisos desde el servidor (13-dic-2026; la regla, en ventana-lectura.ts). El `desde` es ahora − 21 días y
// no le pregunta nada a la base. La última lectura (el `scraped_at` más reciente de los usados activos, de venta o de
// arriendo: lo que escribe el lector de cada noche) se lee solo para /admin/operacion y las alertas: ~56 ms, recordada
// 5 minutos por instancia.
import type { SupabaseClient } from "@supabase/supabase-js";
import { desdeParaConsulta, fechaDeLectura, ventanaDeLectura, type VentanaLectura } from "./ventana-lectura";

const MEMORIA_MS = 5 * 60_000;
let memoria: { en: number; ultima: Date | null } | null = null;

/** El `scraped_at` más reciente de los usados activos (venta y arriendo). null si no se pudo leer. */
export async function leerUltimaLectura(admin: SupabaseClient): Promise<Date | null> {
  const { data, error } = await admin
    .from("scraped_properties").select("scraped_at")
    .in("type", ["venta", "arriendo"]).eq("condicion", "usado").eq("is_active", true).not("scraped_at", "is", null)
    .order("scraped_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return null;
  return fechaDeLectura((data as { scraped_at?: string } | null)?.scraped_at);
}

/** La ventana con la última lectura recordada 5 minutos (para /admin/operacion). */
export async function ventanaVigente(admin: SupabaseClient, ahora: Date = new Date()): Promise<VentanaLectura> {
  if (!memoria || ahora.getTime() - memoria.en > MEMORIA_MS) {
    const ultima = await leerUltimaLectura(admin).catch(() => null);
    memoria = { en: ahora.getTime(), ultima };
  }
  return ventanaDeLectura(memoria.ultima, ahora);
}

/** El `desde` vigente, como lo comparan las RPC: ahora − 21 días. No consulta la base (el cliente queda por la firma de los llamadores). */
export async function desdeVigente(_admin: SupabaseClient, ahora: Date = new Date()): Promise<string> {
  return desdeParaConsulta(ventanaDeLectura(null, ahora));
}
