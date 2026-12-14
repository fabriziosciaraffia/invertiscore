// ─────────────────────────────────────────────────────────────────────────────
// LAS PALABRAS QUE FRANCO NO DICE (base de la conversación, 03-dic-2026; la lista canónica de la doctrina, analysis-voice-franco
// § 2.1 «Reglas de tuteo y dialecto»). Vale para las plantillas (lo fija el tier FRANCO-BASE) y para lo que escriba el modelo en una
// duda (parte 2). Se busca sobre el texto en minúsculas y sin tildes, por palabra completa.
// ─────────────────────────────────────────────────────────────────────────────

/** Voseo argentino: «vos», «tenés», «pensá»… (sin tilde, para leer también lo escrito sin ellas). */
export const VOSEO = ["vos", "tenes", "queres", "podes", "sabes", "sos", "aportas", "pensa", "mira", "decime", "contame", "fijate", "avisame", "deci", "hace", "veni", "anda", "escribi", "toca", "elegi", "busca", "crea"] as const;
/** Coloquialismos rioplatenses. */
export const RIOPLATENSES = ["dale", "che", "ponele", "barbaro", "re bien", "posta", "boludo"] as const;
/** Chilenismos coloquiales. */
export const CHILENISMOS = ["cachai", "weon", "po", "bacan", "fome", "al tiro", "a firme"] as const;
/** Cercanía forzada. */
export const CERCANIA = ["hermano", "compadre", "amigo"] as const;
/** Arranques de cliché. */
export const CLICHES = ["te voy a hablar claro", "vamos al grano", "esto es asi"] as const;
/** Se dice «complementar renta», nunca «sumar renta» (decisión de Fabrizio, 04-dic-2026): vale para las plantillas y para el modelo. */
export const SUMAR_RENTA = ["sumar renta", "sumar rentas", "sumar la renta", "sumar las rentas", "sumar mi renta", "sumar tu renta", "sumar su renta", "sumas renta", "sumas tu renta", "sumo renta", "sumo mi renta", "sumamos renta", "suma renta", "suma tu renta", "sumando renta", "sumando tu renta"] as const;

/** Frases que Franco no dice (segunda prueba de Fabrizio, 04-dic-2026, puntos 3 y 5): «tirarte una lista» suena a desgano, y lo que
 *  Franco muestra CONVIENE: nunca «los que más se acercan a convenir». */
export const FRASES_FRANCO = ["tirarte", "tirarle", "tirar una lista", "acercan a convenir", "acerca a convenir", "casi convienen", "casi conviene"] as const;

const sinTildes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Las formas del voseo que se confunden con el tuteo sin tilde («mira», «toca», «hace»…): solo cuentan CON la tilde aguda. */
const VOSEO_CON_TILDE = new Set(["sabes", "aportas", "pensa", "mira", "deci", "hace", "veni", "anda", "escribi", "toca", "elegi", "busca", "crea", "avisame", "fijate"]);
const TILDE_AGUDA: Record<string, RegExp> = {
  // Sin `\b` al final: «á» no es letra para `\b` de JS, así que «mirá este» no tendría borde. Se pide que no siga una letra.
  sabes: /sabés/i, aportas: /aportás/i, pensa: /pensá(?![a-záéíóúñ])/i, mira: /mirá(?![a-záéíóúñ])/i, deci: /decí(?![a-záéíóúñ])/i, hace: /hacé(?![a-záéíóúñ])/i,
  veni: /vení(?![a-záéíóúñ])/i, anda: /andá(?![a-záéíóúñ])/i, escribi: /escribí(?![a-záéíóúñ])/i, toca: /tocá(?![a-záéíóúñ])/i, elegi: /elegí(?![a-záéíóúñ])/i,
  busca: /buscá(?![a-záéíóúñ])/i, crea: /creá(?![a-záéíóúñ])/i, avisame: /(^|[^a-záéíóúñ])avisame(?![a-záéíóúñ])/i, fijate: /(^|[^a-záéíóúñ])fijate(?![a-záéíóúñ])/i,
};

/** La primera palabra prohibida que trae el texto (con su grupo), o null. */
export function palabraProhibida(texto: string): { palabra: string; grupo: "voseo" | "rioplatense" | "chilenismo" | "cercania" | "cliche" | "sumar_renta" | "frase" } | null {
  const t = sinTildes(texto);
  const hay = (p: string) => new RegExp(`(^|[^a-z0-9ñ])${p.replace(/ /g, "\\s+")}($|[^a-z0-9ñ])`).test(t);
  for (const p of VOSEO) if (hay(p) && (!VOSEO_CON_TILDE.has(p) || TILDE_AGUDA[p].test(texto))) return { palabra: p, grupo: "voseo" };
  for (const p of RIOPLATENSES) if (hay(p)) return { palabra: p, grupo: "rioplatense" };
  for (const p of CHILENISMOS) if (hay(p)) return { palabra: p, grupo: "chilenismo" };
  for (const p of CERCANIA) if (hay(p)) return { palabra: p, grupo: "cercania" };
  for (const p of CLICHES) if (hay(p)) return { palabra: p, grupo: "cliche" };
  for (const p of SUMAR_RENTA) if (hay(p)) return { palabra: p, grupo: "sumar_renta" };
  for (const p of FRASES_FRANCO) if (hay(p)) return { palabra: p, grupo: "frase" };
  return null;
}

/** CON LA REGLA DE COMPRAR (tanda 4, corrección de Fabrizio del 13-dic-2026): lo que un depto cuesta al mes no se «pide», se «pone»
 *  («con el que pones menos al mes», nunca «el que menos te pide al mes»). Aparte de `palabraProhibida`: sin la regla, la conversación
 *  queda como en master, y «los usados piden el pie al contado» no habla del mes. Devuelve el trozo que lo dice, o null. Lo fija el tier
 *  REGLA-COMPRAR §11 sobre todo lo que la conversación dice con la regla. */
export function pideAlMes(texto: string): string | null {
  const t = sinTildes(texto);
  const m = t.match(/\b(?:menos|mas) (?:te |le |nos )?piden?\b|\b(?:te|le|nos) piden?\b[^.;]{0,40}\bal mes\b|\bpiden? (?:menos|mas)?\s*al mes\b|\bpiden? \$/);
  return m ? m[0] : null;
}
