// ─────────────────────────────────────────────────────────────────────────────
// EL ESQUELETO DE ENTRADA DE MI PERFIL (punto 13 de la FASE 0 del paso 6, 18-dic-2026). Mientras el servidor lee el perfil y calcula el tope,
// la misma barra, el título y la forma de la página, con «Calculando tu tope…» donde va la tarjeta. Sin datos ni pedidos: solo la forma.
// Los tiempos de referencia (local con build y start, en frío y en caliente) van en el reporte de la parte C. Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
import "../asesoria/asesoria.css";
import "./perfil.css";
import { MarcaF } from "@/components/chrome/MarcaF";
import { PERFIL_PAGINA as P } from "@/lib/asesoria/mi-perfil-pagina";

export default function CargandoMiPerfil() {
  return (
    <div className="mp as-raiz" data-mi-perfil="cargando" aria-busy="true">
      <div className="mp-barra" role="banner">
        <a className="mp-logo" href="/explorar" aria-label="Franco"><MarcaF tamano={28} /></a>
        <a className="mp-mapa" href="/explorar">{P.mapa}</a>
      </div>
      <main className="mp-cuerpo">
        <h1 className="mp-h1">{P.titulo}</h1>
        <section className="mp-esq-tope">
          <p className="mp-esq-calculando" role="status">{P.calculando}</p>
          <span className="mp-esq mp-esq-linea" />
          <span className="mp-esq mp-esq-cifra" />
        </section>
        <span className="mp-esq mp-esq-boton" />
        <span className="mp-esq mp-esq-k" />
        {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="mp-esq mp-esq-fila" />)}
      </main>
    </div>
  );
}
