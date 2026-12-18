"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA VISTA DE MI PERFIL DE INVERSIÓN (paso 4 del recorrido, láminas 16, 16a y 16b del canvas, 15-dic-2026). Arriba la barra (la F y
// «Mapa»); el título; la tarjeta con fondo del tope y sus tres cifras (el pie, el dividendo y lo que pondría al mes, que se agrega o se
// cambia acá: decisión 2); cuántos de los que convienen están dentro; el ÚNICO botón negro, «Ver los deptos que me alcanzan»; las
// razones. Después los 3 que mejor calzan (calculados), lo que hoy no conviene, lo que pedirá el banco; al final «Cómo se calculó» con
// «Cambiar mis datos» (el tipo de renta: decisión 3) y «Lo que mejora tu resultado». Fijo abajo, solo el círculo de Franco, como en Mis
// deptos. El chip del tipo de perfil, aprobado el 15-dic-2026. Todo `ph-no-capture`.
// AFINAR MI PERFIL (paso 5, lámina 16b, 15-dic-2026): tres tarjetas (deudas, complementar renta, edad) al final; cada una abre su hoja con
// la pregunta, las opciones y el campo de monto de la conversación, y guarda por la misma ruta. La línea chica no promete: antes de
// responder dice qué dato es y para qué sirve; después, el efecto real sobre el tope.
// ─────────────────────────────────────────────────────────────────────────────
// Sin CSS: los estilos los importa vista.tsx, para que el tier MI-PERFIL pueda dibujar la vista en el servidor.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { MarcaF } from "@/components/chrome/MarcaF";
import { miles, pesos, uf } from "@/lib/asesoria/copy";
import { URL_ABRIR_CHAT, URL_CMF_DEUDAS, urlVerEnMapa } from "@/lib/asesoria/mi-perfil";
import type { Afinar, PedidoMiPerfil } from "@/lib/asesoria/mi-perfil-cuentas";
import { OPCIONES_RENTA, PERFIL_PAGINA as P, RANGOS_AFINAR, RANGOS_PERFIL, pesosMiles, tipologiaDepto } from "@/lib/asesoria/mi-perfil-pagina";
import { tituloFila } from "@/lib/mis-deptos/mis-deptos";
import { formatearMiles } from "@/lib/asesoria/celular";
import { numeroDelCampo } from "@/lib/asesoria/recorrido";
import type { MiPerfil } from "@/lib/asesoria/mi-perfil-servidor";
import type { TipoRenta } from "@/lib/tope/regla";

/** El tope técnico del aporte (paso 6, decisión 2 de la FASE 0): no es un máximo de producto, solo ataja un error de tipeo. */
const APORTE_MAX = RANGOS_PERFIL.aporte.max;

/** Guarda una cosa del perfil y vuelve a pedir la página (el tope y los 3 se recalculan en el servidor). */
async function guardar(cuerpo: PedidoMiPerfil): Promise<boolean> {
  try {
    const r = await fetch("/api/asesoria/mi-perfil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    return r.ok;
  } catch {
    return false;
  }
}

/** Una hoja: cabe entera (el contenido largo hace scroll adentro), se cierra con la ✕, con Escape y tocando afuera. `pie`: el botón
 *  principal, fuera de lo que hace scroll, para que quede siempre a la vista (revisión visual del 15-dic-2026: a 1280 × 610 «Guardar» de
 *  complementar renta quedaba bajo el borde). */
function Hoja({ titulo, alCerrar, children, id, pie }: { titulo: string; alCerrar: () => void; children: React.ReactNode; id: string; pie?: React.ReactNode }) {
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
        <div className="mp-hoja-cuerpo" data-pie={pie ? "1" : undefined}>{children}</div>
        {pie && <div className="mp-hoja-pie">{pie}</div>}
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
  // dos pedidos (revisión del 15-dic-2026, con la sesión de qa-puertac).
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
          <input ref={campo} id="mp-campo-aporte" value={valor} maxLength={11} inputMode="numeric" enterKeyHint="send" autoComplete="off" placeholder={P.aporte.ejemplo}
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

/** Guardar desde una hoja: un candado en una ref (el estado deshabilita el botón recién en el próximo dibujo), y al terminar la página se
 *  vuelve a pedir (el tope y las tarjetas se recalculan en el servidor). */
function useGuardar(alCerrar: () => void) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);
  const enviar = async (cuerpo: PedidoMiPerfil) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const ok = await guardar(cuerpo);
    if (!ok) { enCurso.current = false; setError(P.afinar.error); setEnviando(false); return; }
    router.refresh();
    alCerrar();
  };
  return { enviando, error, enviar };
}

/** El campo de monto de la conversación (conversacion.tsx › MONTO_GUIADO): teclado numérico, con o sin punto de miles y «$». */
function CampoMonto({ id, etiqueta, valor, setValor, prefijo, miles: conMiles, ejemplo, invalido, autoFoco, enviar }: {
  id: string; etiqueta: string; valor: string; setValor: (v: string) => void; prefijo: "$" | null; miles: boolean; ejemplo: string; invalido: boolean; autoFoco?: boolean; enviar?: { listo: boolean; texto: string };
}) {
  const campo = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = campo.current;
    if (el && caret.current != null && document.activeElement === el) el.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [valor]);
  useEffect(() => { if (autoFoco) campo.current?.focus(); }, [autoFoco]);
  return (
    <div className="as-compositor">
      <label className="mp-oculto" htmlFor={`mp-campo-${id}`}>{etiqueta}</label>
      <div className="as-campo-monto" data-modo="num">
        {prefijo && <span className="as-prefijo">{prefijo}</span>}
        <input ref={campo} id={`mp-campo-${id}`} value={valor} maxLength={conMiles ? 11 : 3} inputMode="numeric" enterKeyHint={enviar ? "send" : "done"} autoComplete="off" placeholder={ejemplo}
          onChange={(ev) => {
            if (!conMiles) { setValor(ev.target.value.replace(/\D/g, "")); return; }
            const f = formatearMiles(ev.target.value, ev.target.selectionStart ?? ev.target.value.length); caret.current = f.caret; setValor(f.valor);
          }}
          aria-invalid={invalido || undefined} data-mi-perfil={`campo-${id}`} />
      </div>
      {enviar && <button type="submit" className="as-enviar" data-negro="1" disabled={!enviar.listo} aria-label={enviar.texto} data-mi-perfil={`guardar-${id}`}>↑</button>}
    </div>
  );
}

const enRango = (n: number | null, r: { min: number; max: number }): n is number => n != null && n >= r.min && n <= r.max;

/** LA HOJA DE UN MONTO (deudas o edad): la pregunta de la conversación, su campo y «↑» para guardar. Las deudas llevan la CMF. */
function HojaMontoAfinar({ que, actual, alCerrar }: { que: "deudas" | "edad"; actual: number | null; alCerrar: () => void }) {
  const t = P.afinar[que];
  const conMiles = que === "deudas";
  const [valor, setValor] = useState(actual != null ? (conMiles ? miles(actual) : String(actual)) : "");
  const { enviando, error, enviar } = useGuardar(alCerrar);
  const n = numeroDelCampo(valor);
  const ok = enRango(n, RANGOS_AFINAR[que]);
  const fuera = valor !== "" && !ok;
  const listo = ok && !enviando;
  return (
    <Hoja titulo={t.t} alCerrar={alCerrar} id={que}>
      <p className="mp-hoja-c">{t.pregunta}</p>
      <form onSubmit={(ev) => { ev.preventDefault(); if (listo) void enviar(que === "deudas" ? { deudas: n } : { edad: n }); }}>
        <CampoMonto id={que} etiqueta={t.campo} valor={valor} setValor={setValor} prefijo={conMiles ? "$" : null} miles={conMiles} ejemplo={t.ejemplo} invalido={fuera} autoFoco enviar={{ listo, texto: P.afinar.guardar }} />
      </form>
      {fuera && <p className="mp-error" role="alert" data-mi-perfil={`${que}-rango`}>{t.rango}</p>}
      {que === "deudas" && <a className="mp-enlace-azul" href={URL_CMF_DEUDAS} target="_blank" rel="noopener noreferrer" data-mi-perfil="cmf">{P.afinar.deudas.cmf}</a>}
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** LA HOJA DE COMPLEMENTAR RENTA: «Compro solo» o «Complemento renta» (las opciones de la conversación); con complemento, lo que recibe la
 *  otra persona (el campo de monto del chat) y cómo lo recibe (Con contrato · Con boletas · Las dos). Un solo botón negro: «Guardar». */
function HojaRenta2({ actual, alCerrar }: { actual: Afinar["renta2"]["valor"]; alCerrar: () => void }) {
  const t = P.afinar.renta2;
  const [compra, setCompra] = useState<"solo" | "dos" | null>(actual === "solo" ? "solo" : actual ? "dos" : null);
  const [valor, setValor] = useState(actual && actual !== "solo" ? miles(actual.rentaCLP) : "");
  const [tipo, setTipo] = useState<TipoRenta | null>(actual && actual !== "solo" ? actual.tipo : null);
  const { enviando, error, enviar } = useGuardar(alCerrar);
  const n = numeroDelCampo(valor);
  const ok = enRango(n, RANGOS_AFINAR.renta2);
  const fuera = compra === "dos" && valor !== "" && !ok;
  const listo = !enviando && (compra === "solo" || (compra === "dos" && ok && !!tipo));
  const mandar = () => { if (!listo) return; void enviar(compra === "solo" ? { compraSolo: true } : { renta2: n!, tipoRenta2: tipo! }); };
  return (
    <Hoja titulo={t.t} alCerrar={alCerrar} id="renta2"
      pie={<button type="button" className="mp-principal" disabled={!listo} onClick={mandar} data-mi-perfil="guardar-renta2">{P.afinar.guardar}</button>}>
      <fieldset className="mp-opciones">
        <legend className="mp-hoja-c">{t.pregunta}</legend>
        {(["solo", "dos"] as const).map((k) => (
          <label key={k} className="mp-opcion" data-on={compra === k ? "1" : undefined}>
            <input type="radio" name="mp-compra" value={k} checked={compra === k} onChange={() => setCompra(k)} data-mi-perfil={`compra-${k}`} />
            <span>{k === "solo" ? t.solo : t.dos}</span>
          </label>
        ))}
      </fieldset>
      {compra === "dos" && (
        <>
          <form onSubmit={(ev) => { ev.preventDefault(); mandar(); }}>
            <p className="mp-hoja-c">{t.monto}</p>
            <CampoMonto id="renta2" etiqueta={t.campo} valor={valor} setValor={setValor} prefijo="$" miles ejemplo={t.ejemplo} invalido={fuera} />
          </form>
          {fuera && <p className="mp-error" role="alert" data-mi-perfil="renta2-rango">{t.rango}</p>}
          <fieldset className="mp-opciones">
            <legend className="mp-hoja-c">{t.tipo}</legend>
            {OPCIONES_RENTA.map((o) => (
              <label key={o.id} className="mp-opcion" data-on={tipo === o.id ? "1" : undefined}>
                <input type="radio" name="mp-renta2" value={o.id} checked={tipo === o.id} onChange={() => setTipo(o.id)} data-mi-perfil={`renta2-${o.id}`} />
                <span>{o.texto}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** Una tarjeta de Afinar (lámina 16b): el título (con lo guardado, si lo hay), la línea chica y «›». */
function TarjetaAfinar({ id, titulo, linea, alAbrir }: { id: string; titulo: string; linea: string; alAbrir: () => void }) {
  return (
    <button type="button" className="mp-afinar" onClick={alAbrir} data-mi-perfil={`afinar-${id}`}>
      <span className="mp-afinar-d"><b>{titulo}</b><span data-mi-perfil={`afinar-${id}-linea`}>{linea}</span></span>
      <i aria-hidden="true">›</i>
    </button>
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
  const [hoja, setHoja] = useState<"aporte" | "datos" | "deudas" | "renta2" | "edad" | null>(null);
  const a = m.afinar;
  const efecto = (e: Afinar["deudas"]["efecto"]) => (e ? P.afinar.efecto(e) : null);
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
            o si es Primer paso (tipoPerfilVisible, decisión de Fabrizio del 15-dic-2026). */}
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
          ) : m.estado === "sin_credito" ? (
            <>
              <b className="mp-tope-frase" data-mi-perfil="tope-sin-credito">{P.sinCredito.t}</b>
              <span className="mp-tope-k">{P.sinCredito.c}</span>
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

        {/* El ÚNICO botón negro de la pantalla. Con cero deptos dentro del tope no lleva a una lista vacía: lleva a Franco. Sin crédito por
            las deudas, abre la hoja de deudas (decisión de Fabrizio al aprobar el paso 5, 15-dic-2026). */}
        {m.estado === "sin_credito"
          ? <button type="button" className="mp-principal" onClick={() => setHoja("deudas")} data-mi-perfil="revisar-deudas">{P.sinCredito.boton}</button>
          : m.estado === "con_tope" && m.urlAlcanzan && m.dentro !== 0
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
        {/* ── AFINAR MI PERFIL (paso 5, lámina 16b) ── */}
        <h2 className="mp-k">{P.afinar.k}</h2>
        <div className="mp-afinar-lista" data-mi-perfil="afinar">
          <TarjetaAfinar id="deudas" alAbrir={() => setHoja("deudas")}
            titulo={a.deudas.valor != null ? P.afinar.deudas.tV(a.deudas.valor) : P.afinar.deudas.t}
            linea={(a.deudas.valor != null && efecto(a.deudas.efecto)) || P.afinar.deudas.antes} />
          <TarjetaAfinar id="renta2" alAbrir={() => setHoja("renta2")}
            titulo={a.renta2.valor != null ? P.afinar.renta2.tV(a.renta2.valor) : P.afinar.renta2.t}
            linea={(a.renta2.valor != null && efecto(a.renta2.efecto)) || P.afinar.renta2.antes} />
          <TarjetaAfinar id="edad" alAbrir={() => setHoja("edad")}
            titulo={a.edad.valor != null ? P.afinar.edad.tV(a.edad.valor) : P.afinar.edad.t}
            linea={(a.edad.valor != null && efecto(a.edad.efecto)) || (a.edad.supuesta != null ? P.afinar.edad.supuesta(a.edad.supuesta) : P.afinar.edad.antes)} />
        </div>
        <p className="mp-nota" data-mi-perfil="afinar-nota">{P.afinar.nota}</p>
      </main>
      {/* Fijo abajo, solo el círculo de Franco, como en Mis deptos (decisión 10). */}
      <a className="mp-franco" href={URL_ABRIR_CHAT} aria-label={P.abrirChat} data-mi-perfil="franco"><MarcaF tamano={28} /></a>
      {hoja === "aporte" && <HojaAporte actual={m.aporte} alCerrar={() => setHoja(null)} />}
      {hoja === "datos" && <HojaDatos actual={m.tipoRenta} alCerrar={() => setHoja(null)} />}
      {hoja === "deudas" && <HojaMontoAfinar que="deudas" actual={a.deudas.valor} alCerrar={() => setHoja(null)} />}
      {hoja === "edad" && <HojaMontoAfinar que="edad" actual={a.edad.valor} alCerrar={() => setHoja(null)} />}
      {hoja === "renta2" && <HojaRenta2 actual={a.renta2.valor} alCerrar={() => setHoja(null)} />}
    </div>
  );
}
