// ─────────────────────────────────────────────────────────────────────────────
// EL APORTE DEL PERFIL PARA EL GRIS DE LA REGLA (tanda 3, 13-dic-2026; regla-comprar/tarjeta.ts › grisPorAporte). Solo lee.
//   · `aporteDelPerfil`: lo que la persona dijo que pondría al mes (`inv_perfiles.aporte_mensual_clp`). null sin perfil o con el aporte
//     libre («Seguir» en la buena noticia): sin aporte no hay grises.
//   · `grisesAlPlazoDelPerfil`: con un plazo del perfil menor que 30, la tarjeta del mapa muestra lo que se pone al mes a ESE plazo (con
//     pie 20 %: flujo-plazo-servidor.ts). Para que el pin y su tarjeta digan lo mismo, el servidor arma la lista de los Comprar de la regla
//     en que se pone más que el aporte a ese plazo, con las mismas columnas que lee la tarjeta. Paginado por el corte de mil de PostgREST.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { COLUMNA_FLUJO_PLAZO } from "@/lib/explorar/flujo-plazo-servidor";
import { reportarFalloQuery } from "@/lib/observabilidad";

export async function aporteDelPerfil(admin: SupabaseClient, userId: string): Promise<number | null> {
  const { data, error } = await admin.from("inv_perfiles").select("tipo_perfil, aporte_mensual_clp").eq("user_id", userId).maybeSingle();
  reportarFalloQuery(error, { ruta: "lib/regla-comprar/perfil", operacion: "aporte", userId });
  if (!data?.tipo_perfil || data.aporte_mensual_clp == null) return null;
  const a = Number(data.aporte_mensual_clp);
  return Number.isFinite(a) && a >= 0 ? a : null;
}

/** Cuántas páginas de mil lee como mucho: los Comprar de la regla son ~4.000. */
const MAX_PAGINAS = 6;

export async function grisesAlPlazoDelPerfil(admin: SupabaseClient, plazo: number, aporte: number): Promise<string[] | null> {
  const col = COLUMNA_FLUJO_PLAZO[plazo];
  if (!col || plazo >= 30) return null;
  const ids: string[] = [];
  for (let i = 0; i < MAX_PAGINAS; i++) {
    const { data, error } = await admin.from("avisos_evaluados").select("aviso_id").eq("nivel_activo", "Comprar").lt(col, -aporte).order("aviso_id").range(i * 1000, i * 1000 + 999);
    if (error) { reportarFalloQuery(error, { ruta: "lib/regla-comprar/perfil", operacion: "grises-plazo" }); return null; }
    const filas = (data ?? []) as Array<{ aviso_id: string }>;
    ids.push(...filas.map((f) => f.aviso_id));
    if (filas.length < 1000) return ids;
  }
  return ids;
}
