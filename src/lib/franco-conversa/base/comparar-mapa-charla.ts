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
import { COMPARAR_MAPA_COPY as K, quienGana, type DeptoCmpMapa } from "../../explorar/comparar-mapa";
import { etiquetaVeredicto } from "../../veredicto-etiqueta";
import { frasesDe, MAX_FRASES, type MensajeFranco, type RespuestaConversar } from "./conversar";
import type { EstadoConversacion, Evento } from "./estado";
import { textoDe, type Parte } from "./plantillas";
import { normal } from "./zona";
import { deptoPorPrecio, precioNombrado } from "./depto-por-precio";

export const CMP_CHARLA_COPY = {
  /** C: el mapa queda esperando el primer depto. */
  elegir: "Toca el primer depto en el mapa.",
  /** C: con los deptos nombrados, la comparación se abre de una (la tabla llega en el turno siguiente, con el evento «comparo»). */
  abro: "Te los comparo.",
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
  comoArriendo: "El arriendo se estima con lo que se arriendan los deptos parecidos de la zona; el detalle está en su informe.",
  comoIngreso: "El ingreso se estima con lo que ganan los deptos parecidos de la zona en renta corta; el detalle está en su informe.",
  /** Punto 9: lo que se ve en el mapa no lo explica. */
  noSeExplica: "Con lo que se ve en el mapa no se explica:",
  detalle: "El detalle está en su informe.",
} as const;

const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const pct = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
const VEREDICTO: Record<DeptoCmpMapa["clase"], string> = { comprar: etiquetaVeredicto("COMPRAR"), ajustar: etiquetaVeredicto("AJUSTA SUPUESTOS"), no: "No conviene" };
const el = (d: DeptoCmpMapa) => `el de ${d.nombre}`;
const El = (d: DeptoCmpMapa) => `El de ${d.nombre}`;

// ── C · «QUIERO COMPARAR» ────────────────────────────────────────────────────
/** ¿Pide comparar deptos? «Quiero comparar deptos», «compara los tres», «¿puedo comparar dos?». */
export const PIDE_COMPARAR = /\b(compar(ar|o|a|alos|arlos|ame|amelos|emos|en|acion|aciones)|comparalos|comparar los)\b/;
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
export function tarjetaCmpMapa(cols: readonly DeptoCmpMapa[], o: { str: boolean; pie: number; plazo: number }): Extract<MensajeFranco, { tipo: "comparacion_mapa" }> {
  const alMes = (f: number | null) => (f == null ? "—" : `${f < 0 ? "−" : "+"}$${miles(f)}`);
  return {
    tipo: "comparacion_mapa",
    columnas: cols.map((c) => c.nombre),
    filas: [
      { k: K.publicado, v: cols.map((c) => `UF ${miles(c.precioUF)}`), mejor: mejor(cols.map((c) => c.precioUF), true) },
      { k: o.str ? K.ingreso : K.arriendo, v: cols.map((c) => (c.arriendo != null ? `$${miles(c.arriendo)}` : "—")), mejor: -1 },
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
    const i = f.indexOf(`el de ${c.nombre.toLowerCase()}`);
    if (i >= 0 && i < mejorI) { mejorI = i; id = c.avisoId; }
  }
  return id;
}

// ── B · LAS PREGUNTAS SOBRE LA COMPARACIÓN ───────────────────────────────────
export type PreguntaCmp = "barato" | "rinde" | "flujo" | "conviene" | "ese" | "otro" | "por_arriendo" | "por_rinde" | "por_mes" | "ficha";
/** La pregunta sobre la comparación a la vista, o null si la frase no habla de ella. */
export function preguntaCmp(texto: string): PreguntaCmp | null {
  const n = normal(texto).replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ").trim();
  // Punto 9: los porqués, antes que «rinde más» o «deja más» (la misma frase los nombra).
  if (/\bpor ?que\b/.test(n)) {
    if (/\b(arrienda\w*|arriendo|arriendan|renta corta|ingreso|gana mas)\b/.test(n) && !/\brinde\b/.test(n)) return "por_arriendo";
    if (/\b(rinde|rinden|rentab\w*|cap rate)\b/.test(n)) return "por_rinde";
    if (/\b(deja|dejan|sobra|sobran|queda|quedan|al mes|flujo|pongo menos|pone menos)\b/.test(n)) return "por_mes";
  }
  if (/\b(mas barato|mas barata|menos caro|mas economico|cuesta menos|vale menos|precio mas bajo|el barato)\b/.test(n)) return "barato";
  if (/\b(rinde mas|rinden mas|mas rentable|mas rentabilidad|renta mas|el que mas rinde|mejor rentabilidad)\b/.test(n)) return "rinde";
  if (/\b(deja mas|sobra mas|sobran mas|queda mas|mejor flujo|pongo menos|pone menos)\b/.test(n)) return "flujo";
  if (/\bel otro\b/.test(n)) return "otro";
  const palabras = n.split(" ").length;
  if (palabras <= 5 && /\b(ese|ese depto|ese mismo|este)\b/.test(n) && !/\bcual\b/.test(n)) return "ese";
  if (/\b(cual|cuales|que) (me )?(conviene|convienen|recomiendas|elijo|compro|me quedo|es mejor|gana)\b|\bcual es el mejor\b|\bcual de (los|estos|esos)\b/.test(n)) return "conviene";
  if (palabras <= 3 && /^(y )?cual\b/.test(n)) return "conviene";
  return null;
}

/** Lo que dice la tarjeta de un depto, en una línea. */
function describir(d: DeptoCmpMapa, str: boolean): string {
  const partes = [`UF ${miles(d.precioUF)}`];
  if (d.arriendo != null) partes.push(`${str ? "ingreso estimado" : "arriendo estimado"} $${miles(d.arriendo)}`);
  if (d.rindePct != null) partes.push(`rinde ${pct(d.rindePct)}`);
  if (d.flujo != null) partes.push(d.flujo >= 0 ? `te sobran $${miles(d.flujo)} al mes` : `pones $${miles(d.flujo)} al mes`);
  const ver = d.clase === "comprar" ? "dice Comprar" : d.clase === "ajustar" ? (d.convieneDesdeUF != null ? `conviene desde UF ${miles(d.convieneDesdeUF)}` : "conviene con un precio menor") : "no conviene a ese precio";
  return `${El(d)}: ${partes.join(", ")}. ${ver[0].toUpperCase()}${ver.slice(1)}.`;
}

/** El que gana en una cifra (mayor, o menor con `menor`), entre los que la tienen; y los demás. */
function enCifra(cols: readonly DeptoCmpMapa[], v: (d: DeptoCmpMapa) => number | null, menor = false): { g: DeptoCmpMapa | null; resto: DeptoCmpMapa[]; sin: DeptoCmpMapa[]; empate: boolean } {
  const con = cols.filter((d) => v(d) != null), sin = cols.filter((d) => v(d) == null);
  if (!con.length) return { g: null, resto: [], sin, empate: false };
  const g = con.reduce((x, y) => ((menor ? v(y)! < v(x)! : v(y)! > v(x)!) ? y : x));
  const empate = con.filter((d) => v(d) === v(g)).length > 1;
  return { g, resto: con.filter((d) => d !== g), sin, empate };
}

/** La respuesta por código y el depto que queda nombrado («ese»). */
export function responderCmp(q: PreguntaCmp, cols: readonly DeptoCmpMapa[], ultimo: string | null, str: boolean, precio: number | null = null): { texto: string; ultimo: string | null } {
  const porId = (id: string | null) => cols.find((c) => c.avisoId === id) ?? null;
  // Punto 8: el depto nombrado por su precio, y cómo se nombra en la respuesta («el de UF 1.589», como lo dijo la persona).
  const ref = precio != null ? deptoPorPrecio(precio, cols) : null;
  if (precio != null && !ref) return { texto: `En esta comparación no hay uno de UF ${miles(precio)}: están ${cols.map((d) => `${el(d)} (UF ${miles(d.precioUF)})`).join(", ").replace(/, ([^,]*)$/, " y $1")}.`, ultimo };
  if (q === "por_arriendo" || q === "por_rinde" || q === "por_mes") return { ...porQueCmp(q, cols, ref, str), ultimo: (ref ?? null)?.avisoId ?? ultimo };
  const faltan = (sin: DeptoCmpMapa[], que: string) => (sin.length ? ` Del de ${sin.map((d) => d.nombre).join(" y del de ")} no tengo ${que}.` : "");
  switch (q) {
    case "barato": {
      const { g, resto, empate } = enCifra(cols, (d) => d.precioUF, true);
      if (!g) return { texto: quienGana(cols), ultimo };
      if (empate) return { texto: `Cuestan lo mismo: UF ${miles(g.precioUF)}. ${quienGana(cols)}`, ultimo };
      return { texto: `El más barato es ${el(g)}: UF ${miles(g.precioUF)}, contra ${resto.map((d) => `UF ${miles(d.precioUF)} ${el(d).replace(/^el /, "del ")}`).join(" y ")}.`, ultimo: g.avisoId };
    }
    case "rinde": {
      const { g, resto, sin, empate } = enCifra(cols, (d) => d.rindePct);
      if (!g) return { texto: `No tengo el ${str ? "ingreso" : "arriendo"} estimado de estos deptos, así que no sé cuál rinde más. ${quienGana(cols)}`, ultimo };
      if (empate || !resto.length) return { texto: `${empate ? "Rinden lo mismo" : `${El(g)} rinde`}: ${pct(g.rindePct!)} al año.${faltan(sin, `el ${str ? "ingreso" : "arriendo"} estimado`)}`, ultimo: empate ? ultimo : g.avisoId };
      return { texto: `El que rinde más es ${el(g)}: ${pct(g.rindePct!)} al año, contra ${resto.map((d) => pct(d.rindePct!)).join(" y ")}.${faltan(sin, `el ${str ? "ingreso" : "arriendo"} estimado`)}`, ultimo: g.avisoId };
    }
    case "flujo": {
      const { g, resto, sin, empate } = enCifra(cols, (d) => d.flujo);
      if (!g) return { texto: `No tengo lo que queda al mes con estas condiciones. ${quienGana(cols)}`, ultimo };
      const mes = (f: number) => (f >= 0 ? `te sobran $${miles(f)}` : `pones $${miles(f)}`);
      if (empate || !resto.length) return { texto: `${El(g)}: ${mes(g.flujo!)} al mes.${faltan(sin, "lo que queda al mes")}`, ultimo: g.avisoId };
      // «pones $45.000, contra $60.000 en el otro»: el verbo se repite solo si el signo cambia.
      const otro = (f: number) => ((f >= 0) === (g.flujo! >= 0) ? `$${miles(f)}` : mes(f));
      return { texto: `El que deja más al mes es ${el(g)}: ${mes(g.flujo!)}, contra ${resto.map((d) => `${otro(d.flujo!)} ${el(d).replace(/^el /, "en el ")}`).join(" y ")}.${faltan(sin, "lo que queda al mes")}`, ultimo: g.avisoId };
    }
    case "conviene": {
      const frase = quienGana(cols);
      return { texto: frase, ultimo: ganadorDe(frase, cols) ?? ultimo };
    }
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
}

// ── PUNTO 9 · LOS PORQUÉS, CON LO QUE SE VE EN EL MAPA ──────────────────────
const tipologia = (d: DeptoCmpMapa) => (d.dormitorios == null ? null : d.dormitorios <= 0 ? "estudio" : `${d.dormitorios} dormitorio${d.dormitorios === 1 ? "" : "s"}`);
/** Lo que muestra la tarjeta y explica una diferencia: más superficie (3 m² o más contra cada otro) o más dormitorios. */
function masGrande(d: DeptoCmpMapa, otros: readonly DeptoCmpMapa[]): string[] {
  const out: string[] = [];
  if (d.m2 != null && otros.every((o) => o.m2 != null && d.m2! - o.m2 >= 3)) out.push(`tiene ${miles(d.m2)} m² contra ${otros.map((o) => `${miles(o.m2!)} m²`).join(" y ")}`);
  if (d.dormitorios != null && otros.every((o) => o.dormitorios != null && d.dormitorios! > o.dormitorios)) out.push(`es de ${tipologia(d)} contra ${otros.map((o) => tipologia(o)).join(" y ")}`);
  return out;
}
/** Lo que se ve de los dos en tamaño, para decir que no lo explica («30 m² contra 32 m², los dos de 1 dormitorio»). */
function tamanos(d: DeptoCmpMapa, otros: readonly DeptoCmpMapa[]): string {
  const m2 = d.m2 != null && otros.every((o) => o.m2 != null) ? `${miles(d.m2)} m² contra ${otros.map((o) => `${miles(o.m2!)} m²`).join(" y ")}` : null;
  const mismos = d.dormitorios != null && otros.every((o) => o.dormitorios === d.dormitorios);
  const tip = mismos ? `${otros.length === 1 ? "los dos" : "todos"} de ${tipologia(d)}` : null;
  return [m2, tip].filter(Boolean).join(", ") || "el mismo tipo de depto";
}
function porQueCmp(q: "por_arriendo" | "por_rinde" | "por_mes", cols: readonly DeptoCmpMapa[], ref: DeptoCmpMapa | null, str: boolean): { texto: string } {
  const nom = (d: DeptoCmpMapa, may = false) => (d === ref ? `${may ? "El" : "el"} de UF ${miles(d.precioUF)}` : may ? El(d) : el(d));
  const que = str ? "ingreso" : "arriendo";
  const como = str ? CMP_CHARLA_COPY.comoIngreso : CMP_CHARLA_COPY.comoArriendo;
  if (q === "por_arriendo") {
    const con = cols.filter((c) => c.arriendo != null);
    if (con.length < cols.length) return { texto: `No tengo el ${que} estimado de ${cols.filter((c) => c.arriendo == null).map((c) => nom(c)).join(" ni de ")}. ${CMP_CHARLA_COPY.detalle}` };
    const d = ref ?? enCifra(cols, (c) => c.arriendo).g!;
    const otros = cols.filter((c) => c !== d);
    if (otros.some((o) => o.arriendo! >= d.arriendo!)) return { texto: `${nom(d, true)} no ${str ? "gana" : "se arrienda"} más: $${miles(d.arriendo!)} contra ${otros.map((o) => `$${miles(o.arriendo!)}`).join(" y ")}. ${como}` };
    const por = masGrande(d, otros);
    if (por.length) return { texto: `${nom(d, true)} ${por.join(" y ")}. ${como}` };
    return { texto: `${CMP_CHARLA_COPY.noSeExplica} ${nom(d)} tiene ${tamanos(d, otros)}. ${como}` };
  }
  if (q === "por_rinde") {
    if (cols.some((c) => c.rindePct == null)) return { texto: `No tengo el ${que} estimado de todos, así que no puedo decir por qué uno rinde más. ${CMP_CHARLA_COPY.detalle}` };
    const d = ref ?? enCifra(cols, (c) => c.rindePct).g!;
    const otros = cols.filter((c) => c !== d);
    if (otros.some((o) => o.rindePct! >= d.rindePct!)) return { texto: `${nom(d, true)} no rinde más: ${pct(d.rindePct!)} al año contra ${otros.map((o) => pct(o.rindePct!)).join(" y ")}. ${CMP_CHARLA_COPY.detalle}` };
    return { texto: `${nom(d, true)} rinde ${pct(d.rindePct!)} porque su ${que} pesa más sobre su precio: $${miles(d.arriendo!)} al mes por UF ${miles(d.precioUF)}, contra ${otros.map((o) => `$${miles(o.arriendo!)} por UF ${miles(o.precioUF)}`).join(" y ")}. ${CMP_CHARLA_COPY.detalle}` };
  }
  if (cols.some((c) => c.flujo == null)) return { texto: `No tengo lo que queda al mes de todos con estas condiciones. ${CMP_CHARLA_COPY.detalle}` };
  const d = ref ?? enCifra(cols, (c) => c.flujo).g!;
  const otros = cols.filter((c) => c !== d);
  if (otros.some((o) => o.flujo! >= d.flujo!)) return { texto: `${nom(d, true)} no deja más al mes. ${CMP_CHARLA_COPY.detalle}` };
  const razones: string[] = [];
  if (otros.every((o) => d.precioUF < o.precioUF)) razones.push(`cuesta menos (UF ${miles(d.precioUF)} contra ${otros.map((o) => `UF ${miles(o.precioUF)}`).join(" y ")}), así que el dividendo es menor`);
  if (d.arriendo != null && otros.every((o) => o.arriendo != null && d.arriendo! > o.arriendo)) razones.push(`${str ? "gana" : "se arrienda en"} $${miles(d.arriendo)} contra ${otros.map((o) => `$${miles(o.arriendo!)}`).join(" y ")}`);
  if (razones.length) return { texto: `${nom(d, true)} deja más al mes porque ${razones.join(" y ")}. ${CMP_CHARLA_COPY.detalle}` };
  return { texto: `${CMP_CHARLA_COPY.noSeExplica} ${nom(d)} no es más barato ni se arrienda más. ${CMP_CHARLA_COPY.detalle}` };
}

// ── LA RESPUESTA DE LA RUTA ──────────────────────────────────────────────────
/** Lo que la ruta tiene que hacer con este evento: dejar la tabla (A), contestar sobre la comparación (B), pedir comparar (C) o nada. */
export type PlanCmp = { tipo: "comparo"; ids: string[] } | { tipo: "pregunta"; q: PreguntaCmp; ids: string[]; precio?: number | null } | { tipo: "pedir"; ids: string[] } | null;

/** `pantallaIds`: lo que la pantalla tiene abierto (null si no hay comparación a la vista). Sin pantalla, una pregunta se refiere a la
 *  última comparación SOLO si fue lo último que pasó en la conversación (el turno no avanzó desde entonces). */
export function planComparar(ev: Evento, e: EstadoConversacion, pantallaIds: readonly string[] | null, aLaVista: ReadonlyArray<{ id: string; precioUF: number }> = []): PlanCmp {
  if (ev.tipo === "comparo") return pantallaIds && pantallaIds.length >= 2 ? { tipo: "comparo", ids: [...pantallaIds] } : null;
  if (ev.tipo !== "dice" || ev.guiado) return null;
  // Punto 8: un depto nombrado por su precio. Puntos 8 y 9: con la comparación todavía en el hilo (no solo recién), un porqué o un precio
  // hablan de ella, salvo que el precio sea el de uno de sus 3 que no está en la comparación (de ese habla `decidir`).
  const pn = precioNombrado(ev.texto);
  const q = preguntaCmp(ev.texto) ?? (pn ? "ficha" : null);
  const porQue = q === "por_arriendo" || q === "por_rinde" || q === "por_mes";
  const enHilo = !!e.cmpMapa && (pn != null || (porQue && e.cmpMapa.turno >= e.turno - 2));
  const deOtro = pn != null && !!e.cmpMapa && aLaVista.some((x) => !e.cmpMapa!.ids.includes(x.id) && deptoPorPrecio(pn.uf, [x]));
  const ids = pantallaIds && pantallaIds.length >= 2 ? [...pantallaIds] : e.cmpMapa && (e.cmpMapa.turno === e.turno || (enHilo && !deOtro)) ? [...e.cmpMapa.ids] : null;
  if (q && ids) return { tipo: "pregunta", q, ids, ...(pn ? { precio: pn.uf } : {}) };
  if (pideComparar(ev.texto) && !q) return { tipo: "pedir", ids: idsNombrados(ev.texto, e) };
  return null;
}

const CAMPO_MONTO = new Set<string>(["renta", "renta2", "edad", "pie", "deudas"]);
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
  if (ev.tipo !== "quieto" || !e.cmpMapa || e.cmpMapa.turno !== e.turno) return null;
  return { estado: e, mensajes: [], opciones: [], campo: null, acciones: [], nada: true, puntoMuertoS, esperaMapa: false, sugerencias: [] };
}

/** La respuesta entera, por código. `cols`: las cifras del servidor (null en renta corta o si no se pudieron leer). */
export function respuestaComparar(plan: Exclude<PlanCmp, null>, e0: EstadoConversacion, cols: readonly DeptoCmpMapa[] | null, o: { str: boolean; pie: number; plazo: number; puntoMuertoS: number }): RespuestaConversar {
  // Un turno que dice algo avanza el turno (como `decidir`); el que no dice nada deja el estado como estaba.
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1 };
  const pa = e.preguntaAbierta;
  // Pedir comparar deja lo que estaba en pantalla (los botones y el campo de la pregunta pendiente del guion); la comparación y lo que se
  // responde sobre ella, no (cuarta prueba, punto 2): ahí van solo sus sugerencias.
  const sigue = { opciones: e.opciones, campo: pa?.tipo === "dato" && CAMPO_MONTO.has(pa.clave) ? (pa.clave as RespuestaConversar["campo"]) : null };
  const sinGuion = { opciones: [] as RespuestaConversar["opciones"], campo: null };
  const base = { acciones: [] as RespuestaConversar["acciones"], nada: false, puntoMuertoS: o.puntoMuertoS, esperaMapa: false, sugerencias: [] as string[] };
  if (plan.tipo === "comparo") {
    if (!cols || mismaComparacion(e, plan.ids)) return { estado: e0, mensajes: [], ...sinGuion, ...base, nada: true };
    const m = tarjetaCmpMapa(cols, o);
    return { estado: { ...e, cmpMapa: { ids: m.ids, turno: e.turno, ultimo: ganadorDe(quienGana(cols), cols) } }, mensajes: [m], ...sinGuion, ...base, sugerencias: [...CMP_CHARLA_COPY.sugerencias] };
  }
  if (plan.tipo === "pregunta") {
    const ultimo = e.cmpMapa && mismaComparacion(e, plan.ids) ? e.cmpMapa.ultimo : null;
    const r = cols ? responderCmp(plan.q, cols, ultimo, o.str, plan.precio ?? null) : { texto: "No pude leer las cifras de esta comparación recién; están en la comparación abierta y en el informe de cada uno.", ultimo };
    const estado: EstadoConversacion = { ...e, cmpMapa: { ids: plan.ids, turno: e.turno, ultimo: r.ultimo && plan.ids.includes(r.ultimo) ? r.ultimo : null } };
    const otras = CMP_CHARLA_COPY.sugerencias.filter((s) => preguntaCmp(s) !== plan.q);
    const texto = cols && o.str ? `${r.texto} ${CMP_CHARLA_COPY.zonaStr}` : r.texto;
    return { estado, mensajes: burbujas(texto), ...sinGuion, ...base, sugerencias: [...otras] };
  }
  // C · pedir comparar.
  if (!e.cuenta) return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.sinCuenta), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: [] }] };
  // Con los deptos nombrados, la comparación se abre de una (la tabla llega con el evento «comparo»); si no, el mapa espera el primero y
  // la conversación se pliega (la pantalla lo hace al recibir el comando).
  if (plan.ids.length >= 2) return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.abro), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: plan.ids }] };
  return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.elegir), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: [] }] };
}
