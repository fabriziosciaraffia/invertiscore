// ─────────────────────────────────────────────────────────────────────────────
// LA REGLA DE COMPRAR EN VIVO, CON LOS INSUMOS DE LA NOCHE (tanda 4, 14-dic-2026; diseño §C y §E). Una sola puerta para lo que se
// calcula al momento sobre un aviso: la tabla de Franco («Si el depto sube de valor») ahora, y el informe en la tanda 7. Lee lo que
// guardó el cron activo-avisos —la tasa y la UF con que calculó (`activo_tasa`, `activo_uf`), su hora (`activo_at`), el valor del medio
// (`valor_medio_uf`), la celda (`activo_caps_celda`) y el freno de la comuna (`sii_freno_comuna`)— y corre el motor con ellos, nunca con
// la config de hoy: así lo en vivo reproduce la noche (con pie 20 % a 30 años, la TIR de tu plata es exactamente `tir_pie20_g*`).
// Solo lee. No toca scraped_properties más que para leer la ficha del aviso, como el cron.
// ─────────────────────────────────────────────────────────────────────────────
import { insumosConTasa } from "@/lib/regla-comprar/tasa";
import type { SupabaseClient } from "@supabase/supabase-js";
import { avisoYCandidato, COLS_FILA_ACTIVO, radioDeFila, type FilaCompleta } from "./fila-activo";
import { arriendoDeFila, plataYFlujo, tirDelDepto, type Insumos, type TirPlata } from "./regla-activo";
import { COLUMNA_FLUJO_PLAZO } from "@/lib/explorar/flujo-plazo-servidor";
import { getSugerencias } from "@/lib/services/market-suggestions";

/** LA COLUMNA DE LA NOCHE CON ESE PIE Y ESE PLAZO, la misma que lee el mapa para «Pones al mes»: pie 20 % a 30/25/20/15 años
 *  (flujo-plazo-servidor.ts) y pie 10/15/30 % a 30 años. null si la noche no lo guarda (entonces, el de la corrida en vivo). */
export function columnaFlujo(piePct: number, plazo: number): string | null {
  if (piePct === 20) return COLUMNA_FLUJO_PLAZO[plazo] ?? null;
  return plazo === 30 && [10, 15, 30].includes(piePct) ? `flujo_${piePct}` : null;
}
const COLS_FLUJO = "flujo_10, flujo_15, flujo_20, flujo_30, flujo_20_25, flujo_20_20, flujo_20_15";

/** El pie (%) y el plazo con que se calcula «De tu plata»: los de la vista que la muestra (en la conversación, los de la tarjeta de
 *  comparación; corrección A2 de la tanda 4, 14-dic-2026). */
/** `tasa` (tanda 9 de la regla de Comprar, 16-dic-2026): la tasa elegida en el mapa. Sin ella, la del cálculo del activo, como antes. */
export interface FinVivo { piePct: number; plazo: number; tasa?: number | null }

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
  /** Lo que decidió la noche además del nivel (tanda 7, el informe): la rebaja, si pasa del 15 %, el nivel sin margen y el testigo. */
  rebajaPct: number | null;
  rebajaSobre15: boolean | null;
  nivelSinMargen: string | null;
  testigo: string | null;
  /** La hora del cálculo de la noche (activo_at) y su versión (activo_version). */
  at: string;
  version: string | null;
}

/** Las tres cifras de la tabla y lo que pones al mes. `flujo`: el del mapa con ese pie y ese plazo si la noche lo guarda (la misma cifra
 *  que la persona ve en la tarjeta y en Comparar); si no, el de la corrida en vivo. `flujoVivo`: el de la corrida, siempre. */
export interface GananciasVivo { depto: TirPlata; plata: TirPlata; flujo: number | null; flujoVivo: number | null; fin: FinVivo }

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const num = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const COLS_GUARDADO = "valor_medio_uf, valor_medio_testigo, nivel_activo, nivel_sin_margen, rebaja_comprar_pct, activo_version, rebaja_sobre_15, g_empate, g_pesimista, activo_tasa, activo_uf, activo_at, tir_sin_deuda_g1, tir_sin_deuda_g3, tir_sin_deuda_g5, tir_pie20_g1, tir_pie20_g3, tir_pie20_g5";

/** EL AVISO CON SUS INSUMOS GUARDADOS. null si la noche no lo calculó (sin `activo_at`, sin tasa o sin arriendo). `conRadio` (el informe,
 *  tanda 7): suma el valor del radio como lo arma el cron (fila-activo.ts › radioDeFila), que hace falta para recalcular el nivel; la
 *  tabla de Franco no lo necesita (usa el valor del medio guardado). */
export async function avisoVivo(admin: SupabaseClient, avisoId: string, opts: { conRadio?: boolean } = {}): Promise<AvisoVivo | null> {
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
  const radioUF = opts.conRadio ? await radioDeFila(f, aviso, uf).catch(() => null) : null;
  const x: Insumos = {
    candidato, aviso, arriendoMensual: arriendo, capCelda: num(cap.data?.cap), radioUF, cfg: { uf, tasa },
    frenoPct: num(filaFreno?.freno_pct) ?? 0, asOf: at,
  };
  const t = (p: string): TirPlata => ({ g1: num(f[`${p}_g1`]), g3: num(f[`${p}_g3`]), g5: num(f[`${p}_g5`]) });
  return {
    x, baseUF: num(f.valor_medio_uf), nivel: typeof f.nivel_activo === "string" ? f.nivel_activo : null,
    gEmpate: num(f.g_empate), gPesimista: num(f.g_pesimista), frenoConDato: !!filaFreno,
    guardado: { depto: t("tir_sin_deuda"), pie20: t("tir_pie20") },
    flujosNoche: Object.fromEntries(COLS_FLUJO.split(", ").map((c) => [c, num(f[c]) == null ? null : Math.round(num(f[c])!)])),
    rebajaPct: num(f.rebaja_comprar_pct), rebajaSobre15: typeof f.rebaja_sobre_15 === "boolean" ? f.rebaja_sobre_15 : null,
    nivelSinMargen: typeof f.nivel_sin_margen === "string" ? f.nivel_sin_margen : null,
    testigo: typeof f.valor_medio_testigo === "string" ? f.valor_medio_testigo : null, at: at.toISOString(),
    version: typeof f.activo_version === "string" ? f.activo_version : null,
  };
}

/** LA TABLA «SI EL DEPTO SUBE DE VALOR»: «Del depto» (sin crédito) y «De tu plata» (con el pie y el plazo de `fin`), y lo que pones al
 *  mes de esa misma corrida. La misma función que usará el informe (tanda 7). Puro sobre el aviso ya leído. */
export function gananciasVivo(a: AvisoVivo, fin: FinVivo): GananciasVivo {
  // Con la tasa elegida (tanda 9), el crédito se corre con ella y lo del mes es el de esa corrida (la noche no la conoce).
  const conTasa = fin.tasa != null;
  const { tir, flujo } = plataYFlujo(insumosConTasa(a.x, fin.tasa), a.baseUF, fin.piePct, fin.plazo);
  // «Del depto» es la de la noche cuando está: la decidió con el valor del medio sin redondear (calcularActivo), y recalcularla con el
  // valor guardado (redondeado a la UF) la corre hasta 0,01 punto (medido el 14-dic: 13 de 60). Sin la de la noche, en vivo.
  const depto = a.guardado.depto.g1 != null ? a.guardado.depto : tirDelDepto(a.x, a.baseUF);
  // «PONES AL MES» COHERENTE CON EL MAPA (decisión 1 de Fabrizio, 14-dic-2026): con el pie y el plazo que la noche guarda, la cifra es la
  // del mapa. La corrida en vivo usa la tasa y la UF del cálculo del activo (las de la TIR), y la evaluación de la noche, las suyas: medido
  // el 14-dic sobre 60 avisos, difieren en una mediana de $4.062 al mes (la tasa subió de ~4,10 a 4,14 % entre una y otra).
  const col = conTasa ? null : columnaFlujo(fin.piePct, fin.plazo);
  const noche = col ? a.flujosNoche[col] ?? null : null;
  return { depto, plata: tir, flujo: noche ?? flujo, flujoVivo: flujo, fin };
}


/** LOS INSUMOS DE UN INFORME YA ARMADO (tanda 7, 15-dic-2026): el Golden con la regla y la medición de los informes del asistente, que no
 *  tienen fila de la noche. La celda y el freno, de las mismas tablas que el cron; el radio, como el cron arma el de obra nueva (venta usada
 *  a 800 m de la coordenada del informe); la corrida, del cuerpo del informe (`cuerpo`). Solo lee. No la usa ninguna ruta: el informe del
 *  asistente sigue con el motor (decisión de Fabrizio en la tanda 7). */
export async function insumosDeCuerpo(admin: SupabaseClient, input: { comuna: string; dormitorios: number; superficie: number; precio: number; arriendo: number; esNuevo?: boolean; lat?: number | null; lng?: number | null },
  opts: { cuerpo: NonNullable<Insumos["cuerpo"]>; cfg: { uf: number; tasa: number }; asOf: Date }): Promise<Insumos | null> {
  if (!(input.superficie > 0) || !(input.arriendo > 0) || !(input.precio > 0)) return null;
  const [cap, freno] = await Promise.all([
    admin.from("activo_caps_celda").select("cap").eq("comuna", input.comuna).eq("dormitorios", input.dormitorios).maybeSingle(),
    admin.from("sii_freno_comuna").select("comuna, freno_pct"),
  ]);
  const filaFreno = (freno.data ?? []).find((r: { comuna: string }) => normalizar(r.comuna) === normalizar(input.comuna));
  const lat = Number(input.lat), lng = Number(input.lng);
  const s = Number.isFinite(lat) && lat !== 0 && Number.isFinite(lng)
    ? await getSugerencias(input.comuna, input.superficie, input.dormitorios, input.precio, lat, lng, 800, "venta", "usado").catch(() => null) : null;
  const radioUF = s && s.source === "radio" && typeof s.precioM2 === "number" ? (s.precioM2 / opts.cfg.uf) * input.superficie : null;
  return {
    candidato: {} as Insumos["candidato"],
    aviso: { precioUF: input.precio, condicion: input.esNuevo ? "nuevo" : "usado", m2: input.superficie, comuna: input.comuna, dormitorios: input.dormitorios } as unknown as Insumos["aviso"],
    arriendoMensual: input.arriendo, capCelda: num(cap.data?.cap), radioUF, cfg: opts.cfg, frenoPct: num(filaFreno?.freno_pct) ?? 0, asOf: opts.asOf, cuerpo: opts.cuerpo,
  };
}
