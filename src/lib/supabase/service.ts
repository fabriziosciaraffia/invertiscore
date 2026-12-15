// ─────────────────────────────────────────────────────────────────────────────
// Cliente Supabase con SERVICE ROLE, sin cookies.
//
// Para lecturas y escrituras del servidor que no dependen de la sesión de
// nadie: páginas ISR públicas (landing, comunas), rutas edge (OG), crons y
// helpers de acceso. Hasta el 07-sep-2026 el mismo `createClient(URL,
// SERVICE_ROLE)` vivía copiado en cuatro archivos; ahora vive acá.
//
// NUNCA importarlo desde un componente cliente ni desde una página que además
// lee `cookies()`: para lo que depende de la sesión está `./server` (SSR con
// cookies) y `./client` (browser con anon key).
//
// Sin caché de instancia a propósito: `createClient` es barato y una instancia
// por request evita compartir estado entre invocaciones en runtimes que
// reutilizan el proceso (Fluid Compute) y en edge.
// ─────────────────────────────────────────────────────────────────────────────

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * El mismo cliente, con CADA pedido fuera de la caché de datos de Next (15-dic-2026). En una ruta con
 * `dynamic = "force-dynamic"` y solo GET, Next 14.2 deja `revalidate = false` y guarda para siempre la respuesta de
 * todo `fetch` GET —también los de supabase-js—: la noche 1 del lector leyó once veces la misma lectura vacía de
 * `lectura_rutas` (01:00 UTC) y repitió las mismas 6 rutas. Lo usan los crons que leen su propio estado entre corridas.
 * No sirve para páginas ISR: un fetch sin caché las vuelve dinámicas.
 */
export function createServiceClientSinCache(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) } },
  );
}

export function createServiceClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}
