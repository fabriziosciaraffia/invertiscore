"use client";

// ─────────────────────────────────────────────────────────────────────────────
// LA ASESORÍA EN EL MAPA (27-nov-2026, láminas P0–P7, Burbuja y Recorrido; segunda vuelta del 27-nov con la lámina «Con punch, sin
// abusar»). Solo chips, sin IA ni texto libre. Detrás del interruptor (acceso.ts): la página la monta solo si está habilitada.
//   · LA BURBUJA reemplaza a la bienvenida sin cuenta y aparece cuando ya miró deptos (explorar-cliente decide `lista`). Parte con el
//     número —«4.512 de 19.037 convienen»— en la banda del degradado. Cerrada, queda chica en la esquina con «Retomar».
//   · LAS PREGUNTAS: experiencia, objetivo, «Tus números» (una tarjeta y «Listo», después la fórmula), cuánto pone al mes, dónde y la
//     lupa. EL APORTE (C7): si con 0 al mes calzan al menos 8 de cada 10 de los que le alcanzan, la buena noticia en vez del slider.
//   · EL DEGRADADO va SOLO en la burbuja y en la tarjeta del tope; el rojo, solo en «Partir» y «Seguir con estos deptos».
//   · CADA PANTALLA ABRE CON SU PRIMER MENSAJE NUEVO ARRIBA (E15): la hoja se lee desde ahí, también en el teléfono.
//   · LA CUENTA EN VIVO sobre el mapa, calculada en el navegador: la capacidad no sale de él; al servidor viaja solo el alto del slider.
//   · EL CIERRE crea la cuenta con el regalo de siempre; con cuenta, guarda el perfil y lleva a Mi perfil de inversión (/explorar/perfil):
//     UN SOLO PERFIL (arreglos antes del merge, 30-nov-2026, §29.1), la hoja ya no lo dibuja.
// Todo con `ph-no-capture` (la grabación de PostHog no ve ni los chips) y eventos sin montos (eventos.ts).
// ─────────────────────────────────────────────────────────────────────────────
import "./asesoria.css";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CONTACTO_EQUIPO, LIMITE_MS, MAX_LARGO_PREGUNTA } from "@/lib/franco-conversa/prompt";
import { usePostHog } from "@/lib/posthog-react";
import type { PinMapa } from "@/lib/explorar/portal";
import type { ConteoClases } from "@/lib/explorar/mapa-todos";
import { cargarReferencias, type DatosComunas } from "@/lib/explorar/capas-referencia";
import {
  APORTES, idsDelPlazo, type Aporte, type PlazoMascara, type RespuestaAporte,
} from "@/lib/asesoria/aporte";
import {
  CHIP_PIE_CUOTAS, CHIPS_DEUDAS, CHIPS_PIE, CHIPS_RENTA,
  capacidad, edadDeChip, numerosValidos, topeConMasPie, type Capacidad, type Numeros, type TipoRenta,
} from "@/lib/asesoria/capacidad";
import { ASESORIA_COPY as C, miles, pesos, uf as fUF } from "@/lib/asesoria/copy";
import {
  CLAVE_ESTADO, ESTADO_INICIAL, PROYECTOS_VISIBLE, estadoParaCuenta, guardarEstado, huellaCuenta, leerEstado, listoParaPerfil, pedidoPerfil,
  type EstadoAsesoria, type Lupa, type Paso,
} from "@/lib/asesoria/estado";
import { EVENTOS_ASESORIA, propsBase, propsPaso } from "@/lib/asesoria/eventos";
import { cercaDelMetro, comunaEn, comunasQueMasRinden } from "@/lib/asesoria/lugar";
import { palancaFormula } from "@/lib/asesoria/palanca";
import {
  PARAM_ABRIR, PARAM_AJUSTE, URL_MI_PERFIL, MI_PERFIL_COPY, lugarPalanca, pasosLupa, trasLaLupa,
} from "@/lib/asesoria/mi-perfil";
import { olvidarPerfilInversion } from "@/lib/asesoria/menu-perfil";
import { MarcaF } from "@/components/chrome/MarcaF";
import { Bandeja, Etapas, Etiquetas, FilaChips, MONTOS_MES, PlataMes, PreguntaUna, type Etiqueta } from "./bandeja";
import {
  ORDEN, PREGUNTAS_NUMEROS as PREGUNTAS_UNA, faltaDe, financiamientoSinEfecto, lecturaMs, lineaTope, lineaTopeCon, montoEnMillones, palancaFinanciamiento, pendiente, premioEnVivo, puenteTrasRespuesta, respondida, type ClavePregunta,
} from "@/lib/asesoria/celular";
import { alcanzaDepto } from "@/lib/asesoria/financiamiento";
import { chipDeMonto, type Financiamiento } from "@/lib/asesoria/capacidad";
import type { MarcasMapa } from "../mapa-explorar";

/** `quieto`: en «Dónde» el mapa no se reencuadra mientras se tocan comunas (saltaría bajo el dedo). `cerrada`: la hoja está cerrada y
 *  el filtro sigue puesto (el botón Filtros lo muestra y deja quitarlo, F22). */
export interface FiltroAsesoria { ids: Set<string> | null; marcas: MarcasMapa | null; quieto?: boolean; cerrada?: boolean }

interface Agregados { rinde: Array<{ comuna: string; cap: number; n: number }>; santiago: number | null; dist: Record<string, number[]> | null; total: number | null; tasa: number; uf: number }
/** Lo que devuelve POST /api/asesoria/perfil y la hoja usa antes de ir a la página. */
interface Resultado { tipo: string; tres: Array<{ id: string }>; plazo: number }

const almacen = () => (typeof window === "undefined" ? null : window.sessionStorage);
const contarEn = (xs: readonly PinMapa[], ids: ReadonlySet<string>): number => xs.reduce((n, x) => n + (ids.has(x.avisoId) ? 1 : 0), 0);

/** «Seguir con estos deptos» (D14): el primero en la dirección y los otros dos en `mas` (se suman solos al firmar la orden). */
export const urlSeguirDeptos = (ids: readonly string[]): string =>
  `/invierte/${ids[0]}?${new URLSearchParams({ desde: "explorar", ...(ids.length > 1 ? { mas: ids.slice(1).join(",") } : {}) })}`;

export function Asesoria(p: {
  esPrueba: boolean;
  sinCuenta: boolean;
  /** El correo de la sesión (null sin cuenta): el estado guardado de otra cuenta no se hereda. */
  correo?: string | null;
  /** Las tres clases de la vista global (el gancho y «de 19.056»). */
  conteo: ConteoClases | null;
  /** Los Comprar del universo cargado (sin el filtro de la asesoría). */
  comprar: readonly PinMapa[];
  /** Ya miró deptos: puede aparecer la burbuja. */
  lista: boolean;
  /** El último toque del mapa fuera de un pin. */
  toque: { lat: number; lng: number; t: number } | null;
  /** La tarjeta de un depto está abierta: «Retomar» se esconde para no tapar sus botones (F23). */
  tapado?: boolean;
  /** Cambia cada vez que la persona quita el filtro de su perfil desde el botón Filtros (F22). */
  quitarFiltro?: number;
  /** La burbuja está a la vista (el mapa esconde su contador). */
  alBurbuja?: (visible: boolean) => void;
  /** El perfil quedó guardado con este plazo: la tarjeta del mapa muestra el flujo a ese plazo (la página lo leyó antes de existir). */
  alPlazoPerfil?: (plazo: number) => void;
  alFiltrar: (f: FiltroAsesoria | null) => void;
  alRegistrar: (r: { comunas: string[]; topeUF: number; deptos: number }) => void;
  /** Lo que tapa la hoja sobre el mapa (para que el encuadre deje los pines a la vista); null sin hoja. */
  alTapar?: (a: { abajo: number; derecha: number } | null) => void;
  /** La hoja está abierta (asesoría e2): en el teléfono el mapa esconde su barra mientras tanto. */
  alHoja?: (abierta: boolean) => void;
  /** Ya tiene Mi perfil de inversión: el encabezado de la hoja lo enlaza. */
  tienePerfil?: boolean;
  /** El perfil quedó guardado (el mapa muestra la entrada a Mi perfil de inversión). */
  alPerfilListo?: () => void;
}) {
  const posthog = usePostHog();
  const hojaRef = useRef<HTMLElement>(null);
  const [e, setE] = useState<EstadoAsesoria | null>(null);
  const [cargandoPerfil, setCargandoPerfil] = useState(false);
  const [errorPerfil, setErrorPerfil] = useState(false);
  const [agregados, setAgregados] = useState<Agregados | null>(null);
  const [respuestas, setRespuestas] = useState<Record<number, RespuestaAporte>>({});
  const [topado, setTopado] = useState(false);
  const [comunas, setComunas] = useState<DatosComunas | null>(null);
  // LA BANDEJA (01-dic-2026): abierta al llegar a un paso; se encoge al escribir una pregunta y se abre al tocarla o con «Continuar».
  const [bandejaAbierta, setBandejaAbierta] = useState(true);
  // La pregunta de Tus números reabierta desde una etiqueta (null = la primera sin responder).
  const [preguntaK, setPreguntaK] = useState<ClavePregunta | null>(null);
  // Las marcas de Comprar al 15 % y al 10 % (Parte A): se piden una vez, cuando hace falta (85 % o 90 %, o para la palanca).
  const [marcasTramos, setMarcasTramos] = useState<Map<string, number> | null>(null);
  const pidioMarcas = useRef(false);
  const reabrirRef = useRef<ClavePregunta | null>(null);
  const zonaRef = useRef<HTMLDivElement>(null);
  const preguntandoRef = useRef(false);
  const [llena, setLlena] = useState(false);
  const [altoBandeja, setAltoBandeja] = useState(0);
  // El avance solo de Tus números (chips): siempre la versión de siguientePregunta del último render.
  const avanzarRef = useRef<() => void>(() => {});
  const [burbujaVista, setBurbujaVista] = useState(false);
  const pedidas = useRef(new Set<number>());
  // EL AVISO DE COOKIES (paseo del 27-nov-2026): es fijo abajo y tapaba el botón principal. Mientras se vea, la asesoría sube lo que mide.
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
    // E18 (medición del teléfono, 27-nov-2026): el mapa agrega cientos de nodos al cargar, y medir en cada mutación forzaba un layout
    // por nodo. Ahora se mira una vez por frame, y solo se mide si el aviso apareció o desapareció (su tamaño lo sigue el ResizeObserver).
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

  const desdeRef = useRef<string | null | undefined>(undefined);
  // El estado guardado de esta pestaña (después del primer pintado: el servidor no lo sabe).
  // De otra cuenta (o de una cuenta, ya sin sesión): se descarta y se borra (antes del merge, 27-nov-2026).
  useEffect(() => {
    const x = estadoParaCuenta(leerEstado(almacen()), p.correo ? huellaCuenta(p.correo) : null);
    if (!x) almacen()?.removeItem(CLAVE_ESTADO);
    // Desde Mi perfil de inversión: `?asesoria=ajustar` («Ajustar mis números») o `?asesoria=abrir` (el botón de Franco). Se lee una vez
    // y se saca de la dirección (al recargar no se repite).
    const q = new URL(window.location.href);
    // En una referencia: el efecto puede correr dos veces (modo estricto) y la primera ya sacó el parámetro de la dirección.
    if (desdeRef.current === undefined) desdeRef.current = q.searchParams.get("asesoria");
    const desde = desdeRef.current;
    const ajustar = desde === PARAM_AJUSTE, abrir = desde === PARAM_ABRIR;
    if (ajustar || abrir) { q.searchParams.delete("asesoria"); window.history.replaceState(window.history.state, "", q.pathname + q.search + q.hash); }
    // «AJUSTAR MIS NÚMEROS» (asesoría e2): las respuestas guardadas en el perfil (también en otro navegador), en la tarjeta de números.
    if (ajustar && !p.sinCuenta) {
      // Sin cargar el estado guardado mientras llegan las respuestas: en el paso del perfil pediría el perfil, y su respuesta pisaba la
      // tarjeta de números (paseo del 30-nov-2026). Si no llegan, queda el de siempre.
      void fetch("/api/asesoria/perfil", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: Partial<EstadoAsesoria> | null) => {
        if (!d) { setE(x); return; }
        // El aporte libre va en el tope del slider de la tarjeta («$300.000+»); «Listo» lo vuelve a leer así (§29.3).
        cambiar(() => ({ ...ESTADO_INICIAL, ...d, aporte: d.aporteLibre ? ALTO_MAXIMO : d.aporte ?? 0, paso: "numeros", cerrada: false, ajuste: true, sinFiltro: false }));
      }).catch(() => setE(x));
      return;
    }
    // El botón de Franco de Mi perfil de inversión: la hoja abre donde quedó (o parte). Con un depto en la dirección («Ver en el mapa»,
    // ?a=), la hoja parte cerrada: si no, tapaba la tarjeta de ese depto (paseo del 30-nov-2026).
    const conDepto = q.searchParams.has("a");
    setE(abrir ? (x ? { ...x, cerrada: false, sinFiltro: false } : { ...ESTADO_INICIAL }) : x && conDepto ? { ...x, cerrada: true } : x);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const cambiar = useCallback((f: (x: EstadoAsesoria) => EstadoAsesoria) => {
    setE((x) => { const n = { ...f(x ?? ESTADO_INICIAL), cuenta: p.correo ? huellaCuenta(p.correo) : null }; guardarEstado(almacen(), n); return n; });
    // La cuenta no cambia sin recargar la página (el login y el logout navegan).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const prueba = p.esPrueba;
  const capture = useCallback((ev: string, props: Record<string, string | number | boolean>) => { posthog?.capture(ev, props); }, [posthog]);

  // La burbuja: una vez que ya miró deptos, sin estado previo.
  const visible: "nada" | "burbuja" | "chica" | "abierta" = e ? (e.cerrada ? "chica" : "abierta") : p.lista && p.sinCuenta ? "burbuja" : "nada";
  useEffect(() => {
    if (visible === "burbuja" && !burbujaVista) { setBurbujaVista(true); capture(EVENTOS_ASESORIA.burbujaVista, propsBase(prueba)); }
  }, [visible, burbujaVista, capture, prueba]);
  // Con la burbuja abierta, el contador del mapa se esconde: no muestra el mismo número dos veces (tercera vuelta, 27-nov-2026).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { p.alBurbuja?.(visible === "burbuja"); }, [visible]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { p.alHoja?.(visible === "abierta"); }, [visible]);

  // Los agregados (cap rate por comuna, la distribución del slider, la tasa y la UF): al abrir.
  useEffect(() => {
    if (visible !== "abierta" || agregados) return;
    let vivo = true;
    void fetch("/api/asesoria/agregados", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (vivo && d) setAgregados(d as Agregados); }).catch(() => {});
    return () => { vivo = false; };
  }, [visible, agregados]);
  // Las comunas del mapa (para tocar en «Dónde»): las mismas de la capa de referencia.
  useEffect(() => { if (e?.paso === "donde" && !comunas) void cargarReferencias().then((r) => setComunas(r.comunas)); }, [e?.paso, comunas]);

  // Quitar el filtro desde el botón Filtros (F22): el mapa vuelve entero hasta «Retomar».
  const quitarVisto = useRef(p.quitarFiltro ?? 0);
  useEffect(() => {
    if (!p.quitarFiltro || p.quitarFiltro === quitarVisto.current) return;
    quitarVisto.current = p.quitarFiltro;
    cambiar((x) => ({ ...x, sinFiltro: true }));
  }, [p.quitarFiltro, cambiar]);

  const numeros = e && numerosValidos(e.numeros) ? (e.numeros as Numeros) : null;
  const cap = useMemo(() => (numeros && agregados ? capacidad(numeros, { tasaPct: agregados.tasa, uf: agregados.uf }) : null), [numeros, agregados]);
  // EL PLAZO DE LA TOPE Y EL DEL MAPA, EL MISMO (cuarta vuelta, 01-dic-2026): con la edad escrita, la capacidad usa la exacta (41 → 30 años)
  // y el mapa usaba el chip (41 → «40–49» → 25): contaba menos deptos de los que el tope dejaba. Ahora sale de la capacidad.
  const plazo = (cap ? plazoDeMascara(cap.plazo) : numeros ? edadDeChip(numeros.edad).plazo : 30) as PlazoMascara;
  const aporte = e?.aporte ?? null;
  const pasoN = e ? PASO_N[e.paso] : 0;
  // EL ALTO QUE SE PIDE: desde el aporte, el elegido (0 mientras no abra el slider). En la fórmula, con plazo menor a 30 años, el más
  // alto del slider: así «te alcanzan» ya cuenta solo los que son Comprar a SU plazo. Sigue viajando uno de los altos fijos.
  // «SEGUIR» EN LA BUENA NOTICIA NO FILTRA POR APORTE (tercera vuelta, 27-nov-2026): con el aporte libre quedan todos los que le
  // alcanzan, los mismos de la fórmula; solo se filtra si abre «Puedo poner algo al mes» y elige.
  // EL CONTADOR NO SE MUEVE CON LA BUENA NOTICIA (asesoría e2, 30-nov-2026: bajaba de 1.622 a 1.581): mientras el slider está cerrado,
  // el mapa sigue con los que le alcanzan; el aporte 0 se pide aparte, solo para contar cuántos se pagan solos.
  const altoAlcanzan: Aporte | null = plazo < 30 ? ALTO_MAXIMO : null;
  // «$300.000+» CUENTA COMO SIN TOPE (parte C, 01-dic-2026, decisión de Fabrizio): el último alto del slider no filtra en $300.000.
  const libre = e?.aporteLibre === true || aporte === ALTO_MAXIMO;
  // EL APORTE ES UN FILTRO QUE LA PERSONA MANEJA (Franco en celular, 01-dic-2026): en Tus deptos, con cada monto, cuántos quedan. En
  // Dónde el contador muestra todos los que le alcanzan, sin ese filtro (el aporte va después). Sin monto elegido, sin filtro.
  const altoPedido: Aporte | null = libre && pasoN >= PASO_N.aporte ? (plazo < 30 ? ALTO_MAXIMO : null)
    : pasoN >= PASO_N.aporte && aporte != null ? aporte : pasoN >= PASO_N.formula ? altoAlcanzan : null;
  // En Tus deptos se piden los montos de la pregunta (para decir cuántos quedan con cada uno).
  const altosDeLaPregunta: Aporte[] = e?.paso === "aporte" ? (MONTOS_MES.filter((m) => m < ALTO_MAXIMO || plazo < 30) as Aporte[]) : [];

  // El aporte: un alto del slider por pedido, con su respuesta recordada.
  useEffect(() => {
    const faltan = [altoPedido, ...altosDeLaPregunta].filter((a): a is Aporte => a != null && !respuestas[a] && !pedidas.current.has(a));
    if (!faltan.length) return;
    const t = window.setTimeout(() => {
      for (const alto of faltan) {
        pedidas.current.add(alto);
        void fetch("/api/asesoria/aporte", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aporte: alto }) })
          .then(async (r) => {
            if (r.status === 429) { setTopado(true); pedidas.current.delete(alto); return; }
            if (!r.ok) { pedidas.current.delete(alto); return; }
            const d = (await r.json()) as RespuestaAporte;
            setTopado(false);
            setRespuestas((x) => ({ ...x, [alto]: d }));
          }).catch(() => { pedidas.current.delete(alto); });
      }
    }, 250);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [altoPedido, e?.paso, respuestas]);

  // ── LO QUE CALZA, en el navegador ──
  const idsAporte = altoPedido != null && respuestas[altoPedido] ? idsDelPlazo(respuestas[altoPedido], plazo) : null;
  const enLugar = useMemo(() => {
    const d = e?.donde;
    if (!d) return null;
    if (d.modo === "metro") return (x: PinMapa) => cercaDelMetro(x);
    return d.comunas.length ? (x: PinMapa) => d.comunas.includes(x.comuna) : null;
  }, [e?.donde]);
  // LA REGLA POR DEPTO (Parte A, 01-dic-2026): con 80 % es la de siempre; con 85 % o 90 %, cada depto con el tramo que el pie cubre y,
  // al 15 % o al 10 %, solo si sigue siendo Comprar con ese pie. Las marcas son a 30 años: con un plazo menor, solo el 20 %.
  const marcaDe = useCallback((id: string) => (plazo === 30 ? marcasTramos?.get(id) : undefined), [plazo, marcasTramos]);
  const alcanzanBase = useMemo((): PinMapa[] | null => {
    // Sin los deptos del mapa todavía (cargando o con un error), lo que alcanza es «no sé», no «cero»: un cero mostraría «solo nuevos».
    if (!cap || pasoN < PASO_N.formula || p.comprar.length === 0) return null;
    let xs = p.comprar.filter((x) => alcanzaDepto(x.precioUF, cap, marcaDe(x.avisoId)));
    if (pasoN >= PASO_N.donde && enLugar) xs = xs.filter(enLugar);
    return xs;
  }, [cap, pasoN, p.comprar, enLugar, marcaDe]);
  const calzan = useMemo((): PinMapa[] | null => (alcanzanBase && idsAporte ? alcanzanBase.filter((x) => idsAporte.has(x.avisoId)) : alcanzanBase), [alcanzanBase, idsAporte]);
  const comunasDonde = useMemo(() => comunasTop(calzan), [calzan]);
  // Las marcas se piden cuando el financiamiento es mayor que 80 % o para ver si la palanca suma (en el tope, a 30 años).
  useEffect(() => {
    if (pidioMarcas.current || !cap || plazo !== 30 || !(cap.financiamiento > 80 || e?.paso === "formula")) return;
    pidioMarcas.current = true;
    void fetch("/api/asesoria/tramos", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: { i: string[]; m: number[] } | null) => {
      if (d) setMarcasTramos(new Map(d.i.map((id, k) => [id, d.m[k]])));
      else pidioMarcas.current = false;
    }).catch(() => { pidioMarcas.current = false; });
  }, [cap, plazo, e?.paso]);
  // Mientras no llega la respuesta del alto elegido, «Calzan» dice «…»: la cifra anterior no es la de este alto (paseo del 27-nov-2026).
  const aportePendiente = altoPedido != null && !respuestas[altoPedido];
  const convienen = p.conteo?.comprar ?? p.comprar.length;
  // Con 0 que le alcanzan, la palanca en la misma fórmula (el pie siguiente que hace aparecer alguno).
  const palancaCero = useMemo(() => (e?.paso === "formula" && cap && numeros && agregados && !aportePendiente && calzan && calzan.length === 0
    ? palancaFormula(p.comprar, numeros, { tasaPct: agregados.tasa, uf: agregados.uf }, idsAporte) : null),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [e?.paso, cap, numeros, agregados, aportePendiente, calzan, p.comprar]);
  const total = p.conteo ? p.conteo.comprar + p.conteo.ajustar + p.conteo.no : null;
  // LA PALANCA DEL FINANCIAMIENTO (Parte A): cuántos alcanzan con 80, 85 y 90 %; solo se dice si un financiamiento mayor suma deptos.
  const palancaFin = useMemo(() => {
    if (e?.paso !== "formula" || !numeros || !agregados || !marcasTramos || plazo !== 30) return null;
    const conteos: Partial<Record<Financiamiento, number>> = {};
    for (const fin of [80, 85, 90] as const) {
      const c = capacidad({ ...numeros, financiamiento: fin }, { tasaPct: agregados.tasa, uf: agregados.uf });
      conteos[fin] = p.comprar.filter((x) => alcanzaDepto(x.precioUF, c, marcasTramos.get(x.avisoId))).length;
    }
    return palancaFinanciamiento({ actual: numeros.financiamiento ?? 80, conteos });
  }, [e?.paso, numeros, agregados, marcasTramos, plazo, p.comprar]);
  // Con cada monto de la pregunta de plata al mes, cuántos quedan (los que le alcanzan en sus zonas, filtrados por ese monto).
  const conteosMes = useMemo(() => {
    if (e?.paso !== "aporte" || !alcanzanBase) return null;
    const out: Partial<Record<number, number | null>> = {};
    // «$300.000 o más» TAMBIÉN CON SU PLAZO (cuarta vuelta: con 25 años mostraba 51 en los demás montos y 166 en este, porque contaba los
    // Comprar a 30 años sin el filtro del plazo). A 30 años todo lo que alcanza es Comprar a 30: no hace falta pedir nada.
    for (const m of MONTOS_MES) {
      const r = m >= ALTO_MAXIMO ? (plazo < 30 ? respuestas[ALTO_MAXIMO] : null) : respuestas[m];
      out[m] = m >= ALTO_MAXIMO && plazo === 30 ? alcanzanBase.length : r ? contarEn(alcanzanBase, idsDelPlazo(r, plazo)) : null;
    }
    return out;
  }, [e?.paso, alcanzanBase, respuestas, plazo]);

  // El filtro del mapa: los que calzan y, en «Dónde», las marcas. En el perfil, sus deptos. Sin filtro si la persona lo quitó (F22).
  const filtroQuitado = e?.sinFiltro === true && visible === "chica";
  const marcas: MarcasMapa | null = e?.paso === "donde" || (e?.donde && pasoN >= PASO_N.donde && pasoN < PASO_N.perfil)
    ? { todas: e?.paso === "donde", comunas: e?.donde?.modo === "comunas" || e?.donde?.modo === "rinde" ? e.donde.comunas : [] }
    : null;
  // SIN PIE, EL MAPA ENTERO (01-dic-2026): «0 de los 4.488 te calzan» se leía como un portazo; vuelve el contador general.
  const soloNuevosMapa = e?.paso === "formula" && !!cap && cap.creditoUF > 0 && (cap.pieUF === 0 || (cap.limita === "pie" && calzan?.length === 0));
  const claveFiltro = visible === "nada" || visible === "burbuja" || filtroQuitado || e?.paso === "perfil" ? "nada"
    : `${visible}|${calzan ? calzan.length : "-"}|${calzan?.[0]?.avisoId ?? ""}|${JSON.stringify(marcas)}|${soloNuevosMapa ? "sinpie" : ""}`;
  useEffect(() => {
    // En el perfil, el mapa entero: sus deptos están en Mi perfil de inversión.
    if (visible === "nada" || visible === "burbuja" || filtroQuitado || e?.paso === "perfil") { p.alFiltrar(null); return; }
    p.alFiltrar({ ids: calzan && !soloNuevosMapa ? new Set(calzan.map((x) => x.avisoId)) : null, marcas, quieto: e?.paso === "donde", cerrada: visible === "chica" && !!calzan });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveFiltro]);

  // «Dónde»: tocar el mapa elige o quita una comuna.
  const ultimoToque = useRef<number>(0);
  useEffect(() => {
    if (!p.toque || p.toque.t === ultimoToque.current || e?.paso !== "donde") return;
    ultimoToque.current = p.toque.t;
    const c = comunaEn(p.toque.lat, p.toque.lng, comunas);
    if (!c) return;
    cambiar((x) => {
      const ya = x.donde?.modo === "comunas" ? x.donde.comunas : [];
      const nuevas = ya.includes(c) ? ya.filter((y) => y !== c) : [...ya, c];
      return { ...x, donde: nuevas.length ? { modo: "comunas", comunas: nuevas } : null };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.toque]);

  // ── EL CIERRE: con cuenta, guarda el perfil y lleva a Mi perfil de inversión (un solo perfil, §29.1; también al ajustar) ──
  const pedirPerfil = useCallback(async (est: EstadoAsesoria) => {
    setCargandoPerfil(true); setErrorPerfil(false);
    try {
      const r = await fetch("/api/asesoria/perfil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pedidoPerfil(est)) });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as Resultado;
      olvidarPerfilInversion();
      p.alPerfilListo?.();
      p.alPlazoPerfil?.(d.plazo);
      capture(EVENTOS_ASESORIA.perfil, propsBase(prueba, { tipo: d.tipo }));
      capture(EVENTOS_ASESORIA.deptos, propsBase(prueba, { n: d.tres.length }));
      // Copiar primero, borrar después: el estado pasa a «perfil» recién con el perfil guardado; la hoja queda cerrada al volver al mapa.
      cambiar((x) => ({ ...x, paso: "perfil", cerrada: true, ajuste: false }));
      window.location.assign(URL_MI_PERFIL);
    } catch {
      setErrorPerfil(true);
      setCargandoPerfil(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cambiar, capture, prueba]);
  // Solo en el cierre: reabierta en el perfil, la hoja no lo vuelve a guardar (lleva a la página).
  useEffect(() => {
    if (!e || p.sinCuenta || cargandoPerfil || errorPerfil) return;
    if (e.paso === "cierre" && listoParaPerfil(e)) void pedirPerfil(e);
  }, [e, p.sinCuenta, cargandoPerfil, errorPerfil, pedirPerfil]);
  // SIN CUENTA EN EL PERFIL (o el cierre): nunca «Armando tu perfil…» sin fin; vuelve a la lupa y se abre la hoja de crear cuenta.
  const yaMandoAHoja = useRef(false);
  // La hoja dice cuántos deptos le esperan: espera a tener los que calzan (o 5 s, si los números no llegan).
  const [esperoNumeros, setEsperoNumeros] = useState(true);
  useEffect(() => { const t = window.setTimeout(() => setEsperoNumeros(false), 5000); return () => window.clearTimeout(t); }, []);
  useEffect(() => {
    if (!e || yaMandoAHoja.current) return;
    if (p.sinCuenta && (e.paso === "perfil" || e.paso === "cierre") && calzan == null && esperoNumeros) return;
    if (p.sinCuenta && (e.paso === "perfil" || e.paso === "cierre")) { cambiar((s) => ({ ...s, paso: "lupa", registroPedido: true })); registrar(); }
    yaMandoAHoja.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e, p.sinCuenta, calzan, esperoNumeros]);
  // Volvió con la cuenta después de «Ver lo que encontré»: el recorrido sigue al perfil.
  useEffect(() => {
    if (!p.sinCuenta && e?.paso === "lupa" && e.registroPedido && listoParaPerfil(e)) cambiar((s) => ({ ...s, paso: "cierre" }));
    // Volvió con cuenta después de «Avísame» sin pie: el perfil se guarda con el aviso y lleva a Mi perfil (01-dic-2026).
    if (!p.sinCuenta && e?.paso === "formula" && e.registroPedido && e.interesNuevos && listoParaPerfil(e)) cambiar((s) => ({ ...s, paso: "cierre" }));
  }, [e, p.sinCuenta, cambiar]);

  // CADA PANTALLA ABRE CON SU PRIMER MENSAJE NUEVO ARRIBA (E15, decisión de Fabrizio del 27-nov-2026; reemplaza a «la conversación baja
  // sola»): el primer mensaje de Franco de lo nuevo —el marcado `data-inicio`, el último de los marcados si hay varios— queda arriba de
  // la hoja. Si todo cabe, no se mueve nada.
  const pasoVisto = `${e?.paso ?? ""}|${e?.lupa ?? ""}|${e?.cerrada ? 1 : 0}`;
  useEffect(() => {
    const conv = hojaRef.current?.querySelector<HTMLElement>(".as-conv");
    if (!conv) return;
    const t = window.setTimeout(() => { conv.scrollTop = scrollAlInicio(conv); }, 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasoVisto, agregados]);

  // LO QUE TAPA LA HOJA (paseo del 27-nov-2026: las comunas elegidas quedaban fuera de la franja del mapa que se ve).
  const alTaparRef = useRef(p.alTapar);
  alTaparRef.current = p.alTapar;
  // CONVERSANDO, LA HOJA NO TAPA (Franco en celular, 01-dic-2026): sube a casi toda la pantalla y el mapa queda desenfocado detrás; si
  // dijera lo que tapa, el mapa se encuadraría en la franja de 72 px que queda arriba y llegaría a Dónde mostrando media Sudamérica.
  // EL CUADRO DE ALTO FIJO (cierre, 01-dic-2026): la hoja tapa siempre lo mismo —abajo en el teléfono, a la derecha en el computador—, así
  // que el mapa encuadra siempre en la franja que queda a la vista (arriba en el teléfono, también en Dónde).
  const hayHoja = visible === "abierta";
  useEffect(() => {
    const hoja = hojaRef.current, envoltura = hoja?.offsetParent as HTMLElement | null;
    if (!hayHoja || !hoja || !envoltura) { alTaparRef.current?.(null); return; }
    const medir = () => {
      const h = hoja.getBoundingClientRect(), w = envoltura.getBoundingClientRect();
      const deLado = h.width < w.width * 0.8;
      const a = deLado ? { abajo: 0, derecha: Math.round(w.right - h.left) } : { abajo: Math.round(w.bottom - h.top), derecha: 0 };
      alTaparRef.current?.(a);
    };
    medir();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(medir) : null;
    ro?.observe(hoja);
    return () => { ro?.disconnect(); alTaparRef.current?.(null); };
  }, [hayHoja, e?.paso]);

  // CON EL TECLADO ABIERTO, EL CUADRO PEGADO SOBRE ÉL (cierre, 01-dic-2026): visualViewport dice cuánto tapa el teclado; el cuadro sube eso
  // y, si no cabe, se acorta a lo que queda a la vista. Sin teclado no hay variables y manda el alto fijo.
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    const hoja = hojaRef.current;
    if (!vv || !hoja || !hayHoja) return;
    const ajustar = () => {
      const tapa = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      if (tapa > TECLADO_MIN_PX) { hoja.style.setProperty("--as-teclado", `${Math.round(tapa)}px`); hoja.style.setProperty("--as-visible", `${Math.round(vv.height)}px`); }
      else { hoja.style.removeProperty("--as-teclado"); hoja.style.removeProperty("--as-visible"); }
    };
    ajustar();
    vv.addEventListener("resize", ajustar);
    vv.addEventListener("scroll", ajustar);
    return () => { vv.removeEventListener("resize", ajustar); vv.removeEventListener("scroll", ajustar); };
  }, [hayHoja]);

  // «Avísame» de los nuevos: queda en el estado (viaja al crear el perfil) y, con perfil ya creado, se guarda al momento. Sin correos.
  // «AVÍSAME» SIN PIE (01-dic-2026): no promete nada que no se guarda. Con cuenta, guarda el perfil con el aviso y lleva a Mi perfil de
  // inversión; sin cuenta, abre la hoja de crear cuenta y, al crearla, hace lo mismo. Lo que falta del recorrido va con lo más simple
  // (sin tope de aporte, cerca del metro, sin lupa): sin pie no hay deptos que filtrar, y «Ajustar mis números» lo cambia después.
  const avisarSinPie = () => {
    capture(EVENTOS_ASESORIA.nuevos, propsBase(prueba, { paso: "formula" }));
    cambiar((x) => ({ ...x, interesNuevos: true, aporte: x.aporte ?? 0, aporteLibre: true, donde: x.donde ?? { modo: "metro", comunas: [] }, lupa: x.lupa ?? "prefiero", registroPedido: p.sinCuenta, paso: p.sinCuenta ? x.paso : "cierre" }));
    if (p.sinCuenta) registrar();
  };
  // ── FRANCO CONVERSA (entrega 2, 01-dic-2026): «Pregúntale a Franco», solo en los dispositivos habilitados (modo lista). La respuesta
  // es un mensaje más del chat, escrito mientras llega; al terminar, el paso sigue ahí con su pregunta y sus botones. A los 8 s (más
  // uno de margen) se corta: Franco dice que no pudo y el recorrido sigue. Los botones del paso no pasan por la IA.
  const [charla, setCharla] = useState<ItemCharla[]>([]);
  const charlaVisible = !!e && visible === "abierta" && e.paso !== "perfil" && e.paso !== "cierre";
  // LA BANDEJA NO TAPA UN MENSAJE NUEVO (cuarta vuelta, decisión de Fabrizio, 01-dic-2026): si el paso trae algo que Franco acaba de decir,
  // la bandeja espera encogida hasta que la persona toque «Continuar» o pase un momento de lectura (según lo largo del mensaje). Si en ese
  // rato la persona se puso a escribirle a Franco, no se abre sola. Al reabrir una pregunta desde su etiqueta, se abre al tiro.
  useEffect(() => {
    setCharla([]);
    const reabre = reabrirRef.current;
    setPreguntaK(reabre); reabrirRef.current = null;
    preguntandoRef.current = false;
    const paso = e?.paso;
    if (!paso || reabre || !PASOS_CON_MENSAJE.includes(paso)) { setBandejaAbierta(true); return; }
    setBandejaAbierta(false);
    const texto = hojaRef.current?.querySelector<HTMLElement>('[data-asesoria="hilo"] [data-asesoria^="paso-"]')?.innerText ?? "";
    const t = window.setTimeout(() => { if (!preguntandoRef.current) setBandejaAbierta(true); }, lecturaMs(texto));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e?.paso]);

  // CADA PREGUNTA PARTE ARRIBA (cierre, 01-dic-2026): con el cuadro de alto fijo, el cuerpo de la bandeja se desliza; al pasar a otra pregunta
  // o a otro paso, vuelve al principio (la del financiamiento aparecía sin su título, con el desplazamiento de la del pie).
  useLayoutEffect(() => {
    const c = zonaRef.current?.querySelector<HTMLElement>(".as-bandeja-cuerpo");
    if (c) c.scrollTop = 0;
  }, [preguntaK, e?.paso]);

  // EL DESENFOQUE, BIEN PUESTO (cuarta vuelta, decisión de Fabrizio): la bandeja abierta y su velo viven en la zona bajo la barra de pasos
  // (el encabezado y la barra nunca se desenfocan). El velo va solo si queda al menos un mensaje completo a la vista sobre la bandeja; si no,
  // la bandeja ocupa toda la zona, sin velo («llena»). El hilo deja abajo el alto de la bandeja, para que el último mensaje quede arriba de ella.
  useLayoutEffect(() => {
    const zona = zonaRef.current;
    if (!zona) return;
    const medir = () => {
      const b = zona.querySelector<HTMLElement>('.as-bandeja[data-abierta="1"]:not([data-en-linea])');
      if (!b) { setLlena(false); setAltoBandeja(0); return; }
      const cs = getComputedStyle(b);
      const hijos = Array.from(b.children) as HTMLElement[];
      const natural = hijos.reduce((s, h) => s + (h.classList.contains("as-bandeja-cuerpo") ? h.scrollHeight : h.offsetHeight), 0)
        + (parseFloat(cs.rowGap) || 0) * Math.max(0, hijos.length - 1) + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const msgs = zona.querySelectorAll<HTMLElement>('[data-asesoria="hilo"] :is(.as-bf, .as-bu, .as-yo, .as-puente)');
      const ultimo = msgs[msgs.length - 1];
      const lleno = !ultimo || zona.clientHeight - natural < ultimo.offsetHeight + MARGEN_MENSAJE;
      setLlena(lleno);
      setAltoBandeja(Math.round(natural));
      if (!lleno) { const h = zona.querySelector<HTMLElement>('[data-asesoria="hilo"]'); if (h) h.scrollTop = h.scrollHeight; }
    };
    medir();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => medir()) : null;
    ro?.observe(zona);
    const cuerpo = zona.querySelector(".as-bandeja-cuerpo");
    if (cuerpo?.firstElementChild) ro?.observe(cuerpo.firstElementChild);
    return () => ro?.disconnect();
  }, [bandejaAbierta, e?.paso, preguntaK, charla, e?.numeros, visible]);
  // El hilo es su propio contenedor (Franco en celular, 01-dic-2026): la charla se dibuja dentro, sin portal.
  const preguntar = async (q: string) => {
    if (!e) return;
    const id = Date.now();
    setCharla((xs) => [...xs, { id, q, a: "", estado: "escribiendo" }]);
    const poner = (a: string, estado: ItemCharla["estado"], fin?: { vuelta: string | null; contacto: boolean; puente?: string | null; opciones?: string[] }) =>
      setCharla((xs) => xs.map((x) => (x.id === id ? { ...x, a, estado, ...(fin ?? {}) } : x)));
    // El hilo del paso viaja con la pregunta: Franco no repite lo que ya dijo ni la pregunta de vuelta que ya hizo.
    const hilo = { hechas: charla.map((x) => x.vuelta).filter(Boolean), historial: charla.filter((x) => x.estado === "listo").slice(-4).map((x) => ({ q: x.q, a: x.a })) };
    const corte = new AbortController();
    const reloj = window.setTimeout(() => corte.abort(), LIMITE_MS + 1000);
    try {
      const r = await fetch("/api/asesoria/preguntar", { method: "POST", headers: { "Content-Type": "application/json" }, signal: corte.signal,
        body: JSON.stringify({ pregunta: q, paso: e.paso, numeros: e.numeros, aporte: e.aporte, aporteLibre: libre, comunas: e.donde?.comunas ?? [], experiencia: e.experiencia ?? null, objetivo: e.objetivo ?? null, ...hilo }) });
      if (r.status === 429) { poner(C.charla.tope, "error"); return; }
      if (!r.ok || !r.body) throw new Error(String(r.status));
      const lector = r.body.getReader(); const dec = new TextDecoder(); let buf = ""; let listo = false;
      for (;;) {
        const { value, done } = await lector.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let k: number;
        while ((k = buf.indexOf("\n")) >= 0) {
          const linea = buf.slice(0, k); buf = buf.slice(k + 1);
          if (!linea.trim()) continue;
          const m = JSON.parse(linea) as { t: string; texto?: string; visible?: string; pregunta?: string | null; contacto?: boolean; opciones?: string[] };
          if (m.t === "delta" && m.texto) poner(m.texto, "escribiendo");
          else if (m.t === "fin" && m.visible) {
            // EL PUENTE AL PASO (Franco en celular): lo agrega el código, no el modelo; no va si la respuesta ya termina en su pregunta de vuelta.
            // La ambigua (Franco en celular): «¿Qué quieres saber?» con chips, sin puente (todavía no se respondió nada).
            poner(m.visible, "listo", { vuelta: m.pregunta ?? null, contacto: !!m.contacto, opciones: m.opciones ?? [], puente: m.opciones?.length ? null : puenteTrasRespuesta(m.visible, m.pregunta ?? null, e.paso, e.numeros) });
            listo = true;
          }
          else if (m.t === "error") throw new Error("turno");
        }
      }
      if (!listo) throw new Error("sin fin");
    } catch {
      poner(C.charla.noPude, "error");
    } finally {
      window.clearTimeout(reloj);
    }
  };
  const avisarNuevos = () => {
    cambiar((x) => ({ ...x, interesNuevos: true }));
    capture(EVENTOS_ASESORIA.nuevos, propsBase(prueba, { paso: e?.paso ?? "formula" }));
    if (!p.sinCuenta && e?.paso === "perfil") void fetch("/api/asesoria/interes-nuevos", { method: "POST" }).catch(() => {});
  };

  // La hoja de crear cuenta (con el regalo de siempre) y lo que guarda el alta.
  const registrar = () => { capture(EVENTOS_ASESORIA.cuenta, propsBase(prueba, { fase: "hoja" })); if (e) p.alRegistrar({ comunas: comunasDelRegistro(e, calzan), topeUF: cap?.topeUF ?? 0, deptos: Math.min(3, calzan?.length ?? 0) }); };

  // ── las acciones ──
  const responder = (paso: Paso, respuesta: string | null) => capture(EVENTOS_ASESORIA.paso, propsPaso(paso, respuesta, prueba));
  const partir = () => { cambiar(() => ({ ...ESTADO_INICIAL })); capture(EVENTOS_ASESORIA.abierta, propsBase(prueba)); };
  const cerrar = () => { cambiar((x) => ({ ...x, cerrada: true })); capture(EVENTOS_ASESORIA.cerrada, propsBase(prueba, { paso: e?.paso ?? "burbuja" })); };
  const cerrarBurbuja = () => { cambiar(() => ({ ...ESTADO_INICIAL, cerrada: true })); capture(EVENTOS_ASESORIA.cerrada, propsBase(prueba, { paso: "burbuja" })); };
  const retomar = () => { cambiar((x) => ({ ...x, cerrada: false, sinFiltro: false })); capture(EVENTOS_ASESORIA.retomada, propsBase(prueba, { paso: e?.paso ?? "gancho" })); };

  // EL BOTÓN DE FRANCO (asesoría e2, A2): redondo, abajo a la derecha, siempre la entrada al chat; reemplaza a «Retomar». Se esconde con la
  // burbuja, con la hoja abierta y con la tarjeta de un depto (tapaba sus botones, F23).
  const fab = !p.tapado && (
    <button type="button" className="as-raiz as-fab ph-no-capture" onClick={e ? retomar : partir} aria-label={MI_PERFIL_COPY.abrirChat} data-asesoria="fab" style={{ ["--as-abajo" as string]: `${abajo}px` }}>
      <Icono claro />
    </button>
  );
  if (visible === "nada") return fab || null;

  if (visible === "burbuja") {
    const n = p.conteo && total ? C.burbuja.numero(p.conteo.comprar, total) : null;
    return (
      <section className="as-raiz as-burbuja ph-no-capture" data-asesoria="burbuja" aria-label={C.burbuja.titulo} style={{ ["--as-abajo" as string]: `${abajo}px` }}>
        <div className="as-banda" data-asesoria="burbuja-banda">
          <button type="button" className="as-x as-x-claro" aria-label={C.cerrar} onClick={cerrarBurbuja} data-asesoria="burbuja-cerrar"><X /></button>
          {n && p.conteo && total ? (
            <>
              <p className="as-banda-n"><b data-asesoria="burbuja-numero">{n.n}</b><span>{n.de}</span></p>
              <div className="as-banda-barra" aria-hidden="true"><i style={{ width: `${(p.conteo.comprar / total) * 100}%` }} /><i data-clase="ajustar" style={{ width: `${(p.conteo.ajustar / total) * 100}%` }} /></div>
              <p className="as-banda-k">{C.burbuja.revisados}</p>
            </>
          ) : <p className="as-banda-k">{C.burbuja.revisados}</p>}
        </div>
        <div className="as-burbuja-cuerpo">
          <p className="as-burbuja-t"><Icono />{C.burbuja.titulo}</p>
          <p className="as-burbuja-c">{C.burbuja.cuerpo}</p>
          <button type="button" className="as-principal" data-rojo="1" onClick={partir} data-asesoria="partir">{C.burbuja.boton}</button>
        </div>
      </section>
    );
  }

  // La cuenta sobre el mapa: «4.512 de 19.037 convienen» hasta la fórmula; desde ahí, «3.624 de los 4.512 que convienen te calzan» (F19).
  // Mientras llega la respuesta del alto, la pastilla vuelve a «convienen»: la cifra anterior no es la de este alto.
  // Sin pie, la pastilla vuelve a «convienen» (01-dic-2026): «0 de los 4.488 te calzan» se leía como un portazo.
  const calzanVisto = aportePendiente || soloNuevosMapa ? null : calzan;
  const cuenta = total != null && (
    <p className="as-raiz as-cuenta ph-no-capture" data-asesoria="cuenta" data-n={calzanVisto ? calzanVisto.length : convienen}>
      {calzanVisto
        ? <span className="as-cuenta-t" data-asesoria="cuenta-calzan">{C.calzanDe(calzanVisto.length, convienen)}</span>
        : <><span className="as-cuenta-n">{miles(convienen)} de {miles(total)}</span><span className="as-cuenta-t">{C.convienen}</span></>}
    </p>
  );

  if (visible === "chica" || !e) {
    // Cerrada: la cuenta solo si el filtro sigue puesto (en el perfil, o quitado, el mapa ya muestra su propio contador: F23), y
    // «Retomar» se esconde mientras la tarjeta de un depto está abierta (tapaba sus botones, F23).
    const conCuenta = !!e && e.paso !== "perfil" && !filtroQuitado && !!calzan;
    return (
      <>
        {conCuenta && cuenta}
        {fab}
      </>
    );
  }

  // ── FRANCO EN CELULAR (01-dic-2026, lámina lamina-chat-celular-01dic): el hilo lleva solo mensajes; el paso, en la bandeja ──
  const n = e.numeros;
  const cfgVivo = agregados ? { tasaPct: agregados.tasa, uf: agregados.uf } : null;
  const iPendiente = pendiente(n);
  // Con todo contestado (volvió con «Ajustar mis números»), la bandeja abre en la primera pregunta: las etiquetas reabren las demás.
  const kPregunta: ClavePregunta | null = e.paso === "numeros" ? (preguntaK ?? (iPendiente >= 0 ? PREGUNTAS_UNA[iPendiente].clave : PREGUNTAS_UNA[0].clave)) : null;
  const nPregunta = kPregunta ? PREGUNTAS_UNA.findIndex((x) => x.clave === kPregunta) : -1;
  const conChat = prueba && charlaVisible;
  // LA PREGUNTA QUEDA FIJA HASTA «SIGUIENTE» (recorrido del 01-dic-2026): deducida en cada dibujo, al completar la respuesta la bandeja saltaba
  // sola a la siguiente y se llevaba el campo que se estaba escribiendo. Al primer cambio se fija la pregunta en curso.
  const fijarPregunta = () => { if (e.paso === "numeros" && preguntaK == null && kPregunta) setPreguntaK(kPregunta); };
  const cambiarNumero = <K extends keyof Numeros>(k: K, v: Numeros[K] | undefined) => { fijarPregunta(); cambiar((s) => ({ ...s, numeros: { ...s.numeros, [k]: v } })); };
  const cambiarMonto = (k: string, v: number | undefined) => { fijarPregunta(); cambiar((s) => ({ ...s, numeros: { ...s.numeros, montos: { ...s.numeros.montos, [k]: v } } })); };
  // UNA SOLA PREGUNTA DE PLATA AL MES (decisión de Fabrizio): la cuota del pie y el aporte son el mismo dato. Con el pie en cuotas, también
  // queda como la cuota (para el tope de los nuevos), con su chip y su monto exacto.
  const elegirPlata = (m: number) => cambiar((s) => ({
    ...s, aporte: (m >= ALTO_MAXIMO ? ALTO_MAXIMO : m) as Aporte, aporteLibre: m >= ALTO_MAXIMO,
    numeros: s.numeros.pie === CHIP_PIE_CUOTAS.id ? { ...s.numeros, cuota: (chipDeMonto("cuota", m) ?? "c1") as Numeros["cuota"], montos: { ...s.numeros.montos, cuota: m } } : s.numeros,
  }));
  const terminarNumeros = () => { responder("numeros", null); cambiar((s) => ({ ...s, paso: s.ajuste ? "aporte" : "formula" })); };
  const siguientePregunta = () => {
    const i = pendiente(e.numeros);
    if (i < 0) { setPreguntaK(null); terminarNumeros(); return; }
    setPreguntaK(PREGUNTAS_UNA[i].clave);
  };
  // CON CHIPS SE AVANZA AL TOCAR (cuarta vuelta, decisión de Fabrizio, 01-dic-2026): el chip deja ver que quedó marcado un instante y pasa
  // a la siguiente. «Siguiente» queda para los campos escritos (renta, edad, pie, deudas, la renta que se suma) y para lo que espera algo
  // más (el financiamiento que no mueve el tope).
  avanzarRef.current = siguientePregunta;
  const avanzarSolo = () => { window.setTimeout(() => avanzarRef.current(), AVANCE_MS); };
  const finSinEfecto = (f: Financiamiento) => (cfgVivo ? financiamientoSinEfecto(n, f, cfgVivo) : false);
  const conSiguiente = (k: ClavePregunta) => CON_CAMPO.includes(k) || (k === "compra" && n.compra === "dos") || (k === "pie" && (n.pie === "p1" || n.pie === CHIP_PIE_CUOTAS.id))
    || (k === "financiamiento" && n.financiamiento != null && finSinEfecto(n.financiamiento));
  const saltarPregunta = (k: ClavePregunta) => {
    // Saltar deja lo prudente: 80 % de financiamiento y «sin preaprobación».
    const v = k === "financiamiento" ? { financiamiento: 80 as Financiamiento } : { preaprobado: "no" as Numeros["preaprobado"] };
    const nuevos = { ...e.numeros, ...v };
    cambiar((s) => ({ ...s, numeros: { ...s.numeros, ...v } }));
    const i = pendiente(nuevos);
    if (i < 0) { setPreguntaK(null); terminarNumeros(); } else setPreguntaK(PREGUNTAS_UNA[i].clave);
  };
  const reabrir = (k: ClavePregunta) => { reabrirRef.current = k; setPreguntaK(k); setBandejaAbierta(true); if (e.paso !== "numeros") cambiar((s) => ({ ...s, paso: "numeros" })); };
  // Dónde: «Cerca del metro», «Donde más rinde» y después las comunas con más deptos que le alcanzan (decisión de Fabrizio, 01-dic-2026).
  const alDondeModo = (m: "metro" | "rinde") => {
    if (m === "metro") { cambiar((s) => ({ ...s, donde: { modo: "metro", comunas: [] } })); return; }
    const porComuna = new Map<string, number>();
    for (const x of calzan ?? []) porComuna.set(x.comuna, (porComuna.get(x.comuna) ?? 0) + 1);
    const cs = comunasQueMasRinden(agregados?.rinde ?? [], porComuna);
    cambiar((s) => ({ ...s, donde: cs.length ? { modo: "rinde", comunas: cs } : null }));
  };
  const alternarComuna = (c: string) => cambiar((s) => {
    const ya = s.donde?.modo === "comunas" ? s.donde.comunas : [];
    const nuevas = ya.includes(c) ? ya.filter((y) => y !== c) : [...ya, c];
    return { ...s, donde: nuevas.length ? { modo: "comunas", comunas: nuevas } : null };
  });
  // Al pasar a Tus deptos: la plata al mes ya dicha para el pie se usa (marcada); si no, se pregunta.
  const aTusDeptos = (donde: EstadoAsesoria["donde"]) => cambiar((s) => {
    const yaDicha = s.numeros.pie === CHIP_PIE_CUOTAS.id && s.aporte != null;
    return { ...s, donde: donde ?? s.donde, paso: "aporte", ...(yaDicha ? {} : { aporte: null, aporteLibre: false }) };
  });
  const yaDichaPlata = n.pie === CHIP_PIE_CUOTAS.id && e.aporte != null;
  const tope = cap && cap.topeUF > 0 ? lineaTope({ pieUF: cap.pieUF, financiamiento: cap.financiamiento, topeUF: cap.topeUF }) : null;
  const lupaPaso = e.paso === "lupa" || (e.paso === "cierre" && p.sinCuenta);
  const conBandeja = e.paso !== "perfil" && !(e.paso === "cierre" && !p.sinCuenta);

  const hilo = (
    <div className="as-conv as-hilo" data-asesoria="hilo">
      {PASO_N[e.paso] >= PASO_N.numeros && <Etiquetas items={etiquetasDe(n)} alTocar={reabrir} />}
      {e.paso === "gancho" && <Gancho parte="hilo" alResponder={() => {}} />}
      {e.paso === "objetivo" && e.experiencia && <Objetivo parte="hilo" experiencia={e.experiencia} alResponder={() => {}} />}
      {e.paso === "numeros" && e.objetivo && <AntesDeNumeros parte="hilo" objetivo={e.objetivo} alSeguir={() => setBandejaAbierta(true)} />}
      {e.paso === "formula" && <Formula parte="hilo" cap={cap} alcanzan={aportePendiente ? null : calzan?.length ?? null} plazoCorto={plazoCortoDe(agregados, plazo)} palanca={palancaCero}
        frena={cap ? topeConMasPie(cap) : null} interesNuevos={e.interesNuevos === true} alAvisar={avisarNuevos} alAvisarSinPie={avisarSinPie} sinCuenta={p.sinCuenta}
        alAjustar={() => {}} alSeguir={() => {}} palancaFin={palancaFin} plataMes={e.aporteLibre ? null : e.aporte ?? null} />}
      {e.paso === "donde" && (
        <div className="as-conv" data-asesoria="paso-donde">
          {tope && <p className="as-puente" data-inicio="1" data-asesoria="linea-tope">{tope}</p>}
          {e.donde?.modo === "rinde" && <p className="as-bf">{C.donde.rindeElegidas(e.donde.comunas)}</p>}
        </div>
      )}
      {e.paso === "aporte" && (
        <div className="as-conv" data-asesoria="paso-aporte">
          <p className="as-bf" data-inicio="1">{C.tusDeptos.intro}</p>
        </div>
      )}
      {lupaPaso && <LupaPaso parte="hilo" lupa={e.lupa} tipoRenta={n.tipoRenta ?? null} alResponder={() => {}} alSeguir={() => {}} />}
      {e.paso === "cierre" && !p.sinCuenta && <Cierre cargando={cargandoPerfil} error={errorPerfil} alReintentar={() => { setErrorPerfil(false); }} />}
      {e.paso === "perfil" && !p.sinCuenta && <PerfilListo />}
      {charla.length > 0 && <Charla items={charla} alOpcion={(q) => void preguntar(q)} />}
    </div>
  );

  const bandeja = !conBandeja ? null : (() => {
    const base = { paso: e.paso, titulo: ETAPAS_NOMBRE[e.paso], falta: faltaDe(e.paso, n), abierta: bandejaAbierta, conChat, alAbrir: () => setBandejaAbierta(true), alEncoger: () => setBandejaAbierta(false) };
    if (e.paso === "gancho") return <Bandeja {...base}><p className="as-pregunta-t">{C.gancho.pregunta}</p><Gancho parte="acciones" alResponder={(x) => { responder("gancho", x); cambiar((s) => ({ ...s, experiencia: x, paso: "objetivo" })); }} /></Bandeja>;
    if (e.paso === "objetivo" && e.experiencia) return <Bandeja {...base}><p className="as-pregunta-t">{C.preguntaObjetivo}</p><Objetivo parte="acciones" experiencia={e.experiencia} alResponder={(x) => { responder("objetivo", x); cambiar((s) => ({ ...s, objetivo: x, paso: "numeros" })); }} /></Bandeja>;
    if (e.paso === "numeros" && kPregunta) {
      const saltable = PREGUNTAS_UNA[nPregunta].saltable;
      return (
        <Bandeja {...base} meta={`Pregunta ${nPregunta + 1} de ${PREGUNTAS_UNA.length}`}
          principal={conSiguiente(kPregunta) ? { texto: "Siguiente", alTocar: siguientePregunta, deshabilitado: !respondida(kPregunta, n), dato: "numeros-siguiente" } : null}
          secundario={saltable ? { texto: "Saltar", alTocar: () => saltarPregunta(kPregunta), dato: "numeros-saltar" } : null}>
          <PreguntaUna key={kPregunta} k={kPregunta} valores={n} uf={agregados?.uf ?? null} premio={cfgVivo ? premioEnVivo(n, cfgVivo) : null}
            alCambiar={cambiarNumero} alMonto={cambiarMonto} alCuota={elegirPlata} cuota={n.pie === CHIP_PIE_CUOTAS.id ? e.aporte : null}
            alAvanzar={avanzarSolo} finSinEfecto={finSinEfecto} />
        </Bandeja>
      );
    }
    // El tope se lee en el hilo (la cifra, las barras y cuántos alcanzan): la bandeja va en línea con «Seguir», sin tapar el resultado.
    if (e.paso === "formula") return (
      <Bandeja {...base} abierta enLinea>
        <Formula parte="acciones" cap={cap} alcanzan={aportePendiente ? null : calzan?.length ?? null} plazoCorto={null} palanca={null} frena={null}
          interesNuevos={e.interesNuevos === true} alAvisar={avisarNuevos} alAvisarSinPie={avisarSinPie} sinCuenta={p.sinCuenta}
          alAjustar={() => { responder("formula", "ajustar"); cambiar((s) => ({ ...s, paso: "numeros" })); }}
          alSeguir={() => { responder("formula", null); cambiar((s) => ({ ...s, paso: PROYECTOS_VISIBLE ? "proyecto" : "donde" })); }} />
      </Bandeja>
    );
    // Dónde va en línea sobre el mapa a media altura; al preguntarle algo a Franco se encoge como en los demás pasos y la conversación
    // sube a casi toda la pantalla, para leer la respuesta entera (paseo a 390, 01-dic-2026: a media altura quedaban ~80 px de hilo).
    if (e.paso === "donde") return (
      <Bandeja {...base} abierta={bandejaAbierta} enLinea={bandejaAbierta}
        principal={{ texto: "Ver mis deptos", alTocar: () => { responder("donde", e.donde?.modo ?? null); aTusDeptos(null); }, dato: "donde-listo" }}
        secundario={{ texto: "Saltar", alTocar: () => { responder("donde", "saltar"); aTusDeptos({ modo: "comunas", comunas: [] }); }, dato: "donde-saltar" }}>
        <div className="as-pregunta">
          <p className="as-pregunta-t">¿Dónde buscamos?</p>
          <p className="as-pregunta-c">Marca comunas aquí o tócalas en el mapa. Puedes saltarlo.</p>
          <FilaChips dato="donde-op" elegido={null} alElegir={(id: string) => (id === "metro" || id === "rinde" ? alDondeModo(id) : alternarComuna(id))}
            ops={[{ id: "metro", texto: C.donde.metro }, { id: "rinde", texto: C.donde.rinde }, ...comunasDonde.map((c) => ({ id: c, texto: c }))]}
            presionado={(id: string) => (id === "metro" ? e.donde?.modo === "metro" : id === "rinde" ? e.donde?.modo === "rinde" : !!e.donde?.comunas.includes(id))} />
        </div>
      </Bandeja>
    );
    if (e.paso === "aporte") return (
      <Bandeja {...base} principal={{ texto: "Seguir", alTocar: () => { responder("aporte", libre ? "libre" : String(e.aporte)); cambiar((s) => ({ ...s, paso: s.ajuste ? "cierre" : "lupa" })); }, deshabilitado: e.aporte == null, dato: "aporte-seguir" }}>
        <PlataMes valor={e.aporte == null ? null : libre ? ALTO_MAXIMO : e.aporte} alElegir={elegirPlata} yaDicha={yaDichaPlata} conteos={conteosMes} />
        {topado && <p className="as-error" role="status">{C.alMes.tope}</p>}
      </Bandeja>
    );
    if (lupaPaso) return (
      <Bandeja {...base}>
        {e.lupa == null && <p className="as-pregunta-t">{C.lupa.pregunta}</p>}
        <LupaPaso parte="acciones" lupa={e.lupa} tipoRenta={n.tipoRenta ?? null} alResponder={(x) => { responder("lupa", x); cambiar((s) => ({ ...s, lupa: x })); }}
          alSeguir={() => {
            // Sin cuenta, la hoja de crear cuenta; con cuenta (también sin perfil, desde el botón de Franco), el cierre: guarda y va a la página.
            const destino = trasLaLupa(p.sinCuenta);
            if (destino === "registro") { cambiar((s) => ({ ...s, registroPedido: true })); registrar(); return; }
            cambiar((s) => ({ ...s, paso: "cierre" }));
          }} />
      </Bandeja>
    );
    return null;
  })();

  const modo = e.paso === "donde" && bandejaAbierta ? "donde" : "conversa";
  return (
    <>
      {e.paso !== "perfil" && cuenta}
      <section ref={hojaRef} className="as-raiz as-hoja ph-no-capture" data-asesoria="hoja" data-paso={e.paso} data-modo={modo} aria-label={C.franco} style={{ ["--as-abajo" as string]: `${abajo}px` }}>
        <div className="as-cab">
          <div className="as-quien"><Icono chico /><p className="as-quien-n" data-asesoria="encabezado"><b>{C.franco}</b></p></div>
          {/* En el perfil, la entrada a Mi perfil de inversión; las etapas con nombre van debajo (Franco en celular). */}
          {(e.paso === "perfil" || (p.tienePerfil && !e.ajuste && e.paso === "gancho")) && <a className="as-mi-perfil" href={URL_MI_PERFIL} data-asesoria="mi-perfil">{MI_PERFIL_COPY.enMenu}</a>}
          <button type="button" className="as-x" style={{ margin: 0 }} aria-label={C.cerrar} onClick={cerrar} data-asesoria="cerrar"><X size={18} /></button>
        </div>
        {e.paso !== "perfil" && <Etapas paso={e.paso} />}
        <div ref={zonaRef} className="as-zona" data-asesoria="zona" data-llena={llena ? "1" : undefined} data-tapa={!llena && altoBandeja > 0 ? "1" : undefined}
          style={{ ["--as-alto-bandeja" as string]: `${altoBandeja}px` }}>
          {hilo}
          {bandeja}
          {conChat && <Preguntar ocupado={charla.some((x) => x.estado === "escribiendo")} alPreguntar={(q) => void preguntar(q)} alEnfocar={() => { preguntandoRef.current = true; setBandejaAbierta(false); }} />}
        </div>
      </section>
    </>
  );
}

/** Los nombres de la bandeja encogida: la etapa del paso. */
const ETAPAS_NOMBRE: Record<Paso, string> = { gancho: "Objetivo", objetivo: "Objetivo", numeros: "Tus números", formula: "Tus números", proyecto: "Tus números", donde: "Dónde", aporte: "Tus deptos", lupa: "Tus deptos", cierre: "Cuenta", perfil: "Cuenta" };

/** Las comunas de Dónde: las que tienen más deptos que le alcanzan (las ocho primeras). */
function comunasTop(calzan: readonly PinMapa[] | null): string[] {
  const m = new Map<string, number>();
  for (const x of calzan ?? []) m.set(x.comuna, (m.get(x.comuna) ?? 0) + 1);
  return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c]) => c);
}

/** «Lo que ya me contaste» (lámina 1): una etiqueta por respuesta, en palabras. */
function etiquetasDe(n: Partial<Numeros>): Etiqueta[] {
  const out: Etiqueta[] = [];
  const renta = n.montos?.renta ?? CHIPS_RENTA.find((x) => x.id === n.renta)?.valor;
  if (n.tipoRenta) out.push({ clave: "tipoRenta", texto: n.tipoRenta === "contrato" ? "Con contrato" : n.tipoRenta === "boletas" ? "Con boletas" : "Contrato y boletas" });
  if (renta != null && n.renta) out.push({ clave: "renta", texto: `${montoEnMillones(renta)} al mes` });
  if (n.compra) out.push({ clave: "compra", texto: n.compra === "solo" ? "Compro solo" : "Sumo una renta" });
  if (typeof n.montos?.edad === "number") out.push({ clave: "edad", texto: `${n.montos.edad} años` });
  if (n.pie === CHIP_PIE_CUOTAS.id) out.push({ clave: "pie", texto: "Pie en cuotas" });
  else if (n.pie) out.push({ clave: "pie", texto: `Pie UF ${miles(n.montos?.pie ?? CHIPS_PIE.find((x) => x.id === n.pie)?.valor ?? 0)}` });
  if (n.financiamiento) out.push({ clave: "financiamiento", texto: `${n.financiamiento} % de financiamiento` });
  if (n.deudas) out.push({ clave: "deudas", texto: n.deudas === "d0" ? "Sin deudas" : `${pesos(n.montos?.deudas ?? CHIPS_DEUDAS.find((x) => x.id === n.deudas)?.valor ?? 0)} en deudas` });
  if (n.preaprobado) out.push({ clave: "preaprobado", texto: n.preaprobado === "tengo" ? "Con preaprobación" : n.preaprobado === "tramite" ? "Preaprobación en trámite" : "Sin preaprobación" });
  return out;
}

// EL ORDEN DEL RECORRIDO (Franco en celular, 01-dic-2026): Dónde antes que el aporte, que pasa a Tus deptos (celular.ts › ORDEN).
const PASO_N: Record<Paso, number> = ORDEN;

/** Dónde queda el scroll al abrir una pantalla (E15): el último `data-inicio` arriba, con 8 px de aire; sin marca, el primer mensaje
 *  de Franco. Exportada para el tier ASESORIA. */
export function scrollAlInicio(conv: HTMLElement): number {
  const marcas = conv.querySelectorAll<HTMLElement>("[data-inicio]");
  const el = marcas.length ? marcas[marcas.length - 1] : conv.querySelector<HTMLElement>(".as-bf, .as-tarjeta");
  if (!el) return 0;
  return Math.max(0, Math.round(el.getBoundingClientRect().top - conv.getBoundingClientRect().top + conv.scrollTop - 8));
}

/** Las comunas que guarda el alta (perfil_busqueda del semanal): las elegidas o, con metro, las de los que calzan (máx. 8). */
function comunasDelRegistro(e: EstadoAsesoria, calzan: readonly PinMapa[] | null): string[] {
  if (e.donde && (e.donde.modo === "comunas" || e.donde.modo === "rinde") && e.donde.comunas.length) return e.donde.comunas.slice(0, 8);
  const n = new Map<string, number>();
  for (const x of calzan ?? []) n.set(x.comuna, (n.get(x.comuna) ?? 0) + 1);
  return Array.from(n.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c]) => c);
}

function X({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
}

/** La marca de Franco: «f.» sin fondo (asesoría e2, 30-nov-2026, pedido de Fabrizio; reemplaza al ícono cuadrado negro). */
function Icono({ chico = false, claro = false }: { chico?: boolean; claro?: boolean }) {
  return <span className="as-avatar" data-chico={chico ? "1" : undefined}><MarcaF tamano={chico ? 24 : 28} color={claro ? "#FFFFFF" : "var(--franco-text)"} /></span>;
}

// ── P0 · el gancho ──────────────────────────────────────────────────────────
// LA PARTE (Franco en celular, 01-dic-2026): cada paso dibuja sus mensajes en el hilo («hilo») y sus chips y botones en la bandeja
// («acciones»); el contenido y sus marcas son los de siempre, solo cambia dónde se dibujan.
type Parte = "hilo" | "acciones" | "todo";

function Gancho({ alResponder, parte = "todo" }: { alResponder: (x: "primera" | "uno" | "varios") => void; parte?: Parte }) {
  // El paso 0 parte con la pregunta (tercera vuelta, 27-nov-2026): el universo ya lo mostró la burbuja.
  const hilo = (
      <div className="as-conv" data-asesoria="paso-gancho">
        <p className="as-bf" data-inicio="1">{C.gancho.pregunta}</p>
      </div>
  );
  const acciones = (
      <FilaChips dato="exp" ops={C.experiencia} elegido={null} alElegir={alResponder} />
  );
  return parte === "hilo" ? hilo : parte === "acciones" ? acciones : <>{hilo}{acciones}</>;
}

// ── P1 · la experiencia ─────────────────────────────────────────────────────
function Objetivo({ experiencia, alResponder, parte = "todo" }: { experiencia: "primera" | "uno" | "varios"; alResponder: (x: "arriendo" | "plusvalia" | "ambas" | "no_se") => void; parte?: Parte }) {
  const texto = C.experiencia.find((o) => o.id === experiencia)!.texto;
  const hilo = (
      <div className="as-conv" data-asesoria="paso-objetivo">
        <p className="as-bu">{texto}</p>
        <p className="as-bf" data-inicio="1">{C.reaccionExperiencia[experiencia]}</p>
        <p className="as-bf">{C.preguntaObjetivo}</p>
      </div>
  );
  const acciones = (
      <FilaChips dato="obj" ops={C.objetivo} elegido={null} alElegir={alResponder} />
  );
  return parte === "hilo" ? hilo : parte === "acciones" ? acciones : <>{hilo}{acciones}</>;
}

// ── P2 · el objetivo ────────────────────────────────────────────────────────
function AntesDeNumeros({ objetivo, alSeguir, parte = "todo" }: { objetivo: "arriendo" | "plusvalia" | "ambas" | "no_se"; alSeguir: () => void; parte?: Parte }) {
  const texto = C.objetivo.find((o) => o.id === objetivo)!.texto;
  // SIN LA TARJETA DEL CAP RATE POR COMUNA NI «Ahora tus números, con rangos» (decisión de Fabrizio, 01-dic-2026): la tarjeta recomendaba
  // solo por arriendo y eso cambia con la regla nueva. Queda la reacción al objetivo; la bandeja pasa a Tus números.
  const hilo = (
      <div className="as-conv" data-asesoria="paso-numeros-antes">
        <p className="as-bu">{texto}</p>
        <p className="as-bf" data-inicio="1">{C.reaccionObjetivo[objetivo]}</p>
      </div>
  );
  const acciones = <div className="as-pie"><button type="button" className="as-principal" onClick={alSeguir} data-asesoria="llenar-numeros">{C.llenarNumeros}</button></div>;
  return parte === "hilo" ? hilo : parte === "acciones" ? acciones : <>{hilo}{acciones}</>;
}

// ── FRANCO CONVERSA: el hilo y el campo ─────────────────────────────────────
/** Un turno del hilo: la pregunta, lo que se ve, la pregunta de vuelta que agregó el código y si va el botón para escribir al equipo. */
interface ItemCharla { id: number; q: string; a: string; estado: "escribiendo" | "listo" | "error"; vuelta?: string | null; contacto?: boolean; puente?: string | null; opciones?: string[] }
function Charla({ items, alOpcion }: { items: ItemCharla[]; alOpcion: (q: string) => void }) {
  const fin = useRef<HTMLDivElement>(null);
  const ultimo = items[items.length - 1];
  useEffect(() => { fin.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [items.length, ultimo?.a, ultimo?.estado]);
  return (
    <>
      {items.map((x) => (
        <div key={x.id} className="as-charla-par" data-asesoria="charla">
          <p className="as-yo">{x.q}</p>
          <p className="as-bf" data-asesoria={x.estado === "listo" ? "charla-respuesta" : x.estado === "error" ? "charla-error" : "charla-escribiendo"}>{x.a || C.charla.escribiendo}</p>
          {x.contacto && <a className="as-charla-equipo" href={CONTACTO_EQUIPO.href} data-asesoria="charla-contacto">{CONTACTO_EQUIPO.texto}</a>}
          {/* La ambigua: las opciones como chips en la conversación; tocar una pregunta esa. */}
          {!!x.opciones?.length && <div className="as-charla-opciones">{x.opciones?.map((o) => <button key={o} type="button" className="as-charla-op" onClick={() => alOpcion(o)} data-asesoria="charla-opcion">{o}</button>)}</div>}
          {x.puente && <p className="as-puente" data-asesoria="charla-puente">{x.puente}</p>}
        </div>
      ))}
      <div ref={fin} />
    </>
  );
}

// EL CAMPO SIN TRABAJO MIENTRAS SE ESCRIBE (tercera vuelta, 01-dic-2026): el texto vive en el input, no en el estado de React; solo
// cambia el estado cuando el botón pasa de deshabilitado a habilitado (al cruzar los 2 caracteres), no en cada tecla.
function Preguntar({ ocupado, alPreguntar, alEnfocar }: { ocupado: boolean; alPreguntar: (q: string) => void; alEnfocar?: () => void }) {
  const campo = useRef<HTMLInputElement>(null);
  const [corto, setCorto] = useState(true);
  const enviar = () => {
    const el = campo.current; const t = el?.value.trim() ?? "";
    if (!el || t.length < 2 || ocupado) return;
    alPreguntar(t); el.value = ""; setCorto(true);
  };
  return (
    <form className="as-preguntar" onSubmit={(ev) => { ev.preventDefault(); enviar(); }}>
      <input ref={campo} type="text" defaultValue="" onInput={(ev) => { const c = ev.currentTarget.value.trim().length < 2; if (c !== corto) setCorto(c); }}
        onFocus={alEnfocar} maxLength={MAX_LARGO_PREGUNTA} placeholder={C.charla.campo} aria-label={C.charla.campo} enterKeyHint="send" autoComplete="off" data-asesoria="preguntar" />
      <button type="submit" disabled={ocupado || corto} aria-label={C.charla.enviar} data-asesoria="preguntar-enviar">↑</button>
    </form>
  );
}

// ── P3 · tus números ────────────────────────────────────────────────────────

// ── P3 · la fórmula ─────────────────────────────────────────────────────────
/** «Con tu plazo de 20 años, convienen X de los Y»: de los agregados (cuántos, nunca cuáles). null con 30 años o sin datos. */
function plazoCortoDe(a: Agregados | null, plazo: number): { plazo: number; x: number; y: number } | null {
  const d = a?.dist?.[String(plazo)];
  if (plazo >= 30 || !d || a?.total == null) return null;
  return { plazo, x: d.reduce((s, n) => s + n, 0), y: a.total };
}

/** «Avísame» de los nuevos (27-nov-2026): una salida —no una pregunta— solo cuando calzan menos de 3 (C11); se guarda en el perfil. */
function OfertaNuevos({ dicho, alAvisar }: { dicho: boolean; alAvisar: () => void }) {
  if (dicho) return <p className="as-bf" data-asesoria="nuevos-listo">{C.nuevos.listo}</p>;
  return (
    <div className="as-oferta" data-asesoria="nuevos">
      <p className="as-bf">{C.nuevos.oferta}</p>
      <button type="button" className="as-depto-ver" onClick={alAvisar} data-asesoria="nuevos-avisame">{C.nuevos.boton}</button>
    </div>
  );
}

/** LA TARJETA DEL TOPE (G24): la cifra grande en la banda del degradado y, debajo, los dos límites como barras; el que manda, en azul. */
// EL TOPE UNA SOLA VEZ (cuarta vuelta, decisión de Fabrizio, 01-dic-2026): la cifra en la banda, con el pie y el financiamiento como bajada.
// El detalle —por renta, por pie y «sin esas deudas»— queda en «¿Cómo lo calculé?» (TopeDetalle).
function TarjetaTope({ cap, inicio = false }: { cap: Capacidad; inicio?: boolean }) {
  const F = C.formula;
  return (
    <div className="as-tope" data-asesoria="tope" data-inicio={inicio ? "1" : undefined}>
      <div className="as-banda">
        <span className="as-banda-k">{F.puedes}</span>
        <span className="as-banda-grande" data-asesoria="tope-cifra">{fUF(cap.topeUF)}</span>
        {cap.pieUF > 0 && <span className="as-banda-k" data-asesoria="tope-con">{lineaTopeCon({ pieUF: cap.pieUF, financiamiento: cap.financiamiento })}</span>}
        <span className="as-banda-k">{F.sujeto}</span>
      </div>
    </div>
  );
}

/** El detalle del tope, dentro de «¿Cómo lo calculé?»: por renta y por pie con sus barras, y «sin esas deudas» si las deudas limitan. */
function TopeDetalle({ cap }: { cap: Capacidad }) {
  const F = C.formula;
  const filas = [
    { clave: "renta", etiqueta: cap.limita === "deudas" ? F.barraRenta.deudas : F.barraRenta.renta, valor: cap.topeRentaUF },
    ...(cap.topePieUF != null ? [{ clave: "pie", etiqueta: F.barraPie(cap.pieUF), valor: cap.topePieUF }] : []),
  ];
  const max = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <div className="as-tope-filas" data-asesoria="tope-detalle">
      {filas.map((f) => (
        <div key={f.clave} className="as-tope-fila" data-asesoria={`tope-${f.clave}`} data-manda={f.valor === cap.topeUF ? "1" : undefined}>
          <div className="as-tope-l"><span>{f.etiqueta}</span><b>{fUF(f.valor)}</b></div>
          <i className="as-tope-barra"><span style={{ width: `${Math.round((f.valor / max) * 100)}%` }} /></i>
          {/* Las deudas a la vista (parte C, 01-dic-2026): una línea bajo la barra de la renta, solo si las deudas son lo que limita. */}
          {f.clave === "renta" && cap.topeSinDeudasUF != null && <span className="as-k" data-asesoria="tope-sin-deudas">{F.sinDeudas(cap.topeSinDeudasUF)}</span>}
        </div>
      ))}
    </div>
  );
}

function Formula({ cap, alcanzan, plazoCorto, palanca, frena, interesNuevos, alAvisar, alAvisarSinPie, sinCuenta, alAjustar, alSeguir, parte = "todo", palancaFin = null, plataMes = null }: { cap: Capacidad | null; alcanzan: number | null; plazoCorto: { plazo: number; x: number; y: number } | null; palanca: { pieUF: number; n: number } | null; frena: number | null; interesNuevos: boolean; alAvisar: () => void; alAvisarSinPie: () => void; sinCuenta: boolean; alAjustar: () => void; alSeguir: () => void; parte?: Parte;
  /** Parte A (01-dic-2026): «Con tu pie de UF X y 80 % de financiamiento…» y la palanca del financiamiento (solo si suma deptos). */
  palancaFin?: string | null;
  /** La plata al mes (el aporte, la fuente única): la cuota del pie es el mismo dato (decisión de Fabrizio, 01-dic-2026). */
  plataMes?: number | null }) {
  const F = C.formula;
  const [verCuenta, setVerCuenta] = useState(false);
  if (!cap) return parte === "acciones" ? null : <div className="as-conv"><p className="as-bf">…</p></div>;
  const tasa = cap.tasaPct.toLocaleString("es-CL", { maximumFractionDigits: 2 });
  const cero = cap.topeUF <= 0 && cap.creditoUF <= 0;
  // SIN PIE, O SIN USADOS QUE LE ALCANCEN POR EL PIE (parte C, 01-dic-2026): ningún depto que no puede comprar; el mensaje de los nuevos
  // (sin tope de nuevos: cada proyecto tiene sus condiciones), «Avísame» y la vuelta a Tus números.
  const soloNuevos = !cero && (cap.pieUF === 0 || (cap.limita === "pie" && alcanzan === 0));
  const hilo = (
      <div className="as-conv" data-asesoria="paso-formula">
        {cero ? <p className="as-bf" data-inicio="1">{F.cero}</p> : soloNuevos && cap.pieUF === 0 ? null : <TarjetaTope cap={cap} inicio />}
        {soloNuevos && (
          <div className="as-oferta" data-asesoria="cuotas-nuevos">
            <p className="as-bf" data-inicio={cap.pieUF === 0 ? "1" : undefined}>{(plataMes ?? cap.cuotaPieCLP) != null ? C.cuotasNuevos.conCuota((plataMes ?? cap.cuotaPieCLP)!) : C.cuotasNuevos.sinCuota}</p>
            {/* Sin cuenta no dice «Listo»: todavía no se guardó nada (01-dic-2026). */}
            {interesNuevos && !sinCuenta ? <span className="as-k" data-asesoria="nuevos-listo">{C.nuevos.listo}</span> : null}
          </div>
        )}
        {/* «ASÍ LO CALCULO», PLEGADO (tercera vuelta, 27-nov-2026): la tarjeta del tope es lo principal; la cuenta, si la pide. */}
        {/* Sin pie no hay tarjeta del tope: tampoco «¿Cómo lo calculé?» (parte C, 01-dic-2026). */}
        {!(soloNuevos && cap.pieUF === 0) && <button type="button" className="as-secundario as-ver-cuenta" aria-expanded={verCuenta} onClick={() => setVerCuenta((v) => !v)} data-asesoria="ver-cuenta">{verCuenta ? F.ocultarCuenta : F.verCuenta}</button>}
        {verCuenta && (
          <div className="as-tarjeta" data-asesoria="cuenta-formula">
            <p className="as-tarjeta-t">{F.titulo}</p>
            {!cero && <TopeDetalle cap={cap} />}
            <div className="as-paso"><span className="as-paso-n">1</span><div className="as-paso-c">
              <span>{F.porRenta({ renta: cap.rentaCLP, computable: cap.rentaComputableCLP, pctComputable: cap.rentaComputablePct, plazo: cap.plazo, tasa })}</span>
              <b data-asesoria="formula-renta">{F.porRentaCifra(cap.creditoUF, cap.pieUF, cap.porRentaUF)}</b>
            </div></div>
            <div className="as-paso"><span className="as-paso-n">2</span><div className="as-paso-c">
              <span>{F.porPie}</span>
              {cap.porPieUF != null && <b data-asesoria="formula-pie">{F.porPieCifra(cap.pieUF, cap.porPieUF)}</b>}
            </div></div>
            <div className="as-paso"><span className="as-paso-n">3</span><div className="as-paso-c">
              <span>{cero ? F.sinCuota(cap.cargaMaxPct) : F.deudas(cap.cargaPct, cap.cargaMaxPct)}</span>
              <b>{cero ? F.noPasa : F.pasa}</b>
            </div></div>
            <span className="as-k">{F.rangos}</span>
          </div>
        )}
        {!cero && frena != null && frena > cap.topeUF && <p className="as-bf" data-asesoria="formula-frena">{F.frenaPie(frena)}</p>}
        {!cero && plazoCorto && <p className="as-bf" data-asesoria="plazo-corto">{F.plazoCorto(plazoCorto.plazo, plazoCorto.x, plazoCorto.y)} {F.plazoPorQue}</p>}
        {!soloNuevos && alcanzan != null && alcanzan > 0 && !cero && <p className="as-bf" data-asesoria="formula-alcanzan">{F.filtre(alcanzan)}</p>}
        {!cero && !soloNuevos && alcanzan === 0 && <p className="as-bf" data-asesoria="formula-cero">{F.ceroDeptos}</p>}
        {!cero && !soloNuevos && alcanzan === 0 && palanca && <p className="as-bf" data-asesoria="formula-palanca">{C.perfil.palancaPie(palanca.pieUF, 0, palanca.n, lugarPalanca(null, 0))}</p>}
        {!cero && !soloNuevos && alcanzan != null && alcanzan < 3 && <OfertaNuevos dicho={interesNuevos} alAvisar={alAvisar} />}
        {!cero && !soloNuevos && palancaFin && <p className="as-bf" data-asesoria="palanca-financiamiento">{palancaFin}</p>}
      </div>
  );
  // Con 0 que le alcanzan (o sin cuota por las deudas): dos salidas, «Ajustar mis números» (principal) y «Seguir igual».
  const acciones = (
      soloNuevos ? (
        // «Avísame» es el principal y «Volver a Tus números» el secundario (01-dic-2026, decisión de Fabrizio).
        <div className="as-pie as-pie-dos">
          <button type="button" className="as-principal" onClick={alAvisarSinPie} data-asesoria="cuotas-avisame">{C.nuevos.boton}</button>
          <button type="button" className="as-secundario" onClick={alAjustar} data-asesoria="cuotas-volver">{C.cuotasNuevos.volver}</button>
        </div>
      ) : cero || alcanzan === 0 ? (
        <div className="as-pie as-pie-dos">
          <button type="button" className="as-principal" onClick={alAjustar} data-asesoria="formula-ajustar">{F.ajustar}</button>
          <button type="button" className="as-secundario" onClick={alSeguir} data-asesoria="formula-seguir-igual">{F.seguirIgual}</button>
        </div>
      ) : (
        <div className="as-pie"><button type="button" className="as-principal" onClick={alSeguir} data-asesoria="formula-seguir">{F.seguir}</button></div>
      )
  );
  return parte === "hilo" ? hilo : parte === "acciones" ? acciones : <>{hilo}{acciones}</>;
}

// ── P5 · al mes ─────────────────────────────────────────────────────────────
const TOPE_SLIDER = APORTES[APORTES.length - 1];
const ALTO_MAXIMO: Aporte = TOPE_SLIDER;



// ── P6 · dónde ──────────────────────────────────────────────────────────────

// ── P7 · la lupa ────────────────────────────────────────────────────────────
function LupaPaso({ lupa, tipoRenta, alResponder, alSeguir, parte = "todo" }: { lupa: Lupa | null; tipoRenta: TipoRenta | null; alResponder: (x: Lupa) => void; alSeguir: () => void; parte?: Parte }) {
  const L = C.lupa;
  const texto = lupa === "si" ? L.si : lupa === "no" ? L.no : lupa === "prefiero" ? L.prefiero : null;
  const hilo = (
      <div className="as-conv" data-asesoria="paso-lupa">
        <p className="as-bf" data-inicio="1">{L.pregunta}</p>
        {texto && <p className="as-bu">{texto}</p>}
        {lupa === "si" && (
          <>
            <p className="as-bf" data-inicio="1">{L.reaccionSi}</p>
            <div className="as-tarjeta" data-asesoria="lupa-pasos">
              <p className="as-tarjeta-t">{L.pasosTitulo}</p>
              {pasosLupa(tipoRenta ?? "contrato").map((x, i) => <div key={x} className="as-lupa-paso"><i>{i + 1}</i><span>{x}</span></div>)}
            </div>
          </>
        )}
      </div>
  );
  const acciones = (
      lupa == null ? (
        <FilaChips dato="lupa" ops={[{ id: "no" as const, texto: L.no }, { id: "si" as const, texto: L.si }, { id: "prefiero" as const, texto: L.prefiero }]} elegido={null} alElegir={alResponder} />
      ) : (
        <div className="as-pie"><button type="button" className="as-principal" onClick={alSeguir} data-asesoria="lupa-ver">{L.ver}</button></div>
      )
  );
  return parte === "hilo" ? hilo : parte === "acciones" ? acciones : <>{hilo}{acciones}</>;
}

// ── el cierre ───────────────────────────────────────────────────────────────
function Cierre({ cargando, error, alReintentar }: { cargando: boolean; error: boolean; alReintentar: () => void }) {
  // Con cuenta: armando el perfil (sin cuenta no hay cierre: la lupa abre la hoja de crear cuenta, cuarta vuelta).
  return (
    <div className="as-conv" data-asesoria="paso-cierre">
      {error ? (
        <><p className="as-error" role="alert">{C.perfil.error}</p><button type="button" className="as-principal" onClick={alReintentar}>{C.perfil.reintentar}</button></>
      ) : <p className="as-bf" data-inicio="1">{cargando ? C.perfil.cargando : C.perfil.cargando}</p>}
    </div>
  );
}

// ── el perfil, en la página ───────────────────────────────────────────────
/** UN SOLO PERFIL (arreglos antes del merge, 30-nov-2026, §29.1): reabierta en el paso del perfil, la hoja no lo dibuja ni lo vuelve a
 *  guardar; lleva a Mi perfil de inversión. */
function PerfilListo() {
  return (
    <>
      <div className="as-conv" data-asesoria="perfil-listo">
        <p className="as-bf" data-inicio="1">{MI_PERFIL_COPY.listo}</p>
      </div>
      <div className="as-pie"><a className="as-principal" href={URL_MI_PERFIL} data-asesoria="ver-perfil">{MI_PERFIL_COPY.verPerfil}</a></div>
    </>
  );
}

/** El plazo de la capacidad (múltiplo de 5, de 5 a 30) llevado a uno de la máscara del aporte (30, 25, 20, 15): el más largo que no pasa. */
function plazoDeMascara(p: number): PlazoMascara { return ([30, 25, 20, 15] as const).find((x) => x <= p) ?? 15; }
/** Las preguntas de Tus números con campo escrito: llevan «Siguiente». Las de solo chips avanzan al tocar. */
const CON_CAMPO: readonly ClavePregunta[] = ["renta", "edad", "pie", "deudas"];
/** Lo que se ve marcado el chip antes de pasar a la siguiente pregunta. */
const AVANCE_MS = 220;
/** Los pasos que llegan con algo que Franco acaba de decir: la bandeja espera encogida a que se lea (Dónde y el tope van en línea). */
const PASOS_CON_MENSAJE: readonly Paso[] = ["objetivo", "numeros", "aporte", "lupa"];
/** Lo que se deja de aire sobre el mensaje que tiene que verse entero para que la bandeja deje el hilo detrás (desenfocado). */
const MARGEN_MENSAJE = 32;
/** Desde cuántos px tapados por abajo se considera que el teclado está abierto (la barra del navegador que aparece y se va mide menos). */
const TECLADO_MIN_PX = 120;
