// ─────────────────────────────────────────────────────────────────────────────
// LA TARJETA DE LA COMPARACIÓN (Franco dentro del depto, parte 3, 06-dic-2026). Dos deptos abiertos lado a lado con las mismas cifras, cada
// una como la muestra su pantalla, por código; o el abierto y la tarjeta pública del otro. Tres columnas (qué, este, el otro) que caben a
// 360: la etiqueta se corta en dos líneas si hace falta, las cifras nunca (sin saltos de línea dentro de una cifra). Mismo fondo que la
// tarjeta de la simulación (lámina 12b). Inter; nada en rojo. La usan la barra del depto y la conversación del mapa. Lo fija FRANCO-DEPTO.
// ─────────────────────────────────────────────────────────────────────────────
import { partirNombre } from "@/lib/explorar/codigo";
import type { MensajeFranco } from "@/lib/franco-conversa/base/conversar";
import "./tarjeta-sim.css";

/** Una cifra no se corta: sus espacios pasan a ser duros. Un veredicto («AJUSTA SUPUESTOS») sí puede partir en dos líneas. */
// El signo pegado a la cifra (12-dic-2026: «−» quedaba solo en una línea a 360 con tres columnas): entre «−» y «$» no hay espacio que
// endurecer, así que va una unión invisible (U+2060).
const entera = (s: string) => (/\d/.test(s) ? s.replace(/ /g, "\u00a0").replace(/([−+])(?=\$)/g, "$1\u2060") : s);

export function TarjetaComparacion({ m }: { m: Extract<MensajeFranco, { tipo: "comparacion" }> }) {
  return (
    <div className="fs-tarjeta fs-cmp" data-franco-cmp="tarjeta">
      <div className="fs-cab"><span className="fs-titulo" data-franco-cmp="titulo">{m.titulo}</span></div>
      <table className="fs-cmp-tabla" lang="es">
        <thead>
          <tr><th scope="col"><span className="fs-cmp-oculto">Cifra</span></th><th scope="col">{m.columnas[0]}</th><th scope="col">{m.columnas[1]}</th></tr>
        </thead>
        <tbody>
          {m.filas.map((f) => (
            <tr key={f.k} data-franco-cmp="fila"><th scope="row">{f.k}</th><td>{entera(f.a)}</td><td>{entera(f.b)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** LA COMPARACIÓN DEL MAPA EN LA CONVERSACIÓN (tercera prueba del recorrido, 09-dic-2026): dos o tres columnas con las filas de la vista
 *  de comparar, la mejor de cada fila marcada (en azul claro sobre el fondo oscuro) y las condiciones abajo. «Abrir la comparación» la
 *  vuelve a abrir en el mapa. */
export function TarjetaComparacionMapa({ m, alAbrir }: { m: Extract<MensajeFranco, { tipo: "comparacion_mapa" }>; alAbrir?: (ids: string[], zonas?: Extract<MensajeFranco, { tipo: "comparacion_mapa" }>["zonas"]) => void }) {
  return (
    <div className="fs-tarjeta fs-cmp" data-franco-cmp="tarjeta-mapa" data-n={m.columnas.length}>
      <table className="fs-cmp-tabla" lang="es">
        <thead>
          {/* El nombre arriba y el código en su propio renglón, a la misma altura en todas las columnas (el identificador, 12-dic-2026): la
              fila de los códigos es otra fila de la tabla. El lector de pantalla oye el código con el nombre; la fila visible se le oculta. */}
          <tr>
            <th scope="col"><span className="fs-cmp-oculto">Cifra</span></th>
            {m.columnas.map((c, i) => { const p = partirNombre(c); return <th key={i} scope="col">{p.nombre}{p.codigo && <span className="fs-cmp-oculto">, {p.codigo}</span>}</th>; })}
          </tr>
          {m.columnas.some((c) => partirNombre(c).codigo) && (
            <tr className="fs-cmp-codigos" aria-hidden="true">
              <td />
              {m.columnas.map((c, i) => <td key={i} className="f-codigo" data-franco-cmp="codigo">{partirNombre(c).codigo ?? ""}</td>)}
            </tr>
          )}
        </thead>
        <tbody>
          {m.filas.map((f) => (
            <tr key={f.k} data-franco-cmp="fila"><th scope="row">{f.k}</th>{f.v.map((v, i) => <td key={i} data-mejor={f.mejor === i ? "1" : undefined}>{entera(v)}</td>)}</tr>
          ))}
        </tbody>
      </table>
      <p className="fs-cmp-nota">{m.nota}</p>
      {alAbrir && <button type="button" className="fs-cmp-abrir" onClick={() => alAbrir(m.ids, m.zonas)} data-franco-cmp="abrir">Abrir la comparación</button>}
    </div>
  );
}
