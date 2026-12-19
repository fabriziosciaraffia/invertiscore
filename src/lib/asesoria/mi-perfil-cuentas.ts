// ─────────────────────────────────────────────────────────────────────────────
// LAS CUENTAS DE MI PERFIL DE INVERSIÓN (paso 4 del recorrido, láminas 16, 16a y 16b, 15-dic-2026). Puro: el servidor
// (mi-perfil-servidor.ts) lee la fila, la UF, la tasa y el universo y le pasa todo acá.
//   · El tope, EN VIVO y con la misma función que el mapa y Franco (decisión 4 de Fabrizio): `calcularTope` sobre lo que la conversación
//     sabría de esa fila (`perfilTopeSembrado`). Con una preaprobación aprobada y vigente manda `topeConAprobada`, como hasta hoy.
//   · Las razones de la lámina 16 (el pie y los gastos, el dividendo contra lo que recibe) y «Cómo se calculó» de la 16b salen de la
//     misma regla (src/lib/tope/regla.ts): ninguna cifra se inventa para la página.
//   · «Hoy hay N deptos que convienen … dentro de ese monto»: lo que abre «Ver los deptos que me alcanzan» (Comprar a su plazo, hasta el
//     tope redondeado de la URL, en sus comunas o en todo Santiago; ajuste 2 de la C, 18-dic-2026).
//   · «Los 3 que mejor calzan hoy» se calculan (`elegirTres`), no son los guardados (decisión 6).
//   · «Lo que mejora tu resultado» funciona con montos libres: UF 100 más de pie vuelve a pasar por `calcularTope` (decisión 6).
// Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import { CAMINOS, CAMINO_DE_HOY, cuota, creditoPorRentaRegla, piePctDe, type Financiamiento, type TipoRenta } from "@/lib/tope/regla";
import { calcularTope, plazoMascara, type PerfilTope } from "@/lib/franco-conversa/base/tope";
import { SUPUESTOS } from "@/lib/franco-conversa/base/supuestos";
import { plazoDeEdad, tipoPerfil, type Experiencia, type ObjetivoAsesoria, type TipoPerfil } from "./capacidad";
import { elegirTres, type PerfilTres } from "./tres";
import type { Candidato, PlazoMascara } from "./aporte";
import { FILTROS_GLOBALES, urlDePortal } from "@/lib/explorar/portal";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";
import { RANGOS_AFINAR, RANGOS_PERFIL } from "./mi-perfil-pagina";

export interface Mercado { tasaPct: number; uf: number }

/** El aporte al mes que se puede guardar: sin máximo de producto, solo el tope técnico contra errores de tipeo (paso 6, decisión 2 de la
 *  FASE 0, 18-dic-2026; antes, de $0 a $300.000). El mismo en la vista, el servidor y el chat. */
export const APORTE_MAX_CLP = RANGOS_PERFIL.aporte.max;
export const aporteValido = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= APORTE_MAX_CLP;

/** Los años del crédito con que calcula la regla (la edad, o el supuesto), los mismos de `calcularTope`. */
export function plazoDelCredito(p: PerfilTope): number {
  const deEdad = p.edad == null ? SUPUESTOS.plazoAnios : plazoDeEdad(p.edad);
  return p.plazoAnios != null && p.plazoAnios > 0 ? Math.min(deEdad, p.plazoAnios) : deEdad;
}

export interface CuentasTope {
  topeUF: number;
  /** El plazo del universo (30, 25, 20 o 15): el de las columnas de flujo y Comprar. */
  plazo: PlazoMascara;
  /** Los años del crédito. */
  plazoAnios: number;
  pieUF: number;
  /** Lo que pide el banco de pie para un depto del tope, y los gastos de la compra (lámina 16, la primera razón). */
  pieNecesarioUF: number;
  gastosUF: number;
  /** Lo que recibe al mes (las dos rentas si complementa); null con solo la preaprobación. */
  rentaCLP: number | null;
  /** El dividendo de un depto del tope, con todo su pie: el crédito que usaría. */
  dividendoCLP: number;
  /** El dividendo en % de lo que recibe, y el tope de la regla en % de lo que recibe (25 % con contrato y sin deudas). */
  dividendoPct: number | null;
  topePct: number | null;
  /** Cuánto más al mes si la tasa sube un punto (lámina 16b). */
  subeUnPuntoCLP: number;
}

/** LAS CUENTAS DEL TOPE: el pie y los gastos, el crédito que usa y su dividendo, contra la misma regla del tope. */
export function cuentasDelTope(p: PerfilTope, topeUF: number, m: Mercado): CuentasTope {
  const fin = p.financiamiento ?? (SUPUESTOS.financiamiento as Financiamiento);
  const f = piePctDe(fin) / 100, g = CAMINOS[CAMINO_DE_HOY].gastosPct / 100;
  const pieUF = Math.max(0, p.pieUF ?? 0);
  const plazoAnios = plazoDelCredito(p);
  // El crédito que usaría para un depto del tope: el precio y los gastos, menos todo su pie (si le sobra pie, pide menos).
  const creditoUF = Math.max(0, topeUF * (1 + g) - pieUF);
  const div = cuota(creditoUF * m.uf, m.tasaPct, plazoAnios);
  const renta = p.rentaCLP != null ? p.rentaCLP + (p.renta2CLP ?? 0) : null;
  const tipoRenta: TipoRenta = p.tipoRenta ?? (SUPUESTOS.tipoRenta as TipoRenta);
  const rentas = p.rentaCLP != null && p.renta2CLP != null && p.renta2CLP > 0
    ? [{ rentaCLP: p.rentaCLP, tipoRenta }, { rentaCLP: p.renta2CLP, tipoRenta: p.tipoRenta2 ?? (SUPUESTOS.tipoRenta as TipoRenta) }] : undefined;
  const cr = p.rentaCLP != null
    ? creditoPorRentaRegla({ rentaCLP: p.rentaCLP, tipoRenta, rentas, otrasCuotasCLP: p.deudasCLP ?? SUPUESTOS.deudasCLP, plazoAnios, tasaPct: m.tasaPct, uf: m.uf })
    : null;
  return {
    topeUF, plazo: plazoMascara(p.edad, p.plazoAnios), plazoAnios, pieUF,
    pieNecesarioUF: Math.round(topeUF * f), gastosUF: Math.round(topeUF * g),
    rentaCLP: renta,
    dividendoCLP: Math.round(div),
    dividendoPct: renta && renta > 0 ? Math.round((div / renta) * 100) : null,
    topePct: renta && renta > 0 && cr ? Math.round((cr.cuotaMaxCLP / renta) * 100) : null,
    subeUnPuntoCLP: Math.round(cuota(creditoUF * m.uf, m.tasaPct + 1, plazoAnios) - div),
  };
}

/** «Hoy hay N deptos que convienen … dentro de ese monto»: lo que deja ver el mapa que abre «Ver los deptos que me alcanzan» (ajuste 2 de
 *  la C, 18-dic-2026): Comprar a su plazo y el precio hasta el tope REDONDEADO, que es lo que lleva la URL (`ufMax`) y lo que filtra el
 *  mapa (`pasaFiltros`: precio ≤ ufMax). Las comunas las filtra quien llama. Lo fija el tier MI-PERFIL §14.2. */
export function dentroDelTope(universo: readonly Candidato[], topeUF: number, plazo: PlazoMascara): number {
  const max = Math.round(topeUF);
  return universo.filter((c) => c.comprar[plazo] && c.precioUF <= max).length;
}
/** Las comunas de su perfil que tiene el mapa (COMUNAS_DISPONIBLES), sin repetir: las que lleva el botón. */
export const comunasDelMapa = (comunas: readonly string[]): string[] => Array.from(new Set(comunas.filter((c) => (COMUNAS_DISPONIBLES as readonly string[]).includes(c))));

/** EL PRECIO MÁS BAJO QUE CONVIENE («Los deptos que convienen parten en UF Y», lámina 22e; decisión 11 de la FASE 0): el más barato con
 *  Comprar a su plazo en sus comunas; si ahí no hay ninguno, en todo el mapa, diciéndolo (`sinEnComunas`). null sin ninguno. */
export function desdeQueConviene(universo: readonly Candidato[], plazo: PlazoMascara, comunas: readonly string[]): { precioUF: number; alcance: "comunas" | "mapa"; sinEnComunas: boolean } | null {
  const min = (xs: readonly Candidato[]) => xs.reduce<number | null>((m, c) => (c.comprar[plazo] && (m == null || c.precioUF < m) ? c.precioUF : m), null);
  if (comunas.length) {
    const enSus = min(universo.filter((c) => comunas.includes(c.comuna)));
    if (enSus != null) return { precioUF: enSus, alcance: "comunas", sinEnComunas: false };
  }
  const todo = min(universo);
  return todo == null ? null : { precioUF: todo, alcance: "mapa", sinEnComunas: comunas.length > 0 };
}

/** «Ver los deptos que me alcanzan»: el mapa con su tope, su plazo REAL (corrección 6 de Fabrizio, 15-dic-2026: no se cambia a 30) y solo
 *  los Comprar. Con las comunas de su perfil, solo esas (opción «c» del recálculo, 15-dic-2026): con un plazo que la noche no evalúa, el
 *  mapa recalcula sus comunas y no las 25. Solo las del mapa (COMUNAS_DISPONIBLES), sin repetir. */
export function urlLosQueAlcanzan(topeUF: number, plazo: PlazoMascara, comunas: readonly string[] = []): string {
  const q = urlDePortal({ ...FILTROS_GLOBALES, ufMax: Math.round(topeUF), plazo, comunas: comunasDelMapa(comunas) });
  return `/explorar?${q ? `${q}&` : ""}solo=1`;
}

/** LOS 3 QUE MEJOR CALZAN HOY (decisión 6): la misma elección del chat, con su tope de hoy, su plazo, su aporte (sin aporte, sin límite)
 *  y sus comunas. */
export function tresQueCalzan(universo: readonly Candidato[], p: Omit<PerfilTres, "aporte"> & { aporte: number | null }): Candidato[] {
  return tresConPorQue(universo, p).map((e) => e.c);
}
/** Los mismos 3, con por qué está cada uno (la frase «¿Te explico por qué estos tres?», parte D). */
export function tresConPorQue(universo: readonly Candidato[], p: Omit<PerfilTres, "aporte"> & { aporte: number | null }) {
  return elegirTres(universo, { ...p, aporte: p.aporte ?? Number.MAX_SAFE_INTEGER });
}

// «Lo que hoy no te conviene» y «Lo que mejora tu resultado» (láminas 16a y 16b) salieron con el paso 6 (láminas 22 a 22e, 18-dic-2026,
// decisión de Fabrizio: H e I fuera). La pregunta de cuánto cambia con más pie queda en la frase de Franco junto al tope (parte D).

/** El tope con la regla de la conversación (sin preaprobación aprobada): el mismo `calcularTope` que el mapa y Franco. */
export const topeDeConversacion = (p: PerfilTope, m: Mercado): number | null => calcularTope(p, m)?.uf ?? null;

// ── LO QUE LA PÁGINA GUARDA (decisiones 2 y 3; paso 5, Afinar) ────────────────
// Las hojas de «Tu perfil» (paso 6, parte B, 18-dic-2026): la experiencia, dónde busca (sus comunas del mapa o donde convenga), lo que
// recibe con su tipo de renta (el tipo va en la misma hoja: decisión 6), el pie en UF y la preaprobación.
export type PedidoMiPerfil =
  | { aporte: number } | { tipoRenta: TipoRenta }
  | { deudas: number } | { renta2: number; tipoRenta2: TipoRenta } | { compraSolo: true } | { edad: number }
  | { experiencia: Experiencia } | { donde: "convenga" } | { donde: "comuna"; comunas: string[] }
  | { renta: number; tipoRenta: TipoRenta } | { pie: number } | { preaprobado: "tengo" | "tramite" | "no" }
  /** «Avísame cuando me alcance» (parte E, 19-dic-2026): true lo pide, false es «Dejar de recibirlos». */
  | { avisar: boolean };
const TIPOS_RENTA: readonly TipoRenta[] = ["contrato", "boletas", "ambas"];
const EXPERIENCIAS: readonly Experiencia[] = ["primera", "uno", "varios"];
const entero = (x: unknown, r: { min: number; max: number }): x is number => typeof x === "number" && Number.isInteger(x) && x >= r.min && x <= r.max;
/** El pedido de la página, validado. Una cosa a la vez (con la segunda renta, su monto y su tipo juntos); lo demás, null. */
export function pedidoMiPerfil(x: unknown): PedidoMiPerfil | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  const k = Object.keys(o).sort().join(",");
  if (k === "aporte") return aporteValido(o.aporte) ? { aporte: o.aporte } : null;
  if (k === "tipoRenta") return TIPOS_RENTA.includes(o.tipoRenta as TipoRenta) ? { tipoRenta: o.tipoRenta as TipoRenta } : null;
  if (k === "deudas") return entero(o.deudas, RANGOS_AFINAR.deudas) ? { deudas: o.deudas } : null;
  if (k === "edad") return entero(o.edad, RANGOS_AFINAR.edad) ? { edad: o.edad } : null;
  if (k === "compraSolo") return o.compraSolo === true ? { compraSolo: true } : null;
  if (k === "experiencia") return EXPERIENCIAS.includes(o.experiencia as Experiencia) ? { experiencia: o.experiencia as Experiencia } : null;
  if (k === "donde") return o.donde === "convenga" ? { donde: "convenga" } : null;
  if (k === "comunas,donde") {
    if (o.donde !== "comuna" || !Array.isArray(o.comunas)) return null;
    const comunas = Array.from(new Set(o.comunas));
    return comunas.length > 0 && comunas.every((c) => typeof c === "string" && (COMUNAS_DISPONIBLES as readonly string[]).includes(c)) ? { donde: "comuna", comunas: comunas as string[] } : null;
  }
  if (k === "renta,tipoRenta") return entero(o.renta, RANGOS_PERFIL.renta) && TIPOS_RENTA.includes(o.tipoRenta as TipoRenta) ? { renta: o.renta, tipoRenta: o.tipoRenta as TipoRenta } : null;
  if (k === "pie") return entero(o.pie, RANGOS_PERFIL.pie) ? { pie: o.pie } : null;
  if (k === "preaprobado") return o.preaprobado === "tengo" || o.preaprobado === "tramite" || o.preaprobado === "no" ? { preaprobado: o.preaprobado } : null;
  if (k === "renta2,tipoRenta2") return entero(o.renta2, RANGOS_AFINAR.renta2) && TIPOS_RENTA.includes(o.tipoRenta2 as TipoRenta) ? { renta2: o.renta2, tipoRenta2: o.tipoRenta2 as TipoRenta } : null;
  if (k === "avisar") return typeof o.avisar === "boolean" ? { avisar: o.avisar } : null;
  return null;
}

// ── AFINAR MI PERFIL (paso 5, lámina 16b, 15-dic-2026) ───────────────────────
// Tres tarjetas: deudas, complementar renta y edad (la antigüedad laboral quedó fuera: ninguna regla la usa). Decisiones de Fabrizio:
//   · la línea chica no promete: antes de responder dice qué dato es y para qué sirve; después, el efecto real con su cifra, medido con
//     la MISMA cuenta que dio el tope de hoy (`topeCon`), con el dato contra sin él: «Tu tope baja de UF X a UF Y», «sube de UF X a UF Y»
//     o «no cambia» (el «de dónde» lo pidió Fabrizio al aprobar el paso 5, 15-dic-2026: `desdeUF` es el tope sin el dato);
//   · la edad es la exacta, y el plazo sale de ella; con solo el rango (perfiles de antes), la que supone la regla y lo dice.
export type EfectoAfinar = { k: "baja" | "sube" | "igual" | "cero"; topeUF: number; desdeUF: number };
export interface Afinar {
  deudas: { valor: number | null; efecto: EfectoAfinar | null };
  renta2: { valor: { rentaCLP: number; tipo: TipoRenta | null } | "solo" | null; efecto: EfectoAfinar | null };
  /** `supuesta`: la edad que la regla supone por el rango guardado, cuando no hay la exacta. */
  edad: { valor: number | null; supuesta: number | null; efecto: EfectoAfinar | null };
}
/** El efecto de un dato: el tope con él contra el tope sin él (null si alguno no se puede calcular). «cero»: con el dato el banco no presta
 *  y sin él sí (revisión con sesión del 15-dic-2026: con $1.200.000 de deudas la tarjeta volvía a la línea neutra, como si no supiera). */
export function efectoDe(con: number | null, sin: number | null): EfectoAfinar | null {
  if (con != null && con <= 0 && sin != null && sin > 0) return { k: "cero", topeUF: 0, desdeUF: sin };
  if (con == null || sin == null || !(con > 0) || !(sin > 0)) return null;
  return { k: con < sin ? "baja" : con > sin ? "sube" : "igual", topeUF: con, desdeUF: sin };
}
const RANGO_A_EDAD: Record<string, number> = { hasta_39: 39, "40_49": 49, "50_54": 54, "55_mas": 59 };
/** Lo que dicen las tres tarjetas. `pt`: lo que la conversación sabría de la fila (perfilTopeSembrado); `topeCon`: la cuenta del tope de
 *  hoy (con una preaprobación aprobada, la suya). */
export function afinarDe(f: Record<string, unknown>, pt: PerfilTope, topeCon: (p: PerfilTope) => number | null): Afinar {
  const sup = (f.tope_supuestos ?? {}) as { compra?: unknown; chips?: { montos?: { edad?: unknown } } };
  const exacta = typeof sup.chips?.montos?.edad === "number" ? (sup.chips.montos.edad as number) : null;
  const hoy = topeCon(pt);
  const sin = (p: PerfilTope) => efectoDe(hoy, topeCon(p));
  const deudas = pt.deudasCLP ?? null;
  const renta2: Afinar["renta2"]["valor"] = pt.renta2CLP != null ? { rentaCLP: pt.renta2CLP, tipo: pt.tipoRenta2 ?? null } : sup.compra === "solo" ? "solo" : null;
  return {
    deudas: { valor: deudas, efecto: deudas == null ? null : sin({ ...pt, deudasCLP: undefined }) },
    renta2: { valor: renta2, efecto: renta2 == null ? null : sin({ ...pt, renta2CLP: undefined, tipoRenta2: undefined }) },
    edad: {
      valor: exacta,
      supuesta: exacta == null && typeof f.rango_edad === "string" ? RANGO_A_EDAD[f.rango_edad] ?? null : null,
      efecto: exacta == null ? null : sin({ ...pt, edad: undefined }),
    },
  };
}
/** Lo que queda pendiente después de guardar el aporte: sale «aporte» de la lista de la conversación (perfil-guardado.ts). */
export const pendientesSinAporte = (sup: unknown): Record<string, unknown> => {
  const s = { ...((sup && typeof sup === "object" ? sup : {}) as Record<string, unknown>) };
  if (Array.isArray(s.pendientes)) s.pendientes = (s.pendientes as unknown[]).filter((k) => k !== "aporte");
  return s;
};

/** EL TIPO DE PERFIL QUE SE MUESTRA (decisión de Fabrizio, 15-dic-2026): la regla de siempre (`tipoPerfil`), pero el chip sale solo si
 *  la persona ya respondió su objetivo, o si es Primer paso (que depende solo de la experiencia). La conversación nueva guarda el
 *  objetivo «ambas» por defecto y lo deja en `tope_supuestos.pendientes`: con la regla pelada, toda cuenta saldría «Equilibrado» por un
 *  dato que nadie dijo. Sin experiencia guardada, no hay chip. Lo fija el tier MI-PERFIL. */
export function tipoPerfilVisible(f: Record<string, unknown> | null): TipoPerfil | null {
  if (!f) return null;
  const e = f.experiencia;
  if (e !== "primera" && e !== "uno" && e !== "varios") return null;
  if (e === "primera") return "primer_paso";
  const sup = (f.tope_supuestos ?? null) as { pendientes?: unknown } | null;
  const pendiente = Array.isArray(sup?.pendientes) && (sup!.pendientes as unknown[]).includes("objetivo");
  const o = f.objetivo;
  if (pendiente || (o !== "arriendo" && o !== "plusvalia" && o !== "ambas" && o !== "no_se")) return null;
  return tipoPerfil(e as Experiencia, o as ObjetivoAsesoria);
}
