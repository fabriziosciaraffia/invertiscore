"use client";
// ─────────────────────────────────────────────────────────────────────────────
// EL CÍRCULO DE FRANCO Y SU FRASE (paso 6 del recorrido, parte D, 18-dic-2026; punto 12 de la aprobación de la FASE 0). Sacado de
// asesoria.tsx SIN CAMBIAR EL MAPA: el mapa dibuja con esto exactamente el mismo marcado que antes (las clases, los data-asesoria, el
// estilo con --as-abajo y la letra de la marca), y el reloj que extiende la frase y la recoge es el mismo. Mi perfil lo usa con sus
// propias clases (el círculo es un enlace al chat) y sus frases por bloque. Lo fija el tier MI-PERFIL §15 (incluida la igualdad del
// marcado del mapa contra el de antes).
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { MarcaF } from "@/components/chrome/MarcaF";
import { CIRCULO_MS } from "@/lib/asesoria/circulo";

type Datos = Record<`data-${string}`, string>;

/** El círculo: un botón (el mapa) o un enlace (Mi perfil), con la F de la marca. */
export function BotonCirculo(p: { clase: string; etiqueta: string; datos: Datos; onClick?: () => void; href?: string; estilo?: CSSProperties; colorMarca?: string }) {
  const marca = <MarcaF tamano={28} color={p.colorMarca} />;
  if (p.href) return <a className={p.clase} href={p.href} aria-label={p.etiqueta} {...p.datos} style={p.estilo}>{marca}</a>;
  return <button type="button" className={p.clase} onClick={p.onClick} aria-label={p.etiqueta} {...p.datos} style={p.estilo}>{marca}</button>;
}

/** La frase con que se extiende: un botón que hace lo mismo que el círculo (o abre su tema). */
export function BurbujaCirculo(p: { clase: string; datos: Datos; onClick: () => void; estilo?: CSSProperties; children: ReactNode }) {
  return (
    <button type="button" className={p.clase} onClick={p.onClick} {...p.datos} style={p.estilo}>
      <span className="as-burbuja-t">{p.children}</span>
    </button>
  );
}

/** EL RELOJ DE LA FRASE: se extiende cuando la frase cambia (después de `esperaMs`) y se recoge sola a los CIRCULO_MS. Inactivo o sin
 *  frase, recogida. Con `claveUnaVez`, sale una sola vez por pestaña (sessionStorage). */
export function useBurbujaCirculo(texto: string | null, activa: boolean, o?: { esperaMs?: number; claveUnaVez?: string } | null): [string | null, (x: string | null) => void] {
  const [burbuja, setBurbuja] = useState<string | null>(null);
  const espera = o?.esperaMs ?? 0, clave = o?.claveUnaVez ?? null;
  useEffect(() => {
    if (!activa || !texto) { setBurbuja(null); return; }
    if (clave) { try { if (window.sessionStorage.getItem(clave)) return; } catch { /* sin almacenamiento */ } }
    const t0 = window.setTimeout(() => {
      setBurbuja(texto);
      if (clave) { try { window.sessionStorage.setItem(clave, "1"); } catch { /* sin almacenamiento */ } }
    }, espera);
    const t1 = window.setTimeout(() => setBurbuja(null), espera + CIRCULO_MS);
    return () => { window.clearTimeout(t0); window.clearTimeout(t1); };
    // La frase y si está activa deciden; la espera y la clave van con la frase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, activa]);
  return [burbuja, setBurbuja];
}

/** LA FRASE NO TAPA NADA (la regla de Mi perfil en computador, 19-dic-2026; la usa Mis deptos): ¿la caja de la frase cruza un control, una
 *  foto o una línea de texto de `raiz`? Se mide por las líneas del texto (getClientRects), no por la caja de su bloque. */
export function fraseTapaAlgo(burbuja: HTMLElement, raiz: HTMLElement): boolean {
  const b = burbuja.getBoundingClientRect();
  const choca = (r: DOMRect | DOMRectReadOnly) => r.width > 0 && r.height > 0 && r.left < b.right + 4 && r.right > b.left - 4 && r.top < b.bottom + 4 && r.bottom > b.top - 4;
  for (const el of Array.from(raiz.querySelectorAll<HTMLElement>("a, button, input, img, [role=tab]"))) {
    if (burbuja.contains(el) || el.closest("[data-circulo]")) continue;
    if (choca(el.getBoundingClientRect())) return true;
  }
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const rango = document.createRange();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.textContent?.trim() || burbuja.contains(n) || (n.parentElement && n.parentElement.closest("[data-circulo]"))) continue;
    rango.selectNodeContents(n);
    for (const r of Array.from(rango.getClientRects())) if (choca(r)) return true;
  }
  return false;
}
