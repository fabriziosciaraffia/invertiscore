// ─────────────────────────────────────────────────────────────────────
// LO QUE HARÍA FRANCO (lámina 23, parte A, 19-dic-2026). Arriba del tope de Mi perfil, una frase en primera persona —«Con tu perfil, yo
// partiría por un depto de un dormitorio en Ñuñoa o Macul que se pague casi solo.»— y, bajo «Por qué», una línea por cada parte de la
// frase, con el dato que la sostiene. Reglas de Fabrizio:
//   · se arma por REGLAS, sin modelo, sobre el mismo conjunto que abre «Ver los deptos que me alcanzan» (Comprar a su plazo, precio hasta
//     el tope redondeado, en sus comunas del mapa o, si ahí no hay ninguno, en todo Santiago: mi-perfil-cuentas.ts › dentroDelTope);
//   · cada parte aparece SOLO si un dato del motor o de la persona la sostiene, y ese dato se muestra; sin diferencia clara, no se dice;
//   · si no queda nada sólido, el bloque no aparece (las comunas que eligió, solas, no son una recomendación: repiten su respuesta);
//   · la misma persona recibe la misma recomendación en Mi perfil y en el chat: los dos llaman a esta función con los mismos datos.
// Puro y sin dependencias del servidor: va al navegador y al chat. Lo fijan el tier MI-PERFIL §18 y los casos LH del banco.
// ─────────────────────────────────────────────────────────────────────
import type { Candidato, PlazoMascara } from "./aporte";
import { CAP_RATE_MAX_MEDIANAS, arriendoConfiable, capRate, p90ArriendoM2 } from "./tres";
import { miles, pesos } from "./copy";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";

/** EL MÍNIMO DE MUESTRA POR GRUPO (propuesta, 19-dic-2026): una mediana de rinde se dice solo si sale de al menos 15 deptos, el mismo
 *  mínimo que ya usa «lo que rinde cada comuna» (tres.ts › MIN_DEPTOS_COMUNA_RINDE). */
export const MIN_GRUPO_HARIA = 15;
/** LA DIFERENCIA MÍNIMA PARA DECIRLO (propuesta): medio punto de rinde al año entre el mejor grupo y el que le sigue. Con menos, las dos
 *  cifras se ven casi iguales y la frase no tiene sustento. */
export const DIF_MIN_RINDE = 0.005;
/** Hasta este aporte, «que se pague casi solo»; sobre él, «que te exija hasta $X al mes» (un depto que pide $300.000 no se paga «casi
 *  solo»). Es el corte del medio del slider del aporte (aporte.ts › APORTES). */
export const APORTE_CASI_SOLO = 150_000;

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
}

export interface GrupoRinde { clave: string | number; rinde: number; n: number }
export interface LoQueHaria {
  /** Cuántos convienen dentro del tope en el conjunto (el M de la tarjeta). */
  m: number;
  /** Las comunas del conjunto: las suyas con al menos uno, o null si es todo Santiago. */
  enComunas: string[] | null;
  tipologia: { mejor: GrupoRinde; sigue: GrupoRinde } | null;
  /** Dónde: sus comunas (las que eligió, con cuántos) o, sin comunas, la que más rinde dentro de su tope frente a la que le sigue. */
  lugar: { k: "elegidas"; comunas: string[] } | { k: "rinde"; mejor: GrupoRinde; sigue: GrupoRinde } | null;
  plata: { aporte: number; n: number } | null;
}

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

/** El conjunto del botón negro: Comprar a su plazo y precio hasta el tope redondeado, en sus comunas del mapa si ahí hay alguno. */
export function conjuntoDelTope(e: Pick<EntradaHaria, "universo" | "topeUF" | "plazo" | "comunas">): { deptos: Candidato[]; enComunas: string[] | null } {
  const max = Math.round(e.topeUF);
  const todos = e.universo.filter((c) => c.comprar[e.plazo] && c.precioUF <= max);
  const delMapa = Array.from(new Set(e.comunas.filter((c) => (COMUNAS_DISPONIBLES as readonly string[]).includes(c))));
  const enSus = delMapa.length ? todos.filter((c) => delMapa.includes(c.comuna)) : [];
  if (!enSus.length) return { deptos: todos, enComunas: null };
  return { deptos: enSus, enComunas: delMapa.filter((k) => enSus.some((c) => c.comuna === k)) };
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
  const lugar: LoQueHaria["lugar"] = enComunas
    ? { k: "elegidas", comunas: enComunas }
    : (() => { const r = mejorDe(deFiar, e.uf, (c) => c.comuna); return r ? { k: "rinde" as const, ...r } : null; })();
  // Lo que pondría al mes: se dice solo si separa (algunos calzan y otros no). Si calzan todos o ninguno, no dice nada sobre cuál.
  const n = e.aporte == null ? 0 : deptos.filter((c) => { const f = c.flujo[e.plazo]; return f != null && f >= -e.aporte!; }).length;
  const plata = e.aporte != null && n > 0 && n < deptos.length ? { aporte: e.aporte, n } : null;
  // Las comunas que eligió, solas, no son una recomendación.
  if (!tipologia && !plata && lugar?.k !== "rinde") return null;
  return { m: deptos.length, enComunas, tipologia, lugar, plata };
}

// ── LOS TEXTOS (lámina 23, tal como están escritos; los casos que la lámina no dibuja son propuesta y van en el reporte) ──
const pct = (x: number): string => `${(Math.round(x * 1000) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
/** «Ñuñoa o Macul», «Ñuñoa, Macul o La Florida»; con más de tres, «tus 5 comunas». */
const oComunas = (cs: readonly string[]): string => (cs.length <= 3 ? cs.join(", ").replace(/, ([^,]*)$/, " o $1") : `tus ${cs.length} comunas`);
const DORM_FRASE: Record<number, string> = { 0: "un estudio", 1: "un depto de un dormitorio", 2: "un depto de dos dormitorios", 3: "un depto de tres dormitorios", 4: "un depto de cuatro dormitorios o más" };
const DORM_TITULO: Record<number, string> = { 0: "Un estudio.", 1: "Un dormitorio.", 2: "Dos dormitorios.", 3: "Tres dormitorios.", 4: "Cuatro dormitorios o más." };
const DORM_OTRO: Record<number, string> = { 0: "los estudios", 1: "los de uno", 2: "los de dos", 3: "los de tres", 4: "los de cuatro o más" };
const mayus = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface TextoHaria { k: string; frase: string; razones: Array<{ k: "tipologia" | "lugar" | "plata"; t: string; c: string }> }

export const HARIA_COPY = { k: "Lo que haría Franco", porQue: "Por qué" } as const;

export function textoLoQueHaria(h: LoQueHaria): TextoHaria {
  const donde = h.enComunas ? "En esas comunas" : "Dentro de tu tope";
  const razones: TextoHaria["razones"] = [];
  let sujeto = "un depto";
  if (h.tipologia) {
    const d = Number(h.tipologia.mejor.clave), o = Number(h.tipologia.sigue.clave);
    sujeto = DORM_FRASE[d];
    razones.push({ k: "tipologia", t: DORM_TITULO[d], c: `${donde} rinden ${pct(h.tipologia.mejor.rinde)} al año; ${DORM_OTRO[o]}, ${pct(h.tipologia.sigue.rinde)}.` });
  }
  let enLugar = "";
  if (h.lugar?.k === "elegidas") {
    const una = h.lugar.comunas.length === 1;
    enLugar = ` en ${oComunas(h.lugar.comunas)}`;
    razones.push({ k: "lugar", t: `${mayus(oComunas(h.lugar.comunas))}.`, c: `${una ? "Es la que elegiste" : "Son las que elegiste"}, y ahí ${h.m === 1 ? "hay 1 que conviene" : `hay ${miles(h.m)} que convienen`} dentro de tu tope.` });
  } else if (h.lugar?.k === "rinde") {
    enLugar = ` en ${h.lugar.mejor.clave}`;
    razones.push({ k: "lugar", t: `${h.lugar.mejor.clave}.`, c: `Dentro de tu tope es donde más rinden: ${pct(h.lugar.mejor.rinde)} al año; le sigue ${h.lugar.sigue.clave}, con ${pct(h.lugar.sigue.rinde)}.` });
  }
  let quePlata = "";
  if (h.plata) {
    const de = h.lugar?.k === "elegidas" ? `de esos ${miles(h.m)}` : `de los ${miles(h.m)} que convienen dentro de tu tope`;
    // «31 de esos 38»: la parte solo existe si separa, así que nunca son todos ni ninguno.
    const quienes = `${miles(h.plata.n)} ${de}`, singular = h.plata.n === 1;
    if (h.plata.aporte === 0) {
      quePlata = " que se pague solo";
      razones.push({ k: "plata", t: "Que se pague solo.", c: `Dijiste que no pondrías nada al mes; ${quienes} ${singular ? "se paga solo" : "se pagan solos"}.` });
    } else {
      const casi = h.plata.aporte <= APORTE_CASI_SOLO;
      quePlata = casi ? " que se pague casi solo" : ` que no te exija más de ${pesos(h.plata.aporte)} al mes`;
      razones.push({ k: "plata", t: casi ? "Que se pague casi solo." : `Que no te exija más de ${pesos(h.plata.aporte)} al mes.`,
        c: `Dijiste que pondrías hasta ${pesos(h.plata.aporte)} al mes; ${quienes} te ${singular ? "exige" : "exigen"} menos.` });
    }
  }
  return { k: HARIA_COPY.k, frase: `Con tu perfil, yo partiría por ${sujeto}${enLugar}${quePlata}.`, razones };
}
