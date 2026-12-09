// ─────────────────────────────────────────────────────────────────────────────
// UN DEPTO NOMBRADO POR SU PRECIO (agregado a la cuarta prueba del recorrido, punto 8; 09-dic-2026, de la prueba de Fabrizio en su
// teléfono: «Por qué el de uf 1589 se arrienda más caro?»). «el de uf 1589», «el de 1.589», «el de UF 1.589», «el de 1589 uf», con o sin
// punto, con margen por el redondeo de la tarjeta. Puro: lo usan la comparación del chat y los deptos a la vista (clasificar), y lo prueba
// FRANCO-BASE §31. Cuando exista el identificador de deptos (F-48213), también por código: eso queda para la parte 2.
// ─────────────────────────────────────────────────────────────────────────────

/** Diferencia aceptada entre lo escrito y el precio: 0,5 % o una UF (la tarjeta redondea a la UF). */
export const MARGEN_PRECIO = { pct: 0.005, uf: 1 } as const;

const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// Un número de UF: con punto de miles (1.589, 12.400) o sin él (1589, 12400). Entre UF 300 y 99.999.
const NUM = String.raw`(\d{1,2}[.\s]\d{3}|\d{3,5})`;
const REFS = [
  new RegExp(String.raw`\b(?:el|ese|este|del|al|la|ese depto|el depto|el departamento)\s+de\s+(?:uf\s*)?${NUM}(?:\s*uf)?\b`),
  new RegExp(String.raw`\b(?:el|ese|este|del|al) que (?:cuesta|vale|sale|esta en|publican en)\s+(?:uf\s*)?${NUM}(?:\s*uf)?\b`),
  new RegExp(String.raw`\buf\s*${NUM}\b`),
  new RegExp(String.raw`\b${NUM}\s*uf\b`),
];

/** El precio que la frase usa para nombrar un depto, y el pedazo de la frase que lo dice; null si no nombra ninguno. `conArticulo`: solo
 *  «el de …» o «el que cuesta …» (los deptos a la vista: «tengo UF 1.589 de pie» es un monto, no un depto). */
export function precioNombrado(texto: string, conArticulo = false): { uf: number; trozo: string } | null {
  const t = normal(texto);
  for (const re of conArticulo ? REFS.slice(0, 2) : REFS) {
    const m = t.match(re);
    if (!m) continue;
    const uf = Number(m[1].replace(/[.\s]/g, ""));
    if (uf >= 300 && uf <= 99_999) return { uf, trozo: m[0] };
  }
  return null;
}

/** La frase con el precio cambiado por el nombre del depto («el de uf 1589» → «el de Cumming»). */
export function nombrarPorPrecio(texto: string, trozo: string, nombre: string): string {
  return normal(texto).replace(trozo, `el de ${normal(nombre)}`);
}

/** El depto de la lista cuyo precio es el nombrado (el más cercano dentro del margen; ninguno si dos quedan igual de cerca). */
export function deptoPorPrecio<T extends { precioUF: number }>(uf: number, deptos: readonly T[]): T | null {
  const dentro = deptos
    .map((d) => ({ d, dif: Math.abs(d.precioUF - uf) }))
    .filter((x) => x.dif <= Math.max(MARGEN_PRECIO.uf, x.d.precioUF * MARGEN_PRECIO.pct))
    .sort((a, b) => a.dif - b.dif);
  if (!dentro.length) return null;
  if (dentro.length > 1 && dentro[1].dif === dentro[0].dif) return null;
  return dentro[0].d;
}
