import { universoDeSugerenciaVenta } from "@/lib/valor-mercado";
import { createClient } from "@supabase/supabase-js";
import { getUFValue } from "../uf";
import { estimarContribuciones } from "../contribuciones";
import {
  aPesos,
  filterOutliers,
  resumirComparablesRadio,
  type PuntoComparable,
  type FilaRadio,
  referenciaZonaPorTamano,
  elasticidadArriendo,
} from "./comparables-radio";
import { getFactorCierre, getComunaMedianaVentaUF, PAGINA_POSTGREST, median as medianaDe, normalizeComuna } from "@/lib/comuna-stats";
import { arriendoComunalDelDepto, medianaArriendoUFm2Mes, resolverReferenciaArriendo } from "@/lib/referencia-arriendo";
import type { LectoresZona } from "@/lib/avisos/zona-marca";
import { reportarFalloQuery } from "@/lib/observabilidad";
import { reintentarConsulta } from "@/lib/reintento-transitorio";
import { entraComoComparable } from "@/lib/arriendo-tipo";
import type { MuestraArriendo } from "@/lib/arriendo-referencia";

const RUTA = "GET /api/data/suggestions";

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export interface NearbyPropertyPoint {
  id?: string;
  lat: number;
  lng: number;
  precio: number;
  superficie_m2: number | null;
  distance_meters: number;
}

export interface Sugerencias {
  /**
   * null = Franco no tiene con qué estimar. NO es 0 ni un valor por defecto: el
   * consumidor debe mostrar el campo vacío y pedirle el número al usuario.
   * Hasta el 2026-08-04 esto nunca era null porque había dos niveles de relleno
   * (market_stats congelada + un seed hardcodeado de 17 comunas); ambos se
   * retiraron. Ver `source`.
   */
  arriendo: number | null;
  ggcc: number | null;
  contribTrim: number | null;
  /**
   * De dónde salió el número, para que el consumidor pueda decirlo sin mentir:
   * - "radio"     → mediana de comparables publicados dentro de `radiusUsed` metros.
   * - "comuna"    → VENTA: mediana comunal (helper canónico). ARRIENDO: mediana de
   *                 la tipología (dorms) en la comuna entera, ≥20 avisos.
   * - "comuna-m2" → solo ARRIENDO: ESTIMADO desde el UF/m² comunal × superficie
   *                 × factor por tipología (referencia-arriendo.ts). Viene con
   *                 `rangoArriendo`; `arriendo` es el punto central. Es un orden
   *                 de magnitud, no un comparable: el informe lo nombra y no lo
   *                 usa para reprochar.
   * - "sin-dato"  → ni comparables ni muestra comunal. `arriendo` viene en null.
   */
  source: "radio" | "comuna" | "comuna-m2" | "sin-dato";
  /** Solo source="comuna-m2": rango publicado del estimado (∓ error residual de la tipología). */
  rangoArriendo?: { min: number; max: number };
  /** Solo source="comuna-m2": arriendos de la comuna (todas las tipologías) detrás del UF/m². */
  nComunal?: number;
  sampleSize: number;
  radiusMeters?: number;
  /** Radio final usado por el loop adaptativo (solo source="radio"). Alias explícito de radiusMeters. */
  radiusUsed?: number;
  precioM2?: number;
  /** Solo VENTA: universo de la muestra detrás de precioM2 (Tramo A). "mixto" = radio sin condición. */
  universoVenta?: "nuevo" | "usado" | "mixto";
  /** Solo source="radio": los comparables detrás de `sampleSize`, con coordenadas y por distancia.
   *  Son las MISMAS filas de `muestraArriendo`. El mapa del wizard dibuja esta lista y su leyenda
   *  cuenta su largo; el motor lee el n de la misma lista (`zonaRadio.sampleSizeArriendo`). */
  comparables?: PuntoComparable[];
  /** Solo source="radio": el resto de la oferta del tipo dentro de `radiusUsed` —sin filtro de
   *  tipología ni de superficie, solo sin extremos—, menos `comparables`. Contexto, en gris tenue. */
  restoRadio?: NearbyPropertyPoint[];
  /** Toda la oferta del tipo dentro de `radiusUsed` (sin filtro de tipología ni superficie). El mapa
   *  de la portada del informe la dibuja; el wizard ya no (28-sep-2026): dibuja `comparables`. */
  nearbyProperties?: NearbyPropertyPoint[];
  totalInRadius?: number;
  filteredInRadius?: number;
  /** Solo ARRIENDO con source="radio": los avisos detrás de la mediana (ver
   *  `MuestraArriendo`). El wizard la persiste en `zonaRadio.muestraArriendo`. */
  muestraArriendo?: MuestraArriendo;
  /**
   * Lecturas del radio que fallaron aun después de reintentar (30-sep-2026). Un corte de red dejaba ese
   * radio como vacío en silencio. > 0 = la sugerencia se armó sin alguna lectura del radio.
   */
  lecturasRadioFallidas?: number;
  /** true = hubo lecturas del radio fallidas Y la sugerencia no salió del radio: cayó a la comuna (o a
   *  sin dato) por la falla, no por falta de comparables. Queda en la fila evaluada y el cron lo cuenta. */
  degradada?: boolean;
}

/** Fallas de lectura del radio dentro de UNA sugerencia (ver `lecturasRadioFallidas`). */
export interface RegistroRadio { fallas: number }

/** Marca la sugerencia con las fallas del radio: la caída a la comuna por un corte no es silenciosa. */
export function marcarRadio(s: Sugerencias, reg: RegistroRadio): Sugerencias {
  if (reg.fallas === 0) return s;
  return { ...s, lecturasRadioFallidas: reg.fallas, degradada: s.source !== "radio" };
}

// Radio adaptativo: objetivo 20 comparables, tope 2000m.
// Empieza a 500m y expande progresivamente hasta conseguir la muestra.
const ADAPTIVE_RADII = [500, 750, 1000, 1500, 2000] as const;
const TARGET_SAMPLE = 20;

export async function getSugerencias(
  comuna: string,
  superficie: number,
  dormitorios: number,
  precioUF?: number,
  lat?: number,
  lng?: number,
  _radiusMeters: number = 500,
  propType: string = "arriendo",
  condicion: string | null = null,
  /** Solo ARRIENDO (30-sep-2026): el depto se arrienda amoblado. Sin esto (o false) los comparables son
   *  los arriendos corrientes, sin amoblados, temporada, corporativos ni piezas; con true, solo amoblados. */
  opciones: { amoblado?: boolean } = {},
): Promise<Sugerencias> {
  const reg: RegistroRadio = { fallas: 0 };
  const s = await sugerenciasConRegistro(reg, !!opciones.amoblado, comuna, superficie, dormitorios, precioUF, lat, lng, _radiusMeters, propType, condicion);
  return marcarRadio(s, reg);
}

async function sugerenciasConRegistro(
  reg: RegistroRadio,
  amoblado: boolean,
  comuna: string,
  superficie: number,
  dormitorios: number,
  precioUF?: number,
  lat?: number,
  lng?: number,
  // Deprecated: el loop adaptativo ignora este valor. Se mantiene por
  // compatibilidad con callers antiguos.
  _radiusMeters: number = 500,
  propType: string = "arriendo",
  condicion: string | null = null
): Promise<Sugerencias> {
  void _radiusMeters;
  const dormFilter = dormitorios > 0 ? dormitorios : null;

  // NIVEL 1: loop adaptativo por radio (500→750→1000→1500→2000)
  if (lat && lng) {
    let best: Sugerencias | null = null;
    let bestMap: Awaited<ReturnType<typeof getNearbyPropertiesForMap>> | null = null;

    for (const r of ADAPTIVE_RADII) {
      const mapData = await getNearbyPropertiesForMap(
        lat, lng, r, dormFilter, comuna, propType, condicion, reg, amoblado,
      );
      const result = await getSugerenciasPorRadio(
        lat, lng, r, superficie, dormFilter, comuna, propType, condicion, reg, amoblado,
      );

      if (!result) {
        // no hay nada con este radio — seguir expandiendo
        if (!best) bestMap = mapData; // guardar último map por si caemos a fallback
        continue;
      }

      // Guardar siempre el "mejor hasta ahora" (mayor sampleSize gana)
      if (!best || result.sampleSize > best.sampleSize) {
        best = { ...result, radiusUsed: r, radiusMeters: r, ...(propType === "venta" ? { universoVenta: universoDeSugerenciaVenta("radio", condicion) } : {}) };
        bestMap = mapData;
      }

      // Si alcanzamos el objetivo, cortar el loop
      if (result.sampleSize >= TARGET_SAMPLE) break;
    }

    if (best && bestMap) {
      const { muestra, puntos, ...resto } = best as Sugerencias & { muestra?: MuestraArriendo; puntos?: PuntoComparable[] };
      // Los comparables son las filas de la muestra —las que cuentan `sampleSize`—; el resto del
      // radio es la oferta del tipo sin filtro de tipología ni superficie, menos esas filas.
      const comparables = puntos ?? [];
      const idsComparables = new Set(comparables.map((p) => p.id).filter((id): id is string => !!id));
      const restoRadio = bestMap.all.filter((p) => !(p.id && idsComparables.has(p.id)));
      return {
        ...resto,
        ...(propType === "arriendo" && muestra ? { muestraArriendo: muestra } : {}),
        comparables,
        restoRadio,
        nearbyProperties: bestMap.all,
        totalInRadius: bestMap.all.length,
        filteredInRadius: dormFilter ? bestMap.filteredCount : bestMap.all.length,
      };
    }
  }

  // NIVEL 2 — VENTA: mediana comunal desde scraped_properties.
  if (propType === "venta") {
    const dormForComuna = dormFilter || 2;
    const ventaResult = await getMedianaComunalVenta(comuna, superficie, dormForComuna, condicion);
    if (ventaResult) return ventaResult;
  }

  // NIVELES 2 y 3 — ARRIENDO: la jerarquía de referencia-arriendo.ts sobre la
  // comuna (mediana de la tipología ≥20 → estimado desde el m² comunal ≥15 →
  // nada), calculada sobre los MISMOS avisos que publica /comunas/[slug].
  //
  // Historia, para que nadie la repita: el arriendo tuvo un nivel 2 hasta el
  // 2026-08-04 que leía `market_stats`, una tabla congelada el 2026-03-24 cuyo
  // writer nunca paginó el SELECT (calculó sobre 1.000 de 55.466 propiedades) y
  // servía medianas de n=1 como si fueran de la comuna entera; y un nivel 3,
  // `getFallbackEstimacion`, un seed de 17 comunas con un arriendo por m² fijo.
  // Ninguno era un dato, y el wizard los presentaba con el rótulo de los
  // comparables medidos. Lo que vuelve ahora es distinto en las tres cosas que
  // importaban: se calcula en vivo sobre el scraping, exige muestra con nombre
  // (MIN_ARRIENDOS_TIPOLOGIA / MIN_ARRIENDOS_COMUNAL_ENTRA), y declara su fuente
  // con un `source` propio que el wizard, el payload y el informe arrastran.
  if (propType === "arriendo") {
    const comunal = await getReferenciaComunalArriendo(comuna, superficie, dormFilter, amoblado);
    if (comunal) return comunal;
  }

  return SIN_DATO;
}

/**
 * Versión de las sugerencias (30-sep-2026). Sube cuando cambia QUÉ comparables entran —s2: fuera los
 * arriendos amoblados, de temporada, corporativos y piezas; s3: el arriendo llevado al tamaño; s4: la zona
 * de la marca con el filtro de comuna del radio—, aunque el motor no cambie. La fila evaluada
 * guarda motor + sugerencias (VERSION_EVALUACION) y el cron reevalúa de a poco las de otra versión.
 * s5 (30-nov-2026, decisión de Fabrizio): el arriendo con la banda de tamaño estricta, la referencia comunal llevada al
 * tamaño del depto y la marca de sospechoso en cascada (avisos/zona-marca.ts). La cola los reevalúa de mayor a menor m².
 */
export const SUGERENCIAS_VERSION = "s5";

/** Radio de la ZONA del depto: el tope del loop adaptativo. */
export const RADIO_ZONA_M = 2000;
/** Muestra mínima para dar una mediana de zona. */
export const MIN_ZONA = 10;

/**
 * La mediana del arriendo por m² de la ZONA del depto (30-sep-2026): los arriendos corrientes (o
 * amoblados, si el depto lo es) de la misma tipología en RADIO_ZONA_M, sin extremos. Es la referencia de
 * la marca de arriendo sospechoso, en lugar de la mediana de la comuna: en el oriente la zona es más cara
 * que el promedio comunal y la marca vieja confundía ubicación con contaminación. null si no alcanza.
 *
 * Con el MISMO filtro de comuna que el radio de la sugerencia (05-oct-2026, decisión de Fabrizio): sin él,
 * un depto del borde poniente de Ñuñoa se comparaba con una zona que dominaba Santiago (7.587 de ~11.900
 * comparables, a $10.119/m² contra $12.174/m² de Ñuñoa) y la marca acusaba de inflado a un arriendo que
 * salía de sus propios vecinos ñuñoínos. La marca compara la sugerencia contra su zona: las dos con la
 * misma vara. Con RESPALDO: si la zona de la comuna no junta MIN_ZONA deptos de tamaño parecido, se usa
 * la zona sin filtro (`zonaConRespaldo`); sin él, 6,5% de los Comprar/Ajustar quedaba sin marca posible.
 */
export async function medianaArriendoZonaM2(lat: number, lng: number, dormitorios: number | null, amoblado = false, superficie?: number, comuna?: string | null): Promise<number | null> {
  return zonaConRespaldo((c) => medianaZonaUnaVez(lat, lng, dormitorios, amoblado, superficie, c), comuna);
}

/** La zona de la comuna; si no alcanza (null), la zona sin filtro. Sin comuna, una sola lectura. */
export async function zonaConRespaldo(leer: (comuna: string | null) => Promise<number | null>, comuna?: string | null): Promise<number | null> {
  const conComuna = await leer(comuna || null);
  if (conComuna != null || !comuna) return conComuna;
  return leer(null);
}

async function medianaZonaUnaVez(lat: number, lng: number, dormitorios: number | null, amoblado: boolean, superficie: number | undefined, comuna: string | null): Promise<number | null> {
  const reg: RegistroRadio = { fallas: 0 };
  const { data } = await leerRadio(getSupabase(), reg, argsRadioZona(lat, lng, dormitorios, comuna), amoblado);
  const limpios = filterOutliers((data ?? []) as FilaRadio[]).filter((f) => Number(f.superficie_m2) > 0);
  // Con la superficie del depto, contra los de tamaño parecido llevados a su tamaño (03-oct-2026).
  if (superficie && superficie > 0) return referenciaZonaPorTamano(limpios, superficie, MIN_ZONA, elasticidadArriendo(dormitorios));
  if (limpios.length < MIN_ZONA) return null;
  return Math.round(medianaDe(limpios.map((f) => Number(f.precio) / Number(f.superficie_m2))));
}

/**
 * Las lecturas de la cascada de la marca (30-nov-2026, avisos/zona-marca.ts): la zona de 2 km con todas las tipologías y
 * la comuna del radio, los arriendos de la comuna y su referencia comunal llevada al tamaño del depto. Sin amoblar, como
 * los avisos de venta. Un error de lectura se lanza: la cascada lo toma como `sin-lectura` y no marca.
 */
export function lectoresZonaMarca(lat: number, lng: number, dormitorios: number | null, comuna: string, superficie: number): LectoresZona {
  return {
    zonaTodas: async () => {
      const { data, error } = await leerRadio(getSupabase(), { fallas: 0 }, argsRadioZona(lat, lng, null, comuna), false);
      if (error) throw new Error(error.message);
      return (data ?? []) as FilaRadio[];
    },
    comuna: async () => {
      const { filas, fallo } = await arriendosDeLaComuna(comuna, false);
      return { filas: filas as FilaRadio[], fallo };
    },
    comunal: async () => {
      const s = await getReferenciaComunalArriendo(comuna, superficie, dormitorios && dormitorios > 0 ? dormitorios : null, false);
      return s && typeof s.arriendo === "number" ? { monto: s.arriendo, fuente: s.source } : null;
    },
  };
}

/** La consulta de la zona: 2 km, la tipología del depto y la comuna del radio de la sugerencia. */
export function argsRadioZona(lat: number, lng: number, dormitorios: number | null, comuna?: string | null): ArgsRadio {
  return {
    center_lat: lat, center_lng: lng, radius_meters: RADIO_ZONA_M, prop_type: "arriendo",
    prop_dorms: dormitorios && dormitorios > 0 ? dormitorios : null, prop_comuna: comuna || null, prop_condicion: null,
  };
}

/** Respuesta canónica cuando no hay comparables. Ver `Sugerencias.arriendo`. */
const SIN_DATO: Sugerencias = {
  arriendo: null,
  ggcc: null,
  contribTrim: null,
  source: "sin-dato",
  sampleSize: 0,
};

export type ArgsRadio = {
  center_lat: number;
  center_lng: number;
  radius_meters: number;
  prop_type: string;
  prop_dorms: number | null;
  prop_comuna: string | null;
  prop_condicion: string | null;
};

/**
 * Única lectura de `properties_within_radius`. PostgREST capa también la
 * respuesta de una RPC en PAGINA_POSTGREST filas, sin aviso: a 2 km del centro
 * hay ~3.600 ventas activas y la llamada cruda devolvía 1.000, así que el
 * «N comparables cerca» del mapa se clavaba en mil. Se pagina con orden total
 * (distancia, y el id para desempatar) para que ninguna fila se repita ni se
 * pierda entre páginas. Un error corta y devuelve lo leído junto con el error.
 */
async function leerRadio(
  supabase: ReturnType<typeof getSupabase>,
  reg: RegistroRadio,
  args: ArgsRadio,
  // Solo arriendo: qué avisos entran como comparables (arriendo-tipo.ts). Venta: todos.
  amoblado: boolean | null = null,
  // `any` como devolvía la RPC cruda: cada llamador tipa la fila a su manera.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<{ data: any[]; error: { message: string } | null }> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filas: any[] = [];
  // Todo precio sale de acá en pesos: la obra nueva viene en UF (ver `aPesos`, 30-sep-2026).
  const uf = await getUFValue();
  for (let off = 0; ; off += PAGINA_POSTGREST) {
    // Un corte de red se reintenta (reintento-transitorio.ts); si igual falla, cuenta en el registro.
    const { data, error } = await reintentarConsulta(() => supabase
      .rpc("properties_within_radius", args)
      .order("distance_meters", { ascending: true })
      .order("id", { ascending: true })
      .range(off, off + PAGINA_POSTGREST - 1));
    if (error) { reg.fallas++; return { data: filtrarArriendo(aPesos(filas, uf), args, amoblado), error }; }
    const pagina = data ?? [];
    filas.push(...pagina);
    if (pagina.length < PAGINA_POSTGREST) return { data: filtrarArriendo(aPesos(filas, uf), args, amoblado), error: null };
  }
}

/** Los comparables de arriendo sin los que no se parecen al depto (amoblados, temporada, corporativos,
 *  piezas) — o solo los amoblados si el depto lo es. La venta pasa entera. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function filtrarArriendo(filas: any[], args: ArgsRadio, amoblado: boolean | null): any[] {
  if (args.prop_type !== "arriendo" || amoblado === null) return filas;
  return filas.filter((f) => entraComoComparable(f, amoblado));
}

async function getNearbyPropertiesForMap(
  lat: number,
  lng: number,
  radiusMeters: number,
  dormitorios: number | null,
  comuna?: string,
  propType: string = "arriendo",
  condicion: string | null = null,
  reg: RegistroRadio = { fallas: 0 },
  amoblado = false,
): Promise<{ all: NearbyPropertyPoint[]; filteredCount: number }> {
  const supabase = getSupabase();

  // Query ALL properties without dormitorios filter for map density
  const { data: allProps, error: errAll } = await leerRadio(supabase, reg, {
    center_lat: lat,
    center_lng: lng,
    radius_meters: radiusMeters,
    prop_type: propType,
    prop_dorms: null,
    prop_comuna: comuna || null,
    prop_condicion: condicion,
  }, amoblado);
  reportarFalloQuery(errAll, {
    ruta: RUTA,
    operacion: "rpc-radio-mapa",
    tags: { rpc: "properties_within_radius", tipo: String(propType) },
    extra: { comuna, radiusMeters, dormitorios: null },
  });

  const raw = (allProps || []).map((p: { id?: string; lat: number; lng: number; precio: number; superficie_m2: number | null; distance_meters: number }) => ({
    ...(p.id ? { id: p.id } : {}),
    lat: p.lat,
    lng: p.lng,
    precio: p.precio,
    superficie_m2: p.superficie_m2,
    distance_meters: p.distance_meters,
  }));
  const all = filterOutliers(raw) as NearbyPropertyPoint[];

  // Count filtered by dormitorios via a second RPC call (reliable, doesn't depend on RPC returning dormitorios)
  let filteredCount = all.length;
  if (dormitorios) {
    const { data: filteredProps, error: errFiltered } = await leerRadio(supabase, reg, {
      center_lat: lat,
      center_lng: lng,
      radius_meters: radiusMeters,
      prop_type: propType,
      prop_dorms: dormitorios,
      prop_comuna: comuna || null,
      prop_condicion: condicion,
    }, amoblado);
    reportarFalloQuery(errFiltered, {
      ruta: RUTA,
      operacion: "rpc-radio-conteo-dorms",
      tags: { rpc: "properties_within_radius", tipo: String(propType) },
      extra: { comuna, radiusMeters, dormitorios },
    });
    filteredCount = filterOutliers(filteredProps || []).length;
  }

  return { all, filteredCount };
}

async function getSugerenciasPorRadio(
  lat: number,
  lng: number,
  radiusMeters: number,
  superficie: number,
  dormitorios: number | null,
  comuna?: string,
  propType: string = "arriendo",
  condicion: string | null = null,
  reg: RegistroRadio = { fallas: 0 },
  amoblado = false,
): Promise<Sugerencias | null> {
  const supabase = getSupabase();

  // Factor de corrección publicado->cierre: solo afecta el precioM2 de VENTA, y
  // solo cuando NO es "nuevo" (usado o null → corregir; ~93% del inventario es usado).
  const factorCierre = (propType === "venta" && condicion !== "nuevo" && comuna)
    ? getFactorCierre(comuna) : 1;

  // Usar la función RPC de PostGIS
  const { data: arriendos, error: errMuestra } = await leerRadio(supabase, reg, {
    center_lat: lat,
    center_lng: lng,
    radius_meters: radiusMeters,
    prop_type: propType,
    prop_dorms: dormitorios,
    prop_comuna: comuna || null,
    prop_condicion: condicion,
  }, amoblado);
  // El más caro de los cuatro: de acá sale la mediana que el wizard propone. Si
  // falla, el nivel 1 se declara sin comparables y el usuario ve "sin arriendos
  // publicados cerca" — un hueco de datos y una caída de la RPC se ven idénticos.
  reportarFalloQuery(errMuestra, {
    ruta: RUTA,
    operacion: "rpc-radio-muestra",
    tags: { rpc: "properties_within_radius", tipo: String(propType), decide: "mediana" },
    extra: { comuna, radiusMeters, dormitorios, superficie },
  });

  // Limpieza + resumen en comparables-radio.ts (puro, con test de fixture). Las
  // filas traen `gastos_comunes` desde la migración 20260904 de la RPC; antes
  // la función viva no lo devolvía y el gasto común por radio nunca se estimó.
  // El arriendo, con la banda de tamaño estricta (30-nov-2026, comparables-radio › filterBySurface); la venta, como antes.
  const bandaEstricta = propType === "arriendo";
  const conDorms = resumirComparablesRadio((arriendos || []) as FilaRadio[], superficie, {
    modo: "conDorms",
    dormitorios,
    factorCierre,
    bandaEstricta,
  });
  if (!conDorms) {
    // Intentar sin filtro de dormitorios (si ya estaba sin filtro, skip)
    if (dormitorios === null) return null;
    const { data: arriendosGeneral, error: errGeneral } = await leerRadio(supabase, reg, {
      center_lat: lat,
      center_lng: lng,
      radius_meters: radiusMeters,
      prop_type: propType,
      prop_dorms: null,
      prop_comuna: comuna || null,
      prop_condicion: condicion,
    }, amoblado);
    reportarFalloQuery(errGeneral, {
      ruta: RUTA,
      operacion: "rpc-radio-muestra-sin-dorms",
      tags: { rpc: "properties_within_radius", tipo: String(propType), decide: "mediana" },
      extra: { comuna, radiusMeters, superficie },
    });

    const sinDorms = resumirComparablesRadio((arriendosGeneral || []) as FilaRadio[], superficie, {
      modo: "sinDorms",
      factorCierre,
      bandaEstricta,
    });
    if (!sinDorms) return null;
    return { ...sinDorms, source: "radio", radiusMeters };
  }

  // Tenemos suficientes datos con dormitorios (post-filter)
  return { ...conDorms, source: "radio", radiusMeters };
}

/**
 * NIVEL 2 de VENTA. El precioM2 sale del helper canónico getComunaMedianaVentaUF,
 * que lee scraped_properties DIRECTO (misma fuente que el sobreprecio → coherencia
 * garantizada) con ventana superficie ±20%, dormitorios, segmentación por universo
 * (nuevo|usado), escalera de frescura por universo y factor cierre YA aplicado por fila.
 *
 * `condicion` la manda el wizard como `tipoPropiedad` y decide el universo de la
 * mediana. Así el precio/m² SUGERIDO sale del mismo mercado contra el que después
 * se mide el sobreprecio — sin eso, a un depto nuevo se le sugeriría un valor de usados.
 */
async function getMedianaComunalVenta(
  comuna: string,
  superficie: number,
  dormitorios: number,
  condicion: string | null = null
): Promise<Sugerencias | null> {
  const supabase = getSupabase();
  const ufCLP = await getUFValue();
  const { mediana: medianaUF, n } = await getComunaMedianaVentaUF(
    supabase, comuna, superficie, dormitorios, ufCLP,
    condicion === "nuevo" ? "nuevo" : "usado");
  if (!medianaUF || medianaUF <= 0) return null; // sin ventas frescas suficientes

  // medianaUF es UF/m²; el consumidor espera CLP/m² (lo divide por UF). No re-aplicar
  // factorCierre: el helper ya lo aplicó internamente.
  const precioM2CLP = Math.round(medianaUF * ufCLP);
  const precioTotalCLP = Math.round(precioM2CLP * superficie);
  return {
    // En venta, "arriendo" no lo lee el consumidor; lo dejamos como precio total implícito.
    arriendo: Math.round(precioTotalCLP / 1000) * 1000,
    ggcc: null,
    contribTrim: estimarContribuciones(precioTotalCLP),
    source: "comuna",
    sampleSize: n,
    precioM2: precioM2CLP,
    universoVenta: universoDeSugerenciaVenta("comuna", condicion),
  };
}

/** Variantes de escritura de una comuna en scraped_properties (con y sin tildes). */
function variantesComuna(comuna: string): string[] {
  const canon = normalizeComuna(comuna);
  // Sin \p{M}: el target del app no lo admite. Tras NFD las marcas diacríticas
  // viven en el bloque 0x0300-0x036F; se filtran por rango de code point.
  const plana = Array.from(canon.normalize("NFD"))
    .filter((c) => {
      const cp = c.charCodeAt(0);
      return cp < 0x0300 || cp > 0x036f;
    })
    .join("");
  return Array.from(new Set([canon, plana]));
}

/**
 * NIVELES 2 y 3 de ARRIENDO. Lee los arriendos activos de la comuna con los
 * mismos cortes que comunas-seo (superficie útil 0-300 m², 1 a 4 dorms) y
 * resuelve la jerarquía de referencia-arriendo.ts para la tipología del
 * sujeto. La superficie de referencia del estimado es la del PROPIO depto:
 * acá no se estima una fila de tabla sino este caso. Umbral comunal seco
 * (el informe no tiene snapshot con qué hacer histéresis).
 */
async function getReferenciaComunalArriendo(
  comuna: string,
  superficie: number,
  dormitorios: number | null,
  amoblado = false,
): Promise<Sugerencias | null> {
  const { filas: entran } = await arriendosDeLaComuna(comuna, amoblado);
  if (!entran.length) return null;

  const ufCLP = await getUFValue();
  const propias = dormitorios ? entran.filter((r) => Number(r.dormitorios) === dormitorios) : [];
  const ref = resolverReferenciaArriendo({
    dorms: dormitorios ?? 2,
    tipologia: { n: propias.length, medianaCLP: propias.length ? medianaDe(propias.map((r) => Number(r.precio))) : 0 },
    comunal: { n: entran.length, ufM2Mes: medianaArriendoUFm2Mes(entran, ufCLP) },
    superficieRefM2: superficie > 0 ? superficie : null,
    ufCLP,
  });
  if (ref.fuente === "porTipologia") {
    // Llevada a los m² del depto (30-nov-2026, referencia-arriendo › arriendoComunalDelDepto).
    const arriendo = arriendoComunalDelDepto(ref, superficie, propias.map((r) => Number(r.superficie_m2)), elasticidadArriendo(dormitorios));
    return {
      arriendo: Math.round((arriendo ?? ref.medianaCLP) / 1000) * 1000,
      ggcc: null,
      contribTrim: null,
      source: "comuna",
      sampleSize: ref.n,
    };
  }
  if (ref.fuente === "comunalPorM2") {
    return {
      arriendo: ref.estimadoCLP,
      ggcc: null,
      contribTrim: null,
      source: "comuna-m2",
      sampleSize: ref.nComunal,
      nComunal: ref.nComunal,
      rangoArriendo: ref.rangoCLP,
    };
  }
  return null;
}

type FilaArriendoComuna = { precio: number; superficie_m2: number | null; dormitorios: number | null; url: string | null; titulo: string | null };

/** Diez minutos: la evaluación de la noche pide la misma comuna cientos de veces seguidas. */
const MEMO_COMUNA_MS = 10 * 60_000;
type LecturaComuna = { filas: FilaArriendoComuna[]; fallo: boolean };
const memoComuna = new Map<string, { t: number; lectura: Promise<LecturaComuna> }>();

/**
 * Los arriendos activos de la comuna que entran como comparables, con los cortes de comunas-seo (superficie útil 0-300 m²,
 * 1 a 4 dormitorios), paginados. Los lee la referencia comunal y, desde el 30-nov-2026, la cascada de la marca de
 * sospechoso (zona-marca.ts). Memoria de diez minutos por comuna; una lectura que falla no se recuerda.
 */
async function arriendosDeLaComuna(comuna: string, amoblado: boolean): Promise<LecturaComuna> {
  const clave = `${normalizeComuna(comuna)}|${amoblado ? 1 : 0}`;
  const m = memoComuna.get(clave);
  if (m && Date.now() - m.t < MEMO_COMUNA_MS) return m.lectura;
  const lectura = leerArriendosDeLaComuna(comuna, amoblado);
  memoComuna.set(clave, { t: Date.now(), lectura });
  lectura.then((l) => { if (l.fallo) memoComuna.delete(clave); }, () => memoComuna.delete(clave));
  return lectura;
}

async function leerArriendosDeLaComuna(comuna: string, amoblado: boolean): Promise<LecturaComuna> {
  const supabase = getSupabase();
  const variantes = variantesComuna(comuna);
  const rows: FilaArriendoComuna[] = [];
  let fallo = false;
  for (let off = 0; ; off += PAGINA_POSTGREST) {
    const { data, error } = await supabase
      .from("scraped_properties")
      .select("precio, superficie_m2, dormitorios, url, titulo")
      .in("comuna", variantes)
      .eq("type", "arriendo")
      .eq("is_active", true)
      .gt("precio", 0)
      .order("id", { ascending: true })
      .range(off, off + PAGINA_POSTGREST - 1);
    reportarFalloQuery(error, {
      ruta: RUTA,
      operacion: "arriendos-comuna-referencia",
      tags: { tabla: "scraped_properties", decide: "referencia-arriendo" },
      extra: { comuna, amoblado, offset: off },
    });
    if (error) fallo = true;
    if (!Array.isArray(data) || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGINA_POSTGREST) break;
  }
  // Mismos cortes que superficieUtil/dormsEnRango de comunas-seo: la muestra
  // comunal del informe tiene que ser la que la página de comuna declara.
  // Mismo filtro de clase que el radio (arriendo-tipo.ts, 30-sep-2026).
  const entran = rows.filter((r) => entraComoComparable(r, amoblado)).filter((r) => {
    const sup = Number(r.superficie_m2);
    const d = Number(r.dormitorios);
    return sup > 0 && sup <= 300 && d >= 1 && d <= 4;
  });
  return { filas: entran, fallo };
}

/**
 * Fallback para gastos comunes cuando el RPC devuelve ggcc=null (ninguno de los
 * comparables tiene dato). Promedios de mercado por tier de comuna, en CLP/m²/mes.
 * Fuentes: portales inmobiliarios Santiago, promedios primera mitad 2026.
 */
const GGCC_POR_M2_TIER_ALTO = 2200; // Providencia, Las Condes, Vitacura, Lo Barnechea
const GGCC_POR_M2_TIER_MEDIO = 1800; // Santiago, Ñuñoa, La Reina
const GGCC_POR_M2_TIER_BAJO = 1400; // Resto

const COMUNAS_TIER_ALTO = new Set(["Providencia", "Las Condes", "Vitacura", "Lo Barnechea"]);
const COMUNAS_TIER_MEDIO = new Set(["Santiago", "Santiago Centro", "Ñuñoa", "La Reina"]);

export function getGgccFallback(comuna: string, superficie: number): number | null {
  if (!superficie || superficie <= 0) return null;
  const porM2 = COMUNAS_TIER_ALTO.has(comuna)
    ? GGCC_POR_M2_TIER_ALTO
    : COMUNAS_TIER_MEDIO.has(comuna)
      ? GGCC_POR_M2_TIER_MEDIO
      : GGCC_POR_M2_TIER_BAJO;
  // Redondear a miles para no mostrar cifras sueltas tipo $108.372.
  return Math.round((porM2 * superficie) / 1000) * 1000;
}

// median / percentile / filterBySurface / filterOutliers viven en comparables-radio.ts.
