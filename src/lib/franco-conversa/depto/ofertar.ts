// ─────────────────────────────────────────────────────────────────────────────
// OFERTAR (Franco dentro del depto, parte 4, 07-dic-2026; encargo de Fabrizio). «¿A qué precio conviene ofertar?». Puro.
//   · Quien abrió el depto con un análisis: la frase del capítulo III del informe («A qué precio cerrar»), con el MISMO modelo que la
//     pantalla (como-lo-pagas.ts › construirComoLoPagas, con las mismas entradas del motor que CapitulosInversion): en Comprar, hasta qué
//     precio sigue conviniendo; con un precio recomendado, desde cuánto conviene; sin salida, que ni bajando 10 % llega. Invertir con
//     Franco, una vez por depto (lo agrega responder.ts).
//   · Quien invierte con Franco: el rango de su oferta con el recomendado, la postura y las razones, tal como su página (inv_ofertas, la
//     última ronda; rango.ts › OFERTA_COPY y POSTURA_COPY).
// ─────────────────────────────────────────────────────────────────────────────
import { construirComoLoPagas } from "@/lib/como-lo-pagas";
import type { AnalisisInput, FullAnalysisResult, HallazgoDistanciaVeredicto, HallazgoPuestaAPunto, HallazgoSensibilidad, HallazgoSobreprecio } from "@/lib/types";
import { POSTURA_COPY, type Postura } from "@/lib/invierte-v2/rango";
import { miles } from "@/lib/franco-conversa/base/plantillas";

/** Lo que Franco sabe para ofertar: la frase del informe o el rango de su oferta en Invierte con Franco. */
export type OfertaDepto =
  | { tipo: "informe"; caso: "comprar" | "desde" | "sin_descuento" | "sin_salida"; uf: number | null }
  | { tipo: "rango"; recomendadoUF: number; pisoUF: number; altoUF: number; postura: Postura; razones: string[]; firmadaUF: number | null }
  | { tipo: "sin_rango" };

export const OFERTAR_COPY = {
  comprar: (uf: number) => `Hasta UF ${miles(uf)} sigue conviniendo.`,
  comprarSinTope: "A este precio ya conviene: no hay descuento que pedir.",
  desde: (uf: number) => `Conviene desde UF ${miles(uf)}.`,
  sinDescuento: "No hace falta pedir descuento: con más pie o más plazo llega a convenir.",
  sinSalida: "Ni bajando 10 % llega a convenir.",
  rango: (rec: number, piso: number, alto: number, postura: string) => `Te recomiendo UF ${miles(rec)}, entre UF ${miles(piso)} y UF ${miles(alto)}: ${postura}.`,
  firmada: (uf: number) => `Ya firmaste tu oferta por UF ${miles(uf)}.`,
  sinRango: "El rango para ofertar lo armo cuando el depto esté listo para ofertar; lo verás en su página.",
  sugerencia: "¿A qué precio conviene ofertar?",
} as const;

/** LA FRASE DEL CAPÍTULO III, con las mismas entradas del motor que la pantalla (CapitulosInversion › modeloPagas). */
export function ofertaDelInforme(results: FullAnalysisResult, input: AnalisisInput, valorUF: number): OfertaDepto {
  const m = results.metrics;
  const hs = results.hallazgos ?? [];
  const sens = hs.find((h): h is HallazgoSensibilidad => h.id === "sensibilidad");
  const dist = hs.find((h): h is HallazgoDistanciaVeredicto => h.id === "distancia_veredicto");
  const sobre = (m?.hallazgoSobreprecio as HallazgoSobreprecio | null | undefined) ?? (hs.find((h) => h.id === "sobreprecio") as HallazgoSobreprecio | undefined) ?? null;
  const capex = (hs.find((h) => h.id === "capex_puesta_a_punto") as HallazgoPuestaAPunto | undefined) ?? (m?.hallazgoPuestaAPunto && m.hallazgoPuestaAPunto.valor.montoUF > 0 ? m.hallazgoPuestaAPunto : null) ?? null;
  const modelo = construirComoLoPagas({
    modalidad: "LTR",
    veredicto: results.veredicto ?? "",
    precioUF: input.precio,
    superficieM2: input.superficie,
    comuna: input.comuna,
    piePctActual: Number(input.piePct) || 0,
    plazoActual: Number(input.plazoCredito) || 0,
    distancia: dist?.valor ?? null,
    sobre,
    limiteTirUF: typeof results.negociacion?.precioLimiteUF === "number" && results.negociacion.precioLimiteUF > 0 ? results.negociacion.precioLimiteUF : null,
    mesCierraUF: typeof m?.precioFlujoNeutroUF === "number" && m.precioFlujoNeutroUF > 0 ? m.precioFlujoNeutroUF : null,
    precioMaximoComprarUF: sens?.valor.precioMaximoComprarUF ?? null,
    caeA: sens?.valor.veredictoSobrePrecioMaximo ?? null,
    alternativa: null,
    capex: capex && capex.valor.montoUF > 0 ? capex.valor : null,
    valorUF,
  });
  if (modelo.caso === "comprar") return { tipo: "informe", caso: "comprar", uf: sens?.valor.precioMaximoComprarUF ? Math.round(sens.valor.precioMaximoComprarUF) : null };
  if (modelo.caso === "sin_salida" || !modelo.rec) return { tipo: "informe", caso: "sin_salida", uf: null };
  if (modelo.caso === "sin_descuento") return { tipo: "informe", caso: "sin_descuento", uf: null };
  return { tipo: "informe", caso: "desde", uf: Math.round(modelo.rec.precioUF) };
}

/** La respuesta a «¿A qué precio conviene ofertar?». */
export function fraseOferta(o: OfertaDepto): string {
  if (o.tipo === "sin_rango") return OFERTAR_COPY.sinRango;
  if (o.tipo === "rango") {
    // La postura es un chip en su página («Asegúralo»); en la frase va tras los dos puntos, con minúscula.
    const pos = POSTURA_COPY[o.postura];
    const r = OFERTAR_COPY.rango(o.recomendadoUF, o.pisoUF, o.altoUF, pos.charAt(0).toLowerCase() + pos.slice(1));
    return [o.firmadaUF != null ? OFERTAR_COPY.firmada(o.firmadaUF) : null, r, ...o.razones.slice(0, 2).map((x) => x.trim().replace(/([^.?!])$/, "$1."))].filter(Boolean).join(" ");
  }
  if (o.caso === "comprar") return o.uf != null ? OFERTAR_COPY.comprar(o.uf) : OFERTAR_COPY.comprarSinTope;
  if (o.caso === "desde" && o.uf != null) return OFERTAR_COPY.desde(o.uf);
  if (o.caso === "sin_descuento") return OFERTAR_COPY.sinDescuento;
  return OFERTAR_COPY.sinSalida;
}
