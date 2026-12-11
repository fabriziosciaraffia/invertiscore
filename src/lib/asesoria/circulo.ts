// FRANCO ES EL CÍRCULO EN EL MAPA (el recorrido de la página, corrección del 9-dic-2026 a mediodía, lámina 14). Igual que en el informe:
// abajo a la derecha, se extiende de vez en cuando con una frase y la conversación completa se abre al tocarlo. La franja fija que tenía
// la pregunta, sus botones y el campo salió (tapaba la tira de comparar y un cuarto del mapa, en la prueba de Fabrizio en su teléfono).

export const CIRCULO_COPY = {
  /** Sin perfil (lámina 14): la invitación, una vez por pestaña. */
  invita: "¿Te digo cuáles te alcanzan?",
  /** La X del panel en el computador. */
  cerrar: "Cerrar la conversación",
} as const;

/** Cuánto queda extendida la frase antes de recogerse sola. */
export const CIRCULO_MS = 8000;
/** Sin perfil, cuánto espera la invitación después de llegar al mapa (y de cerrar la bienvenida). */
export const CIRCULO_INVITA_MS = 3000;
/** La invitación ya se mostró en esta pestaña. */
export const CLAVE_INVITA = "franco_circulo_invita";

/** La frase del círculo: la primera oración de lo último que dijo Franco (lo demás se lee al abrir la conversación). */
/** LA BURBUJA SOBRE EL MAPA, CORTA Y ENTERA (tanda 6, B4: «Cerca de Los Leones no te alcanza ninguno; cerca de Salvador, a 3
 *  estaciones, te…»). La primera frase; si es larga y trae «; » (el motivo, que ahora dice el cartel, y lo que sigue), lo que va después;
 *  y la pregunta que la sigue, si cabe. Nunca corta una frase. */
export const BURBUJA_MAX = 96;
export function fraseBurbuja(texto: string): string {
  const t = texto.trim();
  // Corta donde termina una frase (el signo y un espacio), no en el punto de miles («UF 1.590»).
  const frases = t.split(/(?<=[.?!])\s+/).map((x) => x.trim()).filter(Boolean);
  let f = frases[0] ?? t;
  if (f.length > BURBUJA_MAX && f.includes("; ")) { const r = f.slice(f.lastIndexOf("; ") + 2); f = r.charAt(0).toUpperCase() + r.slice(1); }
  const sig = frases[1];
  if (sig && /\?$/.test(sig) && `${f} ${sig}`.length <= BURBUJA_MAX) f = `${f} ${sig}`;
  return f;
}
export function fraseCorta(texto: string): string {
  const t = texto.trim();
  const m = t.match(/^.+?[.?!](?=\s|$)/);
  return m ? m[0] : t;
}
