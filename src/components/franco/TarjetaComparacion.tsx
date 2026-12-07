// ─────────────────────────────────────────────────────────────────────────────
// LA TARJETA DE LA COMPARACIÓN (Franco dentro del depto, parte 3, 06-dic-2026). Dos deptos abiertos lado a lado con las mismas cifras, cada
// una como la muestra su pantalla, por código; o el abierto y la tarjeta pública del otro. Tres columnas (qué, este, el otro) que caben a
// 360: la etiqueta se corta en dos líneas si hace falta, las cifras nunca (sin saltos de línea dentro de una cifra). Mismo fondo que la
// tarjeta de la simulación (lámina 12b). Inter; nada en rojo. La usan la barra del depto y la conversación del mapa. Lo fija FRANCO-DEPTO.
// ─────────────────────────────────────────────────────────────────────────────
import type { MensajeFranco } from "@/lib/franco-conversa/base/conversar";
import "./tarjeta-sim.css";

/** Una cifra no se corta: sus espacios pasan a ser duros. Un veredicto («AJUSTA SUPUESTOS») sí puede partir en dos líneas. */
const entera = (s: string) => (/\d/.test(s) ? s.replace(/ /g, "\u00a0") : s);

export function TarjetaComparacion({ m }: { m: Extract<MensajeFranco, { tipo: "comparacion" }> }) {
  return (
    <div className="fs-tarjeta fs-cmp" data-franco-cmp="tarjeta">
      <div className="fs-cab"><span className="fs-titulo" data-franco-cmp="titulo">{m.titulo}</span></div>
      <table className="fs-cmp-tabla">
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
