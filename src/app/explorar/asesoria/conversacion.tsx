"use client";
// ─────────────────────────────────────────────────────────────────────────────
// LA CONVERSACIÓN SOBRE LA DECISIÓN DEL CÓDIGO (base de la conversación, parte 2, 03-dic-2026; FASE 0 §2b y dudas 8 y 11). Solo en los
// dispositivos habilitados en /admin/asesoria (la ruta responde 404 a los demás y la asesoría no la monta). La pantalla no decide nada:
// manda cada evento con el estado a /api/asesoria/conversar y dibuja lo que vuelve (los mensajes, la tarjeta destacada del tope, las
// opciones, el campo) y aplica las acciones del mapa. El estado vive en el servidor y tiene copia en sessionStorage para recargar. Si el
// servidor no responde, queda la última decisión en pantalla y un aviso: nunca un paso inventado.
// EL PUNTO MUERTO (duda 8): los segundos de config (`puntoMuertoS`, 40 por defecto) se cuentan desde la última respuesta de Franco; se
// reinician con cualquier toque, tecla, rueda o arrastre, y se pausan con la pestaña oculta. Una vez disparado, no vuelve a contar hasta
// la próxima respuesta de Franco. Lo fija el tier FRANCO-BASE §8.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useRef, useState } from "react";
import type { Comando } from "@/lib/franco-conversa/base/comandos";
import type { MensajeFranco, RespuestaConversar } from "@/lib/franco-conversa/base/conversar";
import type { ClaveDato, EstadoConversacion, Evento, Opcion } from "@/lib/franco-conversa/base/estado";
import { PUNTO_MUERTO_S_POR_DEFECTO } from "@/lib/franco-conversa/base/supuestos";
import { miles } from "@/lib/franco-conversa/base/plantillas";

export const CLAVE_CONVERSACION = "franco_conversacion";
export const RUTA_CONVERSAR = "/api/asesoria/conversar";

export const CONVERSA_COPY = {
  inicio: "Te ayudo a encontrar un depto usado que convenga como inversión. Dime dónde quieres buscar, o toca Empezar y te hago unas preguntas.",
  empezar: "Empezar",
  escribiendo: "Franco está escribiendo…",
  error: "No pude responder recién. Intenta de nuevo.",
  campo: "Escríbele a Franco",
  campoMonto: { renta: "Tu renta líquida, ej.: 1.500.000", renta2: "La renta de quien complementa, ej.: 1.200.000", pie: "Tu pie, ej.: 30 millones o UF 700", edad: "Tu edad", deudas: "Lo que pagas al mes en deudas" } as Partial<Record<ClaveDato, string>>,
  enviar: "Enviar",
  tuMensaje: "Tu mensaje",
} as const;

/** Un mensaje del hilo: lo que dijo la persona, lo que dijo Franco (texto o tarjeta) o el aviso de que no respondió. */
export type MensajeHilo = { id: number; quien: "yo"; texto: string } | { id: number; quien: "franco"; m: MensajeFranco; conTres?: boolean } | { id: number; quien: "error"; texto: string };

interface Guardado { estado: EstadoConversacion | null; hilo: MensajeHilo[]; opciones: Opcion[]; campo: ClaveDato | null; esperaMapa: boolean; puntoMuertoS: number; contacto: boolean }
const VACIO: Guardado = { estado: null, hilo: [], opciones: [{ id: "empezar", texto: CONVERSA_COPY.empezar }], campo: null, esperaMapa: false, puntoMuertoS: PUNTO_MUERTO_S_POR_DEFECTO, contacto: false };

function leer(): Guardado {
  try {
    const x = JSON.parse(window.sessionStorage.getItem(CLAVE_CONVERSACION) ?? "null") as Guardado | null;
    return x && Array.isArray(x.hilo) ? { ...VACIO, ...x } : VACIO;
  } catch { return VACIO; }
}

/** El texto con que el evento aparece como burbuja de la persona (los toques, con el texto de la opción). */
const textoDelEvento = (ev: Evento, opciones: readonly Opcion[]): string | null =>
  ev.tipo === "dice" ? ev.texto : ev.tipo === "toca" ? opciones.find((o) => o.id === ev.id)?.texto ?? null : ev.tipo === "empezar" ? CONVERSA_COPY.empezar : null;

export function useConversacion(p: { activa: boolean; alAcciones: (a: Comando[], estado: EstadoConversacion) => void; escribiendo: () => boolean }) {
  const [g, setG] = useState<Guardado>(VACIO);
  const [enviando, setEnviando] = useState(false);
  const [armado, setArmado] = useState(false);
  const gRef = useRef(g);
  gRef.current = g;
  const idRef = useRef(1);
  const cbRef = useRef(p);
  cbRef.current = p;

  useEffect(() => { if (p.activa) { const x = leer(); setG(x); idRef.current = x.hilo.reduce((n, m) => Math.max(n, m.id + 1), 1); } }, [p.activa]);
  const guardar = useCallback((x: Guardado) => { setG(x); try { window.sessionStorage.setItem(CLAVE_CONVERSACION, JSON.stringify(x)); } catch { /* sin almacenamiento: sigue en memoria */ } }, []);

  const enviar = useCallback(async (ev: Evento) => {
    const antes = gRef.current;
    const mio = textoDelEvento(ev, antes.opciones);
    const conMio: Guardado = mio ? { ...antes, hilo: [...antes.hilo, { id: idRef.current++, quien: "yo", texto: mio }], opciones: [], campo: null } : antes;
    if (mio) guardar(conMio);
    setEnviando(true);
    try {
      const r = await fetch(RUTA_CONVERSAR, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ estado: antes.estado, evento: ev }) });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as RespuestaConversar;
      // El último mensaje de una respuesta que mostró los 3 los lleva debajo (en el computador, dentro del panel).
      const conTres = d.acciones.some((a) => a.tipo === "tres");
      const nuevos: MensajeHilo[] = d.mensajes.map((m, i) => ({ id: idRef.current++, quien: "franco", m, ...(conTres && i === d.mensajes.length - 1 ? { conTres: true } : {}) }));
      // «Nada» (movió el mapa, abrió una tarjeta, un punto muerto sin propuesta): quedan en pantalla las opciones y el campo de antes.
      const sigue = d.nada ? { opciones: antes.opciones, campo: antes.campo } : { opciones: d.opciones, campo: d.campo };
      guardar({ estado: d.estado, hilo: [...conMio.hilo, ...nuevos], ...sigue, esperaMapa: !!d.esperaMapa, puntoMuertoS: d.puntoMuertoS, contacto: !!d.contacto });
      if (nuevos.length) setArmado(true);
      cbRef.current.alAcciones(d.acciones, d.estado);
    } catch {
      // Sin respuesta: la última decisión sigue en pantalla (sus opciones y su campo), con el aviso. Nunca un paso inventado.
      guardar({ ...conMio, opciones: antes.opciones, campo: antes.campo, hilo: [...conMio.hilo, { id: idRef.current++, quien: "error", texto: CONVERSA_COPY.error }] });
    } finally {
      setEnviando(false);
    }
  }, [guardar]);

  // EL PUNTO MUERTO: se cuenta desde la última respuesta; cualquier actividad lo reinicia; la pestaña oculta lo pausa.
  const s = g.puntoMuertoS;
  useEffect(() => {
    if (!p.activa || !armado || enviando || !gRef.current.estado) return;
    let restante = s * 1000, inicio = 0, t: number | undefined;
    const correr = () => { if (t != null || document.hidden) return; inicio = Date.now(); t = window.setTimeout(() => { t = undefined; setArmado(false); void enviar({ tipo: "quieto", s, escribiendo: cbRef.current.escribiendo() }); }, restante); };
    const pausar = () => { if (t == null) return; window.clearTimeout(t); t = undefined; restante = Math.max(0, restante - (Date.now() - inicio)); };
    const reiniciar = () => { pausar(); restante = s * 1000; correr(); };
    const vis = () => (document.hidden ? pausar() : correr());
    const tipos = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const x of tipos) window.addEventListener(x, reiniciar, { passive: true });
    document.addEventListener("visibilitychange", vis);
    correr();
    return () => { pausar(); for (const x of tipos) window.removeEventListener(x, reiniciar); document.removeEventListener("visibilitychange", vis); };
  }, [p.activa, armado, enviando, s, enviar]);

  return { ...g, enviando, enviar };
}

/** La tarjeta destacada del tope (la del resultado del guion): la cifra grande, el texto de la plantilla alrededor y la línea chica de
 *  lo que Franco supuso. El texto se dice una vez: la cifra sale del mismo texto, no se repite arriba. */
export function TarjetaTope({ m }: { m: Extract<MensajeFranco, { tipo: "tarjeta" }> }) {
  const cifra = `UF ${miles(m.uf)}`;
  const i = m.texto.indexOf(cifra);
  const antes = i >= 0 ? m.texto.slice(0, i).trim() : m.texto;
  const despues = i >= 0 ? m.texto.slice(i + cifra.length).replace(/^[.\s]+/, "").trim() : "";
  return (
    <div className="as-degradado as-resultado" data-asesoria="tarjeta-tope" data-tope={m.tope}>
      {antes && <span className="as-resultado-k">{antes}</span>}
      <b className="as-resultado-uf" data-asesoria="tope-cifra">{cifra}</b>
      {despues && <p className="as-resultado-n" data-asesoria="tope-nota">{despues}</p>}
      {m.supuestos && <p className="as-tope-supuestos" data-asesoria="tope-supuestos">{m.supuestos}</p>}
    </div>
  );
}

export function MensajeConversa({ x }: { x: MensajeHilo }) {
  if (x.quien === "yo") return <p className="as-bu">{x.texto}</p>;
  if (x.quien === "error") return <p className="as-bf" data-asesoria="conversa-error">{x.texto}</p>;
  if (x.m.tipo === "tarjeta") return <TarjetaTope m={x.m} />;
  return <p className="as-bf" data-asesoria={x.m.duda ? "conversa-duda" : "conversa-franco"}>{x.m.texto.replace(/(\d) %/g, "$1 %")}</p>;
}

/** El campo: texto libre siempre (el código lee montos, lugares y dudas); con un monto abierto, el teclado numérico primero no: la
 *  persona escribe «30 millones» o «UF 700» igual que en el chat. */
export function CampoConversa({ campo, ocupado, alEnviar, refTexto }: { campo: ClaveDato | null; ocupado: boolean; alEnviar: (t: string) => void; refTexto: React.MutableRefObject<string> }) {
  const el = useRef<HTMLInputElement>(null);
  const [corto, setCorto] = useState(true);
  const enviar = () => {
    const t = el.current?.value.trim() ?? "";
    if (!el.current || !t || ocupado) return;
    alEnviar(t); el.current.value = ""; refTexto.current = ""; setCorto(true);
  };
  return (
    <form className="as-compositor" data-gris="1" onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
      <input ref={el} type="text" className="as-campo-gris" defaultValue="" maxLength={300} autoComplete="off" enterKeyHint="send" data-asesoria="conversa-campo"
        placeholder={(campo && CONVERSA_COPY.campoMonto[campo]) || CONVERSA_COPY.campo} aria-label={CONVERSA_COPY.tuMensaje}
        onInput={(ev) => { refTexto.current = ev.currentTarget.value; const c = ev.currentTarget.value.trim().length < 1; if (c !== corto) setCorto(c); }} />
      <button type="submit" className="as-enviar" data-negro={corto ? undefined : "1"} disabled={ocupado || corto} aria-label={CONVERSA_COPY.enviar} data-asesoria="conversa-enviar">↑</button>
    </form>
  );
}
