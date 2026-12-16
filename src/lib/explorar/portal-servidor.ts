// ─────────────────────────────────────────────────────────────────────────────
// EXPLORAR COMO PORTAL, del lado del servidor (28-oct-2026). Las reglas puras viven en portal.ts.
//
//   · EL UNIVERSO DE LA NOCHE: arriendo tradicional con pie 20/30 % a 25/30 años sale de las columnas de la evaluación
//     nocturna, todo Gran Santiago en UN pedido (RPC explorar_mapa, un jsonb: de a páginas de mil eran cinco pedidos y
//     5,1 s; así, 240 ms). Es el mismo para todas las cuentas: diez minutos de caché, como el número de /deptos.
//   · LO CALCULADO: otro pie u otro plazo, otra tasa (30-oct-2026) o la renta corta, por comuna. Se lee el universo liviano de esas comunas con lo
//     guardado para la combinación (`avisos_evaluados.combos`, 24 horas y posterior a la evaluación de la fila), y lo que
//     falta se calcula y se guarda. En renta corta la tarifa y la ocupación son las TÍPICAS de la celda comuna ×
//     dormitorios (semanal-str-servidor.ts › zonasDeComuna, sin consultas al proveedor): «Estimado por zona; se mide al
//     analizar». Solo salen los Comprar.
//   · LA CUENTA: los informes que ya hizo desde un aviso (los pines azules), sus guardados, el saldo, el perfil para «Mi
//     búsqueda» y cuántos analizó desde Explorar en 30 días (la línea del plan).
//   · LO QUE ESCRIBE: los guardados (el corazón) y «Avísame de nuevos» (el perfil, con lo que reemplaza). Explorar no gasta:
//     nada acá cobra.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { desdeVigente } from "@/lib/avisos/ventana-lectura-servidor";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";
import { candidatoDeFila, comunaDeAviso, type FilaRpc } from "@/lib/guia/semanal-candidatos";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { sondaDeCandidato } from "@/lib/avisos/estandar-deptos";
import { negociarCandidato, TOPE_NEGOCIAR_PCT } from "@/lib/avisos/negociar";
import { precioRecomendadoUF } from "@/lib/reanalisis";
import { celdaDormitorios, cuerpoStrDeAviso, evaluarStrCon, zonasDeComuna, type ZonaStr } from "@/lib/guia/semanal-str-servidor";
import { origenSinteticoStr } from "@/lib/guia/semanal-str-servidor";
import { estadoSaldo, leerSaldo, type EstadoSaldo } from "@/lib/casa-saldo";
import { ticketDeCuentaDisponible } from "@/lib/lo-que-sigue/ticket-cuenta-servidor";
import { leerPerfilBusqueda } from "@/lib/perfil-busqueda-servidor";
import { validarCambiosPerfil } from "@/lib/perfil-busqueda";
import type { EventoServidor } from "@/lib/posthog-servidor";
import type { MotivoRobot } from "@/lib/vista-entrada";
import type { LlegadaExplorar } from "./puertas-landing";
import { compactarNegociados, negociadoDeFila, type Negociacion, type NegociadosCompactos, type PinNegociado } from "./capa-negociar";
import { comboVigente, VIDA_COMBO_MS, type ComboGuardado } from "./explorar";
import { claseDeCodigo, claseDeVeredicto, tramosDe, VEREDICTO_DE_CLASE } from "./mapa-todos";
import { filasParaSonda, guardarCombos, informesDeExplorar, informesStrDeExplorar, type FilaUniverso } from "./servidor";
import { RecalculoEnEspera, type Turno, type TurnosRecalculo } from "./turnos-recalculo";
import type { ClaseRegla } from "@/lib/regla-comprar/mapa";
import type { ResumenInforme } from "@/lib/informe-propio";
import { motivoSinRegalo, type MotivoSinRegalo } from "@/lib/regalo-alta";
import { resumenesDeInformes } from "@/lib/informe-propio-servidor";
import {
  claveUniverso, compactar, EVENTOS_PORTAL, filtrosDeMiBusqueda, lineaBusqueda, perfilDeFiltros, pinDeFila, propsDeFiltros, VENTANA_PLAN_DIAS,
  type FiltrosPortal, type ModalidadPortal, type OrdenPortal, type PinMapa, type UniversoCompacto,
} from "./portal";

const RUTA = "lib/explorar/portal";
const desdeVentana = (admin: SupabaseClient, ahora: Date) => desdeVigente(admin, ahora);
/** Todos los dormitorios (la vista global no filtra por tipología en el servidor). */
const TODOS_LOS_DORMS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** LA REGLA DE COMPRAR (13-dic-2026, tanda 2): el argumento `regla` va a la función de la base SOLO si es true. Apagada, el pedido
 *  es byte a byte el de antes (las funciones tienen `regla boolean default false`; migraciones 20261216_regla_comprar_*). */
export const conRegla = (regla: boolean): { regla?: true } => (regla === true ? { regla: true } : {});

// ── EL UNIVERSO DE LA NOCHE ──────────────────────────────────────────────────
type FilaMapa = [string, string, number, number, number, number, number | null, number, number | null, number | null, number | null, string | null, number | null];

/** Todo Gran Santiago, solo los Comprar con ese pie y ese plazo de la noche, por puntaje. Un pedido. A 30 AÑOS (25-nov-2026), los
 *  Comprar de explorar_mapa_todos: solo usados, el mismo universo que dibuja el mapa con todos los deptos, así «convienen» es el
 *  mismo número en la landing, /deptos y el contador del mapa (decisión 3). A 25 años, la función de antes. */
export async function universoDeLaNoche(admin: SupabaseClient, pie: number, plazo: number, ahora: Date = new Date(), regla = false): Promise<PinMapa[]> {
  if (plazo >= 30) return (await todosDeLaNoche(admin, pie, ahora, regla)).pines;
  const { data, error } = await admin.rpc("explorar_mapa", { comunas: [...(COMUNAS_DISPONIBLES as readonly string[])].map(comunaDeAviso), desde: await desdeVentana(admin, ahora), pie: pie >= 30 ? 30 : 20, plazo: 25, ...conRegla(regla) });
  if (error) throw new Error(`explorar_mapa: ${error.message}`);
  const filas = (Array.isArray(data) ? data : []) as FilaMapa[];
  return filas.map(([id, comuna, lat, lng, m2, dormitorios, banos, precio, score, flujo, arriendo, condicion, alta]) => pinDeFila({ id, comuna, lat, lng, m2, dormitorios, banos, precio, score, flujo, arriendo, condicion, alta }));
}

// ── EL MAPA CON TODOS LOS DEPTOS (25-nov-2026, mapa-todos.ts) ─────────────────
/** Una fila de explorar_mapa_todos (migración 20261126_explorar_mapa_todos_tramos): [0 id, 1 comuna, 2 lat, 3 lng, 4 m2,
 *  5 dormitorios, 6 baños, 7 precio, 8 clase (0 Comprar, 1 Ajustar, 2 No conviene), 9 puntaje, 10 flujo, 11 arriendo (nulos en la
 *  clase 2), 12 alta (la del primer eslabón de avisos_gemelos), 13 descuento, 14 precio con descuento, 15-17 tramos]. */
type FilaTodos = [string, string, number, number, number, number, number | null, number, number, number | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null, number | null];

/** Las tres clases de una lectura: los Comprar (pines de siempre), los Ajustar con su «Conviene desde UF X» (la capa de siempre) y
 *  los No conviene, sin cifras: solo sus tramos. */
export interface TodosDelMapa { pines: PinMapa[]; negociados: PinNegociado[]; noConviene: PinMapa[] }

/** Un No conviene: el veredicto de la clase y sin puntaje, flujo ni arriendo (no viajan; solo los tramos). */
export const pinNoConviene = (p: PinMapa): PinMapa => ({ ...p, veredicto: VEREDICTO_DE_CLASE.no, score: null, flujo: null, arriendo: null });

/** Todo Gran Santiago con ese pie, a 30 años, las tres clases en UN pedido (explorar_mapa_todos). El puntaje y el flujo al precio
 *  con descuento de cada Ajustar salen de explorar_negociar, en paralelo (el pop-up dice «✓ Comprar · 71»); si esa lectura falla,
 *  el Ajustar sigue, sin ellos. */
export async function todosDeLaNoche(admin: SupabaseClient, pie: number, ahora: Date = new Date(), regla = false): Promise<TodosDelMapa> {
  const comunas = [...(COMUNAS_DISPONIBLES as readonly string[])].map(comunaDeAviso);
  const p = pie >= 30 ? 30 : 20;
  const [r, conPuntaje] = await Promise.all([
    admin.rpc("explorar_mapa_todos", { comunas, desde: await desdeVentana(admin, ahora), pie: p, ...conRegla(regla) }),
    negociablesDeLaNoche(admin, p, ahora, regla).catch(() => [] as PinNegociado[]),
  ]);
  if (r.error) throw new Error(`explorar_mapa_todos: ${r.error.message}`);
  const neg = new Map(conPuntaje.map((x) => [x.avisoId, x.neg]));
  const out: TodosDelMapa = { pines: [], negociados: [], noConviene: [] };
  for (const f of (Array.isArray(r.data) ? r.data : []) as FilaTodos[]) {
    const clase = claseDeCodigo(f[8]);
    const base = pinDeFila({ id: f[0], comuna: f[1], lat: f[2], lng: f[3], m2: f[4], dormitorios: f[5], banos: f[6], precio: f[7], score: f[9], flujo: f[10], arriendo: f[11], condicion: "usado", alta: f[12], tramos: [f[15], f[16], f[17]] });
    if (clase === "comprar") out.pines.push(base);
    else if (clase === "ajustar" && f[13] != null) {
      const n = neg.get(f[0]);
      out.negociados.push({ ...base, veredicto: VEREDICTO_DE_CLASE.ajustar, neg: { d: Number(f[13]), p: f[14] == null ? null : Math.round(Number(f[14])), s: n?.s ?? null, f: n?.f ?? null } });
    } else out.noConviene.push(pinNoConviene(base));
  }
  return out;
}

// ── LOS QUE CONVIENEN SI NEGOCIAS (02-nov-2026, capa-negociar.ts) ──────────
/** Todo Gran Santiago, los que dan Ajustar con ese pie (a 30 años) y llegan a Comprar con un descuento que la noche guardó
 *  (RPC explorar_negociar, hasta el tope de la noche). El tope elegido se aplica en el navegador. Un pedido. */
export async function negociablesDeLaNoche(admin: SupabaseClient, pie: number, ahora: Date = new Date(), regla = false): Promise<PinNegociado[]> {
  const { data, error } = await admin.rpc("explorar_negociar", { comunas: [...(COMUNAS_DISPONIBLES as readonly string[])].map(comunaDeAviso), desde: await desdeVentana(admin, ahora), pie: pie >= 30 ? 30 : 20, ...conRegla(regla) });
  if (error) throw new Error(`explorar_negociar: ${error.message}`);
  return (Array.isArray(data) ? (data as unknown[][]) : []).map(negociadoDeFila);
}

// ── LO CALCULADO (otro pie, otro plazo, renta corta) ─────────────────────────
/** La clave en `combos`: «15-20» en renta larga (la misma de siempre), «str-20-25» en renta corta; con una tasa elegida
 *  (30-oct-2026) la tasa va en la clave —«20-30-t4.5», «str-20-30-t4.5»— y lo calculado con ella se guarda 24 horas aparte. */
export const claveComboPortal = (m: ModalidadPortal, pie: number, plazo: number, tasa: number | null = null): string =>
  `${m === "str" ? "str-" : ""}${pie}-${plazo}${tasa != null ? `-t${tasa}` : ""}`;

/** Lo guardado en renta corta lleva también el ingreso mensual estimado por zona (el cap rate de la tarjeta). En renta larga, el
 *  − AJUSTAR CALCULADO (04-nov-2026): `n`, el descuento mínimo a Comprar con esa combinación (null si no llega dentro del tope).
 *  Un Ajustar guardado sin `n` (de antes) no vale para la capa: se calcula de nuevo. */
type ComboPortal = ComboGuardado & { i?: number | null; n?: Negociacion | null };

/** Qué usa el cálculo; se inyecta para probarlo sin motor ni base. */
export interface DepsPortal {
  cfg?: { uf: number; tasa: number };
  sondaLtr?: typeof sondaDeCandidato;
  /** La renta corta de un depto con la zona de su celda: veredicto, puntaje, flujo e ingreso mensual (null si no se puede). */
  sondaStr?: (fila: FilaRpc, combo: { piePct: number; plazoAnios: number; tasa?: number | null }, cfg: { uf: number; tasa: number }, zona: ZonaStr | undefined, asOf: Date) => { v: string | null; s: number | null; f: number | null; i: number | null } | null;
  zonas?: (comuna: string) => Promise<Map<number, ZonaStr>>;
  /** El descuento mínimo a Comprar de un Ajustar (avisos/negociar.ts › negociarCandidato con la combinación). */
  negociarLtr?: typeof negociarCandidato;
  /** Lo mismo en renta corta (25-nov-2026, negociarStrReal), con la zona de su celda. */
  negociarStr?: (fila: FilaRpc, combo: { piePct: number; plazoAnios: number; tasa?: number | null }, cfg: { uf: number; tasa: number }, zona: ZonaStr | undefined, asOf: Date) => Negociacion | null;
  /** LOS − AJUSTAR CON OTRA COMBINACIÓN (04-nov-2026, la pasada de Fabrizio: con otra tasa el mapa quedaba solo con azules y parecía
   *  un error): en renta larga, además de los ✓ Comprar, el descuento de cada Ajustar, con el mismo tope de la noche. */
  conCapa?: boolean;
  /** LA REGLA DE COMPRAR (tanda 3, 13-dic-2026; regla-comprar/mapa.ts): la clase de cada usado según la noche con la regla. Con ella, la
   *  clase NO sale de lo calculado (el nivel no depende del pie, el plazo ni la tasa): lo calculado aporta lo que se pone al mes. Un aviso
   *  que no está en la noche con la regla queda como lo calculó la combinación. Sin ella (la regla apagada), como antes. */
  clasesRegla?: ReadonlyMap<string, ClaseRegla> | null;
  /** EL TOPE Y EL FUSIBLE (04-nov-2026, después de la caída de la base del 04-nov; turnos-recalculo.ts): si hay algo que calcular,
   *  antes se toma uno de los dos turnos del sitio («ocupado» si no hay; «pausado» si la base viene lenta), cada pedido a la base
   *  se mide, y el turno se suelta cuando terminó el GUARDADO, que ya no va en segundo plano: la comuna responde después de
   *  guardar, así la siguiente del navegador empieza cuando la anterior terminó. Sin `turnos` (las pruebas viejas), sin tope. */
  turnos?: Pick<TurnosRecalculo, "pedir" | "soltar" | "notar" | "abierto">;
  /** Quién pide el turno (la cuenta), para leer los turnos en `config`. */
  quien?: string;
}

/** Cada cuántos avisos el cálculo le cede el hilo a los demás pedidos de la misma función (una comuna grande son ~10 s de motor
 *  seguidos, y en ese rato ni los guardados ni las otras lecturas avanzaban). */
const CEDER_CADA = 100;
const ceder = () => new Promise<void>((ok) => setImmediate(ok));

const sondaStrReal: NonNullable<DepsPortal["sondaStr"]> = (fila, combo, cfg, zona, asOf) => {
  if (!zona) return null;
  const c = candidatoDeFila(fila);
  const o0 = origenSinteticoStr("", { piePct: combo.piePct, plazoAnios: combo.plazoAnios, comunas: [], dormitorios: [] }, cfg);
  // La tasa elegida va al crédito; la de mercado sigue siendo la del motor.
  const o = combo.tasa != null ? { ...o0, tasa: combo.tasa } : o0;
  const body = cuerpoStrDeAviso(c, o, combo, cfg);
  if (!body) return null;
  const ev = evaluarStrCon(body, zona.estimacion, { uf: cfg.uf }, c.medianaComuna, asOf);
  return { v: ev.veredicto, s: ev.score, f: ev.flujo, i: ev.ingresoMensual };
};

/** EL «CONVIENE DESDE UF X» EN RENTA CORTA (25-nov-2026, decisión 10): el descuento mínimo para que un Ajustar de renta corta dé
 *  Comprar con la zona de su celda —la misma regla de la noche en renta larga: bisección de 0,1 punto hasta 10 % (TOPE_NEGOCIAR_PCT) y
 *  el precio en UF enteras verificado—. null si no llega. Medido el 25-nov-2026 en tres comunas: ~0,4 ms por cada Ajustar. */
export const negociarStrReal: NonNullable<DepsPortal["negociarStr"]> = (fila, combo, cfg, zona, asOf) => {
  if (!zona) return null;
  const c = candidatoDeFila(fila);
  const o0 = origenSinteticoStr("", { piePct: combo.piePct, plazoAnios: combo.plazoAnios, comunas: [], dormitorios: [] }, cfg);
  const o = combo.tasa != null ? { ...o0, tasa: combo.tasa } : o0;
  const body = cuerpoStrDeAviso(c, o, combo, cfg) as unknown as ({ precioCompra: number; precioCompraUF: number } & Record<string, unknown>) | null;
  if (!body || !(body.precioCompraUF > 0)) return null;
  const precioUF = body.precioCompraUF;
  const en = (uf: number) => evaluarStrCon({ ...body, precioCompraUF: uf, precioCompra: body.precioCompra * (uf / precioUF) } as never, zona.estimacion, { uf: cfg.uf }, c.medianaComuna, asOf);
  const cruza = (d: number) => en(precioUF * (1 - d / 100)).veredicto === "COMPRAR";
  if (!cruza(TOPE_NEGOCIAR_PCT)) return null;
  let lo = 0, hi = TOPE_NEGOCIAR_PCT;
  while (hi - lo > 0.1) { const m = (lo + hi) / 2; if (cruza(m)) hi = m; else lo = m; }
  for (let d = Math.min(Math.ceil(hi * 10 - 1e-9) / 10, TOPE_NEGOCIAR_PCT); ; d = Math.min(Math.round((d + 0.1) * 10) / 10, TOPE_NEGOCIAR_PCT)) {
    const p = precioRecomendadoUF(precioUF, d);
    const s = en(p);
    if (s.veredicto === "COMPRAR") return { d, p, s: s.score, f: s.flujo };
    if (d >= TOPE_NEGOCIAR_PCT) return null;
  }
};

/** El universo de unas comunas para una combinación calculada: todos los Comprar, por puntaje. `cuenta.calculados`: cuántos
 *  se calcularon recién (el resto salió de lo guardado). Con `deps.conCapa`, en renta larga, también los − Ajustar que llegan a
 *  Comprar negociando (universoYCapaCalculados). */
export async function universoCalculado(
  admin: SupabaseClient, q: { comunas: string[]; modalidad: ModalidadPortal; pie: number; plazo: number; tasa?: number | null }, ahora: Date = new Date(),
  cuenta?: { calculados: number; ms: number }, deps: DepsPortal = {},
): Promise<PinMapa[]> {
  return (await universoYCapaCalculados(admin, q, ahora, cuenta, deps)).pines;
}

export async function universoYCapaCalculados(
  admin: SupabaseClient, q: { comunas: string[]; modalidad: ModalidadPortal; pie: number; plazo: number; tasa?: number | null }, ahora: Date = new Date(),
  cuenta?: { calculados: number; ms: number }, deps: DepsPortal = {},
): Promise<TodosDelMapa> {
  const t0 = Date.now();
  const clave = claveComboPortal(q.modalidad, q.pie, q.plazo, q.tasa ?? null);
  const combo = { piePct: q.pie, plazoAnios: q.plazo, tasa: q.tasa ?? null };
  // EL «CONVIENE DESDE UF X» (25-nov-2026, decisión 2): todo Ajustar que se ve lo trae, también en renta corta (decisión 10; medido el
  // 25-nov: ~0,3 ms por depto y ~0,4 ms por cada Ajustar). Sin `conCapa` (pruebas viejas), como antes.
  const conCapa = !!deps.conCapa;
  // Vigente para lo que se pide: con la capa, un Ajustar guardado sin su descuento (de antes del 04-nov-2026) se calcula de nuevo.
  // Un Ajustar guardado sin su descuento (de antes del 04-nov-2026 en renta larga, o de antes del 25-nov en renta corta) se calcula de nuevo.
  // LA REGLA (tanda 9, 16-dic-2026, decisión 4 de Fabrizio): con la regla, el precio de un Ajustar que está en la noche con la regla viene de
  // la regla (`clasesRegla`: su precio objetivo), así que lo calculado no lo busca y un Ajustar guardado sin él está vigente para ESA
  // persona. Para quien no tiene la regla nada cambia: un Ajustar sin su descuento se calcula de nuevo, como siempre.
  const precioDeLaRegla = (id: string) => q.modalidad === "ltr" && !!deps.clasesRegla?.has(id);
  const vigente = (r: { id: string; combo?: unknown; evaluado_at?: string | null }) =>
    comboVigente(r.combo, r.evaluado_at, ahora) && !(conCapa && !precioDeLaRegla(r.id) && (r.combo as ComboPortal).v === "AJUSTA SUPUESTOS" && (r.combo as ComboPortal).n === undefined);
  // La UF de los tramos del cap rate: la misma config que lee la evaluación (si no hay nada que calcular, se lee igual, una vez).
  let cfgTramos: number | null = deps.cfg?.uf ?? null;
  const turnos = deps.turnos;
  const tU = Date.now();
  const { data, error } = await admin.rpc("explorar_universo_liviano", { comunas: q.comunas.map(comunaDeAviso), dorms: TODOS_LOS_DORMS, uf_min: 0, uf_max: 1e9, desde: await desdeVentana(admin, ahora), clave });
  turnos?.notar(Date.now() - tU, error);
  if (error) throw new Error(`explorar_universo_liviano: ${error.message}`);
  const filas = (Array.isArray(data) ? data : []) as Array<FilaUniverso & { condicion?: string | null; alta?: number | null }>;
  const porCalcular = filas.filter((r) => !vigente(r));
  // EL TURNO: solo si hay algo que calcular (lo ya guardado se lee sin esperar ni pausarse).
  let turno: Turno | null = null;
  if (porCalcular.length && turnos) {
    const t = await turnos.pedir(deps.quien ?? "explorar");
    if (t === "ocupado" || t === "pausado") throw new RecalculoEnEspera(t);
    turno = t;
  }
  try {
    const notar = turnos ? (ms: number, e: unknown) => turnos.notar(ms, e) : undefined;
    const [cfg, pesadas] = porCalcular.length
      ? await Promise.all([deps.cfg ?? leerConfigGuia(admin), filasParaSonda(admin, porCalcular.map((r) => r.id), notar)])
      : [null, new Map<string, FilaRpc>()];
    cfgTramos = cfg?.uf ?? cfgTramos ?? (await (deps.cfg ? Promise.resolve(deps.cfg) : leerConfigGuia(admin)).catch(() => null))?.uf ?? null;
    // Renta corta: la zona de cada comuna (una lectura por comuna, en paralelo; queda en memoria 30 minutos).
    // UNA ZONA QUE FALLA NO SE DISIMULA (02-nov-2026): si la lectura falla, el pedido falla —sin guardar nada— y el navegador
    // ofrece reintentar esa comuna. Antes se tomaba como zona vacía y cada aviso quedaba guardado 24 horas sin veredicto.
    const zonas = new Map<string, Map<number, ZonaStr>>();
    if (q.modalidad === "str" && porCalcular.length) {
      const leer = deps.zonas ?? ((c: string) => zonasDeComuna(admin, c));
      const comunas = Array.from(new Set(porCalcular.map((r) => r.comuna)));
      const leidas = await Promise.all(comunas.map((c) => leer(c)));
      comunas.forEach((c, i) => zonas.set(c, leidas[i]));
    }
    const sondaLtr = deps.sondaLtr ?? sondaDeCandidato;
    const sondaStr = deps.sondaStr ?? sondaStrReal;
    const negociarLtr = deps.negociarLtr ?? negociarCandidato;
    const nuevos: Array<{ avisoId: string; combo: ComboPortal }> = [];
    const resultado = new Map<string, ComboPortal>();
    let hechos = 0;
    for (const r of filas) {
      if (vigente(r)) { resultado.set(r.id, r.combo as ComboPortal); continue; }
      if (++hechos % CEDER_CADA === 0) await ceder();
      const pesada = pesadas.get(r.id);
      let c: ComboPortal;
      if (!cfg || !pesada) c = { v: null, s: null, f: null, at: ahora.toISOString() };
      else if (q.modalidad === "str") {
        const s = sondaStr(pesada, combo, cfg, zonas.get(r.comuna)?.get(celdaDormitorios(Number(pesada.dormitorios))), ahora);
        c = { v: s?.v ?? null, s: s?.s ?? null, f: s?.f ?? null, i: s?.i ?? null, at: ahora.toISOString() };
        // El Ajustar de renta corta: la misma regla de la noche (el descuento mínimo a Comprar, bisección de 0,1 punto, hasta 10 %).
        if (conCapa && c.v === "AJUSTA SUPUESTOS") {
          const n = (deps.negociarStr ?? negociarStrReal)(pesada, combo, cfg, zonas.get(r.comuna)?.get(celdaDormitorios(Number(pesada.dormitorios))), ahora);
          c.n = n;
        }
      } else {
        const cand = candidatoDeFila(pesada);
        const s = sondaLtr(cand, combo, cfg, ahora);
        c = { v: s?.veredicto ?? null, s: s?.score ?? null, f: s?.flujo ?? null, at: ahora.toISOString() };
        // El − Ajustar: la regla de la noche (el descuento mínimo a Comprar, bisección de 0,1 punto, mismo tope) con esta combinación.
        if (conCapa && c.v === "AJUSTA SUPUESTOS" && !precioDeLaRegla(r.id)) {
          const n = negociarLtr(cand, q.pie, cfg, ahora, TOPE_NEGOCIAR_PCT, { plazo: q.plazo, tasa: q.tasa ?? null, alPublicado: c.v });
          c.n = n ? { d: n.d, p: n.p, s: n.s, f: n.f } : null;
        }
      }
      resultado.set(r.id, c);
      nuevos.push({ avisoId: r.id, combo: c });
    }
    // El guardado, dentro del turno: en tandas de 100 con tope y, con el fusible abierto, para (servidor.ts › guardarCombos).
    if (nuevos.length) await guardarCombos(admin, clave, nuevos, { notar, seguir: turnos ? () => !turnos.abierto() : undefined });
    if (cuenta) { cuenta.calculados += nuevos.length; cuenta.ms += Date.now() - t0; }
    const pines: PinMapa[] = [];
    const negociados: PinNegociado[] = [];
    const noConviene: PinMapa[] = [];
    for (const r of filas) {
      // Solo usados (25-nov-2026, decisión 1): Proyectos queda escondido hasta que haya nuevos evaluados.
      if (r.condicion === "nuevo") continue;
      const c = resultado.get(r.id);
      // Sin veredicto (sin arriendo, sin zona en renta corta): no tiene clase y no se dibuja.
      if (!c?.v) continue;
      const arriendo = q.modalidad === "str" ? c.i ?? null : r.arriendo_monto;
      const precio = Number(r.precio_uf);
      const tramos = tramosDe({ arriendo: arriendo != null && arriendo > 0 ? arriendo : null, flujo: c.f ?? null, precioUF: Math.round(precio) }, cfgTramos);
      const base = { id: r.id, comuna: r.comuna, lat: r.lat, lng: r.lng, m2: r.superficie_m2, dormitorios: r.dormitorios, banos: r.banos, precio: r.precio_uf, score: c.s ?? null, flujo: c.f ?? null, arriendo, condicion: r.condicion ?? null, alta: r.alta ?? null, tramos };
      const cr = q.modalidad === "ltr" ? deps.clasesRegla?.get(r.id) : undefined;
      if (cr) {
        // Con la regla: la clase de la noche con la regla; el Ajustar, con su precio objetivo y sin puntaje ni flujo negociado.
        if (cr.clase === "comprar") pines.push({ ...pinDeFila(base), veredicto: VEREDICTO_DE_CLASE.comprar });
        else if (cr.clase === "ajustar") negociados.push({ ...pinDeFila(base), veredicto: VEREDICTO_DE_CLASE.ajustar, neg: { d: cr.d, p: cr.p, s: null, f: null } });
        else noConviene.push(pinNoConviene(pinDeFila(base)));
        continue;
      }
      const clase = claseDeVeredicto(c.v, !!(conCapa && c.n));
      if (clase === "comprar") pines.push(pinDeFila(base));
      else if (clase === "ajustar" && c.n) negociados.push({ ...pinDeFila(base), veredicto: VEREDICTO_DE_CLASE.ajustar, neg: { d: c.n.d, p: c.n.p, s: c.n.s, f: c.n.f } });
      else noConviene.push(pinNoConviene(pinDeFila(base)));
    }
    return { pines: pines.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.avisoId.localeCompare(b.avisoId)), negociados, noConviene };
  } finally {
    if (turno && turnos) await turnos.soltar(turno);
  }
}

/** Lo que devuelve GET /api/explorar: el universo compacto y de qué es (la clave y las comunas; vacío = Gran Santiago). Con una
 *  combinación de la noche que tiene capa (pie 20 % o 30 %, 30 años, la tasa del motor), los − AJUSTAR que llegan a Comprar
 *  negociando, en el MISMO PEDIDO (03-nov-2026: se ven de entrada); sin cuenta, sin cifras. Si la capa no se pudo leer, falta
 *  `negociados` y el mapa sigue con los ✓ Comprar. */
/** `sello` (03-nov-2026): el de la noche que se leyó (portal-cache.ts › nocheExplorar); solo en la noche. */
/** `noConviene` (25-nov-2026, el mapa con todos los deptos): los No conviene, en el formato del universo, sin puntaje, flujo ni
 *  arriendo —solo sus tramos, y sin cuenta ni eso—. */
export interface RespuestaUniverso { clave: string; comunas: string[]; universo: UniversoCompacto; negociados?: NegociadosCompactos; noConviene?: UniversoCompacto; sello?: string | null; calculados: number; ms: number }
/** `negociados` (04-nov-2026): con una combinación calculada en renta larga, los − Ajustar de esas comunas, en el mismo pedido. */
export function respuestaUniverso(pines: PinMapa[], q: { modalidad: ModalidadPortal; pie: number; plazo: number; tasa?: number | null; comunas: string[] }, cuenta = { calculados: 0, ms: 0 }, negociados: PinNegociado[] | null = null, noConviene: PinMapa[] | null = null): RespuestaUniverso {
  return {
    clave: claveUniverso(q), comunas: q.comunas, universo: compactar(pines), ...(negociados ? { negociados: compactarNegociados(negociados) } : {}),
    ...(noConviene ? { noConviene: compactar(noConviene.map(pinNoConviene)) } : {}), calculados: cuenta.calculados, ms: cuenta.ms,
  };
}

// ── LA CUENTA ────────────────────────────────────────────────────────────────
/** Los avisos que la cuenta guardó con el corazón, el más reciente primero. */
export async function guardadosDe(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await admin.from("explorar_guardados").select("aviso_id").eq("user_id", userId).order("creado_at", { ascending: false }).limit(500);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "guardados", userId });
  return ((data ?? []) as Array<{ aviso_id: string }>).map((r) => r.aviso_id);
}

/** El corazón: guarda o quita un aviso. Idempotente. */
export async function alternarGuardado(admin: SupabaseClient, userId: string, avisoId: string, guardar: boolean): Promise<boolean> {
  const { error } = guardar
    ? await admin.from("explorar_guardados").upsert({ user_id: userId, aviso_id: avisoId }, { onConflict: "user_id,aviso_id", ignoreDuplicates: true })
    : await admin.from("explorar_guardados").delete().match({ user_id: userId, aviso_id: avisoId });
  reportarFalloQuery(error, { ruta: RUTA, operacion: guardar ? "guardar" : "quitar", userId });
  return !error;
}

/** Cuántos informes hizo desde Explorar en los últimos 30 días (renta larga y corta: `origenAviso.desde = explorar`). */
export async function analisisDesdeExplorar(admin: SupabaseClient, userId: string, ahora: Date = new Date()): Promise<number> {
  const desde = new Date(ahora.getTime() - VENTANA_PLAN_DIAS * 864e5).toISOString();
  const { count, error } = await admin.from("analisis").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("input_data->origenAviso->>desde", "explorar").gte("created_at", desde);
  reportarFalloQuery(error, { ruta: RUTA, operacion: "analisis-explorar", userId });
  return error ? 0 : count ?? 0;
}

export interface CuentaPortal {
  /** aviso → informe, de los que ya analizó (los pines azules). */
  analizados: Record<string, string>;
  /** PASADA DE CLAUDE (09-dic-2026, punto 7): aviso → informe de renta corta. El mapa en renta corta dice el estado de renta corta. */
  analizadosStr: Record<string, string>;
  /** El resumen de esos informes, por id (05-nov-2026, lib/informe-propio.ts): la tarjeta de un analizado dice SU informe. */
  resumenes: Record<string, ResumenInforme>;
  guardados: string[];
  saldo: EstadoSaldo;
  /** Tiene una suscripción vigente: la línea del plan no aparece. */
  suscrito: boolean;
  ticket: boolean;
  cuentaCreadaAt: string | null;
  finanzas: { uf: number | null; tasa: number | null };
  /** «Mi búsqueda»: el perfil como filtros; null si no tiene con qué buscar. */
  miBusqueda: FiltrosPortal | null;
  /** La búsqueda que «Avísame de nuevos» reemplazaría, en una línea; null si no tiene. */
  busquedaActual: string | null;
  /** Cuántos analizó desde Explorar en 30 días. */
  explorarEnMes: number;
  /** Por qué no tiene regalo (05-nov-2026, regalo-alta.ts › motivoSinRegalo), solo sin análisis: la banda de la vuelta lo dice. */
  sinRegalo?: MotivoSinRegalo | null;
}

export async function cuentaPortal(admin: SupabaseClient, user: { id: string; created_at?: string | null }, ahora: Date = new Date()): Promise<CuentaPortal> {
  const [analizados, guardados, datosSaldo, ticket, cfg, pp, explorarEnMes, analizadosStr] = await Promise.all([
    informesDeExplorar(admin, user.id),
    guardadosDe(admin, user.id),
    leerSaldo(admin, user.id),
    ticketDeCuentaDisponible(admin, user),
    leerConfigGuia(admin).catch(() => ({ uf: null, tasa: null })),
    leerPerfilBusqueda(admin, user.id),
    analisisDesdeExplorar(admin, user.id, ahora),
    informesStrDeExplorar(admin, user.id),
  ]);
  const perfil = pp.perfil.modalidad === "str" ? pp.perfilStr ?? pp.perfil : pp.perfilLtr ?? pp.perfil;
  const tiene = perfil.comunas.length > 0 || perfil.dormitorios.length > 0 || perfil.precioMaxUf != null;
  const resumenes = await resumenesDeInformes(admin, user.id, [...Object.values(analizados), ...Object.values(analizadosStr)]);
  const saldo = estadoSaldo(datosSaldo);
  const sinRegalo = saldo.tipo === "sin" ? motivoSinRegalo(null, (await admin.from("regalos_alta").select("motivo").eq("user_id", user.id).maybeSingle()).data?.motivo as string | null | undefined) : null;
  return {
    analizados, analizadosStr, resumenes, guardados, saldo, sinRegalo, suscrito: datosSaldo.suscripcion, ticket, cuentaCreadaAt: ticket ? (user.created_at ?? null) : null,
    finanzas: { uf: cfg.uf, tasa: cfg.tasa },
    miBusqueda: filtrosDeMiBusqueda(perfil),
    busquedaActual: tiene ? lineaBusqueda({ ...perfil, modalidad: perfil.modalidad }) : null,
    explorarEnMes,
  };
}

// ── «AVÍSAME DE NUEVOS» ──────────────────────────────────────────────────────
/** Los filtros activos como perfil de búsqueda: desde ahí el semanal y la selección diaria buscan con esto. Devuelve la
 *  búsqueda guardada en una línea, o por qué no se pudo. Escribe lo mismo que el PUT del perfil (validarCambiosPerfil). */
export async function guardarBusquedaComoPerfil(admin: SupabaseClient, userId: string, f: FiltrosPortal, ahora: Date = new Date()): Promise<{ ok: true; linea: string } | { ok: false; motivo: "comunas" | "invalido" | "base" }> {
  const p = perfilDeFiltros(f);
  if (!p.ok) return { ok: false, motivo: p.motivo };
  const v = validarCambiosPerfil(p.cambios as unknown as Record<string, unknown>);
  if (!v.ok) return { ok: false, motivo: "invalido" };
  const { error } = await admin.from("perfil_busqueda").upsert({ user_id: userId, ...v.cambios, actualizado_at: ahora.toISOString() }, { onConflict: "user_id" });
  reportarFalloQuery(error, { ruta: RUTA, operacion: "avisame", userId });
  if (error) return { ok: false, motivo: "base" };
  return { ok: true, linea: lineaBusqueda(p.cambios) };
}

// ── LA MEDICIÓN ──────────────────────────────────────────────────────────────
/** «explorar_vista» al entrar (la página): los filtros, el orden y si es la vista global. Los cambios los deja el navegador.
 *  `llegada_explorar` (02-nov-2026): de dónde llegó —la landing, un correo (`desde=correo`, puerta-correos.ts) o directo—, el
 *  mismo nombre que la vista sin cuenta. */
export function eventoPortalVista(p: { userId: string; filtros: FiltrosPortal; orden: OrdenPortal; n: number | null; robot?: MotivoRobot | null; llegada?: LlegadaExplorar }): EventoServidor {
  return {
    event: EVENTOS_PORTAL.vista,
    distinctId: p.userId,
    properties: { ...propsDeFiltros(p.filtros, p.orden), n: p.n, fuente: "pagina", llegada_explorar: p.llegada ?? "directo", robot: !!p.robot, ...(p.robot ? { robot_motivo: p.robot } : {}) },
  };
}

/** «explorar_guardar» (el corazón) y «explorar_avisame» (la búsqueda como perfil), del servidor. */
export function eventoPortal(nombre: typeof EVENTOS_PORTAL.guardar | typeof EVENTOS_PORTAL.avisame, userId: string, properties: Record<string, unknown>): EventoServidor {
  return { event: nombre, distinctId: userId, properties };
}

/** Cuánto vale lo calculado (para la cabecera de la API). */
export const VIDA_CALCULADO_S = Math.round(VIDA_COMBO_MS / 1000);
