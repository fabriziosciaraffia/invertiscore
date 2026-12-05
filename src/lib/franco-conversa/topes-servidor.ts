// ─────────────────────────────────────────────────────────────────────────────
// LOS TOPES DEL CHAT Y LA ANOTACIÓN (entrega 2, 01-dic-2026). Cada pregunta queda en `franco_preguntas` con la sesión y la IP en hash
// (nunca la cuenta), y el texto SOLO si Franco no tuvo una respuesta firme (para revisarlas una vez por semana en /admin/asesoria),
// ya pasado por sinDatos. El tope cuenta esas filas: 20 por hora y 60 al día por dispositivo, 60 por hora por IP. Si la tabla todavía
// no existe (la migración la aplica Claude), los topes se llevan en la memoria de cada instancia y se avisa en el registro; si el
// conteo falla por otra razón, no se responde.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { TOPES_PREGUNTAS } from "./prompt";

export const TABLA_PREGUNTAS = "franco_preguntas";
const memoria = new Map<string, number[]>();
const tablaFalta = (e: { code?: string; message?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|Could not find the table/i.test(e.message ?? ""));

function enMemoria(clave: string, ventanaMs: number, ahora: number): number {
  const xs = (memoria.get(clave) ?? []).filter((t) => ahora - t < 86_400_000);
  memoria.set(clave, xs);
  return xs.filter((t) => ahora - t < ventanaMs).length;
}

/** ¿Pasa el tope? Si la tabla falta, lo anota en la memoria de la instancia. */
export async function topePreguntas(admin: SupabaseClient, p: { sesion: string | null; ip: string | null }, ahora = Date.now()): Promise<boolean> {
  const hora = new Date(ahora - 3_600_000).toISOString(), dia = new Date(ahora - 86_400_000).toISOString();
  const contar = async (campo: "sesion_hash" | "ip_hash", valor: string, desde: string) => {
    // Un error pasajero de la base se reintenta una vez (recorrido del 01-dic-2026: un 500 suelto entre preguntas).
    for (let intento = 0; ; intento++) {
      // Las filas del lector (05-dic-2026) anotan su costo pero no son preguntas: no cuentan para este tope. (NULL en «paso» sí cuenta.)
      const { count, error } = await admin.from(TABLA_PREGUNTAS).select("id", { count: "exact", head: true }).eq(campo, valor).gte("creada_at", desde).or("paso.is.null,paso.neq.lector");
      if (!error) return count ?? 0;
      if (intento >= 1 || tablaFalta(error)) throw error;
    }
  };
  try {
    const [h, d, i] = await Promise.all([
      p.sesion ? contar("sesion_hash", p.sesion, hora) : 0,
      p.sesion ? contar("sesion_hash", p.sesion, dia) : 0,
      p.ip ? contar("ip_hash", p.ip, hora) : 0,
    ]);
    return h < TOPES_PREGUNTAS.porHoraDispositivo && d < TOPES_PREGUNTAS.porDiaDispositivo && i < TOPES_PREGUNTAS.porHoraIp;
  } catch (e) {
    if (!tablaFalta(e as { code?: string; message?: string })) throw e;
    console.warn("[franco] falta la tabla franco_preguntas: topes en memoria");
    const s = p.sesion ? `s:${p.sesion}` : null, ip = p.ip ? `i:${p.ip}` : null;
    const pasa = (!s || (enMemoria(s, 3_600_000, ahora) < TOPES_PREGUNTAS.porHoraDispositivo && enMemoria(s, 86_400_000, ahora) < TOPES_PREGUNTAS.porDiaDispositivo))
      && (!ip || enMemoria(ip, 3_600_000, ahora) < TOPES_PREGUNTAS.porHoraIp);
    if (pasa) for (const k of [s, ip]) if (k) memoria.set(k, [...(memoria.get(k) ?? []), ahora]);
    return pasa;
  }
}

/** Anota la pregunta (sin el texto, salvo las que no tuvieron respuesta firme). Nunca rompe la respuesta. */
export async function anotarPregunta(admin: SupabaseClient, fila: Record<string, unknown>): Promise<void> {
  const { error } = await admin.from(TABLA_PREGUNTAS).insert(fila);
  if (error && !tablaFalta(error)) console.error("[franco] anotar la pregunta:", error.message);
}

/** EL TOPE DE GASTO (Franco operador, etapa 1, 02-dic-2026, decisión de Fabrizio; traído a la base de la conversación, parte 2): US$ 0,50
 *  por dispositivo al día, sumando el costo_usd que ya anota cada pregunta. Con la tabla todavía sin crear no hay qué sumar y pasa. */
export const TOPE_COSTO_DIA_USD = 0.5;
export async function topeCosto(admin: SupabaseClient, sesion: string | null, ahora = Date.now()): Promise<boolean> {
  if (!sesion) return true;
  const { data, error } = await admin.from(TABLA_PREGUNTAS).select("costo_usd").eq("sesion_hash", sesion).gte("creada_at", new Date(ahora - 86_400_000).toISOString()).limit(1000);
  if (error) { if (tablaFalta(error)) return true; throw error; }
  const suma = (data ?? []).reduce((s, r: { costo_usd?: unknown }) => s + (Number(r.costo_usd) || 0), 0);
  return suma < TOPE_COSTO_DIA_USD;
}
