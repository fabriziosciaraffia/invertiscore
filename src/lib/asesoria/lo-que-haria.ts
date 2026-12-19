// ─────────────────────────────────────────────────────────────────────
// LO QUE HARÍA FRANCO (lámina 23, parte A, 19-dic-2026). Arriba del tope de Mi perfil, una frase en primera persona —«Con tu perfil, yo
// partiría por un depto de un dormitorio en Ñuñoa o Macul que se pague casi solo.»— y, bajo «Por qué», una línea por cada parte de la
// frase, con el dato que la sostiene. Reglas de Fabrizio:
//   · se arma por REGLAS, sin modelo, sobre el mismo conjunto que abre «Ver los deptos que me alcanzan» (Comprar a su plazo, precio hasta
//     el tope redondeado, en sus comunas del mapa o, si ahí no hay ninguno, en todo Santiago: mi-perfil-cuentas.ts › dentroDelTope);
//   · cada parte aparece SOLO si un dato del motor o de la persona la sostiene, y ese dato se muestra; sin diferencia clara, no se dice;
//   · si no queda nada sólido, el bloque no aparece (las comunas que eligió, solas, no son una recomendación: repiten su respuesta);
//   · la misma persona recibe la misma recomendación en Mi perfil y en el chat: los dos llaman a esta función con los mismos datos.
// Revisión de Claude (19-dic-2026, cinco cambios): sin «casi solo» (no tiene sustento); sin comunas elegidas, Franco no recomienda una
// comuna por rinde (va una línea informativa con las que más rinden y «Elegir dónde buscar»); y una SEGUNDA FORMA para cuando en sus comunas
// hay pocos: recomendar sumar comunas vecinas, con los números («En Las Condes hay 13 que convienen dentro de tu tope. Si sumas Providencia
// y Ñuñoa, pasan a ser 140.»).
// Puro y sin dependencias del servidor: va al navegador y al chat. Lo fijan el tier MI-PERFIL §18 y los casos LH del banco.
// ─────────────────────────────────────────────────────────────────────
import type { Candidato, PlazoMascara } from "./aporte";
import { CAP_RATE_MAX_MEDIANAS, arriendoConfiable, capRate, p90ArriendoM2 } from "./tres";
import { miles, pesos } from "./copy";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";
import { comunasVecinas } from "@/lib/comunas-vecinas";

/** EL MÍNIMO DE MUESTRA POR GRUPO (propuesta, 19-dic-2026): una mediana de rinde se dice solo si sale de al menos 15 deptos, el mismo
 *  mínimo que ya usa «lo que rinde cada comuna» (tres.ts › MIN_DEPTOS_COMUNA_RINDE). */
export const MIN_GRUPO_HARIA = 15;
/** LA DIFERENCIA MÍNIMA PARA DECIRLO (propuesta): medio punto de rinde al año entre el mejor grupo y el que le sigue. Con menos, las dos
 *  cifras se ven casi iguales y la frase no tiene sustento. */
export const DIF_MIN_RINDE = 0.005;
/** LA SEGUNDA FORMA (propuesta, 19-dic-2026): sumar vecinas se recomienda solo si el total sube de forma clara: al menos se duplica Y suma
 *  al menos 30 (dos grupos de 15, lo que hace falta para comparar algo). Se suman las vecinas de a una, de la de precio por m² más parecido
 *  al de sus comunas a la menos parecida, hasta pasar el umbral, con tres como mucho; si con tres no lo pasa, no se dice. */
export const AMPLIAR_FACTOR = 2;
export const AMPLIAR_MIN_SUMA = 2 * MIN_GRUPO_HARIA;
export const AMPLIAR_MAX_VECINAS = 3;
/** Con menos de esto en sus comunas, la primera forma no alcanza para comparar tipos de depto: si sumar vecinas sube de forma clara, manda
 *  la segunda (el caso de Fabrizio: una comuna, 13 que convienen). */
export const POCOS_PARA_COMPARAR = 2 * MIN_GRUPO_HARIA;
/** «Las que más rinden» sin comunas elegidas: hasta tres, cada una con su muestra mínima. */
export const ZONAS_INFORMATIVAS = 3;

export interface EntradaHaria {
  /** El universo del día (los Comprar a 30 de asesoria_candidatos), el mismo de los 3. */
  universo: readonly Candidato[];
  topeUF: number;
  plazo: PlazoMascara;
  /** Las comunas de su perfil, como las guarda la fila (vacío = donde convenga o cerca del metro). */
  comunas: readonly string[];
  /** Lo que pondría al mes si el arriendo no cubre (null = no lo dijo). */
  aporte: number | null;
  uf: number;
  /** No dijo dónde (sin comunas y no «cerca del metro»): va la línea informativa con las que más rinden y «Elegir dónde buscar». */
  sinDonde?: boolean;
}

export interface GrupoRinde { clave: string | number; rinde: number; n: number }
/** La primera forma: lo que haría, con sus razones. */
export interface Recomienda {
  k: "recomienda";
  /** Cuántos convienen dentro del tope en el conjunto (el M de la tarjeta). */
  m: number;
  /** Las comunas del conjunto: las suyas con al menos uno, o null si es todo Santiago. */
  enComunas: string[] | null;
  tipologia: { mejor: GrupoRinde; sigue: GrupoRinde } | null;
  /** Sus comunas (las que eligió), dichas solo junto a otra razón. Sin comunas, Franco no recomienda una por rinde. */
  lugar: { k: "elegidas"; comunas: string[] } | null;
  plata: { aporte: number; n: number } | null;
  /** No dijo dónde: las que más rinden dentro de su tope (informativo, no es parte de la frase). */
  zonas: GrupoRinde[] | null;
}
/** La segunda forma: en sus comunas hay pocos; sumando vecinas, el total sube de forma clara. */
export interface Ampliar { k: "ampliar"; propias: string[]; m: number; suma: Array<{ comuna: string; n: number }>; total: number }
export type LoQueHaria = Recomienda | Ampliar;

const mediana = (xs: number[]): number => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

/** Agrupa, saca la mediana del rinde de cada grupo con muestra suficiente y devuelve el mejor y el que le sigue si se separan lo bastante. */
function mejorDe(cs: readonly Candidato[], uf: number, clave: (c: Candidato) => string | number): { mejor: GrupoRinde; sigue: GrupoRinde } | null {
  const grupos = new Map<string | number, number[]>();
  for (const c of cs) {
    const r = capRate(c, uf);
    if (r == null || r > CAP_RATE_MAX_MEDIANAS) continue;
    const k = clave(c);
    const xs = grupos.get(k) ?? [];
    xs.push(r); grupos.set(k, xs);
  }
  const lista = Array.from(grupos.entries()).filter(([, xs]) => xs.length >= MIN_GRUPO_HARIA)
    .map(([k, xs]) => ({ clave: k, rinde: mediana(xs), n: xs.length }))
    .sort((a, b) => b.rinde - a.rinde || String(a.clave).localeCompare(String(b.clave)));
  if (lista.length < 2 || lista[0].rinde - lista[1].rinde < DIF_MIN_RINDE) return null;
  return { mejor: lista[0], sigue: lista[1] };
}

/** Las comunas en que busca según la fila de inv_perfiles: las de su perfil con «comuna», «donde convenga» (con comunas de antes) o «cerca»
 *  de la asesoría vieja; con «cerca del metro», ninguna. Una sola regla para Mi perfil (mi-perfil-armar.ts) y para el chat (la ruta la
 *  pone en el contexto en cada turno), para que los dos recomienden lo mismo. */
export function comunasDeFila(f: Record<string, unknown> | null): string[] {
  if (!f || !(f.donde === "comuna" || f.donde === "convenga" || f.donde === "cerca")) return [];
  return Array.isArray(f.comunas) ? (f.comunas as unknown[]).filter((c): c is string => typeof c === "string") : [];
}

/** No dijo dónde, según la fila: sin comunas y sin «cerca del metro». La misma regla para Mi perfil y el chat. */
export function sinDondeDeFila(f: Record<string, unknown> | null): boolean {
  return !comunasDeFila(f).length && f?.donde !== "metro";
}

/** El conjunto del botón negro: Comprar a su plazo y precio hasta el tope redondeado, en sus comunas del mapa si ahí hay alguno. */
export function conjuntoDelTope(e: Pick<EntradaHaria, "universo" | "topeUF" | "plazo" | "comunas">): { deptos: Candidato[]; enComunas: string[] | null } {
  const max = Math.round(e.topeUF);
  const todos = e.universo.filter((c) => c.comprar[e.plazo] && c.precioUF <= max);
  const delMapa = Array.from(new Set(e.comunas.filter((c) => (COMUNAS_DISPONIBLES as readonly string[]).includes(c))));
  const enSus = delMapa.length ? todos.filter((c) => delMapa.includes(c.comuna)) : [];
  if (!enSus.length) return { deptos: todos, enComunas: null };
  return { deptos: enSus, enComunas: delMapa.filter((k) => enSus.some((c) => c.comuna === k)) };
}

/** LA VECINA PARECIDA (revisión de Claude, 19-dic-2026): quien busca en Providencia no busca lo que hay en Santiago Centro. Las vecinas se
 *  ordenan por lo cerca que está su precio por m² (la mediana de los que convienen dentro del tope) del de sus comunas, y se suman en ese
 *  orden, las justas para pasar el umbral, tres como mucho. Una vecina sin al menos MIN_M2_VECINA deptos con m² no se compara (su mediana
 *  no dice nada); si con las parecidas no se llega, no se dice. */
export const MIN_M2_VECINA = 5;
/** «Parecida» tiene un límite (propuesta): su precio por m² a no más de un 20 % del de sus comunas. Más lejos es otro mercado, aunque sea
 *  la menos distinta de las vecinas. */
export const MAX_DIF_M2_VECINA = 0.2;
const ufM2 = (cs: readonly Candidato[]): number | null => { const xs = cs.filter((c) => c.m2 != null && c.m2 > 0).map((c) => c.precioUF / c.m2!); return xs.length >= MIN_M2_VECINA ? mediana(xs) : null; };
function ampliar(e: EntradaHaria, propias: string[], m: number, deptos: readonly Candidato[]): Ampliar | null {
  const max = Math.round(e.topeUF);
  const de = (k: string) => e.universo.filter((c) => c.comuna === k && c.comprar[e.plazo] && c.precioUF <= max);
  // La referencia: sus comunas dentro del tope; si ahí hay muy pocos con m² (Las Condes con UF 3.000: 3), las que convienen en sus comunas a
  // cualquier precio, que es el mercado que eligió.
  const ref = ufM2(deptos) ?? ufM2(e.universo.filter((c) => propias.includes(c.comuna) && c.comprar[e.plazo]));
  if (ref == null) return null;
  const vecinas = comunasVecinas(propias).map((comuna) => { const cs = de(comuna); const p = ufM2(cs); return { comuna, n: cs.length, dif: p == null ? null : Math.abs(p - ref) / ref }; })
    .filter((x): x is { comuna: string; n: number; dif: number } => x.n > 0 && x.dif != null && x.dif <= MAX_DIF_M2_VECINA)
    .sort((a, b) => a.dif - b.dif || a.comuna.localeCompare(b.comuna));
  const suma: Ampliar["suma"] = [];
  let total = m;
  for (const v of vecinas.slice(0, AMPLIAR_MAX_VECINAS)) {
    suma.push({ comuna: v.comuna, n: v.n }); total += v.n;
    if (total >= AMPLIAR_FACTOR * m && total - m >= AMPLIAR_MIN_SUMA) return { k: "ampliar", propias, m, suma, total };
  }
  return null;
}

export function loQueHariaFranco(e: EntradaHaria): LoQueHaria | null {
  if (!(e.topeUF > 0)) return null;
  const { deptos, enComunas } = conjuntoDelTope(e);
  if (!deptos.length) return null;
  // El rinde se mide solo con los arriendos de fiar (las reglas de confianza de los 3: tres.ts › arriendoConfiable, con el p90 del
  // universo entero, como universoDe): un arriendo mal estimado inflaba la mediana de una comuna o de una tipología.
  const p90 = p90ArriendoM2(e.universo);
  const deFiar = deptos.filter((c) => arriendoConfiable(c, p90, e.uf));
  const tipologia = mejorDe(deFiar, e.uf, (c) => Math.min(c.dormitorios, 4));
  const lugar: Recomienda["lugar"] = enComunas ? { k: "elegidas", comunas: enComunas } : null;
  // Lo que pondría al mes: se dice solo si separa (algunos calzan y otros no). Si calzan todos o ninguno, no dice nada sobre cuál.
  const n = e.aporte == null ? 0 : deptos.filter((c) => { const f = c.flujo[e.plazo]; return f != null && f >= -e.aporte!; }).length;
  const plata = e.aporte != null && n > 0 && n < deptos.length ? { aporte: e.aporte, n } : null;
  // La segunda forma manda cuando en sus comunas hay pocos para comparar o la primera no tiene nada sólido, y sumar vecinas sube clarito.
  const amp = enComunas && (deptos.length < POCOS_PARA_COMPARAR || (!tipologia && !plata)) ? ampliar(e, enComunas, deptos.length, deptos) : null;
  if (amp) return amp;
  // Las comunas que eligió, solas, no son una recomendación; tampoco la línea informativa sola.
  if (!tipologia && !plata) return null;
  const zonas = !enComunas && e.sinDonde ? zonasQueMasRinden(deFiar, e.uf) : null;
  return { k: "recomienda", m: deptos.length, enComunas, tipologia, lugar, plata, zonas };
}

/** Sin comunas elegidas: las que más rinden dentro de su tope, cada una con su muestra mínima (hasta tres). */
function zonasQueMasRinden(cs: readonly Candidato[], uf: number): GrupoRinde[] | null {
  const grupos = new Map<string, number[]>();
  for (const c of cs) { const r = capRate(c, uf); if (r == null || r > CAP_RATE_MAX_MEDIANAS) continue; const xs = grupos.get(c.comuna) ?? []; xs.push(r); grupos.set(c.comuna, xs); }
  const lista = Array.from(grupos.entries()).filter(([, xs]) => xs.length >= MIN_GRUPO_HARIA).map(([k, xs]) => ({ clave: k, rinde: mediana(xs), n: xs.length }))
    .sort((a, b) => b.rinde - a.rinde || String(a.clave).localeCompare(String(b.clave))).slice(0, ZONAS_INFORMATIVAS);
  return lista.length ? lista : null;
}

// ── LOS TEXTOS (lámina 23, tal como están escritos; los casos que la lámina no dibuja son propuesta y van en el reporte) ──
const pct = (x: number): string => `${(Math.round(x * 1000) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
/** «A», «A y B», «A, B y C»: une por elementos (las cifras «5,8 %» llevan coma; un reemplazo sobre el texto las cortaba). */
const unir = (cs: readonly string[], y: string): string => (cs.length <= 1 ? cs.join("") : `${cs.slice(0, -1).join(", ")} ${y} ${cs[cs.length - 1]}`);
/** «Ñuñoa o Macul», «Ñuñoa, Macul o La Florida»; con más de tres, «tus 5 comunas». */
const oComunas = (cs: readonly string[]): string => (cs.length <= 3 ? unir(cs, "o") : `tus ${cs.length} comunas`);
const DORM_FRASE: Record<number, string> = { 0: "un estudio", 1: "un depto de un dormitorio", 2: "un depto de dos dormitorios", 3: "un depto de tres dormitorios", 4: "un depto de cuatro dormitorios o más" };
const DORM_TITULO: Record<number, string> = { 0: "Un estudio.", 1: "Un dormitorio.", 2: "Dos dormitorios.", 3: "Tres dormitorios.", 4: "Cuatro dormitorios o más." };
const DORM_OTRO: Record<number, string> = { 0: "los estudios", 1: "los de uno", 2: "los de dos", 3: "los de tres", 4: "los de cuatro o más" };
const mayus = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const yComunas = (cs: readonly string[]): string => unir(cs, "y");

export interface TextoHaria {
  k: string;
  forma: "recomienda" | "ampliar";
  frase: string;
  razones: Array<{ k: "tipologia" | "lugar" | "plata" | "zonas"; t: string; c: string }>;
  /** La acción del bloque (un enlace, no un botón negro): elegir dónde buscar, o sumar las vecinas (abre «Dónde buscas» con ellas marcadas,
   *  sin guardar hasta que la persona confirme). */
  accion: { k: "donde"; t: string } | { k: "sumar"; t: string; comunas: string[] } | null;
}

export const HARIA_COPY = { k: "Lo que haría Franco", porQue: "Por qué", elegirDonde: "Elegir dónde buscar", sumar: "Sumar estas comunas" } as const;

export function textoLoQueHaria(h: LoQueHaria): TextoHaria {
  if (h.k === "ampliar") {
    const hay = h.m === 1 ? "hay 1 que conviene" : `hay ${miles(h.m)} que convienen`;
    const comunas = h.suma.map((x) => x.comuna);
    return { k: HARIA_COPY.k, forma: "ampliar", razones: [],
      frase: `En ${yComunas(h.propias)} ${hay} dentro de tu tope. Si sumas ${yComunas(comunas)}, pasan a ser ${miles(h.total)}.`,
      accion: { k: "sumar", t: HARIA_COPY.sumar, comunas: [...h.propias, ...comunas] } };
  }
  const donde = h.enComunas ? "En esas comunas" : "Dentro de tu tope";
  const razones: TextoHaria["razones"] = [];
  let sujeto = "un depto";
  if (h.tipologia) {
    const d = Number(h.tipologia.mejor.clave), o = Number(h.tipologia.sigue.clave);
    sujeto = DORM_FRASE[d];
    razones.push({ k: "tipologia", t: DORM_TITULO[d], c: `${donde} rinden ${pct(h.tipologia.mejor.rinde)} al año; ${DORM_OTRO[o]}, ${pct(h.tipologia.sigue.rinde)}.` });
  }
  let enLugar = "";
  if (h.lugar) {
    const una = h.lugar.comunas.length === 1;
    enLugar = ` en ${oComunas(h.lugar.comunas)}`;
    razones.push({ k: "lugar", t: `${mayus(oComunas(h.lugar.comunas))}.`, c: `${una ? "Es la que elegiste" : "Son las que elegiste"}, y ahí ${h.m === 1 ? "hay 1 que conviene" : `hay ${miles(h.m)} que convienen`} dentro de tu tope.` });
  }
  let quePlata = "";
  if (h.plata) {
    // Sin lugar, «de los 67»: el 67 es el «Te alcanzan y convienen 67» de la tarjeta de abajo (más corto, para que a 360 × 740 el botón
    // negro se vea entero; revisión de Claude, 19-dic-2026).
    const de = h.lugar ? `de esos ${miles(h.m)}` : `de los ${miles(h.m)}`;
    // «31 de esos 38»: la parte solo existe si separa, así que nunca son todos ni ninguno.
    const quienes = `${miles(h.plata.n)} ${de}`, singular = h.plata.n === 1;
    if (h.plata.aporte === 0) {
      quePlata = " que se pague solo";
      razones.push({ k: "plata", t: "Que se pague solo.", c: `Dijiste que no pondrías nada al mes; ${quienes} ${singular ? "se paga solo" : "se pagan solos"}.` });
    } else {
      quePlata = ` que no te exija más de ${pesos(h.plata.aporte)} al mes`;
      razones.push({ k: "plata", t: `No más de ${pesos(h.plata.aporte)} al mes.`, c: `Es lo que dijiste que pondrías; ${quienes} te ${singular ? "exige" : "exigen"} menos.` });
    }
  }
  if (h.zonas) {
    const lista = yComunas(h.zonas.map((z) => `${z.clave} (${pct(z.rinde)})`));
    razones.push({ k: "zonas", t: "No me dijiste dónde.", c: `Dentro de tu tope ${h.zonas.length === 1 ? "rinde más" : "rinden más"} ${lista}.` });
  }
  return { k: HARIA_COPY.k, forma: "recomienda", frase: `Con tu perfil, yo partiría por ${sujeto}${enLugar}${quePlata}.`, razones, accion: h.zonas ? { k: "donde", t: HARIA_COPY.elegirDonde } : null };
}
