"use client";

import type { ReactNode } from "react";
import type { Glosa as GlosaTexto, GlosaId } from "@/lib/glosas-indicadores";
import { GlosaIndicador } from "./Glosa";

/**
 * "Los números" como lista (CONGELADO · seis cifras). Reusa el grid `.nums` /
 * `.num-cell` de la portada; la diferencia con `LosNumeros` (LTR) es que las celdas
 * llegan como datos y no como JSX fijo, así cada modalidad decide cuáles y en qué
 * orden. El toggle CLP/UF lo resuelve el caller al formatear `v`: las cifras que no
 * cambian con la moneda (cap rate, TIR, ocupación) se formatean igual en las dos.
 */
export type CifraInforme = {
  k: ReactNode;
  v: ReactNode;
  neg?: boolean;
  /** Traducción de una línea (con `<b>` para lo que pesa). */
  tr: ReactNode;
  /** Contrato §6 · STR: la cifra es un SUPUESTO (tarifa, ocupación) y lleva contorno.
   *  Opcional; LTR no la pasa. Sin el rediseño la clase no hace nada. */
  destacada?: boolean;
  /** El ⓘ del indicador (glosas-indicadores.ts). Va pegado al rótulo; «en este depto» lleva `v`. */
  glosa?: GlosaId | GlosaTexto;
};

export function SeisCifras({
  cifras,
  onCalculo,
  encabezado,
  despues,
}: {
  cifras: CifraInforme[];
  onCalculo?: () => void;
  /** Lo que va bajo la grilla y antes de «Ver cómo se calcula» (la tabla «Si el depto sube de valor» del informe con la regla). */
  despues?: ReactNode;
  /** Una línea ENCIMA de la grilla («Las dos primeras son el supuesto…»). Opcional. */
  encabezado?: ReactNode;
}) {
  return (
    <div className="nums-wrap">
      {encabezado && <p className="nums-sup">{encabezado}</p>}
      <div className="nums">
        {cifras.map((c, i) => (
          <div key={i} className={`num-cell${c.destacada ? " destacada" : ""}`}>
            <div className="k">
              {c.k}
              {c.glosa && <GlosaIndicador glosa={c.glosa} aca={c.v} />}
            </div>
            <div className={`v${c.neg ? " neg" : ""}`}>{c.v}</div>
            <div className="tr">{c.tr}</div>
          </div>
        ))}
      </div>
      {despues}
      {onCalculo && (
        <div className="nums-foot">
          <button type="button" className="doc-lnk" onClick={onCalculo}>
            Ver cómo se calcula →
          </button>
        </div>
      )}
    </div>
  );
}
