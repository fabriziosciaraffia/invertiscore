// La asesoría en el mapa (27-nov-2026): sin dependencias, para que el código del mapa no arrastre la lista de estaciones.
/** Cómo se dibujan las marcas de «Dónde» en el mapa (polígonos nativos, no pines): la comuna elegida en el azul de Comprar, el
 *  límite de las demás en gris. */
export const ESTILO_MARCAS = {
  elegida: { trazo: "#2B558F", relleno: "#2B558F", opacidad: 0.16 },
  otra: { trazo: "#9A9AA0" },
} as const;

/** Los 3 mejores numerados en el mapa (Franco en celular v2, 02-dic-2026, lámina 07): el activo en tinta, los otros en el azul de
 *  Comprar con su número en blanco y un borde blanco; el resto de los deptos queda como puntos tenues; las etiquetas de comuna en azul. */
export const ESTILO_NUMERADOS = {
  activo: "#0F0F0F",
  otro: "#2B558F",
  numero: "#FFFFFF",
  borde: "#FFFFFF",
  tenue: "#9DB3CF",
  etiqueta: "#2B558F",
  /** Las comunas que todavía no elige (lámina 04, v2.1): el número en gris, en el lugar de su nombre. */
  etiquetaOtra: "#5B6472",
} as const;
