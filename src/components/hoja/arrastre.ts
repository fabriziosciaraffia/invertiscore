"use client";
// ─────────────────────────────────────────────────────────────────────────────
// LAS HOJAS SE CIERRAN ARRASTRANDO (09-dic-2026, pedido F de Fabrizio en el recorrido de la página). En su teléfono, tirar hacia abajo la
// barrita de la hoja de Franco no hacía nada, y el gesto lo tomaba el navegador: recargaba la página y perdía lo que estaba haciendo.
// · `useArrastrarParaCerrar`: la barrita y la cabecera de una hoja llevan estos manejadores; con el dedo, la hoja sigue al arrastre hacia
//   abajo, y al soltar se cierra si bajó más de UMBRAL_CIERRE_PX (o si se tiró rápido); si no, vuelve a su lugar. Lo que se toca adentro
//   (botones, enlaces, campos) no arrastra. Con el mouse no hace nada: en el computador las hojas son paneles.
// · `useSinRecargar`: mientras haya una hoja abierta, `html.hoja-abierta` (globals.css) apaga el «tirar para actualizar» del navegador.
// Cada hoja con barrita lo usa; la que no se arrastra no lleva barrita (franco-celular-catch-test › §F).
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, type CSSProperties, type PointerEvent as PE, type RefObject } from "react";

/** Lo que tiene que bajar la hoja para cerrarse al soltar. */
export const UMBRAL_CIERRE_PX = 80;
/** Tirada rápida: pasando 24 px a esta velocidad (px por ms), cierra aunque no llegue al umbral. */
const VELOCIDAD_CIERRE = 0.5;
/** Lo que dura la salida de la hoja antes de cerrarla. */
const SALIDA_MS = 160;
/** Lo que se toca adentro de la zona y no arrastra. */
const INTERACTIVO = "button, a, input, textarea, select, label, [role='button'], [role='radio'], [role='switch']";

let abiertas = 0;
/** Mientras `activa`, tirar hacia abajo no recarga la página (Chrome y Safari del teléfono; overscroll-behavior en html.hoja-abierta). */
export function useSinRecargar(activa: boolean) {
  useEffect(() => {
    if (!activa) return;
    abiertas += 1;
    document.documentElement.classList.add("hoja-abierta");
    return () => {
      abiertas = Math.max(0, abiertas - 1);
      if (!abiertas) document.documentElement.classList.remove("hoja-abierta");
    };
  }, [activa]);
}

export interface ZonaArrastre {
  onPointerDown: (e: PE<HTMLElement>) => void;
  onPointerMove: (e: PE<HTMLElement>) => void;
  onPointerUp: (e: PE<HTMLElement>) => void;
  onPointerCancel: (e: PE<HTMLElement>) => void;
  style: CSSProperties;
}

/** Decide al soltar (puro, para el tier): cierra si bajó lo suficiente, o si se tiró rápido. */
export function cierraAlSoltar(dy: number, velocidadPxMs: number): boolean {
  return dy > UMBRAL_CIERRE_PX || (dy > 24 && velocidadPxMs > VELOCIDAD_CIERRE);
}

export function useArrastrarParaCerrar(p: { hoja: RefObject<HTMLElement | null>; alCerrar: () => void; activo?: boolean }): ZonaArrastre {
  const activo = p.activo !== false;
  useSinRecargar(activo);
  const a = useRef<{ id: number; y0: number; y: number; t: number; dy: number; vel: number } | null>(null);
  const cerrar = useRef(p.alCerrar);
  cerrar.current = p.alCerrar;
  const poner = (dy: number, animar: boolean) => {
    const el = p.hoja.current;
    if (!el) return;
    el.style.transition = animar ? `transform ${SALIDA_MS}ms ease-out` : "none";
    el.style.transform = dy > 0 ? `translateY(${dy}px)` : "";
  };
  const terminar = (e: PE<HTMLElement>, cancelado: boolean) => {
    const x = a.current;
    if (!x || x.id !== e.pointerId) return;
    a.current = null;
    if (!cancelado && cierraAlSoltar(x.dy, x.vel)) {
      poner(Math.max(x.dy, p.hoja.current?.offsetHeight ?? 400), true);
      window.setTimeout(() => {
        cerrar.current();
        // Si la hoja sigue montada (se oculta en vez de desmontarse), vuelve a su lugar para la próxima vez.
        const el = p.hoja.current;
        if (el) { el.style.transition = ""; el.style.transform = ""; }
      }, SALIDA_MS);
    } else poner(0, true);
  };
  return {
    onPointerDown: (e) => {
      if (!activo || e.pointerType === "mouse") return;
      if ((e.target as HTMLElement).closest(INTERACTIVO)) return;
      a.current = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, dy: 0, vel: 0 };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sin captura: sigue igual */ }
    },
    onPointerMove: (e) => {
      const x = a.current;
      if (!x || x.id !== e.pointerId) return;
      const dt = Math.max(1, e.timeStamp - x.t);
      x.vel = (e.clientY - x.y) / dt;
      x.y = e.clientY;
      x.t = e.timeStamp;
      x.dy = Math.max(0, e.clientY - x.y0);
      poner(x.dy, false);
    },
    onPointerUp: (e) => terminar(e, false),
    onPointerCancel: (e) => terminar(e, true),
    // El navegador no toma el gesto en la zona (ni scroll ni «tirar para actualizar»): lo toma la hoja.
    style: activo ? { touchAction: "none" } : {},
  };
}
