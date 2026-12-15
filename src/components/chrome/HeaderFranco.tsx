"use client";

// ─────────────────────────────────────────────────────────────────────────────
// EL HEADER ÚNICO DE FRANCO (27-sep-2026) — estilo E, aprobado por Fabrizio.
// Mockup: docs/wireframes/rediseno-informe/header-unico-aprobado.html. CSS: header-franco.css.
//
// Un solo componente en todas las páginas: landing, wizard, informe, dashboard, comunas, precios,
// metodología, login, admin. Reemplaza a los cinco de antes (UnifiedNav con sus cuatro variantes,
// PublicShareHeader, la cabecera del demo, la de /admin y la del hero de la entrada).
//
// La banda es el material del hero de la landing, derivado de los tokens de la tríada. El wordmark
// va invertido y fiel a la marca (FrancoLogo). El botón principal va en tinta. Sin mono.
//
// LAS SIETE DECISIONES APROBADAS:
//   1 · Los enlaces largos van al pie (AppFooter). Con sesión quedan «Mis análisis» y «Planes»,
//       solo desde 768.
//   2 · Un solo botón principal por pantalla. En el wizard el header no lleva botón: el principal
//       de la pantalla es avanzar.
//   3 · Con sesión, el tema va al menú de cuenta. Sin sesión queda como ícono (a 390, en el informe
//       compartido, no cabe y sale).
//   4 · A 390 los rótulos se acortan («Analizar»).
//   5 · Eliminar no va en el header del informe (va al pie del informe y a la fila del dashboard).
//   6 · El demo se ve como sin sesión: es un ejemplo, no algo que te mandaron.
//   7 · Sin eslogan.
// CON SESIÓN, DESDE EL 25-oct-2026 (recorrido de Fabrizio): «Mis análisis» pasa a «Dashboard» (en la barra y en el menú) y
// el logo lleva al dashboard; el botón destacado es «Explorar» (/explorar); «Nuevo análisis» queda como enlace de texto
// desde 768 y, a 390, dentro del menú del avatar (en el dashboard además va como botón en la página). Sin sesión, igual.
//
// AL BAJAR, EN EL INFORME: cuando la portada sale de la vista, el header lleva la identidad del
// análisis —la dirección, el chip de veredicto (ChipVeredicto, variante sobre fondo) y el puntaje—.
// La lee de la portada misma (`section.doc-portada`, atributos data-*): así el header no puede
// contradecir lo que la portada dice. Con un pop-up abierto, el header no cambia.
// ─────────────────────────────────────────────────────────────────────────────

import { EnlaceCarga } from "./EnlaceCarga";
import { BarraCarga } from "./BarraCarga";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { posthogCliente as posthog } from "@/lib/posthog-cliente";
import { Moon, Sun } from "lucide-react";
import FrancoLogo from "@/components/franco-logo";
import { CtaAnalizar } from "@/components/CtaAnalizar";
import { ChipVeredicto, ChipVeredictoTokens } from "@/components/analysis/shared/ChipVeredicto";
import { purgarBorradoresYPestana } from "@/lib/draft-keys";
import { currentTheme, setTheme, type Theme } from "@/lib/theme";
import { hrefEntrar } from "@/lib/entrar/entrada";
import { usePathname } from "next/navigation";
import type { Veredicto } from "@/lib/types";
import { marcarPuertaCandidata } from "@/lib/atribucion-puerta";
import { cuandoLaPaginaEsteQuieta } from "@/lib/pagina-quieta";
import { consultarMenu, entradaMenu, esEstadoMenu, guardarMenu, leerMenuGuardado, olvidarMenu, type EstadoMenu } from "@/lib/invierte-v2/menu-cliente";
import { EVENTO_MENU_PERFIL, consultarPerfilInversion, guardarPerfil, leerPerfilGuardado, olvidarPerfilInversion } from "@/lib/asesoria/menu-perfil";
import { MIS_DEPTOS_COPY, URL_MIS_DEPTOS } from "@/lib/mis-deptos/mis-deptos";
import { MI_PERFIL_COPY, URL_MI_PERFIL } from "@/lib/asesoria/mi-perfil";
import "./header-franco.css";

export type ContextoHeader = "sitio" | "wizard" | "auth";
/** propio = con sesión (dueño o invitado con cuenta) · compartido = invitado con el enlace ·
 *  anonimo = el dueño sin cuenta · ejemplo = el demo (se ve como el sitio, según la sesión) ·
 *  suyo = el dueño CON cuenta, sin sesión, en el navegador donde hizo el informe (02-oct-2026). */
export type ModoInforme = "propio" | "compartido" | "anonimo" | "ejemplo" | "suyo";
export interface SesionHeader {
  email: string;
}

export interface HeaderFrancoProps {
  contexto?: ContextoHeader;
  /** Qué enlace del header corresponde a la página (subrayado). */
  activo?: "mis" | "planes";
  /** Sobre el hero (la portada del wizard): sin banda propia, el material ya está debajo. */
  sobreMaterial?: boolean;
  /** La sesión, si la página ya la conoce en el server. `undefined` = el header la busca. */
  sesion?: SesionHeader | null;
  /** La entrada de Invierte (láminas del 19-nov-2026; texto según el estado, 20-nov-2026): la página ya sabe el estado
   *  («seguir» o «inversion») o al menos si firmó. `false` = sin entrada; `true` o `undefined` = el header lo consulta una vez por
   *  sesión del navegador (menu-cliente.ts). */
  invierte?: boolean | EstadoMenu;
  informe?: {
    modo: ModoInforme;
    /** compartido: la fecha del análisis, junto a «Compartido contigo». */
    fecha?: string;
    /** anonimo: adónde vuelve después de crear la cuenta (lo usa el banner del registro, no el header). */
    registroNext?: string;
    /** propio: el botón de compartir (ShareButton, variante banda). */
    compartir?: ReactNode;
  };
}

interface Identidad {
  direccion: string;
  veredicto: Veredicto;
  score: string;
}

const VEREDICTOS: readonly Veredicto[] = ["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"];

/** La identidad que la portada publica en sus atributos; null si no hay portada o le falta algo. */
function leerIdentidad(portada: Element): Identidad | null {
  const v = portada.getAttribute("data-verdict") as Veredicto | null;
  const direccion = portada.getAttribute("data-direccion") ?? "";
  if (!v || !VEREDICTOS.includes(v) || !direccion) return null;
  return { direccion, veredicto: v, score: portada.getAttribute("data-score") ?? "" };
}

function useSesion(inicial: SesionHeader | null | undefined): SesionHeader | null | undefined {
  const [sesion, setSesion] = useState<SesionHeader | null | undefined>(inicial);
  useEffect(() => {
    if (inicial !== undefined) return;
    let activo = true;
    let soltar: (() => void) | undefined;
    // Supabase entra por import() CUANDO LA PÁGINA ESTÁ QUIETA (19-oct-2026, LCP de la landing): el cliente pesa ~48 kB
    // gz y no hace falta para el titular. Hasta entonces el header no muestra «Entrar» ni el avatar (como antes de
    // resolver la sesión). Las páginas con sesión del servidor pasan `sesion` y no llegan acá.
    const cancelarQuieta = cuandoLaPaginaEsteQuieta(() => import("@/lib/supabase/client")
      .then(({ createClient }) => {
        if (!activo) return;
        const supabase = createClient();
        supabase.auth.getUser().then(({ data }) => {
          if (activo) setSesion(data.user ? { email: data.user.email ?? "" } : null);
        });
        const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
          if (activo) setSesion(s?.user ? { email: s.user.email ?? "" } : null);
        });
        soltar = () => sub.subscription.unsubscribe();
      })
      .catch(() => {
        // Sin configuración de Supabase (build, preview sin env): sin sesión.
        if (activo) setSesion(null);
      }));
    return () => {
      activo = false;
      cancelarQuieta();
      soltar?.();
    };
  }, [inicial]);
  return inicial !== undefined ? inicial : sesion;
}

/** ¿Qué entrada de Invierte va? (20-nov-2026, decisión de Fabrizio: «Seguir con Franco» antes de elegir, «Mi inversión» desde
 *  que elige.) Lo que diga la página; si solo sabe que firmó (o nada), lo guardado en la sesión del navegador o, la primera vez,
 *  la consulta liviana. Hasta saberlo, no va (así nadie la ve sin haber firmado, ni con el texto equivocado). */
function useEntradaInvierte(sesion: SesionHeader | null | undefined, dePagina: boolean | EstadoMenu | undefined): { texto: string; href: string } | null {
  const [estado, setEstado] = useState<EstadoMenu | null>(esEstadoMenu(dePagina) ? dePagina : null);
  const email = sesion?.email ?? null;
  useEffect(() => {
    if (!email) { setEstado(null); return; }
    if (dePagina === false) { setEstado("ninguno"); guardarMenu(email, "ninguno"); return; }
    if (esEstadoMenu(dePagina)) { setEstado(dePagina); guardarMenu(email, dePagina); return; }
    const guardado = leerMenuGuardado(email);
    if (guardado !== null) { setEstado(guardado); return; }
    let activo = true;
    void consultarMenu().then((e) => {
      if (!activo || e === null) return;
      guardarMenu(email, e);
      setEstado(e);
    });
    return () => { activo = false; };
  }, [email, dePagina]);
  return email ? entradaMenu(estado) : null;
}

/** La ruta actual para el `next` de «Entrar»: el path (también en el server) y, ya montado, su query. */
/** «MI PERFIL DE INVERSIÓN» EN EL MENÚ (asesoría e2, 30-nov-2026): con la asesoría habilitada y un perfil guardado. Una consulta por sesión
 *  del navegador y por cuenta (menu-perfil.ts). */
function usePerfilInversion(email: string | null): boolean {
  const [tiene, setTiene] = useState(false);
  // Al guardarse el perfil en esta página (la asesoría avisa con un evento), se vuelve a preguntar.
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    const f = () => setVuelta((n) => n + 1);
    window.addEventListener(EVENTO_MENU_PERFIL, f);
    return () => window.removeEventListener(EVENTO_MENU_PERFIL, f);
  }, []);
  useEffect(() => {
    if (!email) { setTiene(false); return; }
    const guardado = leerPerfilGuardado(email);
    if (guardado != null) { setTiene(guardado); return; }
    let vivo = true;
    void consultarPerfilInversion().then((t) => { if (vivo && t != null) { setTiene(t); guardarPerfil(email, t); } });
    return () => { vivo = false; };
  }, [email, vuelta]);
  return tiene;
}

/** «Mis deptos» en el menú (15-dic-2026): lo decide el servidor con la misma puerta de la página (/api/mis-deptos/menu). Una consulta
 *  por correo y por carga de página; sin respuesta, no va. */
const misDeptosVistos = new Map<string, Promise<boolean>>();
function useMisDeptos(email: string | null): boolean {
  const [ve, setVe] = useState(false);
  useEffect(() => {
    if (!email) { setVe(false); return; }
    let vivo = true;
    let p = misDeptosVistos.get(email);
    if (!p) {
      p = fetch("/api/mis-deptos/menu", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: { ve?: unknown } | null) => d?.ve === true).catch(() => false);
      misDeptosVistos.set(email, p);
    }
    void p.then((x) => { if (vivo) setVe(x); });
    return () => { vivo = false; };
  }, [email]);
  return ve;
}

function useRutaActual(): string {
  const pathname = usePathname();
  const [ruta, setRuta] = useState<string | null>(null);
  useEffect(() => {
    setRuta(window.location.pathname + window.location.search);
  }, [pathname]);
  return ruta ?? pathname ?? "/";
}

function BotonTema({ className = "" }: { className?: string }) {
  const [claro, setClaro] = useState(true);
  useEffect(() => setClaro(currentTheme() === "light"), []);
  return (
    <button
      type="button"
      className={`hf-ico ${className}`}
      onClick={() => {
        const t: Theme = claro ? "dark" : "light";
        setClaro(t === "light");
        setTheme(t);
      }}
      aria-label={claro ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
    >
      {claro ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}

function MenuCuenta({ email, entrada = null, perfil = false }: { email: string; entrada?: { texto: string; href: string } | null; perfil?: boolean }) {
  const misDeptos = useMisDeptos(email);
  const [abierto, setAbierto] = useState(false);
  const [tema, setTemaActual] = useState<Theme>("light");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setTemaActual(currentTheme()), []);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fuera); document.removeEventListener("keydown", esc); };
  }, [abierto]);
  const iniciales = email ? email.replace(/@.*/, "").slice(0, 2).toUpperCase() : "·";
  const salir = async () => {
    setAbierto(false);
    // ANTES del signOut: el borrador se purga aunque Supabase falle (logout-button.tsx).
    purgarBorradoresYPestana();
    olvidarMenu();
    olvidarPerfilInversion();
    try { const { createClient } = await import("@/lib/supabase/client"); await createClient().auth.signOut(); } catch { /* sin sesión: igual a login */ }
    try { posthog.reset(); } catch { /* PostHog sin inicializar */ }
    window.location.assign("/entrar");
  };
  const elegirTema = (t: Theme) => { setTemaActual(t); setTheme(t); };
  return (
    <div className="hf-cuenta" ref={ref}>
      <button type="button" className="hf-av" aria-label="Menú de cuenta" aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        {iniciales}
      </button>
      {abierto && (
        <div className="hf-menu" role="menu">
          <div className="hf-menu-mail">{email}</div>
          {/* En celular, la entrada de Invierte va primera en el menú (lámina menu-mi-inversion del 19-nov-2026). */}
          {entrada && <EnlaceCarga href={entrada.href} role="menuitem" onClick={() => setAbierto(false)} data-hf="mi-inversion-menu">{entrada.texto}</EnlaceCarga>}
          {misDeptos && <EnlaceCarga href={URL_MIS_DEPTOS} role="menuitem" onClick={() => setAbierto(false)} data-hf="mis-deptos">{MIS_DEPTOS_COPY.titulo}</EnlaceCarga>}
          {perfil && <EnlaceCarga href={URL_MI_PERFIL} role="menuitem" onClick={() => setAbierto(false)} data-hf="mi-perfil-inversion">{MI_PERFIL_COPY.enMenu}</EnlaceCarga>}
          <EnlaceCarga href="/dashboard" role="menuitem" onClick={() => setAbierto(false)}>Dashboard</EnlaceCarga>
          {/* A 390 «Nuevo análisis» no va en la barra: va acá. Desde 768 está en la barra como enlace. */}
          <span className="hf-solo-angosto"><CtaAnalizar origen="nav">Nuevo análisis</CtaAnalizar></span>
          <EnlaceCarga href="/pricing" role="menuitem" onClick={() => setAbierto(false)}>Planes</EnlaceCarga>
          <EnlaceCarga href="/cuenta" role="menuitem" onClick={() => setAbierto(false)}>Mi cuenta</EnlaceCarga>
          <EnlaceCarga href="/perfil" role="menuitem" onClick={() => setAbierto(false)}>Perfil</EnlaceCarga>
          <div className="hf-tema">
            <span>Tema</span>
            <span className="hf-seg" role="group" aria-label="Tema">
              <button type="button" aria-pressed={tema === "light"} onClick={() => elegirTema("light")}>Claro</button>
              <button type="button" aria-pressed={tema === "dark"} onClick={() => elegirTema("dark")}>Oscuro</button>
            </span>
          </div>
          <button type="button" className="hf-salir" role="menuitem" onClick={salir}>Cerrar sesión</button>
        </div>
      )}
    </div>
  );
}

/** El menú de la cuenta con sus entradas (Invierte y Mi perfil de inversión), para la barra del mapa en el teléfono (asesoría e2). */
export function MenuCuentaFranco({ email }: { email: string }) {
  const entrada = useEntradaInvierte({ email }, undefined);
  const perfil = usePerfilInversion(email);
  return <MenuCuenta email={email} entrada={entrada} perfil={perfil} />;
}

export function HeaderFranco({ contexto = "sitio", activo, sobreMaterial = false, sesion: sesionServer, informe, invierte }: HeaderFrancoProps) {
  const sesion = useSesion(sesionServer);
  const entradaInvierte = useEntradaInvierte(sesion, invierte);
  const perfilInversion = usePerfilInversion(sesion?.email ?? null);
  const resuelta = sesion !== undefined;
  const logueado = !!sesion;
  const modo = informe?.modo;
  const hayInforme = !!informe;
  // El grano de la banda, con la página quieta (20-oct-2026, header-franco.css): fuera de lo que baja antes del primer
  // pintado. Queda marcado en <html> y en la navegación siguiente ya está.
  useEffect(() => cuandoLaPaginaEsteQuieta(() => document.documentElement.setAttribute("data-grano", "")), []);
  // La puerta C (15-oct-2026): quien abre un informe que le compartieron llegó por un referido (atribucion-puerta.ts).
  useEffect(() => {
    if (modo === "compartido") marcarPuertaCandidata("C", "informe_compartido");
  }, [modo]);

  // Al bajar en el informe: la identidad aparece cuando la portada sale de la vista.
  const [identidad, setIdentidad] = useState<Identidad | null>(null);
  const [fijo, setFijo] = useState(false);
  useEffect(() => {
    if (!hayInforme) return;
    const portada = document.querySelector("section.doc-portada");
    if (!portada) return;
    setIdentidad(leerIdentidad(portada));
    const obs = new IntersectionObserver(([e]) => {
      setIdentidad(leerIdentidad(portada));
      setFijo(!e.isIntersecting && e.boundingClientRect.top < 0);
    }, { threshold: 0, rootMargin: "-64px 0px 0px 0px" }); // pasa BAJO el header, no bajo el borde
    obs.observe(portada);
    return () => obs.disconnect();
  }, [hayInforme]);
  const conIdentidad = fijo && !!identidad;

  const wordmark = <FrancoLogo size="banda" href={logueado ? "/dashboard" : "/"} className="hf-wm" />;
  // UNA SOLA ENTRADA (01-oct-2026): «Entrar» lleva a la entrada por código con la ruta actual como
  // `next`, en todos los estados del header. Desde el informe anónimo, con el copy del informe.
  const rutaActual = useRutaActual();
  const hrefEntrada = hrefEntrar(rutaActual, modo === "anonimo" ? "informe" : "generico");
  const entrar = <EnlaceCarga href={hrefEntrada} className="hf-txt hf-oculta-fija">Entrar</EnlaceCarga>;

  let contextoInforme: ReactNode = null;
  if (modo === "compartido") contextoInforme = <span className="hf-ctx hf-solo-ancho"><b>Compartido contigo</b>{informe?.fecha}</span>;
  if (modo === "anonimo") contextoInforme = <span className="hf-ctx hf-solo-ancho"><b>Tu análisis, sin guardar</b>Crea una cuenta para no perderlo</span>;
  if (modo === "suyo") contextoInforme = <span className="hf-ctx hf-solo-ancho"><b>Tu análisis</b>Entra para verlo en tu cuenta</span>;

  let derecha: ReactNode = null;
  if (contexto === "auth") {
    derecha = null;
  } else if (contexto === "wizard") {
    // El wizard no lleva botón principal: el principal de la pantalla es avanzar. «Entrar» va como
    // píldora con contorno en papel (QA 28-sep-2026): visible sobre el material, sin competir con
    // el campo. Con sesión (01-oct-2026), el avatar con su menú, como en el resto del sitio: Mis
    // análisis, Planes, Mi cuenta, Perfil, tema y Cerrar sesión (el tema va al menú, no a la barra).
    derecha = !resuelta ? null : logueado ? (
      <MenuCuenta email={sesion?.email ?? ""} entrada={entradaInvierte} perfil={perfilInversion} />
    ) : (
      <>
        <BotonTema />
        <EnlaceCarga href={hrefEntrada} className="hf-txt hf-pild">Entrar</EnlaceCarga>
      </>
    );
  } else if (modo === "compartido") {
    derecha = (
      <>
        <BotonTema className="hf-solo-ancho" />
        {entrar}
        <CtaAnalizar origen="resultado_hook" className="hf-btn">Analizar el mío</CtaAnalizar>
      </>
    );
  } else if (modo === "suyo") {
    // Su informe, sin sesión, en el navegador donde lo hizo (02-oct-2026): «Entrar» para ver su cuenta.
    derecha = <>{entrar}</>;
  } else if (modo === "anonimo") {
    // «Lo que sigue» (28-sep-2026): el registro del primer informe anónimo vive en el banner después
    // de la card y en su barra fija, no acá. El header queda con «Entrar».
    derecha = <>{entrar}</>;
  } else if (!resuelta) {
    derecha = null;
  } else if (!logueado) {
    derecha = (
      <>
        <BotonTema className="hf-oculta-fija" />
        {entrar}
        <CtaAnalizar origen="nav" className="hf-btn">
          <span className="hf-largo">Analizar departamento</span>
          <span className="hf-corto">Analizar</span>
        </CtaAnalizar>
      </>
    );
  } else {
    derecha = (
      <>
        {/* Desde que firma la orden, la entrada de Invierte es la primera (lámina menu-mi-inversion del 19-nov-2026). */}
        {entradaInvierte && <EnlaceCarga href={entradaInvierte.href} className="hf-lnk hf-solo-ancho" data-hf="mi-inversion">{entradaInvierte.texto}</EnlaceCarga>}
        <EnlaceCarga href="/dashboard" className={`hf-lnk hf-solo-ancho${activo === "mis" ? " on" : ""}`}>Dashboard</EnlaceCarga>
        <EnlaceCarga href="/pricing" className={`hf-lnk hf-solo-ancho${activo === "planes" ? " on" : ""}`}>Planes</EnlaceCarga>
        <CtaAnalizar origen="nav" className="hf-lnk hf-solo-ancho">Nuevo análisis</CtaAnalizar>
        {modo === "propio" && informe?.compartir ? <span className="hf-oculta-fija" style={{ display: "contents" }}>{informe.compartir}</span> : null}
        <EnlaceCarga href="/explorar" className="hf-btn hf-oculta-fija" data-hf="explorar">Mapa</EnlaceCarga>
        <MenuCuenta email={sesion?.email ?? ""} entrada={entradaInvierte} perfil={perfilInversion} />
      </>
    );
  }

  const clase = `hf${sobreMaterial ? " hf--material" : ""}${conIdentidad ? " hf--fijo" : ""}`;
  return (
    <header className={clase}>
      {/* El CSS del chip, por si la página no lo montó (DocTokens lo trae en el informe). */}
      {conIdentidad && <ChipVeredictoTokens />}
      <div className="hf-col">
        <div className="hf-izq">
          {wordmark}
          {conIdentidad && identidad ? (
            <div className="hf-id">
              <ChipVeredicto v={identidad.veredicto} variante="sobre-fondo" />
              <span className="hf-pts">{identidad.score || "—"}<span className="hf-solo-ancho"> de 100</span></span>
              <span className="hf-dir">{identidad.direccion}</span>
            </div>
          ) : (
            contextoInforme
          )}
        </div>
        {derecha && <div className="hf-der">{derecha}</div>}
      </div>
      <Suspense fallback={null}>
        <BarraCarga />
      </Suspense>
    </header>
  );
}
