"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA TARJETA DEL PIN (28-oct-2026, estado C de 5b-explorar-portal.html): chica, sobre el mapa. La imagen de la calle
// (etiqueta «Vista de la calle», nunca «el edificio») o, si no hay foto que cumpla, el mapa chico con el pin en la cuadra
// (lib/explorar/calle.ts); comuna · tipología · m² · Usado/Nuevo; el precio; veredicto y puntaje; el flujo mensual; cap rate
// y UF por m²; el corazón para guardar y «Analizar este», que abre el pop-up de siempre. Se desliza de lado entre los pines
// cercanos (los puntos de abajo). SIN «visto publicado», SIN «revisado con pie y plazo», SIN caja gris: lo fija el tier
// EXPLORAR-PORTAL.
// EN EL PC (30-oct-2026, recorrido real de Fabrizio): flechas ‹ › a los costados para pasar entre los cercanos, y también con
// las flechas del teclado. RECIÉN REGISTRADA desde un pin: la tarjeta de ese pin vuelve desbloqueada —las cifras pasan de
// borrosas a nítidas— con la banda «Listo, ya tienes tu cuenta…» y el botón «Analizar este · usa tu regalo»; el pop-up lo
// abre la persona, no se abre solo.
// FILTROS V2 Y «SI NEGOCIAS» (02-nov-2026, mockup 8, estado C): el veredicto es el chip de la casa (ChipVeredicto) con su puntaje
// y «al precio publicado». Un NEGOCIADO muestra los dos veredictos con sus chips —«Al precio publicado [Ajustar]» y «Si consigues
// UF 2.950 (−4,2 %) [✓ Comprar · 71]»— y el botón «Analizar a UF 2.950».
// COMPARTIR (02-nov-2026, goal «Compartir un depto desde Explorar»): junto al corazón, con y sin cuenta, el botón «Compartir»
// (explorar-cliente.tsx › compartir: la hoja del sistema en el teléfono, copiar el enlace en el PC).
// «PRONTO: INVIERTE CON FRANCO» (11-nov-2026): en un usado o un nuevo de inmobiliaria que da ✓ Comprar o − Ajustar negociable, debajo de lo que la tarjeta
// ya tiene, el botón secundario «Invierte con Franco» (con y sin cuenta); inscrito, la etiqueta. «Analizar este» sigue primero.
// ─────────────────────────────────────────────────────────────────────────────
import { cuerpoFlujoPlazo } from "@/lib/regla-comprar/tasa";
import { useCodigos } from "./use-codigos";
import { conCodigo, sinCortarCodigo } from "@/lib/explorar/codigo";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSinRecargar } from "@/components/hoja/arrastre";
import { EnlaceCarga } from "@/components/chrome/EnlaceCarga";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, YA_EN_MIS_DEPTOS } from "@/lib/franco-conversa/base/puertas";
import { urlDepto } from "@/lib/invierte-v2/depto-flujo";
import { metroCercano, textoLugar } from "@/lib/explorar/lugar";
import { botonOcupado } from "@/lib/carga-global";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { GUIA } from "@/lib/guia/copy";

import { capRatePct, pctUno } from "@/lib/explorar/explorar";
import { PORTAL_COPY, type PinMapa } from "@/lib/explorar/portal";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { YA_ANALIZADO } from "@/lib/guia/semanal-str";
import { BORROSO } from "@/lib/explorar/abierto";
import { ChipVeredicto } from "@/components/analysis/shared/ChipVeredicto";
import { claseDePin, conCifrasNegociado, esNegociado, NEGOCIAR_COPY, type PinNegociado } from "@/lib/explorar/capa-negociar";
import { TARJETA_COPY } from "@/lib/explorar/mapa-todos";
import { AL_PRECIO_PUBLICADO } from "@/lib/precio-publicado";
import type { Veredicto } from "@/lib/types";
import { COMPARTIR_COPY } from "@/lib/explorar/compartir";
import { ChipInformePropio } from "@/components/guia/ChipInformePropio";
import { SIN_REGALO_COPY, VER_PLANES, type MotivoSinRegalo } from "@/lib/regalo-alta";
import type { ResumenInforme } from "@/lib/informe-propio";
import { puedeInvertir } from "@/lib/invierte/invierte";
import { BotonInvierte } from "@/components/invierte/BotonInvierte";
import { COMPARAR_MAPA_COPY } from "@/lib/explorar/comparar-mapa";
import { NO_ALCANZA_COPY } from "@/lib/franco-conversa/base/comandos";
import { cifraMesRegla, conPlazo, ETIQUETA_REGLA, precioObjetivoUF, REGLA_TARJETA_COPY, rindeBrutoRegla, titularComprar } from "@/lib/regla-comprar/tarjeta";
import { signoVeredicto } from "@/lib/veredicto-etiqueta";

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

// La imagen del depto (la foto de la calle o el mapa chico, con su versión oscura) vive en components/guia/ImagenDepto.tsx:
// la comparten la lista y el pop-up de «Analizar este».
export { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";

/** El corazón: guardar el depto (aparece en el dashboard, en «Guardados»). De contorno gris y, guardado, relleno en tinta
 *  —el negro de los botones—; el rojo queda para comprar, la oferta y el regalo (decisión de Fabrizio, 29-oct-2026). Un SVG
 *  y no el carácter ♥: en iPhone ese carácter puede salir como emoji rojo, diga lo que diga el CSS. */
export function Corazon({ guardado, alTocar }: { guardado: boolean; alTocar: () => void }) {
  return (
    <button type="button" className="ex-corazon" aria-pressed={guardado} aria-label={guardado ? `${PORTAL_COPY.guardado}. Quitar` : PORTAL_COPY.guardar} data-explorar="corazon" data-guardado={guardado ? "1" : undefined} onClick={(e) => { e.stopPropagation(); alTocar(); }}>
      <svg className="ex-corazon-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    </button>
  );
}

/** «Compartir» (02-nov-2026): el ícono de compartir, del mismo gris que el corazón; su nombre es «Compartir». `alPreparar`
 *  (al apoyar el dedo o el mouse) adelanta lo que el texto necesite antes del toque: la hoja del sistema tiene que abrirse en
 *  el mismo toque, sin esperas, o el teléfono no la abre. */
export function BotonCompartir({ alTocar, alPreparar }: { alTocar: () => void; alPreparar?: () => void }) {
  return (
    <button type="button" className="ex-compartir" aria-label={COMPARTIR_COPY.boton} title={COMPARTIR_COPY.boton} data-explorar="compartir" onPointerDown={alPreparar} onClick={(e) => { e.stopPropagation(); alTocar(); }}>
      <svg className="ex-compartir-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path d="M12 3.5v11M7.5 8 12 3.5 16.5 8M6 12.5v6A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5v-6" />
      </svg>
    </button>
  );
}

/** Una cifra que sin cuenta no viaja (29-oct-2026, la puerta E): un relleno fijo, borroso y oculto a los lectores de
 *  pantalla, NUNCA el valor (el universo sin cuenta no lo trae: abierto.ts › sinCifras). */
export function Borroso({ texto }: { texto: string }) {
  return <b className="ex-borroso" aria-hidden="true" data-explorar="borroso">{texto}</b>;
}

/** EL CHIP DE LA REGLA DE COMPRAR (tanda 3, lámina 19): «Comprar», «Ajustar» o «No conviene», con el color de siempre y SIN puntaje. */
export function ChipRegla({ v }: { v: Veredicto }) {
  const clase = v === "COMPRAR" ? "c" : v === "AJUSTA SUPUESTOS" ? "a" : "b";
  return <span className={`chip-v ${clase}`} data-veredicto={v} data-regla="1">{signoVeredicto(v)} {ETIQUETA_REGLA[v]}</span>;
}

/** Lo que la tarjeta necesita de la regla (tanda 3): el aporte del perfil (null: sin perfil o libre, sin grises) y si se pidió ver todos. */
export interface ReglaTarjeta { aporte: number | null; todos: boolean }

/** «Comprar · 84»: el veredicto (el color de la tríada) y el puntaje, en texto (la etiqueta accesible de la fila). */
export const veredictoConPuntaje = (p: Pick<PinMapa, "veredicto" | "score">): string => `${etiquetaVeredicto(p.veredicto, "frase")}${p.score != null ? ` · ${p.score}` : ""}`;

/** EL VEREDICTO DE UN DEPTO (02-nov-2026): el chip de la casa con su puntaje y, para los que convienen, «al precio publicado».
 *  Con la regla (tanda 3), el chip de la regla, sin puntaje. */
export function VeredictoDelPin({ p, regla = false }: { p: PinMapa; regla?: boolean }) {
  return (
    <>
      {regla ? <ChipRegla v={p.veredicto as Veredicto} /> : <ChipVeredicto v={p.veredicto as Veredicto} puntaje={p.score} />} <span className="ex-publicado" data-explorar="al-precio-publicado">{AL_PRECIO_PUBLICADO}</span>
    </>
  );
}

/** LOS DOS VEREDICTOS DE UN NEGOCIADO (02-nov-2026, mockup 8, estado C): al precio publicado da Ajustar; si consigue el precio
 *  negociado, Comprar con su puntaje. Los dos, chips de la casa. */
export function VeredictosNegociado({ p, regla = false }: { p: PinNegociado; regla?: boolean }) {
  // CON LA REGLA (tanda 3): el chip «Ajustar» y «Conviene desde UF X», sin puntaje ni el descuento.
  if (regla) {
    const objetivo = conCifrasNegociado(p) ? precioObjetivoUF(p.precioUF, p.neg.d) : null;
    return (
      <>
        <span className="ex-linea2 ex-dos-v" data-explorar="veredicto-publicado"><ChipRegla v="AJUSTA SUPUESTOS" /></span>
        <span className="ex-linea2 ex-conviene-desde" data-explorar="conviene-desde">{objetivo != null ? REGLA_TARJETA_COPY.convieneDesde(objetivo) : <>{REGLA_TARJETA_COPY.convieneDesde(0).split(" UF")[0]} <Borroso texto={NEGOCIAR_COPY.borroso.precio} /></>}</span>
      </>
    );
  }
  // Sin cuenta el precio negociado no viaja: el precio y el descuento van borrosos, como el flujo del resto.
  const siConsigues = conCifrasNegociado(p) ? NEGOCIAR_COPY.siConsigues(p.neg.p, p.neg.d) : null;
  return (
    <>
      <span className="ex-linea2 ex-dos-v" data-explorar="veredicto-publicado">{NEGOCIAR_COPY.alPublicado} <ChipVeredicto v="AJUSTA SUPUESTOS" /></span>
      {siConsigues ? (
        <span className="ex-linea2 ex-dos-v" data-explorar="veredicto-negociado">{siConsigues.antes} <strong>{siConsigues.precio}</strong> {siConsigues.despues} <ChipVeredicto v="COMPRAR" puntaje={p.neg.s} /></span>
      ) : (
        <span className="ex-linea2 ex-dos-v" data-explorar="veredicto-negociado">{NEGOCIAR_COPY.consigues} <Borroso texto={NEGOCIAR_COPY.borroso.precio} /> <Borroso texto={NEGOCIAR_COPY.borroso.descuento} /> <ChipVeredicto v="COMPRAR" puntaje={p.neg.s} /></span>
      )}
    </>
  );
}

/** EL LUGAR DE CADA DEPTO (25-nov-2026, lugar.ts): el barrio o sector, o la avenida, que guarda el servidor; lo pide a POST
 *  /api/explorar/lugar para los cercanos del carrusel SIN metro (el metro sale de la lista del repo, al instante: TarjetaPin), una vez
 *  por aviso en esta visita. Devuelve `undefined` mientras llega (la línea le reserva el espacio) y `null` sin lugar o si el pedido
 *  falló (26-nov-2026: la tarjeta se completaba uno o dos segundos después y la línea saltaba). */
const lugaresVistos = new Map<string, string | null>();
const lugaresPedidos = new Set<string>();
const lugaresFallidos = new Set<string>();
/** Cuánto espera la tarjeta el barrio o la avenida antes de soltar la reserva (el pedido tarda 0,2 s; el primero en frío, ~1,5 s). */
export const TOPE_LUGAR_MS = 8000;
// QUIÉN REDIBUJA (26-nov-2026): cada tarjeta montada se suscribe, y cada respuesta avisa a las que estén montadas EN ESE MOMENTO. Antes
// cada pedido redibujaba solo a la tarjeta que lo hizo, con una marca `montada` que la limpieza ponía en false y nadie devolvía a true:
// con el doble montaje de React (StrictMode, en desarrollo) o una tarjeta que se cierra y se reabre con el pedido en vuelo, la respuesta
// llegaba y nadie redibujaba —la línea quedaba sin lugar, o con la reserva gris, hasta que otra cosa la repintara—.
const lugaresOyentes = new Set<() => void>();
const avisarLugares = () => { for (const f of Array.from(lugaresOyentes)) f(); };
export function useLugares(ids: readonly string[]): Record<string, string | null | undefined> {
  const [, setTick] = useState(0);
  const clave = ids.join(",");
  useEffect(() => { const f = () => setTick((n) => n + 1); lugaresOyentes.add(f); return () => { lugaresOyentes.delete(f); }; }, []);
  useEffect(() => {
    const faltan = ids.filter((id) => !lugaresVistos.has(id) && !lugaresPedidos.has(id)).slice(0, 40);
    if (!faltan.length) return;
    for (const id of faltan) lugaresPedidos.add(id);
    // Un pedido que no vuelve no deja la reserva gris para siempre: a los TOPE_LUGAR_MS se corta y la línea sigue sin lugar.
    const corte = new AbortController();
    const tope = window.setTimeout(() => corte.abort(), TOPE_LUGAR_MS);
    fetch("/api/explorar/lugar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: faltan }), signal: corte.signal })
      // Una respuesta mala no se recuerda: el próximo carrusel lo vuelve a pedir.
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: Record<string, string | null>) => { for (const id of faltan) { lugaresVistos.set(id, typeof d[id] === "string" ? d[id] : null); lugaresFallidos.delete(id); } avisarLugares(); })
      // Sin lugar: la reserva se va y la línea sigue con tipología y m² (el próximo carrusel lo vuelve a pedir).
      .catch(() => { for (const id of faltan) lugaresFallidos.add(id); avisarLugares(); })
      .finally(() => { window.clearTimeout(tope); for (const id of faltan) lugaresPedidos.delete(id); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return Object.fromEntries(ids.map((id) => [id, lugaresVistos.has(id) ? lugaresVistos.get(id) ?? null : lugaresFallidos.has(id) ? null : undefined]));
}

/** Cuánto hay que deslizar la hoja hacia abajo para cerrarla (en el teléfono). */
export const CIERRE_DESLIZAR_PX = 80;
const esTelefonoAhora = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 767px)").matches;

/** Los flujos de la tarjeta al plazo del perfil (solo si hay plazo menor que 30): undefined mientras llegan.
 *  CON LA TASA ELEGIDA (tanda 9 de la regla de Comprar, 16-dic-2026): `tasa` viaja en el cuerpo y la ruta calcula esa combinación (el
 *  plazo del perfil con la tasa del mapa). Lo recibido se guarda por plazo y tasa: al cambiar de tasa, la cifra de la otra no queda a la
 *  vista (vuelve «…» hasta que llega la nueva). Sin tasa, el cuerpo es el de antes: `{ ids }`. */
export function useFlujoPlazo(ids: string[], plazo: number | null, tasa: number | null = null): Record<string, number | null> {
  const [porCombo, setPorCombo] = useState<Record<string, Record<string, number | null>>>({});
  const combo = `${plazo}|${tasa ?? ""}`;
  // Sin ids no se pide nada (14-dic-2026): comparar pasa [] cuando no compara, y la ruta responde 400 a una lista vacía.
  const clave = plazo != null && plazo < 30 && ids.length > 0 ? `${combo}|${ids.join(",")}` : "";
  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    void fetch("/api/explorar/flujo-plazo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpoFlujoPlazo(ids, tasa)) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { flujos?: Record<string, number | null> } | null) => { if (vivo && d?.flujos) { const r = d.flujos; setPorCombo((m) => ({ ...m, [combo]: { ...(m[combo] ?? {}), ...Object.fromEntries(ids.map((id) => [id, r[id] ?? null])) } })); } })
      .catch(() => undefined);
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return porCombo[combo] ?? SIN_FLUJOS;
}
const SIN_FLUJOS: Record<string, number | null> = {};

export function TarjetaPin({ pines, seleccionado, uf, analizados, resumenes = {}, guardados, generando, error, alCambiar, alCerrar, alGuardar, alAnalizar, alCompartir, alPrepararCompartir, alVerInforme, sinCuenta = false, recien = null, inscritos, alInvertir, etiquetaInvertir, misDeptos, notaVer = null, noTeAlcanza, abajo = 0, alMedir, plazo = null, plazoMapa = 30, tasa = null, comparar = null, regla = null }: {
  /** Los cercanos, el tocado primero. */
  pines: PinMapa[];
  seleccionado: string;
  uf: number | null;
  analizados: Record<string, string>;
  /** El resumen de cada informe propio, por id (05-nov-2026): la tarjeta de un analizado dice SU informe, no la noche. */
  resumenes?: Record<string, ResumenInforme>;
  guardados: ReadonlySet<string>;
  generando: string | null;
  error: { avisoId: string; texto: string } | null;
  alCambiar: (avisoId: string) => void;
  alCerrar: () => void;
  alGuardar: (avisoId: string) => void;
  /** Con cuenta, «Analizar este»; sin cuenta, «Regístrate gratis para ver este depto» (abre la hoja de registro). */
  alAnalizar: (p: PinMapa) => void;
  /** «Compartir» (02-nov-2026), con y sin cuenta. */
  alCompartir: (p: PinMapa) => void;
  alPrepararCompartir?: (p: PinMapa) => void;
  /** «Ver informe» de un ya analizado (04-nov-2026): antes de irse, la vuelta al mapa queda anotada (volver-al-mapa.ts). */
  alVerInforme?: (avisoId: string, informeId: string) => void;
  /** Sin cuenta (estado C del mockup 6-puerta-e): el flujo, el cap rate y la UF por m² van borrosos y el botón pide registro. */
  sinCuenta?: boolean;
  /** Recién registrada desde este pin (30-oct-2026): su tarjeta se desbloquea con la banda; `regalo`, si tiene el análisis de regalo. */
  recien?: { avisoId: string; regalo: boolean; sinRegalo?: MotivoSinRegalo | null } | null;
  /** «Invierte con Franco» (11-nov-2026): los deptos en que ya está inscrita y qué hacer al tocar el botón. Sin `alInvertir`, no va. */
  inscritos?: ReadonlySet<string>;
  alInvertir?: (p: PinMapa) => void;
  /** El texto del botón cuando ya firmó la orden de Invierte con Franco (20-nov-2026), solo en los usados. */
  etiquetaInvertir?: (p: PinMapa) => string | undefined;
  /** Los deptos con la orden firmada (06-dic-2026): en su tarjeta, «Ya está en Mis deptos» con enlace al depto, no «Invertir con Franco». */
  misDeptos?: readonly string[];
  /** LAS DOS PUERTAS (05-dic-2026, pasada de Fabrizio, punto 11): con la conversación de Franco abierta, «Ver este depto» e «Invertir con
   *  Franco» van lado a lado, cada una con lo que cuesta debajo, como en el chat. Es la nota de «Ver este depto»; null = la tarjeta de siempre. */
  notaVer?: string | null;
  /** EL GRIS DEL PERFIL (tanda 6, lámina 17a): por qué no le alcanza («Necesitas UF X para partir y tú tienes UF Y.»); null = le alcanza. */
  noTeAlcanza?: (p: PinMapa) => string | null;
  /** Lo que tapa abajo la barra de Franco en el teléfono (05-dic-2026, revisión visual): la tarjeta se apoya encima, con sus botones a la vista. */
  abajo?: number;
  /** COMPARAR EN EL MAPA (el recorrido de la página, tanda 1, 09-dic-2026; lámina 14): «+ Comparar» de borde, después de las acciones.
   *  `tope` es el depto que no entró porque ya había tres. */
  /** COMPARAR EN EL MAPA (corrección del 9-dic, láminas 14a y 14c). `libre`: la tarjeta suma «Comparar» (al lado de «Invertir con
   *  Franco»). `eligiendo`: en otro depto, el principal es «Comparar con este» y «Ver este depto» pasa a secundario. */
  comparar?: { modo: "libre" | "eligiendo"; marcados: readonly string[]; alComparar: (p: PinMapa) => void; alCompararConEste: (p: PinMapa) => void } | null;
  /** El alto de la tarjeta en pantalla (26-nov-2026): en el teléfono, el mapa se corre para que el pin elegido quede arriba de la hoja. */
  alMedir?: (alto: number) => void;
  /** El plazo del perfil, si es menor que 30 y el mapa está en su plazo por defecto (tercera vuelta de la asesoría): el flujo se pide a
   *  ese plazo. `plazoMapa`: el del filtro del mapa, el que vale sin perfil. */
  plazo?: number | null;
  plazoMapa?: number;
  /** La tasa elegida en Filtros (tanda 9 de la regla de Comprar): con el plazo del perfil, el flujo se pide con ella. null = la de hoy. */
  tasa?: number | null;
  /** LA REGLA DE COMPRAR (tanda 3, láminas 19 y 19a): null = la tarjeta de siempre. Con ella: el chip sin puntaje, el titular de un Comprar
   *  con perfil, las cuatro celdas con sus nombres de la lámina y el gris por aporte (regla-comprar/tarjeta.ts). */
  regla?: ReglaTarjeta | null;
}) {
  // F (09-dic-2026): abierta, tirar hacia abajo no recarga la página (src/components/hoja/arrastre.ts).
  useSinRecargar(true);
  const fila = useRef<HTMLDivElement>(null);
  // LA HOJA DE ABAJO, EN EL TELÉFONO (26-nov-2026, revisión de Fabrizio en el celular: la tarjeta flotaba en la mitad y costaba cerrarla).
  // Pegada al borde inferior y sube desde abajo (explorar.css); se cierra con la X de 44 px, tocando el mapa (explorar-cliente.tsx ›
  // onTocarMapa) o deslizándola hacia abajo. El deslizar es vertical: el de lado sigue siendo el carrusel (touch-action: pan-x).
  const hoja = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = hoja.current;
    if (!el || !alMedir) return;
    const medir = () => alMedir(el.getBoundingClientRect().height);
    medir();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    return () => { ro?.disconnect(); alMedir(0); };
  }, [alMedir]);
  // En el teléfono, el carrusel mide lo que la tarjeta elegida (no lo que la más alta): la hoja no queda con un hueco abajo.
  useEffect(() => {
    const el = fila.current;
    const elegida = el?.querySelector<HTMLElement>('[data-explorar="tarjeta"][data-sel="1"]');
    if (!el) return;
    if (!elegida || !esTelefonoAhora()) { el.style.height = ""; return; }
    const ajustar = () => { el.style.height = `${elegida.offsetHeight}px`; };
    ajustar();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(ajustar) : null;
    ro?.observe(elegida);
    return () => ro?.disconnect();
  }, [seleccionado, pines]);
  const arrastre = useRef<{ id: number; x0: number; y0: number; vertical: boolean | null; dy: number } | null>(null);
  const soltar = (cerrar: boolean) => {
    const el = hoja.current;
    arrastre.current = null;
    if (el) { el.removeAttribute("data-arrastre"); el.style.transform = ""; }
    if (cerrar) alCerrar();
  };
  const alBajar = (e: React.PointerEvent<HTMLElement>) => { if (esTelefonoAhora()) arrastre.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, vertical: null, dy: 0 }; };
  const alMover = (e: React.PointerEvent<HTMLElement>) => {
    const a = arrastre.current, el = hoja.current;
    if (!a || !el || a.id !== e.pointerId) return;
    const dy = e.clientY - a.y0, dx = e.clientX - a.x0;
    if (a.vertical === null) {
      if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
      a.vertical = Math.abs(dy) > Math.abs(dx);
      if (!a.vertical) { arrastre.current = null; return; }
      el.setPointerCapture?.(e.pointerId);
      el.setAttribute("data-arrastre", "1");
    }
    a.dy = Math.max(0, dy);
    el.style.transform = `translateY(${a.dy}px)`;
  };
  const alSoltar = (e: React.PointerEvent<HTMLElement>) => { const a = arrastre.current; if (a && a.id === e.pointerId) soltar(!!a.vertical && a.dy > CIERRE_DESLIZAR_PX); };
  const tipos = useCalle(pines.map((p) => p.avisoId));
  const flujos = useFlujoPlazo(pines.map((p) => p.avisoId), plazo, tasa);
  // EL METRO, AL INSTANTE (26-nov-2026): sale de la lista de estaciones del repo (lugar.ts › metroCercano), sin esperar al servidor; al
  // servidor solo se le pide el barrio o la avenida de los que no tienen metro a menos de 1 km.
  const metros = useMemo(() => new Map(pines.map((p) => [p.avisoId, Number.isFinite(p.lat) && Number.isFinite(p.lng) ? metroCercano(p.lat, p.lng) : null])), [pines]);
  const lugares = useLugares(pines.filter((p) => !metros.get(p.avisoId)).map((p) => p.avisoId));
  const lugarDe = (id: string): string | null | undefined => { const m = metros.get(id); return m ? textoLugar(m, null) : lugares[id]; };
  // El código de cada depto (el identificador, 11-dic-2026), al final de la línea del lugar; sin él, la línea como estaba.
  const codigos = useCodigos(pines.map((p) => p.avisoId));
  const i = Math.max(0, pines.findIndex((p) => p.avisoId === seleccionado));
  const desdeAfuera = useRef(true);

  // El elegido cambia desde el mapa: la fila se mueve a su tarjeta (sin animar, para no disparar el cambio de vuelta).
  useEffect(() => {
    const el = fila.current;
    if (!el || !desdeAfuera.current) { desdeAfuera.current = true; return; }
    el.scrollTo({ left: i * el.clientWidth, behavior: "auto" });
  }, [i, pines.length]);

  // Deslizar: al detenerse, la tarjeta a la vista pasa a ser la elegida.
  const tope = useRef<number | null>(null);
  const alDeslizar = () => {
    const el = fila.current;
    if (!el) return;
    if (tope.current) window.clearTimeout(tope.current);
    tope.current = window.setTimeout(() => {
      const k = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      const p = pines[Math.min(Math.max(k, 0), pines.length - 1)];
      if (p && p.avisoId !== seleccionado) { desdeAfuera.current = false; alCambiar(p.avisoId); }
    }, 90);
  };
  // Escape la cierra; en el PC, las flechas del teclado pasan al depto anterior o al siguiente (no mientras se escribe).
  const anterior = i > 0 ? pines[i - 1] : null;
  const siguiente = i < pines.length - 1 ? pines[i + 1] : null;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { alCerrar(); return; }
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))) return;
      if (e.key === "ArrowLeft" && anterior) { e.preventDefault(); alCambiar(anterior.avisoId); }
      if (e.key === "ArrowRight" && siguiente) { e.preventDefault(); alCambiar(siguiente.avisoId); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [alCerrar, alCambiar, anterior, siguiente]);

  return (
    <section ref={hoja} className="ex-tarjeta-wrap" aria-label="Depto elegido" data-explorar="tarjeta-pin" style={abajo > 0 ? { bottom: abajo } : undefined} onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={() => soltar(false)}>
      {/* En el teléfono: el asa de la hoja y la X para cerrarla (en el PC no se muestran). */}
      <div className="ex-hoja-cab">
        <span className="ex-hoja-asa" aria-hidden="true" />
        <button type="button" className="ex-hoja-cerrar" aria-label={PORTAL_COPY.cerrarTarjeta} data-explorar="cerrar-tarjeta" onClick={alCerrar}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      {pines.length > 1 && (
        <>
          <button type="button" className="ex-flecha ex-flecha-izq" aria-label={PORTAL_COPY.anterior} disabled={!anterior} onClick={() => anterior && alCambiar(anterior.avisoId)} data-explorar="flecha-anterior">‹</button>
          <button type="button" className="ex-flecha ex-flecha-der" aria-label={PORTAL_COPY.siguiente} disabled={!siguiente} onClick={() => siguiente && alCambiar(siguiente.avisoId)} data-explorar="flecha-siguiente">›</button>
        </>
      )}
      <div className="ex-tarjetas" ref={fila} onScroll={alDeslizar} data-explorar="carrusel">
        {pines.map((p) => {
          const informe = analizados[p.avisoId];
          const cap = capRatePct(p.arriendo, p.precioUF, uf);
          const flujoVisto = plazo != null && plazo < 30 ? flujos[p.avisoId] : p.flujo;
          const neg = (flujoVisto ?? 0) < 0;
          const clase = claseDePin(p);
          const analizadoAqui = !!informe && !sinCuenta;
          const nueva = !sinCuenta && recien?.avisoId === p.avisoId;
          const invierte = alInvertir && puedeInvertir({ condicion: p.condicion, veredicto: p.veredicto, negociable: esNegociado(p) });
          const dosPuertas = !!notaVer && !!invierte && !informe && !inscritos?.has(p.avisoId) && etiquetaInvertir?.(p) === INVERTIR_CON_FRANCO;
          const enMis = !!invierte && etiquetaInvertir?.(p) === INVERTIR_CON_FRANCO && !!misDeptos?.includes(p.avisoId);
          const yaEnMis = <a className="inv-boton" href={urlDepto(p.avisoId)} data-explorar="mis-deptos">{YA_EN_MIS_DEPTOS}</a>;
          // Eligiendo con quién comparar, en un depto que no está marcado: «Comparar con este». Sin el modo, «Comparar».
          const conEste = comparar?.modo === "eligiendo" && !comparar.marcados.includes(p.avisoId);
          const botonComparar = comparar?.modo === "libre";
          // LA REGLA (tanda 3): el titular de un Comprar con perfil y si va en gris (pone al mes más de lo que dice su perfil). Sin cuenta, nada.
          const tit = regla && clase === "comprar" && !sinCuenta && !analizadoAqui ? titularComprar({ flujo: flujoVisto, aporte: regla.aporte, todos: regla.todos }) : null;
          const cifraRegla = regla ? cifraMesRegla(flujoVisto) : null;
          return (
            <article key={p.avisoId} className="ex-tarjeta" data-explorar="tarjeta" data-aviso={p.avisoId} data-sel={p.avisoId === seleccionado ? "1" : undefined} data-recien={nueva ? "1" : undefined} data-gris-aporte={tit?.gris ? "1" : undefined} aria-current={p.avisoId === seleccionado ? "true" : undefined}>
              <div className="ex-tarjeta-caja">
              {nueva && (
                <p className="ex-recien" role="status" data-explorar="recien">
                  <b>{PORTAL_COPY.vuelta.listo}</b>{recien.regalo ? ` ${PORTAL_COPY.vuelta.regalo}` : ""}
                  {/* SIN REGALO, DICHO (05-nov-2026, regalo-alta.ts › SIN_REGALO_COPY): el motivo y «Ver planes». */}
                  {!recien.regalo && recien.sinRegalo && (
                    <span data-explorar="sin-regalo" data-motivo={recien.sinRegalo}> {SIN_REGALO_COPY[recien.sinRegalo].titulo} <EnlaceCarga href={VER_PLANES.href}>{VER_PLANES.texto}</EnlaceCarga></span>
                  )}
                </p>
              )}
              <div className="ex-tarjeta-fila">
                <ImagenDepto avisoId={p.avisoId} tipo={tipos[p.avisoId]} clase="ex-img" veredicto={clase} />
                <div className="ex-tarjeta-datos">
                  {/* LA CABECERA (25-nov-2026, lámina 7): la comuna en mayúsculas y, debajo, el lugar —el metro a menos de 1 km, el
                      barrio o sector, o la avenida principal (lugar.ts)—, la tipología y los m². A la derecha, el chip del veredicto. */}
                  <div className="ex-tarjeta-cab">
                    <div className="ex-tarjeta-titulo">
                      <b className="ex-comuna" data-explorar="comuna">{p.comuna.toLocaleUpperCase("es-CL")}</b>
                      {/* El lugar ENTERO (26-nov-2026: «Metro Cri…» no se leía) y, si no cabe junto a la tipología y los m², ellos bajan a
                          su propia línea (explorar.css › .ex-linea-lugar); mientras el barrio llega del servidor, un espacio gris de su tamaño. */}
                      {(() => {
                        const lugar = lugarDe(p.avisoId);
                        const resto = sinCortarCodigo(conCodigo([p.tipologia, `${miles(p.m2)} m²`].filter(Boolean).join(" · "), codigos[p.avisoId]));
                        return (
                          <span className="ex-ojo ex-linea-lugar" data-explorar="linea">
                            {lugar === undefined ? <span className="ex-lugar ex-lugar-carga" aria-hidden="true" data-explorar="lugar-carga" /> : lugar ? <span className="ex-lugar" data-explorar="lugar">{lugar}</span> : null}
                            <span className="ex-linea-resto">{lugar !== null && <span className="ex-sep"> · </span>}{resto}</span>
                          </span>
                        );
                      })()}
                    </div>
                    <span className="ex-iconos">
                      <BotonCompartir alTocar={() => alCompartir(p)} alPreparar={alPrepararCompartir ? () => alPrepararCompartir(p) : undefined} />
                      <Corazon guardado={guardados.has(p.avisoId)} alTocar={() => alGuardar(p.avisoId)} />
                    </span>
                  </div>
                  <span className="ex-linea2" data-explorar="veredicto">
                    {informe && !sinCuenta && resumenes[informe] ? (
                      // YA LO ANALIZÓ (05-nov-2026, lib/informe-propio.ts): lo que dice SU informe, no la noche.
                      <span data-explorar="informe-propio"><ChipInformePropio resumen={resumenes[informe]} noche={{ veredicto: p.veredicto, score: p.score }} /></span>
                    ) : regla ? (
                      <span data-explorar={clase === "no" ? "no-conviene" : "veredicto-regla"}><ChipRegla v={clase === "no" ? "BUSCAR OTRA" : clase === "ajustar" ? "AJUSTA SUPUESTOS" : "COMPRAR"} /></span>
                    ) : clase === "no" ? (
                      <span className="chip-v b" data-veredicto="BUSCAR OTRA" data-explorar="no-conviene">{TARJETA_COPY.noConviene}</span>
                    ) : (
                      <ChipVeredicto v={(clase === "ajustar" ? "AJUSTA SUPUESTOS" : "COMPRAR") as Veredicto} puntaje={sinCuenta ? null : p.score} />
                    )}
                  </span>
                  {/* EL TITULAR DE LA REGLA (láminas 19 y 19a): un Comprar dentro de lo que pondría, o que pasa lo que pondría (en gris). */}
                  {tit && <p className="ex-regla-titular" data-explorar="regla-titular" data-gris={tit.gris ? "1" : undefined}><b>{tit.titular}</b> {tit.linea && <span data-explorar="regla-linea">{tit.linea}</span>}</p>}
                  {regla ? (
                    // LAS CUATRO CELDAS DE LA REGLA (lámina 19), en este orden: Publicado · Arriendo estimado · Rinde al año (bruto) · Pones al mes
                    // (sin signo) o Te sobran al mes (con «+»). No conviene, solo el publicado; sin cuenta, el resto borroso.
                    <div className="ex-franja" data-explorar="franja" data-regla="1" data-n={clase === "no" ? 1 : analizadoAqui ? 3 : 4}>
                      <div className="ex-cifra"><span>{REGLA_TARJETA_COPY.publicado}</span><b data-explorar="precio">UF {miles(p.precioUF)}</b></div>
                      {clase !== "no" && (sinCuenta ? (
                        <>
                          <div className="ex-cifra"><span>{REGLA_TARJETA_COPY.arriendo}</span><Borroso texto={BORROSO.flujo} /></div>
                          <div className="ex-cifra"><span>{REGLA_TARJETA_COPY.rinde}</span><Borroso texto={BORROSO.capRate} /></div>
                          <div className="ex-cifra"><span>{REGLA_TARJETA_COPY.pones}</span><Borroso texto={BORROSO.flujo} /></div>
                        </>
                      ) : (
                        <>
                          <div className="ex-cifra"><span>{REGLA_TARJETA_COPY.arriendo}</span><b data-explorar="arriendo">{p.arriendo != null ? `$${miles(p.arriendo)}` : "—"}</b></div>
                          <div className="ex-cifra"><span>{REGLA_TARJETA_COPY.rinde}</span><b data-explorar="cap-rate">{rindeBrutoRegla(p.arriendo, p.precioUF, uf) ?? "—"}</b></div>
                          {!analizadoAqui && <div className="ex-cifra"><span data-explorar="flujo-etiqueta">{conPlazo(cifraRegla?.etiqueta ?? REGLA_TARJETA_COPY.pones, plazo != null && plazo < 30 ? plazo : plazoMapa)}</span><b data-explorar="flujo">{flujoVisto === undefined ? "…" : cifraRegla?.texto ?? "—"}</b></div>}
                        </>
                      ))}
                    </div>
                  ) : (
                  <div className="ex-franja" data-explorar="franja" data-n={clase === "no" ? 1 : analizadoAqui ? 3 : 4}>
                    <div className="ex-cifra"><span>{TARJETA_COPY.publicado}</span><b data-explorar="precio">UF {miles(p.precioUF)}</b></div>
                    {clase !== "no" && (sinCuenta ? (
                      <>
                        <div className="ex-cifra"><span>{TARJETA_COPY.arriendo}</span><Borroso texto={BORROSO.flujo} /></div>
                        <div className="ex-cifra"><span>{TARJETA_COPY.capRate}</span><Borroso texto={BORROSO.capRate} /></div>
                        <div className="ex-cifra"><span>{TARJETA_COPY.teSobran}</span><Borroso texto={BORROSO.flujo} /></div>
                      </>
                    ) : (
                      <>
                        <div className="ex-cifra"><span>{TARJETA_COPY.arriendo}</span><b data-explorar="arriendo">{p.arriendo != null ? `$${miles(p.arriendo)}` : "—"}</b></div>
                        <div className="ex-cifra"><span>{TARJETA_COPY.capRate}</span><b data-explorar="cap-rate">{cap != null ? TARJETA_COPY.alAnio(pctUno(cap)) : "—"}</b></div>
                        {/* YA LO ANALIZÓ (05-nov-2026): el flujo es el de su informe, no el de la noche; la franja no lo repite. */}
                        {!analizadoAqui && <div className="ex-cifra"><span>{neg ? TARJETA_COPY.pones : TARJETA_COPY.teSobran} <span className="ex-cifra-plazo" data-explorar="flujo-plazo">{TARJETA_COPY.aPlazo(plazo != null && plazo < 30 ? plazo : plazoMapa)}</span></span><b data-explorar="flujo" className={neg ? "ex-neg" : undefined}>{flujoVisto === undefined ? "…" : flujoVisto != null ? `$${miles(Math.abs(flujoVisto))}` : "—"}</b></div>}
                      </>
                    ))}
                  </div>
                  )}
                  {/* CON LA REGLA (tanda 3): un Ajustar con rebaja de 15 % o menos dice «Conviene desde UF X»; con más, no dice precio. */}
                  {regla && esNegociado(p) && (() => {
                    const objetivo = conCifrasNegociado(p) ? precioObjetivoUF(p.precioUF, p.neg.d) : null;
                    if (objetivo == null && conCifrasNegociado(p)) return null;
                    return <span className="ex-conviene-desde" data-explorar="conviene-desde">{objetivo != null ? REGLA_TARJETA_COPY.convieneDesde(objetivo) : <>{REGLA_TARJETA_COPY.convieneDesde(0).split(" UF")[0]} <Borroso texto={NEGOCIAR_COPY.borroso.precio} /></>}</span>;
                  })()}
                  {/* AJUSTAR SUMA «Conviene desde UF X · N % menos» (decisión 7). Sin cuenta, el precio y el descuento van difuminados. */}
                  {!regla && esNegociado(p) && (
                    <span className="ex-conviene-desde" data-explorar="conviene-desde">
                      {conCifrasNegociado(p) ? TARJETA_COPY.convieneDesde(p.neg.p, p.neg.d) : <>{TARJETA_COPY.convieneDesde(0, 0).split(" UF")[0]} <Borroso texto={NEGOCIAR_COPY.borroso.precio} /> <Borroso texto={NEGOCIAR_COPY.borroso.descuento} /></>}
                    </span>
                  )}
                </div>
              </div>
              {/* EL GRIS DEL PERFIL (tanda 6, lámina 17a): la línea de por qué no le alcanza; se puede ver y comparar igual. */}
              {noTeAlcanza?.(p) && <p className="ex-no-alcanza" data-explorar="no-alcanza"><b>{NO_ALCANZA_COPY.fuerte}</b> {noTeAlcanza(p)}</p>}
              {conEste ? (
                // LÁMINA 14c: el segundo depto. «Comparar con este» lleva directo a la comparación; «Ver este depto», de borde.
                <>
                  <button type="button" className="ex-cta" onClick={() => comparar!.alCompararConEste(p)} data-explorar="comparar-con-este">{COMPARAR_MAPA_COPY.compararConEste}</button>
                  {informe
                    ? <EnlaceCarga href={`/analisis/${informe}`} className="ex-cmp-sec" data-explorar="ver-informe" onClick={() => alVerInforme?.(p.avisoId, informe)}>{YA_ANALIZADO.enlace}</EnlaceCarga>
                    : <button type="button" className="ex-cmp-sec" onClick={() => alAnalizar(p)} disabled={!!generando} {...botonOcupado(generando === p.avisoId)} data-explorar="analizar">{generando === p.avisoId ? GUIA.analizando : TARJETA_COPY.verDepto}</button>}
                </>
              ) : dosPuertas ? (
                <div className="ex-puertas" data-explorar="puertas">
                  <div className="ex-puerta">
                    <button type="button" className="ex-cta" onClick={() => alAnalizar(p)} disabled={!sinCuenta && !!generando} {...(sinCuenta ? {} : botonOcupado(generando === p.avisoId))} data-explorar={sinCuenta ? "registrate" : "analizar"}>
                      {!sinCuenta && generando === p.avisoId ? GUIA.analizando : TARJETA_COPY.verDepto}
                    </button>
                    <span className="ex-puerta-nota" data-explorar="nota-ver">{notaVer}</span>
                  </div>
                  <div className="ex-puerta">
                    {enMis ? yaEnMis : <>
                      <BotonInvierte avisoId={p.avisoId} origen="explorar" veredicto={esNegociado(p) ? "AJUSTA SUPUESTOS" : p.veredicto} inscrito={false} sinCuenta={sinCuenta} alTocar={() => alInvertir!(p)} etiqueta={INVERTIR_CON_FRANCO} />
                      <span className="ex-puerta-nota" data-explorar="nota-invertir">{NOTA_INVERTIR}</span>
                    </>}
                  </div>
                </div>
              ) : sinCuenta ? (
                <button type="button" className="ex-cta" onClick={() => alAnalizar(p)} data-explorar="registrate">{TARJETA_COPY.verGratis}</button>
              ) : informe ? (
                // «Ya lo analizaste · Ver informe» (03-nov-2026): la misma frase de la selección y del dashboard (YA_ANALIZADO).
                <EnlaceCarga href={`/analisis/${informe}`} className="ex-cta ex-cta-enlace" data-explorar="ver-informe" onClick={() => alVerInforme?.(p.avisoId, informe)}>{YA_ANALIZADO.texto} · {YA_ANALIZADO.enlace}</EnlaceCarga>
              ) : (
                // «VER ESTE DEPTO» (cambio de textos del 17-nov-2026, decisión 4 del 25-nov): gasta un crédito, como siempre. También en
                // un Ajustar: el precio con descuento ya lo dice la línea de arriba.
                <button type="button" className="ex-cta" onClick={() => alAnalizar(p)} disabled={!!generando} {...botonOcupado(generando === p.avisoId)} data-explorar="analizar">
                  {generando === p.avisoId ? GUIA.analizando : nueva && recien.regalo ? PORTAL_COPY.vuelta.analizarRegalo : TARJETA_COPY.verDepto}
                </button>
              )}
              {error?.avisoId === p.avisoId && <p className="ex-error" role="alert">{error.texto}</p>}
              {/* LÁMINA 14a: «Invertir con Franco» y «Comparar» lado a lado, de borde, bajo «Ver este depto». */}
              {!conEste && ((invierte && !dosPuertas) || botonComparar) && (
                <div className="ex-cmp-fila" data-explorar="fila-acciones">
                  {invierte && !dosPuertas && enMis && yaEnMis}
                  {invierte && !dosPuertas && !enMis && (
                    <BotonInvierte avisoId={p.avisoId} origen="explorar" veredicto={esNegociado(p) ? "AJUSTA SUPUESTOS" : p.veredicto} inscrito={!!inscritos?.has(p.avisoId)} sinCuenta={sinCuenta} alTocar={() => alInvertir!(p)} etiqueta={etiquetaInvertir?.(p)} />
                  )}
                  {botonComparar && <button type="button" className="ex-cmp-agregar" onClick={() => comparar!.alComparar(p)} data-explorar="comparar-agregar">{COMPARAR_MAPA_COPY.comparar}</button>}
                </div>
              )}
              </div>
            </article>
          );
        })}
      </div>
      {pines.length > 1 && (
        <div className="ex-puntos" aria-hidden="true">
          {pines.map((p) => <span key={p.avisoId} className="ex-punto" data-on={p.avisoId === seleccionado ? "1" : undefined} />)}
        </div>
      )}
    </section>
  );
}
