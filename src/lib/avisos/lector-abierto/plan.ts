// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR POR PÁGINAS ABIERTAS · QUÉ ESCRIBIRÍA (FASE 0, 13-dic-2026). Puro: recibe las páginas de una noche y las filas de
// la base, y devuelve lo que se escribiría. El simulacro lo usa sin escribir; el lector encendido lo usará igual.
//
// Reglas de escritura (decisiones de Fabrizio, 13-dic-2026):
//   · Identidad por número: la cola del source_id. Un aviso con número 0 no se escribe (ni nuevo, ni emparejado por coordenada
//     o dirección): duplicaría deptos, evaluaciones y códigos. Se cuenta.
//   · Venta, aviso ya conocido: la fecha de lectura y, si el precio cambió EN UF, el precio de venta (en pesos, como lo guarda la
//     base). Si solo se movió la UF (los pesos cambian y la UF publicada no), el precio no se escribe (B, 13-dic). Un cambio de
//     más de 30 % no se escribe: va a la lista para revisar, salvo que corrija un precio guardado en dólares o en UF como pesos
//     (C, 13-dic).
//   · Arriendo, aviso ya conocido: solo la fecha.
//   · Superficie, dormitorios, baños y ubicación no se tocan aunque difieran: se cuentan.
//   · Aviso nuevo (con número y sin fila): entra solo si trae superficie mayor que 0, coordenadas y no es de inmobiliaria. El
//     arriendo nuevo entra (decisión del 13-dic) con el «$» del listado y marcado `precio_aproximado`: la calibración contra
//     2.654 arriendos conocidos dio error mediano 0 % con el «$» y 2,8 % con la UF cortada × la UF del día (sumar media UF lo
//     empeora a 3,8 %). Sin «$», la UF × la UF del día.
//   · Cada aviso con número visto deja una fila en el historial de lecturas (A, 13-dic), se escriba o no su precio.
//   · Inactivos que siguen publicados: en el primer encendido no se les escribe nada, se cuentan (D1, 13-dic). Su reactivación
//     queda diseñada (`reactivacionesDeLaNoche`, freno del 3 % al revés) y APAGADA (REACTIVAR_ENCENDIDO = false).
//   · Bajas, las tres condiciones juntas: la ruta donde se vio por última vez se leyó entera (menos de 260), esa ruta no traía
//     avisos con número 0, y el aviso no apareció en DOS pasadas seguidas de esa ruta (con el calendario semanal, dos semanas).
//     Freno: si una noche daría de baja más del 3 % de los activos, no da de baja ninguno y alerta. La primera pasada completa
//     no da bajas. Lo que simplemente no se vuelve a ver sale solo por la ventana de 21 días; no se marca inactivo por eso.
// ─────────────────────────────────────────────────────────────────────────────
import { ventaPlausible } from "../plausible";
import { TOPE_POR_PAGINA, type ItemListado, type PaginaListado } from "./pagina";

export const FRENO_BAJAS = 0.03;
export const FALTAS_PARA_BAJA = 2;
/** Un precio de venta guardado por debajo de esto no puede ser pesos: es el precio en dólares guardado como pesos. */
export const PRECIO_VENTA_MINIMO_CLP = 5_000_000;
/** Un cambio de precio de venta de más de esto (en valor absoluto) no se escribe: va a la lista para revisar (C, 13-dic). */
export const TOPE_CAMBIO_PCT = 30;
/** Bajo esta diferencia en UF el precio de venta no cambió (la UF del listado puede venir cortada a entero). */
export const TOLERANCIA_UF = 1;
/** La reactivación de inactivos que siguen publicados (segunda etapa, después de la primera pasada de 7 noches): APAGADA. */
export const REACTIVAR_ENCENDIDO = false;

export interface FilaBase {
  id: string;
  source_id: string | null;
  type: string;
  condicion: string | null;
  precio: number | string | null;
  moneda: string | null;
  superficie_m2: number | string | null;
  dormitorios: number | null;
  banos: number | null;
  lat: number | string | null;
  lng: number | string | null;
  is_active: boolean | null;
  /** Cuándo se leyó por última vez (sin zona, hora UTC); con él se pasa el precio guardado a UF con la UF de su día. */
  scraped_at?: string | null;
  comuna?: string | null;
}

export type Operacion = "venta" | "arriendo";

/**
 * El número del aviso en la fuente: la cola numérica del source_id, después de «/» (las URL de ficha) o de «toctoc:» (los que
 * escribe este lector). null para las unidades de obra nueva (terminan en «#etiqueta»: «#1203» no es un número de aviso: el
 * patrón exige la barra justo antes de los dígitos), para los source_id viejos que terminan en un hash y para colas de más de 18
 * dígitos (13-dic: ninguna fila tiene «#» y número a la vez; las 33.384 activas usadas tienen número). LA MISMA REGLA que el índice
 * `idx_scraped_numero_fuente` (docs/lectura/lector-paginas-abiertas-diseno.md §8): si cambia una, cambia la otra.
 */
export const RE_NUMERO = /(?:^toctoc:|\/)(\d{1,18})$/;
export function numeroDe(sourceId: string | null | undefined): number | null {
  const m = String(sourceId ?? "").match(RE_NUMERO);
  return m ? Number(m[1]) : null;
}

export const operacionDeRuta = (ruta: string): Operacion | null => {
  const s = ruta.split("/")[1];
  return s === "venta" ? "venta" : s === "arriendo" ? "arriendo" : null;
};

const entero = (s: string | undefined) => {
  const n = Number(String(s ?? "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

/** El precio en pesos que publica el listado (el «$»), entero; null si no lo trae. */
export function precioPesos(it: Pick<ItemListado, "precios">): number | null {
  const p = it.precios.find((x) => x.prefix === "$");
  const n = p ? Math.round(entero(p.value)) : 0;
  return n > 0 ? n : null;
}

/** ¿El aviso está publicado en pesos (el primer precio es «$»)? En arriendo, entonces el «$» no viene de la UF cortada. */
export const publicadoEnPesos = (it: Pick<ItemListado, "precios">) => [...it.precios].sort((a, b) => a.order - b.order)[0]?.prefix === "$";

/** El precio en UF que publica el listado; null si no lo trae. */
export function precioUfListado(it: Pick<ItemListado, "precios">): number | null {
  const p = it.precios.find((x) => x.prefix === "UF");
  const n = p ? entero(p.value) : 0;
  return n > 0 ? n : null;
}

/** Cuántos pesos por UF puede haber entre el «$» y la «UF» del mismo aviso (la UF anda en ~$41.500 en dic-2026). */
export const PESOS_POR_UF_MIN = 30_000;
export const PESOS_POR_UF_MAX = 50_000;

/**
 * El precio de venta que se escribiría, o null si es raro: el «$» y la «UF» del listado tienen que calzar (entre $30.000 y
 * $50.000 por UF) y la UF tiene que ser plausible con la misma regla de la evaluación (plausible.ts: UF 700–60.000 y UF 20–300
 * por m²; el m² del listado o, si viene en 0, el guardado). Un precio raro no se escribe: se cuenta.
 */
export function precioVentaUtil(it: Pick<ItemListado, "precios" | "sup">, m2Guardado: number | null): number | null {
  const pesos = precioPesos(it), uf = precioUfListado(it);
  if (pesos == null || uf == null) return null;
  const r = pesos / uf;
  if (r < PESOS_POR_UF_MIN || r > PESOS_POR_UF_MAX) return null;
  const m2 = superficieDe(it) > 0 ? superficieDe(it) : m2Guardado ?? 0;
  if (m2 > 0 ? !ventaPlausible(uf, m2) : uf < 700 || uf > 60_000) return null;
  return pesos;
}

export const superficieDe = (it: Pick<ItemListado, "sup">) => entero(it.sup[0]);

/** El tipo de quien publica, por la letra de la URL de la ficha (b_ corredor, o_ dueño, r_ inmobiliaria); null si no la trae. */
export function publicadorDeUrl(url: string | null): "corredor" | "dueno" | "inmobiliaria" | null {
  const m = String(url ?? "").match(/\/([bor])_[0-9a-f]+$/);
  return m ? ({ b: "corredor", o: "dueno", r: "inmobiliaria" } as const)[m[1] as "b" | "o" | "r"] : null;
}

/** El source_id de un aviso nuevo: termina en su número, para que la identidad por número lo encuentre. */
export const sourceIdNuevo = (id: number) => `toctoc:${id}`;

/** Distancia en metros entre dos puntos (aproximación plana, de sobra para «se movió más de 50 m»). */
function metros(a: [number, number], b: [number, number]): number {
  const dy = (a[0] - b[0]) * 111_320;
  const dx = (a[1] - b[1]) * 111_320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

export interface RutaLeida { ruta: string; entera: boolean; conCero: boolean; numeros: Set<number> }

/** Cómo quedó cada ruta en una pasada: si se leyó entera, si traía avisos sin número, y los números que trajo. */
export function rutasDe(paginas: PaginaListado[]): Map<string, RutaLeida> {
  const out = new Map<string, RutaLeida>();
  for (const p of paginas) {
    if (p.status !== 200) continue;
    const entera = p.total != null && p.total < TOPE_POR_PAGINA && p.items.length === p.total;
    out.set(p.ruta, { ruta: p.ruta, entera, conCero: p.items.some((i) => !(i.id > 0)), numeros: new Set(p.items.filter((i) => i.id > 0).map((i) => i.id)) });
  }
  return out;
}

export interface CambioPrecio {
  id: string; numero: number; comuna: string | null;
  antes: number | null; monedaAntes: string | null; despues: number;
  ufAntes: number | null; ufDespues: number | null;
  cambioPct: number | null;
  /** Corrige un precio guardado en dólares o en UF como pesos (bajo $5 millones): se escribe aunque pase el tope. */
  correccion: boolean;
}

/** Una fila del historial de lecturas (A, 13-dic): lo que trae el listado, tal como viene. */
export interface FilaHistorial { op: Operacion; numero: number; visto_at: string; precio_uf: number | null; precio_pesos: number | null; superficie_m2: number | null; ruta: string }

export interface Escritura {
  fecha: Array<{ id: string; op: Operacion; reactivar: boolean }>;
  /** Los precios que se escriben: cambió el precio en UF (o corrige uno mal guardado), dentro del tope. */
  precio: CambioPrecio[];
  /** Cambios de más de TOPE_CAMBIO_PCT que no son correcciones: no se escriben, van a revisar. */
  revisar: CambioPrecio[];
  /** Ventas conocidas cuyos pesos cambiaron y su precio en UF no: no se escribe (B). */
  soloUf: number;
  nuevos: Array<Record<string, unknown>>;
  historial: FilaHistorial[];
  /** Filas inactivas que siguen publicadas (para la reactivación de la segunda etapa; hoy no se escribe nada). */
  reactivables: string[];
  fuera: {
    sinNumero: number;
    nuevoSinSuperficie: number;
    nuevoArriendoSinPrecio: number;
    nuevoObraNueva: number;
    nuevoSinPrecio: number;
    nuevoSinCoordenadas: number;
  };
  difieren: { superficie: number; dormitorios: number; banos: number; ubicacion: number };
  numerosRepetidosEnBase: number;
  /** Ventas conocidas cuyo precio del listado es raro (no calzan el «$» y la «UF», o no es plausible): no se escribe. */
  precioRaro: number;
  inactivosVistos: number;
  vistos: number;
}

export interface OpcionesPlan {
  /** La UF de un día (AAAA-MM-DD, hora de Chile); sin ella, el precio guardado se compara en pesos. */
  ufDelDia?: (dia: string) => number | null;
}

const diaChile = (iso: string) => new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z").toLocaleDateString("en-CA", { timeZone: "America/Santiago" });

/** El precio guardado de una fila en UF: si está en UF, tal cual; si está en pesos, con la UF del día en que se leyó. */
export function ufGuardada(f: Pick<FilaBase, "precio" | "moneda" | "scraped_at">, ufDelDia?: (dia: string) => number | null): number | null {
  const p = f.precio == null ? 0 : Number(f.precio);
  if (!(p > 0)) return null;
  if (f.moneda === "UF") return p;
  if (!ufDelDia || !f.scraped_at) return null;
  const uf = ufDelDia(diaChile(f.scraped_at));
  return uf && uf > 0 ? Math.round((p / uf) * 100) / 100 : null;
}

/**
 * ¿Cambió el precio de venta? (B, 13-dic) En UF: el listado publica la UF y guarda los pesos con la UF del día, así que los pesos
 * se mueven cada día sin que cambie nada. Igual si los pesos son los mismos, o si la UF del listado está a menos de TOLERANCIA_UF
 * de la guardada (la del listado puede venir cortada). Sin la UF guardada (no hay UF de su día), en pesos.
 */
export function precioVentaCambio(antesPesos: number | null, monedaAntes: string | null, ufAntes: number | null, despuesPesos: number, ufDespues: number | null): boolean {
  if ((monedaAntes ?? "CLP") === "CLP" && antesPesos === despuesPesos) return false;
  if (ufAntes != null && ufDespues != null) return Math.abs(ufAntes - ufDespues) >= TOLERANCIA_UF;
  return antesPesos !== despuesPesos || (monedaAntes ?? "CLP") !== "CLP";
}

/** El precio de un arriendo NUEVO (aproximado): el «$» del listado; sin él, la UF × la UF del día. null si no hay ninguno. */
export function precioArriendoNuevo(it: Pick<ItemListado, "precios">, ufHoy: number | null): number | null {
  const pesos = precioPesos(it);
  if (pesos != null && pesos >= 50_000 && pesos <= 20_000_000) return pesos;
  const uf = precioUfListado(it);
  if (uf != null && ufHoy && ufHoy > 0) {
    const p = Math.round(uf * ufHoy);
    return p >= 50_000 && p <= 20_000_000 ? p : null;
  }
  return null;
}

/**
 * Qué se escribiría con las páginas de una noche. `base` = las filas de venta y arriendo (activas e inactivas), por operación y
 * número. Una fila inactiva que se vuelve a ver se cuenta aparte (`reactivar`): volver a activarla es escribir más que la fecha y
 * lo decide Fabrizio.
 */
export function planDeLaNoche(paginas: PaginaListado[], base: Map<string, FilaBase[]>, ahora: Date, o: OpcionesPlan = {}): Escritura {
  const ufHoy = o.ufDelDia?.(diaChile(ahora.toISOString())) ?? null;
  const vistoAt = ahora.toISOString();
  const e: Escritura = {
    fecha: [], precio: [], revisar: [], soloUf: 0, nuevos: [], historial: [], reactivables: [],
    fuera: { sinNumero: 0, nuevoSinSuperficie: 0, nuevoArriendoSinPrecio: 0, nuevoObraNueva: 0, nuevoSinPrecio: 0, nuevoSinCoordenadas: 0 },
    difieren: { superficie: 0, dormitorios: 0, banos: 0, ubicacion: 0 },
    numerosRepetidosEnBase: 0, precioRaro: 0, inactivosVistos: 0, vistos: 0,
  };
  const sinNumero = new Set<string>();
  const hechos = new Set<string>();
  for (const p of paginas) {
    const op = operacionDeRuta(p.ruta);
    if (!op || p.status !== 200) continue;
    for (const it of p.items) {
      if (!(it.id > 0)) { sinNumero.add(it.url ?? `${p.ruta}#${sinNumero.size}`); continue; }
      const clave = `${op}:${it.id}`;
      if (hechos.has(clave)) continue;
      hechos.add(clave);
      e.vistos++;
      const sup0 = superficieDe(it);
      e.historial.push({ op, numero: it.id, visto_at: vistoAt, precio_uf: precioUfListado(it), precio_pesos: precioPesos(it), superficie_m2: sup0 > 0 ? sup0 : null, ruta: p.ruta });
      const todas = base.get(clave) ?? [];
      if (todas.length > 1) e.numerosRepetidosEnBase++;
      // Se escribe solo en las filas activas. Una fila inactiva que se vuelve a ver no recibe nada (ni fecha ni precio): volver
      // a activarla lo decide Fabrizio. Se cuenta y no entra como nueva.
      const filas = todas.filter((f) => f.is_active !== false);
      if (todas.length && !filas.length) { e.inactivosVistos++; e.reactivables.push(...todas.map((f) => f.id)); continue; }
      if (filas.length) {
        for (const f of filas) {
          e.fecha.push({ id: f.id, op, reactivar: false });
          const sup = superficieDe(it), d = entero(it.dorm[0]), b = entero(it.banos[0]);
          if (sup > 0 && f.superficie_m2 != null && Math.abs(Number(f.superficie_m2) - sup) > 1) e.difieren.superficie++;
          if (d > 0 && f.dormitorios != null && f.dormitorios !== d) e.difieren.dormitorios++;
          if (b > 0 && f.banos != null && f.banos !== b) e.difieren.banos++;
          if (it.lat != null && it.lng != null && f.lat != null && f.lng != null && metros([it.lat, it.lng], [Number(f.lat), Number(f.lng)]) > 50) e.difieren.ubicacion++;
          if (op === "venta") {
            const pesos = precioVentaUtil(it, f.superficie_m2 == null ? null : Number(f.superficie_m2));
            if (pesos == null) { e.precioRaro++; continue; }
            const antes = f.precio == null ? null : Number(f.precio);
            const mismaMoneda = (f.moneda ?? "CLP") === "CLP";
            const correccion = mismaMoneda && antes != null && antes > 0 && antes < PRECIO_VENTA_MINIMO_CLP;
            const ufAntes = correccion ? null : ufGuardada(f, o.ufDelDia);
            const ufDespues = precioUfListado(it);
            if (!correccion && !precioVentaCambio(antes, f.moneda, ufAntes, pesos, ufDespues)) {
              if (!(mismaMoneda && antes === pesos)) e.soloUf++;
              continue;
            }
            const cambioPct = ufAntes && ufDespues ? Math.round(((ufDespues - ufAntes) / ufAntes) * 1000) / 10
              : mismaMoneda && antes && antes > 0 ? Math.round(((pesos - antes) / antes) * 1000) / 10 : null;
            const c: CambioPrecio = { id: f.id, numero: it.id, comuna: it.comuna ?? f.comuna ?? null, antes, monedaAntes: f.moneda, despues: pesos, ufAntes, ufDespues, cambioPct, correccion };
            if (!correccion && cambioPct != null && Math.abs(cambioPct) > TOPE_CAMBIO_PCT) e.revisar.push(c);
            else e.precio.push(c);
          }
        }
        continue;
      }
      // Nuevo: con número y sin fila.
      const sup = superficieDe(it);
      const pub = publicadorDeUrl(it.url);
      if (sup <= 0) { e.fuera.nuevoSinSuperficie++; continue; }
      if (pub === "inmobiliaria") { e.fuera.nuevoObraNueva++; continue; }
      const aproximado = op === "arriendo";
      const pesos = aproximado ? precioArriendoNuevo(it, ufHoy) : precioVentaUtil(it, null);
      if (pesos == null) { if (aproximado) e.fuera.nuevoArriendoSinPrecio++; else e.fuera.nuevoSinPrecio++; continue; }
      if (it.lat == null || it.lng == null || !it.comuna) { e.fuera.nuevoSinCoordenadas++; continue; }
      e.nuevos.push({
        source: "toctoc", source_id: sourceIdNuevo(it.id), type: op, condicion: "usado", comuna: it.comuna,
        precio: pesos, moneda: "CLP", precio_aproximado: aproximado, superficie_m2: sup, dormitorios: entero(it.dorm[0]) || null, banos: entero(it.banos[0]) || null,
        lat: it.lat, lng: it.lng, url: it.url, titulo: it.titulo, publicador_tipo: pub, scraped_at: ahora.toISOString().replace("Z", ""), is_active: true,
      });
    }
  }
  e.fuera.sinNumero = sinNumero.size;
  return e;
}

export interface EstadoAviso { ruta: string; faltas: number }

/**
 * Las bajas de una pasada de un grupo de rutas. `antes` = dónde se vio cada aviso por última vez y cuántas pasadas seguidas
 * lleva sin aparecer en esa ruta (clave «op:número»). Devuelve el estado nuevo, las bajas y si saltó el freno.
 */
export function bajasDeLaPasada(
  antes: Map<string, EstadoAviso>,
  ahora: Map<string, RutaLeida>,
  o: { primeraPasada: boolean; activos: number },
): { estado: Map<string, EstadoAviso>; bajas: string[]; faltas: string[]; rutasAptas: number; freno: boolean } {
  const estado = new Map(antes);
  const vistosHoy = new Set<string>();
  Array.from(ahora.values()).forEach((r) => {
    const op = operacionDeRuta(r.ruta);
    r.numeros.forEach((n) => {
      const k = `${op}:${n}`;
      vistosHoy.add(k);
      estado.set(k, { ruta: r.ruta, faltas: 0 });
    });
  });
  const candidatas: string[] = [];
  const faltas: string[] = [];
  antes.forEach((ea, k) => {
    if (vistosHoy.has(k)) return;
    const r = ahora.get(ea.ruta);
    if (!r) return; // su ruta no se leyó en esta pasada: nada cambia
    if (!r.entera || r.conCero) return; // sin las tres condiciones no cuenta la falta
    const f = ea.faltas + 1;
    estado.set(k, { ruta: ea.ruta, faltas: f });
    faltas.push(k);
    if (f >= FALTAS_PARA_BAJA) candidatas.push(k);
  });
  const rutasAptas = Array.from(ahora.values()).filter((r) => r.entera && !r.conCero).length;
  const freno = o.activos > 0 && candidatas.length > FRENO_BAJAS * o.activos;
  const bajas = o.primeraPasada || freno ? [] : candidatas;
  return { estado, bajas, faltas, rutasAptas, freno };
}

/**
 * LA REACTIVACIÓN (diseño, APAGADA; segunda etapa después de la primera pasada completa de 7 noches, decisión del 13-dic). Las filas
 * inactivas que el lector vuelve a ver publicadas se reactivarían (is_active = true y la fecha), con el freno del 3 % AL REVÉS: si
 * una noche reactivaría más del 3 % de los activos, no reactiva ninguna y alerta. Con REACTIVAR_ENCENDIDO = false no devuelve nada.
 */
export function reactivacionesDeLaNoche(reactivables: string[], activos: number, encendido = REACTIVAR_ENCENDIDO): { reactivar: string[]; freno: boolean } {
  const unicas = Array.from(new Set(reactivables));
  const freno = activos > 0 && unicas.length > FRENO_BAJAS * activos;
  return { reactivar: encendido && !freno ? unicas : [], freno };
}
