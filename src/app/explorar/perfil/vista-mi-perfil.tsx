"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA VISTA DE MI PERFIL DE INVERSIÓN (paso 4 del recorrido, láminas 16, 16a y 16b del canvas, 17-dic-2026). Arriba la barra (la F y
// «Mapa»); el título; la tarjeta con fondo del tope y sus tres cifras (el pie, el dividendo y lo que pondría al mes, que se agrega o se
// cambia acá: decisión 2); cuántos de los que convienen están dentro; el ÚNICO botón negro, «Ver los deptos que me alcanzan»; las
// razones. Después los 3 que mejor calzan (calculados), lo que hoy no conviene, lo que pedirá el banco; al final «Cómo se calculó» con
// «Cambiar mis datos» (el tipo de renta: decisión 3) y «Lo que mejora tu resultado». Fijo abajo, solo el círculo de Franco, como en Mis
// deptos. Sin «Afinar mi perfil» (decisión 8): espera el visto bueno. El chip del tipo de perfil, aprobado el 17-dic-2026. Todo `ph-no-capture`.
// ─────────────────────────────────────────────────────────────────────────────
// Sin CSS: los estilos los importa vista.tsx, para que el tier MI-PERFIL pueda dibujar la vista en el servidor.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { MarcaF } from "@/components/chrome/MarcaF";
import { miles, pesos, uf } from "@/lib/asesoria/copy";
import { URL_ABRIR_CHAT, urlVerEnMapa } from "@/lib/asesoria/mi-perfil";
import { OPCIONES_RENTA, PERFIL_PAGINA as P, pesosMiles, tipologiaDepto } from "@/lib/asesoria/mi-perfil-pagina";
import { tituloFila } from "@/lib/mis-deptos/mis-deptos";
import { formatearMiles } from "@/lib/asesoria/celular";
import { numeroDelCampo } from "@/lib/asesoria/recorrido";
import type { MiPerfil } from "@/lib/asesoria/mi-perfil-servidor";
import type { TipoRenta } from "@/lib/tope/regla";

const APORTE_MAX = 300_000;

/** Guarda una cosa del perfil y vuelve a pedir la página (el tope y los 3 se recalculan en el servidor). */
async function guardar(cuerpo: { aporte: number } | { tipoRenta: TipoRenta }): Promise<boolean> {
  try {
    const r = await fetch("/api/asesoria/mi-perfil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    return r.ok;
  } catch {
    return false;
  }
}

/** Una hoja: cabe entera (el contenido largo hace scroll adentro), se cierra con la ✕, con Escape y tocando afuera. */
function Hoja({ titulo, alCerrar, children, id }: { titulo: string; alCerrar: () => void; children: React.ReactNode; id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") alCerrar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [alCerrar]);
  return (
    <div className="mp-velo" onClick={alCerrar} data-mi-perfil={`hoja-${id}`}>
      <div ref={ref} className="mp-hoja" role="dialog" aria-modal="true" aria-labelledby={`mp-hoja-${id}`} onClick={(e) => e.stopPropagation()}>
        <div className="mp-hoja-cabeza">
          <h2 className="mp-hoja-t" id={`mp-hoja-${id}`}>{titulo}</h2>
          <button type="button" className="mp-cerrar" onClick={alCerrar} aria-label={P.cerrar} data-mi-perfil="cerrar">✕</button>
        </div>
        <div className="mp-hoja-cuerpo">{children}</div>
      </div>
    </div>
  );
}

/** LA HOJA DEL APORTE (decisión 2): el mismo campo de monto del chat (teclado numérico, punto de miles, «↑» para enviar), de $0 a
 *  $300.000. */
function HojaAporte({ actual, alCerrar }: { actual: number | null; alCerrar: () => void }) {
  const router = useRouter();
  const [valor, setValor] = useState(actual != null ? miles(actual) : "");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = campo.current;
    if (el && caret.current != null && document.activeElement === el) el.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [valor]);
  useEffect(() => { campo.current?.focus(); }, []);
  const n = numeroDelCampo(valor);
  const mucho = n != null && n > APORTE_MAX;
  const listo = n != null && !mucho && !enviando;
  // El candado va en una ref: el estado `enviando` deshabilita el botón recién en el próximo dibujo, y un doble clic alcanzaba a mandar
  // dos pedidos (revisión del 17-dic-2026, con la sesión de qa-puertac).
  const enCurso = useRef(false);
  const enviar = async () => {
    if (!listo || n == null || enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const ok = await guardar({ aporte: Math.round(n) });
    if (!ok) { enCurso.current = false; setError(P.aporte.error); setEnviando(false); return; }
    router.refresh();
    alCerrar();
  };
  return (
    <Hoja titulo={P.aporte.t} alCerrar={alCerrar} id="aporte">
      <p className="mp-hoja-c">{P.aporte.c}</p>
      <form className="as-compositor" onSubmit={(ev) => { ev.preventDefault(); void enviar(); }}>
        <label className="mp-oculto" htmlFor="mp-campo-aporte">{P.aporte.campo}</label>
        <div className="as-campo-monto" data-modo="num">
          <span className="as-prefijo">$</span>
          <input ref={campo} id="mp-campo-aporte" value={valor} maxLength={9} inputMode="numeric" enterKeyHint="send" autoComplete="off" placeholder={P.aporte.ejemplo}
            onChange={(ev) => { const f = formatearMiles(ev.target.value, ev.target.selectionStart ?? ev.target.value.length); caret.current = f.caret; setValor(f.valor); }}
            aria-invalid={mucho || undefined} data-mi-perfil="campo-aporte" />
        </div>
        <button type="submit" className="as-enviar" data-negro="1" disabled={!listo} aria-label={P.aporte.guardar} data-mi-perfil="guardar-aporte">↑</button>
      </form>
      {mucho && <p className="mp-error" role="alert" data-mi-perfil="aporte-mucho">{P.aporte.mucho}</p>}
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** LA HOJA DE LOS DATOS (decisión 3): el tipo de renta; lo demás se cambia con Franco. */
function HojaDatos({ actual, alCerrar }: { actual: TipoRenta | null; alCerrar: () => void }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoRenta | null>(actual);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listo = !!tipo && tipo !== actual && !enviando;
  const enCurso = useRef(false);
  const enviar = async () => {
    if (!listo || !tipo || enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const ok = await guardar({ tipoRenta: tipo });
    if (!ok) { enCurso.current = false; setError(P.aporte.error); setEnviando(false); return; }
    router.refresh();
    alCerrar();
  };
  return (
    <Hoja titulo={P.datos.t} alCerrar={alCerrar} id="datos">
      <fieldset className="mp-opciones">
        <legend className="mp-hoja-c">{P.datos.ingresos}</legend>
        {OPCIONES_RENTA.map((o) => (
          <label key={o.id} className="mp-opcion" data-on={tipo === o.id ? "1" : undefined}>
            <input type="radio" name="mp-renta" value={o.id} checked={tipo === o.id} onChange={() => setTipo(o.id)} data-mi-perfil={`renta-${o.id}`} />
            <span>{o.texto}</span>
          </label>
        ))}
      </fieldset>
      <div>
        <p className="mp-hoja-c mp-gris">{P.datos.resto}</p>
        <a className="mp-enlace-azul" href={URL_ABRIR_CHAT} data-mi-perfil="datos-franco">{P.datos.conFranco}</a>
      </div>
      {error && <p className="mp-error" role="alert">{error}</p>}
      <button type="button" className="mp-principal" disabled={!listo} onClick={() => void enviar()} data-mi-perfil="guardar-datos">{P.datos.guardar}</button>
    </Hoja>
  );
}

/** «Ñuñoa · Av. Grecia», como en Mis deptos; si el lugar es la misma comuna («Metro San Miguel» en San Miguel), solo la comuna. */
function tituloDepto(d: { comuna: string; lugar: string | null }): string {
  const lugar = d.lugar?.replace(/^Metro\s+/i, "").trim();
  return tituloFila({ comuna: d.comuna, lugar: lugar && lugar.toLowerCase() !== d.comuna.toLowerCase() ? d.lugar : null });
}

function Razon({ ok, t, c, k }: { ok: boolean; t: string; c: string; k: string }) {
  return (
    <div className="mp-razon" data-mi-perfil={`razon-${k}`}>
      <i aria-hidden="true" data-ok={ok ? "1" : undefined}>{ok ? "✓" : "!"}</i>
      <span><b>{t}</b><span>{c}</span></span>
    </div>
  );
}

function Fila({ k, v, id }: { k: string; v: string; id: string }) {
  return <div className="mp-fila" data-mi-perfil={`calc-${id}`}><span>{k}</span><b>{v}</b></div>;
}

export function VistaMiPerfil({ m }: { m: MiPerfil }) {
  const [hoja, setHoja] = useState<"aporte" | "datos" | null>(null);
  const tipos = useCalle(m.tres.map((d) => d.id));
  const t = m.tope;
  // El título de la razón dice lo mismo que su ícono: con una preaprobación por más de lo que cubre el ahorro, no puede decir «cubre».
  const pieCubre = t != null && t.pieUF >= t.pieNecesarioUF + t.gastosUF;
  const pre = P.razonPre[m.preaprobado];
  return (
    <div className="mp as-raiz ph-no-capture" data-mi-perfil="pagina" data-estado={m.estado}>
      {/* Una barra, no un <header>: el único encabezado del sitio es HeaderFranco (tier HEADER-ÚNICO). */}
      <div className="mp-barra" role="banner">
        <a className="mp-logo" href="/explorar" aria-label="Franco"><MarcaF tamano={28} /></a>
        <a className="mp-mapa" href="/explorar" data-mi-perfil="mapa">{P.mapa}</a>
      </div>
      <main className="mp-cuerpo">
        {/* El título con el chip del tipo de perfil al lado y su frase debajo (lámina 16). El chip sale solo si ya respondió su objetivo
            o si es Primer paso (tipoPerfilVisible, decisión de Fabrizio del 17-dic-2026). */}
        <div className="mp-titulo">
          <h1 className="mp-h1">{P.titulo}</h1>
          {m.tipoPerfil && <span className="mp-chip-perfil" data-mi-perfil="tipo-perfil">{P.tipoPerfil[m.tipoPerfil].chip}</span>}
        </div>
        {m.tipoPerfil && <p className="mp-frase-perfil" data-mi-perfil="frase-perfil">{P.tipoPerfil[m.tipoPerfil].frase}</p>}

        {/* ── LÁMINA 16 · el tope ── */}
        <section className="mp-tope" data-mi-perfil="tope">
          {m.estado === "con_tope" && t ? (
            <>
              <span className="mp-tope-k">{P.alcanza}</span>
              <b className="mp-tope-uf" data-mi-perfil="tope-cifra">{uf(t.topeUF)}</b>
            </>
          ) : m.estado === "sin_pie" ? (
            <>
              <b className="mp-tope-frase" data-mi-perfil="tope-sin-pie">{P.sinPie.t}</b>
              <span className="mp-tope-k">{P.sinPie.c}</span>
            </>
          ) : (
            <>
              <b className="mp-tope-frase" data-mi-perfil="tope-sin-tope">{P.sinTope.t}</b>
              <span className="mp-tope-k">{P.sinTope.c}</span>
            </>
          )}
          <i className="mp-tope-linea" aria-hidden="true" />
          <div className="mp-tope-cifras">
            {t && <span className="mp-tope-c" data-mi-perfil="cifra-pie"><span>{P.conPie}</span><b>{uf(t.pieUF)}</b></span>}
            {t && <span className="mp-tope-c" data-mi-perfil="cifra-dividendo"><span>{P.dividendo}</span><b>{pesosMiles(t.dividendoCLP)}</b></span>}
            <button type="button" className="mp-tope-c mp-tope-aporte" onClick={() => setHoja("aporte")} aria-label={P.ariaAporte(m.aporte)} data-mi-perfil="cifra-aporte" data-vacio={m.aporte == null ? "1" : undefined}>
              {m.aporte == null
                ? <><span>{P.pondriasAlMes}</span><b>{P.agregar}</b></>
                : <><span>{P.pondrias}</span><b>{pesos(m.aporte)}</b></>}
            </button>
          </div>
          {m.dentro != null && (
            <p className="mp-tope-n" data-mi-perfil="dentro"><b>{P.dentro(m.dentro).fuerte}</b>{P.dentro(m.dentro).resto}</p>
          )}
        </section>

        {/* El ÚNICO botón negro de la pantalla. Con cero deptos dentro del tope no lleva a una lista vacía: lleva a Franco. */}
        {m.estado === "con_tope" && m.urlAlcanzan && m.dentro !== 0
          ? <a className="mp-principal" href={m.urlAlcanzan} data-mi-perfil="ver-alcanzan">{P.verAlcanzan}</a>
          : <a className="mp-principal" href={URL_ABRIR_CHAT} data-mi-perfil="contarle">{P.contarle}</a>}

        {t && (
          <div className="mp-razones" data-mi-perfil="razones">
            <Razon k="pie" ok={pieCubre} t={pieCubre ? P.razonPie.t : P.razonPie.tNo} c={P.razonPie.c(t.pieUF, t.topeUF, t.pieNecesarioUF, t.gastosUF)} />
            {m.aprobada
              ? <Razon k="aprobada" ok t={P.razonAprobada.t} c={P.razonAprobada.c} />
              : t.dividendoPct != null && t.topePct != null && <Razon k="dividendo" ok={t.dividendoPct <= t.topePct} t={t.dividendoPct <= t.topePct ? P.razonDividendo.t : P.razonDividendo.tNo} c={P.razonDividendo.c(t.dividendoPct, t.topePct)} />}
            <Razon k="preaprobacion" ok={m.preaprobado === "tengo"} t={pre.t} c={pre.c} />
          </div>
        )}

        {/* ── LÁMINA 16a ── */}
        {m.estado === "con_tope" && (
          <>
            <h2 className="mp-k">{P.tres}</h2>
            {m.tres.length === 0 ? <p className="mp-nota" data-mi-perfil="sin-deptos">{P.sinDeptos}</p> : (
              <>
                <div className="mp-tres" data-mi-perfil="tres">
                  {m.tres.map((d) => (
                    <a key={d.id} className="mp-depto" href={urlVerEnMapa(d.id)} data-mi-perfil="depto" data-aviso={d.id}>
                      <span className="mp-foto"><ImagenDepto avisoId={d.id} tipo={tipos[d.id]} clase="mp-foto-img" carga="lazy" /></span>
                      <span className="mp-depto-d">
                        <b className="mp-depto-l">{tituloDepto(d)}</b>
                        <span className="mp-depto-s">{tipologiaDepto(d.dormitorios, d.banos)}{d.m2 ? ` · ${miles(d.m2)} m²` : ""} · {uf(d.precioUF)}</span>
                        {d.flujo != null && <b className="mp-depto-flujo">{P.flujo(d.flujo)}</b>}
                      </span>
                    </a>
                  ))}
                </div>
                <p className="mp-nota">{P.tocaUno}</p>
              </>
            )}
          </>
        )}

        {m.noConviene.length > 0 && (
          <>
            <h2 className="mp-k">{P.noConviene}</h2>
            <div className="mp-lista" data-mi-perfil="no-conviene">
              {m.noConviene.map((x) => (
                <div key={x.k} className="mp-item" data-mi-perfil={`no-${x.k}`}>
                  <b>{x.k === "caro" ? P.caro.t(x.precioUF) : P.rinde.t(x.dormitorios, x.comuna)}</b>
                  <span>{x.k === "caro" ? P.caro.c(x.poneCLP, x.aporte, x.topeUF) : P.rinde.c(x.rindePct)}</span>
                </div>
              ))}
            </div>
          </>
        )}

        <h2 className="mp-k">{P.banco}</h2>
        <p className="mp-texto" data-mi-perfil="banco">{P.bancoTexto(m.tipoRenta ?? "contrato")}</p>
        <p className="mp-nota">{P.actualiza}</p>

        {/* ── LÁMINA 16b ── */}
        <div className="mp-k-fila">
          <h2 className="mp-k">{P.calculo}</h2>
          <button type="button" className="mp-cambiar" onClick={() => setHoja("datos")} data-mi-perfil="cambiar-datos">{P.cambiar}</button>
        </div>
        <div className="mp-lista" data-mi-perfil="calculo">
          {(t?.rentaCLP ?? m.rentaCLP) != null && <Fila id="recibes" k={P.recibes} v={pesos((t?.rentaCLP ?? m.rentaCLP)!)} />}
          {(t?.pieUF ?? m.pieUF) != null && <Fila id="pie" k={P.pie} v={uf((t?.pieUF ?? m.pieUF)!)} />}
          <Fila id="ingresos" k={P.ingresos} v={P.ingresosV(m.tipoRenta)} />
          {t && <Fila id="credito" k={P.credito} v={P.creditoV(t.plazoAnios, m.tasaPct)} />}
          {t?.topePct != null && !m.aprobada && <Fila id="dividendo-max" k={P.dividendoMax} v={P.dividendoMaxV(t.topePct)} />}
          {t && <Fila id="sube" k={P.subeUnPunto} v={P.subeUnPuntoV(t.subeUnPuntoCLP)} />}
        </div>

        {m.mejoras.length > 0 && (
          <>
            <h2 className="mp-k">{P.mejora}</h2>
            <div className="mp-lista" data-mi-perfil="mejora">
              {m.mejoras.map((x) => x.k === "pie"
                ? <Fila key="pie" id="mejora-pie" k={P.masPie.t(x.masUF)} v={P.masPie.c(x.deptos, x.topeUF)} />
                : <Fila key="pre" id="mejora-preaprobacion" k={P.preaprobacion.t} v={P.preaprobacion.c} />)}
            </div>
          </>
        )}
        {/* «Afinar mi perfil (opcional)» de la lámina 16b va aquí, en un paso aparte (decisión 8). */}
      </main>
      {/* Fijo abajo, solo el círculo de Franco, como en Mis deptos (decisión 10). */}
      <a className="mp-franco" href={URL_ABRIR_CHAT} aria-label={P.abrirChat} data-mi-perfil="franco"><MarcaF tamano={28} /></a>
      {hoja === "aporte" && <HojaAporte actual={m.aporte} alCerrar={() => setHoja(null)} />}
      {hoja === "datos" && <HojaDatos actual={m.tipoRenta} alCerrar={() => setHoja(null)} />}
    </div>
  );
}
