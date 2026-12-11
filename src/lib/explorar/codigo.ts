// ─────────────────────────────────────────────────────────────────────────────
// EL IDENTIFICADOR DE DEPTOS (F-48213; fase 0 aprobada el 09-dic-2026, decisión 1 del 11-dic-2026: cada aviso activo tiene el suyo).
// docs/franco-operador/identificador-fase0.md · migración 20261213_codigos_deptos.
// · Se escribe «F-» más los dígitos y va SIEMPRE junto al lugar: «La Moneda · F-48213» en una línea o una columna, «el de La Moneda
//   (F-48213)» en lo que dice Franco. Discreto, al final de la línea, en el gris de las cifras secundarias, sin chip.
// · La palabra «código» no se nombra (propuesta 5).
// · Un depto sin código (los avisos que la noche sumó y el cron todavía no numera, o uno nuevo) se muestra igual, sin él.
// Este módulo es puro (lo usan la pantalla, el servidor y el banco).
// ─────────────────────────────────────────────────────────────────────────────

/** «F-48213». */
export const textoCodigo = (n: number): string => `F-${n}`;

/** Un número de código válido (cinco o seis dígitos, sin cero al inicio). */
export const esCodigo = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 10000 && x <= 999999;

/** Al final de una línea: «Metro Macul · 2D1B · 52 m² · F-48213». Sin código, la línea como estaba. */
export function conCodigo(linea: string, codigo: number | null | undefined): string {
  if (!esCodigo(codigo)) return linea;
  return linea ? `${linea} · ${textoCodigo(codigo)}` : textoCodigo(codigo);
}

/** Un nombre de columna con el código («La Moneda · F-48213») dicho en una frase: «La Moneda (F-48213)». */
export const nombreEnProsa = (nombre: string): string => nombre.replace(/ · (F-\d{5,6})$/, " ($1)");

/** Los códigos que escribe la persona: con la F delante, con o sin guion, en mayúscula o minúscula («F-48213», «f48213», «F 48213»).
 *  Sin la F no es un código: «tengo 48213 de pie» habla de un monto. Hasta tres, sin repetir, en el orden en que los escribió. */
export function codigosEnTexto(texto: string): number[] {
  const out: number[] = [];
  for (const m of Array.from(texto.matchAll(/(?<![A-Za-zÁÉÍÓÚÑáéíóúñü0-9])f\s?[-‐–]?\s?(\d{5,6})(?!\d)/gi))) {
    const n = Number(m[1]);
    if (esCodigo(n) && !out.includes(n)) out.push(n);
    if (out.length >= 3) break;
  }
  return out;
}

/** Para DIBUJAR un texto con códigos: el guion de «F-48213» pasa a uno que no se corta (U+2011), para que el código nunca quede partido
 *  entre dos renglones («F-» / «42309», medido en la frase de la comparación a 390 px). Solo en la pantalla: el texto que se guarda, se
 *  compara o va al modelo sigue con el guion de siempre. */
export function sinCortarCodigo(t: string): string {
  return t.replace(/\b([Ff])-(\d{5,6})(?!\d)/g, "$1\u2011$2");
}
