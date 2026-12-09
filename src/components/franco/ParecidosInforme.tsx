"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LOS TRES PARECIDOS DEL INFORME (el recorrido de la página, tanda 0, 09-dic-2026; lámina 15b-un-solo-informe-tres-parecidos). Con un
// solo informe, «Compáralo con otro» responde «Para comparar con detalle necesitas el informe de otro depto. Estos tres se parecen al
// tuyo.» y estas tarjetas: la foto (la vista de la calle o el mapa chico, la misma de la tarjeta del mapa), el metro o la calle, la
// tipología y el precio, lo que rinde al año y «Ver este depto», que lleva a su pin en el mapa. Nunca el veredicto ni una cifra de un
// informe, ni un botón para elegir en el mapa. Reemplaza al carrusel de comparar (que tenía tabla y «Elegir otro en el mapa»).
// ─────────────────────────────────────────────────────────────────────────────
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import type { EnlaceBarra } from "@/lib/franco-conversa/memoria/pantalla";

export function ParecidosInforme({ enlaces }: { enlaces: EnlaceBarra[] }) {
  const ids = enlaces.map((e) => e.tarjeta?.avisoId).filter((x): x is string => !!x);
  const tipos = useCalle(ids);
  return (
    <div className="fd-parecidos" data-franco-depto="parecidos" role="list">
      {enlaces.map((e) => {
        const t = e.tarjeta!;
        return (
          <div key={t.avisoId} className="fd-par" role="listitem" data-franco-depto="parecido">
            <ImagenDepto avisoId={t.avisoId} tipo={tipos[t.avisoId]} clase="fd-par-img" carga="lazy" veredicto="comprar" />
            <div className="fd-par-cuerpo">
              <p className="fd-par-lugar">{t.lugar}</p>
              {t.dato && <p className="fd-par-dato">{t.dato}</p>}
              {t.rinde && <p className="fd-par-rinde" data-franco-depto="parecido-rinde">{t.rinde}</p>}
              <a href={e.href} className="fd-par-boton" data-franco-depto="ver-parecido">{e.texto}</a>
            </div>
          </div>
        );
      })}
    </div>
  );
}
