// ─────────────────────────────────────────────────────────────────────────────
// LA CAPA DE PINES EN CANVAS (25-nov-2026, aprobada por Fabrizio: «capa propia en canvas sobre el Google Maps de hoy»). Con los
// usados con veredicto (~19 mil) no caben marcadores de Google: en zoom 15 una pantalla de PC tiene más de 3 mil pines (medido el
// 25-nov). Esta es la parte pura —qué se dibuja, dónde y qué se tocó—, sin canvas ni Google (la prueba el tier EXPLORAR-TODOS):
//   · LEJOS (zoom < 15): celdas de 56 px; una celda con varios es un GRUPO con su número, en tinta; con uno solo, un PUNTO del color
//     de su clase.
//   · CERCA (zoom ≥ 15): cada depto con su cifra («UF 2.800»). Si dos chocan, uno queda como punto y la cifra la conserva el de MEJOR
//     PUNTAJE (decisión 6). El elegido va primero; los No conviene (sin puntaje) ceden ante Comprar y Ajustar.
//   · El elegido, si quedó dentro de un grupo, igual se ve: con su cifra, encima de todo.
// «Ver lista» sigue para teclado y lector de pantalla: el canvas no se recorre con el teclado.
// ─────────────────────────────────────────────────────────────────────────────
import { proyectar } from "./explorar";
import type { ClaseMapa } from "./mapa-todos";

// TRES DISTANCIAS (26-nov-2026, revisión de Claude y Fabrizio del preview): LEJOS (zoom ≤ 12) grupos negros con número; A MEDIA
// DISTANCIA (13 a 15) puntos de color sin precio, para que se vea dónde hay azules entre los rojos; CERCA (16 o más) el precio. Antes
// pasaba de grupos negros a la alfombra de etiquetas sin paso intermedio.
/** El número de un grupo, con un formateador compartido (26-nov-2026, entrega 2 › A1: no uno nuevo por grupo). */
const FMT_GRUPO = new Intl.NumberFormat("es-CL");
export const ZOOM_PUNTOS = 13;
export const ZOOM_CIFRAS = 16;
export const CELDA_LEJOS_PX = 56;
export const RADIO_PUNTO = 6;
/** A media distancia los puntos son más chicos: hay miles en la pantalla y tienen que leerse como manchas de color. */
export const RADIO_PUNTO_MEDIO = 4;
export const RADIO_GRUPO = 17;
export const ALTO_ETIQUETA = 24;
export const PADDING_ETIQUETA = 9;
/** Cuánto más allá del dibujo se acepta un toque (dedo). */
export const HOLGURA_TOQUE = 6;

/** Un depto para la capa. `puntaje`: el que decide quién conserva la cifra (null = el último). */
/** La clase de un pin del canvas: la del veredicto, o «gris» (tanda 6: conviene y no le alcanza con su perfil). */
export type ClaseCapa = ClaseMapa | "gris";
export interface ItemCapa { id: string; lat: number; lng: number; clase: ClaseCapa; texto: string; puntaje: number | null }

export type Dibujo =
  | { tipo: "grupo"; x: number; y: number; n: number; ids: string[]; lat: number; lng: number; texto: string; r: number }
  | { tipo: "punto"; x: number; y: number; id: string; clase: ClaseCapa; elegido: boolean; r?: number }
  | { tipo: "etiqueta"; x: number; y: number; w: number; h: number; id: string; clase: ClaseCapa; texto: string; elegido: boolean };

/** La proyección lineal de lo que se ve: un punto del mundo a zoom 0 (`proyectar(lat, lng, 0)`) cae en
 *  (ax · (x − mx) + dx, ay · (y − my) + dy) píxeles. Es la misma cuenta que el `aPixel` del mapa, escrita como números para no pasar
 *  cada depto por una función. */
export interface Lineal { ax: number; ay: number; mx: number; my: number; dx: number; dy: number }

/** Lo que dibuja la capa, en orden (de abajo hacia arriba). `aPixel` lleva lat/lng a píxeles del contenedor; `ancho` mide un texto.
 *  Con `lineal` (la misma cuenta que `aPixel`), los deptos se proyectan desde su lugar en el mundo ya calculado (LA FLUIDEZ, 03-dic-2026). */
export function componerCapa(items: readonly ItemCapa[], o: { zoom: number; elegido: string | null; aPixel: (lat: number, lng: number) => { x: number; y: number }; ancho: (texto: string) => number; vista: { w: number; h: number }; lineal?: Lineal }): Dibujo[] {
  const dentro = (x: number, y: number) => x > -60 && y > -30 && x < o.vista.w + 60 && y < o.vista.h + 30;
  // Los deptos de una lista ordenada que caen dentro de lo que se ve, con su píxel; sin el elegido. Un solo recorrido, sin listas de paso.
  const visibles = (lista: readonly ItemCapa[], mundo: Float64Array, cada: (it: ItemCapa, x: number, y: number) => void) => {
    const L = o.lineal;
    for (let i = 0; i < lista.length; i++) {
      const it = lista[i];
      if (it.id === o.elegido) continue;
      let x: number, y: number;
      if (L) { x = L.ax * (mundo[2 * i] - L.mx) + L.dx; y = L.ay * (mundo[2 * i + 1] - L.my) + L.dy; } else { const p = o.aPixel(it.lat, it.lng); x = p.x; y = p.y; }
      if (dentro(x, y)) cada(it, x, y);
    }
  };
  const etiqueta = (it: ItemCapa, x: number, y: number, elegido: boolean): Dibujo & { tipo: "etiqueta" } => {
    const w = Math.ceil(o.ancho(it.texto)) + PADDING_ETIQUETA * 2;
    return { tipo: "etiqueta", x, y, w, h: ALTO_ETIQUETA, id: it.id, clase: it.clase, texto: it.texto, elegido };
  };
  const sel = o.elegido ? items.find((it) => it.id === o.elegido) ?? null : null;
  const out: Dibujo[] = [];

  if (o.zoom >= ZOOM_PUNTOS && o.zoom < ZOOM_CIFRAS) {
    // A MEDIA DISTANCIA: cada depto, un punto de su color, sin precio. Los rojos abajo y los azules arriba: se ve dónde hay Comprar.
    // El orden se calcula una vez por lista de deptos (ordenados): filtrar después de ordenar deja el mismo orden que ordenar después.
    const ord = ordenados(items);
    visibles(ord.medio, ord.mundoMedio, (it, x, y) => { out.push({ tipo: "punto", x, y, id: it.id, clase: it.clase, elegido: false, r: RADIO_PUNTO_MEDIO }); });
  } else if (o.zoom < ZOOM_PUNTOS) {
    // LEJOS: celdas en la proyección del mapa (fijas al mundo, no a la pantalla: un grupo no salta al mover el mapa).
    // Las celdas no dependen de lo que se ve: se arman una vez por lista de deptos, zoom y elegido (celdasLejos).
    const puntos: Dibujo[] = [], grupos: Dibujo[] = [];
    for (const c of celdasLejos(items, o.zoom, o.elegido)) {
      const lat = c.sLat / c.ids.length, lng = c.sLng / c.ids.length;
      const p = o.aPixel(lat, lng);
      if (!dentro(p.x, p.y)) continue;
      if (c.ids.length === 1) puntos.push({ tipo: "punto", x: p.x, y: p.y, id: c.uno.id, clase: c.uno.clase, elegido: false });
      else {
        // El número entero («2.612»), y el círculo crece con él: nunca se sale.
        const texto = FMT_GRUPO.format(c.ids.length);
        grupos.push({ tipo: "grupo", x: p.x, y: p.y, n: c.ids.length, ids: c.ids, lat, lng, texto, r: Math.max(RADIO_GRUPO, Math.ceil(o.ancho(texto) / 2) + 7) });
      }
    }
    out.push(...puntos, ...grupos);
  } else {
    // CERCA: cifras. LA ETIQUETA VA PRIMERO PARA COMPRAR, DESPUÉS PARA AJUSTAR (26-nov-2026), y dentro de cada clase para el de mejor
    // puntaje; los No conviene llevan su precio solo si queda espacio. Si chocan, el otro queda como punto (todos siguen apareciendo).
    const ord = ordenados(items);
    const puestas: Array<Dibujo & { tipo: "etiqueta" }> = [];
    // Las etiquetas puestas, en una grilla: cada una pregunta solo a las de sus celdas (antes, a todas las puestas una por una).
    const grilla = new GrillaEtiquetas();
    const poner = (e: Dibujo & { tipo: "etiqueta" }) => { puestas.push(e); grilla.push(e); };
    // El elegido reserva su lugar primero (se dibuja al final, encima).
    const eSel = sel ? etiqueta(sel, o.aPixel(sel.lat, sel.lng).x, o.aPixel(sel.lat, sel.lng).y, true) : null;
    if (eSel) poner(eSel);
    const puntos: Dibujo[] = [];
    visibles(ord.cerca, ord.mundoCerca, (it, x, y) => {
      const e = etiqueta(it, x, y, false);
      if (grilla.choca(e)) puntos.push({ tipo: "punto", x, y, id: it.id, clase: it.clase, elegido: false });
      else poner(e);
    });
    // Los puntos, con los rojos abajo; las etiquetas encima.
    puntos.sort((a, b) => rangoClase((b as { clase: ClaseCapa }).clase) - rangoClase((a as { clase: ClaseCapa }).clase));
    out.push(...puntos, ...puestas.filter((e) => !e.elegido));
  }
  if (sel) {
    const p = o.aPixel(sel.lat, sel.lng);
    out.push(etiqueta(sel, p.x, p.y, true));
  }
  return out;
}

/** EL ENCUADRE AL ABRIR (26-nov-2026): la caja de los deptos sin el 2 % más extremo de cada lado, así el mapa abre en Gran Santiago y
 *  no en Melipilla y la cordillera por unos pocos avisos sueltos. null sin deptos. */
export function cajaRecortada(items: ReadonlyArray<{ lat: number; lng: number }>, recorte = 0.02): { s: number; w: number; n: number; e: number } | null {
  if (!items.length) return null;
  const lats = items.map((i) => i.lat).sort((a, b) => a - b), lngs = items.map((i) => i.lng).sort((a, b) => a - b);
  const k = Math.min(Math.floor(items.length * recorte), Math.floor((items.length - 1) / 2));
  return { s: lats[k], n: lats[items.length - 1 - k], w: lngs[k], e: lngs[items.length - 1 - k] };
}

/** El orden de las clases: Comprar, Ajustar, No conviene. */
// El gris va debajo de todo (tanda 6): los que le alcanzan quedan arriba.
const rangoClase = (c: ClaseCapa) => (c === "comprar" ? 0 : c === "ajustar" ? 1 : c === "no" ? 2 : 3);

// LO QUE NO CAMBIA AL MOVER EL MAPA, CALCULADO UNA VEZ (03-dic-2026, la fluidez del mapa): el orden de los deptos (antes se ordenaban
// los ~8 mil visibles con localeCompare en cada dibujo) y las celdas de lejos (fijas al mundo). Se guardan por lista de deptos: una lista
// nueva (otro filtro) se vuelve a calcular.
// Junto con cada orden va el lugar de cada depto en el mundo a zoom 0 (x, y alternados), para proyectarlo con una multiplicación.
type Ordenes = { medio: ItemCapa[]; cerca: ItemCapa[]; mundoMedio: Float64Array; mundoCerca: Float64Array };
const ORDENES = new WeakMap<readonly ItemCapa[], Ordenes>();
const mundoDe = (lista: readonly ItemCapa[]): Float64Array => {
  const m = new Float64Array(lista.length * 2);
  lista.forEach((it, i) => { const p = proyectar(it.lat, it.lng, 0); m[2 * i] = p.x; m[2 * i + 1] = p.y; });
  return m;
};
function ordenados(items: readonly ItemCapa[]): Ordenes {
  let o = ORDENES.get(items);
  if (!o) {
    // A media distancia: los rojos abajo y los azules arriba.
    const medio = [...items].sort((a, b) => rangoClase(b.clase) - rangoClase(a.clase) || a.id.localeCompare(b.id));
    // Cerca: Comprar, Ajustar y No conviene, y dentro de cada clase el de mejor puntaje primero.
    const cerca = [...items].sort((a, b) => rangoClase(a.clase) - rangoClase(b.clase) || (b.puntaje ?? -1) - (a.puntaje ?? -1) || a.id.localeCompare(b.id));
    o = { medio, cerca, mundoMedio: mundoDe(medio), mundoCerca: mundoDe(cerca) };
    ORDENES.set(items, o);
  }
  return o;
}

type CajaCentro = { x: number; y: number; w: number; h: number };
/** Las etiquetas puestas, en celdas de 64 px según su centro. `choca` responde lo mismo que preguntarle a cada puesta (mismo criterio:
 *  los centros más cerca que la mitad de la suma de los anchos y de los altos). Exportada para la prueba. */
export class GrillaEtiquetas {
  private celdas = new Map<number, CajaCentro[]>();
  private anchoMax = 0;
  private altoMax = 0;
  push(e: CajaCentro) {
    const k = Math.floor(e.x / 64) * 100003 + Math.floor(e.y / 64);
    const l = this.celdas.get(k);
    if (l) l.push(e); else this.celdas.set(k, [e]);
    if (e.w > this.anchoMax) this.anchoMax = e.w;
    if (e.h > this.altoMax) this.altoMax = e.h;
  }
  choca(e: CajaCentro): boolean {
    // Una puesta que choca tiene el centro a menos de (su ancho + el de e) / 2: basta mirar las celdas a esa distancia, con el ancho y el
    // alto más grandes que se han puesto.
    const rx = (this.anchoMax + e.w) / 2, ry = (this.altoMax + e.h) / 2;
    const i0 = Math.floor((e.x - rx) / 64), i1 = Math.floor((e.x + rx) / 64), j0 = Math.floor((e.y - ry) / 64), j1 = Math.floor((e.y + ry) / 64);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = this.celdas.get(i * 100003 + j);
      if (l) for (const q of l) if (Math.abs(q.x - e.x) * 2 < q.w + e.w && Math.abs(q.y - e.y) * 2 < q.h + e.h) return true;
    }
    return false;
  }
}
type Celda = { sLat: number; sLng: number; ids: string[]; uno: ItemCapa };
const CELDAS = new WeakMap<readonly ItemCapa[], Map<string, Celda[]>>();
function celdasLejos(items: readonly ItemCapa[], zoom: number, elegido: string | null): Celda[] {
  let porZoom = CELDAS.get(items);
  if (!porZoom) { porZoom = new Map(); CELDAS.set(items, porZoom); }
  const clave = `${zoom}|${elegido ?? ""}`;
  let lista = porZoom.get(clave);
  if (!lista) {
    const celdas = new Map<string, Celda>();
    for (const it of items) {
      if (it.id === elegido) continue;
      const w = proyectar(it.lat, it.lng, zoom);
      const k = `${Math.floor(w.x / CELDA_LEJOS_PX)}:${Math.floor(w.y / CELDA_LEJOS_PX)}`;
      const c = celdas.get(k);
      if (c) { c.sLat += it.lat; c.sLng += it.lng; c.ids.push(it.id); } else celdas.set(k, { sLat: it.lat, sLng: it.lng, ids: [it.id], uno: it });
    }
    lista = Array.from(celdas.values());
    porZoom.set(clave, lista);
  }
  return lista;
}

/** Qué se tocó en (x, y): lo de más arriba primero. null si nada. */
export function tocado(dibujos: readonly Dibujo[], x: number, y: number): Dibujo | null {
  for (let i = dibujos.length - 1; i >= 0; i--) {
    const d = dibujos[i];
    if (d.tipo === "etiqueta") {
      if (Math.abs(d.x - x) <= d.w / 2 + HOLGURA_TOQUE && Math.abs(d.y - y) <= d.h / 2 + HOLGURA_TOQUE) return d;
    } else {
      const r = (d.tipo === "grupo" ? d.r : d.r ?? RADIO_PUNTO) + HOLGURA_TOQUE;
      if ((d.x - x) ** 2 + (d.y - y) ** 2 <= r * r) return d;
    }
  }
  return null;
}
