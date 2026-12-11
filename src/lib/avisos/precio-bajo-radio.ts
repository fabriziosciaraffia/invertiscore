// ─────────────────────────────────────────────────────────────────────────────
// EL AVISO PUBLICADO MUY BAJO EL PRECIO DE LAS VENTAS DE SU RADIO (decisión de Fabrizio, 11-dic-2026; docs/motor/avisos-mal-publicados-
// diseno.md). Espejo EXACTO del predicado SQL de la migración 20261214_avisos_precio_bajo_radio, que saca el aviso del mapa, la lista, las
// cuentas, el semanal, sus 3 y lo que Franco propone:
//   coalesce((ae.venta->>'n')::numeric, 0) >= 10 and (ae.venta->>'precioM2UF')::numeric > 0 and sp.superficie_m2 > 0
//   and ae.precio_uf < 0.6 * (ae.venta->>'precioM2UF')::numeric * sp.superficie_m2
// El tier PRECIO-BAJO-RADIO exige que las dos constantes coincidan con los literales del SQL. Lo usan los casos de borde que leen el aviso
// fuera de esas funciones: el código F-… y comparar en Franco («Ese depto ya no está en el mapa.»), «Analizar este» (avisa antes de
// gastar el crédito) y Mis deptos («Precio por revisar»). Puro: no lee la base.
// ─────────────────────────────────────────────────────────────────────────────

export const PRECIO_BAJO_RADIO_FACTOR = 0.6;
export const PRECIO_BAJO_RADIO_MIN_N = 10;

/** Lo que la noche guarda en `avisos_evaluados.venta`: el precio por m² de las ventas del radio y cuántas son. */
export interface VentaRadio { precioM2UF?: number | string | null; n?: number | string | null }

/** Las cifras de la marca, o null si el aviso no la lleva (sin radio, con menos de 10 ventas, sin m² o sobre el corte). */
export function precioBajoRadio(precioUF: number | string | null | undefined, m2: number | string | null | undefined, venta: VentaRadio | null | undefined):
  { precioM2UF: number; radioM2UF: number; razon: number; n: number } | null {
  const p = Number(precioUF ?? 0), sup = Number(m2 ?? 0), n = Number(venta?.n ?? 0), radio = Number(venta?.precioM2UF ?? 0);
  if (!(n >= PRECIO_BAJO_RADIO_MIN_N) || !(radio > 0) || !(sup > 0) || !(p > 0)) return null;
  if (!(p < PRECIO_BAJO_RADIO_FACTOR * radio * sup)) return null;
  return { precioM2UF: p / sup, radioM2UF: radio, razon: p / sup / radio, n };
}

/** Los textos de la marca (decisiones de Fabrizio del 11-dic-2026). */
export const PRECIO_BAJO_RADIO_COPY = {
  /** El código F-… o comparar en Franco de un aviso marcado: igual que un aviso dado de baja, sin estado nuevo. */
  fueraDelMapa: "Ese depto ya no está en el mapa.",
  /** «Analizar este»: antes de gastar el crédito. */
  avisoAnalizar: "El precio de este aviso es muy bajo para su zona. Puede estar mal publicado.",
  /** Mis deptos: en vez del veredicto. */
  porRevisar: "Precio por revisar",
} as const;
