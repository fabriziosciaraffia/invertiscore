// ─────────────────────────────────────────────────────────────────────────────
// EL CHEQUEO DE COHERENCIA DEL BANCO (tanda 2, 10-dic-2026, pedido de Fabrizio). Dos reglas, sobre TODAS las corridas:
//   1 · Toda afirmación calza con los datos del caso: «el que más rinde es el 3» tiene que ser el que más rinde de esos deptos, su
//       porcentaje tiene que ser el suyo, y toda cifra de una respuesta sobre sus deptos tiene que salir de sus datos (o de la frase de la
//       persona).
//   2 · Dentro de un mismo escenario (los mismos deptos a la vista), dos respuestas no afirman cosas opuestas: si un caso dice que el que
//       más rinde es el 3 y otro dice que es el 1, los dos quedan rojos.
// Nació por MG-54 y MG-56: la página mostraba MG-56 con OTROS 3 deptos (los que elegía Franco) y MG-54 con los de la persona, así que
// parecían contradecirse; lo que sí estaba mal era la razón de MG-54 («el mejor puntaje de los que quedaban») y que no diera el porcentaje.
// ─────────────────────────────────────────────────────────────────────────────
import { arriendoDicho } from "../../../src/lib/explorar/comparar-mapa";
import { cifrasDe, type Falla } from "./caso";

/** Un depto del escenario, con cómo lo nombra una respuesta y sus cifras. */
export interface DatoDepto {
  id: string;
  /** Cómo lo nombra la respuesta: «el 2», «el de UF 2.700», «el de Metro Ñuble». */
  refs: RegExp;
  rinde: number | null;
  flujo: number | null;
  precio: number;
  m2: number | null;
  arriendo: number | null;
  /** Otras cifras suyas que una respuesta puede decir con razón (el flujo a otros plazos). */
  extra?: string[];
}
export interface Escenario { clave: string; datos: DatoDepto[]; texto: string; persona: string; sobreDeptos: boolean }

const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const pct1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

type Clave = "rinde" | "precio" | "m2" | "flujo";
/** Las frases de «el que más / el que menos» y lo que afirman. */
const SUPERLATIVOS: Array<{ re: RegExp; k: Clave; max: boolean; nombre: string }> = [
  { re: /\bel que (m[aá]s rinde|rinde m[aá]s)\b/i, k: "rinde", max: true, nombre: "el que más rinde" },
  { re: /\bel que (menos rinde|rinde menos)\b/i, k: "rinde", max: false, nombre: "el que menos rinde" },
  { re: /\bel m[aá]s barato\b/i, k: "precio", max: false, nombre: "el más barato" },
  { re: /\bel m[aá]s caro\b/i, k: "precio", max: true, nombre: "el más caro" },
  { re: /\bel m[aá]s grande\b/i, k: "m2", max: true, nombre: "el más grande" },
  { re: /\b(el que (menos te pide|m[aá]s te deja|deja m[aá]s|te deja m[aá]s)|en el que pones menos)\b/i, k: "flujo", max: true, nombre: "el que más deja al mes" },
  { re: /\b(el que (m[aá]s te pide|menos te deja|deja menos|te deja menos)|en el que pones m[aá]s)\b/i, k: "flujo", max: false, nombre: "el que menos deja al mes" },
];
const valor = (d: DatoDepto, k: Clave) => (k === "rinde" ? d.rinde : k === "precio" ? d.precio : k === "m2" ? d.m2 : d.flujo);

/** Las frases de un texto: por punto, punto y coma, y por coma antes de otro depto («…, el 2 es…»). */
function clausulas(t: string): Array<{ texto: string; frase: string }> {
  const out: Array<{ texto: string; frase: string }> = [];
  for (const frase of t.split(/(?<=[.;?!])\s+/)) for (const c of frase.split(/,\s+(?=(?:y\s+)?(?:el|en el)\s)/i)) out.push({ texto: c, frase });
  return out;
}
/** El depto que nombra una cláusula, el más cercano a `i`; si no nombra ninguno, null. */
function sujetoEn(t: string, i: number, datos: readonly DatoDepto[]): DatoDepto | null {
  let mejor: { d: DatoDepto; dist: number } | null = null;
  for (const d of datos) {
    const re = new RegExp(d.refs.source, "gi");
    for (const m of Array.from(t.matchAll(re))) {
      const dist = Math.abs((m.index ?? 0) - i);
      if (!mejor || dist < mejor.dist) mejor = { d, dist };
    }
  }
  return mejor?.d ?? null;
}

export interface Afirmacion { clave: string; k: Clave; max: boolean; nombre: string; sujeto: string }

/** Revisa una respuesta contra los datos de su escenario. Devuelve sus fallas y lo que afirma (para cruzarlo con las otras). */
export function revisar(esc: Escenario): { fallas: Falla[]; afirma: Afirmacion[] } {
  const F: Falla[] = [];
  const afirma: Afirmacion[] = [];
  if (!esc.datos.length) return { fallas: F, afirma };
  const primero = sujetoEn(esc.texto, 0, esc.datos);
  for (const c of clausulas(esc.texto)) {
    for (const s of SUPERLATIVOS) {
      const m = s.re.exec(c.texto);
      if (!m) continue;
      const suj = sujetoEn(c.texto, m.index, esc.datos) ?? sujetoEn(c.frase, c.frase.indexOf(m[0]), esc.datos) ?? primero;
      if (!suj) continue;
      const con = esc.datos.filter((d) => valor(d, s.k) != null);
      const v = valor(suj, s.k);
      if (v == null || con.length < 2) continue;
      const mejor = s.max ? Math.max(...con.map((d) => valor(d, s.k)!)) : Math.min(...con.map((d) => valor(d, s.k)!));
      afirma.push({ clave: `${esc.clave}|${s.k}|${s.max}`, k: s.k, max: s.max, nombre: s.nombre, sujeto: suj.id });
      if (v !== mejor) F.push({ cat: "contradice", detalle: `dice que ${s.nombre} es ${suj.id}, y con los datos del caso no lo es` });
      // La cifra que sigue a la afirmación es la del depto del que se afirma.
      const resto = c.texto.slice(m.index);
      if (s.k === "rinde") {
        const p = /(\d+,\d)\s?%/.exec(resto);
        if (p && suj.rinde != null && p[1] !== pct1(suj.rinde)) F.push({ cat: "contradice", detalle: `da ${p[1]} % para ${suj.id}, que rinde ${pct1(suj.rinde)} %` });
      }
      if (s.k === "flujo") {
        const p = /\$(\d[\d.]*)/.exec(resto);
        if (p && suj.flujo != null && p[1].replace(/\.$/, "") !== miles(suj.flujo)) F.push({ cat: "contradice", detalle: `da $${p[1]} al mes para ${suj.id}, que es $${miles(suj.flujo)}` });
      }
    }
  }
  // Toda cifra de una respuesta sobre sus deptos sale de sus datos (o de la frase de la persona).
  if (esc.sobreDeptos) {
    const ok = new Set<string>();
    for (const d of esc.datos) {
      ok.add(`UF ${miles(d.precio)}`);
      if (d.arriendo != null) ok.add(`$${miles(arriendoDicho(d.arriendo))}`); // a miles, como lo dice Franco (tanda 3)
      if (d.flujo != null) ok.add(`$${miles(d.flujo)}`);
      if (d.rinde != null) ok.add(`${pct1(d.rinde)} %`);
      if (d.m2 != null) {
        ok.add(`${miles(d.m2)} m²`);
        ok.add(`UF ${miles(d.precio / d.m2)}`);
        if (d.arriendo != null) ok.add(`$${miles(Math.round(d.arriendo / d.m2 / 100) * 100)}`);
      }
      for (const x of d.extra ?? []) ok.add(x);
    }
    const dichas = new Set(Array.from(esc.persona.matchAll(/\d[\d.,]*/g)).map((m) => m[0].replace(/[.,]/g, "")));
    const malas = cifrasDe(esc.texto).filter((x) => !ok.has(x) && !dichas.has(x.replace(/\D/g, "")));
    if (malas.length) F.push({ cat: "contradice", detalle: `${malas.join(", ")} no sale de los datos de sus deptos` });
  }
  return { fallas: F, afirma };
}

/** Lo que afirman todas las respuestas, cruzado: dentro de un mismo escenario, dos sujetos distintos para la misma afirmación. */
export function cruzar(xs: ReadonlyArray<{ caso: string; donde: string; afirma: Afirmacion[] }>): Array<{ caso: string; falla: Falla }> {
  const por = new Map<string, Array<{ caso: string; donde: string; a: Afirmacion }>>();
  for (const x of xs) for (const a of x.afirma) { if (!por.has(a.clave)) por.set(a.clave, []); por.get(a.clave)!.push({ caso: x.caso, donde: x.donde, a }); }
  const out: Array<{ caso: string; falla: Falla }> = [];
  for (const ys of Array.from(por.values())) {
    const sujetos = Array.from(new Set(ys.map((y) => y.a.sujeto)));
    if (sujetos.length < 2) continue;
    for (const y of ys) {
      const otro = ys.find((z) => z.a.sujeto !== y.a.sujeto)!;
      out.push({ caso: y.caso, falla: { cat: "contradice", detalle: `${y.donde}: dice que ${y.a.nombre} es ${y.a.sujeto}; ${otro.caso} (${otro.donde}) dice que es ${otro.a.sujeto}` } });
    }
  }
  return out;
}
