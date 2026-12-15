// ─────────────────────────────────────────────────────────────────────────────
// EL INTERRUPTOR DE LA REGLA DE COMPRAR (13-dic-2026, tanda 2; docs/motor/regla-comprar-diseno.md §A). Una fila de `config`:
//   key = 'regla_comprar', value = {"estado": "apagada" | "prueba" | "encendida"}.
// Sin fila, con un valor que no se entiende o con cualquier error al leerla: APAGADA. Solo enciende un valor exacto.
//   · apagada   → nadie ve la regla;
//   · prueba    → solo las cuentas de `test_accounts` (con sesión); lo que no tiene persona —crons, landing, conteos, el enlace
//                 compartido sin sesión— sigue apagado, así el modo de prueba no cambia nada que vea alguien de afuera;
//   · encendida → todos.
// No hay variable de entorno que la fuerce: se enciende y se apaga solo con la fila (la crea y la cambia Claude, nunca la app).
// La lectura de la fila se guarda 60 segundos: apagar tarda como mucho un minuto en llegar a todas las pantallas.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { createServiceClient } from "@/lib/supabase/service";
import { captureApiWarning } from "@/lib/observabilidad";

export const CLAVE_REGLA_COMPRAR = "regla_comprar";
export type EstadoRegla = "apagada" | "prueba" | "encendida";
/** El último argumento de una caché (unstable_cache) que depende de la regla: nada si está apagada —la clave de antes, así desplegar
 *  no invalida nada— y `true` si está encendida, otra entrada. La clave de unstable_cache sale de los argumentos. */
export const argRegla = (regla: boolean): [] | [true] => (regla === true ? [true] : []);

/** EL CANDADO HASTA LA TANDA 7 (14-dic-2026, pedido de Fabrizio): el informe no aplica la regla hasta la tanda 7, así que «encendida»
 *  NO llega a las personas antes de eso: se lee como «prueba» (solo cuentas de test_accounts con sesión). Así el mapa y el informe nunca
 *  dicen cosas distintas a alguien de afuera, aunque la fila diga «encendida». Lo cambia a true la tanda 7, con aviso a Fabrizio. */
export const ENCENDIDA_PARA_TODOS = false;

/** Cuánto se guarda la lectura de la fila (segundos). */
export const VIDA_INTERRUPTOR_S = 60;

/** El estado de un valor de `config` (texto JSON, como lo guarda la tabla, u objeto). Todo lo que no sea exactamente
 *  {"estado":"prueba"} o {"estado":"encendida"} es «apagada». */
export function estadoDeValor(valor: unknown): EstadoRegla {
  let v: unknown = valor;
  if (typeof v === "string") {
    try { v = JSON.parse(v); } catch { return "apagada"; }
  }
  const e = v && typeof v === "object" && !Array.isArray(v) ? (v as { estado?: unknown }).estado : null;
  return e === "prueba" || e === "encendida" ? e : "apagada";
}

/** Si la regla vale para esta persona. `esPrueba`: true si es una cuenta de `test_accounts`, false si no, null sin persona. */
export function decidirRegla(estado: EstadoRegla, esPrueba: boolean | null): boolean {
  if (estado === "encendida") return true;
  if (estado === "prueba") return esPrueba === true;
  return false;
}

/** La fila, leída (sin caché). Cualquier error o falta: «apagada». */
export async function leerEstadoRegla(admin: SupabaseClient): Promise<EstadoRegla> {
  try {
    const { data, error } = await admin.from("config").select("value").eq("key", CLAVE_REGLA_COMPRAR).maybeSingle();
    if (error) { captureApiWarning(error, { ruta: "lib/regla-comprar/interruptor", operacion: "leer" }); return "apagada"; }
    return estadoDeValor(data?.value ?? null);
  } catch (e) {
    captureApiWarning(e, { ruta: "lib/regla-comprar/interruptor", operacion: "leer" });
    return "apagada";
  }
}

const estadoCacheado = unstable_cache(async (): Promise<EstadoRegla> => leerEstadoRegla(createServiceClient()), ["regla-comprar-v1"], { revalidate: VIDA_INTERRUPTOR_S });

/** El estado guardado 60 segundos; si la caché falla, «apagada». */
export async function estadoRegla(): Promise<EstadoRegla> {
  try { return estadoDeValor({ estado: await estadoCacheado() }); } catch { return "apagada"; }
}

/** Si la persona es una cuenta de prueba (test_accounts). Cualquier error: no lo es. */
async function esCuentaDePrueba(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await admin.from("test_accounts").select("user_id").eq("user_id", userId).maybeSingle();
  return !error && !!data;
}

/** UN SOLO ESTADO POR CARGA (16-dic-2026, pedido de Fabrizio): la página de Explorar lee el interruptor UNA vez (con la caché de 60 s) y
 *  el navegador manda esa decisión en cada pedido del mapa (`r=1` o `r=0`, url-noche.ts › conReglaPedida). La API la sigue en vez de
 *  volver a leer la caché: antes, la página y la API podían caer a cada lado de una renovación de la caché y una misma carga mezclaba los
 *  datos de la regla con el tope de sin regla (el «3.814 de 16.134» del 14-dic). Lo que se pide se respeta así:
 *    · `r=0` → apagada, siempre (apagar no necesita permiso);
 *    · `r=1` → encendida solo si vale para esa persona sin mirar la caché: una cuenta de prueba, o la regla ya encendida para todos
 *      (ENCENDIDA_PARA_TODOS). Nadie de afuera la enciende poniendo `r=1` en la dirección;
 *    · sin `r` (una pestaña de antes, otra pantalla) → el lector de siempre.
 *  Una pestaña abierta sigue con el estado de su carga hasta que se recarga: así todo lo que dibuja dice lo mismo. */
export const reglaPedidaDe = (v: string | null | undefined): boolean | null => (v === "1" ? true : v === "0" ? false : null);

export async function reglaDelPedido(admin: SupabaseClient, userId: string | null, pedida: boolean | null, estado: () => Promise<EstadoRegla> = estadoRegla): Promise<boolean> {
  if (pedida === false) return false;
  if (pedida === true) return ENCENDIDA_PARA_TODOS || (userId ? await esCuentaDePrueba(admin, userId).catch(() => false) : false);
  return reglaEncendida(admin, userId, estado);
}

/** EL LECTOR: si la regla vale para esta persona (`userId`) o, con null, para lo que no tiene persona. */
export async function reglaEncendida(admin: SupabaseClient, userId: string | null, estado: () => Promise<EstadoRegla> = estadoRegla): Promise<boolean> {
  const leido: EstadoRegla = await estado().catch(() => "apagada" as const);
  const e: EstadoRegla = leido === "encendida" && !ENCENDIDA_PARA_TODOS ? "prueba" : leido;
  if (e !== "prueba") return decidirRegla(e, null);
  return decidirRegla(e, userId ? await esCuentaDePrueba(admin, userId).catch(() => false) : null);
}
