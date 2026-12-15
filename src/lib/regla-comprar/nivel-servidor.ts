// ─────────────────────────────────────────────────────────────────────────────
// EL NIVEL DE HOY POR ID Y EL ESTADO DE LA REGLA PARA LOS MENSAJES (tanda 6, 15-dic-2026; correos.ts). Solo lee.
//   · `nivelesPorId`: `avisos_evaluados.nivel_activo` y `rebaja_comprar_pct` de una lista de ids, en lotes de 100 (el diseño, §D lugar 8:
//     «la app lee nivel_activo por id»). Un id sin fila o sin nivel no está en el mapa.
//   · `reglaEnLosMensajes`: la regla para lo que manda correos y avisos. Con el candado puesto (ENCENDIDA_PARA_TODOS = false) es false
//     SIN leer nada: el semanal, el inmediato y la vigilancia salen como hoy, también en «prueba».
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NivelActivo } from "@/lib/activo/regla-activo";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { ENCENDIDA_PARA_TODOS, estadoRegla, type EstadoRegla } from "./interruptor";
import { reglaEnLosMensajesDe } from "./correos";

export interface NivelDeHoy { nivel: NivelActivo; rebajaPct: number | null }

const LOTE = 100;
const num = (x: unknown): number | null => (x == null ? null : Number.isFinite(Number(x)) ? Number(x) : null);
const esNivel = (x: unknown): x is NivelActivo => x === "Comprar" || x === "Ajustar" || x === "No conviene";

export async function nivelesPorId(admin: SupabaseClient, ids: readonly string[]): Promise<Map<string, NivelDeHoy>> {
  const out = new Map<string, NivelDeHoy>();
  const unicos = Array.from(new Set(ids.filter(Boolean)));
  for (let i = 0; i < unicos.length; i += LOTE) {
    const { data, error } = await admin.from("avisos_evaluados").select("aviso_id, nivel_activo, rebaja_comprar_pct").in("aviso_id", unicos.slice(i, i + LOTE));
    reportarFalloQuery(error, { ruta: "lib/regla-comprar/nivel", operacion: "niveles-por-id" });
    for (const f of (data ?? []) as Array<{ aviso_id: string; nivel_activo: unknown; rebaja_comprar_pct: unknown }>) {
      if (esNivel(f.nivel_activo)) out.set(f.aviso_id, { nivel: f.nivel_activo, rebajaPct: num(f.rebaja_comprar_pct) });
    }
  }
  return out;
}

export async function reglaEnLosMensajes(estado: () => Promise<EstadoRegla> = estadoRegla): Promise<boolean> {
  if (!ENCENDIDA_PARA_TODOS) return false;
  return reglaEnLosMensajesDe(await estado().catch((): EstadoRegla => "apagada"), ENCENDIDA_PARA_TODOS);
}
