// ─────────────────────────────────────────────────────────────────────────────
// EL TOPE DE LA CONVERSACIÓN (base, parte 1, 03-dic-2026). La misma regla que la asesoría (src/lib/tope/regla.ts: dividendo ≤ 25 %,
// carga, gastos de un usado, pie según el financiamiento), con lo que falta tomado de SUPUESTOS:
//   · estimado: tiene renta y pie, le falta edad o deudas;
//   · afinado: tiene renta, pie, edad y deudas. El tipo de renta y el financiamiento pueden seguir supuestos: la tarjeta lo dice.
// Puro. Lo fija el tier FRANCO-BASE.
// ─────────────────────────────────────────────────────────────────────────────
import { creditoPorRentaRegla, topesDeCompra, piePctDe, CAMINO_DE_HOY, type TipoRenta, type Financiamiento } from "@/lib/tope/regla";
import { plazoDeEdad } from "@/lib/asesoria/capacidad";
import type { PlazoMascara } from "@/lib/asesoria/aporte";
import { SUPUESTOS, type ClaveSupuesto } from "./supuestos";

/** `renta2CLP`: la renta de quien complementa (0 si «ganamos 4» ya la incluye); su tipo, supuesto con contrato si no lo dijo. */
/** `preaprobadoUF`: el crédito que el banco ya le preaprobó (clientes simulados, ronda 4, decisión de Fabrizio): con él basta el monto,
 *  no se pide la renta. */
/** `plazoAnios`: el plazo que la persona dejó en su perfil desde una simulación del depto (parte 2, 06-dic-2026); sin él, el de la edad. */
export interface PerfilTope { rentaCLP?: number; pieUF?: number; edad?: number; deudasCLP?: number; tipoRenta?: TipoRenta; financiamiento?: Financiamiento; renta2CLP?: number; tipoRenta2?: TipoRenta; preaprobadoUF?: number; plazoAnios?: number }
/** `creditoUF`: lo que prestaría el banco (la tarjeta dice las dos cifras: el crédito y hasta qué precio llega con su pie; Familia 2).
 *  `pre`: el crédito es el de su preaprobación. */
export interface Tope { tipo: "estimado" | "afinado"; uf: number; limita: "pie" | "renta" | "deudas"; plazo: PlazoMascara; supuestos: ClaveSupuesto[]; creditoUF?: number; pre?: boolean }

const abajo10 = (x: number) => Math.max(0, Math.floor(x / 10) * 10);
/** El plazo del universo (30, 25, 20 o 15) para una edad: el de la regla, redondeado hacia abajo a uno de la máscara. */
export function plazoMascara(edad: number | undefined, elegido?: number): PlazoMascara {
  const deEdad = edad == null ? SUPUESTOS.plazoAnios : plazoDeEdad(edad);
  const p = elegido != null && elegido > 0 ? Math.min(deEdad, elegido) : deEdad;
  return p >= 30 ? 30 : p >= 25 ? 25 : p >= 20 ? 20 : 15;
}

/** El tope con lo que hay. null sin renta o sin pie (o con pie 0: los usados piden pie al contado). */
export function calcularTope(p: PerfilTope, cfg: { tasaPct: number; uf: number }, forzar?: { tipoRenta?: TipoRenta }): Tope | null {
  if (p.pieUF == null || p.pieUF <= 0) return null;
  // Con preaprobación, el crédito es ese: la renta ya la miró el banco.
  if (p.preaprobadoUF != null && p.preaprobadoUF > 0) {
    const fin = p.financiamiento ?? (SUPUESTOS.financiamiento as Financiamiento);
    const t = topesDeCompra({ pieUF: p.pieUF, creditoUF: p.preaprobadoUF, camino: CAMINO_DE_HOY, piePct: piePctDe(fin) });
    return { tipo: "afinado", uf: abajo10(t.topeUF), limita: t.limita === "pie" ? "pie" : "renta", plazo: plazoMascara(p.edad, p.plazoAnios), supuestos: [], creditoUF: abajo10(p.preaprobadoUF), pre: true };
  }
  if (p.rentaCLP == null) return null;
  const tipoRenta = forzar?.tipoRenta ?? p.tipoRenta ?? SUPUESTOS.tipoRenta;
  const financiamiento = p.financiamiento ?? (SUPUESTOS.financiamiento as Financiamiento);
  const deudas = p.deudasCLP ?? SUPUESTOS.deudasCLP;
  const plazoEdad = p.edad == null ? SUPUESTOS.plazoAnios : plazoDeEdad(p.edad);
  const plazoRegla = p.plazoAnios != null && p.plazoAnios > 0 ? Math.min(plazoEdad, p.plazoAnios) : plazoEdad;
  // Complementar renta: las dos rentas, cada una con su tipo (el de la segunda, supuesto si no lo dijo).
  const rentas = p.renta2CLP != null && p.renta2CLP > 0 ? [{ rentaCLP: p.rentaCLP, tipoRenta }, { rentaCLP: p.renta2CLP, tipoRenta: p.tipoRenta2 ?? (SUPUESTOS.tipoRenta as TipoRenta) }] : undefined;
  const cr = creditoPorRentaRegla({ rentaCLP: p.rentaCLP, tipoRenta, rentas, otrasCuotasCLP: deudas, plazoAnios: plazoRegla, tasaPct: cfg.tasaPct, uf: cfg.uf });
  const t = topesDeCompra({ pieUF: p.pieUF, creditoUF: cr.creditoUF, camino: CAMINO_DE_HOY, piePct: piePctDe(financiamiento) });
  const supuestos: ClaveSupuesto[] = [];
  if (p.edad == null) supuestos.push("edad");
  if (p.deudasCLP == null) supuestos.push("deudas");
  if (p.tipoRenta == null) supuestos.push("tipoRenta");
  if (p.financiamiento == null) supuestos.push("financiamiento");
  const afinado = p.edad != null && p.deudasCLP != null;
  return {
    tipo: afinado ? "afinado" : "estimado",
    uf: abajo10(cr.creditoUF <= 0 ? 0 : t.topeUF),
    limita: t.limita === "pie" ? "pie" : cr.limitanDeudas ? "deudas" : "renta",
    plazo: plazoMascara(p.edad, p.plazoAnios),
    supuestos,
    // Con el pie como límite, lo que el banco presta para ese precio es el precio menos el pie (clientes simulados, ronda 5: la tarjeta decía
    // «te prestaría UF 2.740» para deptos de hasta UF 2.520, y la duda contestaba UF 1.917; tres cifras para una pregunta).
    creditoUF: abajo10(Math.max(0, t.limita === "pie" ? Math.min(cr.creditoUF, t.topeUF - (p.pieUF ?? 0)) : cr.creditoUF)),
  };
}

/** El pie (con los gastos de la compra) que hace falta para llegar al precio máximo que permite un crédito preaprobado: precio =
 *  crédito ÷ (1 − pie %), y el pie, ese precio × (pie % + gastos %). Para preguntarle si lo tiene (Familia 2). */
export function pieParaPreaprobado(preaprobadoUF: number, financiamiento?: Financiamiento): { pieUF: number; precioUF: number } {
  const t = topesDeCompra({ pieUF: null, creditoUF: preaprobadoUF, camino: CAMINO_DE_HOY, piePct: piePctDe(financiamiento ?? (SUPUESTOS.financiamiento as Financiamiento)) });
  const precio = t.topeUF;
  const g = topesDeCompra({ pieUF: 100, creditoUF: null, camino: CAMINO_DE_HOY, piePct: piePctDe(financiamiento ?? (SUPUESTOS.financiamiento as Financiamiento)) }).topeUF; // UF por cada 100 de pie
  return { pieUF: Math.ceil((precio * 100) / g / 10) * 10, precioUF: abajo10(precio) };
}
