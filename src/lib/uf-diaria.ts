// ─────────────────────────────────────────────────────────────────────────────
// LA UF DE CADA DÍA (`uf_diaria`), al día (14-dic-2026).
//
// La tabla se sembró una sola vez (migración 20261120_invierte_v2_entrega2, hasta el 09-dic-2026) y ninguna tarea la seguía
// llenando: la entrega 2 decía «de ahí en adelante la llena update-market» y ese código nunca se escribió. La leen la conversión
// de la noche (`avisos/uf-del-listado.ts`) y el lector por páginas abiertas; sin la fila del día, los precios de ese día no se
// pueden llevar a UF.
//
// Desde ahora update-market, que ya trae la UF del BCCh cada mañana, también:
//   · escribe la fila del día, y
//   · rellena sola los días que falten desde el último guardado (con un tope de DIAS_MAX_RELLENO hacia atrás),
// con la misma serie oficial (F073.UFF.PRE.Z.D). Es idempotente: solo inserta las fechas que no están y nunca pisa una fila
// guardada (`ignoreDuplicates`). Cada valor pasa por la misma guarda de plausibilidad que la UF de `config`.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchBCCH, type RespuestaBCCH } from "./bcch";
import { parseNumeroBCCH, esUFPlausible } from "./uf";

export const SERIE_UF = "F073.UFF.PRE.Z.D";
/** Cuántos días hacia atrás rellena como mucho, si la tabla quedó muy atrás o vacía. */
export const DIAS_MAX_RELLENO = 120;

/** El día en Chile (AAAA-MM-DD): la UF es la del día chileno. */
export function diaChile(d: Date = new Date()): string {
  return d.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

function sumarDias(dia: string, n: number): string {
  const t = Date.parse(`${dia}T12:00:00Z`) + n * 864e5;
  return new Date(t).toISOString().slice(0, 10);
}

/** El tramo que falta: del día siguiente al último guardado hasta hoy, con tope hacia atrás. null si no falta nada. */
export function tramoFaltante(ultimo: string | null, hoy: string, maxDias = DIAS_MAX_RELLENO): { desde: string; hasta: string } | null {
  const piso = sumarDias(hoy, -(maxDias - 1));
  let desde = ultimo ? sumarDias(ultimo.slice(0, 10), 1) : piso;
  if (desde < piso) desde = piso;
  if (desde > hoy) return null;
  return { desde, hasta: hoy };
}

/** La fecha de una observación del BCCh («DD-MM-AAAA», o AAAA-MM-DD) en AAAA-MM-DD. null si no se entiende. */
export function fechaDeObs(s: string | undefined): string | null {
  const t = String(s ?? "").trim();
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(t);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null;
}

/** Las filas a insertar: solo fechas dentro del tramo, con valor plausible, una por fecha. */
export function filasDelTramo(obs: Array<{ value: string; indexDateString?: string }>, tramo: { desde: string; hasta: string }): Array<{ fecha: string; valor: number; fuente: string }> {
  const porFecha = new Map<string, number>();
  for (const o of obs) {
    const fecha = fechaDeObs(o.indexDateString);
    const valor = parseNumeroBCCH(o.value);
    if (!fecha || fecha < tramo.desde || fecha > tramo.hasta || !esUFPlausible(valor)) continue;
    porFecha.set(fecha, Math.round(valor * 100) / 100);
  }
  return Array.from(porFecha, ([fecha, valor]) => ({ fecha, valor, fuente: "bcch" })).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export type ResultadoUfDiaria = { rellenadas: number; desde?: string; hasta?: string; ufHoy?: number | null; error?: string };

/** Pone al día `uf_diaria`. `traer` es el fetch de la serie (inyectable para la prueba). Nunca lanza: el error viaja en el resultado. */
export async function rellenarUfDiaria(
  sb: SupabaseClient,
  hoy: string = diaChile(),
  traer: (serie: string, desde: string, hasta: string) => Promise<RespuestaBCCH> = fetchBCCH,
): Promise<ResultadoUfDiaria> {
  try {
    const { data: ult, error: e1 } = await sb.from("uf_diaria").select("fecha").order("fecha", { ascending: false }).limit(1).maybeSingle();
    if (e1) return { rellenadas: 0, error: `uf_diaria: ${e1.message}` };
    const tramo = tramoFaltante((ult as { fecha?: string } | null)?.fecha ?? null, hoy);
    if (!tramo) return { rellenadas: 0 };
    const r = await traer(SERIE_UF, tramo.desde, tramo.hasta);
    if (!r.obs) return { rellenadas: 0, ...tramo, error: `uf_diaria: ${r.error}` };
    const filas = filasDelTramo(r.obs, tramo);
    // Un tramo con observaciones y ninguna fila es un formato que no se entendió: se avisa, no se calla.
    if (!filas.length) return { rellenadas: 0, ...tramo, error: `uf_diaria: ${r.obs.length} observaciones del BCCh sin fecha legible o fuera de banda` };
    const { error: e2 } = await sb.from("uf_diaria").upsert(filas, { onConflict: "fecha", ignoreDuplicates: true });
    if (e2) return { rellenadas: 0, ...tramo, error: `uf_diaria: ${e2.message}` };
    return { rellenadas: filas.length, ...tramo, ufHoy: filas.find((f) => f.fecha === hoy)?.valor ?? null };
  } catch (e) {
    return { rellenadas: 0, error: `uf_diaria: ${String(e instanceof Error ? e.message : e).slice(0, 160)}` };
  }
}
