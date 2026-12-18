"use client";

// ─────────────────────────────────────────────────────────────────────────────
// FRANCO EN EL MAPA (v2, 02-dic-2026, «Franco en celular v2», lámina lamina-chat-celular-02dic). Reemplaza la capa visual de la primera
// versión (la bandeja del paso, las etapas y las etiquetas), que Fabrizio probó y no funcionó.
//   · 01 LA ENTRADA: un pop-up sobre el mapa oscurecido, cuando ya miró deptos. «Empezar» abre el chat; «Ver el mapa» lo cierra.
//   · 02 EL CHAT: una hoja de alto fijo (borde arriba a 76 px). Un hilo de mensajes y, abajo, UNA forma de responder por pregunta:
//     opciones en una fila (con el campo «Pregúntale a Franco») o el campo del monto con el teclado numérico. El hilo sale puro de las
//     respuestas (recorrido.ts › armarHilo). Con el teclado abierto solo se achican los mensajes.
//   · 03 EL RESULTADO en el hilo, 03b «Cómo lo calculé», 04 el chat plegado para elegir en el mapa, 05 el cierre.
//   · 06 EL MAPA CON SUS DEPTOS (la vista del perfil; 06b fuera del perfil) y 07 LOS 3 MEJORES (numerados, con su tarjeta).
//   · EL UNIVERSO ES EL ENTERO: `comprar` son los Comprar de la vista global; los filtros del mapa no llegan acá (FRANCO-CELULAR §8).
//   · En el computador: un panel de 400 px de alto fijo, sin «Ver el mapa»; los 3 mejores dentro del panel.
// Todo con `ph-no-capture` y eventos sin montos (eventos.ts).
// ─────────────────────────────────────────────────────────────────────────────
import { sinCortarCodigo, textoBurbujaFranco } from "@/lib/explorar/codigo";
import { hrefVuelta, OPC_VOLVER_DEPTO } from "@/lib/franco-conversa/depto/vuelta";
import "./asesoria.css";
import { borrarAbrio, borrarFirmo, leerAbrio, leerFirmo } from "./abrio";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CONTACTO_EQUIPO, LIMITE_MS, MAX_LARGO_PREGUNTA } from "@/lib/franco-conversa/prompt";
import { usePostHog } from "@/lib/posthog-react";
import type { PinMapa } from "@/lib/explorar/portal";
import type { ConteoClases } from "@/lib/explorar/mapa-todos";
import { cargarReferencias, type DatosComunas } from "@/lib/explorar/capas-referencia";
import { idsDelPlazo, type Aporte, type PlazoMascara, type RespuestaAporte } from "@/lib/asesoria/aporte";
import { capacidad, edadDeChip, numerosValidos, type Capacidad, type Numeros } from "@/lib/asesoria/capacidad";
import { ASESORIA_COPY as C, miles } from "@/lib/asesoria/copy";
import {
  CLAVE_ESTADO, CLAVE_HILO, ESTADO_INICIAL, estadoParaCuenta, guardarEstado, guardarHilo, huellaCuenta, leerEstado, leerHilo, listoParaPerfil, pedidoPerfil, type EstadoAsesoria,
} from "@/lib/asesoria/estado";
import { EVENTOS_ASESORIA, propsBase, propsPaso } from "@/lib/asesoria/eventos";
import { cercaDelMetro, comunaEn } from "@/lib/asesoria/lugar";
import { PARAM_ABRIR, PARAM_AJUSTE, MI_PERFIL_COPY } from "@/lib/asesoria/mi-perfil";
import { olvidarPerfilInversion } from "@/lib/asesoria/menu-perfil";
import { MarcaF } from "@/components/chrome/MarcaF";
import { CIRCULO_COPY, CIRCULO_INVITA_MS, CLAVE_INVITA, fraseBurbuja, fraseCorta } from "@/lib/asesoria/circulo";
import { BotonCirculo, BurbujaCirculo, useBurbujaCirculo } from "@/components/chrome/CirculoFranco";
import { PARAM_TEMA, tomarTema } from "@/lib/asesoria/mi-perfil-temas";
import { useCalle } from "@/components/guia/ImagenDepto";
import { formatearMiles } from "@/lib/asesoria/celular";
import { alcanzaDepto } from "@/lib/asesoria/financiamiento";
import {
  ALTO_MAXIMO, ANCLA_CAMBIO, CHAT_COPY as K, aplicarEleccion, aplicarMonto, armarHilo, borrarRespuesta, dudaCerrada, leerMonto, muestraDelTurno, numeroDelCampo, numerosListos,
  opcionesCambio, opcionesCierre, pasoDe, pausaDe, preguntaActual, tramoTipeo, preguntaDe, reencauce, respondidas, type ClaveChat, type ExtraHilo, type ItemHilo, type Opcion,
  type PreguntaChat, type Unidad,
} from "@/lib/asesoria/recorrido";
import { VISTA_COPY, comunasDelPerfil, lugarDelPerfil, resumenPerfil, type ModoVista } from "@/lib/asesoria/vista-perfil";
import type { MarcasMapa } from "../mapa-explorar";
import { TarjetaTres, TarjetaTresCompacta } from "./tres";
import { CONVERSA_COPY, CampoConversa, MONTO_GUIADO, MensajeConversa, Puntos, bloqueCmpEnHilo, borrarCmpPendiente, guardarCmpPendiente, leerCmpPendiente, useConversacion, type ComparandoChat } from "./conversacion";
import type { MensajeFranco } from "@/lib/franco-conversa/base/conversar";
import { idAbrirZonas, ZONAS_COPY } from "@/lib/franco-conversa/base/comparar-zonas";
import type { Evento } from "@/lib/franco-conversa/base/estado";
import { cabeEnBarra } from "@/lib/franco-conversa/base/ritmo";
import { INVERTIR_CON_FRANCO, notaVer, sinPuertasRepetidas } from "@/lib/franco-conversa/base/puertas";
import { urlDepto } from "@/lib/invierte-v2/depto-flujo";
import { SUGERENCIAS_ABIERTO } from "@/lib/franco-conversa/base/sugerencias";
import { VISTA_FRANCO_COPY, cartelVista, chipVista, lineaMostrar, type Comando, type LugarVista } from "@/lib/franco-conversa/base/comandos";
import type { EstadoConversacion } from "@/lib/franco-conversa/base/estado";
import { resumenDeConversacion } from "@/lib/franco-conversa/base/plantillas";
import { perfilDeConversacion } from "@/lib/franco-conversa/base/perfil-guardado";
import { useArrastrarParaCerrar } from "@/components/hoja/arrastre";

/** LO QUE LA CONVERSACIÓN YA SABE viaja a la cuenta (06-dic-2026): el alta lo guarda en inv_perfiles (perfil-guardado.ts), sin los datos
 *  del guion de antes, que la conversación no llena. */
const asesoriaDeConversacion = (estado: EstadoConversacion): Record<string, unknown> => ({ conversacion: perfilDeConversacion(estado) });

/** Lo que la asesoría le pide al mapa. `quieto`: eligiendo comunas, el mapa no se reencuadra (saltaría bajo el dedo). `cerrada`: el chat
 *  está cerrado y el filtro sigue puesto (el botón Filtros lo muestra y deja quitarlo). `perfil`: sus comunas (la vista decide si lo que
 *  se mira queda dentro o fuera). `numerados`: los 3 mejores (lámina 07). `barra`: la barra de la asesoría está sobre el mapa.
 *  `encuadreEn`: eligiendo comunas no hay pines; el mapa se encuadra una vez donde están los deptos que le alcanzan (lámina 04). */
export interface FiltroAsesoria {
  ids: Set<string> | null;
  marcas: MarcasMapa | null;
  quieto?: boolean;
  cerrada?: boolean;
  perfil?: { comunas: string[] } | null;
  numerados?: Array<{ id: string; n: number; activo: boolean }> | null;
  barra?: boolean;
  encuadreEn?: Set<string> | null;
  /** La base de la conversación (parte 2): el lugar de la vista que armó Franco (el círculo de la estación o el borde de la comuna). */
  zona?: LugarVista | null;
  /** COMPARAR DOS COMUNAS (tanda 8, lámina 18a): las dos zonas, cada una con su borde y su nombre. */
  zonas?: LugarVista[] | null;
  /** EL PERFIL ES UN LENTE (tanda 6): los que convienen y no le alcanzan, en gris; y su tope y su pie, para la línea de la tarjeta. */
  grises?: Set<string> | null;
  tope?: { uf: number; pieUF: number | null } | null;
}

interface Agregados { tasa: number; uf: number }
/** Un mensaje suelto del hilo (una duda y su respuesta, la vuelta al guion, «¿Qué cambiamos?»). `cambio`: se va al terminar el cambio.
 *  `charla`: es de una duda (la respuesta de Franco); `cerrada`: esa duda ya se cerró (recorrido.ts › dudaCerrada). `guion`: lo dice el
 *  guion (la vuelta, un error del monto): sale con la pausa de «Franco está escribiendo». */
interface Extra extends ExtraHilo { quien: "yo" | "franco"; texto: string; estado?: "escribiendo" | "listo" | "error"; vuelta?: string | null; contacto?: boolean; opciones?: string[]; cambio?: boolean; charla?: boolean; cerrada?: boolean; guion?: boolean }

const almacen = () => (typeof window === "undefined" ? null : window.sessionStorage);
const contarEn = (xs: readonly PinMapa[], ids: ReadonlySet<string>): number => xs.reduce((n, x) => n + (ids.has(x.avisoId) ? 1 : 0), 0);
const MEDIA_PC = "(min-width: 768px)";

/** «Seguir con estos deptos» (D14): el primero en la dirección y los otros dos en `mas`. Lo usa Mi perfil de inversión. */
export const urlSeguirDeptos = (ids: readonly string[]): string =>
  `/invierte/${ids[0]}?${new URLSearchParams({ desde: "explorar", ...(ids.length > 1 ? { mas: ids.slice(1).join(",") } : {}) })}`;

export function Asesoria(p: {
  esPrueba: boolean;
  sinCuenta: boolean;
  correo?: string | null;
  conteo: ConteoClases | null;
  /** LOS COMPRAR DEL UNIVERSO ENTERO (la vista global), nunca lo que dejan los filtros del mapa. */
  comprar: readonly PinMapa[];
  /** Ya miró deptos: puede aparecer la entrada. */
  lista: boolean;
  toque: { lat: number; lng: number; t: number } | null;
  /** La tarjeta de un depto está abierta: el botón de Franco se esconde. */
  tapado?: boolean;
  /** Ya tiene su perfil de inversión guardado: el círculo no lo invita a armarlo (lámina 14, la invitación es para quien no lo tiene). */
  conPerfil?: boolean;
  quitarFiltro?: number;
  /** Lo que se mira sobre el mapa: su perfil, dentro o fuera (vista-perfil.ts), y cuántos se ven así. */
  vista: { modo: ModoVista | null; n: number };
  /** «← Volver a mis N deptos» y «Quitar filtros»: el mapa vuelve a su perfil. */
  alVolverPerfil: () => void;
  alVerLista: () => void;
  /** Un pin de los 3 mejores tocado en el mapa. */
  pinTres: { id: string; t: number } | null;
  /** El depto que la persona acaba de abrir (el análisis ya salió): la conversación se entera (asesoria/abrio.ts). */
  abrio?: { id: string; t: number } | null;
  /** «Ver este depto»: sin cuenta, la hoja de la cuenta; con cuenta, el depto. */
  alVerDepto: (r: { pin: PinMapa; asesoria: Record<string, unknown>; comunas: string[]; topeUF: number; resumen: string; motivo?: "aviso" }) => void;
  /** «Invertir con Franco» (las dos puertas, 04-dic-2026): sin cuenta, la hoja de la cuenta y después la de la firma; con cuenta, la
   *  hoja de la firma (lámina B), o directo a Mis deptos si ya firmó. */
  alInvertir: (r: { pin: PinMapa; asesoria: Record<string, unknown>; comunas: string[]; topeUF: number; resumen: string }) => void;
  /** Los deptos con la orden firmada (06-dic-2026): en sus tarjetas, «Ya está en Mis deptos» con enlace al depto. */
  misDeptos?: readonly string[];
  /** Firmó (la pantalla lo anotó en la pestaña): la conversación se entera (asesoria/abrio.ts › anotarFirmo). */
  firmo?: { id: string; t: number } | null;
  /** Cerró la hoja de la cuenta sin crearla: la conversación se entera y ofrece crearla o seguir mirando (el evento «cerro»). */
  cerroCuenta?: { id: string; motivo: "ver" | "aviso" | "invertir"; t: number } | null;
  /** Los análisis que le quedan a quien tiene cuenta (null: sin cuenta, con plan o sin dato). Franco lo dice al pedirle abrir un depto. */
  creditos?: number | null;
  alBurbuja?: (visible: boolean) => void;
  /** COMPARAR (tercera prueba del recorrido, 09-dic-2026): la comparación abierta en el mapa (solo los ids y sus condiciones; las cifras
   *  las recalcula el servidor) y cómo abrirla desde la conversación (ids vacíos: el mapa espera el primer depto). */
  comparando?: ComparandoChat | null;
  /** El mapa está comparando (eligiendo deptos o con la comparación abierta): el reloj quieto no trae el guion (cuarta prueba, punto 2). */
  comparandoActivo?: boolean;
  /** Devuelve false (o una promesa de false) si la pantalla no pudo abrir la comparación: la conversación lo dice (accion-pantalla.ts). */
  alComparar?: (ids: string[], agregar?: boolean) => void | boolean | Promise<boolean>;
  /** Apaga el modo comparar (la franja, los marcados y la comparación abierta): lo usa un pedido que no es comparar (tanda 7, punto 3). */
  alTerminarComparar?: () => void;
  alPlazoPerfil?: (plazo: number) => void;
  alFiltrar: (f: FiltroAsesoria | null) => void;
  /** «Limpia los filtros» (tanda 6): el mapa vuelve a todo Santiago, sin los filtros del menú. */
  alLimpiar?: () => void;
  alTapar?: (a: { abajo: number; derecha: number } | null) => void;
  alHoja?: (abierta: boolean) => void;
  alPerfilListo?: () => void;
  /** El perfil del chat, listo en el cierre (o null): la tarjeta del mapa abre con él la hoja 08 en vez de la hoja de registro. */
  alCuentaDeChat?: (r: { asesoria: Record<string, unknown>; comunas: string[]; topeUF: number; resumen: string } | null) => void;
}) {
  const posthog = usePostHog();
  const hojaRef = useRef<HTMLElement | null>(null);
  const hiloRef = useRef<HTMLDivElement>(null);
  const tapaRef = useRef<HTMLDivElement>(null);
  const [e, setE] = useState<EstadoAsesoria | null>(null);
  const [agregados, setAgregados] = useState<Agregados | null>(null);
  const [respuestas, setRespuestas] = useState<Record<number, RespuestaAporte>>({});
  const pedidas = useRef(new Set<number>());
  const [comunasMapa, setComunasMapa] = useState<DatosComunas | null>(null);
  const [marcasTramos, setMarcasTramos] = useState<Map<string, number> | null>(null);
  const pidioMarcas = useRef(false);
  const [extras, setExtras] = useState<Extra[]>([]);
  const idExtra = useRef(1);
  const [cambio, setCambio] = useState<{ antes: EstadoAsesoria; clave: ClaveChat } | null>(null);
  const [queCambiamos, setQueCambiamos] = useState(false);
  const [calculo, setCalculo] = useState(false);
  const [tres, setTres] = useState<string[] | null>(null);
  /** Franco mostró el mapa sin sus 3 («Verlos todos en el mapa», revisión visual del 05-dic-2026): la vista sale de los 3 y «Ver el
   *  mapa» no la reabre (los puntos se pueden tocar); los 3 siguen a un toque con «volver a tus 3». */
  const [fueraTres, setFueraTres] = useState(false);
  const [pidiendoTres, setPidiendoTres] = useState(false);
  const [activo, setActivo] = useState(0);
  // LA BASE DE LA CONVERSACIÓN (parte 2): la vista que armó Franco sobre el mapa (mostrar no cambia su perfil) y lo que está escribiendo.
  const [vistaFranco, setVistaFranco] = useState<Extract<Comando, { tipo: "mostrar" }> | null>(null);
  /** «Solo los que me alcanzan» del cartel (lámina 17b): esconde los grises de esta vista; una vista nueva los vuelve a mostrar. */
  const [sinGrises, setSinGrises] = useState(false);
  const textoConversa = useRef("");
  const [esPC, setEsPC] = useState(false);
  const [entradaVista, setEntradaVista] = useState(false);
  // EL AVISO DE COOKIES es fijo abajo: mientras se vea, lo de la asesoría sube lo que mide.
  const [abajo, setAbajo] = useState(0);
  useEffect(() => {
    let ro: ResizeObserver | null = null;
    const medir = () => {
      const el = document.querySelector<HTMLElement>('[data-cookies="aviso"]');
      setAbajo(el ? Math.round(el.getBoundingClientRect().height) : 0);
      if (el && !ro && typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(medir); ro.observe(el); }
      if (!el && ro) { ro.disconnect(); ro = null; }
    };
    medir();
    let previo: Element | null = document.querySelector('[data-cookies="aviso"]');
    let cuadro = 0;
    const revisar = () => {
      if (cuadro) return;
      cuadro = window.requestAnimationFrame(() => {
        cuadro = 0;
        const ahora = document.querySelector('[data-cookies="aviso"]');
        if (ahora === previo) return;
        previo = ahora;
        medir();
      });
    };
    const mo = new MutationObserver(revisar);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); ro?.disconnect(); if (cuadro) window.cancelAnimationFrame(cuadro); };
  }, []);
  useEffect(() => {
    const mq = window.matchMedia(MEDIA_PC);
    const ver = () => setEsPC(mq.matches);
    ver();
    mq.addEventListener("change", ver);
    return () => mq.removeEventListener("change", ver);
  }, []);

  const cambiar = useCallback((f: (x: EstadoAsesoria) => EstadoAsesoria) => {
    setE((x) => {
      const n = { ...f(x ?? ESTADO_INICIAL), cuenta: p.correo ? huellaCuenta(p.correo) : null };
      const s = { ...n, paso: pasoDe(n) };
      guardarEstado(almacen(), s);
      return s;
    });
    // La cuenta no cambia sin recargar la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El estado guardado de esta pestaña (después del primer pintado). Desde Mi perfil de inversión: `?asesoria=ajustar` (las respuestas
  // guardadas, con el chat abierto en el cierre) o `?asesoria=abrir` (el chat donde quedó). Se lee una vez y se saca de la dirección.
  const desdeRef = useRef<string | null | undefined>(undefined);
  /** El mensaje del tema que trajo una frase de Mi perfil (undefined = no leído; null = ninguno o ya dicho). */
  const temaRef = useRef<string | null | undefined>(undefined);
  // EL RITMO (punto 3): lo que ya estaba al restaurar se dibuja entero, sin «escribiendo»; solo lo nuevo sale con su pausa.
  const sembrar = useRef(false);
  useEffect(() => {
    const x = estadoParaCuenta(leerEstado(almacen()), p.correo ? huellaCuenta(p.correo) : null);
    if (!x) { almacen()?.removeItem(CLAVE_ESTADO); almacen()?.removeItem(CLAVE_HILO); }
    sembrar.current = !!x;
    const q = new URL(window.location.href);
    if (desdeRef.current === undefined) desdeRef.current = q.searchParams.get("asesoria");
    const desde = desdeRef.current;
    const ajustar = desde === PARAM_AJUSTE, tema = desde === PARAM_TEMA, abrir = desde === PARAM_ABRIR || tema;
    // Desde una frase de Mi perfil (parte D del paso 6): se abre como «abrir», y Franco plantea el tema con su plantilla, sin modelo.
    if (tema && temaRef.current === undefined) { let st: Storage | null = null; try { st = window.sessionStorage; } catch { st = null; } temaRef.current = tomarTema(st, Date.now())?.texto ?? null; }
    // Las dudas y los 3 mejores (v2.2, parte C): vuelven con el resto de la conversación. «Ajustar mis números» parte de nuevo.
    const h = x && !ajustar ? leerHilo(almacen(), x.cuenta ?? null) : null;
    if (h) {
      setExtras(h.extras as unknown as Extra[]);
      idExtra.current = Math.max(0, ...h.extras.map((y) => y.id)) + 1;
      setTres(h.tres);
    }
    if (ajustar || abrir) { q.searchParams.delete("asesoria"); window.history.replaceState(window.history.state, "", q.pathname + q.search + q.hash); }
    if (ajustar && !p.sinCuenta) {
      void fetch("/api/asesoria/perfil", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: Partial<EstadoAsesoria> | null) => {
        if (!d) { setE(x); return; }
        sembrar.current = true;
        cambiar(() => ({ ...ESTADO_INICIAL, ...d, aporte: d.aporteLibre ? ALTO_MAXIMO : d.aporte ?? 0, cerrada: false, eligiendo: null, vista: "chat", sinFiltro: false }));
      }).catch(() => setE(x));
      return;
    }
    const conDepto = q.searchParams.has("a");
    setE(abrir ? (x ? { ...x, cerrada: false, sinFiltro: false, vista: "chat" } : { ...ESTADO_INICIAL, vista: "chat" }) : x && conDepto ? { ...x, cerrada: true } : x);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const prueba = p.esPrueba;
  // La conversación con Franco sigue solo para los dispositivos de prueba: /api/asesoria/preguntar responde 404 a los demás. Sin ella no
  // se dibuja «Pregúntale a Franco» ni el modo «abc» del campo del monto (tier FRANCO-CONVERSA §9).
  const conCharla = prueba;
  // LA BASE DE LA CONVERSACIÓN (parte 2, 03-dic-2026): en los mismos dispositivos, el chat corre sobre la decisión del código
  // (/api/asesoria/conversar responde 404 a los demás). El guion de antes sigue igual para todos los otros.
  const conversa = conCharla;
  const router = useRouter();
  const cv = useConversacion({
    activa: conversa && e != null,
    escribiendo: () => textoConversa.current.trim().length > 0,
    alAcciones: (acciones, estado, mensajes, ev) => aplicarAcciones(acciones, estado, mensajes, ev),
    comparando: p.comparando ?? null,
    pausaQuieto: !!p.comparandoActivo,
  });
  const capture = useCallback((ev: string, props: Record<string, string | number | boolean>) => { posthog?.capture(ev, props); }, [posthog]);

  const visible: "nada" | "entrada" | "chica" | "abierta" = e ? (e.cerrada ? "chica" : "abierta") : p.lista && p.sinCuenta ? "entrada" : "nada";
  const vista = e?.vista ?? "chat";
  // FRANCO ES EL CÍRCULO (corrección del 9-dic, lámina 14): en el computador el panel está abierto con el chat, con los 3 que mostró o
  // eligiendo comunas; plegado, queda el círculo, como en el teléfono.
  const panelPC = esPC && (vista === "chat" || vista === "tres" || !!e?.eligiendo);
  const chatAbierto = visible === "abierta" && (panelPC || (!esPC && vista === "chat" && !(e?.eligiendo && vista !== "chat")));
  useEffect(() => {
    if (visible === "entrada" && !entradaVista) { setEntradaVista(true); capture(EVENTOS_ASESORIA.burbujaVista, propsBase(prueba)); }
  }, [visible, entradaVista, capture, prueba]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { p.alBurbuja?.(visible === "entrada"); }, [visible]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { p.alHoja?.(visible === "abierta" && !esPC && vista === "chat"); }, [visible, esPC, vista]);

  // La tasa y la UF: al abrir.
  useEffect(() => {
    if (visible !== "abierta" || agregados) return;
    let vivo = true;
    void fetch("/api/asesoria/agregados", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (vivo && d) setAgregados({ tasa: d.tasa, uf: d.uf }); }).catch(() => {});
    return () => { vivo = false; };
  }, [visible, agregados]);
  // Las comunas del mapa (para tocarlas al elegir en el mapa).
  useEffect(() => { if ((e?.eligiendo === "comunas" || cv.esperaMapa) && !comunasMapa) void cargarReferencias().then((r) => setComunasMapa(r.comunas)); }, [e?.eligiendo, cv.esperaMapa, comunasMapa]);

  // Quitar el filtro desde el botón Filtros (con el chat cerrado): el mapa vuelve entero hasta retomar.
  const quitarVisto = useRef(p.quitarFiltro ?? 0);
  useEffect(() => {
    if (!p.quitarFiltro || p.quitarFiltro === quitarVisto.current) return;
    quitarVisto.current = p.quitarFiltro;
    cambiar((x) => ({ ...x, sinFiltro: true }));
  }, [p.quitarFiltro, cambiar]);

  // ── LA CUENTA, en el navegador (la capacidad no sale de él) ──
  const numeros = e && numerosValidos(e.numeros) ? (e.numeros as Numeros) : null;
  const cap = useMemo(() => (numeros && agregados ? capacidad(numeros, { tasaPct: agregados.tasa, uf: agregados.uf }) : null), [numeros, agregados]);
  const plazo = (cap ? plazoDeMascara(cap.plazo) : numeros ? edadDeChip(numeros.edad).plazo : 30) as PlazoMascara;
  const k = e ? preguntaActual(e) : null;
  const enCierre = !!e && k === null && !cambio;
  const conResultado = !!e && numerosListos(e) && !cambio;
  const libre = e?.aporteLibre === true || e?.aporte === ALTO_MAXIMO;
  // Con un plazo menor a 30 años, «te alcanza» cuenta solo los Comprar a SU plazo (el alto más alto del aporte lo dice).
  const altoBase: Aporte | null = conResultado && plazo < 30 ? ALTO_MAXIMO : null;
  const aporteElegido: Aporte | null = e && e.aporte != null && !libre && k !== "plata" ? e.aporte : null;
  const altos = [altoBase, aporteElegido, enCierre ? 0 : null].filter((a): a is Aporte => a != null);
  useEffect(() => {
    const faltan = altos.filter((a) => !respuestas[a] && !pedidas.current.has(a));
    if (!faltan.length) return;
    const t = window.setTimeout(() => {
      for (const alto of faltan) {
        pedidas.current.add(alto);
        void fetch("/api/asesoria/aporte", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aporte: alto }) })
          .then(async (r) => {
            if (!r.ok) { pedidas.current.delete(alto); return; }
            const d = (await r.json()) as RespuestaAporte;
            setRespuestas((x) => ({ ...x, [alto]: d }));
          }).catch(() => { pedidas.current.delete(alto); });
      }
    }, 250);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [altos.join(","), respuestas]);
  // LA REGLA POR DEPTO: con 85 % o 90 %, cada depto con el tramo que el pie cubre (las marcas a 30 años).
  useEffect(() => {
    if (pidioMarcas.current || !cap || plazo !== 30 || cap.financiamiento <= 80) return;
    pidioMarcas.current = true;
    void fetch("/api/asesoria/tramos", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: { i: string[]; m: number[] } | null) => {
      if (d) setMarcasTramos(new Map(d.i.map((id, j) => [id, d.m[j]])));
      else pidioMarcas.current = false;
    }).catch(() => { pidioMarcas.current = false; });
  }, [cap, plazo]);
  const marcaDe = useCallback((id: string) => (plazo === 30 ? marcasTramos?.get(id) : undefined), [plazo, marcasTramos]);
  // Los que le alcanzan, en todo el universo (la tarjeta del resultado y los números de cada comuna).
  const alcanzan = useMemo((): PinMapa[] | null => {
    if (!cap || !conResultado || p.comprar.length === 0) return null;
    if (altoBase != null && !respuestas[altoBase]) return null;
    const base = altoBase != null ? idsDelPlazo(respuestas[altoBase], plazo) : null;
    return p.comprar.filter((x) => alcanzaDepto(x.precioUF, cap, marcaDe(x.avisoId)) && (!base || base.has(x.avisoId)));
  }, [cap, conResultado, p.comprar, altoBase, respuestas, plazo, marcaDe]);
  const enLugar = useMemo(() => {
    const d = e?.donde;
    if (!d || e?.eligiendo) return null;
    if (d.modo === "metro") return (x: PinMapa) => cercaDelMetro(x);
    return d.comunas.length ? (x: PinMapa) => d.comunas.includes(x.comuna) : null;
  }, [e?.donde, e?.eligiendo]);
  // Los que calzan: le alcanzan, en su lugar y con su plata al mes.
  const calzan = useMemo((): PinMapa[] | null => {
    if (!alcanzan) return null;
    const enSuLugar = enLugar ? alcanzan.filter(enLugar) : alcanzan;
    if (aporteElegido == null) return enSuLugar;
    const r = respuestas[aporteElegido];
    return r ? enSuLugar.filter((x) => idsDelPlazo(r, plazo).has(x.avisoId)) : null;
  }, [alcanzan, enLugar, aporteElegido, respuestas, plazo]);
  const solos = enCierre && calzan && respuestas[0] ? contarEn(calzan, idsDelPlazo(respuestas[0], plazo)) : null;
  // Los números de cada comuna sobre el mapa al elegir (lámina 04): los que le alcanzan en cada una.
  const porComuna = useMemo(() => {
    if (!alcanzan || e?.eligiendo !== "comunas") return null;
    const m: Record<string, number> = {};
    for (const x of alcanzan) m[x.comuna] = (m[x.comuna] ?? 0) + 1;
    return m;
  }, [alcanzan, e?.eligiendo]);
  const pinesTres = useMemo(() => (tres ?? []).map((id) => p.comprar.find((x) => x.avisoId === id)).filter((x): x is PinMapa => !!x), [tres, p.comprar]);
  const calle = useCalle(pinesTres.map((x) => x.avisoId));

  // ── EL FILTRO DEL MAPA ──
  const comunasElegidas = e?.donde && (e.donde.modo === "comunas" || e.donde.modo === "rinde") ? e.donde.comunas : [];
  const filtroQuitado = e?.sinFiltro === true && visible === "chica";
  // El número de cada comuna se ve ANTES de tocarla (punto 5): todas las comunas con deptos llevan su número; la elegida, en azul.
  const marcas: MarcasMapa | null = e?.eligiendo === "comunas" ? { todas: true, comunas: comunasElegidas, conteos: porComuna ?? undefined }
    : conResultado && comunasElegidas.length ? { todas: false, comunas: comunasElegidas } : null;
  const verTres = vista === "tres" && pinesTres.length > 0;
  const numerados = verTres ? pinesTres.map((x, i) => ({ id: x.avisoId, n: i + 1, activo: i === activo })) : null;
  const deMapa = e?.eligiendo ? alcanzan : calzan;
  // Lo que ocupa abajo sobre el mapa: solo la fila de los 3 o la barra de elegir comunas (la franja fija de la conversación ya no existe).
  const barra = visible === "abierta" && vista !== "chat" && (verTres || !!e?.eligiendo);
  // LA VISTA DE FRANCO (base de la conversación) manda sobre el filtro mientras exista, o mientras se miran los 3 que mostró.
  const conVistaFranco = conversa && visible === "abierta" && !e?.eligiendo && (!!vistaFranco || verTres);
  const grisesVista = vistaFranco?.grises?.length && !sinGrises ? vistaFranco.grises : null;
  const pieGuardado = conversa && typeof cv.estado?.perfil.pie?.valor === "number" ? (cv.estado.perfil.pie.valor as number) : null;
  const claveFiltro = conVistaFranco ? `franco|${vistaFranco?.n ?? "-"}|${vistaFranco?.ids[0] ?? ""}|${vistaFranco?.etiqueta ?? ""}|${grisesVista?.length ?? 0}|${vistaFranco?.topeUF ?? "-"}|${pieGuardado ?? "-"}|${JSON.stringify(numerados)}|${barra ? 1 : 0}`
    : visible !== "abierta" && visible !== "chica" ? "nada" : filtroQuitado || !conResultado || (visible === "chica" && !enCierre) ? "nada"
    : `${visible}|${deMapa ? deMapa.length : "-"}|${deMapa?.[0]?.avisoId ?? ""}|${JSON.stringify(marcas)}|${enCierre ? comunasDelPerfil(e?.donde).join() : "-"}|${JSON.stringify(numerados)}|${barra ? 1 : 0}`;
  useEffect(() => {
    if (claveFiltro === "nada") { p.alFiltrar(null); return; }
    if (conVistaFranco) {
      // El perfil como lente (tanda 6, lámina 17): los grises van en `ids` para que el mapa los dibuje (y se puedan tocar); `grises` los marca.
      const ids = new Set([...(vistaFranco?.ids ?? []), ...(verTres ? pinesTres.map((x) => x.avisoId) : []), ...(grisesVista ?? [])]);
      p.alFiltrar({ ids, marcas: null, perfil: null, numerados, barra, zona: vistaFranco?.lugar ?? null, zonas: vistaFranco?.zonas ?? null, grises: grisesVista ? new Set(grisesVista) : null,
        tope: vistaFranco?.topeUF != null ? { uf: vistaFranco.topeUF, pieUF: pieGuardado } : null });
      return;
    }
    p.alFiltrar({
      ids: e?.eligiendo === "comunas" ? new Set<string>() : deMapa ? new Set([...deMapa.map((x) => x.avisoId), ...(verTres ? pinesTres.map((x) => x.avisoId) : [])]) : null, marcas, quieto: e?.eligiendo === "comunas", cerrada: visible === "chica",
      perfil: enCierre ? { comunas: comunasDelPerfil(e?.donde) } : null, numerados, barra,
      encuadreEn: e?.eligiendo === "comunas" && alcanzan ? new Set(alcanzan.map((x) => x.avisoId)) : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveFiltro]);

  // Elegir en el mapa: tocar el mapa elige o quita una comuna.
  const ultimoToque = useRef<number>(0);
  useEffect(() => {
    if (!p.toque || p.toque.t === ultimoToque.current || e?.eligiendo !== "comunas") return;
    ultimoToque.current = p.toque.t;
    const c = comunaEn(p.toque.lat, p.toque.lng, comunasMapa);
    if (c) alternarComuna(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.toque]);
  // «Mueve el mapa a la zona que quieras» (base de la conversación): el toque en el mapa es la zona, la comuna donde cayó.
  const ultimoToqueConversa = useRef<number>(0);
  useEffect(() => {
    if (!conversa || !cv.esperaMapa || cv.enviando || !p.toque || p.toque.t === ultimoToqueConversa.current) return;
    ultimoToqueConversa.current = p.toque.t;
    const c = comunaEn(p.toque.lat, p.toque.lng, comunasMapa);
    if (c) void cv.enviar({ tipo: "mapa", lugar: c });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.toque]);
  // Un pin de los 3 mejores tocado en el mapa: su tarjeta.
  useEffect(() => {
    if (!p.pinTres || !tres) return;
    const i = tres.indexOf(p.pinTres.id);
    if (i >= 0) mostrarTarjeta(i);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.pinTres]);

  // ── EL PERFIL, CON CUENTA: se guarda en el cierre (sin salir del mapa), y otra vez si cambia algo ──
  const guardado = useRef<string | null>(null);
  useEffect(() => {
    if (!e || p.sinCuenta || !enCierre || !listoParaPerfil(e)) return;
    const pedido = JSON.stringify(pedidoPerfil(e));
    if (guardado.current === pedido) return;
    guardado.current = pedido;
    void fetch("/api/asesoria/perfil", { method: "POST", headers: { "Content-Type": "application/json" }, body: pedido })
      .then(async (r) => {
        if (!r.ok) { guardado.current = null; return; }
        const d = (await r.json()) as { tipo: string; tres: Array<{ id: string }>; plazo: number };
        olvidarPerfilInversion();
        p.alPerfilListo?.();
        p.alPlazoPerfil?.(d.plazo);
        capture(EVENTOS_ASESORIA.perfil, propsBase(prueba, { tipo: d.tipo }));
      }).catch(() => { guardado.current = null; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e, p.sinCuenta, enCierre]);

  // El perfil del chat para la tarjeta del mapa (la hoja 08 en vez de la hoja de registro), solo sin cuenta y en el cierre.
  const clavePerfilChat = e && p.sinCuenta && enCierre && listoParaPerfil(e) ? JSON.stringify([pedidoPerfil(e), cap?.topeUF ?? 0, comunasDelPerfil(e.donde).join()]) : "";
  useEffect(() => {
    if (!clavePerfilChat || !e) { p.alCuentaDeChat?.(null); return; }
    const comunas = comunasDelPerfil(e.donde).length ? comunasDelPerfil(e.donde).slice(0, 8) : comunasTop(calzan);
    p.alCuentaDeChat?.({ asesoria: pedidoPerfil(e), comunas, topeUF: cap?.topeUF ?? 0, resumen: resumenPerfil(e, cap?.topeUF ?? null) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clavePerfilChat]);

  // ── LO QUE TAPA sobre el mapa (para que el encuadre deje los pines a la vista) ──
  const alTaparRef = useRef(p.alTapar);
  alTaparRef.current = p.alTapar;
  const claveTapa = `${visible}|${vista}|${e?.eligiendo ?? ""}|${esPC ? 1 : 0}|${verTres ? 1 : 0}`;
  useEffect(() => {
    // La hoja y las barras son fijas (sin offsetParent): lo que tapan se mide contra la envoltura del mapa.
    const el = tapaRef.current, envoltura = el?.closest<HTMLElement>(".ex-mapa-wrap") ?? null;
    // Con el chat abierto en el teléfono el mapa queda detrás: no se encuadra en la franja de arriba.
    if (visible !== "abierta" || !el || !envoltura || (!esPC && chatAbierto)) { alTaparRef.current?.(null); return; }
    const medir = () => {
      const h = el.getBoundingClientRect(), w = envoltura.getBoundingClientRect();
      alTaparRef.current?.(esPC ? { abajo: 0, derecha: Math.round(w.right - h.left) } : { abajo: Math.round(w.bottom - h.top), derecha: 0 });
    };
    medir();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    ro?.observe(el);
    return () => { ro?.disconnect(); alTaparRef.current?.(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveTapa]);

  // CON EL TECLADO ABIERTO (láminas 02 y 02b): visualViewport dice cuánto tapa; la hoja deja ese lugar abajo y SOLO los mensajes se
  // achican. La última pregunta, el campo y «Enviar» quedan a la vista.
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    const hoja = hojaRef.current;
    if (!vv || !hoja || !chatAbierto) return;
    // Al abrir o cerrar el teclado, la conversación no salta (punto 10): queda anclada por abajo a lo que se veía —con el teclado
    // abierto, lo último de Franco sigue justo encima del campo; al cerrarlo, la misma vista, con más espacio arriba—.
    const quitarTeclado = () => { for (const v of ["--as-teclado", "--as-hoja-top", "--as-hoja-h"]) hoja.style.removeProperty(v); hoja.classList.remove("as-con-teclado"); };
    const hilo0 = hiloRef.current;
    let desdeAbajo = hilo0 ? hilo0.scrollHeight - hilo0.clientHeight - hilo0.scrollTop : 0;
    const anotar = () => { const h = hiloRef.current; if (h) desdeAbajo = Math.max(0, h.scrollHeight - h.clientHeight - h.scrollTop); };
    // EL TECLADO DEL IPHONE (tanda 6, B3): Safari no achica la página al abrir el teclado: la DESPLAZA (vv.offsetTop) y achica solo lo
    // que se ve. La hoja (fixed, top 76 px) quedaba con su parte de arriba fuera de la pantalla y se veía solo el campo, con «el borde de
    // una burbuja». Ahora la hoja se ajusta a lo que se ve: arriba donde empieza la vista (más un margen) y abajo donde termina.
    const ajustar = () => {
      const abierto = window.innerHeight - vv.height > TECLADO_MIN_PX;
      const tapa = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      if (abierto) {
        hoja.style.setProperty("--as-teclado", `${Math.round(tapa)}px`);
        hoja.style.setProperty("--as-hoja-top", `${Math.round(vv.offsetTop + HOJA_TOP_TECLADO_PX)}px`);
        hoja.style.setProperty("--as-hoja-h", `${Math.round(vv.height - HOJA_TOP_TECLADO_PX)}px`);
        hoja.classList.add("as-con-teclado");
      } else { quitarTeclado(); }
      const hilo = hiloRef.current;
      if (hilo) hilo.scrollTop = Math.max(0, hilo.scrollHeight - hilo.clientHeight - desdeAbajo);
    };
    hilo0?.addEventListener("scroll", anotar, { passive: true });
    ajustar();
    vv.addEventListener("resize", ajustar);
    vv.addEventListener("scroll", ajustar);
    return () => { vv.removeEventListener("resize", ajustar); vv.removeEventListener("scroll", ajustar); hilo0?.removeEventListener("scroll", anotar); quitarTeclado(); };
  }, [chatAbierto]);

  // ── EL HILO ──
  const items = useMemo(() => (e ? armarHilo(e, extras, cambio) : []), [e, extras, cambio]);
  // EL RITMO (punto 3): cada mensaje del guion (las preguntas, la vuelta, un error del monto) sale después de «Franco está escribiendo»,
  // con una pausa que crece con su largo (recorrido.ts › pausaDe). Mientras, no se dibuja nada después ni la forma de responder.
  const revelados = useRef(new Set<string>());
  const [, setTic] = useState(0);
  const tipeados = useRef(new Set<string>());
  if (sembrar.current && items.length) { sembrar.current = false; for (const it of items) { revelados.current.add(it.key); tipeados.current.add(it.key); } }
  const pausable = (it: ItemHilo): string | null => {
    if (it.tipo === "franco") return it.texto;
    if (it.tipo === "resultado") return K.resultado.alcanza;
    if (it.tipo === "cierre") return K.cierre.listo;
    if (it.tipo !== "extra") return null;
    const x = extras.find((y) => y.id === it.id);
    return x?.guion ? x.texto : null;
  };
  // LA ESCRITURA (v2.2, punto 1): pasada la pausa, el mensaje se escribe de a poco con el mismo ritmo para todo lo que dice Franco —el
  // guion, los acuses, los «Volvamos a» y sus respuestas— (recorrido.ts › duracionTipeo). Hasta terminar, nada se dibuja después.
  const escribible = (it: ItemHilo): string | null => {
    if (it.tipo === "franco") return it.texto;
    if (it.tipo !== "extra") return null;
    const x = extras.find((y) => y.id === it.id);
    return x && x.quien === "franco" && x.estado !== "escribiendo" ? x.texto : null;
  };
  const iPendiente = items.findIndex((it) => (pausable(it) != null && !revelados.current.has(it.key)) || (escribible(it) != null && !tipeados.current.has(it.key)));
  const pendiente = iPendiente >= 0 ? items[iPendiente] : null;
  const enPausa = !!pendiente && pausable(pendiente) != null && !revelados.current.has(pendiente.key);
  const tipeando = pendiente && !enPausa ? pendiente : null;
  const escribiendoGuion = pendiente != null;
  const itemsVisibles = iPendiente >= 0 ? items.slice(0, iPendiente + (enPausa ? 0 : 1)) : items;
  useEffect(() => {
    if (!pendiente || !enPausa) return;
    const t = window.setTimeout(() => { revelados.current.add(pendiente.key); setTic((n) => n + 1); }, pausaDe(pausable(pendiente) ?? ""));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendiente?.key, enPausa]);
  const terminarTipeo = useCallback((key: string) => { tipeados.current.add(key); setTic((n) => n + 1); }, []);
  const seguirAbajo = useCallback(() => { const h = hiloRef.current; if (h && alFondoRef.current) h.scrollTop = h.scrollHeight; }, []);
  // La conversación: cada mensaje nuevo, cada palabra y los puntos bajan el hilo, pero nunca tanto que el último mensaje de la persona se
  // salga por arriba mientras Franco contesta (punto 2): el tope es el borde de arriba de su burbuja.
  const progresoTurno = conversa ? cv.hilo.slice(-4).map((x) => { const v = cv.verMensaje(x.id); return `${x.id}${v.visible ? "v" : "o"}${v.palabras ?? "f"}`; }).join(",") : "";
  const ultimoHilo = cv.hilo[cv.hilo.length - 1];
  const ultimoConTres = conversa && ultimoHilo?.quien === "franco" && !!ultimoHilo.conTres;
  useLayoutEffect(() => {
    if (!conversa) return;
    const h = hiloRef.current;
    if (!h) return;
    const fondo = h.scrollHeight - h.clientHeight;
    const yo = cv.revelando ? Array.from(h.querySelectorAll<HTMLElement>('[data-asesoria="conversa-yo"]')).pop() : undefined;
    const arribaDe = (el: HTMLElement, margen: number) => el.getBoundingClientRect().top - h.getBoundingClientRect().top + h.scrollTop - margen;
    // Terminado el turno (segunda prueba de Fabrizio, 04-dic-2026, punto 6): las opciones aparecen abajo y el hilo se achica; lo que baja
    // el hilo es el PRINCIPIO de la respuesta de Franco (el primer mensaje después del de la persona), para que se lea entera sobre las
    // opciones. Si la respuesta no cabe, se ve desde su comienzo y no desde su final.
    const burbujas = Array.from(h.querySelectorAll<HTMLElement>('[data-asesoria="conversa-yo"], [data-asesoria="conversa-franco"], [data-asesoria="conversa-duda"], [data-asesoria="conversa-tarjeta"]'));
    const iYo = burbujas.map((x) => x.getAttribute("data-asesoria")).lastIndexOf("conversa-yo");
    const respuesta = !cv.revelando && iYo >= 0 ? burbujas[iYo + 1] : undefined;
    let tope = yo ? arribaDe(yo, 8) : respuesta ? arribaDe(respuesta, 8) : Infinity;
    // En el computador, cuando lo último que dijo Franco trajo los 3, el panel se ve desde el primero (no el final del hilo).
    const panel = esPC && ultimoConTres ? h.querySelector<HTMLElement>('[data-asesoria="tres-panel"]') : null;
    if (panel) tope = Math.min(tope, arribaDe(panel, 12));
    h.scrollTop = Math.max(0, Math.min(fondo, tope));
  }, [conversa, cv.hilo.length, cv.puntos, cv.revelando, progresoTurno, chatAbierto, esPC, ultimoConTres]);
  const escrito = (key: string, t: string) => (tipeando?.key === key ? <Tipeo texto={sinCortePct(t)} alAvanzar={seguirAbajo} alTerminar={() => terminarTipeo(key)} /> : sinCortePct(t));
  // Lo que no es del guion (la respuesta de la persona, la tarjeta, el cierre) se da por visto apenas se dibuja.
  for (const it of itemsVisibles) revelados.current.add(it.key);
  // AL SUBIR EN EL HILO las opciones de la pregunta pendiente no se ven (punto 1): se esconden pasados 80 px del final y vuelven a
  // menos de 24 px (con histéresis, para que no parpadeen). Se esconden sin cambiar de alto: así el hilo no salta.
  const [alFondo, setAlFondo] = useState(true);
  const alFondoRef = useRef(true);
  alFondoRef.current = alFondo;
  const alMoverHilo = () => {
    const h = hiloRef.current;
    if (!h) return;
    const d = h.scrollHeight - h.scrollTop - h.clientHeight;
    setAlFondo((ya) => (ya ? d < 80 : d < 24));
  };
  const ultimoTexto = extras.length ? extras[extras.length - 1].texto : "";
  // El último mensaje, siempre abajo a la vista (el hilo parte desde abajo, como un chat).
  useLayoutEffect(() => {
    const hilo = hiloRef.current;
    // Con la conversación, el hilo lo baja su propio efecto (el que cuida que el mensaje de la persona no salga de la vista).
    if (!hilo || conversa) return;
    // En el computador, al aparecer los 3 mejores, el panel muestra el primero (no el final del hilo).
    const tresPanel = esPC && verTres ? hilo.querySelector<HTMLElement>('[data-asesoria="tres-panel"]') : null;
    hilo.scrollTop = tresPanel ? tresPanel.offsetTop - hilo.offsetTop - 12 : hilo.scrollHeight;
  }, [itemsVisibles.length, escribiendoGuion, ultimoTexto, chatAbierto, verTres, calzan?.length, alcanzan?.length, esPC, conversa]);
  useEffect(() => {
    const hilo = hiloRef.current;
    if (!hilo || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (alFondoRef.current && !hilo.querySelector('[data-asesoria="tres-panel"]')) hilo.scrollTop = hilo.scrollHeight; });
    ro.observe(hilo);
    return () => ro.disconnect();
  }, [chatAbierto]);

  // Las dudas y los 3 mejores se guardan con la conversación (v2.2, parte C).
  useEffect(() => {
    if (!e) return;
    guardarHilo(almacen(), { cuenta: e.cuenta ?? null, extras, tres });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extras, tres, e?.cuenta, e == null]);

  // ── las acciones ──
  const anclaAhora = (x: EstadoAsesoria) => (cambio ? ANCLA_CAMBIO : respondidas(x).length);
  const sumar = (xs: Array<Omit<Extra, "id">>): number[] => {
    const ids = xs.map(() => idExtra.current++);
    setExtras((ys) => [...ys, ...xs.map((x, i) => ({ ...x, id: ids[i] }))]);
    return ids;
  };
  /** Después de responder en un cambio: si no queda nada por preguntar, el cambio termina (sus mensajes se van y el hilo se rearma). */
  const seguirCambio = (n: EstadoAsesoria) => {
    if (!cambio) return;
    const nk = preguntaActual(n);
    if (nk == null) { setCambio(null); setExtras((xs) => xs.filter((x) => !x.cambio)); return; }
    setCambio({ antes: cambio.antes, clave: nk });
  };
  const responderOpcion = (o: Opcion) => {
    if (!e) return;
    if (queCambiamos) { empezarCambio(o.id as ClaveChat); return; }
    if (enCierre) {
      if (o.id === "tres") { void pedirTres(); return; }
      if (o.id === "cambiar") {
        sumar([{ ancla: anclaAhora(e), pos: "antes", quien: "yo", texto: K.cierre.cambiar, cambio: true }, { ancla: anclaAhora(e), pos: "antes", quien: "franco", texto: K.cierre.queCambiamos, cambio: true, guion: true }]);
        setQueCambiamos(true);
      }
      return;
    }
    if (!k) return;
    const n = aplicarEleccion(e, k, o.id);
    capture(EVENTOS_ASESORIA.paso, propsPaso(pasoDe(e), k === "donde" ? (o.id === "mapa" ? "comunas" : o.id) : k === "experiencia" ? o.id : null, prueba));
    if (cambio) sumar([{ ancla: ANCLA_CAMBIO, pos: "tras", quien: "franco", texto: preguntaDe(k, e, { acuse: false }).texto, cambio: true }, { ancla: ANCLA_CAMBIO, pos: "tras", quien: "yo", texto: o.texto, cambio: true }]);
    // Elegir en el mapa o cerca del metro: en el teléfono el chat se pliega (lámina 04).
    cambiar(() => ({ ...n, vista: n.eligiendo && !esPC ? "mapa" : "chat" }));
    if (!n.eligiendo) seguirCambio(n);
  };
  const empezarCambio = (clave: ClaveChat) => {
    if (!e) return;
    setQueCambiamos(false);
    // Con otras respuestas, los 3 mejores de antes ya no valen: se vuelven a ofrecer.
    setTres(null);
    sumar([{ ancla: ANCLA_CAMBIO, pos: "tras", quien: "yo", texto: opcionesCambio(e).find((o) => o.id === clave)?.texto ?? "", cambio: true }]);
    setCambio({ antes: e, clave });
    cambiar((x) => ({ ...borrarRespuesta(x, clave), vista: "chat" }));
  };
  const responderMonto = (r: { valor: number; unidad: Unidad; texto: string; conPalabras: boolean }) => {
    if (!e || !k) return;
    // Lo que escribió la persona viaja tal cual: su burbuja lo muestra así, en su moneda (punto 2). La confirmación de un monto dicho
    // con palabras ya no es un mensaje aparte: es el acuse al comienzo de la pregunta siguiente (recorrido.ts › acuseDe).
    const res = aplicarMonto(e, k, r.valor, r.unidad, agregados?.uf ?? null, r.texto);
    if (!res.ok) {
      sumar([{ ancla: anclaAhora(e), pos: "antes", quien: "yo", texto: r.texto, cambio: !!cambio }, { ancla: anclaAhora(e), pos: "antes", quien: "franco", texto: res.error, cambio: !!cambio, guion: true }]);
      return;
    }
    capture(EVENTOS_ASESORIA.paso, propsPaso(pasoDe(e), null, prueba));
    if (cambio) sumar([{ ancla: ANCLA_CAMBIO, pos: "tras", quien: "franco", texto: preguntaDe(k, e, { acuse: false }).texto, cambio: true }, { ancla: ANCLA_CAMBIO, pos: "tras", quien: "yo", texto: r.texto, cambio: true }]);
    cambiar(() => res.e);
    seguirCambio(res.e);
  };
  const alternarComuna = (c: string) => cambiar((x) => {
    const ya = x.donde?.modo === "comunas" ? x.donde.comunas : [];
    const nuevas = ya.includes(c) ? ya.filter((y) => y !== c) : [...ya, c];
    return { ...x, donde: { modo: "comunas", comunas: nuevas } };
  });
  const listoEligiendo = () => {
    if (!e) return;
    const n: EstadoAsesoria = { ...e, eligiendo: null, vista: "chat" };
    if (cambio) sumar([{ ancla: ANCLA_CAMBIO, pos: "tras", quien: "franco", texto: preguntaDe("donde", e, { acuse: false }).texto, cambio: true }, { ancla: ANCLA_CAMBIO, pos: "tras", quien: "yo", texto: comunasElegidas.join(", ") || K.verMapa, cambio: true }]);
    cambiar(() => n);
    seguirCambio(n);
  };

  // «Muéstrame los 3 mejores»: los id que elegiría el perfil con las respuestas del chat (la ruta no devuelve cifras).
  const pedirTres = async () => {
    if (!e || pidiendoTres) return;
    setPidiendoTres(true);
    const ancla = anclaAhora(e);
    try {
      const r = await fetch("/api/asesoria/tres", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pedidoPerfil(e)) });
      if (r.status === 429) { sumar([{ ancla, pos: "antes", quien: "franco", texto: K.cierre.topeTres }]); return; }
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { ids: string[] };
      const ids = d.ids.filter((id) => p.comprar.some((x) => x.avisoId === id));
      capture(EVENTOS_ASESORIA.deptos, propsBase(prueba, { n: ids.length }));
      if (!ids.length) { sumar([{ ancla, pos: "antes", quien: "franco", texto: K.cierre.sinTres }]); return; }
      setTres(ids);
      setFueraTres(false);
      setActivo(0);
      cambiar((x) => ({ ...x, vista: "tres" }));
    } catch {
      sumar([{ ancla, pos: "antes", quien: "franco", texto: K.cierre.errorTres }]);
    } finally {
      setPidiendoTres(false);
    }
  };
  const filaTresRef = useRef<HTMLDivElement>(null);
  const mostrarTarjeta = (i: number) => {
    setActivo(i);
    const card = filaTresRef.current?.querySelectorAll<HTMLElement>('[data-asesoria="tres-tarjeta"]')[i];
    card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  };
  const alDeslizarTres = () => {
    const fila = filaTresRef.current;
    if (!fila) return;
    const cards = Array.from(fila.querySelectorAll<HTMLElement>('[data-asesoria="tres-tarjeta"]'));
    const x0 = fila.getBoundingClientRect().left;
    let mejor = 0, dist = Infinity;
    cards.forEach((c, i) => { const d = Math.abs(c.getBoundingClientRect().left - x0); if (d < dist) { dist = d; mejor = i; } });
    if (mejor !== activo) setActivo(mejor);
  };
  const verDepto = (pin: PinMapa) => {
    if (!e) return;
    capture(EVENTOS_ASESORIA.verDepto, propsBase(prueba, { con_cuenta: !p.sinCuenta }));
    // La conversación nueva (prueba de Fabrizio en el teléfono, 06-dic-2026): su búsqueda y su tope están en su estado, no en el del
    // guion; con el del guion iban comunas vacías y la hoja no podía pedir el código. Como «Invertir» y «Avísame»: la comuna del depto.
    if (conversa && cv.estado) { p.alVerDepto({ pin, asesoria: asesoriaDeConversacion(cv.estado), comunas: [pin.comuna], topeUF: cv.estado.tope?.uf ?? 0, resumen: resumenDeConversacion(cv.estado) }); return; }
    const comunas = comunasDelPerfil(e.donde).length ? comunasDelPerfil(e.donde).slice(0, 8) : comunasTop(calzan);
    p.alVerDepto({ pin, asesoria: pedidoPerfil(e), comunas, topeUF: cap?.topeUF ?? 0, resumen: resumenPerfil(e, cap?.topeUF ?? null) });
  };

  // LO QUE LA DECISIÓN LE PIDE AL MAPA (base de la conversación, parte 2; las acciones de la e1). Mostrar es inmediato y no cambia su
  // perfil; en el teléfono el chat se pliega a la barra. Los 3 van numerados. Lo que compromete (ver un depto, crear la cuenta) queda en un
  // botón que aprieta la persona: «abrir» uno solo lo deja activo entre sus 3, con su «Ver este depto».
  // LA BARRA PLEGADA (punto 3): si la persona escribió desde la barra con el chat plegado, la respuesta corta (un mensaje, dos líneas como
  // mucho) se queda en la barra; la larga, o de varios mensajes, abre el chat para leerla entera. La barra nunca muestra solo el retome.
  const desdeBarraRef = useRef(false);
  const medirBarra = useRef<((t: string) => number) | null>(null);
  const cabeLaRespuesta = (mensajes: readonly MensajeFranco[]): boolean => {
    if (typeof document === "undefined") return false;
    if (!medirBarra.current) {
      const ctx2d = document.createElement("canvas").getContext("2d");
      const fuente = getComputedStyle(document.body).fontFamily || "Inter, system-ui, sans-serif";
      if (ctx2d) ctx2d.font = `15px ${fuente}`;
      medirBarra.current = (t) => (ctx2d ? ctx2d.measureText(t).width : t.length * 8);
    }
    const ancho = (tapaRef.current?.querySelector<HTMLElement>(".as-barra-linea")?.clientWidth ?? window.innerWidth - 32) - 4;
    return cabeEnBarra(mensajes.map((m) => ({ tipo: m.tipo === "tarjeta" ? "tarjeta" : "texto", texto: m.texto })), ancho, medirBarra.current);
  };
  // EL TECLADO DEL TELÉFONO (punto 10): se cierra al tocar una opción, cuando Franco muestra opciones y cuando el chat se pliega al mapa.
  const cerrarTeclado = () => { const a = typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null; if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) a.blur(); };
  const aplicarAcciones = (acciones: readonly Comando[], estado: EstadoConversacion, mensajes: readonly MensajeFranco[] = [], ev?: Evento) => {
    // EL MODO COMPARAR NO SE QUEDA PUESTO (tanda 7, punto 3): un pedido de la persona (escrito o tocado) que no es comparar —un lugar, un
    // filtro, una pregunta— lo apaga. Comparar es lo que trae el comando «comparar» o lo que contesta sobre la comparación (el turno la
    // dejó como lo último: `cmpMapa.turno` es el de esta respuesta).
    const pedido = ev?.tipo === "dice" || ev?.tipo === "toca";
    const sobreComparar = acciones.some((c) => c.tipo === "comparar") || (estado.cmpMapa != null && estado.cmpMapa.turno === estado.turno);
    if (pedido && !sobreComparar && p.comparandoActivo) p.alTerminarComparar?.();
    // COMPARAR DOS COMUNAS (tanda 8, punto A8): igual que el modo comparar deptos, un pedido que no es de esta comparación la cierra en el
    // mapa y vuelve a lo de antes, salvo que el pedido traiga su propia vista.
    const sobreZonas = estado.cmpZonas != null && estado.cmpZonas.turno === estado.turno;
    if (pedido && !sobreZonas && vistaFranco?.zonas && !acciones.some((c) => c.tipo === "mostrar" || c.tipo === "limpiar" || c.tipo === "volver")) salirDeZonas();
    // La tarjeta del tope se ve: si vino en esta respuesta, en el teléfono la hoja queda en el chat (el mapa ya cambió detrás y queda a
    // un toque, «Ver el mapa»); si no, mostrar baja la hoja a la barra para que se vea el mapa.
    const conTarjeta = acciones.some((c) => c.tipo === "tarjeta_tope");
    const desdeBarra = !esPC && desdeBarraRef.current;
    const abrirParaLeer = desdeBarra && mensajes.length > 0 && !cabeLaRespuesta(mensajes);
    let pliega: "mapa" | "tres" | null = null;
    for (const c of acciones) {
      if (c.tipo === "mostrar") { if (c.zonas && !vistaFranco?.zonas) antesDeZonas.current = vistaFranco; setVistaFranco(c); setSinGrises(false); if (!esPC) pliega = conTarjeta || abrirParaLeer ? null : "mapa"; }
      // «Limpia los filtros» (tanda 6): sin la vista de Franco y sin los filtros del menú, todo Santiago.
      else if (c.tipo === "limpiar") { setVistaFranco(null); p.alLimpiar?.(); if (!esPC) pliega = abrirParaLeer ? null : "mapa"; }
      // Los 3 se ven en la vista «tres»: en el teléfono, las tarjetas sobre el mapa, y la respuesta ENTERA en la barra de encima (las
      // tarjetas son la respuesta: abrir el chat las taparía); en el computador, dentro del panel (como pedirTres).
      else if (c.tipo === "tres") { setTres(c.ids); setActivo(0); setFueraTres(false); pliega = "tres"; if (esPC) cambiar((x) => ({ ...x, vista: "tres" })); }
      // «Muéstrame todo», «saca la zona» (punto 4): lo mismo que «← Volver al mapa».
      else if (c.tipo === "volver") { setVistaFranco(null); if (!esPC) pliega = abrirParaLeer ? null : "mapa"; }
      // Uno de sus 3 queda activo, con su «Ver este depto» a la vista (abrirlo lo toca la persona, punto 7).
      else if (c.tipo === "activo") { const i = estado.mirando.tres.indexOf(c.id); if (i >= 0) mostrarTarjeta(i); }
      // «Quiero comparar deptos» (C): el mapa pasa al modo comparar (o abre la comparación de los nombrados) y la hoja se pliega.
      else if (c.tipo === "comparar") {
        // Lo que Franco anunció, la pantalla lo hace; si no pudo (un depto que no llegó), lo dice en la conversación (el identificador, punto 1).
        void Promise.resolve(p.alComparar?.(c.ids, c.agregar === true)).then((ok) => { if (ok === false) cv.decirLocal(CONVERSA_COPY.noAbriComparar); });
        if (!esPC) pliega = "mapa";
      }
      // «Invertir con Franco» tocado (las dos puertas): la pantalla abre la hoja (la cuenta primero, si no hay).
      else if (c.tipo === "hoja" && c.hoja === "firma" && c.id) {
        const pin = p.comprar.find((x) => x.avisoId === c.id);
        if (pin) p.alInvertir({ pin, asesoria: asesoriaDeConversacion(estado), comunas: [pin.comuna], topeUF: estado.tope?.uf ?? 0, resumen: resumenDeConversacion(estado) });
      }
      else if (c.tipo === "hoja" && c.hoja === "cuenta" && p.sinCuenta) {
        const deVista = vistaFranco ? p.comprar.find((x) => vistaFranco.ids.includes(x.avisoId)) : undefined;
        const pin = pinesTres[0] ?? deVista;
        if (pin) p.alVerDepto({ pin, asesoria: asesoriaDeConversacion(estado), comunas: [pin.comuna], topeUF: estado.tope?.uf ?? 0, resumen: resumenDeConversacion(estado), motivo: "aviso" });
      }
    }
    // Mostró el mapa sin volver a mostrar los 3: la vista sale de los 3 (si no, la tira tapa el mapa y los puntos no se tocan).
    if (acciones.some((c) => c.tipo === "mostrar") && !acciones.some((c) => c.tipo === "tres") && (tres?.length ?? 0) > 0) {
      setFueraTres(true);
      if (pliega === "tres") pliega = "mapa";
      cambiar((x) => (x.vista === "tres" ? { ...x, vista: "mapa" } : x));
    }
    // El estado ya no tiene sus 3 (cambió de zona, 05-dic-2026): los números salen del mapa y la vista vuelve a la zona.
    if (!estado.mirando.tres.length && !acciones.some((c) => c.tipo === "tres") && (tres?.length ?? 0) > 0) {
      setTres(null);
      if (pliega === "tres") pliega = "mapa";
      cambiar((x) => (x.vista === "tres" ? { ...x, vista: "mapa" } : x));
    }
    if (esPC) return;
    if (pliega) { cerrarTeclado(); cambiar((x) => ({ ...x, vista: pliega! })); }
    else if (abrirParaLeer || conTarjeta) cambiar((x) => ({ ...x, vista: "chat" }));
  };
  const volverDeVistaFranco = () => setVistaFranco(null);
  // La X del cartel de las dos comunas (lámina 18a) sale de la comparación y vuelve a lo que el mapa mostraba antes.
  const antesDeZonas = useRef<Extract<Comando, { tipo: "mostrar" }> | null>(null);
  const salirDeZonas = () => { setVistaFranco(antesDeZonas.current); antesDeZonas.current = null; };

  // ── FRANCO CONVERSA: «Pregúntale a Franco». UN SOLO HILO, UN TURNO A LA VEZ (punto 1): mientras la duda está abierta el guion espera
  // (sin opciones ni campo del monto: solo el campo neutro). Se cierra cuando la respuesta llega entera, no termina en una pregunta
  // a la persona y no trae opciones (recorrido.ts › dudaCerrada), o si falla. Al cerrarse, Franco vuelve a la pregunta pendiente en
  // un mensaje propio (recorrido.ts › reencauce) y recién entonces vuelve la forma de responder.
  const eRef = useRef(e);
  eRef.current = e;
  const cambioRef = useRef(cambio);
  cambioRef.current = cambio;
  const queCambiamosRef = useRef(queCambiamos);
  queCambiamosRef.current = queCambiamos;
  const [vueltas, setVueltas] = useState(0);
  const cerrarDuda = () => {
    const ahora = eRef.current;
    if (!ahora) return;
    const kk = preguntaActual(ahora);
    const enCambio = !!cambioRef.current;
    const texto = queCambiamosRef.current ? K.cierre.queCambiamos : kk ? reencauce(kk, ahora) : null;
    setExtras((xs) => xs.map((x) => (x.charla ? { ...x, cerrada: true } : x)));
    if (texto) sumar([{ ancla: enCambio ? ANCLA_CAMBIO : respondidas(ahora).length, pos: "antes", quien: "franco", texto, cambio: enCambio, guion: true }]);
    setVueltas((v) => v + 1);
  };
  const preguntar = async (q: string) => {
    if (!e) return;
    const ancla = anclaAhora(e);
    const [, id] = sumar([{ ancla, pos: "antes", quien: "yo", texto: q, cambio: !!cambio, charla: true }, { ancla, pos: "antes", quien: "franco", texto: "", estado: "escribiendo", cambio: !!cambio, charla: true }]);
    if (!esPC && vista !== "chat") cambiar((x) => ({ ...x, vista: "chat" }));
    const poner = (texto: string, estado: Extra["estado"], fin?: Partial<Extra>) => setExtras((xs) => xs.map((x) => (x.id === id ? { ...x, texto, estado, ...(fin ?? {}) } : x)));
    const charla = extras.filter((x) => x.quien === "franco" && x.estado === "listo");
    const hechas = extras.filter((x) => x.quien === "franco" && x.vuelta).map((x) => x.vuelta);
    const historial = extras.flatMap((x, i) => (x.quien === "yo" && extras[i + 1]?.quien === "franco" && extras[i + 1]?.estado === "listo" ? [{ q: x.texto, a: extras[i + 1].texto }] : [])).slice(-4);
    const corte = new AbortController();
    const reloj = window.setTimeout(() => corte.abort(), LIMITE_MS + 1000);
    try {
      // La cifra de su tarjeta (v2.1, punto 12): con ella el chat dice los mismos deptos que la persona ve en el cierre.
      const tarjeta = enCierre && calzan ? { n: calzan.length, lugar: lugarDelPerfil(e.donde) } : null;
      const r = await fetch("/api/asesoria/preguntar", { method: "POST", headers: { "Content-Type": "application/json" }, signal: corte.signal,
        body: JSON.stringify({ pregunta: q, paso: pasoDe(e), numeros: e.numeros, aporte: e.aporte, aporteLibre: libre, comunas: e.donde?.comunas ?? [], experiencia: e.experiencia ?? null, objetivo: e.objetivo ?? null, hechas, historial, vistas: charla.length, tarjeta }) });
      if (r.status === 429) { poner(C.charla.tope, "error"); cerrarDuda(); return; }
      if (!r.ok || !r.body) throw new Error(String(r.status));
      const lector = r.body.getReader(); const dec = new TextDecoder(); let buf = ""; let listo = false;
      for (;;) {
        const { value, done } = await lector.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let j: number;
        while ((j = buf.indexOf("\n")) >= 0) {
          const linea = buf.slice(0, j); buf = buf.slice(j + 1);
          if (!linea.trim()) continue;
          const m = JSON.parse(linea) as { t: string; texto?: string; visible?: string; pregunta?: string | null; contacto?: boolean; opciones?: string[] };
          // UNA SOLA RESPUESTA (v2.2, punto 2): lo transmitido no se muestra (puede ser una versión que después se reemplaza); sigue
          // «Franco está escribiendo» hasta el texto final, y ése se escribe de a poco como el guion.
          const final = muestraDelTurno(m);
          if (final != null) {
            poner(final, "listo", { vuelta: m.pregunta ?? null, contacto: !!m.contacto, opciones: m.opciones ?? [] });
            listo = true;
            if (dudaCerrada({ texto: final, opciones: m.opciones ?? [] })) cerrarDuda();
          }
          else if (m.t === "error") throw new Error("turno");
        }
      }
      if (!listo) throw new Error("sin fin");
    } catch {
      poner(C.charla.noPude, "error");
      cerrarDuda();
    } finally {
      window.clearTimeout(reloj);
    }
  };
  const ocupado = extras.some((x) => x.estado === "escribiendo") || tipeando != null;
  const enCharla = extras.some((x) => x.charla && x.quien === "franco" && !x.cerrada);

  const partir = () => { cambiar(() => ({ ...ESTADO_INICIAL, vista: "chat" })); capture(EVENTOS_ASESORIA.abierta, propsBase(prueba)); };
  // «Empezar» de la bienvenida (05-dic-2026, punto 12): con la conversación, parte el guion de una (sin un segundo «Empezar» en el chat).
  const partirYEmpezar = () => { partir(); if (conversa) cv.empezarSiVacia({ creditos: p.sinCuenta ? null : p.creditos ?? null }); };
  const cerrarEntrada = () => { cambiar(() => ({ ...ESTADO_INICIAL, cerrada: true })); capture(EVENTOS_ASESORIA.cerrada, propsBase(prueba, { paso: "burbuja" })); };
  const retomar = () => { cambiar((x) => ({ ...x, cerrada: false, sinFiltro: false, vista: "chat" })); capture(EVENTOS_ASESORIA.retomada, propsBase(prueba, { paso: e?.paso ?? "gancho" })); };
  // En el computador, plegar deja el círculo (los 3 viven en el panel); en el teléfono, vuelve a los 3 si los estaba mirando.
  const plegar = () => cambiar((x) => ({ ...x, vista: !esPC && tres && !fueraTres ? "tres" : "mapa" }));
  const abrirChat = () => cambiar((x) => ({ ...x, vista: "chat" }));
  // Con el chat plegado (v2.2, punto 3): tocar la barra fuera de sus botones y campos lo abre.
  const tocarBarra = (ev: React.MouseEvent) => { if (!(ev.target as HTMLElement).closest("button, input, a, form")) abrirChat(); };

  // Cuando Franco muestra opciones, el teclado se cierra solo (punto 10), salvo que la persona esté a mitad de escribir.
  const hayOpciones = conversa && !cv.revelando && (cv.opciones.length > 0);
  useEffect(() => {
    if (esPC || !hayOpciones) return;
    const a = document.activeElement as HTMLInputElement | null;
    if (a && a.tagName === "INPUT" && !a.value) a.blur();
  }, [esPC, hayOpciones]);
  // Tocar fuera del campo cierra el teclado (punto 10). Los botones y enlaces quedan fuera: hacen lo suyo (una opción ya lo cierra) y
  // cerrar el teclado en el pointerdown corre la pantalla antes del clic.
  useEffect(() => {
    if (esPC || !conversa) return;
    const alTocar = (ev: PointerEvent) => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || (a.tagName !== "INPUT" && a.tagName !== "TEXTAREA")) return;
      const t = ev.target as Element | null;
      if (t && t.closest("input, textarea, button, a, label, [role=button], .as-compositor")) return;
      a.blur();
    };
    document.addEventListener("pointerdown", alTocar, true);
    return () => document.removeEventListener("pointerdown", alTocar, true);
  }, [esPC, conversa]);
  // Cuando el chat se pliega para mostrar el mapa, el teclado se cierra (punto 10).
  useEffect(() => { if (!esPC && vista !== "chat") cerrarTeclado(); }, [esPC, vista]);
  // EL DEPTO ABIERTO (revisión del preview, 04-dic, punto 3): cuando la pantalla anotó que la persona abrió un depto, la conversación recibe
  // el evento «abrio» y Franco ofrece «Quiero avanzar con este». El aviso se borra recién con la respuesta guardada; si la página se fue al
  // informe antes, sale al volver al mapa. Uno a la vez.
  const abrioEnVuelo = useRef<string | null>(null);
  useEffect(() => {
    if (!conversa || !cv.estado || cv.enviando || abrioEnVuelo.current) return;
    // Primero la firma (las dos puertas): Franco dice lo de Mis deptos; el «abrio» del mismo depto espera su turno.
    const f = leerFirmo(almacen());
    if (f) {
      abrioEnVuelo.current = f.id;
      desdeBarraRef.current = !esPC && vista !== "chat";
      void cv.enviar({ tipo: "firma", id: f.id, sumado: f.sumado }, { creditos: p.sinCuenta ? null : p.creditos ?? null }).then((ok) => { if (ok) borrarFirmo(almacen(), f.id); abrioEnVuelo.current = null; });
      return;
    }
    const id = leerAbrio(almacen());
    if (!id) return;
    abrioEnVuelo.current = id;
    desdeBarraRef.current = !esPC && vista !== "chat";
    void cv.enviar({ tipo: "abrio", id }, { creditos: p.sinCuenta ? null : p.creditos ?? null }).then((ok) => { if (ok) borrarAbrio(almacen(), id); abrioEnVuelo.current = null; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversa, cv.estado, cv.enviando, p.abrio, p.firmo]);
  // A (tercera prueba del recorrido): la comparación que se abre en el mapa queda en la conversación, una vez por comparación. Cuarta
  // prueba: abrirla y volver no agrega nada (si sus deptos ya tienen bloque en el hilo, no se manda), y se guarda aunque la conversación
  // no haya empezado: queda pendiente (también si recarga) y se manda apenas la conversación está lista.
  const claveCmp = p.comparando && p.comparando.ids.length >= 2 ? `${p.comparando.ids.join(",")}|${p.comparando.pie}|${p.comparando.plazo}|${p.comparando.negociar}|${p.comparando.str}|${p.comparando.tasa ?? ""}` : null;
  const cmpVisto = useRef<string | null>(null);
  const mandarCmp = useCallback((c: ComparandoChat) => {
    if (bloqueCmpEnHilo(cv.hilo, c.ids)) return;
    void cv.enviar({ tipo: "comparo" }, { creditos: p.sinCuenta ? null : p.creditos ?? null, comparando: c });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cv.hilo, cv.enviar, p.sinCuenta, p.creditos]);
  useEffect(() => {
    if (!claveCmp || !p.comparando) { cmpVisto.current = null; return; }
    if (claveCmp === cmpVisto.current || !conversa) return;
    cmpVisto.current = claveCmp;
    if (!cv.listo || cv.enviando) { guardarCmpPendiente(almacen(), p.comparando); return; }
    mandarCmp(p.comparando);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversa, cv.listo, claveCmp]);
  // EL TEMA DE MI PERFIL (parte D del paso 6, 18-dic-2026): con la conversación lista, Franco lo plantea con la plantilla que trajo la
  // frase, sin pasar por el servidor ni por el modelo. El modelo entra recién cuando la persona escribe (y lee este mensaje como contexto).
  useEffect(() => {
    if (!conversa || !cv.listo || cv.enviando || !temaRef.current) return;
    const texto = temaRef.current;
    temaRef.current = null;
    cv.decirLocal(texto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversa, cv.listo, cv.enviando]);
  // La pendiente sale cuando la conversación está lista y libre (una vez: se borra al mandarla).
  useEffect(() => {
    if (!conversa || !cv.listo || cv.enviando) return;
    const c = leerCmpPendiente(almacen());
    if (!c) return;
    borrarCmpPendiente(almacen());
    mandarCmp(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversa, cv.listo, cv.enviando]);
  // Cerró la hoja de la cuenta sin crearla: una vez por cierre (el `t`), cuando la conversación está libre.
  const cerroVisto = useRef(0);
  useEffect(() => {
    const c = p.cerroCuenta;
    if (!c || c.t <= cerroVisto.current || !conversa || !cv.estado || cv.enviando) return;
    cerroVisto.current = c.t;
    desdeBarraRef.current = !esPC && vista !== "chat";
    void cv.enviar({ tipo: "cerro", hoja: "cuenta", id: c.id, motivo: c.motivo }, { creditos: p.sinCuenta ? null : p.creditos ?? null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversa, cv.estado, cv.enviando, p.cerroCuenta]);

  // ── FRANCO ES EL CÍRCULO (corrección del 9-dic a mediodía, lámina 14) ──
  // En el mapa, Franco es el botón redondo de abajo a la derecha, igual que en el informe: de vez en cuando se extiende con una frase (la
  // última de Franco, la pregunta pendiente o, sin perfil, «¿Te digo cuáles te alcanzan?») y la conversación completa se abre al tocarlo.
  // La franja fija con la pregunta, sus botones y el campo salió: ocupaba un cuarto de la pantalla y tapaba lo del mapa (la tira de
  // comparar, en la prueba de Fabrizio en su teléfono). Quedan abajo solo la fila de los 3 y la barra de elegir comunas, que son tareas.
  const plegadoAhora = visible !== "abierta" || (esPC ? !panelPC : vista !== "chat");
  const preguntaB: PreguntaChat | null = e && k && !queCambiamos ? preguntaDe(k, e) : null;
  const modoB = p.vista.modo ?? "perfil";
  const ofrecerB = enCierre && modoB !== "fuera" && !!calzan && calzan.length > 0 && tres == null;
  const ultimoB = conversa ? [...cv.hilo].reverse().find((x): x is Extract<typeof x, { quien: "franco" }> => x.quien === "franco" && (x.m.tipo === "texto" || x.m.tipo === "comparacion_mapa")) : undefined;
  // Sin empezar (sin estado, o el pop-up de bienvenida cerrado sin partir) y sin perfil: la invitación de la lámina 14.
  const sinEmpezar = !e || (e.cerrada && e.paso === "gancho");
  const textoBurbuja: string | null = sinEmpezar ? (visible !== "entrada" && !p.conPerfil ? CIRCULO_COPY.invita : null)
    : visible === "chica" ? null
    : conversa ? (cv.puntos ? null : ultimoB && (ultimoB.m.tipo === "texto" || ultimoB.m.tipo === "comparacion_mapa") ? ultimoB.m.texto : vistaFranco ? `${lineaMostrar(vistaFranco.n, vistaFranco.etiqueta)} ${VISTA_FRANCO_COPY.pregunta}` : CONVERSA_COPY.inicio)
    : verTres ? VISTA_COPY.tresLinea
    : enCierre ? (modoB === "fuera" ? VISTA_COPY.fueraLinea : ofrecerB ? VISTA_COPY.ofrecerTres : VISTA_COPY.tocaDepto) : preguntaB?.texto ?? null;
  // Se extiende cuando la frase cambia y se recoge sola a los CIRCULO_MS; sin perfil, la invitación espera un poco y sale una vez por pestaña.
  // El reloj es el de CirculoFranco (parte D del paso 6, 18-dic-2026: sacado de acá sin cambiar el mapa).
  const invitaB = textoBurbuja === CIRCULO_COPY.invita;
  const [burbujaLarga, setBurbuja] = useBurbujaCirculo(textoBurbuja, plegadoAhora && !p.tapado, invitaB ? { esperaMs: CIRCULO_INVITA_MS, claveUnaVez: CLAVE_INVITA } : null);
  // Con la conversación, la burbuja corta y entera (tanda 6, B4): el motivo lo dice el cartel.
  const burbuja = burbujaLarga && (conversa ? fraseBurbuja(burbujaLarga) : fraseCorta(burbujaLarga));
  // Escape cierra la conversación abierta (queda el círculo). Un diálogo interno que lo atrapa antes (el cálculo) lo detiene.
  const plegarRef = useRef<() => void>(() => {});
  plegarRef.current = plegar;
  // F (09-dic-2026): en el teléfono, arrastrar hacia abajo la barrita o la cabecera de la hoja la cierra (queda el círculo), y mientras
  // está abierta, tirar hacia abajo no recarga la página (src/components/hoja/arrastre.ts).
  const zonaArrastre = useArrastrarParaCerrar({ hoja: hojaRef, alCerrar: () => plegarRef.current(), activo: chatAbierto && !esPC });
  useEffect(() => {
    if (!chatAbierto) return;
    const esc = (ev: KeyboardEvent) => { if (ev.key === "Escape") plegarRef.current(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [chatAbierto]);
  const abrirCirculo = () => { setBurbuja(null); if (!e) partir(); else if (visible === "chica") retomar(); else abrirChat(); };

  // EL BOTÓN DE FRANCO: redondo, abajo a la derecha. Abre la conversación (o la empieza).
  const fab = !p.tapado && (
    <BotonCirculo clase="as-raiz as-fab ph-no-capture" etiqueta={MI_PERFIL_COPY.abrirChat} onClick={abrirCirculo} datos={{ "data-asesoria": "fab" }} estilo={{ ["--as-abajo" as string]: `${abajo}px` }} colorMarca="#FFFFFF" />
  );
  const burbujaEl = !p.tapado && burbuja && (
    <BurbujaCirculo clase="as-raiz as-burbuja ph-no-capture" onClick={abrirCirculo} datos={{ "data-asesoria": "burbuja" }} estilo={{ ["--as-abajo" as string]: `${abajo}px` }}>{textoBurbujaFranco(burbuja)}</BurbujaCirculo>
  );
  if (visible === "nada" || visible === "chica" || !e) {
    if (visible === "entrada") {
      // ── 01 · LA ENTRADA ──
      const E = K.entrada;
      return (
        <div className="as-raiz as-entrada-velo ph-no-capture" data-asesoria="entrada">
          <section className="as-entrada" role="dialog" aria-modal="true" aria-labelledby="as-entrada-t">
            <div className="as-entrada-banda">
              <span className="as-entrada-marca">{E.marca}</span>
              <h2 id="as-entrada-t" className="as-entrada-t">{E.titulo}</h2>
            </div>
            <div className="as-entrada-cuerpo">
              <p className="as-entrada-c">{E.cuerpo}</p>
              <button type="button" className="as-principal as-alto52" onClick={partirYEmpezar} data-asesoria="empezar">{E.empezar}</button>
              <button type="button" className="as-texto-azul" onClick={cerrarEntrada} data-asesoria="entrada-mapa">{E.verMapa}</button>
            </div>
          </section>
        </div>
      );
    }
    return <>{fab}{burbujaEl}</>;
  }

  // ── LO QUE SE RESPONDE ABAJO: una forma por pregunta ──
  const pregunta: PreguntaChat | null = k && !queCambiamos ? preguntaDe(k, e) : null;
  const opcionesFila: { ops: readonly Opcion[]; primeraNegra: boolean } | null = queCambiamos ? { ops: opcionesCambio(e), primeraNegra: false }
    : enCierre ? { ops: opcionesCierre({ hayDeptos: !!calzan && calzan.length > 0, tresVistos: tres != null }), primeraNegra: false }
    : pregunta?.forma === "elegir" ? { ops: pregunta.opciones ?? [], primeraNegra: true } : null;
  const eligiendoAqui = !!e.eligiendo && esPC;
  // UN TURNO A LA VEZ: con la duda abierta, solo el campo neutro («Pregúntale a Franco», teclado de letras); mientras Franco escribe una
  // pregunta del guion, nada. Al volver a una pregunta de monto, el campo nace de nuevo en modo numérico (la llave cambia con cada vuelta).
  const ocultarOpciones = !alFondo;
  // LA CONVERSACIÓN (base, parte 2): las opciones de la decisión (la primera, la principal) y el campo libre.
  // Cuarta prueba, punto 6: si la conversación empezó con una comparación (la persona todavía no dijo ni tocó nada), «Empezar» sigue ahí.
  const sinGuionAun = !cv.hilo.some((x) => x.quien === "yo") && cv.opciones.length === 0 && !cv.campo;
  const opsConversa = (!cv.estado && cv.hilo.length === 0) || (!!cv.estado && sinGuionAun) ? [{ id: "empezar", texto: CONVERSA_COPY.empezar }] : cv.opciones;
  const enviarConversa = (ev: Evento) => {
    desdeBarraRef.current = !esPC && vista !== "chat";
    return cv.enviar(ev, { creditos: p.sinCuenta ? null : p.creditos ?? null });
  };
  // «Ver este depto» (punto 7): abrir gasta un análisis, así que el botón lo abre la PANTALLA (la hoja de la cuenta o el pop-up que cobra),
  // nunca la conversación. Tocar una opción cierra el teclado (punto 10).
  const tocarConversa = (o: Opcion) => {
    if (cv.enviando) return;
    cerrarTeclado();
    if (o.id.startsWith("ver:")) { const pin = p.comprar.find((x) => x.avisoId === o.id.slice(4)); if (pin) { verDepto(pin); return; } }
    // «Crear mi cuenta» y «Ver Mis deptos» (Familia 2 y el arreglo de la hoja, 04-dic-2026): los abre la pantalla, como «Ver este depto».
    // La firma vuelve a la hoja de invertir (pide la cuenta primero); ver un depto, a su hoja; el aviso, a la cuenta con su motivo.
    const cta = o.id.match(/^cuenta:(firma|ver):(.+)$/);
    if (cta) {
      const pin = p.comprar.find((x) => x.avisoId === cta[2]);
      if (pin && cta[1] === "ver") { verDepto(pin); return; }
      if (pin && cv.estado) { p.alInvertir({ pin, asesoria: asesoriaDeConversacion(cv.estado), comunas: [pin.comuna], topeUF: cv.estado.tope?.uf ?? 0, resumen: cv.estado ? resumenDeConversacion(cv.estado) : "" }); return; }
    }
    if (o.id === "cuenta:aviso" && p.sinCuenta && e) {
      const pin = pinesTres[0] ?? p.comprar[0];
      if (pin) { p.alVerDepto({ pin, asesoria: cv.estado ? asesoriaDeConversacion(cv.estado) : pedidoPerfil(e), comunas: [pin.comuna], topeUF: cv.estado?.tope?.uf ?? 0, resumen: cv.estado ? resumenDeConversacion(cv.estado) : "", motivo: "aviso" }); return; }
    }
    if (o.id === "mis_deptos") { router.push("/invierte"); return; }
    // G2 (parte 4): «Volver a él», al depto donde quedó la conversación (su informe o su página en Mis deptos).
    if (o.id === OPC_VOLVER_DEPTO) { const h = cv.estado?.vueltaDepto ? hrefVuelta(cv.estado.vueltaDepto.clave) : null; if (h) router.push(h); return; }
    void enviarConversa(o.id === "empezar" && (!cv.estado || sinGuionAun) ? { tipo: "empezar" } : { tipo: "toca", id: o.id });
  };
  const decirConversa = (t: string, guiado?: boolean) => { if (!cv.enviando) void enviarConversa({ tipo: "dice", texto: t, ...(guiado ? { guiado: true } : {}) }); };
  // Las opciones aparecen cuando termina el texto (punto 2); el campo del monto, también. Con opciones, el teclado no se abre solo.
  // Las dos puertas, una vez (punto 2 del 06-dic-2026): en el computador la tarjeta de los 3 trae «Ver este depto» e «Invertir con
  // Franco»; en el teléfono, la tarjeta compacta trae «Ver este depto». Lo que la tarjeta ya muestra no se repite bajo el mensaje.
  const opsVisibles = cv.revelando ? [] : sinPuertasRepetidas(opsConversa, {
    conPuertas: verTres && conversa ? pinesTres.map((x) => x.avisoId) : [],
    conVer: [],
  });
  const campoVisible = cv.revelando ? null : cv.campo;
  // Las sugerencias, solo cuando Franco no espera respuesta: sin opciones ni campo en pantalla (sugerencias.ts).
  // Con «Empezar» como única opción (la conversación empezó con una comparación), las preguntas de la comparación salen igual.
  const soloEmpezar = opsVisibles.length > 0 && opsVisibles.every((o) => o.id === "empezar");
  const sugsVisibles = conversa && !cv.revelando && !cv.enviando && ((opsVisibles.length === 0 || soloEmpezar) && !campoVisible) ? cv.sugerencias : [];
  const enfocarMonto = !cv.revelando && opsVisibles.length === 0 && !!campoVisible && !!MONTO_GUIADO[campoVisible];
  const compositorConversa = (
    <>
      {opsVisibles.length > 0 && <FilaOpciones ops={opsVisibles} primeraNegra alElegir={tocarConversa} oculta={ocultarOpciones} />}
      <CampoConversa campo={campoVisible} ocupado={cv.enviando} alEnviar={decirConversa} refTexto={textoConversa} enfocar={enfocarMonto && chatAbierto} />
    </>
  );
  const compositor = conversa && !eligiendoAqui ? compositorConversa : eligiendoAqui ? <Plegado e={e} alQuitar={alternarComuna} alListo={listoEligiendo} />
    : enCharla ? <>{conCharla && <CampoDuda ocupado={ocupado} alPreguntar={(q) => void preguntar(q)} />}</>
    : escribiendoGuion ? null : pregunta && pregunta.forma === "monto" ? <CampoMonto key={`${pregunta.clave}${cambio ? "-c" : ""}-${vueltas}`} pregunta={pregunta} ocupado={ocupado} alMonto={responderMonto} alDuda={conCharla ? (q) => void preguntar(q) : undefined} />
    : <>{opcionesFila && <FilaOpciones ops={opcionesFila.ops} primeraNegra={opcionesFila.primeraNegra} alElegir={responderOpcion} oculta={ocultarOpciones} />}{conCharla && <CampoDuda ocupado={ocupado} alPreguntar={(q) => void preguntar(q)} />}</>;

  const nCalzan = calzan?.length ?? null;
  const lugar = lugarDelPerfil(e.donde);
  const urlFirmado = (id: string) => (p.misDeptos?.includes(id) ? urlDepto(id) : undefined);
  const panelTres = esPC && verTres ? (
    <div className="as-tres-panel" data-asesoria="tres-panel">
      {pinesTres.map((pin, i) => <TarjetaTres key={pin.avisoId} pin={pin} n={i + 1} sinCuenta={p.sinCuenta} activa={i === activo} calle={calle[pin.avisoId]} alVer={() => verDepto(pin)} alTocar={() => setActivo(i)} urlFirmado={urlFirmado(pin.avisoId)}
        {...(conversa ? { alInvertir: () => tocarConversa({ id: `avanzar:${pin.avisoId}`, texto: INVERTIR_CON_FRANCO }), notaVer: notaVer({ cuenta: !p.sinCuenta, creditos: p.sinCuenta ? null : p.creditos ?? null }) } : {})} />)}
    </div>
  ) : null;
  const idConTres = conversa ? [...cv.hilo].reverse().find((x) => x.quien === "franco" && x.conTres)?.id ?? null : null;
  const hilo = (
    // Arrastrar la conversación cierra el teclado (punto 10), como en cualquier chat.
    <div ref={hiloRef} className="as-hilo" data-asesoria="hilo" onScroll={alMoverHilo} onTouchMove={conversa ? cerrarTeclado : undefined}>
      {conversa && (
        <>
          <p className="as-bf" data-asesoria="conversa-inicio">{CONVERSA_COPY.inicio}</p>
          {cv.hilo.map((x) => {
            const v = cv.verMensaje(x.id);
            if (!v.visible) return null;
            return (
              <Fragment key={x.id}>
                <MensajeConversa x={x} palabras={v.palabras} alCompletar={() => cv.completar(x.id)}
                  alAbrirComparacion={(ids, zonas) => {
                    // El bloque de dos comunas (tanda 8) vuelve a encuadrarlas en el mapa; el de deptos abre su comparación.
                    if (zonas?.length === 2) { tocarConversa({ id: idAbrirZonas(zonas), texto: "Abrir la comparación" }); return; }
                    if (p.alComparar) { p.alComparar(ids); if (!esPC) plegar(); }
                  }} />
                {/* En el computador, los 3 van justo después del mensaje de Franco que los trajo: lo que se dice después queda abajo. */}
                {x.id === idConTres && panelTres}
              </Fragment>
            );
          })}
          <Sugerencias lista={sugsVisibles} max={SUGERENCIAS_ABIERTO} alElegir={decirConversa} />
          {cv.contacto && !cv.revelando && <a className="as-charla-equipo" href={CONTACTO_EQUIPO.href} data-asesoria="charla-contacto">{CONTACTO_EQUIPO.texto}</a>}
          {cv.puntos && <Puntos />}
        </>
      )}
      {!conversa && itemsVisibles.map((it) => {
        if (it.tipo === "franco") return <p key={it.key} className="as-bf" data-asesoria={`q-${it.clave}`}>{escrito(it.key, it.texto)}</p>;
        if (it.tipo === "yo") return <p key={it.key} className="as-bu">{it.texto}</p>;
        if (it.tipo === "resultado") return <TarjetaResultado key={it.key} cap={cap} n={alcanzan?.length ?? null} alCalculo={() => setCalculo(true)} />;
        if (it.tipo === "cierre") return <Cierre key={it.key} n={nCalzan} lugar={lugar} tope={cap?.topeUF ?? null} solos={solos} alVer={() => cambiar((x) => ({ ...x, vista: tres ? "tres" : "mapa" }))} />;
        const x = extras.find((y) => y.id === it.id);
        return x ? <MensajeSuelto key={it.key} x={x} cuerpo={escrito(it.key, x.texto)} enCurso={tipeando?.key === it.key} alOpcion={(q) => void preguntar(q)} /> : null;
      })}
      {!conversa && enPausa && <p className="as-bf" data-asesoria="escribiendo-guion">{C.charla.escribiendo}</p>}
      {pidiendoTres && <p className="as-bf" data-asesoria="tres-cargando">{C.charla.escribiendo}</p>}
      {/* En el computador, los 3 mejores van dentro del panel (con la conversación, después del mensaje que los trajo). */}
      {!(conversa && idConTres != null) && panelTres}
    </div>
  );

  // ── LA VISTA SOBRE EL MAPA (láminas 06, 06b y 07): la pastilla de arriba ──
  const n = nCalzan ?? 0;
  const modo = p.vista.modo ?? "perfil";
  // LA VISTA DE FRANCO (lámina 10 de la e1): «13 deptos cerca de Manuel Montt» y «← Volver al mapa».
  const cartel = vistaFranco ? cartelVista(vistaFranco, sinGrises) : null;
  const pastillaFranco = conversa && vistaFranco && !e.eligiendo && !verTres && (esPC || vista !== "chat") && (
    <div className="as-raiz as-arriba ph-no-capture" data-asesoria="vista-franco">
      <div className="as-arriba-col">
        {vistaFranco.zonas ? (
          // COMPARAR DOS COMUNAS (tanda 8, lámina 18a): los dos nombres, «Comparando dos comunas» y la X que sale y vuelve a lo anterior.
          <div className="as-cartel as-cartel-zonas" data-asesoria="cartel-zonas">
            <div className="as-cartel-zonas-txt">
              <p className="as-cartel-t">{vistaFranco.zonas.map((z) => z.nombre).join(" y ")}</p>
              <p className="as-cartel-s">{ZONAS_COPY.cartel(vistaFranco.zonas.every((z) => z.tipo === "comuna"))}</p>
            </div>
            <button type="button" className="as-cartel-x" aria-label={ZONAS_COPY.salir} onClick={salirDeZonas} data-asesoria="salir-zonas">×</button>
          </div>
        ) : cartel ? (
          // EL CARTEL CON EL PERFIL (tanda 6, láminas 17 y 17b): cuántos convienen, por qué hay grises y, si le alcanzan algunos, el botón.
          <div className="as-cartel" data-asesoria="cartel-perfil">
            <p className="as-cartel-t">{cartel.titulo}</p>
            <p className="as-cartel-s">{cartel.texto}</p>
            {cartel.boton && <button type="button" className="as-cartel-b" onClick={() => (cartel.lente ? tocarConversa({ id: "lente:dentro", texto: cartel.boton! }) : setSinGrises((x) => !x))} data-asesoria="solo-alcanzan">{cartel.boton}</button>}
          </div>
        ) : (
          <p className="as-pastilla"><b>{chipVista(vistaFranco.n, vistaFranco.etiqueta).fuerte}</b> <span>{chipVista(vistaFranco.n, vistaFranco.etiqueta).resto}</span></p>
        )}
        {!vistaFranco.zonas && <button type="button" className="as-flotante as-volver-franco" onClick={volverDeVistaFranco} data-asesoria="volver-de-franco">{VISTA_FRANCO_COPY.volver}</button>}
      </div>
    </div>
  );
  const pastilla = enCierre && nCalzan != null && (vista === "mapa" || vista === "tres") && (
    <div className="as-raiz as-arriba ph-no-capture" data-asesoria="vista" data-modo={verTres ? "tres" : modo}>
      {verTres ? (
        <>
          <p className="as-pastilla"><b>{VISTA_COPY.tres(n).fuerte}</b> <span>{VISTA_COPY.tres(n).resto}</span></p>
          <button type="button" className="as-flotante" onClick={() => cambiar((x) => ({ ...x, vista: "mapa" }))} data-asesoria="ver-los">{VISTA_COPY.verLos(n)}</button>
        </>
      ) : modo === "fuera" ? (
        <div className="as-arriba-col">
          <p className="as-pastilla"><b>{VISTA_COPY.fuera(p.vista.n).fuerte}</b> <span>{VISTA_COPY.fuera(p.vista.n).resto}</span></p>
          <button type="button" className="as-flotante" data-negro="1" onClick={p.alVolverPerfil} data-asesoria="volver-perfil">{VISTA_COPY.volver(n)}</button>
        </div>
      ) : modo === "dentro" ? (
        <>
          <p className="as-pastilla"><b>{VISTA_COPY.dentro(p.vista.n, n).fuerte}</b> <span>{VISTA_COPY.dentro(p.vista.n, n).resto}</span></p>
          <button type="button" className="as-flotante" onClick={p.alVolverPerfil} data-asesoria="quitar-del-mapa">{VISTA_COPY.quitarFiltros}</button>
        </>
      ) : (
        <>
          <p className="as-pastilla"><b>{VISTA_COPY.perfil(n, lugar).fuerte}</b> <span>{VISTA_COPY.perfil(n, lugar).resto}</span></p>
          <button type="button" className="as-flotante" onClick={p.alVerLista} data-asesoria="ver-lista">{VISTA_COPY.verLista}</button>
        </>
      )}
    </div>
  );

  // ── EN EL TELÉFONO, PLEGADO (láminas 04, 06 y 07) ──
  if (!esPC && vista !== "chat") {
    // CON LA TARJETA DE UN PIN ABIERTA, LA BARRA SE APARTA (08-dic-2026, revisión visual a 390): la barra va encima de la tarjeta y tapaba
    // su acción («Ver este depto», «+ Comparar»). Como el botón flotante (`fab`), vuelve al cerrar la tarjeta.
    if (p.tapado) return <>{pastillaFranco || pastilla}</>;
    let abajoPieza: React.ReactNode;
    if (e.eligiendo) {
      // Eligiendo comunas en el mapa (lámina 04) es una tarea con su «Listo»: su barra se queda.
      abajoPieza = (
        <div ref={tapaRef} className="as-raiz as-barra ph-no-capture" data-asesoria="plegado" onClick={tocarBarra} style={{ ["--as-abajo" as string]: `${abajo}px` }}>
          <CabPlegada alAbrir={abrirChat} />
          <Plegado e={e} alQuitar={alternarComuna} alListo={listoEligiendo} />
        </div>
      );
    } else if (verTres) {
      // LOS 3 (lámina 07): la fila de tarjetas abajo y, encima, el círculo con su frase (la franja de la conversación salió).
      abajoPieza = (
        <div ref={tapaRef} className="as-raiz as-tres-abajo ph-no-capture" data-asesoria="tres" style={{ ["--as-abajo" as string]: `${abajo}px` }}>
          <div className="as-circulo-fila">{burbujaEl}{fab}</div>
          <div ref={filaTresRef} className="as-tres-fila" onScroll={alDeslizarTres}>
            {pinesTres.map((pin, i) => conversa
              ? <TarjetaTresCompacta key={pin.avisoId} pin={pin} n={i + 1} sinCuenta={p.sinCuenta} activa={i === activo} calle={calle[pin.avisoId]} alVer={() => verDepto(pin)} alTocar={() => setActivo(i)} alInvertir={() => tocarConversa({ id: `avanzar:${pin.avisoId}`, texto: INVERTIR_CON_FRANCO })} urlFirmado={urlFirmado(pin.avisoId)} />
              : <TarjetaTres key={pin.avisoId} pin={pin} n={i + 1} sinCuenta={p.sinCuenta} activa={i === activo} calle={calle[pin.avisoId]} alVer={() => verDepto(pin)} />)}
          </div>
        </div>
      );
    } else {
      abajoPieza = <>{fab}{burbujaEl}</>;
    }
    return <>{pastillaFranco || pastilla}{abajoPieza}</>;
  }

  // En el computador, plegado: el círculo, como en el teléfono.
  if (esPC && !panelPC) return <>{pastillaFranco || pastilla}{fab}{burbujaEl}</>;

  // ── 02 · EL CHAT (en el teléfono, la hoja de alto fijo; en el computador, el panel de 400 px) ──
  return (
    <>
      {pastillaFranco || pastilla}
      <section ref={(el) => { hojaRef.current = el; (tapaRef as React.MutableRefObject<HTMLElement | null>).current = el; }} className="as-raiz as-hoja ph-no-capture" data-asesoria="hoja" aria-label={K.franco} style={{ ["--as-abajo" as string]: `${abajo}px` }}>
        <span className="as-asa-fija" aria-hidden="true" data-asesoria="asa" {...zonaArrastre} />
        <div className="as-cab" {...zonaArrastre}>
          <span className="as-f" aria-hidden="true"><MarcaF tamano={22} color="currentColor" /></span>
          <p className="as-quien-n" data-asesoria="encabezado">{K.franco}</p>
          <button type="button" className="as-ver-mapa" onClick={plegar} data-asesoria="ver-mapa">
            {K.verMapa}
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5l4 4 4-4" /></svg>
          </button>
          {/* En el computador el panel ahora se cierra (queda el círculo, lámina 14): su X. */}
          <button type="button" className="as-cerrar-pc" onClick={plegar} aria-label={CIRCULO_COPY.cerrar} data-asesoria="cerrar-panel">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        {hilo}
        <div className="as-abajo">{compositor}</div>
        {calculo && cap && <ComoLoCalcule cap={cap} alCerrar={() => setCalculo(false)} />}
      </section>
    </>
  );
}

/** Las comunas que guarda el alta con metro o «me da igual»: las que tienen más deptos que calzan (máx. 8). */
function comunasTop(calzan: readonly PinMapa[] | null): string[] {
  const m = new Map<string, number>();
  for (const x of calzan ?? []) m.set(x.comuna, (m.get(x.comuna) ?? 0) + 1);
  return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c]) => c);
}

// ── las piezas ──────────────────────────────────────────────────────────────
/** LAS SUGERENCIAS DE PREGUNTAS (06-dic-2026; láminas 11, 11b y 11c): líneas azules con flecha, nunca píldoras. Tocar una la manda como
 *  mensaje de la persona (la misma respuesta que escrita). Con el chat plegado, una; abierto, hasta tres. Lo fija el tier FRANCO-BASE (§25). */
function Sugerencias({ lista, max, alElegir }: { lista: readonly string[]; max: number; alElegir: (t: string) => void }) {
  const ver = lista.slice(0, max);
  if (!ver.length) return null;
  return (
    <div className="as-sugs" data-asesoria="sugerencias">
      {ver.map((t) => (
        <button key={t} type="button" className="as-sug" data-asesoria="sugerencia" onClick={(ev) => { ev.stopPropagation(); alElegir(t); }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v5a2 2 0 0 0 2 2h8" /><path d="M10 7l3 3-3 3" /></svg>
          <span>{t}</span>
        </button>
      ))}
    </div>
  );
}
/** Las opciones en una fila (lámina 02/03): la primera negra, las otras con borde; si no caben, se deslizan con un desvanecido a la derecha. */
function FilaOpciones({ ops, primeraNegra, alElegir, oculta = false }: { ops: readonly Opcion[]; primeraNegra: boolean; alElegir: (o: Opcion) => void; oculta?: boolean }) {
  // LAS DOS PUERTAS (04-dic-2026, lámina 07c): las opciones con nota van lado a lado, cada una con lo que cuesta debajo («Ver este depto»
  // negra; «Invertir con Franco» con borde y un poco más ancha). El resto («Quitar el filtro», «Seguir mirando») en la fila de siempre.
  const conNota = ops.filter((o) => o.nota);
  if (conNota.length >= 2) {
    const resto = ops.filter((o) => !o.nota);
    return (
      <>
        <div className="as-puertas" data-asesoria="puertas" data-oculta={oculta ? "1" : undefined} aria-hidden={oculta || undefined}>
          {conNota.map((o, i) => (
            <div key={o.id} className="as-puerta">
              <button type="button" className="as-puerta-b" data-negra={i === 0 ? "1" : undefined} onClick={() => alElegir(o)} data-asesoria={`op-${o.id}`}>{o.texto}</button>
              <span className="as-puerta-nota">{o.nota}</span>
            </div>
          ))}
        </div>
        {resto.length > 0 && <FilaOpciones ops={resto} primeraNegra={false} alElegir={alElegir} oculta={oculta} />}
      </>
    );
  }
  return (
    <div className="as-fila" data-asesoria="opciones" data-oculta={oculta ? "1" : undefined} aria-hidden={oculta || undefined}>
      <div className="as-fila-in">
        {ops.map((o, i) => (
          <button key={o.id} type="button" className="as-op" data-negra={primeraNegra && i === 0 ? "1" : undefined} onClick={() => alElegir(o)} data-asesoria={`op-${o.id}`}>{o.texto}</button>
        ))}
      </div>
      <span className="as-fila-fade" aria-hidden="true" />
    </div>
  );
}

/** «Pregúntale a Franco»: el campo gris (lámina 03, 05 y 06). El texto vive en el campo; solo cambia el estado al cruzar los 2 caracteres. */
function CampoDuda({ ocupado, alPreguntar, sinBoton = false, alTocar }: { ocupado: boolean; alPreguntar: (q: string) => void; sinBoton?: boolean; alTocar?: () => void }) {
  const campo = useRef<HTMLInputElement>(null);
  const [corto, setCorto] = useState(true);
  const enviar = () => {
    const el = campo.current; const t = el?.value.trim() ?? "";
    if (!el || t.length < 2 || ocupado) return;
    alPreguntar(t); el.value = ""; setCorto(true);
  };
  return (
    <form className="as-compositor" data-gris="1" onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
      <input ref={campo} type="text" className="as-campo-gris" defaultValue="" onInput={(ev) => { const c = ev.currentTarget.value.trim().length < 2; if (c !== corto) setCorto(c); }}
        maxLength={MAX_LARGO_PREGUNTA} placeholder={K.campoDuda} aria-label={K.tuMensaje} enterKeyHint="send" autoComplete="off" data-asesoria="preguntar" onFocus={alTocar} />
      {!sinBoton && <button type="submit" className="as-enviar" disabled={ocupado || corto} aria-label={K.enviar} data-asesoria="preguntar-enviar">↑</button>}
    </form>
  );
}

/** EL CAMPO DEL MONTO (láminas 02 y 02b): el prefijo, el teclado numérico, los miles al escribir y «abc» para escribir una duda. «Enviar» se
 *  habilita apenas hay un número, sin esperar. Viaja el número sin puntos. */
function CampoMonto({ pregunta, ocupado, alMonto, alDuda }: { pregunta: PreguntaChat; ocupado: boolean; alMonto: (r: { valor: number; unidad: Unidad; texto: string; conPalabras: boolean }) => void; alDuda?: (q: string) => void }) {
  const [valor, setValor] = useState("");
  const [modoCampo, setModoCampo] = useState<"num" | "abc">("num");
  const [unidad, setUnidad] = useState<Unidad | null>(pregunta.prefijo ?? null);
  const campo = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = campo.current;
    if (el && caret.current != null && document.activeElement === el) el.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [valor]);
  const lleno = modoCampo === "num" ? numeroDelCampo(valor) != null : valor.trim().length >= 2;
  const enviar = () => {
    if (!lleno || ocupado) return;
    if (modoCampo === "num") {
      const v = numeroDelCampo(valor);
      if (v == null) return;
      alMonto({ valor: v, unidad: unidad ?? "$", texto: unidad === "UF" ? `UF ${valor}` : unidad === "$" ? `$${valor}` : valor, conPalabras: false });
    } else {
      const m = leerMonto(valor, unidad);
      if (m) alMonto({ valor: m.valor, unidad: m.unidad, texto: valor.trim(), conPalabras: m.conPalabras });
      else if (alDuda) alDuda(valor.trim());
      else return;
    }
    setValor("");
  };
  const ejemplo = unidad === "UF" ? "Ejemplo: 850" : pregunta.ejemplo ?? "";
  return (
    <form className="as-compositor" onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
      <label className="as-oculto" htmlFor="as-campo-monto">{K.tuRespuesta}</label>
      <div className="as-campo-monto" data-modo={modoCampo}>
        {modoCampo === "num" && unidad && (pregunta.cambiaUF
          ? <button type="button" className="as-prefijo" data-cambia="1" onClick={() => setUnidad((u) => (u === "$" ? "UF" : "$"))} aria-label={unidad === "$" ? "Escribir en UF" : "Escribir en pesos"} data-asesoria="prefijo">{unidad}</button>
          : <span className="as-prefijo">{unidad}</span>)}
        <input ref={campo} id="as-campo-monto" value={valor} maxLength={modoCampo === "num" ? 14 : MAX_LARGO_PREGUNTA}
          onChange={(ev) => {
            if (modoCampo !== "num") { setValor(ev.target.value); return; }
            const f = formatearMiles(ev.target.value, ev.target.selectionStart ?? ev.target.value.length);
            caret.current = f.caret;
            setValor(f.valor);
          }}
          inputMode={modoCampo === "num" ? "numeric" : "text"} placeholder={modoCampo === "num" ? ejemplo : K.escribeDuda} enterKeyHint="send" autoComplete="off" data-asesoria="campo-monto" />
        {!alDuda ? null : modoCampo === "num"
          ? <button type="button" className="as-abc" aria-label={K.abcAria} onClick={() => { setModoCampo("abc"); setValor(""); campo.current?.focus(); }} data-asesoria="abc">{K.abc}</button>
          : <button type="button" className="as-abc" aria-label={K.numAria} onClick={() => { setModoCampo("num"); setValor(""); campo.current?.focus(); }} data-asesoria="num">{K.num}</button>}
      </div>
      <button type="submit" className="as-enviar" data-negro="1" disabled={!lleno || ocupado} aria-label={K.enviar} data-asesoria="enviar">↑</button>
    </form>
  );
}

/** Un mensaje suelto: lo que escribió la persona o lo que dijo Franco (con las opciones de una pregunta ambigua y el botón del equipo). */
/** El «%» nunca queda solo al inicio de una línea (v2.1, 02-dic-2026: «80 / %» en el teléfono): espacio que no se corta. Y el código
 *  (F-48213) tampoco se parte en su guion (el identificador, 11-dic-2026). */
const sinCortePct = (t: string) => sinCortarCodigo(t).replace(/(\d) %/g, "$1 %");

function MensajeSuelto({ x, cuerpo, enCurso, alOpcion }: { x: Extra; cuerpo: React.ReactNode; enCurso: boolean; alOpcion: (q: string) => void }) {
  if (x.quien === "yo") return <p className="as-bu">{sinCortarCodigo(x.texto)}</p>;
  return (
    <div className="as-charla-par" data-asesoria="charla">
      <p className="as-bf" data-asesoria={x.estado === "listo" ? "charla-respuesta" : x.estado === "error" ? "charla-error" : x.estado === "escribiendo" ? "charla-escribiendo" : "franco-dice"}>{x.texto ? cuerpo : C.charla.escribiendo}</p>
      {/* El enlace y las opciones, recién con la respuesta escrita entera. */}
      {!enCurso && x.contacto && <a className="as-charla-equipo" href={CONTACTO_EQUIPO.href} data-asesoria="charla-contacto">{CONTACTO_EQUIPO.texto}</a>}
      {!enCurso && !!x.opciones?.length && <div className="as-charla-opciones">{x.opciones?.map((o) => <button key={o} type="button" className="as-charla-op" onClick={() => alOpcion(o)} data-asesoria="charla-opcion">{o}</button>)}</div>}
    </div>
  );
}

/** 03 · LA TARJETA DEL RESULTADO: hasta cuánto le alcanza y cuántos de los que convienen están dentro de ese monto. */
function TarjetaResultado({ cap, n, alCalculo }: { cap: Capacidad | null; n: number | null; alCalculo: () => void }) {
  if (!cap) return <p className="as-bf">…</p>;
  if (cap.topeUF <= 0 && cap.creditoUF <= 0) return <p className="as-bf" data-asesoria="resultado-cero">{C.formula.cero}</p>;
  if (cap.pieUF === 0) return <p className="as-bf" data-asesoria="resultado-sin-pie">{K.resultado.sinPie}</p>;
  const d = n != null ? K.resultado.deptos(n) : null;
  return (
    <div className="as-degradado as-resultado" data-asesoria="resultado">
      <span className="as-resultado-k">{K.resultado.alcanza}</span>
      <b className="as-resultado-uf" data-asesoria="tope-cifra">UF {miles(Math.round(cap.topeUF))}</b>
      <i className="as-linea" aria-hidden="true" />
      <p className="as-resultado-n">{d ? <><b>{d.fuerte}</b>{d.resto}</> : "…"}</p>
      <button type="button" className="as-subrayado" onClick={alCalculo} data-asesoria="como-lo-calcule">{K.resultado.comoLoCalcule}</button>
    </div>
  );
}

/** 03b · CÓMO LO CALCULÉ: lo que presta el banco, el pie y el total, con la nota del crédito. «Entendido» deja todo como estaba. */
function ComoLoCalcule({ cap, alCerrar }: { cap: Capacidad; alCerrar: () => void }) {
  const Q = K.calculo;
  const cerrarRef = useRef(alCerrar);
  cerrarRef.current = alCerrar;
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); cerrarRef.current(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);
  const tope = Math.round(cap.topeUF), pie = Math.round(cap.pieUF);
  const tasa = cap.tasaPct.toLocaleString("es-CL", { maximumFractionDigits: 2 });
  return (
    <>
      <div className="as-calculo-velo" onClick={alCerrar} aria-hidden="true" />
      <div className="as-calculo" role="dialog" aria-modal="true" aria-labelledby="as-calculo-t" data-asesoria="calculo">
        <div className="as-calculo-cab">
          <h3 id="as-calculo-t">{Q.titulo}</h3>
          <button type="button" className="as-calculo-x" onClick={alCerrar} aria-label={Q.cerrar}>×</button>
        </div>
        <div className="as-calculo-filas">
          <div className="as-calculo-fila"><div>{Q.banco}<span>{cap.limita === "pie" ? Q.conPie(cap.financiamiento) : Q.conRenta(cap.rentaCLP)}</span></div><b>UF {miles(Math.max(0, tope - pie))}</b></div>
          <div className="as-calculo-fila"><div>{Q.pie}</div><b>UF {miles(pie)}</b></div>
          <div className="as-calculo-fila" data-total="1"><div>{Q.total}</div><b>UF {miles(tope)}</b></div>
        </div>
        <p className="as-calculo-nota">{Q.nota(cap, tasa)}</p>
        <button type="button" className="as-principal as-alto52" onClick={alCerrar} data-asesoria="entendido">{Q.entendido}</button>
      </div>
    </>
  );
}

/** 05 · EL CIERRE: cuántos convienen y le alcanzan en su lugar, hasta cuánto y cuántos se pagan solos. */
function Cierre({ n, lugar, tope, solos, alVer }: { n: number | null; lugar: string | null; tope: number | null; solos: number | null; alVer: () => void }) {
  const Q = K.cierre;
  return (
    <>
      <p className="as-bf">{Q.listo}</p>
      <div className="as-degradado as-cierre" data-asesoria="cierre">
        <div className="as-cierre-n"><b data-asesoria="cierre-n">{n == null ? "…" : miles(n)}</b><span>{Q.deptos(n ?? 0, lugar)}</span></div>
        <i className="as-linea" aria-hidden="true" />
        {/* «N se pagan solos» no se dice cuando son todos (punto 11): repetiría el total. */}
        <p className="as-cierre-l">{[tope ? Q.hasta(Math.round(tope)) : null, solos != null && solos !== n ? Q.solos(solos) : null].filter(Boolean).join(" · ")}</p>
        {!!n && <button type="button" className="as-blanco" onClick={alVer} data-asesoria="verlos">{Q.verlos}</button>}
      </div>
    </>
  );
}

/** 04 · ELEGIR EN EL MAPA: las comunas tocadas como chips («Ñuñoa ×») y «Listo»; cerca del metro, la línea y «Listo». */
function Plegado({ e, alQuitar, alListo }: { e: EstadoAsesoria; alQuitar: (c: string) => void; alListo: () => void }) {
  const metro = e.eligiendo === "metro";
  const cs = !metro && e.donde?.modo === "comunas" ? e.donde.comunas : [];
  return (
    <div className="as-plegado">
      <div className="as-barra-linea"><p>{metro ? K.plegado.metro : K.plegado.comunas}</p></div>
      <div className="as-plegado-fila">
        <div className="as-plegado-chips">
          {cs.map((c) => <button key={c} type="button" className="as-chip-azul" onClick={() => alQuitar(c)} aria-label={K.plegado.quitar(c)} data-asesoria="comuna-elegida">{c} ×</button>)}
        </div>
        <button type="button" className="as-principal as-listo" onClick={alListo} disabled={!metro && cs.length === 0} data-asesoria="listo">{K.plegado.listo}</button>
      </div>
    </div>
  );
}

/** LA CABECERA DEL CHAT PLEGADO (v2.2, punto 3; láminas 04, 06, 06b y 07): Franco y «Volver al chat», el mismo botón con texto y del
 *  mismo tamaño que «Ver el mapa» del chat abierto (44 px de alto). */
function CabPlegada({ alAbrir }: { alAbrir: () => void }) {
  return (
    <div className="as-cab as-cab-plegada">
      <span className="as-f" aria-hidden="true"><MarcaF tamano={22} color="currentColor" /></span>
      <p className="as-quien-n">{K.franco}</p>
      <button type="button" className="as-ver-mapa" onClick={alAbrir} data-asesoria="volver-chat-boton">
        {K.volverChat}
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l4-4 4 4" /></svg>
      </button>
    </div>
  );
}

/** LA ESCRITURA (v2.2, punto 1): el texto aparece de a poco (recorrido.ts › tramoTipeo). Con «reducir movimiento», entero de una vez. */
function Tipeo({ texto, alAvanzar, alTerminar }: { texto: string; alAvanzar: () => void; alTerminar: () => void }) {
  const [n, setN] = useState(0);
  const fin = useRef(alTerminar);
  fin.current = alTerminar;
  const avance = useRef(alAvanzar);
  avance.current = alAvanzar;
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setN(texto.length); fin.current(); return; }
    const t0 = performance.now();
    // Con un temporizador y no con requestAnimationFrame: en una pestaña de fondo el cuadro no corre y el hilo quedaría detenido.
    let reloj = 0;
    const paso = () => {
      const k = tramoTipeo(texto, performance.now() - t0);
      setN(k);
      avance.current();
      if (k < texto.length) reloj = window.setTimeout(paso, 30);
      else fin.current();
    };
    reloj = window.setTimeout(paso, 30);
    return () => window.clearTimeout(reloj);
  }, [texto]);
  return <>{texto.slice(0, n)}</>;
}

/** El plazo de la capacidad llevado a uno de la máscara del aporte (30, 25, 20, 15): el más largo que no pasa. */
function plazoDeMascara(x: number): PlazoMascara { return ([30, 25, 20, 15] as const).find((y) => y <= x) ?? 15; }
/** Desde cuántos px tapados por abajo se considera que el teclado está abierto. */
const TECLADO_MIN_PX = 120;
/** Con el teclado abierto, el margen de la hoja sobre lo que se ve (tanda 6, B3): más chico que los 76 px de siempre, para que quepa la conversación. */
const HOJA_TOP_TECLADO_PX = 12;
