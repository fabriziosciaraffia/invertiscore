// ─────────────────────────────────────────────────────────────────────────────
// LA FICHA DEL LECTOR (05-dic-2026, encargo de Fabrizio «el modelo lee cada frase escrita, el código decide»). Toda frase escrita por la
// persona la lee un modelo y devuelve esta ficha cerrada; el código la valida contra el estado y decide, como siempre. Las reglas fijas de
// `clasificar` quedan de respaldo (si el modelo falla, tarda o es el tier gratis) y su lectura también se expresa como ficha, para medir.
// Módulo PURO: sin red, sin modelo.
// ─────────────────────────────────────────────────────────────────────────────
import type { Clasificacion } from "./clasificar";

export const INTENCIONES = ["pide_ver", "da_datos", "corrige", "pregunta", "acusa_recibo", "acepta", "rechaza", "elige_depto", "quiere_invertir", "se_despide", "otra"] as const;
export type Intencion = (typeof INTENCIONES)[number];
export const CLAVES_FICHA = ["renta", "renta2", "pie", "deudas", "edad", "preaprobacion", "tope_precio"] as const;
export type ClaveFicha = (typeof CLAVES_FICHA)[number];
export const UNIDADES = ["pesos", "uf", "años"] as const;
export type Unidad = (typeof UNIDADES)[number];

export interface DatoFicha { clave: ClaveFicha; valor: number; unidad: Unidad }
export interface Ficha {
  intencion: Intencion;
  datos: DatoFicha[];
  tipo_renta: "contrato" | "boletas" | null;
  compra: "solo" | "dos" | null;
  /** Las claves que la persona dice que corrige («no, son 2,4», «perdón, 2,2»). */
  corrige: ClaveFicha[];
  lugar: string | null;
  dormitorios: number[] | null;
  /** El depto de la pantalla al que se refiere: su número (1 a 3). */
  depto: number | null;
  /** Repite una cifra que Franco acaba de decir (un acuse, no un dato nuevo). */
  eco: boolean;
  /** Dice que compra sin crédito (al contado, cash). */
  al_contado: boolean;
  /** La pregunta que hace, si hace una (para contestarla aparte). */
  pregunta: string | null;
}

/** Una ficha que vino del modelo se acepta solo si calza entera con el esquema; si no, null (y manda el respaldo). */
export function validarFicha(x: unknown): Ficha | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (!INTENCIONES.includes(o.intencion as Intencion)) return null;
  if (!Array.isArray(o.datos) || !Array.isArray(o.corrige)) return null;
  const datos: DatoFicha[] = [];
  for (const d of o.datos as unknown[]) {
    const dd = d as Record<string, unknown>;
    if (!dd || !CLAVES_FICHA.includes(dd.clave as ClaveFicha) || !UNIDADES.includes(dd.unidad as Unidad)) return null;
    if (typeof dd.valor !== "number" || !Number.isFinite(dd.valor) || dd.valor < 0) return null;
    datos.push({ clave: dd.clave as ClaveFicha, valor: dd.valor, unidad: dd.unidad as Unidad });
  }
  const corrige = (o.corrige as unknown[]).filter((k): k is ClaveFicha => CLAVES_FICHA.includes(k as ClaveFicha));
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const tr = o.tipo_renta === "contrato" || o.tipo_renta === "boletas" ? o.tipo_renta : null;
  const compra = o.compra === "solo" || o.compra === "dos" ? o.compra : null;
  const dorm = Array.isArray(o.dormitorios) ? (o.dormitorios as unknown[]).filter((n): n is number => typeof n === "number" && n >= 1 && n <= 5) : null;
  const depto = typeof o.depto === "number" && o.depto >= 1 && o.depto <= 3 ? Math.round(o.depto) : null;
  return { intencion: o.intencion as Intencion, datos, tipo_renta: tr, compra, corrige, lugar: str(o.lugar), dormitorios: dorm?.length ? dorm : null, depto, eco: o.eco === true, al_contado: o.al_contado === true, pregunta: str(o.pregunta) };
}

/** Lo que leyeron las reglas, como ficha (para medir el lector contra el respaldo con la misma vara). */
export function fichaDeClasificacion(c: Clasificacion, frase: string): Ficha {
  const datos: DatoFicha[] = [];
  const d = c.datos;
  if (d.renta != null) datos.push({ clave: "renta", valor: d.renta, unidad: "pesos" });
  if (d.renta2 != null) datos.push({ clave: "renta2", valor: d.renta2, unidad: "pesos" });
  if (d.pieUF != null) datos.push({ clave: "pie", valor: d.pieUF, unidad: "uf" });
  if (d.deudasCLP != null) datos.push({ clave: "deudas", valor: d.deudasCLP, unidad: "pesos" });
  if (d.edad != null) datos.push({ clave: "edad", valor: d.edad, unidad: "años" });
  if (d.preaprobadoUF != null) datos.push({ clave: "preaprobacion", valor: d.preaprobadoUF, unidad: "uf" });
  if (c.filtro?.maxUF != null) datos.push({ clave: "tope_precio", valor: c.filtro.maxUF, unidad: "uf" });
  const pregunta = c.duda ? c.duda.texto : c.temas?.length || c.sobreDepto || c.preguntaZona || c.porQue || c.porQueN || c.sobreTres || c.masBarato || c.pideTope ? frase : null;
  const depto = c.sobreDepto?.n ?? (c.sobreTres && "n" in c.sobreTres ? c.sobreTres.n : undefined) ?? c.invertir?.n ?? c.porQueN ?? null;
  const intencion: Intencion = c.invertir ? "quiere_invertir" : c.cierre ? "se_despide" : c.corrige?.length ? "corrige" : datos.length ? "da_datos"
    : c.si ? "acepta" : c.no ? "rechaza" : c.lugar || c.filtro || c.pideTres || c.verTodos || c.pideTope || c.salirZona ? "pide_ver"
    : pregunta ? "pregunta" : c.eco ? "acusa_recibo" : c.opcion ? "elige_depto" : "otra";
  const corr: Record<string, ClaveFicha> = { renta: "renta", pie: "pie", edad: "edad", deudas: "deudas" };
  return {
    intencion, datos, tipo_renta: d.tipoRenta === "contrato" || d.tipoRenta === "boletas" ? d.tipoRenta : null, compra: d.compra ?? null,
    corrige: (c.corrige ?? []).map((k) => corr[k]).filter((k): k is ClaveFicha => !!k),
    lugar: c.lugar?.nombre ?? (c.barrio ? ("barrio" in c.barrio ? c.barrio.barrio : c.barrio.desconocido) : null) ?? c.lugarFuera?.nombre ?? null, dormitorios: c.filtro?.dormitorios?.length ? c.filtro.dormitorios : null,
    depto, eco: !!c.eco, al_contado: !!c.temas?.includes("contado"), pregunta,
  };
}
