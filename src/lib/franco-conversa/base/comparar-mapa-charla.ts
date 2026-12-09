// ─────────────────────────────────────────────────────────────────────────────
// COMPARAR EN LA CONVERSACIÓN DEL MAPA (el recorrido de la página, tercera prueba de Fabrizio, 09-dic-2026; puntos A, B y C). Puro, sin
// modelo: todo por código.
//  A · la comparación que se abre en el mapa queda en la conversación: la misma tabla y la misma frase de la vista
//      (lib/explorar/comparar-mapa.ts › quienGana) más «Abrir la comparación». La misma comparación dos veces seguidas no se repite.
//  B · con la comparación a la vista (los ids los manda la pantalla; las cifras las recalcula el servidor), Franco contesta «¿cuál?»,
//      «¿y ese?», «¿y el otro?», «el más barato», «el que rinde más» y «¿cuál me conviene?». Nunca «no puedo decir nada»: si falta una
//      cifra, dice lo que sabe.
//  C · «Quiero comparar deptos» deja el mapa en el modo comparar («Toca el primer depto en el mapa.»); si nombra deptos que se pueden
//      resolver (los 3 que mostró: «compara el 1 y el 2», «compara los tres»), abre la comparación de una.
// Lo fija el tier FRANCO-BASE §31.
// ─────────────────────────────────────────────────────────────────────────────
import { COMPARAR_MAPA_COPY as K, quienGana, type DeptoCmpMapa } from "../../explorar/comparar-mapa";
import { etiquetaVeredicto } from "../../veredicto-etiqueta";
import { frasesDe, MAX_FRASES, type MensajeFranco, type RespuestaConversar } from "./conversar";
import type { EstadoConversacion, Evento } from "./estado";
import { textoDe, type Parte } from "./plantillas";
import { normal } from "./zona";

export const CMP_CHARLA_COPY = {
  /** C: el mapa queda esperando el primer depto. */
  elegir: "Toca el primer depto en el mapa.",
  /** C: con los deptos nombrados, la comparación se abre de una (la tabla llega en el turno siguiente, con el evento «comparo»). */
  abro: "Te los comparo.",
  /** Sin cuenta, comparar pide la cuenta (decisión 4 de la tanda 1). */
  sinCuenta: "Para comparar deptos necesitas una cuenta. Créala y te los comparo.",
  /** El botón bajo la tabla del hilo. */
  abrir: "Abrir la comparación",
  /** B: las sugerencias con la comparación a la vista. */
  sugerencias: ["¿Cuál me conviene?", "¿Y el más barato?"] as const,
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
    texto: quienGana(cols),
    nota: K.condiciones(o.pie, o.plazo),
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
export type PreguntaCmp = "barato" | "rinde" | "flujo" | "conviene" | "ese" | "otro";
/** La pregunta sobre la comparación a la vista, o null si la frase no habla de ella. */
export function preguntaCmp(texto: string): PreguntaCmp | null {
  const n = normal(texto).replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ").trim();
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
export function responderCmp(q: PreguntaCmp, cols: readonly DeptoCmpMapa[], ultimo: string | null, str: boolean): { texto: string; ultimo: string | null } {
  const porId = (id: string | null) => cols.find((c) => c.avisoId === id) ?? null;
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
    case "otro": {
      const base = porId(ultimo) ?? porId(ganadorDe(quienGana(cols), cols)) ?? cols[0];
      const otros = cols.filter((c) => c !== base);
      if (otros.length === 1) return { texto: describir(otros[0], str), ultimo: otros[0].avisoId };
      return { texto: `${otros.map((d) => describir(d, str)).join(" ")}`, ultimo: base.avisoId };
    }
  }
}

// ── LA RESPUESTA DE LA RUTA ──────────────────────────────────────────────────
/** Lo que la ruta tiene que hacer con este evento: dejar la tabla (A), contestar sobre la comparación (B), pedir comparar (C) o nada. */
export type PlanCmp = { tipo: "comparo"; ids: string[] } | { tipo: "pregunta"; q: PreguntaCmp; ids: string[] } | { tipo: "pedir"; ids: string[] } | null;

/** `pantallaIds`: lo que la pantalla tiene abierto (null si no hay comparación a la vista). Sin pantalla, una pregunta se refiere a la
 *  última comparación SOLO si fue lo último que pasó en la conversación (el turno no avanzó desde entonces). */
export function planComparar(ev: Evento, e: EstadoConversacion, pantallaIds: readonly string[] | null): PlanCmp {
  if (ev.tipo === "comparo") return pantallaIds && pantallaIds.length >= 2 ? { tipo: "comparo", ids: [...pantallaIds] } : null;
  if (ev.tipo !== "dice" || ev.guiado) return null;
  const q = preguntaCmp(ev.texto);
  const ids = pantallaIds && pantallaIds.length >= 2 ? [...pantallaIds] : e.cmpMapa && e.cmpMapa.turno === e.turno ? [...e.cmpMapa.ids] : null;
  if (q && ids) return { tipo: "pregunta", q, ids };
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

/** La respuesta entera, por código. `cols`: las cifras del servidor (null en renta corta o si no se pudieron leer). */
export function respuestaComparar(plan: Exclude<PlanCmp, null>, e0: EstadoConversacion, cols: readonly DeptoCmpMapa[] | null, o: { str: boolean; pie: number; plazo: number; puntoMuertoS: number }): RespuestaConversar {
  // Un turno que dice algo avanza el turno (como `decidir`); el que no dice nada deja el estado como estaba.
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1 };
  const pa = e.preguntaAbierta;
  // Lo que estaba en pantalla sigue: los botones y el campo de la pregunta pendiente del guion.
  const sigue = { opciones: e.opciones, campo: pa?.tipo === "dato" && CAMPO_MONTO.has(pa.clave) ? (pa.clave as RespuestaConversar["campo"]) : null };
  const base = { acciones: [] as RespuestaConversar["acciones"], nada: false, puntoMuertoS: o.puntoMuertoS, esperaMapa: false, sugerencias: [] as string[] };
  if (plan.tipo === "comparo") {
    if (!cols || mismaComparacion(e, plan.ids)) return { estado: e0, mensajes: [], ...sigue, ...base, nada: true };
    const m = tarjetaCmpMapa(cols, o);
    return { estado: { ...e, cmpMapa: { ids: m.ids, turno: e.turno, ultimo: ganadorDe(m.texto, cols) } }, mensajes: [m], ...sigue, ...base, sugerencias: [...CMP_CHARLA_COPY.sugerencias] };
  }
  if (plan.tipo === "pregunta") {
    const ultimo = e.cmpMapa && mismaComparacion(e, plan.ids) ? e.cmpMapa.ultimo : null;
    const r = cols ? responderCmp(plan.q, cols, ultimo, o.str) : { texto: "En renta corta la frase de arriba de la comparación dice quién gana; el detalle de cada uno está en su informe.", ultimo };
    const vuelta = retomaGuion(e);
    const estado: EstadoConversacion = { ...e, cmpMapa: { ids: plan.ids, turno: e.turno, ultimo: r.ultimo && plan.ids.includes(r.ultimo) ? r.ultimo : null }, ...(vuelta && pa?.tipo === "dato" ? { guionRetomado: pa.clave } : {}) };
    const otras = CMP_CHARLA_COPY.sugerencias.filter((s) => preguntaCmp(s) !== plan.q);
    return { estado, mensajes: [...burbujas(r.texto), ...(vuelta ? burbujas(vuelta) : [])], ...sigue, ...base, sugerencias: [...otras] };
  }
  // C · pedir comparar.
  if (!e.cuenta) return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.sinCuenta), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: [] }] };
  // Con los deptos nombrados, la comparación se abre de una (la tabla llega con el evento «comparo»); si no, el mapa espera el primero y
  // la conversación se pliega (la pantalla lo hace al recibir el comando).
  if (plan.ids.length >= 2) return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.abro), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: plan.ids }] };
  return { estado: e, mensajes: burbujas(CMP_CHARLA_COPY.elegir), ...sigue, ...base, acciones: [{ tipo: "comparar", ids: [] }] };
}
