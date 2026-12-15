"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA VISTA DE MIS DEPTOS (15-dic-2026; láminas 21 y 21a). Arriba la barra con degradado; el título; las pestañas solo con informes de
// las dos modalidades; las filas (casilla, foto, «Comuna · calle», el código en su renglón, tipología con m² y precio, el veredicto); y
// abajo, fijo, UN solo botón negro y el círculo de Franco. La regla de cada cosa vive en lib/mis-deptos/mis-deptos.ts; la página real y
// /dev/mis-deptos dibujan esta misma vista.
// ─────────────────────────────────────────────────────────────────────────────
import "./mis-deptos.css";
import { useMemo, useState } from "react";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { MarcaF } from "@/components/chrome/MarcaF";
import { URL_ABRIR_CHAT, MI_PERFIL_COPY } from "@/lib/asesoria/mi-perfil";
import { CompararMisDeptos } from "./comparar";
import {
  MARCADOS_MAX, MIS_DEPTOS_COPY as C, botonMisDeptos, codigoFila, hrefFila, lineaFila, pestanasMisDeptos, sePuedeMarcar, tituloFila,
  type FilaMisDeptos, type ModalidadMis,
} from "@/lib/mis-deptos/mis-deptos";

function Barra({ f }: { f: Extract<FilaMisDeptos, { tipo: "orden" }> }) {
  const tuyo = f.estado.tono === "ciruela";
  return (
    <span className={`md-pasos${tuyo ? " md-pasos-tuyo" : ""}`} aria-hidden="true" data-mis-deptos="pasos">
      {f.camino.pasos.map((e, i) => <span key={i} className={`md-paso md-paso-${e}`} data-estado={e} />)}
    </span>
  );
}

function Fila({ f, marcado, bloqueada, alMarcar, foto }: { f: FilaMisDeptos; marcado: boolean; bloqueada: boolean; alMarcar: () => void; foto: "foto" | "mapa" | undefined }) {
  const titulo = tituloFila(f);
  const codigo = codigoFila(f);
  const v = f.veredicto;
  const puede = sePuedeMarcar(f);
  return (
    <div className={`md-fila${f.tipo === "orden" ? " md-fila-orden" : ""}`} data-mis-deptos="fila" data-tipo={f.tipo} data-aviso={f.avisoId} data-publicado={f.publicado ? "1" : "0"}>
      {puede ? (
        <label className="md-marca">
          <input type="checkbox" checked={marcado} disabled={bloqueada && !marcado} onChange={alMarcar} aria-label={C.marcar(titulo)} data-mis-deptos="marcar" />
          <span className="md-casilla" aria-hidden="true" />
        </label>
      ) : <span className="md-marca" aria-hidden="true" />}
      <a className="md-enlace" href={hrefFila(f)} data-mis-deptos="abrir">
        {f.publicado ? <span className="md-foto"><ImagenDepto avisoId={f.avisoId} tipo={foto} clase="md-foto-img" carga="lazy" veredicto={v ?? "comprar"} /></span>
          : <span className="md-foto md-foto-vacia" aria-hidden="true" data-mis-deptos="sin-foto" />}
        <span className="md-datos">
          <span className="md-t" data-mis-deptos="titulo">{titulo}</span>
          {codigo && <span className="md-codigo" data-mis-deptos="codigo">{codigo}</span>}
          {f.tipo === "orden" ? (
            <>
              <span className="md-linea">{lineaFila(f)}{v && <> · <b className={`md-v md-v-${v}`} data-mis-deptos="veredicto">{C.veredicto[v]}</b></>}</span>
              <span><span className={f.estado.tono === "ciruela" ? "md-chip md-chip-tuyo" : "md-chip"} data-mis-deptos="estado">{f.estado.chip}</span></span>
              <Barra f={f} />
              <span className="md-paso-t" data-mis-deptos="paso"><b>{C.paso(f.camino.actual, f.camino.total)}</b>{f.camino.nombre ? ` · ${f.camino.nombre}` : ""}</span>
            </>
          ) : (
            <>
              <span className="md-linea">{lineaFila(f)}</span>
              <span className="md-fila-pie">
                <span className="md-chip" data-mis-deptos="con-informe">{C.conInforme}</span>
                {v && <b className={`md-v md-v-${v}`} data-mis-deptos="veredicto">{C.veredicto[v]}</b>}
              </span>
            </>
          )}
          {!f.publicado && <span className="md-fuera" data-mis-deptos="ya-no-esta">{C.yaNoEsta}</span>}
        </span>
      </a>
    </div>
  );
}

/** La página: la lista, o con `comparar` (las filas a comparar, ya validadas en el servidor) la comparación de la lámina 15a. */
export function VistaMisDeptos({ filas, comparar }: { filas: FilaMisDeptos[]; comparar?: FilaMisDeptos[] }) {
  const pestanas = pestanasMisDeptos(filas);
  const [pestana, setPestana] = useState<ModalidadMis>(pestanas[0] ?? filas[0]?.modalidad ?? "larga");
  const [marcados, setMarcados] = useState<string[]>([]);
  const visibles = useMemo(() => (pestanas.length ? filas.filter((f) => f.modalidad === pestana) : filas), [filas, pestanas.length, pestana]);
  const tipos = useCalle(visibles.filter((f) => f.publicado).map((f) => f.avisoId));
  const boton = botonMisDeptos(visibles, marcados);
  const hayOrden = filas.some((f) => f.tipo === "orden");
  const cambiar = (m: ModalidadMis) => { setPestana(m); setMarcados([]); };
  const alternar = (id: string) => setMarcados((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length >= MARCADOS_MAX ? xs : [...xs, id]));
  return (
    <div className="md ph-no-capture" data-mis-deptos="pagina">
      {/* Una barra, no un <header>: el único encabezado del sitio es HeaderFranco (tier HEADER-ÚNICO). */}
      <div className="md-barra" role="banner">
        <a className="md-logo" href="/explorar" aria-label="Franco"><MarcaF tamano={26} /></a>
        <span className="md-barra-t">{C.titulo}</span>
      </div>
      {comparar && comparar.length > 0 ? <CompararMisDeptos filas={comparar} /> : (
      <main className="md-cuerpo">
        <h1 className="md-h1">{C.titulo}</h1>
        {pestanas.length > 0 ? (
          <div className="md-pestanas" role="tablist" aria-label={C.titulo} data-mis-deptos="pestanas">
            {pestanas.map((m) => (
              <button key={m} type="button" role="tab" aria-selected={pestana === m} className={`md-pestana${pestana === m ? " on" : ""}`} onClick={() => cambiar(m)} data-mis-deptos={`pestana-${m}`}>
                {m === "larga" ? C.larga : C.corta}
              </button>
            ))}
          </div>
        ) : !hayOrden && <p className="md-sub" data-mis-deptos="solo-informes">{C.soloInformes}</p>}
        <div className="md-lista" data-mis-deptos="lista">
          {visibles.map((f) => (
            <Fila key={`${f.modalidad}|${f.avisoId}`} f={f} foto={tipos[f.avisoId]} marcado={marcados.includes(f.avisoId)} bloqueada={marcados.length >= MARCADOS_MAX} alMarcar={() => alternar(f.avisoId)} />
          ))}
        </div>
      </main>
      )}
      <div className="md-pie">
        {boton && !comparar?.length ? <a className="md-principal" href={boton.href} data-mis-deptos="boton" data-tipo={boton.tipo}>{boton.texto}</a> : <span className="md-sin-boton" />}
        <a className="md-franco" href={URL_ABRIR_CHAT} aria-label={MI_PERFIL_COPY.abrirChat} data-mis-deptos="franco"><MarcaF tamano={28} /></a>
      </div>
    </div>
  );
}
