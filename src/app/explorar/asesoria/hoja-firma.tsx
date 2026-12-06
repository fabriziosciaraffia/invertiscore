"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA HOJA DE «INVERTIR CON FRANCO» (las dos puertas de un depto, 04-dic-2026; lámina B-invertir-con-franco). Sobre el mapa, una hoja:
// la línea de Franco, «Qué firmas» con «Leer la orden completa», nombres, apellidos, RUT y WhatsApp (los cuatro obligatorios), «Firmar y
// seguir» y «Ahora no». La orden es la vigente, sin cambios, y la regla de la base se respeta: se firma habiéndola leído hasta el final.
// Quien toca «Firmar y seguir» sin haberla abierto la ve en la misma hoja (con scroll adentro, el botón siempre a la vista) y firma al
// llegar al final. Antes de dibujarse pregunta el estado (firmar-depto GET): ya firmó → suma el depto sin hoja; sin el perfil de la
// asesoría → el flujo de dos pasos de siempre. En el teléfono es una hoja abajo; en el computador, una ventana centrada. Lo fija el tier
// FRANCO-BASE §10.
// ─────────────────────────────────────────────────────────────────────────────
import "./asesoria.css";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { botonOcupado } from "@/lib/carga-global";
import { MarcaF } from "@/components/chrome/MarcaF";
import { ordenVigente, VERSION_ORDEN } from "@/lib/invierte-v2/orden";
import { formatearRut, normalizarRut } from "@/lib/invierte-v2/rut";
import { normalizarWhatsapp } from "@/lib/invierte/invierte";
import { textoErrorFirma } from "@/lib/invierte-v2/flujo";
import { olvidarMenu } from "@/lib/invierte-v2/menu-cliente";
import { HOJA_FIRMA_COPY as H, URL_FIRMAR_DEPTO, validarFirmaChat, type EstadoFirmaChat, type SumadoChat } from "@/lib/invierte-v2/firma-chat";
import { perfilDeConversacion, type PerfilConversacion } from "@/lib/franco-conversa/base/perfil-guardado";
import type { EstadoConversacion } from "@/lib/franco-conversa/base/estado";
import { CLAVE_CONVERSACION } from "./abrio";

/** LO QUE LA CONVERSACIÓN SABE (06-dic-2026): si el perfil todavía no está guardado, la firma lo guarda con esto en vez de mandar al
 *  perfil de dos pasos. Vive en la pestaña (sessionStorage), como la conversación. */
export function perfilDeLaPestana(): PerfilConversacion | null {
  try {
    const g = JSON.parse(window.sessionStorage.getItem(CLAVE_CONVERSACION) ?? "null") as { estado?: EstadoConversacion | null } | null;
    return g?.estado ? perfilDeConversacion(g.estado) : null;
  } catch { return null; }
}

export function HojaFirma(p: {
  avisoId: string;
  /** Firmó (o ya había firmado): el depto quedó en Mis deptos o no, y por qué. La pantalla abre sus detalles sin costo. */
  alListo: (sumado: SumadoChat) => void;
  /** Sin el perfil de la asesoría o sin acceso: la pantalla sigue el camino de siempre. */
  alOtroCamino: () => void;
  alCerrar: () => void;
}) {
  const [estado, setEstado] = useState<EstadoFirmaChat | null>(null);
  const [nombres, setNombres] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [rut, setRut] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [verOrden, setVerOrden] = useState(false);
  const [leyo, setLeyo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const listoRef = useRef(p.alListo);
  listoRef.current = p.alListo;
  const otroRef = useRef(p.alOtroCamino);
  otroRef.current = p.alOtroCamino;

  // El estado antes de dibujar: ya firmó → se suma y listo; sin perfil de la asesoría (o sin acceso) → el otro camino.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const r = await fetch(`${URL_FIRMAR_DEPTO}?avisoId=${encodeURIComponent(p.avisoId)}`, { cache: "no-store" });
        if (!r.ok) { if (vivo) otroRef.current(); return; }
        const d = (await r.json()) as EstadoFirmaChat;
        if (!vivo) return;
        if (d.firmo) {
          if (d.enMisDeptos) { listoRef.current("ya"); return; }
          const s = await fetch(URL_FIRMAR_DEPTO, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ avisoId: p.avisoId, soloSumar: true }) });
          const j = (await s.json().catch(() => ({}))) as { sumado?: SumadoChat };
          if (vivo) listoRef.current(j.sumado ?? "otro");
          return;
        }
        // Sin perfil guardado: con lo que sabe la conversación, la hoja igual (la firma lo guarda); sin nada, el camino de siempre.
        if (!d.conPerfil && !perfilDeLaPestana()) { otroRef.current(); return; }
        setWhatsapp(d.whatsapp ?? "");
        setEstado(d);
      } catch {
        if (vivo) otroRef.current();
      }
    })();
    return () => { vivo = false; };
  }, [p.avisoId]);

  // Escape cierra la hoja, y solo la hoja (en captura, una vez: como la hoja de la cuenta).
  const cerrarRef = useRef(p.alCerrar);
  cerrarRef.current = p.alCerrar;
  const enviandoRef = useRef(false);
  enviandoRef.current = enviando;
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.stopImmediatePropagation();
      if (!enviandoRef.current) cerrarRef.current();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);

  const revisarFinal = useCallback(() => {
    const el = caja.current;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 4) setLeyo(true);
  }, []);
  useEffect(() => { if (verOrden) revisarFinal(); }, [verOrden, revisarFinal]);

  const rutValido = normalizarRut(rut);
  const nombre = [nombres, apellidos].map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean).join(" ");
  const orden = ordenVigente({ nombre, rut: rutValido ? formatearRut(rutValido) : rut, depto: estado?.deptoCorto ?? "" });

  async function firmar(ev: FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    // Los cuatro campos primero; la orden después: quien no la leyó la lee aquí mismo antes de firmar.
    const pedido = { avisoId: p.avisoId, nombres, apellidos, rut, whatsapp, acepto: true, leyoHastaElFinal: true, version: VERSION_ORDEN, conversacion: perfilDeLaPestana() };
    const v = validarFirmaChat(pedido);
    if (!v.ok) { setError(v.error === "whatsapp" ? H.faltaWhatsapp : textoErrorFirma(v.error)); return; }
    if (!leyo) {
      setVerOrden(true);
      setError(H.leeHastaElFinal);
      window.setTimeout(() => caja.current?.focus({ preventScroll: true }), 50);
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch(URL_FIRMAR_DEPTO, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pedido) });
      const d = (await res.json().catch(() => ({}))) as { sumado?: SumadoChat; error?: string };
      if (res.status === 409 && d.error === "sin-perfil") { otroRef.current(); return; }
      if (!res.ok) {
        setError(d.error === "whatsapp" ? H.faltaWhatsapp : d.error === "rut" || d.error === "nombres" || d.error === "apellidos" ? textoErrorFirma(d.error) : H.error);
        setEnviando(false);
        return;
      }
      olvidarMenu(); // desde ahora el menú lleva «Mi inversión»
      listoRef.current(d.sumado ?? "otro");
    } catch {
      setError(H.error);
      setEnviando(false);
    }
  }

  const cargando = estado == null;
  return (
    <div className="as-raiz as-cuenta-velo ph-no-capture" data-asesoria="firma-hoja" onClick={(ev) => { if (ev.target === ev.currentTarget && !enviando) p.alCerrar(); }}>
      <section className="as-firma-hoja" role="dialog" aria-modal="true" aria-labelledby="as-firma-t" aria-busy={cargando || undefined}>
        <h2 id="as-firma-t" className="as-solo-lector">{H.titulo}</h2>
        {cargando ? (
          <p className="as-firma-cargando" data-asesoria="firma-cargando">{H.cargando}</p>
        ) : (
          <form className="as-firma-form" onSubmit={(ev) => void firmar(ev)} noValidate>
            <div className="as-firma-scroll">
              <div className="as-firma-franco">
                <span className="as-f" aria-hidden="true"><MarcaF tamano={22} color="currentColor" /></span>
                <p>{H.franco}</p>
              </div>
              <div className="as-firma-que">
                <span className="as-firma-que-k">{H.queFirmas}</span>
                <p>{H.queFirmasTexto}</p>
                {!verOrden && <button type="button" className="as-firma-leer" onClick={() => setVerOrden(true)} data-asesoria="firma-leer">{H.leerOrden}</button>}
                {verOrden && (
                  <div ref={caja} className="as-firma-orden" tabIndex={0} role="document" aria-label={orden.titulo} onScroll={revisarFinal} data-asesoria="firma-orden">
                    <p className="as-firma-orden-t">{orden.titulo}</p>
                    <p>{orden.encabezado}</p>
                    {orden.clausulas.map((c) => <p key={c.n}><b>{c.n}. {c.titulo}.</b> {c.texto}</p>)}
                    <p>{orden.pie}</p>
                  </div>
                )}
              </div>
              <div className="as-firma-campos">
                <div className="as-firma-fila">
                  <label className="as-firma-campo"><span>{H.nombres}</span><input type="text" autoComplete="given-name" value={nombres} onChange={(e) => { setNombres(e.target.value); setError(null); }} data-asesoria="firma-nombres" /></label>
                  <label className="as-firma-campo"><span>{H.apellidos}</span><input type="text" autoComplete="family-name" value={apellidos} onChange={(e) => { setApellidos(e.target.value); setError(null); }} data-asesoria="firma-apellidos" /></label>
                </div>
                <label className="as-firma-campo"><span>{H.rut}</span><input type="text" autoComplete="off" placeholder={H.rutPlaceholder} value={rut}
                  onChange={(e) => { setRut(e.target.value); setError(null); }} onBlur={() => { const n = normalizarRut(rut); if (n) setRut(formatearRut(n)); }}
                  aria-invalid={rut.trim() !== "" && !rutValido ? true : undefined} data-asesoria="firma-rut" /></label>
                <label className="as-firma-campo"><span>{H.whatsapp}</span><input type="tel" inputMode="tel" autoComplete="tel" placeholder={H.whatsappPlaceholder} value={whatsapp}
                  onChange={(e) => { setWhatsapp(e.target.value); setError(null); }}
                  aria-invalid={whatsapp.trim() !== "" && !normalizarWhatsapp(whatsapp) ? true : undefined} data-asesoria="firma-whatsapp" /></label>
              </div>
            </div>
            <div className="as-firma-pie">
              {error && <p className="as-firma-error" role="alert" data-asesoria="firma-error">{error}</p>}
              <button type="submit" className="as-principal as-alto52" disabled={enviando} {...botonOcupado(enviando)} data-asesoria="firma-firmar">{enviando ? H.firmando : H.firmar}</button>
              <button type="button" className="as-firma-no" onClick={p.alCerrar} disabled={enviando} data-asesoria="firma-ahora-no">{H.ahoraNo}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
