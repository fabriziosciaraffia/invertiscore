"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LOS 3 MEJORES (v2, 02-dic-2026, lámina 07): la tarjeta de cada depto, numerada como su pin. Sin cuenta, la fila de arriendo y flujo va
// borrosa y FIJA (un rectángulo, sin cifras: la ruta de los 3 mejores solo devuelve los id). Con cuenta, las cifras del depto.
// «Ver este depto»: sin cuenta abre la hoja de la cuenta (lámina 08); con cuenta, el depto. Lo fija el tier FRANCO-CELULAR §9.6.
// ─────────────────────────────────────────────────────────────────────────────
import { useCodigos } from "../use-codigos";
import { conCodigo, sinCortarCodigo } from "@/lib/explorar/codigo";
import { ImagenDepto } from "@/components/guia/ImagenDepto";
import { metroCercano } from "@/lib/explorar/lugar";
import type { PinMapa } from "@/lib/explorar/portal";
import { miles } from "@/lib/asesoria/copy";
import { arriendoDicho } from "@/lib/explorar/comparar-mapa";
import { aMilesMes } from "@/lib/explorar/explorar";
import { CHAT_COPY as K } from "@/lib/asesoria/recorrido";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, YA_EN_MIS_DEPTOS } from "@/lib/franco-conversa/base/puertas";

/** «Metro Irarrázaval · 2D1B · 52 m² · Usado». */
/** Con su código al final (el identificador, 11-dic-2026): «Metro Mirador · 3D1B · 58 m² · Usado · F-48213». */
export function detalleTres(pin: PinMapa, codigo?: number | null): string {
  const metro = metroCercano(pin.lat, pin.lng);
  const cond = pin.condicion === "nuevo" ? "Nuevo" : pin.condicion === "usado" ? "Usado" : null;
  return conCodigo([metro ? `Metro ${metro.nombre}` : null, pin.tipologia, pin.m2 > 0 ? `${miles(pin.m2)} m²` : null, cond].filter(Boolean).join(" · "), codigo);
}

/** «Metro Mirador · 3D1B · 58 m²» (lámina 07b): la tarjeta compacta no dice usado ni nuevo. */
export function detalleCompacto(pin: PinMapa, codigo?: number | null): string {
  const metro = metroCercano(pin.lat, pin.lng);
  return conCodigo([metro ? `Metro ${metro.nombre}` : null, pin.tipologia, pin.m2 > 0 ? `${miles(pin.m2)} m²` : null].filter(Boolean).join(" · "), codigo);
}

/** LOS 3 EN EL TELÉFONO, COMPACTOS (prueba de Fabrizio, 04-dic-2026, punto 8; lámina 07b): la foto de 76 px a la izquierda llenando su
 *  cuadro, los datos a la derecha y el botón abajo, ~150 px de alto, para que el mapa con los tres números quede a la vista encima. Sin
 *  cuenta, arriendo y flujo van borrosos. En el computador sigue la tarjeta del panel (TarjetaTres). Lo fija el tier FRANCO-BASE §9. */
/** En el teléfono con la conversación (06-dic-2026, lámina 11b): las dos puertas lado a lado, «Ver este depto» negra e «Invertir con Franco»
 *  con borde, un poco más ancha (`alInvertir`). Sin ella, el botón de siempre. */
export function TarjetaTresCompacta(p: { pin: PinMapa; n: number; sinCuenta: boolean; activa: boolean; calle: "foto" | "mapa" | undefined; alVer: () => void; alTocar?: () => void; alInvertir?: () => void; urlFirmado?: string }) {
  const codigos = useCodigos([p.pin.avisoId]);
  const conCifras = p.pin.arriendo != null && p.pin.flujo != null;
  return (
    <article className="as-tc" data-asesoria="tres-tarjeta" data-compacta="1" data-n={p.n} data-activa={p.activa ? "1" : undefined} onClick={p.alTocar}>
      <div className="as-tc-fila">
        <div className="as-tc-foto">
          <ImagenDepto avisoId={p.pin.avisoId} tipo={p.calle} clase="as-tc-img" carga="lazy" />
          <span className="as-tc-num" aria-hidden="true">{p.n}</span>
        </div>
        <div className="as-tc-datos">
          <div className="as-tc-l1"><b>{p.pin.comuna}</b><b>UF {miles(p.pin.precioUF)}</b></div>
          <p className="as-tc-l2">{sinCortarCodigo(detalleCompacto(p.pin, codigos[p.pin.avisoId]))}</p>
          {p.sinCuenta ? <p className="as-tc-l3"><span>{K.tarjeta.flujoCorto}</span><i className="as-borroso" aria-hidden="true" /></p>
            : conCifras ? <p className="as-tc-l3"><span>Arriendo ${miles(arriendoDicho(p.pin.arriendo!))} ·</span><b data-neg={p.pin.flujo! < 0 ? "1" : undefined}>{p.pin.flujo! < 0 ? "Pones" : "Te sobran"} ${miles(Math.abs(aMilesMes(p.pin.flujo!)))}</b></p>
            : <p className="as-tc-l3"><span>{K.tarjeta.flujoCorto}</span><b>—</b></p>}
        </div>
      </div>
      {p.alInvertir ? (
        <div className="as-tc-puertas" data-asesoria="tres-puertas">
          <button type="button" className="as-puerta-b as-tc-ver" data-negra="1" onClick={(ev) => { ev.stopPropagation(); p.alVer(); }} data-asesoria="tres-ver">{K.tarjeta.ver}</button>
          {p.urlFirmado
            ? <a className="as-puerta-b as-tc-ver" href={p.urlFirmado} onClick={(ev) => ev.stopPropagation()} data-asesoria="tres-mis-deptos">{YA_EN_MIS_DEPTOS}</a>
            : <button type="button" className="as-puerta-b as-tc-ver" onClick={(ev) => { ev.stopPropagation(); p.alInvertir!(); }} data-asesoria="tres-invertir">{INVERTIR_CON_FRANCO}</button>}
        </div>
      ) : <button type="button" className="as-principal as-tc-ver" onClick={(ev) => { ev.stopPropagation(); p.alVer(); }} data-asesoria="tres-ver">{K.tarjeta.ver}</button>}
    </article>
  );
}

/** LAS DOS PUERTAS (05-dic-2026, pasada de Fabrizio, punto 11): con la conversación, la tarjeta del panel lleva «Ver este depto» e «Invertir
 *  con Franco» lado a lado, cada una con lo que cuesta debajo, como en el chat (`alInvertir` + `notaVer`). Sin ellas, el botón de siempre. */
export function TarjetaTres(p: { pin: PinMapa; n: number; sinCuenta: boolean; activa: boolean; calle: "foto" | "mapa" | undefined; alVer: () => void; alTocar?: () => void; alInvertir?: () => void; notaVer?: string; urlFirmado?: string }) {
  const codigos = useCodigos([p.pin.avisoId]);
  const conCifras = p.pin.arriendo != null && p.pin.flujo != null;
  return (
    <article className="as-tres-card" data-asesoria="tres-tarjeta" data-n={p.n} data-activa={p.activa ? "1" : undefined} onClick={p.alTocar}>
      <div className="as-tres-foto">
        <ImagenDepto avisoId={p.pin.avisoId} tipo={p.calle} clase="as-tres-img" carga="lazy" />
        <span className="as-tres-num" aria-hidden="true">{p.n}</span>
      </div>
      <div className="as-tres-cuerpo">
        <div className="as-tres-l1"><b>{p.pin.comuna}</b><b>UF {miles(p.pin.precioUF)}</b></div>
        <p className="as-tres-l2">{sinCortarCodigo(detalleTres(p.pin, codigos[p.pin.avisoId]))}</p>
        <div className="as-tres-flujo">
          <span>{K.tarjeta.flujo}</span>
          {p.sinCuenta ? <i className="as-borroso" aria-hidden="true" /> : conCifras ? <b>{K.tarjeta.conValores(p.pin.arriendo!, p.pin.flujo!)}</b> : <b>—</b>}
        </div>
        {p.alInvertir && p.notaVer ? (
          <div className="as-puertas as-tres-puertas" data-asesoria="tres-puertas">
            <div className="as-puerta">
              <button type="button" className="as-puerta-b" data-negra="1" onClick={(ev) => { ev.stopPropagation(); p.alVer(); }} data-asesoria="tres-ver">{K.tarjeta.ver}</button>
              <span className="as-puerta-nota">{p.notaVer}</span>
            </div>
            {p.urlFirmado ? (
              <div className="as-puerta">
                <a className="as-puerta-b" href={p.urlFirmado} onClick={(ev) => ev.stopPropagation()} data-asesoria="tres-mis-deptos">{YA_EN_MIS_DEPTOS}</a>
              </div>
            ) : (
              <div className="as-puerta">
                <button type="button" className="as-puerta-b" onClick={(ev) => { ev.stopPropagation(); p.alInvertir!(); }} data-asesoria="tres-invertir">{INVERTIR_CON_FRANCO}</button>
                <span className="as-puerta-nota">{NOTA_INVERTIR}</span>
              </div>
            )}
          </div>
        ) : <button type="button" className="as-principal" onClick={(ev) => { ev.stopPropagation(); p.alVer(); }} data-asesoria="tres-ver">{K.tarjeta.ver}</button>}
      </div>
    </article>
  );
}
