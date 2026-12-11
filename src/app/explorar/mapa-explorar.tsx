"use client";

// ─────────────────────────────────────────────────────────────────────────────
// EL MAPA DE EXPLORAR (23-oct-2026; como portal desde el 28-oct-2026; CON TODOS LOS DEPTOS desde el 25-nov-2026, láminas 5 y 8 del
// canvas «La asesoría en el mapa»): Google Maps con el estilo de Franco (map-styles.ts), cargado DESPUÉS del primer pintado (lo monta
// explorar-cliente.tsx por next/dynamic, con la página quieta).
// LOS PINES VAN EN UN CANVAS PROPIO sobre el mapa (25-nov-2026, aprobado por Fabrizio): ~19 mil usados con veredicto no caben en
// marcadores de Google (en zoom 15, más de 3 mil por pantalla). Qué se dibuja y qué se tocó vive en lib/explorar/capa-canvas.ts:
// lejos, grupos con número en tinta y puntos de color; cerca, la cifra de cada depto, y si dos chocan, la conserva el de mejor puntaje.
// Los colores salen de colores-pin.ts (Comprar azul, Ajustar ciruela, No conviene rojo). Tocar un grupo acerca; tocar un pin abre su
// tarjeta; tocar el mapa la cierra. Cuando LA PERSONA mueve el mapa (no el encuadre automático), avisa la caja para «Buscar en esta zona».
// EL CRÉDITO DE OPENSTREETMAP (25-nov-2026): el barrio o sector de la tarjeta sale de sus datos, y su licencia pide el crédito visible.
// EL ENLACE DE UN DEPTO COMPARTIDO (02-nov-2026): con `foco`, el primer encuadre se centra en el depto, de cerca (ZOOM_FOCO), una vez.
// LA VISTA SATELITAL (04-nov-2026; regla en lib/explorar/capa-mapa.ts): «Mapa | Satélite» junto al zoom.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadGoogleMaps } from "@/lib/loadGoogleMaps";
import { CAPA_MAPA_COPY, CAPAS_MAPA, guardarCapaMapa, leerCapaMapa, opcionesDeCapa, type CapaMapa } from "@/lib/explorar/capa-mapa";
import type { Caja } from "@/lib/explorar/portal";
import { cajaRecortada, componerCapa, RADIO_PUNTO, tocado, type Dibujo, type ItemCapa } from "@/lib/explorar/capa-canvas";
import { ESTILO_MARCAS, ESTILO_NUMERADOS } from "@/lib/asesoria/estilo-marcas";
import { M_POR_GRADO } from "@/lib/asesoria/tres";
import { cargarReferencias, componerReferencias, ESTILO_REFERENCIAS, LINEA_EN_NOMBRE, numeroDeLinea, textoSobreLinea, type DibujoReferencias, type Referencias } from "@/lib/explorar/capas-referencia";
import { dibujarEstacion } from "@/lib/explorar/marcador-estacion";
import { ANILLO_ELEGIDO_PX, ANILLO_PIN, ANILLO_PIN_PX, COLOR_GRIS, colorPin, type TemaPin } from "@/lib/explorar/colores-pin";
import { CREDITO_OSM } from "@/lib/explorar/lugar";
import { proyectar } from "@/lib/explorar/explorar";
import { escalaDeVista } from "@/lib/explorar/escala-mapa";

const ZOOM_MAX_ENCUADRE = 15;
/** EL TOPE AL ALEJARSE (03-dic-2026, decisión de Fabrizio): Franco cubre solo Santiago. Con zoom 10 entra todo el Gran Santiago (la caja
 *  de los 18.844 deptos, sin recortar, cabe desde 10,66 en un celular de 360 × 600 y desde 10,71 en un notebook de 1366 × 500) con algo
 *  de margen; más afuera se llegaba a ver el mundo repetido, donde tocar Santiago en otra copia elegía el grupo. */
const ZOOM_MIN_MAPA = 10;
/** EL CANVAS CON MARGEN (03-dic-2026, la fluidez del mapa): se pinta más grande que lo que se ve, con este margen a cada lado. Al arrastrar
 *  solo se corre; se vuelve a pintar al cambiar el zoom, al llegar al borde del margen o cuando cambian los datos. */
export const MARGEN_LIENZO_PX = 256;
/** El zoom con que se abre un depto compartido: de cuadra, con las cifras de los pines. */
export const ZOOM_FOCO = 16;
/** Desde este zoom cada pin dice su cifra (antes, grupos y puntos). */
export { ZOOM_CIFRAS as ZOOM_ETIQUETAS } from "@/lib/explorar/capa-canvas";
const TOPE_CARGA_MS = 12000;
const CENTRO_SANTIAGO = { lat: -33.4489, lng: -70.6393 };
/** Gran Santiago (las 25 comunas del mapa), para encuadrar antes de que lleguen los deptos. */
const CAJA_GRAN_SANTIAGO = { s: -33.62, w: -70.8, n: -33.34, e: -70.5 };
/** La letra de las cifras de los pines (la del sitio, Inter). */
const FUENTE_PIN = "700 12px Inter, system-ui, sans-serif";
const FUENTE_GRUPO = "700 12px Inter, system-ui, sans-serif";
/** Los grupos van en tinta, con su anillo blanco (lámina 5). */
const GRUPO = { fondo: "#141414", texto: "#FFFFFF" } as const;

/** El teléfono, para los controles del mapa: el mismo corte que explorar.css. */
const MEDIA_TELEFONO = "(max-width: 767px)";
const esTelefono = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(MEDIA_TELEFONO).matches;
const esClaro = () => typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "light";
const opcionesDe = (capa: CapaMapa) => opcionesDeCapa(capa, esClaro());
const temaPin = (): TemaPin => (esClaro() ? "claro" : "oscuro");

/** «Mapa | Satélite» (04-nov-2026): dos posiciones, con el estilo de las opciones de la casa (la elegida, rellena en tinta). En el PC,
 *  así. EN EL TELÉFONO (26-nov-2026, pedido de Fabrizio: ocupaba mucho), un botón redondo de 40 px con el ícono de capas, «Tipo de mapa»,
 *  que abre las dos opciones; se cierran al elegir una, al tocar fuera o con Escape (el foco vuelve al botón). Los dos van dibujados y el
 *  CSS muestra el que corresponde (explorar.css, bajo 768 px). */
export function ConmutadorCapa({ capa, alCambiar }: { capa: CapaMapa; alCambiar: (c: CapaMapa) => void }) {
  return (
    <>
      <div className="ex-capa" role="radiogroup" aria-label={CAPA_MAPA_COPY.grupo} data-explorar="capa-mapa">
        {CAPAS_MAPA.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={capa === c} className="ex-capa-op" data-capa={c} onClick={() => alCambiar(c)}>{CAPA_MAPA_COPY[c]}</button>
        ))}
      </div>
      <CapaMovil capa={capa} alCambiar={alCambiar} />
    </>
  );
}

function CapaMovil({ capa, alCambiar }: { capa: CapaMapa; alCambiar: (c: CapaMapa) => void }) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const cerrar = (devolverFoco: boolean) => { setAbierto(false); if (devolverFoco) boton.current?.focus(); };
  useEffect(() => {
    if (!abierto) return;
    // Al abrir, el foco va a la opción elegida (el teclado sigue con las flechas).
    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const fuera = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(true); } };
    document.addEventListener("pointerdown", fuera, true);
    document.addEventListener("keydown", tecla, true);
    return () => { document.removeEventListener("pointerdown", fuera, true); document.removeEventListener("keydown", tecla, true); };
  }, [abierto]);
  const flechas = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const ops = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const i = ops.indexOf(document.activeElement as HTMLButtonElement);
    ops[(i + (e.key === "ArrowDown" ? 1 : ops.length - 1)) % ops.length]?.focus();
  };
  return (
    <div className="ex-capa-movil" ref={raiz} data-explorar="capa-movil">
      <button ref={boton} type="button" className="ex-capa-boton" aria-label={CAPA_MAPA_COPY.boton} aria-haspopup="true" aria-expanded={abierto} aria-controls="ex-capa-menu" data-explorar="capa-boton" onClick={() => setAbierto((x) => !x)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5-10-5Z" /><path d="m2 13 10 5 10-5" /><path d="m2 17.5 10 5 10-5" /></svg>
      </button>
      {abierto && (
        <div ref={menu} id="ex-capa-menu" className="ex-capa-menu" role="radiogroup" aria-label={CAPA_MAPA_COPY.grupo} data-explorar="capa-menu" onKeyDown={flechas}>
          {CAPAS_MAPA.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={capa === c} className="ex-capa-op" data-capa={c} onClick={() => { alCambiar(c); cerrar(true); }}>{CAPA_MAPA_COPY[c]}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface MapaExplorarProps {
  /** Los deptos que se ven (ya filtrados, sin las clases apagadas), cada uno con su cifra. */
  items: ItemCapa[];
  seleccionado: string | null;
  /** Cambia cuando cambian los filtros (no la zona): el mapa se vuelve a encuadrar sobre los pines. */
  encuadre: string;
  /** Hay una zona aplicada: el mapa no se reencuadra (la persona eligió dónde mirar). */
  conZona: boolean;
  onSeleccionar: (avisoId: string) => void;
  /** Tocar el mapa (fuera de un pin): cierra la tarjeta. */
  onTocarMapa?: () => void;
  /** La persona movió el mapa: la caja a la vista. Desde el 26-nov-2026 nadie la usa («Buscar en esta zona» se fue: el mapa ya trae
   *  todos los deptos); queda opcional. */
  onMovido?: (caja: Caja) => void;
  /** «listo»: el mapa existe; «teselas»: ya dibujó sus teselas (el mapa quieto se puede ir); «fallo»: no cargó. */
  onEstado: (estado: "listo" | "teselas" | "fallo") => void;
  /** El punto donde centrarse en el próximo encuadre (el depto de un enlace compartido); `onFoco` avisa que se usó. */
  foco?: { lat: number; lng: number } | null;
  onFoco?: () => void;
  /** Los píxeles de abajo que tapa la hoja de la tarjeta en el teléfono (26-nov-2026): el pin elegido se corre arriba de ella. */
  tapaAbajo?: number;
  /** LA ASESORÍA (27-nov-2026, paso «Dónde»): dónde se tocó el mapa fuera de un pin (la comuna que se toca). */
  onTocarPunto?: (lat: number, lng: number) => void;
  /** Las comunas elegidas (rellenas) y los límites de todas (finos), dibujados con polígonos del mapa. */
  marcas?: MarcasMapa | null;
  /** Sin pines que mostrar (eligiendo comunas, lámina 04): los puntos donde encuadrar el mapa. No se dibujan. */
  encuadrarEn?: ReadonlyArray<{ lat: number; lng: number }> | null;
  /** Lo que tapa la hoja de la asesoría (abajo en el teléfono, a la derecha en el PC): el encuadre deja los pines en lo que se ve. */
  aire?: { abajo: number; derecha: number } | null;
  numerados?: readonly NumeradoMapa[] | null;
  /** COMPARAR EN EL MAPA (corrección del 9-dic, lámina 14b): los deptos marcados para comparar, en negro con su check y un anillo,
   *  encima de todo. Se tocan como cualquier pin. */
  marcados?: readonly string[] | null;
  /** LA BASE DE LA CONVERSACIÓN (parte 2; dibujo de la e1, lámina 10): el lugar de la vista que armó Franco. Una estación lleva su
   *  círculo punteado en azul con un relleno tenue; una comuna, su borde azul. */
  zona?: ZonaMapa | null;
  /** COMPARAR DOS COMUNAS (tanda 8, lámina 18a): las dos zonas juntas, cada una con su borde (el círculo, si es una estación) y un chip
   *  azul con su nombre; el mapa las encuadra a las dos. */
  zonas?: readonly ZonaMapa[] | null;
}
export interface ZonaMapa { tipo: "estacion" | "comuna"; nombre: string; lat: number; lng: number; radioM: number | null }
/** LA ZONA SIN DEPTOS SE ENCUADRA IGUAL (05-dic-2026, segunda pasada de Fabrizio, ajuste 8): con 0 deptos el mapa se alejaba a toda la
 *  ciudad. La caja de la zona: el círculo de la estación, o el borde de la comuna (sus anillos planos lat,lng,lat,lng…); sin el borde
 *  todavía, unos 2 km alrededor de su centro. Lo fija el tier FRANCO-BASE (§20). */
export function cajaDeZona(z: ZonaMapa, anillos: readonly (readonly number[])[] | null): { s: number; w: number; n: number; e: number } {
  if (z.tipo === "comuna" && anillos?.length) {
    let s = 90, n = -90, w = 180, e = -180;
    for (const a of anillos) for (let i = 0; i + 1 < a.length; i += 2) { s = Math.min(s, a[i]); n = Math.max(n, a[i]); w = Math.min(w, a[i + 1]); e = Math.max(e, a[i + 1]); }
    if (n > s && e > w) return { s, w, n, e };
  }
  const r = z.tipo === "estacion" && z.radioM ? z.radioM : 2000;
  const dLat = r / 111_320, dLng = r / (111_320 * Math.cos((z.lat * Math.PI) / 180));
  return { s: z.lat - dLat, w: z.lng - dLng, n: z.lat + dLat, e: z.lng + dLng };
}
/** Los puntos de un círculo de `radioM` metros alrededor de un punto (para la línea punteada; el círculo nativo no se puntea). */
function puntosCirculo(lat: number, lng: number, radioM: number, n = 72): Array<{ lat: number; lng: number }> {
  const dLat = radioM / M_POR_GRADO, dLng = radioM / (M_POR_GRADO * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2; return { lat: lat + dLat * Math.sin(a), lng: lng + dLng * Math.cos(a) }; });
}

/** `conteos` (lámina 04, 02-dic-2026): cuántos deptos le alcanzan en cada comuna, escrito sobre ella («ÑUÑOA · 51»). */
export interface MarcasMapa { comunas: readonly string[]; todas: boolean; conteos?: Readonly<Record<string, number>> }
/** LOS 3 MEJORES (lámina 07): pines numerados; el activo negro y grande, los otros azules; el resto de los deptos, puntos tenues. */
export type NumeradoMapa = { id: string; n: number; activo: boolean };

/** Dibuja la capa en el canvas: puntos, grupos y cifras, con los colores de su clase y del tema. */
/** LAS CAPAS DE REFERENCIA (26-nov-2026, entrega 2 › B y C): debajo de los pines. Los límites de comuna en un solo trazo y tenue
 *  (los bordes compartidos no se oscurecen al repetirse); cada línea de Metro en UN trazo, con su color original y sin transparencia;
 *  las estaciones con su marcador (marcador-estacion.ts); los nombres con un halo para leerse sobre el mapa, y el de cada estación
 *  seguido de un círculo por cada una de sus líneas. */
function pintarReferencias(ctx: CanvasRenderingContext2D, d: DibujoReferencias, claro: boolean, logo: HTMLImageElement | null, capa: "fondo" | "estaciones") {
  relojSonda?.(`ref-${capa}<`);
  try { pintarReferenciasCuerpo(ctx, d, claro, logo, capa); } finally { relojSonda?.(`ref-${capa}>`); }
}
/** El desglose de la sonda de medición (solo con ?medir-mapa=1): anota cuándo empieza y termina cada parte del dibujo. */
let relojSonda: ((k: string) => void) | null = null;
function pintarReferenciasCuerpo(ctx: CanvasRenderingContext2D, d: DibujoReferencias, claro: boolean, logo: HTMLImageElement | null, capa: "fondo" | "estaciones") {
  const tema = claro ? "claro" : "oscuro";
  // EN DOS CAPAS (26-nov-2026, centro saturado): el fondo (límites, líneas, nombres de comuna) va debajo de todos los pines; las
  // estaciones (logos y nombres) van encima de los puntos chicos y debajo de las etiquetas con precio y de los grupos.
  if (capa === "estaciones") { pintarEstaciones(ctx, d, tema, logo, claro); return; }
  const trazo = (anillos: ReadonlyArray<ReadonlyArray<readonly [number, number]>>, cerrar: boolean) => {
    ctx.beginPath();
    for (const a of anillos) { a.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y))); if (cerrar) ctx.closePath(); }
  };
  if (d.limites.length) {
    trazo(d.limites, true);
    ctx.lineWidth = ESTILO_REFERENCIAS.limite.ancho; ctx.strokeStyle = ESTILO_REFERENCIAS.limite[tema]; ctx.lineJoin = "round";
    ctx.stroke();
  }
  if (d.lineas.length) {
    ctx.lineWidth = d.anchoLinea; ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const l of d.lineas) { trazo([l.eje], false); ctx.strokeStyle = l.color; ctx.stroke(); }
  }
  for (const n of d.nombres) if (n.tipo === "comuna") pintarNombre(ctx, n, tema);
}

function pintarEstaciones(ctx: CanvasRenderingContext2D, d: DibujoReferencias, tema: "claro" | "oscuro", logo: HTMLImageElement | null, claro: boolean) {
  for (const s of d.estaciones) dibujarEstacion(ctx, s.x, s.y, logo, claro);
  for (const n of d.nombres) if (n.tipo === "estacion") pintarNombre(ctx, n, tema);
}

/** Las comunas que llevan número (lámina 04, v2.1): su nombre sale de las referencias y queda anotado dónde iba (al centro), para que
 *  el número lo reemplace en ese mismo lugar. */
function cederNombresAlNumero(dRef: DibujoReferencias, conteos: Readonly<Record<string, number>> | null, ancho: (t: string) => number, lugarNombre: Map<string, { x: number; y: number }>) {
  if (!conteos) return;
  const llevan = new Set(Object.keys(conteos).filter((c) => conteos[c] > 0).map((c) => c.toLocaleUpperCase("es-CL")));
  for (const nm of dRef.nombres) if (nm.tipo === "comuna" && llevan.has(nm.texto)) lugarNombre.set(nm.texto, { x: nm.x + ancho(nm.texto) / 2, y: nm.y });
  dRef.nombres = dRef.nombres.filter((nm) => !(nm.tipo === "comuna" && llevan.has(nm.texto)));
}

function pintarNombre(ctx: CanvasRenderingContext2D, n: DibujoReferencias["nombres"][number], tema: "claro" | "oscuro") {
  const e = n.tipo === "comuna" ? ESTILO_REFERENCIAS.nombreComuna : ESTILO_REFERENCIAS.nombreEstacion;
  ctx.font = e.fuente; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.lineWidth = 3; ctx.strokeStyle = e.halo[tema]; ctx.strokeText(n.texto, n.x, n.y);
  ctx.fillStyle = e[tema]; ctx.fillText(n.texto, n.x, n.y);
  if (!n.lineas?.length) return;
  // Las líneas de la estación: un círculo por línea con su número, después del nombre.
  const r = LINEA_EN_NOMBRE.radio;
  let cx = n.x + ctx.measureText(n.texto).width + LINEA_EN_NOMBRE.aireTexto + r;
  ctx.textAlign = "center";
  for (const l of n.lineas) {
    ctx.beginPath(); ctx.arc(cx, n.y, r, 0, Math.PI * 2); ctx.fillStyle = l.color; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = e.halo[tema]; ctx.stroke();
    const num = numeroDeLinea(l.ref);
    ctx.font = num.length > 1 ? LINEA_EN_NOMBRE.fuenteLarga : LINEA_EN_NOMBRE.fuente;
    ctx.fillStyle = textoSobreLinea(l.ref); ctx.fillText(num, cx, n.y + 0.5);
    cx += 2 * r + LINEA_EN_NOMBRE.separacion;
  }
}

/** Un punto chico que va debajo de las estaciones (el elegido no: va arriba). */
const esPuntoDeFondo = (d: Dibujo): boolean => d.tipo === "punto" && !d.elegido;

function pintar(ctx: CanvasRenderingContext2D, dibujos: readonly Dibujo[], tema: TemaPin) {
  relojSonda?.("pintar<");
  const circulo = (x: number, y: number, r: number, fondo: string, anillo: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r + anillo, 0, Math.PI * 2);
    ctx.fillStyle = ANILLO_PIN;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fondo;
    ctx.fill();
  };
  for (const d of dibujos) {
    if (d.tipo === "punto") {
      circulo(d.x, d.y, d.r ?? RADIO_PUNTO, d.clase === "gris" ? COLOR_GRIS[tema].punto : colorPin(d.clase, tema).fondo, d.r ? 1.5 : ANILLO_PIN_PX);
    } else if (d.tipo === "grupo") {
      ctx.shadowColor = "rgba(20,20,20,0.25)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      circulo(d.x, d.y, d.r - ANILLO_PIN_PX, GRUPO.fondo, ANILLO_PIN_PX);
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = GRUPO.texto;
      ctx.font = FUENTE_GRUPO;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(d.texto, d.x, d.y + 0.5);
    } else {
      // El gris del perfil (lámina 17): blanco con borde y texto grises; elegido, el borde en tinta (lámina 17a).
      const gris = d.clase === "gris" ? COLOR_GRIS[tema] : null;
      const c = d.clase === "gris" ? COLOR_GRIS[tema] : colorPin(d.clase, tema);
      const anillo = d.elegido && !gris ? ANILLO_ELEGIDO_PX : 0;
      const w = d.w + anillo * 2, h = d.h + anillo * 2, x = d.x - w / 2, y = d.y - h / 2, r = h / 2;
      ctx.shadowColor = "rgba(20,20,20,0.25)"; ctx.shadowBlur = d.elegido ? 10 : 6; ctx.shadowOffsetY = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fillStyle = d.elegido ? ANILLO_PIN : c.fondo;
      ctx.fill();
      ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      if (gris) {
        ctx.beginPath(); ctx.roundRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75);
        ctx.lineWidth = d.elegido ? 2 : 1.5; ctx.strokeStyle = d.elegido ? gris.elegido : gris.borde; ctx.stroke();
      }
      if (d.elegido && !gris) {
        ctx.beginPath();
        ctx.roundRect(x + anillo, y + anillo, d.w, d.h, d.h / 2);
        ctx.fillStyle = c.fondo;
        ctx.fill();
      }
      ctx.fillStyle = gris && d.elegido ? gris.elegido : c.texto;
      ctx.font = FUENTE_PIN;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(d.texto, d.x, d.y + 0.5);
    }
  }
  relojSonda?.("pintar>");
}

/** El margen del encuadre: 24 px, o, con la hoja de la asesoría encima, lo que tapa (los pines quedan en lo que se ve; 27-nov-2026).
 *  E16 (segunda vuelta): en el teléfono la franja sobre la hoja mide ~150 px; con 64 arriba y 24 abajo quedaban ~60 para los pines y el
 *  mapa se alejaba hasta mostrar tres grupos. Arriba, lo justo bajo la pastilla (52); a los lados 12; sobre la hoja, 8. */
export const margenDeEncuadre = (a: { abajo: number; derecha: number } | null): number | { top: number; left: number; right: number; bottom: number } =>
  a ? { top: 52, left: 12, right: 12 + a.derecha, bottom: 8 + a.abajo } : 24;

/** Los deptos que no son de los 3 mejores: puntos de 22 px en azul tenue (lámina 07). */
const TENUE_TRES = ESTILO_NUMERADOS.tenue;
const RADIO_TENUE = 11;
/** Lo de arriba que tapa el contador plegado, en el teléfono: el pin elegido no se corre debajo de él. */
const TAPA_ARRIBA_PX = 72;
/** El aire entre el pin elegido y el borde de la hoja. */
const AIRE_PIN_PX = 28;
/** Cuántos movimientos del mapa se revisa que el pin elegido quede a la vista. */
const INTENTOS_VISIBLE = 3;

export default function MapaExplorar({ items, seleccionado, encuadre, conZona, onSeleccionar, onTocarMapa, onMovido, onEstado, foco = null, onFoco, tapaAbajo = 0, onTocarPunto, marcas = null, aire = null, numerados = null, encuadrarEn = null, zona = null, zonas = null, marcados = null }: MapaExplorarProps) {
  const divRef = useRef<HTMLDivElement>(null);
  const lienzoRef = useRef<HTMLCanvasElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const proyRef = useRef<any>(null);
  const itemsRef = useRef(items);
  const selRef = useRef(seleccionado);
  const dibujosRef = useRef<Dibujo[]>([]);
  const cb = useRef({ onSeleccionar, onTocarMapa, onMovido, onEstado, onFoco, onTocarPunto });
  const focoRef = useRef(foco);
  const aireRef = useRef(aire);
  aireRef.current = aire;
  const numeradosRef = useRef(numerados);
  const encuadrarEnRef = useRef(encuadrarEn);
  encuadrarEnRef.current = encuadrarEn;
  const zonaRef = useRef(zona);
  zonaRef.current = zona;
  numeradosRef.current = numerados;
  const marcadosRef = useRef(marcados);
  marcadosRef.current = marcados;
  const conteosRef = useRef(marcas?.conteos ?? null);
  conteosRef.current = marcas?.conteos ?? null;
  const elegidasRef = useRef<ReadonlySet<string>>(new Set());
  elegidasRef.current = new Set(marcas?.comunas ?? []);
  itemsRef.current = items; selRef.current = seleccionado; focoRef.current = foco;
  cb.current = { onSeleccionar, onTocarMapa, onMovido, onEstado, onFoco, onTocarPunto };
  const dibujarRef = useRef<() => void>(() => {});
  const revisionRef = useRef<HTMLSpanElement>(null);
  // Las capas de referencia (comunas y Metro): vacías hasta que se piden, después del primer dibujo con pines.
  const refsRef = useRef<Referencias>({ comunas: null, metro: null, logo: null });
  const refsPedidas = useRef(false);
  // EL PIN ELEGIDO, ARRIBA DE LA HOJA (26-nov-2026): en el teléfono la tarjeta es una hoja abajo; si el pin queda debajo de ella (o debajo
  // del contador), el mapa se corre solo hasta dejarlo en el medio de lo que se ve. «ok»: ya se ve; «corrido»: se movió; «espera»: el
  // mapa todavía no tiene proyección.
  const tapaRef = useRef(tapaAbajo);
  tapaRef.current = tapaAbajo;
  const pendienteVisible = useRef(0);
  const asegurarVisible = (): "ok" | "corrido" | "espera" => {
    const map = mapRef.current, proy = proyRef.current?.getProjection?.(), div = divRef.current;
    const p = selRef.current ? itemsRef.current.find((x) => x.id === selRef.current) : null;
    if (!p || !tapaRef.current) return "ok";
    if (!map || !proy || !div) return "espera";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (window as any).google;
    const px = proy.fromLatLngToContainerPixel(new g.maps.LatLng(p.lat, p.lng));
    const arriba = TAPA_ARRIBA_PX, abajo = div.clientHeight - tapaRef.current - AIRE_PIN_PX;
    if (!px || abajo <= arriba || (px.y <= abajo && px.y >= arriba)) return "ok";
    propio.current = true;
    map.panBy(0, Math.round(px.y - (arriba + abajo) / 2));
    return "corrido";
  };
  const encuadrarRef = useRef<() => void>(() => {});
  // Los movimientos que hace el propio mapa (encuadrar, acercar a un grupo) no son «la persona movió el mapa».
  const propio = useRef(false);
  const tocadoRef = useRef(false);
  const [capa, setCapa] = useState<CapaMapa>("mapa");
  const capaRef = useRef(capa);
  capaRef.current = capa;
  const [control, setControl] = useState<HTMLDivElement | null>(null);
  const almacenLocal = (): Storage | null => { try { return window.localStorage; } catch { return null; } };
  useEffect(() => { const c = leerCapaMapa(almacenLocal()); if (c !== "mapa") setCapa(c); }, []);
  const cambiarCapa = (c: CapaMapa) => { setCapa(c); guardarCapaMapa(almacenLocal(), c); };

  useEffect(() => {
    let cancelado = false;
    let cuadro = 0;
    let quitarAncho = () => {};
    const tope = window.setTimeout(() => { if (!mapRef.current) cb.current.onEstado("fallo"); }, TOPE_CARGA_MS);
    loadGoogleMaps().then(() => {
      if (cancelado || !divRef.current) return;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const g = (window as any).google;
      if (!g?.maps?.Map) { cb.current.onEstado("fallo"); return; }
      window.clearTimeout(tope);
      const map = new g.maps.Map(divRef.current, {
        center: CENTRO_SANTIAGO, zoom: 11, minZoom: ZOOM_MIN_MAPA, disableDefaultUI: true, zoomControl: !esTelefono(), zoomControlOptions: { position: g.maps.ControlPosition.RIGHT_CENTER }, clickableIcons: false,
        // SIN STREET VIEW NI PANTALLA COMPLETA (26-nov-2026), en el teléfono y en el PC: apagados de forma explícita, en el mapa y en la
        // vista de calle que Google le monta adentro (su botón de pantalla completa vivía escondido en el DOM).
        streetViewControl: false, fullscreenControl: false, mapTypeControl: false,
        gestureHandling: "greedy", ...opcionesDe(capaRef.current),
      });
      map.getStreetView()?.setOptions({ fullscreenControl: false, addressControl: false, enableCloseButton: false });
      // SIN ZOOM EN EL TELÉFONO (26-nov-2026): bajo 768 px se acerca con dos dedos; en el PC quedan el más y el menos. Sigue al ancho.
      const telefono = window.matchMedia(MEDIA_TELEFONO);
      const alCambiarAncho = () => map.setOptions({ zoomControl: !telefono.matches });
      telefono.addEventListener("change", alCambiarAncho);
      quitarAncho = () => telefono.removeEventListener("change", alCambiarAncho);
      mapRef.current = map;
      const ctl = document.createElement("div");
      ctl.className = "ex-capa-ctl";
      // En el teléfono, las capas son un botón redondo abajo a la derecha, sobre el de Franco (asesoría e2, lámina MovilLimpio).
      map.controls[telefono.matches ? g.maps.ControlPosition.RIGHT_BOTTOM : g.maps.ControlPosition.RIGHT_CENTER].push(ctl);
      setControl(ctl);
      // EL CANVAS VIVE EN UNA CAPA DEL MAPA (overlayLayer), debajo de los controles de Google: un pin nunca tapa el zoom ni «Mapa |
      // Satélite». Cada dibujo lo pone sobre lo que se ve; al arrastrar se mueve con el mapa sin redibujar.
      const lienzo = document.createElement("canvas");
      lienzo.className = "ex-lienzo";
      lienzo.setAttribute("data-explorar", "lienzo");
      lienzo.setAttribute("aria-hidden", "true");
      lienzoRef.current = lienzo;
      const ov = new g.maps.OverlayView();
      // LA SONDA DE MEDICIÓN (03-dic-2026, el salto de las capas al mover el mapa): solo con «?medir-mapa=1» en la dirección. Anota cuándo
      // pide dibujo Google y cuánto tarda cada dibujo, y deja a mano el mapa y los dibujos para medir si la capa va pegada al mapa.
      const sonda = new URLSearchParams(window.location.search).has("medir-mapa")
        ? { draws: [] as number[], pintados: [] as Array<[number, number]>, ultimos: [] as Array<[number, number]>, cuadros: [] as number[], corridos: 0, fases: [] as Array<Array<[string, number]>>, items: () => itemsRef.current, map, proy: () => ov.getProjection?.(), lienzo, div: divRef.current, dibujos: () => dibujosRef.current }
        : null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (sonda) (window as any).__medirMapa = sonda;
      // El marcador en pantalla de la sonda, para medir en un teléfono sin consola: dibujos por segundo (mientras el mapa se mueve, son los
      // cuadros por segundo de la capa) y cuánto tarda cada dibujo, en el último segundo y en el último segundo con movimiento.
      let marcador: number | null = null;
      if (sonda) {
        const caja = document.createElement("div");
        caja.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:9999;background:Canvas;color:CanvasText;font:11px/1.4 var(--font-ui),sans-serif;padding:6px 8px;border:1px solid GrayText;border-radius:8px;pointer-events:none;white-space:pre";
        document.body.appendChild(caja);
        let enMovimiento = "—";
        // Cuadros: las veces que Google movió el mapa en ese segundo (con el canvas con margen, la mayoría solo corre el canvas).
        // Dibujos: los completos, con lo que tardó cada uno.
        const linea = (cuadros: number, a: Array<[number, number]>) => { const ms = a.map((x) => x[1]); return `${cuadros} cuadros/s · ${a.length} dibujos · prom ${(ms.reduce((x, y) => x + y, 0) / (ms.length || 1)).toFixed(1)} ms · máx ${ms.length ? Math.max(...ms).toFixed(1) : "0"} ms`; };
        marcador = window.setInterval(() => {
          const ya = performance.now();
          const seg = sonda.ultimos.filter((x) => x[0] > ya - 1000), cuadros = sonda.cuadros.filter((x) => x > ya - 1000).length;
          if (cuadros >= 5) enMovimiento = linea(cuadros, seg);
          caja.textContent = `ahora: ${linea(cuadros, seg)}\nmoviendo: ${enMovimiento}`;
        }, 250);
        caja.dataset.medirMapa = "marcador";
      }
      ov.onAdd = () => { ov.getPanes()?.overlayLayer.appendChild(lienzo); };
      // PEGADA AL MAPA (03-dic-2026): Google llama a draw en el mismo cuadro en que movió el mapa, así que el dibujo se hace AHÍ, no en el
      // cuadro siguiente (eso dejaba la capa atrás y después saltaba). Si había un dibujo pedido por un cambio de datos, este lo cubre.
      // CON MARGEN: si el zoom es el mismo y lo que se ve sigue dentro de lo pintado, el canvas solo se corre (correrLienzo); si no, se pinta.
      ov.draw = () => { if (sonda) { const ya = performance.now(); if (sonda.draws.length < 5000) sonda.draws.push(ya); sonda.cuadros.push(ya); if (sonda.cuadros.length > 400) sonda.cuadros.splice(0, 200); } const pendiente = cuadro !== 0; if (cuadro) { window.cancelAnimationFrame(cuadro); cuadro = 0; } if (pendiente || !correrLienzo()) pintarYa(); else if (sonda) sonda.corridos++; };
      ov.onRemove = () => { lienzo.remove(); if (marcador != null) { window.clearInterval(marcador); document.querySelector("[data-medir-mapa=marcador]")?.remove(); } };
      proyRef.current = ov;

      // LA PROYECCIÓN PROPIA (03-dic-2026, la fluidez del mapa): la escala y un punto de referencia (Santiago) en vez de pasar cada depto
      // por Google; la cuenta y sus razones, en escala-mapa.ts.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const escalaDe = (proy: any, w: number, h: number) => escalaDeVista(proy, w, h, map.getZoom() ?? 0, CENTRO_SANTIAGO, { punto: (x, y) => new g.maps.Point(x, y), latLng: (lat, lng) => new g.maps.LatLng(lat, lng) });
      // Lo pintado: la escala, dónde cae en el mundo el borde del canvas y qué parte cubre. `origen`: dónde está hoy la esquina del canvas,
      // en píxeles de lo que se ve (el toque resta eso para comparar con los dibujos, que quedaron en píxeles del canvas).
      const anchosPin = new Map<string, number>();
      let pintada: { ax: number; ay: number; ox: number; oy: number; wc: number; hc: number; w: number; h: number; margen: number } | null = null;
      let origen = { x: 0, y: 0 };
      const mismaEscala = (a: number, b: number) => Math.abs(a / b - 1) < 1e-7;
      const correrLienzo = (): boolean => {
        const lienzo = lienzoRef.current, div = divRef.current, proy = ov.getProjection?.();
        if (!pintada || !lienzo || !div || !proy) return false;
        const w = div.clientWidth, h = div.clientHeight;
        if (w !== pintada.w || h !== pintada.h) return false;
        const esc = escalaDe(proy, w, h);
        if (!esc || !mismaEscala(esc.ax, pintada.ax) || !mismaEscala(esc.ay, pintada.ay)) return false;
        const ox = esc.ax * (pintada.ox - esc.mx), oy = esc.ay * (pintada.oy - esc.my);
        if (ox > 0.5 || oy > 0.5 || ox + pintada.wc < w - 0.5 || oy + pintada.hc < h - 0.5) return false;
        const esquina = esc.esquina;
        lienzo.style.left = `${esquina.x + ox}px`; lienzo.style.top = `${esquina.y + oy}px`;
        origen = { x: ox, y: oy };
        return true;
      };

      // EL DIBUJO: un cuadro por vez (el mapa avisa muchas veces por segundo mientras se arrastra).
      const pintarYa = () => {
        const t0 = performance.now();
        const marcas: Array<[string, number]> = [];
        if (sonda) relojSonda = (k) => { marcas.push([k, performance.now() - t0]); };
        try { pintarCuerpo(); } finally { relojSonda = null; }
        if (sonda && sonda.fases.length < 3000) { marcas.push(["fin", performance.now() - t0], ["n", dibujosRef.current.length], ["zoom", map.getZoom() ?? 0]); sonda.fases.push(marcas); }
        if (sonda) {
          const fila: [number, number] = [t0, performance.now() - t0];
          if (sonda.pintados.length < 5000) sonda.pintados.push(fila);
          sonda.ultimos.push(fila);
          if (sonda.ultimos.length > 400) sonda.ultimos.splice(0, 200);
        }
      };
      const pintarCuerpo = () => {
        const lienzo = lienzoRef.current, div = divRef.current, proy = ov.getProjection?.();
        const zoom = map.getZoom();
        if (!lienzo || !div || !proy || zoom == null) return;
        const w = div.clientWidth, h = div.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
        const esc = escalaDe(proy, w, h);
        if (!esc) return;
        // Mientras el zoom cambia (otra escala que la del dibujo anterior) se pinta solo lo que se ve: cada cuadro es otra escala. Al quedar
        // quieto (idle) se vuelve a pintar con margen.
        const margen = pintada && (!mismaEscala(esc.ax, pintada.ax) || !mismaEscala(esc.ay, pintada.ay)) ? 0 : MARGEN_LIENZO_PX;
        const wc = w + 2 * MARGEN_LIENZO_PX, hc = h + 2 * MARGEN_LIENZO_PX;
        if (lienzo.width !== Math.round(wc * dpr) || lienzo.height !== Math.round(hc * dpr)) {
          lienzo.width = Math.round(wc * dpr); lienzo.height = Math.round(hc * dpr);
          lienzo.style.width = `${wc}px`; lienzo.style.height = `${hc}px`;
        }
        // La esquina de arriba a la izquierda de lo que se ve, en píxeles de la capa, menos el margen: ahí va el canvas.
        const esquina = esc.esquina;
        lienzo.style.left = `${esquina.x - margen}px`; lienzo.style.top = `${esquina.y - margen}px`;
        // Todo lo que sigue va en píxeles del canvas: los de lo que se ve, corridos por el margen.
        const aPixel = (lat: number, lng: number) => { const m = proyectar(lat, lng, 0); return { x: esc.ax * (m.x - esc.mx) + margen, y: esc.ay * (m.y - esc.my) + margen }; };
        const vista = { w: w + 2 * margen, h: h + 2 * margen };
        pintada = { ax: esc.ax, ay: esc.ay, ox: esc.mx - margen / esc.ax, oy: esc.my - margen / esc.ay, wc: vista.w, hc: vista.h, w, h, margen };
        origen = { x: -margen, y: -margen };
        const ctx = lienzo.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, wc, hc);
        ctx.font = FUENTE_PIN;
        // Los anchos de las cifras se guardan entre dibujos (medir ~2 mil textos por dibujo se llevaba varios ms), pero solo con las fuentes
        // ya cargadas: un ancho medido con la fuente de reemplazo dejaría las etiquetas de otro tamaño.
        const fuentesListas = typeof document !== "undefined" && document.fonts?.status === "loaded";
        const anchos = fuentesListas ? anchosPin : new Map<string, number>();
        const ancho = (t: string) => { let a = anchos.get(t); if (a == null) { a = ctx.measureText(t).width; anchos.set(t, a); } return a; };
        const dibujos = componerCapa(itemsRef.current, {
          zoom, elegido: selRef.current, ancho, vista, aPixel, lineal: { ax: esc.ax, ay: esc.ay, mx: esc.mx, my: esc.my, dx: margen, dy: margen },
        });
        relojSonda?.("componer");
        // LAS CAPAS DE REFERENCIA, DEBAJO DE LOS PINES (26-nov-2026): se componen con los pines ya puestos (sus nombres les ceden el lugar)
        // y se piden recién después del primer dibujo con pines. No entran en el toque: `tocado` solo mira los dibujos de los pines.
        const refs = refsRef.current;
        let dRefPintar: DibujoReferencias | null = null;
        // Dónde quedó el nombre de cada comuna que lleva número (v2.1, punto 5): el número lo REEMPLAZA en el mismo lugar, en vez de
        // montarse encima o debajo.
        const lugarNombre = new Map<string, { x: number; y: number }>();
        if (refs.comunas || refs.metro) {
          const medidas = new Map<string, number>();
          const anchoRef = (t: string, tipo: "comuna" | "estacion") => { const k = `${tipo}|${t}`; let a = medidas.get(k); if (a == null) { ctx.font = tipo === "comuna" ? ESTILO_REFERENCIAS.nombreComuna.fuente : ESTILO_REFERENCIAS.nombreEstacion.fuente; a = ctx.measureText(t).width; medidas.set(k, a); } return a; };
          const dRef = componerReferencias(refs, { zoom, telefono: esTelefono(), vista, ocupados: dibujos, ancho: anchoRef, aPixel });
          cederNombresAlNumero(dRef, conteosRef.current, (t) => anchoRef(t, "comuna"), lugarNombre);
          pintarReferencias(ctx, dRef, esClaro(), refs.logo, "fondo");
          dRefPintar = dRef;
          // Para la revisión sin mirar el canvas: cuánto dibuja cada capa (límites, líneas, estaciones, nombres) y si el logo cargó.
          revisionRef.current?.setAttribute("data-referencias", `${dRef.limites.length},${dRef.lineas.length},${dRef.estaciones.length},${dRef.nombres.length},${refs.logo ? "logo" : "sin-logo"}`);
        } else if ((dibujos.length > 0 || conteosRef.current) && !refsPedidas.current) {
          refsPedidas.current = true;
          window.setTimeout(() => { void cargarReferencias().then((r) => { refsRef.current = r; dibujarRef.current(); }); }, 0);
        }
        const aP = aPixel;
        const nums = numeradosRef.current;
        if (nums?.length) {
          // LOS 3 MEJORES: los demás deptos como puntos tenues, encima los tres con su número (el toque los reconoce como pines).
          const ids = new Set(nums.map((x) => x.id));
          ctx.fillStyle = TENUE_TRES;
          for (const d of dibujos) {
            if (d.tipo !== "grupo" && ids.has(d.id)) continue;
            ctx.beginPath(); ctx.arc(d.x, d.y, RADIO_TENUE, 0, Math.PI * 2); ctx.fill();
          }
          const puestos: Dibujo[] = [];
          for (const x of [...nums].sort((a, b) => Number(a.activo) - Number(b.activo))) {
            const it = itemsRef.current.find((y) => y.id === x.id);
            if (!it) continue;
            const q = aP(it.lat, it.lng), r = x.activo ? 24 : 19;
            ctx.shadowColor = "rgba(20,20,20,0.25)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
            ctx.beginPath(); ctx.arc(q.x, q.y, r + 2, 0, Math.PI * 2); ctx.fillStyle = ESTILO_NUMERADOS.borde; ctx.fill();
            ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
            ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fillStyle = x.activo ? ESTILO_NUMERADOS.activo : ESTILO_NUMERADOS.otro; ctx.fill();
            ctx.fillStyle = ESTILO_NUMERADOS.numero; ctx.font = x.activo ? "700 18px Inter, system-ui, sans-serif" : "700 15px Inter, system-ui, sans-serif";
            ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(x.n), q.x, q.y + 0.5);
            puestos.push({ tipo: "punto", x: q.x, y: q.y, id: x.id, clase: it.clase, elegido: false, r });
          }
          dibujosRef.current = puestos;
          revisionRef.current?.setAttribute("data-numerados", nums.map((x) => `${x.n}${x.activo ? "*" : ""}`).join(","));
          return;
        }
        revisionRef.current?.setAttribute("data-numerados", "");
        dibujosRef.current = dibujos;
        // Los puntos chicos, después las estaciones encima de ellos, y arriba de todo las etiquetas con precio y los grupos (el elegido
        // también arriba). El toque sigue mirando solo los pines: un toque sobre un logo llega al pin que esté debajo.
        pintar(ctx, dibujos.filter(esPuntoDeFondo), temaPin());
        if (dRefPintar) pintarReferencias(ctx, dRefPintar, esClaro(), refsRef.current.logo, "estaciones");
        pintar(ctx, dibujos.filter((d) => !esPuntoDeFondo(d)), temaPin());
        // LOS MARCADOS PARA COMPARAR (lámina 14b): en la tinta de los grupos (GRUPO, los únicos colores propios del archivo), con su check y
        // un anillo blanco y tinta, arriba de todo y tocables.
        const marc = marcadosRef.current;
        if (marc?.length) {
          const extra: Dibujo[] = [];
          for (const id of marc) {
            const it = itemsRef.current.find((y) => y.id === id);
            if (!it) continue;
            const q = aP(it.lat, it.lng), t = `✓ ${it.texto}`;
            ctx.font = FUENTE_PIN;
            const wm = Math.ceil(ctx.measureText(t).width) + 20, hm = 30;
            const x0 = q.x - wm / 2, y0 = q.y - hm / 2;
            ctx.beginPath(); ctx.roundRect(x0 - 5, y0 - 5, wm + 10, hm + 10, (hm + 10) / 2); ctx.fillStyle = GRUPO.fondo; ctx.fill();
            ctx.beginPath(); ctx.roundRect(x0 - 3, y0 - 3, wm + 6, hm + 6, (hm + 6) / 2); ctx.fillStyle = GRUPO.texto; ctx.fill();
            ctx.beginPath(); ctx.roundRect(x0, y0, wm, hm, hm / 2); ctx.fillStyle = GRUPO.fondo; ctx.fill();
            ctx.fillStyle = GRUPO.texto; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t, q.x, q.y + 0.5);
            extra.push({ tipo: "etiqueta", x: q.x, y: q.y, w: wm + 10, h: hm + 10, id: it.id, clase: it.clase, texto: t, elegido: false });
          }
          dibujosRef.current = [...dibujos, ...extra];
          revisionRef.current?.setAttribute("data-marcados", extra.map((d) => (d.tipo === "etiqueta" ? d.id : "")).join(","));
        } else revisionRef.current?.setAttribute("data-marcados", "");
        // Para la revisión sin mirar el canvas: dónde quedó el pin elegido (alto en píxeles del contenedor del mapa).
        const elegido = dibujos.find((d) => d.tipo !== "grupo" && d.elegido);
        revisionRef.current?.setAttribute("data-elegido-y", elegido ? String(Math.round(elegido.y - margen)) : ""); revisionRef.current?.setAttribute("data-zoom", String(zoom));
        // Cuántos se dibujaron y entre qué altos (la revisión de que el encuadre deja los pines en la franja que se ve, 27-nov-2026).
        const conteos = conteosRef.current;
        if (conteos && refs.comunas) {
          // LÁMINA 04: cuántos le alcanzan en CADA comuna, visible antes de tocarla (v2.1, punto 5), en el lugar de su nombre: la elegida
          // en azul, las otras en gris.
          ctx.font = "700 12px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const puestas: string[] = [];
          const elegidas = elegidasRef.current;
          for (const c of refs.comunas.comunas) {
            const n = conteos[c.n];
            if (!n) continue;
            const nombre = c.n.toLocaleUpperCase("es-CL");
            const q = lugarNombre.get(nombre) ?? aP(c.e[0], c.e[1]), t = `${nombre} · ${n}`;
            ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.strokeText(t, q.x, q.y);
            ctx.fillStyle = elegidas.has(c.n) ? ESTILO_NUMERADOS.etiqueta : ESTILO_NUMERADOS.etiquetaOtra; ctx.fillText(t, q.x, q.y);
            puestas.push(t);
          }
          revisionRef.current?.setAttribute("data-conteos", puestas.join("|"));
        }
        // (en píxeles de lo que se ve y solo lo que se ve, como antes del margen)
        const ys = dibujos.filter((d) => d.x - margen > -60 && d.y - margen > -30 && d.x - margen < w + 60 && d.y - margen < h + 30).map((d) => d.y - margen);
        revisionRef.current?.setAttribute("data-dibujos", `${ys.length}|${ys.length ? Math.round(Math.min(...ys)) : ""}|${ys.length ? Math.round(Math.max(...ys)) : ""}`);
      };
      // Los cambios de datos (filtros, el elegido, el tema, el tamaño, las capas de referencia): se juntan en un cuadro.
      dibujarRef.current = () => { if (cuadro) return; cuadro = window.requestAnimationFrame(() => { cuadro = 0; pintarYa(); }); };
      // Recién con el dibujo definido entra la capa al mapa: Google puede llamar a draw apenas tenga la proyección.
      ov.setMap(map);

      encuadrarRef.current = () => {
        // LOS 3 MEJORES (lámina 07): el encuadre es el de los tres pines numerados (el resto queda alrededor, tenue).
        const nums = numeradosRef.current;
        const ps = nums?.length ? itemsRef.current.filter((x) => nums.some((y) => y.id === x.id)) : itemsRef.current.length ? itemsRef.current : (encuadrarEnRef.current ?? []);
        revisionRef.current?.setAttribute("data-encuadre", `${ps.length}|${JSON.stringify(margenDeEncuadre(aireRef.current))}`);
        propio.current = true;
        // Encuadrar mueve el mapa: si hay una tarjeta abierta en el teléfono, al terminar se vuelve a revisar que su pin quede arriba de la
        // hoja (el centro del foco de un enlace caía justo debajo de ella).
        pendienteVisible.current = INTENTOS_VISIBLE;
        const f = focoRef.current;
        if (f) { map.setCenter(f); map.setZoom(ZOOM_FOCO); focoRef.current = null; cb.current.onFoco?.(); return; }
        // ENCUADRADO EN GRAN SANTIAGO (26-nov-2026): la caja de los deptos sin el 2 % más extremo de cada lado (unos pocos avisos sueltos
        // abrían el mapa en Melipilla y la cordillera); sin deptos todavía, la caja fija de Gran Santiago.
        const encuadrarCaja = (caja: { s: number; w: number; n: number; e: number }) => {
          map.fitBounds(new g.maps.LatLngBounds({ lat: caja.s, lng: caja.w }, { lat: caja.n, lng: caja.e }), margenDeEncuadre(aireRef.current));
          g.maps.event.addListenerOnce(map, "idle", () => { if ((map.getZoom() ?? 0) > ZOOM_MAX_ENCUADRE) { propio.current = true; map.setZoom(ZOOM_MAX_ENCUADRE); } });
        };
        // Sin deptos y con una zona de Franco (ajuste 8): la zona, no la ciudad. El borde de la comuna llega con las capas de referencia.
        const z = zonaRef.current;
        if (!ps.length && z) {
          revisionRef.current?.setAttribute("data-encuadre", `zona:${z.tipo}|${z.nombre}|${JSON.stringify(margenDeEncuadre(aireRef.current))}`);
          encuadrarCaja(cajaDeZona(z, null));
          if (z.tipo === "comuna") void cargarReferencias().then((refs) => {
            const co = refs.comunas?.comunas.find((x) => x.n === z.nombre);
            if (co && zonaRef.current === z && !itemsRef.current.length) { propio.current = true; encuadrarCaja(cajaDeZona(z, co.a)); }
          });
          return;
        }
        encuadrarCaja(cajaRecortada(ps) ?? CAJA_GRAN_SANTIAGO);
      };
      // EL TOQUE: el mapa recibe el clic (el canvas no captura nada) y la capa dice qué se tocó.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const queHay = (e: any): Dibujo | null => {
        const proy = ov.getProjection?.();
        if (!proy || !e?.latLng) return null;
        const p = proy.fromLatLngToContainerPixel(e.latLng);
        return tocado(dibujosRef.current, p.x - origen.x, p.y - origen.y);
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.addListener("click", (e: any) => {
        const d = queHay(e);
        if (!d) { cb.current.onTocarMapa?.(); if (e?.latLng) cb.current.onTocarPunto?.(e.latLng.lat(), e.latLng.lng()); return; }
        if (d.tipo === "grupo") { propio.current = true; map.setZoom(Math.min((map.getZoom() ?? 11) + 2, 18)); map.panTo({ lat: d.lat, lng: d.lng }); return; }
        cb.current.onSeleccionar(d.id);
      });
      // La mano sobre un pin o un grupo (en el PC).
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      map.addListener("mousemove", (e: any) => { map.setOptions({ draggableCursor: queHay(e) ? "pointer" : null }); });
      map.addListener("dragstart", () => { tocadoRef.current = true; });
      // Después de un zoom (pintado sin margen), con el mapa quieto se vuelve a pintar con margen para el próximo arrastre.
      map.addListener("idle", () => { if (pintada?.margen === 0) dibujarRef.current(); });
      map.addListener("zoom_changed", () => { if (!propio.current) tocadoRef.current = true; });
      map.addListener("idle", () => {
        dibujarRef.current();
        // Pendiente de dejar el pin elegido arriba de la hoja: se revisa al terminar cada movimiento, hasta que se vea (o se agoten los
        // intentos, para no pelear con nada).
        if (pendienteVisible.current > 0) { pendienteVisible.current -= 1; if (asegurarVisible() === "ok") pendienteVisible.current = 0; }
        if (tocadoRef.current && !propio.current) {
          const c = map.getBounds();
          if (c) { const s = c.getSouthWest(), n = c.getNorthEast(); cb.current.onMovido?.([s.lat(), s.lng(), n.lat(), n.lng()]); }
        }
        propio.current = false;
        tocadoRef.current = false;
      });
      g.maps.event.addListenerOnce(map, "tilesloaded", () => cb.current.onEstado("teselas"));
      encuadrarRef.current();
      cb.current.onEstado("listo");
    }).catch(() => { if (!cancelado) cb.current.onEstado("fallo"); });
    return () => { cancelado = true; quitarAncho(); window.clearTimeout(tope); if (cuadro) window.cancelAnimationFrame(cuadro); };
  }, []);

  // Cambió el tema del sitio (30-oct-2026): el estilo del mapa y los pines, al momento, sin volver a cargar el mapa.
  useEffect(() => {
    const o = new MutationObserver(() => {
      const map = mapRef.current;
      if (!map) return;
      map.setOptions(opcionesDe(capaRef.current));
      dibujarRef.current();
    });
    o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => o.disconnect();
  }, []);
  // Redibuja al cambiar el tamaño del contenedor (rotar el teléfono, abrir la lista en el PC).
  useEffect(() => {
    const div = divRef.current;
    if (!div || typeof ResizeObserver === "undefined") return;
    const o = new ResizeObserver(() => dibujarRef.current());
    o.observe(div);
    return () => o.disconnect();
  }, []);

  useEffect(() => { const map = mapRef.current; if (map) { map.setOptions(opcionesDe(capa)); dibujarRef.current(); } }, [capa]);
  // LAS MARCAS DE LA ASESORÍA (27-nov-2026): polígonos y círculo nativos del mapa, encima de las teselas y debajo del canvas de los
  // pines. Se rehacen enteros cuando cambian (son pocas: las comunas de la capa y un círculo).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const marcasRef = useRef<any[]>([]);
  const claveMarcas = marcas ? `${marcas.todas ? 1 : 0}|${marcas.comunas.join(",")}` : "";
  useEffect(() => {
    let vivo = true;
    const limpiar = () => { for (const o of marcasRef.current) o.setMap(null); marcasRef.current = []; };
    limpiar();
    if (!marcas) return () => { vivo = false; };
    void cargarReferencias().then((refs) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const g = (window as any).google, map = mapRef.current;
      if (!vivo || !g?.maps || !map) return;
      const anillo = (plano: number[]) => { const pts = []; for (let i = 0; i + 1 < plano.length; i += 2) pts.push({ lat: plano[i], lng: plano[i + 1] }); return pts; };
      for (const c of refs.comunas?.comunas ?? []) {
        const elegida = marcas.comunas.includes(c.n);
        if (!elegida && !marcas.todas) continue;
        marcasRef.current.push(new g.maps.Polygon({
          map, paths: c.a.map(anillo), clickable: false, zIndex: elegida ? 2 : 1,
          strokeColor: elegida ? ESTILO_MARCAS.elegida.trazo : ESTILO_MARCAS.otra.trazo, strokeOpacity: elegida ? 1 : 0.7, strokeWeight: elegida ? 2 : 1,
          fillColor: ESTILO_MARCAS.elegida.relleno, fillOpacity: elegida ? ESTILO_MARCAS.elegida.opacidad : 0,
        }));
      }
    });
    return () => { vivo = false; limpiar(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveMarcas]);
  // LA ZONA DE FRANCO (base de la conversación, parte 2): una estación, su círculo punteado en azul con un relleno tenue; una comuna, su
  // borde azul. Se redibuja solo cuando cambia el lugar.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const zonaObjRef = useRef<any[]>([]);
  const claveZona = zona ? `${zona.tipo}|${zona.nombre}|${zona.lat}|${zona.lng}|${zona.radioM ?? ""}` : "";
  useEffect(() => {
    let vivo = true;
    const limpiar = () => { for (const o of zonaObjRef.current) o.setMap(null); zonaObjRef.current = []; };
    limpiar();
    revisionRef.current?.setAttribute("data-zona", zona ? `${zona.tipo}|${zona.nombre}` : "");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (window as any).google, map = mapRef.current;
    if (!zona || !g?.maps || !map) return () => { vivo = false; };
    const c = ESTILO_MARCAS.elegida;
    if (zona.tipo === "estacion" && zona.radioM) {
      const pts = puntosCirculo(zona.lat, zona.lng, zona.radioM);
      zonaObjRef.current.push(new g.maps.Polygon({ map, paths: pts, clickable: false, zIndex: 3, strokeOpacity: 0, fillColor: c.relleno, fillOpacity: 0.08 }));
      zonaObjRef.current.push(new g.maps.Polyline({
        map, path: pts, clickable: false, zIndex: 4, strokeOpacity: 0,
        icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: c.trazo, strokeWeight: 2, scale: 3 }, offset: "0", repeat: "12px" }],
      }));
    } else {
      void cargarReferencias().then((refs) => {
        const co = refs.comunas?.comunas.find((x) => x.n === zona.nombre);
        if (!vivo || !co) return;
        const anillo = (plano: number[]) => { const pts = []; for (let i = 0; i + 1 < plano.length; i += 2) pts.push({ lat: plano[i], lng: plano[i + 1] }); return pts; };
        zonaObjRef.current.push(new g.maps.Polygon({ map, paths: co.a.map(anillo), clickable: false, zIndex: 3, strokeColor: c.trazo, strokeWeight: 2, strokeOpacity: 1, fillColor: c.relleno, fillOpacity: 0.06 }));
      });
    }
    return () => { vivo = false; limpiar(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveZona]);
  // LAS DOS ZONAS QUE SE COMPARAN (tanda 8, lámina 18a): el borde de cada una como la zona de Franco, un chip con su nombre arriba de su
  // caja, y el encuadre de las dos juntas (con el borde de las comunas, cuando llega).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const zonasObjRef = useRef<any[]>([]);
  const claveZonas = (zonas ?? []).map((z) => `${z.tipo}|${z.nombre}|${z.lat}|${z.lng}|${z.radioM ?? ""}`).join(";");
  useEffect(() => {
    let vivo = true;
    const limpiar = () => { for (const o of zonasObjRef.current) o.setMap(null); zonasObjRef.current = []; };
    limpiar();
    revisionRef.current?.setAttribute("data-zonas", (zonas ?? []).map((z) => `${z.tipo}|${z.nombre}`).join(";"));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = (window as any).google, map = mapRef.current;
    if (!zonas?.length || !g?.maps || !map) return () => { vivo = false; };
    const c = ESTILO_MARCAS.elegida;
    void cargarReferencias().then((refs) => {
      if (!vivo) return;
      let caja: { s: number; w: number; n: number; e: number } | null = null;
      for (const z of zonas) {
        const co = z.tipo === "comuna" ? refs.comunas?.comunas.find((x) => x.n === z.nombre) : undefined;
        if (z.tipo === "estacion" && z.radioM) {
          const pts = puntosCirculo(z.lat, z.lng, z.radioM);
          zonasObjRef.current.push(new g.maps.Polygon({ map, paths: pts, clickable: false, zIndex: 3, strokeColor: c.trazo, strokeWeight: 2.5, strokeOpacity: 1, fillColor: c.relleno, fillOpacity: 0.08 }));
        } else if (co) {
          const anillo = (plano: readonly number[]) => { const pts = []; for (let i = 0; i + 1 < plano.length; i += 2) pts.push({ lat: plano[i], lng: plano[i + 1] }); return pts; };
          zonasObjRef.current.push(new g.maps.Polygon({ map, paths: co.a.map(anillo), clickable: false, zIndex: 3, strokeColor: c.trazo, strokeWeight: 2.5, strokeOpacity: 1, fillColor: c.relleno, fillOpacity: 0.08 }));
        }
        const k = cajaDeZona(z, co?.a ?? null);
        caja = caja ? { s: Math.min(caja.s, k.s), w: Math.min(caja.w, k.w), n: Math.max(caja.n, k.n), e: Math.max(caja.e, k.e) } : k;
        // El chip con el nombre, arriba de la caja de la zona (lámina 18a): azul, letra blanca, Inter 12 px en negrita.
        const ancho = Math.round(z.nombre.length * 7.2 + 22);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="26"><rect width="${ancho}" height="26" rx="13" fill="${c.trazo}"/><text x="${ancho / 2}" y="17.5" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${z.nombre.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></svg>`;
        zonasObjRef.current.push(new g.maps.Marker({
          map, position: { lat: k.n, lng: (k.w + k.e) / 2 }, clickable: false, zIndex: 900, title: z.nombre,
          icon: { url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`, anchor: new g.maps.Point(ancho / 2, 0), scaledSize: new g.maps.Size(ancho, 26) },
        }));
      }
      if (caja) {
        propio.current = true;
        map.fitBounds(new g.maps.LatLngBounds({ lat: caja.s, lng: caja.w }, { lat: caja.n, lng: caja.e }), margenDeEncuadre(aireRef.current));
        revisionRef.current?.setAttribute("data-encuadre", `zonas:${zonas.map((z) => z.nombre).join(";")}|${JSON.stringify(margenDeEncuadre(aireRef.current))}`);
      }
    });
    return () => { vivo = false; limpiar(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveZonas]);
  useEffect(() => { if (mapRef.current) { if (!conZona) encuadrarRef.current(); dibujarRef.current(); } }, [encuadre, conZona]);
  const claveNum = `${(marcados ?? []).join()}|${JSON.stringify(numerados ?? null)}|${JSON.stringify(marcas?.conteos ?? null)}|${(marcas?.comunas ?? []).join()}`;
  useEffect(() => { dibujarRef.current(); }, [claveNum]);
  useEffect(() => { if (mapRef.current && focoRef.current) { encuadrarRef.current(); dibujarRef.current(); } }, [foco]);
  // Cambiaron los pines o el elegido: se redibuja; el elegido, si está fuera, se trae a la vista.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    dibujarRef.current();
    const p = seleccionado ? items.find((x) => x.id === seleccionado) : null;
    const c = map.getBounds();
    if (p && c && !c.contains({ lat: p.lat, lng: p.lng })) { propio.current = true; map.panTo({ lat: p.lat, lng: p.lng }); }
    // EL PIN ELEGIDO, ARRIBA DE LA HOJA (26-nov-2026): se revisa ahora y, mientras quede pendiente, al terminar cada movimiento del mapa
    // (el encuadre de entrada o el panTo de recién pueden moverlo después): así el pin no se pierde debajo de la hoja.
    if (!p || !tapaAbajo) { pendienteVisible.current = 0; return; }
    pendienteVisible.current = INTENTOS_VISIBLE;
    if (asegurarVisible() === "ok") pendienteVisible.current = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccionado, items, tapaAbajo]);

  return (
    <>
      <div ref={divRef} className="ex-mapa" data-explorar="mapa" data-vista={capa} aria-label="Mapa de los deptos con su veredicto" role="application" />
      <p className="ex-credito-osm" data-explorar="credito-osm">{CREDITO_OSM}</p>
      {control && createPortal(<ConmutadorCapa capa={capa} alCambiar={cambiarCapa} />, control)}
      {/* Para revisar sin mirar el canvas: cuántos dibujos hay y de qué clase (lo lee la revisión con Playwright). */}
      <span hidden ref={revisionRef} data-explorar="pines-dibujados" data-n={items.length} />

    </>
  );
}
