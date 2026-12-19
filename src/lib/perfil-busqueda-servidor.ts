// El perfil de búsqueda desde la base (02-oct-2026): las filas de `perfiles_inversion` de la persona
// (una por informe; el plazo sale del `input_data` de cada informe) y lo editado a mano en
// `perfil_busqueda`. La regla de cómo se juntan vive en perfil-busqueda.ts (puro).
// Los informes de renta larga SIN fila en `perfiles_inversion` (anteriores al 28-sep-2026, cuando nació
// la tabla) entran también, armados desde su `input_data` (`filaDesdeInforme`, 05-oct-2026): el perfil se
// alimenta de TODOS sus informes, y el correo semanal le llega a quien tenga uno.
// SIN INFORMES (16-oct-2026, la puerta B): la cuenta que nace en /deptos tiene solo su perfil a mano, y con él tiene su
// perfil de renta larga (o el de renta corta, si eligió renta corta): el semanal la busca igual (`soloManual`).
import type { SupabaseClient } from "@supabase/supabase-js";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { tipologiaDe } from "@/lib/lo-que-sigue/perfil";
import { MANUAL_VACIO, perfilDeBusqueda, type FilaPerfilInforme, type Horizonte, type Modalidad, type PerfilBusqueda, type PerfilManual } from "./perfil-busqueda";

const RUTA = "lib/perfil-busqueda";
const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};
const horiz = (v: unknown): Horizonte | null => (v === "ya" || v === "meses" || v === "mirando" ? v : null);
const modal = (v: unknown): Modalidad | null => (v === "ltr" || v === "str" ? v : null);

export interface PerfilDeLaPersona {
  perfil: PerfilBusqueda;
  /**
   * LOS DOS PERFILES (14-oct-2026, el semanal de renta corta): el de renta larga, armado solo con sus informes de renta
   * larga, y el de renta corta, solo con los de renta corta (o, si eligió renta corta a mano y no tiene ninguno, con
   * todos). null = no tiene ese perfil. Lo editado a mano (comunas, dormitorios, precio, pie, plazo) vale para los dos.
   * `perfil` sigue siendo el de siempre, para quienes ya lo leían.
   */
  perfilLtr: PerfilBusqueda | null;
  perfilStr: PerfilBusqueda | null;
  manual: PerfilManual;
  /** No tiene ningún informe: todo sale de lo editado a mano (el semanal la busca con el origen sintético). */
  soloManual: boolean;
  semanalBajaAt: string | null;
  /** Entró solo por «Avísame cuando me alcance» sin perfil de búsqueda (19-dic-2026): sin semanal, con los demás correos. */
  semanalSoloAvisoAt: string | null;
  regaloOtorgadoAt: string | null;
  /** Desde cuándo vale su respuesta a «¿Cuándo piensas comprar?» (05-oct-2026, el «Ya» vence a los 60 días). */
  horizonteDesde: string | null;
  inmediatoBajaAt: string | null;
  yaPreguntaAt: string | null;
  /** «Avísame cuando me alcance» (Mi perfil, 19-dic-2026): desde cuándo lo pidió; vale como un «Ya» para los avisos (inmediato.ts › estadoYa). */
  avisarAlcanceAt: string | null;
}

/** Un informe de renta larga como fila de perfil, desde lo que la persona puso en el wizard. */
export function filaDesdeInforme(a: { created_at: string; comuna: string | null; input_data: unknown }): FilaPerfilInforme {
  const i = (a.input_data ?? {}) as Record<string, unknown>;
  return {
    creadoAt: a.created_at,
    tipologia: tipologiaDe(i.dormitorios, i.banos),
    comuna: (typeof i.comuna === "string" && i.comuna.trim() ? i.comuna : a.comuna) ?? null,
    modalidad: "ltr",
    presupuestoUf: num(i.precio),
    piePct: num(i.piePct),
    plazoAnios: num(i.plazoCredito),
    prefTipologia: null,
    prefComuna: null,
    prefModalidad: null,
    horizonte: null,
  };
}

/**
 * Un informe de renta corta como fila de perfil (13-oct-2026): SOLO para quien no tiene ningún informe de renta larga
 * (leerPerfilBusqueda). Así quien solo analizó renta corta tiene comunas, dormitorios y precio, y recibe el semanal con
 * los deptos de renta larga de sus comunas (semanal-servidor.ts › prepararSeleccion).
 */
export function filaDesdeInformeStr(a: { created_at: string; comuna: string | null; input_data: unknown }): FilaPerfilInforme {
  const i = (a.input_data ?? {}) as Record<string, unknown>;
  return {
    ...filaDesdeInforme(a),
    modalidad: "str",
    presupuestoUf: num(i.precioCompraUF),
  };
}

export async function leerPerfilBusqueda(admin: SupabaseClient, userId: string): Promise<PerfilDeLaPersona> {
  const [{ data: filas, error: e1 }, { data: man, error: e2 }, { data: ltr, error: e3 }, { data: str, error: e4 }] = await Promise.all([
    admin.from("perfiles_inversion")
      .select("analysis_id, created_at, tipologia, comuna, modalidad, presupuesto_uf, pie_pct, pref_tipologia, pref_comuna, pref_modalidad, horizonte_compra, pref_actualizado_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(200),
    admin.from("perfil_busqueda").select("*").eq("user_id", userId).maybeSingle(),
    admin.from("analisis").select("id, created_at, comuna, input_data").eq("user_id", userId).eq("tipo_analisis", "long-term")
      .order("created_at", { ascending: false }).limit(200),
    admin.from("analisis").select("id, created_at, comuna, input_data").eq("user_id", userId).eq("tipo_analisis", "short-term")
      .order("created_at", { ascending: false }).limit(200),
  ]);
  reportarFalloQuery(e4, { ruta: RUTA, operacion: "leer-informes-str", userId });
  reportarFalloQuery(e3, { ruta: RUTA, operacion: "leer-informes", userId });
  reportarFalloQuery(e1, { ruta: RUTA, operacion: "leer-perfiles", userId });
  reportarFalloQuery(e2, { ruta: RUTA, operacion: "leer-manual", userId });
  const ids = (filas ?? []).map((f) => f.analysis_id as string);
  const plazos = new Map<string, number | null>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await admin.from("analisis").select("id, input_data").in("id", ids.slice(i, i + 100));
    for (const a of data ?? []) plazos.set(a.id as string, num((a.input_data as Record<string, unknown> | null)?.plazoCredito));
  }
  const informes: FilaPerfilInforme[] = (filas ?? []).map((f) => ({
    creadoAt: f.created_at as string,
    tipologia: (f.tipologia as string | null) ?? null,
    comuna: (f.comuna as string | null) ?? null,
    modalidad: modal(f.modalidad) ?? "ltr",
    presupuestoUf: num(f.presupuesto_uf),
    piePct: num(f.pie_pct),
    plazoAnios: plazos.get(f.analysis_id as string) ?? null,
    prefTipologia: (f.pref_tipologia as string | null) ?? null,
    prefComuna: (f.pref_comuna as string | null) ?? null,
    prefModalidad: modal(f.pref_modalidad),
    horizonte: horiz(f.horizonte_compra),
  }));
  const conFila = new Set(ids);
  const efectiva = (f: FilaPerfilInforme): Modalidad => f.prefModalidad ?? f.modalidad;
  const filasLtr = informes.filter((f) => efectiva(f) === "ltr");
  const filasStr = informes.filter((f) => efectiva(f) === "str");
  for (const a of ltr ?? []) {
    if (conFila.has(a.id as string)) continue;
    const fila = filaDesdeInforme({ created_at: a.created_at as string, comuna: (a.comuna as string | null) ?? null, input_data: a.input_data });
    informes.push(fila);
    filasLtr.push(fila);
  }
  for (const a of str ?? []) {
    if (conFila.has(a.id as string)) continue;
    filasStr.push(filaDesdeInformeStr({ created_at: a.created_at as string, comuna: (a.comuna as string | null) ?? null, input_data: a.input_data }));
  }
  // Quien solo tiene informes de renta corta (13-oct-2026): sus informes cuentan para el perfil. Con uno solo de renta
  // larga, nada cambia.
  if ((ltr ?? []).length === 0 && !informes.some((f) => f.modalidad === "ltr")) {
    for (const a of str ?? []) {
      if (conFila.has(a.id as string)) continue;
      informes.push(filaDesdeInformeStr({ created_at: a.created_at as string, comuna: (a.comuna as string | null) ?? null, input_data: a.input_data }));
    }
  }
  const m = man as Record<string, unknown> | null;
  const manual: PerfilManual = m
    ? {
        dormitorios: Array.isArray(m.dormitorios) ? (m.dormitorios as number[]) : null,
        comunas: Array.isArray(m.comunas) ? (m.comunas as string[]) : null,
        precioMaxUf: num(m.precio_max_uf),
        precioMinUf: num(m.precio_min_uf),
        modalidad: modal(m.modalidad),
        piePct: num(m.pie_pct),
        plazoAnios: num(m.plazo_anios),
        tasaPct: num(m.tasa_pct),
        horizonte: horiz(m.horizonte_compra),
      }
    : MANUAL_VACIO;
  // La respuesta vigente sale de lo editado a mano o del informe más reciente que la tiene (perfilDeBusqueda).
  const conHorizonte = (filas ?? []).find((f) => horiz(f.horizonte_compra) != null);
  const horizonteDesde = manual.horizonte
    ? ((m?.actualizado_at as string | null) ?? null)
    : conHorizonte ? ((conHorizonte.pref_actualizado_at as string | null) ?? (conHorizonte.created_at as string)) : null;
  const soloManual = informes.length === 0 && filasStr.length === 0 && m != null;
  return {
    perfil: perfilDeBusqueda(informes, manual),
    perfilLtr: filasLtr.length > 0 ? perfilDeBusqueda(filasLtr, manual) : soloManual && manual.modalidad !== "str" ? perfilDeBusqueda([], manual) : null,
    perfilStr: filasStr.length > 0 ? perfilDeBusqueda(filasStr, manual)
      : manual.modalidad === "str" && filasLtr.length > 0 ? perfilDeBusqueda(filasLtr, manual)
      : soloManual && manual.modalidad === "str" ? perfilDeBusqueda([], manual) : null,
    manual,
    soloManual,
    semanalBajaAt: (m?.semanal_baja_at as string | null) ?? null,
    semanalSoloAvisoAt: (m?.semanal_solo_aviso_at as string | null) ?? null,
    regaloOtorgadoAt: (m?.regalo_otorgado_at as string | null) ?? null,
    horizonteDesde,
    inmediatoBajaAt: (m?.inmediato_baja_at as string | null) ?? null,
    yaPreguntaAt: (m?.ya_pregunta_at as string | null) ?? null,
    avisarAlcanceAt: (m?.avisar_alcance_at as string | null) ?? null,
  };
}
