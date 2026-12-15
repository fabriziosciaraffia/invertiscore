"use client";
// ─────────────────────────────────────────────────────────────────────────────
// SIN PUNTAJE EN INVIERTE CON FRANCO CON LA REGLA NUEVA (tanda 6, 15-dic-2026; Fabrizio: «sin puntaje en ninguna de las siete piezas de
// Invierte»). El layout de /invierte dice si la regla vale para la persona (`reglaEncendida`, con el interruptor en «prueba» solo para
// las cuentas de prueba) y cada chip de veredicto del flujo pasa por `ChipInvierte`: con la regla, el chip va sin el número. Sin la
// regla, el chip es el de siempre (el puntaje solo en un Comprar). Fuera del layout (las hojas de contacto del mapa y de la selección),
// el valor por defecto es el de hoy: ahí el puntaje ya llega en null desde los datos cuando la regla vale.
// ─────────────────────────────────────────────────────────────────────────────
import { createContext, useContext, type ReactNode } from "react";
import { ChipVeredicto } from "@/components/analysis/shared/ChipVeredicto";
import type { Veredicto } from "@/lib/types";
import { etiquetaRegla } from "@/lib/regla-comprar/tarjeta";

const SinPuntaje = createContext(false);

export function PuntajeInvierte({ sinPuntaje, children }: { sinPuntaje: boolean; children: ReactNode }) {
  return <SinPuntaje.Provider value={sinPuntaje}>{children}</SinPuntaje.Provider>;
}

/** El puntaje que muestra el chip: solo en un Comprar y solo sin la regla nueva. */
export const puntajeDelChip = (v: string, score: number | null | undefined, sinPuntaje: boolean): number | null => (!sinPuntaje && v === "COMPRAR" ? score ?? null : null);

/** Con la regla, el nombre del nivel: «Comprar», «Ajustar», «No conviene» (el tercero no dice «Buscar otro»). */
export const etiquetaDelChip = (v: string, sinPuntaje: boolean): string | null => (sinPuntaje ? etiquetaRegla(v) : null);

/** Si la regla vale en esta pantalla (para los textos del flujo que no son chip, como el resumen de TarjetaOtra). */
export const useSinPuntaje = (): boolean => useContext(SinPuntaje);

export function ChipInvierte({ v, score }: { v: Veredicto; score: number | null | undefined }) {
  const sin = useContext(SinPuntaje);
  return <ChipVeredicto v={v} puntaje={puntajeDelChip(v, score, sin)} etiqueta={etiquetaDelChip(v, sin)} />;
}
