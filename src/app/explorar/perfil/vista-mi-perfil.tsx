"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA VISTA DE MI PERFIL DE INVERSIÓN (paso 6 del recorrido, láminas 22 a 22e, parte C, 18-dic-2026; antes, láminas 16, 16a y 16b). Arriba
// la barra (la F y «Mapa»); A · el título, sin el chip; B · la tarjeta del tope con degradado y «Ver cómo se calcula» (una hoja), o la
// tarjeta gris a medias (22c) o sin alcance (22e, con «Qué te falta»); C · el ÚNICO botón negro; D · «Tu perfil», seis filas que se abren
// de a una ahí mismo con su texto y «Cambiar»/«Agregar», que abre la hoja; E · «Para afinar», que se esconde con una preaprobación
// aprobada; F · «Tu camino al crédito» con sus cuatro pasos; G · los 3 que mejor calzan. Sin «Lo que mejora tu resultado» ni «Lo que hoy
// no te conviene» (H e I, fuera). Fijo abajo, solo el círculo de Franco. Todo `ph-no-capture`. Lo fija el tier MI-PERFIL.
// ─────────────────────────────────────────────────────────────────────────────
// Sin CSS: los estilos los importa vista.tsx, para que el tier MI-PERFIL pueda dibujar la vista en el servidor.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { ImagenDepto, useCalle } from "@/components/guia/ImagenDepto";
import { HARIA_COPY } from "@/lib/asesoria/lo-que-haria";
import { MarcaF } from "@/components/chrome/MarcaF";
import { BotonCirculo, BurbujaCirculo } from "@/components/chrome/CirculoFranco";
import { CIRCULO_MS } from "@/lib/asesoria/circulo";
import { EDAD_SIN_AUTOLLENADO, MONTO_SIN_AUTOLLENADO } from "@/lib/asesoria/autollenado";
import { CLAVE_TEMA, FRASE_BLOQUE, MEDIA_FRASE_SOBRE_COLUMNA, NO_TAPAR_CELULAR, NO_TAPAR_COMPUTADOR, URL_TEMA, mensajeDeTema, recogeAlBajar, tituloDeptoPerfil, type TemaGuardado, type TemaMiPerfil } from "@/lib/asesoria/mi-perfil-temas";
import { miles, pesos } from "@/lib/asesoria/copy";
import { URL_ABRIR_CHAT, URL_CMF_DEUDAS, urlVerEnMapa } from "@/lib/asesoria/mi-perfil";
import type { Afinar, PedidoMiPerfil } from "@/lib/asesoria/mi-perfil-cuentas";
import { OPCIONES_RENTA, PERFIL_PAGINA as P, RANGOS_AFINAR, RANGOS_PERFIL, pesosMiles, tipologiaDepto, uf } from "@/lib/asesoria/mi-perfil-pagina";
import { formatearMiles } from "@/lib/asesoria/celular";
import { numeroDelCampo } from "@/lib/asesoria/recorrido";
import { conCodigo } from "@/lib/explorar/codigo";
import { CHIP_CLASE_COPY } from "@/lib/explorar/mapa-todos";
import { COMUNAS_DISPONIBLES } from "@/lib/comunas-disponibles";
import { AVISO_COPY, COMUNAS_AVISO, botonAviso } from "@/lib/asesoria/avisar-alcance";
import { motivoSinTope, type MiPerfil } from "@/lib/asesoria/mi-perfil-armar";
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

/** EL RECÁLCULO (punto 13 de la FASE 0, 18-dic-2026): al guardar, la página se vuelve a pedir y, mientras el servidor recalcula el tope,
 *  la fila del dato dice «Calculando tu tope…» y la hoja también; la hoja se cierra recién cuando termina. */
const Calculando = createContext<{ calculando: boolean; setCalculando: (v: boolean) => void }>({ calculando: false, setCalculando: () => {} });

/** Una hoja: cabe entera (el contenido largo hace scroll adentro), se cierra con la ✕, con Escape y tocando afuera. `pie`: el botón
 *  principal, fuera de lo que hace scroll, para que quede siempre a la vista (revisión visual del 15-dic-2026: a 1280 × 610 «Guardar» de
 *  complementar renta quedaba bajo el borde). */
function Hoja({ titulo, alCerrar, children, id, pie }: { titulo: string; alCerrar: () => void; children: React.ReactNode; id: string; pie?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { calculando } = useContext(Calculando);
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
        {calculando && <p className="mp-calculando" role="status" data-mi-perfil="calculando-hoja">{P.calculando}</p>}
        {pie && <div className="mp-hoja-pie">{pie}</div>}
      </div>
    </div>
  );
}

/** Guardar desde una hoja: un candado en una ref (el estado deshabilita el botón recién en el próximo dibujo), y al terminar la página se
 *  vuelve a pedir (el tope y las tarjetas se recalculan en el servidor). */
function useGuardar(alCerrar: () => void) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);
  const { setCalculando } = useContext(Calculando);
  const [pendiente, empezar] = useTransition();
  const recalculando = useRef(false);
  // Termina el recálculo (la página nueva ya llegó): se cierra la hoja.
  useEffect(() => {
    if (!recalculando.current || pendiente) return;
    recalculando.current = false;
    setCalculando(false);
    alCerrar();
  }, [pendiente, alCerrar, setCalculando]);
  // Si la cierra antes (✕, Escape o tocando afuera), la página no queda diciendo «Calculando…».
  useEffect(() => () => { if (recalculando.current) setCalculando(false); }, [setCalculando]);
  const enviar = async (cuerpo: PedidoMiPerfil) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    const ok = await guardar(cuerpo);
    if (!ok) { enCurso.current = false; setError(P.afinar.error); setEnviando(false); return; }
    recalculando.current = true;
    setCalculando(true);
    empezar(() => router.refresh());
  };
  return { enviando, error, enviar };
}

/** El campo de monto de la conversación (conversacion.tsx › MONTO_GUIADO): teclado numérico, con o sin punto de miles y «$».
 *  SIN <form> (parte F, 19-dic-2026): Enter y «↑» llaman a `alEnviar`; el campo lleva su `name` y las marcas de autollenado.ts. */
function CampoMonto({ id, etiqueta, valor, setValor, prefijo, miles: conMiles, ejemplo, invalido, autoFoco, enviar, alEnviar }: {
  id: string; etiqueta: string; valor: string; setValor: (v: string) => void; prefijo: "$" | null; miles: boolean; ejemplo: string; invalido: boolean; autoFoco?: boolean; enviar?: { listo: boolean; texto: string };
  alEnviar: () => void;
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
        <input ref={campo} type="text" id={`mp-campo-${id}`} name={`franco-${id}`} {...(id === "edad" ? EDAD_SIN_AUTOLLENADO : MONTO_SIN_AUTOLLENADO)} value={valor} maxLength={conMiles ? 11 : 3} inputMode="numeric" enterKeyHint={enviar ? "send" : "done"} placeholder={ejemplo}
          onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.nativeEvent.isComposing) { ev.preventDefault(); alEnviar(); } }}
          onChange={(ev) => {
            if (!conMiles) { setValor(ev.target.value.replace(/\D/g, "")); return; }
            const f = formatearMiles(ev.target.value, ev.target.selectionStart ?? ev.target.value.length); caret.current = f.caret; setValor(f.valor);
          }}
          aria-invalid={invalido || undefined} data-mi-perfil={`campo-${id}`} />
      </div>
      {enviar && <button type="button" className="as-enviar" data-negro="1" disabled={!enviar.listo} onClick={alEnviar} aria-label={enviar.texto} data-mi-perfil={`guardar-${id}`}>↑</button>}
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
      <CampoMonto id={que} etiqueta={t.campo} valor={valor} setValor={setValor} prefijo={conMiles ? "$" : null} miles={conMiles} ejemplo={t.ejemplo} invalido={fuera} autoFoco enviar={{ listo, texto: P.afinar.guardar }}
        alEnviar={() => { if (listo) void enviar(que === "deudas" ? { deudas: n } : { edad: n }); }} />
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
          <div>
            <p className="mp-hoja-c">{t.monto}</p>
            <CampoMonto id="renta2" etiqueta={t.campo} valor={valor} setValor={setValor} prefijo="$" miles ejemplo={t.ejemplo} invalido={fuera} alEnviar={mandar} />
          </div>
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

/** «Ñuñoa · Av. Grecia» (mi-perfil-temas.ts: la frase de los 3 dice los mismos títulos). */
const tituloDepto = tituloDeptoPerfil;

// ── LAS FRASES DEL CÍRCULO POR BLOQUE (parte D del paso 6, 18-dic-2026; lámina 22) ──
/** En el orden de la página: la tarjeta del tope (o la de «no te alcanza»), el camino al crédito y los 3. */
const ORDEN_BLOQUES: readonly TemaMiPerfil[] = ["pie", "plan", "banco", "tres"];
/** Cuánto de un bloque tiene que verse para que cuente como «a la vista». */
const UMBRAL_BLOQUE = 0.5;
/** El celular: la frase va sobre la columna (mi-perfil-temas.ts › MEDIA_FRASE_SOBRE_COLUMNA). */
const sobreColumna = () => typeof window !== "undefined" && window.matchMedia(MEDIA_FRASE_SOBRE_COLUMNA).matches;
/** La frase taparía algo. En el computador: un control, una foto, un chip o un valor (los textos con cifras, por sus líneas y no por la caja
 *  de su bloque). En el celular (corrección del 19-dic-2026): solo un control o la tarjeta del tope; las filas de datos sí pueden quedar
 *  debajo mientras dura. */
function tapaAlgo(burbuja: HTMLElement, cuerpo: HTMLElement, celular: boolean): boolean {
  const b = burbuja.getBoundingClientRect();
  const choca = (r: DOMRect | DOMRectReadOnly) => r.width > 0 && r.height > 0 && r.left < b.right + 4 && r.right > b.left - 4 && r.top < b.bottom + 4 && r.bottom > b.top - 4;
  for (const el of Array.from(cuerpo.querySelectorAll<HTMLElement>(celular ? NO_TAPAR_CELULAR : NO_TAPAR_COMPUTADOR))) if (choca(el.getBoundingClientRect())) return true;
  if (celular) return false;
  const w = document.createTreeWalker(cuerpo, NodeFilter.SHOW_TEXT);
  const rango = document.createRange();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    // En computador la frase va en la esquina, que puede quedar sobre la columna de los datos: no tapa ningún texto (antes, en el margen,
    // solo podía tocar una cifra).
    if (!n.textContent?.trim()) continue;
    rango.selectNodeContents(n);
    for (const r of Array.from(rango.getClientRects())) if (choca(r)) return true;
  }
  return false;
}
/** LA FRASE DE CADA BLOQUE: sale cuando el bloque se ve, una vez por bloque y por visita; se recoge sola a los CIRCULO_MS o cuando el
 *  bloque sale de la vista; nunca con una hoja abierta; y nunca tapa un texto, una foto ni un botón (si taparía, espera a que se mueva la
 *  página). `hay`: los bloques que tienen qué decir (mensajeDeTema no nulo). */
function useFraseBloque(o: { cuerpo: RefObject<HTMLElement>; burbuja: RefObject<HTMLElement>; hoja: string | null; hay: Record<TemaMiPerfil, boolean>; inicial: TemaMiPerfil | null }) {
  const [tema, setTema] = useState<TemaMiPerfil | null>(o.inicial);
  // «midiendo»: dibujada pero invisible, hasta saber si tapa algo (se mide antes de pintar).
  const [midiendo, setMidiendo] = useState(false);
  const [tick, setTick] = useState(0);
  const enVista = useRef(new Set<TemaMiPerfil>());
  const dichos = useRef(new Set<TemaMiPerfil>(o.inicial ? [o.inicial] : []));
  const fallo = useRef(-1);
  useEffect(() => {
    const raiz = o.cuerpo.current;
    if (!raiz || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((xs) => {
      for (const x of xs) {
        const t = (x.target as HTMLElement).dataset.bloque as TemaMiPerfil;
        // Un bloque más alto que la pantalla cuenta si ocupa la mitad de ella.
        const alto = x.rootBounds ? x.intersectionRect.height / x.rootBounds.height : 0;
        if (x.isIntersecting && (x.intersectionRatio >= UMBRAL_BLOQUE || alto >= UMBRAL_BLOQUE)) enVista.current.add(t); else enVista.current.delete(t);
      }
      setTick((n) => n + 1);
    }, { threshold: [0, 0.25, UMBRAL_BLOQUE, 0.75, 1] });
    raiz.querySelectorAll("[data-bloque]").forEach((el) => io.observe(el));
    let pedido = 0;
    const alMover = () => { if (!pedido) pedido = window.requestAnimationFrame(() => { pedido = 0; setTick((n) => n + 1); }); };
    window.addEventListener("scroll", alMover, { passive: true });
    window.addEventListener("resize", alMover);
    return () => { io.disconnect(); window.removeEventListener("scroll", alMover); window.removeEventListener("resize", alMover); if (pedido) window.cancelAnimationFrame(pedido); };
  }, [o.cuerpo]);
  // Elegir: con una hoja abierta, ninguna; la que está, se va cuando su bloque sale de la vista («se recoge al bajar»).
  useEffect(() => {
    if (o.hoja) { setTema(null); setMidiendo(false); return; }
    if (tema) { if (!midiendo && tick > 0 && !enVista.current.has(tema)) setTema(null); return; }
    if (fallo.current === tick) return;
    const c = ORDEN_BLOQUES.find((t) => o.hay[t] && enVista.current.has(t) && !dichos.current.has(t));
    if (c) { setTema(c); setMidiendo(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, o.hoja, tema]);
  // Medir antes de pintar: si taparía algo, no sale (y vuelve a intentar cuando la página se mueva); mostrada, se va si pasa a tapar.
  useLayoutEffect(() => {
    if (!tema || !o.burbuja.current || !o.cuerpo.current) return;
    if (tapaAlgo(o.burbuja.current, o.cuerpo.current, sobreColumna())) {
      if (midiendo) fallo.current = tick;
      setTema(null); setMidiendo(false);
      return;
    }
    if (midiendo) { setMidiendo(false); dichos.current.add(tema); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tema, midiendo, tick]);
  // Se recoge sola.
  useEffect(() => {
    if (!tema || midiendo) return;
    const t = window.setTimeout(() => setTema(null), CIRCULO_MS);
    return () => window.clearTimeout(t);
  }, [tema, midiendo]);
  // En el celular, además, se recoge al seguir bajando o al tocar fuera de ella (corrección del 19-dic-2026).
  useEffect(() => {
    if (!tema || midiendo || !sobreColumna()) return;
    const yAlSalir = window.scrollY;
    const alBajar = () => { if (recogeAlBajar(yAlSalir, window.scrollY)) setTema(null); };
    const alTocar = (ev: PointerEvent) => { if (!o.burbuja.current?.contains(ev.target as Node)) setTema(null); };
    window.addEventListener("scroll", alBajar, { passive: true });
    document.addEventListener("pointerdown", alTocar, true);
    return () => { window.removeEventListener("scroll", alBajar); document.removeEventListener("pointerdown", alTocar, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tema, midiendo]);
  return { tema: o.hoja ? null : tema, midiendo };
}

function Razon({ ok, t, c, k }: { ok: boolean; t: string; c: string; k: string }) {
  return (
    <div className="mp-razon" data-mi-perfil={`razon-${k}`}>
      <i aria-hidden="true" data-ok={ok ? "1" : undefined}>{ok ? "✓" : "!"}</i>
      <span><b>{t}</b><span>{c}</span></span>
    </div>
  );
}

/** LA HOJA DEL APORTE (decisión 2): la pregunta del chat, «Nada: que se pague solo» y el campo de monto (sin rango: solo el tope técnico). */
function HojaAporte({ actual, alCerrar }: { actual: number | null; alCerrar: () => void }) {
  const [valor, setValor] = useState(actual != null && actual > 0 ? miles(actual) : "");
  const { enviando, error, enviar } = useGuardar(alCerrar);
  const n = numeroDelCampo(valor);
  const mucho = n != null && n > APORTE_MAX;
  const listo = n != null && !mucho && !enviando;
  return (
    <Hoja titulo={P.aporte.t} alCerrar={alCerrar} id="aporte">
      <p className="mp-hoja-c">{P.aporte.c}</p>
      <button type="button" className="mp-opcion-b" disabled={enviando} onClick={() => void enviar({ aporte: 0 })} data-on={actual === 0 ? "1" : undefined} data-mi-perfil="aporte-nada">{P.hojas.nada}</button>
      <CampoMonto id="aporte" etiqueta={P.aporte.campo} valor={valor} setValor={setValor} prefijo="$" miles ejemplo={P.aporte.ejemplo} invalido={mucho} enviar={{ listo, texto: P.aporte.guardar }}
        alEnviar={() => { if (listo && n != null) void enviar({ aporte: Math.round(n) }); }} />
      {mucho && <p className="mp-error" role="alert" data-mi-perfil="aporte-mucho">{P.aporte.mucho}</p>}
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** Una hoja de opciones (experiencia o preaprobación): las del chat; tocar una la guarda. */
function HojaOpciones<T extends string>({ id, titulo, pregunta, opciones, actual, pedido, alCerrar }: {
  id: string; titulo: string; pregunta: string; opciones: ReadonlyArray<{ id: T; texto: string }>; actual: T | null; pedido: (v: T) => PedidoMiPerfil; alCerrar: () => void;
}) {
  const { enviando, error, enviar } = useGuardar(alCerrar);
  return (
    <Hoja titulo={titulo} alCerrar={alCerrar} id={id}>
      <p className="mp-hoja-c">{pregunta}</p>
      <div className="mp-opciones-b">
        {opciones.map((o) => (
          <button key={o.id} type="button" className="mp-opcion-b" disabled={enviando} data-on={actual === o.id ? "1" : undefined} onClick={() => void enviar(pedido(o.id))} data-mi-perfil={`${id}-${o.id}`}>{o.texto}</button>
        ))}
      </div>
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** LA HOJA DE DÓNDE BUSCA: las comunas del mapa (una o más) o «Donde convenga». `paraAvisar` (parte E, 19-dic-2026): la abre «Elegir
 *  comunas para avisarte», con la línea «Para avisarte necesito de 1 a 8 comunas.», y no guarda más de 8. */
function HojaDonde({ actual, alCerrar, paraAvisar, marcadas }: { actual: MiPerfil["datos"]; alCerrar: () => void; paraAvisar?: boolean; marcadas?: readonly string[] }) {
  // `marcadas` («Sumar estas comunas», lámina 23): sus comunas y las vecinas que recomienda Franco, marcadas; nada se guarda hasta «Guardar».
  const [sel, setSel] = useState<string[]>(marcadas ? [...marcadas] : actual.donde === "comuna" ? actual.comunas : []);
  const { enviando, error, enviar } = useGuardar(alCerrar);
  const cambia = (c: string) => setSel((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));
  const demasiadas = !!paraAvisar && sel.length > COMUNAS_AVISO.max;
  return (
    <Hoja titulo={P.hojas.donde.t} alCerrar={alCerrar} id="donde"
      pie={<button type="button" className="mp-principal" disabled={!sel.length || demasiadas || enviando} onClick={() => void enviar({ donde: "comuna", comunas: sel })} data-mi-perfil="guardar-donde">{P.afinar.guardar}</button>}>
      {paraAvisar && <p className="mp-hoja-c" data-mi-perfil="donde-avisar" data-alerta={demasiadas ? "1" : undefined}>{AVISO_COPY.lineaComunas}</p>}
      <p className="mp-hoja-c">{P.hojas.donde.pregunta}</p>
      {/* El cuadro dice lo que está marcado (revisión de Claude, 19-dic-2026: decía «Donde convenga» con Las Condes y Ñuñoa marcadas abajo);
          vuelve a «Donde convenga», que se puede tocar, solo cuando no hay ninguna marcada. */}
      {sel.length
        ? <p className="mp-opcion-b" data-on="1" role="status" data-mi-perfil="donde-marcadas">{P.perfil.donde.v(sel)}</p>
        : <button type="button" className="mp-opcion-b" disabled={enviando} data-on={actual.donde === "convenga" ? "1" : undefined} onClick={() => void enviar({ donde: "convenga" })} data-mi-perfil="donde-convenga">{P.perfil.donde.convenga}</button>}
      <p className="mp-hoja-nota">{P.hojas.donde.nota}</p>
      <div className="mp-comunas">
        {COMUNAS_DISPONIBLES.map((c) => (
          <label key={c} className="mp-comuna" data-on={sel.includes(c) ? "1" : undefined}>
            <input type="checkbox" checked={sel.includes(c)} onChange={() => cambia(c)} data-mi-perfil="donde-comuna" />{c}
          </label>
        ))}
      </div>
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** LA HOJA DE LO QUE RECIBE: el monto (campo del chat) y cómo lo recibe, en la misma hoja (decisión 6). */
function HojaRenta({ renta, tipo, alCerrar }: { renta: number | null; tipo: TipoRenta | null; alCerrar: () => void }) {
  const [valor, setValor] = useState(renta != null ? miles(renta) : "");
  const [t, setT] = useState<TipoRenta | null>(tipo);
  const { enviando, error, enviar } = useGuardar(alCerrar);
  const n = numeroDelCampo(valor);
  const ok = enRango(n, RANGOS_PERFIL.renta);
  const fuera = valor !== "" && !ok;
  const listo = ok && !!t && !enviando;
  const mandar = () => { if (listo && t) void enviar({ renta: n, tipoRenta: t }); };
  return (
    <Hoja titulo={P.hojas.renta.t} alCerrar={alCerrar} id="renta"
      pie={<button type="button" className="mp-principal" disabled={!listo} onClick={mandar} data-mi-perfil="guardar-renta">{P.afinar.guardar}</button>}>
      <p className="mp-hoja-c">{P.hojas.renta.pregunta}</p>
      <CampoMonto id="renta" etiqueta={P.hojas.renta.campo} valor={valor} setValor={setValor} prefijo="$" miles ejemplo={P.hojas.renta.ejemplo} invalido={fuera} alEnviar={mandar} />
      {fuera && <p className="mp-error" role="alert" data-mi-perfil="renta-rango">{P.hojas.renta.rango}</p>}
      <fieldset className="mp-opciones">
        <legend className="mp-hoja-c">{P.hojas.renta.tipo}</legend>
        {OPCIONES_RENTA.map((o) => (
          <label key={o.id} className="mp-opcion" data-on={t === o.id ? "1" : undefined}>
            <input type="radio" name="mp-tipo-renta" value={o.id} checked={t === o.id} onChange={() => setT(o.id)} data-mi-perfil={`renta-${o.id}`} />
            <span>{o.texto}</span>
          </label>
        ))}
      </fieldset>
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** LA HOJA DEL PIE, en UF (el campo de monto del chat, sin «$»). */
function HojaPie({ actual, alCerrar }: { actual: number | null; alCerrar: () => void }) {
  const [valor, setValor] = useState(actual != null ? miles(actual) : "");
  const { enviando, error, enviar } = useGuardar(alCerrar);
  const n = numeroDelCampo(valor);
  const ok = enRango(n, RANGOS_PERFIL.pie) && Number.isInteger(n);
  const fuera = valor !== "" && !ok;
  const listo = ok && !enviando;
  return (
    <Hoja titulo={P.hojas.pie.t} alCerrar={alCerrar} id="pie">
      <p className="mp-hoja-c">{P.hojas.pie.pregunta}</p>
      <CampoMonto id="pie" etiqueta={P.hojas.pie.campo} valor={valor} setValor={setValor} prefijo={null} miles ejemplo={P.hojas.pie.ejemplo} invalido={fuera} autoFoco enviar={{ listo, texto: P.afinar.guardar }}
        alEnviar={() => { if (listo && n != null) void enviar({ pie: n }); }} />
      {fuera && <p className="mp-error" role="alert" data-mi-perfil="pie-rango">{P.hojas.pie.rango}</p>}
      {error && <p className="mp-error" role="alert">{error}</p>}
    </Hoja>
  );
}

/** «Cómo se calcula» (B): las cifras y las razones de la lámina 16b, en una hoja. */
function HojaCalculo({ m, alCerrar }: { m: MiPerfil; alCerrar: () => void }) {
  const t = m.tope!;
  const pieCubre = t.pieUF >= t.pieNecesarioUF + t.gastosUF;
  return (
    <Hoja titulo={P.calculo} alCerrar={alCerrar} id="calculo">
      <div className="mp-lista" data-mi-perfil="calculo">
        {(t.rentaCLP ?? m.datos.rentaCLP) != null && <Cifra id="recibes" k={P.recibes} v={pesos((t.rentaCLP ?? m.datos.rentaCLP)!)} />}
        <Cifra id="pie" k={P.pie} v={uf(t.pieUF)} />
        <Cifra id="ingresos" k={P.ingresos} v={P.ingresosV(m.datos.tipoRenta)} />
        <Cifra id="credito" k={P.credito} v={P.creditoV(t.plazoAnios, m.tasaPct)} />
        <Cifra id="dividendo" k={P.dividendo} v={pesosMiles(t.dividendoCLP)} />
        {t.topePct != null && !m.aprobada && <Cifra id="dividendo-max" k={P.dividendoMax} v={P.dividendoMaxV(t.topePct)} />}
        <Cifra id="sube" k={P.subeUnPunto} v={P.subeUnPuntoV(t.subeUnPuntoCLP)} />
      </div>
      <div className="mp-razones" data-mi-perfil="razones">
        <Razon k="pie" ok={pieCubre} t={pieCubre ? P.razonPie.t : P.razonPie.tNo} c={P.razonPie.c(t.pieUF, t.topeUF, t.pieNecesarioUF, t.gastosUF)} />
        {m.aprobada
          ? <Razon k="aprobada" ok t={P.razonAprobada.t} c={P.razonAprobada.c} />
          : t.dividendoPct != null && t.topePct != null && <Razon k="dividendo" ok={t.dividendoPct <= t.topePct} t={t.dividendoPct <= t.topePct ? P.razonDividendo.t : P.razonDividendo.tNo} c={P.razonDividendo.c(t.dividendoPct, t.topePct)} />}
      </div>
    </Hoja>
  );
}

/** «Lo que vas a necesitar para el banco» (decisión 9), por tipo de renta. */
function HojaBanco({ tipo, alCerrar }: { tipo: TipoRenta | null; alCerrar: () => void }) {
  return (
    <Hoja titulo={P.banco.t} alCerrar={alCerrar} id="banco">
      <p className="mp-hoja-c" data-mi-perfil="banco-docs">{P.banco.texto(tipo ?? "contrato")}</p>
      <p className="mp-hoja-nota">{P.banco.nota}</p>
    </Hoja>
  );
}

function Cifra({ k, v, id }: { k: string; v: string; id: string }) {
  return <div className="mp-fila" data-mi-perfil={`calc-${id}`}><span>{k}</span><b>{v}</b></div>;
}

/** Una fila de «Tu perfil» o de «Para afinar»: el dato, su valor (o «Falta»/«Agregar») y la flecha; se abre ahí mismo, de a una, con su
 *  texto y «Cambiar»/«Agregar», que abre la hoja. */
function FilaDato({ id, k, v, falta, abierta, alTocar, texto, accion, alAccion, nueva }: {
  id: string; k: string; v: string | null; falta?: boolean; abierta: boolean; alTocar: () => void; texto: string | null; accion: string | null; alAccion: () => void;
  /** Una línea más con su enlace (la preaprobación aprobada: «Si tu preaprobación cambió, sube la nueva.»). */
  nueva?: { linea: string; etiqueta: string; href: string } | null;
}) {
  return (
    <div className="mp-dato" data-abierta={abierta ? "1" : undefined} data-mi-perfil={`dato-${id}`}>
      <button type="button" className="mp-dato-cab" aria-expanded={abierta} onClick={alTocar} data-mi-perfil={`dato-${id}-abrir`}>
        <span className="mp-dato-k">{k}</span>
        <b className="mp-dato-v" data-falta={falta ? "1" : undefined} data-mi-perfil={`dato-${id}-valor`}>{v}</b>
        <i aria-hidden="true">›</i>
      </button>
      {abierta && (
        <div className="mp-dato-abierto">
          {texto && <p data-mi-perfil={`dato-${id}-texto`}>{texto}</p>}
          {accion && <button type="button" className="mp-cambiar" onClick={alAccion} data-mi-perfil={`dato-${id}-accion`}>{accion}</button>}
          {nueva && <p data-mi-perfil={`dato-${id}-nueva`}>{nueva.linea}</p>}
          {nueva && <a className="mp-cambiar" href={nueva.href} data-mi-perfil={`dato-${id}-subir`}>{nueva.etiqueta}</a>}
        </div>
      )}
    </div>
  );
}

export type HojaId = "aporte" | "experiencia" | "donde" | "donde-avisar" | "donde-sumar" | "renta" | "pie" | "preaprobado" | "deudas" | "renta2" | "edad" | "calculo" | "banco";

/** «AVÍSAME CUANDO ME ALCANCE» (parte E, 19-dic-2026): el botón negro del estado sin alcance. Con comunas lo pide; sin ellas abre la hoja
 *  de «Dónde buscas»; activo, queda «Te aviso cuando entre uno», sin acción, con «Dejar de recibirlos». */
function BotonAvisar({ boton, semanal, alElegirComunas }: { boton: NonNullable<ReturnType<typeof botonAviso>>; semanal: boolean; alElegirComunas: () => void }) {
  const { enviando, error, enviar } = useGuardar(() => {});
  if (boton.k === "comunas") return <button type="button" className="mp-principal" onClick={alElegirComunas} data-mi-perfil="avisar-comunas">{AVISO_COPY.comunas}</button>;
  if (boton.k === "avisar") return (
    <div className="mp-aviso">
      <button type="button" className="mp-principal" disabled={enviando} onClick={() => void enviar({ avisar: true })} data-mi-perfil="avisar">{AVISO_COPY.avisar}</button>
      {error && <p className="mp-error" role="alert">{AVISO_COPY.error}</p>}
    </div>
  );
  return (
    <div className="mp-aviso">
      <p className="mp-principal" data-quieto="1" role="status" data-mi-perfil="aviso-activo">{AVISO_COPY.activo}</p>
      {semanal && <p className="mp-aviso-semanal" data-mi-perfil="aviso-semanal">{AVISO_COPY.semanal}</p>}
      <button type="button" className="mp-aviso-dejar" disabled={enviando} onClick={() => void enviar({ avisar: false })} data-mi-perfil="aviso-dejar">{AVISO_COPY.dejar}</button>
      {error && <p className="mp-error" role="alert">{AVISO_COPY.error}</p>}
    </div>
  );
}

const OPC_EXPERIENCIA = (["primera", "uno", "varios"] as const).map((id) => ({ id, texto: P.perfil.experiencia.v[id] }));
const OPC_PREAPROBADO = (["tengo", "tramite", "no"] as const).map((id) => ({ id, texto: id === "no" ? "No" : P.perfil.preaprobado.v[id] }));

/** `inicial`: la fila abierta y la hoja con que se dibuja (solo /dev/mi-perfil y el tier MI-PERFIL; la página entra con todo cerrado). */
/** EL CÍRCULO NO TAPA EL BOTÓN NEGRO (lámina 23, parte A, 19-dic-2026): con «Lo que haría Franco» arriba del tope, el botón negro baja hasta
 *  la altura del círculo de Franco en un celular chico (360 × 740) o con el aviso de cookies abierto. Mientras lo cruzaría, el círculo no se
 *  dibuja; vuelve apenas la página se mueve y deja de cruzarlo (la misma regla que la frase: nunca tapa un botón). Se mide al cargar, al
 *  moverse la página, al cambiar el tamaño y cuando el aviso de cookies cambia su alto (`--alto-aviso-cookies` en la raíz). */
function useCirculoTapaPrincipal(): boolean {
  const [tapa, setTapa] = useState(false);
  useEffect(() => {
    let r = 0;
    const medir = () => {
      cancelAnimationFrame(r);
      r = requestAnimationFrame(() => {
        const c = document.querySelector<HTMLElement>("[data-mi-perfil=franco]");
        const b = document.querySelector<HTMLElement>("[data-mi-perfil=ver-alcanzan]");
        if (!c || !b) { setTapa(false); return; }
        const x = c.getBoundingClientRect(), a = b.getBoundingClientRect();
        setTapa(x.left < a.right && x.right > a.left && x.top < a.bottom && x.bottom > a.top);
      });
    };
    medir();
    window.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    const mo = new MutationObserver(medir);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    return () => { cancelAnimationFrame(r); window.removeEventListener("scroll", medir); window.removeEventListener("resize", medir); mo.disconnect(); };
  }, []);
  return tapa;
}

/** LA COLUMNA DEL RESULTADO QUEDA FIJA (lámina 24): en computador, mientras se recorre la derecha, si cabe entera bajo la barra (56 px) con
 *  su margen; si no cabe, corre con la página (fija, su parte de abajo quedaría fuera de la vista). Se mide al cargar, al cambiar el tamaño de
 *  la ventana o de la columna (un dato guardado la cambia). */
export const ALTO_BARRA_MP = 56;
export const MARGEN_COLUMNA_FIJA = 20;
function useColumnaFija(ref: React.RefObject<HTMLElement>): boolean {
  const [fija, setFija] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setFija(window.matchMedia("(min-width: 1024px)").matches && el.getBoundingClientRect().height <= window.innerHeight - ALTO_BARRA_MP - 2 * MARGEN_COLUMNA_FIJA);
    medir();
    window.addEventListener("resize", medir);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    return () => { window.removeEventListener("resize", medir); ro?.disconnect(); };
  }, [ref]);
  return fija;
}

export function VistaMiPerfil({ m, inicial }: { m: MiPerfil; inicial?: { abierta?: string; hoja?: HojaId; calculando?: boolean; frase?: TemaMiPerfil } }) {
  const [hoja, setHoja] = useState<HojaId | null>(inicial?.hoja ?? null);
  const [calculando, setCalculando] = useState(inicial?.calculando ?? false);
  const [abierta, setAbierta] = useState<string | null>(inicial?.abierta ?? null);
  const afinarRef = useRef<HTMLHeadingElement>(null);
  const cuerpoRef = useRef<HTMLElement>(null);
  const burbujaRef = useRef<HTMLDivElement>(null);
  const circuloTapa = useCirculoTapaPrincipal();
  const colResRef = useRef<HTMLDivElement>(null);
  const colFija = useColumnaFija(colResRef);
  // Las frases del círculo (parte D): el mensaje con que Franco plantea cada tema, con las cifras de esta página; sin mensaje, sin frase.
  const mensajes = { pie: mensajeDeTema("pie", m), plan: mensajeDeTema("plan", m), banco: mensajeDeTema("banco", m), tres: mensajeDeTema("tres", m) };
  const frase = useFraseBloque({ cuerpo: cuerpoRef, burbuja: burbujaRef, hoja, hay: { pie: !!mensajes.pie, plan: !!mensajes.plan, banco: !!mensajes.banco, tres: !!mensajes.tres }, inicial: inicial?.frase ?? null });
  const temaVisible = frase.tema && mensajes[frase.tema] ? frase.tema : null;
  // Tocar la frase: el tema queda en la pestaña y el mapa abre a Franco planteándolo (sin modelo: mi-perfil-temas.ts).
  const abrirTema = (tema: TemaMiPerfil) => {
    const texto = mensajes[tema];
    if (texto) { try { window.sessionStorage.setItem(CLAVE_TEMA, JSON.stringify({ tema, texto, at: Date.now() } satisfies TemaGuardado)); } catch { /* sin almacenamiento: abre el chat donde quedó */ } }
    window.location.assign(URL_TEMA);
  };
  const tipos = useCalle(m.tres.map((d) => d.id));
  const d = m.datos;
  const e = m.estado;
  const t = m.tope;
  // «Avísame cuando me alcance» (parte E): solo en el estado sin alcance.
  const avisar = e.k === "no_alcanza" ? botonAviso({ topeUF: e.topeUF, estado: m.aviso ?? "no", datos: d }) : null;
  const toca = (id: string) => setAbierta((a) => (a === id ? null : id));
  const falta = (k: (typeof m.faltan)[number]) => m.faltan.includes(k);
  const valorDonde = d.donde === "convenga" ? P.perfil.donde.convenga : d.donde === "metro" ? P.perfil.donde.metro : d.comunas.length ? P.perfil.donde.v(d.comunas) : null;
  const filas: Array<{ id: HojaId; k: string; v: string | null; texto: string; accion: string | null; nueva?: { linea: string; etiqueta: string; href: string } }> = [
    { id: "experiencia", k: P.perfil.experiencia.k, v: d.experiencia ? P.perfil.experiencia.v[d.experiencia] : null, texto: P.perfil.experiencia.que, accion: P.cambiar },
    { id: "donde", k: P.perfil.donde.k, v: valorDonde, texto: P.perfil.donde.que, accion: P.cambiar },
    { id: "renta", k: P.perfil.renta.k, v: d.rentaCLP != null ? pesos(d.rentaCLP) : null, texto: P.perfil.renta.que, accion: P.cambiar },
    { id: "pie", k: P.perfil.pie.k, v: d.pieUF != null ? uf(d.pieUF) : null, texto: P.perfil.pie.que, accion: P.cambiar },
    { id: "aporte", k: P.perfil.aporte.k, v: d.aporte != null ? P.perfil.aporte.v(d.aporte) : null, texto: P.perfil.aporte.que, accion: P.cambiar },
    {
      id: "preaprobado", k: P.perfil.preaprobado.k, v: P.perfil.preaprobado.v[d.preaprobado],
      texto: m.aprobada ? P.perfil.preaprobado.con : d.dijoQueTiene ? P.perfil.preaprobado.dicha : P.perfil.preaprobado.sin,
      // Con una aprobada, la manda el documento: no se cambia acá; se sube la nueva en Invierte con Franco (ajuste 1 de la C, 18-dic-2026).
      accion: m.aprobada ? null : P.cambiar,
      ...(m.aprobada ? { nueva: { linea: P.perfil.preaprobado.nueva, etiqueta: P.perfil.preaprobado.subir, href: P.perfil.preaprobado.urlSubir } } : {}),
    },
  ];
  const clave = { experiencia: "experiencia", donde: "donde", renta: "renta", pie: "pie", aporte: "aporte", preaprobado: "preaprobado" } as const;
  const a = m.afinar;
  const efecto = (x: Afinar["deudas"]["efecto"], r: keyof MiPerfil["razones"]) => (x ? P.afinar.efecto(x, m.razones[r] ? P.razonIgual[m.razones[r]!] : null) : null);
  const afinar: Array<{ id: "deudas" | "renta2" | "edad"; k: string; v: string | null; texto: string }> = [
    { id: "deudas", k: P.afinar.deudas.t, v: a.deudas.valor != null ? P.afinar.deudas.v(a.deudas.valor) : null, texto: (a.deudas.valor != null && efecto(a.deudas.efecto, "deudas")) || P.afinar.deudas.antes },
    { id: "renta2", k: P.afinar.renta2.t, v: a.renta2.valor != null ? P.afinar.renta2.v(a.renta2.valor) : null, texto: (a.renta2.valor != null && efecto(a.renta2.efecto, "renta2")) || P.afinar.renta2.antes },
    { id: "edad", k: P.afinar.edad.t, v: a.edad.valor != null ? P.afinar.edad.v(a.edad.valor) : null, texto: (a.edad.valor != null && efecto(a.edad.efecto, "edad")) || (a.edad.supuesta != null ? P.afinar.edad.supuesta(a.edad.supuesta) : P.afinar.edad.antes) },
  ];
  const pasos = [
    { id: "estimado", t: P.camino.estimado.t, c: P.camino.estimado.c({ tope: m.pasos.hechos[0] ? t?.topeUF ?? null : null, aprobada: m.aprobada }) },
    { id: "afinado", t: P.camino.afinado.t, c: P.camino.afinado.c({ hecho: m.pasos.hechos[1], aprobada: m.aprobada, edad: a.edad.valor != null, deudas: a.deudas.valor != null }) },
    { id: "preaprobacion", t: P.camino.preaprobacion.t, c: P.camino.preaprobacion.c(m.pasos.hechos[2]) },
    { id: "carpeta", t: P.camino.carpeta.t, c: P.camino.carpeta.c },
  ];
  return (
    <Calculando.Provider value={{ calculando, setCalculando }}>
    <div className="mp as-raiz ph-no-capture" data-mi-perfil="pagina" data-estado={e.k}>
      {/* Una barra, no un <header>: el único encabezado del sitio es HeaderFranco (tier HEADER-ÚNICO). */}
      <div className="mp-barra" role="banner">
        <a className="mp-logo" href="/explorar" aria-label="Franco"><MarcaF tamano={28} /></a>
        <a className="mp-mapa" href="/explorar" data-mi-perfil="mapa">{P.mapa}</a>
      </div>
      <main className="mp-cuerpo" ref={cuerpoRef}>
        {/* A · el título, sin el chip del tipo de perfil (lámina 22). */}
        <h1 className="mp-h1">{P.titulo}</h1>

        {/* MI PERFIL EN COMPUTADOR (lámina 24, 19-dic-2026): desde 1024 px, dos columnas. A la izquierda el resultado (lo que haría Franco, el
            tope, el botón negro y los 3), fija a la vista mientras se recorre la derecha si cabe en el alto de la ventana; a la derecha los
            datos. Bajo 1024 px, una columna como siempre: las columnas no forman caja (display: contents) y los 3 van al final (order). */}
        <div className="mp-cols">
          <div className="mp-col-res" ref={colResRef} data-fija={colFija ? "1" : undefined} data-mi-perfil="col-resultado">
            {/* LO QUE HARÍA FRANCO (lámina 23, parte A): arriba del tope, con el círculo de la marca; solo con tope y algo sólido que decir. */}
            {e.k === "con_tope" && m.haria && (
              <section className="mp-haria" data-mi-perfil="haria" aria-label={HARIA_COPY.k}>
                <div className="mp-haria-cab">
                  <span className="mp-haria-marca" aria-hidden="true"><MarcaF tamano={15} /></span>
                  <div className="mp-haria-txt">
                    <span className="mp-haria-k">{HARIA_COPY.k}</span>
                    <p className="mp-haria-frase" data-mi-perfil="haria-frase">{m.haria.frase}</p>
                  </div>
                </div>
                {m.haria.razones.length > 0 && (
                  <>
                    <span className="mp-haria-k mp-haria-porque">{HARIA_COPY.porQue}</span>
                    <ul className="mp-haria-razones">
                      {m.haria.razones.map((r) => <li key={r.k} data-mi-perfil={`haria-${r.k}`}><b>{r.t}</b> {r.c}</li>)}
                    </ul>
                  </>
                )}
                {/* La acción del bloque es un enlace: el único botón negro de la pantalla sigue siendo «Ver los deptos que me alcanzan». */}
                {m.haria.accion && (
                  <button type="button" className="mp-enlace-azul mp-haria-accion" onClick={() => setHoja(m.haria!.accion!.k === "sumar" ? "donde-sumar" : "donde")} data-mi-perfil={`haria-accion-${m.haria.accion.k}`}>{m.haria.accion.t}</button>
                )}
              </section>
            )}

            {/* B · la tarjeta del tope con degradado; a medias (22c) y sin alcance (22e), la tarjeta gris. */}
            {e.k === "con_tope" && t ? (
              <section className="mp-tope" data-mi-perfil="tope" data-bloque="pie">
                <span className="mp-tope-k">{P.alcanza}</span>
                {/* Al guardar un dato, el tope dice «Calculando tu tope…» hasta tener la cifra nueva (lámina 24: a la izquierda, se ve). */}
            {calculando
              ? <span className="mp-tope-calc" role="status" data-mi-perfil="tope-calculando">{P.calculando}</span>
              : <b className="mp-tope-uf" data-mi-perfil="tope-cifra">{uf(t.topeUF)}</b>}
                {m.dentro != null && <p className="mp-tope-n" data-mi-perfil="dentro">{P.revise(m.revisados, m.dentro).map((x, i) => (x.b ? <b key={i}>{x.t}</b> : x.t))}</p>}
                <button type="button" className="mp-tope-ver" onClick={() => setHoja("calculo")} data-mi-perfil="ver-calculo">{P.verCalculo}</button>
              </section>
            ) : e.k === "medias" ? (
              <section className="mp-tarjeta-gris" data-mi-perfil="medias">
                <b className="mp-tarjeta-gris-t">{P.medias.t(e.faltan.length)}</b>
                <span className="mp-tarjeta-gris-c">{P.medias.c(e.faltan.length)}</span>
              </section>
            ) : e.k === "no_alcanza" ? (
              <section className="mp-tarjeta-gris" data-mi-perfil="no-alcanza" data-cerca={e.cerca ? "1" : undefined} data-bloque="plan">
                <b className="mp-tarjeta-gris-t">{P.noAlcanza.t(e.cerca)}</b>
                <span className="mp-tarjeta-gris-c">{P.noAlcanza.c(e.topeUF, e.desde, motivoSinTope(m))}</span>
              </section>
            ) : null}

            {/* C · el ÚNICO botón negro. A medias abre el chat, que retoma en la primera pregunta que falta. Sin alcance, «Avísame cuando me
                alcance» (parte E, 19-dic-2026), antes de los caminos de «Qué te falta». */}
            {e.k === "con_tope" && m.urlAlcanzan && <a className="mp-principal" href={m.urlAlcanzan} data-mi-perfil="ver-alcanzan">{P.verAlcanzan}</a>}
            {e.k === "medias" && <a className="mp-principal" href={URL_ABRIR_CHAT} data-mi-perfil="completar">{P.medias.boton}</a>}

            {e.k === "no_alcanza" && avisar && <BotonAvisar boton={avisar} semanal={!!m.avisoSemanal} alElegirComunas={() => setHoja("donde-avisar")} />}

            {e.k === "no_alcanza" && e.caminos.length > 0 && (
              <>
                <h2 className="mp-k">{P.noAlcanza.queFalta}</h2>
                <div className="mp-lista" data-mi-perfil="caminos">
                  {e.caminos.map((c) => (
                    <button key={c.k} type="button" className="mp-camino-b" onClick={() => setHoja(c.k === "pie" ? "pie" : c.k === "deudas" ? "deudas" : "renta2")} data-mi-perfil={`camino-${c.k}`}>
                      <span><b>{c.k === "pie" ? P.noAlcanza.pie.t(c.masUF) : c.k === "deudas" ? P.noAlcanza.deudas.t : P.noAlcanza.renta.t}</b>
                        <span>{c.k === "pie" ? P.noAlcanza.pie.c(c.topeUF) : c.k === "deudas" ? P.noAlcanza.deudas.c(c.topeUF) : P.noAlcanza.renta.c(c.masCLP, c.topeUF)}</span></span>
                      <i aria-hidden="true">›</i>
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="mp-tres-bloque">
              {/* G · Los 3 que mejor calzan hoy (H e I, fuera). */}
              {e.k === "con_tope" && t && m.tres.length > 0 && (
                <>
                  <h2 className="mp-k">{P.tres}</h2>
                  <p className="mp-nota" data-mi-perfil="tres-linea">{P.tresLinea({ donde: d.donde === "comuna" || (d.donde !== "metro" && d.donde !== "convenga" && d.comunas.length) ? "comunas" : d.donde === "metro" ? "metro" : "convenga", comunas: d.comunas, topeUF: t.topeUF, aporte: d.aporte })}</p>
                  <div className="mp-tres" data-mi-perfil="tres" data-bloque="tres">
                    {m.tres.map((x) => {
                      const f = x.flujo != null ? P.flujo(x.flujo) : null;
                      return (
                        <a key={x.id} className="mp-depto" href={urlVerEnMapa(x.id)} data-mi-perfil="depto" data-aviso={x.id}>
                          <span className="mp-foto"><ImagenDepto avisoId={x.id} tipo={tipos[x.id]} clase="mp-foto-img" carga="lazy" /></span>
                          <span className="mp-depto-d">
                            <b className="mp-depto-l">{tituloDepto(x)}</b>
                            <span className="mp-depto-s">{conCodigo(`${tipologiaDepto(x.dormitorios, x.banos)}${x.m2 ? ` · ${miles(x.m2)} m²` : ""}`, x.codigo)}</span>
                            <span className="mp-depto-p"><b>{uf(x.precioUF)}</b><span className="mp-nivel" data-mi-perfil="nivel">{CHIP_CLASE_COPY.comprar}</span></span>
                            {f && <span className="mp-depto-flujo" data-mi-perfil="flujo"><span>{f.k}</span> <b>{f.v}</b></span>}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                  <p className="mp-nota">{P.tocaUno}</p>
                </>
              )}
            </div>
          </div>
          <div className="mp-col-datos" data-mi-perfil="col-datos">
            {/* D · Tu perfil */}
            <div className="mp-k-fila">
              <h2 className="mp-k">{P.perfil.k}</h2>
              {m.faltan.length === 0
                ? <span className="mp-completo" data-mi-perfil="completo"><i aria-hidden="true">✓</i>{P.perfil.completo}</span>
                : <span className="mp-n-de" data-mi-perfil="n-de">{P.perfil.nDe(6 - m.faltan.length)}</span>}
            </div>
            <p className="mp-nota">{P.perfil.sub}</p>
            <div className="mp-datos" data-mi-perfil="perfil">
              {filas.map((f) => {
                const sin = falta(clave[f.id as keyof typeof clave]);
                return (
                  <FilaDato key={f.id} id={f.id} k={f.k} v={calculando && hoja === f.id ? P.calculando : sin ? P.perfil.falta : f.v} falta={sin && !(calculando && hoja === f.id)} abierta={abierta === f.id} alTocar={() => toca(f.id)}
                    texto={f.texto} accion={f.accion && (sin ? P.agregar : f.accion)} alAccion={() => setHoja(f.id)} nueva={f.nueva} />
                );
              })}
            </div>

            {/* E · Para afinar: se esconde con una preaprobación aprobada (el banco ya miró las deudas y la edad). */}
            {!m.aprobada && (
              <>
                <h2 className="mp-k" ref={afinarRef} id="mp-afinar">{P.paraAfinar.k}</h2>
                <p className="mp-nota">{P.paraAfinar.sub}</p>
                <div className="mp-datos" data-mi-perfil="afinar">
                  {afinar.map((f) => (
                    <FilaDato key={f.id} id={f.id} k={f.k} v={calculando && hoja === f.id ? P.calculando : f.v ?? P.agregar} abierta={abierta === f.id} alTocar={() => toca(f.id)}
                      texto={f.texto} accion={f.v == null ? P.agregar : P.cambiar} alAccion={() => setHoja(f.id)} />
                  ))}
                </div>
              </>
            )}

            {/* F · Tu camino al crédito */}
            <div className="mp-k-fila">
              <h2 className="mp-k">{P.camino.k}</h2>
              <span className="mp-n-de" data-mi-perfil="paso">{P.camino.paso(m.pasos.actual)}</span>
            </div>
            <p className="mp-nota">{P.camino.sub}</p>
            <ol className="mp-pasos" data-mi-perfil="camino" data-bloque="banco">
              {pasos.map((p, i) => {
                const hecho = m.pasos.hechos[i];
                const aqui = m.pasos.actual === i + 1;
                return (
                  <li key={p.id} className="mp-paso" data-hecho={hecho ? "1" : undefined} data-aqui={aqui ? "1" : undefined} data-mi-perfil={`paso-${p.id}`}>
                    <i aria-hidden="true">{hecho ? "✓" : i + 1}</i>
                    <span>
                      <b>{p.t}{aqui && <em className="mp-aqui" data-mi-perfil="estas-aqui">{P.camino.estasAqui}</em>}</b>
                      <span>{p.c}</span>
                      {p.id === "afinado" && !hecho && !m.aprobada && (
                        <button type="button" className="mp-enlace-azul" onClick={() => afinarRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })} data-mi-perfil="afinar-ahora">{P.camino.afinado.accion}</button>
                      )}
                      {p.id === "carpeta" && <button type="button" className="mp-enlace-azul" onClick={() => setHoja("banco")} data-mi-perfil="ver-banco">{P.banco.t}</button>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </main>
      {/* Fijo abajo, el círculo de Franco (CirculoFranco, el mismo del mapa) y la frase del bloque que se ve (parte D). */}
      <BotonCirculo clase="mp-franco" href={URL_ABRIR_CHAT} etiqueta={P.abrirChat} datos={{ "data-mi-perfil": "franco", ...(circuloTapa ? { "data-sobre-principal": "1" } : {}) }} />
      {temaVisible && (
        <div ref={burbujaRef} className="mp-burbuja-caja" data-midiendo={frase.midiendo ? "1" : undefined}>
          <BurbujaCirculo clase="as-burbuja mp-burbuja" onClick={() => abrirTema(temaVisible)} datos={{ "data-mi-perfil": "frase", "data-tema": temaVisible }}>{FRASE_BLOQUE[temaVisible]}</BurbujaCirculo>
        </div>
      )}
      {hoja === "aporte" && <HojaAporte actual={d.aporte} alCerrar={() => setHoja(null)} />}
      {hoja === "experiencia" && <HojaOpciones id="experiencia" titulo={P.hojas.experiencia.t} pregunta={P.hojas.experiencia.pregunta} opciones={OPC_EXPERIENCIA} actual={d.experiencia} pedido={(v) => ({ experiencia: v })} alCerrar={() => setHoja(null)} />}
      {hoja === "preaprobado" && <HojaOpciones id="preaprobado" titulo={P.hojas.preaprobado.t} pregunta={P.hojas.preaprobado.pregunta} opciones={OPC_PREAPROBADO} actual={falta("preaprobado") ? null : d.preaprobado} pedido={(v) => ({ preaprobado: v })} alCerrar={() => setHoja(null)} />}
      {hoja === "donde" && <HojaDonde actual={d} alCerrar={() => setHoja(null)} />}
      {hoja === "donde-avisar" && <HojaDonde actual={d} alCerrar={() => setHoja(null)} paraAvisar />}
      {hoja === "donde-sumar" && m.haria?.accion?.k === "sumar" && <HojaDonde actual={d} alCerrar={() => setHoja(null)} marcadas={m.haria.accion.comunas} />}
      {hoja === "renta" && <HojaRenta renta={d.rentaCLP} tipo={d.tipoRenta} alCerrar={() => setHoja(null)} />}
      {hoja === "pie" && <HojaPie actual={d.pieUF} alCerrar={() => setHoja(null)} />}
      {hoja === "deudas" && <HojaMontoAfinar que="deudas" actual={a.deudas.valor} alCerrar={() => setHoja(null)} />}
      {hoja === "edad" && <HojaMontoAfinar que="edad" actual={a.edad.valor} alCerrar={() => setHoja(null)} />}
      {hoja === "renta2" && <HojaRenta2 actual={a.renta2.valor} alCerrar={() => setHoja(null)} />}
      {hoja === "calculo" && t && <HojaCalculo m={m} alCerrar={() => setHoja(null)} />}
      {hoja === "banco" && <HojaBanco tipo={d.tipoRenta} alCerrar={() => setHoja(null)} />}
    </div>
    </Calculando.Provider>
  );
}
