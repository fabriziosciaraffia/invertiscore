// ─────────────────────────────────────────────────────────────────────────────
// EL PERFIL Y LAS OPCIONES, EN EL SERVIDOR (Invierte con Franco, etapa 2, 18-nov-2026).
//   · contextoPerfil: lo que se precarga (comunas de entrada y de perfil_busqueda, el pie sugerido, lo ya guardado).
//   · confirmarPerfil: calcula hasta cuánto (perfil.ts › hastaCuanto), guarda inv_perfiles y escribe en perfil_busqueda las
//     comunas y el tope —el MISMO perfil de la selección semanal— guardando el precio máximo anterior en tope_supuestos para
//     poder volver. Sin renta (la estimación menos precisa) el tope NO reemplaza el precio máximo. Nada se escribe antes.
//   · calcularOpciones: el depto de entrada y los que convienen y le alcanzan en sus comunas (deptos_candidatos, usados), con
//     sus etiquetas; los persiste en inv_deptos (lo que deja de alcanzar se marca, no se borra) y anota en la bitácora, con la
//     orden, qué deptos le presentó Franco (se conserva seis años).
// ─────────────────────────────────────────────────────────────────────────────
import type { TipoRenta } from "@/lib/tope/regla";
import { desdeVigente } from "@/lib/avisos/ventana-lectura-servidor";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findNearestStation } from "@/lib/metro-stations";
import { fichasDe } from "./ficha-depto-servidor";
import type { CifrasDepto } from "./cifras";
import { capRatePct } from "@/lib/explorar/explorar";
import { hastaCuanto, comunasPrecargadas, ayudaPie, type PedidoPerfil, type Tope, type Objetivo, type Preocupacion, type Donde } from "./perfil";
import { casoDe, etiquetar, vsParecidos, type Caso, type Etiqueta, type OpcionDepto } from "./opciones";
import { MAX_RECOMENDADOS, cuantasPedir, esNivel, nivelDelBloque, type NivelAlt } from "./alternativas";
import { metrosEntre } from "./detalles-modo";
import { recomendable, type LecturaFranco } from "./lectura-franco";
import { leerLecturas } from "./lectura-franco-servidor";
import { anotar, esCuentaTest, leerPersona, ultimaOrdenDe, type ContextoPedido } from "./servidor";
import type { PerfilComparable } from "./base";
import { modoAlternativas, supuestosDeInvierte } from "./puente-perfil";
import { reglaEncendida } from "@/lib/regla-comprar/interruptor";
import type { NivelActivo } from "@/lib/activo/regla-activo";
import { veredictoParaElegir } from "@/lib/regla-comprar/correos";

const T_PERFILES = "inv_perfiles";
const T_DEPTOS = "inv_deptos";
const TODOS_DORMS = [0, 1, 2, 3, 4, 5, 6];
const TASA_RESPALDO = 4.1;

export interface PerfilInv {
  userId: string;
  objetivo: Objetivo;
  preocupaciones: Preocupacion[];
  comunas: string[];
  /** «¿Dónde buscamos?» (19-nov-2026): la columna es no nula y por defecto «cerca». */
  donde: Donde;
  preaprobado: "tengo" | "tramite" | "no";
  montoPreaprobadoUF: number | null;
  pieTiene: "si" | "parte" | "no" | null;
  pieUF: number | null;
  rentaCLP: number | null;
  otrasCuotasCLP: number | null;
  noDiceRenta: boolean;
  topeUF: number | null;
  topeFuente: Tope["fuente"] | null;
  topeSupuestos: Record<string, unknown> | null;
  avisarCuandoAlcance: boolean;
  esPrueba: boolean;
  updatedAt: string;
  /** EL PERFIL DE LA ASESORÍA (27-nov-2026): de dónde salió, el plazo que la edad permite, cómo recibe la renta, el tope por pie y
   *  los 3 deptos que eligió. Manda sobre el paso de perfil de Invierte (asesoria-servidor.ts). */
  origen: "invierte" | "asesoria";
  plazoAnios: number | null;
  tipoRenta: TipoRenta | null;
  topePieUF: number | null;
  elegidos: string[];
}

const aPerfil = (f: Record<string, unknown>): PerfilInv => ({
  userId: f.user_id as string, objetivo: f.objetivo as Objetivo, preocupaciones: (f.preocupaciones as Preocupacion[]) ?? [], comunas: (f.comunas as string[]) ?? [],
  donde: f.donde === "comuna" || f.donde === "convenga" || f.donde === "metro" ? f.donde : "cerca",
  preaprobado: f.preaprobado as PerfilInv["preaprobado"], montoPreaprobadoUF: f.monto_preaprobado_uf == null ? null : Number(f.monto_preaprobado_uf),
  pieTiene: (f.pie_tiene as PerfilInv["pieTiene"]) ?? null, pieUF: f.pie_uf == null ? null : Number(f.pie_uf), rentaCLP: (f.renta_liquida_clp as number | null) ?? null,
  otrasCuotasCLP: (f.otras_cuotas_clp as number | null) ?? null, noDiceRenta: f.no_dice_renta === true, topeUF: f.tope_uf == null ? null : Number(f.tope_uf),
  topeFuente: (f.tope_fuente as PerfilInv["topeFuente"]) ?? null, topeSupuestos: (f.tope_supuestos as Record<string, unknown> | null) ?? null,
  avisarCuandoAlcance: f.avisar_cuando_alcance === true, esPrueba: f.es_prueba === true, updatedAt: f.updated_at as string,
  origen: f.origen === "asesoria" ? "asesoria" : "invierte", plazoAnios: f.plazo_anios == null ? null : Number(f.plazo_anios),
  tipoRenta: f.tipo_renta === "boletas" || f.tipo_renta === "ambas" || f.tipo_renta === "contrato" ? f.tipo_renta : null,
  topePieUF: f.tope_pie_uf == null ? null : Number(f.tope_pie_uf), elegidos: Array.isArray(f.elegidos) ? (f.elegidos as string[]) : [],
});

export async function leerPerfilInv(admin: SupabaseClient, userId: string): Promise<PerfilInv | null> {
  const { data } = await admin.from(T_PERFILES).select("*").eq("user_id", userId).maybeSingle();
  return data ? aPerfil(data as Record<string, unknown>) : null;
}

/** La tasa del motor y la UF del día (config). Sin ellas, la tasa de respaldo del repo y la UF del último valor guardado. */
export async function mercado(admin: SupabaseClient): Promise<{ tasaPct: number; uf: number }> {
  const { data } = await admin.from("config").select("key, value").in("key", ["tasa_hipotecaria", "uf_value"]);
  const v = (k: string) => Number((data ?? []).find((f) => f.key === k)?.value);
  const tasa = v("tasa_hipotecaria");
  const uf = v("uf_value");
  return { tasaPct: Number.isFinite(tasa) && tasa > 0 ? tasa : TASA_RESPALDO, uf: Number.isFinite(uf) && uf > 0 ? uf : 40000 };
}

interface DeptoBase { avisoId: string; comuna: string; precioUF: number | null }
async function deptoEntrada(admin: SupabaseClient, avisoId: string | null): Promise<DeptoBase | null> {
  if (!avisoId) return null;
  const [{ data: sp }, { data: ae }] = await Promise.all([
    admin.from("scraped_properties").select("id, comuna").eq("id", avisoId).order("id").limit(1).maybeSingle(),
    admin.from("avisos_evaluados").select("precio_uf").eq("aviso_id", avisoId).maybeSingle(),
  ]);
  return sp ? { avisoId, comuna: sp.comuna as string, precioUF: ae?.precio_uf == null ? null : Number(ae.precio_uf) } : null;
}

export interface ContextoPerfil {
  comunas: string[];
  deEntrada: string | null;
  dePerfil: string[];
  pieSugeridoUF: number | null;
  /** «Para el depto que elegiste necesitas UF X (20 %)», solo si en el contacto dijo que tiene el pie (20-nov-2026). */
  pieAyudaUF: number | null;
  guardado: PerfilInv | null;
  tasaPct: number;
  uf: number;
}

export async function contextoPerfil(admin: SupabaseClient, userId: string): Promise<ContextoPerfil> {
  const [persona, guardado, { data: pb }, m] = await Promise.all([
    leerPersona(admin, userId), leerPerfilInv(admin, userId),
    admin.from("perfil_busqueda").select("comunas").eq("user_id", userId).maybeSingle(), mercado(admin),
  ]);
  const entrada = await deptoEntrada(admin, persona?.avisoOrigen ?? null);
  // Lo ya confirmado manda; si no, la comuna de entrada y las del perfil de la selección semanal.
  const pre = comunasPrecargadas(entrada?.comuna ?? null, guardado?.comunas?.length ? guardado.comunas : ((pb?.comunas as string[] | null) ?? []));
  // El pie solo viene de lo que la persona escribió antes (su perfil guardado); nada financiero se deduce del depto (20-nov-2026).
  return { ...pre, pieSugeridoUF: guardado?.pieUF ?? null, pieAyudaUF: ayudaPie(persona?.pie ?? null, entrada?.precioUF ?? null), guardado, tasaPct: m.tasaPct, uf: m.uf };
}

export type ResultadoPerfil = { ok: true; tope: Tope; editado: boolean } | { ok: false; error: "sin-orden" | "guardar" };

export async function confirmarPerfil(admin: SupabaseClient, user: { id: string; email: string | null }, pedido: PedidoPerfil, ctx: ContextoPedido | null): Promise<ResultadoPerfil> {
  const orden = await ultimaOrdenDe(admin, user.id);
  if (!orden) return { ok: false, error: "sin-orden" };
  const [m, previo, { data: pb }, esPrueba] = await Promise.all([
    mercado(admin), leerPerfilInv(admin, user.id), admin.from("perfil_busqueda").select("comunas, precio_max_uf").eq("user_id", user.id).maybeSingle(), esCuentaTest(admin, user.id),
  ]);
  // UNA SOLA REGLA (27-nov-2026): la misma cuenta que la asesoría, con el plazo por edad y el tipo de renta de su perfil si los tiene.
  const tope = hastaCuanto({ ...pedido, tasaPct: m.tasaPct, uf: m.uf, aprobadaUF: previo?.topeFuente === "aprobada" ? Number(previo.topeSupuestos?.aprobadaUF ?? 0) || null : null, plazoAnios: previo?.plazoAnios ?? null, tipoRenta: previo?.tipoRenta ?? null });
  const reemplaza = tope.fuente !== "solo_pie";
  // El precio máximo anterior: el que había la PRIMERA vez que el tope lo reemplazó (para poder volver a él).
  const anterior = (previo?.topeSupuestos?.precioMaxAnterior as { valor: number | null } | undefined) ?? (pb ? { valor: pb.precio_max_uf == null ? null : Number(pb.precio_max_uf) } : { valor: null });
  // Las comunas de antes (pedido de Fabrizio, 18-nov-2026): las del perfil de búsqueda la PRIMERA vez que el perfil las pisa, para
  // que Reiniciar prueba las devuelva. Un perfil confirmado antes de este cambio no las tiene: no se inventan con las ya pisadas.
  const comunasAnterior = previo
    ? ((previo.topeSupuestos?.comunasAnterior as { valor: string[] | null } | undefined) ?? null)
    : { valor: (pb?.comunas as string[] | null | undefined) ?? null };
  // El cambio del perfil (entrega 2, lámina 3.3-perfil-editado): lo de antes y lo de ahora, y cómo estaban sus deptos ANTES del
  // recálculo, para que «Perfil actualizado» diga qué entra y qué queda fuera aunque la página se recargue.
  const ultimoCambio = previo ? await cambioDelPerfil(admin, user.id, previo, pedido, tope.topeUF) : null;
  const supuestos = { ...tope.supuestos, limita: tope.limita, porPieUF: tope.porPieUF, creditoUF: tope.creditoUF, precioMaxAnterior: anterior, reemplazoPrecioMax: reemplaza, ...(comunasAnterior ? { comunasAnterior } : {}), ...(previo?.topeSupuestos?.aprobadaUF ? { aprobadaUF: previo.topeSupuestos.aprobadaUF } : {}), ...(ultimoCambio ? { ultimoCambio } : {}),
    // Un perfil guardado pide una búsqueda nueva de alternativas (las que no eligió se descartan abajo); después la lista queda fija.
    buscarAlternativas: true };
  const fila = {
    user_id: user.id, objetivo: pedido.objetivo, preocupaciones: pedido.preocupaciones, comunas: pedido.comunas, donde: pedido.donde, preaprobado: pedido.preaprobado,
    monto_preaprobado_uf: pedido.montoPreaprobadoUF, pie_tiene: pedido.pieTiene, pie_uf: pedido.pieUF, renta_liquida_clp: pedido.rentaCLP,
    // EL PUENTE (02-dic-2026, etapa 1 bis): suma a lo que había —las respuestas del chat (chips, cuota del pie) y la marca de adopción se quedan—.
    otras_cuotas_clp: pedido.otrasCuotasCLP, no_dice_renta: pedido.noDiceRenta, tope_uf: tope.topeUF, tope_fuente: tope.fuente, tope_supuestos: supuestosDeInvierte(previo?.topeSupuestos ?? null, supuestos),
    es_prueba: esPrueba, updated_at: new Date().toISOString(),
  };
  const { error } = await admin.from(T_PERFILES).upsert(fila, { onConflict: "user_id" });
  if (error) return { ok: false, error: "guardar" };
  // Un perfil nuevo es una búsqueda nueva (láminas del 19-nov-2026): las opciones de Franco que no eligió se descartan y el
  // resultado pide otras; las que ya eligió se quedan y siguen contando para el cupo de tres (alternativas.ts).
  if (previo) await admin.from(T_DEPTOS).update({ estado: "descartado", updated_at: new Date().toISOString() }).eq("user_id", user.id).eq("origen", "franco").eq("estado", "opcion");
  // UN SOLO PERFIL: las comunas y (salvo sin renta) el tope van también al de la selección semanal.
  const pbFila: Record<string, unknown> = { user_id: user.id, comunas: pedido.comunas, actualizado_at: new Date().toISOString() };
  if (reemplaza && tope.topeUF > 0) pbFila.precio_max_uf = Math.round(tope.topeUF);
  const r = await admin.from("perfil_busqueda").upsert(pbFila, { onConflict: "user_id" });
  if (r.error) console.error("[inv2] perfil_busqueda:", r.error.message);
  await anotar(admin, { userId: user.id, email: user.email, ordenId: orden.id, actor: "persona", accion: previo ? "perfil_actualizado" : "perfil_confirmado", detalle: { tope_uf: tope.topeUF, fuente: tope.fuente, comunas: pedido.comunas }, ctx, esPrueba });
  return { ok: true, tope, editado: !!ultimoCambio && ultimoCambio.deptos.some((d) => d.estado === "elegido") };
}

export interface CambioPerfil { antes: PerfilComparable; despues: PerfilComparable; at: string; deptos: { avisoId: string; alcanza: boolean; estado: string }[] }

async function cambioDelPerfil(admin: SupabaseClient, userId: string, previo: PerfilInv, pedido: PedidoPerfil, topeUF: number): Promise<CambioPerfil> {
  const { data } = await admin.from(T_DEPTOS).select("aviso_id, alcanza, estado").eq("user_id", userId);
  return {
    antes: { pieUF: previo.pieUF, rentaCLP: previo.rentaCLP, otrasCuotasCLP: previo.otrasCuotasCLP, comunas: previo.comunas, topeUF: previo.topeUF, montoPreaprobadoUF: previo.montoPreaprobadoUF },
    despues: { pieUF: pedido.pieUF, rentaCLP: pedido.rentaCLP, otrasCuotasCLP: pedido.otrasCuotasCLP, comunas: pedido.comunas, topeUF, montoPreaprobadoUF: pedido.montoPreaprobadoUF },
    at: new Date().toISOString(),
    deptos: (data ?? []).map((d) => ({ avisoId: d.aviso_id as string, alcanza: d.alcanza === true, estado: d.estado as string })),
  };
}

// ── LAS OPCIONES ─────────────────────────────────────────────────────────────
export interface FilaCandidato { id: string; comuna: string; lat: number | null; lng: number | null; superficie_m2: number | null; dormitorios: number | null; banos: number | null; condicion: string | null; precio_uf: number; arriendo: { monto?: number } | null; venta: { precioM2UF?: number; n?: number } | null; score_cron: number | null; flujo: number | null }

const desde = (admin: SupabaseClient) => desdeVigente(admin);

export function aOpcion(f: FilaCandidato, topeUF: number, esEntrada: boolean, veredicto: string | null): OpcionDepto {
  const est = f.lat != null && f.lng != null ? findNearestStation(Number(f.lat), Number(f.lng), "active") : null;
  const precio = Number(f.precio_uf);
  return {
    avisoId: f.id, comuna: f.comuna, dormitorios: f.dormitorios, banos: f.banos, m2: f.superficie_m2 == null ? null : Number(f.superficie_m2), precioUF: precio,
    veredicto, score: f.score_cron, flujoCLP: f.flujo, arriendoCLP: f.arriendo?.monto ?? null, vsParecidosPct: vsParecidos(precio, f.superficie_m2 == null ? null : Number(f.superficie_m2), f.venta),
    metro: est ? { estacion: est.station.name, metros: est.distance } : null, esEntrada, alcanza: precio <= topeUF + 0.5,
  };
}

async function candidatos(admin: SupabaseClient, comunas: string[], ufMax: number, regla = false): Promise<FilaCandidato[]> {
  // CON LA REGLA PARA LA PERSONA (tanda 6): los que convienen por nivel (`regla` de deptos_candidatos, migración 20261216). Sin la regla, la
  // misma llamada de siempre, sin el parámetro.
  const { data, error } = await admin.rpc("deptos_candidatos", { comunas, dorms: TODOS_DORMS, uf_min: 0, uf_max: ufMax, desde: await desde(admin), pie: 20, max_filas: 40, plazo: 30, ...(regla ? { regla: true } : {}) });
  if (error) throw new Error(`opciones: ${error.message}`);
  return ((data ?? []) as FilaCandidato[]).filter((f) => (f.condicion ?? "usado") === "usado");
}

/** El depto de entrada con los mismos campos (aunque no dé Comprar o no le alcance). */
export async function filaEntrada(admin: SupabaseClient, avisoId: string, regla = false): Promise<{ fila: FilaCandidato; veredicto: string | null; negociable: boolean } | null> {
  const [{ data: sp }, { data: ae }] = await Promise.all([
    admin.from("scraped_properties").select("id, comuna, lat, lng, superficie_m2, dormitorios, banos, condicion").eq("id", avisoId).order("id").limit(1).maybeSingle(),
    admin.from("avisos_evaluados").select("precio_uf, arriendo, venta, score_20, flujo_20, veredicto_20, negociar_20, nivel_activo, rebaja_comprar_pct").eq("aviso_id", avisoId).maybeSingle(),
  ]);
  if (!sp || !ae?.precio_uf) return null;
  // CON LA REGLA PARA LA PERSONA (tanda 6): el veredicto es el del nivel (Comprar; Ajustar con precio objetivo hasta 15 %; si no, Buscar
  // otra), y «negociable» es ese Ajustar. El puntaje queda para ordenar; los chips del flujo no lo muestran (PuntajeInvierte.tsx).
  const vRegla = regla ? veredictoParaElegir((ae.nivel_activo as NivelActivo | null) ?? null, ae.rebaja_comprar_pct == null ? null : Number(ae.rebaja_comprar_pct)) : null;
  return {
    fila: { id: sp.id as string, comuna: sp.comuna as string, lat: sp.lat as number | null, lng: sp.lng as number | null, superficie_m2: sp.superficie_m2 as number | null, dormitorios: sp.dormitorios as number | null, banos: sp.banos as number | null, condicion: (sp.condicion as string | null) ?? "usado", precio_uf: Number(ae.precio_uf), arriendo: ae.arriendo as FilaCandidato["arriendo"], venta: ae.venta as FilaCandidato["venta"], score_cron: (ae.score_20 as number | null) ?? null, flujo: (ae.flujo_20 as number | null) ?? null },
    veredicto: regla ? vRegla : (ae.veredicto_20 as string | null) ?? null,
    negociable: regla ? vRegla === "AJUSTA SUPUESTOS" : ae.negociar_20 != null,
  };
}

/** El depto más barato que conviene en sus comunas, sin tope: para decir cuánto le falta (caso 2). Por tramos de precio. */
async function masBarato(admin: SupabaseClient, comunas: string[], desdeUF: number, regla = false): Promise<number | null> {
  for (const techo of [desdeUF * 1.3, desdeUF * 1.8, desdeUF * 3, 100000]) {
    const filas = await candidatos(admin, comunas, Math.max(techo, 1), regla);
    if (filas.length) return Math.min(...filas.map((f) => Number(f.precio_uf)));
  }
  return null;
}

export interface ResultadoOpciones {
  caso: Caso;
  opciones: OpcionDepto[];
  etiquetas: Record<string, Etiqueta>;
  /** Los que ya eligió (siguen aunque hoy no le alcancen; quedan marcados). */
  elegidos: string[];
  entrada: OpcionDepto | null;
  /** Las cuatro cifras del depto de entrada (23-nov-2026), de la misma fuente que la ficha y la base (ficha-depto-servidor.ts). */
  cifrasEntrada: CifrasDepto | null;
  masBaratoUF: number | null;
  perfil: PerfilInv;
  /** Láminas del 19-nov-2026: de qué nivel salieron las alternativas (el subtítulo dice su verdad) y a qué distancia está cada una. */
  nivel: NivelAlt;
  distancias: Record<string, number | null>;
  /** El nivel de cada alternativa (20-nov-2026): el subtítulo dice cuántas hay de cada uno cuando se mezclan. */
  niveles: Record<string, NivelAlt | null>;
  /** «Lo que ve Franco» de los que ya la tienen (entrega 4); los demás la piden aparte y se completan solos. */
  lecturas: Record<string, LecturaFranco>;
}

interface FilaDepto { aviso_id: string; estado: string; origen: string; alcanza: boolean | null; datos: Record<string, unknown> | null; created_at: string | null }

/** Las alternativas nuevas de la función `invierte_alternativas` (aplicada por Claude el 19-nov-2026), con el nivel que usó. */
async function pedirAlternativas(admin: SupabaseClient, p: { aviso: string; modo: Donde; tope: number; excluir: string[]; cuantas: number; regla?: boolean }): Promise<{ filas: { avisoId: string; distanciaM: number | null }[]; nivel: NivelAlt }> {
  // «metro» (el «Cerca del metro» del chat) no lo conoce la función: se busca alrededor del depto, como «cerca» (puente-perfil.ts).
  const { data, error } = await admin.rpc("invierte_alternativas", { p_aviso: p.aviso, p_modo: modoAlternativas(p.modo), p_tope: p.tope, p_comunas: null, p_excluir: p.excluir, p_max: p.cuantas, ...(p.regla ? { p_regla: true } : {}) });
  if (error) throw new Error(`alternativas: ${error.message}`);
  const rows = (data ?? []) as { aviso_id: string | null; distancia_m: number | null; nivel: string }[];
  const nivel = esNivel(rows[0]?.nivel) ? (rows[0].nivel as NivelAlt) : "solo_elegido";
  return { filas: rows.filter((r) => r.aviso_id).slice(0, p.cuantas).map((r) => ({ avisoId: r.aviso_id as string, distanciaM: r.distancia_m == null ? null : Number(r.distancia_m) })), nivel };
}

const esUuid = (x: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);

/** Hasta tres parecidos que SÍ le alcanzan, cerca de un depto que está fuera de su rango (20-nov-2026, decisión de Fabrizio; pantalla de
 *  sumar). La misma función de alternativas y los mismos filtros que el resultado, alrededor de ESE depto, sin los de su base; una
 *  alternativa con alerta grave no se ofrece. Solo lee. */
export async function parecidosQueAlcanzan(admin: SupabaseClient, userId: string, avisoId: string, topeUF: number): Promise<(OpcionDepto & { distanciaM: number | null })[]> {
  if (!esUuid(avisoId) || !(topeUF > 0)) return [];
  const regla = await reglaEncendida(admin, userId).catch(() => false);
  const { data: base } = await admin.from(T_DEPTOS).select("aviso_id").eq("user_id", userId).in("estado", ["elegido", "opcion"]);
  const excluir = Array.from(new Set([...(base ?? []).map((f) => f.aviso_id as string), avisoId])).filter(esUuid);
  const pedidas = await pedirAlternativas(admin, { aviso: avisoId, modo: "cerca", tope: topeUF, excluir, cuantas: MAX_RECOMENDADOS * 2, regla }).catch(() => ({ filas: [] as { avisoId: string; distanciaM: number | null }[], nivel: "solo_elegido" as NivelAlt }));
  const lecturas = await leerLecturas(admin, pedidas.filas.map((r) => r.avisoId));
  const filas = pedidas.filas.filter((r) => recomendable(lecturas[r.avisoId])).slice(0, MAX_RECOMENDADOS);
  const out = await Promise.all(filas.map(async (r) => { const e = await filaEntrada(admin, r.avisoId, regla); return e ? { ...aOpcion(e.fila, topeUF, false, e.veredicto), distanciaM: r.distanciaM } : null; }));
  return out.filter((o): o is OpcionDepto & { distanciaM: number | null } => !!o && o.alcanza && o.veredicto === "COMPRAR");
}

/**
 * EL RESULTADO (láminas del 19-nov-2026): el depto con que entró primero y, como mucho, MAX_RECOMENDADOS alternativas de Franco
 * en todo el flujo (alternativas.ts). Las que ya estaban como opción y siguen valiendo se quedan; las que ya eligió cuentan para
 * el cupo; solo se piden a la función las que faltan, excluyendo su base. Una opción que dejó de valer (ya no conviene, no le
 * alcanza o no está) se descarta y libera su cupo.
 */
export async function calcularOpciones(admin: SupabaseClient, user: { id: string; email: string | null }): Promise<ResultadoOpciones | null> {
  const [perfil, persona, orden, regla] = await Promise.all([leerPerfilInv(admin, user.id), leerPersona(admin, user.id), ultimaOrdenDe(admin, user.id), reglaEncendida(admin, user.id).catch(() => false)]);
  if (!perfil || !orden) return null;
  const tope = perfil.topeUF ?? 0;
  const avisoEntrada = persona?.avisoOrigen ?? orden.avisoId;
  const [ent, { data: previosData }] = await Promise.all([
    avisoEntrada ? filaEntrada(admin, avisoEntrada, regla) : Promise.resolve(null),
    admin.from(T_DEPTOS).select("aviso_id, estado, origen, alcanza, datos, created_at").eq("user_id", user.id),
  ]);
  const previos = (previosData ?? []) as FilaDepto[];
  const entrada = ent ? aOpcion(ent.fila, tope, true, ent.veredicto) : null;
  const ahora = new Date().toISOString();

  // 1 · Las de Franco que ya estaban: las elegidas cuentan siempre; las opciones se revalidan con los datos de hoy.
  const deFrancoPrev = previos.filter((f) => f.origen === "franco" && (f.estado === "opcion" || f.estado === "elegido")).sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
  const filasPrev = await Promise.all(deFrancoPrev.map(async (f) => ({ f, e: await filaEntrada(admin, f.aviso_id, regla) })));
  const lecturasPrev = await leerLecturas(admin, deFrancoPrev.map((f) => f.aviso_id));
  const elegidasFranco = filasPrev.filter((x) => x.f.estado === "elegido");
  const opcionesValidas: typeof filasPrev = [];
  const descartar: string[] = [];
  for (const x of filasPrev.filter((y) => y.f.estado === "opcion")) {
    // Una opción de antes de las láminas del 19-nov-2026 no trae el nivel de la función: no salió de esta búsqueda, se reemplaza.
    const vale = x.e && x.e.veredicto === "COMPRAR" && Number(x.e.fila.precio_uf) <= tope + 0.5 && esNivel(x.f.datos?.nivel)
      // Con alerta grave (para remodelar, remate, derechos o acciones, sin fotos del interior) no se recomienda (entrega 4).
      && recomendable(lecturasPrev[x.f.aviso_id]);
    if (vale && elegidasFranco.length + opcionesValidas.length < MAX_RECOMENDADOS) opcionesValidas.push(x);
    else descartar.push(x.f.aviso_id);
  }
  if (descartar.length) await admin.from(T_DEPTOS).update({ estado: "descartado", updated_at: ahora }).eq("user_id", user.id).in("aviso_id", descartar);

  // 2 · Las que faltan, de la función, sin su base (elegidos y opciones) ni el depto con que entró. LAS ALTERNATIVAS QUEDAN FIJAS
  //     desde que se muestran (decisión de Fabrizio, 20-nov-2026): se piden todas solo en la primera búsqueda después de guardar el
  //     perfil (o si nunca hubo una); después, solo para reemplazar las que dejaron de valer en esta pasada. Antes, cada visita
  //     rellenaba el cupo: si la primera búsqueda halló 2 «cerca», la siguiente amplió a 3 km y sumó una tercera sin aviso.
  const buscarTodas = perfil.topeSupuestos?.buscarAlternativas === true || !previos.some((f) => f.origen === "franco");
  const cuantas = Math.min(cuantasPedir(elegidasFranco.length + opcionesValidas.length), buscarTodas ? MAX_RECOMENDADOS : descartar.length);
  const excluir = Array.from(new Set([...previos.filter((f) => f.estado === "elegido" || f.estado === "opcion").map((f) => f.aviso_id), ...(avisoEntrada ? [avisoEntrada] : [])])).filter(esUuid);
  const pedidas = cuantas > 0 && avisoEntrada && esUuid(avisoEntrada) && tope > 0
    ? await pedirAlternativas(admin, { aviso: avisoEntrada, modo: perfil.donde, tope, excluir, cuantas: cuantas + MAX_RECOMENDADOS, regla })
    : { filas: [], nivel: "solo_elegido" as NivelAlt };
  // Se piden de más por si alguna ya tiene alerta grave: esas no se recomiendan, y se toman las siguientes hasta el cupo.
  const lecturasNuevas = await leerLecturas(admin, pedidas.filas.map((r) => r.avisoId));
  const nuevasE = (await Promise.all(pedidas.filas.filter((r) => recomendable(lecturasNuevas[r.avisoId])).slice(0, cuantas).map(async (r) => ({ r, e: await filaEntrada(admin, r.avisoId, regla) })))).filter((x) => !!x.e);
  // La primera búsqueda se hizo: desde ahora la lista queda fija (hasta que edite el perfil).
  if (buscarTodas && perfil.topeSupuestos?.buscarAlternativas === true) {
    await admin.from(T_PERFILES).update({ tope_supuestos: { ...perfil.topeSupuestos, buscarAlternativas: false } }).eq("user_id", user.id);
  }

  // 3 · Lo que se muestra: el de entrada, las de Franco que siguen (opción y elegidas) y las nuevas; nunca más de tres de Franco.
  const deFranco = [
    ...[...elegidasFranco, ...opcionesValidas].map((x) => ({ o: x.e ? aOpcion(x.e.fila, tope, false, x.e.veredicto) : null, nivel: (x.f.datos?.nivel as NivelAlt | undefined) ?? null, dist: (x.f.datos?.distanciaM as number | null | undefined) ?? null })),
    ...nuevasE.map((x) => ({ o: aOpcion(x.e!.fila, tope, false, x.e!.veredicto), nivel: pedidas.nivel, dist: x.r.distanciaM })),
  ].filter((x): x is { o: OpcionDepto; nivel: NivelAlt | null; dist: number | null } => !!x.o).slice(0, MAX_RECOMENDADOS);
  const opciones = [...(entrada ? [entrada] : []), ...deFranco.map((x) => x.o)];
  const nivel = nivelDelBloque(deFranco.map((x) => x.nivel));
  // La distancia al suyo, con las coordenadas de los dos (la misma que mide la función; también para las elegidas de antes).
  const punto = (f: FilaCandidato | undefined) => (f && f.lat != null && f.lng != null ? { lat: Number(f.lat), lng: Number(f.lng) } : null);
  const pEntrada = punto(ent?.fila);
  const filaDe = new Map([...filasPrev, ...nuevasE.map((x) => ({ f: null, e: x.e }))].filter((x) => x.e).map((x) => [x.e!.fila.id, x.e!.fila]));
  const distancias = Object.fromEntries(deFranco.map((x) => { const pa = punto(filaDe.get(x.o.avisoId)); return [x.o.avisoId, pEntrada && pa ? Math.round(metrosEntre(pEntrada, pa)) : x.dist]; }));
  const niveles = Object.fromEntries(deFranco.map((x) => [x.o.avisoId, x.nivel]));
  const etiquetas = Object.fromEntries(etiquetar(opciones));
  const caso = casoDe(opciones);
  const masBaratoUF = caso === "caso2" ? await masBarato(admin, entrada?.comuna ? [entrada.comuna] : perfil.comunas, Math.max(tope, 500), regla) : null;

  // 4 · Persistir: lo nuevo entra como opción de Franco (con su nivel y su distancia); el de entrada y lo que ya estaba se actualiza.
  const yaEstaban = new Map(previos.map((p) => [p.aviso_id, p]));
  const datosDe = (o: OpcionDepto, extra: Record<string, unknown>) => ({ precioUF: o.precioUF, veredicto: o.veredicto, score: o.score, flujoCLP: o.flujoCLP, comuna: o.comuna, m2: o.m2, dormitorios: o.dormitorios, banos: o.banos, ...extra });
  const filasUpsert = [
    ...(entrada ? [{ o: entrada, extra: {} as Record<string, unknown>, origen: "entrada" }] : []),
    ...deFranco.map((x) => ({ o: x.o, extra: { nivel: x.nivel, distanciaM: x.dist } as Record<string, unknown>, origen: "franco" })),
  ].map(({ o, extra, origen }) => {
    const prev = yaEstaban.get(o.avisoId);
    return {
      user_id: user.id, aviso_id: o.avisoId, estado: prev && prev.estado !== "descartado" ? prev.estado : "opcion", origen: prev?.origen ?? origen,
      etiqueta: etiquetas[o.avisoId] ?? null, alcanza: o.alcanza, fuera_de_alcance_at: o.alcanza ? null : ahora,
      datos: datosDe(o, extra), es_prueba: perfil.esPrueba, updated_at: ahora,
    };
  });
  if (filasUpsert.length) await admin.from(T_DEPTOS).upsert(filasUpsert, { onConflict: "user_id,aviso_id" });
  const nuevos = opciones.filter((o) => !yaEstaban.has(o.avisoId) || yaEstaban.get(o.avisoId)?.estado === "descartado");
  if (nuevos.length) await anotar(admin, { userId: user.id, email: user.email, ordenId: orden.id, actor: "sistema", accion: "depto_presentado", detalle: { avisos: nuevos.map((o) => ({ aviso_id: o.avisoId, etiqueta: etiquetas[o.avisoId] ?? null, precio_uf: o.precioUF, nivel: o.esEntrada ? null : nivel })) }, esPrueba: perfil.esPrueba });
  const elegidos = previos.filter((p) => p.estado === "elegido" && opciones.some((o) => o.avisoId === p.aviso_id)).map((p) => p.aviso_id);
  const lecturas = await leerLecturas(admin, opciones.map((o) => o.avisoId));
  // El cap rate bruto de cada opción (20-nov-2026): el mismo número que la tarjeta del mapa.
  const m = await mercado(admin);
  const conCap = opciones.map((o) => ({ ...o, capRatePct: capRatePct(o.arriendoCLP, o.precioUF, m.uf) }));
  const cifrasEntrada = entrada ? (await fichasDe(admin, [entrada.avisoId], { [entrada.avisoId]: entrada.precioUF }, { [entrada.avisoId]: entrada.flujoCLP }))[entrada.avisoId]?.cifras ?? null : null;
  return { caso, opciones: conCap, etiquetas, elegidos, entrada, cifrasEntrada, masBaratoUF, perfil, nivel, distancias, niveles, lecturas };
}

// ── LA ELECCIÓN ──────────────────────────────────────────────────────────────
export type ResultadoEleccion = { ok: true; elegidos: string[] } | { ok: false; error: "vacio" | "maximo" | "fuera" | "guardar" };

/** «Seguir con estos N»: los marcados pasan a elegidos (como mucho MAX_ACTIVOS); solo opciones que le alcanzan. Lo que el
 *  resultado no mostró (lo sumado desde el mapa) no se toca: solo se sueltan las del resultado que no marcó. */
export async function elegir(admin: SupabaseClient, user: { id: string; email: string | null }, avisoIds: string[], max: number, ctx: ContextoPedido | null): Promise<ResultadoEleccion> {
  const ids = Array.from(new Set(avisoIds.filter((x) => typeof x === "string")));
  if (!ids.length) return { ok: false, error: "vacio" };
  if (ids.length > max) return { ok: false, error: "maximo" };
  const [{ data: filas }, orden] = await Promise.all([admin.from(T_DEPTOS).select("aviso_id, alcanza, es_prueba").eq("user_id", user.id).in("aviso_id", ids), ultimaOrdenDe(admin, user.id)]);
  if ((filas ?? []).length !== ids.length || (filas ?? []).some((f) => !f.alcanza)) return { ok: false, error: "fuera" };
  const ahora = new Date().toISOString();
  const a = await admin.from(T_DEPTOS).update({ estado: "elegido", elegido_at: ahora, updated_at: ahora }).eq("user_id", user.id).in("aviso_id", ids);
  const b = await admin.from(T_DEPTOS).update({ estado: "opcion", elegido_at: null, updated_at: ahora }).eq("user_id", user.id).eq("estado", "elegido").in("origen", ["entrada", "franco"]).not("aviso_id", "in", `(${ids.map((x) => `"${x}"`).join(",")})`);
  if (a.error || b.error) return { ok: false, error: "guardar" };
  await tareasGestionar(admin, user.id, ids, (filas ?? []).some((f) => f.es_prueba));
  await anotar(admin, { userId: user.id, email: user.email, ordenId: orden?.id ?? null, actor: "persona", accion: "deptos_elegidos", detalle: { avisos: ids }, ctx, esPrueba: (filas ?? []).some((f) => f.es_prueba) });
  return { ok: true, elegidos: ids };
}

/** Cada depto elegido deja una tarea «gestionar al corredor» (entrega 2, lámina 3.3-sumar-otro-depto: «adentro cae una tarea
 *  para gestionar al corredor»). Una pendiente por persona y depto (índice único): elegirlo de nuevo no la duplica. */
export async function tareasGestionar(admin: SupabaseClient, userId: string, avisoIds: string[], esPrueba: boolean): Promise<void> {
  for (const aviso_id of avisoIds) {
    const { error } = await admin.from("inv_tareas").insert({ user_id: userId, tipo: "gestionar_corredor", aviso_id, es_prueba: esPrueba });
    if (error && error.code !== "23505") console.error("[inv2] tarea gestionar:", error.message);
  }
}

/** «Avísenme cuando algo me alcance»: se anota en el perfil y crea una tarea (el envío del aviso es de otra etapa). */
export async function pedirAviso(admin: SupabaseClient, user: { id: string; email: string | null }, avisoId: string | null): Promise<boolean> {
  const perfil = await leerPerfilInv(admin, user.id);
  if (!perfil) return false;
  const p = await admin.from(T_PERFILES).update({ avisar_cuando_alcance: true, updated_at: new Date().toISOString() }).eq("user_id", user.id);
  const t = await admin.from("inv_tareas").insert({ user_id: user.id, tipo: "avisar_alcance", aviso_id: avisoId, detalle: { tope_uf: perfil.topeUF, comunas: perfil.comunas }, es_prueba: perfil.esPrueba });
  // Una tarea pendiente igual ya existe (índice único): no es un error.
  return !p.error && (!t.error || t.error.code === "23505");
}
