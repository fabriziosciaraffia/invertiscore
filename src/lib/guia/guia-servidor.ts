// ─────────────────────────────────────────────────────────────────────────────
// La guía de búsqueda del lado del servidor (30-sep-2026): del informe de origen salen los números de
// la persona —pie, plazo, tasa— y el depto contra el que se buscan parecidos; los candidatos salen de
// `guia_candidatos` (avisos evaluados por el cron, sin sospechosos) y se RECALCULAN con esos números.
//
// SIN CONSULTAS EN VIVO por candidato: el arriendo, la venta, los gastos y la mediana comunal salen de la
// fila evaluada (`avisos_evaluados`). Y con la SONDA del motor (`sondaConPatch` sin parche: métricas, TIR,
// puntaje y gates), no con runAnalysis entero: la guía solo muestra lo que convienen, y un Comprar solo
// puede salir de un Comprar del puntaje —después vienen el rescate (Buscar → Ajustar) y el filtro del
// descuento (Ajustar → Buscar), que no tocan Comprar—. Medido el 30-sep-2026 en 450 pares candidato ×
// combinación: mismo Comprar, mismo puntaje y mismo flujo que runAnalysis, a 1,1 ms contra 96,5 ms.
//
// La guía se guarda por informe (`guias_calculadas`): se calcula al confirmarse el pago del pack y la
// pantalla la lee hecha; si todavía no está, la calcula ella.
//
// SOLO PUBLICADOS (01-oct-2026): al armarla se chequea la ficha de los mejores, de a uno, hasta juntar tres
// publicados (`MAX_LECTURAS_GUIA` GETs como mucho; un chequeo se recuerda 24 horas). Si ninguno se
// pudo chequear, no hay guía: la pantalla cae a la de siempre y no se guarda nada.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { sondaConPatch } from "@/lib/analysis";
import { tipologiaDe } from "@/lib/lo-que-sigue/perfil";
import { prefetchMedianaComunaVenta } from "@/lib/api-helpers/analisis-pipeline";
import type { SubmitContext } from "@/components/formulario-v4/wizardV4Payload";
import { payloadDeAviso, respuestasDeAviso, type AvisoParaEvaluar, type FilaEvaluacion } from "@/lib/avisos/evaluar-aviso";
import type { RazonSinCapital } from "@/lib/types";
import {
  MAX_CANDIDATOS_GUIA, RADIOS_GUIA_M, VENTANA_GUIA_DIAS, combinacionesGuia, elegirGuia, rangoParecido, textoDistancia,
  type CandidatoBase, type Combinacion, type Evaluado, type ResultadoGuia,
} from "./seleccion";
import { MAX_LECTURAS_GUIA, chequearPublicacion, type EstadoPublicacion } from "./publicacion";
import { almacenPublicacion, bajarFicha } from "./ficha-servidor";
import { claveEdificio } from "./ficha-anio";
import { PIE_DEPTOS, PLAZO_DEPTOS } from "@/lib/deptos/estandar";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import { reglaDeLoGuardado, veredictoParaElegir, type MarcaRegla, type ReglaMarca } from "@/lib/regla-comprar/correos";
import { nivelesPorId } from "@/lib/regla-comprar/nivel-servidor";

export interface OrigenGuia {
  /** El informe de origen; null en el origen SINTÉTICO de quien no tiene informes (origenSintetico). */
  analysisId: string | null;
  /** Sin informe (16-oct-2026, la puerta B): el pie, el plazo y la tasa salen del perfil manual y del mercado. */
  sintetico?: true;
  userId: string | null;
  comuna: string;
  lat: number;
  lng: number;
  m2: number;
  precioUF: number;
  dormitorios: number;
  piePct: number;
  plazoAnios: number;
  tasa: number;
  tasaMercado: number | null;
  razonSinPie: RazonSinCapital | null;
}

export interface CandidatoGuia extends CandidatoBase {
  comuna: string;
  lat: number;
  lng: number;
  m2: number;
  dormitorios: number;
  banos: number;
  condicion: "usado" | "nuevo";
  direccion: string | null;
  fechaEntrega: string | null;
  url: string | null;
  precioUF: number;
  antiguedadAnios: number | null;
  antiguedadOrigen: string | null;
  arriendo: FilaEvaluacion["arriendo"];
  venta: FilaEvaluacion["venta"] | null;
  gastosComunes: number | null;
  /** La mediana comunal guardada en la evaluación; null en filas anteriores a la columna. */
  medianaComuna: unknown | null;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

/** El informe de origen, si es de renta larga y trae con qué buscar. */
/**
 * `rentaCorta` (13-oct-2026): también un informe de renta corta sirve de origen, con su pie, su plazo y su tasa. Solo
 * para el semanal de quien solo analizó renta corta (semanal-servidor.ts › origenDePersona, y «Analizar este» con el
 * token de esa selección); la guía después del pack sigue siendo solo de renta larga.
 */
export async function leerOrigenGuia(admin: SupabaseClient, analysisId: string, opts: { rentaCorta?: boolean } = {}): Promise<OrigenGuia | null> {
  const { data } = await admin.from("analisis").select("id, user_id, tipo_analisis, comuna, input_data").eq("id", analysisId).maybeSingle();
  const corta = data?.tipo_analisis === "short-term" && !!opts.rentaCorta;
  if (!data || (data.tipo_analisis !== "long-term" && !corta)) return null;
  const i = (data.input_data ?? {}) as Record<string, unknown> & { zonaRadio?: { lat?: unknown; lng?: unknown } };
  // El wizard de renta corta guarda las coordenadas, la superficie y el precio con otros nombres.
  const lat = corta ? num(i.lat) : num(i.zonaRadio?.lat), lng = corta ? num(i.lng) : num(i.zonaRadio?.lng);
  const m2 = corta ? num(i.superficieUtil) : num(i.superficie), precioUF = corta ? num(i.precioCompraUF) : num(i.precio), dormitorios = num(i.dormitorios);
  const piePct = num(i.piePct), plazo = num(i.plazoCredito), tasa = num(i.tasaInteres);
  if (lat == null || lng == null || !m2 || !precioUF || dormitorios == null || piePct == null || !plazo || !tasa) return null;
  return {
    analysisId: data.id as string,
    userId: (data.user_id as string | null) ?? null,
    comuna: String(i.comuna ?? data.comuna ?? ""),
    lat, lng, m2, precioUF, dormitorios, piePct,
    plazoAnios: plazo,
    tasa,
    tasaMercado: num(i.tasaMercado),
    razonSinPie: (i.razonSinPie as RazonSinCapital | undefined) ?? null,
  };
}

/**
 * EL ORIGEN SINTÉTICO (16-oct-2026, la puerta B): la cuenta que nace en /deptos no tiene informe del que sacar su tasa,
 * su pie y su plazo. Se buscan con los de su perfil manual (el financiamiento por defecto si no los cambió) y la TASA DE MERCADO: lo
 * mismo con que /deptos le contó cuántos convienen. Solo para quien no tiene ningún informe (perfil-busqueda-servidor.ts
 * › soloManual); el lugar y el depto no existen (no hay parecidos que buscar), así que van en cero.
 */
export function origenSintetico(userId: string, perfil: { piePct: number | null; plazoAnios: number | null; comunas: string[]; dormitorios: number[] }, cfg: { tasa: number }): OrigenGuia {
  return {
    analysisId: null, sintetico: true, userId, comuna: perfil.comunas[0] ?? "", lat: 0, lng: 0, m2: 0, precioUF: 0,
    dormitorios: perfil.dormitorios[0] ?? 2, piePct: perfil.piePct ?? PIE_DEPTOS, plazoAnios: perfil.plazoAnios ?? PLAZO_DEPTOS,
    tasa: cfg.tasa, tasaMercado: cfg.tasa, razonSinPie: null,
  };
}

type FilaRpc = {
  id: string; comuna: string; lat: number; lng: number; superficie_m2: number; dormitorios: number; banos: number | null;
  condicion: string; direccion: string | null; fecha_entrega: string | null; url: string | null; distance_meters: number;
  precio_uf: number; antiguedad_anios: number | null; antiguedad_origen: string | null;
  arriendo: FilaEvaluacion["arriendo"]; venta: FilaEvaluacion["venta"] | null; gastos_comunes: number | null;
  mediana_comuna: unknown | null;
};

/** Los parecidos del origen, los más cercanos primero, hasta el radio mayor. Sin el mismo depto. */
export async function candidatosGuia(admin: SupabaseClient, o: OrigenGuia): Promise<CandidatoGuia[]> {
  const r = rangoParecido(o);
  const desde = new Date(Date.now() - VENTANA_GUIA_DIAS * 864e5).toISOString().replace("Z", "");
  const { data, error } = await admin.rpc("guia_candidatos", {
    center_lat: o.lat, center_lng: o.lng, radius_meters: RADIOS_GUIA_M[RADIOS_GUIA_M.length - 1], prop_dorms: o.dormitorios,
    m2_min: r.m2Min, m2_max: r.m2Max, uf_min: r.ufMin, uf_max: r.ufMax, desde, max_filas: MAX_CANDIDATOS_GUIA,
  });
  if (error) throw new Error(`guia_candidatos: ${error.message}`);
  return ((data ?? []) as FilaRpc[])
    .map((f) => ({
      avisoId: f.id,
      distanciaM: Number(f.distance_meters),
      comuna: f.comuna,
      lat: Number(f.lat),
      lng: Number(f.lng),
      m2: Number(f.superficie_m2),
      dormitorios: Number(f.dormitorios),
      banos: Number(f.banos) || 1,
      condicion: (f.condicion === "nuevo" ? "nuevo" : "usado") as "usado" | "nuevo",
      direccion: f.direccion,
      fechaEntrega: f.fecha_entrega,
      url: f.url,
      precioUF: Number(f.precio_uf),
      antiguedadAnios: f.antiguedad_origen === "ficha" ? f.antiguedad_anios : null,
      antiguedadOrigen: f.antiguedad_origen,
      arriendo: f.arriendo,
      venta: f.venta,
      gastosComunes: f.gastos_comunes,
      medianaComuna: f.mediana_comuna ?? null,
    }))
    // El mismo depto que la persona analizó (mismo lugar, precio y m²) no es un parecido.
    .filter((c) => !(c.distanciaM < 25 && Math.abs(c.precioUF - o.precioUF) < 1 && Math.abs(c.m2 - o.m2) < 1));
}

export function avisoDeCandidato(c: CandidatoGuia, antiguedadAnios: number | null = c.antiguedadAnios): AvisoParaEvaluar {
  return {
    id: c.avisoId, comuna: c.comuna, lat: c.lat, lng: c.lng, precioUF: c.precioUF, m2: c.m2, dormitorios: c.dormitorios,
    banos: c.banos, condicion: c.condicion, direccion: c.direccion, fechaEntrega: c.fechaEntrega, antiguedadAnios,
  };
}

/** El contexto del wizard desde lo que la fila evaluada ya resolvió (sin volver a pedir sugerencias). */
export function contextoDeFila(c: CandidatoGuia, cfg: { uf: number; tasa: number }): SubmitContext | null {
  const a = c.arriendo;
  if (!a) return null;
  const fuenteArr = a.radioFuente === "radio" || a.radioFuente === "comuna" || a.radioFuente === "comuna-m2" ? a.radioFuente : "sin-dato";
  const v = c.venta;
  return {
    ufCLP: cfg.uf,
    tasaMercado: cfg.tasa,
    arriendoSugerido: a.monto,
    arriendoN: a.n,
    arriendoFuente: fuenteArr,
    arriendoRango: null,
    muestraArriendo: null,
    precioM2UF: v?.precioM2UF ?? null,
    radiusUsed: a.radio,
    ggccSugerido: c.gastosComunes,
    ventaN: v?.n ?? 0,
    ventaFuente: v?.fuente === "radio" || v?.fuente === "comuna" ? v.fuente : "sin-dato",
    ventaUniverso: (v?.universo as SubmitContext["ventaUniverso"]) ?? null,
    ventaRadio: v?.radio ?? null,
  };
}

/** La guía para un informe de origen. `enVivo` cuenta los candidatos sin mediana guardada (filas viejas). */
export async function guiaPara(admin: SupabaseClient, o: OrigenGuia, cfg: { uf: number; tasa: number }, regla = false): Promise<ResultadoGuia<CandidatoGuia> & { enVivo: number; lecturas: number }> {
  const candidatos = await candidatosGuia(admin, o);
  // CON LA REGLA (tanda 6, 15-dic-2026): conviene el que es Comprar en la noche (la guía muestra solo los que convienen); el puntaje del
  // motor con los números de la persona solo ordena, sin mostrarse. La regla no mira el pie ni el plazo: con la regla, las combinaciones
  // de más pie o más plazo dan los mismos niveles, así que la guía no sale «ajustada».
  const niveles = regla ? await nivelesPorId(admin, candidatos.map((c) => c.avisoId)) : null;
  const asOf = new Date();
  const enVivo = new Map<string, Promise<unknown>>();
  const evaluar = async (c: CandidatoGuia, combo: Combinacion): Promise<Evaluado | null> => {
    const ctx = contextoDeFila(c, cfg);
    if (!ctx || !c.arriendo) return null;
    const body = payloadDeAviso(
      respuestasDeAviso(avisoDeCandidato(c), combo.piePct, o.tasa, c.arriendo.monto, { plazo: combo.plazoAnios, tasaMercado: cfg.tasa }),
      ctx,
    );
    // La mediana guardada en la evaluación; solo una fila anterior a la columna la pide en vivo, una vez.
    let mediana = c.medianaComuna;
    if (mediana == null) {
      if (!enVivo.has(c.avisoId)) enVivo.set(c.avisoId, prefetchMedianaComunaVenta(admin as never, body as never, cfg.uf).catch(() => undefined));
      mediana = await enVivo.get(c.avisoId);
    }
    const s = sondaConPatch(body as never, cfg.uf, mediana as never, asOf, {});
    if (niveles) {
      const n = niveles.get(c.avisoId);
      if (!n) return null;
      return { veredicto: veredictoParaElegir(n.nivel, n.rebajaPct), score: s.score != null ? Math.round(s.score) : null, flujo: s.metricas?.flujoMensual != null ? Math.round(s.metricas.flujoMensual) : null };
    }
    return {
      veredicto: s.veredicto,
      score: s.score != null ? Math.round(s.score) : null,
      flujo: s.metricas?.flujoMensual != null ? Math.round(s.metricas.flujoMensual) : null,
    };
  };
  // La ficha, de a uno y solo para los que la guía mostraría; con presupuesto de lecturas por guía.
  const almacen = almacenPublicacion(admin);
  let lecturas = 0, bloqueada = false;
  const publicado = async (c: CandidatoGuia): Promise<EstadoPublicacion> => {
    const r = await chequearPublicacion(
      { id: c.avisoId, url: c.url, edificio: claveEdificio(c) }, "guia", almacen, bajarFicha,
      { sinLeer: bloqueada || lecturas >= MAX_LECTURAS_GUIA },
    );
    lecturas += r.lectura?.gets ?? 0;
    if (r.lectura?.leida && r.lectura.motivo === "bloqueo") bloqueada = true;
    return r.estado;
  };
  const g = await elegirGuia(candidatos, combinacionesGuia({ piePct: o.piePct, plazoAnios: o.plazoAnios, razonSinPie: o.razonSinPie }), evaluar, publicado);
  return { ...g, enVivo: enVivo.size, lecturas };
}

/** Lo que la pantalla muestra y nada más: sin enlace al aviso ni textos del aviso. La tasa, la UF y el arriendo
 *  evaluado de cada depto (13-oct-2026) son para el aviso antes de gastar, que se muestra como el pop-up del wizard. */
export function respuestaGuia(o: OrigenGuia, g: ResultadoGuia<CandidatoGuia>, uf: number | null = null, regla: ReglaMarca = "motor") {
  return {
    disponible: true as const,
    // LA MARCA (tanda 6): con qué regla se armó la guía, y cada depto con la suya. Una guía guardada sin marca es de la regla vieja.
    regla,
    estado: g.estado,
    tasa: o.tasa,
    uf,
    origen: { tipologia: tipologiaDe(o.dormitorios, null), m2: Math.round(o.m2), precioUF: Math.round(o.precioUF) },
    combinacion: g.combinacion,
    radioM: g.radioM,
    items: g.items.map(({ c, ev }) => ({
      avisoId: c.avisoId,
      comuna: c.comuna,
      tipologia: tipologiaDe(c.dormitorios, c.banos),
      m2: Math.round(c.m2),
      precioUF: Math.round(c.precioUF),
      distancia: textoDistancia(c.distanciaM),
      veredicto: ev.veredicto,
      score: ev.score,
      flujo: ev.flujo,
      arriendo: c.arriendo?.monto ?? null,
      regla,
    } as { avisoId: string; comuna: string; tipologia: string | null; m2: number; precioUF: number; distancia: string; veredicto: string | null; score: number | null; flujo: number | null; arriendo: number | null } & MarcaRegla)),
  };
}
export type RespuestaGuiaServidor = ReturnType<typeof respuestaGuia> | { disponible: false };

/** Cuánto vale una guía guardada: los avisos se refrescan por semana, los precios cambian por día. */
export const VIGENCIA_GUIA_MS = 12 * 60 * 60 * 1000;

/** Calcula la guía del informe y la guarda (`guias_calculadas`). La llaman la confirmación del pago del
 *  pack —para que esté lista cuando la persona llega— y la pantalla si todavía no está. */
export async function calcularYGuardarGuia(admin: SupabaseClient, analysisId: string): Promise<RespuestaGuiaServidor> {
  const t0 = Date.now();
  const o = await leerOrigenGuia(admin, analysisId);
  if (!o) return { disponible: false };
  const cfg = await leerConfigGuia(admin);
  const regla = await reglaDeLaGuia(admin, o.userId);
  const g = await guiaPara(admin, o, cfg, regla);
  // Sin ningún publicado y con avisos que no se pudieron chequear, no se sabe: sin guía, y sin guardar.
  if (g.estado === "ninguno" && g.sinChequeo > 0) return { disponible: false };
  const resultado = respuestaGuia(o, g, cfg.uf, regla ? "activo" : "motor");
  const { error } = await admin.from("guias_calculadas").upsert({ analysis_id: analysisId, resultado, calculada_at: new Date().toISOString(), ms: Date.now() - t0 }, { onConflict: "analysis_id" });
  if (error) console.error("[guia] no se guardó:", error.message);
  return resultado;
}

/** La regla de la guía (tanda 6): la del dueño del informe. Con el interruptor en «prueba», solo para las cuentas de prueba. La guía no
 *  manda correos: se ve en la pantalla de la persona. */
export async function reglaDeLaGuia(admin: SupabaseClient, userId: string | null): Promise<boolean> {
  return userId ? reglaEncendida(admin, userId).catch(() => false) : false;
}

/** La guía guardada del informe, si está vigente y si se armó con la regla que hoy vale para su dueño (tanda 6: si no, se arma de nuevo). */
export async function guiaGuardada(admin: SupabaseClient, analysisId: string): Promise<RespuestaGuiaServidor | null> {
  const { data } = await admin.from("guias_calculadas").select("resultado, calculada_at").eq("analysis_id", analysisId).maybeSingle();
  if (!data || Date.now() - new Date(data.calculada_at as string).getTime() > VIGENCIA_GUIA_MS) return null;
  const resultado = data.resultado as RespuestaGuiaServidor;
  const { data: duenio } = await admin.from("analisis").select("user_id").eq("id", analysisId).maybeSingle();
  const hoy: ReglaMarca = (await reglaDeLaGuia(admin, (duenio?.user_id as string | null) ?? null)) ? "activo" : "motor";
  if (reglaDeLoGuardado(resultado as { regla?: unknown }) !== hoy) return null;
  // Si uno de sus avisos se despublicó después (lo vio otra guía o un clic), o salió del listado (el pase
  // diario lo dio de baja y cerrar_bajas lo sacó de avisos_evaluados), se arma de nuevo.
  const ids = resultado.disponible ? resultado.items.map((it) => it.avisoId) : [];
  if (ids.length > 0) {
    const { data: idas, error } = await admin.from("publicacion_avisos").select("aviso_id").in("aviso_id", ids).eq("estado", "despublicado");
    if (error || (idas?.length ?? 0) > 0) return null;
    const { data: siguen, error: e2 } = await admin.from("avisos_evaluados").select("aviso_id").in("aviso_id", ids);
    if (e2 || (siguen?.length ?? 0) < ids.length) return null;
  }
  return resultado;
}

/** La UF y la tasa de mercado del día (config). */
export async function leerConfigGuia(admin: SupabaseClient): Promise<{ uf: number; tasa: number }> {
  const { data } = await admin.from("config").select("key, value").in("key", ["uf_value", "tasa_hipotecaria"]);
  const m = new Map((data ?? []).map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  const uf = m.get("uf_value"), tasa = m.get("tasa_hipotecaria");
  if (!(uf && uf > 0) || !(tasa && tasa > 0)) throw new Error("config sin uf_value o tasa_hipotecaria");
  return { uf, tasa };
}
