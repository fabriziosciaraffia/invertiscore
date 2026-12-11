// ─────────────────────────────────────────────────────────────────────────────
// LA BIENVENIDA DE FRANCO EN EL DEPTO (rediseño, 08-dic-2026; archivo aprobado › «El círculo y la bienvenida», láminas 13a y 13b).
// Dice las tres cosas que Franco hace y muestra una sugerencia de cada tipo con su etiqueta (EXPLICAR, SIMULAR, COMPARAR). Las
// etiquetas van SOLO bajo la bienvenida. La frase del círculo depende de lo que la persona está leyendo. Puro y sin dependencias:
// lo importan el servidor (responder.ts) y la hoja (BarraDepto.tsx). Lo fija el tier FRANCO-DEPTO.
// ─────────────────────────────────────────────────────────────────────────────

import { preguntaPorQue, veredictoEnPregunta } from "./nombre-veredicto";
import { esVeredicto } from "@/lib/veredicto-etiqueta";
import { esCodigo, textoCodigo } from "@/lib/explorar/codigo";
export const BIENVENIDA_COPY = {
  /** Abrió el informe y no firmó. */
  abierto: "Puedo explicarte este informe, simular cambios en el pie, el plazo o el precio, y compararlo con otros deptos.",
  /** Sin simulación posible (Mis deptos sin informe ni datos fijos): no promete simular. */
  abiertoSinSimular: "Puedo explicarte este depto y compararlo con otros deptos.",
  /** Depto firmado: la primera frase es la de la etapa (etapaBienvenida, responder.ts). */
  firmado: "Puedo decirte qué sigue, simular cambios y compararlo con tus otros deptos.",
  firmadoSinSimular: "Puedo decirte qué sigue y compararlo con tus otros deptos.",
  etapa: {
    pausa: "Este depto está en pausa.",
    teToca: "En este depto te toca a ti.",
    loVeoYo: "Este depto lo estoy viendo yo.",
    noAvanza: "Este depto no avanzó.",
    enMisDeptos: "Este depto ya está en Mis deptos.",
  },
  /** Lámina 15b (tanda 0 del recorrido, 09-dic-2026): el chip dice «Compáralo con otro». */
  comparar: "Compáralo con otro",
} as const;

export type TipoSugerencia = "EXPLICAR" | "SIMULAR" | "COMPARAR";

/** La etiqueta de una sugerencia de la bienvenida. */
export function tipoSugerencia(s: string): TipoSugerencia {
  const t = s.toLowerCase();
  if (/comp[aá]r|parecid/.test(t)) return "COMPARAR";
  if (/\b(y si|pongo|probamos|simula)\b|más pie|otro pie|plazo|tasa/.test(t)) return "SIMULAR";
  return "EXPLICAR";
}

/** ¿Este mensaje de Franco es una bienvenida? (Lo que decide si las sugerencias llevan etiqueta.) */
export function esBienvenida(texto: string | null | undefined): boolean {
  if (!texto) return false;
  return [BIENVENIDA_COPY.abierto, BIENVENIDA_COPY.abiertoSinSimular, BIENVENIDA_COPY.firmado, BIENVENIDA_COPY.firmadoSinSimular].some((b) => texto.endsWith(b));
}

// ── LA FRASE DEL CÍRCULO ─────────────────────────────────────────────────────
/** Dónde está leyendo la persona: la sección del informe que la frase acompaña. */
export type SeccionCirculo = "pesa" | "flujo" | "final";

/** Las secciones del informe que se miran (SubjectCardGrid.tsx): «Esto es lo que pesa» son los hallazgos principales; el flujo
 *  mensual vive en el capítulo II de «Detalle de la inversión»; el final es la ubicación, la última sección. Sin ellas (la página de
 *  Mis deptos), el círculo no se extiende. */
export const SELECTOR_SECCION: Record<SeccionCirculo, string> = {
  pesa: "#principales-hallazgos",
  flujo: "#la-inversion",
  final: "#la-zona",
};


/** La frase con que el círculo se extiende y la pregunta que queda hecha al tocarla. */
export function fraseCirculo(s: SeccionCirculo, veredicto: string | null): { frase: string; pregunta: string } | null {
  if (s === "pesa") {
    if (!esVeredicto(veredicto)) return null;
    return { frase: `¿Te explico por qué dice ${veredictoEnPregunta(veredicto)}?`, pregunta: preguntaPorQue(veredicto) };
  }
  if (s === "flujo") return { frase: "¿Probamos con otro pie o plazo?", pregunta: "¿Y si pongo más pie?" };
  return { frase: "¿Lo comparo con otro?", pregunta: BIENVENIDA_COPY.comparar };
}

/** LAS REGLAS DE LA FRASE (archivo aprobado): como máximo dos veces por visita; nunca mientras escribe o hace scroll rápido; nunca más
 *  en esa visita si cerró la hoja o tocó fuera. Puro: la hoja le pasa lo que ve. */
export const FRASE_REGLAS = { maxPorVisita: 2, scrollRapidoPxS: 1200, quietoMs: 700, visibleMs: 6000 } as const;
export interface VisitaCirculo { mostradas: number; secciones: SeccionCirculo[]; apagada: boolean }
export const VISITA_VACIA: VisitaCirculo = { mostradas: 0, secciones: [], apagada: false };

export function puedeMostrarFrase(v: VisitaCirculo, s: SeccionCirculo, ahora: { escribiendo: boolean; velocidadPxS: number; hojaAbierta: boolean }): boolean {
  if (v.apagada || ahora.hojaAbierta || ahora.escribiendo) return false;
  if (ahora.velocidadPxS > FRASE_REGLAS.scrollRapidoPxS) return false;
  if (v.mostradas >= FRASE_REGLAS.maxPorVisita) return false;
  return !v.secciones.includes(s);
}

// ── LA CABECERA DE LA HOJA ───────────────────────────────────────────────────
/** «Providencia · 1D1B · UF 2.773» (lámina 13b): de qué depto se habla. Lo que falta se omite. */
/** Con el código del depto al final (el identificador, 11-dic-2026): «San Miguel · 4D3B · UF 6.501 · F-70397». */
export function cabeceraDepto(x: { comuna?: string | null; dormitorios?: number | null; banos?: number | null; precioUF?: number | null; codigo?: number | null }): string | null {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const d = n(x.dormitorios), b = n(x.banos), p = n(x.precioUF);
  const tipo = d === null && b === null ? null : `${d === null ? "" : d === 0 ? "Studio" : `${Math.round(d)}D`}${b === null ? "" : `${Math.round(b)}B`}`;
  const uf = p && p > 0 ? `UF ${Math.round(p).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}` : null;
  const partes = [x.comuna?.trim() || null, tipo, uf, esCodigo(x.codigo) ? textoCodigo(x.codigo) : null].filter((s): s is string => !!s);
  return partes.length ? partes.join(" · ") : null;
}

/** Lo que la página le pasa a la hoja: la cabecera, el veredicto (para la frase del círculo) y cómo se llama volver. */
export interface InfoHojaDepto { cabecera: string | null; veredicto: string | null; volver: string }
export const VOLVER_COPY = { informe: "Ver el informe", depto: "Ver el depto" } as const;
