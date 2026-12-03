// ─────────────────────────────────────────────────────────────────────────────
// Qué avisos se evalúan y cuáles tocan en esta corrida (30-sep-2026). Puro: lo usan el cron semanal y el
// censo, y lo prueba el tier AVISOS.
//   · Evaluable: completo (precio, m², dormitorios, baños, coordenadas), plausible (UF 700–60.000 y
//     UF 20–300 por m²) y sin duplicado exacto (misma comuna, m², dormitorios, baños, precio y punto).
//   · Pendiente: evaluable y visto en los últimos 7 días, que no tiene evaluación o cuyo precio cambió.
//     Primero los nunca evaluados. (30-sep-2026, decisión de Fabrizio: la carga inicial la hace un script
//     una vez; el cron solo sigue lo nuevo y lo que cambió de precio. Ya no se reevalúa por antigüedad ni
//     por versión del motor: un cambio de motor se recarga corriendo el script de carga.)
//   · Desde el 05-nov-2026 también es pendiente la fila evaluada con otra edad de la que hoy se conoce
//     (edad-conocida.ts › edadDistinta): el año de una ficha recién leída llega a la noche siguiente.
// ─────────────────────────────────────────────────────────────────────────────
import type { AvisoParaEvaluar } from "./evaluar-aviso";

import { esFueraDeLaFicha } from "./marcas-unidades";
import { claveAviso, ventaPlausible } from "./plausible";
import { edadDistinta } from "./edad-conocida";
import { precioEnUfDelDia } from "./uf-del-listado";

export const VENTANA_VISTOS_DIAS = 7;

export interface FilaAviso {
  id: string;
  comuna: string | null;
  lat: number | string | null;
  lng: number | string | null;
  precio: number | string | null;
  moneda: string | null;
  superficie_m2: number | string | null;
  dormitorios: number | null;
  banos: number | null;
  condicion: string | null;
  direccion: string | null;
  fecha_entrega?: string | null;
  scraped_at: string;
  /** La marca del pase de unidades (02-oct-2026): «fuera@…» = la ficha nueva nunca la listó. */
  seen_pass_id?: string | null;
}

/** Los despublicados (su ficha redirige a una búsqueda, src/lib/guia/publicacion.ts) no se evalúan más:
 *  salieron de `avisos_evaluados` y no vuelven, aunque el listado los siga trayendo unos días. */
export function sinDespublicados<T extends { id: string }>(xs: T[], despublicados: Set<string>): T[] {
  return xs.filter((a) => !despublicados.has(a.id));
}

/** `ufDelDia` (03-dic-2026): la UF de cada día, para guardar el precio en UF del día del listado (uf-del-listado.ts). Sin ella, ese
 *  precio queda vacío y la próxima noche cuenta como cambiado si los pesos se movieron. */
export function avisosEvaluables(filas: FilaAviso[], uf: number, ufDelDia?: (dia: string) => number | null): Array<AvisoParaEvaluar & { scrapedAt: string }> {
  const vistos = new Set<string>();
  const out: Array<AvisoParaEvaluar & { scrapedAt: string }> = [];
  for (const a of filas) {
    // La unidad de obra nueva que la ficha nueva nunca listó no se evalúa: la guía muestra solo lo
    // disponible (02-oct-2026). Sigue en la base para la referencia de la zona.
    if (esFueraDeLaFicha(a.seen_pass_id)) continue;
    const precio = Number(a.precio), m2 = Number(a.superficie_m2);
    if (!(precio > 0 && m2 >= 15 && m2 <= 400 && a.dormitorios != null && a.banos != null && a.lat != null && a.lng != null && a.comuna)) continue;
    const precioUF = a.moneda === "UF" ? precio : precio / uf;
    // La regla vive en plausible.ts: la misma de las páginas de comuna (20-oct-2026).
    if (!ventaPlausible(precioUF, m2)) continue;
    const clave = claveAviso({ comuna: a.comuna, m2, dormitorios: a.dormitorios, banos: a.banos, precioUF, lat: Number(a.lat), lng: Number(a.lng) });
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    out.push({
      id: a.id, comuna: a.comuna, lat: Number(a.lat), lng: Number(a.lng), precioUF, m2,
      dormitorios: Number(a.dormitorios), banos: Number(a.banos),
      condicion: a.condicion === "nuevo" ? "nuevo" : "usado",
      direccion: a.direccion ?? null, fechaEntrega: a.fecha_entrega ?? null, antiguedadAnios: null,
      precioPublicado: precio, monedaPublicada: a.moneda ?? null,
      precioPublicadoUF: ufDelDia ? precioEnUfDelDia(precio, a.moneda, a.scraped_at, ufDelDia) : null,
      scrapedAt: a.scraped_at,
    });
  }
  return out;
}

/**
 * LOS EVALUABLES DE LA NOCHE (25-nov-2026, Fabrizio): primero salen los despublicados y DESPUÉS los repetidos. Al revés,
 * `avisosEvaluables` se quedaba con el primero de cada clave aunque estuviera despublicado, y el filtro de despublicados lo
 * sacaba después: el gemelo que seguía publicado quedaba afuera de la evaluación (66 avisos el 25-nov-2026).
 */
export function evaluablesDeLaNoche(filas: FilaAviso[], uf: number, despublicados: Set<string>, ufDelDia?: (dia: string) => number | null): Array<AvisoParaEvaluar & { scrapedAt: string }> {
  return avisosEvaluables(sinDespublicados(filas, despublicados), uf, ufDelDia);
}

export interface EvaluacionGuardada {
  aviso_id: string;
  precio_uf: number | string;
  evaluado_at: string;
  motor_version: string;
  /** La edad con que se evaluó (05-nov-2026): si hoy se conoce otra, la fila vuelve a la cola (edad-conocida.ts). */
  antiguedad_anios?: number | string | null;
  antiguedad_origen?: string | null;
  /** El precio publicado con que se evaluó, en su moneda (02-dic-2026). Vacío = se cuenta como cambiado. */
  precio_publicado?: number | string | null;
  moneda_publicada?: string | null;
  /** Ese precio en UF con la UF del día del listado, a 2 decimales (03-dic-2026). */
  precio_publicado_uf?: number | string | null;
}

/**
 * ¿CAMBIÓ EL PRECIO? (02-dic-2026, decisión de Fabrizio) En la moneda en que está publicado el aviso: pesos contra pesos, UF contra
 * UF; cambiar de moneda es cambiar, y una fila guardada sin el precio publicado cuenta como cambiada (se reevalúa y queda con el
 * dato). Antes se comparaba el precio en UF con 0,5 de tolerancia, y un aviso en pesos con el mismo precio volvía a la cola cada vez
 * que se movía la UF: el 02-dic-2026 eran ~5.000 de las ~5.200 reevaluaciones de la noche. Lo usan la noche (pendientes y otra
 * versión) y la mañana de Invierte con Franco (reanalisisVencido).
 */
export function precioCambiado(
  hoy: { precioPublicado?: number | null; monedaPublicada?: string | null; precioPublicadoUF?: number | null },
  guardada: { precio_publicado?: number | string | null; moneda_publicada?: string | null; precio_publicado_uf?: number | string | null },
): boolean {
  if (guardada.precio_publicado == null || hoy.precioPublicado == null) return true;
  if ((hoy.monedaPublicada ?? null) !== (guardada.moneda_publicada ?? null)) return true;
  if (Number(hoy.precioPublicado) === Number(guardada.precio_publicado)) return false;
  // LOS PESOS SE MOVIERON (03-dic-2026): el 87 % de los avisos está publicado en UF y el listado lo guarda en pesos con la UF del día,
  // así que eso solo no es un cambio de precio. Cambió si también cambió el precio en UF con la UF de su día (a 2 decimales; con la
  // del día anterior no calza). Sin alguno de los dos precios en UF, cuenta como cambiado.
  if (hoy.precioPublicadoUF == null || guardada.precio_publicado_uf == null) return true;
  return Math.round(Number(hoy.precioPublicadoUF) * 100) !== Math.round(Number(guardada.precio_publicado_uf) * 100);
}

export function avisosPendientes<T extends AvisoParaEvaluar & { scrapedAt: string }>(
  evaluables: T[],
  guardadas: EvaluacionGuardada[],
  ahora: Date = new Date(),
): T[] {
  const desde = ahora.getTime() - VENTANA_VISTOS_DIAS * 864e5;
  const porId = new Map(guardadas.map((g) => [g.aviso_id, g]));
  const nunca: T[] = [];
  const otra: T[] = [];
  for (const a of evaluables) {
    if (new Date(a.scrapedAt).getTime() < desde) continue;
    const g = porId.get(a.id);
    if (!g) { nunca.push(a); continue; }
    // El precio cambió, o la fila se evaluó con otra edad de la que hoy se conoce (05-nov-2026: un año recién leído).
    if (precioCambiado(a, g) || edadDistinta(a, g)) otra.push(a);
  }
  return [...nunca, ...otra];
}

/**
 * Los evaluados con OTRA versión del motor (30-sep-2026, decisión de Fabrizio): el cron los reevalúa
 * de a poco, DESPUÉS de los pendientes y con el presupuesto que le sobre, sin que haga falta correr la
 * carga a mano. Solo los vistos en la ventana y con el mismo precio (los de precio cambiado ya van en
 * `avisosPendientes`). Primero los más grandes —de mayor a menor m² (30-nov-2026, decisión de Fabrizio: con s5 el arriendo
 * cambia sobre todo en los grandes, y así la primera noche los cubre)— y, a igual m², los evaluados hace más tiempo.
 */
export function avisosDeOtraVersion<T extends AvisoParaEvaluar & { scrapedAt: string }>(
  evaluables: T[],
  guardadas: EvaluacionGuardada[],
  motorVersion: string,
  ahora: Date = new Date(),
): T[] {
  const desde = ahora.getTime() - VENTANA_VISTOS_DIAS * 864e5;
  const porId = new Map(guardadas.map((g) => [g.aviso_id, g]));
  const out: Array<{ a: T; t: number }> = [];
  for (const a of evaluables) {
    if (new Date(a.scrapedAt).getTime() < desde) continue;
    const g = porId.get(a.id);
    if (!g || g.motor_version === motorVersion) continue;
    if (precioCambiado(a, g) || edadDistinta(a, g)) continue;
    out.push({ a, t: new Date(g.evaluado_at).getTime() });
  }
  return out.sort((x, y) => y.a.m2 - x.a.m2 || x.t - y.t).map((x) => x.a);
}
