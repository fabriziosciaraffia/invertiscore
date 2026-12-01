// ─────────────────────────────────────────────────────────────────────────────
// EL CONTEO CON MÁS FINANCIAMIENTO (Parte A, 01-dic-2026, regla por depto aprobada por Fabrizio). Corre en el navegador, sin red:
// con financiamiento 80 % es la regla de siempre (el precio bajo el tope); con 85 % o 90 %, cada depto entra con el tramo de pie más
// alto que el pie de la persona cubre (tope/regla.ts › tramoDelDepto) y, si es el 15 % o el 10 %, solo si sigue siendo Comprar con ese
// pie (la marca que manda /api/asesoria/tramos). Un depto que alcanza al 20 % queda: el conteo nunca baja.
// Medido el 01-dic-2026 con 17.379 filas evaluadas: ningún depto es Comprar al 15 % o al 10 % sin serlo al 20 %, así que los candidatos
// son los mismos Comprar de hoy, cada uno con su marca.
// ─────────────────────────────────────────────────────────────────────────────
import { tramoDelDepto, type Financiamiento } from "@/lib/tope/regla";

/** La marca de un Comprar: 1 = sigue siendo Comprar con pie 15 %, 2 = con pie 10 % (se suman). */
export const MARCA_15 = 1;
export const MARCA_10 = 2;

/** ¿Este depto le alcanza con su pie, su crédito y su financiamiento? `marca` undefined = todavía no llegan las marcas (solo el 20 %). */
export function alcanzaDepto(precioUF: number, cap: { pieUF: number; creditoUF: number; financiamiento: Financiamiento; topeUF: number }, marca: number | undefined): boolean {
  if (precioUF > cap.topeUF) return false;
  const t = tramoDelDepto({ precioUF, pieUF: cap.pieUF, creditoUF: cap.creditoUF, financiamiento: cap.financiamiento });
  if (t === 20) return true;
  if (t == null || marca == null) return false;
  return t === 15 ? (marca & MARCA_15) !== 0 : (marca & MARCA_10) !== 0;
}
