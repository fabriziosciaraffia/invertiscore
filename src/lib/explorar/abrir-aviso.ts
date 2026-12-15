// ─────────────────────────────────────────────────────────────────────────────
// EL ENLACE `?a=` DE UN AVISO QUE SALIÓ DEL MAPA (el recorrido, tanda de los tres hallazgos, 15-dic-2026; decisión de Fabrizio).
// «Volver al mapa», «atrás» y los enlaces de los correos abren /explorar con `a=<aviso>`. Si el aviso ya no está publicado (o ya no
// tiene evaluación), antes no se abría nada y no se decía nada: el pin no estaba en el universo y `sel` quedaba apuntando a un id que no
// existe. Ahora:
//   · el servidor dice si el aviso salió (fichaCompartida: despublicado, o sin evaluación) y, con cuenta, el informe que la persona
//     tiene de él (el más reciente, de la modalidad del mapa);
//   · el navegador, con el universo cargado: si el pin está, su tarjeta (lo de siempre); si salió, la MISMA hoja «ya no está» del
//     enlace compartido, con sus parecidos y, si hay informe, «Ver tu informe»; si sigue publicado pero no está en lo que se ve
//     (otros filtros), se espera la segunda parte del pedido y, si tampoco está, se limpia la selección.
// Puro: sin React ni Next. Lo fija el tier ENLACES-MAPA.
// ─────────────────────────────────────────────────────────────────────────────
import { parecidosQueDan, type DeptoCompartido } from "./compartir";
import type { PinMapa } from "./portal";

/** Lo que el servidor sabe del aviso del enlace (sin enlace compartido). */
export interface AvisoDelEnlace {
  avisoId: string;
  /** Salió del mapa: despublicado, o sin evaluación (no tiene precio ni pin). */
  fuera: boolean;
  /** La línea del depto, para la hoja (null si el aviso ya no está en la base). */
  depto: DeptoCompartido | null;
  /** El informe que la persona tiene de este aviso, con su dirección (renta larga o corta). */
  informe: { id: string; href: string } | null;
}

export type AperturaDelEnlace =
  | { tipo: "pin" }
  | { tipo: "esperar" }
  | { tipo: "caido"; depto: DeptoCompartido | null; parecidos: PinMapa[]; informe: { id: string; href: string } | null }
  | { tipo: "limpiar" };

/**
 * Qué hace el mapa con el `?a=` cuando llega el universo.
 *  · `enMapa`: el pin está entre los que se ven (su tarjeta, como siempre).
 *  · `completo`: ya llegó la segunda parte del pedido (los No conviene); antes de eso, un pin que no está puede estar por llegar.
 */
export function aperturaDelEnlace(p: { aviso: AvisoDelEnlace | null; avisoId: string; enMapa: boolean; completo: boolean; visibles: readonly PinMapa[] }): AperturaDelEnlace {
  if (p.enMapa) return { tipo: "pin" };
  const a = p.aviso && p.aviso.avisoId === p.avisoId ? p.aviso : null;
  if (a?.fuera) return { tipo: "caido", depto: a.depto, parecidos: a.depto ? parecidosQueDan(a.depto, p.visibles, a.avisoId) : [], informe: a.informe };
  return p.completo ? { tipo: "limpiar" } : { tipo: "esperar" };
}

/** LA BIENVENIDA ESPERA A LA HOJA DEL ENLACE (15-dic-2026, revisión de Claude en el preview): quien llega por primera vez con `?a=` veía
 *  la hoja «ya no está» y la bienvenida encimadas. Mientras el enlace no se resolvió, o su hoja o su tarjeta siguen abiertas, la
 *  bienvenida espera; aparece al cerrarlas. */
export const bienvenidaSeVe = (p: { pendiente: boolean; esperaEnlace: boolean; hojaAbierta: boolean }): boolean => p.pendiente && !p.esperaEnlace && !p.hojaAbierta;

/** La dirección del informe de un aviso: renta corta tiene su propia página. */
export const hrefInforme = (id: string, modalidad: "ltr" | "str"): string => (modalidad === "str" ? `/analisis/renta-corta/${id}` : `/analisis/${id}`);

export const ENLACE_COPY = {
  /** El botón de la hoja cuando la persona tiene el informe del depto que salió. */
  verInforme: "Ver tu informe",
} as const;
