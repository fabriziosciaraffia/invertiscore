// ─────────────────────────────────────────────────────────────────────────────
// MI PERFIL DE INVERSIÓN, EN EL SERVIDOR (paso 4 del recorrido, láminas 16, 16a y 16b, 15-dic-2026; antes, asesoría e2 del 30-nov-2026).
// Lee la fila de inv_perfiles de la cuenta y arma la página /explorar/perfil. Decisiones de Fabrizio del 15-dic-2026:
//   1 · entra cualquier cuenta con una fila, aunque esté a medias (sin tipo de perfil ni aporte); sin fila, al mapa;
//   4 · el tope en vivo con `calcularTope` sobre lo que la conversación sabría de la fila (`perfilTopeSembrado`), la misma cifra que el
//       mapa y Franco; con una preaprobación aprobada y vigente manda `topeConAprobada`;
//   6 · los 3 que mejor calzan se calculan; «Lo que mejora» funciona con los montos libres de la conversación;
//   7 · sin la lupa, sin «Avísame» y sin la nota de plazo corto.
// Solo lee: ninguna lectura de la ficha (no gasta el cupo del mapa) y nada de scraped_properties salvo el lugar de los 3 (la misma
// lectura del mapa, lugaresDeAvisos). Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import { leerConfigGuia } from "@/lib/guia/guia-servidor";
import { accesoAsesoriaDe } from "./acceso-servidor";
import { leerRindeMaxTres } from "./servidor";
import { universoRapido } from "@/lib/franco-conversa/datos-servidor";
import { lugaresDeAvisos } from "@/lib/explorar/lugar-servidor";
import { cercaDelMetro } from "./lugar";
import { perfilParaAprobada, perfilTopeSembrado } from "@/lib/franco-conversa/base/perfil-guardado";
import {
  afinarDe, cuentasDelTope, dentroDelTope, mejoras, noConvieneHoy, tipoPerfilVisible, topeDeConversacion, tresQueCalzan, urlLosQueAlcanzan,
  type Afinar, type CuentasTope, type Mejora, type NoConviene,
} from "./mi-perfil-cuentas";
import { leerPreaprobacion } from "@/lib/invierte-v2/preaprobacion-servidor";
import { hoyChile } from "@/lib/invierte-v2/preaprobacion";
import { aprobadaVigente, preaprobadoSegunDocumentos, topeConAprobada } from "@/lib/invierte-v2/puente-perfil";
import type { TipoRenta } from "@/lib/tope/regla";
import type { TipoPerfil } from "./capacidad";
import type { PerfilTope } from "@/lib/franco-conversa/base/tope";

export interface DeptoCalza { id: string; comuna: string; lugar: string | null; dormitorios: number; banos: number | null; m2: number | null; precioUF: number; flujo: number | null }

export interface MiPerfil {
  /** sin_tope: la fila no tiene con qué calcularlo (sin renta ni preaprobación, o sin pie); sin_pie: pie 0; con_tope: lo demás. */
  estado: "sin_tope" | "sin_pie" | "sin_credito" | "con_tope";
  tope: CuentasTope | null;
  /** El tope sale de una preaprobación aprobada y vigente. */
  aprobada: boolean;
  dentro: number | null;
  urlAlcanzan: string | null;
  aporte: number | null;
  /** El tipo de renta guardado; null = no lo dijo (se calcula con contrato y la página lo dice «supuesto»). */
  tipoRenta: TipoRenta | null;
  /** Lo que recibe al mes (las dos rentas) y su pie, como los guarda la fila: «Cómo se calculó» los dice aunque no haya tope. */
  rentaCLP: number | null;
  pieUF: number | null;
  preaprobado: "tengo" | "tramite" | "no";
  tasaPct: number;
  /** El tipo de perfil, solo si ya respondió su objetivo o es Primer paso (`tipoPerfilVisible`); null = sin chip. */
  tipoPerfil: TipoPerfil | null;
  tres: DeptoCalza[];
  noConviene: NoConviene[];
  mejoras: Mejora[];
  /** Afinar mi perfil (paso 5): lo que dice cada tarjeta. */
  afinar: Afinar;
}

const TIPOS: readonly TipoRenta[] = ["contrato", "boletas", "ambas"];

/** ¿Tiene Mi perfil de inversión? Una fila en inv_perfiles, aunque esté a medias (decisión 1 del 15-dic-2026). */
export async function tienePerfilInversion(admin: SupabaseClient, userId: string): Promise<boolean> {
  const { data } = await admin.from("inv_perfiles").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

async function banosDeAvisos(admin: SupabaseClient, ids: string[]): Promise<Record<string, number | null>> {
  const { data } = await admin.from("scraped_properties").select("id, banos").in("id", ids).order("id").limit(10);
  const out: Record<string, number | null> = {};
  for (const r of (data ?? []) as Array<{ id: string; banos: unknown }>) { const b = Number(r.banos); out[r.id] = Number.isFinite(b) && b > 0 ? b : null; }
  return out;
}

/** LA CUENTA DEL TOPE DE HOY, una sola para Mi perfil y para el saludo del chat (decisión de Fabrizio al aprobar el paso 5,
 *  15-dic-2026: «La última vez vimos que puedes comprar hasta UF X» usa el tope calculado en el momento, el mismo de la página). */
function cuentaDelTope(fila: Record<string, unknown>, cfg: { tasa: number; uf: number }, pre: Awaited<ReturnType<typeof leerPreaprobacion>>) {
  const m = { tasaPct: cfg.tasa, uf: cfg.uf };
  // Lo mismo que la conversación sabría de esta fila (la misma cifra que el mapa y Franco).
  const pt = perfilTopeSembrado(fila);
  // inv_documentos manda sobre lo que dijo en el chat (etapa 1 bis, 02-dic-2026).
  const aprob = aprobadaVigente(pre.doc, hoyChile());
  // CON UNA PREAPROBACIÓN APROBADA Y VIGENTE (parte 4b de Franco en el depto, 07-dic-2026): la MISMA cuenta que la base de Invierte.
  // Con más pie (UF 100 en «Lo que mejora»), la MISMA cuenta que dio el tope de hoy.
  // Afinar (paso 5): el efecto de cada dato sale de esta MISMA cuenta, con el dato contra sin él.
  const topeDe = (p: PerfilTope): number | null => (aprob ? topeConAprobada(perfilParaAprobada(p), aprob, m) : topeDeConversacion(p, m));
  const topeCon = (pieUF: number): number | null => topeDe({ ...pt, pieUF });
  const topeUF = pt.pieUF == null || pt.pieUF === 0 ? null : topeCon(pt.pieUF);
  return { m, pt, aprob, topeDe, topeCon, topeUF };
}

/** El tope de hoy de una cuenta, con la misma cuenta que Mi perfil (null sin fila o sin tope). */
export async function topeDeHoy(admin: SupabaseClient, userId: string): Promise<number | null> {
  const { data: f } = await admin.from("inv_perfiles").select("*").eq("user_id", userId).maybeSingle();
  if (!f) return null;
  const [cfg, pre] = await Promise.all([leerConfigGuia(admin), leerPreaprobacion(admin, userId)]);
  const t = cuentaDelTope(f as Record<string, unknown>, cfg, pre).topeUF;
  return t != null && t > 0 ? t : null;
}

export async function miPerfilDe(p: { userId: string; dispositivoHash: string | null }): Promise<MiPerfil | null> {
  const acceso = await accesoAsesoriaDe({ dispositivoHash: p.dispositivoHash, userId: p.userId });
  if (!acceso.habilitada) return null;
  const admin = createServiceClient();
  const { data: f } = await admin.from("inv_perfiles").select("*").eq("user_id", p.userId).maybeSingle();
  if (!f) return null;
  const [cfg, universo, pre, rindeMaxTres] = await Promise.all([leerConfigGuia(admin), universoRapido(), leerPreaprobacion(admin, p.userId), leerRindeMaxTres(admin)]);
  const fila = f as Record<string, unknown>;
  const { m, pt, aprob, topeDe, topeCon, topeUF } = cuentaDelTope(fila, cfg, pre);
  const tipoRenta = TIPOS.includes(f.tipo_renta as TipoRenta) ? (f.tipo_renta as TipoRenta) : null;
  const aporte = f.aporte_mensual_clp == null ? null : Number(f.aporte_mensual_clp);
  const dicho = (["tengo", "tramite", "no"].includes(f.preaprobado as string) ? f.preaprobado : "no") as "tengo" | "tramite" | "no";
  const preaprobado = preaprobadoSegunDocumentos({ aprobada: !!aprob, enRevision: pre.estado === "en_revision" || pre.otra?.estado === "en_revision" }, dicho) as MiPerfil["preaprobado"];
  const base = { afinar: afinarDe(fila, pt, topeDe), aprobada: !!aprob, aporte, tipoRenta, rentaCLP: pt.rentaCLP != null ? pt.rentaCLP + (pt.renta2CLP ?? 0) : null, pieUF: pt.pieUF ?? null, preaprobado, tasaPct: cfg.tasa, tipoPerfil: tipoPerfilVisible(fila), tres: [], noConviene: [], mejoras: [] } satisfies Partial<MiPerfil>;
  if (pt.pieUF === 0) return { ...base, estado: "sin_pie", tope: null, dentro: null, urlAlcanzan: null };
  // sin_credito: el tope da cero por las deudas y sin ellas no (la cuenta de la tarjeta de deudas dice «cero»).
  if (topeUF != null && topeUF <= 0 && base.afinar.deudas.efecto?.k === "cero") return { ...base, estado: "sin_credito", tope: null, dentro: null, urlAlcanzan: null };
  if (topeUF == null || topeUF <= 0) return { ...base, estado: "sin_tope", tope: null, dentro: null, urlAlcanzan: null };

  const tope = cuentasDelTope(pt, topeUF, m);
  const comunas = (f.donde === "comuna" || f.donde === "convenga" || f.donde === "cerca") && Array.isArray(f.comunas) ? (f.comunas as string[]) : [];
  const tres = tresQueCalzan(universo, { plazo: tope.plazo, aporte, topeUF, comunas, enLugar: f.donde === "metro" ? cercaDelMetro : undefined, uf: cfg.uf, rindeMaxTres });
  // Los baños, para la tipología «2D2B» (15-dic-2026): el universo no los trae. Solo lectura de tres filas.
  const [lugares, banos] = tres.length ? await Promise.all([
    lugaresDeAvisos(admin, tres.map((c) => c.id)).catch(() => ({} as Record<string, string | null>)),
    banosDeAvisos(admin, tres.map((c) => c.id)),
  ]) : [{} as Record<string, string | null>, {} as Record<string, number | null>];
  return {
    ...base,
    estado: "con_tope", tope,
    dentro: dentroDelTope(universo, topeUF, tope.plazo, m),
    urlAlcanzan: urlLosQueAlcanzan(topeUF, tope.plazo, comunas),
    tres: tres.map((c) => ({ id: c.id, comuna: c.comuna, lugar: lugares[c.id] ?? null, dormitorios: c.dormitorios, banos: banos[c.id] ?? null, m2: c.m2, precioUF: c.precioUF, flujo: c.flujo[tope.plazo] })),
    noConviene: noConvieneHoy(universo, { topeUF, plazo: tope.plazo, aporte }, m),
    mejoras: mejoras({ universo, topeUF, plazo: tope.plazo, topeCon, pieUF: tope.pieUF, preaprobado }, m),
  };
}
