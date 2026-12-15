// ─────────────────────────────────────────────────────────────────────────────
// LAS DOS CELDAS DE UN DEPTO CON LA REGLA NUEVA (tanda 6, 15-dic-2026): la selección de la semana (en el inicio y en /semanal), la primera
// selección y la guía. Lo mismo que la tarjeta del mapa (regla-comprar/correos.ts › lineaRegla): la etiqueta sin puntaje, «Pones al mes
// $X» sin signo, a miles y nunca en rojo, o «Te sobran al mes +$X», y en un Ajustar, «Conviene desde UF X» en ciruela. Solo para un depto
// marcado «activo»; lo demás se dibuja como antes en cada pantalla.
// ─────────────────────────────────────────────────────────────────────────────
import { GUIA } from "@/lib/guia/copy";
import { lineaRegla } from "@/lib/regla-comprar/correos";

export function CeldasRegla({ it, cls }: {
  it: { veredicto: string | null; flujo: number | null; precioUF: number; rebajaPct?: number | null };
  /** Las clases de la pantalla: la fila de dos celdas, el rótulo, el nivel y la cifra del mes. */
  cls: { dos: string; k: string; v: string; mes: string };
}) {
  const l = lineaRegla(it);
  return (
    <>
      <div className={cls.dos} data-regla="celdas">
        <div>
          <span className={cls.k}>{GUIA.veredicto}</span>
          <span className={cls.v} data-veredicto={it.veredicto ?? undefined} data-regla="nivel">{l.etiqueta}</span>
        </div>
        <div>
          {l.mes && (
            <>
              <span className={cls.k}>{l.mes.etiqueta}</span>
              <span className={cls.mes} data-regla="mes">{l.mes.texto}</span>
            </>
          )}
        </div>
      </div>
      {l.convieneDesde && <p className="regla-conviene-desde" data-regla="conviene-desde">{l.convieneDesde}</p>}
    </>
  );
}
