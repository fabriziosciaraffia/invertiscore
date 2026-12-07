"use client";
// ─────────────────────────────────────────────────────────────────────────────
// LA BARRA DE FRANCO DENTRO DEL DEPTO (parte 1, 06-dic-2026; lámina 12-franco-en-el-depto). En el informe (/analisis/[id], también desde
// Invierte) y en la página de un depto de Mis deptos. Solo en los dispositivos habilitados (el mismo interruptor del chat: la página no la
// monta y la ruta responde 404 a los demás); nunca en el demo ni en renta corta.
// Es LA MISMA conversación que la del mapa (misma clave de la pestaña, mismo estado): al montarse manda `en_depto` y la primera vez Franco
// dice «Ya tienes este depto abierto…»; al volver al mapa sigue donde quedó. Plegada: el último mensaje de Franco, una sugerencia y el
// campo. Tocando la marca o el mensaje se abre el hilo (con su scroll adentro); la ✕, Escape o tocar afuera la pliegan.
// La página reserva abajo el alto de la barra plegada, así que no tapa el botón principal del informe ni el de WhatsApp; si la página
// tiene una acción fija abajo (los detalles desde Invierte), la barra va encima de ella. Lo fija el tier FRANCO-DEPTO.
// PARTE 2 (simular): la tarjeta de antes y después (lámina 12b), los botones de Franco («Sí, cámbialo», «Era solo una prueba», «Simular
// con …») y el campo guiado del monto (la renta o el pie: teclado numérico, puntos de miles, $ o UF; «abc» para escribir otra cosa).
// PARTE 3: la tarjeta de la comparación, el botón «Seguir con este» (opciones `dep_`) y, cuando la respuesta trae una tarjeta (simulación o
// comparación), la barra se abre sola: plegada, una tarjeta no cabe entera (pasada de Chrome, falla 3).
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useConversacion, textoHasta, SIN_AUTOLLENADO, CONVERSA_COPY, MONTO_GUIADO, textoDelMonto, type RefDeptoBarra } from "@/app/explorar/asesoria/conversacion";
import type { ClaveDato } from "@/lib/franco-conversa/base/estado";
import { formatearMiles } from "@/lib/asesoria/celular";
import { numeroDelCampo } from "@/lib/asesoria/recorrido";
import { TarjetaSimulacion } from "./TarjetaSimulacion";
import { TarjetaComparacion } from "./TarjetaComparacion";
import { MarcaF } from "@/components/chrome/MarcaF";
import "./barra-depto.css";

export const BARRA_DEPTO_COPY = {
  region: "Franco, sobre este depto",
  abrir: "Ver la conversación",
  cerrar: "Cerrar",
  campo: "Escríbele a Franco sobre este depto",
  titulo: "Franco",
} as const;

/** La acción fija de abajo de la página (los detalles abiertos desde Invierte): la barra va encima de ella y la página reserva su alto. */
export const SELECTOR_ACCION_FIJA = ".iv2-det-accion";
/** El aviso de cookies: la barra va encima de él mientras está (el aviso ya reserva su propio espacio al pie). */
export const SELECTOR_AVISO_COOKIES = '[data-cookies="aviso"]';
/** La cabecera del sitio (HeaderFranco, 64 px): en el computador el panel parte debajo (a 128 px, como en el mapa) y no se corre. */
export const SELECTOR_CABECERA = "header.hf";
/** PANEL DEL COMPUTADOR (parte 4b, 07-dic-2026, corrección de Fabrizio): el mismo del mapa (asesoria.css › .as-fab y .as-hoja ≥ 768 px).
 *  Cerrado, el botón redondo de 56 px a 16 px de la esquina; abierto, el panel de 400 px de ancho que va de 128 px arriba a 16 px abajo, con
 *  el hilo con scroll adentro: no crece ni se achica con la respuesta. Si el panel queda sobre el contenido, se corre el contenido
 *  (`--fd-correr`); la cabecera sigue de borde a borde. */
export const PANEL_COMPU = { desde: 768, ancho: 400, arriba: 128, margen: 16, boton: 56 } as const;
/** Lo que se mira para saber si el panel abierto queda sobre el contenido (fuera de la cabecera y de la barra). */
const SELECTOR_CONTENIDO = "a, button, input, p, h1, h2, h3, h4, li, td, img, svg";

/** Cuánto se corre el contenido con el panel abierto: el ancho del panel con sus márgenes si algo del contenido queda debajo; si no, 0. */
/** Lo que se corre: en cada nivel de la cabecera hasta el body, sus hermanos (sin scripts ni lo fijo, ni la barra ni el botón). Sin
 *  cabecera, los hijos del body. */
export function contenidoACorrer(cabecera: Element | null, body: HTMLElement): HTMLElement[] {
  const fuera = new Set(["SCRIPT", "STYLE", "LINK", "NOSCRIPT", "TEMPLATE", "NEXT-ROUTE-ANNOUNCER"]);
  const sirve = (x: Element): x is HTMLElement => x instanceof HTMLElement && !fuera.has(x.tagName) && !x.matches(".fd-barra, .fd-fab") && getComputedStyle(x).position !== "fixed";
  if (!cabecera || !body.contains(cabecera)) return Array.from(body.children).filter(sirve);
  const out: HTMLElement[] = [];
  for (let e: Element = cabecera; e !== body && e.parentElement; e = e.parentElement) {
    for (const h of Array.from(e.parentElement.children)) if (h !== e && sirve(h)) out.push(h);
  }
  return out;
}

export function correrContenido(anchoVentana: number, bordesDerechos: readonly number[]): number {
  const izq = anchoVentana - PANEL_COMPU.margen - PANEL_COMPU.ancho;
  return bordesDerechos.some((r) => r > izq) ? PANEL_COMPU.ancho + 2 * PANEL_COMPU.margen : 0;
}

function Flecha() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="fd-flecha">
      <path d="M3 3v5a2 2 0 0 0 2 2h8" /><path d="M10 7l3 3-3 3" />
    </svg>
  );
}

export function BarraDepto({ depto }: { depto: RefDeptoBarra }) {
  const texto = useRef("");
  const cv = useConversacion({ activa: true, depto, escribiendo: () => texto.current.trim().length > 0, alAcciones: () => {} });
  const [abierta, setAbierta] = useState(false);
  const [lleno, setLleno] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const hilo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const saludo = useRef(false);

  // Al montarse: `en_depto` (una vez por montaje). El servidor decide si saluda.
  const { listo, enviar } = cv;
  // Lo que ya estaba en el hilo al llegar a esta página: un error de antes (otra página, otra carga) no se muestra plegado.
  const desde = useRef<number | null>(null);
  const hiloAhora = useRef(cv.hilo);
  hiloAhora.current = cv.hilo;
  useEffect(() => {
    if (!listo || saludo.current) return;
    saludo.current = true;
    desde.current = hiloAhora.current.reduce((mx, m) => Math.max(mx, m.id + 1), 0);
    void enviar({ tipo: "en_depto" });
  }, [listo, enviar]);

  // UNA TARJETA ABRE LA BARRA: si llega una simulación o una comparación nueva (después de montarse), el hilo se abre solo.
  const vistaTarjeta = useRef(-1);
  useEffect(() => {
    if (desde.current == null) return;
    const t = [...cv.hilo].reverse().find((m) => m.quien === "franco" && m.id >= desde.current! && (m.m.tipo === "simulacion" || m.m.tipo === "comparacion"));
    if (t && t.id > vistaTarjeta.current) { vistaTarjeta.current = t.id; setAbierta(true); }
  }, [cv.hilo]);

  // EL ESPACIO ABAJO: el alto de la barra plegada (y de la acción fija, si hay) se reserva al pie de la página.
  const [abajo, setAbajo] = useState(0);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const vistos = new Set<Element>();
    const ro = new ResizeObserver(() => medir());
    const medir = () => {
      const accion = document.querySelector<HTMLElement>(SELECTOR_ACCION_FIJA);
      const cookies = document.querySelector<HTMLElement>(SELECTOR_AVISO_COOKIES);
      for (const x of [accion, cookies]) if (x && !vistos.has(x)) { vistos.add(x); ro.observe(x); }
      const a = accion?.offsetHeight ?? 0;
      setAbajo(a + (cookies?.offsetHeight ?? 0));
      // Plegada en el teléfono, la barra; cerrada en el computador, el botón redondo (con su margen de abajo).
      const alto = Math.max(el.offsetHeight, boton.current?.offsetHeight ? boton.current.offsetHeight + PANEL_COMPU.margen : 0);
      if (!abierta) document.documentElement.style.setProperty("--fd-reserva", `${alto + a + 12}px`);
    };
    medir();
    ro.observe(el);
    // El aviso de cookies aparece (y se va) después de montarse la barra.
    const mo = new MutationObserver(() => medir());
    mo.observe(document.body, { childList: true, subtree: true });
    document.body.classList.add("fd-con-barra");
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [abierta]);
  useEffect(() => () => { document.body.classList.remove("fd-con-barra"); document.documentElement.style.removeProperty("--fd-reserva"); }, []);

  // D11 (parte 4b, 07-dic-2026): abierto en el computador, si el panel queda sobre el contenido, el contenido se corre: los hermanos de la
  // cabecera en cada nivel hasta el body llevan `.fd-corre` (con `--fd-correr`, barra-depto.css), así la cabecera sigue de borde a borde
  // (el contenedor del informe recorta lo que se sale, así que no se puede estirar la cabecera). Se mide sin correr nada.
  useEffect(() => {
    const b = document.body;
    const quitar = () => {
      b.classList.remove("fd-panel-abierto"); b.style.removeProperty("--fd-correr");
      for (const x of Array.from(document.querySelectorAll(".fd-corre"))) x.classList.remove("fd-corre");
    };
    if (!abierta) { quitar(); return; }
    const medir = () => {
      quitar();
      if (!window.matchMedia(`(min-width: ${PANEL_COMPU.desde}px)`).matches) return;
      const bordes: number[] = [];
      for (const x of Array.from(document.querySelectorAll<HTMLElement>(SELECTOR_CONTENIDO))) {
        if (x.closest(`${SELECTOR_CABECERA}, .fd-barra, .fd-fab`)) continue;
        const r = x.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && getComputedStyle(x).position !== "fixed") bordes.push(r.right);
      }
      const c = correrContenido(window.innerWidth, bordes);
      if (c > 0) {
        b.style.setProperty("--fd-correr", `${c}px`); b.classList.add("fd-panel-abierto");
        for (const x of contenidoACorrer(document.querySelector(SELECTOR_CABECERA), b)) x.classList.add("fd-corre");
      }
    };
    medir();
    window.addEventListener("resize", medir);
    return () => { window.removeEventListener("resize", medir); quitar(); };
  }, [abierta]);

  // Plegar: Escape o tocar afuera.
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierta(false); };
    const afuera = (e: PointerEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierta(false); };
    window.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", afuera);
    return () => { window.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", afuera); };
  }, [abierta]);
  // El hilo se queda abajo mientras la respuesta crece (el texto que aparece de a poco, la tarjeta, los botones que achican el hilo): si
  // no, en un notebook bajo los botones quedan a la vista y la pregunta que responden, oculta (revisión visual, parte 2).
  useEffect(() => {
    const h = hilo.current;
    if (!abierta || !h) return;
    // Parte 3 (revisión visual, 06-dic-2026): si la última respuesta trae una tarjeta que no cabe entera, el hilo se para en su borde de
    // arriba —el título y las primeras cifras a la vista— y el resto se lee bajando dentro del hilo; nunca la tarjeta cortada arriba.
    const bajar = () => {
      const yo = Array.from(h.querySelectorAll('[data-franco-depto="yo"]')).pop();
      const t = Array.from(h.querySelectorAll('[data-franco-sim="tarjeta"], [data-franco-cmp="tarjeta"]')).pop();
      const nueva = t && (!yo || (yo.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (nueva) {
        const arribaT = t.getBoundingClientRect().top - h.getBoundingClientRect().top + h.scrollTop - 8;
        if (h.scrollHeight - arribaT > h.clientHeight) { h.scrollTop = arribaT; return; }
      }
      h.scrollTop = h.scrollHeight;
    };
    bajar();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(bajar);
    ro.observe(h);
    for (const c of Array.from(h.children)) ro.observe(c);
    return () => ro.disconnect();
  }, [abierta, cv.hilo.length]);

  const mandar = (t: string, guiado = false) => {
    const x = t.trim();
    if (!x || cv.enviando) return;
    void cv.enviar({ tipo: "dice", texto: x, ...(guiado ? { guiado: true } : {}) });
    if (campo.current) campo.current.value = "";
    texto.current = "";
    setLleno(false);
  };

  // Plegada: el último mensaje de Franco (el saludo, o la última respuesta). Abierta: el hilo entero.
  const ultimo = [...cv.hilo].reverse().find((m) => m.quien === "franco" || (m.quien === "error" && desde.current != null && m.id >= desde.current)) ?? null;
  const visibles = abierta ? cv.hilo : ultimo ? [ultimo] : [];
  const sugerencias = cv.revelando ? [] : cv.sugerencias.slice(0, abierta ? 3 : 1);
  const enlaces = cv.revelando ? [] : cv.enlaces ?? [];
  const opciones = cv.revelando ? [] : cv.opciones.filter((o) => o.id.startsWith("sim_") || o.id.startsWith("dep_"));
  // A3 (parte 4b): las opciones para ELEGIR un depto («¿Con cuál?») van todas iguales, de borde, una por línea: destacar una parece
  // recomendación. Las demás (Sí, cámbialo / Era solo una prueba) siguen con la principal primero.
  const eleccion = opciones.length > 0 && opciones.every((o) => o.id.startsWith("dep_cmp_"));
  const campoMonto: ClaveDato | null = !cv.revelando && cv.campo && MONTO_GUIADO[cv.campo] ? cv.campo : null;

  return (
    <>
    {!abierta && (
      <button ref={boton} type="button" className="fd-fab" onClick={() => setAbierta(true)} aria-label={BARRA_DEPTO_COPY.abrir} data-franco-depto="boton" style={{ ["--fd-abajo" as string]: `${abajo}px` }}>
        <MarcaF tamano={28} color="#FFFFFF" />
      </button>
    )}
    <div ref={raiz} className="fd-barra" data-abierta={abierta ? "1" : undefined} role="region" aria-label={BARRA_DEPTO_COPY.region} data-franco-depto="barra" style={{ ["--fd-abajo" as string]: `${abajo}px` }}>
      <div className="fd-cab">
        <span className="fd-quien" aria-hidden="true"><MarcaF tamano={22} color="currentColor" /></span>
        <p className="fd-quien fd-quien-n">{BARRA_DEPTO_COPY.titulo}</p>
        <button type="button" className="fd-marca" onClick={() => setAbierta((a) => !a)} aria-expanded={abierta} aria-label={abierta ? BARRA_DEPTO_COPY.cerrar : BARRA_DEPTO_COPY.abrir} data-franco-depto="marca">
          f<span aria-hidden="true">.</span>
        </button>
        <span className="fd-relleno" />
        {abierta && <button type="button" className="fd-cerrar" onClick={() => setAbierta(false)} aria-label={BARRA_DEPTO_COPY.cerrar} data-franco-depto="cerrar">✕</button>}
      </div>
      <div ref={hilo} className="fd-hilo" data-franco-depto="hilo" onClick={() => { if (!abierta && cv.hilo.length > 1) setAbierta(true); }}>
        {visibles.map((m) => {
          if (m.quien === "yo") return <p key={m.id} className="fd-yo" data-franco-depto="yo">{m.texto}</p>;
          if (m.quien === "error") return <p key={m.id} className="fd-franco" data-franco-depto="error">{m.texto}</p>;
          const v = cv.verMensaje(m.id);
          if (!v.visible) return null;
          if (m.m.tipo === "simulacion") return (
            <div key={m.id} className="fd-sim" data-franco-depto="simulacion">
              <TarjetaSimulacion m={m.m} />
              <p className="fd-franco" onClick={v.palabras != null ? () => cv.completar(m.id) : undefined}>{textoHasta(m.m.texto.replace(/(\d) %/g, "$1\u202f%"), v.palabras)}</p>
            </div>
          );
          if (m.m.tipo === "comparacion") return (
            <div key={m.id} className="fd-sim" data-franco-depto="comparacion">
              <TarjetaComparacion m={m.m} />
              <p className="fd-franco" onClick={v.palabras != null ? () => cv.completar(m.id) : undefined}>{textoHasta(m.m.texto.replace(/(\d) %/g, "$1\u202f%"), v.palabras)}</p>
            </div>
          );
          return <p key={m.id} className="fd-franco" data-franco-depto="franco" onClick={v.palabras != null ? () => cv.completar(m.id) : undefined}>{textoHasta(m.m.texto.replace(/(\d) %/g, "$1 %"), v.palabras)}</p>;
        })}
        {cv.puntos && <p className="fd-puntos" role="status" aria-label={CONVERSA_COPY.escribiendo} data-franco-depto="escribiendo"><i /><i /><i /></p>}
      </div>
      {enlaces.length > 0 && (
        <div className="fd-enlaces" data-franco-depto="enlaces">
          {enlaces.map((e, i) => (
            <a key={e.tipo} href={e.href} className={i === 0 && e.tipo === "invertir" ? "fd-enlace fd-enlace-principal" : "fd-enlace"} data-franco-depto={`enlace-${e.tipo}`}
              {...(e.tipo === "publicacion" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              <span>{e.texto}</span>{e.nota && <small>{e.nota}</small>}
            </a>
          ))}
        </div>
      )}
      {opciones.length > 0 && (
        <div className="fd-opciones" data-franco-depto="opciones" data-eleccion={eleccion ? "1" : undefined}>
          {opciones.map((o, i) => (
            <button key={o.id} type="button" className={eleccion ? "fd-opcion fd-eleccion" : i === 0 ? "fd-opcion fd-opcion-principal" : "fd-opcion"} disabled={cv.enviando} onClick={() => void cv.enviar({ tipo: "toca", id: o.id })} data-franco-depto={`opcion-${o.id}`}>{o.texto}</button>
          ))}
        </div>
      )}
      {sugerencias.length > 0 && opciones.length === 0 && (
        <div className="fd-sugerencias" data-franco-depto="sugerencias">
          {sugerencias.map((s) => (
            <button key={s} type="button" className="fd-sugerencia" onClick={() => mandar(s)} disabled={cv.enviando} data-franco-depto="sugerencia"><Flecha /><span>{s}</span></button>
          ))}
        </div>
      )}
      {campoMonto ? <CampoMontoDepto key={campoMonto} clave={campoMonto} ocupado={cv.enviando} alEnviar={mandar} /> : <div className="fd-compositor" role="group" aria-label={CONVERSA_COPY.tuMensaje}>
        <input ref={campo} type="text" className="fd-campo" maxLength={300} name="franco-depto" {...SIN_AUTOLLENADO} enterKeyHint="send" data-franco-depto="campo"
          placeholder={CONVERSA_COPY.campo} aria-label={BARRA_DEPTO_COPY.campo}
          onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.nativeEvent.isComposing) { ev.preventDefault(); mandar(ev.currentTarget.value); } }}
          onInput={(ev) => { texto.current = ev.currentTarget.value; const l = ev.currentTarget.value.trim().length > 0; if (l !== lleno) setLleno(l); }} />
        <button type="button" className="fd-enviar" data-lleno={lleno ? "1" : undefined} disabled={!lleno || cv.enviando} aria-label={CONVERSA_COPY.enviar} data-franco-depto="enviar" onClick={() => mandar(campo.current?.value ?? "")}>↑</button>
      </div>}
    </div>
    </>
  );
}

/** EL CAMPO GUIADO DEL MONTO EN EL DEPTO (parte 2): la renta o el pie que Franco pidió. Teclado numérico con puntos de miles; el pie en
 *  pesos o en UF (se toca el prefijo); «abc» para escribir otra cosa. Manda «$1.500.000» o «UF 850», como lo lee el código; no pasa por
 *  el modelo. */
function CampoMontoDepto({ clave, ocupado, alEnviar }: { clave: ClaveDato; ocupado: boolean; alEnviar: (t: string, guiado?: boolean) => void }) {
  const g = MONTO_GUIADO[clave]!;
  const [valor, setValor] = useState("");
  const [modo, setModo] = useState<"num" | "abc">("num");
  const [unidad, setUnidad] = useState<"$" | "UF" | null>(g.prefijo);
  const el = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const x = el.current;
    if (x && caret.current != null && document.activeElement === x) x.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [valor]);
  const lleno = modo === "num" ? numeroDelCampo(valor) != null : valor.trim().length >= 1;
  const enviar = () => {
    if (!lleno || ocupado) return;
    alEnviar(modo === "num" ? textoDelMonto(valor, unidad) : valor.trim(), modo === "num");
    setValor("");
  };
  return (
    <div className="fd-compositor" role="group" aria-label={CONVERSA_COPY.tuMensaje} data-franco-depto="campo-monto">
      <div className="fd-monto">
        {modo === "num" && unidad && (g.cambiaUF
          ? <button type="button" className="fd-prefijo" data-cambia="1" onClick={() => setUnidad((u) => (u === "$" ? "UF" : "$"))} aria-label={unidad === "$" ? CONVERSA_COPY.aUF : CONVERSA_COPY.aPesos} data-franco-depto="prefijo">{unidad}</button>
          : <span className="fd-prefijo">{unidad}</span>)}
        <input ref={el} type="text" value={valor} maxLength={modo === "num" ? 14 : 300} name="franco-depto-monto" {...SIN_AUTOLLENADO}
          inputMode={modo === "num" ? "numeric" : "text"} enterKeyHint="send" className="fd-monto-campo" data-franco-depto="monto"
          placeholder={modo === "num" ? (unidad === "UF" ? "Ejemplo: 850" : g.ejemplo) : CONVERSA_COPY.escribeOtra} aria-label={(CONVERSA_COPY.campoMonto[clave] as string | undefined) ?? CONVERSA_COPY.tuMensaje}
          onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); enviar(); } }}
          onChange={(ev) => {
            if (modo !== "num" || !g.miles) { setValor(modo === "num" ? ev.target.value.replace(/\D/g, "") : ev.target.value); return; }
            const f = formatearMiles(ev.target.value, ev.target.selectionStart ?? ev.target.value.length);
            caret.current = f.caret;
            setValor(f.valor);
          }} />
        <button type="button" className="fd-abc" aria-label={modo === "num" ? CONVERSA_COPY.abcAria : CONVERSA_COPY.numAria} onClick={() => { setModo((m) => (m === "num" ? "abc" : "num")); setValor(""); el.current?.focus(); }} data-franco-depto="abc">{modo === "num" ? CONVERSA_COPY.abc : CONVERSA_COPY.num}</button>
      </div>
      <button type="button" className="fd-enviar" data-lleno={lleno ? "1" : undefined} disabled={!lleno || ocupado} aria-label={CONVERSA_COPY.enviar} data-franco-depto="enviar-monto" onClick={enviar}>↑</button>
    </div>
  );
}
