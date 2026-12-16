// ─────────────────────────────────────────────────────────────────────────────
// COMPARAR Y OTRO DEPTO (Franco dentro del depto, parte 3, 06-dic-2026; FASE 0 §4 y lámina 12b). Puro.
//   · Comparar SOLO entre deptos abiertos, cada uno verificado por datosDelDepto: las mismas cifras lado a lado, cada una como la muestra
//     su pantalla, por código y con cero tokens. El modelo entra solo si la persona pide un juicio («¿cuál me recomiendas?»), con los dos
//     deptos verificados y nada más (prompt-duda-depto.ts).
//   · A qué depto se refiere la persona: entre sus deptos con informe (sus informes de un aviso y Mis deptos), por comuna o calle; «el
//     otro» si hay uno solo. Nunca el universo entero.
//   · EL RECORRIDO DE LA PÁGINA, TANDA 0 (09-dic-2026, reglas aprobadas por Fabrizio): en el informe ya no hay carrusel con tabla, ni
//     «Elegir otro en el mapa», ni modo de elegir en el mapa, ni «Seguir con este», ni comparar con un depto sin informe. Sin otro informe,
//     la lámina 15b: «Para comparar con detalle necesitas el informe de otro depto. Estos tres se parecen al tuyo.», con tres parecidos del
//     mapa y «Ver este depto» en cada uno. Comparar en el mapa (nivel 1) vive en src/lib/explorar/comparar-mapa.ts.
// ─────────────────────────────────────────────────────────────────────────────
import { normal } from "@/lib/franco-conversa/base/zona";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { pesosInforme, type DeptoAbierto, type RefDepto } from "./depto-abierto";
import { RINDE_BRUTO } from "@/lib/vocabulario";

export interface FilaCmp { k: string; a: string; b: string }
export interface TarjetaCmp { titulo: string; columnas: [string, string]; filas: FilaCmp[] }

export const CMP_COPY = {
  este: "Este",
  elDe: (x: string) => `El de ${x}`,
  titulo: (x: string) => `Este y el de ${x}`,
  alMes: (quien: string, n: number) => `Al mes, ${quien} deja ${pesosInforme(n)} más.`,
  iguales: "Son las cifras de cada uno, como las muestra su pantalla.",
  /** LÁMINA 15b (tanda 0 del recorrido, 09-dic-2026): con un solo informe, tres parecidos del mapa para sumar otro. */
  parecidos: "Para comparar con detalle necesitas el informe de otro depto. Estos tres se parecen al tuyo.",
  verEste: "Ver este depto",
  rinde: (pct: string) => `Rinde ${pct} al año`,
  /** Ya mostró todos los parecidos que tiene a mano, o no hay ninguno: sin botón al mapa (el informe no manda a elegir). */
  sinMasParecidos: "Ya te mostré los parecidos que tengo a mano. Cuando tengas el informe de otro depto, los comparo lado a lado.",
  sinOtro: "No encuentro parecidos a mano. Cuando tengas el informe de otro depto, los comparo lado a lado.",
  /** PARTE 4 (07-dic-2026, corrección A1 de Fabrizio): las opciones van en botones, cuatro como máximo, los más recientes primero. «¿Con
   *  cuál?» sale UNA vez: si la respuesta deja más de cuatro, los cuatro más recientes de esa comuna, sin volver a preguntar. */
  cual: "¿Con cuál? Estos son los más recientes.",
  deComuna: (comuna: string | null, mas: boolean) => (comuna ? (mas ? `De ${comuna}, estos son los cuatro más recientes.` : `De ${comuna} tienes estos.`) : "Estos son los más recientes."),
  noEncuentro: "No tengo otro de tus informes con eso. Estos son los más recientes.",
  /** El quinto botón, cuando hay más de cuatro. */
  otro: "Otro",
  pideOtro: "Dime la comuna o el precio del otro.",
  /** A3: la comparación usa el precio de las cifras (el del informe); si el publicado cambió, una frase. */
  publicado: (quien: string, publicado: number, informe: number) => `${quien} hoy se publica en UF ${miles(publicado)}; las cifras son las del informe, con UF ${miles(informe)}.`,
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
  fila(RINDE_BRUTO, rindeTxt(a.cifras.rinde), rindeTxt(b.cifras.rinde));
  fila("Para partir", a.cifras.partir?.total, b.cifras.partir?.total);
  fila("Veredicto", a.veredicto, b.veredicto);
  const qa = a.num.queda, qb = b.num.queda;
  const dif = qa != null && qb != null ? Math.round(qa - qb) : null;
  const texto0 = dif != null && Math.abs(dif) >= 1000 ? CMP_COPY.alMes(dif > 0 ? "este" : `el de ${nb}`, Math.abs(dif)) : CMP_COPY.iguales;
  // A3: si el publicado de hoy no es el del informe, se dice (una frase, del primero que cambió).
  const cambio = ([[a, "Este"], [b, `El de ${nb}`]] as const).find(([x]) => x.publicadoUF != null && x.precioUF != null && Math.round(x.publicadoUF) !== Math.round(x.precioUF));
  const texto = cambio ? `${texto0} ${CMP_COPY.publicado(cambio[1], Math.round(cambio[0].publicadoUF!), Math.round(cambio[0].precioUF!))}` : texto0;
  return { tarjeta: { titulo: CMP_COPY.titulo(nb), columnas: [CMP_COPY.este, CMP_COPY.elDe(nb)], filas }, texto };
}

// ── A QUÉ DEPTO SE REFIERE ───────────────────────────────────────────────────
/** Un depto que la persona podría nombrar: uno suyo con informe, o un parecido del mapa (lámina 15b). Lo arma el servidor. */
export interface CandidatoOtro {
  ref: RefDepto; avisoId: string | null; comuna: string | null; calle: string | null; abierto: boolean; precioUF?: number | null;
  /** Para el botón (parte 4): la tipología y el metro más cercano (si el aviso está en el mapa y tiene uno a la mano). */
  dormitorios?: number | null; metro?: string | null;
  /** Cuándo lo abrió (el informe o la elección en Mis deptos): los más recientes primero. */
  fecha?: string | null;
  /** El veredicto de su informe (o del mapa, para los parecidos). */
  veredicto?: string | null;
  /** Lo que rinde al año (bruto), para la tarjeta del parecido (lámina 15b). */
  rindePct?: number | null;
}

/** EL NOMBRE DEL DEPTO en «¿Seguimos con el de X?» (vuelta.ts): la calle sin el número o, si no la hay o es muy larga, su metro; la
 *  comuna solo si no hay ninguno de los dos (los parecidos suelen ser de la misma comuna, y «el de San Miguel» no distingue). */
export function nombreDelDepto(d: { lugar?: string | null; conCalle?: boolean; comuna?: string | null; cerca?: { metro: { nombre: string } | null } | null; metro?: string | null }): string {
  const calle = d.conCalle && d.lugar ? d.lugar.split(",")[0].replace(/\s+(n[°º.]?\s*)?\d+[a-z]?(\s.*)?$/i, "").replace(/^departamento en /i, "").trim() : "";
  const metro = d.cerca?.metro?.nombre ?? d.metro ?? null;
  if (calle && calle.length <= 28 && /[a-zñ]{3}/i.test(calle)) return calle;
  if (metro) return `metro ${metro}`;
  return calle || d.comuna?.trim() || "tu depto";
}
/** LA TARJETA DE UN PARECIDO (lámina 15b): la foto (por el aviso), el metro o la calle, la tipología y el precio, lo que rinde al año y
 *  «Ver este depto». Nunca el veredicto ni una cifra de un informe: es lo que se ve en el mapa. */
export interface TarjetaParecido { avisoId: string; lugar: string; dato: string; rinde: string | null }
export function tarjetaParecido(c: CandidatoOtro & { avisoId: string }): TarjetaParecido {
  const calle = palabraCalle(c.calle) ? c.calle!.split(",")[0].replace(/^departamento en /i, "").trim() : null;
  const lugar = c.metro ? `Metro ${c.metro}` : calle ?? c.comuna?.trim() ?? "Otro depto";
  const tipo = c.dormitorios != null ? (c.dormitorios <= 0 ? "Estudio" : `${c.dormitorios}D`) : null;
  const precio = c.precioUF != null && c.precioUF > 0 ? `UF ${miles(Math.round(c.precioUF))}` : null;
  const r = c.rindePct != null && Number.isFinite(c.rindePct) && c.rindePct > 0 ? c.rindePct.toFixed(1).replace(".", ",") + " %" : null;
  return { avisoId: c.avisoId, lugar, dato: [tipo, precio].filter(Boolean).join(" · "), rinde: r ? CMP_COPY.rinde(r) : null };
}

/** LOS TRES PARECIDOS DEL MAPA (E · archivo: «de la zona, del mismo tamaño y dentro de lo que le alcanza»). Del universo del mapa (los que
 *  convienen): mismos dormitorios, la superficie a ±25 % si se sabe, bajo su tope si lo tiene; primero los de su comuna y, entre ellos,
 *  los más cerca. Nunca el mismo depto ni uno que ya tiene abierto. Puro: el metro lo pone quien llama. */
export interface PinParecido { id: string; comuna: string; lat: number; lng: number; dormitorios: number; precioUF: number; m2: number | null; arriendo?: number | null }
/** ¿Pide parecidos («compáralo con parecidos», «muéstrame otros parecidos»)? Entonces van los del mapa, aunque tenga otros abiertos. */
export const pideParecidos = (texto: string): boolean => /parecid|similar/.test(T(texto));
/** ¿Pide ver parecidos u otras opciones, o elegir otro en el mapa? «muéstrame otros parecidos», «dame más opciones», «quiero elegir otro en
 *  el mapa». No cuenta «deptos parecidos» dentro de otra pregunta («¿en cuánto se arriendan los deptos parecidos?»). Tanda 0: todo eso
 *  responde con los tres parecidos de la lámina 15b, nunca con un botón que lleve al mapa a elegir. */
export function pideVerParecidos(texto: string): boolean {
  const t = T(texto);
  if (/ (se arriend|arriendan|arriendo|rinde|cuesta|valen|precio de los) /.test(t) && !/ (muestra|dame|ensena|ver|busca|compara)/.test(t)) return false;
  return / (muestra|muestrame|muestreme|ensename|dame|ver|veo|busca|buscame|compara|comparalo|comparar|hay|tienes|tienes algun|algun|alguno|otros|otras|mas) .{0,25}(parecid|similar)/.test(t)
    || /(parecid|similar)\w* (a este|como este|al mio)/.test(t)
    || / (mas|otras) opciones /.test(t) || / otros como este | algo (parecido|similar) /.test(t)
    || (/ mapa /.test(t) && / (elegir|elijo|escoger|escojo|buscar|busco|otro|otra|otros|otras) /.test(t));
}

export function parecidosDelMapa(actual: { avisoId: string | null; comuna: string | null; dormitorios: number | null; m2: number | null }, universo: readonly PinParecido[],
  o: { topeUF?: number | null; excluir?: ReadonlySet<string>; n?: number; metroDe?: (id: string) => string | null; rindeDe?: (p: PinParecido) => number | null } = {}): CandidatoOtro[] {
  const yo = actual.avisoId ? universo.find((c) => c.id === actual.avisoId) ?? null : null;
  const dorm = actual.dormitorios ?? yo?.dormitorios ?? null, m2 = actual.m2 ?? yo?.m2 ?? null;
  const com = normal(actual.comuna ?? yo?.comuna ?? "");
  const dist = (c: PinParecido) => (yo ? Math.hypot(c.lat - yo.lat, (c.lng - yo.lng) * Math.cos((yo.lat * Math.PI) / 180)) : 0);
  const xs = universo.filter((c) => c.id !== actual.avisoId && !o.excluir?.has(c.id)
    && (dorm == null || c.dormitorios === dorm)
    && (m2 == null || c.m2 == null || Math.abs(c.m2 - m2) <= 0.25 * m2)
    && (o.topeUF == null || c.precioUF <= o.topeUF));
  xs.sort((a, b) => Number(normal(b.comuna) === com) - Number(normal(a.comuna) === com) || dist(a) - dist(b) || a.id.localeCompare(b.id));
  return xs.slice(0, o.n ?? 3).map((c) => ({ ref: { aviso: c.id }, avisoId: c.id, comuna: c.comuna, calle: null, abierto: false, precioUF: c.precioUF, dormitorios: c.dormitorios, metro: o.metroDe?.(c.id) ?? null, veredicto: "COMPRAR", rindePct: o.rindeDe?.(c) ?? null }));
}

/** EL TEXTO DEL BOTÓN (A1): la comuna, el metro o la calle, la tipología y el precio, para distinguirlos de un vistazo. */
export function etiquetaOtro(c: CandidatoOtro): string {
  const calle = palabraCalle(c.calle) ? c.calle!.split(",")[0].replace(/^departamento en /i, "").trim() : null;
  const lugar = [c.comuna?.trim() || null, c.metro ? `metro ${c.metro}` : calle].filter(Boolean).join(", ") || "Otro depto";
  const tipo = c.dormitorios != null ? (c.dormitorios <= 0 ? "estudio" : `${c.dormitorios}D`) : null;
  const precio = c.precioUF != null && c.precioUF > 0 ? `UF ${miles(Math.round(c.precioUF))}` : null;
  return [lugar, tipo, precio].filter(Boolean).join(" · ");
}
/** Los que tienen informe, del más reciente al más antiguo; los demás, después y en su orden. */
export function porReciente(cs: readonly CandidatoOtro[]): CandidatoOtro[] {
  const ab = cs.filter((c) => c.abierto).map((c, i) => ({ c, i })).sort((x, y) => (y.c.fecha ?? "").localeCompare(x.c.fecha ?? "") || x.i - y.i).map((x) => x.c);
  return [...ab, ...cs.filter((c) => !c.abierto)];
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
  return / recomiend| cual (es )?mejor | cual (me )?(conviene|elijo|compro|prefieres) | con cual me quedo | cual (te )?gusta | cual eliges | cual de (los dos|estos|esos|ellos) (me )?(conviene|es mejor|elijo|compro) /.test(T(texto));
}
const PALABRAS_CALLE = new Set(["avenida", "calle", "pasaje", "general", "santa", "san", "los", "las", "del", "con"]);
const palabraCalle = (calle: string | null) => (calle ? normal(calle).split(/[^a-z0-9ñ]+/).find((w) => w.length >= 4 && !PALABRAS_CALLE.has(w) && !/^\d+$/.test(w)) ?? null : null);

export type Resuelto = { tipo: "uno"; c: CandidatoOtro } | { tipo: "varios"; cs: CandidatoOtro[] } | { tipo: "ninguno" };
/** Lo que se le muestra (parte 4): uno (se abre y se compara), botones (cuatro como máximo, más «Otro» si quedan más) o ninguno. */
export type Eleccion = { tipo: "uno"; c: CandidatoOtro } | { tipo: "botones"; cs: CandidatoOtro[]; otro: boolean; texto: string } | { tipo: "ninguno" };

/** A1 (07-dic-2026): A CUÁL SE REFIERE, en botones. `prev`: en el turno anterior ya mostró botones (no vuelve a preguntar «¿Con cuál?») o
 *  la persona tocó «Otro» (lo que escribe ahora es la comuna o el precio). */
export function elegirOtro(texto: string, actual: { avisoId: string | null; clave: string }, cands: readonly CandidatoOtro[], prev: { botones?: boolean; pideOtro?: boolean } = {}): Eleccion {
  const orden = porReciente(cands);
  const otros = orden.filter((c) => (c.avisoId ? c.avisoId !== actual.avisoId : true) && claveCand(c) !== actual.clave);
  if (!otros.length) return { tipo: "ninguno" };
  const ab = otros.filter((c) => c.abierto);
  const calzan = calzanCon(texto, otros);
  if (calzan.length === 1) return { tipo: "uno", c: calzan[0] };
  if (calzan.length > 1) {
    const abC = calzan.filter((c) => c.abierto);
    if (abC.length === 1) return { tipo: "uno", c: abC[0] };
    const pool = abC.length ? abC : calzan;
    const comunas = new Set(pool.map((c) => normal(c.comuna ?? "")));
    const comuna = comunas.size === 1 ? pool[0].comuna : null;
    // Más de cuatro de la misma comuna: los cuatro más recientes, sin «Otro» (nunca dos «¿Con cuál?» seguidas).
    return { tipo: "botones", cs: pool.slice(0, 4), otro: false, texto: prev.botones || prev.pideOtro || pool.length > 4 ? CMP_COPY.deComuna(comuna, pool.length > 4) : CMP_COPY.cual };
  }
  // «Compáralo con parecidos» (la sugerencia lo dice así): los parecidos del mapa, no los que ya abrió (la ruta los arma con «ninguno»).
  if (pideParecidos(texto)) return { tipo: "ninguno" };
  if (prev.pideOtro) return ab.length ? { tipo: "botones", cs: ab.slice(0, 4), otro: false, texto: CMP_COPY.noEncuentro } : { tipo: "ninguno" };
  // E (archivo › «Pide comparar y tiene otros abiertos»): «¿Con cuál?» y el carrusel, también con uno solo; «el otro» con uno, ese.
  if (ab.length === 1 && / el otro | la otra | ese otro /.test(T(texto))) return { tipo: "uno", c: ab[0] };
  if (!ab.length) return { tipo: "ninguno" };
  return { tipo: "botones", cs: ab.slice(0, 4), otro: ab.length > 4, texto: prev.botones ? CMP_COPY.deComuna(null, false) : CMP_COPY.cual };
}
const claveCand = (c: CandidatoOtro) => ("analisis" in c.ref ? `analisis:${c.ref.analisis}` : `aviso:${c.ref.aviso}`);
/** Los que calzan con lo que dice la frase: la comuna, una palabra de la calle o el precio (el precio afina entre los que calzan). */
function calzanCon(texto: string, otros: readonly CandidatoOtro[]): CandidatoOtro[] {
  const t = T(texto);
  const nums = numerosDe(texto);
  const porPrecio = (c: CandidatoOtro) => c.precioUF != null && nums.includes(Math.round(c.precioUF));
  const calzan0 = otros.filter((c) => (c.comuna && t.includes(` ${normal(c.comuna)} `)) || (() => { const w = palabraCalle(c.calle); return !!w && t.includes(` ${w} `); })() || (c.metro ? t.includes(` ${normal(c.metro)} `) : false) || porPrecio(c));
  return calzan0.some(porPrecio) ? calzan0.filter(porPrecio) : calzan0;
}

/** A2: ¿la frase habla del par que acaba de comparar? «los dos», «entre estos», «ambos», «cuál de…», «cuál me recomiendas». */
export function refierePar(texto: string): boolean {
  return / los dos | entre (estos|esos|ambos|los dos) | ambos | estos dos | esos dos | cual de (los|estos|esos|ellos) | cual (me )?(recomiendas|conviene|elijo|compro|prefieres) | cual es mejor | con cual me quedo | el otro /.test(T(texto));
}

/** PARTE 4b (A4): justo después de comparar, cualquier «cuál», «los dos», «ambos» o «cada uno» se refiere al par, aunque nombre un tema que
 *  existe para un solo depto («¿y cuál se arrienda más fácil?»). Solo vale con un par recién comparado (`deptoPar` del mismo depto). */
export function refiereAlPar(texto: string): boolean {
  return refierePar(texto) || / cual | los dos | ambos | cada uno /.test(T(texto));
}
