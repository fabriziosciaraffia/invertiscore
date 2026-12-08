"use client";

// ─────────────────────────────────────────────────────────────────────────────
// EL CARRUSEL DE COMPARAR (rediseño E, 08-dic-2026, archivo aprobado › «Comparar»). «¿Con cuál?» con sus deptos abiertos, o «Te muestro
// tres parecidos del mapa»: una tarjeta por depto —la foto (la vista de la calle o el mapa chico, la misma de la tarjeta del mapa), la calle
// o el metro, la tipología, el precio y el veredicto— con «Comparar con este», y al final «Elegir otro en el mapa». Los rótulos salen de
// CMP_COPY (depto/comparar.ts): un solo lugar.
// ─────────────────────────────────────────────────────────────────────────────
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { CMP_COPY } from "@/lib/franco-conversa/depto/comparar";
import type { Opcion } from "@/lib/franco-conversa/base/estado";
import type { VeredictoImagen } from "@/lib/explorar/calle";

const VEREDICTO_TEXTO: Record<string, string> = { COMPRAR: "Comprar", "AJUSTA SUPUESTOS": "Ajusta supuestos", "BUSCAR OTRA": "Buscar otra" };
const VEREDICTO_PIN: Record<string, VeredictoImagen> = { COMPRAR: "comprar", "AJUSTA SUPUESTOS": "ajustar", "BUSCAR OTRA": "no" };

export function CarruselComparar({ opciones, otro, mapa, enviando, alElegir }: {
  opciones: Opcion[]; otro: Opcion | null; mapa: { texto: string; href: string } | null; enviando: boolean; alElegir: (id: string) => void;
}) {
  const ids = opciones.map((o) => o.tarjeta?.avisoId).filter((x): x is string => !!x);
  const tipos = useCalle(ids);
  return (
    <div className="fd-carrusel" data-franco-depto="carrusel" role="list">
      {opciones.map((o) => {
        const t = o.tarjeta!;
        const v = t.veredicto ? VEREDICTO_TEXTO[t.veredicto] ?? null : null;
        return (
          <div key={o.id} className="fd-tcar" role="listitem" data-franco-depto="tarjeta-carrusel">
            {t.avisoId ? <ImagenDepto avisoId={t.avisoId} tipo={tipos[t.avisoId]} clase="fd-tcar-img" carga="lazy" veredicto={t.veredicto ? VEREDICTO_PIN[t.veredicto] ?? "comprar" : "comprar"} /> : <div className="fd-tcar-img" aria-hidden="true" />}
            <div className="fd-tcar-cuerpo">
              {v && <span className="fd-tcar-chip" data-veredicto={t.veredicto === "BUSCAR OTRA" ? "buscar" : undefined}>{v}</span>}
              <p className="fd-tcar-lugar">{t.lugar}</p>
              <p className="fd-tcar-dato">{[t.tipo, t.precio].filter(Boolean).join(" · ")}</p>
            </div>
            <button type="button" className="fd-tcar-boton" disabled={enviando} onClick={() => alElegir(o.id)} data-franco-depto={`opcion-${o.id}`}>{CMP_COPY.compararConEste}</button>
          </div>
        );
      })}
      {(mapa || otro) && (
        <div className="fd-tcar fd-tcar-mas" role="listitem">
          {mapa && <a href={mapa.href} className="fd-tcar-boton fd-tcar-mapa" data-franco-depto="enlace-mapa">{mapa.texto}</a>}
          {otro && <button type="button" className="fd-tcar-boton" disabled={enviando} onClick={() => alElegir(otro.id)} data-franco-depto={`opcion-${otro.id}`}>{otro.texto}</button>}
        </div>
      )}
    </div>
  );
}
