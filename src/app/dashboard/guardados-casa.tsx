"use client";

// ─────────────────────────────────────────────────────────────────────────────
// «GUARDADOS» EN EL DASHBOARD (28-oct-2026, goal «Explorar como portal»): una fila plegada con los deptos que la persona
// guardó con el corazón en Explorar. Cada uno con su línea, su veredicto y su flujo (el financiamiento por defecto: pie 20 % y 30 años), «Ver en el mapa»
// —o su informe, si ya lo analizó— y «Quitar». «Comparar» para los que marque (de 2 a 4): la tabla lado a lado, ahí mismo.
// Las reglas y el copy en lib/explorar/guardados.ts.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from "react";
import { EnlaceCarga } from "@/components/chrome/EnlaceCarga";
import { lineaDepto } from "@/lib/guia/linea-depto";
import { COMPARAR_MAX_GUARDADOS, COMPARAR_MIN_GUARDADOS, GUARDADOS_COPY, grisGuardado, hrefEnMapa, lineaGuardado, tablaComparacion, type DeptoGuardado } from "@/lib/explorar/guardados";
import { FilaPlegada } from "./casa";
import { ChipInformePropio } from "@/components/guia/ChipInformePropio";

const C = GUARDADOS_COPY;
const miles = (n: number) => Math.round(n).toLocaleString("es-CL");

export function GuardadosCasa({ inicial, uf }: { inicial: DeptoGuardado[]; uf: number | null }) {
  // Con la regla, el plazo con que se calculó lo que pones al mes (el del mapa para esta persona) va en el encabezado (16-dic-2026).
  const plazoRegla = inicial.find((d) => d.regla)?.regla?.plazo ?? null;
  const [items, setItems] = useState(inicial);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [comparando, setComparando] = useState(false);
  if (items.length === 0) return null;
  const marcar = (id: string) => setMarcados((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length >= COMPARAR_MAX_GUARDADOS ? xs : [...xs, id]));
  async function quitar(id: string) {
    const antes = items;
    setItems((xs) => xs.filter((x) => x.avisoId !== id));
    setMarcados((xs) => xs.filter((x) => x !== id));
    const ok = await fetch("/api/explorar/guardados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ avisoId: id, guardar: false, desde: "dashboard" }) }).then((r) => r.ok).catch(() => false);
    if (!ok) setItems(antes);
  }
  const elegidos = items.filter((d) => marcados.includes(d.avisoId));
  const tabla = comparando && elegidos.length >= COMPARAR_MIN_GUARDADOS ? tablaComparacion(elegidos, uf) : null;
  return (
    <FilaPlegada id="guardados" titulo={C.titulo} n={items.length} sub={plazoRegla != null ? C.subConPlazo(plazoRegla) : C.sub} marca="guardados">
      <div className="ca-guardados" data-casa="guardados-cuerpo">
        <ul className="ca-guardados-lista">
          {items.map((d) => { const gris = grisGuardado(d); return (
            <li key={d.avisoId} className="ca-guardado" data-casa="guardado" data-aviso={d.avisoId} data-activo={d.activo ? "1" : undefined} data-gris-aporte={gris ? "1" : undefined}>
              <label className="ca-guardado-marca">
                <input type="checkbox" checked={marcados.includes(d.avisoId)} disabled={!d.activo || (!marcados.includes(d.avisoId) && marcados.length >= COMPARAR_MAX_GUARDADOS)} onChange={() => marcar(d.avisoId)} aria-label={`Comparar ${lineaDepto(d)}`} />
              </label>
              <div className="ca-guardado-datos">
                <span className="ca-guardado-ojo">{lineaDepto(d)}</span>
                {d.precioUF != null && <b className="ca-guardado-precio">UF {miles(d.precioUF)}</b>}
                {/* YA LO ANALIZÓ (05-nov-2026, lib/informe-propio.ts): lo que dice SU informe, no la noche (ni su flujo). */}
                {d.informeId && d.activo ? (
                  d.resumen && <span className="ca-guardado-linea" data-casa="informe-propio"><ChipInformePropio resumen={d.resumen} noche={{ veredicto: d.veredicto, score: d.score }} enColumna={false} /></span>
                ) : <span className="ca-guardado-linea">{lineaGuardado(d)}</span>}
                {/* EL GRIS POR APORTE (regla de Comprar, tanda 3, lámina 19a): por qué va en gris. */}
                {gris && <span className="ca-guardado-gris" data-casa="guardado-gris"><b>{gris.titular}</b> {gris.linea}</span>}
                <span className="ca-guardado-acciones">
                  {d.informeId
                    ? <EnlaceCarga href={`/analisis/${d.informeId}`}>{C.verInforme}</EnlaceCarga>
                    : d.activo && !d.porRevisar ? <EnlaceCarga href={hrefEnMapa(d.avisoId)} data-casa="guardado-mapa">{C.verEnMapa}</EnlaceCarga> : null}
                  <button type="button" className="ca-guardado-quitar" onClick={() => void quitar(d.avisoId)}>{C.quitar}</button>
                </span>
              </div>
            </li>
          ); })}
        </ul>
        <div className="ca-guardados-pie">
          <span className="ca-guardados-ayuda">{C.marca}</span>
          <button type="button" className="ca-guardados-comparar" disabled={elegidos.length < COMPARAR_MIN_GUARDADOS} onClick={() => setComparando(true)} data-casa="guardados-comparar">{C.comparar(elegidos.length)}</button>
        </div>
        {tabla && (
          <div className="ca-comparar" data-casa="guardados-tabla">
            <div className="ca-comparar-scroll">
              <table>
                <tbody>
                  {tabla.map((f) => (
                    <tr key={f.dato}><th scope="row">{f.dato}</th>{f.valores.map((v, i) => <td key={i}>{v}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* EN EL CELULAR (15-dic-2026, propuesta aprobada): bajo 480 px, una tarjeta por depto, una debajo de otra, con los mismos datos
                de la tabla —con 3 deptos las columnas se cortaban—. La tabla y las tarjetas salen de la misma `tablaComparacion`. */}
            <ul className="ca-comparar-tarjetas" data-casa="guardados-tarjetas">
              {elegidos.map((d, i) => (
                <li key={d.avisoId} className="ca-comparar-tarjeta" data-casa="guardados-tarjeta">
                  <b className="ca-comparar-tarjeta-t">{tabla[0].valores[i]}</b>
                  <dl>
                    {tabla.slice(1).map((f) => <div key={f.dato}><dt>{f.dato}</dt><dd>{f.valores[i]}</dd></div>)}
                  </dl>
                </li>
              ))}
            </ul>
            <button type="button" className="ca-guardado-quitar" onClick={() => setComparando(false)}>{C.cerrarComparacion}</button>
          </div>
        )}
      </div>
    </FilaPlegada>
  );
}
