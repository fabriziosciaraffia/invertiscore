"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA COMPARACIÓN DENTRO DE MIS DEPTOS (15-dic-2026; lámina 15a). El mismo bloque de la comparación del mapa (comparar-mapa-vista.tsx):
// la frase de quién gana arriba, una columna por depto con las mismas filas, la mejor cifra de cada fila en azul y la línea del supuesto.
// Usa las MISMAS reglas de estilo del mapa (`.ex-cmp-*` de explorar.css); solo cambia dónde va: en la página, no encima del mapa
// (`.md-cmp` en mis-deptos.css). La regla de cada cifra vive en lib/mis-deptos/comparar-mis.ts. «Volver a Mis deptos» (y Escape, y
// atrás del navegador) vuelve a la lista.
// ─────────────────────────────────────────────────────────────────────────────
import "@/app/explorar/explorar.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { arriendoDicho, cifraAlMes, COMPARAR_MAPA_COPY as K, quienGana } from "@/lib/explorar/comparar-mapa";
import { formaCabecera, partirNombre, sinCortarCodigo } from "@/lib/explorar/codigo";
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";
import { MarcaF } from "@/components/chrome/MarcaF";
import { MIS_DEPTOS_COPY as C, MARCADOS_MAX, PARAM_MARCAR, URL_MIS_DEPTOS, type FilaMisDeptos, type VeredictoMis } from "@/lib/mis-deptos/mis-deptos";
import { COMPARAR_MIS_COPY as M, celdaOfertar, columnasMisDeptos, conFilaOfertar, etiquetaPrecio, veredictoVisible, verColumna } from "@/lib/mis-deptos/comparar-mis";

const sinCortarFrase = (t: string) => sinCortarCodigo(t).replace(/(\d) %/g, "$1 %");
const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const pct = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
// Las etiquetas del veredicto, las mismas de la comparación del mapa.
const VEREDICTO: Record<VeredictoMis, string> = { comprar: etiquetaVeredicto("COMPRAR"), ajustar: etiquetaVeredicto("AJUSTA SUPUESTOS"), no: "No conviene" };

/** La mejor de una fila (para el azul): la de mayor valor, o la de menor si `menor`; ninguna si empatan o falta alguna. */
function mejor(vals: Array<number | null>, menor = false): number {
  if (vals.some((v) => v == null)) return -1;
  const xs = vals as number[];
  const m = menor ? Math.min(...xs) : Math.max(...xs);
  return xs.filter((v) => v === m).length === 1 ? xs.indexOf(m) : -1;
}

export function CompararMisDeptos({ filas }: { filas: readonly FilaMisDeptos[] }) {
  const router = useRouter();
  const tipos = useCalle(filas.filter((f) => f.publicado).map((f) => f.avisoId));
  const cols = columnasMisDeptos(filas);
  const str = filas[0]?.modalidad === "corta";
  const ofertar = conFilaOfertar(filas);
  const frase = quienGana(cols);
  const corte = frase.indexOf(":");
  const [fuerte, resto] = corte > 0 && corte < 60 ? [frase.slice(0, corte + 1), frase.slice(corte + 1)] : ["", frase];
  const azulPrecio = mejor(cols.map((c) => c.precioUF || null), true), azulRinde = mejor(cols.map((c) => c.rindePct)), azulFlujo = mejor(cols.map((c) => c.flujo));
  const raiz = useRef<HTMLElement>(null);
  // Escape vuelve a la lista; al abrir, el foco va al título.
  useEffect(() => {
    raiz.current?.querySelector<HTMLElement>("h1")?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") router.push(URL_MIS_DEPTOS); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [router]);
  // La cabecera de las columnas, como en el mapa: «Nombre · F-…» en una línea si cabe en todas; si no, el código en su renglón.
  const [forma, setForma] = useState<"linea" | "apilado">("apilado");
  const claveNombres = cols.map((c) => c.nombre).join("|");
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const medir = () => {
      const medidas = Array.from(el.querySelectorAll<HTMLElement>('[data-mis-deptos="comparar-nombre"]')).map((p) => {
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
    <section ref={raiz} className="ex-cmp md-cmp" data-mis-deptos="comparar" data-n={cols.length} data-forma={forma} data-ofertar={ofertar ? "1" : "0"} aria-label={M.titulo}>
      <div className="ex-cmp-cab">
        <h1 className="ex-cmp-titulo" tabIndex={-1}>{M.titulo}</h1>
        <a className="ex-cmp-volver md-cmp-volver" href={URL_MIS_DEPTOS} data-mis-deptos="comparar-volver">{M.volver}</a>
      </div>
      {/* En computador (lámina 25a) la frase va en la columna del costado, en una tarjeta con su título, y debajo la clave del azul. En el
          celular el envoltorio no existe para el diseño (display: contents) y la frase queda arriba de las columnas, como antes. */}
      <div className="md-cmp-lado" data-mis-deptos="comparar-lado">
        <div className="md-cmp-conclusion">
          <span className="md-cmp-k" data-mis-deptos="comparar-conclusion"><span className="md-cmp-marca" aria-hidden="true"><MarcaF tamano={14} /></span>{M.conclusion}</span>
          <p className="ex-cmp-frase" data-mis-deptos="comparar-frase">{fuerte && <b>{sinCortarFrase(fuerte)}</b>}{sinCortarFrase(resto)}</p>
        </div>
        <p className="md-cmp-azul" data-mis-deptos="comparar-azul">{M.azul}</p>
      </div>
      <div className="ex-cmp-cols" style={{ ["--ex-cmp-n" as string]: cols.length }}>
        {cols.map((c, i) => {
          const f = filas[i];
          const partes = partirNombre(c.nombre);
          const v = veredictoVisible(f);
          const ver = verColumna(f);
          const oft = celdaOfertar(f);
          const tipo = [c.dormitorios != null ? `${c.dormitorios}D${c.banos ?? 1}B` : null, c.m2 ? `${miles(c.m2)} m²` : null].filter(Boolean).join(" · ");
          return (
            <div key={c.avisoId} className="ex-cmp-col" data-mis-deptos="comparar-col" data-aviso={c.avisoId} data-tipo={f.tipo} data-publicado={f.publicado ? "1" : "0"}>
              {f.publicado
                ? <ImagenDepto avisoId={c.avisoId} tipo={tipos[c.avisoId]} clase="ex-cmp-img" veredicto={c.clase} />
                : <span className="ex-cmp-img md-cmp-fuera" data-mis-deptos="comparar-ya-no-esta">{C.yaNoEsta}</span>}
              <p className="ex-cmp-nombre" data-mis-deptos="comparar-nombre">{partes.nombre}{partes.codigo && <span className="ex-cmp-cod-linea f-codigo"> · {partes.codigo}</span>}</p>
              <p className="ex-cmp-cod f-codigo" data-mis-deptos="comparar-codigo">{partes.codigo ?? ""}</p>
              <p className="ex-cmp-tipo">{tipo}</p>
              <dl className="ex-cmp-filas">
                <div><dt>{etiquetaPrecio(f)}</dt><dd data-mejor={azulPrecio === i ? "1" : undefined} data-mis-deptos="comparar-precio">{c.precioUF ? `UF ${miles(c.precioUF)}` : "—"}</dd></div>
                <div><dt>{str ? K.ingreso : K.arriendo}</dt><dd data-mis-deptos="comparar-arriendo">{c.arriendo != null ? `$${miles(arriendoDicho(c.arriendo))}` : "—"}</dd></div>
                <div><dt>{K.rinde}</dt><dd data-mejor={azulRinde === i ? "1" : undefined} data-mis-deptos="comparar-rinde">{c.rindePct != null ? pct(c.rindePct) : "—"}</dd></div>
                <div><dt>{cifraAlMes(c.flujo).et}</dt><dd data-mejor={azulFlujo === i ? "1" : undefined} data-mis-deptos="comparar-flujo">{cifraAlMes(c.flujo).v}</dd></div>
                <div><dt>{K.veredicto}</dt><dd data-mis-deptos="comparar-veredicto" data-clase={v ?? undefined}>{v ? VEREDICTO[v] : "—"}</dd></div>
                {ofertar && <div><dt>{M.ofertar}</dt><dd data-mis-deptos="comparar-ofertar" data-cifra={oft.cifra ? "1" : "0"}>{oft.v}</dd></div>}
              </dl>
              <a className="ex-cmp-ver md-cmp-ver" href={ver.href} data-mis-deptos="comparar-ver">{ver.texto}</a>
            </div>
          );
        })}
        {/* El espacio libre de la tercera columna (lámina 25a, solo en computador): vuelve a la lista con estos marcados para sumar otro. */}
        {cols.length < MARCADOS_MAX && (
          <a className="md-cmp-agregar" href={`${URL_MIS_DEPTOS}?${PARAM_MARCAR}=${filas.map((f) => f.informeId).filter(Boolean).join(",")}`} data-mis-deptos="comparar-agregar">
            <span aria-hidden="true" className="md-cmp-mas">+</span>{M.agregar}
          </a>
        )}
      </div>
      <p className="ex-cmp-nota" data-mis-deptos="comparar-nota">{M.condiciones}</p>
    </section>
  );
}
