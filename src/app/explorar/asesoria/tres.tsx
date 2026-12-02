"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LOS 3 MEJORES (v2, 02-dic-2026, lámina 07): la tarjeta de cada depto, numerada como su pin. Sin cuenta, la fila de arriendo y flujo va
// borrosa y FIJA (un rectángulo, sin cifras: la ruta de los 3 mejores solo devuelve los id). Con cuenta, las cifras del depto.
// «Ver este depto»: sin cuenta abre la hoja de la cuenta (lámina 08); con cuenta, el depto. Lo fija el tier FRANCO-CELULAR §9.6.
// ─────────────────────────────────────────────────────────────────────────────
import { ImagenDepto } from "@/components/guia/ImagenDepto";
import { metroCercano } from "@/lib/explorar/lugar";
import type { PinMapa } from "@/lib/explorar/portal";
import { miles } from "@/lib/asesoria/copy";
import { CHAT_COPY as K } from "@/lib/asesoria/recorrido";

/** «Metro Irarrázaval · 2D1B · 52 m² · Usado». */
export function detalleTres(pin: PinMapa): string {
  const metro = metroCercano(pin.lat, pin.lng);
  const cond = pin.condicion === "nuevo" ? "Nuevo" : pin.condicion === "usado" ? "Usado" : null;
  return [metro ? `Metro ${metro.nombre}` : null, pin.tipologia, pin.m2 > 0 ? `${miles(pin.m2)} m²` : null, cond].filter(Boolean).join(" · ");
}

export function TarjetaTres(p: { pin: PinMapa; n: number; sinCuenta: boolean; activa: boolean; calle: "foto" | "mapa" | undefined; alVer: () => void; alTocar?: () => void }) {
  const conCifras = p.pin.arriendo != null && p.pin.flujo != null;
  return (
    <article className="as-tres-card" data-asesoria="tres-tarjeta" data-n={p.n} data-activa={p.activa ? "1" : undefined} onClick={p.alTocar}>
      <div className="as-tres-foto">
        <ImagenDepto avisoId={p.pin.avisoId} tipo={p.calle} clase="as-tres-img" carga="lazy" />
        <span className="as-tres-num" aria-hidden="true">{p.n}</span>
      </div>
      <div className="as-tres-cuerpo">
        <div className="as-tres-l1"><b>{p.pin.comuna}</b><b>UF {miles(p.pin.precioUF)}</b></div>
        <p className="as-tres-l2">{detalleTres(p.pin)}</p>
        <div className="as-tres-flujo">
          <span>{K.tarjeta.flujo}</span>
          {p.sinCuenta ? <i className="as-borroso" aria-hidden="true" /> : conCifras ? <b>{K.tarjeta.conValores(p.pin.arriendo!, p.pin.flujo!)}</b> : <b>—</b>}
        </div>
        <button type="button" className="as-principal" onClick={(ev) => { ev.stopPropagation(); p.alVer(); }} data-asesoria="tres-ver">{K.tarjeta.ver}</button>
      </div>
    </article>
  );
}
