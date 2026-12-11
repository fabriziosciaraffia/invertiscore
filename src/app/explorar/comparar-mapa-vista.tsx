"use client";

// ─────────────────────────────────────────────────────────────────────────────
// COMPARAR EN EL MAPA (el recorrido de la página, tanda 1, 09-dic-2026; lámina 14a). Los deptos marcados con «+ Comparar», lado a lado,
// con lo mismo que dice su tarjeta y la frase de quién gana arriba (lib/explorar/comparar-mapa.ts › quienGana). La cifra mejor de cada
// fila va en azul. «Ver este depto» vuelve al mapa con ese pin abierto, donde verlo cuesta lo de siempre. Abajo, lo que no se ve en el
// mapa (y en renta corta, que el ingreso se estima por zona). Una sola acción principal en la pantalla: la frase manda, los botones son
// de borde.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { metroCercano, textoLugar } from "@/lib/explorar/lugar";
import { capRatePct } from "@/lib/explorar/explorar";
import { claseDePin, esNegociado, type PinNegociado } from "@/lib/explorar/capa-negociar";
import type { PinMapa } from "@/lib/explorar/portal";
import { arriendoDicho, COMPARAR_MAPA_COPY as K, nombresComparar, quienGana, type DeptoCmpMapa } from "@/lib/explorar/comparar-mapa";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { useLugares } from "./tarjeta-pin";
import { useCodigos } from "./use-codigos";
import { formaCabecera, partirNombre, sinCortarCodigo } from "@/lib/explorar/codigo";
// La frase de la comparación sin el código partido ni el «%» solo en el último renglón (a 360 px «5,4 %» quedaba «5,4» / «%.»).
const sinCortarFrase = (t: string) => sinCortarCodigo(t).replace(/(\d) %/g, "$1\u00a0%");

const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const pct = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
// La etiqueta del veredicto sale de su único módulo (tier ETIQUETA); «No conviene» es la de la capa del mapa, no un veredicto.
const VEREDICTO: Record<DeptoCmpMapa["clase"], string> = { comprar: etiquetaVeredicto("COMPRAR"), ajustar: etiquetaVeredicto("AJUSTA SUPUESTOS"), no: "No conviene" };

/** De los pines marcados a las columnas, con las mismas condiciones en todas (los flujos ya vienen al plazo de la comparación). */
export function columnasComparar(pines: readonly PinMapa[], o: { uf: number | null; flujo: (p: PinMapa) => number | null; lugar: (p: PinMapa) => string | null; codigos?: Readonly<Record<string, number>> }): DeptoCmpMapa[] {
  // Con el código de cada uno (el identificador, 11-dic-2026): «La Moneda · F-48213».
  const nombres = nombresComparar(pines.map((p) => ({ avisoId: p.avisoId, lugar: o.lugar(p), comuna: p.comuna, tipologia: p.tipologia, precioUF: p.precioUF, codigo: o.codigos?.[p.avisoId] ?? null })));
  return pines.map((p) => {
    const clase = claseDePin(p);
    const neg = esNegociado(p) ? (p as PinNegociado).neg.p : null;
    return { avisoId: p.avisoId, nombre: nombres[p.avisoId], dormitorios: p.dormitorios, m2: p.m2, banos: p.banos, precioUF: p.precioUF, arriendo: p.arriendo, rindePct: capRatePct(p.arriendo, p.precioUF, o.uf), flujo: o.flujo(p), clase, score: p.score, convieneDesdeUF: neg };
  });
}

/** Los nombres de los marcados (para la franja de arriba, lámina 14c): los mismos que dirán las columnas. */
export function useNombresComparar(pines: readonly PinMapa[]): Record<string, string> {
  const metros = useMemo(() => new Map(pines.map((p) => [p.avisoId, Number.isFinite(p.lat) && Number.isFinite(p.lng) ? metroCercano(p.lat, p.lng) : null])), [pines]);
  const lugares = useLugares(pines.filter((p) => !metros.get(p.avisoId)).map((p) => p.avisoId));
  const codigos = useCodigos(pines.map((p) => p.avisoId));
  return nombresComparar(pines.map((p) => { const m = metros.get(p.avisoId); return { avisoId: p.avisoId, lugar: m ? textoLugar(m, null) : lugares[p.avisoId] ?? null, comuna: p.comuna, tipologia: p.tipologia, precioUF: p.precioUF, codigo: codigos[p.avisoId] ?? null }; }));
}

/** La mejor de una fila (para el azul): la de mayor valor, o la de menor si `menor`; ninguna si empatan o falta alguna. */
function mejor(vals: Array<number | null>, menor = false): number {
  if (vals.some((v) => v == null)) return -1;
  const xs = vals as number[];
  const m = menor ? Math.min(...xs) : Math.max(...xs);
  return xs.filter((v) => v === m).length === 1 ? xs.indexOf(m) : -1;
}

export function CompararMapa({ pines, uf, flujo, str, plazo, pie, alVolver, alVer, alQuitar, alAgregar }: {
  pines: readonly PinMapa[];
  uf: number | null;
  flujo: (p: PinMapa) => number | null;
  /** En renta corta: el ingreso, y la línea de que se estima por zona. */
  str: boolean;
  plazo: number;
  pie: number;
  alVolver: () => void;
  alVer: (p: PinMapa) => void;
  alQuitar: (avisoId: string) => void;
  /** «Agregar otro depto» (lámina 14d): vuelve al mapa a elegir el tercero; null con tres. */
  alAgregar: (() => void) | null;
}) {
  const ids = pines.map((p) => p.avisoId);
  const tipos = useCalle(ids);
  const metros = useMemo(() => new Map(pines.map((p) => [p.avisoId, Number.isFinite(p.lat) && Number.isFinite(p.lng) ? metroCercano(p.lat, p.lng) : null])), [pines]);
  const lugares = useLugares(pines.filter((p) => !metros.get(p.avisoId)).map((p) => p.avisoId));
  const lugarDe = (p: PinMapa): string | null => { const m = metros.get(p.avisoId); return m ? textoLugar(m, null) : lugares[p.avisoId] ?? null; };
  const codigos = useCodigos(ids);
  const cols = columnasComparar(pines, { uf, flujo, lugar: lugarDe, codigos });
  const frase = quienGana(cols);
  const corte = frase.indexOf(":");
  const [fuerte, resto] = corte > 0 && corte < 60 ? [frase.slice(0, corte + 1), frase.slice(corte + 1)] : ["", frase];
  const azulPrecio = mejor(cols.map((c) => c.precioUF), true), azulRinde = mejor(cols.map((c) => c.rindePct)), azulFlujo = mejor(cols.map((c) => c.flujo));
  const raiz = useRef<HTMLElement>(null);
  const volver = useRef(alVolver);
  volver.current = alVolver;
  // Escape vuelve al mapa; al abrir (una vez), el foco va al título: el lector de pantalla dice dónde está.
  useEffect(() => {
    raiz.current?.querySelector<HTMLElement>("h1")?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") volver.current(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);
  // LA CABECERA DE LAS COLUMNAS (el identificador, 12-dic-2026): el nombre arriba y el código en su propio renglón, a la misma altura en
  // todas las columnas (es una fila más del subgrid). En notebook y escritorio, «Nombre · F-…» en una línea si cabe en todas; se vuelve a
  // medir cuando cambia el ancho.
  const [forma, setForma] = useState<"linea" | "apilado">("apilado");
  const claveNombres = cols.map((c) => c.nombre).join("|");
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const medir = () => {
      const medidas = Array.from(el.querySelectorAll<HTMLElement>('[data-explorar="comparar-nombre"]')).map((p) => {
        const s = document.createElement("span");
        s.textContent = p.textContent;
        s.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0";
        p.appendChild(s);
        const lleno = s.getBoundingClientRect().width;
        s.remove();
        return { lleno, caja: p.clientWidth };
      });
      setForma(formaCabecera(medidas, window.innerWidth));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [claveNombres]);

  return (
    <section ref={raiz} className="ex-cmp" data-explorar="comparar" data-n={cols.length} data-forma={forma} aria-label={K.titulo}>
      <div className="ex-cmp-cab">
        <h1 className="ex-cmp-titulo" tabIndex={-1}>{K.titulo}</h1>
        <button type="button" className="ex-cmp-volver" onClick={alVolver} data-explorar="comparar-volver">{K.volver}</button>
      </div>
      <p className="ex-cmp-frase" data-explorar="comparar-frase">{fuerte && <b>{sinCortarFrase(fuerte)}</b>}{sinCortarFrase(resto)}</p>
      <div className="ex-cmp-cols" style={{ ["--ex-cmp-n" as string]: cols.length }}>
        {cols.map((c, i) => {
          const p = pines[i];
          const neg = (c.flujo ?? 0) < 0;
          const partes = partirNombre(c.nombre);
          return (
            <div key={c.avisoId} className="ex-cmp-col" data-explorar="comparar-col" data-aviso={c.avisoId}>
              <ImagenDepto avisoId={c.avisoId} tipo={tipos[c.avisoId]} clase="ex-cmp-img" veredicto={c.clase} />
              <p className="ex-cmp-nombre" data-explorar="comparar-nombre">{partes.nombre}{partes.codigo && <span className="ex-cmp-cod-linea f-codigo"> · {partes.codigo}</span>}</p>
              <p className="ex-cmp-cod f-codigo" data-explorar="comparar-codigo">{partes.codigo ?? ""}</p>
              <p className="ex-cmp-tipo">{[p.tipologia, `${miles(p.m2)} m²`].filter(Boolean).join(" · ")}</p>
              <dl className="ex-cmp-filas">
                <div><dt>{K.publicado}</dt><dd data-mejor={azulPrecio === i ? "1" : undefined} data-explorar="comparar-precio">UF {miles(c.precioUF)}</dd></div>
                <div><dt>{str ? K.ingreso : K.arriendo}</dt><dd>{c.arriendo != null ? `$${miles(arriendoDicho(c.arriendo))}` : "—"}</dd></div>
                <div><dt>{K.rinde}</dt><dd data-mejor={azulRinde === i ? "1" : undefined} data-explorar="comparar-rinde">{c.rindePct != null ? pct(c.rindePct) : "—"}</dd></div>
                <div><dt>{neg ? K.pones : K.sobran}</dt><dd data-mejor={azulFlujo === i ? "1" : undefined} data-explorar="comparar-flujo">{c.flujo != null ? `${neg ? "−" : "+"}$${miles(c.flujo)}` : "—"}</dd></div>
                <div><dt>{K.veredicto}</dt><dd data-explorar="comparar-veredicto" data-clase={c.clase}>{VEREDICTO[c.clase]}{c.score != null && c.clase !== "no" ? ` · ${c.score}` : ""}</dd></div>
              </dl>
              <button type="button" className="ex-cmp-ver" onClick={() => alVer(p)} data-explorar="comparar-ver">{K.ver}</button>
              <button type="button" className="ex-cmp-quitar" onClick={() => alQuitar(c.avisoId)} aria-label={K.quitar(c.nombre)} data-explorar="comparar-quitar">{K.quitarColumna}</button>
            </div>
          );
        })}
      </div>
      {alAgregar && <button type="button" className="ex-cmp-sec" onClick={alAgregar} data-explorar="comparar-agregar-otro">{K.agregarOtro}</button>}
      <p className="ex-cmp-nota" data-explorar="comparar-nota">{K.condiciones(pie, plazo)} {K.nota}</p>
      {str && <p className="ex-cmp-nota" data-explorar="comparar-nota-str">{K.notaStr}</p>}
    </section>
  );
}
