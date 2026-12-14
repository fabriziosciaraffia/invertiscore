// ─────────────────────────────────────────────────────────────────────────────
// MI PERFIL DE INVERSIÓN, EN EL SERVIDOR (asesoría e2, 30-nov-2026). Lee el perfil declarado (inv_perfiles) de quien tiene la asesoría
// habilitada y arma la página /explorar/perfil: el tope con su tipo de perfil, sus deptos (los elegidos que siguen en el universo, con lo
// que dejan a SU plazo), «Lo que mejora tu resultado» con cifras del motor (la palanca del pie, la segunda renta si sube el tope y la
// preaprobación) y «Lo que suele pedir el banco». Un perfil sin tipo (el de Invierte con Franco, sin la asesoría) no cuenta. Tier
// ASESORIA §28.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { accesoAsesoriaDe } from "./acceso-servidor";
import { universoAsesoria } from "./servidor";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import { capRate } from "./tres";
import { cercaDelMetro } from "./lugar";
import { tarjetasDelPerfil, type TarjetaDepto } from "./tarjetas";
import { conveniencia, palanca } from "./palanca";
import { avisosDelPerfil, capacidad, topeConMasPie, MAS_PIE_UF, type Experiencia, type Numeros, type TipoPerfil, type TipoRenta } from "./capacidad";
import { chipsDePerfil, documentosBanco, lugarPalanca, topeOtraRenta } from "./mi-perfil";
import { modoDePerfil } from "./perfil";
import { leerPreaprobacion } from "@/lib/invierte-v2/preaprobacion-servidor";
import { hoyChile } from "@/lib/invierte-v2/preaprobacion";
import { aprobadaVigente, preaprobadoSegunDocumentos, topeConAprobada } from "@/lib/invierte-v2/puente-perfil";
import type { PlazoMascara } from "./aporte";

export interface MiPerfil {
  tipo: TipoPerfil;
  topeUF: number;
  plazo: number;
  preaprobado: Numeros["preaprobado"];
  deptos: Array<TarjetaDepto & { m2: number | null }>;
  mejora: {
    pie: { tipo: "deptos"; pieUF: number; desde: number; n: number } | { tipo: "tope"; masUF: number; topeUF: number } | null;
    /** La palanca del aporte, cuando es la que más mueve. */
    aporte: { aporte: number; desde: number; n: number } | null;
    /** «en tus comunas», «cerca del metro» o «en Santiago». */
    lugar: string;
    otraRenta: number | null;
    preaprobacion: boolean;
  };
  banco: string[];
  // Lo que solo estaba en la hoja y sirve (arreglos antes del merge, §29.1).
  tipoRenta: TipoRenta;
  /** La lupa: true si respondió «Sí, algo» (los pasos antes de pedir el crédito). */
  lupa: boolean | null;
  avisos: Array<"boletas" | "segunda">;
  /** Con plazo corto: «Con tu plazo de 20 años, convienen X de los Y». */
  conveniencia: { x: number; y: number } | null;
  interesNuevos: boolean;
  /** Sin pie (parte C, 01-dic-2026): no se le muestran deptos que no puede comprar; el mensaje de los nuevos, con su cuota si la dijo. */
  soloNuevos: { cuotaPieCLP: number | null } | null;
}

const COLUMNAS = "tipo_perfil, tope_uf, pie_tiene, plazo_anios, preaprobado, tipo_renta, renta_liquida_clp, rango_edad, pie_uf, otras_cuotas_clp, tope_supuestos, elegidos, comunas, donde, aporte_mensual_clp, experiencia, lupa, interes_nuevos";

/** ¿Tiene Mi perfil de inversión? (el de la asesoría: con tipo de perfil y tope). */
export async function tienePerfilInversion(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await admin.from("inv_perfiles").select("tipo_perfil, tope_uf").eq("user_id", userId).maybeSingle();
  return !!data?.tipo_perfil && data.tope_uf != null;
}

export async function miPerfilDe(p: { userId: string; dispositivoHash: string | null }): Promise<MiPerfil | null> {
  const acceso = await accesoAsesoriaDe({ dispositivoHash: p.dispositivoHash, userId: p.userId });
  if (!acceso.habilitada) return null;
  const admin = createServiceClient();
  const { data: f } = await admin.from("inv_perfiles").select(COLUMNAS).eq("user_id", p.userId).maybeSingle();
  if (!f?.tipo_perfil || f.tope_uf == null) return null;
  // Con la regla de Comprar (tanda 4): el universo de la regla, el mismo con que se eligieron sus 3 al guardar.
  const regla = await reglaEncendida(admin, p.userId).catch(() => false);
  const [cfg, universo, pre] = await Promise.all([leerConfigGuia(admin), universoAsesoria(regla), leerPreaprobacion(admin, p.userId)]);
  const plazo = (Number(f.plazo_anios) || 30) as PlazoMascara;
  const chips = chipsDePerfil(f);
  const tipoRenta = (f.tipo_renta ?? "contrato") as TipoRenta;
  // CON UNA PREAPROBACIÓN APROBADA Y VIGENTE (parte 4b de Franco en el depto, 07-dic-2026): la MISMA cuenta que la base de Invierte
  // (`topeConAprobada`), con el pie que tiene, no el número guardado (que con el pie_tiene = «si» de la asesoría salía de monto ÷ 0,8).
  const aprob = aprobadaVigente(pre.doc, hoyChile());
  const topeUF = aprob
    ? topeConAprobada({ preaprobado: "tengo", pieTiene: (f.pie_tiene as "si" | "parte" | "no" | null) ?? null, pieUF: f.pie_uf == null ? null : Number(f.pie_uf), rentaCLP: f.renta_liquida_clp == null ? null : Number(f.renta_liquida_clp), otrasCuotasCLP: Number(f.otras_cuotas_clp ?? 0), noDiceRenta: f.renta_liquida_clp == null, plazoAnios: plazo, tipoRenta }, aprob, { tasaPct: cfg.tasa, uf: cfg.uf })
    : Number(f.tope_uf);
  const elegidos = Array.isArray(f.elegidos) ? (f.elegidos as string[]) : [];
  const porId = new Map(universo.map((c) => [c.id, c]));
  const cs = elegidos.map((id) => porId.get(id)).filter((c): c is NonNullable<typeof c> => !!c);
  const m2De = new Map(cs.map((c) => [c.id, c.m2 ?? null]));
  const deptos = tarjetasDelPerfil(cs.map((c) => ({ id: c.id, comuna: c.comuna, dormitorios: c.dormitorios, precioUF: c.precioUF, flujo: c.flujo[plazo], cap: capRate(c, cfg.uf), lat: c.lat, lng: c.lng })), { plazo, tasaPct: cfg.tasa, uf: cfg.uf })
    .map((t) => ({ ...t, m2: m2De.get(t.id) ?? null }));
  let pie: MiPerfil["mejora"]["pie"] = null;
  let aporte: MiPerfil["mejora"]["aporte"] = null;
  let otraRenta: number | null = null;
  // Las comunas también con el «cerca de este depto» de Invierte (02-dic-2026): sus comunas son las del depto con que entró.
  const comunas = (f.donde === "comuna" || f.donde === "convenga" || f.donde === "cerca") && Array.isArray(f.comunas) ? (f.comunas as string[]) : [];
  if (chips) {
    const cfgM = { tasaPct: cfg.tasa, uf: cfg.uf };
    const perfilTres = { plazo, aporte: f.aporte_mensual_clp == null ? Number.MAX_SAFE_INTEGER : Number(f.aporte_mensual_clp), topeUF, comunas, enLugar: f.donde === "metro" ? cercaDelMetro : undefined, uf: cfg.uf };
    const pal = palanca(universo, perfilTres, chips, cfgM);
    if (pal?.tipo === "pie") pie = { tipo: "deptos", pieUF: pal.pieUF, desde: pal.desde, n: pal.n };
    else {
      if (pal?.tipo === "aporte") aporte = { aporte: pal.aporte, desde: pal.desde, n: pal.n };
      const mas = topeConMasPie(capacidad(chips, cfgM));
      if (mas != null && mas > topeUF) pie = { tipo: "tope", masUF: MAS_PIE_UF, topeUF: mas };
    }
    otraRenta = topeOtraRenta(chips, cfgM);
  }
  // inv_documentos manda sobre lo que dijo en el chat (etapa 1 bis, 02-dic-2026).
  const preaprobado = preaprobadoSegunDocumentos({ aprobada: !!aprob, enRevision: pre.estado === "en_revision" || pre.otra?.estado === "en_revision" }, (chips?.preaprobado ?? f.preaprobado ?? "no") as Numeros["preaprobado"]);
  const experiencia = (["primera", "uno", "varios"].includes(f.experiencia as string) ? f.experiencia : "primera") as Experiencia;
  return {
    tipo: f.tipo_perfil as TipoPerfil, topeUF, plazo, preaprobado, deptos,
    mejora: { pie, aporte, lugar: lugarPalanca(modoDePerfil(f.donde, comunas), comunas.length), otraRenta, preaprobacion: preaprobado !== "tengo" },
    banco: documentosBanco(tipoRenta),
    tipoRenta,
    lupa: typeof f.lupa === "boolean" ? f.lupa : null,
    avisos: avisosDelPerfil({ tipoRenta, experiencia }),
    conveniencia: plazo < 30 ? conveniencia(universo, plazo) : null,
    interesNuevos: f.interes_nuevos === true,
    // Sin pie: el pie guardado es 0 (o los chips dicen «< UF 300» sin monto, o «Lo pagaría en cuotas»).
    // LA PLATA AL MES, UNA SOLA (decisión de Fabrizio, 01-dic-2026): el aporte es la fuente; la cuota de los chips queda para los perfiles
    // guardados antes, sin aporte. Sin migración: se lee lo que haya.
    soloNuevos: Number(f.pie_uf ?? 0) === 0 ? { cuotaPieCLP: f.aporte_mensual_clp != null ? Number(f.aporte_mensual_clp) : chips ? capacidad(chips, { tasaPct: cfg.tasa, uf: cfg.uf }).cuotaPieCLP : null } : null,
  };
}
