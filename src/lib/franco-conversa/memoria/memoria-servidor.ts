// ─────────────────────────────────────────────────────────────────────────────
// FRANCO RECUERDA ENTRE VISITAS · la base (F, 08-dic-2026). Lee y escribe `franco_conversaciones` y `franco_turnos` con el cliente de
// servicio (RLS sin políticas y sin grants: nada de esto llega al navegador de otra persona). Una conversación por persona y lugar (el
// mapa, y cada depto: `Lugar`, abajo; desde el 08-dic-2026, antes era una sola): con cuenta, por cuenta; sin cuenta, por dispositivo (el hash de la cookie franco_disp, el mismo de los topes). Al entrar a la cuenta, la del
// dispositivo pasa a la cuenta (`franco_conversaciones_adoptar`): lo llaman el reclamo del alta y del inicio de sesión
// (api/analisis/claim), el regreso de Google y del correo (auth/callback), el alta de /deptos y /explorar (deptos/alta-servidor.ts) y, de
// red, la primera lectura con sesión (`leerConversacion`, para el inicio de sesión que no pase por ninguno de esos). Lo que se escribe
// pasa entero por recuerdo.ts › filasDelTurno (sinDatos en cada texto). Ningún error de acá rompe la conversación: se anota y sigue.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { captureApiError } from "@/lib/observabilidad";
import { filasDelTurno, recuerdoValido, TURNOS_A_RECARGAR, type Recuerdo, type SalidaTurno } from "./recuerdo";

export interface Quien { userId: string | null; disp: string | null }
/** DÓNDE SE CONVERSA (Franco te lleva y te trae, 08-dic-2026, decisión de Fabrizio): el mapa tiene su conversación y cada depto la suya
 *  (`origen = 'depto'`, una por persona y depto: los índices únicos de la migración). Un mismo depto es UNA conversación: el informe y su
 *  página en Mis deptos la comparten por el aviso (`aviso:<id>`: el `origenAviso` del informe o, si falta, su fila de `guia_analisis`);
 *  solo un informe sin aviso usa `analisis:<id>`. Lo que Franco recuerda de la persona (el perfil, el tope) viaja entre lugares por el
 *  estado: el lugar que se abre toma el más reciente (`leerUltimaDeQuien`). */
export type Lugar = { origen: "mapa" } | { origen: "depto"; tipo: "aviso" | "analisis"; id: string };
export const MAPA: Lugar = { origen: "mapa" };
/** La clave de un depto (`aviso:<uuid>` o `analisis:<uuid>`) como lugar; null si no es una clave válida. */
export function lugarDeClave(clave: string | null | undefined): Lugar | null {
  const m = /^(analisis|aviso):([0-9a-f-]{36})$/i.exec(clave ?? "");
  return m ? { origen: "depto", tipo: m[1].toLowerCase() as "aviso" | "analisis", id: m[2].toLowerCase() } : null;
}
export interface ConversacionGuardada { id: string; actualizadaAt: string; recuerdo: Recuerdo; turnos: number; turnosModelo: number; costoUSD: number; estado: unknown }

const COLUMNAS = "id, user_id, actualizada_at, recuerdo, turnos, turnos_modelo, costo_usd, estado, origen";
type Fila = { id: string; user_id: string | null; actualizada_at: string; recuerdo: unknown; turnos: number; turnos_modelo: number; costo_usd: number | string; estado: unknown; origen?: string };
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

/** SOLO LAS DE QUIEN PREGUNTA: con cuenta, las suyas (y las de su dispositivo sin cuenta, que se adoptan); sin cuenta, las del
 *  dispositivo. El lugar elige ENTRE las suyas: nunca se abre la conversación de otra persona, venga la clave de donde venga. */
type Filtrable = { or(f: string): Filtrable; eq(c: string, v: string): Filtrable; is(c: string, v: null): Filtrable };
function deQuien<T>(consulta: T, q: Quien): T {
  const c = consulta as unknown as Filtrable;
  return (q.userId
    ? (hashValido(q.disp) ? c.or(`user_id.eq.${q.userId},and(user_id.is.null,dispositivo_hash.eq.${q.disp})`) : c.eq("user_id", q.userId))
    : c.is("user_id", null).eq("dispositivo_hash", q.disp!)) as unknown as T;
}

/** La conversación de quien pregunta EN ESE LUGAR (el mapa por defecto, o un depto). Con sesión, si el dispositivo tiene una sin cuenta,
 *  la adopta antes. */
export async function leerConversacion(admin: SupabaseClient, q: Quien, lugar: Lugar = MAPA): Promise<ConversacionGuardada | null> {
  if (!q.userId && !hashValido(q.disp)) return null;
  try {
    let consulta = admin.from("franco_conversaciones").select(COLUMNAS).eq("origen", lugar.origen);
    if (lugar.origen === "depto") consulta = consulta.eq("depto_tipo", lugar.tipo).eq("depto_id", lugar.id);
    consulta = deQuien(consulta, q);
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

/** La más reciente de quien pregunta en cualquier lugar (el mapa o un depto): de ahí sale lo que Franco recuerda de la persona al abrir
 *  un lugar (su estado) y, en el mapa, en qué depto quedó. */
export async function leerUltimaDeQuien(admin: SupabaseClient, q: Quien): Promise<(ConversacionGuardada & { origen: string }) | null> {
  if (!q.userId && !hashValido(q.disp)) return null;
  try {
    const { data, error } = await deQuien(admin.from("franco_conversaciones").select(COLUMNAS).in("origen", ["mapa", "depto"]), q)
      .order("actualizada_at", { ascending: false }).limit(1);
    if (error) throw error;
    const f = ((data ?? []) as Fila[])[0];
    return f ? { ...deFila(f), origen: f.origen ?? "mapa" } : null;
  } catch (e) {
    captureApiError(e, { ruta: "franco-memoria", operacion: "ultima", userId: q.userId });
    return null;
  }
}

/** Escribe el turno (la persona y Franco) y actualiza la conversación de ese lugar (el mapa por defecto); la crea si no había. */
export async function guardarTurno(admin: SupabaseClient, p: {
  conv: ConversacionGuardada | null; quien: Quien; sesion: string | null; esPrueba: boolean; lugar?: Lugar;
  datos: Omit<Parameters<typeof filasDelTurno>[0], "n">;
}): Promise<void> {
  if (!p.quien.userId && !hashValido(p.quien.disp)) return;
  try {
    // DOS TURNOS SEGUIDOS (08-dic-2026, visto en la prueba de adoptar): la conversación se lee al empezar el pedido y se guarda después
    // de responder, así que un turno que llega antes de que el anterior termine de guardarse la ve vieja (sin crear, o con menos
    // turnos). Su `n` choca con el del anterior (franco_turnos es único por conversación y n; un depto, único por persona) y el turno se
    // perdía entero. Ante ese choque (23505) se relee la conversación y el último n guardado, y se reintenta.
    const lugar = p.lugar ?? MAPA;
    let conv = p.conv;
    let n0 = (conv?.turnos ?? 0) + 1;
    let filas = filasDelTurno({ ...p.datos, n: n0 });
    let id = conv?.id ?? null;
    const ahora = new Date().toISOString();
    for (let intento = 0; ; intento++) {
      let choque = false;
      if (!id) {
        const { data, error } = await admin.from("franco_conversaciones").insert({
          user_id: p.quien.userId, dispositivo_hash: hashValido(p.quien.disp) ? p.quien.disp : null, sesion_hash: p.sesion, es_prueba: p.esPrueba,
          origen: lugar.origen, ...(lugar.origen === "depto" ? { depto_tipo: lugar.tipo, depto_id: lugar.id } : {}),
          ...filas.conversacion, turnos: 0,
        }).select("id").single();
        if (error && error.code !== "23505") throw error;
        if (error) choque = true;
        else id = (data as { id: string }).id;
      }
      if (!choque) {
        const { error: et } = await admin.from("franco_turnos").insert(filas.turnos.map((t) => ({ ...t, conversacion_id: id })));
        if (!et) break;
        if (et.code !== "23505") throw et;
      }
      if (intento >= 2) throw new Error("franco-memoria: el turno chocó tres veces con otro");
      conv = (await leerConversacion(admin, p.quien, lugar)) ?? conv;
      id = conv?.id ?? id;
      const { data: ult } = id ? await admin.from("franco_turnos").select("n").eq("conversacion_id", id).order("n", { ascending: false }).limit(1) : { data: null };
      n0 = Math.max((conv?.turnos ?? 0), (ult as { n: number }[] | null)?.[0]?.n ?? 0) + 1;
      filas = filasDelTurno({ ...p.datos, n: n0 });
    }
    const conModelo = filas.turnos.filter((t) => t.modelo === true).length;
    const { error: eu } = await admin.from("franco_conversaciones").update({
      ...filas.conversacion, actualizada_at: ahora, turnos: n0 - 1 + filas.turnos.length,
      turnos_modelo: (conv?.turnosModelo ?? 0) + conModelo, costo_usd: Math.round(((conv?.costoUSD ?? 0) + p.datos.costoUSD) * 1e5) / 1e5,
      ...(p.quien.userId ? { user_id: p.quien.userId } : {}),
      // La del dispositivo que adopta una cuenta de prueba pasa a ser de prueba (nació sin cuenta, con es_prueba en false).
      ...(p.esPrueba ? { es_prueba: true } : {}),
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
