// ─────────────────────────────────────────────────────────────────────────────
// COMPARAR EN LA CONVERSACIÓN DEL MAPA (el recorrido de la página, tercera prueba de Fabrizio, 09-dic-2026; puntos A, B y C). Puro, sin
// modelo: todo por código.
//  A · la comparación que se abre en el mapa queda en la conversación: «Esta es la comparación de los deptos que elegiste.», la misma
//      tabla de la vista y «Abrir la comparación» (cuarta prueba, punto 1: la frase de quién gana es la respuesta a «¿Cuál me conviene?»,
//      no la entrada). La misma comparación no se repite; una que cambia reemplaza a la anterior en el hilo (la pantalla, punto 3).
//  Cuarta prueba, punto 2: mientras lo último del hilo es la comparación o una respuesta sobre ella, el guion no se mete (sin su pregunta
//      retomada, sin sus botones, sin el reloj quieto); vuelve cuando la persona toca «Empezar», responde o lo pide.
//  B · con la comparación a la vista (los ids los manda la pantalla; las cifras las recalcula el servidor), Franco contesta «¿cuál?»,
//      «¿y ese?», «¿y el otro?», «el más barato», «el que rinde más» y «¿cuál me conviene?». Nunca «no puedo decir nada»: si falta una
//      cifra, dice lo que sabe.
//  C · «Quiero comparar deptos» deja el mapa en el modo comparar («Toca el primer depto en el mapa.»); si nombra deptos que se pueden
//      resolver (los 3 que mostró: «compara el 1 y el 2», «compara los tres»), abre la comparación de una.
//  Agregado a la cuarta prueba (09-dic-2026, de la prueba de Fabrizio en su teléfono), puntos 8 y 9: un depto de la comparación se
//      reconoce por su precio («el de uf 1589», «el de 1.589», «el de 1589 uf»; depto-por-precio.ts), y «¿por qué se arrienda más caro?»,
//      «¿por qué rinde más?» y «¿por qué deja más al mes?» se contestan con lo que se ve en el mapa (tipología, superficie, precio y
//      arriendo), nunca más; si eso no lo explica, lo dice y ofrece el informe.
// Lo fija el tier FRANCO-BASE §31.
// ─────────────────────────────────────────────────────────────────────────────
import { nombreEnProsa } from "../../explorar/codigo";
import { arriendoDicho, COMPARAR_MAPA_COPY as K, COMPARAR_MAPA_MAX, quienGana, type DeptoCmpMapa } from "../../explorar/comparar-mapa";
import { etiquetaVeredicto } from "../../veredicto-etiqueta";
import { frasesDe, MAX_FRASES, type MensajeFranco, type RespuestaConversar } from "./conversar";
import { OPC_SEGUIR_GUION, type EstadoConversacion, type Evento } from "./estado";
import { textoDe, type Parte } from "./plantillas";
import { buscarLugar, normal } from "./zona";
import { deptoPorPrecio, precioNombrado } from "./depto-por-precio";
import { cifraMesRegla, MARGEN_COPY, milesMes, REGLA_TARJETA_COPY } from "../../regla-comprar/tarjeta";

export const CMP_CHARLA_COPY = {
  /** C: el mapa queda esperando el primer depto. */
  elegir: "Toca el primer depto en el mapa.",
  /** C: con los deptos nombrados, la comparación se abre de una (la tabla llega en el turno siguiente, con el evento «comparo»). */
  abro: "Te los comparo.",
  /** Con la comparación abierta, «compáralo con otro» suma uno (tanda 2 del banco, punto 5). */
  // Agregado de Fabrizio a la tanda 8 (punto B): dicho completo, para que se entienda de dónde viene.
  sumar: "Ya estás comparando dos. Toca otro depto en el mapa y lo sumo.",
  /** …y con tres ya comparados, lo dice. */
  lleno: "Ya tienes tres en la comparación, que es lo máximo. Quita uno para sumar otro, o pídeme otra comparación para empezar de nuevo.",
  /** Sin cuenta, comparar pide la cuenta (decisión 4 de la tanda 1). */
  sinCuenta: "Para comparar deptos necesitas una cuenta. Créala y te los comparo.",
  /** La entrada del bloque de la comparación en el hilo (cuarta prueba, punto 1). */
  entrada: "Esta es la comparación de los deptos que elegiste.",
  /** Renta corta: la línea que va con sus cifras (punto 4). */
  zonaStr: "El ingreso se estima por zona.",
  /** El botón bajo la tabla del hilo. */
  abrir: "Abrir la comparación",
  /** B: las sugerencias con la comparación a la vista. */
  sugerencias: ["¿Cuál me conviene?", "¿Y el más barato?"] as const,
  /** Punto 9: cómo se estima el arriendo (o el ingreso, en renta corta), y dónde está el detalle. */
  /** Punto 9: lo que se ve en el mapa no lo explica. */
  noSeExplica: "Con lo que se ve en el mapa no se explica:",
  detalle: "El detalle está en su informe.",
} as const;

const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const pct = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const VEREDICTO: Record<DeptoCmpMapa["clase"], string> = { comprar: etiquetaVeredicto("COMPRAR"), ajustar: etiquetaVeredicto("AJUSTA SUPUESTOS"), no: "No conviene" };
const el = (d: DeptoCmpMapa) => `el de ${nombreEnProsa(d.nombre)}`;
const El = (d: DeptoCmpMapa) => `El de ${nombreEnProsa(d.nombre)}`;

// ── C · «QUIERO COMPARAR» ────────────────────────────────────────────────────
/** ¿Pide comparar deptos? «Quiero comparar deptos», «compara los tres», «¿puedo comparar dos?». */
// Cualquier forma del verbo («compáralo», «compáramelos», «comparemos»), no una lista de formas (CP-44 «Compáralo con otro» no se
// reconocía). «Comparables» (los deptos con que se estima el arriendo) no es pedir comparar.
export const PIDE_COMPARAR = /\bcompar(?!abl)\w*/;
export const pideComparar = (texto: string): boolean => PIDE_COMPARAR.test(normal(texto));

const ORDINAL: Record<string, number> = { "1": 0, uno: 0, primero: 0, primer: 0, "2": 1, dos: 1, segundo: 1, "3": 2, tres: 2, tercero: 2, tercer: 2 };
/** Los deptos que nombra entre los 3 que Franco mostró: «los tres» (o «todos»), o por número. Dos o más, o ninguno. */
export function idsNombrados(texto: string, e: EstadoConversacion): string[] {
  const tres = e.mirando.tres ?? [];
  if (tres.length < 2) return [];
  const n = normal(texto);
  if (/\b(los (3|tres)|todos|los que me mostraste|esos tres|esos 3|los de la lista)\b/.test(n)) return [...tres];
  const idx = new Set<number>();
  for (const m of Array.from(n.matchAll(/\b(1|2|3|uno|dos|tres|primero|primer|segundo|tercero|tercer)\b/g))) {
    // «compara dos deptos» no nombra al segundo: el número va seguido de «deptos».
    if (/^(dos|tres|2|3) (deptos|departamentos|propiedades)/.test(n.slice(m.index))) continue;
    const i = ORDINAL[m[1]];
    if (i != null && i < tres.length) idx.add(i);
  }
  return idx.size >= 2 ? Array.from(idx).sort().map((i) => tres[i]) : [];
}

// ── A · LA TABLA EN EL HILO ──────────────────────────────────────────────────
/** La mejor de una fila (la cifra en azul de la vista): la de mayor valor, o la de menor si `menor`; -1 si empatan o falta alguna. */
function mejor(vals: Array<number | null>, menor = false): number {
  if (vals.some((v) => v == null)) return -1;
  const xs = vals as number[];
  const m = menor ? Math.min(...xs) : Math.max(...xs);
  return xs.filter((v) => v === m).length === 1 ? xs.indexOf(m) : -1;
}

/** La comparación como mensaje del hilo: las columnas, las filas de la vista (con la mejor de cada una), la frase y las condiciones. */
/** LA COMPARACIÓN PARA LA DUDA (decisión 4 de Fabrizio, 09-dic-2026): con la comparación abierta, lo que no contesta el código va al
 *  modelo con las cifras de la comparación, para que no diga que no sabe con la respuesta a la vista. Las cifras son las del servidor
 *  (comparar-mapa-servidor.ts), las mismas de la tarjeta. */
export function lineasComparacion(cols: readonly DeptoCmpMapa[], o: { str: boolean; pie: number; plazo: number }): string {
  const que = o.str ? "ingreso estimado al mes (renta corta)" : "arriendo estimado al mes";
  const fila = (d: DeptoCmpMapa) => [
    `- El de ${nombreEnProsa(d.nombre)}: UF ${miles(d.precioUF)}`,
    d.dormitorios != null ? tipologia(d) : null,
    d.m2 ? `${miles(d.m2)} m²` : null,
    d.arriendo != null ? `${que} ${miles(arriendoDicho(d.arriendo))}` : null,
    d.rindePct != null ? `rinde ${pct(d.rindePct)} al año antes de gastos` : null,
    d.flujo != null ? (d.flujo >= 0 ? `le deja ${miles(d.flujo)} al mes` : `pone ${miles(-d.flujo)} al mes`) : null,
    `veredicto de Franco: ${VEREDICTO[d.clase]}${d.clase === "ajustar" && d.convieneDesdeUF ? ` (conviene desde UF ${miles(d.convieneDesdeUF)})` : ""}`,
    d.score != null ? `puntaje ${d.score}` : null,
    // Con la regla (tanda 4): el porqué del nivel, el mismo que dice el código, para que el modelo no lo invente.
    d.regla ? `por qué: ${porQueRegla(d)}` : null,
  ].filter(Boolean).join(", ") + ".";
  // En el que más pones al mes (tanda 3, 10-dic-2026, punto B; «pide» no, regla de vocabulario del 11-dic-2026): con una pregunta de riesgo, el modelo lo nombra además de lo general. Solo si
  // alguno pone plata y no empatan.
  const peor = mejor(cols.map((d) => d.flujo), true);
  const pide = peor >= 0 && (cols[peor].flujo ?? 0) < 0 ? `En el que más pones al mes: el de ${nombreEnProsa(cols[peor].nombre)} (pones ${miles(-(cols[peor].flujo ?? 0))} al mes).` : null;
  return [`Está comparando ${cols.length} deptos, con pie ${o.pie} % a ${o.plazo} años:`, ...cols.map(fila), ...(pide ? [pide] : [])].join("\n");
}

export function tarjetaCmpMapa(cols: readonly DeptoCmpMapa[], o: { str: boolean; pie: number; plazo: number }): Extract<MensajeFranco, { tipo: "comparacion_mapa" }> {
  const alMes = (f: number | null) => (f == null ? "—" : `${f < 0 ? "−" : "+"}$${miles(f)}`);
  // CON LA REGLA (tanda 4): «Rinde al año (bruto)», lo que pones al mes sin signo y a miles (como la vista, tarjeta.ts › cifraMesRegla) y
  // el veredicto sin puntaje (el servidor ya lo manda en null). Sin la regla, la tarjeta de hoy.
  if (cols.some((c) => c.regla)) {
    const ms = cols.map((c) => cifraMesRegla(c.flujo));
    const todos = (p: boolean) => ms.every((m) => m != null && m.pones === p);
    const kMes = todos(true) ? REGLA_TARJETA_COPY.pones : todos(false) ? REGLA_TARJETA_COPY.sobran : "Al mes";
    const vMes = ms.map((m) => (!m ? "—" : kMes !== "Al mes" ? m.texto : `${m.pones ? "pones" : "sobran"} ${m.texto}`));
    return {
      tipo: "comparacion_mapa",
      columnas: cols.map((c) => c.nombre),
      filas: [
        { k: K.publicado, v: cols.map((c) => `UF ${miles(c.precioUF)}`), mejor: mejor(cols.map((c) => c.precioUF), true) },
        { k: K.arriendo, v: cols.map((c) => (c.arriendo != null ? `$${miles(arriendoDicho(c.arriendo))}` : "—")), mejor: -1 },
        { k: REGLA_TARJETA_COPY.rinde, v: cols.map((c) => (c.rindePct != null ? pct(c.rindePct) : "—")), mejor: mejor(cols.map((c) => c.rindePct)) },
        { k: kMes, v: vMes, mejor: mejor(cols.map((c) => c.flujo)) },
        { k: K.veredicto, v: cols.map((c) => VEREDICTO[c.clase]), mejor: -1 },
      ],
      texto: CMP_CHARLA_COPY.entrada,
      nota: K.condiciones(o.pie, o.plazo),
      ids: cols.map((c) => c.avisoId),
    };
  }
  return {
    tipo: "comparacion_mapa",
    columnas: cols.map((c) => c.nombre),
    filas: [
      { k: K.publicado, v: cols.map((c) => `UF ${miles(c.precioUF)}`), mejor: mejor(cols.map((c) => c.precioUF), true) },
      { k: o.str ? K.ingreso : K.arriendo, v: cols.map((c) => (c.arriendo != null ? `$${miles(arriendoDicho(c.arriendo))}` : "—")), mejor: -1 },
      { k: K.rinde, v: cols.map((c) => (c.rindePct != null ? pct(c.rindePct) : "—")), mejor: mejor(cols.map((c) => c.rindePct)) },
      { k: "Al mes", v: cols.map((c) => alMes(c.flujo)), mejor: mejor(cols.map((c) => c.flujo)) },
      { k: K.veredicto, v: cols.map((c) => `${VEREDICTO[c.clase]}${c.score != null && c.clase !== "no" ? ` · ${c.score}` : ""}`), mejor: -1 },
    ],
    texto: CMP_CHARLA_COPY.entrada,
    nota: o.str ? `${K.condiciones(o.pie, o.plazo)} ${CMP_CHARLA_COPY.zonaStr}` : K.condiciones(o.pie, o.plazo),
    ids: cols.map((c) => c.avisoId),
  };
}

/** ¿Es la misma comparación que la última del hilo? (los mismos deptos, en cualquier orden). */
export function mismaComparacion(e: EstadoConversacion, ids: readonly string[]): boolean {
  const a = e.cmpMapa?.ids;
  if (!a || a.length !== ids.length) return false;
  const s = new Set(a);
  return ids.every((i) => s.has(i));
}

/** El depto que la frase nombra primero (el que gana, si hay uno): «ese» se refiere a él. null si la frase no nombra a ninguno. */
export function ganadorDe(frase: string, cols: readonly DeptoCmpMapa[]): string | null {
  const f = frase.toLowerCase();
  let mejorI = Infinity, id: string | null = null;
  for (const c of cols) {
    const i = f.indexOf(`el de ${nombreEnProsa(c.nombre).toLowerCase()}`);
    if (i >= 0 && i < mejorI) { mejorI = i; id = c.avisoId; }
  }
  return id;
}

// ── B · LAS PREGUNTAS SOBRE LA COMPARACIÓN ───────────────────────────────────
// CON SENTIDO (el recorrido de la página, tanda contra el banco, 10-dic-2026): cada pregunta existía solo en el sentido «más» (el más barato,
// el que rinde más, por qué se arrienda más caro), así que «¿cuál rinde menos?», «¿cuál es el más caro?» o «¿por qué el de 3.201 rinde
// menos?» se contestaban con la del sentido contrario o se leían al revés («no rinde más»). Ahora cada una trae su sentido: «menos» elige
// al de menor cifra y el porqué explica al de menor cifra. Lo fija el banco de preguntas (scripts/eval/banco) y FRANCO-BASE §31.
export type PreguntaCmp =
  | "barato" | "caro" | "rinde" | "rinde_menos" | "flujo" | "flujo_menos" | "conviene" | "ese" | "otro" | "ficha"
  | "por_arriendo" | "por_arriendo_menos" | "por_rinde" | "por_rinde_menos" | "por_mes" | "por_mes_menos" | "por_precio" | "por_precio_menos" | "por_veredicto"
  // Solo con la regla de Comprar (tanda 4): la tabla «Si el depto sube de valor» y «¿por qué (no) conviene?». Sin la regla, preguntaCmp
  // nunca las devuelve: la conversación queda como en master.
  | "ganancias" | "conviene_por";
const POR_QUE = /\b(por ?que|porq|xq|pq)\b/;
const MENOS = /\b(menos|menor|mas baj[oa]|peor)\b/;
/** La pregunta sobre la comparación a la vista, o null si la frase no habla de ella. */
export function preguntaCmp(texto: string, regla = false): PreguntaCmp | null {
  const n = normal(texto).replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ").trim();
  // Lo que queda al mes: «pongo menos» es dejar más; «pongo más», dejar menos.
  const mesMas = /\b(deja\w* mas|sobra\w* mas|queda\w* mas|mejor flujo|pongo menos|pone menos|ponga menos|pago menos|pondria menos)\b/.test(n);
  const mesMenos = /\b(deja\w* menos|sobra\w* menos|queda\w* menos|peor flujo|pongo mas|pone mas|ponga mas|pago mas|pondria mas)\b/.test(n);
  const caro = /\b(mas car[oa]s?|cuesta mas|vale mas|precio mas alto|mas plata)\b/.test(n);
  const barato = /\b(mas barat[oa]s?|menos car[oa]|mas economic[oa]|cuesta menos|vale menos|precio mas bajo|el barato)\b/.test(n);
  const arriendo = /\b(arrienda\w*|arriendo|arriendan|renta corta|ingreso|gana mas|gana menos)\b/.test(n);
  const rinde = /\b(rinde\w*|rentab\w*|cap rate|renta mas|renta menos)\b/.test(n);
  // CON LA REGLA (tanda 4): «muéstrame las ganancias», «¿cuánto gana si sube de valor?» piden la tabla; «¿por qué conviene?» y «¿por qué
  // no llega?», el porqué del nivel (sin la regla, «por qué conviene» sigue leyéndose como «cuál conviene», como en master).
  if (regla) {
    if (!POR_QUE.test(n) && /\b(ganancias?|gananci\w*|tir|sube de valor|si sube|plusvalia)\b/.test(n)) return "ganancias";
    if (POR_QUE.test(n) && !arriendo && !rinde && /\b(conviene\w*|convendria|no llega|llega)\b/.test(n)) return "conviene_por";
  }
  // Los porqués, antes que las otras (la misma frase las nombra).
  if (POR_QUE.test(n)) {
    // «¿Por qué dice COMPRAR?» (tanda 2 del banco, CP-42): la nota y el veredicto están en el mapa.
    if (!arriendo && !rinde && /\b(comprar|ajusta\w*|buscar otra|veredicto|nota|puntaje)\b/.test(n)) return "por_veredicto";
    if (arriendo && !rinde) return barato || (MENOS.test(n) && !caro) ? "por_arriendo_menos" : "por_arriendo";
    if (rinde) return MENOS.test(n) ? "por_rinde_menos" : "por_rinde";
    if (mesMenos) return "por_mes_menos";
    if (mesMas || /\b(deja|dejan|sobra|sobran|queda|quedan|al mes|flujo)\b/.test(n)) return "por_mes";
    if (caro) return "por_precio";
    if (barato) return "por_precio_menos";
  }
  if (rinde && /\b(menos|peor|menor)\b/.test(n)) return "rinde_menos";
  if (barato) return "barato";
  if (caro) return "caro";
  if (/\b(rinde\w* mas|mas rentable|mas rentabilidad|renta mas|el que mas rinde|mejor rentabilidad)\b/.test(n)) return "rinde";
  if (mesMenos) return "flujo_menos";
  if (mesMas) return "flujo";
  if (/\bel otro\b/.test(n)) return "otro";
  const palabras = n.split(" ").length;
  if (palabras <= 5 && /\b(ese|ese depto|ese mismo|este)\b/.test(n) && !/\bcual\b/.test(n)) return "ese";
  if (/\b(cual|cuales|que) (me )?(conviene|convienen|combiene|recomiendas|elijo|compro|me quedo|es mejor|gana)\b|\bcual es (el )?(mejor|mas atractiv\w*|mas convenient\w*)\b|\bcual de (los|estos|esos)\b|\bte tinca\b|\bmas atractiv\w*\b|\bmejor (opcion|negocio|inversion|para invertir)\b/.test(n)) return "conviene";
  if (palabras <= 3 && /^(y )?cual\b/.test(n)) return "conviene";
  return null;
}
/** El nombre del depto sin «Metro»/«Estación», sin tildes: «irarrazaval», «nuble», «santa isabel». */
const nucleo = (nombre: string) => normal(nombre.replace(/ · F-\d{5,6}$/, "")).replace(/^(metro|estacion|cerca de(l metro)?)\s+/, "").trim();
/** El depto que la frase nombra por su nombre («el de irarrázaval», «el de ñuble»): el índice entre `nombres`, o -1. */
/** ¿La frase pide el LUGAR y no el depto? («muéstrame en metro Parque Bustamante», «llévame a Providencia», «cerca de Los Leones»). El
 *  identificador, revisión del paso 3 (11-dic-2026): con una comparación abierta, el nombre de una columna que es también un lugar
 *  contestaba la ficha de ese depto en vez de mover el mapa. «el de Parque Bustamante» y «el que está en …» siguen nombrando al depto. */
function comoLugar(t: string, k: string): boolean {
  const n = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(` (el|la|los|las|del) de ${n} `).test(t) || new RegExp(` (que esta|que queda|ubicado|ubicada) (en|cerca de) ${n} `).test(t)) return false;
  return new RegExp(` (en|cerca de|cerca del|por|hacia|a|al|metro|estacion)( el| la)?( metro| estacion)? ${n} `).test(t);
}
export function nombradoPorNombre(texto: string, nombres: readonly string[]): number {
  const t = ` ${normal(texto).replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ")} `;
  const hits = nombres.map((nm, i) => ({ i, k: nucleo(nm) })).filter((x) => x.k.length >= 3 && t.includes(` ${x.k} `) && !comoLugar(t, x.k));
  return hits.length === 1 ? hits[0].i : -1;
}

/** Lo que dice la tarjeta de un depto, en una línea. */
function describir(d: DeptoCmpMapa, str: boolean): string {
  const partes = [`UF ${miles(d.precioUF)}`];
  if (d.arriendo != null) partes.push(`${str ? "ingreso estimado" : "arriendo estimado"} $${miles(arriendoDicho(d.arriendo))}`);
  if (d.rindePct != null) partes.push(`rinde ${pct(d.rindePct)}`);
  if (d.flujo != null) partes.push(d.flujo >= 0 ? `te sobran $${miles(d.flujo)} al mes` : `pones $${miles(d.flujo)} al mes`);
  const ver = precioDice(d);
  return `${El(d)}: ${partes.join(", ")}. ${ver[0].toUpperCase()}${ver.slice(1)}.`;
}
/** Lo que dice Franco del precio, sin «dice Comprar» (tanda 2 del banco, punto 3). */
const precioDice = (d: DeptoCmpMapa): string => d.clase === "comprar" ? "conviene al precio publicado" : d.clase === "ajustar" ? (d.convieneDesdeUF != null ? `conviene desde UF ${miles(d.convieneDesdeUF)}` : "conviene con un precio menor") : "no conviene a ese precio";
const RANGO_V: Record<DeptoCmpMapa["clase"], number> = { comprar: 0, ajustar: 1, no: 2 };
/** El único mejor en una cosa (mayor), o null si hay empate o a alguno le falta la cifra. */
function unicoMejor(cols: readonly DeptoCmpMapa[], v: (d: DeptoCmpMapa) => number | null): DeptoCmpMapa | null {
  if (cols.some((d) => v(d) == null)) return null;
  const m = Math.max(...cols.map((d) => v(d)!));
  const g = cols.filter((d) => v(d) === m);
  return g.length === 1 ? g[0] : null;
}
const conComas = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
/** «¿CUÁL ME CONVIENE?» (tanda 2 del banco, punto 3, decisión de Fabrizio del 10-dic-2026). Tres cosas: lo que dice Franco del precio, lo que
 *  rinde y lo que pones al mes (en renta corta, las dos primeras). Si uno gana en las tres, Franco lo nombra con esas razones, en una
 *  respuesta corta; si están divididos, dice en qué gana cada uno y no fuerza un ganador. Nunca «dice Comprar».
 *  UN EMPATE NO CUENTA EN CONTRA (tanda 3, punto A1, 10-dic-2026): una cosa en la que están todos iguales no se mira. Si uno es el mejor
 *  (o empata arriba) en todo lo que es distinto y el único mejor en algo, Franco lo nombra. Con el veredicto empatado: «Los dos convienen al
 *  precio publicado; te conviene el de… porque…». Las razones son solo las cosas en que es el único mejor. */
function respuestaConviene(cols: readonly DeptoCmpMapa[], ultimo: string | null): { texto: string; ultimo: string | null } {
  // CON LA REGLA (tanda 4, diseño §F): el nivel y, a igual nivel, con el que pones menos al mes; nunca la nota ni lo que rinde. La misma
  // Franco elige (corrección A1, 14-dic-2026): eligeRegla, abajo.
  if (cols.some((d) => d.regla)) return eligeRegla(cols, ultimo);
  const conMes = cols.every((d) => d.flujo != null);
  const gV = unicoMejor(cols, (d) => -RANGO_V[d.clase]);
  const gR = unicoMejor(cols, (d) => d.rindePct);
  const gM = conMes ? unicoMejor(cols, (d) => d.flujo) : null;
  const otros = (g: DeptoCmpMapa) => cols.filter((d) => d !== g);
  const rindeContra = (g: DeptoCmpMapa) => `${pct(g.rindePct!)} contra ${y(otros(g).map((o) => pct(o.rindePct!)))}`;
  const mesContra = (g: DeptoCmpMapa) => g.flujo! < 0
    ? `$${miles(g.flujo!)} contra ${y(otros(g).map((o) => `$${miles(o.flujo!)}`))}`
    : `$${miles(g.flujo!)}${otros(g).length ? `; ${y(otros(g).map((o) => (o.flujo! >= 0 ? `${el(o)} te deja $${miles(o.flujo!)}` : `en ${el(o)} pones $${miles(o.flujo!)}`)))}` : ""}`;
  const dims: Array<{ k: "v" | "r" | "m"; val: (d: DeptoCmpMapa) => number | null; unico: DeptoCmpMapa | null }> = [
    { k: "v", val: (d) => -RANGO_V[d.clase], unico: gV }, { k: "r", val: (d) => d.rindePct, unico: gR }, ...(conMes ? [{ k: "m" as const, val: (d: DeptoCmpMapa) => d.flujo, unico: gM }] : []),
  ];
  // Las que cuentan: con la cifra en todos y no todos iguales.
  const distintas = dims.filter((dm) => cols.every((d) => dm.val(d) != null) && new Set(cols.map((d) => dm.val(d))).size > 1);
  const gana = (d: DeptoCmpMapa) => distintas.length > 0 && distintas.every((dm) => dm.val(d)! >= Math.max(...cols.map((o) => dm.val(o)!))) && distintas.some((dm) => dm.unico === d);
  const g = cols.find(gana) ?? null;
  if (g) {
    const unicoEn = (k: "v" | "r" | "m") => distintas.some((dm) => dm.k === k && dm.unico === g);
    const razones = [
      ...(unicoEn("r") ? [`rinde ${rindeContra(g)}`] : []),
      ...(unicoEn("m") ? [g.flujo! < 0 ? `pones ${mesContra(g)} al mes` : `te deja ${mesContra(g)} al mes`] : []),
    ];
    const vEmpate = !distintas.some((dm) => dm.k === "v");
    if (vEmpate) {
      const losN = cols.length === 2 ? "Los dos" : `Los ${cols.length === 3 ? "tres" : cols.length}`;
      const cab = g.clase === "comprar" ? `${losN} convienen al precio publicado; te conviene ${el(g)}` : `Ninguno conviene al precio publicado; el que está mejor es ${el(g)}${g.clase === "ajustar" ? ` (${precioDice(g)})` : ""}`;
      return { texto: `${cab} porque ${conComas(razones)}.`, ultimo: g.avisoId };
    }
    return { texto: `Te conviene ${el(g)}: ${conComas([precioDice(g), ...razones])}.`, ultimo: g.avisoId };
  }
  // Divididos: en qué gana cada uno. El primer triunfo va pegado al depto; «pones menos» se dice con el depto delante («en el de X pones…»).
  const frases: string[] = [];
  for (const d of cols) {
    const w: Array<{ t: string; mes?: boolean }> = [];
    if (gV === d) w.push({ t: precioDice(d) });
    if (gR === d) w.push({ t: `rinde más (${rindeContra(d)})` });
    if (gM === d) w.push(d.flujo! < 0 ? { t: `pones menos al mes (${mesContra(d)})`, mes: true } : { t: `es el que más te deja al mes (${mesContra(d)})` });
    if (!w.length) continue;
    const [p0, ...resto] = w;
    const cab = p0.mes ? `en ${el(d)} ${p0.t}` : `${el(d)} ${p0.t}`;
    frases.push(conComas([cab, ...resto.map((x) => (x.mes ? `en él ${x.t}` : x.t))]));
  }
  const parejos = !gV && cols.every((d) => d.clase === cols[0].clase) ? ` ${cols.length === 2 ? "Los dos" : "Los tres"} ${precioDice(cols[0]).replace(/^conviene/, "convienen").replace(/^no conviene/, "no convienen")}.` : "";
  if (!frases.length) return { texto: `Están parejos en lo que se ve en el mapa.${parejos} ${CMP_CHARLA_COPY.detalle}`, ultimo };
  return { texto: `Ninguno gana en todo: ${frases.join("; ")}.${parejos}`, ultimo };
}
/** «¿Por qué dice COMPRAR?» (tanda 2 del banco, CP-42): con lo que está en el mapa, la nota de 1 a 100 y el veredicto. Comprar parte en 70
 *  (gate-veredicto-hallazgo.ts) o cuando el arriendo lo paga solo (tema_conviene). */
function porQueVeredicto(cols: readonly DeptoCmpMapa[], ref: DeptoCmpMapa | null, cond: { pie: number; plazo: number }): string {
  if (cols.some((d) => d.regla)) return (ref ? [ref] : cols).map(porQueRegla).join(" ");
  const con = `con pie ${cond.pie} % a ${cond.plazo} años`;
  const compran = cols.filter((d) => d.clase === "comprar");
  const objetivo = ref ?? (compran.length ? compran : null);
  const uno = (d: DeptoCmpMapa): string => {
    if (d.clase !== "comprar") return `${El(d)} no llega a Comprar${d.score != null ? `: su nota es ${d.score} de 100 ${con}` : ` ${con}`}, así que ${precioDice(d)}.`;
    if (d.score != null && d.score >= 70) return `${El(d)} conviene al precio publicado porque su nota es ${d.score} de 100 ${con}, y desde 70 es Comprar.`;
    if (d.flujo != null && d.flujo >= 0) return `${El(d)} conviene al precio publicado porque el arriendo lo paga solo: te deja $${miles(d.flujo)} al mes ${con}.`;
    return `${El(d)} conviene al precio publicado ${con}. ${CMP_CHARLA_COPY.detalle}`;
  };
  if (!objetivo) return `Ninguno de estos llega a Comprar ${con}: ${cols.map((d) => `${el(d)} ${precioDice(d)}`).join("; ")}.`;
  const lista = Array.isArray(objetivo) ? objetivo : [objetivo];
  const resto = cols.filter((d) => !lista.includes(d) && d.score != null).map((d) => `${El(d)} saca ${d.score}: ${precioDice(d)}.`);
  return [...lista.map(uno), ...resto].join(" ");
}

// ── LA REGLA DE COMPRAR EN LA CONVERSACIÓN (tanda 4, 14-dic-2026; diseño §F, textos aprobados por Fabrizio) ─────────────────────────────
/** Lo que se espera que suba el depto en su comuna: el 1 % base más el freno de las ventas reales del SII (`g_pesimista`). Sin ventas de
 *  la comuna (sin fila en `sii_freno_comuna`), Franco dice que supone el 1 %. */
export const REGLA_CHARLA_COPY = {
  // Franco habla en primera persona (retoque A1, 14-dic-2026): «supongo», no «Franco supone».
  sinDatoComuna: "supongo 1 % al año, porque no tengo ventas reales de esta comuna",
  esperable: (g: string) => `en esta comuna lo esperable es ${g}`,
  sobre15: "Ni con 15 % menos llega.",
  ni25: "no convendría ni subiendo 25 % al año",
  tituloTabla: "Si el depto sube de valor",
  columnas: ["Del depto", "De tu plata"] as [string, string],
  filas: ["sube 1 %", "sube 3 %", "sube 5 %"] as const,
} as const;
/** Dos g que a un decimal se leen iguales («0,4 % … 0,4 %») van con dos. */
const dosG = (a: number, b: number): [string, string] => {
  const p2 = (x: number) => `${x.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
  return pct(a) === pct(b) && a !== b ? [p2(a), p2(b)] : [pct(a), pct(b)];
};
/** El porqué del nivel de un depto con la regla: Comprar por su ganancia con 1 %; Ajustar y No conviene, lo que tendría que subir contra lo
 *  esperable de la comuna. Sin la nota y sin el crédito (la regla no lo mira).
 *  EL MARGEN (15-dic-2026, textos aprobados por Fabrizio): el Ajustar que sin el margen sería Comprar «conviene por poco», con su precio con
 *  holgura; si además le sobra plata al mes, lo dice primero (es justo el depto por el que la persona pregunta). El Ajustar sin precio
 *  objetivo que sin el margen convenía dice que con holgura tendría que bajar más de 15 %. Nunca de dónde sale el 10 %. */
export function porQueRegla(d: DeptoCmpMapa): string {
  const r = d.regla;
  if (!r) return `${El(d)} ${precioDice(d)}.`;
  if (d.clase === "ajustar" && r.nivelSinMargen === "Comprar" && d.convieneDesdeUF != null) {
    const holgura = MARGEN_COPY.conHolgura(miles(d.convieneDesdeUF));
    if (d.flujo != null && d.flujo > 0) return `Con ${el(d)} te sobran $${milesMes(d.flujo)} al mes, pero ${MARGEN_COPY.porPoco} ${holgura}`;
    return `${El(d)} ${MARGEN_COPY.porPoco} ${holgura}`;
  }
  if (d.clase === "comprar") return r.tirG1 != null ? `${El(d)} conviene al precio publicado porque deja ganancia aunque el depto suba poco de valor: ${pct(r.tirG1)} al año si sube solo 1 %.` : `${El(d)} conviene al precio publicado. ${CMP_CHARLA_COPY.detalle}`;
  let sube: string;
  if (r.gEmpate == null) sube = REGLA_CHARLA_COPY.ni25;
  else if (r.frenoConDato && r.gEsperable != null) { const [ge, gp] = dosG(r.gEmpate, r.gEsperable); sube = `para convenir, el depto tendría que subir ${ge} al año, y ${REGLA_CHARLA_COPY.esperable(gp)}`; }
  else sube = `para convenir, el depto tendría que subir ${pct(r.gEmpate)} al año; ${REGLA_CHARLA_COPY.sinDatoComuna}`;
  if (d.clase === "ajustar") return `${El(d)} no llega a Comprar: ${sube}.${d.convieneDesdeUF != null ? ` Conviene desde UF ${miles(d.convieneDesdeUF)}.` : ""}`;
  if (r.sobre15) return `${El(d)} no llega a Comprar: ${sube}. ${r.nivelSinMargen === "Comprar" || r.nivelSinMargen === "Ajustar" ? MARGEN_COPY.sobre15 : REGLA_CHARLA_COPY.sobre15}`;
  return `${El(d)} no conviene a ese precio: ${sube}.`;
}
/** «¿CUÁL ME CONVIENE?» CON LA REGLA (corrección A1 de la tanda 4, 14-dic-2026): Franco ELIGE, como con la regla apagada; primero cuál y
 *  después por qué. Gana el que conviene al precio publicado; entre varios que convienen, «con el que pones menos al mes». Si ninguno
 *  conviene al precio publicado, lo dice y no elige a la fuerza (los que convienen con un precio menor dicen desde cuánto). Con lo del mes
 *  igual entre los que convienen, tampoco elige. Nunca la nota. */
export function eligeRegla(cols: readonly DeptoCmpMapa[], ultimo: string | null): { texto: string; ultimo: string | null } {
  const mes = (d: DeptoCmpMapa) => {
    const m = cifraMesRegla(d.flujo);
    return !m ? null : m.pones ? `pones ${m.texto} al mes` : m.texto === "$0" ? "no pones plata al mes" : `te sobran $${milesMes(d.flujo!)} al mes`;
  };
  const otro = (d: DeptoCmpMapa) => d.clase === "ajustar" && d.convieneDesdeUF != null ? `${El(d)}, solo desde UF ${miles(d.convieneDesdeUF)}.`
    : d.regla?.sobre15 ? `${El(d)} no conviene ni con 15 % menos.` : `${El(d)} no conviene a ese precio.`;
  const conv = cols.filter((d) => d.clase === "comprar");
  if (!conv.length) {
    const todos = cols.length === 2 ? "Ninguno de los dos" : `Ninguno de los ${cols.length}`;
    const conPrecio = cols.filter((d) => d.clase === "ajustar" && d.convieneDesdeUF != null);
    if (!conPrecio.length) return { texto: `${todos} conviene a su precio, ni con 15 % menos.`, ultimo };
    // UNA SOLA FRASE (retoque A2, 14-dic-2026): «ninguno» y lo de cada uno van en un globo, no partidos en dos.
    const cada = (d: DeptoCmpMapa) => otro(d).replace(/^El/, "el").replace(/\.$/, "");
    const lista = cols.map(cada);
    return { texto: `${todos} conviene al precio publicado: ${lista.length > 2 ? `${lista.slice(0, -1).join(", ")} y ${lista[lista.length - 1]}` : lista.join(", y ")}.`, ultimo };
  }
  const resto = cols.filter((d) => d.clase !== "comprar");
  const fin = resto.length ? ` ${resto.map(otro).join(" ")}` : "";
  if (conv.length === 1) return { texto: `Te conviene ${el(conv[0])}: conviene al precio publicado.${fin}`, ultimo: conv[0].avisoId };
  // Varios que convienen: el que pide menos plata al mes (el flujo más alto). Sin la cifra de alguno, o empatados arriba, no elige.
  const f = (d: DeptoCmpMapa) => d.flujo ?? Number.NEGATIVE_INFINITY;
  const g = conv.reduce((a, b) => (f(b) > f(a) ? b : a));
  const ambos = conv.length === 2 ? "Los dos" : `Los ${conv.length}`;
  if (conv.some((d) => d.flujo == null) || conv.filter((d) => f(d) === f(g)).length > 1) {
    return { texto: `${ambos} convienen al precio publicado y al mes quedan iguales: ${conv.map((d) => `${mes(d) ?? "sin la cifra"} en ${el(d)}`).join(", ")}.${fin}`, ultimo };
  }
  const contra = conv.filter((d) => d !== g).map((d) => `${d.flujo! < 0 ? `$${milesMes(d.flujo!)}` : mes(d)} en ${el(d)}`).join(" y ");
  const porque = g.flujo! < 0 ? `con el que pones menos al mes: $${milesMes(g.flujo!)}, contra ${contra}` : `con el que te queda más al mes: ${mes(g)}, contra ${contra}`;
  return { texto: `${ambos} convienen al precio publicado. Te conviene ${el(g)}, ${porque}.${fin}`, ultimo: g.avisoId };
}
/** LA TABLA «SI EL DEPTO SUBE DE VALOR» (lámina 20a; corrección A2 y A4 de la tanda 4, 14-dic-2026): la ganancia al año del depto sin
 *  crédito y la de tu plata, con LA MISMA CONDICIÓN que la tarjeta de comparación que tiene arriba (el pie y el plazo de la vista: una sola
 *  condición por conversación), y lo que pones al mes es la cifra de esa tarjeta. La línea que dice qué se está mirando va ANTES de la
 *  tabla. null sin las cifras. */
export function tablaGanancias(d: DeptoCmpMapa, cond: { pie: number; plazo: number }): { linea: string; tabla: Extract<MensajeFranco, { tipo: "comparacion" }> } | null {
  const g = d.regla?.ganancias;
  if (!g) return null;
  const v = (x: number | null) => (x == null ? "—" : pct(x));
  const ks = ["g1", "g3", "g5"] as const;
  const m = cifraMesRegla(d.flujo);
  const mes = !m ? "" : m.pones ? `: pones ${m.texto} al mes` : m.texto === "$0" ? ": no pones plata al mes" : `: te sobran $${milesMes(d.flujo!)} al mes`;
  return {
    linea: `Lo que ganaría al año ${el(d)}, con pie ${cond.pie} % a ${cond.plazo} años${mes}.`,
    tabla: {
      tipo: "comparacion",
      titulo: REGLA_CHARLA_COPY.tituloTabla,
      columnas: [...REGLA_CHARLA_COPY.columnas],
      filas: REGLA_CHARLA_COPY.filas.map((k, i) => ({ k, a: v(g.depto[ks[i]]), b: v(g.plata[ks[i]]) })),
      texto: "",
    },
  };
}

/** El que gana en una cifra (mayor, o menor con `menor`), entre los que la tienen; y los demás. */
function enCifra(cols: readonly DeptoCmpMapa[], v: (d: DeptoCmpMapa) => number | null, menor = false): { g: DeptoCmpMapa | null; resto: DeptoCmpMapa[]; sin: DeptoCmpMapa[]; empate: boolean } {
  const con = cols.filter((d) => v(d) != null), sin = cols.filter((d) => v(d) == null);
  if (!con.length) return { g: null, resto: [], sin, empate: false };
  const g = con.reduce((x, y) => ((menor ? v(y)! < v(x)! : v(y)! > v(x)!) ? y : x));
  const empate = con.filter((d) => v(d) === v(g)).length > 1;
  return { g, resto: con.filter((d) => d !== g), sin, empate };
}
const y = (xs: string[]) => xs.join(" y ");

/** La respuesta por código y el depto que queda nombrado («ese»). `refId`: el depto que la frase nombró por su nombre. */
export function responderCmp(q: PreguntaCmp, cols: readonly DeptoCmpMapa[], ultimo: string | null, str: boolean, precio: number | null = null, refId: string | null = null, cond: { pie: number; plazo: number } = { pie: 20, plazo: 30 }): { texto: string; ultimo: string | null } {
  const porId = (id: string | null) => cols.find((c) => c.avisoId === id) ?? null;
  // Punto 8: el depto nombrado por su precio, y cómo se nombra en la respuesta («el de UF 1.589», como lo dijo la persona).
  const ref = precio != null ? deptoPorPrecio(precio, cols) : porId(refId);
  if (precio != null && !ref) return { texto: `En esta comparación no hay uno de UF ${miles(precio)}: están ${cols.map((d) => `${el(d)} (UF ${miles(d.precioUF)})`).join(", ").replace(/, ([^,]*)$/, " y $1")}.`, ultimo };
  if (q === "por_veredicto") return { texto: porQueVeredicto(cols, ref, cond), ultimo: ref?.avisoId ?? ultimo };
  // Con la regla: el porqué del nivel. Sin ella no llega (preguntaCmp no la devuelve), y si llegara, la de «cuál conviene».
  if (q === "conviene_por") return cols.some((d) => d.regla) ? { texto: porQueVeredicto(cols, ref, cond), ultimo: ref?.avisoId ?? ultimo } : respuestaConviene(cols, ultimo);
  // La tabla va como tarjeta (respuestaComparar); acá, solo si no hay con qué armarla.
  if (q === "ganancias") { const d = ref ?? porId(ultimo) ?? cols[0]; return { texto: `No tengo calculado cuánto ganaría ${el(d)} si sube de valor. ${CMP_CHARLA_COPY.detalle}`, ultimo: d.avisoId }; }
  if (q.startsWith("por_")) return { ...porQueCmp(q as PorQue, cols, ref, str, precio != null), ultimo: ref?.avisoId ?? ultimo };
  // Una pregunta de «cuál» con un depto nombrado («cuánto se arrienda el de Ñuble») habla de ese depto.
  if (ref && q !== "conviene") return { texto: describir(ref, str), ultimo: ref.avisoId };
  const faltan = (sin: DeptoCmpMapa[], que: string) => (sin.length ? ` Del de ${sin.map((d) => nombreEnProsa(d.nombre)).join(" y del de ")} no tengo ${que}.` : "");
  const que = `el ${str ? "ingreso" : "arriendo"} estimado`;
  switch (q) {
    case "barato": case "caro": {
      const menor = q === "barato";
      const { g, resto, empate } = enCifra(cols, (d) => d.precioUF, menor);
      if (!g) return respuestaConviene(cols, ultimo);
      if (empate) return { texto: `Cuestan lo mismo: UF ${miles(g.precioUF)}. ${respuestaConviene(cols, null).texto}`, ultimo };
      return { texto: `El más ${menor ? "barato" : "caro"} es ${el(g)}: UF ${miles(g.precioUF)}, contra ${y(resto.map((d) => `UF ${miles(d.precioUF)} ${el(d).replace(/^el /, "del ")}`))}.`, ultimo: g.avisoId };
    }
    case "rinde": case "rinde_menos": {
      const menor = q === "rinde_menos";
      const { g, resto, sin, empate } = enCifra(cols, (d) => d.rindePct, menor);
      if (!g) return { texto: `No tengo ${que} de estos deptos, así que no sé cuál rinde ${menor ? "menos" : "más"}. ${respuestaConviene(cols, null).texto}`, ultimo };
      if (empate || !resto.length) return { texto: `${empate ? "Rinden lo mismo" : `${El(g)} rinde`}: ${pct(g.rindePct!)} al año.${faltan(sin, que)}`, ultimo: empate ? ultimo : g.avisoId };
      return { texto: `El que rinde ${menor ? "menos" : "más"} es ${el(g)}: ${pct(g.rindePct!)} al año, contra ${y(resto.map((d) => pct(d.rindePct!)))}.${faltan(sin, que)}`, ultimo: g.avisoId };
    }
    case "flujo": case "flujo_menos": {
      const menor = q === "flujo_menos";
      const { g, resto, sin, empate } = enCifra(cols, (d) => d.flujo, menor);
      if (!g) return { texto: `No tengo lo que queda al mes con estas condiciones. ${respuestaConviene(cols, null).texto}`, ultimo };
      const mes = (f: number) => (f >= 0 ? `te sobran $${miles(f)}` : `pones $${miles(f)}`);
      if (empate || !resto.length) return { texto: `${El(g)}: ${mes(g.flujo!)} al mes.${faltan(sin, "lo que queda al mes")}`, ultimo: g.avisoId };
      // «Deja» solo cuando el flujo es positivo (tanda 2 del banco, punto 4, decisión de Fabrizio): si en todos se pone plata, «En el que
      // pones menos al mes es…»; «pones $95.000, contra $180.000 en el otro» repite el verbo solo si el signo cambia.
      const pos = g.flujo! >= 0;
      const cab = !menor
        ? (pos ? `El que más te deja al mes es ${el(g)}: te deja $${miles(g.flujo!)}` : `En el que pones menos al mes es ${el(g)}: $${miles(g.flujo!)}`)
        : (pos ? `El que menos te deja al mes es ${el(g)}: te deja $${miles(g.flujo!)}` : `En el que pones más al mes es ${el(g)}: $${miles(g.flujo!)}`);
      const mixto = resto.some((d) => (d.flujo! >= 0) !== pos);
      const otro = (d: DeptoCmpMapa) => (!mixto ? `$${miles(d.flujo!)} ${el(d).replace(/^el /, "en el ")}` : d.flujo! >= 0 ? `${el(d)} te deja $${miles(d.flujo!)}` : `en ${el(d)} pones $${miles(d.flujo!)}`);
      return { texto: `${cab}${mixto ? "; " : ", contra "}${y(resto.map(otro))}.${faltan(sin, "lo que queda al mes")}`, ultimo: g.avisoId };
    }
    case "conviene": return respuestaConviene(cols, ultimo);
    case "ese": {
      const d = porId(ultimo) ?? porId(ganadorDe(quienGana(cols), cols)) ?? cols[0];
      return { texto: describir(d, str), ultimo: d.avisoId };
    }
    case "ficha": {
      const d = ref ?? porId(ultimo) ?? cols[0];
      return { texto: describir(d, str), ultimo: d.avisoId };
    }
    case "otro": {
      const base = porId(ultimo) ?? porId(ganadorDe(quienGana(cols), cols)) ?? cols[0];
      const otros = cols.filter((c) => c !== base);
      if (otros.length === 1) return { texto: describir(otros[0], str), ultimo: otros[0].avisoId };
      return { texto: `${otros.map((d) => describir(d, str)).join(" ")}`, ultimo: base.avisoId };
    }
  }
  return respuestaConviene(cols, ultimo);
}

// ── PUNTO 9 · LOS PORQUÉS, CON LO QUE SE VE EN EL MAPA Y SU VALOR POR METRO ─────────────────────────────────────────────────────────
// Decisión de Fabrizio (09-dic-2026): el porqué suma el valor por metro, en una frase, y solo con lo que muestra el mapa. «El de UF 3.691
// tiene 58 m² contra 30 m². Por metro se arrienda más barato: $13.900 contra $20.100 por m².» y «El de UF 3.201 cuesta más por metro: UF 107
// contra UF 64 por m². Su arriendo por metro también es más alto, pero no alcanza a compensar.» El arriendo por metro va redondeado a $100.
export type PorQue = Extract<PreguntaCmp, `por_${string}`>;
const tipologia = (d: DeptoCmpMapa) => (d.dormitorios == null ? null : d.dormitorios <= 0 ? "estudio" : `${d.dormitorios} dormitorio${d.dormitorios === 1 ? "" : "s"}`);
const arrM2 = (d: DeptoCmpMapa) => (d.arriendo != null && d.m2 ? Math.round(d.arriendo / d.m2 / 100) * 100 : null);
const ufM2 = (d: DeptoCmpMapa) => (d.m2 ? Math.round(d.precioUF / d.m2) : null);
/** Lo que muestra la tarjeta y explica una diferencia: más superficie (3 m² o más contra cada otro) o más dormitorios (o menos, con `chico`). */
function porTamano(d: DeptoCmpMapa, otros: readonly DeptoCmpMapa[], chico = false): string[] {
  const out: string[] = [];
  const s = chico ? -1 : 1;
  if (d.m2 != null && otros.every((o) => o.m2 != null && s * (d.m2! - o.m2) >= 3)) out.push(`tiene ${miles(d.m2)} m² contra ${y(otros.map((o) => `${miles(o.m2!)} m²`))}`);
  if (d.dormitorios != null && otros.every((o) => o.dormitorios != null && s * (d.dormitorios! - o.dormitorios) > 0)) out.push(`es de ${tipologia(d)} contra ${y(Array.from(new Set(otros.map((o) => tipologia(o)!))))}`);
  return out;
}
/** Lo que se ve de los dos en tamaño, para decir que no lo explica («30 m² contra 32 m², los dos de 1 dormitorio»). */
function tamanos(d: DeptoCmpMapa, otros: readonly DeptoCmpMapa[]): string {
  const m2 = d.m2 != null && otros.every((o) => o.m2 != null) ? `${miles(d.m2)} m² contra ${y(otros.map((o) => `${miles(o.m2!)} m²`))}` : null;
  const mismos = d.dormitorios != null && otros.every((o) => o.dormitorios === d.dormitorios);
  const tip = mismos ? `${otros.length === 1 ? "los dos" : "todos"} de ${tipologia(d)}` : null;
  return [m2, tip].filter(Boolean).join(", ") || "el mismo tipo de depto";
}
/** «más» si d supera a todos, «menos» si queda bajo todos, null si queda entre medio o falta alguna. */
function lado3(d: DeptoCmpMapa, otros: readonly DeptoCmpMapa[], v: (x: DeptoCmpMapa) => number | null): "mas" | "menos" | null {
  const a = v(d);
  if (a == null || otros.some((o) => v(o) == null)) return null;
  if (otros.every((o) => a > v(o)!)) return "mas";
  if (otros.every((o) => a < v(o)!)) return "menos";
  return null;
}
/** La frase del arriendo por metro: «Por metro se arrienda más barato: $13.900 contra $20.100 por m².» */
function fraseArrM2(d: DeptoCmpMapa, otros: readonly DeptoCmpMapa[], str: boolean): string | null {
  if (arrM2(d) == null || otros.some((o) => arrM2(o) == null)) return null;
  const l = lado3(d, otros, arrM2);
  const verbo = str ? "gana" : "se arrienda";
  const como = l === "mas" ? ` ${verbo} ${str ? "más" : "más caro"}` : l === "menos" ? ` ${verbo} ${str ? "menos" : "más barato"}` : "";
  return `Por metro${como}: $${miles(arrM2(d)!)} contra ${y(otros.map((o) => `$${miles(arrM2(o)!)}`))} por m².`;
}
/** Los porqués por metro. `nombrar`: cómo se nombra cada depto cuando no es «el de <nombre>» (sus 3 del mapa: «el 2»). Lo usan la
 *  comparación y el porqué sobre sus 3 (decidir › porQueDeTres, tanda contra el banco, 10-dic-2026). */
export function porQueCmp(q: PorQue, cols: readonly DeptoCmpMapa[], ref: DeptoCmpMapa | null, str: boolean, porPrecio: boolean, nombrar?: (d: DeptoCmpMapa, may: boolean) => string): { texto: string } {
  const nom = (d: DeptoCmpMapa, may = false) => (d === ref && porPrecio ? `${may ? "El" : "el"} de UF ${miles(d.precioUF)}` : nombrar ? nombrar(d, may) : may ? El(d) : el(d));
  const que = str ? "ingreso" : "arriendo";
  const menos = q.endsWith("_menos");
  const sentido = menos ? "menos" : "mas";
  const elegir = (v: (c: DeptoCmpMapa) => number | null) => ref ?? enCifra(cols, v, menos).g!;
  if (q === "por_arriendo" || q === "por_arriendo_menos") {
    const sin = cols.filter((c) => c.arriendo == null);
    if (sin.length) return { texto: `No tengo el ${que} estimado de ${sin.map((c) => nom(c)).join(" ni de ")}. ${CMP_CHARLA_COPY.detalle}` };
    const d = elegir((c) => c.arriendo);
    const otros = cols.filter((c) => c !== d);
    const verbo = str ? "gana" : "se arrienda";
    // La premisa que no se cumple se corrige con las cifras, en el sentido que preguntó.
    if (lado3(d, otros, (c) => c.arriendo) !== sentido) {
      if (otros.length < 2) return { texto: `${nom(d, true)} no ${verbo} ${menos ? "menos" : "más"}: $${miles(arriendoDicho(d.arriendo!))} contra ${y(otros.map((o) => `$${miles(arriendoDicho(o.arriendo!))}`))}.` };
      // Entre tres (tanda 2 del banco, punto 2): dónde queda y el arriendo por metro de los tres, redondeado como en la comparación.
      const l = lado3(d, otros, (c) => c.arriendo);
      const donde = l == null ? `queda al medio de los ${cols.length === 3 ? "tres" : cols.length}` : `es el que ${l === "mas" ? "más" : "menos"} ${verbo} de los ${cols.length === 3 ? "tres" : cols.length}`;
      const del = (o: DeptoCmpMapa) => nom(o).replace(/^el /, "del ");
      const m2 = arrM2(d) != null && otros.every((o) => arrM2(o) != null) ? `; por metro, $${miles(arrM2(d)!)} contra ${y(otros.map((o) => `$${miles(arrM2(o)!)}`))} por m²` : "";
      return { texto: `${nom(d, true)} no ${verbo} ${menos ? "menos" : "más"}: ${donde}. ${str ? "Gana" : "Se arrienda en"} $${miles(arriendoDicho(d.arriendo!))}, contra ${y(otros.map((o) => `$${miles(arriendoDicho(o.arriendo!))} ${del(o)}`))}${m2}.` };
    }
    const por = porTamano(d, otros, menos);
    // Con la misma superficie, el valor por metro no agrega nada: el detalle está en su informe.
    const m2 = otros.every((o) => o.m2 === d.m2) ? null : fraseArrM2(d, otros, str);
    const primera = por.length ? `${nom(d, true)} ${por.join(" y ")}.` : `${CMP_CHARLA_COPY.noSeExplica} ${nom(d)} tiene ${tamanos(d, otros)}.`;
    return { texto: m2 ? `${primera} ${m2}` : `${primera} ${CMP_CHARLA_COPY.detalle}` };
  }
  if (q === "por_rinde" || q === "por_rinde_menos") {
    if (cols.some((c) => c.rindePct == null)) return { texto: `No tengo el ${que} estimado de todos, así que no puedo decir por qué uno rinde ${menos ? "menos" : "más"}. ${CMP_CHARLA_COPY.detalle}` };
    const d = elegir((c) => c.rindePct);
    const otros = cols.filter((c) => c !== d);
    if (lado3(d, otros, (c) => c.rindePct) !== sentido) return { texto: `${nom(d, true)} no rinde ${menos ? "menos" : "más"}: ${pct(d.rindePct!)} al año contra ${y(otros.map((o) => pct(o.rindePct!)))}.` };
    const lp = lado3(d, otros, ufM2), la = lado3(d, otros, arrM2);
    if (lp == null || ufM2(d) == null) {
      // Sin superficie: lo que pesa el arriendo sobre el precio, como antes.
      return { texto: `${nom(d, true)} rinde ${pct(d.rindePct!)} porque su ${que} pesa ${menos ? "menos" : "más"} sobre su precio: $${miles(arriendoDicho(d.arriendo!))} al mes por UF ${miles(d.precioUF)}, contra ${y(otros.map((o) => `$${miles(arriendoDicho(o.arriendo!))} por UF ${miles(o.precioUF)}`))}.` };
    }
    const precio = `${nom(d, true)} cuesta ${lp === "mas" ? "más" : "menos"} por metro: UF ${miles(ufM2(d)!)} contra ${y(otros.map((o) => `UF ${miles(ufM2(o)!)}`))} por m².`;
    const arr = arrM2(d) == null || la == null ? "" : la === lp
      ? ` Su ${que} por metro también es más ${la === "mas" ? "alto" : "bajo"}, pero ${menos ? "no alcanza a compensar" : "no tanto como su precio"}.`
      : ` Y su ${que} por metro es más ${la === "mas" ? "alto" : "bajo"}: $${miles(arrM2(d)!)} contra ${y(otros.map((o) => `$${miles(arrM2(o)!)}`))}.`;
    // El precio por metro va en contra de lo que rinde: lo explica el arriendo por metro.
    if (menos === (lp === "menos") && la != null && arrM2(d) != null) return { texto: `${nom(d, true)} se ${str ? "gana" : "arrienda"} ${la === "mas" ? "más" : "menos"} por metro: $${miles(arrM2(d)!)} contra ${y(otros.map((o) => `$${miles(arrM2(o)!)}`))} por m², y eso pesa más que su precio por metro (UF ${miles(ufM2(d)!)} contra ${y(otros.map((o) => `UF ${miles(ufM2(o)!)}`))}).` };
    return { texto: `${precio}${arr}` };
  }
  if (q === "por_precio" || q === "por_precio_menos") {
    const d = elegir((c) => c.precioUF);
    const otros = cols.filter((c) => c !== d);
    if (lado3(d, otros, (c) => c.precioUF) !== sentido) return { texto: `${nom(d, true)} no es más ${menos ? "barato" : "caro"}: UF ${miles(d.precioUF)} contra ${y(otros.map((o) => `UF ${miles(o.precioUF)}`))}.` };
    const por = porTamano(d, otros, menos);
    const lp = lado3(d, otros, ufM2);
    const m2 = ufM2(d) != null && otros.every((o) => ufM2(o) != null) ? ` Por metro${lp === "mas" ? " cuesta más" : lp === "menos" ? " cuesta menos" : ""}: UF ${miles(ufM2(d)!)} contra ${y(otros.map((o) => `UF ${miles(ufM2(o)!)}`))} por m².` : "";
    const primera = por.length ? `${nom(d, true)} ${por.join(" y ")}.` : `${CMP_CHARLA_COPY.noSeExplica} ${nom(d)} tiene ${tamanos(d, otros)}.`;
    return { texto: `${primera}${m2}` };
  }
  if (cols.some((c) => c.flujo == null)) return { texto: `No tengo lo que queda al mes de todos con estas condiciones. ${CMP_CHARLA_COPY.detalle}` };
  const d = elegir((c) => c.flujo);
  const otros = cols.filter((c) => c !== d);
  if (lado3(d, otros, (c) => c.flujo) !== sentido) return { texto: `${nom(d, true)} no deja ${menos ? "menos" : "más"} al mes. ${CMP_CHARLA_COPY.detalle}` };
  const razones: string[] = [];
  if (lado3(d, otros, (c) => c.precioUF) === (menos ? "mas" : "menos")) razones.push(`cuesta ${menos ? "más" : "menos"} (UF ${miles(d.precioUF)} contra ${y(otros.map((o) => `UF ${miles(o.precioUF)}`))}), así que el dividendo es ${menos ? "mayor" : "menor"}`);
  if (lado3(d, otros, (c) => c.arriendo) === sentido) razones.push(`${str ? "gana" : "se arrienda en"} $${miles(arriendoDicho(d.arriendo!))} contra ${y(otros.map((o) => `$${miles(arriendoDicho(o.arriendo!))}`))}`);
  if (razones.length) return { texto: `${nom(d, true)} deja ${menos ? "menos" : "más"} al mes porque ${razones.join(" y ")}. ${CMP_CHARLA_COPY.detalle}` };
  return { texto: `${CMP_CHARLA_COPY.noSeExplica} ${nom(d)} no es más ${menos ? "caro" : "barato"} ni se arrienda ${menos ? "menos" : "más"}. ${CMP_CHARLA_COPY.detalle}` };
}

// ── LA RESPUESTA DE LA RUTA ──────────────────────────────────────────────────
/** Lo que la ruta tiene que hacer con este evento: dejar la tabla (A), contestar sobre la comparación (B), pedir comparar (C) o nada. */
export type PlanCmp = { tipo: "comparo"; ids: string[] } | { tipo: "pregunta"; q: PreguntaCmp; ids: string[]; precio?: number | null; refId?: string } | { tipo: "pedir"; ids: string[]; abiertos?: string[]; deCero?: boolean } | null;
/** «Otra comparación», «empezar de nuevo»: comparar desde cero aunque haya una abierta (tanda 2 del banco, punto 5). */
const DE_CERO = /\b(otra comparacion|nueva comparacion|de nuevo|desde cero|empez\w*|otros deptos|vaciar)\b/;

/** `pantallaIds`: lo que la pantalla tiene abierto (null si no hay comparación a la vista). Sin pantalla, una pregunta se refiere a la
 *  última comparación SOLO si fue lo último que pasó en la conversación (el turno no avanzó desde entonces). */
export function planComparar(ev: Evento, e: EstadoConversacion, pantallaIds: readonly string[] | null, aLaVista: ReadonlyArray<{ id: string; precioUF: number }> = [], regla = false): PlanCmp {
  if (ev.tipo === "comparo") return pantallaIds && pantallaIds.length >= 2 ? { tipo: "comparo", ids: [...pantallaIds] } : null;
  // «Dos deptos» a la pregunta de qué comparar (tanda 7, punto 1): el mapa espera el primero.
  if ((ev.tipo === "toca" && ev.id === OPC_DOS_DEPTOS.id) || (ev.tipo === "dice" && e.opciones.some((o) => o.id === OPC_DOS_DEPTOS.id) && normal(ev.texto).replace(/[.!?¡¿]/g, "").trim() === normal(OPC_DOS_DEPTOS.texto))) return { tipo: "pedir", ids: [] };
  if (ev.tipo !== "dice" || ev.guiado) return null;
  // Punto 8: un depto nombrado por su precio. Puntos 8 y 9: con la comparación todavía en el hilo (no solo recién), un porqué o un precio
  // hablan de ella, salvo que el precio sea el de uno de sus 3 que no está en la comparación (de ese habla `decidir`).
  // Un pie, una renta o un tope en UF no nombran un depto (tanda 4, perfil completo: «cambia mi pie a UF 1.200» con una comparación guardada
  // contestaba sobre la comparación).
  const pn = /\b(pie|renta|sueldo|deudas?|ahorro|ahorros|tope|presupuesto|preaprobad\w*)\b/.test(normal(ev.texto)) ? null : precioNombrado(ev.texto);
  // Un depto nombrado por su nombre («el de Irarrázaval», «el de Ñuble»), con los nombres que guardó la comparación.
  const iNom = pn == null && e.cmpMapa?.nombres ? nombradoPorNombre(ev.texto, e.cmpMapa.nombres) : -1;
  const refId = iNom >= 0 ? e.cmpMapa!.ids[iNom] : undefined;
  // LA COMPARACIÓN DE ANTES (tanda 4, perfil completo): «¿y la comparación que hicimos, cuál convenía?» habla de la guardada, aunque ya no
  // esté en pantalla; sin una pregunta reconocible, la de cuál conviene. Antes empezaba una comparación nueva («Toca el primer depto»).
  const deAntes = !!e.cmpMapa && /\b(la )?comparacion (que hicimos|de antes|anterior|que vimos|pasada|que hiciste)\b|\b(comparamos|comparaste)\b/.test(normal(ev.texto));
  const q = preguntaCmp(ev.texto, regla) ?? (pn || refId ? "ficha" : deAntes ? "conviene" : null);
  const porQue = !!q && q.startsWith("por_");
  const enHilo = !!e.cmpMapa && (deAntes || pn != null || refId != null || (porQue && e.cmpMapa.turno >= e.turno - 2));
  const deOtro = pn != null && !!e.cmpMapa && aLaVista.some((x) => !e.cmpMapa!.ids.includes(x.id) && deptoPorPrecio(pn.uf, [x]));
  const ids = pantallaIds && pantallaIds.length >= 2 ? [...pantallaIds] : e.cmpMapa && (e.cmpMapa.turno === e.turno || (enHilo && !deOtro)) ? [...e.cmpMapa.ids] : null;
  if (q && ids) return { tipo: "pregunta", q, ids, ...(pn ? { precio: pn.uf } : {}), ...(refId && ids.includes(refId) ? { refId } : {}) };
  // COMPARAR CON UN LUGAR ES COMPARAR ZONAS (tanda 7, punto 1: «Muéstrame la Florida» → «Compárala con Macul» dejaba el mapa esperando el
  // primer depto). Una frase que nombra una comuna o una estación y no habla de deptos la contesta `decidir` (las dos zonas lado a lado);
  // «comparar» a secas con una zona a la vista y sin depto pregunta qué comparar (dos deptos o dos comunas). Comparar deptos es solo cuando
  // la frase habla de deptos, dice «este» con un depto a la vista o viene del botón. Lo fija el banco (CZ-*).
  if (pideComparar(ev.texto) && !q && !hablaDeDeptos(ev.texto, e) && (nombraUnLugar(ev.texto) || (aSecas(ev.texto) && !!e.mirando.lugar && !e.mirando.deptoAbierto && !e.mirando.tres.length && !pantallaIds?.length))) return null;
  if (pideComparar(ev.texto) && !q) {
    // Con una comparación abierta, «compáralo con otro» suma a esa; de cero solo si lo pide (tanda 2 del banco, punto 5).
    const abiertos = pantallaIds && pantallaIds.length >= 2 ? [...pantallaIds] : e.cmpMapa && e.cmpMapa.turno === e.turno ? [...e.cmpMapa.ids] : null;
    return { tipo: "pedir", ids: idsNombrados(ev.texto, e), ...(abiertos ? { abiertos, deCero: DE_CERO.test(normal(ev.texto)) } : {}) };
  }
  return null;
}

/** La pregunta de «comparar» a secas (tanda 7, punto 1): dos deptos o dos comunas. Las dos opciones las usa `decidir`. */
export const OPC_DOS_DEPTOS = { id: "cmp:deptos", texto: "Dos deptos" } as const;
export const OPC_DOS_COMUNAS = { id: "cmp:zonas", texto: "Dos comunas" } as const;
/** La frase habla de deptos: los nombra, dice «este»/«ese» o «el de…», o nombra uno de la comparación guardada. */
const DE_DEPTOS = /\b(deptos?|departamentos?|propiedad(es)?|el de|los de|este|ese|estos|esos|esta|esa|uno|otro|otra|dos (deptos|departamentos))\b/;
function hablaDeDeptos(texto: string, e: EstadoConversacion): boolean {
  return DE_DEPTOS.test(normal(texto)) || idsNombrados(texto, e).length > 0;
}
/** Lo que queda de la frase sin las palabras de comparar nombra una comuna o una estación («compárala con Macul», «comparar con Tobalaba»). */
const SIN_COMPARAR = /\b(?:y|ya|bueno|oye|quiero|puedes|podrias|compar\w*|la|lo|las|los|con|contra|a|al|el|zona|zonas|comuna|comunas|metro|estacion)\b/g;
// LOS ARTÍCULOS SON PARTE DEL NOMBRE (12-dic-2026, prueba de Fabrizio: «Muéstrame Las Condes» → «Compárala con La Reina» dejaba el mapa
// esperando el primer depto). SIN_COMPARAR borra «la», «las», «lo», «el» y «estación» en toda la frase, también dentro del nombre: «La Reina»
// quedaba en «reina», que no es un lugar. Primero se busca con el nombre entero (solo sin las palabras de pedir); el barrido de antes queda
// detrás, para «compáralo con la zona de Macul». Lo fija el banco (CZ-1x y el barrido de todos los lugares con artículo).
const SIN_PEDIR = /\b(?:y|ya|bueno|oye|quiero|puedes|podrias|compar\w*|con|contra|zona|zonas|comuna|comunas)\b/g;
/** El pedido solo al comienzo («y compárala con», «quiero comparar con la comuna de»): lo que queda es el nombre entero, también con su
 *  «y» adentro («Puente Cal y Canto», 12-dic-2026: SIN_PEDIR borraba la «y» como si uniera dos cosas). */
const PEDIDO_AL_COMIENZO = /^\s*(?:(?:y|ya|bueno|oye)\s+)?(?:(?:quiero|puedes|podrias)\s+)?compar\w*\s+(?:(?:con|contra|a)\s+)?(?:(?:la\s+)?(?:zona|comuna)\s+(?:de\s+)?)?/;
function nombraUnLugar(texto: string): boolean {
  const base = normal(texto).replace(/[¿?¡!.,;]/g, " ");
  return [PEDIDO_AL_COMIENZO, SIN_PEDIR, SIN_COMPARAR].some((re) => {
    const resto = base.replace(re, " ").replace(/\s+/g, " ").trim();
    return resto.length >= 3 && !!buscarLugar(resto)?.lugar;
  });
}
/** «Comparar», «quiero comparar», «comparemos»: sin decir qué. */
const A_SECAS = /^(?:y |ya |bueno |oye )?(?:quiero |puedo |podemos |me gustaria |vamos a )?compar\w*$/;
const aSecas = (texto: string) => A_SECAS.test(normal(texto).replace(/[¿?¡!.,;]/g, " ").replace(/\s+/g, " ").trim());

/** Los textos en burbujas de dos frases como mucho (la regla de conversar.ts). */
function burbujas(t: string): MensajeFranco[] {
  const fs = frasesDe(t);
  const out: MensajeFranco[] = [];
  for (let i = 0; i < fs.length; i += MAX_FRASES) out.push({ tipo: "texto", texto: fs.slice(i, i + MAX_FRASES).join(" ") });
  return out;
}

/** D: la pregunta del guion que quedó pendiente, retomada UNA vez después de contestar otra cosa. null si no hay o ya se retomó. */
export function retomaGuion(e: EstadoConversacion): string | null {
  const pa = e.preguntaAbierta;
  if (e.modo !== "guion" || pa?.tipo !== "dato" || e.guionRetomado === pa.clave) return null;
  return textoDe({ p: "retoma_guion", d: { clave: pa.clave } } as Parte, e.turno);
}
export const RETOMA_GUION = "Sigamos con lo de antes.";

/** El reloj quieto con la comparación como lo último del hilo (cuarta prueba, punto 2): no dice nada ni trae el guion. null si no aplica. */
export function quietoTrasComparar(ev: Evento, e: EstadoConversacion, puntoMuertoS: number): RespuestaConversar | null {
  // También con la comparación de dos comunas como lo último (tanda 8): el reloj no la cierra.
  if (ev.tipo !== "quieto" || !((e.cmpMapa && e.cmpMapa.turno === e.turno) || (e.cmpZonas && e.cmpZonas.turno === e.turno))) return null;
  return { estado: e, mensajes: [], opciones: [], campo: null, acciones: [], nada: true, puntoMuertoS, esperaMapa: false, sugerencias: [] };
}

/** La respuesta entera, por código. `cols`: las cifras del servidor (null en renta corta o si no se pudieron leer). */
export function respuestaComparar(plan: Exclude<PlanCmp, null>, e0: EstadoConversacion, cols: readonly DeptoCmpMapa[] | null, o: { str: boolean; pie: number; plazo: number; puntoMuertoS: number }): RespuestaConversar {
  // Lo que queda en pantalla es lo que va en el estado (tanda 8, B2): si no, el turno siguiente leía como «en pantalla» los botones de antes.
  const r = respuestaComparar0(plan, e0, cols, o);
  return r.nada ? r : { ...r, estado: { ...r.estado, opciones: r.opciones } };
}
function respuestaComparar0(plan: Exclude<PlanCmp, null>, e0: EstadoConversacion, cols: readonly DeptoCmpMapa[] | null, o: { str: boolean; pie: number; plazo: number; puntoMuertoS: number }): RespuestaConversar {
  // Un turno que dice algo avanza el turno (como `decidir`); el que no dice nada deja el estado como estaba.
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1 };
  const pa = e.preguntaAbierta;
  // Pedir comparar deja lo que estaba en pantalla (los botones y el campo de la pregunta pendiente del guion); la comparación y lo que se
  // responde sobre ella, no (cuarta prueba, punto 2): ahí van solo sus sugerencias.
  // Vara estricta (09-dic-2026): a mitad del guion, en vez de los botones de la pregunta pendiente, uno solo para volver a ella.
  // UNA RESPUESTA SIN BOTONES PROPIOS NO ARRASTRA LOS DEL TURNO ANTERIOR (tanda 8, punto B2: tras «Comparar» quedaban «Ver Santiago» y «Ver
  // Providencia»; tras «compara dos deptos», «Muéstrame los 3»): pedir comparar va sin los botones de antes.
  const sigue = pa?.tipo === "dato" ? { opciones: [OPC_SEGUIR_GUION], campo: null } : { opciones: [] as RespuestaConversar["opciones"], campo: null };
  const sinGuion = { opciones: [] as RespuestaConversar["opciones"], campo: null };
  const base = { acciones: [] as RespuestaConversar["acciones"], nada: false, puntoMuertoS: o.puntoMuertoS, esperaMapa: false, sugerencias: [] as string[] };
  if (plan.tipo === "comparo") {
    if (!cols || mismaComparacion(e, plan.ids)) return { estado: e0, mensajes: [], ...sinGuion, ...base, nada: true };
    const m = tarjetaCmpMapa(cols, o);
    return { estado: { ...e, cmpMapa: { ids: m.ids, turno: e.turno, ultimo: ganadorDe(quienGana(cols), cols), nombres: cols.map((c) => c.nombre.slice(0, 60)) } }, mensajes: [m], ...sinGuion, ...base, sugerencias: [...CMP_CHARLA_COPY.sugerencias] };
  }
  if (plan.tipo === "pregunta") {
    const ultimo = e.cmpMapa && mismaComparacion(e, plan.ids) ? e.cmpMapa.ultimo : null;
    // La tabla de las ganancias (regla, tanda 4): del depto nombrado, del último del que se habló o del que gana; como tarjeta.
    if (plan.q === "ganancias" && cols) {
      const porId = (id: string | null) => cols.find((c) => c.avisoId === id) ?? null;
      const d = (plan.precio != null ? deptoPorPrecio(plan.precio, cols) : null) ?? porId(plan.refId ?? null) ?? porId(ultimo) ?? porId(ganadorDe(respuestaConviene(cols, null).texto, cols)) ?? cols[0];
      const t = tablaGanancias(d, { pie: o.pie, plazo: o.plazo });
      if (t) {
        const otras = CMP_CHARLA_COPY.sugerencias.filter((s) => preguntaCmp(s) !== plan.q);
        return { estado: { ...e, cmpMapa: { ids: plan.ids, turno: e.turno, ultimo: d.avisoId, ...(e.cmpMapa?.nombres ? { nombres: e.cmpMapa.nombres } : {}) } }, mensajes: [...burbujas(t.linea), t.tabla], ...sinGuion, ...base, sugerencias: [...otras] };
      }
    }
    const r = cols ? responderCmp(plan.q, cols, ultimo, o.str, plan.precio ?? null, plan.refId ?? null, { pie: o.pie, plazo: o.plazo }) : { texto: "No pude leer las cifras de esta comparación recién; están en la comparación abierta y en el informe de cada uno.", ultimo };
    const nombres = cols && cols.length === plan.ids.length ? cols.map((c) => c.nombre.slice(0, 60)) : e.cmpMapa?.nombres;
    const estado: EstadoConversacion = { ...e, cmpMapa: { ids: plan.ids, turno: e.turno, ultimo: r.ultimo && plan.ids.includes(r.ultimo) ? r.ultimo : null, ...(nombres ? { nombres } : {}) } };
    const otras = CMP_CHARLA_COPY.sugerencias.filter((s) => preguntaCmp(s) !== plan.q);
    const texto = cols && o.str ? `${r.texto} ${CMP_CHARLA_COPY.zonaStr}` : r.texto;
    return { estado, mensajes: burbujas(texto), ...sinGuion, ...base, sugerencias: [...otras] };
  }
  // C · pedir comparar.
  if (!e.cuenta) return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.sinCuenta), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: [] }] };
  if (plan.abiertos && !plan.deCero && plan.ids.length < 2) {
    if (plan.abiertos.length >= COMPARAR_MAPA_MAX) return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.lleno), ...sigue, ...base };
    return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.sumar), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: plan.abiertos, agregar: true }] };
  }
  // Con los deptos nombrados, la comparación se abre de una (la tabla llega con el evento «comparo»); si no, el mapa espera el primero y
  // la conversación se pliega (la pantalla lo hace al recibir el comando).
  if (plan.ids.length >= 2) return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.abro), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: plan.ids }] };
  return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.elegir), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: [] }] };
}
