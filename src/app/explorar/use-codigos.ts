"use client";

// ─────────────────────────────────────────────────────────────────────────────
// EL CÓDIGO DE LOS DEPTOS A LA VISTA (el identificador, 11-dic-2026; lib/explorar/codigo.ts). Como el lugar de la tarjeta: se pide de
// a lo que se ve (POST /api/explorar/codigo, hasta 40), se recuerda en la pestaña y, mientras llega o si no llega, la línea sigue sin
// él (el código va al final de la línea: no reserva espacio ni mueve nada).
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";

const vistos = new Map<string, number | null>();
const pedidos = new Set<string>();
const oyentes = new Set<() => void>();
const avisar = () => { for (const f of Array.from(oyentes)) f(); };
/** Un pedido que no vuelve se corta: la línea sigue sin código. */
const TOPE_MS = 8000;

/** El código de cada id que ya llegó (sin entrada: todavía no llega o no tiene). */
export function useCodigos(ids: readonly string[]): Record<string, number> {
  const [, setTick] = useState(0);
  const clave = ids.join(",");
  useEffect(() => { const f = () => setTick((n) => n + 1); oyentes.add(f); return () => { oyentes.delete(f); }; }, []);
  useEffect(() => {
    const faltan = ids.filter((id) => !vistos.has(id) && !pedidos.has(id)).slice(0, 40);
    if (!faltan.length) return;
    for (const id of faltan) pedidos.add(id);
    const corte = new AbortController();
    const tope = window.setTimeout(() => corte.abort(), TOPE_MS);
    fetch("/api/explorar/codigo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: faltan }), signal: corte.signal })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: Record<string, number>) => { for (const id of faltan) vistos.set(id, typeof d[id] === "number" ? d[id] : null); avisar(); })
      // Sin respuesta no se recuerda: el próximo carrusel lo vuelve a pedir.
      .catch(() => undefined)
      .finally(() => { window.clearTimeout(tope); for (const id of faltan) pedidos.delete(id); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  const out: Record<string, number> = {};
  for (const id of ids) { const n = vistos.get(id); if (typeof n === "number") out[id] = n; }
  return out;
}
