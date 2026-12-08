// ─────────────────────────────────────────────────────────────────────────────
// FRANCO RECUERDA ENTRE VISITAS · la base (F, 08-dic-2026). Lee y escribe `franco_conversaciones` y `franco_turnos` con el cliente de
// servicio (RLS sin políticas y sin grants: nada de esto llega al navegador de otra persona). Una conversación por persona: con cuenta,
// por cuenta; sin cuenta, por dispositivo (el hash de la cookie franco_disp, el mismo de los topes). Al entrar a la cuenta, la del
// dispositivo pasa a la cuenta (`franco_conversaciones_adoptar`): lo llaman el reclamo del alta y del inicio de sesión
// (api/analisis/claim), el regreso de Google y del correo (auth/callback), el alta de /deptos y /explorar (deptos/alta-servidor.ts) y, de
// red, la primera lectura con sesión (`leerConversacion`, para el inicio de sesión que no pase por ninguno de esos). Lo que se escribe
// pasa entero por recuerdo.ts › filasDelTurno (sinDatos en cada texto). Ningún error de acá rompe la conversación: se anota y sigue.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { captureApiError } from "@/lib/observabilidad";
import { filasDelTurno, recuerdoValido, TURNOS_A_RECARGAR, type Recuerdo, type SalidaTurno } from "./recuerdo";

export interface Quien { userId: string | null; disp: string | null }
export interface ConversacionGuardada { id: string; actualizadaAt: string; recuerdo: Recuerdo; turnos: number; turnosModelo: number; costoUSD: number; estado: unknown }

const COLUMNAS = "id, user_id, actualizada_at, recuerdo, turnos, turnos_modelo, costo_usd, estado";
type Fila = { id: string; user_id: string | null; actualizada_at: string; recuerdo: unknown; turnos: number; turnos_modelo: number; costo_usd: number | string; estado: unknown };
const deFila = (f: Fila): ConversacionGuardada => ({ id: f.id, actualizadaAt: f.actualizada_at, recuerdo: recuerdoValido(f.recuerdo), turnos: f.turnos ?? 0, turnosModelo: f.turnos_modelo ?? 0, costoUSD: Number(f.costo_usd) || 0, estado: f.estado });
const hashValido = (h: string | null): h is string => !!h && /^[0-9a-f]{64}$/.test(h);

/** La del dispositivo pasa a la cuenta. Devuelve cuántas pasaron (0 si no había). */
export async function adoptarConversacion(admin: SupabaseClient, userId: string, disp: string | null): Promise<number> {
  if (!hashValido(disp)) return 0;
  try {
    const { data, error } = await admin.rpc("franco_conversaciones_adoptar", { p_user: userId, p_disp: disp });
    if (error) throw error;
    return typeof data === "number" ? data : 0;
  } catch (e) {
    captureApiError(e, { ruta: "franco-memoria", operacion: "adoptar", userId });
    return 0;
  }
}

/** La conversación de quien pregunta (la más reciente). Con sesión, si el dispositivo tiene una sin cuenta, la adopta antes. */
export async function leerConversacion(admin: SupabaseClient, q: Quien): Promise<ConversacionGuardada | null> {
  if (!q.userId && !hashValido(q.disp)) return null;
  try {
    let consulta = admin.from("franco_conversaciones").select(COLUMNAS).eq("origen", "mapa");
    consulta = q.userId
      ? (hashValido(q.disp) ? consulta.or(`user_id.eq.${q.userId},and(user_id.is.null,dispositivo_hash.eq.${q.disp})`) : consulta.eq("user_id", q.userId))
      : consulta.is("user_id", null).eq("dispositivo_hash", q.disp!);
    const { data, error } = await consulta.order("actualizada_at", { ascending: false }).limit(3);
    if (error) throw error;
    const filas = (data ?? []) as Fila[];
    if (!filas.length) return null;
    if (q.userId && filas.some((f) => f.user_id == null)) await adoptarConversacion(admin, q.userId, q.disp);
    return deFila(filas[0]);
  } catch (e) {
    captureApiError(e, { ruta: "franco-memoria", operacion: "leer", userId: q.userId });
    return null;
  }
}

/** Escribe el turno (la persona y Franco) y actualiza la conversación; la crea si no había. */
export async function guardarTurno(admin: SupabaseClient, p: {
  conv: ConversacionGuardada | null; quien: Quien; sesion: string | null; esPrueba: boolean;
  datos: Omit<Parameters<typeof filasDelTurno>[0], "n">;
}): Promise<void> {
  if (!p.quien.userId && !hashValido(p.quien.disp)) return;
  try {
    const n0 = (p.conv?.turnos ?? 0) + 1;
    const filas = filasDelTurno({ ...p.datos, n: n0 });
    let id = p.conv?.id ?? null;
    const ahora = new Date().toISOString();
    if (!id) {
      const { data, error } = await admin.from("franco_conversaciones").insert({
        user_id: p.quien.userId, dispositivo_hash: hashValido(p.quien.disp) ? p.quien.disp : null, sesion_hash: p.sesion, es_prueba: p.esPrueba, origen: "mapa",
        ...filas.conversacion, turnos: 0,
      }).select("id").single();
      if (error) throw error;
      id = (data as { id: string }).id;
    }
    const { error: et } = await admin.from("franco_turnos").insert(filas.turnos.map((t) => ({ ...t, conversacion_id: id })));
    if (et) throw et;
    const conModelo = filas.turnos.filter((t) => t.modelo === true).length;
    const { error: eu } = await admin.from("franco_conversaciones").update({
      ...filas.conversacion, actualizada_at: ahora, turnos: n0 - 1 + filas.turnos.length,
      turnos_modelo: (p.conv?.turnosModelo ?? 0) + conModelo, costo_usd: Math.round(((p.conv?.costoUSD ?? 0) + p.datos.costoUSD) * 1e5) / 1e5,
      ...(p.quien.userId ? { user_id: p.quien.userId } : {}),
    }).eq("id", id);
    if (eu) throw eu;
  } catch (e) {
    captureApiError(e, { ruta: "franco-memoria", operacion: "guardar", userId: p.quien.userId });
  }
}

/** Lo que la pantalla recarga: los últimos turnos (la persona y Franco) y lo que había en pantalla tras el último. */
export interface HiloGuardado { at: string; estado: unknown; turnos: Array<{ quien: "persona" | "franco"; texto: string | null; salida: SalidaTurno | null }> }
export async function leerHilo(admin: SupabaseClient, conv: ConversacionGuardada): Promise<HiloGuardado | null> {
  try {
    const { data, error } = await admin.from("franco_turnos").select("n, quien, texto, decision").eq("conversacion_id", conv.id)
      .order("n", { ascending: false }).limit(TURNOS_A_RECARGAR);
    if (error) throw error;
    const turnos = ((data ?? []) as Array<{ n: number; quien: "persona" | "franco"; texto: string | null; decision: unknown }>).reverse()
      .map((t) => ({ quien: t.quien, texto: t.texto, salida: t.quien === "franco" ? (t.decision as SalidaTurno | null) : null }));
    return { at: conv.actualizadaAt, estado: conv.estado, turnos };
  } catch (e) {
    captureApiError(e, { ruta: "franco-memoria", operacion: "hilo", userId: null });
    return null;
  }
}

/** El vencimiento de cada día (cron franco-vencer): borra las de más de 90 días desde el último turno. */
export async function vencerConversaciones(admin: SupabaseClient): Promise<number> {
  const { data, error } = await admin.rpc("franco_conversaciones_vencer");
  if (error) throw error;
  return typeof data === "number" ? data : 0;
}
