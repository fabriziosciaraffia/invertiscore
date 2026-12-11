// ─────────────────────────────────────────────────────────────────────────────
// COMPARAR DOS COMUNAS (tanda 8 del recorrido de la página, 11-dic-2026; láminas 18 y 18a del canvas «Franco en celular»). Puro.
// · En el chat, tres piezas: una frase corta, la tabla y una línea de conclusión. La tabla es EL MISMO BLOQUE de la comparación de deptos
//   del mapa (MensajeFranco «comparacion_mapa», TarjetaComparacionMapa): mismas clases, misma forma de guardarse en el hilo y de reabrirse.
//   Filas: Convienen · Te alcanzan · Precio típico · Rinde al año. Sin perfil no hay fila «Te alcanzan» ni pie.
// · La cifra que gana va destacada como en la de deptos: el precio típico más bajo y el rinde más alto (en la lámina, los conteos no se
//   destacan: más avisos es una comuna más grande, no una mejor).
// · La conclusión dice en qué gana cada una y NO elige comuna: nombra a la que gana en lo que es distinto, un empate no cuenta, y si están
//   divididas dice en qué gana cada una. La misma regla que los deptos (comparar-mapa.ts › quienGanaDos). Sin «te recomiendo».
// · Sobre la comparación abierta, Franco contesta por código: «¿cuál rinde más?», «¿en cuál me alcanzan más?», «¿y el precio?».
// Lo fijan el banco (situación «Comparación de dos zonas abierta», CZ2-*), el tier FRANCO-BASE (§18) y el tier COMPARAR-MAPA (§7).
// ─────────────────────────────────────────────────────────────────────────────
import { miles, pct } from "./plantillas";
import { normal } from "./zona";

/** Las cifras de una zona en la comparación (las mismas que medirZona; con tope, el típico es el de los que le alcanzan). */
export interface ZonaCmp {
  nombre: string; tipo: "comuna" | "estacion"; convienen: number; alcanzan: number | null; precio: number | null; rinde: number | null;
  /** UNA RAYA SOLA NO EXPLICA NADA (12-dic-2026, punto 3 de Fabrizio): con tope, el precio típico sale de los que le alcanzan si son al menos
   *  MIN_TIPICO, y el rinde si al menos MIN_RINDE_ZONA tienen rinde. Si no llegan, la cifra es la de los que convienen y el pie lo dice. */
  deConvienen?: { precio: boolean; rinde: boolean };
}

/** Un precio típico que se separa menos que esto (en proporción) es un empate: UF 2.390 contra UF 2.410 no es «más barata». */
export const EMPATE_PRECIO = 0.02;
/** Hasta esta diferencia, «un poco»: 5,7 % contra 5,6 % es «rinde un poco más» (lámina 18). En puntos de rinde y en proporción de precio. */
export const POCO_RINDE = 0.3;
export const POCO_PRECIO = 0.08;

/** El toque de «Abrir la comparación» en el bloque de dos comunas: `cmpz-abrir:c~La Florida|c~Macul` (c = comuna, e = estación). */
export const OPC_ABRIR_ZONAS = "cmpz-abrir";
export const idAbrirZonas = (zs: ReadonlyArray<{ tipo: "comuna" | "estacion"; nombre: string }>) => `${OPC_ABRIR_ZONAS}:${zs.map((z) => `${z.tipo === "estacion" ? "e" : "c"}~${z.nombre}`).join("|")}`;
export const ZONAS_COPY = {
  frase: (comunas: boolean) => `Estas son las dos ${comunas ? "comunas" : "zonas"}, lado a lado.`,
  cartel: (comunas: boolean) => `Comparando dos ${comunas ? "comunas" : "zonas"}`,
  salir: "Salir de la comparación",
  tres: (a: string, b: string) => `Comparo las dos primeras: ${a} y ${b}.`,
  pie: (uf: number) => `Con tu perfil: llegas hasta UF ${miles(uf)}.`,
  /** El pie de una columna cuyas cifras son las de los que convienen (punto 3). */
  respaldo: (z: { nombre: string; alcanzan: number | null }, precio: boolean, rinde: boolean) => {
    const donde = `En ${z.nombre}`;
    if (!z.alcanzan) return `${donde} no te alcanza ninguno: las cifras son de los que convienen.`;
    const pocos = z.alcanzan === 1 ? "te alcanza 1" : `te alcanzan ${miles(z.alcanzan)}`;
    if (precio && rinde) return `${donde} ${pocos}, muy pocos para cifras típicas: las cifras son de los que convienen.`;
    return precio ? `${donde} ${pocos}, muy pocos para saber cuánto cuesta el típico: esa cifra es de los que convienen.` : `${donde} ${pocos}, muy pocos para saber cuánto rinde el típico: esa cifra es de los que convienen.`;
  },
  /** La raya que queda (ni los que convienen alcanzan para la cifra): por qué. Mismo punto 3, también sin perfil. */
  sinCifra: (z: { nombre: string; convienen: number }, precio: boolean, rinde: boolean) => {
    if (!z.convienen) return `En ${z.nombre} hoy no conviene ninguno.`;
    const conv = z.convienen === 1 ? "conviene 1" : `convienen ${miles(z.convienen)}`;
    const que = precio && rinde ? "para cifras típicas" : precio ? "para saber cuánto cuesta el típico" : "para saber cuánto rinde el típico";
    return `En ${z.nombre} ${conv}, muy pocos ${que}.`;
  },
  filas: { convienen: "Convienen", alcanzan: "Te alcanzan", precio: "Precio típico", rinde: "Rinde al año" },
} as const;

const r1 = (x: number) => Math.round(x * 10) / 10;
/** Quién rinde más: 0, 1, o -1 si empatan (a un decimal, como se dice). */
function ganaRinde(a: number | null, b: number | null): number {
  if (a == null || b == null || r1(a) === r1(b)) return -1;
  return r1(a) > r1(b) ? 0 : 1;
}
/** Quién tiene el típico más barato: 0, 1, o -1 si empatan. */
function ganaPrecio(a: number | null, b: number | null): number {
  if (a == null || b == null || Math.abs(a - b) / Math.min(a, b) < EMPATE_PRECIO) return -1;
  return a < b ? 0 : 1;
}
/** Dos cifras se comparan solo si salen de lo mismo: las dos de los que le alcanzan, o las dos de los que convienen. */
const mismaBase = (zs: readonly [ZonaCmp, ZonaCmp], k: "precio" | "rinde") => !!zs[0].deConvienen?.[k] === !!zs[1].deConvienen?.[k];
const deConv = (z: ZonaCmp, k: "precio" | "rinde") => (z.deConvienen?.[k] ? " (de los que convienen)" : "");
/** El pie de la tabla: el tope y, por columna, de dónde salen sus cifras cuando no son de los que le alcanzan. */
export function notaZonas(zs: readonly ZonaCmp[], topeUF: number | null): string {
  const respaldos = topeUF == null ? [] : zs.filter((z) => z.deConvienen?.precio || z.deConvienen?.rinde).map((z) => ZONAS_COPY.respaldo(z, !!z.deConvienen?.precio, !!z.deConvienen?.rinde));
  const rayas = zs.filter((z) => z.precio == null || z.rinde == null).map((z) => ZONAS_COPY.sinCifra(z, z.precio == null, z.rinde == null));
  return [...(topeUF == null ? [] : [ZONAS_COPY.pie(topeUF)]), ...respaldos, ...rayas].join(" ");
}
const todasLeAlcanzan = (z: ZonaCmp) => z.alcanzan != null && z.convienen > 0 && z.alcanzan === z.convienen;
const donde = (z: ZonaCmp) => (z.tipo === "estacion" ? `cerca de ${z.nombre}` : `en ${z.nombre}`);

/** La tabla, en la forma del bloque de la comparación de deptos (columnas, filas con su `mejor`, nota al pie). */
export function tablaZonas(zs: readonly [ZonaCmp, ZonaCmp], topeUF: number | null): { columnas: string[]; filas: Array<{ k: string; v: string[]; mejor: number }>; nota: string } {
  const [a, b] = zs;
  const uf = (x: number | null) => (x == null ? "—" : `UF ${miles(x)}`);
  const conTope = topeUF != null;
  return {
    columnas: [a.nombre, b.nombre],
    filas: [
      { k: ZONAS_COPY.filas.convienen, v: [miles(a.convienen), miles(b.convienen)], mejor: -1 },
      ...(conTope ? [{ k: ZONAS_COPY.filas.alcanzan, v: [miles(a.alcanzan ?? 0), miles(b.alcanzan ?? 0)], mejor: -1 }] : []),
      { k: ZONAS_COPY.filas.precio, v: [uf(a.precio), uf(b.precio)], mejor: mismaBase(zs, "precio") ? ganaPrecio(a.precio, b.precio) : -1 },
      { k: ZONAS_COPY.filas.rinde, v: [a.rinde == null ? "—" : pct(a.rinde), b.rinde == null ? "—" : pct(b.rinde)], mejor: mismaBase(zs, "rinde") ? ganaRinde(a.rinde, b.rinde) : -1 },
    ],
    nota: notaZonas(zs, topeUF),
  };
}

/** LA CONCLUSIÓN: en qué gana cada una, sin elegir. */
export function conclusionZonas(zs: readonly [ZonaCmp, ZonaCmp], conTope: boolean): string {
  const [a, b] = zs;
  const sin = zs.filter((z) => z.convienen === 0);
  if (sin.length === 2) return `Hoy no hay ninguno que convenga ni ${donde(a)} ni ${donde(b)}.`;
  if (sin.length === 1) {
    const otra = sin[0] === a ? b : a;
    return `${cap(donde(sin[0]))} hoy no hay ninguno que convenga; ${donde(otra)}, ${otra.convienen === 1 ? "conviene 1" : `convienen ${miles(otra.convienen)}`}.`;
  }
  // Cada victoria con su zona: con nombre («el típico cuesta menos en Macul») y sin él («el típico cuesta menos»), para no repetirla.
  const gana: Array<{ i: number; con: string; sin: string }> = [];
  const gr = mismaBase(zs, "rinde") ? ganaRinde(a.rinde, b.rinde) : -1;
  if (gr >= 0) {
    const w = zs[gr], l = zs[1 - gr];
    const poco = Math.abs(r1(w.rinde!) - r1(l.rinde!)) <= POCO_RINDE ? "un poco " : "";
    gana.push({ i: gr, con: `rinde ${poco}más ${w.nombre}`, sin: `rinde ${poco}más` });
  }
  const gp = mismaBase(zs, "precio") ? ganaPrecio(a.precio, b.precio) : -1;
  if (gp >= 0) {
    const w = zs[gp], l = zs[1 - gp];
    const poco = (l.precio! - w.precio!) / w.precio! <= POCO_PRECIO ? "un poco " : "";
    gana.push({ i: gp, con: `el típico cuesta ${poco}menos ${donde(w)}`, sin: `el típico cuesta ${poco}menos` });
  }
  let comun: string | null = null;
  if (conTope && a.alcanzan != null && b.alcanzan != null) {
    if (todasLeAlcanzan(a) && todasLeAlcanzan(b)) comun = "en las dos te alcanzan todos los que convienen";
    else if (a.alcanzan === 0 && b.alcanzan === 0) comun = "en ninguna de las dos te alcanza alguno de los que convienen";
    else if (a.alcanzan !== b.alcanzan) { const w = a.alcanzan > b.alcanzan ? 0 : 1; gana.push({ i: w, con: `te alcanzan más ${donde(zs[w])}`, sin: "te alcanzan más" }); }
  }
  if (!gana.length) return cap(comun ? `rinden y cuestan casi lo mismo, y ${comun}.` : "están parejas: rinden y cuestan casi lo mismo.");
  const lista = (xs: string[]) => (xs.length === 1 ? xs[0] : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
  // La misma zona gana en todo: se nombra una vez («Rinde más Ñuñoa, y ahí el típico cuesta menos»).
  const txt = gana.length > 1 && gana.every((g) => g.i === gana[0].i) ? `${gana[0].con}, y ahí ${lista(gana.slice(1).map((g) => g.sin))}` : lista(gana.map((g) => g.con));
  return cap(comun ? `${txt}, y ${comun}.` : `${txt}.`);
}
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** De qué pregunta la frase sobre la comparación abierta, o null si no es sobre ella. */
export type PreguntaZonas = "rinde" | "alcanzan" | "precio" | "convienen" | "general";
export function preguntaZonas(texto: string): PreguntaZonas | null {
  const t = normal(texto).replace(/[¿?¡!.,;]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.split(" ").length > 12) return null;
  if (/\balcanz\w*/.test(t)) return "alcanzan";
  if (/\b(rinde\w*|rentab\w*|retorno|cap rate|rendimiento)\b/.test(t)) return "rinde";
  if (/\b(precio\w*|cuesta\w*|cuestan|vale|valen|car[oa]s?|barat\w*|sale|salen)\b/.test(t)) return "precio";
  if (/\b(cuantos|mas) convienen\b|\bconvienen mas\b/.test(t)) return "convienen";
  if (/\b(cual|cuales) (me )?(conviene|recomiendas|elijo|eligirias|elegirias|es mejor|gana)\b|\bque me recomiendas\b|\ben resumen\b/.test(t)) return "general";
  return null;
}

/** La respuesta por código a una pregunta sobre la comparación abierta. */
export function respuestaZonas(q: PreguntaZonas, zs: readonly [ZonaCmp, ZonaCmp], conTope: boolean): string {
  const [a, b] = zs;
  if (q === "general") return conclusionZonas(zs, conTope);
  if (q === "rinde") {
    if (a.rinde == null || b.rinde == null) return "No tengo el rinde de las dos con suficientes deptos para compararlo.";
    if (!mismaBase(zs, "rinde")) return `${pct(a.rinde)} al año ${donde(a)}${deConv(a, "rinde")} y ${pct(b.rinde)} ${donde(b)}${deConv(b, "rinde")}: no salen de los mismos deptos, así que no digo cuál rinde más.`;
    const g = ganaRinde(a.rinde, b.rinde);
    if (g < 0) return `Rinden lo mismo: ${pct(a.rinde)} al año ${donde(a)} y ${pct(b.rinde)} ${donde(b)}.`;
    const w = zs[g], l = zs[1 - g];
    return `Rinde ${Math.abs(r1(w.rinde!) - r1(l.rinde!)) <= POCO_RINDE ? "un poco " : ""}más ${w.nombre}: ${pct(w.rinde!)} al año, contra ${pct(l.rinde!)} ${donde(l)}.`;
  }
  if (q === "precio") {
    if (a.precio == null || b.precio == null) return "No hay suficientes deptos en las dos para decir un precio típico de cada una.";
    if (!mismaBase(zs, "precio")) return `El típico cuesta UF ${miles(a.precio)} ${donde(a)}${deConv(a, "precio")} y UF ${miles(b.precio)} ${donde(b)}${deConv(b, "precio")}: no salen de los mismos deptos, así que no digo cuál es más barata.`;
    const g = ganaPrecio(a.precio, b.precio);
    if (g < 0) return Math.round(a.precio) === Math.round(b.precio) ? `El típico cuesta lo mismo en las dos: UF ${miles(a.precio)}.` : `El típico cuesta casi lo mismo: UF ${miles(a.precio)} ${donde(a)} y UF ${miles(b.precio)} ${donde(b)}.`;
    const w = zs[g], l = zs[1 - g];
    return `El típico cuesta menos ${donde(w)}: UF ${miles(w.precio!)}, contra UF ${miles(l.precio!)} ${donde(l)}.`;
  }
  if (q === "convienen") {
    if (a.convienen === b.convienen) return `Convienen los mismos en las dos: ${miles(a.convienen)}.`;
    const w = a.convienen > b.convienen ? a : b, l = w === a ? b : a;
    return `Convienen más ${donde(w)}: ${miles(w.convienen)}, contra ${miles(l.convienen)} ${donde(l)}.`;
  }
  // Te alcanzan.
  if (!conTope || a.alcanzan == null || b.alcanzan == null) return "Para saber cuáles te alcanzan necesito tu renta y tu pie. Con eso te digo en cuál te alcanzan más.";
  if (todasLeAlcanzan(a) && todasLeAlcanzan(b)) return `En las dos te alcanzan todos los que convienen: ${miles(a.alcanzan)} ${donde(a)} y ${miles(b.alcanzan)} ${donde(b)}.`;
  if (a.alcanzan === b.alcanzan) return a.alcanzan === 0 ? "En ninguna de las dos te alcanza alguno de los que convienen." : `Te alcanzan los mismos en las dos: ${miles(a.alcanzan)}.`;
  const w = a.alcanzan > b.alcanzan ? a : b, l = w === a ? b : a;
  return `Te alcanzan más ${donde(w)}: ${miles(w.alcanzan!)} de los ${miles(w.convienen)} que convienen, contra ${miles(l.alcanzan!)} ${donde(l)}.`;
}
