// ─────────────────────────────────────────────────────────────────────────────
// LAS CIFRAS POR COMUNA (Franco conversa, parte B, 30-nov-2026; FASE 0 aprobada por Fabrizio). Lo que el chat pide en vivo y no
// es de un depto: plusvalía a 10 años (y a 5 solo donde existe), la brecha nuevo/usado (con la definición de la FASE 0: avisos
// activos de venta, 1 y 2 dormitorios, 25 a 90 m², mediana por comuna y mínimo 40 de cada tipo; sin cifra si no llega), el cap
// rate de los que convienen por comuna y por dormitorios con cuántos convienen, los conteos del día, la renta corta por comuna y
// cuántos deptos suma el siguiente tramo de pie. Solo lectura. Las funciones de cálculo son puras y las prueba el tier; las que
// leen la base devuelven datos crudos (la caché va en la ruta).
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { GFK_SERIE, PLUSVALIA_ESTIMADO } from "@/lib/plusvalia-estimado.gen";
import { STR_UNIVERSO_V2 } from "@/lib/engines/str-universo-santiago.gen";
import { capRate, CAP_RATE_MAX_MEDIANAS, universoDe, type PerfilTres } from "@/lib/asesoria/tres";
import type { Candidato } from "@/lib/asesoria/aporte";

// ── PLUSVALÍA ────────────────────────────────────────────────────────────────
export interface PlusvaliaComuna {
  /** Anual sobre la UF, en los últimos 10 años. */
  diezAniosPct: number;
  /** Anual sobre la UF en los últimos 5 años; null donde no hay serie (Franco no la menciona). */
  cincoAniosPct: number | null;
  rango: string;
}
const VENTANA_CORTA = 5;
export function plusvaliaComuna(comuna: string): PlusvaliaComuna | null {
  const e = PLUSVALIA_ESTIMADO[comuna];
  if (!e) return null;
  const s = GFK_SERIE[comuna];
  let cinco: number | null = null;
  if (s && s.valores.length > VENTANA_CORTA) {
    const fin = s.valores[s.valores.length - 1], ini = s.valores[s.valores.length - 1 - VENTANA_CORTA];
    if (ini > 0 && fin > 0) cinco = Math.round((Math.pow(fin / ini, 1 / VENTANA_CORTA) - 1) * 1000) / 10;
  }
  return { diezAniosPct: e.anualizada, cincoAniosPct: cinco, rango: e.rangoHist };
}

// ── BRECHA NUEVO / USADO ─────────────────────────────────────────────────────
export const BRECHA = { dormMin: 1, dormMax: 2, m2Min: 25, m2Max: 90, minPorTipo: 40 } as const;
export interface AvisoBrecha { comuna: string; condicion: string | null; precioUF: number; m2: number }
export interface BrechaComuna { usadoUfM2: number; nuevoUfM2: number; brechaPct: number; nUsado: number; nNuevo: number }
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/** Cuánto más barato se publica el usado que el nuevo, por comuna (positivo = el usado más barato). Solo con 40 de cada tipo. Puro. */
export function brechaPorComuna(avisos: readonly AvisoBrecha[]): Record<string, BrechaComuna> {
  const g = new Map<string, { u: number[]; n: number[] }>();
  for (const a of avisos) {
    if (!(a.precioUF > 0) || !(a.m2 >= BRECHA.m2Min && a.m2 <= BRECHA.m2Max)) continue;
    const x = g.get(a.comuna) ?? { u: [], n: [] };
    (a.condicion === "nuevo" ? x.n : x.u).push(a.precioUF / a.m2);
    g.set(a.comuna, x);
  }
  const out: Record<string, BrechaComuna> = {};
  for (const [comuna, { u, n }] of Array.from(g)) {
    if (u.length < BRECHA.minPorTipo || n.length < BRECHA.minPorTipo) continue;
    const mu = mediana(u), mn = mediana(n);
    out[comuna] = { usadoUfM2: Math.round(mu * 10) / 10, nuevoUfM2: Math.round(mn * 10) / 10, brechaPct: Math.round((1 - mu / mn) * 100), nUsado: u.length, nNuevo: n.length };
  }
  return out;
}

/** Los avisos activos de venta con que se mide la brecha, paginados (PostgREST corta en 1.000). */
export async function leerAvisosBrecha(admin: SupabaseClient, uf: number): Promise<AvisoBrecha[]> {
  const out: AvisoBrecha[] = [];
  const PAGINA = 1000;
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await admin.from("scraped_properties")
      .select("id, comuna, condicion, precio, moneda, superficie_m2")
      .eq("type", "venta").eq("is_active", true).gte("dormitorios", BRECHA.dormMin).lte("dormitorios", BRECHA.dormMax)
      .gte("superficie_m2", BRECHA.m2Min).lte("superficie_m2", BRECHA.m2Max)
      .order("id").range(desde, desde + PAGINA - 1);
    if (error) throw new Error(`brecha: ${error.message}`);
    for (const r of data ?? []) {
      const p = Number(r.precio);
      const precioUF = String(r.moneda ?? "UF").toUpperCase() === "UF" ? p : uf > 0 ? p / uf : 0;
      out.push({ comuna: String(r.comuna), condicion: (r.condicion as string | null) ?? null, precioUF, m2: Number(r.superficie_m2) });
    }
    if (!data || data.length < PAGINA) break;
  }
  return out;
}

// ── CAP RATE Y CUÁNTOS CONVIENEN ─────────────────────────────────────────────
export interface RindeComunas {
  /** Por comuna: mediana del cap rate bruto de los que convienen (sin los sobre 12 %) y cuántos convienen. */
  porComuna: Record<string, { capRatePct: number | null; convienen: number }>;
  /** Por dormitorios, entre todos los que convienen (0 = estudio). */
  porDormitorios: Record<number, { capRatePct: number; n: number }>;
  medianaPct: number | null;
  dondeMasRinde: { comuna: string; capRatePct: number } | null;
  total: number;
}
/** Mínimo de deptos para dar la mediana de una comuna o de un tipo (el de la asesoría: MIN_DEPTOS_COMUNA_RINDE). */
export const MIN_MEDIANA = 15;
const pct1 = (x: number) => Math.round(x * 1000) / 10;
export function rindeComunas(universo: readonly Candidato[], uf: number): RindeComunas {
  const caps = new Map<string, number[]>(), conv = new Map<string, number>(), dorm = new Map<number, number[]>();
  const todos: number[] = [];
  for (const c of universo) {
    conv.set(c.comuna, (conv.get(c.comuna) ?? 0) + 1);
    const k = capRate(c, uf);
    if (k == null || k > CAP_RATE_MAX_MEDIANAS) continue;
    todos.push(k);
    caps.set(c.comuna, [...(caps.get(c.comuna) ?? []), k]);
    const d = Math.min(c.dormitorios, 4);
    dorm.set(d, [...(dorm.get(d) ?? []), k]);
  }
  const porComuna: RindeComunas["porComuna"] = {};
  for (const [comuna, n] of Array.from(conv)) {
    const xs = caps.get(comuna) ?? [];
    porComuna[comuna] = { capRatePct: xs.length >= MIN_MEDIANA ? pct1(mediana(xs)) : null, convienen: n };
  }
  const porDormitorios: RindeComunas["porDormitorios"] = {};
  for (const [d, xs] of Array.from(dorm)) if (xs.length >= MIN_MEDIANA) porDormitorios[d] = { capRatePct: pct1(mediana(xs)), n: xs.length };
  const ranking = Object.entries(porComuna).filter(([, v]) => v.capRatePct != null).sort((a, b) => b[1].capRatePct! - a[1].capRatePct!);
  return { porComuna, porDormitorios, medianaPct: todos.length ? pct1(mediana(todos)) : null, dondeMasRinde: ranking[0] ? { comuna: ranking[0][0], capRatePct: ranking[0][1].capRatePct! } : null, total: universo.length };
}

/** Donde más ha subido el precio en 10 años (de la tabla de plusvalía). */
export function dondeMasSubio(): { comuna: string; diezAniosPct: number } | null {
  const xs = Object.entries(PLUSVALIA_ESTIMADO).sort((a, b) => b[1].anualizada - a[1].anualizada);
  return xs[0] ? { comuna: xs[0][0], diezAniosPct: xs[0][1].anualizada } : null;
}

// ── CONTEOS DEL DÍA ──────────────────────────────────────────────────────────
export async function conteosDelDia(admin: SupabaseClient): Promise<{ ventas: number; arriendos: number }> {
  const contar = async (type: "venta" | "arriendo") => {
    const { count, error } = await admin.from("scraped_properties").select("id", { count: "exact", head: true }).eq("type", type).eq("is_active", true);
    if (error || count == null) throw new Error(`conteo ${type}: ${error?.message ?? "sin conteo"}`);
    return count;
  };
  const [ventas, arriendos] = await Promise.all([contar("venta"), contar("arriendo")]);
  return { ventas, arriendos };
}
/** Como lo dice Franco: redondeado hacia abajo al millar («más de 8.000»). */
export const redondeoHaciaAbajo = (n: number): number => (n >= 1000 ? Math.floor(n / 1000) * 1000 : n);

// ── RENTA CORTA ──────────────────────────────────────────────────────────────
export function rentaCortaComuna(comuna: string): { ocupacionPct: number; tarifaNocheCLP: number; n: number; fecha: string } | null {
  const e = STR_UNIVERSO_V2[comuna];
  return e ? { ocupacionPct: Math.round(e.ocupacion.valor * 100), tarifaNocheCLP: Math.round(e.adr.valor), n: e.ocupacion.n, fecha: e.ocupacion.fecha } : null;
}

// ── EL SIGUIENTE TRAMO DE PIE ────────────────────────────────────────────────
/** Cuántos deptos le alcanzan hoy y con el tope del siguiente tramo (el que calcula topeConMasPie). Puro. */
export function siguienteTramo(universo: readonly Candidato[], perfil: PerfilTres, topeNuevoUF: number | null): { hoy: number; conMas: number | null } {
  const hoy = universoDe(universo, perfil).length;
  return { hoy, conMas: topeNuevoUF == null ? null : universoDe(universo, { ...perfil, topeUF: topeNuevoUF }).length };
}

/** El plazo de la máscara (30, 25, 20 o 15) para un plazo en años. */
export const plazoMascara = (plazo: number): 30 | 25 | 20 | 15 => (plazo >= 30 ? 30 : plazo >= 25 ? 25 : plazo >= 20 ? 20 : 15);

/** Cuántos usados que convienen le alcanzan, con la MISMA cuenta del contador del mapa (Comprar a su plazo y precio bajo el tope), hoy
 *  y con el tope del siguiente tramo de pie. Puro. */
export function alcanzanEnMapa(universo: readonly Candidato[], plazo: 30 | 25 | 20 | 15, topeUF: number, topeNuevoUF: number | null): { hoy: number; conMas: number | null } {
  const cuenta = (t: number) => universo.filter((c) => c.comprar[plazo] && c.precioUF <= t).length;
  return { hoy: cuenta(topeUF), conMas: topeNuevoUF == null ? null : cuenta(topeNuevoUF) };
}
