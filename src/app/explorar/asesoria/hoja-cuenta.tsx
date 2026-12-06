"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA HOJA DE LA CUENTA (v2, 02-dic-2026, lámina 08): «Ver este depto» sin cuenta. Google, o el correo con un CÓDIGO escrito en la misma
// hoja (sin enlace por correo). Lo pendiente lleva las respuestas del chat (`asesoria`) y la búsqueda del chat (sus comunas y su tope,
// nunca los filtros del mapa): el alta guarda el perfil del chat en el mismo pedido (alta-orden.ts › guardarAsesoria). Al volver, la
// vuelta «ver» abre el depto tocado, con el regalo de siempre (asegurarRegaloDeAlta). En el teléfono es una hoja abajo; en el computador,
// una ventana centrada. Lo fija el tier FRANCO-CELULAR §9.
// ─────────────────────────────────────────────────────────────────────────────
import "./asesoria.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePostHog } from "@/lib/posthog-react";
import { emitirAuthCompletada, marcarOAuthPendiente } from "@/lib/auth-analytics";
import { REGISTRO_UN_PASO } from "@/lib/lo-que-sigue/copy";
import { CODIGO_MAX, codigoValido, limpiarCodigo } from "@/lib/lo-que-sigue/codigo";
import { conTopeYReintento, ENTRAR_COPY } from "@/lib/deptos/entrada";
import { PASO_REGALO_MS, TOPE_ESPERA_REGALO_MS } from "@/lib/deptos/alta-orden";
import { CORREO_OK } from "@/lib/deptos/respuesta";
import { botonOcupado, claveActual, iniciarCarga } from "@/lib/carga-global";
import { marcarPuertaCandidata } from "@/lib/atribucion-puerta";
import { avisarLead } from "@/lib/meta/lead-cliente";
import { destinoDeVuelta, destinoGoogleExplorar, detalleDeOrigen, errorDeRegistro, pendienteDeHoja, REGISTRO_COPY, type OrigenExplorar } from "@/lib/explorar/abierto";
import type { FiltrosPortal, OrdenPortal, PinMapa } from "@/lib/explorar/portal";
import { CHAT_COPY } from "@/lib/asesoria/recorrido";

const K = CHAT_COPY.cuenta;
type RespuestaAlta = { estado?: string; regalo?: string; regaloVence?: string | null; error?: string };

async function esperarRegalo(): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < TOPE_ESPERA_REGALO_MS) {
    try {
      const r = await fetch("/api/deptos/regalo", { cache: "no-store" });
      const d = (await r.json().catch(() => ({}))) as { vence?: string | null; decidido?: boolean };
      if (d.vence || d.decidido) return;
    } catch { /* se vuelve a preguntar */ }
    await new Promise((ok) => setTimeout(ok, PASO_REGALO_MS));
  }
}

export function HojaCuenta(p: {
  pin: PinMapa;
  /** Las respuestas del chat (se guardan en el alta). */
  asesoria: Record<string, unknown>;
  /** La búsqueda del chat para perfil_busqueda (vista-perfil.ts › filtrosPerfilDelChat). */
  busqueda: FiltrosPortal;
  /** «Hasta UF 3.550 · Ñuñoa · Primera inversión». Vacío: la hoja no dibuja el bloque del perfil. */
  resumen: string;
  /** «aviso»: la abre el «Sí, avísame» de la conversación; el título dice que avisa, no que abre un depto. «invertir»: la abre
   *  «Invertir con Franco» (las dos puertas); al volver se abre la hoja de la firma de ese depto, sin perderlo. */
  motivo?: "aviso" | "invertir";
  /** Los filtros del mapa y el orden solo arman la dirección de vuelta (el mismo mapa); no viajan al perfil. */
  vueltaCon: { mapa: FiltrosPortal; orden: OrdenPortal };
  origen: OrigenExplorar;
  alCerrar: () => void;
}) {
  const posthog = usePostHog();
  const [paso, setPaso] = useState<"inicio" | "correo" | "codigo">("inicio");
  const [correo, setCorreo] = useState("");
  const [enviado, setEnviado] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [ocupado, setOcupado] = useState<false | "google" | "correo" | "entrar">(false);
  const [error, setError] = useState<string | null>(null);
  const [falloEntrar, setFalloEntrar] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  const campoCodigo = useRef<HTMLInputElement>(null);
  const vuelta = destinoDeVuelta({ filtros: p.vueltaCon.mapa, orden: p.vueltaCon.orden, pedido: { motivo: p.motivo === "invertir" ? "invertir" : "ver", pin: p.pin } });
  const detalle = detalleDeOrigen(p.origen);
  const pendiente = pendienteDeHoja({ busqueda: p.busqueda, pin: p.pin, asesoria: p.asesoria, detalle });

  useEffect(() => { marcarPuertaCandidata("E", detalle); }, [detalle]);
  // Escape cierra la hoja, y solo la hoja (en captura, una vez: como la hoja de registro).
  const cerrarRef = useRef(p.alCerrar);
  cerrarRef.current = p.alCerrar;
  const ocupadoRef = useRef<typeof ocupado>(false);
  ocupadoRef.current = ocupado;
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.stopImmediatePropagation();
      if (!ocupadoRef.current) cerrarRef.current();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);

  async function conGoogle() {
    setError(null);
    setOcupado("google");
    try {
      const res = await fetch("/api/deptos/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pendiente) }).catch(() => null);
      if (!res) { setError(errorDeRegistro({ red: true })); return; }
      const d = (await res.json().catch(() => ({}))) as { p?: string; error?: string };
      if (!res.ok || !d.p) { setError(errorDeRegistro({ status: res.status, error: d.error })); return; }
      marcarOAuthPendiente("signup");
      const { createClient } = await import("@/lib/supabase/client");
      await createClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destinoGoogleExplorar(vuelta, d.p))}` },
      });
    } finally {
      setOcupado(false);
    }
  }

  async function pedirCodigo(ev: FormEvent) {
    ev.preventDefault();
    const c = correo.trim().toLowerCase();
    if (!CORREO_OK.test(c)) { setError(REGISTRO_UN_PASO.errorCorreo); return; }
    setError(null);
    setOcupado("correo");
    try {
      const res = await fetch("/api/deptos/correo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ correo: c, ...pendiente }) }).catch(() => null);
      if (!res) { setError(errorDeRegistro({ red: true })); return; }
      if (!res.ok) { const d = (await res.json().catch(() => ({}))) as { error?: string }; setError(errorDeRegistro({ status: res.status, error: d.error })); return; }
      void avisarLead(c, "explorar", "E");
      const { createClient } = await import("@/lib/supabase/client");
      // SOLO EL CÓDIGO (decisión de Fabrizio, 02-dic-2026): sin enlace de vuelta en el correo; el código se escribe en esta hoja.
      const { error: err } = await createClient().auth.signInWithOtp({ email: c, options: { shouldCreateUser: true } }).catch((x: unknown) => ({ error: { message: String(x), status: 0 } }));
      if (err) { setError(errorDeRegistro({ envio: { status: (err as { status?: number }).status, message: err.message } })); return; }
      setEnviado(c);
      setPaso("codigo");
      window.setTimeout(() => campoCodigo.current?.focus({ preventScroll: true }), 50);
    } finally {
      setOcupado(false);
    }
  }

  async function entrar(ev: FormEvent) {
    ev.preventDefault();
    const k = limpiarCodigo(codigo);
    if (!codigoValido(k) || !enviado) { setError(REGISTRO_UN_PASO.errorCodigo); return; }
    setError(null);
    setFalloEntrar(false);
    setOcupado("entrar");
    const soltar = iniciarCarga(claveActual());
    try {
      const r = await conTopeYReintento(async (senal) => {
        const res = await fetch("/api/deptos/entrar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ correo: enviado, codigo: k }), signal: senal });
        return { status: res.status, d: (await res.json().catch(() => ({}))) as RespuestaAlta };
      });
      if (!r.ok || r.valor.status >= 500 || r.valor.status === 401) { setFalloEntrar(true); soltar(); return; }
      if (r.valor.d.error === "codigo") { setError(REGISTRO_UN_PASO.errorCodigoMal); soltar(); return; }
      emitirAuthCompletada(posthog, r.valor.d.estado === "nueva" ? "signup" : "login", "email");
      if (r.valor.d.estado === "nueva" && !r.valor.d.regaloVence && r.valor.d.regalo === "pendiente") await esperarRegalo();
      window.location.assign(vuelta);
    } catch {
      setFalloEntrar(true);
      soltar();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="as-raiz as-cuenta-velo ph-no-capture" data-asesoria="cuenta-hoja" onClick={(ev) => { if (ev.target === ev.currentTarget && !ocupado) p.alCerrar(); }}>
      <section className="as-cuenta-hoja" role="dialog" aria-modal="true" aria-labelledby="as-cuenta-t">
        <div className="as-cuenta-banda">
          <h2 id="as-cuenta-t" className="as-cuenta-t">{p.motivo === "aviso" ? K.tituloAviso : p.motivo === "invertir" ? K.tituloInvertir : K.titulo}</h2>
          <p className="as-cuenta-c">{p.motivo === "invertir" ? K.cuerpoInvertir : K.cuerpo}</p>
        </div>
        <div className="as-cuenta-cuerpo">
          {p.resumen.trim() && (
            <div className="as-cuenta-perfil">
              <span className="as-cuenta-perfil-k">{K.perfil}</span>
              <span className="as-cuenta-perfil-v" data-asesoria="cuenta-resumen">{p.resumen}</span>
            </div>
          )}
          {paso === "inicio" && (
            <>
              <button type="button" className="as-principal as-alto52" onClick={() => void conGoogle()} disabled={!!ocupado} {...botonOcupado(ocupado === "google")} data-asesoria="cuenta-google">{K.google}</button>
              <button type="button" className="as-contorno as-alto52" onClick={() => { setPaso("correo"); window.setTimeout(() => campo.current?.focus({ preventScroll: true }), 50); }} disabled={!!ocupado} data-asesoria="cuenta-correo">{K.correo}</button>
            </>
          )}
          {paso === "correo" && (
            <form className="as-cuenta-form" onSubmit={(ev) => void pedirCodigo(ev)} noValidate>
              <input ref={campo} type="email" inputMode="email" autoComplete="email" className="as-cuenta-campo" placeholder={K.placeholder}
                aria-label={K.campoCorreo} value={correo} onChange={(ev) => setCorreo(ev.target.value)} data-asesoria="cuenta-campo-correo" />
              <button type="submit" className="as-principal as-alto52" disabled={!!ocupado} {...botonOcupado(ocupado === "correo")} data-asesoria="cuenta-mandar">{K.mandarCodigo}</button>
            </form>
          )}
          {paso === "codigo" && (
            <form className="as-cuenta-form" onSubmit={(ev) => void entrar(ev)} noValidate>
              <p className="as-cuenta-bajada">{K.codigoBajada(enviado ?? "")}</p>
              <input ref={campoCodigo} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={CODIGO_MAX} className="as-cuenta-campo as-cuenta-codigo"
                aria-label={K.codigo} value={codigo} onChange={(ev) => setCodigo(limpiarCodigo(ev.target.value))} data-asesoria="cuenta-codigo" />
              <button type="submit" className="as-principal as-alto52" disabled={!!ocupado} {...botonOcupado(ocupado === "entrar")} data-asesoria="cuenta-entrar">
                {falloEntrar ? ENTRAR_COPY.noPudimos : ocupado === "entrar" ? REGISTRO_COPY.entrando : K.entrar}
              </button>
              <button type="button" className="as-texto-azul" onClick={() => { setPaso("correo"); setCodigo(""); setError(null); setFalloEntrar(false); }} disabled={!!ocupado}>{K.otroCorreo}</button>
            </form>
          )}
          {error && <p className="as-cuenta-error" role="alert">{error}</p>}
          <button type="button" className="as-texto-azul" onClick={p.alCerrar} disabled={!!ocupado} data-asesoria="cuenta-ahora-no">{K.ahoraNo}</button>
        </div>
      </section>
    </div>
  );
}
