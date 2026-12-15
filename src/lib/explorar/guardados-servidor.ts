// Los guardados de la cuenta para el dashboard (28-oct-2026; las reglas en guardados.ts): los últimos 60 que guardó con el
// corazón en Explorar, con su línea y la evaluación de la noche con el financiamiento por defecto (pie 20 % y 30 años: el
// de la vista global, deptos/estandar.ts), y su
// informe si ya lo analizó. Solo lectura.
import type { SupabaseClient } from "@supabase/supabase-js";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { tipologiaDe } from "@/lib/lo-que-sigue/perfil";
import { condicionDe } from "@/lib/guia/linea-depto";
import { informesDeExplorar } from "./servidor";
import { guardadoDeFilas, type DeptoGuardado } from "./guardados";
import type { VentaRadio } from "@/lib/avisos/precio-bajo-radio";
import { PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import { resumenesDeInformes } from "@/lib/informe-propio-servidor";
import { COLUMNA_FLUJO_PLAZO } from "./flujo-plazo-servidor";

/** Las columnas de la noche con el plazo por defecto: a 30 años, la evaluación de siempre; a 25, las columnas `*_25`. */
const COLS = PLAZO_POR_DEFECTO === 30 ? { v: "veredicto_20", s: "score_20", f: "flujo_20" } : { v: "veredicto_20_25", s: "score_20_25", f: "flujo_20_25" };

const RUTA = "lib/explorar/guardados";
/** Cuántos se muestran (los más recientes): la lectura por id va en la URL y no puede ser larga. */
export const MAX_GUARDADOS_CASA = 60;

/** `regla` (tanda 3 de la regla de Comprar): si vale para la persona, con el aporte de su perfil; sin él, la lectura de siempre. */
export async function guardadosParaCasa(admin: SupabaseClient, userId: string, regla: { aporte: number | null; plazo?: number | null } | null = null): Promise<DeptoGuardado[]> {
  const { data: g, error } = await admin.from("explorar_guardados").select("aviso_id, creado_at").eq("user_id", userId).order("creado_at", { ascending: false }).limit(MAX_GUARDADOS_CASA);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "guardados", userId });
  const ids = ((g ?? []) as Array<{ aviso_id: string }>).map((r) => r.aviso_id);
  if (ids.length === 0) return [];
  // EL PLAZO DEL MAPA (16-dic-2026, decisión de Fabrizio): con la regla, lo que pones al mes va al plazo del perfil de la persona, el mismo
  // de la tarjeta del mapa (flujo-plazo-servidor.ts), y el encabezado lo dice. El nivel no depende del plazo (nivel_activo).
  const plazo = regla?.plazo != null && COLUMNA_FLUJO_PLAZO[regla.plazo] ? regla.plazo : PLAZO_POR_DEFECTO;
  const colFlujo = regla ? COLUMNA_FLUJO_PLAZO[plazo] ?? COLS.f : COLS.f;
  const [{ data: sp, error: e1 }, { data: ae, error: e2 }, informes] = await Promise.all([
    admin.from("scraped_properties").select("id, comuna, superficie_m2, dormitorios, banos, condicion, is_active").in("id", ids).order("id").limit(60),
    admin.from("avisos_evaluados").select(`aviso_id, precio_uf, ${COLS.v}, ${COLS.s}, ${colFlujo === COLS.f ? COLS.f : `${COLS.f}, ${colFlujo}`}, arriendo, venta${regla ? ", nivel_activo, rebaja_comprar_pct" : ""}`).in("aviso_id", ids),
    informesDeExplorar(admin, userId),
  ]);
  reportarFalloQuery(e1, { ruta: RUTA, operacion: "avisos", userId });
  reportarFalloQuery(e2, { ruta: RUTA, operacion: "evaluados", userId });
  // Lo que dice el informe de los que ya analizó (05-nov-2026): la fila lo muestra a él, no a la noche.
  const resumenes = await resumenesDeInformes(admin, userId, ids.map((id) => informes[id]).filter((x): x is string => !!x));
  const avisos = new Map(((sp ?? []) as Array<Record<string, unknown>>).map((r) => [String(r.id), r]));
  const evals = new Map(((ae ?? []) as unknown as Array<Record<string, unknown>>).map((r) => [String(r.aviso_id), r]));
  const num = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  return ids.flatMap((id) => {
    const a = avisos.get(id);
    if (!a) return [];
    const e = evals.get(id);
    const cond = condicionDe(a.condicion);
    const arriendo = num((e?.arriendo as { monto?: unknown } | null | undefined)?.monto);
    return [guardadoDeFilas({
      avisoId: id, comuna: String(a.comuna ?? ""), m2: Math.round(Number(a.superficie_m2) || 0), tipologia: tipologiaDe(a.dormitorios, a.banos),
      condicion: cond, activo: a.is_active === true, informeId: informes[id] ?? null,
      resumen: informes[id] ? resumenes[informes[id]] ?? null : null,
      evaluacion: e ? { precioUF: num(e.precio_uf), veredicto: (e[COLS.v] as string | null) ?? null, score: num(e[COLS.s]), flujo: num(e[colFlujo]), arriendo, venta: (e.venta ?? null) as VentaRadio | null,
        ...(regla ? { nivel: (e.nivel_activo as string | null) ?? null, rebajaPct: num(e.rebaja_comprar_pct) } : {}) } : null,
      ...(regla ? { regla: { aporte: regla.aporte, plazo } } : {}),
    })];
  });
}
