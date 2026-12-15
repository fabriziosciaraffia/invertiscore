// ─────────────────────────────────────────────────────────────────────────────
// EL INFORME EN CAMINO (03-nov-2026, decisión de Fabrizio tras el caso de fsm@ en /explorar). Lo que pasa entre tocar «Analizar»
// y ver el informe, igual en Explorar, la selección, el dashboard, la guía de búsqueda y la vuelta del pago:
//   · el pop-up NO SE CIERRA: cambia a «Generando el informe de [depto]…» con una barra de avance y, cuando el informe está
//     listo, lo abre solo;
//   · pasados 10 segundos desde «Analizar», con el informe listo, aparece «Abrir informe» (un enlace de verdad) por si la apertura
//     automática falla, y nunca se vuelve al mapa en silencio;
//   · si el análisis falla, el pop-up lo dice con palabras y dice qué hacer; si el aviso se dio de baja en el momento (el caso de
//     fsm@: la ficha dio 404 al analizar, la ruta respondió 410 sin cobrar y el pop-up desaparecía sin decir nada), también;
//   · si con los datos de hoy el veredicto salió distinto al de la tarjeta, lo dice ANTES de abrir el informe;
//   · si el informe se creó pero no se abrió y la persona vuelve al mapa, la tarjeta dice «Ya lo analizaste · Ver informe» y
//     arriba queda un aviso que no se cierra solo: «Tu informe de [depto] está listo · Abrirlo».
// EN LA VUELTA DEL PAGO (03-nov-2026), comprado desde un depto, no hay pop-up: la misma regla debajo de «Pago confirmado.», y si
// no salió lo dice ahí mismo, sin mandar al dashboard a intentarlo de nuevo.
// LA MEDICIÓN: `analisis_informe_abierto` con el tiempo entre «Analizar» y el informe en pantalla (se lee en el informe, por
// sessionStorage), y `analisis_apertura_fallida` cuando el informe estaba listo y la página seguía acá 10 s después.
// Puro: sin React ni Next, para que el tier INFORME-EN-CAMINO lo pruebe entero.
// ─────────────────────────────────────────────────────────────────────────────
// LO MOSTRADO CONTRA HOY (23-nov-2026, decisión de Fabrizio, cobro-mostrado.ts): el aviso «con los datos de hoy dio otro veredicto»,
// que llegaba con el informe ya cobrado, se retira. Ahora, si el veredicto cambió desde que se mostró, la ruta lo dice ANTES de cobrar
// (paso «cambio»: «Este depto cambió desde que te lo mostramos: ahora sale X. ¿Quieres analizarlo igual?», sin cobrar ni mandar a
// pagar); y si igual se creó distinto sin aviso, el crédito volvió solo y el paso «distinto» dice «No te cobramos este análisis…».
// Lo decide el servidor (`devuelto` en la respuesta), no la comparación del navegador.
import { COBRO_MOSTRADO_COPY } from "./cobro-mostrado";
import { PRECIO_BAJO_RADIO_COPY } from "@/lib/avisos/precio-bajo-radio";

/** Desde «Analizar», cuánto hasta que aparece «Abrir informe» (con el informe listo). */
export const ABRIR_INFORME_TRAS_MS = 10_000;
/** Con el informe listo y la apertura pedida, cuánto se espera antes de contarla como fallida. */
export const APERTURA_FALLIDA_TRAS_MS = 10_000;
/** La barra de avance llega al 90 % en este tiempo (lo que tarda un informe, medido: 15,6 s de promedio hasta verlo). */
export const BARRA_AVANCE_MS = 12_000;

export type DesdeInforme = "explorar" | "seleccion" | "dashboard" | "semanal" | "guia" | "pago";
/** El veredicto y el puntaje que la persona vio antes de tocar «Analizar» (la tarjeta, o lo recalculado en el pop-up). */
export interface VeredictoVisto {
  veredicto: string;
  score: number | null;
  /** Con la regla de Comprar (tanda 7): el aviso del cambio dicho con «conviene» («Cambió desde que lo viste: ahora conviene desde UF X.»). */
  frase?: string;
}

interface Base { depto: string; t0: number; esperado: VeredictoVisto | null }
export type PasoInforme =
  | (Base & { paso: "generando" })
  | (Base & { paso: "listo"; id: string; ruta: string; listoEn: number })
  /** El informe salió distinto a lo mostrado sin aviso y el crédito volvió solo (el servidor lo dice con `devuelto`). */
  | (Base & { paso: "distinto"; id: string; ruta: string; listoEn: number })
  /** Antes de cobrar, el veredicto de hoy es otro que el mostrado: no se cobró. `pagado`: la vuelta del pago (el crédito comprado
   *  queda en la cuenta). */
  | (Base & { paso: "cambio"; ahora: VeredictoVisto; pagado: boolean })
  /** Antes de cobrar, el aviso tiene un precio muy bajo para su zona (11-dic-2026, avisos/precio-bajo-radio.ts): no se cobró; la
   *  persona decide si lo analiza igual. */
  | (Base & { paso: "precio-bajo" })
  | (Base & { paso: "fallo"; motivo: MotivoFallo });
/** Dónde se analizó, para decir de dónde se saca el que se dio de baja: el mapa de Explorar, la selección (el dashboard, «Estás
 *  dentro», el semanal y la vuelta del pago de un depto) o la lista de la guía. */
export type LugarInforme = "mapa" | "seleccion" | "lista";
/** El lugar, por el «desde» de la medición. */
export const lugarDeDesde = (d: DesdeInforme): LugarInforme => (d === "explorar" ? "mapa" : d === "guia" ? "lista" : "seleccion");
/** Por qué no salió: un error, el aviso se dio de baja recién, la selección se rearmó sin él, o la guía es de la cuenta que pagó
 *  y se entró con otra (ninguno cobra). */
/** «sin-direccion» y «medicion» (05-nov-2026, auditoría de promesas parte 3): la renta corta que no se pudo medir lo dice con
 *  su porqué —el aviso no trae dirección, o la medición no respondió—; antes caía en el «No pudimos generar» genérico. */
export type MotivoFallo = "error" | "despublicado" | "fuera" | "otra-cuenta" | "sin-direccion" | "medicion";

export const INFORME_COPY = {
  /** La cabecera del pop-up (el depto va en el título, una sola vez). */
  cabecera: "Tu depto",
  generando: (depto: string) => `Preparando los detalles de ${depto}…`,
  /** Listo, mientras se abre. */
  abriendo: (depto: string) => `Abriendo los detalles de ${depto}…`,
  abrir: "Ver los detalles",
  verCompleto: "Ver los detalles",
  falloTitulo: "No pudimos preparar los detalles. No se usó ningún crédito.",
  falloQue: "Prueba de nuevo en unos minutos. Si vuelve a pasar, escríbenos a hola@refranco.ai.",
  reintentar: "Reintentar",
  cerrar: "Cerrar",
  /** EL QUE SE DIO DE BAJA, CON EL PORQUÉ (04-nov-2026, decisión de Fabrizio: que no se sienta como una falla). Lo que sigue al
   *  título dice cuándo lo revisó Franco y de dónde lo saca, según dónde se analizó (despublicadoQue). */
  despublicadoTitulo: "Este depto ya no está publicado.",
  despublicadoQue: (lugar: LugarInforme) =>
    `Franco lo revisó ${lugar === "lista" ? "al armar tu guía" : "anoche"} y hoy el vendedor lo sacó: los que convienen se van rápido. No se usó ningún crédito. Lo quitamos ${lugar === "mapa" ? "del mapa" : lugar === "lista" ? "de la lista" : "de tu selección"}; elige otro.`,
  fueraTitulo: "Este depto salió de tu selección. No se usó ningún crédito.",
  sinDireccionTitulo: "Este depto no trae su dirección en el aviso. No se usó ningún crédito.",
  sinDireccionQue: "Sin la dirección no se puede medir para renta corta. Elige otro.",
  medicionTitulo: "La medición de renta corta no respondió. No se usó ningún crédito.",
  medicionQue: "Prueba de nuevo en unos minutos.",
  fueraQue: "La armamos de nuevo con lo de hoy. Elige otro.",
  otraCuentaQue: "Esa cuenta no es la del pago. Entra con el correo con que pagaste.",
  /** El respaldo (23-nov-2026): salió distinto a lo mostrado sin aviso y el crédito volvió solo. */
  distinto: COBRO_MOSTRADO_COPY.devuelto,
  /** Antes de cobrar (23-nov-2026): «Este depto cambió desde que te lo mostramos: ahora sale Ajustar. ¿Quieres analizarlo igual?» */
  cambio: (ahora: VeredictoVisto) => COBRO_MOSTRADO_COPY.cambio(ahora.veredicto),
  cambioPagado: COBRO_MOSTRADO_COPY.pagadoQueda,
  /** Antes de cobrar (11-dic-2026, decisión de Fabrizio): el aviso con la marca de precio bajo el radio. */
  precioBajo: PRECIO_BAJO_RADIO_COPY.avisoAnalizar,
  analizarIgual: COBRO_MOSTRADO_COPY.analizarIgual,
  usarAca: COBRO_MOSTRADO_COPY.usarAca,
  volver: COBRO_MOSTRADO_COPY.volver,
  elegirOtro: COBRO_MOSTRADO_COPY.elegirOtro,
  listo: (depto: string) => `Los detalles de ${depto} están listos`,
  abrirlo: "Abrirlo",
} as const;

/** Al tocar «Analizar». */
export function informeGenerando(depto: string, esperado: VeredictoVisto | null, t0: number = Date.now()): PasoInforme {
  return { paso: "generando", depto, t0, esperado };
}

/** ¿El veredicto de hoy es otro que el que vio? Solo el veredicto: el mismo con otro puntaje no frena la apertura. */
export function veredictoDistinto(esperado: VeredictoVisto | null, hoy: VeredictoVisto | null): boolean {
  return !!esperado && !!hoy && !!hoy.veredicto && hoy.veredicto !== esperado.veredicto;
}

/** El informe está: se abre solo, salvo que el servidor diga que salió distinto a lo mostrado y devolvió el crédito (`devuelto`):
 *  entonces se dice primero. La comparación del navegador ya no decide nada (23-nov-2026). */
export function informeListo(p: PasoInforme, r: { id: string; ruta: string; veredicto?: string | null; score?: number | null; devuelto?: boolean | null }, ahora: number = Date.now()): PasoInforme {
  const base = { depto: p.depto, t0: p.t0, esperado: p.esperado, id: r.id, ruta: r.ruta, listoEn: ahora };
  return r.devuelto === true ? { ...base, paso: "distinto" } : { ...base, paso: "listo" };
}

/** Antes de cobrar, cambió el veredicto (`estado: "cambio"`, respuesta normal): no se cobró; la persona decide si lo analiza igual. */
export function informeCambio(p: PasoInforme, ahora: VeredictoVisto, pagado = false): PasoInforme {
  return { paso: "cambio", depto: p.depto, t0: p.t0, esperado: p.esperado, ahora, pagado };
}

/** Antes de cobrar, el aviso tiene un precio muy bajo para su zona (`estado: "precio-bajo"`, respuesta normal): no se cobró; la
 *  persona decide si lo analiza igual (`aceptoPrecioBajo`). */
export function informePrecioBajo(p: PasoInforme): PasoInforme {
  return { paso: "precio-bajo", depto: p.depto, t0: p.t0, esperado: p.esperado };
}

/** Lo que la persona ya aceptó analizar igual, para mandarlo en el cuerpo del pedido. Los dos avisos se acumulan: aceptar el del
 *  precio no acepta un cambio de veredicto que venga después, ni al revés. */
export type AvisoPrevio = "cambio" | "precio-bajo";
export function aceptosDelPedido(aceptados: ReadonlySet<AvisoPrevio>): { aceptoCambio?: true; aceptoPrecioBajo?: true } {
  return { ...(aceptados.has("cambio") ? { aceptoCambio: true as const } : {}), ...(aceptados.has("precio-bajo") ? { aceptoPrecioBajo: true as const } : {}) };
}

/** El análisis no salió (no se cobró): con el motivo, para decirlo con palabras. */
export function informeFallo(p: PasoInforme, motivo: MotivoFallo): PasoInforme {
  return { paso: "fallo", depto: p.depto, t0: p.t0, esperado: p.esperado, motivo };
}

/** ¿Ya va «Abrir informe»? Con el informe listo y 10 s desde «Analizar»; en «distinto», siempre (es el botón que abre). */
export function muestraAbrir(p: PasoInforme, ahora: number = Date.now()): boolean {
  if (p.paso === "distinto") return true;
  return p.paso === "listo" && ahora - p.t0 >= ABRIR_INFORME_TRAS_MS;
}

/** ¿Se puede cerrar? Generando, nunca (no se vuelve al mapa en silencio); listo, recién con «Abrir informe» a la vista. */
export function cerrable(p: PasoInforme, ahora: number = Date.now()): boolean {
  if (p.paso === "generando") return false;
  if (p.paso === "listo") return muestraAbrir(p, ahora);
  return true;
}

/** Al cerrarlo sin abrir el informe: si el informe existe, queda el aviso de arriba y la tarjeta «Ya lo analizaste». */
export function alCerrarQueda(p: PasoInforme): { id: string; ruta: string; depto: string } | null {
  return p.paso === "listo" || p.paso === "distinto" ? { id: p.id, ruta: p.ruta, depto: p.depto } : null;
}

/** El avance de la barra, de 0 a 1: hasta el 90 % mientras genera; lleno con el informe listo. */
export function avance(p: PasoInforme, ahora: number = Date.now()): number {
  if (p.paso !== "generando") return 1;
  return Math.min(0.9, Math.max(0.05, ((ahora - p.t0) / BARRA_AVANCE_MS) * 0.9));
}

// ── LA MEDICIÓN ──────────────────────────────────────────────────────────────
export const EVENTO_INFORME_ABIERTO = "analisis_informe_abierto";
export const EVENTO_APERTURA_FALLIDA = "analisis_apertura_fallida";
export const CLAVE_EN_CAMINO = "franco_informe_en_camino";
/** Un viaje más viejo que esto no es «la espera de Analizar» (una pestaña olvidada). */
const VIAJE_MAX_MS = 30 * 60 * 1000;
export type ViaInforme = "auto" | "boton" | "aviso";
interface Viaje { id: string; t0: number; desde: DesdeInforme; via: ViaInforme }
type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** De dónde se analizó, por la página: el dashboard, «Estás dentro» (/deptos), el semanal, la guía o Explorar. La vuelta del pago
 *  lo dice ella («pago»): en su misma página vive la guía. */
export function desdeDeRuta(pathname: string): DesdeInforme {
  if (pathname.startsWith("/explorar")) return "explorar";
  if (pathname.startsWith("/dashboard")) return "dashboard";
  if (pathname.startsWith("/semanal")) return "semanal";
  if (pathname.startsWith("/deptos")) return "seleccion";
  return "guia";
}

// ── EL AVISO DE CAMBIO, CONTADO (24-nov-2026, Fabrizio) ──────────────────────
// Cada vez que se dibuja «Este depto cambió desde que te lo mostramos», `aviso_cambio_visto`; y lo que eligió la persona,
// `aviso_cambio_eleccion` con `eleccion`: «volver» (Volver, la ✕, Escape, tocar afuera o, en la vuelta del pago, «Elegir otro
// depto») o «analizar_igual» («Analizarlo igual» / «Usarlo en este depto»). Los dos con el origen: el mapa, el semanal, el
// inmediato (el mismo /semanal, venido del aviso inmediato), la guía, la vuelta del pago, el dashboard o «Estás dentro».
export const EVENTO_AVISO_CAMBIO_VISTO = "aviso_cambio_visto";
export const EVENTO_AVISO_CAMBIO_ELECCION = "aviso_cambio_eleccion";
export type OrigenAvisoCambio = "mapa" | "semanal" | "inmediato" | "guia" | "vuelta_pago" | "dashboard" | "seleccion";
export type EleccionAvisoCambio = "volver" | "analizar_igual";

export function origenAvisoCambio(desde: DesdeInforme, inmediato = false): OrigenAvisoCambio {
  switch (desde) {
    case "explorar": return "mapa";
    case "semanal": return inmediato ? "inmediato" : "semanal";
    case "pago": return "vuelta_pago";
    case "dashboard": return "dashboard";
    case "seleccion": return "seleccion";
    case "guia": return "guia";
  }
}

/** Las propiedades del evento: solo con el aviso de cambio a la vista (null en cualquier otro paso). */
export function propsAvisoCambio(p: PasoInforme, origen: OrigenAvisoCambio, eleccion?: EleccionAvisoCambio): Record<string, string | number | boolean | null> | null {
  if (p.paso !== "cambio") return null;
  return {
    origen,
    mostrado: p.esperado?.veredicto ?? null,
    mostrado_score: p.esperado?.score ?? null,
    ahora: p.ahora.veredicto,
    ahora_score: p.ahora.score,
    pagado: p.pagado === true,
    ...(eleccion ? { eleccion } : {}),
  };
}

/** Antes de abrir el informe: quién, cuándo se tocó «Analizar», desde dónde y cómo se abrió. */
export function anotarViaje(almacen: Almacen | null, v: Viaje): void {
  try { almacen?.setItem(CLAVE_EN_CAMINO, JSON.stringify(v)); } catch { /* sin almacenamiento, sin medición */ }
}

/** En el informe: el viaje de ESTE informe (y lo consume). null si no se llegó desde «Analizar» o si venció. */
export function leerViaje(almacen: Almacen | null, id: string, ahora: number = Date.now()): { ms: number; desde: DesdeInforme; via: ViaInforme } | null {
  try {
    const raw = almacen?.getItem(CLAVE_EN_CAMINO);
    if (!raw) return null;
    const v = JSON.parse(raw) as Viaje;
    if (v.id !== id) return null;
    almacen?.removeItem(CLAVE_EN_CAMINO);
    const ms = ahora - v.t0;
    return ms >= 0 && ms <= VIAJE_MAX_MS ? { ms, desde: v.desde, via: v.via } : null;
  } catch {
    return null;
  }
}

/** Lo que dice el pop-up cuando no salió: el título y qué hacer. */
export function textoFallo(motivo: MotivoFallo, lugar: LugarInforme = "mapa"): { titulo: string; que: string } {
  if (motivo === "despublicado") return { titulo: INFORME_COPY.despublicadoTitulo, que: INFORME_COPY.despublicadoQue(lugar) };
  if (motivo === "fuera") return { titulo: INFORME_COPY.fueraTitulo, que: INFORME_COPY.fueraQue };
  if (motivo === "otra-cuenta") return { titulo: INFORME_COPY.falloTitulo, que: INFORME_COPY.otraCuentaQue };
  if (motivo === "sin-direccion") return { titulo: INFORME_COPY.sinDireccionTitulo, que: INFORME_COPY.sinDireccionQue };
  if (motivo === "medicion") return { titulo: INFORME_COPY.medicionTitulo, que: INFORME_COPY.medicionQue };
  return { titulo: INFORME_COPY.falloTitulo, que: INFORME_COPY.falloQue };
}
