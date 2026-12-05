// La vara del examen del lector: una ficha lee bien si calza con la esperada en lo que el código usa para decidir.
import type { Ficha } from "../../../../src/lib/franco-conversa/base/ficha";

export type X = "x";
export interface DatoEsperado { clave: string; valor: number; unidad: string; opcional?: boolean }
export interface Esperado {
  datos: DatoEsperado[]; lugar: Array<string | null> | X; depto: number | null | X; eco: boolean | X; pregunta: boolean | X;
  intencion: string | null | X; corrige: boolean | X; compra: string | null | X; tipo_renta: string | null; dormitorios: number[] | null; al_contado: boolean;
}

const norm = (s: string | null) => (s == null ? null : s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^(barrio|sector|metro|estacion)\s+/, "").trim());
/** Un monto en la unidad de la ficha, llevado a la del esperado (el pie en pesos se pasa a UF con la UF del examen). */
function enUnidad(d: { valor: number; unidad: string }, unidad: string, uf: number): number {
  if (d.unidad === unidad) return d.valor;
  if (d.unidad === "pesos" && unidad === "uf") return d.valor / uf;
  if (d.unidad === "uf" && unidad === "pesos") return d.valor * uf;
  return d.valor;
}
const cerca = (a: number, b: number) => (b === 0 ? a === 0 : Math.abs(a - b) / Math.abs(b) <= 0.03);

export function puntuar(f: Ficha, e: Esperado, uf: number): string[] {
  const fallas: string[] = [];
  for (const d of e.datos.filter((x) => !x.opcional)) {
    const m = f.datos.find((x) => x.clave === d.clave);
    if (!m) fallas.push(`falta ${d.clave}`);
    else if (!cerca(enUnidad(m, d.unidad, uf), d.valor)) fallas.push(`${d.clave} ${m.valor} ${m.unidad} ≠ ${d.valor}`);
  }
  for (const m of f.datos) {
    const d = e.datos.find((x) => x.clave === m.clave);
    if (!d) fallas.push(`sobra ${m.clave}=${m.valor}`);
    else if (d.opcional && !cerca(enUnidad(m, d.unidad, uf), d.valor)) fallas.push(`${m.clave} ${m.valor} ${m.unidad} ≠ ${d.valor}`);
  }
  if (e.lugar !== "x" && !e.lugar.some((l) => norm(l) === norm(f.lugar) || (l && f.lugar && (norm(f.lugar)!.includes(norm(l)!) || norm(l)!.includes(norm(f.lugar)!))))) fallas.push(`lugar ${f.lugar} ≠ ${e.lugar.join("|")}`);
  if (e.depto !== "x" && f.depto !== e.depto) fallas.push(`depto ${f.depto} ≠ ${e.depto}`);
  if (e.eco !== "x" && f.eco !== e.eco) fallas.push(`eco ${f.eco}`);
  if (e.pregunta !== "x" && (f.pregunta != null) !== e.pregunta) fallas.push(e.pregunta ? "no vio la pregunta" : "vio una pregunta que no hay");
  if (e.intencion && e.intencion !== "x" && f.intencion !== e.intencion) fallas.push(`intención ${f.intencion} ≠ ${e.intencion}`);
  // Un «sí» o una despedida donde no los hay hacen avanzar o cerrar la conversación: eso sí se mide. («no» con una queja o una pregunta
  // al lado no se mide: el código contesta la pregunta antes de tomar el no.)
  if (!e.intencion && (f.intencion === "acepta" || f.intencion === "se_despide")) fallas.push(`intención ${f.intencion} donde no la hay`);
  if (e.corrige !== "x" && (f.corrige.length > 0) !== e.corrige) fallas.push(e.corrige ? "no vio la corrección" : "corrige sin que lo diga");
  if (e.compra !== "x" && (f.compra ?? null) !== (e.compra ?? null)) fallas.push(f.compra && !e.compra ? `compra ${f.compra} sin que lo diga` : `compra ${f.compra} ≠ ${e.compra}`);
  if ((f.tipo_renta ?? null) !== (e.tipo_renta ?? null)) fallas.push(`tipo_renta ${f.tipo_renta} ≠ ${e.tipo_renta}`);
  if (JSON.stringify(f.dormitorios ?? null) !== JSON.stringify(e.dormitorios ?? null)) fallas.push(`dormitorios ${JSON.stringify(f.dormitorios)} ≠ ${JSON.stringify(e.dormitorios)}`);
  if (f.al_contado !== e.al_contado) fallas.push(`al_contado ${f.al_contado}`);
  return fallas;
}
