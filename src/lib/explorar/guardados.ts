// ─────────────────────────────────────────────────────────────────────────────
// LOS GUARDADOS EN EL DASHBOARD (28-oct-2026, goal «Explorar como portal»): los deptos que la persona guardó con el corazón
// en Explorar aparecen en el dashboard en una fila plegada «Guardados», con «Comparar» para los que marque (de 2 a 4,
// lado a lado). La parte pura: cada depto en una fila y la tabla de la comparación, con los supuestos de la vista global
// (el financiamiento por defecto, arriendo tradicional: el número de anoche). La lectura vive en guardados-servidor.ts.
// ─────────────────────────────────────────────────────────────────────────────
import { lineaDepto, type CondicionDepto } from "@/lib/guia/linea-depto";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { aMilesMes, capRatePct, flujoConRotulo, pctUno, ufPorM2 } from "./explorar";
import { urlDePortal, FILTROS_GLOBALES } from "./portal";
import { PIE_POR_DEFECTO, PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import type { ResumenInforme } from "@/lib/informe-propio";
import { precioBajoRadio, PRECIO_BAJO_RADIO_COPY, type VentaRadio } from "@/lib/avisos/precio-bajo-radio";
import { RINDE_BRUTO } from "@/lib/vocabulario";

export interface DeptoGuardado {
  avisoId: string;
  comuna: string;
  m2: number;
  tipologia: string | null;
  condicion?: CondicionDepto;
  precioUF: number | null;
  veredicto: string | null;
  score: number | null;
  flujo: number | null;
  arriendo: number | null;
  /** El aviso sigue publicado y activo (si no, la fila lo dice y no se compara). */
  activo: boolean;
  /** Su informe, si ya lo analizó. */
  informeId: string | null;
  /** Lo que dice ese informe (05-nov-2026, lib/informe-propio.ts): la fila de un analizado lo dice a él, no a la noche. */
  resumen?: ResumenInforme | null;
  /** EL PRECIO POR REVISAR (11-dic-2026, decisión de Fabrizio; avisos/precio-bajo-radio.ts): el aviso lleva la marca de precio bajo el
   *  radio (salió del mapa). La fila dice «Precio por revisar» en vez del veredicto, y sin el flujo ni el rinde, que salen del mismo precio. */
  porRevisar?: true;
}

/** Lo que la lectura trae de cada guardado (guardados-servidor.ts): el aviso y su evaluación de la noche, si la tiene. */
export interface FilasGuardado {
  avisoId: string; comuna: string; m2: number; tipologia: string | null; condicion?: CondicionDepto | null; activo: boolean;
  informeId: string | null; resumen: ResumenInforme | null;
  evaluacion: { precioUF: number | null; veredicto: string | null; score: number | null; flujo: number | null; arriendo: number | null; venta?: VentaRadio | null } | null;
}

/** Cada guardado en su fila, con las cifras de la noche (puro: lo usan la lectura y el banco). */
export function guardadoDeFilas(f: FilasGuardado): DeptoGuardado {
  const e = f.evaluacion;
  return {
    avisoId: f.avisoId, comuna: f.comuna, m2: f.m2, tipologia: f.tipologia,
    ...(f.condicion ? { condicion: f.condicion } : {}),
    precioUF: e?.precioUF != null ? Math.round(e.precioUF) : null,
    veredicto: e?.veredicto ?? null, score: e?.score ?? null, flujo: e?.flujo ?? null,
    arriendo: e?.arriendo != null && e.arriendo > 0 ? e.arriendo : null,
    activo: f.activo, informeId: f.informeId, resumen: f.resumen,
    ...(e && precioBajoRadio(e.precioUF, f.m2, e.venta) ? { porRevisar: true as const } : {}),
  };
}

export const COMPARAR_MIN_GUARDADOS = 2;
export const COMPARAR_MAX_GUARDADOS = 4;

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

export const GUARDADOS_COPY = {
  titulo: "Guardados",
  sub: `Con pie ${PIE_POR_DEFECTO} % y ${PLAZO_POR_DEFECTO} años, arriendo tradicional`,
  comparar: (n: number) => (n >= COMPARAR_MIN_GUARDADOS ? `Comparar ${n}` : "Comparar"),
  marca: `Marca de ${COMPARAR_MIN_GUARDADOS} a ${COMPARAR_MAX_GUARDADOS} para compararlos.`,
  verEnMapa: "Ver en el mapa",
  verInforme: "Ver detalles",
  quitar: "Quitar",
  yaNo: "Ya no está publicado",
  cerrarComparacion: "Cerrar la comparación",
} as const;

/** El depto en el mapa de Explorar: la vista global con su tarjeta abierta. */
export const hrefEnMapa = (avisoId: string): string => {
  const q = urlDePortal(FILTROS_GLOBALES);
  return `/explorar?${q ? `${q}&` : ""}a=${encodeURIComponent(avisoId)}`;
};

/** «Comprar · 84 · Te sobran al mes +$142.000»: la segunda línea de la fila. */
export function lineaGuardado(d: DeptoGuardado): string {
  if (!d.activo) return GUARDADOS_COPY.yaNo;
  if (d.porRevisar) return PRECIO_BAJO_RADIO_COPY.porRevisar;
  const v = d.veredicto ? `${etiquetaVeredicto(d.veredicto, "frase")}${d.score != null ? ` · ${d.score}` : ""}` : null;
  // El monto con su rótulo (16-dic-2026): «Te sobran al mes +$142.000» / «Pones al mes $45.000», como la lista del mapa.
  const f = d.flujo != null ? `${flujoConRotulo(d.flujo).et} ${flujoConRotulo(d.flujo).v}` : null;
  return [v, f].filter(Boolean).join(" · ");
}

/** La tabla de la comparación: una fila por dato, una columna por depto. */
export function tablaComparacion(ds: readonly DeptoGuardado[], uf: number | null): Array<{ dato: string; valores: string[] }> {
  const c = (f: (d: DeptoGuardado) => string | null) => ds.map((d) => f(d) ?? "—");
  return [
    { dato: "Depto", valores: c((d) => lineaDepto(d)) },
    { dato: "Precio", valores: c((d) => (d.precioUF ? `UF ${miles(d.precioUF)}` : null)) },
    { dato: "UF por m²", valores: c((d) => { const x = d.precioUF ? ufPorM2(d.precioUF, d.m2) : null; return x != null ? `${miles(x)} UF` : null; }) },
    { dato: "Veredicto", valores: c((d) => d.porRevisar ? PRECIO_BAJO_RADIO_COPY.porRevisar : (d.veredicto ? `${etiquetaVeredicto(d.veredicto, "frase")}${d.score != null ? ` · ${d.score}` : ""}` : null)) },
    { dato: "Te sobran o pones al mes", valores: c((d) => (d.flujo != null && !d.porRevisar ? (d.flujo < 0 ? `Pones $${miles(Math.abs(aMilesMes(d.flujo)))}` : `Te sobran $${miles(aMilesMes(d.flujo))}`) : null)) },
    { dato: RINDE_BRUTO, valores: c((d) => { const x = d.precioUF && !d.porRevisar ? capRatePct(d.arriendo, d.precioUF, uf) : null; return x != null ? pctUno(x) : null; }) },
    { dato: "Arriendo estimado", valores: c((d) => (d.arriendo ? `$${miles(d.arriendo)}` : null)) },
  ];
}
