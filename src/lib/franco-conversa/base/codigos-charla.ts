// ─────────────────────────────────────────────────────────────────────────────
// PEDIR UN DEPTO POR SU CÓDIGO EN LA CONVERSACIÓN DEL MAPA (el identificador, paso 3, 11-dic-2026; lib/explorar/codigo.ts). TODO por
// código y antes del lector: una frase con un código («¿y el F-48213?», «muéstrame el f48213», «compara el F-48213 con el F-51907») no
// gasta modelo. Lo que es cada código lo resuelve el servidor con aviso_de_codigo (explorar/codigo-servidor.ts › resolverCodigos) y
// el banco con sus códigos de muestra; este módulo solo decide qué se dice y qué hace el mapa:
// · existe: «El F-48213, La Moneda, UF 1.310.» y el mapa lo muestra (confirma con el lugar y el precio antes de cualquier cosa);
// · absorbido (dos códigos eran el mismo depto): «El F-23456 ahora es el F-48213, La Moneda, UF 1.310.»;
// · ya no publicado: «El F-61234 (La Moneda) ya no está publicado.»;
// · no existe: «No encuentro el F-99999. Revisa el número.»;
// · comparar dos o tres códigos publicados abre la comparación de esos (la misma orden que «compáralos»); si alguno no está, lo dice y
//   no abre nada.
// La palabra «código» no se dice (propuesta 5). Sin la F no es un código (codigosEnTexto).
// ─────────────────────────────────────────────────────────────────────────────
import { textoCodigo } from "../../explorar/codigo";
import { COMPARAR_MAPA_MAX } from "../../explorar/comparar-mapa";
import { frasesDe, MAX_FRASES, type MensajeFranco, type RespuestaConversar } from "./conversar";
import { OPC_SEGUIR_GUION, type EstadoConversacion, type Evento } from "./estado";
import { respuestaComparar } from "./comparar-mapa-charla";
import { buscarLugar, lugarVista, normal } from "./zona";

/** Lo que es un código escrito. `lugar`: el metro a menos de 1 km sin «Metro», o la comuna. */
export type CodigoResuelto =
  | { pedido: number; tipo: "existe"; codigo: number; avisoId: string; lugar: string | null; precioUF: number | null; fusionadoDe: number | null }
  | { pedido: number; tipo: "no_publicado"; codigo: number; lugar: string | null }
  | { pedido: number; tipo: "no_existe" };

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

export const CODIGO_COPY = {
  existe: (c: number, lugar: string | null, precio: number | null) => `El ${textoCodigo(c)}${lugar ? `, ${lugar}` : ""}${precio ? `, UF ${miles(precio)}` : ""}.`,
  absorbido: (pedido: number, c: number, lugar: string | null, precio: number | null) => `El ${textoCodigo(pedido)} ahora es el ${textoCodigo(c)}${lugar ? `, ${lugar}` : ""}${precio ? `, UF ${miles(precio)}` : ""}.`,
  noPublicado: (pedido: number, lugar: string | null) => `El ${textoCodigo(pedido)}${lugar ? ` (${lugar})` : ""} ya no está publicado.`,
  noExiste: (pedido: number) => `No encuentro el ${textoCodigo(pedido)}. Revisa el número.`,
  teLoMuestro: "Te lo muestro en el mapa.",
  teLosMuestro: "Te los muestro en el mapa.",
  /** Comparar con uno que no está: lo dice y no abre la comparación. */
  sinComparar: "Así no te los puedo comparar.",
} as const;

/** ¿La frase pide comparar? («compara el F-48213 con el F-51907», «F-48213 vs F-51907»). */
const PIDE_COMPARAR = /\b(compar\w*|vs|versus|contra|lado a lado)\b/;

/** Lo que se dice de un código. */
function fraseDe(r: CodigoResuelto): string {
  if (r.tipo === "no_existe") return CODIGO_COPY.noExiste(r.pedido);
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
export function respuestaCodigo(ev: Evento, e0: EstadoConversacion, resueltos: readonly CodigoResuelto[], o: { puntoMuertoS: number }): RespuestaConversar | null {
  if (ev.tipo !== "dice" || ev.guiado || !resueltos.length) return null;
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1 };
  const base = { campo: null, nada: false, puntoMuertoS: o.puntoMuertoS, esperaMapa: false, sugerencias: [] as string[] };
  // Como pedir comparar: a mitad del guion, un botón para volver a la pregunta pendiente; si no, sin los botones de antes.
  const opciones = e.preguntaAbierta?.tipo === "dato" ? [OPC_SEGUIR_GUION] : [];
  const vivos = resueltos.filter((r): r is Extract<CodigoResuelto, { tipo: "existe" }> => r.tipo === "existe");
  // Comparar por código: con todos publicados, la comparación de esos (como «compáralos»); si falta alguno, lo dice y no abre nada.
  if (resueltos.length >= 2 && PIDE_COMPARAR.test(normal(ev.texto))) {
    if (vivos.length === resueltos.length) {
      const ids = Array.from(new Set(vivos.map((r) => r.avisoId))).slice(0, COMPARAR_MAPA_MAX);
      if (ids.length >= 2) return respuestaComparar({ tipo: "pedir", ids }, e0, null, { str: false, pie: 20, plazo: 30, puntoMuertoS: o.puntoMuertoS });
    }
    const faltan = resueltos.filter((r) => r.tipo !== "existe");
    const texto = `${faltan.map(fraseDe).join(" ")} ${CODIGO_COPY.sinComparar}`;
    return { estado: { ...e, opciones }, mensajes: burbujas(texto), opciones, acciones: [], ...base };
  }
  const texto = resueltos.map(fraseDe).join(" ");
  if (!vivos.length) return { estado: { ...e, opciones }, mensajes: burbujas(texto), opciones, acciones: [], ...base };
  // El mapa muestra los que existen; con uno, centrado en su metro o su comuna.
  const ids = Array.from(new Set(vivos.map((r) => r.avisoId)));
  const lugar = ids.length === 1 && vivos[0].lugar ? lugarVista(buscarLugar(vivos[0].lugar)?.lugar ?? null) : null;
  const etiqueta = ids.length === 1 && vivos[0].lugar ? `en ${vivos[0].lugar}` : "que nombraste";
  return {
    estado: { ...e, opciones }, mensajes: burbujas(`${texto} ${ids.length === 1 ? CODIGO_COPY.teLoMuestro : CODIGO_COPY.teLosMuestro}`), opciones,
    acciones: [{ tipo: "mostrar", ids, n: ids.length, etiqueta, lugar }], ...base,
  };
}
