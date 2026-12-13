// ─────────────────────────────────────────────────────────────────────────────
// EL LECTOR POR PÁGINAS ABIERTAS · QUÉ ESCRIBIRÍA (FASE 0, 13-dic-2026). Puro: recibe las páginas de una noche y las filas de
// la base, y devuelve lo que se escribiría. El simulacro lo usa sin escribir; el lector encendido lo usará igual.
//
// Reglas de escritura (decisiones de Fabrizio, 13-dic-2026):
//   · Identidad por número: la cola del source_id. Un aviso con número 0 no se escribe (ni nuevo, ni emparejado por coordenada
//     o dirección): duplicaría deptos, evaluaciones y códigos. Se cuenta.
//   · Venta, aviso ya conocido: la fecha de lectura y el precio de venta (en pesos, como lo guarda la base). Nada más.
//   · Arriendo, aviso ya conocido: solo la fecha. El precio de arriendo nunca (el listado trae la UF cortada a entero).
//   · Superficie, dormitorios, baños y ubicación no se tocan aunque difieran: se cuentan.
//   · Aviso nuevo (con número y sin fila): entra solo si trae superficie mayor que 0. En arriendo no hay precio que escribir, así
//     que el nuevo de arriendo NO entra mientras Fabrizio no decida otra cosa (se cuenta aparte).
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
}

export type Operacion = "venta" | "arriendo";

/** El número de la cola del source_id; null si no termina en número. */
export function numeroDe(sourceId: string | null | undefined): number | null {
  const m = String(sourceId ?? "").match(/(\d+)$/);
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

/** Cuántos pesos por UF puede haber entre el «$» y la «UF» del mismo aviso (la UF anda en ~$39.500 en dic-2026). */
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

export interface Escritura {
  fecha: Array<{ id: string; op: Operacion; reactivar: boolean }>;
  precio: Array<{ id: string; numero: number; antes: number | null; monedaAntes: string | null; despues: number; cambioPct: number | null; dolares: boolean }>;
  nuevos: Array<Record<string, unknown>>;
  fuera: {
    sinNumero: number;
    nuevoSinSuperficie: number;
    nuevoArriendo: number;
    nuevoArriendoEnPesos: number;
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

/**
 * Qué se escribiría con las páginas de una noche. `base` = las filas de venta y arriendo (activas e inactivas), por operación y
 * número. Una fila inactiva que se vuelve a ver se cuenta aparte (`reactivar`): volver a activarla es escribir más que la fecha y
 * lo decide Fabrizio.
 */
export function planDeLaNoche(paginas: PaginaListado[], base: Map<string, FilaBase[]>, ahora: Date): Escritura {
  const e: Escritura = {
    fecha: [], precio: [], nuevos: [],
    fuera: { sinNumero: 0, nuevoSinSuperficie: 0, nuevoArriendo: 0, nuevoArriendoEnPesos: 0, nuevoObraNueva: 0, nuevoSinPrecio: 0, nuevoSinCoordenadas: 0 },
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
      const todas = base.get(clave) ?? [];
      if (todas.length > 1) e.numerosRepetidosEnBase++;
      // Se escribe solo en las filas activas. Una fila inactiva que se vuelve a ver no recibe nada (ni fecha ni precio): volver
      // a activarla lo decide Fabrizio. Se cuenta y no entra como nueva.
      const filas = todas.filter((f) => f.is_active !== false);
      if (todas.length && !filas.length) { e.inactivosVistos++; continue; }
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
            if (mismaMoneda && antes === pesos) continue;
            const dolares = mismaMoneda && antes != null && antes > 0 && antes < PRECIO_VENTA_MINIMO_CLP;
            e.precio.push({
              id: f.id, numero: it.id, antes, monedaAntes: f.moneda, despues: pesos, dolares,
              cambioPct: mismaMoneda && antes && antes > 0 ? Math.round(((pesos - antes) / antes) * 1000) / 10 : null,
            });
          }
        }
        continue;
      }
      // Nuevo: con número y sin fila.
      const sup = superficieDe(it);
      const pub = publicadorDeUrl(it.url);
      if (sup <= 0) { e.fuera.nuevoSinSuperficie++; continue; }
      if (pub === "inmobiliaria") { e.fuera.nuevoObraNueva++; continue; }
      if (op === "arriendo") { e.fuera.nuevoArriendo++; if (publicadoEnPesos(it)) e.fuera.nuevoArriendoEnPesos++; continue; }
      const pesos = precioVentaUtil(it, null);
      if (pesos == null) { e.fuera.nuevoSinPrecio++; continue; }
      if (it.lat == null || it.lng == null) { e.fuera.nuevoSinCoordenadas++; continue; }
      e.nuevos.push({
        source: "toctoc", source_id: sourceIdNuevo(it.id), type: op, condicion: "usado", comuna: it.comuna,
        precio: pesos, moneda: "CLP", superficie_m2: sup, dormitorios: entero(it.dorm[0]) || null, banos: entero(it.banos[0]) || null,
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
