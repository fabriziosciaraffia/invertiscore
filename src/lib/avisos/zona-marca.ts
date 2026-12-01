// ─────────────────────────────────────────────────────────────────────────────
// LA REFERENCIA DE LA MARCA DE ARRIENDO SOSPECHOSO, EN CASCADA (30-nov-2026, decisión de Fabrizio).
//
// La marca compara el arriendo sugerido por m² contra la ZONA del depto: los arriendos de su tipología a 2 km, de tamaño
// parecido (±30 % de m²) y llevados a su tamaño (market-suggestions › medianaArriendoZonaM2). Cuando la zona no juntaba
// MIN_ZONA deptos, la referencia quedaba vacía y la marca no podía saltar: 2.997 avisos evaluados sin referencia el
// 30-nov-2026, 740 de ellos Comprar, entre ellos el 7a96f6c9 (Santiago, 4D de 143 m², arriendo de $1.307.000 sacado del
// $/m² de los estudios de su radio). Ningún arriendo queda sin algo contra qué compararse:
//
//   0 · zona              la de hoy (tipología, 2 km, con la comuna del radio y su respaldo sin comuna)
//   1 · zona-todas        2 km, misma comuna, TODAS las tipologías, de tamaño parecido
//   2 · comuna-tipologia  la comuna entera, su tipología, de tamaño parecido
//   3 · comuna-todas      la comuna entera, todas las tipologías, de tamaño parecido
//   4 · comunal           la referencia comunal del depto (la mediana de su tipología llevada a su tamaño)
//       comunal-m2        o el estimado comunal por m² (un arriendo de esa fuente se marca solo desde 140 m²; bajo ese
//                         tamaño se compara acá como cualquiera: evaluar-aviso.ts › SUPERFICIE_MARCA_COMUNAL_M2)
//   5 · sin-referencia    nada de lo anterior: se marca, porque no hay cómo verificar el arriendo
//
// Los pasos 0 a 3 exigen MIN_ZONA_MARCA deptos de tamaño parecido, cada uno llevado a los m² del depto con la elasticidad
// de su tipología (referenciaZonaPorTamano). Cada paso se lee SOLO si el anterior no alcanzó. Una lectura que falla no
// es «sin referencia»: el resultado es `sin-lectura` y no marca (así era antes de la cascada).
//
// QUÉ PASOS MARCAN (`PASOS_QUE_MARCAN`): todos los que dan referencia miden el arriendo, pero un paso que en el backtest
// salta sobre arriendos bien estimados queda solo como referencia guardada, sin marcar. La cifra con que se decidió va en
// el comentario de la constante. Puro: las lecturas llegan como funciones. Lo prueba el tier ARRIENDO-BANDA.
// ─────────────────────────────────────────────────────────────────────────────
import { elasticidadArriendo, filterOutliers, referenciaZonaPorTamano, type FilaRadio } from "@/lib/services/comparables-radio";

export type PasoZona =
  | "zona"
  | "zona-todas"
  | "comuna-tipologia"
  | "comuna-todas"
  | "comunal"
  | "comunal-m2"
  | "sin-referencia"
  | "sin-lectura";

/** Deptos de tamaño parecido que pide cada paso de la cascada: el mismo mínimo que la zona de hoy (MIN_ZONA). */
export const MIN_ZONA_MARCA = 10;

/**
 * Los pasos cuya referencia MARCA. Los demás guardan la referencia y no marcan. «sin-referencia» marca siempre
 * (arriendoSospechoso) y «sin-lectura» nunca.
 */
export const PASOS_QUE_MARCAN: ReadonlySet<PasoZona> = new Set<PasoZona>(["zona", "zona-todas", "comuna-tipologia", "comuna-todas", "comunal", "comunal-m2"]);

/** Lo que la cascada necesita leer, en orden. Cada lector se llama a lo más una vez y solo si hace falta. */
export interface LectoresZona {
  /** Arriendos a 2 km, misma comuna, todas las tipologías (sin amoblar), en pesos. */
  zonaTodas(): Promise<FilaRadio[]>;
  /** Arriendos activos de la comuna entera que entran como comparables. `fallo` si alguna página no se leyó. */
  comuna(): Promise<{ filas: FilaRadio[]; fallo: boolean }>;
  /** La referencia comunal del depto, o null. */
  comunal(): Promise<{ monto: number; fuente: string } | null>;
}

export interface ZonaMarca {
  /** Referencia en $/m² del depto, o null. */
  m2: number | null;
  paso: PasoZona;
}

export async function zonaDeLaMarca(zonaM2: number | null, superficie: number, dormitorios: number | null, lect: LectoresZona): Promise<ZonaMarca> {
  if (zonaM2 != null && zonaM2 > 0) return { m2: zonaM2, paso: "zona" };
  if (!(superficie > 0)) return { m2: null, paso: "sin-lectura" };
  const e = elasticidadArriendo(dormitorios);
  const porTamano = (filas: FilaRadio[]) => referenciaZonaPorTamano(filterOutliers(filas).filter((f) => Number(f.superficie_m2) > 0), superficie, MIN_ZONA_MARCA, e);
  try {
    const z1 = porTamano(await lect.zonaTodas());
    if (z1) return { m2: z1, paso: "zona-todas" };
    const { filas, fallo } = await lect.comuna();
    const d = dormitorios && dormitorios > 0 ? dormitorios : null;
    const z2 = d ? porTamano(filas.filter((f) => Number(f.dormitorios) === d)) : null;
    if (z2) return { m2: z2, paso: "comuna-tipologia" };
    const z3 = porTamano(filas);
    if (z3) return { m2: z3, paso: "comuna-todas" };
    if (fallo) return { m2: null, paso: "sin-lectura" };
    const c = await lect.comunal();
    if (c && c.monto > 0) return { m2: Math.round(c.monto / superficie), paso: c.fuente === "comuna-m2" ? "comunal-m2" : "comunal" };
    return { m2: null, paso: "sin-referencia" };
  } catch {
    return { m2: null, paso: "sin-lectura" };
  }
}
