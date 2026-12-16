// ─────────────────────────────────────────────────────────────────────────────
// LAS CIFRAS DE LA COMPARACIÓN, EN EL SERVIDOR (el recorrido de la página, tercera prueba, 09-dic-2026; punto B). La pantalla manda SOLO
// los ids de lo que compara y las condiciones del mapa (el pie, el plazo, si la capa «Si negocias» está prendida y si es renta corta); las
// cifras salen de la noche (`avisos_evaluados`), el lugar de la misma función que usa la tarjeta (lugar-servidor.ts) y el plazo del perfil
// de inv_perfiles, nunca del navegador. Solo lee.
// LA MISMA CUENTA QUE LA VISTA (cuarta prueba, 09-dic-2026, puntos 4 y 5): con pie 20 % o 30 % a 30 años y la tasa del motor, las
// columnas de la noche que lee el mapa (pie 30: las de pie 30; si no, las de 20; 20261125_explorar_mapa_todos); con otro pie, otro plazo,
// otra tasa o en renta corta, la combinación que el mapa calculó y guardó en `avisos_evaluados.combos` (portal-servidor.ts ›
// claveComboPortal; en renta corta trae el ingreso estimado por zona). Con el plazo del perfil, el flujo de la vista (flujo-plazo).
// Nunca una raya por la combinación: si falta lo guardado, la columna sale con lo que hay y la conversación lo dice.
// ─────────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from "@supabase/supabase-js";
import { capRatePct } from "@/lib/explorar/explorar";
import { nombresComparar, type DeptoCmpMapa } from "@/lib/explorar/comparar-mapa";
import { lugaresDeAvisos } from "@/lib/explorar/lugar-servidor";
import { codigosDeAvisos } from "@/lib/explorar/codigo-servidor";
import { COLUMNA_FLUJO_PLAZO, plazoDelPerfil } from "@/lib/explorar/flujo-plazo-servidor";
import { PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import { claveComboPortal } from "@/lib/explorar/portal-servidor";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { precioObjetivoUF, veredictoDeNivel } from "@/lib/regla-comprar/tarjeta";
import { avisoVivo, gananciasVivo } from "@/lib/activo/vivo-servidor";
import { flujosConTasa, PIE_PLAZO_PERFIL } from "@/lib/regla-comprar/tasa-servidor";
import { finConTasa } from "@/lib/regla-comprar/tasa";

/** Un nivel de la regla leído de la base: solo los tres valores; cualquier otra cosa, null. */
const nivelDeTexto = (v: unknown): "Comprar" | "Ajustar" | "No conviene" | null => (v === "Comprar" || v === "Ajustar" || v === "No conviene" ? v : null);

/** Lo que manda la pantalla de la comparación a la vista. */
/** `negociar`: el descuento máximo de la capa «Si negocias» (5 o 10 %; la de entrada es 10). */
/** `tasa`: la tasa elegida en Filtros (null: la del motor). */
export interface PantallaCmp { ids: string[]; pie: number; plazo: number; negociar: number; str: boolean; tasa?: number | null }

const ID = /^[0-9a-f-]{36}$/i;
/** El contexto de la pantalla, validado: dos o tres ids distintos (`min`: los pines sueltos piden uno, pinesDelServidor) y las condiciones con valores creíbles. null si no hay comparación. */
export function pantallaCmpValida(x: unknown, min = 2): PantallaCmp | null {
  const o = x && typeof x === "object" ? ((x as Record<string, unknown>).comparando as Record<string, unknown> | null | undefined) : null;
  if (!o || typeof o !== "object" || !Array.isArray(o.ids)) return null;
  const ids = Array.from(new Set(o.ids.filter((i): i is string => typeof i === "string" && ID.test(i)))).slice(0, 3);
  if (ids.length < min) return null;
  const pie = typeof o.pie === "number" && o.pie >= 0 && o.pie <= 100 ? o.pie : 20;
  const plazo = typeof o.plazo === "number" && [15, 20, 25, 30].includes(o.plazo) ? o.plazo : PLAZO_POR_DEFECTO;
  const negociar = typeof o.negociar === "number" && [5, 10].includes(o.negociar) ? o.negociar : 10;
  const tasa = typeof o.tasa === "number" && o.tasa > 0 && o.tasa <= 20 ? o.tasa : null;
  return { ids, pie, plazo, negociar, str: o.str === true, tasa };
}

/** De dónde salen las cifras de esta pantalla: las columnas de la noche (como el mapa) o la combinación guardada. Puro. */
export function fuenteCifras(p: Pick<PantallaCmp, "pie" | "plazo" | "str" | "tasa">): { tipo: "noche"; suf: "20" | "30" } | { tipo: "combo"; clave: string } {
  if (!p.str && (p.tasa ?? null) == null && p.plazo === PLAZO_POR_DEFECTO && (p.pie === 20 || p.pie === 30)) return { tipo: "noche", suf: p.pie === 30 ? "30" : "20" };
  return { tipo: "combo", clave: claveComboPortal(p.str ? "str" : "ltr", p.pie, p.plazo, p.tasa ?? null) };
}

/** Las columnas de la comparación con las cifras que muestra la vista, en el orden de la pantalla. null si falta algún depto. */
export async function columnasDelServidor(admin: SupabaseClient, p: PantallaCmp, o: { uf: number; userId: string | null; regla?: boolean; ganancias?: boolean }): Promise<{ cols: DeptoCmpMapa[]; plazo: number; pie: number } | null> {
  const fuente = fuenteCifras(p);
  // LA REGLA DE COMPRAR (tanda 3, lugar 3): en renta larga, la clase sale del nivel de la noche y el precio objetivo de su rebaja; sin puntaje.
  const regla = o.regla === true && !p.str;
  // El plazo de la vista: el del perfil si el mapa está en su plazo por defecto y el perfil tiene uno más corto (explorar-cliente ›
  // plazoCmpPerfil); ahí el flujo es el de ese plazo con pie 20 % (flujo-plazo).
  const delPerfil = !p.str && p.plazo === PLAZO_POR_DEFECTO && o.userId ? await plazoDelPerfil(admin, o.userId).catch(() => null) : null;
  const plazoPerfil = delPerfil != null && delPerfil < PLAZO_POR_DEFECTO ? delPerfil : null;
  // Las condiciones que dice la nota: las de la vista.
  const condVista = { plazo: plazoPerfil ?? p.plazo, pie: plazoPerfil != null ? 20 : p.pie };
  // LA TASA ELEGIDA AL PLAZO DEL PERFIL (tanda 9 de la regla de Comprar, 16-dic-2026): la tarjeta pide ese plazo con la tasa del mapa
  // (flujo-plazo con `tasa`), así que la comparación de Franco calcula lo mismo, con la misma sonda. Sin tasa, la columna de la noche.
  const tasaPerfil = plazoPerfil != null && p.tasa != null ? p.tasa : null;
  const flujosTasa = tasaPerfil != null && plazoPerfil != null ? await flujosConTasa(admin, p.ids, { pie: PIE_PLAZO_PERFIL, plazo: plazoPerfil, tasa: tasaPerfil }) : null;
  const sel = ["aviso_id", "precio_uf", "arriendo", "evaluado_at", ...(fuente.tipo === "noche" ? [`veredicto_${fuente.suf}`, `score_${fuente.suf}`, `flujo_${fuente.suf}`, `negociar_${fuente.suf}`] : ["combos"]), ...(plazoPerfil != null ? [COLUMNA_FLUJO_PLAZO[plazoPerfil]] : []), ...(regla ? ["nivel_activo", "rebaja_comprar_pct", "rebaja_sobre_15", "g_empate", "g_pesimista", "tir_sin_deuda_g1", "comuna"] : [])];
  const [{ data: ae, error: e1 }, { data: sp, error: e2 }, lugares] = await Promise.all([
    admin.from("avisos_evaluados").select(sel.join(", ")).in("aviso_id", p.ids),
    admin.from("scraped_properties").select("id, comuna, dormitorios, banos, superficie_m2").in("id", p.ids).order("id").limit(3),
    lugaresDeAvisos(admin, p.ids).catch(() => ({} as Record<string, string | null>)),
  ]);
  // El código de cada uno (el identificador, 11-dic-2026): la columna dice «La Moneda · F-48213». Sin él, el nombre de siempre.
  const codigos = await codigosDeAvisos(admin, p.ids).catch(() => ({} as Record<string, number>));
  // LA REGLA, TANDA 4 (Franco): qué comunas tienen el freno del SII (sin él, el esperable es el 1 % base) y, si se pidió la tabla, las
  // ganancias en vivo (activo/vivo-servidor.ts), de a los tres a la vez, con EL PIE Y EL PLAZO DE LA VISTA: los mismos que dice la tarjeta
  // de comparación (corrección A2, 14-dic-2026: una sola condición por conversación). Lo del mes es el flujo de la columna.
  // EL MARGEN (15-dic-2026): el nivel sin margen va en su propia lectura y una falla no corta nada. Hasta que se aplique la migración del
  // margen (20261217_regla_comprar_margen.sql) la columna no existe: Franco explica el nivel como antes.
  const sinMargen = new Map<string, string | null>();
  if (regla) {
    const { data, error } = await admin.from("avisos_evaluados").select("aviso_id, nivel_sin_margen").in("aviso_id", p.ids);
    if (!error) for (const r of (data ?? []) as unknown as Array<{ aviso_id: string; nivel_sin_margen: string | null }>) sinMargen.set(String(r.aviso_id), r.nivel_sin_margen ?? null);
  }
  const frenos = regla ? new Set(((await admin.from("sii_freno_comuna").select("comuna")).data ?? []).map((r: { comuna: string }) => normalComuna(r.comuna))) : null;
  const ganancias: Record<string, NonNullable<NonNullable<DeptoCmpMapa["regla"]>["ganancias"]> | null> = {};
  if (regla && o.ganancias) {
    // Con la tasa elegida (tanda 9), la TIR de tu plata y lo del mes se calculan con ella (vivo-servidor.ts › gananciasVivo).
    const fin = finConTasa({ piePct: condVista.pie, plazo: condVista.plazo }, p.tasa);
    await Promise.all(p.ids.map(async (id) => {
      try {
        const a = await avisoVivo(admin, id);
        const g = a ? gananciasVivo(a, fin) : null;
        ganancias[id] = g ? { depto: g.depto, plata: g.plata } : null;
      } catch (e) { reportarFalloQuery(e as never, { ruta: "lib/franco-conversa/comparar-mapa", operacion: "ganancias", userId: o.userId }); ganancias[id] = null; }
    }));
  }
  reportarFalloQuery(e1, { ruta: "lib/franco-conversa/comparar-mapa", operacion: "evaluados", userId: o.userId });
  reportarFalloQuery(e2, { ruta: "lib/franco-conversa/comparar-mapa", operacion: "avisos", userId: o.userId });
  const ev = new Map(((ae ?? []) as unknown as Array<Record<string, unknown>>).map((r) => [String(r.aviso_id), r]));
  const av = new Map(((sp ?? []) as Array<Record<string, unknown>>).map((r) => [String(r.id), r]));
  if (!p.ids.every((id) => ev.has(id) && av.has(id))) return null;
  const num = (v: unknown) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const nombres = nombresComparar(p.ids.map((id) => ({ avisoId: id, lugar: lugares[id] ?? null, comuna: String(av.get(id)!.comuna ?? ""), precioUF: Math.round(Number(ev.get(id)!.precio_uf)), codigo: codigos[id] ?? null })));
  const cols = p.ids.map((id): DeptoCmpMapa => {
    const e = ev.get(id)!;
    const precioUF = Math.round(Number(e.precio_uf));
    // Lo que muestra la vista para este depto: veredicto, puntaje, flujo, el descuento a Comprar y (renta corta) el ingreso.
    let v: unknown, score: number | null, flujo: number | null, neg: { p?: unknown; d?: unknown } | null, ingreso: number | null = null;
    if (fuente.tipo === "noche") {
      v = e[`veredicto_${fuente.suf}`]; score = num(e[`score_${fuente.suf}`]); flujo = num(e[`flujo_${fuente.suf}`]);
      neg = (e[`negociar_${fuente.suf}`] as { p?: unknown; d?: unknown } | null) ?? null;
    } else {
      const c = ((e.combos as Record<string, unknown> | null) ?? {})[fuente.clave] as { v?: unknown; s?: unknown; f?: unknown; i?: unknown; n?: { p?: unknown; d?: unknown } | null } | undefined;
      v = c?.v ?? null; score = num(c?.s); flujo = num(c?.f); neg = c?.n ?? null; ingreso = num(c?.i);
    }
    if (plazoPerfil != null) flujo = flujosTasa ? flujosTasa[id] ?? null : num(e[COLUMNA_FLUJO_PLAZO[plazoPerfil]]);
    const monto = p.str ? ingreso : num((e.arriendo as { monto?: unknown } | null)?.monto);
    const arriendo = monto != null && monto > 0 ? monto : null;
    if (regla) {
      // Con la regla: el nivel del aviso (un nuevo sin nivel sigue con el veredicto de hoy, pregunta 1 del diseño). Un Ajustar con rebaja de
      // 15 % o menos es Ajustar desde su precio objetivo; uno con más cae con los No conviene, como en el mapa (explorar_mapa_todos).
      const nivel = veredictoDeNivel(e.nivel_activo);
      if (nivel) {
        const rebaja = num(e.rebaja_comprar_pct);
        const objetivo = nivel === "AJUSTA SUPUESTOS" ? precioObjetivoUF(precioUF, rebaja) : null;
        const monto = num((e.arriendo as { monto?: unknown } | null)?.monto);
        const arriendo = monto != null && monto > 0 ? monto : null;
        return {
          avisoId: id, nombre: nombres[id], dormitorios: num(av.get(id)!.dormitorios), m2: num(av.get(id)!.superficie_m2), banos: num(av.get(id)!.banos), precioUF, arriendo, rindePct: capRatePct(arriendo, precioUF, o.uf),
          flujo, clase: nivel === "COMPRAR" ? "comprar" : objetivo != null ? "ajustar" : "no", score: null,
          ...(objetivo != null ? { convieneDesdeUF: objetivo, rebajaPct: rebaja } : {}),
          regla: {
            tirG1: num(e.tir_sin_deuda_g1), gEmpate: num(e.g_empate), gEsperable: num(e.g_pesimista),
            frenoConDato: !!frenos?.has(normalComuna(String(e.comuna ?? ""))), sobre15: nivel === "AJUSTA SUPUESTOS" && objetivo == null,
            nivelSinMargen: nivelDeTexto(sinMargen.get(id)),
            ...(o.ganancias ? { ganancias: ganancias[id] ?? null } : {}),
          },
        };
      }
    }
    const comprar = v === "COMPRAR";
    // La clase de la capa del mapa (capa-negociar.ts › claseDePin): Comprar; el que llega a Comprar con un descuento dentro del tope de
    // «Si negocias» es Ajustar (desde el precio negociado); los demás, No conviene.
    const ajustar = !comprar && v === "AJUSTA SUPUESTOS" && num(neg?.p) != null && num(neg?.d) != null && num(neg?.d)! <= p.negociar;
    return {
      avisoId: id, nombre: nombres[id], dormitorios: num(av.get(id)!.dormitorios), m2: num(av.get(id)!.superficie_m2), banos: num(av.get(id)!.banos), precioUF, arriendo, rindePct: capRatePct(arriendo, precioUF, o.uf),
      flujo, clase: comprar ? "comprar" : ajustar ? "ajustar" : "no", score,
      ...(ajustar ? { convieneDesdeUF: Math.round(Number(neg!.p)) } : {}),
    };
  });
  return { cols, ...condVista };
}

/** LOS PINES DE UNA COMPARACIÓN QUE LA PANTALLA NO TIENE (el identificador, 11-dic-2026, punto 1): «compara el F-70397 con el F-74054» con
 *  el mapa en un solo depto decía «Te los comparo.» y la tabla no se abría, porque la pantalla solo comparaba lo que tenía cargado (los
 *  pines a la vista). Con las mismas cifras de la vista (columnasDelServidor) y la ubicación del aviso, un pin por id en el orden pedido;
 *  null si falta alguno (la conversación lo dice; la pantalla no abre una comparación a medias). Solo lee. */
export async function pinesDelServidor(admin: SupabaseClient, p: PantallaCmp, o: { uf: number; userId: string | null; regla?: boolean }): Promise<import("@/lib/explorar/portal").PinMapa[] | null> {
  const [r, { data: sp, error }] = await Promise.all([
    columnasDelServidor(admin, p, o),
    admin.from("scraped_properties").select("id, lat, lng, comuna").in("id", p.ids).order("id").limit(3),
  ]);
  reportarFalloQuery(error, { ruta: "lib/franco-conversa/comparar-mapa", operacion: "ubicacion", userId: o.userId });
  if (!r || r.cols.length !== p.ids.length) return null;
  const ub = new Map(((sp ?? []) as Array<{ id: string; lat: unknown; lng: unknown; comuna: unknown }>).map((x) => [String(x.id), x]));
  const num = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  return r.cols.map((c) => {
    const u = ub.get(c.avisoId);
    const dorm = c.dormitorios ?? 0;
    const base = {
      avisoId: c.avisoId, comuna: String(u?.comuna ?? ""), lat: num(u?.lat) ?? 0, lng: num(u?.lng) ?? 0, m2: Math.round(c.m2 ?? 0), dormitorios: dorm, banos: c.banos ?? null,
      tipologia: dorm ? `${dorm}D${c.banos ?? ""}${c.banos != null ? "B" : ""}` : null, precioUF: c.precioUF,
      veredicto: c.clase === "comprar" ? "COMPRAR" : c.clase === "ajustar" ? "AJUSTA SUPUESTOS" : "BUSCAR OTRA",
      score: c.score, flujo: c.flujo, arriendo: c.arriendo, alta: null,
    };
    if (c.clase === "ajustar" && c.convieneDesdeUF) {
      const d = c.rebajaPct ?? Math.max(1, Math.round((1 - c.convieneDesdeUF / c.precioUF) * 100));
      return { ...base, neg: { d, p: c.convieneDesdeUF, s: null, f: null } };
    }
    return base;
  });
}

/** Cuáles de estos avisos puede traer la pantalla (los que pinesDelServidor arma: evaluados y con su ficha). La conversación lo pregunta
 *  antes de anunciar «Te los comparo.» o «Te lo muestro en el mapa.» (codigos-charla.ts › respuestaCodigo). Hasta 3 ids. Solo lee. */
export async function avisosCargables(admin: SupabaseClient, ids: readonly string[]): Promise<Set<string>> {
  const pedidos = Array.from(new Set(ids)).slice(0, 3);
  if (!pedidos.length) return new Set();
  const [{ data: ae }, { data: sp }] = await Promise.all([
    admin.from("avisos_evaluados").select("aviso_id").in("aviso_id", pedidos),
    admin.from("scraped_properties").select("id").in("id", pedidos).order("id").limit(3),
  ]);
  const ev = new Set(((ae ?? []) as Array<{ aviso_id: string }>).map((r) => String(r.aviso_id)));
  return new Set(((sp ?? []) as Array<{ id: string }>).map((r) => String(r.id)).filter((id) => ev.has(id)));
}

/** La comuna sin tildes ni mayúsculas, para cruzar `avisos_evaluados.comuna` con `sii_freno_comuna` (como el cron activo-avisos). */
const normalComuna = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
