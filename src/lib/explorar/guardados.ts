// ─────────────────────────────────────────────────────────────────────────────
// LOS GUARDADOS EN EL DASHBOARD (28-oct-2026, goal «Explorar como portal»): los deptos que la persona guardó con el corazón
// en Explorar aparecen en el dashboard en una fila plegada «Guardados», con «Comparar» para los que marque (de 2 a 4,
// lado a lado). La parte pura: cada depto en una fila y la tabla de la comparación, con los supuestos de la vista global
// (el financiamiento por defecto, arriendo tradicional: el número de anoche). La lectura vive en guardados-servidor.ts.
// ─────────────────────────────────────────────────────────────────────────────
import { lineaDepto, type CondicionDepto } from "@/lib/guia/linea-depto";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { capRatePct, flujoTexto, pctUno, ufPorM2 } from "./explorar";
import { urlDePortal, FILTROS_GLOBALES } from "./portal";
import { PIE_POR_DEFECTO, PLAZO_POR_DEFECTO } from "@/lib/deptos/estandar";
import type { ResumenInforme } from "@/lib/informe-propio";
import { precioBajoRadio, PRECIO_BAJO_RADIO_COPY, type VentaRadio } from "@/lib/avisos/precio-bajo-radio";
import { celdaMesRegla, cifraMesRegla, conPlazo, etiquetaRegla, grisPorAporte, precioObjetivoUF, REGLA_TARJETA_COPY, veredictoDeNivel } from "@/lib/regla-comprar/tarjeta";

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
  /** LA REGLA DE COMPRAR (tanda 3, lugar 7): el veredicto ya es el nivel (sin puntaje). `aporte`, el del perfil (null: sin grises);
   *  `objetivoUF`, el precio objetivo de un Ajustar con rebaja de 15 % o menos. Sin este campo, la fila de siempre. */
  regla?: { aporte: number | null; objetivoUF: number | null; plazo?: number | null };
}

/** Lo que la lectura trae de cada guardado (guardados-servidor.ts): el aviso y su evaluación de la noche, si la tiene. */
export interface FilasGuardado {
  avisoId: string; comuna: string; m2: number; tipologia: string | null; condicion?: CondicionDepto | null; activo: boolean;
  informeId: string | null; resumen: ResumenInforme | null;
  evaluacion: { precioUF: number | null; veredicto: string | null; score: number | null; flujo: number | null; arriendo: number | null; venta?: VentaRadio | null; nivel?: string | null; rebajaPct?: number | null } | null;
  /** Con la regla de Comprar encendida para la persona (tanda 3): el aporte de su perfil. */
  regla?: { aporte: number | null; plazo?: number | null } | null;
}

/** Cada guardado en su fila, con las cifras de la noche (puro: lo usan la lectura y el banco). */
export function guardadoDeFilas(f: FilasGuardado): DeptoGuardado {
  const e = f.evaluacion;
  // Con la regla: el nivel de la noche (un nuevo sin nivel sigue con el veredicto de hoy) y sin puntaje.
  const nivelNoche = f.regla ? veredictoDeNivel(e?.nivel) : null;
  if (f.regla && e && nivelNoche) {
    const precio = e.precioUF != null ? Math.round(e.precioUF) : null;
    const objetivoUF = nivelNoche === "AJUSTA SUPUESTOS" && precio != null ? precioObjetivoUF(precio, e.rebajaPct) : null;
    // UN AJUSTAR SIN PRECIO OBJETIVO ES «No conviene» (revisión del 14-dic-2026, punto 7): la rebaja a Comprar pasa del 15 % y el mapa,
    // la lista y la comparación ya lo muestran así (explorar_mapa_todos › v = 2). Guardados dice lo mismo: un nivel en todas partes.
    const nivel = nivelNoche === "AJUSTA SUPUESTOS" && objetivoUF == null ? "BUSCAR OTRA" : nivelNoche;
    return { ...guardadoDeFilas({ ...f, regla: null }), veredicto: nivel, score: null, regla: { aporte: f.regla.aporte, objetivoUF, plazo: f.regla.plazo ?? null } };
  }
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
  /** EL ENCABEZADO CON EL PLAZO DEL MAPA (16-dic-2026): con la regla, el pie y el plazo con que se calcula lo que pones al mes, los mismos
   *  de la tarjeta del mapa para esa persona. Sin plazo, el de siempre.
   *  LA TASA, NOMBRADA (tanda 9 de la regla de Comprar, 16-dic-2026, decisión 2 de Fabrizio): Guardados NO toma la tasa elegida en el mapa
   *  (esa viaja con el mapa y no se guarda en la cuenta): calcula con la de hoy y lo dice. Esta línea es la que se pone al lado de la tarjeta
   *  del mapa —promete «los mismos de la tarjeta»—, así que sin nombrar la tasa, una cifra distinta a la del mapa con otra tasa se leería
   *  como contradicción. Sin número: la de hoy es la del motor, y el mapa también la llama así («la de hoy», Filtros). */
  subConPlazo: (plazo: number | null | undefined) => `Con pie ${PIE_POR_DEFECTO} %, ${plazo ?? PLAZO_POR_DEFECTO} años y la tasa de hoy, arriendo tradicional`,
  comparar: (n: number) => (n >= COMPARAR_MIN_GUARDADOS ? `Comparar ${n}` : "Comparar"),
  marca: `Marca de ${COMPARAR_MIN_GUARDADOS} a ${COMPARAR_MAX_GUARDADOS} para compararlos.`,
  verEnMapa: "Ver en el mapa",
  verInforme: "Ver detalles",
  quitar: "Quitar",
  yaNo: "Ya no está publicado",
  cerrarComparacion: "Cerrar la comparación",
  /** La fila de lo que se pone al mes en la comparación, con la regla (15-dic-2026). */
  alMes: "Al mes",
} as const;

/** El depto en el mapa de Explorar: la vista global con su tarjeta abierta. */
export const hrefEnMapa = (avisoId: string): string => {
  const q = urlDePortal(FILTROS_GLOBALES);
  return `/explorar?${q ? `${q}&` : ""}a=${encodeURIComponent(avisoId)}`;
};

/** «Comprar · 84 · +$142.264 al mes»: la segunda línea de la fila. Con la regla: «Comprar · Pones al mes $78.000», «Ajustar · Conviene
 *  desde UF 3.062 · Pones al mes $120.000» o «No conviene», sin puntaje. */
export function lineaGuardado(d: DeptoGuardado): string {
  if (!d.activo) return GUARDADOS_COPY.yaNo;
  if (d.porRevisar) return PRECIO_BAJO_RADIO_COPY.porRevisar;
  if (d.regla) {
    const et = etiquetaRegla(d.veredicto);
    if (!et) return "";
    if (d.veredicto === "BUSCAR OTRA") return et;
    const c = cifraMesRegla(d.flujo);
    return [et, d.regla.objetivoUF != null ? REGLA_TARJETA_COPY.convieneDesde(d.regla.objetivoUF) : null, c ? `${conPlazo(c.etiqueta, d.regla.plazo)} ${c.texto}` : null].filter(Boolean).join(" · ");
  }
  const v = d.veredicto ? `${etiquetaVeredicto(d.veredicto, "frase")}${d.score != null ? ` · ${d.score}` : ""}` : null;
  const f = d.flujo != null ? `${flujoTexto(d.flujo)} al mes` : null;
  return [v, f].filter(Boolean).join(" · ");
}

/** EL GRIS POR APORTE EN GUARDADOS (tanda 3, lámina 19a): un Comprar en que se pone al mes más de lo que dice el perfil; la fila va en gris
 *  con su razón. null si no va en gris (sin regla, sin perfil, o dentro de lo que pondría). */
export function grisGuardado(d: DeptoGuardado): { titular: string; linea: string } | null {
  if (!d.regla || !d.activo || d.porRevisar || d.informeId) return null;
  if (!grisPorAporte({ comprar: d.veredicto === "COMPRAR", flujo: d.flujo, aporte: d.regla.aporte })) return null;
  return { titular: REGLA_TARJETA_COPY.gris.titular, linea: REGLA_TARJETA_COPY.gris.linea(d.regla.aporte!) };
}

/** La tabla de la comparación: una fila por dato, una columna por depto. */
export function tablaComparacion(ds: readonly DeptoGuardado[], uf: number | null): Array<{ dato: string; valores: string[] }> {
  const c = (f: (d: DeptoGuardado) => string | null) => ds.map((d) => f(d) ?? "—");
  return [
    { dato: "Depto", valores: c((d) => lineaDepto(d)) },
    { dato: "Precio", valores: c((d) => (d.precioUF ? `UF ${miles(d.precioUF)}` : null)) },
    { dato: "UF por m²", valores: c((d) => { const x = d.precioUF ? ufPorM2(d.precioUF, d.m2) : null; return x != null ? `${miles(x)} UF` : null; }) },
    { dato: "Veredicto", valores: c((d) => d.porRevisar ? PRECIO_BAJO_RADIO_COPY.porRevisar : d.regla ? etiquetaRegla(d.veredicto) : (d.veredicto ? `${etiquetaVeredicto(d.veredicto, "frase")}${d.score != null ? ` · ${d.score}` : ""}` : null)) },
    // CON LA REGLA (15-dic-2026, propuesta aprobada): «Al mes», y cada celda con su verbo y sin signo —«Pones $268.000», «Te sobran
    // $41.000»—: en una misma fila uno pone y a otro le sobra. Sin la regla, la fila de siempre.
    ds.some((d) => d.regla)
      ? { dato: conPlazo(GUARDADOS_COPY.alMes, ds.find((d) => d.regla)?.regla?.plazo), valores: c((d) => (d.flujo != null && !d.porRevisar ? (d.regla ? celdaMesRegla(d.flujo) : flujoTexto(d.flujo)) : null)) }
      : { dato: "Flujo mensual", valores: c((d) => (d.flujo != null && !d.porRevisar ? flujoTexto(d.flujo) : null)) },
    { dato: ds.some((d) => d.regla) ? REGLA_TARJETA_COPY.rinde : "Rinde al año", valores: c((d) => { const x = d.precioUF && !d.porRevisar ? capRatePct(d.arriendo, d.precioUF, uf) : null; return x != null ? pctUno(x) : null; }) },
    { dato: "Arriendo estimado", valores: c((d) => (d.arriendo ? `$${miles(d.arriendo)}` : null)) },
  ];
}
