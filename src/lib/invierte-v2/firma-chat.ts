// ─────────────────────────────────────────────────────────────────────────────
// «INVERTIR CON FRANCO» DESDE LA CONVERSACIÓN (las dos puertas de un depto, 04-dic-2026; lámina B-invertir-con-franco). Una sola hoja
// con nombres, apellidos, RUT y WhatsApp, todos obligatorios, y «Firmar y seguir». El pie sale del perfil de la asesoría (no se vuelve a
// preguntar) y la urgencia queda vacía, como en «Seguir con estos deptos». La orden y su texto NO cambian: se firma la vigente, y la regla
// de la base se respeta —la casilla y la lectura hasta el final (`check` en inv_ordenes)—: «Firmar y seguir» junto a «Qué firmas» es
// aceptarla, y quien no la leyó la lee en la misma hoja antes de firmar. Lo fija el tier FRANCO-BASE §10.
// ─────────────────────────────────────────────────────────────────────────────
import { normalizarWhatsapp } from "@/lib/invierte/invierte";
import { validarFirma, type PedidoFirma, type ErrorFirma } from "./flujo";

import { INVERTIR_CON_FRANCO } from "@/lib/franco-conversa/base/puertas";
import type { SumadoFirma } from "@/lib/franco-conversa/base/estado";
export { INVERTIR_CON_FRANCO };

export const HOJA_FIRMA_COPY = {
  titulo: INVERTIR_CON_FRANCO,
  // Con las palabras de la lámina B (05-dic-2026, encargo de Fabrizio): «gestionar este depto por ti» no se entendía.
  franco: "Bien. Tu perfil ya lo tengo. Para invertir en este depto con Franco me faltan tu firma en la orden de visita y un WhatsApp para avisarte.",
  queFirmas: "Qué firmas",
  queFirmasTexto: "Que Franco te acompaña en este depto. No te obliga a comprar y no tiene costo para ti.",
  leerOrden: "Leer la orden completa",
  leeHastaElFinal: "Lee la orden hasta el final para firmar.",
  nombres: "Nombres",
  apellidos: "Apellidos",
  rut: "RUT",
  rutPlaceholder: "Ejemplo: 12.345.678-9",
  whatsapp: "WhatsApp",
  whatsappPlaceholder: "Ejemplo: +56 9 1234 5678",
  firmar: "Firmar y seguir",
  firmando: "Firmando…",
  ahoraNo: "Ahora no",
  faltaWhatsapp: "Escribe un WhatsApp de Chile: +56 9 y 8 números.",
  error: "No pudimos guardar tu firma. Inténtalo de nuevo.",
  cargando: "Preparando tu orden…",
} as const;

export interface PedidoFirmaChat { firma: PedidoFirma; whatsapp: string }
export type ErrorFirmaChat = ErrorFirma | "whatsapp";

/** Lo mismo que exige la firma de siempre (`validarFirma`), más el WhatsApp de Chile. */
export function validarFirmaChat(b: Record<string, unknown> | null | undefined): { ok: true; pedido: PedidoFirmaChat } | { ok: false; error: ErrorFirmaChat } {
  const v = validarFirma(b);
  if (!v.ok) return v;
  const whatsapp = normalizarWhatsapp((b ?? {}).whatsapp);
  if (!whatsapp) return { ok: false, error: "whatsapp" };
  return { ok: true, pedido: { firma: v.pedido, whatsapp } };
}

/** Lo que la hoja necesita saber antes de abrirse (GET /api/invierte-v2/firmar-depto). */
export interface EstadoFirmaChat {
  /** Ya firmó la orden vigente: no hay hoja, el depto se suma y se abre. */
  firmo: boolean;
  /** El depto ya está en Mis deptos. */
  enMisDeptos: boolean;
  /** Tiene el perfil de la asesoría: la hoja de cuatro campos (sin él, el flujo de dos pasos de siempre). */
  conPerfil: boolean;
  whatsapp: string;
  /** «Ñuñoa · 2D2B · 58 m²», el depto de la cláusula 1 (el mismo que escribe el servidor). */
  deptoCorto: string | null;
}

/** El resultado de firmar o sumar: el depto quedó en Mis deptos, o por qué no (Franco lo dice en una línea). */
export type SumadoChat = SumadoFirma;
export const URL_FIRMAR_DEPTO = "/api/invierte-v2/firmar-depto";
