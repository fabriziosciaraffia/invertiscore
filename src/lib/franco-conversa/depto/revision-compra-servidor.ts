// ─────────────────────────────────────────────────────────────────────────────
// LA REVISIÓN AL COMPRAR EL INFORME, EN EL SERVIDOR (rediseño G, 08-dic-2026; lo puro en revision-compra.ts).
//   · revisarAlComprar: al crear el informe de un depto del mapa (guia/analizar, en segundo plano). Si el aviso ya tiene su revisión
//     vigente no gasta nada; si no, toma un cupo del día y la genera con lecturaDe (la misma de Invierte, con su tope por hora y su
//     marca «generando»), leyendo la publicación por el carril de Invierte si falta: nunca el cupo de 30 del mapa.
//   · completarPendientes: la mañana (cron invierte-vigilar) completa las compras de los últimos días que quedaron sin revisión por
//     el tope, dentro del cupo del día nuevo.
//   · revisionDelInforme: lo que el informe muestra arriba (fotos y «Lo que ve Franco»), solo a quien lo compró.
//   · comproElInforme: la regla de las fotos para quien no firmó (api/invierte-v2/foto).
// ─────────────────────────────────────────────────────────────────────────────
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { VERSION_LECTURA, type LecturaFranco } from "@/lib/invierte-v2/lectura-franco";
import { lecturaDe, leerLecturas } from "@/lib/invierte-v2/lectura-franco-servidor";
import { chequearPublicacionInvierte } from "@/lib/invierte-v2/carril-servidor";
import { fotosDe } from "@/lib/invierte-v2/fotos-servidor";
import { avisoDelInforme } from "@/lib/guia/publicacion-portada";
import { CLAVE_REVISIONES_COMPRA, DIAS_PENDIENTES, fechaSantiago, leerCuenta, tomarCupo } from "./revision-compra";

const UUID = /^[0-9a-f-]{36}$/i;

async function vigente(admin: SupabaseClient, avisoId: string): Promise<boolean> {
  const { data } = await admin.from("lecturas_franco").select("estado, version").eq("aviso_id", avisoId).maybeSingle();
  return data?.estado === "lista" && data.version === VERSION_LECTURA;
}

/** Toma un cupo del día (o dice que no queda). Si dos compras llegan juntas puede pasarse por una: el tope es de gasto, no un candado. */
async function cupo(admin: SupabaseClient, ahora: Date, devolver = false): Promise<boolean> {
  const { data } = await admin.from("config").select("value").eq("key", CLAVE_REVISIONES_COMPRA).maybeSingle();
  const prev = leerCuenta(data?.value);
  const hoy = fechaSantiago(ahora);
  if (devolver) {
    if (!prev || prev.fecha !== hoy || prev.n <= 0) return true;
    await admin.from("config").upsert({ key: CLAVE_REVISIONES_COMPRA, value: JSON.stringify({ fecha: hoy, n: prev.n - 1 }), updated_at: ahora.toISOString().replace("Z", "") }, { onConflict: "key" });
    return true;
  }
  const t = tomarCupo(prev, hoy);
  if (!t.ok) return false;
  const { error } = await admin.from("config").upsert({ key: CLAVE_REVISIONES_COMPRA, value: JSON.stringify(t.siguiente), updated_at: ahora.toISOString().replace("Z", "") }, { onConflict: "key" });
  return !error;
}

export type ResultadoRevision = "vigente" | "pendiente" | "lista" | "generando" | "sin-datos" | "tope" | "error" | "sin-llave";

export async function revisarAlComprar(admin: SupabaseClient, p: { avisoId: string; userId: string | null }, ahora: Date = new Date()): Promise<ResultadoRevision> {
  if (!UUID.test(p.avisoId)) return "error";
  if (await vigente(admin, p.avisoId)) return "vigente";
  if (!process.env.ANTHROPIC_API_KEY) return "sin-llave";
  if (!(await cupo(admin, ahora))) return "pendiente";
  // El carril de Invierte no tiene un origen «compra» (la columna lo restringe; ver el reporte del rediseño): va como «abrir», que es
  // lo más parecido (abrir un depto cuyos detalles no estaban preparados).
  const leer = async () => { await chequearPublicacionInvierte(admin, { avisoId: p.avisoId, userId: p.userId, origen: "abrir", forzar: true }); };
  const r = await lecturaDe(admin, new Anthropic(), p.avisoId, ahora, leer).catch(() => ({ estado: "error" as const }));
  // Lo que no generó nada nuevo no gasta el cupo del día.
  if (r.estado === "tope" || r.estado === "generando" || r.estado === "sin-datos") await cupo(admin, ahora, true).catch(() => undefined);
  return r.estado;
}

/** La mañana: las compras de los últimos días sin revisión vigente, de la más vieja a la más nueva, hasta que se acabe el cupo. */
export async function completarPendientes(admin: SupabaseClient, ahora: Date = new Date()): Promise<{ revisadas: number; pendientes: number }> {
  const desde = new Date(ahora.getTime() - DIAS_PENDIENTES * 24 * 3600 * 1000).toISOString();
  // RENTA CORTA TAMBIÉN (decisión de Fabrizio, 08-dic-2026): su compra vive en semanal_str_analisis, con la misma clave persona + aviso.
  const [{ data }, { data: dataStr }] = await Promise.all([
    admin.from("guia_analisis").select("user_id, aviso_id, creado_at").not("analysis_id", "is", null).gte("creado_at", desde).order("creado_at").limit(200),
    admin.from("semanal_str_analisis").select("user_id, aviso_id, creado_at:reclamado_at").not("analysis_id", "is", null).gte("reclamado_at", desde).order("reclamado_at").limit(200),
  ]);
  const filas = ([...(data ?? []), ...(dataStr ?? [])] as { user_id: string; aviso_id: string; creado_at: string }[]).sort((a, b) => a.creado_at.localeCompare(b.creado_at));
  const avisos = filas.map((f) => f.aviso_id).filter((x, i, xs) => xs.indexOf(x) === i);
  const listas = await leerLecturas(admin, avisos);
  let revisadas = 0, pendientes = 0;
  for (const avisoId of avisos) {
    if (listas[avisoId]) continue;
    const r = await revisarAlComprar(admin, { avisoId, userId: filas.find((f) => f.aviso_id === avisoId)?.user_id ?? null }, ahora);
    if (r === "lista") revisadas++;
    if (r === "pendiente") { pendientes = avisos.length - avisos.indexOf(avisoId); break; }
  }
  return { revisadas, pendientes };
}

/** ¿Esta persona compró el informe de este aviso? (con crédito o con la orden firmada: los dos pasan por guia_analisis). */
export async function comproElInforme(admin: SupabaseClient, userId: string, avisoId: string): Promise<boolean> {
  const [{ data }, { data: str }] = await Promise.all([
    admin.from("guia_analisis").select("analysis_id").eq("user_id", userId).eq("aviso_id", avisoId).not("analysis_id", "is", null).limit(1),
    admin.from("semanal_str_analisis").select("analysis_id").eq("user_id", userId).eq("aviso_id", avisoId).not("analysis_id", "is", null).limit(1),
  ]);
  return !!data?.length || !!str?.length;
}

export interface RevisionInforme { avisoId: string; fotos: number; lectura: LecturaFranco | null }

/** Lo que el informe muestra arriba: solo si este informe salió de la compra de este aviso por esta persona. */
export async function revisionDelInforme(admin: SupabaseClient, p: { avisoId: string | null; analysisId: string; userId: string; renta?: "larga" | "corta" }): Promise<RevisionInforme | null> {
  if (!p.avisoId || !UUID.test(p.avisoId)) return null;
  try {
    // Renta corta (08-dic-2026): su compra está en semanal_str_analisis, con la misma clave.
    const tabla = p.renta === "corta" ? "semanal_str_analisis" : "guia_analisis";
    const { data } = await admin.from(tabla).select("aviso_id").eq("user_id", p.userId).eq("aviso_id", p.avisoId).eq("analysis_id", p.analysisId).limit(1);
    if (!data?.length) return null;
    const [fotos, lecturas] = await Promise.all([fotosDe(admin, [p.avisoId]), leerLecturas(admin, [p.avisoId])]);
    return { avisoId: p.avisoId, fotos: fotos[p.avisoId] ?? 0, lectura: lecturas[p.avisoId] ?? null };
  } catch {
    return null;
  }
}

/** EL AVISO DE UN INFORME, para que el informe y su página en Mis deptos sean UNA conversación (Franco te lleva y te trae, 08-dic-2026):
 *  el `origenAviso` del análisis y, si no lo trae, su fila de `guia_analisis` (de la misma persona). Medido el 08-dic-2026: las 121 filas
 *  de guia_analisis coinciden con su origenAviso, así que el respaldo hoy no cambia nada; está para un informe que entre por otro camino. */
export async function avisoDelAnalisis(admin: SupabaseClient, x: { inputData: unknown; analysisId: string; userId: string | null }): Promise<string | null> {
  const directo = avisoDelInforme(x.inputData);
  if (directo || !x.userId) return directo;
  try {
    const { data } = await admin.from("guia_analisis").select("aviso_id").eq("user_id", x.userId).eq("analysis_id", x.analysisId).limit(1);
    const id = (data?.[0] as { aviso_id?: unknown } | undefined)?.aviso_id;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}
