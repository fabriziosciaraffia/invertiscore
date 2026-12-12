"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA TARJETA DEL CONTADOR (25-nov-2026, láminas 5 y 8; rediseñada el 26-nov-2026 con la lámina 5d «La tarjeta del contador», revisión
// de Claude y Fabrizio del preview). Flota sobre el mapa, arriba a la izquierda (en el teléfono, de lado a lado):
//   «4.513» grande y en azul, «de 19.056 deptos convienen» y, a la derecha, la flecha que la pliega;
//   una barra fina con la proporción de Comprar, Ajustar y No conviene, en sus tres colores;
//   los tres veredictos como casillas con su número: prendido con fondo suave del color, borde del color y un check; apagado, blanco,
//   gris y con la casilla vacía. Tocar una apaga ese veredicto en el mapa. En el teléfono se deslizan de lado si no caben.
// PLEGADA, una sola línea con el número y «de 19.056 deptos convienen», que sigue cambiando con los filtros; la misma flecha la abre.
// El navegador recuerda si la persona la dejó plegada (localStorage). La flecha se llama «Plegar» o «Desplegar» y es un botón.
// La (i) de «¿Cómo se calcula?» volvió a la barra de arriba y «Ver lista» flota abajo al centro (explorar-cliente.tsx).
// El número de «convienen» es el de los Comprar: el mismo de la landing y de /deptos (mapa-todos.ts › textoContador). Sin manejadores
// (el esqueleto de carga), las casillas no hacen nada todavía.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";
import { CHIP_CLASE_COPY, CLASES_MAPA, CONTADOR_COPY, cifraChipClase, proporcionClases, textoChipClase, textoContador, type ClaseMapa, type ConteoClases } from "@/lib/explorar/mapa-todos";
import { PORTAL_COPY } from "@/lib/explorar/portal";

/** La llave en el navegador de «la dejó plegada». */
export const CLAVE_CONTADOR_PLEGADO = "franco_contador_plegado";
const MEDIA_TELEFONO = "(max-width: 767px)";

export function Contador({ conteo, ocultar, calculando = null, alAlternar, plegarPorTarjeta = false, lectura = null }: {
  /** La línea de la lectura atrasada (ventana-lectura.ts): se ve también plegada. null: no hay nada que decir. */
  lectura?: string | null;
  /** null mientras llega el universo. */
  conteo: ConteoClases | null;
  ocultar: readonly ClaseMapa[];
  /** El texto del avance («Calculando…»), en lugar del número. */
  calculando?: string | null;
  alAlternar?: (clase: ClaseMapa) => void;
  /** Con la tarjeta de un depto abierta en el teléfono (26-nov-2026): se ve plegada sin cambiar lo elegido; la flecha la abre solo
   *  mientras dure la tarjeta. Al cerrarse, vuelve a lo que la persona dejó. */
  plegarPorTarjeta?: boolean;
}) {
  const [elegida, setPlegada] = useState(false);
  const [abiertaConTarjeta, setAbiertaConTarjeta] = useState(false);
  useEffect(() => { if (!plegarPorTarjeta) setAbiertaConTarjeta(false); }, [plegarPorTarjeta]);
  const plegada = plegarPorTarjeta ? !abiertaConTarjeta : elegida;
  // QUE SE NOTE QUE SE TOCAN (26-nov-2026): la casilla reacciona al pasar el mouse y al presionar (explorar.css) y dice lo que hace
  // (title). Sin línea de ayuda: la tarjeta se está achicando y la casilla prendida/apagada ya se lee sola (decisión de Fabrizio).
  // Lo que dejó la persona la última vez (después del primer pintado: el servidor no sabe).
  // EN EL TELÉFONO PARTE PLEGADA (asesoría e2, lámina MovilLimpio): una línea, y se abre al tocarla, salvo que la persona la haya dejado abierta.
  useEffect(() => {
    try {
      const v = window.localStorage.getItem(CLAVE_CONTADOR_PLEGADO);
      if (v === "1" || (v == null && typeof window.matchMedia === "function" && window.matchMedia(MEDIA_TELEFONO).matches)) setPlegada(true);
    } catch { /* sin almacenamiento */ }
  }, []);
  const alternarPliegue = () => plegarPorTarjeta ? setAbiertaConTarjeta((x) => !x) : setPlegada((x) => {
    try { window.localStorage.setItem(CLAVE_CONTADOR_PLEGADO, x ? "0" : "1"); } catch { /* sin almacenamiento */ }
    return !x;
  });
  const t = conteo && !calculando ? textoContador(conteo) : null;
  const prop = conteo ? proporcionClases(conteo) : null;
  return (
    <section className="ex-contador" aria-label={CONTADOR_COPY.region} data-explorar="contador" data-plegada={plegada ? "1" : undefined}>
      <div className="ex-contador-cab">
        <p className="ex-contador-n" aria-live="polite" data-explorar="contador-n">
          {t ? (<><b className="ex-contador-big" data-explorar="contador-numero">{t.numero}</b> <span>{plegada ? t.restoCorto : t.resto}</span></>) : <span>{calculando ?? PORTAL_COPY.calculando}</span>}
        </p>
        <button type="button" className="ex-contador-pliegue" aria-expanded={!plegada} aria-label={plegada ? CONTADOR_COPY.desplegar : CONTADOR_COPY.plegar} title={plegada ? CONTADOR_COPY.desplegar : CONTADOR_COPY.plegar} data-explorar="contador-pliegue" onClick={alternarPliegue}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={plegada ? "M6 9l6 6 6-6" : "M6 15l6-6 6 6"} /></svg>
        </button>
      </div>
      {lectura && <p className="ex-contador-lectura" data-explorar="contador-lectura">{lectura}</p>}
      {!plegada && (
        <>
          <div className="ex-proporcion" role="img" aria-label={conteo ? CLASES_MAPA.map((c) => textoChipClase(c, conteo[c])).join(", ") : PORTAL_COPY.calculando} data-explorar="contador-proporcion">
            {CLASES_MAPA.map((c) => <span key={c} data-clase={c} style={{ width: `${prop ? prop[c] : 0}%` }} />)}
          </div>
          <div className="ex-contador-chips" role="group" aria-label={CONTADOR_COPY.grupo}>
            {CLASES_MAPA.map((c) => {
              const apagado = ocultar.includes(c);
              return (
                <button key={c} type="button" className="ex-vc" data-clase={c} data-off={apagado ? "1" : undefined} aria-pressed={!apagado}
                  aria-label={conteo ? `${textoChipClase(c, conteo[c])}${apagado ? ", apagado" : ""}` : CHIP_CLASE_COPY[c]} title={CONTADOR_COPY.accion(c, apagado)}
                  data-explorar={`chip-${c}`} onClick={alAlternar ? () => alAlternar(c) : undefined}>
                  <span className="ex-ck" aria-hidden="true">{!apagado && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>}</span>
                  {/* «Comprar · 4.531» en una línea en el PC; en el teléfono el nombre arriba y la cifra abajo, para que las tres casillas
                      quepan a 390 sin correr de lado (26-nov-2026: la tercera quedaba cortada). */}
                  <span className="ex-vc-t">{CHIP_CLASE_COPY[c]}{conteo && <><span className="ex-vc-sep"> · </span><span className="ex-vc-n">{cifraChipClase(conteo[c])}</span></>}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
