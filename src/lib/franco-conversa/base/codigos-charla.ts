// ─────────────────────────────────────────────────────────────────────────────
// PEDIR UN DEPTO POR SU CÓDIGO EN LA CONVERSACIÓN DEL MAPA (el identificador, paso 3, 11-dic-2026; lib/explorar/codigo.ts). TODO por
// código y antes del lector: una frase con un código («¿y el F-48213?», «muéstrame el f48213», «compara el F-48213 con el F-51907») no
// gasta modelo. Lo que es cada código lo resuelve el servidor con aviso_de_codigo (explorar/codigo-servidor.ts › resolverCodigos) y
// el banco con sus códigos de muestra; este módulo solo decide qué se dice y qué hace el mapa:
// · existe: «El F-48213, La Moneda, UF 1.310.» y el mapa lo muestra (confirma con el lugar y el precio antes de cualquier cosa);
// · absorbido (dos códigos eran el mismo depto): «El F-23456 ahora es el F-48213, La Moneda, UF 1.310.»;
// · ya no publicado: «El F-61234 (La Moneda) ya no está publicado.»;
// · fuera del mapa por su precio (11-dic-2026, decisión de Fabrizio; avisos/precio-bajo-radio.ts): un aviso publicado con la marca de
//   precio bajo el radio se contesta como un dado de baja, «Ese depto ya no está en el mapa.» (con otro código al lado, «El F-70707 ya
//   no está en el mapa.»), sin estado nuevo: codigoConMarca lo pasa a no publicado;
// · no existe: «No encuentro el F-99999. Revisa el número.»;
// · comparar dos o tres códigos publicados abre la comparación de esos (la misma orden que «compáralos»); si alguno no está, lo dice y
//   no abre nada.
// La palabra «código» no se dice (propuesta 5). Sin la F no es un código (codigosEnTexto).
// ─────────────────────────────────────────────────────────────────────────────
import { textoCodigo } from "../../explorar/codigo";
import { precioBajoRadio, PRECIO_BAJO_RADIO_COPY, type VentaRadio } from "../../avisos/precio-bajo-radio";
import { COMPARAR_MAPA_MAX } from "../../explorar/comparar-mapa";
import { frasesDe, MAX_FRASES, type MensajeFranco, type RespuestaConversar } from "./conversar";
import { OPC_SEGUIR_GUION, type EstadoConversacion, type Evento } from "./estado";
import { respuestaComparar } from "./comparar-mapa-charla";
import { buscarLugar, lugarVista, normal } from "./zona";

/** Lo que es un código escrito. `lugar`: el metro a menos de 1 km sin «Metro», o la comuna. */
export type CodigoResuelto =
  | { pedido: number; tipo: "existe"; codigo: number; avisoId: string; lugar: string | null; precioUF: number | null; fusionadoDe: number | null }
  /** `fueraDelMapa`: publicado, pero con la marca de precio bajo el radio (salió del mapa): se dice como un dado de baja. */
  | { pedido: number; tipo: "no_publicado"; codigo: number; lugar: string | null; fueraDelMapa?: true }
  | { pedido: number; tipo: "no_existe" };

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

export const CODIGO_COPY = {
  existe: (c: number, lugar: string | null, precio: number | null) => `El ${textoCodigo(c)}${lugar ? `, ${lugar}` : ""}${precio ? `, UF ${miles(precio)}` : ""}.`,
  absorbido: (pedido: number, c: number, lugar: string | null, precio: number | null) => `El ${textoCodigo(pedido)} ahora es el ${textoCodigo(c)}${lugar ? `, ${lugar}` : ""}${precio ? `, UF ${miles(precio)}` : ""}.`,
  noPublicado: (pedido: number, lugar: string | null) => `El ${textoCodigo(pedido)}${lugar ? ` (${lugar})` : ""} ya no está publicado.`,
  /** Fuera del mapa por su precio (11-dic-2026): solo, la frase de Fabrizio; con otros códigos al lado, con el suyo. */
  fueraDelMapa: (pedido: number, solo: boolean) => (solo ? PRECIO_BAJO_RADIO_COPY.fueraDelMapa : `El ${textoCodigo(pedido)} ya no está en el mapa.`),
  noExiste: (pedido: number) => `No encuentro el ${textoCodigo(pedido)}. Revisa el número.`,
  teLoMuestro: "Te lo muestro en el mapa.",
  teLosMuestro: "Te los muestro en el mapa.",
  /** Comparar con uno que no está: lo dice y no abre la comparación. */
  sinComparar: "Así no te los puedo comparar.",
  /** Publicado, pero el servidor no lo puede traer a la pantalla (sin evaluar o sin ficha): lo dice; nunca «Te los comparo» sin tabla. */
  sinTraer: (pedido: number) => `No pude traer el ${textoCodigo(pedido)} recién.`,
  sinTraerMapa: "No lo pude traer al mapa recién.",
  /** «suma el F-30562» con la comparación abierta. */
  sumo: (c: number, lugar: string | null, precio: number | null) => `Sumo el ${textoCodigo(c)}${lugar ? `, ${lugar}` : ""}${precio ? `, UF ${miles(precio)}` : ""}.`,
} as const;

/** ¿La frase pide comparar? («compara el F-48213 con el F-51907», «F-48213 vs F-51907»). */
const PIDE_COMPARAR = /\b(compar\w*|vs|versus|contra|lado a lado)\b/;
/** ¿Pide sumarlo a la comparación abierta? («suma el F-30562», «agrega el F-30562 a la comparación»). */
const PIDE_SUMAR = /\b(sum\w*|agreg\w*|añad\w*|anad\w*|mete\w*|incluy\w*)\b/;

/** EL AVISO FUERA DEL MAPA POR SU PRECIO (11-dic-2026): un código publicado cuyo aviso lleva la marca de precio bajo el radio (las
 *  cifras de la noche: precio, m² y las ventas del radio) pasa a no publicado, como un dado de baja. Lo usan el servidor
 *  (codigo-servidor.ts › resolverCodigos) y el banco. */
export function codigoConMarca(r: CodigoResuelto, cifras: { precioUF: number | null; m2: number | null; venta: VentaRadio | null } | null): CodigoResuelto {
  if (r.tipo !== "existe" || !cifras || !precioBajoRadio(cifras.precioUF, cifras.m2, cifras.venta)) return r;
  return { pedido: r.pedido, tipo: "no_publicado", codigo: r.codigo, lugar: r.lugar, fueraDelMapa: true };
}

/** Lo que se dice de un código. `solo`: es el único código de la frase. */
function fraseDe(r: CodigoResuelto, solo = false): string {
  if (r.tipo === "no_existe") return CODIGO_COPY.noExiste(r.pedido);
  if (r.tipo === "no_publicado" && r.fueraDelMapa) return CODIGO_COPY.fueraDelMapa(r.pedido, solo);
  if (r.tipo === "no_publicado") return CODIGO_COPY.noPublicado(r.pedido, r.lugar);
  return r.pedido !== r.codigo ? CODIGO_COPY.absorbido(r.pedido, r.codigo, r.lugar, r.precioUF) : CODIGO_COPY.existe(r.codigo, r.lugar, r.precioUF);
}

function burbujas(t: string): MensajeFranco[] {
  const fs = frasesDe(t);
  const out: MensajeFranco[] = [];
  for (let i = 0; i < fs.length; i += MAX_FRASES) out.push({ tipo: "texto", texto: fs.slice(i, i + MAX_FRASES).join(" ") });
  return out;
}

/** La respuesta a una frase con códigos, o null si la frase no trae ninguno (sigue el camino de siempre). `resueltos`: en el orden en que
 *  la persona los escribió (los que dio codigosEnTexto). */
/** `abiertos`: los ids de la comparación abierta en la pantalla (null si no hay). `cargable`: si el servidor puede traer el pin de ese depto
 *  (pinesDelServidor); sin él, se dan todos por cargables. Lo que Franco anuncia, la pantalla lo tiene que poder hacer (accion-pantalla.ts). */
export function respuestaCodigo(ev: Evento, e0: EstadoConversacion, resueltos: readonly CodigoResuelto[], o: { puntoMuertoS: number; abiertos?: readonly string[] | null; cargable?: (avisoId: string) => boolean }): RespuestaConversar | null {
  if (ev.tipo !== "dice" || ev.guiado || !resueltos.length) return null;
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1 };
  const base = { campo: null, nada: false, puntoMuertoS: o.puntoMuertoS, esperaMapa: false, sugerencias: [] as string[] };
  // Como pedir comparar: a mitad del guion, un botón para volver a la pregunta pendiente; si no, sin los botones de antes.
  const opciones = e.preguntaAbierta?.tipo === "dato" ? [OPC_SEGUIR_GUION] : [];
  const vivos = resueltos.filter((r): r is Extract<CodigoResuelto, { tipo: "existe" }> => r.tipo === "existe");
  const cargable = o.cargable ?? (() => true);
  const sinTraer = vivos.filter((r) => !cargable(r.avisoId));
  const abiertos = o.abiertos && o.abiertos.length >= 2 ? o.abiertos : null;
  // Sumar por código a la comparación abierta: «Sumo el F-30562, La Moneda, UF 1.560.» y la comparación con los tres (la pantalla trae el
  // pin si no lo tiene). Llena (tres), lo dice; uno que no está, lo dice. Sin comparación abierta, «suma» lo muestra en el mapa (abajo).
  if (abiertos && resueltos.length === 1 && PIDE_SUMAR.test(normal(ev.texto))) {
    const r = resueltos[0];
    if (r.tipo !== "existe") return { estado: { ...e, opciones }, mensajes: burbujas(`${fraseDe(r, true)} ${CODIGO_COPY.sinComparar}`), opciones, acciones: [], ...base };
    if (!cargable(r.avisoId)) return { estado: { ...e, opciones }, mensajes: burbujas(`${CODIGO_COPY.sinTraer(r.pedido)} ${CODIGO_COPY.sinComparar}`), opciones, acciones: [], ...base };
    if (abiertos.includes(r.avisoId)) return { estado: { ...e, opciones }, mensajes: burbujas(`${fraseDe(r)} Ya está en la comparación.`), opciones, acciones: [], ...base };
    if (abiertos.length >= COMPARAR_MAPA_MAX) return respuestaComparar({ tipo: "pedir", ids: [], abiertos: [...abiertos] }, e0, null, { str: false, pie: 20, plazo: 30, puntoMuertoS: o.puntoMuertoS });
    const ids = [...abiertos, r.avisoId];
    const rc = respuestaComparar({ tipo: "pedir", ids }, e0, null, { str: false, pie: 20, plazo: 30, puntoMuertoS: o.puntoMuertoS });
    return { ...rc, mensajes: burbujas(CODIGO_COPY.sumo(r.codigo, r.lugar, r.precioUF)) };
  }
  // Comparar por código: con todos publicados, la comparación de esos (como «compáralos»); si falta alguno, lo dice y no abre nada.
  if (resueltos.length >= 2 && PIDE_COMPARAR.test(normal(ev.texto))) {
    if (vivos.length === resueltos.length && sinTraer.length) {
      const texto = `${sinTraer.map((r) => CODIGO_COPY.sinTraer(r.pedido)).join(" ")} ${CODIGO_COPY.sinComparar}`;
      return { estado: { ...e, opciones }, mensajes: burbujas(texto), opciones, acciones: [], ...base };
    }
    if (vivos.length === resueltos.length) {
      const ids = Array.from(new Set(vivos.map((r) => r.avisoId))).slice(0, COMPARAR_MAPA_MAX);
      if (ids.length >= 2) return respuestaComparar({ tipo: "pedir", ids }, e0, null, { str: false, pie: 20, plazo: 30, puntoMuertoS: o.puntoMuertoS });
    }
    const faltan = resueltos.filter((r) => r.tipo !== "existe");
    const texto = `${faltan.map((r) => fraseDe(r)).join(" ")} ${CODIGO_COPY.sinComparar}`;
    return { estado: { ...e, opciones }, mensajes: burbujas(texto), opciones, acciones: [], ...base };
  }
  const texto = resueltos.map((r) => fraseDe(r, resueltos.length === 1)).join(" ");
  if (!vivos.length) return { estado: { ...e, opciones }, mensajes: burbujas(texto), opciones, acciones: [], ...base };
  // El mapa muestra los que existen (y puede traer); con uno, centrado en su metro o su comuna. Los que no puede traer, lo dice.
  const ids = Array.from(new Set(vivos.filter((r) => cargable(r.avisoId)).map((r) => r.avisoId)));
  if (!ids.length) return { estado: { ...e, opciones }, mensajes: burbujas(`${texto} ${CODIGO_COPY.sinTraerMapa}`), opciones, acciones: [], ...base };
  const lugar = ids.length === 1 && vivos[0].lugar ? lugarVista(buscarLugar(vivos[0].lugar)?.lugar ?? null) : null;
  const etiqueta = ids.length === 1 && vivos[0].lugar ? `en ${vivos[0].lugar}` : "que nombraste";
  return {
    estado: { ...e, opciones }, mensajes: burbujas(`${texto} ${ids.length === 1 ? CODIGO_COPY.teLoMuestro : CODIGO_COPY.teLosMuestro}`), opciones,
    acciones: [{ tipo: "mostrar", ids, n: ids.length, etiqueta, lugar }], ...base,
  };
}
