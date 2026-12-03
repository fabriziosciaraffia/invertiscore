// ─────────────────────────────────────────────────────────────────────────────
// LA PROYECCIÓN PROPIA DEL MAPA (03-dic-2026, la fluidez del mapa). Pasar los ~19 mil deptos por fromLatLngToContainerPixel de Google
// se llevaba ~180 ms por dibujo (medido en el preview). Google usa Mercator, que en píxeles es lineal: con la escala y un punto de
// referencia, cada depto se proyecta con una cuenta (`proyectar(lat, lng, 0)` y una multiplicación).
//   · La escala sale de un tramo horizontal corto (nunca más de un cuarto de mundo) y es la misma en los dos ejes (Mercator no estira).
//   · El corrimiento sale del lugar que Google le da al punto de referencia (Santiago). Con el mundo entero a la vista (zoom 0 a 2) Google
//     lo repite, y la referencia deja la capa en la misma copia que usa el toque. Con las dos esquinas de lo que se ve, como era antes,
//     a zoom 0 la cuenta se corría cientos de píxeles (verificado en el preview el 03-dic-2026).
//   · `esquina`: dónde cae la esquina de arriba a la izquierda de lo que se ve, en píxeles de la capa de Google (ahí va el canvas).
// Pura: recibe la proyección de Google (o una de prueba) y la prueba el tier MAPA-CAPA-PEGADA.
// ─────────────────────────────────────────────────────────────────────────────
import { proyectar } from "./explorar";

export interface PuntoMapa { x: number; y: number }
export interface LatLngMapa { lat(): number; lng(): number }
/** Lo que se usa de la proyección de Google (MapCanvasProjection). */
export interface ProyeccionMapa {
  fromContainerPixelToLatLng(p: PuntoMapa): LatLngMapa | null;
  fromLatLngToContainerPixel(ll: LatLngMapa): PuntoMapa | null;
  fromLatLngToDivPixel(ll: LatLngMapa): PuntoMapa | null;
}
export interface EscalaMapa { ax: number; ay: number; mx: number; my: number; esquina: PuntoMapa }

export function escalaDeVista(
  proy: ProyeccionMapa, w: number, h: number, zoom: number,
  ref: { lat: number; lng: number },
  crear: { punto: (x: number, y: number) => PuntoMapa; latLng: (lat: number, lng: number) => LatLngMapa },
): EscalaMapa | null {
  if (w <= 0 || h <= 0) return null;
  const tramo = Math.max(1, Math.min(w, 64 * 2 ** zoom));
  const a = proy.fromContainerPixelToLatLng(crear.punto(0, h / 2)), b = proy.fromContainerPixelToLatLng(crear.punto(tramo, h / 2));
  if (!a || !b) return null;
  let dx = proyectar(b.lat(), b.lng(), 0).x - proyectar(a.lat(), a.lng(), 0).x;
  if (dx <= 0) dx += 256;
  const llRef = crear.latLng(ref.lat, ref.lng);
  const enVista = proy.fromLatLngToContainerPixel(llRef), enCapa = proy.fromLatLngToDivPixel(llRef);
  if (!enVista || !enCapa || !(dx > 0)) return null;
  const ax = tramo / dx, mundo = proyectar(ref.lat, ref.lng, 0);
  return { ax, ay: ax, mx: mundo.x - enVista.x / ax, my: mundo.y - enVista.y / ax, esquina: { x: enCapa.x - enVista.x, y: enCapa.y - enVista.y } };
}
