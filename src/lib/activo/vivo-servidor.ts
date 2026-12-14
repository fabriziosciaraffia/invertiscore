// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DE COMPRAR EN VIVO, CON LOS INSUMOS DE LA NOCHE (tanda 4, 14-dic-2026; diseño §C y §E). Una sola puerta para lo que se
// calcula al momento sobre un aviso: la tabla de Franco («Si el depto sube de valor») ahora, y el informe en la tanda 7. Lee lo que
// guardó el cron activo-avisos —la tasa y la UF con que calculó (`activo_tasa`, `activo_uf`), su hora (`activo_at`), el valor del medio
// (`valor_medio_uf`), la celda (`activo_caps_celda`) y el freno de la comuna (`sii_freno_comuna`)— y corre el motor con ellos, nunca con
// la config de hoy: así lo en vivo reproduce la noche (con pie 20 % a 30 años, la TIR de tu plata es exactamente `tir_pie20_g*`).
// Solo lee. No toca scraped_properties más que para leer la ficha del aviso, como el cron.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisoYCandidato, COLS_FILA_ACTIVO, type FilaCompleta } from "./fila-activo";
import { arriendoDeFila, PIE_PLATA, PLAZO_PLATA, plataYFlujo, tirDelDepto, type Insumos, type TirPlata } from "./regla-activo";
import { FINANCIAMIENTOS, piePctDe, type Financiamiento } from "@/lib/tope/regla";
import { COLUMNA_FLUJO_PLAZO } from "@/lib/explorar/flujo-plazo-servidor";

/** LA COLUMNA DE LA NOCHE CON ESE PIE Y ESE PLAZO, la misma que lee el mapa para «Pones al mes»: pie 20 % a 30/25/20/15 años
 *  (flujo-plazo-servidor.ts) y pie 10/15/30 % a 30 años. null si la noche no lo guarda (entonces, el de la corrida en vivo). */
export function columnaFlujo(piePct: number, plazo: number): string | null {
  if (piePct === 20) return COLUMNA_FLUJO_PLAZO[plazo] ?? null;
  return plazo === 30 && [10, 15, 30].includes(piePct) ? `flujo_${piePct}` : null;
}
const COLS_FLUJO = "flujo_10, flujo_15, flujo_20, flujo_30, flujo_20_25, flujo_20_20, flujo_20_15";

/** El pie (%) y el plazo con que se calcula «De tu plata». `delPerfil`: false = el de por defecto (pie 20 % a 30 años). */
export interface FinVivo { piePct: number; plazo: number; delPerfil: boolean }
export const FIN_SIN_PERFIL: FinVivo = { piePct: PIE_PLATA, plazo: PLAZO_PLATA, delPerfil: false };

/** Lo que el aviso guardó de la noche y lo que hace falta para correr el motor con ello. */
export interface AvisoVivo {
  x: Insumos;
  /** El valor del medio con que la noche decidió el nivel (la base de toda TIR). */
  baseUF: number | null;
  nivel: string | null;
  gEmpate: number | null;
  gPesimista: number | null;
  /** La comuna tiene freno del SII (`sii_freno_comuna`); sin fila, el esperable es el 1 % base, sin dato de la comuna. */
  frenoConDato: boolean;
  /** Lo que la noche guardó, para cotejar: con pie 20 % a 30 años, lo en vivo tiene que dar esto. */
  guardado: { depto: TirPlata; pie20: TirPlata };
  /** Lo que pones al mes según la noche, por columna (`flujo_20`, `flujo_20_25`…): lo que muestra el mapa. */
  flujosNoche: Record<string, number | null>;
}

/** Las tres cifras de la tabla y lo que pones al mes. `flujo`: el del mapa con ese pie y ese plazo si la noche lo guarda (la misma cifra
 *  que la persona ve en la tarjeta y en Comparar); si no, el de la corrida en vivo. `flujoVivo`: el de la corrida, siempre. */
export interface GananciasVivo { depto: TirPlata; plata: TirPlata; flujo: number | null; flujoVivo: number | null; fin: FinVivo }

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const num = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const COLS_GUARDADO = "valor_medio_uf, nivel_activo, g_empate, g_pesimista, activo_tasa, activo_uf, activo_at, tir_sin_deuda_g1, tir_sin_deuda_g3, tir_sin_deuda_g5, tir_pie20_g1, tir_pie20_g3, tir_pie20_g5";

/** EL AVISO CON SUS INSUMOS GUARDADOS. null si la noche no lo calculó (sin `activo_at`, sin tasa o sin arriendo). */
export async function avisoVivo(admin: SupabaseClient, avisoId: string): Promise<AvisoVivo | null> {
  const { data, error } = await admin.from("avisos_evaluados").select(`${COLS_FILA_ACTIVO}, ${COLS_GUARDADO}, ${COLS_FLUJO}`).eq("aviso_id", avisoId).maybeSingle();
  if (error) throw new Error(`avisoVivo: ${error.message}`);
  if (!data) return null;
  const f = data as unknown as FilaCompleta & Record<string, unknown>;
  const tasa = num(f.activo_tasa), uf = num(f.activo_uf), at = typeof f.activo_at === "string" ? new Date(f.activo_at) : null;
  const arriendo = arriendoDeFila(f.arriendo);
  if (!tasa || !uf || !at || Number.isNaN(at.getTime()) || !arriendo) return null;
  const { aviso, candidato } = avisoYCandidato(f);
  if (!(aviso.m2 > 0)) return null;
  const [cap, freno] = await Promise.all([
    admin.from("activo_caps_celda").select("cap").eq("comuna", f.comuna).eq("dormitorios", aviso.dormitorios).maybeSingle(),
    admin.from("sii_freno_comuna").select("comuna, freno_pct"),
  ]);
  const filaFreno = (freno.data ?? []).find((r: { comuna: string }) => normalizar(r.comuna) === normalizar(f.comuna));
  const x: Insumos = {
    candidato, aviso, arriendoMensual: arriendo, capCelda: num(cap.data?.cap), radioUF: null, cfg: { uf, tasa },
    frenoPct: num(filaFreno?.freno_pct) ?? 0, asOf: at,
  };
  const t = (p: string): TirPlata => ({ g1: num(f[`${p}_g1`]), g3: num(f[`${p}_g3`]), g5: num(f[`${p}_g5`]) });
  return {
    x, baseUF: num(f.valor_medio_uf), nivel: typeof f.nivel_activo === "string" ? f.nivel_activo : null,
    gEmpate: num(f.g_empate), gPesimista: num(f.g_pesimista), frenoConDato: !!filaFreno,
    guardado: { depto: t("tir_sin_deuda"), pie20: t("tir_pie20") },
    flujosNoche: Object.fromEntries(COLS_FLUJO.split(", ").map((c) => [c, num(f[c]) == null ? null : Math.round(num(f[c])!)])),
  };
}

/** LA TABLA «SI EL DEPTO SUBE DE VALOR»: «Del depto» (sin crédito) y «De tu plata» (con el pie y el plazo de `fin`), y lo que pones al
 *  mes de esa misma corrida. La misma función que usará el informe (tanda 7). Puro sobre el aviso ya leído. */
export function gananciasVivo(a: AvisoVivo, fin: FinVivo): GananciasVivo {
  const { tir, flujo } = plataYFlujo(a.x, a.baseUF, fin.piePct, fin.plazo);
  // «Del depto» es la de la noche cuando está: la decidió con el valor del medio sin redondear (calcularActivo), y recalcularla con el
  // valor guardado (redondeado a la UF) la corre hasta 0,01 punto (medido el 14-dic: 13 de 60). Sin la de la noche, en vivo.
  const depto = a.guardado.depto.g1 != null ? a.guardado.depto : tirDelDepto(a.x, a.baseUF);
  // «PONES AL MES» COHERENTE CON EL MAPA (decisión 1 de Fabrizio, 14-dic-2026): con el pie y el plazo que la noche guarda, la cifra es la
  // del mapa. La corrida en vivo usa la tasa y la UF del cálculo del activo (las de la TIR), y la evaluación de la noche, las suyas: medido
  // el 14-dic sobre 60 avisos, difieren en una mediana de $4.062 al mes (la tasa subió de ~4,10 a 4,14 % entre una y otra).
  const col = columnaFlujo(fin.piePct, fin.plazo);
  const noche = col ? a.flujosNoche[col] ?? null : null;
  return { depto, plata: tir, flujo: noche ?? flujo, flujoVivo: flujo, fin };
}

/** El pie y el plazo del perfil de la persona: el pie de su financiamiento (80/85/90 % → pie 20/15/10 %) y su plazo. Sin perfil, sin
 *  sesión o con un dato que no se entiende: pie 20 % a 30 años, marcado como no del perfil. */
export async function finDelPerfil(admin: SupabaseClient, userId: string | null): Promise<FinVivo> {
  if (!userId) return FIN_SIN_PERFIL;
  const { data, error } = await admin.from("inv_perfiles").select("plazo_anios, tope_supuestos").eq("user_id", userId).maybeSingle();
  if (error || !data) return FIN_SIN_PERFIL;
  return finDeFila(data as { plazo_anios?: unknown; tope_supuestos?: unknown });
}

/** Puro: el pie y el plazo de una fila de inv_perfiles. Hace falta al menos uno de los dos para decir «tu perfil». */
export function finDeFila(f: { plazo_anios?: unknown; tope_supuestos?: unknown }): FinVivo {
  const sup = (f.tope_supuestos ?? {}) as { financiamiento?: unknown };
  const fin = Number(sup.financiamiento);
  const pie = (FINANCIAMIENTOS as readonly number[]).includes(fin) ? piePctDe(fin as Financiamiento) : null;
  // El plazo, el mismo que usa el mapa para «Pones al mes» (flujo-plazo-servidor.ts › plazoDelPerfil): `plazo_anios`, de los que guarda la noche.
  const p = num(f.plazo_anios);
  const plazo = p != null && COLUMNA_FLUJO_PLAZO[p] ? p : null;
  if (pie == null && plazo == null) return FIN_SIN_PERFIL;
  return { piePct: pie ?? PIE_PLATA, plazo: plazo ?? PLAZO_PLATA, delPerfil: true };
}
