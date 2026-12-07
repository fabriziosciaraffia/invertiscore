// ─────────────────────────────────────────────────────────────────────────────
// EL MOTOR DE LA SIMULACIÓN (Franco dentro del depto, parte 2, 06-dic-2026). Arma el `MotorSim` con el MISMO motor que dibuja la
// pantalla, sin tocar la base: en el informe, recomputeResultsForLegacy con la UF congelada, la mediana del snapshot y la fecha de
// creación (resultadosDelInforme); en Mis deptos, los datos fijos de la ficha (la sonda para lo que queda al mes y el cap rate bruto,
// como cifrasAPrecio). El «antes» es la pantalla; cada corrida con cambios se escribe con los mismos formatos. Lo usan la ruta (por
// datosDelDepto) y el tier FRANCO-DEPTO §7, que compara cada cifra del «después» con el motor corrido directo.
// ─────────────────────────────────────────────────────────────────────────────
import type { AnalisisInput, FullAnalysisResult, Veredicto } from "@/lib/types";
import { readVeredicto } from "@/lib/results-helpers";
import { recomputeResultsForLegacy } from "@/lib/analysis/recompute-results-for-legacy";
import { puntajeDe } from "@/lib/analysis/resultados-del-informe";
import { sondaConPatch } from "@/lib/analysis";
import { capRatePct } from "@/lib/explorar/explorar";
import type { CifrasDepto } from "@/lib/invierte-v2/cifras";
import { deptoDeMisDeptos, deptoDelInforme } from "./depto-abierto";
import type { CorridaSim, MotorSim, SubsidioBase } from "./simular";
import { rangoArriendoDe } from "./rango-arriendo";

type ArgsInforme = Omit<Parameters<typeof deptoDelInforme>[0], "results" | "input" | "veredicto">;

const subsidioDe = (r: FullAnalysisResult | null | undefined): SubsidioBase | null => {
  const st = r?.metrics?.subsidioTasa;
  return st ? { califica: !!st.califica, tasaConSubsidio: st.tasaConSubsidio, aplicado: !!st.aplicado } : null;
};

/** El informe: la misma corrida que resultadosDelInforme (sin el veredicto guardado, que es solo del «antes»). */
export function motorDelInforme(p: { input: AnalisisInput; results: FullAnalysisResult; ufFrozen: number; medianaComuna: unknown; asOf: Date; args: ArgsInforme }): MotorSim {
  const correr = (inp: AnalisisInput): CorridaSim => {
    const r = recomputeResultsForLegacy(inp, p.ufFrozen, p.medianaComuna as never, p.asOf);
    const v = (readVeredicto(r) || null) as Veredicto | null;
    return { depto: deptoDelInforme({ ...p.args, results: r, input: inp, veredicto: v }), veredicto: v, score: puntajeDe(r) };
  };
  const publicadoUF = Number((p.input.origenAviso as { precioNegociado?: { publicadoUF?: number } } | undefined)?.precioNegociado?.publicadoUF) || p.input.precio;
  // Parte 4b: el rango del arriendo, de los comparables del informe (rango-arriendo.ts).
  return { input: p.input, publicadoUF, uf: p.ufFrozen, subsidio: subsidioDe(p.results), base: correr(p.input), correr, rangoArriendo: rangoArriendoDe(p.input) };
}

/** Mis deptos: los datos fijos de la ficha, al precio publicado. */
export function motorDeMisDeptos(p: { input: AnalisisInput; results: FullAnalysisResult; motor: { cuerpo: unknown; uf: number; mediana: unknown; asOf: string };
  avisoId: string; lugar: string; pocosComparables: boolean }): MotorSim {
  const mf = p.motor;
  const correr = (inp: AnalisisInput): CorridaSim => {
    const r = recomputeResultsForLegacy(inp, mf.uf, mf.mediana as never, new Date(mf.asOf));
    const patch = { precio: inp.precio, piePct: inp.piePct, plazoCredito: inp.plazoCredito, tasaInteres: inp.tasaInteres, arriendo: inp.arriendo };
    const s = sondaConPatch(mf.cuerpo as never, mf.uf, mf.mediana as never, new Date(mf.asOf), patch as never);
    const f = s.metricas?.flujoMensual;
    const cifras: CifrasDepto = { publicadoUF: inp.precio, arriendoCLP: inp.arriendo, capRatePct: capRatePct(inp.arriendo, inp.precio, mf.uf), flujoCLP: f != null && Number.isFinite(f) ? Math.round(f) : null, pocosComparables: p.pocosComparables };
    const v = (readVeredicto(r) || null) as Veredicto | null;
    return { depto: deptoDeMisDeptos({ avisoId: p.avisoId, cifras, veredicto: v, score: puntajeDe(r), lugar: p.lugar, loQueVe: [], motor: { results: r, input: inp } }), veredicto: v, score: puntajeDe(r) };
  };
  return { input: p.input, publicadoUF: p.input.precio, uf: mf.uf, subsidio: subsidioDe(p.results), base: correr(p.input), correr, rangoArriendo: rangoArriendoDe(p.input) };
}
