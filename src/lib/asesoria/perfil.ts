// ─────────────────────────────────────────────────────────────────────────────
// EL PERFIL DE LA ASESORÍA (27-nov-2026): lo que llega al crear la cuenta, validado, y la fila de `inv_perfiles` —el perfil declarado
// único (plan del 27-nov-2026, etapa 1)—. Se crea sin orden (preaprobado y comunas tienen defecto desde la migración
// 20261127_asesoria_e1). «No sé» en el objetivo va como «ambas» y el tipo queda «equilibrado». Puro. Tier ASESORIA.
// ─────────────────────────────────────────────────────────────────────────────
import { APORTES, esAporte, type Aporte } from "./aporte";
import {
  capacidad, montosLimpios, numerosValidos, objetivoDePerfil, tipoPerfil,
  type Capacidad, type Experiencia, type Numeros, type ObjetivoAsesoria, type TipoPerfil,
} from "./capacidad";
import type { Donde, Lupa, ModoDonde } from "./estado";
import { CAMINOS, VERSION_REGLA } from "@/lib/tope/regla";
import { cercaDelMetro } from "./lugar";
import type { PlazoMascara } from "./aporte";
import type { PerfilTres } from "./tres";
import { supuestosDelChat } from "@/lib/invierte-v2/puente-perfil";

export interface PedidoPerfilAsesoria {
  experiencia: Experiencia;
  objetivo: ObjetivoAsesoria;
  numeros: Numeros;
  aporte: Aporte;
  /** «Seguir» en la buena noticia: sin límite de aporte (se guarda nulo). */
  aporteLibre: boolean;
  donde: Donde;
  lupa: Lupa;
  /** «Avísame» de los nuevos (27-nov-2026). */
  interesNuevos: boolean;
  /** «Ajustar mis números» desde Mi perfil de inversión (asesoría e2): se conservan los elegidos que siguen calzando. */
  ajuste: boolean;
}

const EXPERIENCIAS: readonly Experiencia[] = ["primera", "uno", "varios"];
const OBJETIVOS: readonly ObjetivoAsesoria[] = ["arriendo", "plusvalia", "ambas", "no_se"];
const MODOS: readonly ModoDonde[] = ["comunas", "metro", "rinde", "todas"];
const LUPAS: readonly Lupa[] = ["si", "no", "prefiero"];

export function validarPedidoPerfil(b: Record<string, unknown> | null | undefined): { ok: true; pedido: PedidoPerfilAsesoria } | { ok: false; error: string } {
  if (!b) return { ok: false, error: "vacio" };
  if (!EXPERIENCIAS.includes(b.experiencia as Experiencia)) return { ok: false, error: "experiencia" };
  if (!OBJETIVOS.includes(b.objetivo as ObjetivoAsesoria)) return { ok: false, error: "objetivo" };
  if (!numerosValidos(b.numeros as Partial<Record<keyof Numeros, unknown>>)) return { ok: false, error: "numeros" };
  if (!esAporte(b.aporte)) return { ok: false, error: "aporte" };
  if (!LUPAS.includes(b.lupa as Lupa)) return { ok: false, error: "lupa" };
  const d = b.donde as Partial<Donde> | null;
  if (!d || !MODOS.includes(d.modo as ModoDonde)) return { ok: false, error: "donde" };
  const comunas = Array.isArray(d.comunas) ? d.comunas.filter((c): c is string => typeof c === "string" && c.length > 0 && c.length <= 40).slice(0, 20) : [];
  if ((d.modo === "comunas" || d.modo === "rinde") && comunas.length === 0) return { ok: false, error: "comunas" };
  const n = b.numeros as Numeros;
  return {
    ok: true,
    pedido: {
      experiencia: b.experiencia as Experiencia, objetivo: b.objetivo as ObjetivoAsesoria,
      numeros: {
        renta: n.renta, tipoRenta: n.tipoRenta, edad: n.edad, pie: n.pie, deudas: n.deudas, preaprobado: n.preaprobado,
        ...(n.cuota ? { cuota: n.cuota } : {}), ...(montosLimpios(n.montos, n) ? { montos: montosLimpios(n.montos, n) } : {}),
        // Franco en celular (01-dic-2026): el financiamiento (Parte A) y la renta de quien suma, con su tipo (numerosValidos ya los revisó).
        ...(n.financiamiento ? { financiamiento: n.financiamiento } : {}),
        ...(n.compra ? { compra: n.compra } : {}), ...(n.compra === "dos" && n.tipoRenta2 ? { tipoRenta2: n.tipoRenta2 } : {}),
      },
      // El último alto del slider («$300.000+») cuenta como sin tope (01-dic-2026, decisión de Fabrizio).
      aporte: b.aporte, aporteLibre: b.aporteLibre === true || b.aporte === APORTES[APORTES.length - 1], donde: { modo: d.modo as ModoDonde, comunas }, lupa: b.lupa as Lupa, interesNuevos: b.interesNuevos === true, ajuste: b.ajuste === true,
    },
  };
}

/** Al revés, para «Ajustar mis números» (asesoría e2): el modo del recorrido desde el `donde` guardado. */
// «convenga» sin comunas es «Me da igual» (v2, 02-dic-2026): vuelve como «todas». «metro» vuelve como «Cerca del metro»; el «cerca» de
// Invierte (cerca de este depto, 02-dic-2026) vuelve como su comuna, o «todas» sin ella: nunca como el metro.
export const modoDePerfil = (d: unknown, comunas: readonly unknown[] = []): ModoDonde =>
  d === "comuna" ? "comunas" : d === "convenga" ? (comunas.length ? "rinde" : "todas") : d === "cerca" ? (comunas.length ? "comunas" : "todas") : "metro";

/** Las respuestas guardadas, como vuelven al recorrido para ajustar (asesoría e2). null sin un perfil de la asesoría. */
export function estadoDePerfil(f: Record<string, unknown> | null, numeros: Numeros | null): Record<string, unknown> | null {
  if (!f || !f.tipo_perfil || !numeros || !EXPERIENCIAS.includes(f.experiencia as Experiencia)) return null;
  const comunas = Array.isArray(f.comunas) ? (f.comunas as string[]) : [];
  const modo = modoDePerfil(f.donde, comunas);
  return {
    experiencia: f.experiencia, objetivo: OBJETIVOS.includes(f.objetivo as ObjetivoAsesoria) ? f.objetivo : "ambas", numeros,
    aporte: f.aporte_mensual_clp == null ? 0 : Number(f.aporte_mensual_clp), aporteLibre: f.aporte_mensual_clp == null,
    donde: modo === "metro" || modo === "todas" || comunas.length ? { modo, comunas: modo === "metro" || modo === "todas" ? [] : comunas } : { modo: "metro", comunas: [] },
    lupa: f.lupa === true ? "si" : f.lupa === false ? "no" : "prefiero", interesNuevos: f.interes_nuevos === true,
  };
}

/** El `donde` de inv_perfiles. «Cerca del metro» va como «metro» (02-dic-2026, etapa 1 bis): el «cerca» de Invierte es «cerca de este depto». */
export const dondeDePerfil = (m: ModoDonde): "metro" | "comuna" | "convenga" => (m === "comunas" ? "comuna" : m === "rinde" || m === "todas" ? "convenga" : "metro");

export interface PerfilCalculado { cap: Capacidad; tipo: TipoPerfil }

export function calcularPerfil(p: PedidoPerfilAsesoria, cfg: { tasaPct: number; uf: number }): PerfilCalculado {
  return { cap: capacidad(p.numeros, cfg), tipo: tipoPerfil(p.experiencia, p.objetivo) };
}

/** La fila de inv_perfiles. `existe`: si ya había perfil (de Invierte), no se le cambia el origen.
 *  EL PUENTE (02-dic-2026, etapa 1 bis): suma, no reemplaza. `previoSupuestos`: lo que había en tope_supuestos (la aprobada, la adopción,
 *  el precio y las comunas de antes) se conserva. `aprobada`: con una preaprobación aprobada y vigente, el tope es el de su monto y la
 *  fuente «aprobada» (el chat no los pisa). */
export function filaPerfil(userId: string, p: PedidoPerfilAsesoria, c: PerfilCalculado, o: { esPrueba: boolean; existe: boolean; elegidos: string[]; previoSupuestos?: Record<string, unknown> | null; aprobada?: { topeUF: number } | null }): Record<string, unknown> {
  return {
    user_id: userId,
    ...(o.existe ? {} : { origen: "asesoria" }),
    objetivo: objetivoDePerfil(p.objetivo),
    experiencia: p.experiencia,
    tipo_perfil: c.tipo,
    comunas: p.donde.comunas,
    donde: dondeDePerfil(p.donde.modo),
    preaprobado: p.numeros.preaprobado,
    pie_tiene: c.cap.pieUF > 0 ? "si" : "no",
    pie_uf: c.cap.pieUF,
    renta_liquida_clp: c.cap.rentaCLP,
    otras_cuotas_clp: c.cap.deudasCLP,
    no_dice_renta: false,
    tipo_renta: p.numeros.tipoRenta,
    rango_edad: c.cap.rangoEdad,
    plazo_anios: c.cap.plazo,
    aporte_mensual_clp: p.aporteLibre ? null : p.aporte,
    lupa: p.lupa === "prefiero" ? null : p.lupa === "si",
    tope_uf: o.aprobada ? o.aprobada.topeUF : c.cap.topeUF,
    // Los dos topes por separado y el camino del pie (27-nov-2026, migración 20261127_asesoria_dos_topes).
    camino: c.cap.camino,
    tope_renta_uf: c.cap.topeRentaUF,
    tope_pie_uf: c.cap.topePieUF,
    // «Avísame» de los nuevos: se guarda solo si lo tocó (un perfil rehecho sin tocarlo no borra un sí anterior).
    ...(p.interesNuevos ? { interes_nuevos: true, interes_nuevos_at: new Date().toISOString() } : {}),
    // «renta» como en Invierte: hubo renta (lo que limita queda en los supuestos). «solo_pie» es sin renta, y acá siempre la hay.
    tope_fuente: o.aprobada ? "aprobada" : "renta",
    tope_supuestos: supuestosDelChat(o.previoSupuestos ?? null, {
      fuente: "asesoria", version: VERSION_REGLA, gastosPct: CAMINOS[c.cap.camino].gastosPct, plazoAnios: c.cap.plazo, tasaPct: c.cap.tasaPct, rentaComputablePct: c.cap.rentaComputablePct,
      // El pie del tramo según el financiamiento (Parte A): 20 % con 80, 15 % con 85, 10 % con 90.
      cargaMaxPct: c.cap.cargaMaxPct, piePct: 100 - c.cap.financiamiento, financiamiento: c.cap.financiamiento, dividendoMaxPct: 25, limita: c.cap.limita, pieNoSabe: false,
      // Lo que podría poner al mes para el pie (01-dic-2026): se guarda para el cruce con los proyectos nuevos; no calcula ningún tope.
      cuotaPieCLP: c.cap.cuotaPieCLP,
      // Los chips tal cual (asesoría e2, 30-nov-2026): «Ajustar mis números» los vuelve a mostrar (el rango de edad «< 30» y «30–39» se
      // guarda igual en rango_edad).
      chips: p.numeros,
    }),
    elegidos: o.elegidos,
    es_prueba: o.esPrueba,
    updated_at: new Date().toISOString(),
  };
}

/** EL PERFIL CON QUE SE ELIGEN LOS 3 (v2, 02-dic-2026): una sola función para el perfil guardado y para los 3 sin cuenta
 *  (POST /api/asesoria/tres): la misma selección, con las respuestas del chat. «Me da igual» y «Cerca del metro» van sin comunas. */
export function perfilTresDe(p: PedidoPerfilAsesoria, cap: Capacidad, uf: number): PerfilTres {
  return {
    plazo: cap.plazo as PlazoMascara, aporte: p.aporteLibre ? Number.MAX_SAFE_INTEGER : p.aporte, topeUF: cap.topeUF,
    comunas: p.donde.modo === "comunas" || p.donde.modo === "rinde" ? p.donde.comunas : [],
    enLugar: p.donde.modo === "metro" ? cercaDelMetro : undefined, uf,
  };
}
