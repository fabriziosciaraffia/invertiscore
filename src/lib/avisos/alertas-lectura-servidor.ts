/**
 * El lado con base de las alertas de la lectura de avisos (alertas-lectura.ts): el estado en `config` y el envío por `avisar`
 * (cron-resultado.ts, el mismo camino que las alertas de los crons: queda en metrics_daily `cron-alerta` y va a hola@).
 * Ninguna falla de acá rompe al llamador: la vigilancia y el lector siguen aunque no se pueda avisar.
 * Solo LEE lo del lector (`lecturas_lector`, `lectura_rutas`, su interruptor y su fusible en `config`); no escribe nada suyo.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisar } from "@/lib/cron-resultado";
import { leerUltimaLectura } from "./ventana-lectura-servidor";
import calendario from "./lector-abierto/calendario.json";
import { apagado, CLAVE_FUSIBLE, CLAVE_INTERRUPTOR, fusibleVigente } from "./lector-abierto/noche";
import {
  alEntrarLector, alVigilarLectura, CLAVE_ESTADO_ALERTAS, CLAVE_GRUPOS_LEIDOS, estadoDe, gruposDe, nocheARevisar,
  type AvisoLectura, type EstadoAlertasLectura, type SinEntrada, type VistaLector,
} from "./alertas-lectura";

const CALENDARIO = calendario as Array<{ noche: number; rutas: string[] }>;

async function leerValorConfig(sb: SupabaseClient, key: string): Promise<string | null> {
  const { data, error } = await sb.from("config").select("value").eq("key", key).maybeSingle();
  if (error) throw new Error(`config ${key}: ${error.message}`);
  return (data as { value?: string | null } | null)?.value ?? null;
}

async function leerEstadoAlertasLectura(sb: SupabaseClient): Promise<EstadoAlertasLectura> {
  const v = await leerValorConfig(sb, CLAVE_ESTADO_ALERTAS);
  try { return estadoDe(v ? JSON.parse(v) : null); } catch { return estadoDe(null); }
}

/** Las fechas por grupo de rutas que deja el lector (C5). Sin la clave, ninguna: el lector todavía no corre. */
async function leerGruposLectura(sb: SupabaseClient): Promise<Array<{ grupo: string; ultima: Date | null }>> {
  const v = await leerValorConfig(sb, CLAVE_GRUPOS_LEIDOS);
  try { return gruposDe(v ? JSON.parse(v) : null); } catch { return []; }
}

/** Lo que la vigilancia ve del lector de cada noche (C1 y C6). Sin las corridas en seco: no escriben nada. */
async function leerVistaLector(sb: SupabaseClient, ahora: Date): Promise<VistaLector> {
  const [interruptor, fusible] = await Promise.all([leerValorConfig(sb, CLAVE_INTERRUPTOR), leerValorConfig(sb, CLAVE_FUSIBLE)]);
  const { data: ult, error: e1 } = await sb.from("lecturas_lector").select("inicio, estado, control").eq("seco", false).order("inicio", { ascending: false }).limit(1).maybeSingle();
  if (e1) throw new Error(`lecturas_lector: ${e1.message}`);
  const { data: esc, error: e2 } = await sb.from("lecturas_lector").select("fin").eq("seco", false).eq("estado", "ok").gt("paginas", 0).order("inicio", { ascending: false }).limit(1).maybeSingle();
  if (e2) throw new Error(`lecturas_lector: ${e2.message}`);
  const u = ult as { inicio: string; estado: NonNullable<VistaLector["ultimaCorrida"]>["estado"]; control: string | null } | null;
  const finEsc = (esc as { fin?: string | null } | null)?.fin;

  let noche: VistaLector["noche"] = null;
  const aRevisar = nocheARevisar(ahora);
  if (aRevisar) {
    const rutas = CALENDARIO.find((n) => n.noche === aRevisar.noche)?.rutas ?? [];
    const hasta = new Date(aRevisar.dia.getTime() + 864e5);
    const { data, error } = await sb.from("lectura_rutas").select("ruta").in("ruta", rutas.length ? rutas : ["-"])
      .gte("ultima_lectura", aRevisar.dia.toISOString()).lt("ultima_lectura", hasta.toISOString());
    if (error) throw new Error(`lectura_rutas: ${error.message}`);
    noche = { ...aRevisar, leidas: (data ?? []).length, total: rutas.length };
  }
  return {
    apagado: apagado(interruptor),
    fusible: fusibleVigente(fusible, ahora),
    ultimaCorrida: u ? { inicio: new Date(u.inicio), estado: u.estado, control: u.control } : null,
    ultimaEscritura: finEsc ? new Date(finEsc) : null,
    noche,
  };
}

async function guardarEstadoAlertasLectura(sb: SupabaseClient, e: EstadoAlertasLectura): Promise<void> {
  const at = new Date().toISOString();
  const { error } = await sb.from("config").upsert({ key: CLAVE_ESTADO_ALERTAS, value: JSON.stringify(e), updated_at: at }, { onConflict: "key" });
  if (error) throw new Error(`config ${CLAVE_ESTADO_ALERTAS}: ${error.message}`);
}

/** Primero se guarda el estado y después se avisa: un correo que falla no se repite en la vigilancia siguiente, pero queda
 *  en el registro de la llamada; uno que se manda sin estado guardado se repetiría cada 6 horas. */
async function aplicarAlertasLectura(sb: SupabaseClient, antes: EstadoAlertasLectura, despues: EstadoAlertasLectura, avisos: AvisoLectura[]): Promise<AvisoLectura[]> {
  if (JSON.stringify(antes) !== JSON.stringify(despues)) await guardarEstadoAlertasLectura(sb, despues);
  for (const a of avisos) await avisar(sb, a.nombre, { clave: a.clave, texto: a.texto }, a.resuelto ? { resuelto: true } : {});
  return avisos;
}

/** C1 · El lector, al detenerse ante un control: avisa (una vez cada 24 horas por episodio). Devuelve lo avisado. */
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

/** C3, C5, C2, C1 y C6 · La vigilancia: con la última escritura de la base, las fechas por grupo y lo del lector. */
export async function vigilarLectura(sb: SupabaseClient, ahora = new Date()): Promise<AvisoLectura[]> {
  try {
    const ultima = await leerUltimaLectura(sb);
    const grupos = await leerGruposLectura(sb);
    const lector = await leerVistaLector(sb, ahora);
    const e = await leerEstadoAlertasLectura(sb);
    const r = alVigilarLectura(e, ultima, ahora, grupos, lector);
    return await aplicarAlertasLectura(sb, e, r.estado, r.avisos);
  } catch (err) {
    console.error(`[alertas-lectura] no se pudo vigilar la lectura: ${err instanceof Error ? err.message : err}`);
    return [];
  }
}
