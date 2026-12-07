// ─────────────────────────────────────────────────────────────────────────────
// COMPARAR Y OTRO DEPTO (Franco dentro del depto, parte 3, 06-dic-2026; FASE 0 §4 y lámina 12b). Puro.
//   · Comparar SOLO entre deptos abiertos, cada uno verificado por datosDelDepto: las mismas cifras lado a lado, cada una como la muestra
//     su pantalla, por código y con cero tokens. El modelo entra solo si la persona pide un juicio («¿cuál me recomiendas?»), con los dos
//     deptos verificados y nada más (prompt-duda-depto.ts).
//   · Otro depto que no tiene abierto: SOLO su tarjeta pública y sus dos puertas, «Ver ese depto» y «Seguir con este».
//   · A qué depto se refiere la persona: entre sus abiertos (sus informes de un aviso y Mis deptos) y los del mapa que ya vio en esta
//     conversación (los ids del estado), por comuna o calle; «el otro» si hay uno solo. Nunca el universo entero.
// ─────────────────────────────────────────────────────────────────────────────
import { normal } from "@/lib/franco-conversa/base/zona";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { pesosInforme, type DeptoAbierto, type RefDepto, type TarjetaPublica } from "./depto-abierto";

export interface FilaCmp { k: string; a: string; b: string }
export interface TarjetaCmp { titulo: string; columnas: [string, string]; filas: FilaCmp[] }

export const CMP_COPY = {
  este: "Este",
  elDe: (x: string) => `El de ${x}`,
  titulo: (x: string) => `Este y el de ${x}`,
  alMes: (quien: string, n: number) => `Al mes, ${quien} deja ${pesosInforme(n)} más.`,
  iguales: "Son las cifras de cada uno, como las muestra su pantalla.",
  /** Otro depto que no tiene abierto (lámina 12b). */
  verEse: "Ver ese depto",
  seguirConEste: "Seguir con este",
  seguimos: "Bien, seguimos con este.",
  quieresVer: "¿Lo quieres ver?",
  /** Comparar sin otro depto abierto: una salida, el mapa. */
  sinOtro: "Para comparar necesito otro depto que tengas abierto: un informe tuyo o uno de Mis deptos. Puedes abrir otro desde el mapa.",
  // Con uno solo no hay «y» (la revisión visual del 06-dic-2026 encontró «Tienes  y Estación Central»).
  cual: (xs: string[]) => `¿Con cuál? Tienes ${xs.length <= 1 ? (xs[0] ?? "otro depto") : xs.length === 2 ? `${xs[0]} y ${xs[1]}` : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`}.`,
} as const;

/** Cómo se nombra un depto al lado del abierto: su comuna (o su lugar, o su precio si comparten comuna). */
export function nombreDe(d: Pick<DeptoAbierto, "comuna" | "lugar" | "precioUF">, otro?: Pick<DeptoAbierto, "comuna"> | null): string {
  const c = d.comuna?.trim() || null;
  if (c && (!otro?.comuna || normal(otro.comuna) !== normal(c))) return c;
  if (d.precioUF != null) return `UF ${miles(d.precioUF)}`;
  return c ?? d.lugar;
}

const rindeTxt = (r: string | null) => (r ? r.replace(/ ?%$/, " %") : null);

/** LAS MISMAS CIFRAS LADO A LADO. */
export function tarjetaComparacion(a: DeptoAbierto, b: DeptoAbierto): { tarjeta: TarjetaCmp; texto: string } {
  const nb = nombreDe(b, a);
  const filas: FilaCmp[] = [];
  const fila = (k: string, x: string | null | undefined, y: string | null | undefined) => { if (x || y) filas.push({ k, a: x || "—", b: y || "—" }); };
  fila("Precio", a.precioUF != null ? `UF ${miles(a.precioUF)}` : null, b.precioUF != null ? `UF ${miles(b.precioUF)}` : null);
  fila("Arriendo", a.cifras.arriendo, b.cifras.arriendo);
  fila("Al mes", a.cifras.queda, b.cifras.queda);
  fila("Rinde al año", rindeTxt(a.cifras.rinde), rindeTxt(b.cifras.rinde));
  fila("Para partir", a.cifras.partir?.total, b.cifras.partir?.total);
  fila("Veredicto", a.veredicto, b.veredicto);
  const qa = a.num.queda, qb = b.num.queda;
  const dif = qa != null && qb != null ? Math.round(qa - qb) : null;
  const texto = dif != null && Math.abs(dif) >= 1000 ? CMP_COPY.alMes(dif > 0 ? "este" : `el de ${nb}`, Math.abs(dif)) : CMP_COPY.iguales;
  return { tarjeta: { titulo: CMP_COPY.titulo(nb), columnas: [CMP_COPY.este, CMP_COPY.elDe(nb)], filas }, texto };
}

/** La tarjeta de un depto que no tiene abierto: nunca una cifra de un informe. */
export function datosTarjeta(t: TarjetaPublica): string[] {
  return [t.precioUF != null ? `UF ${miles(t.precioUF)}` : null, t.dormitorios != null ? (t.dormitorios <= 0 ? "estudio" : `${t.dormitorios}D`) : null, t.m2 != null ? `${miles(t.m2)} m²` : null, t.comuna].filter((x): x is string => !!x);
}
export const avisoDeTarjeta = (t: TarjetaPublica): string | null => (t.clave.startsWith("aviso:") ? t.clave.slice(6) : null);

// ── A QUÉ DEPTO SE REFIERE ───────────────────────────────────────────────────
/** Un depto que la persona podría nombrar: abierto (suyo) o del mapa que vio en esta conversación. Lo arma el servidor. */
export interface CandidatoOtro { ref: RefDepto; avisoId: string | null; comuna: string | null; calle: string | null; abierto: boolean; precioUF?: number | null }

/** Los nombres para «¿Con cuál?»: la comuna; si dos comparten comuna, la calle o el precio, para que se puedan distinguir y elegir. */
export function nombresParaElegir(cs: readonly CandidatoOtro[]): string[] {
  const base = (c: CandidatoOtro) => c.comuna?.trim() || "otro depto";
  const n = new Map<string, number>();
  for (const c of cs) n.set(base(c), (n.get(base(c)) ?? 0) + 1);
  const nombres = cs.map((c) => {
    const b = base(c);
    if ((n.get(b) ?? 0) < 2) return b;
    // El precio primero: es lo que muestra su pantalla y con lo que se elige («el de UF 2.191»); la calle guardada de un informe puede
    // traer el nombre del aviso («Departamento en …»).
    if (c.precioUF != null && c.precioUF > 0) return `${b} de UF ${miles(Math.round(c.precioUF))}`;
    const calle = c.calle?.split(",")[0].replace(/^departamento en /i, "").trim();
    if (palabraCalle(c.calle) && calle) return `${b}, en ${calle}`;
    return b;
  });
  return Array.from(new Set(nombres));
}
/** Los números que dice la frase, como enteros («UF 2.200» → 2200). */
const numerosDe = (texto: string): number[] => (texto.match(/\d[\d.]*/g) ?? []).map((x) => Number(x.replace(/\./g, ""))).filter((x) => x > 0);

const T = (texto: string) => ` ${normal(texto).replace(/[¿?¡!.,;:()]/g, " ").replace(/\s+/g, " ")} `;
/** ¿La frase habla de otro depto? «el otro», «el de Ñuñoa», «compáralo», «¿cuál es mejor?», «otro depto». */
export function nombraOtro(texto: string): boolean {
  const t = T(texto);
  return / el otro | la otra | otro depto | otros deptos | compar(?!abl)| cual (es )?mejor | cual (me )?(conviene|recomiendas|elijo|compro) | entre los dos | los dos | vs | el de [a-z]| el que vi | ese otro /.test(t);
}
/** ¿Pide un juicio (cuál conviene)? Solo eso entra al modelo en una comparación. */
export function pideJuicio(texto: string): boolean {
  return / recomiend| cual (es )?mejor | cual (me )?(conviene|elijo|compro) | con cual me quedo | cual (te )?gusta | cual eliges /.test(T(texto));
}
const PALABRAS_CALLE = new Set(["avenida", "calle", "pasaje", "general", "santa", "san", "los", "las", "del", "con"]);
const palabraCalle = (calle: string | null) => (calle ? normal(calle).split(/[^a-z0-9ñ]+/).find((w) => w.length >= 4 && !PALABRAS_CALLE.has(w) && !/^\d+$/.test(w)) ?? null : null);

export type Resuelto = { tipo: "uno"; c: CandidatoOtro } | { tipo: "varios"; cs: CandidatoOtro[] } | { tipo: "ninguno" };

/** A cuál se refiere, sin contar el que tiene abierto. Una comuna o calle que calza con uno: ese. Varios: entre los abiertos, si queda uno;
 *  si no, pregunta. «El otro» con un solo abierto más: ese. */
export function resolverOtro(texto: string, actual: { avisoId: string | null; clave: string }, cands: readonly CandidatoOtro[]): Resuelto {
  const t = T(texto);
  const otros = cands.filter((c) => (c.avisoId ? c.avisoId !== actual.avisoId : true) && ("analisis" in c.ref ? `analisis:${c.ref.analisis}` : `aviso:${c.ref.aviso}`) !== actual.clave);
  if (!otros.length) return { tipo: "ninguno" };
  const nums = numerosDe(texto);
  const porPrecio = (c: CandidatoOtro) => c.precioUF != null && nums.includes(Math.round(c.precioUF));
  const calzan0 = otros.filter((c) => (c.comuna && t.includes(` ${normal(c.comuna)} `)) || (() => { const w = palabraCalle(c.calle); return !!w && t.includes(` ${w} `); })() || porPrecio(c));
  // El precio afina: «el de Estación Central de UF 2.200» entre cuatro de Estación Central es ese.
  const calzan = calzan0.some(porPrecio) ? calzan0.filter(porPrecio) : calzan0;
  const elegir = (xs: CandidatoOtro[]): Resuelto => {
    if (xs.length === 1) return { tipo: "uno", c: xs[0] };
    const ab = xs.filter((c) => c.abierto);
    if (ab.length === 1) return { tipo: "uno", c: ab[0] };
    return { tipo: "varios", cs: (ab.length ? ab : xs).slice(0, 4) };
  };
  if (calzan.length) return elegir(calzan);
  const ab = otros.filter((c) => c.abierto);
  if (/ el otro | la otra | ese otro | entre los dos | los dos /.test(t)) return ab.length ? elegir(ab) : elegir(otros);
  return ab.length ? { tipo: "varios", cs: ab.slice(0, 4) } : { tipo: "ninguno" };
}
