/**
 * El lado con base de las alertas de la lectura de avisos (alertas-lectura.ts): el estado en `config` y el envío por `avisar`
 * (cron-resultado.ts, el mismo camino que las alertas de los crons: queda en metrics_daily `cron-alerta` y va a hola@).
 * Ninguna falla de acá rompe al llamador: la vigilancia y el lector siguen aunque no se pueda avisar.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisar } from "@/lib/cron-resultado";
import { leerUltimaLectura } from "./ventana-lectura-servidor";
import {
  alEntrarLector, alVigilarLectura, CLAVE_ESTADO_ALERTAS, CLAVE_GRUPOS_LEIDOS, estadoDe, gruposDe, NOMBRE_ALERTAS_LECTURA,
  type AvisoLectura, type EstadoAlertasLectura, type SinEntrada,
} from "./alertas-lectura";

async function leerEstadoAlertasLectura(sb: SupabaseClient): Promise<EstadoAlertasLectura> {
  const { data, error } = await sb.from("config").select("value").eq("key", CLAVE_ESTADO_ALERTAS).maybeSingle();
  if (error) throw new Error(`config ${CLAVE_ESTADO_ALERTAS}: ${error.message}`);
  const v = (data as { value?: string } | null)?.value;
  try { return estadoDe(v ? JSON.parse(v) : null); } catch { return estadoDe(null); }
}

/** Las fechas por grupo de rutas que deja el lector (C5). Sin la clave, ninguna: el lector todavía no corre. */
async function leerGruposLectura(sb: SupabaseClient): Promise<Array<{ grupo: string; ultima: Date | null }>> {
  const { data, error } = await sb.from("config").select("value").eq("key", CLAVE_GRUPOS_LEIDOS).maybeSingle();
  if (error) throw new Error(`config ${CLAVE_GRUPOS_LEIDOS}: ${error.message}`);
  const v = (data as { value?: string } | null)?.value;
  try { return gruposDe(v ? JSON.parse(v) : null); } catch { return []; }
}

async function guardarEstadoAlertasLectura(sb: SupabaseClient, e: EstadoAlertasLectura): Promise<void> {
  const at = new Date().toISOString();
  const { error } = await sb.from("config").upsert({ key: CLAVE_ESTADO_ALERTAS, value: JSON.stringify(e), updated_at: at }, { onConflict: "key" });
  if (error) throw new Error(`config ${CLAVE_ESTADO_ALERTAS}: ${error.message}`);
}

/** Primero se guarda el estado y después se avisa: un correo que falla no se repite en la vigilancia siguiente del mismo día,
 *  pero queda en el registro de la llamada; uno que se manda sin estado guardado se repetiría cada 6 horas. */
async function aplicarAlertasLectura(sb: SupabaseClient, antes: EstadoAlertasLectura, despues: EstadoAlertasLectura, avisos: AvisoLectura[]): Promise<AvisoLectura[]> {
  if (JSON.stringify(antes) !== JSON.stringify(despues)) await guardarEstadoAlertasLectura(sb, despues);
  for (const a of avisos) await avisar(sb, NOMBRE_ALERTAS_LECTURA, a);
  return avisos;
}

/** C1 · El lector, al comenzar: si no pudo entrar, avisa (una vez por día). Devuelve lo avisado. */
export async function alertarEntradaDelLector(sb: SupabaseClient, sin: SinEntrada | null, ahora = new Date()): Promise<AvisoLectura[]> {
  if (!sin) return [];
  try {
    const e = await leerEstadoAlertasLectura(sb);
    const r = alEntrarLector(e, sin, ahora);
    return await aplicarAlertasLectura(sb, e, r.estado, r.aviso ? [r.aviso] : []);
  } catch (err) {
    console.error(`[alertas-lectura] no se pudo avisar la entrada: ${err instanceof Error ? err.message : err}`);
    return [];
  }
}

/** C3, C5 y C2 · La vigilancia: con la última lectura de la base y las fechas por grupo. Devuelve lo avisado. */
export async function vigilarLectura(sb: SupabaseClient, ahora = new Date()): Promise<AvisoLectura[]> {
  try {
    const ultima = await leerUltimaLectura(sb);
    const grupos = await leerGruposLectura(sb);
    const e = await leerEstadoAlertasLectura(sb);
    const r = alVigilarLectura(e, ultima, ahora, grupos);
    return await aplicarAlertasLectura(sb, e, r.estado, r.avisos);
  } catch (err) {
    console.error(`[alertas-lectura] no se pudo vigilar la lectura: ${err instanceof Error ? err.message : err}`);
    return [];
  }
}
