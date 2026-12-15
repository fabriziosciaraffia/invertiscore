// ─────────────────────────────────────────────────────────────────────────────
// LAS CUENTAS DE MI PERFIL DE INVERSIÓN (paso 4 del recorrido, láminas 16, 16a y 16b, 17-dic-2026). Puro: el servidor
// (mi-perfil-servidor.ts) lee la fila, la UF, la tasa y el universo y le pasa todo acá.
//   · El tope, EN VIVO y con la misma función que el mapa y Franco (decisión 4 de Fabrizio): `calcularTope` sobre lo que la conversación
//     sabría de esa fila (`perfilTopeSembrado`). Con una preaprobación aprobada y vigente manda `topeConAprobada`, como hasta hoy.
//   · Las razones de la lámina 16 (el pie y los gastos, el dividendo contra lo que recibe) y «Cómo se calculó» de la 16b salen de la
//     misma regla (src/lib/tope/regla.ts): ninguna cifra se inventa para la página.
//   · «N deptos que convienen están dentro de ese monto»: el mismo conteo que Franco (`medirZona`, Comprar a su plazo y bajo el tope).
//   · «Los 3 que mejor calzan hoy» se calculan (`elegirTres`), no son los guardados (decisión 6).
//   · «Lo que mejora tu resultado» funciona con montos libres: UF 100 más de pie vuelve a pasar por `calcularTope` (decisión 6).
// Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import { CAMINOS, CAMINO_DE_HOY, cuota, creditoPorRentaRegla, piePctDe, type Financiamiento, type TipoRenta } from "@/lib/tope/regla";
import { calcularTope, plazoMascara, type PerfilTope } from "@/lib/franco-conversa/base/tope";
import { SUPUESTOS } from "@/lib/franco-conversa/base/supuestos";
import { medirZona } from "@/lib/franco-conversa/base/zona";
import { plazoDeEdad, tipoPerfil, type Experiencia, type ObjetivoAsesoria, type TipoPerfil } from "./capacidad";
import { capRate, elegirTres, type PerfilTres } from "./tres";
import type { Candidato, PlazoMascara } from "./aporte";
import { FILTROS_GLOBALES, urlDePortal } from "@/lib/explorar/portal";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";

export interface Mercado { tasaPct: number; uf: number }

/** El aporte al mes que se puede guardar desde la página: de $0 a $300.000, como el campo del chat (decisión 2). */
export const APORTE_MAX_CLP = 300_000;
export const aporteValido = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= APORTE_MAX_CLP;
/** Más pie para «Lo que mejora tu resultado» (la lámina 16b: «UF 100 más de pie»). */
export const MAS_PIE_UF = 100;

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

/** «N deptos que convienen están dentro de ese monto»: el mismo conteo de Franco (Comprar a su plazo y precio bajo el tope). */
export function dentroDelTope(universo: readonly Candidato[], topeUF: number, plazo: PlazoMascara, m: Mercado): number {
  return medirZona(universo, null, { topeUF, plazo }, {}, m.uf).leAlcanzan ?? 0;
}

/** «Ver los deptos que me alcanzan»: el mapa con su tope, su plazo REAL (corrección 6 de Fabrizio, 17-dic-2026: no se cambia a 30) y solo
 *  los Comprar. Con las comunas de su perfil, solo esas (opción «c» del recálculo, 18-dic-2026): con un plazo que la noche no evalúa, el
 *  mapa recalcula sus comunas y no las 25. Solo las del mapa (COMUNAS_DISPONIBLES), sin repetir. */
export function urlLosQueAlcanzan(topeUF: number, plazo: PlazoMascara, comunas: readonly string[] = []): string {
  const delMapa = Array.from(new Set(comunas.filter((c) => (COMUNAS_DISPONIBLES as readonly string[]).includes(c))));
  const q = urlDePortal({ ...FILTROS_GLOBALES, ufMax: Math.round(topeUF), plazo, comunas: delMapa });
  return `/explorar?${q ? `${q}&` : ""}solo=1`;
}

/** LOS 3 QUE MEJOR CALZAN HOY (decisión 6): la misma elección del chat, con su tope de hoy, su plazo, su aporte (sin aporte, sin límite)
 *  y sus comunas. */
export function tresQueCalzan(universo: readonly Candidato[], p: Omit<PerfilTres, "aporte"> & { aporte: number | null }): Candidato[] {
  return elegirTres(universo, { ...p, aporte: p.aporte ?? Number.MAX_SAFE_INTEGER }).map((e) => e.c);
}

// ── LO QUE HOY NO TE CONVIENE (lámina 16a) ──────────────────────────────────
/** Cuántos deptos tiene que haber detrás de un ejemplo para que sea un ejemplo y no un caso. */
export const MIN_EJEMPLO = 10;
/** El ejemplo caro: los deptos que pasan su tope hasta 40 % más arriba. */
export const SOBRE_TOPE_MAX = 1.4;

export type NoConviene =
  | { k: "caro"; precioUF: number; poneCLP: number; aporte: number | null; topeUF: number }
  | { k: "rinde"; dormitorios: number; comuna: string; rindePct: number };

const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

/** Los dos ejemplos de la lámina, solo cuando son verdad con los deptos de hoy:
 *   · el caro: la mediana de los que pasan su tope (hasta 40 % arriba) y lo que pondría al mes con ellos, a su plazo;
 *   · el que rinde menos que su crédito: la comuna y tipología, bajo su tope, con la mediana de arriendo al año sobre el precio más
 *     baja, si queda por debajo de la tasa. */
export function noConvieneHoy(universo: readonly Candidato[], p: { topeUF: number; plazo: PlazoMascara; aporte: number | null }, m: Mercado): NoConviene[] {
  const out: NoConviene[] = [];
  const caros = universo.filter((c) => c.precioUF > p.topeUF && c.precioUF <= p.topeUF * SOBRE_TOPE_MAX && c.flujo[p.plazo] != null);
  if (caros.length >= MIN_EJEMPLO) {
    const pone = -mediana(caros.map((c) => c.flujo[p.plazo]!));
    out.push({ k: "caro", precioUF: Math.round(mediana(caros.map((c) => c.precioUF)) / 100) * 100, poneCLP: Math.max(0, Math.round(pone / 1000) * 1000), aporte: p.aporte, topeUF: p.topeUF });
  }
  const grupos = new Map<string, { comuna: string; dormitorios: number; caps: number[] }>();
  for (const c of universo) {
    if (c.precioUF > p.topeUF) continue;
    const k = capRate(c, m.uf);
    if (k == null) continue;
    const clave = `${c.comuna}|${c.dormitorios}`;
    const gr = grupos.get(clave) ?? { comuna: c.comuna, dormitorios: c.dormitorios, caps: [] };
    gr.caps.push(k);
    grupos.set(clave, gr);
  }
  const bajos = Array.from(grupos.values()).filter((gr) => gr.caps.length >= MIN_EJEMPLO)
    .map((gr) => ({ ...gr, pct: Math.round(mediana(gr.caps) * 1000) / 10 }))
    .filter((gr) => gr.pct < m.tasaPct)
    .sort((a, b) => a.pct - b.pct || (a.comuna < b.comuna ? -1 : 1));
  if (bajos[0]) out.push({ k: "rinde", dormitorios: bajos[0].dormitorios, comuna: bajos[0].comuna, rindePct: bajos[0].pct });
  return out;
}

// ── LO QUE MEJORA TU RESULTADO (lámina 16b) ─────────────────────────────────
export type Mejora = { k: "pie"; masUF: number; deptos: number; topeUF: number } | { k: "preaprobacion" };

/** Con montos libres (decisión 6): UF 100 más de pie pasa otra vez por la regla del tope (`topeCon`, la misma que dio el de hoy) y se
 *  cuentan los deptos que suma; sin deptos de más, el tope nuevo. Una preaprobación, si no la tiene. */
export function mejoras(p: { universo: readonly Candidato[]; topeUF: number; plazo: PlazoMascara; topeCon: (pieUF: number) => number | null; pieUF: number; preaprobado: "tengo" | "tramite" | "no" }, m: Mercado): Mejora[] {
  const out: Mejora[] = [];
  const otro = p.topeCon(p.pieUF + MAS_PIE_UF);
  if (otro != null && otro > p.topeUF) {
    const mas = dentroDelTope(p.universo, otro, p.plazo, m) - dentroDelTope(p.universo, p.topeUF, p.plazo, m);
    out.push({ k: "pie", masUF: MAS_PIE_UF, deptos: Math.max(0, mas), topeUF: otro });
  }
  if (p.preaprobado !== "tengo") out.push({ k: "preaprobacion" });
  return out;
}

/** El tope con la regla de la conversación (sin preaprobación aprobada): el mismo `calcularTope` que el mapa y Franco. */
export const topeDeConversacion = (p: PerfilTope, m: Mercado): number | null => calcularTope(p, m)?.uf ?? null;

// ── LO QUE LA PÁGINA GUARDA (decisiones 2 y 3) ──────────────────────────────
export type PedidoMiPerfil = { aporte: number } | { tipoRenta: TipoRenta };
const TIPOS_RENTA: readonly TipoRenta[] = ["contrato", "boletas", "ambas"];
/** El pedido de la página, validado: el aporte entero de $0 a $300.000, o el tipo de renta. Una cosa a la vez; lo demás, null. */
export function pedidoMiPerfil(x: unknown): PedidoMiPerfil | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const conAporte = "aporte" in o, conTipo = "tipoRenta" in o;
  if (conAporte === conTipo) return null;
  if (conAporte) return aporteValido(o.aporte) ? { aporte: o.aporte } : null;
  return TIPOS_RENTA.includes(o.tipoRenta as TipoRenta) ? { tipoRenta: o.tipoRenta as TipoRenta } : null;
}
/** Lo que queda pendiente después de guardar el aporte: sale «aporte» de la lista de la conversación (perfil-guardado.ts). */
export const pendientesSinAporte = (sup: unknown): Record<string, unknown> => {
  const s = { ...((sup && typeof sup === "object" ? sup : {}) as Record<string, unknown>) };
  if (Array.isArray(s.pendientes)) s.pendientes = (s.pendientes as unknown[]).filter((k) => k !== "aporte");
  return s;
};

/** EL TIPO DE PERFIL QUE SE MUESTRA (decisión de Fabrizio, 17-dic-2026): la regla de siempre (`tipoPerfil`), pero el chip sale solo si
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
