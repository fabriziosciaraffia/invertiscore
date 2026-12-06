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
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useConversacion, textoHasta, SIN_AUTOLLENADO, CONVERSA_COPY, type RefDeptoBarra } from "@/app/explorar/asesoria/conversacion";
import "./barra-depto.css";

export const BARRA_DEPTO_COPY = {
  region: "Franco, sobre este depto",
  abrir: "Ver la conversación",
  cerrar: "Cerrar",
  campo: "Escríbele a Franco sobre este depto",
} as const;

/** La acción fija de abajo de la página (los detalles abiertos desde Invierte): la barra va encima de ella y la página reserva su alto. */
export const SELECTOR_ACCION_FIJA = ".iv2-det-accion";
/** El aviso de cookies: la barra va encima de él mientras está (el aviso ya reserva su propio espacio al pie). */
export const SELECTOR_AVISO_COOKIES = '[data-cookies="aviso"]';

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
      if (!abierta) document.documentElement.style.setProperty("--fd-reserva", `${el.offsetHeight + a + 12}px`);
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

  // Plegar: Escape o tocar afuera.
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierta(false); };
    const afuera = (e: PointerEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierta(false); };
    window.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", afuera);
    return () => { window.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", afuera); };
  }, [abierta]);
  useEffect(() => { if (abierta && hilo.current) hilo.current.scrollTop = hilo.current.scrollHeight; }, [abierta, cv.hilo.length]);

  const mandar = (t: string) => {
    const x = t.trim();
    if (!x || cv.enviando) return;
    void cv.enviar({ tipo: "dice", texto: x });
    if (campo.current) campo.current.value = "";
    texto.current = "";
    setLleno(false);
  };

  // Plegada: el último mensaje de Franco (el saludo, o la última respuesta). Abierta: el hilo entero.
  const ultimo = [...cv.hilo].reverse().find((m) => m.quien === "franco" || (m.quien === "error" && desde.current != null && m.id >= desde.current)) ?? null;
  const visibles = abierta ? cv.hilo : ultimo ? [ultimo] : [];
  const sugerencias = cv.revelando ? [] : cv.sugerencias.slice(0, abierta ? 3 : 1);
  const enlaces = cv.revelando ? [] : cv.enlaces ?? [];

  return (
    <div ref={raiz} className="fd-barra" data-abierta={abierta ? "1" : undefined} role="region" aria-label={BARRA_DEPTO_COPY.region} data-franco-depto="barra" style={{ ["--fd-abajo" as string]: `${abajo}px` }}>
      <div className="fd-cab">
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
      {sugerencias.length > 0 && (
        <div className="fd-sugerencias" data-franco-depto="sugerencias">
          {sugerencias.map((s) => (
            <button key={s} type="button" className="fd-sugerencia" onClick={() => mandar(s)} disabled={cv.enviando} data-franco-depto="sugerencia"><Flecha /><span>{s}</span></button>
          ))}
        </div>
      )}
      <div className="fd-compositor" role="group" aria-label={CONVERSA_COPY.tuMensaje}>
        <input ref={campo} type="text" className="fd-campo" maxLength={300} name="franco-depto" {...SIN_AUTOLLENADO} enterKeyHint="send" data-franco-depto="campo"
          placeholder={CONVERSA_COPY.campo} aria-label={BARRA_DEPTO_COPY.campo}
          onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.nativeEvent.isComposing) { ev.preventDefault(); mandar(ev.currentTarget.value); } }}
          onInput={(ev) => { texto.current = ev.currentTarget.value; const l = ev.currentTarget.value.trim().length > 0; if (l !== lleno) setLleno(l); }} />
        <button type="button" className="fd-enviar" data-lleno={lleno ? "1" : undefined} disabled={!lleno || cv.enviando} aria-label={CONVERSA_COPY.enviar} data-franco-depto="enviar" onClick={() => mandar(campo.current?.value ?? "")}>↑</button>
      </div>
    </div>
  );
}
