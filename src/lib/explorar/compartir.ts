// ─────────────────────────────────────────────────────────────────────────────
// COMPARTIR UN DEPTO DESDE EXPLORAR (02-nov-2026, goal de Fabrizio: «el bucle de referidos con inventario»). La parte pura,
// sin servidor ni navegador: la usan la tarjeta y la lista (el botón «Compartir»), la página que abre el enlace, la vista
// previa del servidor y el tier COMPARTIR-DEPTO. La forma del enlace vive en enlace-compartido.ts (la lee el middleware).
//   · EL BOTÓN «COMPARTIR», en la tarjeta del pin y en cada fila de la lista, con y sin cuenta. En el teléfono abre la hoja
//     de compartir del sistema (sin ella, WhatsApp); en el PC copia el enlace y lo dice.
//   · EL TEXTO QUE VIAJA: «Providencia · 2D2B · 79 m² · UF 4.591 · ✓ Comprar 84 al precio publicado, según Franco» y el
//     enlace. La línea del depto es la de siempre (linea-depto.ts: con « · Usado» o « · Nuevo» si el aviso lo dice).
//   · LO COMPARTIDO ES LO QUE VE QUIEN LO RECIBE: el financiamiento por defecto (pie 20 %, 30 años, la tasa de hoy), el mismo
//     de quien entra sin cuenta y de la vista previa. Si quien comparte miraba con otro pie, otro plazo u otra tasa, el
//     veredicto y el puntaje del texto son los de por defecto (los trae `GET /api/explorar/compartido`), nunca los suyos: el
//     texto no puede prometer un «Comprar» que quien abre el enlace no va a ver.
//   · LA VISTA PREVIA (lo que muestran WhatsApp y las redes): la imagen de la calle o el mapa chico, la línea, el precio y el
//     chip ✓ Comprar. Nada más: ni el puntaje, ni el flujo, ni el cap rate (`contenidoVistaPrevia`). El chip, solo si el
//     servidor comprueba que el depto da Comprar hoy con esos supuestos.
//   · SI YA NO ESTÁ PUBLICADO cuando se abre el enlace, la tarjeta lo dice y ofrece los parecidos que sí dan
//     (`parecidosQueDan`); si sigue publicado pero ya no está entre los que convienen, lo mismo con su frase.
//   · UN DEPTO DE LA CAPA «SI NEGOCIAS» SE COMPARTE CON SU VERDAD COMPLETA (03-nov-2026, goal de Fabrizio; capa-negociar.ts): al
//     precio publicado da Ajustar y llega a Comprar si se consigue el precio negociado. El texto: «Ñuñoa · 2D2B · 58 m² · Usado
//     · UF 3.080 · Conviene si lo negocias a UF 2.950 (−4,2 %), según Franco»; el enlace lleva el tope de la capa (`n`) y abre
//     /explorar con «Si negocias» prendido, en ese pin, con la tarjeta de los dos veredictos; la vista previa, el chip Ajustar
//     al precio publicado y «Conviene si lo negocias a UF 2.950», sin otro número. Si al abrirlo ya no llega dentro del tope
//     con los datos de hoy (compartir-servidor.ts verifica como antes de cobrar), la tarjeta lo dice y ofrece parecidos. Quien
//     lo abre SIN CUENTA ve nítidos el precio negociado y el descuento de ese depto (el resto de la capa sigue borroso).
//   · LA FIRMA (03-nov-2026, firma-compartido.ts): lo nítido sin cuenta y la vista previa con cifras, solo con un enlace firmado
//     por el servidor para ese aviso (`negDelEnlace`); un enlace sin firma o con la de otro aviso abre el pin, borroso.
// ─────────────────────────────────────────────────────────────────────────────
import { lineaDepto, type CondicionDepto } from "@/lib/guia/linea-depto";
import { PIE_POR_DEFECTO, PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import { AL_PRECIO_PUBLICADO } from "@/lib/precio-publicado";
import type { FiltrosPortal, ModalidadPortal, PinMapa } from "./portal";
import { conCifrasNegociado, esNegociado, esTopeNegociar, TOPE_NEGOCIAR_POR_DEFECTO, topeQueAlcanza } from "./capa-negociar";
import { REBAJA_MAX_OBJETIVO_PCT } from "@/lib/regla-comprar/tarjeta";

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
const pct1 = (n: number) => n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** ¿Mira con el financiamiento por defecto? Solo entonces el veredicto y el puntaje de su pin son los que se comparten. */
export const esVistaEstandar = (f: Pick<FiltrosPortal, "pie" | "plazo" | "tasa">): boolean => f.pie === PIE_POR_DEFECTO && f.plazo === PLAZO_POR_DEFECTO && f.tasa == null;

/** Lo que se dice de un depto al compartirlo: Comprar con su puntaje, o —un negociado— el precio al que conviene si se negocia
 *  y su descuento; ninguno de los dos, sin veredicto. */
export interface VeredictoCompartido {
  comprar: boolean;
  score: number | null;
  negociado?: { p: number; d: number } | null;
}

/** EL VEREDICTO DEL PIN en la vista de por defecto: Comprar con su puntaje solo si el pin da Comprar. Un negociado de la capa
 *  «Si negocias» da Ajustar al precio publicado: se comparte con su precio negociado y su descuento (si viajaron: sin cuenta
 *  los pide al servidor, `pideAlServidor`). */
export const veredictoDelPin = (p: PinMapa, regla = false): VeredictoCompartido =>
  esNegociado(p)
    ? { comprar: false, score: null, negociado: conCifrasNegociado(p) ? { p: p.neg.p, d: p.neg.d } : null }
    // Con la regla de Comprar (tanda 5): Comprar sin puntaje.
    : p.veredicto === "COMPRAR" ? { comprar: true, score: regla ? null : p.score } : { comprar: false, score: null };

/** ¿Lo que se comparte lo dice el servidor? Con otro pie, plazo o tasa (lo de por defecto no está en el navegador), o un
 *  negociado sin cuenta (su precio negociado no viajó). */
export const pideAlServidor = (p: PinMapa, f: Pick<FiltrosPortal, "pie" | "plazo" | "tasa">): boolean =>
  !esVistaEstandar(f) || (esNegociado(p) && !conCifrasNegociado(p));

/** EL TOPE QUE LLEVA EL ENLACE DE UN NEGOCIADO: el descuento máximo de quien comparte (sin él, el de entrada: 10 % desde el
 *  03-nov-2026; antes 5 %), y nunca menos que el que alcanza su descuento: el enlace tiene que abrirlo dentro de la capa. */
export const topeDelEnlace = (tope: number | null, d: number, regla = false): number =>
  // Con la regla de Comprar (tanda 5, 16-dic-2026, decisión de Fabrizio): el enlace acepta hasta 15 %, el tope de la regla, y lo lleva
  // siempre: todo Ajustar con rebaja de 15 % o menos se ve con la regla (capa-negociar.ts › topeVisible).
  regla ? REBAJA_MAX_OBJETIVO_PCT : Math.max(tope ?? TOPE_NEGOCIAR_POR_DEFECTO, topeQueAlcanza(d));

/** ¿El tope (`n`) de un enlace es uno que se acepta? Los de la capa (5 y 10 %) y, con la regla, también el de la regla (15 %). */
export const esTopeDelEnlace = (x: unknown, regla = false): boolean =>
  esTopeNegociar(x) || (regla && Number(x) === REBAJA_MAX_OBJETIVO_PCT);

/** Lo que se sabe del depto para el texto, la vista previa y la tarjeta de «ya no está». */
export interface DeptoCompartido {
  comuna: string;
  tipologia: string | null;
  m2: number;
  condicion?: CondicionDepto;
  precioUF: number;
  dormitorios: number;
  lat: number | null;
  lng: number | null;
}

/** El depto de un pin del mapa (lo que el navegador ya tiene). */
export const deptoDePin = (p: PinMapa): DeptoCompartido => ({
  comuna: p.comuna, tipologia: p.tipologia, m2: p.m2, ...(p.condicion ? { condicion: p.condicion } : {}), precioUF: p.precioUF, dormitorios: p.dormitorios, lat: p.lat, lng: p.lng,
});

/** Cómo está el depto hoy, con el financiamiento por defecto: da Comprar, llega a Comprar si se negocia (dentro del tope del
 *  enlace), ya no llega dentro del tope, ya no da, o ya no está publicado. */
export type EstadoCompartido = "comprar" | "negociado" | "no-llega" | "no-da" | "despublicado";
/** Lo que trae un negociado: el descuento (%), el precio negociado (UF), y el puntaje y el flujo a ese precio. */
export interface NegociadoCompartido {
  d: number;
  p: number;
  s: number | null;
  f: number | null;
}

/** Lo que el servidor sabe de un depto compartido (compartir-servidor.ts › fichaCompartida). */
export interface FichaCompartida {
  avisoId: string;
  modalidad: ModalidadPortal;
  estado: EstadoCompartido;
  depto: DeptoCompartido;
  /** El puntaje con el financiamiento por defecto; solo con «comprar». */
  score: number | null;
  /** El negociado, verificado con los datos de hoy; solo con «negociado». */
  neg?: NegociadoCompartido | null;
  /** El tope del enlace (`n`); null si el enlace no venía de la capa. */
  tope?: number | null;
}

/** «Providencia · 2D2B · 79 m² · UF 4.591»: la línea del depto y su precio. */
export const lineaConPrecio = (d: Pick<DeptoCompartido, "comuna" | "tipologia" | "m2" | "condicion" | "precioUF">): string => `${lineaDepto(d)} · UF ${miles(d.precioUF)}`;

/**
 * EL TEXTO QUE VIAJA (sin el enlace, que va aparte). Con el veredicto de por defecto: «… · ✓ Comprar 84 al precio
 * publicado, según Franco». Si con el financiamiento por defecto el depto no da Comprar (quien comparte miraba con otro pie),
 * sin veredicto: el enlace va igual, y quien lo abra ve lo que Franco dice con esos supuestos.
 */
export function textoCompartir(d: Pick<DeptoCompartido, "comuna" | "tipologia" | "m2" | "condicion" | "precioUF">, veredicto: VeredictoCompartido, regla = false): string {
  // Con la regla de Comprar (tanda 5, 16-dic-2026, decisión de Fabrizio): «Conviene desde UF X, según Franco», sin porcentaje, como la
  // tarjeta; y Comprar sin puntaje.
  if (regla && veredicto.negociado) return `${lineaConPrecio(d)} · ${COMPARTIR_COPY.regla.convieneDesde(veredicto.negociado.p)}`;
  if (regla && veredicto.comprar) return `${lineaConPrecio(d)} · ✓ Comprar ${COMPARTIR_COPY.alPrecio}`;
  if (veredicto.negociado) return `${lineaConPrecio(d)} · ${COMPARTIR_COPY.negociado.texto(veredicto.negociado.p, veredicto.negociado.d)}`;
  if (!veredicto.comprar) return `${lineaConPrecio(d)} · ${COMPARTIR_COPY.sinVeredicto}`;
  return `${lineaConPrecio(d)} · ✓ Comprar${veredicto.score != null ? ` ${veredicto.score}` : ""} ${COMPARTIR_COPY.alPrecio}`;
}

/** El mensaje entero, como lo arma WhatsApp con la hoja del sistema: el texto y el enlace. */
export const mensajeCompartir = (texto: string, url: string): string => `${texto} ${url}`;

/**
 * LA VISTA PREVIA DEL ENLACE: el título y la descripción que leen WhatsApp y las redes, y lo que dibuja la imagen. La línea
 * del depto, el precio y el chip ✓ Comprar (solo si da Comprar hoy); NUNCA el puntaje, el flujo, el cap rate ni el arriendo:
 * el tier COMPARTIR-DEPTO lo exige campo por campo.
 */
export function contenidoVistaPrevia(f: Pick<FichaCompartida, "estado" | "depto" | "neg">): { titulo: string; descripcion: string; linea: string; precio: string; chip: "COMPRAR" | "AJUSTA SUPUESTOS" | null; negociado: string | null } {
  const comprar = f.estado === "comprar";
  // Un negociado (03-nov-2026): el chip Ajustar al precio publicado y el precio al que conviene; ni el descuento ni el puntaje.
  const neg = f.estado === "negociado" && f.neg ? f.neg : null;
  return {
    titulo: lineaConPrecio(f.depto),
    descripcion: neg ? COMPARTIR_COPY.negociado.descripcion(neg.p) : comprar ? COMPARTIR_COPY.vistaPrevia.comprar : f.estado === "despublicado" ? COMPARTIR_COPY.vistaPrevia.despublicado : COMPARTIR_COPY.vistaPrevia.noDa,
    linea: lineaDepto(f.depto),
    precio: `UF ${miles(f.depto.precioUF)}`,
    chip: comprar ? "COMPRAR" : neg ? "AJUSTA SUPUESTOS" : null,
    negociado: neg ? COMPARTIR_COPY.negociado.linea(neg.p) : null,
  };
}

/** La imagen de la vista previa (la ruta la genera y la deja en la caché del CDN); la de un negociado lleva el tope (`n`), y
 *  todas la firma del enlace y su código (`f`, `i`): sin firma válida, la ruta no dibuja cifras. */
export function rutaVistaPrevia(avisoId: string, modalidad: ModalidadPortal, tope: number | null = null, firma: { f: string; i: string | null } | null = null): string {
  const q = new URLSearchParams();
  if (modalidad === "str") q.set("m", "str");
  else if (tope != null) q.set("n", String(tope));
  if (firma) { q.set("f", firma.f); if (firma.i) q.set("i", firma.i); }
  const s = q.toString();
  return `/api/og/depto/${encodeURIComponent(avisoId)}${s ? `?${s}` : ""}`;
}

/** EL NEGOCIADO DE HOY QUE VIAJA AL NAVEGADOR con el enlace (page.tsx › compartidoDe): con cuenta, entero; sin cuenta, solo
 *  con un enlace FIRMADO para ese aviso y sin el flujo (el precio y el descuento nítidos); sin firma, nada: la capa lo
 *  dibuja borroso, como a cualquiera que entra sin cuenta. */
export function negDelEnlace(f: Pick<FichaCompartida, "estado" | "neg"> | null, o: { conCuenta: boolean; firmado: boolean }): NegociadoCompartido | null {
  if (f?.estado !== "negociado" || !f.neg) return null;
  if (o.conCuenta) return f.neg;
  return o.firmado ? { ...f.neg, f: null } : null;
}
/** Su tamaño en píxeles: la ruta la dibuja así (el diseño de 1200 × 630 a 2/3) y los metadatos lo declaran. */
export const VISTA_PREVIA_PX = { ancho: 800, alto: 420 } as const;

/**
 * LOS PARECIDOS QUE SÍ DAN, cuando el depto compartido ya no está: de los que convienen hoy (el universo a la vista), los de
 * su comuna con sus dormitorios y un precio parecido (±25 %), del más cercano al más lejano; si no alcanzan, los de su comuna
 * con un precio parecido; y si tampoco, los más cercanos. Nunca el mismo aviso.
 */
export const TOLERANCIA_PRECIO_PARECIDOS = 0.25;
export const MAX_PARECIDOS = 3;
/** Con la regla (revisión de la tanda 5, 15-dic-2026): los parecidos con los Comprar primero; dentro de cada nivel, el orden de
 *  parecidosQueDan (del más cercano al más lejano). */
export function parecidosComprarPrimero(pines: readonly PinMapa[]): PinMapa[] {
  return [...pines].filter((p) => !esNegociado(p) && p.veredicto === "COMPRAR").concat(pines.filter((p) => esNegociado(p) || p.veredicto !== "COMPRAR"));
}

export function parecidosQueDan(d: DeptoCompartido, pines: readonly PinMapa[], avisoId: string, max: number = MAX_PARECIDOS): PinMapa[] {
  const otros = pines.filter((p) => p.avisoId !== avisoId);
  const cos = Math.cos(((d.lat ?? -33.45) * Math.PI) / 180);
  const dist = (p: PinMapa) => (d.lat == null || d.lng == null ? Math.abs(p.precioUF - d.precioUF) : (p.lat - d.lat) ** 2 + ((p.lng - d.lng) * cos) ** 2);
  const precioParecido = (p: PinMapa) => Math.abs(p.precioUF - d.precioUF) <= d.precioUF * TOLERANCIA_PRECIO_PARECIDOS;
  const orden = (a: PinMapa, b: PinMapa) => dist(a) - dist(b) || a.avisoId.localeCompare(b.avisoId);
  const tandas = [
    otros.filter((p) => p.comuna === d.comuna && p.dormitorios === d.dormitorios && precioParecido(p)),
    otros.filter((p) => p.comuna === d.comuna && precioParecido(p)),
    otros,
  ];
  const out: PinMapa[] = [];
  const ya = new Set<string>();
  for (const t of tandas) {
    for (const p of [...t].sort(orden)) {
      if (out.length >= max) return out;
      if (ya.has(p.avisoId)) continue;
      ya.add(p.avisoId);
      out.push(p);
    }
  }
  return out;
}

/** Lo que abre un enlace que no llega a su pin: el depto ya no está, ya no llega dentro del tope, o ya no conviene. */
export type EstadoCaido = "despublicado" | "no-llega" | "no-da";

/**
 * QUÉ ABRE EL ENLACE cuando llega el universo: la tarjeta de ese pin si está entre los que convienen (con los cercanos) o, con
 * la capa prendida, entre los negociados; si no, la tarjeta de «ya no está» con los parecidos que sí convienen. `estado` es lo
 * que dijo el servidor del aviso: despublicado, o que ya no llega dentro del tope con los datos de hoy —aunque la capa de la
 * noche todavía lo traiga—; si el servidor no lo supo, un aviso que no está en el mapa se lee como «no está entre los que
 * convienen».
 */
export function aperturaCompartida(p: { avisoId: string; estado: EstadoCompartido | null; depto: DeptoCompartido | null; visibles: readonly PinMapa[]; negociados?: readonly PinMapa[] }):
  | { tipo: "pin"; avisoId: string }
  | { tipo: "caido"; estado: EstadoCaido; depto: DeptoCompartido | null; parecidos: PinMapa[] } {
  if (p.visibles.some((x) => x.avisoId === p.avisoId)) return { tipo: "pin", avisoId: p.avisoId };
  const caido = (estado: EstadoCaido) => ({ tipo: "caido" as const, estado, depto: p.depto, parecidos: p.depto ? parecidosQueDan(p.depto, p.visibles, p.avisoId) : [] });
  if (p.estado === "despublicado") return caido("despublicado");
  if (p.estado === "no-llega") return caido("no-llega");
  if ((p.negociados ?? []).some((x) => x.avisoId === p.avisoId)) return { tipo: "pin", avisoId: p.avisoId };
  return caido("no-da");
}

export const COMPARTIR_COPY = {
  boton: "Compartir",
  copiado: "Enlace copiado",
  noCopiado: "No pudimos copiar el enlace.",
  /** Las firmas (03-nov-2026): la sesión o la IP llegó a las 60 de la hora, o el servidor no pudo firmar. */
  tope: "Compartiste muchos deptos en la última hora. Prueba en un rato.",
  sinFirma: "No pudimos preparar el enlace. Prueba de nuevo.",
  alPrecio: "al precio publicado, según Franco",
  sinVeredicto: "míralo en el mapa de Franco",
  /** El título del mensaje en la hoja del sistema (algunas apps lo muestran sobre el texto). */
  tituloHoja: "Un depto que conviene, según Franco",
  /** El de un depto que se comparte sin veredicto (uno que no da con el financiamiento por defecto). */
  tituloHojaSinVeredicto: "Un depto en el mapa de Franco",
  /** Un negociado de la capa «Si negocias» (03-nov-2026): el texto que viaja, la línea de la vista previa y su descripción. */
  negociado: {
    /** «Conviene si lo negocias a UF 2.950 (−4,2 %), según Franco». */
    texto: (p: number, d: number) => `Conviene si lo negocias a UF ${miles(p)} (−${pct1(d)} %), según Franco`,
    /** «Conviene si lo negocias a UF 2.950»: la línea de la vista previa, sin el descuento. */
    linea: (p: number) => `Conviene si lo negocias a UF ${miles(p)}`,
    descripcion: (p: number) => `Conviene si lo negocias a UF ${miles(p)}, según Franco.`,
    tituloHoja: "Un depto que conviene si lo negocias, según Franco",
    /** La línea de abajo de la imagen. */
    pie: "Según Franco.",
  },
  /** Con la regla de Comprar (tanda 5): el Ajustar compartido dice desde cuánto conviene, sin porcentaje. */
  regla: {
    convieneDesde: (p: number) => `Conviene desde UF ${miles(p)}, según Franco`,
    tituloHoja: "Un depto que conviene desde un precio, según Franco",
  },
  vistaPrevia: {
    comprar: "✓ Comprar al precio publicado, según Franco.",
    noDa: "Míralo en el mapa de Franco, con los que convienen hoy.",
    despublicado: "Este depto ya no está publicado. Mira los parecidos que sí convienen.",
    /** La línea de abajo de la imagen, con el chip. */
    pie: "Al precio publicado, según Franco.",
  },
  /** La tarjeta del depto que ya no está, cuando se abre el enlace. */
  caido: {
    despublicado: "Este depto ya no está publicado.",
    noDa: `Este depto no está entre los que convienen hoy ${AL_PRECIO_PUBLICADO}.`,
    /** Un negociado que con los datos de hoy ya no llega a Comprar dentro del tope del enlace. */
    noLlega: (tope: number) => `Este depto ya no llega a Comprar con un descuento de hasta ${tope} %.`,
    parecidos: "Estos parecidos sí convienen:",
    /** Con la regla (revisión de la tanda 5, 15-dic-2026): la lista lleva Comprar y Ajustar, así que no dice «sí convienen». */
    parecidosRegla: "Mira estos parecidos:",
    sinParecidos: "Hoy no hay parecidos que convengan. Mira los demás en el mapa.",
    verMapa: "Ver el mapa",
    cerrar: "Cerrar",
  },
  /** LA HOJA DEL DEPTO COMPARTIDO (04-nov-2026, la pasada de Fabrizio; compartido-hoja.tsx). */
  /** Con la regla, el botón no lleva precio en ningún nivel (revisión de la tanda 5, 15-dic-2026): el precio objetivo ya va en
   *  «Conviene desde UF X» (un «Ver este depto a UF 2.996» junto a un publicado de UF 3.180 se leía como el precio del depto).
   *  Dice «Ver este depto» (16-dic-2026, Fabrizio): en toda la app, «Ver este depto» donde abrirlo gasta un análisis y «Ver el depto»
   *  donde ya está pagado. Abrir un depto compartido gasta uno. */
  hoja: { titulo: "Te compartieron este depto", verMapa: "Ver el mapa", verDepto: "Ver este depto" },
} as const;

/** Los eventos de compartir (PostHog). La vista del enlace sale del servidor, `explorar_compartido_vista` (vista-entrada.ts ›
 *  EVENTO_VISTA.compartido, eventoVistaCompartido). */
export const EVENTOS_COMPARTIR = {
  /** Tocó «Compartir»: `origen` (tarjeta · lista), `sin_cuenta`, `metodo` (hoja · whatsapp · copiar), `con_codigo`. */
  compartir: "explorar_compartir",
  /** El enlace abrió la tarjeta de «ya no está» (el navegador), con los parecidos que ofreció. */
  caido: "explorar_compartido_caido",
  /** Tocó «Compartir» y no hubo firma (03-nov-2026): `motivo` = «tope» (60 por hora) o «sin-firma». */
  sinFirma: "explorar_compartir_sin_firma",
} as const;
export type OrigenCompartir = "tarjeta" | "lista";
export type MetodoCompartir = "hoja" | "whatsapp" | "copiar";
