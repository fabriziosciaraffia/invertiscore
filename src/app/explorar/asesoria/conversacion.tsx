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
// EL RITMO (prueba en el teléfono, 04-dic-2026, punto 2): los tres puntos, el tipeo palabra por palabra, los mensajes de a uno y las
// opciones al terminar; los tiempos, todos en `ritmo.ts`. Tocar un mensaje a medio escribir lo completa. Con «reducir movimiento», de una.
// LOS MONTOS (punto 1): con la renta, la otra renta, el pie, las deudas o la edad abiertos, el campo es el de la v2 (teclado numérico,
// puntos de miles y «abc» para escribir otra cosa). Lo fija el tier FRANCO-BASE §9.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Comando } from "@/lib/franco-conversa/base/comandos";
import type { MensajeFranco, RespuestaConversar } from "@/lib/franco-conversa/base/conversar";
import type { ClaveDato, EstadoConversacion, Evento, Opcion } from "@/lib/franco-conversa/base/estado";
import { PUNTO_MUERTO_S_POR_DEFECTO } from "@/lib/franco-conversa/base/supuestos";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { EVENTOS_CON_PUNTOS, palabrasDe, planTurno, vistaEn, type PiezaTurno, type PlanTurno } from "@/lib/franco-conversa/base/ritmo";
import { formatearMiles } from "@/lib/asesoria/celular";
import { CLAVE_CONVERSACION, CLAVE_ESTADO_FRANCO, leerEstadoFranco } from "./abrio";
import { OPC_VOLVER_DEPTO, VUELTA_COPY, vueltaAlMapa } from "@/lib/franco-conversa/depto/vuelta";
import { ESPERA_MEMORIA_MS, RUTA_MEMORIA } from "@/lib/franco-conversa/memoria/constantes";
import { guardadoDeServidor, pideMemoria, type EnlaceBarra, type GuardadoConversacion, type MemoriaServidor, type MensajeHilo } from "@/lib/franco-conversa/memoria/pantalla";
import { numeroDelCampo } from "@/lib/asesoria/recorrido";
import { TarjetaSimulacion } from "@/components/franco/TarjetaSimulacion";
import { TarjetaComparacion, TarjetaComparacionMapa } from "@/components/franco/TarjetaComparacion";

export { CLAVE_CONVERSACION };
export const RUTA_CONVERSAR = "/api/asesoria/conversar";
/** EL PRIMER EMPEZAR EN FRÍO (06-dic-2026): un 503 es que el servidor no alcanzó a cargar los deptos (el universo sigue cargando en la
 *  instancia). La pantalla repite sola, dos veces, con «Franco está escribiendo…», y recién después dice que no pudo. Solo el 503: es el
 *  único que llega antes de decidir, así que repetir no hace nada dos veces. Lo fija el tier FRANCO-BASE §27. */
export const REINTENTOS_503 = 2;
export const ESPERA_REINTENTO_MS = 1200;
export function reintentaConversar(status: number, intento: number): boolean { return status === 503 && intento < REINTENTOS_503; }

export const CONVERSA_COPY = {
  inicio: "Te ayudo a encontrar un depto usado que convenga como inversión. Dime dónde quieres buscar, o toca Empezar y te hago unas preguntas.",
  empezar: "Empezar",
  /** La pantalla no pudo abrir la comparación que Franco anunció (un depto no llegó): lo dice (el identificador, 11-dic-2026). */
  noAbriComparar: "No pude abrir la comparación recién: uno de los deptos no llegó. Pídemela otra vez.",
  escribiendo: "Franco está escribiendo…",
  error: "No pude responder recién. Intenta de nuevo.",
  campo: "Escríbele a Franco",
  campoMonto: { renta: "Tu renta líquida, ej.: 1.500.000", renta2: "La renta de quien complementa, ej.: 1.200.000", pie: "Tu pie, ej.: 30 millones o UF 700", edad: "Tu edad", deudas: "Lo que pagas al mes en deudas", aporte: "Lo que pondrías al mes" } as Partial<Record<ClaveDato, string>>,
  enviar: "Enviar",
  tuMensaje: "Tu mensaje",
  abc: "abc",
  abcAria: "Escribir otra cosa",
  num: "123",
  numAria: "Escribir un monto",
  escribeOtra: "Escribe lo que quieras",
  aUF: "Escribir en UF",
  aPesos: "Escribir en pesos",
} as const;

/** LOS MONTOS GUIADOS (punto 1): qué campo es un monto, con qué prefijo y qué ejemplo. La edad va sin prefijo ni puntos de miles. */
export const MONTO_GUIADO: Partial<Record<ClaveDato, { prefijo: "$" | null; ejemplo: string; cambiaUF?: boolean; miles: boolean }>> = {
  renta: { prefijo: "$", ejemplo: "Ejemplo: 1.500.000", miles: true },
  renta2: { prefijo: "$", ejemplo: "Ejemplo: 1.200.000", miles: true },
  pie: { prefijo: "$", ejemplo: "Ejemplo: 30.000.000", cambiaUF: true, miles: true },
  deudas: { prefijo: "$", ejemplo: "Ejemplo: 150.000", miles: true },
  aporte: { prefijo: "$", ejemplo: "Ejemplo: 100.000", miles: true },
  edad: { prefijo: null, ejemplo: "Ejemplo: 35", miles: false },
};
/** Lo que manda el campo guiado, como lo lee el código: «$1.500.000», «UF 850», «35». */
export const textoDelMonto = (valor: string, unidad: "$" | "UF" | null): string => (unidad === "UF" ? `UF ${valor}` : unidad === "$" ? `$${valor}` : valor);


/** AL VOLVER DE ABRIR UN DEPTO (segunda prueba de Fabrizio, 04-dic-2026, punto 7): la pregunta que quedó pendiente sobre otra cosa se
 *  retira, para que no quede «Ya abriste el de Manuel Montt» colgando bajo una pregunta de otro tema. Sale el último mensaje de Franco si
 *  es texto y nadie le contestó; la tarjeta del tope y el mensaje que trajo los 3 se quedan. Lo fija el tier FRANCO-BASE §9. */
export function sinPreguntaPendiente(hilo: readonly MensajeHilo[]): MensajeHilo[] {
  const u = hilo[hilo.length - 1];
  return u && u.quien === "franco" && u.m.tipo === "texto" && !u.conTres ? hilo.slice(0, -1) : [...hilo];
}

/** FRANCO DENTRO DEL DEPTO (parte 1, 06-dic-2026): el depto abierto, SOLO su id (el servidor verifica que es de la persona). */
export type RefDeptoBarra = { analisis: string } | { aviso: string };
export type { EnlaceBarra, MensajeHilo, MemoriaServidor };

// La comparación en el hilo (cuarta prueba): las funciones puras viven en lib (las prueba FRANCO-BASE §31 sin la pantalla).
export { bloqueCmpEnHilo, borrarCmpPendiente, guardarCmpPendiente, leerCmpPendiente, sinBloquesViejos, type ComparandoChat } from "@/lib/franco-conversa/memoria/hilo-comparar";
import { sinBloquesViejos, type ComparandoChat } from "@/lib/franco-conversa/memoria/hilo-comparar";
import { sinCortarCodigo, textoBurbujaFranco } from "@/lib/explorar/codigo";
type Guardado = GuardadoConversacion;
export const claveDeptoBarra = (r: RefDeptoBarra | null | undefined): string | null => (!r ? null : "analisis" in r ? `analisis:${r.analisis}` : `aviso:${r.aviso}`);

const VACIO: Guardado = { estado: null, hilo: [], opciones: [{ id: "empezar", texto: CONVERSA_COPY.empezar }], campo: null, esperaMapa: false, puntoMuertoS: PUNTO_MUERTO_S_POR_DEFECTO, contacto: false, sugerencias: [] };

/** FRANCO TE LLEVA Y TE TRAE (08-dic-2026): cada lugar guarda su hilo en la pestaña —el mapa en `franco_conversacion`, cada depto en
 *  `franco_conversacion:<clave>`— y lo que Franco recuerda de la persona (el estado: perfil, tope) va aparte, compartido, y el lugar que
 *  se abre toma el más reciente (abrio.ts › CLAVE_ESTADO_FRANCO). */
export const claveAlmacen = (lugar: string | null): string => (lugar ? `${CLAVE_CONVERSACION}:${lugar}` : CLAVE_CONVERSACION);
function leer(lugar: string | null): Guardado {
  try {
    const x = JSON.parse(window.sessionStorage.getItem(claveAlmacen(lugar)) ?? "null") as Guardado | null;
    return x && Array.isArray(x.hilo) ? { ...VACIO, ...x, sugerencias: Array.isArray(x.sugerencias) ? x.sugerencias : [] } : VACIO;
  } catch { return VACIO; }
}
/** Lo que Franco recuerda de la persona, si es más nuevo que el de esta copia. */
export function conEstadoCompartido(x: Guardado, compartido: { estado: EstadoConversacion | null; at: number } | null): Guardado {
  return compartido?.estado && compartido.at > (x.at ?? 0) ? { ...x, estado: compartido.estado } : x;
}
/** La clave de un depto (`analisis:<id>` o `aviso:<id>`) como la referencia que lleva el cuerpo del pedido. */
export function refDeClave(clave: string): RefDeptoBarra | null {
  const m = /^(analisis|aviso):([0-9a-f-]{36})$/i.exec(clave);
  return !m ? null : m[1].toLowerCase() === "analisis" ? { analisis: m[2] } : { aviso: m[2] };
}
/** UNA SOLA CONVERSACIÓN (parte 1 del depto): lo que se dijo en otro lugar (el mapa u otro depto) se lee igual, pero sus sugerencias y
 *  enlaces eran de allá y no se muestran acá. Parte 2: el campo del monto tampoco (lo pidió allá), y los botones de una simulación
 *  («Sí, cámbialo») se quedan en su depto. */
export function enEsteLugar(x: Guardado, clave: string | null): Guardado {
  if ((x.enDepto ?? null) === clave) return x;
  // De vuelta en el depto desde el mapa: los botones del mapa (el guion) se quedan allá.
  const opciones = clave != null && !x.enDepto ? [] : x.enDepto ? x.opciones.filter((o) => !o.id.startsWith("sim_") && !o.id.startsWith("dep_")) : x.opciones;
  // G2 (parte 4, 07-dic-2026): de vuelta en el mapa desde un depto, «¿Seguimos con el de …?» UNA vez, con el botón que vuelve a él.
  const v = clave == null ? vueltaAlMapa(x.estado, x.enDepto) : null;
  if (v) {
    const id = x.hilo.reduce((n, m) => Math.max(n, m.id + 1), 1);
    return { ...x, estado: v.estado, hilo: [...x.hilo, { id, quien: "franco", m: { tipo: "texto", texto: v.texto } }], sugerencias: [], enlaces: [], campo: null,
      opciones: [{ id: OPC_VOLVER_DEPTO, texto: VUELTA_COPY.boton }], enDepto: clave };
  }
  return { ...x, sugerencias: [], enlaces: [], campo: null, opciones, enDepto: clave };
}

/** El texto con que el evento aparece como burbuja de la persona (los toques, con el texto de la opción). */
const textoDelEvento = (ev: Evento, opciones: readonly Opcion[]): string | null =>
  ev.tipo === "dice" ? ev.texto : ev.tipo === "toca" ? opciones.find((o) => o.id === ev.id)?.texto ?? null : ev.tipo === "empezar" ? CONVERSA_COPY.empezar : null;

/** «Reducir movimiento» del teléfono. */
const sinMovimiento = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const piezaDe = (m: MensajeFranco): PiezaTurno => ({ tipo: m.tipo === "tarjeta" ? "tarjeta" : "texto", texto: m.texto });

/** El turno que se está mostrando: los ids de sus mensajes, el plan, el toque y las piezas que la persona completó tocándolas. */
/** Lo último que dijo Franco (los mensajes desde la última frase de la persona): el contexto del lector en la ruta (05-dic-2026). */
function ultimoDeFranco(hilo: MensajeHilo[]): string[] {
  const out: string[] = [];
  for (let i = hilo.length - 1; i >= 0 && out.length < 4; i--) { const m = hilo[i]; if (m.quien === "yo") break; if (m.quien === "franco") out.unshift(m.m.texto.slice(0, 400)); }
  return out;
}

interface TurnoEnCurso { ids: number[]; plan: PlanTurno; t0: number; completas: Set<number> }

export function useConversacion(p: { activa: boolean; alAcciones: (a: Comando[], estado: EstadoConversacion, nuevos: MensajeFranco[], ev?: Evento) => void; escribiendo: () => boolean;
  /** Franco dentro del depto: el id del depto abierto. Sin él, la conversación del mapa. */
  depto?: RefDeptoBarra | null;
  /** La clave de la conversación del depto (el aviso si lo tiene: el informe y Mis deptos comparten una). Sin ella, la del id. */
  lugarDepto?: string | null;
  /** La comparación abierta en el mapa (tercera prueba del recorrido, 09-dic-2026): SOLO los ids y las condiciones; las cifras las
   *  recalcula el servidor. Viaja con cada evento de la conversación del mapa mientras está abierta. */
  comparando?: ComparandoChat | null;
  /** Mientras el mapa compara, el reloj quieto no corre (cuarta prueba, punto 2). */
  pausaQuieto?: boolean }) {
  const claveDepto = claveDeptoBarra(p.depto);
  const lugar = claveDepto ? p.lugarDepto ?? claveDepto : null;
  const [listo, setListo] = useState(false);
  const [g, setG] = useState<Guardado>(VACIO);
  const [enviando, setEnviando] = useState(false);
  // Los puntos durante la espera, solo si lo que se mandó trae respuesta segura (punto 12; EVENTOS_CON_PUNTOS).
  const [conPuntos, setConPuntos] = useState(false);
  const [turno, setTurno] = useState<TurnoEnCurso | null>(null);
  const [ahora, setAhora] = useState(0);
  const [armado, setArmado] = useState(false);
  const gRef = useRef(g);
  gRef.current = g;
  const idRef = useRef(1);
  const cbRef = useRef(p);
  cbRef.current = p;

  useEffect(() => {
    if (!p.activa) return;
    let vivo = true;
    const aplicar = (leido: Guardado, deServidor: boolean) => {
      if (!vivo) return;
      const conMemoria = conEstadoCompartido(leido, leerEstadoFranco(window.sessionStorage));
      const x = enEsteLugar(conMemoria, claveDepto);
      setG(x);
      // La vuelta al mapa (G2) queda dicha aunque recargue: se guarda en el momento. Lo traído del servidor también queda en la copia.
      if (deServidor || (x.estado?.vueltaDepto?.dicha && !leido.estado?.vueltaDepto?.dicha)) { try { window.sessionStorage.setItem(claveAlmacen(lugar), JSON.stringify({ ...x, at: x.at ?? Date.now() })); } catch { /* sigue en memoria */ } }
      idRef.current = x.hilo.reduce((n, m) => Math.max(n, m.id + 1), 1);
      setListo(true);
    };
    const local = leer(lugar);
    // F: sin copia en esta pestaña, o con una de más de 6 horas, la conversación guardada en el servidor (y, en el mapa, la frase de
    // retomar). Si no responde a tiempo, sigue con la copia (o vacía): la conversación nunca espera más que eso.
    if (!pideMemoria(local)) { aplicar(local, false); return () => { vivo = false; }; }
    const corte = new AbortController();
    const reloj = window.setTimeout(() => corte.abort(), ESPERA_MEMORIA_MS);
    void fetch(`${RUTA_MEMORIA}?en=${encodeURIComponent(lugar ?? "mapa")}`, { signal: corte.signal, cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<MemoriaServidor>) : null)).catch(() => null)
      .then((m) => { window.clearTimeout(reloj); const x = guardadoDeServidor(local, m); aplicar(x, x !== local); });
    return () => { vivo = false; corte.abort(); window.clearTimeout(reloj); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.activa, claveDepto, lugar]);
  const lugarRef = useRef(lugar);
  lugarRef.current = lugar;
  const guardar = useCallback((x: Guardado) => {
    const y = { ...x, at: Date.now() };
    setG(y);
    try {
      window.sessionStorage.setItem(claveAlmacen(lugarRef.current), JSON.stringify(y));
      if (y.estado) window.sessionStorage.setItem(CLAVE_ESTADO_FRANCO, JSON.stringify({ estado: y.estado, at: y.at }));
    } catch { /* sin almacenamiento: sigue en memoria */ }
  }, []);

  const enviar = useCallback(async (ev: Evento, extra?: { creditos?: number | null; comparando?: ComparandoChat | null }): Promise<boolean> => {
    const t0 = performance.now();
    setTurno(null);
    const antes = gRef.current;
    const mio = textoDelEvento(ev, antes.opciones);
    const conMio: Guardado = mio ? { ...antes, hilo: [...antes.hilo, { id: idRef.current++, quien: "yo", texto: mio }], opciones: [], campo: null, sugerencias: [] } : antes;
    if (mio) guardar(conMio);
    setConPuntos(EVENTOS_CON_PUNTOS.has(ev.tipo));
    setEnviando(true);
    try {
      const depto = cbRef.current.depto ?? null;
      const cuerpo = JSON.stringify({ estado: antes.estado, evento: ev, ...(extra?.creditos != null ? { creditos: extra.creditos } : {}), ...(ev.tipo === "dice" && !ev.guiado && !depto ? { franco: ultimoDeFranco(antes.hilo) } : {}), ...(depto ? { depto } : {}), ...(!depto && (extra?.comparando ?? cbRef.current.comparando) ? { pantalla: { comparando: extra?.comparando ?? cbRef.current.comparando } } : {}) });
      let r = await fetch(RUTA_CONVERSAR, { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo });
      for (let intento = 0; reintentaConversar(r.status, intento); intento++) {
        setConPuntos(true);
        await new Promise((ok) => setTimeout(ok, ESPERA_REINTENTO_MS * (intento + 1)));
        r = await fetch(RUTA_CONVERSAR, { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo });
      }
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as RespuestaConversar;
      // El último mensaje de una respuesta que mostró los 3 los lleva debajo (en el computador, dentro del panel).
      const conTres = d.acciones.some((a) => a.tipo === "tres");
      const nuevos: MensajeHilo[] = d.mensajes.map((m, i) => ({ id: idRef.current++, quien: "franco", m, ...(conTres && i === d.mensajes.length - 1 ? { conTres: true } : {}) }));
      // «Nada» (movió el mapa, abrió una tarjeta, un punto muerto sin propuesta): quedan en pantalla las opciones y el campo de antes.
      const sigue = d.nada ? { opciones: antes.opciones, campo: antes.campo, sugerencias: antes.sugerencias } : { opciones: d.opciones, campo: d.campo, sugerencias: Array.isArray(d.sugerencias) ? d.sugerencias : [] };
      // Volvió de abrir un depto y Franco lo dice: la pregunta que había quedado pendiente se retira (punto 7).
      const base0 = ev.tipo === "abrio" && nuevos.length > 0 && (antes.estado?.preguntaAbierta != null || antes.opciones.length > 0) ? sinPreguntaPendiente(conMio.hilo) : conMio.hilo;
      const base = sinBloquesViejos(base0, nuevos);
      guardar({ estado: d.estado, hilo: [...base, ...nuevos], ...sigue, esperaMapa: !!d.esperaMapa, puntoMuertoS: d.puntoMuertoS, contacto: !!d.contacto, enlaces: d.nada ? antes.enlaces ?? [] : Array.isArray(d.enlaces) ? d.enlaces : [], enDepto: claveDeptoBarra(cbRef.current.depto) });
      if (nuevos.length) {
        setArmado(true);
        const plan = planTurno(d.mensajes.map(piezaDe), { esperaMs: performance.now() - t0, modelo: d.mensajes.some((m) => m.tipo === "texto" && m.duda), quieto: sinMovimiento() });
        setTurno({ ids: nuevos.map((x) => x.id), plan, t0, completas: new Set() });
        setAhora(performance.now() - t0);
      }
      cbRef.current.alAcciones(d.acciones, d.estado, d.mensajes, ev);
      return true;
    } catch {
      // Sin respuesta: la última decisión sigue en pantalla (sus opciones y su campo), con el aviso. Nunca un paso inventado.
      guardar({ ...conMio, opciones: antes.opciones, campo: antes.campo, sugerencias: antes.sugerencias, hilo: [...conMio.hilo, { id: idRef.current++, quien: "error", texto: CONVERSA_COPY.error }] });
      return false;
    } finally {
      setEnviando(false);
    }
  }, [guardar]);

  // EL PUNTO MUERTO: se cuenta desde la última respuesta; cualquier actividad lo reinicia; la pestaña oculta lo pausa.
  const s = g.puntoMuertoS;
  useEffect(() => {
    // Dentro del depto no corre el reloj quieto: Franco no propone nada por su cuenta ahí (parte 1).
    if (!p.activa || !armado || enviando || !gRef.current.estado || claveDepto || p.pausaQuieto) return;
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
  }, [p.activa, armado, enviando, s, enviar, claveDepto, p.pausaQuieto]);

  // EL RELOJ DEL TURNO: corre mientras hay algo por mostrar y se apaga al terminar.
  useEffect(() => {
    if (!turno) return;
    let raf = 0;
    const tic = () => {
      const ms = performance.now() - turno.t0;
      setAhora(ms);
      if (vistaEn(turno.plan, ms, turno.completas).terminado) { setTurno(null); return; }
      raf = window.requestAnimationFrame(tic);
    };
    raf = window.requestAnimationFrame(tic);
    return () => window.cancelAnimationFrame(raf);
  }, [turno]);
  const vista = turno ? vistaEn(turno.plan, ahora, turno.completas) : null;
  /** Lo que se ve de un mensaje: oculto, a medio escribir (n palabras) o entero (null). */
  const verMensaje = (id: number): { visible: boolean; palabras: number | null } => {
    const i = turno ? turno.ids.indexOf(id) : -1;
    if (i < 0 || !vista) return { visible: true, palabras: null };
    return vista.piezas[i];
  };
  /** Tocar un mensaje a medio escribir lo completa al tiro. */
  const completar = (id: number) => setTurno((t) => {
    const i = t ? t.ids.indexOf(id) : -1;
    if (!t || i < 0 || t.completas.has(i)) return t;
    return { ...t, completas: new Set(Array.from(t.completas).concat(i)) };
  });
  const puntos = (enviando && conPuntos) || !!vista?.puntos;
  const revelando = enviando || turno != null;
  /** «Empezar» de la bienvenida (punto 12): abre el chat y parte el guion de una, sin un segundo «Empezar». Solo si no hay conversación. */
  const empezarSiVacia = (extra?: { creditos?: number | null }) => {
    const x = leer(lugarRef.current);
    if (x.estado || x.hilo.length > 0) return;
    void enviar({ tipo: "empezar" }, extra);
  };
  /** Una línea de Franco que dice la pantalla, sin pasar por el servidor: lo que anunció no se pudo hacer (accion-pantalla.ts). */
  const decirLocal = (texto: string) => {
    const x = gRef.current;
    guardar({ ...x, hilo: [...x.hilo, { id: idRef.current++, quien: "franco", m: { tipo: "texto", texto } }] });
  };
  return { ...g, enviando, enviar, puntos, revelando, verMensaje, completar, empezarSiVacia, listo, decirLocal };
}

/** Los tres puntos de «Franco está escribiendo…» (con «reducir movimiento», quietos). */
export function Puntos({ dataAsesoria = "conversa-escribiendo" }: { dataAsesoria?: string }) {
  return <p className="as-bf as-puntos" data-asesoria={dataAsesoria} role="status" aria-label={CONVERSA_COPY.escribiendo}><i /><i /><i /></p>;
}

/** Un texto a medio escribir: las primeras `n` palabras (con sus espacios); null = entero. */
export const textoHasta = (t: string, n: number | null): string => {
  if (n == null) return t;
  let k = 0, out = "";
  for (const x of palabrasDe(t)) { if (!/^\s+$/.test(x)) { if (k >= n) break; k += 1; } out += x; }
  return out.trimEnd();
};

/** La tarjeta destacada del tope (la del resultado del guion): la cifra grande, el texto de la plantilla alrededor y la línea chica de
 *  lo que Franco supuso. El texto se dice una vez: la cifra sale del mismo texto, no se repite arriba. */
export function TarjetaTope({ m }: { m: Extract<MensajeFranco, { tipo: "tarjeta" }> }) {
  // Con el tope en cero no hay cifra grande (paso 6 del recorrido, punto 7, 15-dic-2026): la tarjeta dice que hoy no alcanza para un crédito.
  if (!(m.uf > 0)) return (
    <div className="as-degradado as-resultado" data-asesoria="tarjeta-tope" data-tope={m.tope}>
      <p className="as-resultado-n" data-asesoria="tope-sin-credito">{m.texto}</p>
      {m.supuestos && <p className="as-tope-supuestos" data-asesoria="tope-supuestos">{m.supuestos}</p>}
    </div>
  );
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

export function MensajeConversa({ x, palabras = null, alCompletar, alAbrirComparacion }: { x: MensajeHilo; palabras?: number | null; alCompletar?: () => void; alAbrirComparacion?: (ids: string[], zonas?: Extract<MensajeFranco, { tipo: "comparacion_mapa" }>["zonas"]) => void }) {
  if (x.quien === "yo") return <p className="as-bu" data-asesoria="conversa-yo">{sinCortarCodigo(x.texto)}</p>;
  if (x.quien === "error") return <p className="as-bf" data-asesoria="conversa-error">{x.texto}</p>;
  // La tarjeta no se tipea: entra con un movimiento suave (as-entra).
  if (x.m.tipo === "tarjeta") return <div className="as-entra" data-asesoria="conversa-tarjeta"><TarjetaTope m={x.m} /></div>;
  const texto = textoBurbujaFranco(x.m.texto);
  const aMedias = palabras != null;
  // La simulación hecha en un depto (parte 2): la tarjeta de antes y después entra entera; la frase de abajo se escribe.
  if (x.m.tipo === "simulacion") return (
    <div className="as-entra" data-asesoria="conversa-simulacion" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <TarjetaSimulacion m={x.m} />
      <p className="as-bf" data-tipeando={aMedias ? "1" : undefined} onClick={aMedias ? alCompletar : undefined}>{textoHasta(texto, palabras)}</p>
    </div>
  );
  // La comparación hecha en un depto (parte 3): igual que la simulación.
  if (x.m.tipo === "comparacion") return (
    <div className="as-entra" data-asesoria="conversa-comparacion" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <TarjetaComparacion m={x.m} />
      <p className="as-bf" data-tipeando={aMedias ? "1" : undefined} onClick={aMedias ? alCompletar : undefined}>{textoHasta(texto, palabras)}</p>
    </div>
  );
  // La comparación del mapa (tercera prueba del recorrido, 09-dic-2026): la tabla entra entera, la frase se escribe y el botón la reabre.
  if (x.m.tipo === "comparacion_mapa") return (
    <div className="as-entra" data-asesoria="conversa-comparacion-mapa" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <p className="as-bf" data-tipeando={aMedias ? "1" : undefined} onClick={aMedias ? alCompletar : undefined}>{textoHasta(texto, palabras)}</p>
      <TarjetaComparacionMapa m={x.m} alAbrir={alAbrirComparacion} />
    </div>
  );
  return (
    <p className="as-bf" data-asesoria={x.m.duda ? "conversa-duda" : "conversa-franco"} data-tipeando={aMedias ? "1" : undefined}
      onClick={aMedias ? alCompletar : undefined}>{textoHasta(texto, palabras)}</p>
  );
}

/** EL CAMPO GUIADO DEL MONTO (punto 1, como en la v2): teclado numérico, puntos de miles mientras escribe, el prefijo ($, o UF en el pie
 *  al tocarlo) y «abc» para escribir otra cosa (una duda, «no tengo», «30 palos»). Manda el texto como lo lee el código. */
/** iPhone y iPad (todos sus navegadores son WebKit, también Chrome): un foco sin toque deja el cursor sin teclado. El iPad se presenta
 *  como Mac, con pantalla táctil. */
export const sinTecladoSinToque = (n: { userAgent: string; maxTouchPoints?: number }): boolean =>
  /iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && (n.maxTouchPoints ?? 0) > 1);

export function CampoMontoConversa({ campo, ocupado, alEnviar, refTexto, enfocar }: { campo: ClaveDato; ocupado: boolean; alEnviar: (t: string, guiado?: boolean) => void; refTexto: React.MutableRefObject<string>; enfocar: boolean }) {
  const g = MONTO_GUIADO[campo]!;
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
  // Una pregunta de monto abre el teclado numérico sola (punto 10): es lo único que se responde escribiendo.
  // El monto se enfoca solo donde eso abre el teclado. En iPhone (revisión del preview, 04-dic, punto 4) iOS no lo abre sin un toque y el
  // foco dejaría un cursor sin teclado: ahí el campo queda sin foco, a la vista y con su ejemplo, y un toque saca el teclado numérico.
  useEffect(() => { if (enfocar && !sinTecladoSinToque(navigator)) el.current?.focus({ preventScroll: true }); }, [enfocar, campo]);
  const lleno = modo === "num" ? numeroDelCampo(valor) != null : valor.trim().length >= 1;
  const enviar = () => {
    if (!lleno || ocupado) return;
    alEnviar(modo === "num" ? textoDelMonto(valor, unidad) : valor.trim(), modo === "num");
    setValor(""); refTexto.current = "";
  };
  return (
    <div className="as-compositor" data-gris="1" role="group" aria-label={CONVERSA_COPY.tuMensaje}>
      <div className="as-campo-monto" data-modo={modo}>
        {modo === "num" && unidad && (g.cambiaUF
          ? <button type="button" className="as-prefijo" data-cambia="1" onClick={() => setUnidad((u) => (u === "$" ? "UF" : "$"))} aria-label={unidad === "$" ? CONVERSA_COPY.aUF : CONVERSA_COPY.aPesos} data-asesoria="prefijo">{unidad}</button>
          : <span className="as-prefijo">{unidad}</span>)}
        <input ref={el} type="text" value={valor} maxLength={modo === "num" ? 14 : 300} name="franco-monto" {...SIN_AUTOLLENADO}
          inputMode={modo === "num" ? "numeric" : "text"} enterKeyHint="send" data-asesoria="campo-monto"
          placeholder={modo === "num" ? (unidad === "UF" ? "Ejemplo: 850" : g.ejemplo) : CONVERSA_COPY.escribeOtra} aria-label={CONVERSA_COPY.tuMensaje}
          onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); enviar(); } }}
          onChange={(ev) => {
            refTexto.current = ev.target.value;
            if (modo !== "num" || !g.miles) { setValor(modo === "num" ? ev.target.value.replace(/\D/g, "") : ev.target.value); return; }
            const f = formatearMiles(ev.target.value, ev.target.selectionStart ?? ev.target.value.length);
            caret.current = f.caret;
            setValor(f.valor);
          }} />
        {modo === "num"
          ? <button type="button" className="as-abc" aria-label={CONVERSA_COPY.abcAria} onClick={() => { setModo("abc"); setValor(""); el.current?.focus(); }} data-asesoria="abc">{CONVERSA_COPY.abc}</button>
          : <button type="button" className="as-abc" aria-label={CONVERSA_COPY.numAria} onClick={() => { setModo("num"); setValor(""); el.current?.focus(); }} data-asesoria="num">{CONVERSA_COPY.num}</button>}
      </div>
      <button type="button" className="as-enviar" data-negro={lleno ? "1" : undefined} disabled={!lleno || ocupado} aria-label={CONVERSA_COPY.enviar} data-asesoria="conversa-enviar" onClick={enviar}>↑</button>
    </div>
  );
}

/** LA FRANJA DE LLAVE, TARJETA Y PIN DE CHROME EN EL IPHONE (punto 11): el campo no es de un formulario, no tiene nombre de dato personal
 *  y les pide a los navegadores y a los gestores de claves que no lo llenen. Si el navegador igual la muestra, no se insiste. */
export const SIN_AUTOLLENADO = { autoComplete: "off", autoCorrect: "on", autoCapitalize: "sentences", spellCheck: true, "aria-autocomplete": "none", "data-form-type": "other", "data-lpignore": "true", "data-1p-ignore": "true" } as const;

/** El campo: texto libre siempre (el código lee montos, lugares y dudas); con un monto abierto, el teclado numérico primero no: la
 *  persona escribe «30 millones» o «UF 700» igual que en el chat. */
export function CampoConversa({ campo, ocupado, alEnviar, refTexto, enfocar = false }: { campo: ClaveDato | null; ocupado: boolean; alEnviar: (t: string, guiado?: boolean) => void; refTexto: React.MutableRefObject<string>; enfocar?: boolean }) {
  if (campo && MONTO_GUIADO[campo]) return <CampoMontoConversa key={campo} campo={campo} ocupado={ocupado} alEnviar={alEnviar} refTexto={refTexto} enfocar={enfocar} />;
  return <CampoTexto campo={campo} ocupado={ocupado} alEnviar={alEnviar} refTexto={refTexto} />;
}
function CampoTexto({ campo, ocupado, alEnviar, refTexto }: { campo: ClaveDato | null; ocupado: boolean; alEnviar: (t: string) => void; refTexto: React.MutableRefObject<string> }) {
  const el = useRef<HTMLInputElement>(null);
  const [corto, setCorto] = useState(true);
  const enviar = () => {
    const t = el.current?.value.trim() ?? "";
    if (!el.current || !t || ocupado) return;
    alEnviar(t); el.current.value = ""; refTexto.current = ""; setCorto(true);
  };
  return (
    // Sin <form> (punto 11): un campo de formulario invita al autollenado; Enter manda igual.
    <div className="as-compositor" data-gris="1" role="group" aria-label={CONVERSA_COPY.tuMensaje}>
      <input ref={el} type="text" className="as-campo-gris" defaultValue="" maxLength={300} name="franco-mensaje" {...SIN_AUTOLLENADO} enterKeyHint="send" data-asesoria="conversa-campo"
        placeholder={(campo && CONVERSA_COPY.campoMonto[campo]) || CONVERSA_COPY.campo} aria-label={CONVERSA_COPY.tuMensaje}
        onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.nativeEvent.isComposing) { ev.preventDefault(); enviar(); } }}
        onInput={(ev) => { refTexto.current = ev.currentTarget.value; const c = ev.currentTarget.value.trim().length < 1; if (c !== corto) setCorto(c); }} />
      <button type="button" className="as-enviar" data-negro={corto ? undefined : "1"} disabled={ocupado || corto} aria-label={CONVERSA_COPY.enviar} data-asesoria="conversa-enviar" onClick={enviar}>↑</button>
    </div>
  );
}
