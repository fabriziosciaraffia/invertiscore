// ─────────────────────────────────────────────────────────────────────────────
// EL CRITERIO DE FRANCO, LEÍDO POR CÓDIGO (parte B, 30-nov-2026). El chat contesta desde criterio-de-franco.md; este módulo
// lo parte en filas y resuelve por código lo que no se le confía al modelo (decisión de Fabrizio, 30-nov-2026):
//   · LA PREGUNTA DE VUELTA: el modelo dice qué fila usó y responde sin pregunta; el código agrega la de la columna «Devuelve»
//     de esa fila. Sin pregunta si la fila dice «—», si la persona ya lo contestó en su perfil o si la fila es de «El proceso»
//     (en pausa), salvo «¿Qué me va a pedir el banco?».
//   · LA COMISIÓN: el monto no viaja en el bloque fijo; entra solo si la persona pregunta cuánto cobra Franco.
//   · EL LARGO: 80 palabras como máximo, contando la pregunta de vuelta (la ruta pide otra versión más corta; nunca corta).
// Puro: recibe el texto del criterio, no lee archivos.
// ─────────────────────────────────────────────────────────────────────────────

export const LARGO_MAX_PALABRAS = 80;

export interface Fila {
  /** El id que ve el modelo: neutro y correlativo («F04»). Con el nombre de la sección («plata-04») el modelo confundía
   *  «¿Con cuánta plata se parte?» con la sección «La plata» (medición del 30-nov-2026). */
  id: string;
  /** La sección y el orden dentro de ella («partir-04»): la usan el set y los reportes. */
  clave: string;
  seccion: string;
  pregunta: string;
  /** La pregunta de vuelta de la fila; null si dice «—» o la tabla no tiene esa columna. */
  devuelve: string | null;
}

const SECCIONES: Record<string, string> = {
  "Por dónde partir": "partir", "Qué depto": "depto", "La plata": "plata", "El proceso": "proceso", "Sobre Franco": "franco",
};
/** La única fila de «El proceso» que sigue activa (el resto está en pausa: lo ve una persona del equipo). */
export const PROCESO_ACTIVA = "¿Qué me va a pedir el banco?";
export const EN_PAUSA = "En pausa: eso lo ve una persona del equipo de Franco. Dilo así y di que dejaste la pregunta anotada para el equipo; no expliques cómo funciona.";

const celdas = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split(" | ").map((c) => c.trim());

/** Las filas de las tablas de preguntas, en orden, con su id. */
export function filasDelCriterio(md: string): Fila[] {
  const out: Fila[] = [];
  let seccion: string | null = null;
  let n = 0, g = 0;
  for (const l of md.split(/\r?\n/)) {
    const h = /^#{2,3}\s+(.+)$/.exec(l);
    if (h) { seccion = SECCIONES[h[1].trim()] ?? null; n = 0; continue; }
    if (!seccion || !l.startsWith("| ") || l.startsWith("| ---")) continue;
    const c = celdas(l);
    if (c[0] === "Pregunta") continue;
    n++; g++;
    const dev = c.length >= 4 ? c[c.length - 1] : null;
    out.push({ id: `F${String(g).padStart(2, "0")}`, clave: `${seccion}-${String(n).padStart(2, "0")}`, seccion, pregunta: c[0], devuelve: dev && dev !== "—" ? dev : null });
  }
  return out;
}

// ── LA COMISIÓN ──────────────────────────────────────────────────────────────
const RE_MONTO = /\s*Si preguntan cuánto: «([^»]+)»/;
/** El monto de la comisión, tal como lo escribe el criterio (null si la fila cambió y no se encuentra). */
export const montoComision = (md: string): string | null => RE_MONTO.exec(md)?.[1] ?? null;
/** ¿La persona pregunta CUÁNTO cobra FRANCO (no solo cómo gana plata, ni lo que cobra un notario, un corredor o el banco)? El
 *  recorrido del 01-dic-2026 vio «¿Cuánto cobra un notario por la escritura?» responder «en usados, 2 % + IVA». */
const OTRO_QUE_COBRA = /\b(notari|conservador|corredor|corredora|banco|abogad|inmobiliaria|tasador|tasaci[oó]n|contador|arquitect|administrador|el sii|municipalidad)/i;
export const preguntaPorMonto = (q: string): boolean => {
  const aFranco = /\b(cobras|cobran ustedes|me cobras|me cobran|te cobro|cobra franco|franco cobra|qu[eé] cobra(s|n)? franco|tu comisi[oó]n|su comisi[oó]n|comisi[oó]n de franco|tu servicio|su servicio|servicio de franco|te llevas)\b/i.test(q);
  if (aFranco) return true;
  if (OTRO_QUE_COBRA.test(q)) return false;
  return /cu[aá]nto\b[^?]{0,40}\b(cobr|comisi|porcentaje|%)|\b(comisi[oó]n|cobras?)\b[^?]{0,30}\bcu[aá]nto|qu[eé] porcentaje|de cu[aá]nto es (tu|la) comisi/i.test(q);
};
/** El monto de la comisión dicho en un texto («2 % + IVA»): si sale sin que lo pregunten, el turno pide otra versión. */
export const MONTO_EN_TEXTO = /\d+(?:,\d+)?\s?%\s?\+\s?IVA/i;
/** «Mi regla» como cierre fijo: si ya salió en el hilo, no vuelve (tercera vuelta, 01-dic-2026). */
export const MI_REGLA = /\bmi regla\b/i;

/** EL BLOQUE FIJO: el criterio con el id de cada fila delante de su pregunta y SIN el monto de la comisión. */
export function bloqueCriterio(md: string): string {
  const filas = filasDelCriterio(md);
  let i = 0;
  let seccion: string | null = null;
  const lineas = md.split(/\r?\n/).map((l) => {
    const h = /^#{2,3}\s+(.+)$/.exec(l);
    if (h) { seccion = SECCIONES[h[1].trim()] ?? null; return l; }
    if (!seccion || !l.startsWith("| ") || l.startsWith("| ---") || celdas(l)[0] === "Pregunta") return l;
    const f = filas[i++];
    // «El proceso» en pausa: la fila entra sin su texto, para que el modelo no lo explique (medición del 30-nov-2026: con el
    // texto a la vista, «¿Tengo que ir a ver el depto?» se respondía con el flujo de la visita).
    if (f.seccion === "proceso" && f.pregunta !== PROCESO_ACTIVA) return `| [${f.id}] ${f.pregunta} | ${EN_PAUSA} | — | — |`;
    return l.replace(/^\| /, `| [${f.id}] `);
  });
  return lineas.join("\n").replace(RE_MONTO, "");
}

/** El aviso que entra en el turno solo cuando la persona pregunta cuánto cobra Franco. */
export const avisoComision = (md: string): string | null => {
  const m = montoComision(md);
  return m ? `La persona preguntó cuánto cobra Franco. Dilo completo y sin rodeos, con estas palabras: «${m}»` : null;
};

// ── LA PREGUNTA DE VUELTA ────────────────────────────────────────────────────
export interface PerfilConversa {
  pieUF?: number | null;
  /** Lo que puede poner al mes, en pesos. */
  aporteCLP?: number | null;
  deudasCLP?: number | null;
  /** «tengo» | «tramite» | «no». */
  preaprobado?: string | null;
  /** Lo que podría poner al mes para el pie (Tus números, «Lo pagaría en cuotas»). */
  cuotaCLP?: number | null;
}

/** Las preguntas de vuelta que el perfil ya contesta, por el texto de la columna «Devuelve». */
const LA_CONTESTA: Array<[RegExp, keyof PerfilConversa]> = [
  [/^¿Cuánto tienes hoy\?$/, "pieUF"],
  [/^¿Hasta cuánto (quieres|puedes) poner/, "aporteCLP"],
  [/^¿Pagas otras deudas al mes\?$/, "deudasCLP"],
  [/^¿Cuánto pagas al mes en total por tus deudas\?$/, "deudasCLP"],
  [/^¿Ya tienes alguna preaprobación\?$/, "preaprobado"],
  [/^¿Cuánto podrías poner al mes para el pie\?$/, "cuotaCLP"],
];

/** La pregunta de vuelta que agrega el código, o null. Nunca la que ya se hizo en el hilo de este paso (`yaHechas`): si la persona
 *  la está contestando, o ya la vio, repetirla suena a disco rayado (recorrido del 01-dic-2026). */
export function preguntaDeVuelta(fila: Fila | undefined, perfil: PerfilConversa, yaHechas: readonly string[] = []): string | null {
  if (!fila?.devuelve) return null;
  if (yaHechas.includes(fila.devuelve)) return null;
  if (fila.seccion === "proceso" && fila.pregunta !== PROCESO_ACTIVA) return null;
  const k = LA_CONTESTA.find(([re]) => re.test(fila.devuelve!))?.[1];
  if (k && perfil[k] != null) return null;
  return fila.devuelve;
}

/** La fila está en pausa (El proceso, salvo la del banco): la pantalla muestra el botón para escribir al equipo. */
export const filaEnPausa = (fila: Fila | undefined): boolean => !!fila && fila.seccion === "proceso" && fila.pregunta !== PROCESO_ACTIVA;

export const palabras = (t: string): number => t.split(/\s+/).filter(Boolean).length;

/** Lo que ve la persona: la respuesta (sin preguntas del modelo) y, si corresponde, la pregunta de vuelta. */
/** LAS CIFRAS QUE YA SE DIJERON (01-dic-2026): las de `respuesta` que Franco ya dijo en el hilo (`dichas`) y que la persona no nombró en
 *  su pregunta. Los enteros de un dígito («2 dormitorios», «1 mes») no cuentan. El turno pide otra versión sin ellas. */
const CIFRA = /\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?/g;
const cifrasDe = (t: string): string[] => (t.match(CIFRA) ?? []).filter((c) => c.includes(",") || c.includes(".") || Number(c) >= 10);
export function cifrasRepetidas(respuesta: string, dichas: readonly string[], pregunta: string): string[] {
  const antes = new Set(dichas.flatMap(cifrasDe));
  const pedidas = new Set(cifrasDe(pregunta));
  return Array.from(new Set(cifrasDe(respuesta))).filter((c) => antes.has(c) && !pedidas.has(c));
}

/** LAS FRASES QUE YA SE DIJERON (01-dic-2026): los tramos de 6 palabras seguidas de `respuesta` que ya están en lo dicho. */
const N_FRASE = 6;
const tramos = (t: string): string[] => {
  const w = t.toLowerCase().replace(/[^a-záéíóúüñ0-9%\s]/g, " ").split(/\s+/).filter(Boolean);
  return Array.from({ length: Math.max(0, w.length - N_FRASE + 1) }, (_, i) => w.slice(i, i + N_FRASE).join(" "));
};
export function frasesRepetidas(respuesta: string, dichas: readonly string[]): string[] {
  const antes = new Set(dichas.flatMap(tramos));
  const out: string[] = [];
  for (const x of tramos(respuesta)) if (antes.has(x) && !out.some((o) => o.includes(x.split(" ").slice(0, 3).join(" ")))) out.push(x);
  return out;
}

/** ABRE CON «NO TENGO» Y LA CIFRA VIENE DESPUÉS (H09, tres corridas del 01-dic-2026): la primera frase dice que no lo tiene (no la
 *  frase de no tener respuesta firme) y el resto trae una cifra. El turno pide que parta por la cifra que sí tiene. */
export function abreSinCifra(t: string): boolean {
  const i = t.search(/[.:;](\s|$)/);
  const primera = i < 0 ? t : t.slice(0, i), resto = i < 0 ? "" : t.slice(i + 1);
  return /\bno (lo |la |los |las )?tengo\b/i.test(primera) && !/respuesta firme/i.test(primera) && /\d/.test(resto);
}

/** Lo que se ve no lleva restos del JSON («…esperar.}», recorrido del 01-dic-2026). */
export const limpiarRespuesta = (t: string): string => t.trim().replace(/["}\]\s]+$/, "");

export function armarRespuesta(respuesta: string, pregunta: string | null): string {
  return pregunta ? `${respuesta.trim()} ${pregunta}` : respuesta.trim();
}
