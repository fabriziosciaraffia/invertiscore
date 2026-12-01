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
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CONTACTO_EQUIPO, LIMITE_MS, MAX_LARGO_PREGUNTA } from "@/lib/franco-conversa/prompt";
import { usePostHog } from "@/lib/posthog-react";
import type { PinMapa } from "@/lib/explorar/portal";
import type { ConteoClases } from "@/lib/explorar/mapa-todos";
import { cargarReferencias, type DatosComunas } from "@/lib/explorar/capas-referencia";
import {
  APORTES, BARRAS_N, BARRAS_PASO, idsDelPlazo, sePaganSolos, type Aporte, type PlazoMascara, type RespuestaAporte,
} from "@/lib/asesoria/aporte";
import {
  ABIERTOS, pieListo, CHIP_PIE_CUOTAS, CHIPS_CUOTA, CHIPS_DEUDAS, CHIPS_EDAD, CHIPS_PIE, CHIPS_PREAPROBACION, CHIPS_RENTA, CHIPS_TIPO_RENTA, PREGUNTAS_NUMEROS,
  capacidad, edadDeChip, numerosValidos, topeConMasPie, type Capacidad, type ClaveMonto, type Numeros, type TipoRenta,
} from "@/lib/asesoria/capacidad";
import { ASESORIA_COPY as C, miles, pesos, uf as fUF } from "@/lib/asesoria/copy";
import {
  CLAVE_ESTADO, ESTADO_INICIAL, PROYECTOS_VISIBLE, estadoParaCuenta, guardarEstado, huellaCuenta, leerEstado, listoParaPerfil, pedidoPerfil,
  type EstadoAsesoria, type Lupa, type ModoDonde, type Paso,
} from "@/lib/asesoria/estado";
import { EVENTOS_ASESORIA, propsBase, propsPaso } from "@/lib/asesoria/eventos";
import { cercaDelMetro, comunaEn, comunasQueMasRinden } from "@/lib/asesoria/lugar";
import { palancaFormula } from "@/lib/asesoria/palanca";
import {
  PARAM_ABRIR, PARAM_AJUSTE, URL_MI_PERFIL, MI_PERFIL_COPY, lugarPalanca, pasosLupa, textoBuenaNoticia, textoEtapa, textoPocosSolos, trasLaLupa,
} from "@/lib/asesoria/mi-perfil";
import { olvidarPerfilInversion } from "@/lib/asesoria/menu-perfil";
import { MarcaF } from "@/components/chrome/MarcaF";
import type { MarcasMapa } from "../mapa-explorar";

/** `quieto`: en «Dónde» el mapa no se reencuadra mientras se tocan comunas (saltaría bajo el dedo). `cerrada`: la hoja está cerrada y
 *  el filtro sigue puesto (el botón Filtros lo muestra y deja quitarlo, F22). */
export interface FiltroAsesoria { ids: Set<string> | null; marcas: MarcasMapa | null; quieto?: boolean; cerrada?: boolean }

interface Agregados { rinde: Array<{ comuna: string; cap: number; n: number }>; santiago: number | null; dist: Record<string, number[]> | null; total: number | null; tasa: number; uf: number }
/** Lo que devuelve POST /api/asesoria/perfil y la hoja usa antes de ir a la página. */
interface Resultado { tipo: string; tres: Array<{ id: string }>; plazo: number }

const almacen = () => (typeof window === "undefined" ? null : window.sessionStorage);
const contarEn = (xs: readonly PinMapa[], ids: ReadonlySet<string>): number => xs.reduce((n, x) => n + (ids.has(x.avisoId) ? 1 : 0), 0);
const pct1 = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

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
  const [numerosAbiertos, setNumerosAbiertos] = useState(false);
  // El slider del aporte: abierto solo cuando se pagan solos menos de 8 de cada 10, y siempre al ajustar (asesoría e2, 30-nov-2026).
  const [sliderAbierto, setSliderAbierto] = useState(false);
  // «Solo X de los Y se pagan solos» (asesoría e2): las dos cifras del momento en que se decidió abrir el slider.
  const [pocosSolos, setPocosSolos] = useState<{ x: number; y: number } | null>(null);
  const [comunas, setComunas] = useState<DatosComunas | null>(null);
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
        setNumerosAbiertos(true);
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
  const plazo = (numeros ? edadDeChip(numeros.edad).plazo : 30) as PlazoMascara;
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
  const altoPedido: Aporte | null = e?.paso === "aporte" && !sliderAbierto ? altoAlcanzan
    : libre && pasoN >= PASO_N.aporte ? (plazo < 30 ? ALTO_MAXIMO : null) : pasoN >= PASO_N.aporte ? aporte : pasoN >= PASO_N.formula && plazo < 30 ? ALTO_MAXIMO : null;
  // El aporte 0 se pide ya en la fórmula, para que la buena noticia no espere (tercera vuelta, punto 10), y en el aporte.
  const altoPrevio: Aporte | null = e?.paso === "formula" || e?.paso === "aporte" ? 0 : null;

  // El aporte: un alto del slider por pedido, con su respuesta recordada.
  useEffect(() => {
    const faltan = [altoPedido, altoPrevio].filter((a): a is Aporte => a != null && !respuestas[a] && !pedidas.current.has(a));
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
  }, [altoPedido, altoPrevio, respuestas]);

  // ── LO QUE CALZA, en el navegador ──
  const idsAporte = altoPedido != null && respuestas[altoPedido] ? idsDelPlazo(respuestas[altoPedido], plazo) : null;
  const enLugar = useMemo(() => {
    const d = e?.donde;
    if (!d) return null;
    if (d.modo === "metro") return (x: PinMapa) => cercaDelMetro(x);
    return d.comunas.length ? (x: PinMapa) => d.comunas.includes(x.comuna) : null;
  }, [e?.donde]);
  const calzan = useMemo((): PinMapa[] | null => {
    if (!cap || pasoN < PASO_N.formula) return null;
    let xs = p.comprar.filter((x) => x.precioUF <= cap.topeUF);
    if (idsAporte) xs = xs.filter((x) => idsAporte.has(x.avisoId));
    if (pasoN >= PASO_N.donde && enLugar) xs = xs.filter(enLugar);
    return xs;
  }, [cap, pasoN, p.comprar, idsAporte, enLugar]);
  // Mientras no llega la respuesta del alto elegido, «Calzan» dice «…»: la cifra anterior no es la de este alto (paseo del 27-nov-2026).
  const aportePendiente = altoPedido != null && !respuestas[altoPedido];
  const convienen = p.conteo?.comprar ?? p.comprar.length;
  // Con 0 que le alcanzan, la palanca en la misma fórmula (el pie siguiente que hace aparecer alguno).
  const palancaCero = useMemo(() => (e?.paso === "formula" && cap && numeros && agregados && !aportePendiente && calzan && calzan.length === 0
    ? palancaFormula(p.comprar, numeros, { tasaPct: agregados.tasa, uf: agregados.uf }, idsAporte) : null),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [e?.paso, cap, numeros, agregados, aportePendiente, calzan, p.comprar]);
  const total = p.conteo ? p.conteo.comprar + p.conteo.ajustar + p.conteo.no : null;
  // LA BUENA NOTICIA DEL APORTE (C7): con el slider cerrado, `calzan` son los que le alcanzan; de ellos, ¿cuántos se pagan solos (0 al mes)?
  const solos0 = e?.paso === "aporte" && calzan && respuestas[0] ? contarEn(calzan, idsDelPlazo(respuestas[0], plazo)) : null;
  const solos = e?.paso === "aporte" && !sliderAbierto && !aportePendiente && calzan && solos0 != null
    ? { ...sePaganSolos(calzan.length, solos0), n: solos0, m: calzan.length } : null;
  // Sin la buena noticia, el slider queda abierto con «Solo X de los Y…»: moverlo ya no vuelve a decidir (se decide una vez, con 0 al mes).
  const sinBuenaNoticia = solos != null && !solos.mostrar;
  useEffect(() => {
    if (sinBuenaNoticia && !sliderAbierto && solos) { setPocosSolos({ x: solos.n, y: solos.m }); setSliderAbierto(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sinBuenaNoticia, sliderAbierto]);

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
  const pasoVisto = `${e?.paso ?? ""}|${numerosAbiertos}|${e?.lupa ?? ""}|${e?.cerrada ? 1 : 0}|${sliderAbierto ? 1 : 0}|${solos ? 1 : 0}`;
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
  const [host, setHost] = useState<HTMLElement | null>(null);
  const charlaVisible = !!e && visible === "abierta" && e.paso !== "perfil" && e.paso !== "cierre";
  useEffect(() => { setCharla([]); }, [e?.paso]);
  // El hilo va DENTRO del chat del paso (al final de su .as-conv), no en otra caja: así se lee como una conversación.
  useEffect(() => {
    const conv = hojaRef.current?.querySelector<HTMLElement>(".as-conv");
    if (!conv) { setHost(null); return; }
    let div = conv.querySelector<HTMLElement>(":scope > .as-charla");
    if (!div) { div = document.createElement("div"); div.className = "as-charla"; conv.appendChild(div); }
    setHost(div);
  }, [e?.paso, numerosAbiertos, visible, charla.length]);
  const preguntar = async (q: string) => {
    if (!e) return;
    const id = Date.now();
    setCharla((xs) => [...xs, { id, q, a: "", estado: "escribiendo" }]);
    const poner = (a: string, estado: ItemCharla["estado"], fin?: { vuelta: string | null; contacto: boolean }) =>
      setCharla((xs) => xs.map((x) => (x.id === id ? { ...x, a, estado, ...(fin ?? {}) } : x)));
    // El hilo del paso viaja con la pregunta: Franco no repite lo que ya dijo ni la pregunta de vuelta que ya hizo.
    const hilo = { hechas: charla.map((x) => x.vuelta).filter(Boolean), historial: charla.filter((x) => x.estado === "listo").slice(-4).map((x) => ({ q: x.q, a: x.a })) };
    const corte = new AbortController();
    const reloj = window.setTimeout(() => corte.abort(), LIMITE_MS + 1000);
    try {
      const r = await fetch("/api/asesoria/preguntar", { method: "POST", headers: { "Content-Type": "application/json" }, signal: corte.signal,
        body: JSON.stringify({ pregunta: q, paso: e.paso, numeros: e.numeros, aporte: e.aporte, aporteLibre: libre, comunas: e.donde?.comunas ?? [], ...hilo }) });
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
          const m = JSON.parse(linea) as { t: string; texto?: string; visible?: string; pregunta?: string | null; contacto?: boolean };
          if (m.t === "delta" && m.texto) poner(m.texto, "escribiendo");
          else if (m.t === "fin" && m.visible) { poner(m.visible, "listo", { vuelta: m.pregunta ?? null, contacto: !!m.contacto }); listo = true; }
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

  return (
    <>
      {e.paso !== "perfil" && cuenta}
      <section ref={hojaRef} className="as-raiz as-hoja ph-no-capture" data-asesoria="hoja" data-paso={e.paso} aria-label={C.franco} style={{ ["--as-abajo" as string]: `${abajo}px` }}>
        <div className="as-cab">
          <div className="as-quien"><Icono chico /><p className="as-quien-n" data-asesoria="encabezado"><b>{C.franco}</b></p></div>
          {/* «2 de 5» en vez de las tres etiquetas (asesoría e2, A3); en el perfil, la entrada a Mi perfil de inversión. */}
          {e.paso === "perfil" || (p.tienePerfil && !e.ajuste && e.paso === "gancho")
            ? <a className="as-mi-perfil" href={URL_MI_PERFIL} data-asesoria="mi-perfil">{MI_PERFIL_COPY.enMenu}</a>
            : <span className="as-etapa" data-asesoria="etapa" aria-label={`Paso ${textoEtapa(e.paso)}`}>{textoEtapa(e.paso)}</span>}
          <button type="button" className="as-x" style={{ margin: 0 }} aria-label={C.cerrar} onClick={cerrar} data-asesoria="cerrar"><X size={18} /></button>
        </div>
        {e.paso === "gancho" && <Gancho alResponder={(x) => { responder("gancho", x); cambiar((s) => ({ ...s, experiencia: x, paso: "objetivo" })); }} />}
        {e.paso === "objetivo" && e.experiencia && <Objetivo experiencia={e.experiencia} alResponder={(x) => { responder("objetivo", x); cambiar((s) => ({ ...s, objetivo: x, paso: "numeros" })); setNumerosAbiertos(false); }} />}
        {e.paso === "numeros" && e.objetivo && !numerosAbiertos && <AntesDeNumeros objetivo={e.objetivo} agregados={agregados} alSeguir={() => setNumerosAbiertos(true)} />}
        {e.paso === "numeros" && numerosAbiertos && (
          <TusNumeros valores={e.numeros} alCambiar={(k, v) => cambiar((s) => ({ ...s, numeros: { ...s.numeros, [k]: v } }))}
            alMonto={(k, v) => cambiar((s) => ({ ...s, numeros: { ...s.numeros, montos: { ...s.numeros.montos, [k]: v } } }))}
            ajuste={e.ajuste ? { aporte: (e.aporte ?? 0) as Aporte, alAporte: (a) => cambiar((s) => ({ ...s, aporte: a, aporteLibre: false })) } : null}
            // Al ajustar (§29.3), «Listo» guarda y vuelve a Mi perfil de inversión: sin la tarjeta del tope ni el slider como pasos aparte.
            alListo={() => { responder("numeros", null); cambiar((s) => (e.ajuste ? { ...s, paso: "cierre", aporteLibre: s.aporte === ALTO_MAXIMO } : { ...s, paso: "formula" })); }} />
        )}
        {e.paso === "formula" && <Formula cap={cap} alcanzan={aportePendiente ? null : calzan?.length ?? null} plazoCorto={plazoCortoDe(agregados, plazo)} palanca={palancaCero}
            frena={cap ? topeConMasPie(cap) : null} interesNuevos={e.interesNuevos === true} alAvisar={avisarNuevos} alAvisarSinPie={avisarSinPie} sinCuenta={p.sinCuenta}
            alAjustar={() => { responder("formula", "ajustar"); setNumerosAbiertos(true); cambiar((s) => ({ ...s, paso: "numeros" })); }}
            alSeguir={() => {
              responder("formula", null);
              setSliderAbierto(false); setPocosSolos(null); cambiar((s) => ({ ...s, paso: PROYECTOS_VISIBLE ? "proyecto" : "aporte", aporte: 0, aporteLibre: false }));
            }} />}
        {e.paso === "aporte" && (
          solos?.mostrar && !sliderAbierto ? (
            <BuenaNoticia k={solos.k} n={solos.n} m={solos.m}
              alSeguir={() => { responder("aporte", "solos"); cambiar((s) => ({ ...s, aporte: ALTO_MAXIMO, aporteLibre: true, paso: "donde" })); }} />
          ) : solos || sliderAbierto ? (
            <AlMes aporte={e.aporte ?? 0} dist={agregados?.dist?.[String(plazo)] ?? null} calzan={aportePendiente ? null : calzan?.length ?? null} topado={topado} pocos={pocosSolos}
              alCambiar={(a) => cambiar((s) => ({ ...s, aporte: a, aporteLibre: false }))}
              alSeguir={() => { responder("aporte", null); cambiar((s) => ({ ...s, paso: "donde" })); }} />
          ) : <div className="as-conv" data-asesoria="paso-aporte-cargando"><p className="as-bf" data-inicio="1">…</p></div>
        )}
        {e.paso === "donde" && (
          <Donde aporte={libre ? null : e.aporte ?? 0} donde={e.donde}
            alModo={(m) => {
              if (m === "metro") { cambiar((s) => ({ ...s, donde: { modo: "metro", comunas: [] } })); return; }
              // Donde más rinde: las comunas con mayor cap rate (la mediana) entre las que tienen deptos que calzan.
              const porComuna = new Map<string, number>();
              for (const x of calzan ?? []) porComuna.set(x.comuna, (porComuna.get(x.comuna) ?? 0) + 1);
              const cs = comunasQueMasRinden(agregados?.rinde ?? [], porComuna);
              cambiar((s) => ({ ...s, donde: cs.length ? { modo: "rinde", comunas: cs } : null }));
            }}
            alQuitar={(c) => cambiar((s) => {
              const r = (s.donde?.comunas ?? []).filter((y) => y !== c);
              return { ...s, donde: r.length && s.donde ? { ...s.donde, comunas: r } : null };
            })}
            alListo={() => { responder("donde", e.donde?.modo ?? null); cambiar((s) => ({ ...s, paso: "lupa" })); }} />
        )}
        {/* «VER LO QUE ENCONTRÉ» ABRE DIRECTO LA HOJA DE CREAR CUENTA (cuarta vuelta, 27-nov-2026): sin el paso intermedio. Sin cuenta, el
            recorrido se queda en la lupa (y un cierre guardado de antes vuelve a ella); al volver con la cuenta, sigue solo al perfil. */}
        {(e.paso === "lupa" || (e.paso === "cierre" && p.sinCuenta)) && <LupaPaso lupa={e.lupa} tipoRenta={e.numeros.tipoRenta ?? null} alResponder={(x) => { responder("lupa", x); cambiar((s) => ({ ...s, lupa: x })); }}
          alSeguir={() => {
            // Sin cuenta, la hoja de crear cuenta; con cuenta (también sin perfil, desde el botón de Franco), el cierre: guarda y va a la página.
            const destino = trasLaLupa(p.sinCuenta);
            if (destino === "registro") { cambiar((s) => ({ ...s, registroPedido: true })); registrar(); return; }
            cambiar((s) => ({ ...s, paso: "cierre" }));
          }} />}
        {e.paso === "cierre" && !p.sinCuenta && <Cierre cargando={cargandoPerfil} error={errorPerfil} alReintentar={() => { setErrorPerfil(false); }} />}
        {e.paso === "perfil" && !p.sinCuenta && <PerfilListo />}
        {prueba && charlaVisible && <Preguntar ocupado={charla.some((x) => x.estado === "escribiendo")} alPreguntar={(q) => void preguntar(q)} />}
        {prueba && host && charla.length > 0 && createPortal(<Charla items={charla} />, host)}
      </section>
    </>
  );
}

const PASO_N: Record<Paso, number> = { gancho: 0, objetivo: 1, numeros: 2, formula: 3, proyecto: 4, aporte: 5, donde: 6, lupa: 7, cierre: 8, perfil: 9 };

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
function Gancho({ alResponder }: { alResponder: (x: "primera" | "uno" | "varios") => void }) {
  // El paso 0 parte con la pregunta (tercera vuelta, 27-nov-2026): el universo ya lo mostró la burbuja.
  return (
    <>
      <div className="as-conv" data-asesoria="paso-gancho">
        <p className="as-bf" data-inicio="1">{C.gancho.pregunta}</p>
      </div>
      <div className="as-chips">
        {C.experiencia.map((o) => <button key={o.id} type="button" className="as-chip" onClick={() => alResponder(o.id)} data-asesoria={`exp-${o.id}`}>{o.texto}</button>)}
      </div>
    </>
  );
}

// ── P1 · la experiencia ─────────────────────────────────────────────────────
function Objetivo({ experiencia, alResponder }: { experiencia: "primera" | "uno" | "varios"; alResponder: (x: "arriendo" | "plusvalia" | "ambas" | "no_se") => void }) {
  const texto = C.experiencia.find((o) => o.id === experiencia)!.texto;
  return (
    <>
      <div className="as-conv" data-asesoria="paso-objetivo">
        <p className="as-bu">{texto}</p>
        <p className="as-bf" data-inicio="1">{C.reaccionExperiencia[experiencia]}</p>
        <p className="as-bf">{C.preguntaObjetivo}</p>
      </div>
      <div className="as-chips">
        {C.objetivo.map((o) => <button key={o.id} type="button" className="as-chip" onClick={() => alResponder(o.id)} data-asesoria={`obj-${o.id}`}>{o.texto}</button>)}
      </div>
    </>
  );
}

// ── P2 · el objetivo ────────────────────────────────────────────────────────
function AntesDeNumeros({ objetivo, agregados, alSeguir }: { objetivo: "arriendo" | "plusvalia" | "ambas" | "no_se"; agregados: Agregados | null; alSeguir: () => void }) {
  const texto = C.objetivo.find((o) => o.id === objetivo)!.texto;
  // Las tres comunas que más rinden (la mediana, sin los cap rate sobre 12 % y con al menos 15 deptos) y, en gris, todo Santiago.
  const filas = useMemo(() => {
    if (!agregados?.rinde.length) return [];
    const top = agregados.rinde.slice(0, 3).map((r) => ({ comuna: r.comuna, cap: r.cap, gris: false }));
    const xs = agregados.santiago != null ? [...top, { comuna: C.capRate.santiago, cap: agregados.santiago, gris: true }] : top;
    const max = Math.max(...xs.map((x) => x.cap));
    return xs.map((x) => ({ ...x, ancho: Math.round((x.cap / max) * 92) }));
  }, [agregados]);
  return (
    <>
      <div className="as-conv" data-asesoria="paso-numeros-antes">
        <p className="as-bu">{texto}</p>
        <p className="as-bf" data-inicio="1">{C.reaccionObjetivo[objetivo]}</p>
        {objetivo !== "plusvalia" && filas.length > 0 && (
          <div className="as-tarjeta" data-asesoria="cap-rate">
            <div className="as-formula"><b>{C.capRate.nombre}</b><span>=</span><em>{C.capRate.arriendo}</em><span>÷</span><em>{C.capRate.precio}</em></div>
            <span className="as-k">{C.capRate.bajada}</span>
            {filas.map((f) => (
              <div key={f.comuna} className="as-fila-cap" data-gris={f.gris ? "1" : undefined} data-asesoria={f.gris ? "cap-santiago" : undefined}><span>{f.comuna}</span><i><span style={{ width: `${f.ancho}%` }} /></i><b>{pct1(f.cap)}</b></div>
            ))}
          </div>
        )}
        <p className="as-bf">{C.antesDeNumeros}</p>
      </div>
      <div className="as-pie"><button type="button" className="as-principal" onClick={alSeguir} data-asesoria="llenar-numeros">{C.llenarNumeros}</button></div>
    </>
  );
}

// ── FRANCO CONVERSA: el hilo y el campo ─────────────────────────────────────
/** Un turno del hilo: la pregunta, lo que se ve, la pregunta de vuelta que agregó el código y si va el botón para escribir al equipo. */
interface ItemCharla { id: number; q: string; a: string; estado: "escribiendo" | "listo" | "error"; vuelta?: string | null; contacto?: boolean }
function Charla({ items }: { items: ItemCharla[] }) {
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
        </div>
      ))}
      <div ref={fin} />
    </>
  );
}

// EL CAMPO SIN TRABAJO MIENTRAS SE ESCRIBE (tercera vuelta, 01-dic-2026): el texto vive en el input, no en el estado de React; solo
// cambia el estado cuando el botón pasa de deshabilitado a habilitado (al cruzar los 2 caracteres), no en cada tecla.
function Preguntar({ ocupado, alPreguntar }: { ocupado: boolean; alPreguntar: (q: string) => void }) {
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
        maxLength={MAX_LARGO_PREGUNTA} placeholder={C.charla.campo} aria-label={C.charla.campo} enterKeyHint="send" autoComplete="off" data-asesoria="preguntar" />
      <button type="submit" disabled={ocupado || corto} aria-label={C.charla.enviar} data-asesoria="preguntar-enviar">↑</button>
    </form>
  );
}

// ── P3 · tus números ────────────────────────────────────────────────────────
function TusNumeros({ valores, ajuste, alCambiar, alMonto, alListo }: {
  valores: Partial<Numeros>;
  /** Al ajustar (§29.3): el aporte al mes va en la misma tarjeta (el tope del slider, «$300.000+», es sin límite). */
  ajuste: { aporte: Aporte; alAporte: (a: Aporte) => void } | null;
  alCambiar: (k: keyof Numeros, v: string | undefined) => void;
  /** El monto exacto de un chip abierto (parte C, 01-dic-2026): opcional; sin escribir, se usa el valor del chip. */
  alMonto: (k: ClaveMonto, v: number | undefined) => void;
  alListo: () => void;
}) {
  const A = C.alMes;
  const N = C.numeros;
  // El pie cuenta solo completo (01-dic-2026): con «Lo pagaría en cuotas» sin la cuota decía «6 de 6» y «Listo» seguía gris.
  const n = PREGUNTAS_NUMEROS.filter((k) => valores[k] != null && (k !== "pie" || pieListo(valores))).length;
  const elegir = (k: keyof Numeros, id: string) => {
    alCambiar(k, id);
    // Sin ajustar, la cuota se pregunta solo con «Lo pagaría en cuotas»: si cambia a un tramo, no queda una cuota que no dijo.
    if (k === "pie" && id !== CHIP_PIE_CUOTAS.id && !ajuste) alCambiar("cuota", undefined);
    // «< 300» pide el monto (01-dic-2026): el campo queda bajo la fila, a veces fuera de la vista; se trae y toma el foco.
    if (k === "pie" && id === CHIP_PIE_CUOTAS.id) window.setTimeout(() => { document.querySelector('[data-asesoria="num-cuota"]')?.scrollIntoView({ block: "center", behavior: "smooth" }); }, 60);
    if (k === "pie" && id === "p1") window.setTimeout(() => { const el = document.querySelector<HTMLInputElement>('[data-asesoria="num-monto-pie"]'); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.focus({ preventScroll: true }); }, 60);
  };
  const monto = (k: ClaveMonto) => {
    const id = valores[k as keyof Numeros] as string | undefined;
    if (!id || !(ABIERTOS[k] as readonly string[]).includes(id)) return null;
    const v = valores.montos?.[k];
    const enUF = k === "pie";
    const obligatorio = k === "pie" && id === "p1";
    return (
      <>
      <label className="as-monto">
        <input type="text" inputMode="numeric" autoComplete="off" placeholder={obligatorio ? N.monto.pieObligatorio : N.monto[k]} aria-label={obligatorio ? N.monto.pieObligatorio : N.monto[k]} aria-required={obligatorio || undefined}
          value={v == null ? "" : enUF ? miles(v) : pesos(v)} data-asesoria={`num-monto-${k}`}
          onChange={(ev) => { const d = ev.target.value.replace(/\D/g, ""); alMonto(k, d ? Number(d) : undefined); }} />
        <span>{enUF ? "UF" : "al mes"}</span>
      </label>
      {obligatorio && <span className="as-k" data-asesoria="num-sin-pie">{N.sinPie}</span>}
      </>
    );
  };
  const fila = (k: keyof Numeros, titulo: string, ops: ReadonlyArray<{ id: string; texto: string }>) => (
    <div className="as-num" role="group" aria-label={titulo} data-asesoria={k === "cuota" ? "num-cuota" : undefined}>
      <span className="as-num-l">{titulo}</span>
      <div className="as-ops">
        {ops.map((o) => <button key={o.id} type="button" className="as-op" aria-pressed={valores[k] === o.id} onClick={() => elegir(k, o.id)} data-asesoria={`num-${k}-${o.id}`}>{o.texto}</button>)}
      </div>
      {(k === "renta" || k === "pie" || k === "deudas" || k === "cuota") && monto(k)}
    </div>
  );
  return (
    <>
    <div className="as-conv" data-asesoria="paso-numeros">
      <div className="as-tarjeta" data-fuerte="1" data-inicio="1" style={{ gap: 11 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><b style={{ fontSize: 15 }}>{N.titulo}</b><span className="as-k">{n} de 6</span></div>
        {fila("renta", N.renta, CHIPS_RENTA)}
        {fila("tipoRenta", N.tipoRenta, CHIPS_TIPO_RENTA)}
        {valores.tipoRenta === "boletas" && <p className="as-nota" data-asesoria="nota-boletas">{C.boletas}</p>}
        {valores.tipoRenta === "ambas" && <p className="as-nota" data-asesoria="nota-ambas">{C.ambas}</p>}
        {fila("edad", N.edad, CHIPS_EDAD)}
        {fila("pie", N.pie, [...CHIPS_PIE, CHIP_PIE_CUOTAS])}
        {(valores.pie === CHIP_PIE_CUOTAS.id || ajuste) && fila("cuota", N.cuota, CHIPS_CUOTA)}
        {fila("deudas", N.deudas, CHIPS_DEUDAS)}
        {fila("preaprobado", N.preaprobacion, CHIPS_PREAPROBACION)}
        {ajuste && (
          <div className="as-num" data-asesoria="num-aporte">
            <div className="as-slider-cab"><span className="as-num-l">{A.titulo}</span><b data-asesoria="num-aporte-valor">{ajuste.aporte >= TOPE_SLIDER ? A.der : A.hasta(ajuste.aporte)}</b></div>
            <input type="range" className="as-rango" min={0} max={TOPE_SLIDER} step={BARRAS_PASO} value={ajuste.aporte} aria-label={A.titulo} aria-valuetext={ajuste.aporte >= TOPE_SLIDER ? A.der : A.hasta(ajuste.aporte)}
              onChange={(ev) => ajuste.alAporte(altoMasCercano(Number(ev.target.value)))} data-asesoria="num-aporte-slider" />
            <div className="as-rango-lados as-k"><span>{A.izq}</span><span>{A.der}</span></div>
          </div>
        )}
      </div>
    </div>
    {/* «Listo» en el pie fijo de la hoja (últimos ajustes, 30-nov-2026): a 1210 × 615 quedaba dentro del scroll, fuera de la vista. */}
    <div className="as-pie"><button type="button" className="as-principal" disabled={!numerosValidos(valores)} onClick={alListo} data-asesoria="numeros-listo">{N.listo}</button></div>
    </>
  );
}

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
function TarjetaTope({ cap, inicio = false }: { cap: Capacidad; inicio?: boolean }) {
  const F = C.formula;
  const filas = [
    { clave: "renta", etiqueta: cap.limita === "deudas" ? F.barraRenta.deudas : F.barraRenta.renta, valor: cap.topeRentaUF },
    ...(cap.topePieUF != null ? [{ clave: "pie", etiqueta: F.barraPie(cap.pieUF), valor: cap.topePieUF }] : []),
  ];
  const max = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <div className="as-tope" data-asesoria="tope" data-inicio={inicio ? "1" : undefined}>
      <div className="as-banda">
        <span className="as-banda-k">{F.puedes}</span>
        <span className="as-banda-grande" data-asesoria="tope-cifra">{fUF(cap.topeUF)}</span>
        <span className="as-banda-k">{F.sujeto}</span>
      </div>
      <div className="as-tope-filas">
        {filas.map((f) => (
          <div key={f.clave} className="as-tope-fila" data-asesoria={`tope-${f.clave}`} data-manda={f.valor === cap.topeUF ? "1" : undefined}>
            <div className="as-tope-l"><span>{f.etiqueta}</span><b>{fUF(f.valor)}</b></div>
            <i className="as-tope-barra"><span style={{ width: `${Math.round((f.valor / max) * 100)}%` }} /></i>
            {/* Las deudas a la vista (parte C, 01-dic-2026): una línea bajo la barra de la renta, solo si las deudas son lo que limita. */}
            {f.clave === "renta" && cap.topeSinDeudasUF != null && <span className="as-k" data-asesoria="tope-sin-deudas">{F.sinDeudas(cap.topeSinDeudasUF)}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Formula({ cap, alcanzan, plazoCorto, palanca, frena, interesNuevos, alAvisar, alAvisarSinPie, sinCuenta, alAjustar, alSeguir }: { cap: Capacidad | null; alcanzan: number | null; plazoCorto: { plazo: number; x: number; y: number } | null; palanca: { pieUF: number; n: number } | null; frena: number | null; interesNuevos: boolean; alAvisar: () => void; alAvisarSinPie: () => void; sinCuenta: boolean; alAjustar: () => void; alSeguir: () => void }) {
  const F = C.formula;
  const [verCuenta, setVerCuenta] = useState(false);
  if (!cap) return <div className="as-conv"><p className="as-bf">…</p></div>;
  const tasa = cap.tasaPct.toLocaleString("es-CL", { maximumFractionDigits: 2 });
  const cero = cap.topeUF <= 0 && cap.creditoUF <= 0;
  // SIN PIE, O SIN USADOS QUE LE ALCANCEN POR EL PIE (parte C, 01-dic-2026): ningún depto que no puede comprar; el mensaje de los nuevos
  // (sin tope de nuevos: cada proyecto tiene sus condiciones), «Avísame» y la vuelta a Tus números.
  const soloNuevos = !cero && (cap.pieUF === 0 || (cap.limita === "pie" && alcanzan === 0));
  return (
    <>
      <div className="as-conv" data-asesoria="paso-formula">
        {cero ? <p className="as-bf" data-inicio="1">{F.cero}</p> : soloNuevos && cap.pieUF === 0 ? null : <TarjetaTope cap={cap} inicio />}
        {soloNuevos && (
          <div className="as-oferta" data-asesoria="cuotas-nuevos">
            <p className="as-bf" data-inicio={cap.pieUF === 0 ? "1" : undefined}>{cap.cuotaPieCLP != null ? C.cuotasNuevos.conCuota(cap.cuotaPieCLP) : C.cuotasNuevos.sinCuota}</p>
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
      </div>
      {/* Con 0 que le alcanzan (o sin cuota por las deudas): dos salidas, «Ajustar mis números» (principal) y «Seguir igual». */}
      {soloNuevos ? (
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
      )}
    </>
  );
}

// ── P5 · al mes ─────────────────────────────────────────────────────────────
const TOPE_SLIDER = APORTES[APORTES.length - 1];
const ALTO_MAXIMO: Aporte = TOPE_SLIDER;
const altoMasCercano = (v: number): Aporte => APORTES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), APORTES[0]);
const BARRAS_VISIBLES = TOPE_SLIDER / BARRAS_PASO + 1; // 0 (nada) y una cada 25 mil hasta 300 mil; la última junta lo de más

/** LA BUENA NOTICIA (C7; asesoría e2, 30-nov-2026): la tarjeta azul suave con el anillo y una frase con las cifras de la persona —«De los
 *  1.622 deptos que te alcanzan, 9 de cada 10 se pagan solos con el arriendo.»—, y solo «Seguir» (sin «Puedo poner algo al mes»). */
function BuenaNoticia({ k, n, m, alSeguir }: { k: number; n: number; m: number; alSeguir: () => void }) {
  const A = C.alMes;
  const R = 26, L = 2 * Math.PI * R;
  return (
    <>
      <div className="as-conv" data-asesoria="paso-aporte-solos">
        <div className="as-buena" data-inicio="1">
          <div className="as-buena-cab">
            <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" className="as-anillo">
              <circle cx="32" cy="32" r={R} fill="none" strokeWidth="9" data-fondo="1" />
              <circle cx="32" cy="32" r={R} fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${((L * k) / 10).toFixed(1)} ${L.toFixed(1)}`} transform="rotate(-90 32 32)" />
            </svg>
            <p className="as-buena-l" data-asesoria="solos-linea">{textoBuenaNoticia(n, m)}</p>
          </div>
        </div>
      </div>
      <div className="as-pie"><button type="button" className="as-principal" onClick={alSeguir} data-asesoria="aporte-seguir">{A.seguir}</button></div>
    </>
  );
}

function AlMes({ aporte, dist, calzan, topado, pocos, alCambiar, alSeguir }: { aporte: Aporte; dist: number[] | null; calzan: number | null; topado: boolean; pocos: { x: number; y: number } | null; alCambiar: (a: Aporte) => void; alSeguir: () => void }) {
  const A = C.alMes;
  const barras = useMemo(() => {
    if (!dist) return null;
    const b = dist.slice(0, BARRAS_VISIBLES);
    b[BARRAS_VISIBLES - 1] = dist.slice(BARRAS_VISIBLES - 1, BARRAS_N).reduce((s, x) => s + x, 0);
    const max = Math.max(1, ...b);
    return b.map((x) => Math.max(2, Math.round((x / max) * 44)));
  }, [dist]);
  return (
    <>
      <div className="as-conv" data-asesoria="paso-aporte">
        <p className="as-bf" data-inicio="1" data-asesoria="aporte-pregunta">{pocos ? textoPocosSolos(pocos.x, pocos.y) : A.pregunta}</p>
        <div className="as-tarjeta" data-fuerte="1" style={{ gap: 10 }}>
          <div className="as-slider-cab"><span className="as-tarjeta-t">{A.titulo}</span>{aporte > 0 && <b data-asesoria="aporte-valor">{pesos(aporte)}</b>}</div>
          <div>
            {barras && <div className="as-histo" aria-hidden="true">{barras.map((h, k) => <span key={k} style={{ height: h }} data-dentro={k * BARRAS_PASO <= aporte ? "1" : undefined} />)}</div>}
            <input type="range" className="as-rango" min={0} max={TOPE_SLIDER} step={BARRAS_PASO} value={aporte} aria-label={A.titulo} aria-valuetext={A.hasta(aporte)}
              onChange={(ev) => alCambiar(altoMasCercano(Number(ev.target.value)))} data-asesoria="slider" />
          </div>
          <div className="as-rango-lados as-k"><span data-asesoria="slider-izq">{A.izq}</span><span>{A.der}</span></div>
          <div className="as-calzan"><span>{A.calzan}</span><b data-asesoria="aporte-calzan">{calzan == null ? "…" : A.usados(calzan)}</b></div>
          {topado && <p className="as-error" role="status">{A.tope}</p>}
        </div>
      </div>
      <div className="as-pie"><button type="button" className="as-principal" onClick={alSeguir} data-asesoria="aporte-seguir">{A.seguir}</button></div>
    </>
  );
}

// ── P6 · dónde ──────────────────────────────────────────────────────────────
function Donde({ aporte, donde, alModo, alQuitar, alListo }: {
  aporte: number | null; donde: EstadoAsesoria["donde"];
  alModo: (m: Exclude<ModoDonde, "comunas">) => void; alQuitar: (c: string) => void; alListo: () => void;
}) {
  const D = C.donde;
  return (
    <>
      <div className="as-conv" data-asesoria="paso-donde">
        {aporte != null && <p className="as-bu">{aporte === 0 ? C.perfil.aporte(0) : C.alMes.hasta(aporte)}</p>}
        <p className="as-bf" data-inicio="1">{D.pregunta}</p>
        {donde?.modo === "rinde" && <p className="as-bf">{D.rindeElegidas(donde.comunas)}</p>}
      </div>
      {donde && (donde.modo === "comunas" || donde.modo === "rinde") && donde.comunas.length > 0 && (
        <div className="as-elegidas" data-asesoria="comunas-elegidas">
          {donde.comunas.map((c) => <button key={c} type="button" className="as-elegida" onClick={() => alQuitar(c)} aria-label={`Quitar ${c}`}>{c} <X size={12} /></button>)}
        </div>
      )}
      <div className="as-chips" style={{ paddingBottom: 8 }}>
        <button type="button" className="as-chip" aria-pressed={donde?.modo === "metro"} onClick={() => alModo("metro")} data-asesoria="donde-metro">{D.metro}</button>
        <button type="button" className="as-chip" aria-pressed={donde?.modo === "rinde"} onClick={() => alModo("rinde")} data-asesoria="donde-rinde">{D.rinde}</button>
      </div>
      <div className="as-pie"><button type="button" className="as-principal" disabled={!donde} onClick={alListo} data-asesoria="donde-listo">{D.listo}</button></div>
    </>
  );
}

// ── P7 · la lupa ────────────────────────────────────────────────────────────
function LupaPaso({ lupa, tipoRenta, alResponder, alSeguir }: { lupa: Lupa | null; tipoRenta: TipoRenta | null; alResponder: (x: Lupa) => void; alSeguir: () => void }) {
  const L = C.lupa;
  const texto = lupa === "si" ? L.si : lupa === "no" ? L.no : lupa === "prefiero" ? L.prefiero : null;
  return (
    <>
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
      {lupa == null ? (
        <div className="as-chips">
          <button type="button" className="as-chip" onClick={() => alResponder("no")} data-asesoria="lupa-no">{L.no}</button>
          <button type="button" className="as-chip" onClick={() => alResponder("si")} data-asesoria="lupa-si">{L.si}</button>
          <button type="button" className="as-chip" onClick={() => alResponder("prefiero")} data-asesoria="lupa-prefiero">{L.prefiero}</button>
        </div>
      ) : (
        <div className="as-pie"><button type="button" className="as-principal" onClick={alSeguir} data-asesoria="lupa-ver">{L.ver}</button></div>
      )}
    </>
  );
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
