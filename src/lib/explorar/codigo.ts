// ─────────────────────────────────────────────────────────────────────────────
// EL IDENTIFICADOR DE DEPTOS (F-48213; fase 0 aprobada el 09-dic-2026, decisión 1 del 11-dic-2026: cada aviso activo tiene el suyo).
// docs/franco-operador/identificador-fase0.md · migración 20261213_codigos_deptos.
// · Se escribe «F-» más los dígitos y va SIEMPRE junto al lugar: «La Moneda · F-48213» en una línea o una columna, «el de La Moneda
//   (F-48213)» en lo que dice Franco. Discreto, al final de la línea, en el gris de las cifras secundarias, sin chip.
// · En la cabecera de una comparación (la vista y el chat) el código va en su propio renglón, debajo del nombre y sin el punto
//   (12-dic-2026; partirNombre, formaCabecera).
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

/** Lo que Franco dice, tal como se dibuja en su burbuja (12-dic-2026, pedido de Fabrizio): el código con el guion que no se corta
 *  (sinCortarCodigo) y el «%» pegado a su número. La usan las tres conversaciones (el chat del mapa, la asesoría y la barra del depto);
 *  el banco revisa con ella que ninguna respuesta deje un código que se parta. Solo en la pantalla: lo guardado sigue con el guion de siempre. */
export function textoBurbujaFranco(t: string): string {
  return sinCortarCodigo(t).replace(/(\d) %/g, "$1\u00a0%");
}

/** El nombre de una columna de comparación y su código por separado, sin el punto («Los Leones · F-70397» → «Los Leones» + «F-70397»).
 *  La cabecera de la vista y del chat los dibuja en renglones distintos (el identificador, 12-dic-2026). */
export function partirNombre(nombre: string): { nombre: string; codigo: string | null } {
  const m = nombre.match(/^(.*?) · (F-\d{5,6})$/);
  return m ? { nombre: m[1], codigo: m[2] } : { nombre, codigo: null };
}

/** Cómo se acomoda la cabecera de las columnas: en el teléfono (menos de 768 px) el código va siempre en su propio renglón; en notebook y
 *  escritorio, «Nombre · F-…» en una línea solo si cabe en TODAS las columnas (`lleno` = ancho de la línea entera, `caja` = el de la
 *  columna); si en una no cabe, todas pasan a la forma del teléfono, para que los códigos queden a la misma altura. */
export function formaCabecera(medidas: ReadonlyArray<{ lleno: number; caja: number }>, anchoVentana: number): "linea" | "apilado" {
  if (anchoVentana < 768 || !medidas.length) return "apilado";
  return medidas.every((m) => m.lleno <= m.caja) ? "linea" : "apilado";
}
