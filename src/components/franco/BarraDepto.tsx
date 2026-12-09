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
import { CarruselComparar } from "./CarruselComparar";
import { CMP_COPY } from "@/lib/franco-conversa/depto/comparar";
import { MarcaF } from "@/components/chrome/MarcaF";
import { esBienvenida, fraseCirculo, puedeMostrarFrase, tipoSugerencia, FRASE_REGLAS, SELECTOR_SECCION, VISITA_VACIA, VOLVER_COPY, type InfoHojaDepto, type SeccionCirculo, type VisitaCirculo } from "@/lib/franco-conversa/depto/bienvenida";
import "./barra-depto.css";

export const BARRA_DEPTO_COPY = {
  region: "Franco, sobre este depto",
  abrir: "Ver la conversación",
  cerrar: "Cerrar",
  campo: "Escríbele a Franco sobre este depto",
  titulo: "Franco",
  placeholder: "Escríbele a Franco",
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
/** EL CÍRCULO EN EL TELÉFONO (láminas 13 y 13a): 60 px, a 24 px de abajo. La página reserva ese alto (más un respiro) al pie. */
export const CIRCULO_CEL = { boton: 60, abajo: 24 } as const;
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

/** Cuánto tiene que tapar el teclado del celular para tomarlo como teclado (el mismo umbral del mapa, asesoria.tsx). */
const TECLADO_MIN_PX = 120;
/** La visita del círculo (las reglas de la frase), por pestaña y por depto. */
const claveVisita = (depto: RefDeptoBarra) => `franco-circulo:${"analisis" in depto ? depto.analisis : depto.aviso}`;
function leerVisita(depto: RefDeptoBarra): VisitaCirculo {
  try { const x = JSON.parse(window.sessionStorage.getItem(claveVisita(depto)) ?? "null") as VisitaCirculo | null; return x && typeof x.mostradas === "number" ? x : VISITA_VACIA; } catch { return VISITA_VACIA; }
}
function guardarVisita(depto: RefDeptoBarra, v: VisitaCirculo) { try { window.sessionStorage.setItem(claveVisita(depto), JSON.stringify(v)); } catch { /* sigue en memoria */ } }

/** Lo que no es texto en el hilo (punto 4 de la pasada de Claude): al llegar, el hilo baja hasta dejarlo a la vista. */
export const BLOQUES_NO_TEXTO = '[data-franco-sim="tarjeta"], [data-franco-cmp="tarjeta"], [data-franco-depto="carrusel"], [data-franco-depto="puertas"]';

export function BarraDepto({ depto, info, lugar }: { depto: RefDeptoBarra; info?: InfoHojaDepto; lugar?: string | null }) {
  const texto = useRef("");
  const cv = useConversacion({ activa: true, depto, lugarDepto: lugar ?? null, escribiendo: () => texto.current.trim().length > 0, alAcciones: () => {} });
  const [abierta, setAbiertaRaw] = useState(false);
  const [lleno, setLleno] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLDivElement>(null);
  const hilo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const saludo = useRef(false);
  // LA FRASE DEL CÍRCULO (lámina 13a): la que está a la vista, si hay.
  const [frase, setFrase] = useState<{ seccion: SeccionCirculo; frase: string; pregunta: string } | null>(null);
  const visita = useRef<VisitaCirculo>(VISITA_VACIA);
  // Cerrar la hoja (con «Ver el informe», Escape o tocando afuera) apaga la frase por el resto de la visita.
  const setAbierta = (v: boolean) => {
    setAbiertaRaw(v);
    if (v) { setFrase(null); return; }
    visita.current = { ...visita.current, apagada: true };
    guardarVisita(depto, visita.current);
  };

  // Al montarse: `en_depto` (una vez por montaje). El servidor decide si saluda.
  const { listo, enviar } = cv;
  const desde = useRef<number | null>(null);
  const hiloAhora = useRef(cv.hilo);
  hiloAhora.current = cv.hilo;
  useEffect(() => {
    if (!listo || saludo.current) return;
    saludo.current = true;
    desde.current = hiloAhora.current.reduce((mx, m) => Math.max(mx, m.id + 1), 0);
    // E: de vuelta del mapa con uno elegido (`?comparar=<aviso>`, la tarjeta del pin): tras el saludo, la comparación queda preguntada (la
    // tarjeta de la comparación abre la hoja sola). La dirección se limpia para que recargar no la repita.
    const q = new URLSearchParams(window.location.search).get("comparar");
    const cmp = q && /^[0-9a-f-]{36}$/i.test(q) ? q : null;
    if (cmp) { const u = new URL(window.location.href); u.searchParams.delete("comparar"); window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash); }
    void (async () => {
      await enviar({ tipo: "en_depto" });
      if (cmp) await enviar({ tipo: "dice", texto: CMP_COPY.conElDelMapa }, { comparar: cmp });
    })();
  }, [listo, enviar]);

  // UNA TARJETA ABRE LA HOJA: si llega una simulación o una comparación nueva (después de montarse), la hoja se abre sola.
  const vistaTarjeta = useRef(-1);
  useEffect(() => {
    if (desde.current == null) return;
    const t = [...cv.hilo].reverse().find((m) => m.quien === "franco" && m.id >= desde.current! && (m.m.tipo === "simulacion" || m.m.tipo === "comparacion"));
    if (t && t.id > vistaTarjeta.current) { vistaTarjeta.current = t.id; setAbiertaRaw(true); setFrase(null); }
  }, [cv.hilo]);

  // EL ESPACIO ABAJO: el alto del círculo (y de la acción fija, si hay) se reserva al pie de la página, así no tapa el botón principal.
  const [abajo, setAbajo] = useState(0);
  useLayoutEffect(() => {
    const vistos = new Set<Element>();
    const ro = new ResizeObserver(() => medir());
    const medir = () => {
      const accion = document.querySelector<HTMLElement>(SELECTOR_ACCION_FIJA);
      const cookies = document.querySelector<HTMLElement>(SELECTOR_AVISO_COOKIES);
      for (const x of [accion, cookies]) if (x && !vistos.has(x)) { vistos.add(x); ro.observe(x); }
      const a = accion?.offsetHeight ?? 0;
      setAbajo(a + (cookies?.offsetHeight ?? 0));
      document.documentElement.style.setProperty("--fd-reserva", `${CIRCULO_CEL.boton + CIRCULO_CEL.abajo + a + 12}px`);
    };
    medir();
    const mo = new MutationObserver(() => medir());
    mo.observe(document.body, { childList: true, subtree: true });
    document.body.classList.add("fd-con-barra");
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);
  useEffect(() => () => { document.body.classList.remove("fd-con-barra"); document.documentElement.style.removeProperty("--fd-reserva"); }, []);

  // D11 (parte 4b): abierto en el computador, si el panel queda sobre el contenido, el contenido se corre (barra-depto.css › .fd-corre).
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

  // Cerrar: Escape o tocar afuera.
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierta(false); };
    const afuera = (e: PointerEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) setAbierta(false); };
    window.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", afuera);
    return () => { window.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", afuera); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta]);

  // CON EL TECLADO DEL CELULAR ABIERTO (como la hoja del mapa): visualViewport dice cuánto tapa; la hoja deja ese lugar abajo y solo
  // el hilo se achica. La respuesta, el campo y el botón quedan a la vista.
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    const h = raiz.current;
    if (!vv || !h || !abierta) return;
    const ajustar = () => {
      const tapa = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      if (tapa > TECLADO_MIN_PX) h.style.setProperty("--fd-teclado", `${Math.round(tapa)}px`);
      else h.style.removeProperty("--fd-teclado");
      const hl = hilo.current;
      if (hl) hl.scrollTop = hl.scrollHeight;
    };
    ajustar();
    vv.addEventListener("resize", ajustar);
    vv.addEventListener("scroll", ajustar);
    return () => { vv.removeEventListener("resize", ajustar); vv.removeEventListener("scroll", ajustar); h.style.removeProperty("--fd-teclado"); };
  }, [abierta]);

  // LA FRASE DEL CÍRCULO (lámina 13a; bienvenida.ts › FRASE_REGLAS): al llegar a una sección del informe, el círculo se extiende con su
  // frase unos segundos y vuelve a ser círculo. Dos veces por visita como mucho; nunca mientras escribe o hace scroll rápido; nunca más
  // si cerró la hoja o tocó fuera de ella.
  const abiertaRef = useRef(abierta);
  abiertaRef.current = abierta;
  useEffect(() => {
    visita.current = leerVisita(depto);
    if (typeof IntersectionObserver === "undefined") return;
    let ultY = window.scrollY, ultT = performance.now(), velocidad = 0, quieto: number | null = null, oculta: number | null = null;
    const pendientes = new Set<SeccionCirculo>();
    const escribiendo = () => { const a = document.activeElement; return !!a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || (a as HTMLElement).isContentEditable); };
    const intentar = () => {
      for (const s of (["pesa", "flujo", "final"] as SeccionCirculo[])) {
        if (!pendientes.has(s)) continue;
        if (!puedeMostrarFrase(visita.current, s, { escribiendo: escribiendo(), velocidadPxS: velocidad, hojaAbierta: abiertaRef.current })) continue;
        const f = fraseCirculo(s, info?.veredicto ?? null);
        pendientes.delete(s);
        if (!f) continue;
        visita.current = { ...visita.current, mostradas: visita.current.mostradas + 1, secciones: [...visita.current.secciones, s] };
        guardarVisita(depto, visita.current);
        setFrase({ seccion: s, ...f });
        if (oculta) window.clearTimeout(oculta);
        oculta = window.setTimeout(() => setFrase(null), FRASE_REGLAS.visibleMs);
        return;
      }
    };
    const onScroll = () => {
      const t = performance.now(), y = window.scrollY;
      const dt = Math.max(1, t - ultT);
      velocidad = Math.abs(y - ultY) / (dt / 1000);
      ultY = y; ultT = t;
      if (quieto) window.clearTimeout(quieto);
      // La frase espera a que el scroll se calme.
      quieto = window.setTimeout(() => { velocidad = 0; intentar(); }, FRASE_REGLAS.quietoMs);
    };
    const io = new IntersectionObserver((entradas) => {
      for (const en of entradas) {
        const s = (en.target as HTMLElement).dataset.fdSeccion as SeccionCirculo | undefined;
        if (s && en.isIntersecting) pendientes.add(s);
      }
    }, { threshold: 0, rootMargin: "0px 0px -35% 0px" });
    const marcadas: HTMLElement[] = [];
    for (const s of (["pesa", "flujo", "final"] as SeccionCirculo[])) {
      const el = document.querySelector<HTMLElement>(SELECTOR_SECCION[s]);
      if (el) { el.dataset.fdSeccion = s; marcadas.push(el); io.observe(el); }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); if (quieto) window.clearTimeout(quieto); if (oculta) window.clearTimeout(oculta); for (const el of marcadas) delete el.dataset.fdSeccion; };
  }, [depto, info?.veredicto]);

  // El hilo se queda abajo mientras la respuesta crece; si la última respuesta trae una tarjeta que no cabe entera, el hilo se para en
  // su borde de arriba y el resto se lee bajando dentro del hilo. PASADA DE CLAUDE (08-dic-2026, punto 4): lo mismo con todo bloque que no
  // es texto —el carrusel, la tabla, las puertas—, también cuando aparece después del texto (el carrusel llega al terminar de escribirse
  // la frase, y sus fotos cargan después): un MutationObserver vuelve a mirar cada vez que el hilo suma algo.
  useEffect(() => {
    const h = hilo.current;
    if (!abierta || !h) return;
    const bajar = () => {
      const yo = Array.from(h.querySelectorAll('[data-franco-depto="yo"]')).pop();
      const t = Array.from(h.querySelectorAll(BLOQUES_NO_TEXTO)).pop();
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
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver((cambios) => {
      for (const c of cambios) for (const n of Array.from(c.addedNodes)) if (n instanceof Element && n.parentElement === h) ro.observe(n);
      bajar();
    });
    mo?.observe(h, { childList: true });
    return () => { ro.disconnect(); mo?.disconnect(); };
  }, [abierta, cv.hilo.length]);

  const mandar = (t: string, guiado = false) => {
    const x = t.trim();
    if (!x || cv.enviando) return;
    void cv.enviar({ tipo: "dice", texto: x, ...(guiado ? { guiado: true } : {}) });
    if (campo.current) campo.current.value = "";
    texto.current = "";
    setLleno(false);
  };
  // Tocar la frase abre la hoja con esa pregunta ya hecha.
  const tocarFrase = () => {
    const f = frase;
    setAbiertaRaw(true);
    setFrase(null);
    if (f) mandar(f.pregunta);
  };

  const sugerencias = cv.revelando ? [] : cv.sugerencias.slice(0, 3);
  // Las etiquetas (EXPLICAR, SIMULAR, COMPARAR) van solo bajo la bienvenida.
  const ultimoFranco = [...cv.hilo].reverse().find((m) => m.quien !== "yo");
  const conEtiquetas = !!ultimoFranco && ultimoFranco.quien === "franco" && ultimoFranco.m.tipo === "texto" && esBienvenida(ultimoFranco.m.texto);
  const enlaces = cv.revelando ? [] : cv.enlaces ?? [];
  // La conversación es la del mapa: al pasar de un depto a otro sin decir nada, dos bienvenidas quedarían seguidas. Solo la última.
  const esBienvenidaM = (m: (typeof cv.hilo)[number] | undefined) => !!m && m.quien === "franco" && m.m.tipo === "texto" && esBienvenida(m.m.texto);
  const hiloVisible = cv.hilo.filter((m, i) => !(esBienvenidaM(m) && esBienvenidaM(cv.hilo[i + 1])));
  const opciones = cv.revelando ? [] : cv.opciones.filter((o) => o.id.startsWith("sim_") || o.id.startsWith("dep_"));
  const eleccion = opciones.length > 0 && opciones.every((o) => o.id.startsWith("dep_cmp_"));
  // E: la elección de con cuál comparar va en un carrusel de tarjetas; «Elegir otro en el mapa» va al final del carrusel, no arriba.
  const tarjetasCmp = eleccion ? opciones.filter((o) => o.tarjeta) : [];
  const carrusel = tarjetasCmp.length > 0;
  const enlaceMapa = carrusel ? enlaces.find((e) => e.tipo === "mapa" && e.texto === CMP_COPY.elegirMapa) ?? null : null;
  const enlacesVisibles = enlaceMapa ? enlaces.filter((e) => e !== enlaceMapa) : enlaces;
  // Lámina 13e: un depto sin abrir trae «Ver ese depto» e «Invertir con Franco» juntos (responder.ts › puertasTarjeta).
  const dosPuertas = enlacesVisibles.length === 2 && enlacesVisibles[0].tipo === "otro" && enlacesVisibles[1].tipo === "invertir";
  // UN SOLO BOTÓN PRINCIPAL EN LA COMPARACIÓN (pasada de Claude, 08-dic-2026, punto 5): «Ver ese depto» en negro; «Invertir con Franco» y
  // «Seguir con este», de borde.
  const conVerEse = enlacesVisibles.some((x) => x.tipo === "otro");
  const campoMonto: ClaveDato | null = !cv.revelando && cv.campo && MONTO_GUIADO[cv.campo] ? cv.campo : null;

  return (
    <>
    {!abierta && (
      <div ref={boton} className="fd-circulo" data-frase={frase ? "1" : undefined} data-franco-depto="circulo" style={{ ["--fd-abajo" as string]: `${abajo}px` }}>
        {frase && (
          <button type="button" className="fd-frase" onClick={tocarFrase} data-franco-depto="frase" data-seccion={frase.seccion}>{frase.frase}</button>
        )}
        <button type="button" className="fd-fab" onClick={() => setAbierta(true)} aria-label={BARRA_DEPTO_COPY.abrir} data-franco-depto="boton">
          <MarcaF tamano={28} color="#FFFFFF" />
        </button>
      </div>
    )}
    {abierta && <div className="fd-fondo" aria-hidden="true" data-franco-depto="fondo" />}
    {abierta && (
    <div ref={raiz} className="fd-barra" data-abierta="1" role="dialog" aria-label={BARRA_DEPTO_COPY.region} data-franco-depto="barra" style={{ ["--fd-abajo" as string]: `${abajo}px` }}>
      <div className="fd-cab">
        <span className="fd-quien" aria-hidden="true"><MarcaF tamano={22} color="currentColor" /></span>
        <div className="fd-quien-t">
          <p className="fd-quien-n">{BARRA_DEPTO_COPY.titulo}</p>
          {info?.cabecera && <p className="fd-quien-d" data-franco-depto="cabecera">{info.cabecera}</p>}
        </div>
        <button type="button" className="fd-volver" onClick={() => setAbierta(false)} data-franco-depto="volver">{info?.volver ?? VOLVER_COPY.informe}</button>
      </div>
      <div ref={hilo} className="fd-hilo" data-franco-depto="hilo">
        {hiloVisible.map((m) => {
          if (m.quien === "yo") return <p key={m.id} className="fd-yo" data-franco-depto="yo">{m.texto}</p>;
          if (m.quien === "error") return <p key={m.id} className="fd-franco" data-franco-depto="error">{m.texto}</p>;
          const v = cv.verMensaje(m.id);
          if (!v.visible) return null;
          if (m.m.tipo === "simulacion") return (
            <div key={m.id} className="fd-sim" data-franco-depto="simulacion">
              <TarjetaSimulacion m={m.m} />
              <p className="fd-franco" onClick={v.palabras != null ? () => cv.completar(m.id) : undefined}>{textoHasta(m.m.texto.replace(/(\d) %/g, "$1 %"), v.palabras)}</p>
            </div>
          );
          if (m.m.tipo === "comparacion") return (
            <div key={m.id} className="fd-sim" data-franco-depto="comparacion">
              <TarjetaComparacion m={m.m} />
              <p className="fd-franco" onClick={v.palabras != null ? () => cv.completar(m.id) : undefined}>{textoHasta(m.m.texto.replace(/(\d) %/g, "$1 %"), v.palabras)}</p>
            </div>
          );
          return <p key={m.id} className="fd-franco" data-franco-depto="franco" onClick={v.palabras != null ? () => cv.completar(m.id) : undefined}>{textoHasta(m.m.texto.replace(/(\d) %/g, "$1 %"), v.palabras)}</p>;
        })}
        {cv.puntos && <p className="fd-puntos" role="status" aria-label={CONVERSA_COPY.escribiendo} data-franco-depto="escribiendo"><i /><i /><i /></p>}
        {dosPuertas ? (
          // LAS DOS PUERTAS DE UN DEPTO SIN ABRIR (lámina 13e): lado a lado, «Ver ese depto» lleno y «Invertir con Franco» con borde, cada una
          // con su rótulo debajo (lo que cuesta abrirlo; sin costo, firmas la orden).
          <div className="fd-puertas" data-franco-depto="puertas">
            {enlacesVisibles.map((e) => (
              <div key={e.tipo} className="fd-puerta">
                <a href={e.href} className={e.tipo === "otro" ? "fd-puerta-boton fd-puerta-llena" : "fd-puerta-boton"} data-franco-depto={`enlace-${e.tipo}`}>{e.texto}</a>
                {e.nota && <small data-franco-depto={`rotulo-${e.tipo}`}>{e.nota}</small>}
              </div>
            ))}
          </div>
        ) : enlacesVisibles.length > 0 && (
          <div className="fd-enlaces" data-franco-depto="enlaces">
            {enlacesVisibles.map((e, i) => (
              <a key={e.tipo} href={e.href} className={e.tipo === "otro" || (i === 0 && e.tipo === "invertir" && !conVerEse) ? "fd-enlace fd-enlace-principal" : "fd-enlace"} data-franco-depto={`enlace-${e.tipo}`}>
                <span>{e.texto}</span>{e.nota && <small>{e.nota}</small>}
              </a>
            ))}
          </div>
        )}
        {carrusel && (
          <CarruselComparar opciones={tarjetasCmp} otro={opciones.find((o) => !o.tarjeta) ?? null} mapa={enlaceMapa} enviando={cv.enviando} alElegir={(id) => void cv.enviar({ tipo: "toca", id })} />
        )}
        {opciones.length > 0 && !carrusel && (
          <div className="fd-opciones" data-franco-depto="opciones" data-eleccion={eleccion ? "1" : undefined}>
            {opciones.map((o, i) => (
              <button key={o.id} type="button" className={eleccion ? "fd-opcion fd-eleccion" : i === 0 && !conVerEse ? "fd-opcion fd-opcion-principal" : "fd-opcion"} disabled={cv.enviando} onClick={() => void cv.enviar({ tipo: "toca", id: o.id })} data-franco-depto={`opcion-${o.id}`}>{o.texto}</button>
            ))}
          </div>
        )}
        {sugerencias.length > 0 && opciones.length === 0 && (
          <div className="fd-sugerencias" data-franco-depto="sugerencias">
            {sugerencias.map((s) => (
              <button key={s} type="button" className="fd-sugerencia" onClick={() => mandar(s)} disabled={cv.enviando} data-franco-depto="sugerencia">
                <Flecha /><span>{s}{conEtiquetas && <small className="fd-etiqueta" data-franco-depto="etiqueta">{tipoSugerencia(s)}</small>}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="fd-abajo">
      {campoMonto ? <CampoMontoDepto key={campoMonto} clave={campoMonto} ocupado={cv.enviando} alEnviar={mandar} /> : <div className="fd-compositor" role="group" aria-label={CONVERSA_COPY.tuMensaje}>
        <input ref={campo} type="text" className="fd-campo" maxLength={300} name="franco-depto" {...SIN_AUTOLLENADO} enterKeyHint="send" data-franco-depto="campo"
          placeholder={BARRA_DEPTO_COPY.placeholder} aria-label={BARRA_DEPTO_COPY.campo}
          onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.nativeEvent.isComposing) { ev.preventDefault(); mandar(ev.currentTarget.value); } }}
          onInput={(ev) => { texto.current = ev.currentTarget.value; const l = ev.currentTarget.value.trim().length > 0; if (l !== lleno) setLleno(l); }} />
        <button type="button" className="fd-enviar" data-lleno={lleno ? "1" : undefined} disabled={!lleno || cv.enviando} aria-label={CONVERSA_COPY.enviar} data-franco-depto="enviar" onClick={() => mandar(campo.current?.value ?? "")}>↑</button>
      </div>}
      </div>
    </div>
    )}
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
