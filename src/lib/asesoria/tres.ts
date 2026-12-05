// ─────────────────────────────────────────────────────────────────────────────
// LOS 3 DEPTOS DE LA ASESORÍA (27-nov-2026, criterio aprobado por Fabrizio). Sin depto de entrada: del universo de la persona
// —los Comprar a SU plazo que le alcanzan (precio ≤ tope), que piden como mucho su aporte y que están en sus zonas— salen:
//   1 · EL QUE MEJOR RINDE: el de mayor cap rate (arriendo × 12 ÷ precio en pesos). Empate: mayor puntaje, después id.
//   2 · EL QUE PIDE MENOS AL MES: el de mayor flujo a su plazo. Empate: mayor puntaje, después id.
//   3 · EL DISTINTO: el de mayor puntaje con una comuna o una tipología que no tenga ninguno de los otros dos. La variedad es una
//       PREFERENCIA, no un requisito (Fabrizio, 27-nov-2026): si no hay uno distinto, el tercero es el de mejor puntaje («otro»).
//       Nunca se dice «encontré 2» si hay más.
// Nunca dos del mismo edificio (misma comuna y a menos de 40 m: cada corredor pone el pin un poco distinto). Si un depto gana dos
// lugares se queda con el primero y el otro pasa al siguiente. Si hay menos de 3, los que hay (y la pantalla lo dice).
// LA VARIEDAD (arreglos antes del merge, 30-nov-2026, decisión de Fabrizio en vez de excluir los «block»): cuando hay alternativas, los
// 3 no repiten A LA VEZ comuna y número de dormitorios; si no las hay, los que hay. Al ajustar, los que siguen calzando entran fijos
// (`fijos`) y el resto se completa con las mismas reglas.
// Lo fija el tier ASESORIA.
// ─────────────────────────────────────────────────────────────────────────────
import type { Candidato, PlazoMascara } from "./aporte";
import { calzaCon } from "./aporte";

export const RADIO_EDIFICIO_M = 40;

// ── LAS REGLAS DE CONFIANZA DEL ARRIENDO (cuarta vuelta, decisión de Fabrizio del 27-nov-2026) ─────────────────────────────────────
// Mientras los deptos del perfil se ordenen por lo que dejan, suben primero los arriendos sobreestimados (con 10 % salía un Maipú 3D de
// 59 m² con arriendo de $729.000 sacado de 5 comparables, en el p90 del arriendo por m² de Maipú). Para elegir «tus deptos» y para la
// palanca —NO para el mapa ni el contador— un depto entra solo si pasa las tres (eran cuatro hasta el 30-nov-2026). Medido con este módulo sobre el universo del
// 27-nov-2026 (4.510 Comprar a 30 años, 7 días): con las cuatro salen 736 y quedan 3.774; en una grilla de 256 perfiles comunes
// (renta × pie × edad × dónde × aporte) ninguno queda con menos de 3.
/** a · Al menos 8 comparables en la estimación del arriendo (arriendo->'n'). Hoy tienen menos 157. Sin el dato, fuera (hoy, ninguno). */
export const MIN_COMPARABLES_ARRIENDO = 8;
/** b · El arriendo por m² no pasa del p90 de su comuna y tipología (dormitorios), sobre el mismo universo. Hoy lo pasan 445. */
export const PERCENTIL_ARRIENDO_M2 = 0.9;
/** En los grupos comuna × tipología con menos de 10 deptos (con m² y arriendo) la regla del p90 no se aplica: con pocos datos el p90
 *  no dice nada, y basta la de los comparables. Hoy hay 158 deptos en grupos así. */
export const MIN_GRUPO_PERCENTIL = 10;
/** c · EL CAP RATE FUERA DE RANGO DEL PERFIL, como última red: sobre 12 % no entra (bajó a 10 % en la tercera vuelta y volvió a 12 %
 *  en la cuarta, cuando entraron las reglas a y b). Hoy pasan 25 de 4.510; el p95 es 8,3 %. */
export const CAP_RATE_MAX_PERFIL = 0.12;
/** El corte de las MEDIANAS por comuna («Todo Santiago · 5,9 %», aprobado el 27-nov-2026): sigue en 12 %. */
export const CAP_RATE_MAX_MEDIANAS = 0.12;
/** EL TOPE DE RENTABILIDAD DE LOS 3 MEJORES (02-dic-2026, decisión de Fabrizio tras la medición B): ninguno de los 3 rinde más de 7 %
 *  al año por arriendo (cap rate). Va SOLO en la selección (elegirTres), no en universoDe: el mapa, los conteos, la palanca y las
 *  tarjetas del perfil no cambian. El valor vive en config (CLAVE_RINDE_MAX_TRES, en %) para poder ajustarlo; ausente o raro, 7 %.
 *  Medido sobre 20 perfiles: con 7 % ninguna de las 60 elecciones rinde 8 % o más y ningún perfil queda con menos de 3. */
export const RINDE_MAX_TRES_POR_DEFECTO = 0.07;
export const CLAVE_RINDE_MAX_TRES = "asesoria_tres_rinde_max_pct";
/** El valor de config (en %, p. ej. 7 o "7.5") como fracción; fuera de (0, 30] o ilegible, el de por defecto. */
export function rindeMaxTresDe(valor: unknown): number {
  const x = typeof valor === "number" ? valor : typeof valor === "string" ? Number(valor.replace(",", ".")) : NaN;
  return Number.isFinite(x) && x > 0 && x <= 30 ? x / 100 : RINDE_MAX_TRES_POR_DEFECTO;
}
// (d · los 3 dormitorios o más con menos de 50 m² estuvieron fuera del perfil desde la tercera vuelta, 27-nov-2026. Salió el 30-nov-2026,
// decisión de Fabrizio: el diagnóstico del motor mostró que la tipología es real y su arriendo está bien estimado.)

/** Metros por grado de latitud con el radio de `distanciaM`: el círculo que dibuja el mapa usa ESTE, para que contar, elegir y dibujar
 *  midan igual (05-dic-2026, pasada de Fabrizio, punto 2: con 111.320 el círculo salía ~1 m más chico y un depto a 1.000 m quedaba afuera). */
export const M_POR_GRADO = (6_371_000 * Math.PI) / 180;
export function distanciaM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export const mismoEdificio = (a: Candidato, b: Candidato): boolean => a.comuna === b.comuna && distanciaM(a, b) < RADIO_EDIFICIO_M;

export const capRate = (c: Pick<Candidato, "arriendo" | "precioUF">, uf: number): number | null =>
  c.arriendo != null && c.precioUF > 0 && uf > 0 ? (c.arriendo * 12) / (c.precioUF * uf) : null;

export type PorQue = "rinde" | "pide_menos" | "distinto" | "otro" | "previo";
export interface Elegido { c: Candidato; porQue: PorQue }

export interface PerfilTres {
  plazo: PlazoMascara;
  aporte: number;
  topeUF: number;
  /** Las comunas de sus zonas (vacío = todas: «Donde más rinde» las elige antes). */
  comunas: readonly string[];
  /** «Cerca del metro»: otro filtro de lugar, ya resuelto en una función. */
  enLugar?: (c: Candidato) => boolean;
  uf: number;
  /** El tope de cap rate de los 3 mejores (fracción, de config); sin él, RINDE_MAX_TRES_POR_DEFECTO. No toca universoDe. */
  rindeMaxTres?: number;
}

/** El p90 del arriendo por m² de cada comuna y tipología, sobre el universo dado (solo los grupos con al menos MIN_GRUPO_PERCENTIL).
 *  Se calcula una vez por universo. */
const p90sDe = new WeakMap<readonly Candidato[], Map<string, number>>();
const claveGrupo = (c: Pick<Candidato, "comuna" | "dormitorios">) => `${c.comuna}|${c.dormitorios}`;
export function p90ArriendoM2(cs: readonly Candidato[]): Map<string, number> {
  const ya = p90sDe.get(cs);
  if (ya) return ya;
  const grupos = new Map<string, number[]>();
  for (const c of cs) if (c.m2 && c.m2 > 0 && c.arriendo != null) { const xs = grupos.get(claveGrupo(c)) ?? []; xs.push(c.arriendo / c.m2); grupos.set(claveGrupo(c), xs); }
  const out = new Map<string, number>();
  for (const [k, xs] of Array.from(grupos.entries())) {
    if (xs.length < MIN_GRUPO_PERCENTIL) continue;
    const s = [...xs].sort((a, b) => a - b);
    const pos = PERCENTIL_ARRIENDO_M2 * (s.length - 1), lo = Math.floor(pos), hi = Math.ceil(pos);
    out.set(k, s[lo] + (s[hi] - s[lo]) * (pos - lo));
  }
  p90sDe.set(cs, out);
  return out;
}

/** ¿El arriendo de este depto es de fiar para el perfil? Las tres reglas de confianza (comparables, p90 del arriendo por m², cap rate). */
export function arriendoConfiable(c: Candidato, p90: ReadonlyMap<string, number>, uf: number): boolean {
  if (c.n == null || c.n < MIN_COMPARABLES_ARRIENDO) return false;
  const tope = p90.get(claveGrupo(c));
  if (tope != null && c.m2 && c.m2 > 0 && c.arriendo != null && c.arriendo / c.m2 > tope) return false;
  return (capRate(c, uf) ?? 0) <= CAP_RATE_MAX_PERFIL;
}

/** El universo de la persona: Comprar a su plazo, le alcanza, pide como mucho su aporte, está en sus zonas y su arriendo es de fiar. */
export function universoDe(cs: readonly Candidato[], p: PerfilTres): Candidato[] {
  const p90 = p90ArriendoM2(cs);
  return cs.filter((c) => c.precioUF <= p.topeUF && calzaCon(c, p.plazo, p.aporte)
    && (p.comunas.length === 0 || p.comunas.includes(c.comuna)) && (!p.enLugar || p.enLugar(c))
    && arriendoConfiable(c, p90, p.uf));
}

const porScore = (a: Candidato, b: Candidato) => (b.score ?? -1) - (a.score ?? -1) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function elegirTres(cs: readonly Candidato[], p: PerfilTres, fijos: readonly Candidato[] = []): Elegido[] {
  const tope = p.rindeMaxTres ?? RINDE_MAX_TRES_POR_DEFECTO;
  const bajoTope = (c: Candidato) => (capRate(c, p.uf) ?? 0) <= tope;
  const u = universoDe(cs, p).filter(bajoTope);
  const out: Elegido[] = fijos.filter(bajoTope).slice(0, 3).map((c) => ({ c, porQue: "previo" as const }));
  const libre = (c: Candidato) => !out.some((e) => e.c.id === c.id || mismoEdificio(e.c, c));
  // La variedad: ninguno repite a la vez la comuna y los dormitorios de otro ya elegido (si hay alternativa).
  const variado = (c: Candidato) => !out.some((e) => e.c.comuna === c.comuna && e.c.dormitorios === c.dormitorios);
  const tomar = (xs: readonly Candidato[], porQue: PorQue) => {
    if (out.length >= 3) return;
    const x = xs.find((c) => libre(c) && variado(c)) ?? xs.find(libre);
    if (x) out.push({ c: x, porQue });
  };
  // 1 · el que mejor rinde
  tomar([...u].filter((c) => capRate(c, p.uf) != null).sort((a, b) => (capRate(b, p.uf)! - capRate(a, p.uf)!) || porScore(a, b)), "rinde");
  // 2 · el que pide menos al mes (mayor flujo a su plazo)
  tomar([...u].sort((x, y) => ((y.flujo[p.plazo] ?? -Infinity) - (x.flujo[p.plazo] ?? -Infinity)) || porScore(x, y)), "pide_menos");
  // 3 · el distinto: otra comuna u otra tipología que todos los de arriba; si no hay, el de mejor puntaje.
  const porPuntaje = [...u].sort(porScore);
  while (out.length < 3) {
    const comunas = new Set(out.map((e) => e.c.comuna)), tipos = new Set(out.map((e) => e.c.dormitorios));
    const c = porPuntaje.find((x) => libre(x) && (!comunas.has(x.comuna) || !tipos.has(x.dormitorios)));
    if (c) { out.push({ c, porQue: "distinto" }); continue; }
    const antes = out.length;
    tomar(porPuntaje, "otro");
    if (out.length === antes) break;
  }
  return out;
}

/** LO QUE RINDE CADA COMUNA (decisión de Fabrizio, 27-nov-2026): la MEDIANA del cap rate de sus Comprar, sin los que pasan de
 *  CAP_RATE_MAX_MEDIANAS (un arriendo mal estimado inflaba el promedio: Peñalolén daba 9,0 % de promedio y 7,5 % de mediana) y solo
 *  comunas con al menos MIN_DEPTOS_COMUNA_RINDE. Y la de todo Santiago, para la fila de referencia («Todo Santiago · 5,9 %»). */
export const MIN_DEPTOS_COMUNA_RINDE = 15;
const mediana = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

export function rindePorComuna(cs: readonly Candidato[], uf: number): { rinde: Array<{ comuna: string; cap: number; n: number }>; santiago: number | null } {
  const porComuna = new Map<string, number[]>();
  const todos: number[] = [];
  for (const c of cs) {
    const cap = capRate(c, uf);
    if (cap == null || cap > CAP_RATE_MAX_MEDIANAS) continue;
    todos.push(cap);
    const xs = porComuna.get(c.comuna) ?? [];
    xs.push(cap); porComuna.set(c.comuna, xs);
  }
  const r4 = (x: number) => Math.round(x * 10_000) / 10_000;
  const rinde = Array.from(porComuna.entries()).filter(([, xs]) => xs.length >= MIN_DEPTOS_COMUNA_RINDE)
    .map(([comuna, xs]) => ({ comuna, cap: r4(mediana(xs)), n: xs.length }))
    .sort((a, b) => b.cap - a.cap || (a.comuna < b.comuna ? -1 : 1));
  return { rinde, santiago: todos.length ? r4(mediana(todos)) : null };
}
