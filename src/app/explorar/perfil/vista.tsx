"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA VISTA DE MI PERFIL DE INVERSIÓN (asesoría e2, lámina MovilLimpio, pantalla 5). Arriba la barra con degradado (el ícono, el título y
// «Mapa»); la tarjeta del tope con su tipo de perfil y «Ajustar mis números»; sus deptos; «Lo que mejora tu resultado» con cifras del
// motor; «Lo que suele pedir el banco»; «Para afinar tu perfil» con el informe de la CMF (se abre aparte; subirlo no se construye). Abajo,
// fijo, el rojo «Seguir con estos deptos» y el botón de Franco. Sin «Descargar». Todo con `ph-no-capture`.
// UN SOLO PERFIL (arreglos antes del merge, 30-nov-2026, §29.1): la hoja ya no dibuja el perfil; lo que solo estaba ahí y sirve vive
// acá, sin repetir nada: las etiquetas verdaderas y la prueba de tasa de cada depto, «Ver en el mapa», el plazo corto, «encontré N» con
// «Avísame» de los nuevos, lo de boletas y la segunda vivienda, y los pasos de la lupa si respondió que sí.
// ─────────────────────────────────────────────────────────────────────────────
import "../asesoria/asesoria.css";
import "./perfil.css";
import { useState } from "react";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { ASESORIA_COPY, miles, pesos, uf } from "@/lib/asesoria/copy";
import { MI_PERFIL_COPY as M, PASO_LUPA_PAGINA, URL_ABRIR_CHAT, URL_AJUSTAR, URL_CMF_DEUDAS, urlVerEnMapa } from "@/lib/asesoria/mi-perfil";
import type { MiPerfil } from "@/lib/asesoria/mi-perfil-servidor";
import { urlSeguirDeptos } from "../asesoria/asesoria";
import { MarcaF } from "@/components/chrome/MarcaF";

const tipologia = (d: number) => (d === 0 ? "Estudio" : `${d}D`);
const P = ASESORIA_COPY.perfil;

/** «Avísame» de los nuevos, con menos de 3 deptos: se guarda en el perfil (sin correos). */
function Nuevos({ dicho, sinTexto = false }: { dicho: boolean; /** Sin pie ya va el mensaje de los nuevos arriba: solo el botón. */ sinTexto?: boolean }) {
  const [ya, setYa] = useState(dicho);
  const [enviando, setEnviando] = useState(false);
  if (ya) return <p className="mp-vacio" data-mi-perfil="nuevos-listo">{ASESORIA_COPY.nuevos.listo}</p>;
  return (
    <div className="mp-nuevos" data-mi-perfil="nuevos">
      {!sinTexto && <span>{ASESORIA_COPY.nuevos.oferta}</span>}
      <button type="button" className="mp-boton" disabled={enviando} data-mi-perfil="nuevos-avisame"
        onClick={() => { setEnviando(true); void fetch("/api/asesoria/interes-nuevos", { method: "POST" }).then((r) => { if (r.ok) setYa(true); }).catch(() => {}).finally(() => setEnviando(false)); }}>
        {ASESORIA_COPY.nuevos.boton}
      </button>
    </div>
  );
}

export function VistaMiPerfil({ m }: { m: MiPerfil }) {
  const ids = m.deptos.map((d) => d.id);
  const tipos = useCalle(ids);
  const mejoras = [
    m.mejora.pie?.tipo === "deptos" ? { k: "pie", t: M.masPie.t(m.mejora.pie.pieUF), c: M.masPie.c(m.mejora.pie.desde, m.mejora.pie.n, m.mejora.lugar) } : null,
    m.mejora.aporte ? { k: "aporte", t: M.masAporte.t(m.mejora.aporte.aporte), c: M.masAporte.c(m.mejora.aporte.desde, m.mejora.aporte.n, m.mejora.lugar) } : null,
    m.mejora.pie?.tipo === "tope" ? { k: "pie", t: M.masPieTope.t(m.mejora.pie.masUF), c: M.masPieTope.c(m.mejora.pie.topeUF) } : null,
    m.mejora.otraRenta != null ? { k: "renta", t: M.otraRenta.t, c: M.otraRenta.c(m.mejora.otraRenta) } : null,
    m.mejora.preaprobacion ? { k: "preaprobacion", t: M.preaprobacion.t, c: M.preaprobacion.c } : null,
  ].filter((x): x is { k: string; t: string; c: string } => !!x);
  return (
    <div className="mp as-raiz ph-no-capture" data-mi-perfil="pagina">
      {/* Una barra, no un <header>: el único encabezado del sitio es HeaderFranco (tier HEADER-ÚNICO). */}
      <div className="mp-barra" role="banner">
        <a className="mp-logo" href="/explorar" aria-label="Franco"><MarcaF tamano={30} /></a>
        <h1 className="mp-titulo">{M.titulo}</h1>
        <a className="mp-mapa" href="/explorar" data-mi-perfil="mapa">{M.mapa}</a>
      </div>
      <main className="mp-cuerpo">
        <section className="as-tope mp-tope" data-mi-perfil="tope">
          <div className="as-banda">
            <span className="as-banda-k">{m.soloNuevos ? P.tipo[m.tipo] : M.puedes(P.tipo[m.tipo])}</span>
            {m.soloNuevos ? <span className="mp-sin-pie" data-mi-perfil="tope-sin-pie">{M.sinPieTope}</span> : <span className="as-banda-grande" data-mi-perfil="tope-cifra">{uf(m.topeUF)}</span>}
            <span className="as-banda-k">{M.linea(m.plazo, m.preaprobado)}</span>
            <a className="mp-ajustar" href={URL_AJUSTAR} data-mi-perfil="ajustar">{M.ajustar}</a>
          </div>
        </section>
        {m.conveniencia && <p className="mp-nota" data-mi-perfil="plazo-corto">{ASESORIA_COPY.formula.plazoCorto(m.plazo, m.conveniencia.x, m.conveniencia.y)} {ASESORIA_COPY.formula.plazoPorQue}</p>}

        <h2 className="mp-k">{M.tusDeptos}</h2>
        <section className="mp-tarjeta" data-mi-perfil="deptos">
          {/* Sin pie (parte C, 01-dic-2026): el mensaje de los nuevos en vez de «Ajusta tus números»; no se muestran deptos que no puede comprar. */}
          {m.soloNuevos ? <p className="mp-vacio" data-mi-perfil="cuotas-nuevos">{m.soloNuevos.cuotaPieCLP != null ? ASESORIA_COPY.cuotasNuevos.conCuota(m.soloNuevos.cuotaPieCLP) : ASESORIA_COPY.cuotasNuevos.sinCuota}</p>
            : m.deptos.length === 0 && <p className="mp-vacio">{M.sinDeptos}</p>}
          {m.deptos.length > 0 && m.deptos.length < 3 && <p className="mp-vacio" data-mi-perfil="menos">{P.menos(m.deptos.length)}</p>}
          {m.deptos.map((d) => (
            <div key={d.id} className="mp-depto" data-mi-perfil="depto" data-aviso={d.id}>
              <span className="mp-foto"><ImagenDepto avisoId={d.id} tipo={tipos[d.id]} clase="mp-foto-img" carga="lazy" /></span>
              <span className="mp-depto-d">
                {(d.masBarato || d.metro) && (
                  <span className="mp-etq" data-mi-perfil="etiquetas">
                    {d.masBarato && <span data-mi-perfil="etq-barato">{P.masBarato}</span>}
                    {d.metro && <span data-mi-perfil="etq-metro">{P.metro(d.metro.nombre, d.metro.m)}</span>}
                  </span>
                )}
                <span className="mp-depto-l">{d.comuna} · {tipologia(d.dormitorios)}{d.m2 ? ` · ${miles(d.m2)} m²` : ""}</span>
                <b className="mp-depto-precio">{uf(d.precioUF)}</b>
                {/* Lo que deja en una línea y el cap rate en la siguiente (§30.2). */}
                {d.flujo != null && <span className="mp-depto-flujo" data-neg={d.flujo < 0 ? "1" : undefined}>{d.flujo >= 0 ? `Te deja ${pesos(d.flujo)} al mes` : `Pones ${pesos(-d.flujo)} al mes`}</span>}
                {d.cap != null && <span className="mp-depto-cap">{P.cap(d.cap)}</span>}
                {d.tasa && <span className="mp-depto-tasa" data-mi-perfil="tasa">{d.tasa.aguanta ? P.aguanta : P.conPunto(d.tasa.poneCLP)}</span>}
                <a className="mp-ver" href={urlVerEnMapa(d.id)} data-mi-perfil="ver">{P.ver}</a>
              </span>
            </div>
          ))}
          {m.deptos.length < 3 && <Nuevos dicho={m.interesNuevos} sinTexto={!!m.soloNuevos} />}
        </section>

        {mejoras.length > 0 && (
          <>
            <h2 className="mp-k">{M.mejora}</h2>
            <section className="mp-tarjeta" data-mi-perfil="mejora">
              {mejoras.map((x) => (
                <div key={x.k} className="mp-fila" data-mi-perfil={`mejora-${x.k}`}><span>{x.t}</span><b>{x.c}</b></div>
              ))}
            </section>
          </>
        )}

        {m.lupa === true && (
          <>
            <h2 className="mp-k">{ASESORIA_COPY.lupa.pasosTitulo}</h2>
            {/* Cada cosa una sola vez (§30.1): solo el paso de la deuda, como una línea; boletas en el banco y la CMF en «Para afinar». */}
            <section className="mp-tarjeta" data-mi-perfil="lupa">
              <p className="mp-vacio" data-mi-perfil="lupa-paso">{PASO_LUPA_PAGINA}</p>
            </section>
          </>
        )}

        <h2 className="mp-k">{M.banco}</h2>
        <section className="mp-tarjeta" data-mi-perfil="banco">
          {m.avisos.map((a) => <p key={a} className="mp-vacio mp-aviso" data-mi-perfil={`aviso-${a}`}>{P.avisos[a]}</p>)}
          {m.banco.map((x) => <div key={x} className="mp-fila mp-check"><i aria-hidden="true" /><span>{x}</span></div>)}
        </section>

        <h2 className="mp-k">{M.afinar}</h2>
        <section className="mp-tarjeta" data-mi-perfil="afinar">
          <p className="mp-afinar">{M.afinarTexto}</p>
          <a className="mp-enlace" href={URL_CMF_DEUDAS} target="_blank" rel="noopener noreferrer" data-mi-perfil="cmf">{M.afinarEnlace} <span aria-hidden="true">↗</span><span className="mp-oculto"> (se abre en otra pestaña)</span></a>
        </section>
      </main>
      {/* La barra fija de la acción principal (no es el pie del sitio). */}
      <div className="mp-pie">
        {m.deptos.length > 0
          ? <a className="as-principal" data-rojo="1" href={urlSeguirDeptos(ids)} data-mi-perfil="seguir">{M.seguir(m.deptos.length)}</a>
          : <a className="as-principal" href={URL_AJUSTAR} data-mi-perfil="seguir-ajustar">{M.ajustar}</a>}
        <a className="mp-franco" href={URL_ABRIR_CHAT} aria-label={M.abrirChat} data-mi-perfil="franco">
          <MarcaF tamano={30} />
        </a>
      </div>
    </div>
  );
}
