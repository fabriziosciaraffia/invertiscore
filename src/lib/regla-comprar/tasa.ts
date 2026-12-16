// ─────────────────────────────────────────────────────────────────────────────
// LA TASA ELEGIDA, PIEZA POR PIEZA (tanda 9 de la regla de Comprar, 16-dic-2026; docs/motor/regla-comprar-tanda-9.md). Lo que cada lector
// hace con la tasa del mapa, en funciones puras para que la prueba de cada uno sea la llamada exacta: SIN TASA, cada una devuelve lo de
// antes —el mismo objeto o el mismo cuerpo—, así el camino de hoy queda idéntico. Sin nada del servidor: la usan el navegador y las rutas.
// ─────────────────────────────────────────────────────────────────────────────

/** El cuerpo del pedido de la tarjeta al plazo del perfil (/api/explorar/flujo-plazo): sin tasa, `{ ids }`, el de antes. */
export function cuerpoFlujoPlazo(ids: string[], tasa: number | null): { ids: string[]; tasa?: number } {
  return tasa != null ? { ids, tasa } : { ids };
}

/** De dónde sale el gris por aporte de un pin: con el plazo del perfil y tasa elegida, la lista calculada con esa tasa
 *  (/api/explorar/grises-tasa); con el plazo del perfil sin tasa, la de la noche que trajo la página; si no, el flujo del pin. */
export function fuenteGris(p: { conPlazoPerfil: boolean; tasa: number | null; hayGrisesPlazo: boolean }): "tasa" | "plazo" | "pin" {
  if (p.conPlazoPerfil && p.tasa != null) return "tasa";
  if (p.conPlazoPerfil && p.hayGrisesPlazo) return "plazo";
  return "pin";
}

/** Lo que la conversación del mapa suma al cuerpo de cada evento: sin tasa, nada. */
export function mapaDelChat(tasa: number | null | undefined): { mapa?: { tasa: number } } {
  return tasa != null ? { mapa: { tasa } } : {};
}

/** Las condiciones de «De tu plata» con la tasa del mapa: sin tasa, el mismo objeto de antes (sin la clave `tasa`). */
export function finConTasa<F extends { piePct: number; plazo: number }>(fin: F, tasa: number | null | undefined): F | (F & { tasa: number }) {
  return tasa != null ? { ...fin, tasa } : fin;
}

/** Los insumos del activo con la tasa elegida para el crédito: sin tasa, LOS MISMOS (el mismo objeto). */
export function insumosConTasa<X extends { cfg: { uf: number; tasa: number } }>(x: X, tasa: number | null | undefined): X {
  return tasa != null ? { ...x, cfg: { ...x.cfg, tasa } } : x;
}

/** El contexto de Franco con la tasa del mapa: sin tasa, EL MISMO contexto, sin llamar a `calcular`. */
export async function ctxConTasa<C>(c: C, tasa: number | null, calcular: (c: C) => Promise<C>): Promise<C> {
  return tasa == null ? c : calcular(c);
}
