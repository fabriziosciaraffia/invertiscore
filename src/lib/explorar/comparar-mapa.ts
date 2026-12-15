// ─────────────────────────────────────────────────────────────────────────────
// COMPARAR EN EL MAPA, NIVEL 1 (el recorrido de la página, tanda 1, 09-dic-2026; CORREGIDA el mismo día a mediodía tras la prueba de
// Fabrizio en su teléfono, láminas 14a a 14d). Tres toques: «Comparar» en la tarjeta de un depto la cierra y deja el depto marcado en el
// mapa; arriba, la franja «Toca el depto con el que quieres compararlo» (con X para salir); al tocar otro, su botón principal es «Comparar
// con este» y lleva directo a la comparación. Adentro, «Agregar otro depto» suma un tercero igual. Sin tira «Comparar N» ni «✓ En
// comparar» (la tira la tapaba la franja de Franco y nadie la veía). La X, cambiar de modalidad o «Volver al mapa» terminan el modo y
// limpian la selección. La comparación: una columna por depto con lo mismo que
// dice su tarjeta (publicado, arriendo estimado, rinde al año, te sobran o pones al mes y el veredicto) y, arriba, UNA frase que dice
// quién gana por los números. Todo con las cifras de la noche y las mismas condiciones en cada columna (pie 20 % y el plazo del perfil, o
// 30 años; decisión 11). Lo que no se ve en el mapa (el estado, los riesgos, a qué precio ofertar) está en el informe de cada depto.
//
// LAS REGLAS DE LA FRASE (fase 0, sección B, y decisión 12: las cifras deciden y el puntaje solo desempata):
//  · primero el veredicto: un Comprar gana a un Ajustar (que conviene desde UF X) y a un No conviene;
//  · con el mismo veredicto, deciden lo que queda al mes (más de $10.000 de diferencia) y lo que rinde (más de 0,2 puntos);
//  · gana en las dos → «Por los números, el de X: …» (la frase de la lámina 14a);
//  · cada uno gana en una → no hay ganador: se dice en qué gana cada uno;
//  · parejos en las dos → el puntaje desempata, si difiere;
//  · de distinto tamaño (otra tipología) → manda lo que rinde, y se dice que son de distinto tamaño.
// Renta corta se compara igual (cambia el precio, así que cambian el rinde y el veredicto); abajo va la línea de que el ingreso se estima
// por zona (decisión 5). Nunca renta corta contra renta larga: al cambiar la modalidad, la selección se vacía.
// ─────────────────────────────────────────────────────────────────────────────

import { conCodigo, esCodigo, nombreEnProsa } from "./codigo";
import { quienGanaRegla } from "@/lib/regla-comprar/tarjeta";

/** Lo que una columna necesita de un depto del mapa. */
/** EL ARRIENDO COMO SE DICE (tanda 3, punto D, 10-dic-2026): a miles, en la tarjeta de la comparación y en el chat (sus 3 y la
 *  comparación), una sola regla. La base ya lo guarda a miles en casi todos los avisos (98 % de una muestra de 2.000); el resto se
 *  redondea igual, para que el chat y la tarjeta digan la misma cifra. */
export const arriendoDicho = (n: number): number => Math.round(n / 1000) * 1000;

/** LAS CIFRAS DEL «NO CONVIENE» EN LA COMPARACIÓN (13-dic-2026, decisión de Fabrizio): el mapa trae los No conviene sin cifras (solo sus
 *  tramos, decisión del 25-nov) y la vista los dibujaba con rayas, mientras el chat daba su arriendo, su rinde y su flujo leídos en el
 *  servidor (comparar-mapa-servidor.ts › columnasDelServidor). Ahora la vista pide esas mismas cifras al servidor, SOLO para los deptos de
 *  la comparación y solo con cuenta (/api/explorar/pines las borra sin sesión), y las usa en las columnas No conviene. La tarjeta del
 *  mapa no cambia: sigue sin cifras. Comprar y Ajustar quedan con las de su tarjeta. Puro: lo prueba el banco (la vista y el chat dicen lo
 *  mismo). */
export type CifrasServidor = Readonly<Record<string, { arriendo: number | null; flujo: number | null }>>;
export function conCifrasDelServidor<P extends { avisoId: string; arriendo: number | null; flujo: number | null }>(pines: readonly P[], esNo: (p: P) => boolean, servidor: CifrasServidor | null): P[] {
  return pines.map((p) => {
    const s = servidor?.[p.avisoId];
    return s && esNo(p) ? { ...p, arriendo: s.arriendo, flujo: s.flujo } : p;
  });
}

export interface DeptoCmpMapa {
  avisoId: string;
  /** Cómo se nombra: el metro sin «Metro» («Los Leones»), el barrio o la avenida, o la comuna. */
  nombre: string;
  dormitorios: number | null;
  /** La superficie y los baños de la tarjeta (los «¿por qué se arrienda más caro?» del chat; agregado a la cuarta prueba, punto 9). */
  m2?: number | null;
  banos?: number | null;
  precioUF: number;
  arriendo: number | null;
  rindePct: number | null;
  /** Lo que queda al mes con pie 20 % al plazo de la comparación (negativo: lo que se pone). */
  flujo: number | null;
  clase: "comprar" | "ajustar" | "no";
  score: number | null;
  /** Un Ajustar: el precio desde el que conviene. */
  convieneDesdeUF?: number | null;
  /** Con la regla de Comprar (tanda 3): la rebaja a Comprar de un Ajustar, la de la noche (`rebaja_comprar_pct`). */
  rebajaPct?: number | null;
  /** Con la regla de Comprar (tanda 4, Franco): lo que la noche guardó para explicar el nivel y, si se pidió, la tabla en vivo. */
  regla?: ReglaCmp;
}

/** Lo que Franco usa para explicar el nivel de la regla (tanda 4, 14-dic-2026). */
export interface ReglaCmp {
  /** La ganancia al año del depto sin crédito si sube 1 % (`tir_sin_deuda_g1`). */
  tirG1: number | null;
  /** Lo que el depto tendría que subir al año para convenir (`g_empate`, %); null si no se alcanza. */
  gEmpate: number | null;
  /** Lo esperable de la comuna (`g_pesimista` = 1 % + el freno del SII de la comuna). */
  gEsperable: number | null;
  /** La comuna tiene el freno del SII (`sii_freno_comuna`); sin él, el esperable es el 1 % base. */
  frenoConDato: boolean;
  /** Un Ajustar cuya rebaja a Comprar pasa del 15 %. */
  sobre15: boolean;
  /** El nivel con el arriendo estimado, sin el margen de seguridad (`nivel_sin_margen`, 15-dic-2026). null sin la columna o sin dato: Franco
   *  no dice nada del margen. */
  nivelSinMargen?: "Comprar" | "Ajustar" | "No conviene" | null;
  /** La tabla «Si el depto sube de valor», en vivo (activo/vivo-servidor.ts), solo cuando se pide. */
  /** Con el pie y el plazo de la vista (los de la tarjeta de comparación); lo del mes es el `flujo` de la columna. */
  ganancias?: { depto: TresTir; plata: TresTir } | null;
}
export interface TresTir { g1: number | null; g3: number | null; g5: number | null }

export const COMPARAR_MAPA_MAX = 3;
export const UMBRAL_FLUJO_CLP = 10_000;
export const UMBRAL_RINDE_PT = 0.2;
/** Dónde se guarda la selección (por pestaña): una lista de ids, con la modalidad en que se marcaron. */
export const CLAVE_COMPARAR_MAPA = "franco_comparar_mapa";

export const COMPARAR_MAPA_COPY = {
  comparar: "Comparar",
  compararConEste: "Comparar con este",
  franjaElegir: "Toca el depto con el que quieres compararlo",
  /** Franco pidió comparar sin decir cuáles (tercera prueba del recorrido, 09-dic-2026): el mapa espera el primero. */
  franjaPrimero: "Toca el primer depto que quieres comparar",
  /** «Comparando con el de Los Leones, UF 3.691» (lámina 14c). */
  franjaCon: (con: string) => `Comparando con ${con}`,
  salir: "Salir de comparar",
  agregarOtro: "Agregar otro depto",
  quitar: (nombre: string) => `Quitar el de ${nombre} de comparar`,
  elegirOtro: "Toca otro depto para compararlo.",
  titulo: "Comparar",
  volver: "Volver al mapa",
  vaciar: "Vaciar",
  foto: "Vista de la calle",
  publicado: "Publicado",
  arriendo: "Arriendo estimado",
  ingreso: "Ingreso estimado",
  rinde: "Rinde al año",
  sobran: "Te sobran al mes",
  pones: "Pones al mes",
  veredicto: "Veredicto",
  ver: "Ver este depto",
  quitarColumna: "Quitar",
  nota: "Esto es lo que se ve en el mapa. El estado, los riesgos y a qué precio ofertar están en el informe de cada depto.",
  notaStr: "El ingreso se estima por zona; la medición fina está en el informe de cada depto.",
  /** Las mismas condiciones en cada columna (decisión 11): las del mapa, con el plazo del perfil si lo tiene. */
  condiciones: (pie: number, plazo: number) => `Todas con pie ${pie} % a ${plazo} años.`,
} as const;

const miles = (n: number) => Math.round(Math.abs(n)).toLocaleString("es-CL");
const pct = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
// Con código, la columna dice «La Moneda · F-48213» y la frase «el de La Moneda (F-48213)» (lib/explorar/codigo.ts).
const el = (d: DeptoCmpMapa) => `el de ${nombreEnProsa(d.nombre)}`;
const El = (d: DeptoCmpMapa) => `El de ${nombreEnProsa(d.nombre)}`;
const RANGO: Record<DeptoCmpMapa["clase"], number> = { comprar: 0, ajustar: 1, no: 2 };

/** La cuarta celda de cada columna (12-dic-2026, pedido de Fabrizio): «Pones al mes» con la cifra SIN signo —el rótulo ya dice que la
 *  pones—, «Te sobran al mes» con su +. Sin flujo, «—» bajo «Te sobran al mes». */
export function cifraAlMes(flujo: number | null): { et: string; v: string } {
  if (flujo == null || !Number.isFinite(flujo)) return { et: COMPARAR_MAPA_COPY.sobran, v: "—" };
  return flujo < 0 ? { et: COMPARAR_MAPA_COPY.pones, v: `$${miles(flujo)}` } : { et: COMPARAR_MAPA_COPY.sobran, v: `+$${miles(flujo)}` };
}

/** «te sobran $99.047 al mes contra $5.392», con el verbo de cada signo. */
function frasePlata(a: number, b: number): string {
  if (a >= 0 && b >= 0) return `te sobran $${miles(a)} al mes contra $${miles(b)}`;
  if (a < 0 && b < 0) return `pones $${miles(a)} al mes contra $${miles(b)}`;
  return a >= 0 ? `te sobran $${miles(a)} al mes, y en el otro pones $${miles(b)}` : `pones $${miles(a)} al mes, y en el otro te sobran $${miles(b)}`;
}

/** Cómo le va a `a` contra `b` en una cifra: 1 gana, -1 pierde, 0 parejos o sin dato. */
function lado(a: number | null, b: number | null, umbral: number): number {
  if (a == null || b == null) return 0;
  // Justo en el umbral es parejo: 6,2 − 6,0 da 0,2000000000000002 en coma flotante, y eso no es «más de 0,2».
  const d = Math.round((a - b) * 1e6) / 1e6;
  return d > umbral ? 1 : -d > umbral ? -1 : 0;
}

/** La frase de dos deptos. */
export function quienGanaDos(a: DeptoCmpMapa, b: DeptoCmpMapa): string {
  // 1 · El veredicto primero.
  if (RANGO[a.clase] !== RANGO[b.clase]) {
    const [g, p] = RANGO[a.clase] < RANGO[b.clase] ? [a, b] : [b, a];
    const dice = g.clase === "comprar" ? "dice Comprar al precio publicado" : `conviene desde UF ${miles(g.convieneDesdeUF ?? g.precioUF)}`;
    const otro = p.clase === "ajustar" ? (p.convieneDesdeUF != null ? `conviene desde UF ${miles(p.convieneDesdeUF)}` : "conviene solo con un precio menor") : "no conviene a ese precio";
    return `${El(g)} ${dice}; ${el(p)} ${otro}.`;
  }
  // 2 · De distinto tamaño: manda lo que rinde.
  if (a.dormitorios != null && b.dormitorios != null && a.dormitorios !== b.dormitorios) {
    const r = lado(a.rindePct, b.rindePct, UMBRAL_RINDE_PT);
    if (r === 0) return "Son de distinto tamaño y rinden parecido: el informe de cada uno dice cuál te conviene más.";
    const [g, p] = r > 0 ? [a, b] : [b, a];
    return `Son de distinto tamaño, así que manda lo que rinde: ${el(g)} rinde ${pct(g.rindePct!)} contra ${pct(p.rindePct!)}.`;
  }
  // 3 · El mismo veredicto y tamaño: lo que queda al mes y lo que rinde.
  const f = lado(a.flujo, b.flujo, UMBRAL_FLUJO_CLP), r = lado(a.rindePct, b.rindePct, UMBRAL_RINDE_PT);
  if (f !== 0 && r !== 0 && f === r) {
    const [g, p] = f > 0 ? [a, b] : [b, a];
    return `Por los números, ${el(g)}: ${frasePlata(g.flujo!, p.flujo!)}, y rinde ${pct(g.rindePct!)} contra ${pct(p.rindePct!)}.`;
  }
  if (f !== 0 && r !== 0) {
    const [m, q] = f > 0 ? [a, b] : [b, a];
    return `Cada uno gana en algo: ${el(m)} deja más al mes ($${miles(m.flujo! - q.flujo!)} de diferencia) y ${el(q)} rinde más (${pct(q.rindePct!)} contra ${pct(m.rindePct!)}).`;
  }
  if (f !== 0 || r !== 0) {
    // Gana en una y empatan en la otra: gana, y se dice en qué.
    const gA = f > 0 || r > 0;
    const [g, p] = gA ? [a, b] : [b, a];
    return f !== 0
      ? `Por los números, ${el(g)}: ${frasePlata(g.flujo!, p.flujo!)}, y rinden parecido.`
      : `Por los números, ${el(g)}: rinde ${pct(g.rindePct!)} contra ${pct(p.rindePct!)}, y al mes quedan parecidos.`;
  }
  // 4 · Parejos: el puntaje desempata.
  if (a.score != null && b.score != null && a.score !== b.score) {
    const [g, p] = a.score > b.score ? [a, b] : [b, a];
    return `Por los números van parejos; el puntaje desempata a favor ${el(g).replace(/^el /, "del ")} (${g.score} contra ${p.score}).`;
  }
  return "Por los números van parejos: el informe de cada uno dice cuál te conviene más.";
}

/** La frase de la comparación (dos o tres deptos). Con tres: si uno le gana a los otros dos, ese; si no, en qué gana cada uno. */
export function quienGana(ds: readonly DeptoCmpMapa[]): string {
  if (ds.length < 2) return COMPARAR_MAPA_COPY.elegirOtro;
  if (ds.length === 2) return quienGanaDos(ds[0], ds[1]);
  const gana = (a: DeptoCmpMapa, b: DeptoCmpMapa) => RANGO[a.clase] < RANGO[b.clase]
    || (RANGO[a.clase] === RANGO[b.clase] && lado(a.flujo, b.flujo, UMBRAL_FLUJO_CLP) >= 0 && lado(a.rindePct, b.rindePct, UMBRAL_RINDE_PT) >= 0
      && (lado(a.flujo, b.flujo, UMBRAL_FLUJO_CLP) > 0 || lado(a.rindePct, b.rindePct, UMBRAL_RINDE_PT) > 0));
  const g = ds.find((a) => ds.every((b) => b === a || gana(a, b)));
  if (g) {
    const resto = ds.filter((b) => b !== g);
    const tamanos = new Set(ds.map((d) => d.dormitorios)).size > 1;
    const cifras = g.flujo != null && g.rindePct != null ? `: ${g.flujo >= 0 ? `te sobran $${miles(g.flujo)}` : `pones $${miles(g.flujo)}`} al mes y rinde ${pct(g.rindePct)}` : "";
    return `Por los números, ${el(g)}${cifras}, más que ${el(resto[0])} y ${el(resto[1])}.${condiciones(ds)}${tamanos ? " Ojo: son de distinto tamaño." : ""}`;
  }
  const conF = ds.filter((d) => d.flujo != null), conR = ds.filter((d) => d.rindePct != null);
  if (!conF.length || !conR.length) return "Ninguno gana en todo: el informe de cada uno dice cuál te conviene más.";
  const mF = conF.reduce((x, y) => (y.flujo! > x.flujo! ? y : x)), mR = conR.reduce((x, y) => (y.rindePct! > x.rindePct! ? y : x));
  if (mF === mR) return `Por los números, ${el(mF)} deja más al mes y rinde más, aunque no en todo le gana a los otros dos.${condiciones(ds)}`;
  return `Ninguno gana en todo: ${el(mF)} deja más al mes y ${el(mR)} rinde más (${pct(mR.rindePct!)}).${condiciones(ds)}`;
}

/** LA FRASE CON LA REGLA DE COMPRAR (tanda 3, 13-dic-2026; regla-comprar/tarjeta.ts › quienGanaRegla): gana primero el nivel y después
 *  lo que se pone al mes («con el que pones menos al mes»), sin puntaje. Los nombres, como en la frase de siempre. */
export function quienGanaConRegla(ds: readonly DeptoCmpMapa[]): string {
  return quienGanaRegla(ds.map((d) => ({ nombre: nombreEnProsa(d.nombre), clase: d.clase, flujo: d.flujo, precioUF: d.precioUF, convieneDesdeUF: d.convieneDesdeUF ?? null })));
}

/** Con tres, la condición de cada uno que no dice Comprar (los tres ajustes del 9-dic, punto C): un Ajustar, desde qué precio conviene;
 *  un No conviene, que no conviene a ese precio. */
function condiciones(ds: readonly DeptoCmpMapa[]): string {
  const c = ds.filter((d) => d.clase !== "comprar").map((d) => (d.clase === "ajustar"
    ? `${El(d)} conviene ${d.convieneDesdeUF != null ? `desde UF ${miles(d.convieneDesdeUF)}` : "solo con un precio menor"}.`
    : `${El(d)} no conviene a ese precio.`));
  return c.length ? ` ${c.join(" ")}` : "";
}

/** La franja con el modo abierto y la tarjeta de otro depto a la vista: «Comparando con el de Los Leones, UF 3.691» (lámina 14c); con
 *  dos ya marcados, «Comparando con el de Los Leones y el de Ñuble». */
export function franjaComparando(ds: ReadonlyArray<{ nombre: string; precioUF: number }>): string {
  // Con uno, el precio (lámina 14c), salvo que el nombre ya lo traiga (dos del mismo lugar se distinguen por él).
  // Con el código al lado, el código lo distingue y no hace falta el precio.
  if (ds.length === 1) return COMPARAR_MAPA_COPY.franjaCon(/, UF | · F-\d/.test(ds[0].nombre) ? `el de ${nombreEnProsa(ds[0].nombre)}` : `el de ${ds[0].nombre}, UF ${miles(ds[0].precioUF)}`);
  return COMPARAR_MAPA_COPY.franjaCon(ds.map((d) => `el de ${nombreEnProsa(d.nombre)}`).join(" y "));
}

/** El nombre de un depto en la comparación: el metro sin «Metro», el lugar, o la comuna, y su código al lado («La Moneda · F-48213»;
 *  el identificador, 11-dic-2026). El código los distingue: dos del mismo lugar ya no se desempatan con el precio. Uno sin código (la
 *  noche lo sumó y todavía no tiene) sigue como antes: si se repite el nombre, con su precio («La Moneda, UF 1.450»). */
export function nombresComparar(ds: ReadonlyArray<{ avisoId: string; lugar: string | null; comuna: string; tipologia?: string | null; precioUF: number; codigo?: number | null }>): Record<string, string> {
  const base = Object.fromEntries(ds.map((d) => [d.avisoId, (d.lugar ?? "").replace(/^Metro /i, "").trim() || d.comuna]));
  const out: Record<string, string> = {};
  for (const d of ds) {
    const n = base[d.avisoId];
    if (esCodigo(d.codigo)) { out[d.avisoId] = conCodigo(n, d.codigo); continue; }
    const repetido = ds.some((x) => x.avisoId !== d.avisoId && base[x.avisoId] === n);
    out[d.avisoId] = repetido ? `${n}, UF ${miles(d.precioUF)}` : n;
  }
  return out;
}

/** El modo guardado (por pestaña, para volver de un informe o del alta): los ids, y si se estaba eligiendo o mirando la comparación.
 *  Solo ids válidos, sin repetir, hasta el tope, y solo si es de la misma modalidad; con uno solo, se está eligiendo. */
export function leerSeleccion(raw: string | null, modalidad: string): { ids: string[]; ver: boolean } {
  try {
    const x = raw ? (JSON.parse(raw) as { m?: unknown; ids?: unknown; ver?: unknown }) : null;
    if (!x || x.m !== modalidad || !Array.isArray(x.ids)) return { ids: [], ver: false };
    const ids = Array.from(new Set(x.ids.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)))).slice(0, COMPARAR_MAPA_MAX);
    return { ids, ver: x.ver === true && ids.length >= 2 };
  } catch { return { ids: [], ver: false }; }
}

/** Sumar uno a la comparación: no se repite y al cuarto no entra. */
export function sumarSeleccion(ids: readonly string[], id: string): string[] {
  if (ids.includes(id) || ids.length >= COMPARAR_MAPA_MAX) return [...ids];
  return [...ids, id];
}
