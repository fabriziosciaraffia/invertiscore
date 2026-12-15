// ─────────────────────────────────────────────────────────────────────────────
// El correo semanal del lado del servidor (02-oct-2026): armar la selección de una persona (domingo),
// releerla antes de mandar (lunes), el regalo y el chequeo al clic. Las reglas viven en semanal.ts (puro).
//
// La ficha se chequea con los MISMOS resguardos que la guía (publicacion.ts): la memoria de 24 horas y el
// tope por hora son compartidos entre personas, así que un aviso que vio una selección no se vuelve a
// leer para la siguiente. Una corrida que se queda sin cupo deja la selección «pendiente» y la retoma la
// corrida de la hora siguiente.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { sondaConPatch } from "@/lib/analysis";
import { tipologiaDe } from "@/lib/lo-que-sigue/perfil";
import { payloadDeAviso, respuestasDeAviso } from "@/lib/avisos/evaluar-aviso";
import { leerPerfilBusqueda, type PerfilDeLaPersona } from "@/lib/perfil-busqueda-servidor";
import { FUENTE_REGALO_REACTIVACION } from "@/lib/regalo-alta";
import { capturarServidor, uuidDeterminista } from "@/lib/posthog-servidor";
import { captureApiError, captureApiWarning, reportarFalloQuery } from "@/lib/observabilidad";
import { guardarMetrica } from "@/lib/metrics-daily";
import { leerSaldo } from "@/lib/casa-saldo";
import { nombreReal } from "@/lib/welcome";
import { sendSemanalEmail } from "@/lib/email";
import { correoSemanal, correoSemanalVacio, textoBusca, type EnlaceInvitarCorreo } from "@/lib/email/correo-semanal";
import { asegurarInvitacion } from "@/lib/referido-servidor";
import { enlaceInvitacion, textoEnlaceInvitacion } from "@/lib/referido";
import type { PerfilBusqueda } from "@/lib/perfil-busqueda";
import { avisoDeCandidato, contextoDeFila, leerConfigGuia, leerOrigenGuia, origenSintetico, type OrigenGuia } from "./guia-servidor";
import { contarSinOferta } from "@/lib/casa/sin-oferta-servidor";
import { lineaDeSalidas, type SalidaSinOferta } from "@/lib/casa/sin-oferta";
import { candidatoDeFila, comunaDeAviso, type Candidato, type FilaRpc } from "./semanal-candidatos";
import { prepararSeleccionStr, type PreparacionStr } from "./semanal-str-servidor";
import { esZonaFallidaStr, estadoDeFila, lunesDeEstaSemana, ventanaRentaCortaAtrasada, type EstadoBloque } from "./semanal-str";
import { deEstaSemana, origenDeInforme, type OrigenInforme } from "./seleccion-casa";
import { chequearPublicacion, type EstadoPublicacion } from "./publicacion";
import { almacenPublicacion, bajarFicha } from "./ficha-servidor";
import { claveEdificio } from "./ficha-anio";
import { comunasVecinas } from "@/lib/comunas-vecinas";
import { DIAS_NO_REPETIR } from "./inmediato";
import { vistosDePersona, type Vistos } from "./vistos-servidor";
import { textoRenueva } from "./renovacion";
import type { Combinacion, Evaluado } from "./seleccion";
import { condicionDe, type CondicionDepto } from "./linea-depto";
import { convienenEnSeleccion, traeAjustar } from "@/lib/explorar/puerta-correos";
import { puertaExplorarCorreo } from "@/lib/explorar/puerta-correos-servidor";
import { evaluadorVivoCompartido } from "./vivo";
import { correoConRegla, veredictoParaElegir, type MarcaRegla } from "@/lib/regla-comprar/correos";
import { nivelesPorId, reglaEnLosMensajes, type NivelDeHoy } from "@/lib/regla-comprar/nivel-servidor";
import {
  DESCUENTO_NEGOCIABLE, DIAS_VIGENCIA_REGALO, LECTURAS_POR_CORRIDA_SEMANAL, filasDePagina, rechequearAvisos, siguienteReemplazo, type FilaPaginaSemanal, MAX_CANDIDATOS_SEMANAL, MEMORIA_SEMANAL_MS, correspondeReactivacion, DIAS_ENTRE_REACTIVACIONES, queEnviarSemanal, VENTANA_CANDIDATOS_DIAS, VENTANA_SEMANAL_DIAS, elegirSemanal, esPrimerSemanal, rangoSemanal, prechequearConPresupuesto, siguienteYEstado, varianteDe, REGLA_CORTA, REGLA_LARGA, semanaDelEnvio,
  MINIMO_SEMANAL, TOPE_SIN_CONFIRMAR, parametroDeAjuste, ordenFijo, verificadaEnVivo,
  type ProgresoPrechequeo, type RespaldoSemanal, type Visto,
} from "./semanal";

const RUTA = "lib/guia/semanal";

/** Lo que guarda la selección y muestra el correo: sin enlace al aviso, sin textos del aviso. */
export interface ItemSemanal extends MarcaRegla {
  avisoId: string;
  comuna: string;
  tipologia: string | null;
  m2: number;
  precioUF: number;
  veredicto: string | null;
  score: number | null;
  flujo: number | null;
  /** De dónde salió (05-oct-2026): ausente = sus comunas; «vecina»; «negociar» (Ajustar con descuento). */
  tramo?: "vecina" | "negociar";
  /** Puesto en /semanal en lugar de un depto que ya no está publicado (05-oct-2026): el id de ese depto. */
  reemplazaA?: string;
  /** Solo en el bloque de renta corta (14-oct-2026): el ingreso bruto mensual estimado por zona (el aviso antes de gastar
   *  lo usa para el retorno bruto). */
  ingresoMensual?: number | null;
  /** Ya lo analizó: en renta corta, el informe que se creó al medir fino (15-oct-2026); en renta larga, su informe (19-oct-2026). */
  informeId?: string;
  /** Lo ya visto (19-oct-2026): va al final, marcado «Ya te lo mandamos» o «Ya lo analizaste» (MARCA_VISTO). */
  visto?: Visto;
  /** El relleno (20-oct-2026): lo vio la evaluación de anoche publicado en el portal, sin ficha leída. Al final, marcado. */
  sinConfirmar?: true;
  /** Nuevo o usado, como lo dice el aviso (28-oct-2026): «· Usado» al final de la línea de la ficha. Ausente si no lo dice. */
  condicion?: CondicionDepto;
}

export type { Candidato } from "./semanal-candidatos";

/** El informe de renta larga más reciente de la persona que trae con qué buscar (su tasa, su pie). El bloque de renta
 *  corta tiene su propio origen desde el 14-oct-2026 (semanal-str-servidor.ts › origenStrDePersona). */
export async function origenDePersona(admin: SupabaseClient, userId: string): Promise<OrigenGuia | null> {
  const { data } = await admin.from("analisis").select("id").eq("user_id", userId).eq("tipo_analisis", "long-term")
    .order("created_at", { ascending: false }).limit(5);
  for (const f of data ?? []) {
    const o = await leerOrigenGuia(admin, f.id as string);
    if (o) return o;
  }
  return null;
}

export interface PresupuestoFichas {
  lecturas: number;
  bloqueada: boolean;
}

/** Todo lo que hace falta para elegir la selección de una persona: sus candidatos, cómo se evalúan y el respaldo. */
export interface PreparacionSemanal {
  perfil: PerfilBusqueda;
  origen: OrigenGuia;
  combo: Combinacion;
  candidatos: Candidato[];
  evaluar: (c: Candidato) => Promise<Evaluado | null>;
  respaldo: RespaldoSemanal<Candidato>;
  /** Lo ya visto (19-oct-2026): mandado en las últimas 4 semanas o analizado. Va al final, marcado, solo si faltan nuevos. */
  visto: (c: Candidato) => Visto | null;
  /** El informe de renta larga de un depto ya analizado: «Ya lo analizaste · Ver informe». */
  informeVisto: (avisoId: string) => string | undefined;
  /** EL CORREO CON LOS NÚMEROS DEL INFORME (23-nov-2026, vivo.ts): la confirmación en vivo con la función del informe y los
   *  supuestos de la persona, antes de tomar un depto. null = cambió de veredicto: no entra. */
  confirmar: (c: Candidato, ev: Evaluado) => Promise<Evaluado | null>;
}

export type Preparada = { tipo: "baja" } | { tipo: "sin-perfil"; perfil: PerfilBusqueda } | { tipo: "lista"; p: PreparacionSemanal };

/**
 * Prepara la selección de una persona sin chequear ninguna ficha. La usan el armado del domingo y el
 * prechequeo de las noches: los dos eligen con la MISMA regla. Las evaluaciones y las vecinas se leen una vez.
 */
export async function prepararSeleccion(
  admin: SupabaseClient,
  userId: string,
  cfg: { uf: number; tasa: number },
  // El aviso inmediato (05-oct-2026) prepara con los avisos NUEVOS y no mira la baja del semanal.
  // `perfilLeido` (14-oct-2026): el armado lee el perfil una vez para los dos bloques.
  // `delDia` (16-oct-2026): el correo del día de una cuenta recién nacida; no excluye lo del correo del día.
  // `vistos` (19-oct-2026): lo ya visto, leído una vez para los dos bloques; sin él se lee acá (el aviso inmediato y el
  // correo del día no lo usan: lo suyo es lo nuevo).
  // `regla` (tanda 6, 15-dic-2026): la regla nueva de Comprar. Sin decir, la de los mensajes (nivel-servidor.ts › reglaEnLosMensajes):
  // con el interruptor en «prueba» o con el candado puesto es false, y la selección se elige exactamente como hoy.
  opts: { nuevosDesde?: string; perfilLeido?: PerfilDeLaPersona; delDia?: boolean; vistos?: Vistos; regla?: boolean } = {},
): Promise<Preparada> {
  const pp = opts.perfilLeido ?? await leerPerfilBusqueda(admin, userId);
  if (pp.semanalBajaAt && !opts.nuevosDesde) return { tipo: "baja" };
  // EL BLOQUE DE RENTA LARGA (14-oct-2026): en el semanal sale del perfil de renta larga —solo sus informes de renta
  // larga—; quien solo tiene renta corta no tiene este bloque (recibe el de renta corta, semanal-str-servidor.ts). La
  // línea provisoria del 13-oct («Estos convienen para arriendo tradicional…») salió. El aviso inmediato sigue como
  // estaba: el perfil de siempre y solo para renta larga.
  const perfil = opts.nuevosDesde ? pp.perfil : pp.perfilLtr;
  if (!perfil) return { tipo: "sin-perfil", perfil: pp.perfil };
  const rango = rangoSemanal(perfil);
  const rentaCorta = !!opts.nuevosDesde && perfil.modalidad === "str";
  // Sin ningún informe (16-oct-2026, la puerta B): el origen sintético, con su perfil manual y la tasa de mercado. Y
  // también cuando sus informes no sirven de origen (20-oct-2026: sin coordenadas, sin pie o sin plazo; visto en el QA
  // de la primera selección, donde el correo del día salía vacío con el perfil completo): el perfil ya dice qué busca.
  const o = perfil.completo && rango && !rentaCorta
    ? (await origenDePersona(admin, userId)) ?? origenSintetico(userId, perfil, cfg)
    : null;
  if (!o || !rango) return { tipo: "sin-perfil", perfil };
  // LA TASA (30-oct-2026): la elegida en su perfil, que viaja con la combinación de la selección; sin ella, la del motor
  // —no la de su último informe (decisión de Fabrizio)—.
  const combo: Combinacion = { piePct: perfil.piePct ?? o.piePct, plazoAnios: perfil.plazoAnios ?? o.plazoAnios, ...(perfil.tasaPct != null ? { tasaPct: perfil.tasaPct } : {}) };
  const tasa = perfil.tasaPct ?? cfg.tasa;

  const desde = new Date(Date.now() - VENTANA_CANDIDATOS_DIAS * 864e5).toISOString().replace("Z", "");
  // Lo que ya se le avisó al momento no se repite en el semanal (05-oct-2026), ni lo de su correo del día (16-oct-2026:
  // el lunes siguiente va solo si hay nuevos).
  const avisados = opts.nuevosDesde || opts.delDia ? new Set<string>()
    : new Set([...Array.from(await avisadosAlMomento(admin, userId)), ...Array.from((await delDiaReciente(admin, userId)).avisos)]);
  const leerCandidatos = async (comunas: string[]): Promise<Candidato[]> => {
    if (comunas.length === 0) return [];
    const { data, error } = opts.nuevosDesde
      ? await admin.rpc("inmediato_candidatos", {
          comunas, dorms: perfil.dormitorios, uf_min: rango.ufMin, uf_max: rango.ufMax, nuevos_desde: opts.nuevosDesde, max_filas: MAX_CANDIDATOS_SEMANAL,
        })
      // Ordenados con el plazo de la persona (20-oct-2026), no fijo a 30 años.
      : await admin.rpc("semanal_candidatos", {
          comunas, dorms: perfil.dormitorios, uf_min: rango.ufMin, uf_max: rango.ufMax, desde, max_filas: MAX_CANDIDATOS_SEMANAL, plazo: combo.plazoAnios,
        });
    if (error) throw new Error(`${opts.nuevosDesde ? "inmediato" : "semanal"}_candidatos: ${error.message}`);
    const cs = ((data ?? []) as FilaRpc[]).map(candidatoDeFila).filter((c) => !avisados.has(c.avisoId));
    if (niveles) for (const [id, n] of Array.from(await nivelesPorId(admin, cs.map((c) => c.avisoId)))) niveles.set(id, n);
    return cs;
  };
  // CON LA REGLA (tanda 6): el nivel de la noche de cada candidato, leído por id junto con los candidatos.
  const regla = opts.regla ?? await reglaEnLosMensajes();
  const niveles: Map<string, NivelDeHoy> | null = regla ? new Map() : null;
  const propias = perfil.comunas.map(comunaDeAviso);
  const candidatos = await leerCandidatos(propias);
  // LO YA VISTO NO OCUPA LUGAR (19-oct-2026): lo mandado en las últimas 4 semanas y lo analizado no compite con lo nuevo.
  const vistos: Vistos = opts.nuevosDesde || opts.delDia ? new Map() : (opts.vistos ?? await vistosDePersona(admin, userId));

  const asOf = new Date();
  const memo = new Map<string, Promise<Evaluado | null>>();
  const evaluarA = (c: Candidato, factorPrecio: number): Promise<Evaluado | null> => {
    const clave = `${c.avisoId}:${factorPrecio}`;
    const ya = memo.get(clave);
    if (ya) return ya;
    const r = (async () => {
      const cc = factorPrecio === 1 ? c : { ...c, precioUF: c.precioUF * factorPrecio };
      const ctx = contextoDeFila(cc, cfg);
      // Sin la mediana guardada no se recalcula acá (sería una consulta en vivo por candidato): queda fuera.
      if (!ctx || !c.arriendo || c.medianaComuna == null) return null;
      const body = payloadDeAviso(respuestasDeAviso(avisoDeCandidato(cc), combo.piePct, tasa, c.arriendo.monto, { plazo: combo.plazoAnios, tasaMercado: cfg.tasa }), ctx);
      const s = sondaConPatch(body as never, cfg.uf, c.medianaComuna as never, asOf, {});
      return { veredicto: s.veredicto, score: s.score != null ? Math.round(s.score) : null, flujo: s.metricas?.flujoMensual != null ? Math.round(s.metricas.flujoMensual) : null };
    })();
    memo.set(clave, r);
    return r;
  };
  // CON LA REGLA (tanda 6, decisión de Fabrizio del 15-dic-2026): el veredicto con que se elige es el NIVEL de la noche (Comprar; un
  // Ajustar solo con precio objetivo, hasta 15 % de rebaja); el puntaje y lo que se pone al mes siguen saliendo del motor con los números
  // de la persona: el puntaje solo ordena (no se muestra) y el flujo es su «Pones al mes». El tramo «negociar» es el Ajustar con precio
  // objetivo (no el motor a 10 % menos), y no hay confirmación en vivo del nivel: el nivel es el de la noche.
  const conNivel = (c: Candidato, ev: Evaluado | null): (Evaluado & MarcaRegla) | null => {
    const n = niveles?.get(c.avisoId);
    if (!ev || !n) return null;
    return { ...ev, veredicto: veredictoParaElegir(n.nivel, n.rebajaPct), regla: "activo", nivel: n.nivel, rebajaPct: n.rebajaPct };
  };
  const evaluarRegla = async (c: Candidato) => conNivel(c, await evaluarA(c, 1));
  const conDescuentoRegla = async (c: Candidato): Promise<Evaluado | null> => {
    const ev = await evaluarRegla(c);
    return ev?.veredicto === "AJUSTA SUPUESTOS" ? { ...ev, veredicto: "COMPRAR" } : ev && { ...ev, veredicto: "BUSCAR OTRA" };
  };
  let vecinas: Promise<Candidato[]> | null = null;
  return {
    tipo: "lista",
    p: {
      perfil, origen: o, combo, candidatos,
      evaluar: (c) => (regla ? evaluarRegla(c) : evaluarA(c, 1)),
      visto: (c) => vistos.get(c.avisoId)?.visto ?? null,
      informeVisto: (id) => vistos.get(id)?.informeLargo,
      // La tasa de la persona en el origen, como «Analizar este» (`conTasa`).
      confirmar: (c, ev) => (regla ? Promise.resolve(ev) : evaluadorVivoCompartido(admin, cfg).confirmar(c, ev, { origen: { ...o, tasa }, combo })),
      respaldo: {
        vecinas: () => (vecinas ??= leerCandidatos(comunasVecinas(propias))),
        evaluarConDescuento: (c) => (regla ? conDescuentoRegla(c) : evaluarA(c, 1 - DESCUENTO_NEGOCIABLE)),
      },
    },
  };
}

/** Los deptos que se le avisaron al momento en los últimos DIAS_NO_REPETIR días. */
export async function avisadosAlMomento(admin: SupabaseClient, userId: string): Promise<Set<string>> {
  const desde = new Date(Date.now() - DIAS_NO_REPETIR * 864e5).toISOString().slice(0, 10);
  const { data, error } = await admin.from("avisos_inmediatos").select("aviso_ids").eq("user_id", userId).not("enviado_at", "is", null).gte("dia", desde);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-avisados", userId });
  return new Set((data ?? []).flatMap((r) => (r.aviso_ids ?? []) as string[]));
}

/** EL CORREO DEL DÍA DE LOS ÚLTIMOS 7 DÍAS (16-oct-2026): si salió, es el semanal de esa semana; sus deptos no se
 *  repiten y el lunes siguiente va solo si hay nuevos (semanal.ts › queEnviarSemanal). */
export async function delDiaReciente(admin: SupabaseClient, userId: string, ahora: Date = new Date()): Promise<{ enviado: boolean; avisos: Set<string> }> {
  const desde = new Date(ahora.getTime() - VENTANA_SEMANAL_DIAS * 864e5).toISOString();
  const { data, error } = await admin.from("semanal_selecciones").select("items, items_str").eq("user_id", userId).eq("tipo", "del_dia")
    .gte("enviada_at", desde).limit(5);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-del-dia", userId });
  const filas = (data ?? []) as Array<{ items?: ItemSemanal[] | null; items_str?: ItemSemanal[] | null }>;
  return { enviado: filas.length > 0, avisos: new Set(filas.flatMap((f) => [...(f.items ?? []), ...(f.items_str ?? [])].map((i) => i.avisoId))) };
}

/** El chequeo de un candidato con la memoria de la semana, dentro del presupuesto de la corrida. */
export function publicadoConPresupuesto(admin: SupabaseClient, presupuesto: PresupuestoFichas) {
  const almacen = almacenPublicacion(admin);
  return async (c: Candidato): Promise<EstadoPublicacion> => {
    const r = await chequearPublicacion({ id: c.avisoId, url: c.url, edificio: claveEdificio(c) }, "guia", almacen, bajarFicha, {
      sinLeer: presupuesto.bloqueada || presupuesto.lecturas >= LECTURAS_POR_CORRIDA_SEMANAL,
      memoriaMs: MEMORIA_SEMANAL_MS,
    });
    presupuesto.lecturas += r.lectura?.gets ?? 0;
    if (r.lectura?.leida && r.lectura.motivo === "bloqueo") presupuesto.bloqueada = true;
    return r.estado;
  };
}

/** Arma (o deja como está) la selección de una persona para el lunes `semana`. Devuelve el estado. */
export async function armarSeleccion(
  admin: SupabaseClient,
  userId: string,
  semana: string,
  cfg: { uf: number; tasa: number },
  presupuesto: PresupuestoFichas,
  /** Las comunas cuya zona de renta corta falló en esta corrida (02-nov-2026; la usa el reintento de la renta corta atrasada). */
  salida?: { zonasFallidas: string[] },
  /** LA RECOMPROBACIÓN DEL LUNES (23-nov-2026, semanal.ts › verificadaEnVivo): `forzar` vuelve a armar también una selección ya
   *  «armada» que todavía no salió, para confirmar sus deptos en vivo con los datos del lunes. */
  opts: { forzar?: boolean } = {},
): Promise<"ya" | "pendiente" | "armada" | "sin_match"> {
  const { data: previa } = await admin.from("semanal_selecciones").select("estado, tipo, items, items_str, enviada_at").eq("user_id", userId).eq("semana", semana).maybeSingle();
  const rearmable = !!previa && previa.tipo !== "del_dia" && !previa.enviada_at && (previa.estado === "pendiente" || (opts.forzar === true && previa.estado === "armada"));
  if (previa && !rearmable) return "ya";
  // El orden fijo (23-oct-2026, semanal.ts › ordenFijo): si la fila ya tenía deptos (volvió a pendiente por un caído), los
  // que siguen conservan su posición y los nuevos van después.
  const previos = { largo: (previa?.items ?? null) as ItemSemanal[] | null, corto: (previa?.items_str ?? null) as ItemSemanal[] | null };

  const guardar = async (fila: Record<string, unknown>) => {
    const { error } = await admin.from("semanal_selecciones").upsert({ user_id: userId, semana, armada_at: new Date().toISOString(), ...fila }, { onConflict: "user_id,semana" });
    reportarFalloQuery(error, { ruta: RUTA, operacion: "guardar-seleccion", userId });
  };

  // LOS DOS BLOQUES (14-oct-2026): el de renta larga (su perfil de renta larga) y el de renta corta (su perfil de renta
  // corta, estimado por zona, semanal-str-servidor.ts), con las mismas reglas y el mismo presupuesto de fichas. Quien
  // solo tiene renta larga queda exactamente como antes: `estado_str` null y el estado de la fila, el de su bloque.
  const pp = await leerPerfilBusqueda(admin, userId);
  const vistos = await vistosDePersona(admin, userId);
  const prep = await prepararSeleccion(admin, userId, cfg, { perfilLeido: pp, vistos });
  if (prep.tipo === "baja") return "ya";
  const prepStr = await prepararSeleccionStr(admin, userId, cfg, pp, vistos);
  const publicado = publicadoConPresupuesto(admin, presupuesto);
  // Lo ya visto va marcado (19-oct-2026); el de renta larga ya analizado, con su informe.
  const aItems = (g: { items: Array<{ c: Candidato; ev: Evaluado; tramo: string; visto?: Visto }> }, informeVisto?: (id: string) => string | undefined, previosDe: ItemSemanal[] | null = null): ItemSemanal[] =>
    ordenFijo(previosDe, g.items.map(({ c, ev, tramo, visto }) => {
      const informeId = visto === "analizado" ? informeVisto?.(c.avisoId) : undefined;
      return { ...itemDe(c, ev), ...(tramo === "vecina" || tramo === "negociar" ? { tramo } : {}), ...(visto ? { visto } : {}), ...(informeId ? { informeId } : {}) };
    }));

  const fila: Record<string, unknown> = {};
  let largo: EstadoBloque | null = null;
  if (prep.tipo === "lista") {
    const { perfil, origen: o, combo, candidatos, evaluar, respaldo, visto, informeVisto } = prep.p;
    const g = await elegirSemanal(candidatos, evaluar, publicado, respaldo, REGLA_LARGA, visto, prep.p.confirmar);
    largo = g.estado;
    // El relleno (20-oct-2026): lo visto anoche sin confirmar, por si al mandar siguen faltando confirmados.
    Object.assign(fila, { items: aItems(g, informeVisto, previos.largo), relleno: aItems({ items: g.relleno ?? [] }), combinacion: combo, perfil, origen_analysis_id: o.analysisId, variante: varianteDe(userId) });
  } else {
    // Sin bloque de renta larga: o no tiene ese perfil (solo renta corta), o le falta con qué buscar.
    largo = pp.perfilLtr ? "sin_match" : null;
    Object.assign(fila, { items: [], relleno: [], perfil: pp.perfilLtr ? prep.perfil : null });
  }
  let corto: EstadoBloque | null = null;
  if (prepStr?.tipo === "lista") {
    const { perfil, origen: o, combo, candidatos, evaluar, respaldo, visto } = prepStr.p;
    const g = await elegirSemanal(candidatos, evaluar, publicado, respaldo, REGLA_CORTA, visto);
    // LA ZONA FALLIDA (02-nov-2026, semanal-str.ts › esZonaFallidaStr): si la zona de alguna comuna falló dos veces, el
    // bloque queda pendiente, sin deptos y sin combinación —no aparece en ninguna parte— y la corrida siguiente lo vuelve a
    // armar. Nunca «no apareció ninguno» por una falla nuestra.
    const fallidas = prepStr.p.zonasFallidas();
    if (salida) salida.zonasFallidas = fallidas;
    if (fallidas.length > 0) {
      corto = "pendiente";
      Object.assign(fila, { items_str: [], estado_str: "pendiente", combinacion_str: null, perfil_str: perfil, origen_str_analysis_id: null });
      captureApiWarning(new Error(`la zona de renta corta falló dos veces (${fallidas.join(", ")}): el bloque queda pendiente`), {
        ruta: RUTA, operacion: "zona-renta-corta-fallida", userId, extra: { semana, comunas: fallidas },
      });
    } else {
      corto = g.estado;
      Object.assign(fila, {
        items_str: aItems(g, undefined, previos.corto), estado_str: g.estado, combinacion_str: combo, perfil_str: perfil, origen_str_analysis_id: o.analysisId,
        variante: varianteDe(userId),
      });
    }
  } else if (prepStr) {
    corto = "sin_match";
    Object.assign(fila, { items_str: [], estado_str: "sin_match", perfil_str: prepStr.perfil });
  } else {
    Object.assign(fila, { items_str: [], estado_str: null });
  }
  const estado = estadoDeFila(largo, corto);
  await guardar({ ...fila, estado });
  return estado;
}

/**
 * El prechequeo de una noche (05-oct-2026, decisión de Fabrizio): chequea, dentro del presupuesto de la
 * corrida, los avisos que las selecciones del domingo van a necesitar. Por turnos: en cada vuelta, cada
 * persona cuya selección todavía no se puede armar con lo ya chequeado esta semana chequea UN aviso, el
 * siguiente que le pediría la selección (sus Comprar, después las vecinas, después los negociables). Así
 * el presupuesto se reparte entre todos y un mismo aviso sirve a todos los que lo necesitan.
 * Desde el 09-oct-2026, con reloj (`opts.hastaMs`) y empezando por `opts.desde` —donde quedó la corrida
 * anterior—; devuelve por quién seguir.
 */
export async function prechequearSemana(
  admin: SupabaseClient,
  personas: Array<{ userId: string }>,
  cfg: { uf: number; tasa: number },
  presupuesto: PresupuestoFichas,
  opts: { desde: string | null; hastaMs: number; progreso?: ProgresoPrechequeo<string> },
): Promise<{ personas: number; revisadas: number; completas: number; sinCandidatos: number; chequeos: number; siguiente: string | null; porTiempo: boolean; porCupo: boolean; msChequeos: number[]; msPasoMax: number }> {
  const almacen = almacenPublicacion(admin);
  const enMemoria = async (c: Candidato): Promise<EstadoPublicacion> =>
    (await chequearPublicacion({ id: c.avisoId, url: c.url, edificio: claveEdificio(c) }, "guia", almacen, bajarFicha, { sinLeer: true, memoriaMs: MEMORIA_SEMANAL_MS })).estado;
  // Los dos bloques de cada persona (14-oct-2026): el de renta larga y el de renta corta, preparados una vez.
  const preps = new Map<string, { ltr: PreparacionSemanal | null; str: PreparacionStr | null } | null>();
  const preparar = async (userId: string) => {
    if (!preps.has(userId)) {
      const pr = await (async () => {
        const pp = await leerPerfilBusqueda(admin, userId);
        if (pp.semanalBajaAt) return null;
        const vistos = await vistosDePersona(admin, userId);
        const [l, s] = await Promise.all([prepararSeleccion(admin, userId, cfg, { perfilLeido: pp, vistos }), prepararSeleccionStr(admin, userId, cfg, pp, vistos)]);
        const ltr = l.tipo === "lista" ? l.p : null, str = s?.tipo === "lista" ? s.p : null;
        return ltr || str ? { ltr, str } : null;
      })().catch(() => null);
      preps.set(userId, pr);
    }
    return preps.get(userId) ?? null;
  };
  // Lo que se sabe de cada persona al pedirle su siguiente aviso. El cierre cuenta con esto: hasta el
  // 09-oct-2026 volvía a recorrer a TODAS las preparadas sin reloj, y eso llevaba la corrida al corte de 300 s.
  const estado = new Map<string, "armada" | "sin-candidatos" | "pendiente">();
  const avance = await prechequearConPresupuesto(
    personas.map((x) => x.userId),
    opts.desde,
    async (userId) => {
      const p = await preparar(userId);
      if (!p) return null;
      // Su siguiente aviso, del bloque que lo necesite (primero el de renta larga); armada cuando los dos lo están.
      const rs = [
        p.ltr ? await siguienteYEstado(p.ltr.candidatos, p.ltr.evaluar, enMemoria, p.ltr.respaldo, REGLA_LARGA, p.ltr.visto) : null,
        p.str ? await siguienteYEstado(p.str.candidatos, p.str.evaluar, enMemoria, p.str.respaldo, REGLA_CORTA, p.str.visto) : null,
      ].filter((r): r is { aviso: Candidato | null; armada: boolean } => r != null);
      const aviso = rs.find((r) => r.aviso)?.aviso ?? null;
      estado.set(userId, rs.every((r) => r.armada) ? "armada" : aviso ? "pendiente" : "sin-candidatos");
      return aviso;
    },
    publicadoConPresupuesto(admin, presupuesto),
    () => !presupuesto.bloqueada && presupuesto.lecturas < LECTURAS_POR_CORRIDA_SEMANAL,
    () => Date.now() < opts.hastaMs,
    opts.progreso,
  );
  const cuantas = (e: string) => Array.from(estado.values()).filter((x) => x === e).length;
  return {
    personas: preps.size, revisadas: avance.revisadas, completas: cuantas("armada"), sinCandidatos: cuantas("sin-candidatos"),
    chequeos: avance.chequeos, siguiente: avance.siguiente, porTiempo: avance.porTiempo, porCupo: avance.porCupo,
    msChequeos: avance.msChequeos, msPasoMax: avance.msPasoMax,
  };
}

// ── Dónde quedó el prechequeo (09-oct-2026) ─────────────────────────────────────
// En `metrics_daily` (RLS sin políticas: solo el servidor), NO en `config`: la tabla `config` la lee cualquiera
// con la anon key (política «Public read config»), y esto lleva un id de usuario. (`/api/config` ya no la sirve
// entera: desde el 13-oct-2026 solo la lista cerrada de `config-publica.ts`.)
const FUENTE_AVANCE = "cron-avance";
const METRICA_AVANCE = "semanal-prechequeo";

export async function leerAvancePrechequeo(admin: SupabaseClient): Promise<{ siguiente: string | null } | null> {
  const { data, error } = await admin.from("metrics_daily").select("meta").eq("fuente", FUENTE_AVANCE).eq("metrica", METRICA_AVANCE)
    .order("fecha", { ascending: false }).limit(1).maybeSingle();
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-avance-prechequeo" });
  const meta = (data?.meta ?? null) as { siguiente?: unknown } | null;
  return meta ? { siguiente: typeof meta.siguiente === "string" ? meta.siguiente : null } : null;
}

export async function guardarAvancePrechequeo(
  admin: SupabaseClient,
  avance: { siguiente: string | null; revisadas: number; total: number; chequeos: number; porTiempo: boolean; porCupo: boolean; ms: number },
): Promise<void> {
  await guardarMetrica(admin, {
    fecha: new Date().toISOString().slice(0, 10), fuente: FUENTE_AVANCE, metrica: METRICA_AVANCE, valor: avance.revisadas,
    meta: { ...avance, at: new Date().toISOString() },
  });
}

/** La marca de un depto elegido (tanda 6): «activo» con su nivel y su rebaja, o «motor». */
export const marcaDe = (ev: Evaluado & MarcaRegla): MarcaRegla =>
  ev.regla === "activo" ? { regla: "activo", nivel: ev.nivel ?? null, rebajaPct: ev.rebajaPct ?? null } : { regla: "motor" };

/** Un candidato elegido, como lo guarda la selección y lo muestra el correo. En renta corta, con el ingreso de la zona. */
export function itemDe(c: Candidato, ev: Evaluado & MarcaRegla & { ingresoMensual?: number | null; informeId?: string }): ItemSemanal {
  return {
    avisoId: c.avisoId, comuna: c.comuna, tipologia: tipologiaDe(c.dormitorios, c.banos), m2: Math.round(c.m2), precioUF: Math.round(c.precioUF),
    veredicto: ev.veredicto, score: ev.score, flujo: ev.flujo,
    // LA MARCA (tanda 6): con qué regla salió. Con la nueva, además el nivel y la rebaja («Conviene desde UF X»).
    ...marcaDe(ev),
    ...(c.condicionAviso ? { condicion: c.condicionAviso } : {}),
    ...(ev.ingresoMensual !== undefined ? { ingresoMensual: ev.ingresoMensual } : {}),
    ...(ev.informeId ? { informeId: ev.informeId } : {}),
  };
}

/**
 * NUEVO O USADO EN LO YA GUARDADO (28-oct-2026, la línea de la ficha): una selección armada antes de que el ítem trajera la
 * condición se completa leyendo el aviso. Lo que el aviso no dice queda sin ella (no se supone).
 */
export async function condicionesDeAvisos(admin: SupabaseClient, ids: string[]): Promise<Map<string, CondicionDepto>> {
  const unicos = Array.from(new Set(ids)).slice(0, 200);
  const out = new Map<string, CondicionDepto>();
  if (unicos.length === 0) return out;
  const { data, error } = await admin.from("scraped_properties").select("id, condicion").in("id", unicos).order("id").limit(200);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-condicion" });
  for (const r of (data ?? []) as Array<{ id: string; condicion: unknown }>) {
    const c = condicionDe(r.condicion);
    if (c) out.set(r.id, c);
  }
  return out;
}

/** El ítem con su condición: la que trae, o la del aviso. */
export function conCondicion<T extends { avisoId: string; condicion?: CondicionDepto }>(it: T, del: ReadonlyMap<string, CondicionDepto>): T {
  const c = it.condicion ?? del.get(it.avisoId);
  return c && c !== it.condicion ? { ...it, condicion: c } : it;
}

/** Los avisos que ya no están: despublicados, o que salieron de la evaluación. */
async function avisosCaidos(admin: SupabaseClient, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const [{ data: idas }, { data: siguen }] = await Promise.all([
    admin.from("publicacion_avisos").select("aviso_id").in("aviso_id", ids).eq("estado", "despublicado"),
    admin.from("avisos_evaluados").select("aviso_id").in("aviso_id", ids),
  ]);
  const vivos = new Set((siguen ?? []).map((r) => r.aviso_id as string));
  return new Set([...(idas ?? []).map((r) => r.aviso_id as string), ...ids.filter((id) => !vivos.has(id))]);
}

/**
 * La página /semanal VIVA (05-oct-2026, decisión de Fabrizio): cada depto del correo que ya no está
 * publicado se dice, y en su lugar va el siguiente mejor del perfil —Comprar de sus comunas y de las
 * vecinas, por puntaje— con la ficha chequeada en el momento. El reemplazo se GUARDA en la selección
 * (`reemplazaA`): así «Analizar este» lo reconoce y la próxima visita no vuelve a buscar.
 */
export async function seleccionViva(
  admin: SupabaseClient,
  // `modalidad` (14-oct-2026): el bloque de renta corta se reemplaza con su propio pool (estimado por zona) y se guarda en
  // `items_str`.
  sel: { tabla: "semanal_selecciones" | "avisos_inmediatos"; id: string; userId: string; items: ItemSemanal[]; modalidad?: "ltr" | "str" },
  cfg: { uf: number; tasa: number },
): Promise<Array<FilaPaginaSemanal<ItemSemanal>>> {
  let items = sel.items;
  const corta = sel.modalidad === "str";
  const caidos = await avisosCaidos(admin, items.map((i) => i.avisoId));
  const faltan = filasDePagina(items, caidos).filter((f) => f.caido && !f.reemplazo);
  if (faltan.length > 0) {
    const prep = await (corta
      ? leerPerfilBusqueda(admin, sel.userId).then((pp) => prepararSeleccionStr(admin, sel.userId, cfg, pp))
      : prepararSeleccion(admin, sel.userId, cfg)
    ).catch(() => null);
    if (prep?.tipo === "lista") {
      const almacen = almacenPublicacion(admin);
      const publicado = async (c: Candidato) => (await chequearPublicacion({ id: c.avisoId, url: c.url, edificio: claveEdificio(c) }, "clic", almacen, bajarFicha)).estado;
      // El reemplazo es solo nuevo (19-oct-2026): lo ya visto no toma el lugar de otro.
      const pool = [...prep.p.candidatos, ...(await prep.p.respaldo.vecinas().catch(() => [] as Candidato[]))].filter((c) => !prep.p.visto(c));
      const excluir = new Set([...items.map((i) => i.avisoId), ...Array.from(caidos)]);
      const antes = items.length;
      for (const f of faltan) {
        const r = await siguienteReemplazo(pool, excluir, prep.p.evaluar, publicado);
        if (!r) break;
        excluir.add(r.c.avisoId);
        items = [...items, { ...itemDe(r.c, r.ev), reemplazaA: f.item.avisoId }];
      }
      if (items.length > antes) {
        // `avisos_inmediatos` guarda la selección diaria de renta corta en `items` (26-oct-2026: una fila, una modalidad).
        const { error } = await admin.from(sel.tabla).update(corta && sel.tabla === "semanal_selecciones" ? { items_str: items } : { items }).eq("id", sel.id);
        reportarFalloQuery(error, { ruta: RUTA, operacion: "guardar-reemplazo", userId: sel.userId });
      }
    }
  }
  return filasDePagina(items, caidos);
}

/**
 * El domingo, después de armar (05-oct-2026): con el presupuesto que quede, se vuelven a chequear los
 * avisos de las selecciones armadas, los chequeados hace más tiempo primero. Una selección con un aviso
 * que ya no está vuelve a «pendiente» para armarse de nuevo; devuelve de quién son.
 */
export async function rechequearArmadas(admin: SupabaseClient, semana: string, presupuesto: PresupuestoFichas): Promise<{ chequeados: number; caidos: number; usuarios: string[] }> {
  const { data: sels, error } = await admin.from("semanal_selecciones").select("id, user_id, items, items_str").eq("semana", semana).eq("tipo", "semanal").eq("estado", "armada").is("enviada_at", null).order("armada_at").limit(1000);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-armadas" });
  // Los dos bloques (14-oct-2026): un aviso caído de cualquiera de los dos vuelve a armar la fila.
  const filas = ((sels ?? []) as Array<{ id: string; user_id: string; items: ItemSemanal[]; items_str: ItemSemanal[] | null }>)
    .map((s) => ({ ...s, items: [...(s.items ?? []), ...(s.items_str ?? [])] }));
  const ids = Array.from(new Set(filas.flatMap((s) => (s.items ?? []).map((i) => i.avisoId))));
  const fechas = new Map<string, number>();
  const fichas = new Map<string, { url: string | null; comuna: string; lat: number; lng: number }>();
  for (let i = 0; i < ids.length; i += 100) {
    const lote = ids.slice(i, i + 100);
    const [{ data: pub }, { data: sp }] = await Promise.all([
      admin.from("publicacion_avisos").select("aviso_id, chequeado_at").in("aviso_id", lote),
      admin.from("scraped_properties").select("id, url, comuna, lat, lng").in("id", lote).order("id").limit(100),
    ]);
    for (const r of pub ?? []) fechas.set(r.aviso_id as string, Date.parse(r.chequeado_at as string));
    for (const r of sp ?? []) fichas.set(r.id as string, { url: (r.url as string | null) ?? null, comuna: r.comuna as string, lat: Number(r.lat), lng: Number(r.lng) });
  }
  const almacen = almacenPublicacion(admin);
  const r = await rechequearAvisos(
    ids.map((avisoId) => ({ avisoId, chequeadoAt: fechas.get(avisoId) ?? null })),
    async (avisoId) => {
      const f = fichas.get(avisoId);
      if (!f) return "sin-chequeo";
      const x = await chequearPublicacion({ id: avisoId, url: f.url, edificio: claveEdificio(f) }, "guia", almacen, bajarFicha);
      presupuesto.lecturas += x.lectura?.gets ?? 0;
      if (x.lectura?.leida && x.lectura.motivo === "bloqueo") presupuesto.bloqueada = true;
      return x.estado;
    },
    () => !presupuesto.bloqueada && presupuesto.lecturas < LECTURAS_POR_CORRIDA_SEMANAL,
  );
  const caidas = filas.filter((s) => (s.items ?? []).some((i) => r.caidos.has(i.avisoId)));
  if (caidas.length > 0) {
    const { error: e2 } = await admin.from("semanal_selecciones").update({ estado: "pendiente" }).in("id", caidas.map((s) => s.id)).eq("estado", "armada").is("enviada_at", null);
    reportarFalloQuery(e2, { ruta: RUTA, operacion: "rearmar" });
  }
  return { chequeados: r.chequeados, caidos: r.caidos.size, usuarios: caidas.map((s) => s.user_id) };
}

/**
 * La selección detrás del token de un correo (05-oct-2026): la del semanal o la de un aviso inmediato
 * (ya enviado). Los dos correos llevan a la misma página y al mismo clic; `fuente` dice cuál fue.
 * `semana` es el lunes del semanal o el día del aviso.
 */
export interface SeleccionPorToken {
  fuente: "semanal" | "inmediato";
  id: string;
  user_id: string;
  semana: string;
  items: ItemSemanal[];
  combinacion: Combinacion | null;
  origen_analysis_id: string | null;
  variante: "banda" | "tarjetas" | null;
  /** Cuándo salió el correo (13-oct-2026): el enlace inicia la sesión hasta 7 días después (semanal.ts › puedeEntrarPorCorreo). */
  enviadaAt: string | null;
  /** Tiene bloque de renta larga (14-oct-2026): su perfil de renta larga. Las semanas anteriores, siempre. */
  conLargo: boolean;
  /** El bloque de renta corta (14-oct-2026), estimado por zona; null si no tiene perfil de renta corta. */
  corto: { items: ItemSemanal[]; combinacion: Combinacion | null; origenId: string | null } | null;
  /** El token de la fila: la página abierta por sesión, sin token en la URL, lo necesita para «Analizar este». */
  token: string;
}

/**
 * Lo que el aviso antes de gastar necesita para mostrarse como el pop-up del wizard (13-oct-2026): la tasa de la
 * persona (la de su origen, la misma con que se evaluó), la UF y el arriendo con que Franco evaluó cada depto. Lo que no
 * se pueda leer queda en null y el aviso dice «—».
 */
export async function finanzasDeSeleccion(admin: SupabaseClient, origenId: string | null, avisoIds: string[], uf: number, tasaSinOrigen: number | null = null): Promise<{ tasa: number | null; uf: number; arriendos: Record<string, number> }> {
  const [o, { data, error }] = await Promise.all([
    origenId ? leerOrigenGuia(admin, origenId, { rentaCorta: true }) : Promise.resolve(null),
    avisoIds.length ? admin.from("avisos_evaluados").select("aviso_id, arriendo").in("aviso_id", avisoIds) : Promise.resolve({ data: [], error: null }),
  ]);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-arriendos-aviso" });
  const arriendos: Record<string, number> = {};
  for (const f of (data ?? []) as Array<{ aviso_id: string; arriendo: { monto?: unknown } | null }>) {
    const m = Number(f.arriendo?.monto);
    if (Number.isFinite(m) && m > 0) arriendos[f.aviso_id] = m;
  }
  // La tasa «de hoy» del pop-up es la del motor (30-oct-2026: el semanal evalúa con ella si no eligió otra, también con un
  // informe de origen); solo sin la del motor, la del informe.
  return { tasa: tasaSinOrigen ?? o?.tasa ?? null, uf, arriendos };
}

const COLUMNAS_PAGINA = "id, user_id, semana, token, items, combinacion, origen_analysis_id, variante, enviada_at, perfil, items_str, estado_str, combinacion_str, origen_str_analysis_id";

/** Una fila de `semanal_selecciones` como la lee la página (por token o por sesión). */
function seleccionDeFila(s: Record<string, unknown>): SeleccionPorToken {
  const items = (s.items ?? []) as ItemSemanal[];
  return {
    fuente: "semanal", id: s.id as string, user_id: s.user_id as string, semana: s.semana as string, items, token: s.token as string,
    combinacion: (s.combinacion ?? null) as Combinacion | null, origen_analysis_id: (s.origen_analysis_id as string | null) ?? null,
    variante: (s.variante as "banda" | "tarjetas" | null) ?? null, enviadaAt: (s.enviada_at as string | null) ?? null,
    // Desde el 14-oct-2026 el perfil de la fila es el de renta larga (null si no lo tiene); antes, siempre había bloque.
    conLargo: s.perfil != null || items.length > 0,
    // Con la zona fallida (02-nov-2026) el bloque de renta corta no existe para la página ni para el dashboard.
    corto: s.estado_str == null || esZonaFallidaStr(s) ? null : {
      items: (s.items_str ?? []) as ItemSemanal[],
      combinacion: (s.combinacion_str ?? null) as Combinacion | null,
      origenId: (s.origen_str_analysis_id as string | null) ?? null,
    },
  };
}

export async function seleccionPorToken(admin: SupabaseClient, token: string): Promise<SeleccionPorToken | null> {
  if (!/^[0-9a-f]{20,80}$/i.test(token)) return null;
  const { data: s } = await admin.from("semanal_selecciones").select(COLUMNAS_PAGINA).eq("token", token).maybeSingle();
  if (s) return seleccionDeFila(s as Record<string, unknown>);
  const { data: a } = await admin.from("avisos_inmediatos").select("id, user_id, dia, items, combinacion, origen_analysis_id, enviado_at, modalidad").eq("token", token).not("enviado_at", "is", null).maybeSingle();
  if (!a) return null;
  const itemsA = (a.items ?? []) as ItemSemanal[];
  const combinacionA = (a.combinacion ?? null) as Combinacion | null;
  const origenA = (a.origen_analysis_id as string | null) ?? null;
  // La selección diaria de renta corta (26-oct-2026): sus deptos son el bloque corto de la página, que analiza en renta corta.
  const corta = a.modalidad === "str";
  return {
    fuente: "inmediato", id: a.id as string, user_id: a.user_id as string, semana: a.dia as string, items: corta ? [] : itemsA,
    combinacion: corta ? null : combinacionA, origen_analysis_id: corta ? null : origenA, variante: null,
    enviadaAt: (a.enviado_at as string | null) ?? null, conLargo: !corta, corto: corta ? { items: itemsA, combinacion: combinacionA, origenId: origenA } : null, token,
  };
}

/** Cuántas semanas atrás sigue siendo «la de esta semana» para el dashboard y /semanal sin token: la del lunes de
 *  este envío o la anterior (la del domingo se arma para el lunes siguiente). */
export const SEMANAS_SELECCION_VIGENTE = 1;

/**
 * LA SELECCIÓN DE ESTA SEMANA, POR SESIÓN (14-oct-2026, decisión de Fabrizio): el dashboard la resume y /semanal la
 * abre sin token. La más reciente de la persona, del lunes de este envío o de la semana anterior, que tenga algún
 * depto en alguno de sus dos bloques. null: no tiene.
 */
export async function seleccionDeEstaSemana(admin: SupabaseClient, userId: string, ahora: Date = new Date()): Promise<SeleccionPorToken | null> {
  const lunes = new Date(`${semanaDelEnvio(ahora)}T12:00:00Z`);
  const desde = new Date(lunes.getTime() - SEMANAS_SELECCION_VIGENTE * 7 * 864e5).toISOString().slice(0, 10);
  const { data, error } = await admin.from("semanal_selecciones").select(COLUMNAS_PAGINA)
    .eq("user_id", userId).gte("semana", desde).limit(10);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "seleccion-de-esta-semana", userId });
  const fila = deEstaSemana((data ?? []) as Array<Record<string, unknown> & { semana: string; items?: unknown[] | null; items_str?: unknown[] | null }>);
  return fila ? seleccionDeFila(fila) : null;
}

/** De sus informes sin dirección, los que salieron de un aviso, con su origen: la selección semanal (o un aviso
 *  inmediato) o la guía del pack. El archivo del dashboard lo dice en vez de «SIN DIRECCIÓN» (14-oct-2026;
 *  seleccion-casa.ts › origenDeInforme). */
export async function origenDeInformes(admin: SupabaseClient, userId: string, ids: string[]): Promise<Record<string, OrigenInforme>> {
  if (ids.length === 0) return {};
  const [{ data: an, error }, { data: sels }, { data: inm }] = await Promise.all([
    admin.from("analisis").select("id, origen:input_data->origenAviso").eq("user_id", userId).in("id", ids.slice(0, 200)),
    admin.from("semanal_selecciones").select("items, items_str").eq("user_id", userId).order("semana", { ascending: false }).limit(100),
    admin.from("avisos_inmediatos").select("items").eq("user_id", userId).order("dia", { ascending: false }).limit(100),
  ]);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-origen-informes", userId });
  const avisos = new Set<string>();
  for (const r of [...(sels ?? []), ...(inm ?? [])] as Array<{ items?: ItemSemanal[] | null; items_str?: ItemSemanal[] | null }>) {
    for (const i of [...(r.items ?? []), ...(r.items_str ?? [])]) avisos.add(i.avisoId);
  }
  const out: Record<string, OrigenInforme> = {};
  for (const a of (an ?? []) as Array<{ id: string; origen: unknown }>) {
    const o = origenDeInforme(a.origen, avisos);
    if (o) out[a.id] = o;
  }
  return out;
}

/** Los deptos de renta corta que esta persona ya analizó (la medición fina dio Comprar y se creó el informe): «Ya lo
 *  analizaste · Ver informe» en lugar de «Analizar este», también en selecciones armadas antes de la regla (15-oct-2026). */
export async function informesEnRentaCorta(admin: SupabaseClient, userId: string, avisoIds: string[]): Promise<Record<string, string>> {
  if (avisoIds.length === 0) return {};
  const { data, error } = await admin.from("comparaciones_zona_str").select("aviso_id, analysis_id")
    .eq("user_id", userId).in("aviso_id", avisoIds).eq("fino_veredicto", "COMPRAR").not("analysis_id", "is", null);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-ya-analizados", userId });
  return Object.fromEntries((data ?? []).map((r) => [r.aviso_id as string, r.analysis_id as string]));
}

/** Los deptos de renta corta de esta persona que ya se midieron fino y no dieron (no se cobraron): la tarjeta queda
 *  marcada (`MARCA_NO_DA`), sin botón, también al volver a la página. */
export async function noDanEnRentaCorta(admin: SupabaseClient, userId: string, avisoIds: string[]): Promise<string[]> {
  if (avisoIds.length === 0) return [];
  const { data, error } = await admin.from("comparaciones_zona_str").select("aviso_id")
    .eq("user_id", userId).in("aviso_id", avisoIds).neq("fino_veredicto", "COMPRAR").eq("cobrado", false);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "leer-no-dan", userId });
  return (data ?? []).map((r) => r.aviso_id as string);
}

/** Los deptos de una selección que siguen en pie: sin despublicados y todavía evaluados. */
export async function itemsVigentes(admin: SupabaseClient, items: ItemSemanal[]): Promise<ItemSemanal[]> {
  const ids = items.map((i) => i.avisoId);
  if (ids.length === 0) return [];
  const [{ data: idas }, { data: siguen }] = await Promise.all([
    admin.from("publicacion_avisos").select("aviso_id").in("aviso_id", ids).eq("estado", "despublicado"),
    admin.from("avisos_evaluados").select("aviso_id").in("aviso_id", ids),
  ]);
  const fuera = new Set((idas ?? []).map((r) => r.aviso_id as string));
  const vivos = new Set((siguen ?? []).map((r) => r.aviso_id as string));
  return items.filter((i) => !fuera.has(i.avisoId) && vivos.has(i.avisoId));
}

/** Cuándo Franco vio publicado cada aviso (el último chequeo de su ficha), para la línea de cada depto del correo. */
export async function vistosAlEnviar(admin: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await admin.from("publicacion_avisos").select("aviso_id, chequeado_at").in("aviso_id", Array.from(new Set(ids))).eq("estado", "publicado");
  reportarFalloQuery(error, { ruta: RUTA, operacion: "vistos-al-enviar" });
  return new Map(((data ?? []) as Array<{ aviso_id: string; chequeado_at: string | null }>).filter((r) => !!r.chequeado_at).map((r) => [r.aviso_id, r.chequeado_at as string]));
}

/** El clic en un depto del correo: la ficha se chequea de nuevo (con la memoria y el tope de siempre). */
export async function chequearAlClic(admin: SupabaseClient, avisoId: string): Promise<EstadoPublicacion> {
  const { data } = await admin.from("scraped_properties").select("id, url, comuna, lat, lng").eq("id", avisoId).order("id").limit(1);
  const f = data?.[0];
  if (!f || f.lat == null || f.lng == null) return "sin-chequeo";
  const r = await chequearPublicacion(
    { id: f.id as string, url: (f.url as string | null) ?? null, edificio: claveEdificio({ comuna: f.comuna as string, lat: Number(f.lat), lng: Number(f.lng) }) },
    "clic", almacenPublicacion(admin), bajarFicha,
  );
  return r.estado;
}

/**
 * EL REGALO DE REACTIVACIÓN (16-oct-2026; hasta ese día, el de los 14 días): como mucho uno cada 90 días. Se marca
 * `regalo_otorgado_at` —la última reactivación— con un UPDATE condicional (dos corridas no regalan dos veces) y recién
 * entonces se carga el crédito, que vence a los 60 días.
 */
export async function otorgarReactivacion(admin: SupabaseClient, userId: string): Promise<string | null> {
  await admin.from("perfil_busqueda").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  const ahora = new Date();
  const antes = new Date(ahora.getTime() - DIAS_ENTRE_REACTIVACIONES * 864e5).toISOString();
  const { data: ganado, error } = await admin.from("perfil_busqueda").update({ regalo_otorgado_at: ahora.toISOString() })
    .eq("user_id", userId).or(`regalo_otorgado_at.is.null,regalo_otorgado_at.lt.${antes}`).select("user_id");
  reportarFalloQuery(error, { ruta: RUTA, operacion: "marcar-regalo", userId });
  if ((ganado?.length ?? 0) !== 1) return null;
  const vence = new Date(ahora.getTime() + DIAS_VIGENCIA_REGALO * 864e5).toISOString();
  const { error: e2 } = await admin.from("credit_grants").insert({
    user_id: userId, amount: 1, remaining: 1, source: FUENTE_REGALO_REACTIVACION, granted_at: ahora.toISOString(),
    expires_at: vence,
  });
  if (e2) {
    // Sin el crédito no hay regalo: se suelta la marca para que la semana siguiente lo intente de nuevo.
    reportarFalloQuery(e2, { ruta: RUTA, operacion: "cargar-regalo", userId });
    await admin.from("perfil_busqueda").update({ regalo_otorgado_at: null }).eq("user_id", userId).eq("regalo_otorgado_at", ahora.toISOString());
    return null;
  }
  void capturarServidor({ event: "semanal_regalo_otorgado", distinctId: userId, uuid: uuidDeterminista(`semanal_regalo:${userId}:${ahora.toISOString().slice(0, 10)}`), properties: { vence, tipo: "reactivacion" } }).catch(() => {});
  return vence;
}

/**
 * Quienes reciben el correo (05-oct-2026): toda persona con cuenta y un informe de renta larga, más
 * quien tenga perfil (`perfiles_inversion`). Antes eran solo los segundos: la tabla nació el 28-sep y
 * dejaba fuera a casi todos los que tienen informes.
 */
export async function personasSemanal(admin: SupabaseClient): Promise<Array<{ userId: string; prueba: boolean }>> {
  const ids = new Set<string>();
  const juntar = async (tabla: "perfiles_inversion" | "analisis") => {
    for (let desde = 0; ; desde += 1000) {
      let q = admin.from(tabla).select("user_id").not("user_id", "is", null);
      // También quien solo tiene informes de renta corta (13-oct-2026).
      if (tabla === "analisis") q = q.in("tipo_analisis", ["long-term", "short-term"]);
      const { data, error } = await q.order("id").range(desde, desde + 999);
      if (error) throw new Error(`personas (${tabla}): ${error.message}`);
      for (const r of data ?? []) ids.add(r.user_id as string);
      if ((data?.length ?? 0) < 1000) break;
    }
  };
  await juntar("perfiles_inversion");
  await juntar("analisis");
  // Y quien solo tiene su perfil a mano (16-oct-2026, la puerta B: la cuenta nace en /deptos sin informes), con qué
  // buscar: comunas, dormitorios y tope.
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await admin.from("perfil_busqueda").select("user_id")
      .not("comunas", "is", null).not("dormitorios", "is", null).not("precio_max_uf", "is", null).is("semanal_baja_at", null)
      .order("user_id").range(desde, desde + 999);
    if (error) throw new Error(`personas (perfil_busqueda): ${error.message}`);
    for (const r of data ?? []) ids.add(r.user_id as string);
    if ((data?.length ?? 0) < 1000) break;
  }
  // Con las cuentas de prueba (28-oct-2026, decisión de Fabrizio; antes, desde el 13-oct, quedaban fuera): una cuenta de
  // prueba ve lo mismo que una real —su selección, sus botones, su mapa— y lo único que no le llega es el correo, que lo
  // frena enviarCorreo (correo-destino.ts). Van al final de la cola: el tope de fichas por hora lo usan primero las personas.
  return cuentasDePruebaAlFinal(admin, Array.from(ids));
}

/** Las personas con las cuentas de prueba (`test_accounts`) al final, cada grupo en el orden en que llegó. Si la tabla no se
 *  lee, van todas como reales: el orden es lo único que decide, nadie queda fuera. */
export async function cuentasDePruebaAlFinal(admin: SupabaseClient, ids: string[]): Promise<Array<{ userId: string; prueba: boolean }>> {
  const { data, error } = await admin.from("test_accounts").select("user_id");
  reportarFalloQuery(error, { ruta: RUTA, operacion: "cuentas-de-prueba" });
  const dePrueba = new Set((data ?? []).map((r) => r.user_id as string));
  const todas = ids.map((userId) => ({ userId, prueba: dePrueba.has(userId) }));
  return [...todas.filter((p) => !p.prueba), ...todas.filter((p) => p.prueba)];
}

export interface FilaSeleccion {
  id: string;
  user_id: string;
  semana: string;
  /** Con qué estado quedó el domingo (o el reintento del lunes): a ese vuelve si Resend falla. */
  estado: "armada" | "pendiente" | "sin_match";
  items: ItemSemanal[];
  combinacion: Combinacion | null;
  perfil: PerfilBusqueda | null;
  variante: "banda" | "tarjetas" | null;
  token: string;
  /** El bloque de renta corta (14-oct-2026); `estado_str` null = no tiene perfil de renta corta. */
  items_str?: ItemSemanal[] | null;
  estado_str?: "armada" | "pendiente" | "sin_match" | null;
  combinacion_str?: Combinacion | null;
  perfil_str?: PerfilBusqueda | null;
  /** El relleno (20-oct-2026): Comprar de anoche sin ficha leída, en orden, para completar hasta tres al mandar. */
  relleno?: ItemSemanal[] | null;
  /** Cuándo se armó por última vez (23-nov-2026): antes de las 05:00 UTC del lunes, se recomprueba en vivo antes de salir. */
  armada_at?: string | null;
}

/** Las columnas que el envío lee de cada fila (semanal-enviar). */
export const COLUMNAS_ENVIO = "id, user_id, semana, estado, items, combinacion, perfil, variante, token, items_str, estado_str, combinacion_str, perfil_str, relleno, armada_at";

/** Los enlaces del correo: todos pasan por /api/semanal (miden el clic y releen la ficha). */
export function enlacesSemanal(sitio: string, token: string) {
  const base = `${sitio}/api/semanal`;
  return {
    depto: (avisoId: string) => `${base}/clic?t=${token}&a=${avisoId}`,
    boton: `${base}/clic?t=${token}`,
    comprar: `${base}/clic?t=${token}&ir=comprar`,
    /** El pack de tres (13-oct-2026): la línea del correo a quien no tiene análisis. */
    tres: `${base}/clic?t=${token}&ir=tres`,
    baja: `${base}/baja?t=${token}`,
    /** Al perfil de búsqueda (13-oct-2026): el correo corto, para cambiar comunas. */
    perfil: `${base}/clic?t=${token}&ir=perfil`,
    /** El ajuste en un toque del correo vacío (20-oct-2026): pie 30 % o una comuna vecina (semanal.ts › AjustePerfil). */
    ajuste: (que: string) => `${base}/clic?t=${token}&ir=ajustar&que=${encodeURIComponent(que)}`,
  };
}

/** Hasta tres con el relleno (puro salvo la vigencia): los confirmados primero, lo sin confirmar al final, marcado. */
export async function completarConRelleno(admin: SupabaseClient, confirmados: ItemSemanal[], relleno: ItemSemanal[]): Promise<ItemSemanal[]> {
  if (confirmados.length >= MINIMO_SEMANAL || relleno.length === 0) return confirmados;
  const ya = new Set(confirmados.map((d) => d.avisoId));
  const vigentes = (await itemsVigentes(admin, relleno)).filter((d) => !ya.has(d.avisoId));
  const extra = vigentes.slice(0, Math.min(TOPE_SIN_CONFIRMAR, MINIMO_SEMANAL - confirmados.length)).map((d): ItemSemanal => ({ ...d, sinConfirmar: true }));
  return [...confirmados, ...extra];
}

/**
 * El lunes: relee la selección (sin los que se despublicaron desde el domingo), decide el regalo, manda
 * el correo una sola vez (la fila se marca enviada ANTES de mandar; si Resend falla, se suelta) y mide.
 */
export async function descartarSeleccion(admin: SupabaseClient, id: string): Promise<"descartada"> {
  await admin.from("semanal_selecciones").update({ estado: "descartada" }).eq("id", id).is("enviada_at", null);
  return "descartada";
}

export async function enviarSeleccion(admin: SupabaseClient, filaLeida: FilaSeleccion, sitio: string): Promise<"enviada" | "descartada" | "ya" | "fallida" | "esperar"> {
  // LA RED DE LA RECOMPROBACIÓN (23-nov-2026): la armada que el reintento de la mañana no alcanzó a confirmar con los datos del lunes
  // se vuelve a armar acá, antes de mandar —confirmando en vivo cada depto—, SIN leer fichas (solo la memoria de la semana).
  let fila = filaLeida;
  if (fila.estado === "armada" && fila.perfil && fila.combinacion && !verificadaEnVivo(fila.armada_at, fila.semana)) {
    await armarSeleccion(admin, fila.user_id, fila.semana, await leerConfigGuia(admin), { lecturas: 0, bloqueada: true }, undefined, { forzar: true });
    const { data: nueva } = await admin.from("semanal_selecciones").select(COLUMNAS_ENVIO).eq("id", fila.id).maybeSingle();
    if (!nueva) return "ya";
    fila = nueva as unknown as FilaSeleccion;
  }
  const descartar = () => descartarSeleccion(admin, fila.id);
  // Los dos bloques (14-oct-2026): cada uno con sus deptos vigentes. El de renta larga existe si la fila tiene su perfil
  // y su combinación; el de renta corta, si tiene perfil de renta corta.
  const conLargo = !!fila.perfil && !!fila.combinacion;
  const conCorto = fila.estado_str != null && !!fila.perfil_str && !!fila.combinacion_str;
  // LA ZONA FALLIDA (02-nov-2026): el bloque de renta corta no va (no tiene combinación, `conCorto` es false). Si era su
  // único bloque, el envío no se pierde ni sale vacío: espera, y el cron de la renta corta atrasada lo reintenta hasta 48
  // horas después del envío original (reintentarRentaCortaAtrasada).
  if (esZonaFallidaStr(fila) && !conLargo) return "esperar";
  const [confirmados, deptosCortos] = await Promise.all([
    conLargo ? itemsVigentes(admin, fila.items ?? []) : Promise.resolve([] as ItemSemanal[]),
    conCorto ? itemsVigentes(admin, fila.items_str ?? []) : Promise.resolve([] as ItemSemanal[]),
  ]);
  // EL RELLENO (20-oct-2026): con menos de tres confirmados, hasta tres con lo visto anoche sin confirmar, al final y
  // marcado; nunca más de TOPE_SIN_CONFIRMAR. Lo que desde anoche ya se vio despublicado no entra.
  const deptos = conLargo ? await completarConRelleno(admin, confirmados, fila.relleno ?? []) : confirmados;
  // Con al menos uno confirmado sale la selección; sin ninguno, el correo corto (13-oct-2026, `queEnviarSemanal`). Si esta
  // semana ya salió su correo del día (16-oct-2026), el lunes va solo si hay nuevos: sin nuevos, nada.
  const delDia = await delDiaReciente(admin, fila.user_id);
  const nuevos = [...deptos, ...deptosCortos].filter((d) => !d.visto).length;
  const que = queEnviarSemanal(conLargo || conCorto ? deptos.length + deptosCortos.length : 0, { delDiaReciente: delDia.enviado, nuevos: conLargo || conCorto ? nuevos : 0 });
  // Sin ningún depto no sale nada (13-dic-2026, decisión de Fabrizio): ni el correo corto.
  if (que === "nada") return descartar();
  // Los números del primer bloque que tenga (el de renta larga, si existe) van arriba del correo.
  const combo = (conLargo ? fila.combinacion : fila.combinacion_str)!;
  const [{ data: u }, { data: pb }, { data: ultimo }, { count: enviadasAntes, error: eAntes }] = await Promise.all([
    admin.auth.admin.getUserById(fila.user_id),
    admin.from("perfil_busqueda").select("semanal_baja_at, regalo_otorgado_at").eq("user_id", fila.user_id).maybeSingle(),
    admin.from("analisis").select("created_at").eq("user_id", fila.user_id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    admin.from("semanal_selecciones").select("id", { count: "exact", head: true }).eq("user_id", fila.user_id).not("enviada_at", "is", null).neq("id", fila.id),
  ]);
  // Sin poder contar los envíos anteriores no se presenta: mejor perder la presentación que repetirla.
  reportarFalloQuery(eAntes, { ruta: RUTA, operacion: "contar-enviadas", userId: fila.user_id });
  const presentacion = !eAntes && esPrimerSemanal(enviadasAntes);
  const user = u?.user;
  if (!user?.email || pb?.semanal_baja_at) return descartar();

  const { data: tomada } = await admin.from("semanal_selecciones").update({ estado: "enviada", enviada_at: new Date().toISOString() })
    .eq("id", fila.id).is("enviada_at", null).select("id");
  if ((tomada?.length ?? 0) !== 1) return "ya";

  let saldo = await leerSaldo(admin, fila.user_id);
  // La reactivación (16-oct-2026): 4 semanas sin analizar, una cada 90 días, sin plan y sin otro regalo vivo.
  const regaloVence = correspondeReactivacion({
    registradoAt: new Date(user.created_at), ultimoAnalisisAt: ultimo?.created_at ? new Date(ultimo.created_at as string) : null,
    ultimaReactivacionAt: (pb?.regalo_otorgado_at as string | null) ?? null, plan: saldo.suscripcion, regaloVivo: saldo.regaloRestante > 0,
  })
    ? await otorgarReactivacion(admin, fila.user_id)
    : null;
  const conRegalo = regaloVence != null;
  if (conRegalo) saldo = await leerSaldo(admin, fila.user_id);

  const variante = fila.variante ?? varianteDe(fila.user_id);
  const enlaces = enlacesSemanal(sitio, fila.token);
  const invitar = await enlaceInvitarDelCorreo(admin, fila.user_id, sitio);
  // La puerta a Explorar (02-nov-2026, explorar/puerta-correos.ts): con los filtros del perfil del primer bloque que tenga.
  const explorar = await puertaExplorarCorreo({
    baseClic: enlaces.boton, de: "semanal", n: convienenEnSeleccion([...deptos, ...deptosCortos]), regla: correoConRegla(deptos), conAjustar: traeAjustar(deptos),
    perfil: conLargo ? fila.perfil : fila.perfil_str ?? null, combo: combo, modalidad: conLargo ? "ltr" : "str",
  });
  // LA FECHA REAL (05-nov-2026, auditoría de promesas parte 3): cada depto dice cuándo Franco lo vio publicado (el último
  // chequeo de su ficha). El envío no lee fichas: rechequear los de más de 48 horas costaría ~250 lecturas cada lunes
  // (medido el 02-nov: 127 de 243 avisos), unas 8 horas del tope global de 30 por hora.
  const vistos = await vistosAlEnviar(admin, [...deptos, ...deptosCortos].map((d) => d.avisoId));
  const correo = correoSemanal({
    variante,
    nombre: nombreReal(user.user_metadata),
    busca: conLargo ? textoBusca(fila.perfil!) : "",
    piePct: combo.piePct,
    plazoAnios: combo.plazoAnios,
    deptos: deptos.map((d) => ({ ...d, url: enlaces.depto(d.avisoId), vistoAt: vistos.get(d.avisoId) ?? null })),
    largo: conLargo,
    corto: conCorto ? {
      deptos: deptosCortos.map((d) => ({ ...d, url: enlaces.depto(d.avisoId), vistoAt: vistos.get(d.avisoId) ?? null })),
      busca: textoBusca(fila.perfil_str!),
      piePct: fila.combinacion_str!.piePct,
      plazoAnios: fila.combinacion_str!.plazoAnios,
    } : null,
    saldo: saldo.plan ? null : saldo.disponibles,
    conRegalo,
    regaloVence,
    renueva: textoRenueva(),
    presentacion,
    urlBoton: enlaces.boton,
    urlTres: enlaces.tres,
    urlBaja: enlaces.baja,
    invitar,
    explorar,
  });
  const r = await sendSemanalEmail(user.email, correo, fila.user_id, enlaces.baja, variante);
  if (!r.ok) {
    await admin.from("semanal_selecciones").update({ estado: fila.estado, enviada_at: null }).eq("id", fila.id);
    return "fallida";
  }
  await admin.from("semanal_selecciones").update({ resend_id: r.id, con_regalo: conRegalo, variante, items: deptos, ...(conCorto ? { items_str: deptosCortos } : {}) }).eq("id", fila.id);
  void capturarServidor({
    event: "semanal_enviado", distinctId: fila.user_id, uuid: uuidDeterminista(`semanal_enviado:${fila.id}`),
    properties: {
      semana: fila.semana, variante, n: deptos.length + deptosCortos.length, con_regalo: conRegalo, saldo: saldo.plan ? "plan" : saldo.disponibles, presentacion,
      vecinas: deptos.filter((d) => d.tramo === "vecina").length, negociar: deptos.filter((d) => d.tramo === "negociar").length,
      // Los bloques (14-oct-2026): cuántos de renta larga y cuántos de renta corta, estimados por zona.
      largo: conLargo ? deptos.length : null, corto: conCorto ? deptosCortos.length : null,
    },
  }).catch(() => {});
  return "enviada";
}

/**
 * Invita a alguien, en el pie del semanal (16-oct-2026, la puerta C): el enlace de siempre de la persona (el invitado ve
 * «un amigo te invitó a Franco»). Si no se puede armar, el correo sale igual, sin la línea.
 */
async function enlaceInvitarDelCorreo(admin: SupabaseClient, userId: string, sitio: string): Promise<EnlaceInvitarCorreo | null> {
  const inv = await asegurarInvitacion(admin, { userId, conNombre: false });
  return inv ? { url: enlaceInvitacion(sitio, inv.codigo), texto: textoEnlaceInvitacion(inv.codigo) } : null;
}

/**
 * El correo corto de la semana sin deptos (13-oct-2026): a quien no le quedó ninguno confirmado —sin
 * coincidencias, pendiente vacía, o todos despublicados desde el domingo—. Mismas reglas que la selección: una vez
 * (la fila se toma antes de mandar; si Resend falla, se suelta), no a quien se dio de baja, y el primero se presenta.
 */
export async function enviarSinSeleccion(admin: SupabaseClient, fila: FilaSeleccion, sitio: string): Promise<"enviada" | "descartada" | "ya" | "fallida"> {
  const [{ data: u }, { data: pb }, { count: enviadasAntes, error: eAntes }] = await Promise.all([
    admin.auth.admin.getUserById(fila.user_id),
    admin.from("perfil_busqueda").select("semanal_baja_at").eq("user_id", fila.user_id).maybeSingle(),
    admin.from("semanal_selecciones").select("id", { count: "exact", head: true }).eq("user_id", fila.user_id).not("enviada_at", "is", null).neq("id", fila.id),
  ]);
  reportarFalloQuery(eAntes, { ruta: RUTA, operacion: "contar-enviadas", userId: fila.user_id });
  const user = u?.user;
  if (!user?.email || pb?.semanal_baja_at) return descartarSeleccion(admin, fila.id);
  const { data: tomada } = await admin.from("semanal_selecciones").update({ estado: "enviada", enviada_at: new Date().toISOString() })
    .eq("id", fila.id).is("enviada_at", null).select("id");
  if ((tomada?.length ?? 0) !== 1) return "ya";
  const presentacion = !eAntes && esPrimerSemanal(enviadasAntes);
  const enlaces = enlacesSemanal(sitio, fila.token);
  // La verdad del vacío (20-oct-2026): los que casi, y con qué sí —desde el 27-oct-2026 las salidas del dashboard: el chip de
  // precio de abajo, el pie 30 % y la comuna vecina, de mayor a menor—, cada una con su ajuste en un toque.
  const verdad = await verdadDelVacio(admin, fila.user_id).catch(() => null);
  const correo = correoSemanalVacio({
    nombre: nombreReal(user.user_metadata), presentacion, urlPerfil: enlaces.perfil, urlBaja: enlaces.baja, invitar: await enlaceInvitarDelCorreo(admin, fila.user_id, sitio),
    casi: verdad?.casi ?? [],
    revisados: verdad?.revisados ?? null,
    // La puerta a Explorar (02-nov-2026, decisión de Fabrizio): una salida más, a la vista global (sin perfil).
    explorar: await puertaExplorarCorreo({ baseClic: enlaces.boton, de: "semanal_vacio", n: 0 }),
    salidas: verdad && verdad.salidas.length > 0
      ? { linea: lineaDeSalidas(verdad.salidas), botones: verdad.salidas.map((s) => ({ boton: s.boton, url: enlaces.ajuste(parametroDeAjuste(s.ajuste)) })) }
      : null,
  });
  const r = await sendSemanalEmail(user.email, correo, fila.user_id, enlaces.baja, "vacio");
  if (!r.ok) {
    await admin.from("semanal_selecciones").update({ estado: fila.estado, enviada_at: null }).eq("id", fila.id);
    return "fallida";
  }
  await admin.from("semanal_selecciones").update({ resend_id: r.id, items: [] }).eq("id", fila.id);
  await capturarServidor({
    event: "semanal_enviado", distinctId: fila.user_id, uuid: uuidDeterminista(`semanal_enviado:${fila.id}`),
    properties: { semana: fila.semana, variante: "vacio", n: 0, vacio: true, presentacion, estado_domingo: fila.estado },
  }).catch(() => {});
  return "enviada";
}

/**
 * LA VERDAD DEL CORREO VACÍO (20-oct-2026): los deptos que casi —los mejores Ajustar de sus comunas, recalculados con sus
 * números— y con qué sí. Desde el 27-oct-2026 «con qué sí» son las MISMAS salidas que el aviso del dashboard
 * (casa/sin-oferta.ts: el chip de precio de abajo, el pie 30 % y la comuna vecina, de mayor a menor), con la misma cuenta
 * (`contarSinOferta`): una superficie no puede ofrecer lo que la otra no.
 */
export async function verdadDelVacio(admin: SupabaseClient, userId: string): Promise<{
  casi: Array<MarcaRegla & { comuna: string; tipologia: string | null; m2: number; precioUF: number; score: number | null; flujo: number | null; condicion?: CondicionDepto }>;
  salidas: SalidaSinOferta[];
  /** Cuántos había publicados como los que busca (la respuesta de /deptos); null si no se pudo contar. */
  revisados: number | null;
}> {
  const cfg = await leerConfigGuia(admin);
  const pp = await leerPerfilBusqueda(admin, userId);
  const prep = await prepararSeleccion(admin, userId, cfg, { perfilLeido: pp });
  const perfil = pp.perfilLtr ?? pp.perfil;
  let casi: Awaited<ReturnType<typeof verdadDelVacio>>["casi"] = [];
  if (prep.tipo === "lista") {
    const pool = [...prep.p.candidatos].sort((a, b) => (b.scoreCron ?? -1) - (a.scoreCron ?? -1)).slice(0, MAX_CANDIDATOS_SEMANAL);
    const evs = await Promise.all(pool.map((c) => prep.p.evaluar(c).catch(() => null)));
    casi = pool.map((c, i) => ({ c, ev: evs[i] })).filter((x) => x.ev?.veredicto === "AJUSTA SUPUESTOS")
      .sort((a, b) => (b.ev!.score ?? -1) - (a.ev!.score ?? -1)).slice(0, MAX_CASI)
      .map(({ c, ev }) => ({ comuna: c.comuna, tipologia: tipologiaDe(c.dormitorios, c.banos), m2: Math.round(c.m2), precioUF: Math.round(c.precioUF), score: ev!.score, flujo: ev!.flujo, ...marcaDe(ev!), ...(c.condicionAviso ? { condicion: c.condicionAviso } : {}) }));
  }
  const cuenta = await contarSinOferta(admin, userId, perfil);
  return { casi, salidas: cuenta?.aviso?.salidas ?? [], revisados: cuenta?.revisados ?? null };
}
/** Cuántos «que casi» nombra el correo vacío. */
export const MAX_CASI = 3;

/** La combinación con que se analiza un depto del correo semanal: la de su selección, si es de esta
 *  persona, sale de este informe de origen y trae este aviso. null si no. */
export async function combinacionSemanal(admin: SupabaseClient, token: string, userId: string, origenId: string | null, avisoId: string): Promise<Combinacion | null> {
  if (!/^[0-9a-f]{20,80}$/i.test(token)) return null;
  const data = await seleccionPorToken(admin, token);
  if (!data || data.user_id !== userId || data.origen_analysis_id !== origenId) return null;
  if (!((data.items ?? []) as ItemSemanal[]).some((i) => i.avisoId === avisoId)) return null;
  const c = data.combinacion as Combinacion | null;
  // La tasa elegida viaja con la selección (30-oct-2026); sin ella, la del motor.
  return c && Number.isFinite(c.piePct) && Number.isFinite(c.plazoAnios) ? { piePct: c.piePct, plazoAnios: c.plazoAnios, ...(typeof c.tasaPct === "number" ? { tasaPct: c.tasaPct } : {}) } : null;
}

/**
 * LA RENTA CORTA ATRASADA (02-nov-2026, decisión de Fabrizio). El semanal de quien solo tiene el bloque de renta corta y su
 * zona falló no sale el lunes (enviarSeleccion › «esperar»): se reintenta cada hora, desde el envío original del lunes
 * (12:00 UTC) hasta 48 horas después, y sale atrasado apenas la zona responda. Una vez enviado no se repite: la fila se toma
 * con `enviada_at` nulo antes de mandar. Pasadas las 48 horas, si la zona sigue fallando, esa semana no sale: la fila queda
 * descartada y un evento de Sentry de nivel error dice quién y qué comuna. Lo llama el cron semanal-renta-corta.
 */
export async function reintentarRentaCortaAtrasada(
  admin: SupabaseClient,
  cfg: { uf: number; tasa: number },
  presupuesto: PresupuestoFichas,
  sitio: string,
  opts: { ahora?: Date; hastaMs?: number } = {},
): Promise<{ semana: string | null; pendientes: number; enviadas: number; esperan: number; sinEnvio: number; fallidas: number }> {
  const ahora = opts.ahora ?? new Date();
  const cuenta = { semana: null as string | null, pendientes: 0, enviadas: 0, esperan: 0, sinEnvio: 0, fallidas: 0 };
  const semana = lunesDeEstaSemana(ahora);
  if (!semana) return cuenta;
  cuenta.semana = semana;
  const { envio, limite } = ventanaRentaCortaAtrasada(semana);
  // Antes del envío original no hay nada atrasado: el armado y el reintento del lunes temprano se encargan.
  if (ahora < envio) return cuenta;
  const { data, error } = await admin.from("semanal_selecciones").select(COLUMNAS_ENVIO)
    .eq("semana", semana).eq("tipo", "semanal").eq("estado", "pendiente").eq("estado_str", "pendiente").is("combinacion_str", null).is("enviada_at", null)
    .order("armada_at").limit(500);
  if (error) throw new Error(`renta corta atrasada: ${error.message}`);
  const filas = ((data ?? []) as FilaSeleccion[]).filter((f) => esZonaFallidaStr(f));
  cuenta.pendientes = filas.length;
  for (const fila of filas) {
    if (opts.hastaMs != null && Date.now() > opts.hastaMs) break;
    try {
      const salida = { zonasFallidas: [] as string[] };
      await armarSeleccion(admin, fila.user_id, semana, cfg, presupuesto, salida);
      const { data: rearmada, error: eRe } = await admin.from("semanal_selecciones").select(COLUMNAS_ENVIO).eq("id", fila.id).maybeSingle();
      if (eRe || !rearmada) throw new Error(`releer la fila: ${eRe?.message ?? "sin fila"}`);
      const nueva = rearmada as FilaSeleccion;
      if (!esZonaFallidaStr(nueva)) {
        // La zona respondió: sale ahora (atrasado), una sola vez.
        const r = await enviarSeleccion(admin, nueva, sitio);
        if (r === "enviada") cuenta.enviadas++;
        else if (r === "fallida") cuenta.fallidas++;
        continue;
      }
      if (ahora >= limite) {
        const comunas = salida.zonasFallidas.length ? salida.zonasFallidas : ["(sin detalle)"];
        await descartarSeleccion(admin, fila.id);
        cuenta.sinEnvio++;
        captureApiError(new Error(`semanal sin enviar esta semana: la zona de renta corta de ${comunas.join(", ")} falló durante ${HORAS_RENTA_CORTA_ATRASADA_TXT}`), {
          ruta: RUTA, operacion: "renta-corta-sin-envio", userId: fila.user_id, tags: { comunas: comunas.join(",") }, extra: { semana, comunas },
        });
      } else {
        cuenta.esperan++;
      }
    } catch (e) {
      cuenta.fallidas++;
      captureApiWarning(e, { ruta: RUTA, operacion: "renta-corta-atrasada", userId: fila.user_id, extra: { semana } });
    }
  }
  return cuenta;
}
const HORAS_RENTA_CORTA_ATRASADA_TXT = "48 horas desde el envío del lunes";
