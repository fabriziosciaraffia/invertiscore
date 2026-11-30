"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA VISTA DE MI PERFIL DE INVERSIÓN (asesoría e2, lámina MovilLimpio, pantalla 5). Arriba la barra con degradado (el ícono, el título y
// «Mapa»); la tarjeta del tope con su tipo de perfil y «Ajustar mis números»; sus deptos; «Lo que mejora tu resultado» con cifras del
// motor; «Lo que suele pedir el banco»; «Para afinar tu perfil» con el informe de la CMF (se abre aparte; subirlo no se construye). Abajo,
// fijo, el rojo «Seguir con estos deptos» y el botón de Franco. Sin «Descargar». Todo con `ph-no-capture`.
// ─────────────────────────────────────────────────────────────────────────────
import "../asesoria/asesoria.css";
import "./perfil.css";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { ASESORIA_COPY, miles, pesos, uf } from "@/lib/asesoria/copy";
import { MI_PERFIL_COPY as M, URL_ABRIR_CHAT, URL_AJUSTAR, URL_CMF_DEUDAS } from "@/lib/asesoria/mi-perfil";
import type { MiPerfil } from "@/lib/asesoria/mi-perfil-servidor";
import { urlSeguirDeptos } from "../asesoria/asesoria";
import { MarcaF } from "@/components/chrome/MarcaF";

const tipologia = (d: number) => (d === 0 ? "Estudio" : `${d}D`);

export function VistaMiPerfil({ m }: { m: MiPerfil }) {
  const ids = m.deptos.map((d) => d.id);
  const tipos = useCalle(ids);
  const mejoras = [
    m.mejora.pie?.tipo === "deptos" ? { k: "pie", t: M.masPie.t(m.mejora.pie.pieUF), c: M.masPie.c(m.mejora.pie.n) } : null,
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
            <span className="as-banda-k">{M.puedes(ASESORIA_COPY.perfil.tipo[m.tipo])}</span>
            <span className="as-banda-grande" data-mi-perfil="tope-cifra">{uf(m.topeUF)}</span>
            <span className="as-banda-k">{M.linea(m.plazo, m.preaprobado)}</span>
            <a className="mp-ajustar" href={URL_AJUSTAR} data-mi-perfil="ajustar">{M.ajustar}</a>
          </div>
        </section>

        <h2 className="mp-k">{M.tusDeptos}</h2>
        <section className="mp-tarjeta" data-mi-perfil="deptos">
          {m.deptos.length === 0 && <p className="mp-vacio">{M.sinDeptos}</p>}
          {m.deptos.map((d) => (
            <div key={d.id} className="mp-depto" data-mi-perfil="depto">
              <span className="mp-foto"><ImagenDepto avisoId={d.id} tipo={tipos[d.id]} clase="mp-foto-img" carga="lazy" /></span>
              <span className="mp-depto-d">
                <span className="mp-depto-l">{d.comuna} · {tipologia(d.dormitorios)}{d.m2 ? ` · ${miles(d.m2)} m²` : ""}</span>
                <b className="mp-depto-precio">{uf(d.precioUF)}</b>
                {d.flujo != null && (
                  <span className="mp-depto-flujo" data-neg={d.flujo < 0 ? "1" : undefined}>{d.flujo >= 0 ? `Te deja ${pesos(d.flujo)} al mes` : `Pones ${pesos(-d.flujo)} al mes`}</span>
                )}
              </span>
            </div>
          ))}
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

        <h2 className="mp-k">{M.banco}</h2>
        <section className="mp-tarjeta" data-mi-perfil="banco">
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
