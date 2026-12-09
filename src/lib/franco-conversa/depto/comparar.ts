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
import { HORAS_RETOMAR } from "@/lib/franco-conversa/memoria/constantes";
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
  /** E (rediseño 08-dic-2026, archivo aprobado › «Comparar»): TODOS LOS RÓTULOS DE COMPARAR SALEN DE AQUÍ (el carrusel, sus botones, la
   *  tarjeta del mapa que vuelve a la comparación). Sin otro abierto: tres parecidos del mapa; nunca «falta otro depto». */
  parecidos: "Te muestro tres parecidos del mapa.",
  compararConEste: "Comparar con este",
  elegirMapa: "Elegir otro en el mapa",
  /** En la tarjeta del mapa, cuando la persona llegó desde «Elegir otro en el mapa»: vuelve al depto con la comparación hecha. */
  compararConElDe: (x: string) => `Comparar con ${delDe(x)}`,
  eligiendo: (x: string) => `Elige uno para compararlo con ${delDe(x)}.`,
  /** En la tarjeta del pin del depto de origen, mientras elige: no se compara consigo mismo. */
  esTuDepto: "Este es tu depto.",
  /** El pin del depto de origen en el mapa mientras elige (punto 2). */
  pinPropio: "Tu depto",
  volverAlDe: (x: string) => `Volver ${x === TU_DEPTO ? "a tu depto" : `al de ${x}`}`,
  /** Lo que se dice al comparar con uno del mapa que no tiene abierto: solo lo de su tarjeta, y por qué abrirlo. */
  soloTarjeta: "Del otro te muestro lo que se ve en el mapa, porque todavía no tienes su informe. Para saber por qué conviene y qué riesgos tiene, toca Ver ese depto.",
  /** Ni otro abierto ni parecidos a mano: la salida es elegirlo en el mapa. */
  sinOtro: "No encuentro parecidos a mano. Elige otro en el mapa y lo comparamos.",
  /** PASADA DE CLAUDE (09-dic-2026, punto 1): ya mostró todos los parecidos que tiene a mano; la salida es el mapa, con su botón. */
  sinMasParecidos: "Ya te mostré los parecidos que tengo a mano. Elige otro en el mapa y lo comparamos.",
  /** «Quiero elegir otro en el mapa» (y sus variantes): el botón que lleva al mapa y trae de vuelta, nunca «ve al mapa» sin botón. */
  alMapa: "Elige otro en el mapa y lo comparamos con este.",
  /** La pregunta que la barra deja hecha al volver del mapa con uno elegido. */
  conElDelMapa: "Compáralo con el que elegí en el mapa",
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
  fila("Rinde al año", rindeTxt(a.cifras.rinde), rindeTxt(b.cifras.rinde));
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

/** La tarjeta de un depto que no tiene abierto: nunca una cifra de un informe. */
export function datosTarjeta(t: TarjetaPublica): string[] {
  return [t.precioUF != null ? `UF ${miles(t.precioUF)}` : null, t.dormitorios != null ? (t.dormitorios <= 0 ? "estudio" : `${t.dormitorios}D`) : null, t.m2 != null ? `${miles(t.m2)} m²` : null, t.comuna].filter((x): x is string => !!x);
}
export const avisoDeTarjeta = (t: TarjetaPublica): string | null => (t.clave.startsWith("aviso:") ? t.clave.slice(6) : null);

// ── A QUÉ DEPTO SE REFIERE ───────────────────────────────────────────────────
/** Un depto que la persona podría nombrar: abierto (suyo) o del mapa que vio en esta conversación. Lo arma el servidor. */
export interface CandidatoOtro {
  ref: RefDepto; avisoId: string | null; comuna: string | null; calle: string | null; abierto: boolean; precioUF?: number | null;
  /** Para el botón (parte 4): la tipología y el metro más cercano (si el aviso está en el mapa y tiene uno a la mano). */
  dormitorios?: number | null; metro?: string | null;
  /** Cuándo lo abrió (el informe o la elección en Mis deptos): los más recientes primero. */
  fecha?: string | null;
  /** El veredicto de su informe (o del mapa, para los parecidos), para la tarjeta del carrusel. */
  veredicto?: string | null;
}

/** «Elegir otro en el mapa» (E): el mapa sabe a qué depto vuelve y con qué nombre lo dice («Comparar con el de San Miguel»). */
/** FRANCO TE LLEVA Y TE TRAE (08-dic-2026): además, `conv` (la clave de la conversación del depto: el aviso si lo tiene) y `t` (cuándo
 *  se mandó, en minutos). En el mapa, la hoja abre esa conversación —que el servidor solo entrega si es de quien pregunta— mientras elige;
 *  pasadas las 6 horas (volvió otro día), el mapa abre la suya. */
/** PASADA DE CLAUDE (09-dic-2026, punto 2): `dorm`, los dormitorios del depto: el mapa abre con ese filtro puesto (y visible para
 *  quitarlo), centrado en el depto (su aviso viene en `conv`). */
export function hrefElegirEnMapa(clave: string, nombre: string | null, conv?: string | null, ahora = Date.now(), o: { dorm?: number | null } = {}): string {
  const c = conv && CLAVE_DEPTO.test(conv) ? conv : clave;
  const dorm = o.dorm != null && Number.isInteger(o.dorm) && o.dorm >= 0 && o.dorm <= 9 ? `&dorm=${o.dorm}` : "";
  return `/explorar?comparar=${encodeURIComponent(clave)}${nombre ? `&de=${encodeURIComponent(nombre)}` : ""}&conv=${encodeURIComponent(c)}&t=${Math.floor(ahora / 60_000)}${dorm}`;
}
/** PASADA DE CLAUDE (09-dic-2026, punto 5): «tu depto», cuando el nombre (la calle o el metro) coincide con el del depto que se elige. */
export const TU_DEPTO = "tu depto";
const delDe = (x: string) => (x === TU_DEPTO ? TU_DEPTO : `el de ${x}`);
/** EL NOMBRE DEL DEPTO en «Volver al de X» y «Comparar con el de X» (punto 5): la calle sin el número o, si no la hay o es muy larga, su
 *  metro; la comuna solo si no hay ninguno de los dos (los parecidos suelen ser de la misma comuna, y «el de San Miguel» no distingue). */
export function nombreDelDepto(d: { lugar?: string | null; conCalle?: boolean; comuna?: string | null; cerca?: { metro: { nombre: string } | null } | null; metro?: string | null }): string {
  const calle = d.conCalle && d.lugar ? d.lugar.split(",")[0].replace(/\s+(n[°º.]?\s*)?\d+[a-z]?(\s.*)?$/i, "").replace(/^departamento en /i, "").trim() : "";
  const metro = d.cerca?.metro?.nombre ?? d.metro ?? null;
  if (calle && calle.length <= 28 && /[a-zñ]{3}/i.test(calle)) return calle;
  if (metro) return `metro ${metro}`;
  return calle || d.comuna?.trim() || TU_DEPTO;
}
/** En la tarjeta de un pin del mapa: si el pin es el mismo depto o queda en el mismo metro o calle que el nombre, «tu depto». */
export function nombreFrenteA(nombre: string, pin: { avisoId: string; metro?: string | null; calle?: string | null }, propio: string | null): string {
  const n = normal(nombre);
  if (propio && pin.avisoId === propio) return TU_DEPTO;
  if (pin.metro && n === normal(`metro ${pin.metro}`)) return TU_DEPTO;
  if (pin.calle && n === normal(pin.calle.split(",")[0].replace(/\s+\d+.*$/, "").trim())) return TU_DEPTO;
  return nombre;
}
const CLAVE_DEPTO = /^(analisis|aviso):[0-9a-f-]{36}$/i;
/** Lo que el mapa lee de su dirección al llegar desde «Elegir otro en el mapa»; null si no viene o no es válido. `conv` es null si no
 *  viene, no es válido o pasaron más de 6 horas (entonces el mapa abre su propia conversación). */
export function leerComparar(comparar: string | null | undefined, de: string | null | undefined, conv?: string | null, t?: string | null, ahora = Date.now(), dorm?: string | null):
  { clave: string; nombre: string; conv: string | null; aviso: string | null; dorm: number | null } | null {
  if (!comparar || !CLAVE_DEPTO.test(comparar)) return null;
  const nombre = (de ?? "").trim().slice(0, 40);
  const min = Number(t);
  const fresco = Number.isFinite(min) && min > 0 && ahora / 60_000 - min <= HORAS_RETOMAR * 60 && ahora / 60_000 - min >= -5;
  // El aviso del depto (para centrar el mapa en él y marcar su pin): el de `conv` o el de la clave.
  const aviso = [conv, comparar].map((k) => (k && /^aviso:([0-9a-f-]{36})$/i.exec(k)?.[1]) || null).find(Boolean) ?? null;
  const nd = Number(dorm);
  return { clave: comparar, nombre: nombre || TU_DEPTO, conv: conv && CLAVE_DEPTO.test(conv) && fresco ? conv : null, aviso, dorm: dorm != null && dorm !== "" && Number.isInteger(nd) && nd >= 0 && nd <= 9 ? nd : null };
}

/** LA TARJETA DEL CARRUSEL (E): la foto (por el aviso), la calle o el metro, la tipología, el precio y el veredicto. */
export interface TarjetaCarrusel { avisoId: string | null; lugar: string; tipo: string | null; precio: string | null; veredicto: string | null }
export function tarjetaCarrusel(c: CandidatoOtro): TarjetaCarrusel {
  const calle = palabraCalle(c.calle) ? c.calle!.split(",")[0].replace(/^departamento en /i, "").trim() : null;
  const lugar = c.metro ? `Metro ${c.metro}` : calle ?? c.comuna?.trim() ?? "Otro depto";
  const conComuna = c.comuna && !lugar.includes(c.comuna) ? `${lugar}, ${c.comuna}` : lugar;
  return {
    avisoId: c.avisoId,
    lugar: conComuna,
    tipo: c.dormitorios != null ? (c.dormitorios <= 0 ? "Estudio" : `${c.dormitorios}D`) : null,
    precio: c.precioUF != null && c.precioUF > 0 ? `UF ${miles(Math.round(c.precioUF))}` : null,
    veredicto: c.veredicto ?? null,
  };
}

/** LOS TRES PARECIDOS DEL MAPA (E · archivo: «de la zona, del mismo tamaño y dentro de lo que le alcanza»). Del universo del mapa (los que
 *  convienen): mismos dormitorios, la superficie a ±25 % si se sabe, bajo su tope si lo tiene; primero los de su comuna y, entre ellos,
 *  los más cerca. Nunca el mismo depto ni uno que ya tiene abierto. Puro: el metro lo pone quien llama. */
export interface PinParecido { id: string; comuna: string; lat: number; lng: number; dormitorios: number; precioUF: number; m2: number | null }
/** ¿Pide parecidos («compáralo con parecidos», «muéstrame otros parecidos»)? Entonces van los del mapa, aunque tenga otros abiertos. */
export const pideParecidos = (texto: string): boolean => /parecid|similar/.test(T(texto));
/** PASADA DE CLAUDE (09-dic-2026, punto 1): ¿pide ver parecidos u otras opciones? «muéstrame otros parecidos», «¿hay algo similar?»,
 *  «dame más opciones», «compáralo con parecidos». No cuenta «deptos parecidos» dentro de otra pregunta («¿en cuánto se arriendan los
 *  deptos parecidos?»): tiene que pedirlos. Va por código: el carrusel con los que no mostró, o el mapa. */
export function pideVerParecidos(texto: string): boolean {
  const t = T(texto);
  if (/ (se arriend|arriendan|arriendo|rinde|cuesta|valen|precio de los) /.test(t) && !/ (muestra|dame|ensena|ver|busca|compara)/.test(t)) return false;
  return / (muestra|muestrame|muestreme|ensename|dame|ver|veo|busca|buscame|compara|comparalo|comparar|hay|tienes|tienes algun|algun|alguno|otros|otras|mas) .{0,25}(parecid|similar)/.test(t)
    || /(parecid|similar)\w* (a este|como este|al mio)/.test(t)
    || / (mas|otras) opciones /.test(t) || / otros como este | algo (parecido|similar) /.test(t);
}
/** ¿Pide ir al mapa a elegir otro? «quiero elegir otro en el mapa», «llévame al mapa», «busco otro en el mapa», «volver al mapa». Va por
 *  código: «Elegir otro en el mapa» (el botón que lleva y trae). */
export function pideMapa(texto: string): boolean {
  const t = T(texto);
  return / mapa /.test(t) && / (elegir|elijo|escoger|escojo|buscar|busco|ver|veo|ir|voy|vamos|llevame|lleva|abre|abrir|volver|vuelvo|otro|otra|mostrar|muestrame|elige|escoge) /.test(t);
}

export function parecidosDelMapa(actual: { avisoId: string | null; comuna: string | null; dormitorios: number | null; m2: number | null }, universo: readonly PinParecido[],
  o: { topeUF?: number | null; excluir?: ReadonlySet<string>; n?: number; metroDe?: (id: string) => string | null } = {}): CandidatoOtro[] {
  const yo = actual.avisoId ? universo.find((c) => c.id === actual.avisoId) ?? null : null;
  const dorm = actual.dormitorios ?? yo?.dormitorios ?? null, m2 = actual.m2 ?? yo?.m2 ?? null;
  const com = normal(actual.comuna ?? yo?.comuna ?? "");
  const dist = (c: PinParecido) => (yo ? Math.hypot(c.lat - yo.lat, (c.lng - yo.lng) * Math.cos((yo.lat * Math.PI) / 180)) : 0);
  const xs = universo.filter((c) => c.id !== actual.avisoId && !o.excluir?.has(c.id)
    && (dorm == null || c.dormitorios === dorm)
    && (m2 == null || c.m2 == null || Math.abs(c.m2 - m2) <= 0.25 * m2)
    && (o.topeUF == null || c.precioUF <= o.topeUF));
  xs.sort((a, b) => Number(normal(b.comuna) === com) - Number(normal(a.comuna) === com) || dist(a) - dist(b) || a.id.localeCompare(b.id));
  return xs.slice(0, o.n ?? 3).map((c) => ({ ref: { aviso: c.id }, avisoId: c.id, comuna: c.comuna, calle: null, abierto: false, precioUF: c.precioUF, dormitorios: c.dormitorios, metro: o.metroDe?.(c.id) ?? null, veredicto: "COMPRAR" }));
}

/** EL TEXTO DEL BOTÓN (A1): la comuna, el metro o la calle, la tipología y el precio, para distinguirlos de un vistazo. */
export function etiquetaOtro(c: CandidatoOtro): string {
  const calle = palabraCalle(c.calle) ? c.calle!.split(",")[0].replace(/^departamento en /i, "").trim() : null;
  const lugar = [c.comuna?.trim() || null, c.metro ? `metro ${c.metro}` : calle].filter(Boolean).join(", ") || "Otro depto";
  const tipo = c.dormitorios != null ? (c.dormitorios <= 0 ? "estudio" : `${c.dormitorios}D`) : null;
  const precio = c.precioUF != null && c.precioUF > 0 ? `UF ${miles(Math.round(c.precioUF))}` : null;
  return [lugar, tipo, precio].filter(Boolean).join(" · ");
}
/** Los abiertos, del más reciente al más antiguo; los del mapa que vio, después y en el orden en que los vio. */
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
