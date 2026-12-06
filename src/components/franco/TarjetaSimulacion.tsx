// ─────────────────────────────────────────────────────────────────────────────
// LA TARJETA DE LA SIMULACIÓN (Franco dentro del depto, parte 2, 06-dic-2026; lámina 12b). El degradado azul a ciruela, el título en
// mayúsculas con lo que cambió, solo las cifras que cambian (lo de antes tachado, lo nuevo en negrita) y el chip «Pasa a X» si cambia el
// veredicto. La frase de abajo va aparte, como texto de Franco. La usan la barra del depto y la conversación del mapa (el hilo es uno).
// Inter, como toda la app; nada en rojo. Lo fija el tier FRANCO-DEPTO §7.
// ─────────────────────────────────────────────────────────────────────────────
import type { MensajeFranco } from "@/lib/franco-conversa/base/conversar";
import "./tarjeta-sim.css";

export function TarjetaSimulacion({ m }: { m: Extract<MensajeFranco, { tipo: "simulacion" }> }) {
  return (
    <div className="fs-tarjeta" data-franco-sim="tarjeta">
      <div className="fs-cab">
        <span className="fs-titulo" data-franco-sim="titulo">{m.titulo}</span>
        {m.chip && <span className="fs-chip" data-franco-sim="chip">{m.chip}</span>}
      </div>
      <dl className="fs-filas">
        {m.filas.map((f) => (
          <div key={f.k} className="fs-fila" data-franco-sim="fila">
            <dt>{f.k}</dt>
            <dd><s aria-label={`antes ${f.antes}`}>{f.antes}</s> <b>{f.despues}</b></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
