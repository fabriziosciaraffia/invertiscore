// ─────────────────────────────────────────────────────────────────────────────
// MI PERFIL DE INVERSIÓN, EN EL SERVIDOR (paso 4 del recorrido, láminas 16, 16a y 16b, 15-dic-2026; antes, asesoría e2 del 30-nov-2026).
// Desde el paso 6 (láminas 22 a 22e, 18-dic-2026) la página se arma en puro (mi-perfil-armar.ts); acá solo se lee.
// Lee la fila de inv_perfiles de la cuenta y arma la página /explorar/perfil. Decisiones de Fabrizio del 15-dic-2026:
//   1 · entra cualquier cuenta con una fila, aunque esté a medias (sin tipo de perfil ni aporte); sin fila, al mapa;
//   4 · el tope en vivo con `calcularTope` sobre lo que la conversación sabría de la fila (`perfilTopeSembrado`), la misma cifra que el
//       mapa y Franco; con una preaprobación aprobada y vigente manda `topeConAprobada`;
//   6 · los 3 que mejor calzan se calculan; «Lo que mejora» funciona con los montos libres de la conversación;
//   7 · sin la lupa, sin «Avísame» y sin la nota de plazo corto.
// Solo lee: ninguna lectura de la ficha (no gasta el cupo del mapa) y nada de scraped_properties salvo el lugar de los 3 (la misma
// lectura del mapa, lugaresDeAvisos). Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import { resumenDeLaNoche } from "@/lib/deptos/servidor";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { accesoAsesoriaDe } from "./acceso-servidor";
import { leerRindeMaxTres } from "./servidor";
import { universoRapido } from "@/lib/franco-conversa/datos-servidor";
import { lugaresDeAvisos } from "@/lib/explorar/lugar-servidor";
import { armarMiPerfil, cuentaDelTope, type MiPerfil } from "./mi-perfil-armar";
import { codigosDeAvisos } from "@/lib/explorar/codigo-servidor";
import { leerPreaprobacion } from "@/lib/invierte-v2/preaprobacion-servidor";
import { hoyChile } from "@/lib/invierte-v2/preaprobacion";
import { aprobadaVigente } from "@/lib/invierte-v2/puente-perfil";
import { estadoAvisoAlcance, semanalConEstePerfil, type EstadoAviso } from "./avisar-alcance";

// La página (paso 6, láminas 22 a 22e, 18-dic-2026) se arma en puro (mi-perfil-armar.ts); acá se lee lo que hace falta y se completan los 3.
export type { DeptoCalza, MiPerfil } from "./mi-perfil-armar";

/** ¿Tiene Mi perfil de inversión? Una fila en inv_perfiles, aunque esté a medias (decisión 1 del 15-dic-2026). */
export async function tienePerfilInversion(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await admin.from("inv_perfiles").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

async function banosDeAvisos(admin: SupabaseClient, ids: string[]): Promise<Record<string, number | null>> {
  const { data } = await admin.from("scraped_properties").select("id, banos").in("id", ids).order("id").limit(10);
  const out: Record<string, number | null> = {};
  for (const r of (data ?? []) as Array<{ id: string; banos: unknown }>) { const b = Number(r.banos); out[r.id] = Number.isFinite(b) && b > 0 ? b : null; }
  return out;
}

/** El tope de hoy de una cuenta, con la misma cuenta que Mi perfil (null sin fila o sin tope). */
export async function topeDeHoy(admin: SupabaseClient, userId: string): Promise<number | null> {
  const { data: f } = await admin.from("inv_perfiles").select("*").eq("user_id", userId).maybeSingle();
  if (!f) return null;
  const [cfg, pre] = await Promise.all([leerConfigGuia(admin), leerPreaprobacion(admin, userId)]);
  const t = cuentaDelTope(f as Record<string, unknown>, { tasaPct: cfg.tasa, uf: cfg.uf }, aprobadaVigente(pre.doc, hoyChile())).topeUF;
  return t != null && t > 0 ? t : null;
}

/** «Avísame cuando me alcance» (parte E, 19-dic-2026): su estado, desde perfil_busqueda. Si no se lee (o la columna todavía no existe), «no». */
async function avisoDe(admin: SupabaseClient, userId: string): Promise<{ aviso: EstadoAviso; avisoSemanal: boolean }> {
  const { data } = await admin.from("perfil_busqueda").select("*").eq("user_id", userId).maybeSingle();
  const r = (data ?? null) as Record<string, unknown> | null;
  const estado = estadoAvisoAlcance({ avisarAlcanceAt: (r?.avisar_alcance_at as string | null) ?? null, inmediatoBajaAt: (r?.inmediato_baja_at as string | null) ?? null, yaPreguntaAt: (r?.ya_pregunta_at as string | null) ?? null });
  // La línea «Tu correo semanal usa desde ahora este perfil.» (19-dic-2026): con el aviso activo y el semanal vivo.
  return { aviso: estado, avisoSemanal: semanalConEstePerfil({ estado, semanalBajaAt: (r?.semanal_baja_at as string | null) ?? null, semanalSoloAvisoAt: (r?.semanal_solo_aviso_at as string | null) ?? null }) };
}

export async function miPerfilDe(p: { userId: string; dispositivoHash: string | null }): Promise<MiPerfil | null> {
  const acceso = await accesoAsesoriaDe({ dispositivoHash: p.dispositivoHash, userId: p.userId });
  if (!acceso.habilitada) return null;
  const admin = createServiceClient();
  const { data: f } = await admin.from("inv_perfiles").select("*").eq("user_id", p.userId).maybeSingle();
  if (!f) return null;
  // «Revisé N deptos» (lámina 23): el resumen de la noche, el mismo de la landing y /deptos (una fila de config; si falla, sin cifra).
  const [cfg, universo, pre, rindeMaxTres, aviso, resumen] = await Promise.all([leerConfigGuia(admin), universoRapido(), leerPreaprobacion(admin, p.userId), leerRindeMaxTres(admin), avisoDe(admin, p.userId), resumenDeLaNoche(admin).catch(() => null)]);
  // inv_documentos manda sobre lo que dijo en el chat (etapa 1 bis, 02-dic-2026).
  const aprob = aprobadaVigente(pre.doc, hoyChile());
  const enRevision = pre.estado === "en_revision" || pre.otra?.estado === "en_revision";
  const m: MiPerfil = { ...armarMiPerfil(f as Record<string, unknown>, { m: { tasaPct: cfg.tasa, uf: cfg.uf }, aprob, enRevision, universo, revisados: resumen?.revisados ?? null, rindeMaxTres }), ...aviso };
  if (!m.tres.length) return m;
  // El lugar, los baños («2D2B») y el código F- de los 3: el universo no los trae. Solo lectura de tres filas.
  const ids = m.tres.map((d) => d.id);
  const [lugares, banos, codigos] = await Promise.all([
    lugaresDeAvisos(admin, ids).catch(() => ({} as Record<string, string | null>)),
    banosDeAvisos(admin, ids),
    codigosDeAvisos(admin, ids).catch(() => ({} as Record<string, number>)),
  ]);
  return { ...m, tres: m.tres.map((d) => ({ ...d, lugar: lugares[d.id] ?? null, banos: banos[d.id] ?? null, codigo: codigos[d.id] ?? null })) };
}
