// ─────────────────────────────────────────────────────────────────────────────
// «¿QUÉ HAGO AHORA?» SEGÚN LA ETAPA (Franco dentro del depto, parte 3, 06-dic-2026; pasada de Claude en Chrome, falla 2). La respuesta sale
// de la etapa real del depto y de quién tiene el turno, con las mismas palabras que «Lo que sigue» de su página (loQueSigue): «En pausa»,
// «Te toca a ti» o «Franco está en eso», que Franco dice en primera persona («Lo estoy viendo yo»). Un guion por etapa, incluida la pausa.
// Antes decía siempre «la compra la llevo yo. Lo que te toca está en Lo que sigue», también con el depto en pausa. Puro: lo fija el tier.
// ─────────────────────────────────────────────────────────────────────────────
import type { Etapa } from "@/lib/invierte-v2/depto-flujo";
import { B4_COPY, TEXTO_ETAPA } from "@/lib/invierte-v2/b4";

/** Lo que el servidor sabe de «Lo que sigue» (lo-que-sigue-servidor.ts), ya sin lo que no se dice (botones, cifras). */
export interface SiguienteFranco { etapa: Etapa; chip: string | null; titulo: string | null; texto: string | null; noAvanzaMotivo: string | null }

export const SIGUIENTE_COPY = {
  pausa: "Está en pausa",
  teToca: "Te toca a ti",
  loVeoYo: "Lo estoy viendo yo",
  enSuPagina: "Lo tienes en «Lo que sigue».",
  enMiDepto: "Lo tienes en su página de Mis deptos.",
  noAvanza: "Este depto no avanzó: no todos se pueden gestionar. Sigo trabajando con tus otras opciones.",
  dejoDeConvenir: "Este depto no avanzó: al confirmar dónde está, los números cambiaron y dejó de convenir. Sigo trabajando con tus otras opciones.",
  etapa: (e: string) => `Este depto está en la etapa «${e}».`,
} as const;

/** Lo que la página dice de Franco, dicho por Franco. Ojo: «está» termina en una letra con tilde, que para `\b` no es letra: el borde
 *  de la derecha va con un lookahead. */
export function enPrimera(t: string): string {
  return t
    .replace(/\bFranco está(?=\s|$)/g, "estoy").replace(/\bFranco le está\b/g, "le estoy").replace(/\bFranco te va a\b/g, "te voy a")
    .replace(/\bFranco la va a\b/g, "la voy a").replace(/\bFranco lo va a\b/g, "lo voy a").replace(/\bFranco va a\b/g, "voy a")
    .replace(/\bTe avisamos\b/g, "Te aviso").replace(/\bte avisamos\b/g, "te aviso").replace(/\bSeguimos\b/g, "Sigo")
    .replace(/^estoy/, "Estoy");
}
const sinPunto = (t: string) => t.trim().replace(/[.:]+$/, "");
const minus = (t: string) => (t ? t[0].toLowerCase() + t.slice(1) : t);
const conPunto = (t: string) => (/[.?!]$/.test(t.trim()) ? t.trim() : `${t.trim()}.`);
/** Una frase (una idea por mensaje: el título ya es la primera). */
const primera = (t: string) => conPunto(t.split(/(?<=[.?!])\s+/)[0]);

/** LA FRASE, por etapa y por quién tiene el turno. `pantalla`: en el informe, lo que te toca está en la página de Mis deptos. */
export function fraseSiguiente(s: SiguienteFranco, pantalla: "informe" | "mis_deptos"): string {
  if (s.etapa === "no_avanza") return s.noAvanzaMotivo === "dejo_de_convenir" ? SIGUIENTE_COPY.dejoDeConvenir : SIGUIENTE_COPY.noAvanza;
  if (!s.chip || !s.titulo) return `${SIGUIENTE_COPY.etapa(TEXTO_ETAPA[s.etapa] ?? s.etapa)} ${pantalla === "informe" ? SIGUIENTE_COPY.enMiDepto : SIGUIENTE_COPY.enSuPagina}`;
  if (s.chip === B4_COPY.pausaChip) {
    // «Tienes un acuerdo por otro depto. Este depto queda en pausa.»: la primera frase, más lo que pasa si ese negocio no sigue.
    const porque = minus(sinPunto(s.titulo.split(/(?<=\.)\s+/)[0]));
    return `${SIGUIENTE_COPY.pausa}: ${porque}.${s.texto ? ` ${primera(enPrimera(s.texto))}` : ""}`;
  }
  if (s.chip === "Te toca a ti") return `${SIGUIENTE_COPY.teToca}: ${minus(sinPunto(s.titulo))}. ${pantalla === "informe" ? SIGUIENTE_COPY.enMiDepto : SIGUIENTE_COPY.enSuPagina}`;
  if (s.chip === "Franco está en eso") {
    const t = sinPunto(s.titulo);
    const que = /^Franco está /.test(t) ? t.replace(/^Franco está /, "") : minus(enPrimera(t));
    return `${SIGUIENTE_COPY.loVeoYo}: ${que}.${s.texto ? ` ${primera(enPrimera(s.texto))}` : ""}`;
  }
  return `${conPunto(enPrimera(s.titulo))}${s.texto ? ` ${primera(enPrimera(s.texto))}` : ""}`;
}
