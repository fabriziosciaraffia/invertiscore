// ─────────────────────────────────────────────────────────────────────────────
// MIS DEPTOS, EN EL SERVIDOR (15-dic-2026; la regla vive en mis-deptos.ts).
//   · accesoMisDeptos: EL ÚNICO lugar que decide si una persona ve Mis deptos (la página, el menú y su ruta lo llaman). No mira el
//     interruptor de Invierte con Franco. Se llama por pedido, después de `getUser()`, nunca dentro de un caché compartido.
//   · leerMisDeptos: las filas. Solo lee la base: ninguna lectura de la ficha (no gasta el cupo del mapa) y nada de scraped_properties
//     salvo las coordenadas del lugar (lugaresDeAvisos, la misma lectura del mapa).
//   · El modo y la lista se recuerdan 60 s por proceso. Si no se pueden leer: apagado.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcDividendo, sondaConPatch } from "@/lib/analysis";
import type { AnalisisInput } from "@/lib/types";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { capRatePct } from "@/lib/explorar/explorar";
import { codigosDeAvisos } from "@/lib/explorar/codigo-servidor";
import { lugaresDeAvisos, MAX_LUGARES_POR_PEDIDO } from "@/lib/explorar/lugar-servidor";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { leerBase } from "@/lib/invierte-v2/base-servidor";
import { caminoDepto, estadoEnBase } from "@/lib/invierte-v2/depto-flujo";
import { ultimaOrdenDe } from "@/lib/invierte-v2/servidor";
import { enlaceCompararCasa, enlaceCompararInicio } from "./comparar-mis";
import {
  CLAVE_LISTA_MIS_DEPTOS, CLAVE_MODO_MIS_DEPTOS, SUPUESTO_MIS, filasMisDeptos, leerListaMisDeptos, leerModoMisDeptos, puedeVerMisDeptos, veredictoMis,
  type CifrasMis, type FilaInforme, type FilaMisDeptos, type FilaOrden, type ModoMisDeptos, type OfertaMis,
} from "./mis-deptos";

const RUTA = "lib/mis-deptos";
/** Cuántos informes se leen como mucho (la persona con más tiene 21). */
export const MAX_INFORMES_MIS = 60;

// ── EL INTERRUPTOR ───────────────────────────────────────────────────────────
const VIDA_MS = 60_000;
let recordado: { modo: ModoMisDeptos; lista: string[]; at: number } | null = null;
export function olvidarInterruptorMisDeptos(): void { recordado = null; }

export async function interruptorMisDeptos(admin: SupabaseClient): Promise<{ modo: ModoMisDeptos; lista: string[] }> {
  if (recordado && Date.now() - recordado.at < VIDA_MS) return recordado;
  const { data, error } = await admin.from("config").select("key, value").in("key", [CLAVE_MODO_MIS_DEPTOS, CLAVE_LISTA_MIS_DEPTOS]);
  if (error) return { modo: "apagado", lista: [] };
  const m = new Map((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  recordado = { modo: leerModoMisDeptos(m.get(CLAVE_MODO_MIS_DEPTOS)), lista: leerListaMisDeptos(m.get(CLAVE_LISTA_MIS_DEPTOS)), at: Date.now() };
  return recordado;
}

/** Los informes de un aviso que cuentan: con el aviso de origen y sin pago pendiente (NULL también cuenta: no está pendiente). */
const informesDeAvisos = (admin: SupabaseClient, userId: string, cols: string) =>
  admin.from("analisis").select(cols).eq("user_id", userId).in("tipo_analisis", ["long-term", "short-term"])
    .not("input_data->origenAviso->>avisoId", "is", null).or("pending_payment.is.null,pending_payment.eq.false");

/** ¿Esta persona ve Mis deptos? Sin sesión, no. Sin poder leer, no. */
export async function accesoMisDeptos(admin: SupabaseClient, user: { id?: string | null; email?: string | null } | null | undefined): Promise<boolean> {
  if (!user?.id) return false;
  try {
    const { modo, lista } = await interruptorMisDeptos(admin);
    if (modo === "apagado") return false;
    const [inf, orden] = await Promise.all([
      informesDeAvisos(admin, user.id, "id").order("id").range(0, 0),
      ultimaOrdenDe(admin, user.id),
    ]);
    reportarFalloQuery(inf.error, { ruta: RUTA, operacion: "acceso", userId: user.id });
    return puedeVerMisDeptos({ modo, email: user.email, lista, tieneInforme: (inf.data ?? []).length > 0, tieneOrden: !!orden });
  } catch {
    return false;
  }
}

// ── LAS FILAS ────────────────────────────────────────────────────────────────
type Obj = Record<string, unknown>;
const num = (x: unknown): number | null => { const n = Number(x); return x != null && x !== "" && Number.isFinite(n) ? n : null; };
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
const txt = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : null);

interface FilaAnalisis { id: string; tipo_analisis: string; created_at: string; comuna: string | null; input_data: unknown; results: unknown }

/** Lo del mes de renta larga con el supuesto común: el motor sobre el input del informe, con otro pie, plazo y tasa. */
function alMesLarga(input: Obj, uf: number, tasa: number): number | null {
  try {
    const s = sondaConPatch(input as unknown as AnalisisInput, uf, undefined, new Date(), { piePct: SUPUESTO_MIS.piePct, plazoCredito: SUPUESTO_MIS.plazo, tasaInteres: tasa });
    return s.metricas?.flujoMensual != null ? Math.round(s.metricas.flujoMensual) : null;
  } catch {
    return null;
  }
}

/** Renta corta: el informe trae lo del mes con su propio pie y plazo; se cambia su dividendo por el del supuesto común (el resto del
 *  flujo no depende del financiamiento). null si falta un dato. */
export function alMesCortaConSupuesto(p: { flujoMensual: number | null; dividendoMensual: number | null; precioCLP: number | null; tasa: number }): number | null {
  const { flujoMensual: f, dividendoMensual: d, precioCLP: precio } = p;
  if (f == null || d == null || precio == null || !(precio > 0)) return null;
  const nuevo = calcDividendo(precio * (1 - SUPUESTO_MIS.piePct / 100), p.tasa, SUPUESTO_MIS.plazo);
  return Number.isFinite(nuevo) ? Math.round(f + d - nuevo) : null;
}

/** Una fila de informe, desde el informe (sin el lugar, el código ni si sigue publicado: los completa leerMisDeptos). */
export function filaDeInforme(a: FilaAnalisis, cfg: { uf: number; tasa: number }): FilaInforme | null {
  const input = obj(a.input_data), res = obj(a.results), oa = obj(input.origenAviso);
  const avisoId = txt(oa.avisoId);
  if (!avisoId) return null;
  const corta = a.tipo_analisis === "short-term";
  const precioUF = corta ? num(input.precioCompraUF) ?? (num(input.precioCompra) != null ? num(input.precioCompra)! / cfg.uf : null) : num(input.precio);
  const met = obj(res.metrics);
  const arriendo = corta ? num(met.ingresoEstabilizadoMensual) : num(input.arriendo);
  const cifras: CifrasMis = {
    precioUF,
    arriendo,
    rindePct: precioUF != null ? capRatePct(arriendo, precioUF, cfg.uf) : null,
    alMes: corta
      ? alMesCortaConSupuesto({ flujoMensual: num(met.flujoMensual), dividendoMensual: num(res.dividendoMensual), precioCLP: num(input.precioCompra) ?? (precioUF != null ? precioUF * cfg.uf : null), tasa: cfg.tasa })
      : alMesLarga(input, cfg.uf, cfg.tasa),
  };
  return {
    tipo: "informe", avisoId, modalidad: corta ? "corta" : "larga", informeId: a.id, creado: a.created_at,
    comuna: txt(a.comuna) ?? txt(input.comuna), lugar: null, codigo: null,
    dormitorios: num(input.dormitorios), banos: num(input.banos), m2: corta ? num(input.superficieUtil) : num(input.superficie),
    veredicto: veredictoMis(res.veredicto), publicado: true, cifras,
  };
}

/** El precio de la orden: el monto de la oferta si lo hay; si no, el rango que recomienda Franco; si no, null. */
export function ofertaMis(o: { montoUF?: number | null; pisoUF: number | null; altoUF: number | null } | null | undefined): OfertaMis | null {
  if (!o) return null;
  if (o.montoUF != null && Number.isFinite(Number(o.montoUF)) && Number(o.montoUF) > 0) return { tipo: "monto", uf: Number(o.montoUF) };
  if (o.pisoUF != null && o.altoUF != null && Number(o.pisoUF) > 0 && Number(o.altoUF) > 0) return { tipo: "rango", piso: Number(o.pisoUF), alto: Number(o.altoUF) };
  return null;
}

/** Las filas de la orden (los deptos elegidos), con el mismo chip y el mismo camino que la base de Invierte. */
async function filasDeOrden(admin: SupabaseClient, userId: string): Promise<FilaOrden[]> {
  const base = await leerBase(admin, userId);
  if (!base) return [];
  return base.elegidos.map((d): FilaOrden => {
    const e = estadoEnBase(d.etapa, base.preaprobacion, d.noAvanzaMotivo, d.oferta, new Date(), d.pausaAcuerdo === true);
    const c = caminoDepto(d.etapa, d.oferta, d.pausaAcuerdo === true);
    return {
      tipo: "orden", avisoId: d.avisoId, modalidad: "larga", informeId: null,
      comuna: d.datos.comuna ?? null, lugar: null, codigo: null, dormitorios: d.datos.dormitorios ?? null, banos: d.datos.banos ?? null, m2: d.datos.m2 ?? null,
      veredicto: veredictoMis(d.datos.veredicto), publicado: true,
      cifras: { precioUF: d.datos.precioUF ?? null, arriendo: null, rindePct: null, alMes: d.datos.flujoCLP ?? null },
      estado: { chip: e.chip, tono: e.tono, titulo: e.titulo ?? null },
      oferta: ofertaMis(d.oferta),
      camino: { actual: c.actual, total: c.pasos.length, pasos: c.pasos.map((p) => p.estado), nombre: e.titulo ?? c.pasos[c.actual - 1]?.t ?? null },
    };
  });
}

/** Las filas de Mis deptos de una persona. */
export async function leerMisDeptos(admin: SupabaseClient, userId: string): Promise<FilaMisDeptos[]> {
  const [inf, cfg, ordenes] = await Promise.all([
    informesDeAvisos(admin, userId, "id, tipo_analisis, created_at, comuna, input_data, results").order("created_at", { ascending: false }).range(0, MAX_INFORMES_MIS - 1),
    leerConfigGuia(admin),
    filasDeOrden(admin, userId).catch(() => [] as FilaOrden[]),
  ]);
  reportarFalloQuery(inf.error, { ruta: RUTA, operacion: "informes", userId });
  const informes = ((inf.data ?? []) as unknown as FilaAnalisis[]).map((a) => filaDeInforme(a, cfg)).filter((f): f is FilaInforme => !!f);
  const filas = filasMisDeptos(informes, ordenes);
  const ids = Array.from(new Set(filas.map((f) => f.avisoId)));
  if (!ids.length) return filas;
  // El lugar (de a 40, como lo pide el mapa), el código y si sigue publicado (una fila en avisos_evaluados).
  const tandas: string[][] = [];
  for (let i = 0; i < ids.length; i += MAX_LUGARES_POR_PEDIDO) tandas.push(ids.slice(i, i + MAX_LUGARES_POR_PEDIDO));
  const [lugares, codigos, ev] = await Promise.all([
    Promise.all(tandas.map((t) => lugaresDeAvisos(admin, t).catch(() => ({} as Record<string, string | null>)))).then((xs) => Object.assign({}, ...xs) as Record<string, string | null>),
    codigosDeAvisos(admin, ids).catch(() => ({} as Record<string, number>)),
    admin.from("avisos_evaluados").select("aviso_id").in("aviso_id", ids).order("aviso_id").range(0, ids.length - 1),
  ]);
  reportarFalloQuery(ev.error, { ruta: RUTA, operacion: "publicados", userId });
  const publicados = ev.error ? null : new Set(((ev.data ?? []) as { aviso_id: string }[]).map((r) => r.aviso_id));
  return filas.map((f) => ({ ...f, lugar: lugares[f.avisoId] ?? null, codigo: codigos[f.avisoId] ?? null, publicado: f.tipo === "orden" || !publicados || publicados.has(f.avisoId) }));
}

/** Cuántos análisis de la persona compara /comparar (con resultado) y Mis deptos no muestra: los hechos a mano y los demás que no son
 *  un informe de un aviso. Sin poder contar, 1: el inicio va a /comparar, que no deja a nadie sin la comparación. */
async function analisisFueraDeMis(admin: SupabaseClient, userId: string): Promise<number> {
  const [todos, enMis] = await Promise.all([
    admin.from("analisis").select("id", { count: "exact", head: true }).eq("user_id", userId).not("results", "is", null),
    admin.from("analisis").select("id", { count: "exact", head: true }).eq("user_id", userId).in("tipo_analisis", ["long-term", "short-term"])
      .not("input_data->origenAviso->>avisoId", "is", null).or("pending_payment.is.null,pending_payment.eq.false").not("results", "is", null),
  ]);
  if (todos.error || enMis.error || todos.count == null || enMis.count == null) return 1;
  return Math.max(0, todos.count - enMis.count);
}

/** El enlace «Comparar» del inicio (⚠ ACTA 17-dic-2026: nadie lo pierde). Con dos análisis o más siempre hay enlace: a la comparación
 *  de Mis deptos si la persona pasa la puerta, tiene ahí dos deptos comparables y nada queda fuera; si no, a /comparar
 *  (enlaceCompararInicio, en comparar-mis.ts). */
export async function enlaceCompararDelInicio(admin: SupabaseClient, user: { id?: string | null; email?: string | null }, total: number): Promise<string | null> {
  if (!(total >= 2)) return null;
  const enlaceMis = await enlaceCompararDeCasa(admin, user);
  const fueraDeMis = enlaceMis && user.id ? await analisisFueraDeMis(admin, user.id).catch(() => 1) : 0;
  return enlaceCompararInicio({ total, enlaceMis, fueraDeMis });
}

/** La comparación de Mis deptos para el inicio (15-dic-2026): solo si la persona entra a Mis deptos y tiene dos deptos comparables; si
 *  no, null. La decisión del enlace es de enlaceCompararDelInicio. */
export async function enlaceCompararDeCasa(admin: SupabaseClient, user: { id?: string | null; email?: string | null }): Promise<string | null> {
  if (!user.id || !(await accesoMisDeptos(admin, user))) return null;
  try {
    return enlaceCompararCasa(await leerMisDeptos(admin, user.id));
  } catch {
    return null;
  }
}
