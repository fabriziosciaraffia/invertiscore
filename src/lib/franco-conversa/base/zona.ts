// ─────────────────────────────────────────────────────────────────────────────
// LAS CIFRAS DE UNA ZONA (base de la conversación, parte 1, 03-dic-2026). El cálculo puro de la etapa 1 del operador (`operador.ts` de
// la rama claude/franco-operador-e1), traído sin las herramientas del modelo: ahora lo llama `decidir`, no el modelo.
//   · LOS LUGARES: estaciones (lista del repo) y comunas (los límites del mapa). Una comuna del Gran Santiago fuera del mapa sale como
//     «fuera»; una ciudad de otra región («Iquique»), como «otra_ciudad». Ni barrios ni calles.
//   · UNA ZONA: cuántos convienen, cuántos le alcanzan (Comprar a su plazo bajo su tope), lo que rinde el típico y el precio mediano.
//   · LA ALTERNATIVA (corrección 3 de la pasada del 03-dic-2026): la zona MÁS CERCANA donde sí le alcanza (misma línea a ≤ 8 estaciones,
//     o comuna a ≤ 7 km), con el mismo filtro, y la distancia dicha en simple («a 3 estaciones», «la comuna de al lado»). Primero la más
//     cercana con 3 o más; si no hay, la más cercana con alguno. Lo que rinde ya no decide: se dice solo si es cierto. Sin tope, solo
//     cuando la pedida no tiene ninguno que convenga. Nunca dos veces la misma. Todo el mapa es el último recurso (lo decide `decidir`).
//   · LOS BARRIOS (corrección 2): Franco no busca por barrio, pero reconoce los conocidos y ofrece la estación más cercana y su comuna.
// Lo fija el tier FRANCO-BASE.
// ─────────────────────────────────────────────────────────────────────────────
import { METRO_STATIONS } from "@/lib/metro-stations";
import { METRO_MAX_M, metroCercano } from "@/lib/explorar/lugar";
import type { DatosComunas } from "@/lib/explorar/capas-referencia";
import { capRate, CAP_RATE_MAX_MEDIANAS, distanciaM } from "@/lib/asesoria/tres";
import type { Candidato, PlazoMascara } from "@/lib/asesoria/aporte";
import capa from "../../../../public/explorar/capa-comunas.v1.json";
import { MAX_IDS_COMANDO, precioTxt, type Comando, type FiltroZona, type LugarVista } from "./comandos";

/** «Cerca de una estación» = a menos de 1 km, lo mismo que «Cerca del metro» del chat. */
export const RADIO_ESTACION_M = METRO_MAX_M;
/** Bajo esto, la zona tiene «pocos» y Franco mira una vecina. */
export const UMBRAL_POCOS = 3;
/** Desde cuántos que le alcanzan Franco ofrece «los 3» (segunda prueba de Fabrizio, 04-dic-2026, punto 4): con 5 o menos los muestra
 *  todos y propone el que miraría primero, con su razón. */
export const UMBRAL_TRES = 6;
/** Mínimo de deptos para decir lo que rinde el típico de una zona. */
export const MIN_RINDE_ZONA = 8;
export const PASO_RINDE_PROPONER = 0.3;
/** LA DISTANCIA RAZONABLE de una alternativa (detalle 2 del 03-dic-2026): 7 km en línea recta desde el lugar pedido, unos 20 minutos
 *  en metro o en auto. Dentro de eso, la más cercana donde sí alcanza, de cualquier línea o comuna (no solo las vecinas); más lejos,
 *  recién el mapa entero. */
export const KM_ALTERNATIVA = 7;

const COMUNAS = capa as unknown as DatosComunas;
/** Comunas del Gran Santiago que el mapa no cubre. */
export const COMUNAS_FUERA = ["San Bernardo", "Lo Espejo", "Pedro Aguirre Cerda", "Lo Prado", "Cerro Navia", "La Pintana", "El Bosque", "San Ramón", "La Granja", "Pirque", "Padre Hurtado", "Peñaflor", "Colina", "Lampa", "Calera de Tango", "Buin", "Talagante", "San José de Maipo"] as const;
/** Ciudades de otras regiones: Franco dice que hoy busca solo en Santiago. */
export const CIUDADES_FUERA = ["Arica", "Iquique", "Alto Hospicio", "Antofagasta", "Calama", "Copiapó", "La Serena", "Coquimbo", "Valparaíso", "Viña del Mar", "Concón", "Quilpué", "Villa Alemana", "Rancagua", "Talca", "Curicó", "Chillán", "Concepción", "Talcahuano", "Los Ángeles", "Temuco", "Pucón", "Valdivia", "Osorno", "Puerto Montt", "Puerto Varas", "Coyhaique", "Punta Arenas", "Regiones", "región"] as const;

export const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contiene = (q: string, n: string) => new RegExp(`(^|[^a-z0-9])${escapar(n)}($|[^a-z0-9])`).test(q);

export type Lugar =
  | { tipo: "estacion"; nombre: string; lat: number; lng: number; operando: boolean }
  | { tipo: "comuna"; nombre: string; lat: number; lng: number };
export type BusquedaLugar = { lugar: Lugar; motivo?: undefined } | { lugar?: undefined; motivo: "no_conozco" | "fuera" | "otra_ciudad"; nombre?: string };

interface EstacionAgrupada { nombre: string; lat: number; lng: number; operando: boolean; linea: string; pos: number }
const ESTACIONES: EstacionAgrupada[] = (() => {
  const porLinea = new Map<string, number>();
  const m = new Map<string, EstacionAgrupada>();
  for (const s of METRO_STATIONS) {
    const pos = porLinea.get(s.line) ?? 0;
    porLinea.set(s.line, pos + 1);
    const ya = m.get(s.name) ?? { nombre: s.name, lat: s.lat, lng: s.lng, operando: false, linea: s.line, pos };
    if (s.status === "active") { if (!ya.operando) { ya.linea = s.line; ya.pos = pos; } ya.operando = true; }
    m.set(s.name, ya);
  }
  return Array.from(m.values());
})();
const POR_LINEA = (() => {
  const m = new Map<string, Array<{ nombre: string; pos: number }>>();
  const porLinea = new Map<string, number>();
  for (const s of METRO_STATIONS) {
    const pos = porLinea.get(s.line) ?? 0;
    porLinea.set(s.line, pos + 1);
    if (s.status === "active") m.set(s.line, [...(m.get(s.line) ?? []), { nombre: s.name, pos }]);
  }
  return m;
})();
/** Las paradas entre dos estaciones por la línea que comparten (la de menos paradas), o null si no comparten ninguna. */
export function paradasEntre(a: string, b: string): number | null {
  let mejor: number | null = null;
  for (const ls of Array.from(POR_LINEA.values())) {
    const x = ls.find((s) => s.nombre === a), y = ls.find((s) => s.nombre === b);
    if (x && y) mejor = Math.min(mejor ?? Infinity, Math.abs(x.pos - y.pos));
  }
  return mejor;
}
/** La misma línea pesa menos que la distancia en línea recta: se llega sin combinar. */
export const FACTOR_MISMA_LINEA = 0.7;

/** Los barrios que Franco reconoce (para ofrecer la estación y la comuna; nunca busca por barrio). Coordenadas del centro del barrio. */
export const BARRIOS: ReadonlyArray<{ nombre: string; alias: readonly string[]; lat: number; lng: number; comuna: string }> = [
  { nombre: "Barrio Italia", alias: ["barrio italia"], lat: -33.4442, lng: -70.6233, comuna: "Providencia" },
  { nombre: "Barrio Lastarria", alias: ["lastarria"], lat: -33.4375, lng: -70.64, comuna: "Santiago" },
  { nombre: "Bellavista", alias: ["bellavista", "barrio bellavista"], lat: -33.432, lng: -70.634, comuna: "Providencia" },
  { nombre: "Barrio Yungay", alias: ["yungay"], lat: -33.438, lng: -70.67, comuna: "Santiago" },
  { nombre: "Barrio Brasil", alias: ["barrio brasil"], lat: -33.444, lng: -70.6625, comuna: "Santiago" },
  { nombre: "Barrio República", alias: ["barrio republica"], lat: -33.452, lng: -70.665, comuna: "Santiago" },
  { nombre: "Barrio Bellas Artes", alias: ["bellas artes", "parque forestal"], lat: -33.4362, lng: -70.6438, comuna: "Santiago" },
  { nombre: "Barrio París-Londres", alias: ["paris londres", "paris-londres"], lat: -33.4445, lng: -70.651, comuna: "Santiago" },
  { nombre: "Barrio Matta", alias: ["barrio matta"], lat: -33.46, lng: -70.639, comuna: "Santiago" },
  { nombre: "Barrio Franklin", alias: ["barrio franklin"], lat: -33.472, lng: -70.647, comuna: "Santiago" },
  { nombre: "Barrio El Golf", alias: ["el golf", "barrio el golf", "sanhattan"], lat: -33.4165, lng: -70.601, comuna: "Las Condes" },
  { nombre: "Barrio Suecia", alias: ["barrio suecia"], lat: -33.4232, lng: -70.6105, comuna: "Providencia" },
  { nombre: "Pedro de Valdivia Norte", alias: ["pedro de valdivia norte"], lat: -33.4215, lng: -70.6205, comuna: "Providencia" },
  { nombre: "Plaza Ñuñoa", alias: ["plaza nunoa", "plaza de nunoa"], lat: -33.456, lng: -70.5975, comuna: "Ñuñoa" },
];
/** Un barrio conocido en la frase, con su estación más cercana (a menos de 1 km) y su comuna; o, si habla de un barrio que no conoce,
 *  `desconocido` con el nombre que dijo. null si no habla de un barrio. */
export function buscarBarrio(texto: string): { barrio: string; estacion: Lugar | null; comuna: Lugar | null } | { desconocido: string } | null {
  const q = normal(texto ?? "");
  const b = BARRIOS.find((x) => x.alias.some((a) => contiene(q, a)));
  if (b) {
    const m = metroCercano(b.lat, b.lng);
    const est = m ? ESTACIONES.find((x) => x.nombre === m.nombre && x.operando) : undefined;
    const com = COMUNAS.comunas.find((c) => c.n === b.comuna);
    return { barrio: b.nombre, estacion: est ? lugarEstacion(est) : null, comuna: com ? lugarComuna(com) : null };
  }
  const d = q.match(/\b(?:barrio|sector|villa|poblacion)\s+([a-z][a-z ]{2,30}?)(?=$|[.,;!?]| y | con | que | para | donde )/);
  if (!d || d.index == null) return null;
  // EL NOMBRE COMO LO ESCRIBIÓ (tanda contra el banco, 10-dic-2026): se armaba desde la frase sin tildes, y «Vicuña» salía «Vicuna no lo
  // ubico». `normal` no cambia el largo de la frase (cada letra con tilde queda en una), así que el mismo tramo se lee de la original.
  const orig = (texto ?? "").toLowerCase().normalize("NFC");
  const ini = d.index + d[0].indexOf(d[1]);
  const tramo = orig.length === q.length ? orig.slice(ini, ini + d[1].length) : d[1];
  return { desconocido: tramo.trim().split(" ").map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w)).join(" ") };
}

/** Los nombres de las comunas que cubre el mapa y de las estaciones que operan (para el banco: el barrido de los lugares por nombre). */
export const nombresDeLugares = (): { comunas: string[]; estaciones: string[] } => ({ comunas: COMUNAS.comunas.map((c) => c.n), estaciones: ESTACIONES.filter((e) => e.operando).map((e) => e.nombre) });

/** El artículo con que empieza el nombre de una estación (La Moneda, Los Leones, El Golf, Lo Vial). */
const ARTICULO = /^(la|las|los|el|lo) /;
const lugarEstacion = (e: EstacionAgrupada): Lugar => ({ tipo: "estacion", nombre: e.nombre, lat: e.lat, lng: e.lng, operando: e.operando });
const lugarComuna = (c: { n: string; e: [number, number] }): Lugar => ({ tipo: "comuna", nombre: c.n, lat: c.e[0], lng: c.e[1] });

/** Busca una estación o una comuna en una frase. El nombre más largo gana; si es a la vez estación y comuna («Ñuñoa»), manda la
 *  estación solo si el resto de la frase habla del metro. */
export function buscarLugar(texto: string): BusquedaLugar | null {
  const q = normal(texto ?? "");
  if (q.length < 2) return null;
  const comuna = COMUNAS.comunas.filter((c) => contiene(q, normal(c.n))).sort((a, b) => b.n.length - a.n.length)[0] ?? null;
  const estacion = ESTACIONES.filter((e) => contiene(q, normal(e.nombre))).sort((a, b) => b.nombre.length - a.nombre.length)[0] ?? null;
  if (estacion && comuna) {
    if (normal(estacion.nombre).length > normal(comuna.n).length && normal(estacion.nombre).includes(normal(comuna.n))) return { lugar: lugarEstacion(estacion) };
    if (normal(comuna.n).length > normal(estacion.nombre).length) return { lugar: lugarComuna(comuna) };
    // COMUNA O ESTACIÓN (06-dic-2026, pasada de Fabrizio): «en ñuñoa cerca del metro» se leía como la estación Ñuñoa y ofrecía Irarrázaval.
    // Con un nombre que es las dos cosas, es la estación solo con «metro X» o «estación X»; «en X» y «en X cerca del metro» son la comuna
    // (la frase con el metro suma el filtro de cerca de cualquier metro, en clasificar).
    const ne = escapar(normal(estacion.nombre));
    return new RegExp(`(^|[^a-z0-9])(metro|estacion|linea \\d+|l\\d)( de| del)?( metro)? ${ne}($|[^a-z0-9])`).test(q) ? { lugar: lugarEstacion(estacion) } : { lugar: lugarComuna(comuna) };
  }
  if (comuna) return { lugar: lugarComuna(comuna) };
  if (estacion) return { lugar: lugarEstacion(estacion) };
  // SIN EL ARTÍCULO (09-dic-2026, prioridad cero del recorrido): «metro Moneda» es La Moneda y «metro leones» es Los Leones. Sin artículo
  // el nombre solo vale detrás de «metro» o «estación» («con vista al bosque» no es El Bosque); entre dos que calzan, la que opera.
  const corta = ESTACIONES.filter((e) => ARTICULO.test(normal(e.nombre)) && new RegExp(`(^|[^a-z0-9])(metro|estacion)( de| del)? ${escapar(normal(e.nombre).replace(ARTICULO, ""))}($|[^a-z0-9])`).test(q))
    .sort((a, b) => Number(b.operando) - Number(a.operando) || a.nombre.length - b.nombre.length)[0];
  if (corta) return { lugar: lugarEstacion(corta) };
  // UN NOMBRE A MEDIAS (tanda contra el banco, 10-dic-2026): «Vicuña» es Vicuña Mackenna. Si lo que la persona escribió, quitando «metro»,
  // «cerca de» y los artículos, es el comienzo de una sola estación o comuna (cinco letras o más), es esa.
  const nucleo = q.replace(/[¿?¡!.,;:]/g, " ").replace(/\b(metro|estacion|cerca|de|del|la|el|los|las|en|al|por|sector|zona|quiero|ver|muestrame|y)\b/g, " ").replace(/\s+/g, " ").trim();
  if (nucleo.length >= 5 && nucleo.split(" ").length <= 2) {
    const est = Array.from(new Map(ESTACIONES.filter((e) => normal(e.nombre).startsWith(`${nucleo} `)).map((e) => [e.nombre, e])).values());
    const com = COMUNAS.comunas.filter((c) => normal(c.n).startsWith(`${nucleo} `));
    if (est.length + com.length === 1) return { lugar: est.length ? lugarEstacion(est[0]) : lugarComuna(com[0]) };
  }
  // La playa o la costa: fuera de Santiago, como una ciudad.
  if (/\b(la playa|playa|playas|la costa|el litoral|litoral central)\b/.test(q)) return { motivo: "otra_ciudad", nombre: "La costa" };
  const fuera = COMUNAS_FUERA.find((c) => contiene(q, normal(c)));
  if (fuera) return { motivo: "fuera", nombre: fuera };
  const ciudad = CIUDADES_FUERA.find((c) => contiene(q, normal(c)));
  if (ciudad) return { motivo: "otra_ciudad", nombre: ciudad };
  return null;
}

/** «SANTIAGO» (05-dic-2026, pasada de Fabrizio, punto 5): «todos los que convienen en Santiago» y «muéstrame todo Santiago» son toda la
 *  ciudad; la comuna, solo si dice «Santiago Centro» o «comuna de Santiago»; con «Santiago» suelto queda la duda y Franco pregunta.
 *  null si la frase no nombra Santiago (ni Santiago Bueras, que es una estación). */
export function santiagoDe(texto: string): "ciudad" | "comuna" | "duda" | null {
  const q = normal(texto ?? "").replace(/santiago bueras/g, " ");
  if (!/\b(santiago|stgo)\b/.test(q)) return null;
  if (/\b(santiago|stgo) centro\b|\bcentro de (santiago|stgo)\b|\bcomuna de (santiago|stgo)\b|\b(santiago|stgo) comuna\b/.test(q)) return "comuna";
  // «Santiago completo» (06-dic-2026, pasada de Fabrizio) también es toda la ciudad.
  if (/\b(todo|todos|toda|todas)\b|\bentero\b|\bentera\b|\bcomplet[oa]\b|\bgran (santiago|stgo)\b|\bla ciudad\b/.test(q)) return "ciudad";
  return "duda";
}

/** ¿El depto está en el lugar? Estación: a menos de 1 km. Comuna: la comuna del aviso. */
export const enLugar = (c: Pick<Candidato, "lat" | "lng" | "comuna">, l: Lugar): boolean =>
  l.tipo === "estacion" ? distanciaM(c, l) <= RADIO_ESTACION_M : c.comuna === l.nombre;

export interface PerfilZona { topeUF: number; plazo: PlazoMascara }
export interface Zona {
  lugar: Lugar | null;
  filtro: FiltroZona;
  convienen: number;
  /** null sin tope: no se inventa. */
  leAlcanzan: number | null;
  rindePct: number | null;
  precioMedianoUF: number | null;
  /** EL TÍPICO DE LOS QUE LE ALCANZAN (tanda 6b, punto 4): con tope, el precio y el rinde medianos de esos (null sin tope). El precio pide
   *  al menos MIN_TIPICO deptos y el rinde MIN_RINDE_ZONA: con menos, «el típico» no es de nadie y no se dice. */
  tipicoAlcanzan: { precioUF: number | null; rindePct: number | null } | null;
  /** Los que se muestran: los que le alcanzan, o los que convienen sin tope. SOLO para el comando del mapa. */
  ids: string[];
  porDormitorios: Record<number, number>;
  sePaganSolos: number;
  mostrados: Candidato[];
  /** EL PERFIL ES UN LENTE, NO UNA JAULA (tanda 6, 10-dic-2026): los que convienen en la zona y no le alcanzan, que el mapa muestra en
   *  gris (vacío sin tope). Y todos los que convienen, para cuando pide verlos todos en color. */
  grises: string[];
  todosIds: string[];
  topeUF: number | null;
}
export const MIN_TIPICO = 3;
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
export const dormDe = (c: Pick<Candidato, "dormitorios">) => Math.min(Math.max(0, Math.round(c.dormitorios)), 4);

/** Las cifras de una zona con el perfil y un filtro. `lugar` null = todo el mapa. */
export function medirZona(universo: readonly Candidato[], lugar: Lugar | null, perfil: PerfilZona | null, filtro: FiltroZona, uf: number): Zona {
  const plazo = perfil?.plazo ?? 30;
  const pasa = (c: Candidato) => (!filtro.dormitorios?.length || filtro.dormitorios.includes(dormDe(c)))
    && (filtro.minUF == null || c.precioUF >= filtro.minUF)
    && (filtro.maxUF == null || c.precioUF <= filtro.maxUF)
    && (!filtro.solos || (c.flujo[plazo] ?? -1) >= 0)
    && (filtro.rindeMin == null || (capRate(c, uf) ?? -1) * 100 > filtro.rindeMin)
    && (!filtro.cercaMetro || metroCercano(c.lat, c.lng) != null);
  const enZona = universo.filter((c) => (!lugar || enLugar(c, lugar)) && pasa(c));
  const alcanzan = perfil ? enZona.filter((c) => c.comprar[perfil.plazo] && c.precioUF <= perfil.topeUF) : null;
  const mostrados = alcanzan ?? enZona;
  const caps = enZona.map((c) => capRate(c, uf)).filter((k): k is number => k != null && k <= CAP_RATE_MAX_MEDIANAS);
  const capsAlc = alcanzan ? alcanzan.map((c) => capRate(c, uf)).filter((k): k is number => k != null && k <= CAP_RATE_MAX_MEDIANAS) : [];
  const porDormitorios: Record<number, number> = {};
  for (const c of mostrados) porDormitorios[dormDe(c)] = (porDormitorios[dormDe(c)] ?? 0) + 1;
  return {
    lugar, filtro, convienen: enZona.length, leAlcanzan: alcanzan ? alcanzan.length : null,
    rindePct: caps.length >= MIN_RINDE_ZONA ? Math.round(mediana(caps) * 1000) / 10 : null,
    precioMedianoUF: enZona.length ? Math.round(mediana(enZona.map((c) => c.precioUF))) : null,
    tipicoAlcanzan: alcanzan ? {
      precioUF: alcanzan.length >= MIN_TIPICO ? Math.round(mediana(alcanzan.map((c) => c.precioUF))) : null,
      rindePct: alcanzan.length >= MIN_TIPICO && capsAlc.length >= MIN_RINDE_ZONA ? Math.round(mediana(capsAlc) * 1000) / 10 : null,
    } : null,
    ids: mostrados.map((c) => c.id), porDormitorios, sePaganSolos: mostrados.filter((c) => (c.flujo[plazo] ?? -1) >= 0).length, mostrados,
    grises: alcanzan ? enZona.filter((c) => !alcanzan.includes(c)).map((c) => c.id) : [], todosIds: enZona.map((c) => c.id), topeUF: perfil?.topeUF ?? null,
  };
}

/** Las zonas cercanas a un lugar, de la más cercana a la más lejana, hasta KM_ALTERNATIVA: estaciones de cualquier línea (si pidió una
 *  estación) o comunas (si pidió una comuna). No solo las vecinas: la que sigue en la línea puede no tener nada y la de otra línea sí. */
export function cercanas(l: Lugar): Lugar[] {
  if (l.tipo === "estacion") {
    return ESTACIONES.filter((x) => x.operando && x.nombre !== l.nombre).map((x) => ({ x, d: distanciaM(x, l) }))
      .filter((y) => y.d <= KM_ALTERNATIVA * 1000)
      .map((y) => ({ ...y, costo: y.d * (paradasEntre(l.nombre, y.x.nombre) != null ? FACTOR_MISMA_LINEA : 1) }))
      .sort((a, b) => a.costo - b.costo).map((y) => lugarEstacion(y.x));
  }
  return COMUNAS.comunas.filter((c) => c.n !== l.nombre).map((c) => ({ c, d: distanciaM({ lat: c.e[0], lng: c.e[1] }, l) }))
    .filter((x) => x.d <= KM_ALTERNATIVA * 1000).sort((a, b) => a.d - b.d).map((x) => lugarComuna(x.c));
}

export const nDe = (z: Zona) => z.leAlcanzan ?? z.convienen;

/** ¿Hay otra zona que proponer? La más cercana donde sí hay (con tope: donde le alcanza), con el filtro de la persona; primero la más
 *  cercana con 3 o más, si no la más cercana con alguno. Nunca una que ya se propuso. */
export function alternativa(universo: readonly Candidato[], pedida: Zona, perfil: PerfilZona | null, uf: number, yaPropuestas: readonly string[]): Zona | null {
  if (!pedida.lugar) return null;
  if (!perfil && nDe(pedida) > 0) return null;
  // LA MÁS CERCANA ES LA MÁS CERCANA (05-dic-2026, pasada de Fabrizio, punto 6): la primera con algún depto, en el orden de `cercanas`.
  // Antes saltaba a una más lejana con 3 o más: desde Los Leones ofrecía Universidad Católica pasando por encima de Baquedano.
  for (const v of cercanas(pedida.lugar)) {
    if (yaPropuestas.includes(v.nombre)) continue;
    const z = medirZona(universo, v, perfil, pedida.filtro, uf);
    if (nDe(z) > 0) return z;
  }
  return null;
}

/** ¿Rinde parecido? Solo se dice si es cierto: las dos con lo que rinde el típico y la vecina igual o a menos de 0,3 puntos. */
export const rindeParecido = (pedida: Zona, v: Zona): boolean =>
  pedida.rindePct != null && v.rindePct != null && v.rindePct >= pedida.rindePct - PASO_RINDE_PROPONER;

const LADO_M = 200;
const anillos = (n: string): number[][] => ((COMUNAS.comunas.find((c) => c.n === n) as unknown as { a?: number[][] } | undefined)?.a ?? []);
const colindan = new Map<string, boolean>();
/** Dos comunas son vecinas de verdad si sus bordes se tocan (algún vértice a menos de 200 m de otro). */
export function comunasColindan(a: string, b: string): boolean {
  const k = [a, b].sort().join("|");
  const ya = colindan.get(k);
  if (ya != null) return ya;
  const pa = anillos(a).flatMap((r) => r.reduce<Array<{ lat: number; lng: number }>>((o, x, i) => (i % 2 ? o : [...o, { lat: x, lng: r[i + 1] }]), []));
  const pb = anillos(b).flatMap((r) => r.reduce<Array<{ lat: number; lng: number }>>((o, x, i) => (i % 2 ? o : [...o, { lat: x, lng: r[i + 1] }]), []));
  const r = pa.some((x) => pb.some((y) => Math.abs(x.lat - y.lat) < 0.003 && Math.abs(x.lng - y.lng) < 0.003 && distanciaM(x, y) <= LADO_M));
  colindan.set(k, r);
  return r;
}
/** La distancia en simple: «a 3 estaciones», «a una estación», «la comuna de al lado», «a unos 5 km». */
export function distanciaSimple(desde: Lugar, hasta: Lugar): string {
  if (desde.tipo === "estacion" && hasta.tipo === "estacion") {
    const n = paradasEntre(desde.nombre, hasta.nombre);
    if (n === 1) return "a una estación";
    if (n != null) return `a ${n} estaciones`;
  }
  if (desde.tipo === "comuna" && hasta.tipo === "comuna" && comunasColindan(desde.nombre, hasta.nombre)) return "la comuna de al lado";
  return `a unos ${Math.max(1, Math.round(distanciaM(desde, hasta) / 1000))} km`;
}

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
export const DORM_TXT = (d: number, n = 2) => (d === 0 ? (n === 1 ? "estudio" : "estudios") : d >= 4 ? "4 o más dormitorios" : `${d} ${d === 1 ? "dormitorio" : "dormitorios"}`);

/** «cerca de Manuel Montt», «en Providencia», con el filtro adelante: «de 2 dormitorios cerca de Manquehue». */
export function etiquetaZona(l: Lugar | null, f: FiltroZona): string {
  const dorm = f.dormitorios?.length === 1 ? `de ${DORM_TXT(f.dormitorios[0], 1)} ` : f.dormitorios?.length ? `de ${f.dormitorios.map((d) => DORM_TXT(d, 1).replace(/ dormitorios?$/, "")).join(" o ")} dormitorios ` : "";
  const donde = (!l ? "en todo el mapa" : l.tipo === "estacion" ? `cerca de ${l.nombre}` : `en ${l.nombre}`) + (f.cercaMetro && l?.tipo !== "estacion" ? " cerca del metro" : "");
  const solos = f.solos ? " que se pagan solos" : "";
  const max = precioTxt(f);
  const rinde = f.rindeMin != null ? ` que rinden más de ${String(f.rindeMin).replace(".", ",")} % en bruto` : "";
  return `${dorm}${donde}${solos}${rinde}${max}`.replace(/\s+/g, " ").trim();
}
/** Solo el lugar: «cerca de Manquehue», «en Ñuñoa». */
// La comuna de Santiago se dice «Santiago Centro» (ronda 10): «en Santiago» suena a toda la ciudad (punto 5 del 05-dic-2026).
export const dondeDe = (l: Lugar | null) => (!l ? "en todo el mapa" : l.tipo === "estacion" ? `cerca de ${l.nombre}` : `en ${l.nombre === "Santiago" ? "Santiago Centro" : l.nombre}`);
export const lugarVista = (l: Lugar | null): LugarVista | null => (l ? { tipo: l.tipo, nombre: l.nombre, lat: l.lat, lng: l.lng, radioM: l.tipo === "estacion" ? RADIO_ESTACION_M : null } : null);
/** El comando del mapa: los que le alcanzan en color y los que no, en gris (con tope); `todos` = el lente apagado: todos en color. */
export const comandoMostrar = (z: Zona, o: { todos?: boolean } = {}): Comando => {
  const ids = o.todos ? z.todosIds : z.ids;
  return {
    tipo: "mostrar", ids: ids.slice(0, MAX_IDS_COMANDO), n: ids.length, etiqueta: etiquetaZona(z.lugar, z.filtro), lugar: lugarVista(z.lugar), filtro: z.filtro,
    grises: o.todos ? [] : z.grises.slice(0, MAX_IDS_COMANDO), convienen: z.convienen, topeUF: z.topeUF, ...(o.todos && z.topeUF != null ? { todos: true } : {}),
  };
};

/** EL MAPA AL COMPARAR DOS COMUNAS (tanda 8, lámina 18a): las dos zonas con su borde y su nombre (`zonas`), sus deptos con el lente del
 *  perfil (en color los que le alcanzan, en gris el resto) y la conclusión corta para la burbuja. Sin `lugar`: no hay una zona elegida. */
export const comandoZonas = (zs: readonly Zona[], conclusion: string): Comando => {
  const ids = Array.from(new Set(zs.flatMap((z) => z.ids)));
  const grises = Array.from(new Set(zs.flatMap((z) => z.grises)));
  const nombres = zs.map((z) => z.lugar?.nombre ?? "").filter(Boolean);
  return {
    tipo: "mostrar", ids: ids.slice(0, MAX_IDS_COMANDO), n: ids.length, etiqueta: `en ${nombres.join(" y ")}`, lugar: null, filtro: zs[0]?.filtro ?? {},
    grises: grises.slice(0, MAX_IDS_COMANDO), convienen: zs.reduce((s, z) => s + z.convienen, 0), topeUF: zs[0]?.topeUF ?? null,
    zonas: zs.map((z) => lugarVista(z.lugar)).filter((x): x is LugarVista => !!x), conclusion: conclusion.slice(0, 300),
  };
};

/** LOS DORMITORIOS QUE SE OFRECEN (decisión de Fabrizio, 03-dic-2026; antes, los dos tipos más numerosos): con tope, todos los tipos
 *  que le alcanzan; sin tope, 1 y 2 dormitorios cuando existen en la zona, y si no, los tipos que haya. De menor a mayor; vacío si queda
 *  uno solo (no hay qué elegir). */
export function dormitoriosParaAfinar(z: Zona): number[] {
  const hay = Object.entries(z.porDormitorios).filter(([, n]) => n > 0).map(([d]) => Number(d)).sort((a, b) => a - b);
  if (z.leAlcanzan != null) return hay.length >= 2 ? hay : [];
  const unoYDos = hay.filter((d) => d === 1 || d === 2);
  if (unoYDos.length === 2) return unoYDos;
  return hay.length >= 2 ? hay : [];
}

/** Los nombres con que la persona puede referirse a un depto («el de Cumming»): la estación más cercana a menos de 1 km, o su comuna. Para
 *  LEER lo que dice; para nombrarlo, `nombreDistinto`. */
export function nombreDelDepto(c: Pick<Candidato, "lat" | "lng" | "comuna">): string {
  return metroCercano(c.lat, c.lng)?.nombre ?? c.comuna;
}
/** CÓMO NOMBRA FRANCO UN DEPTO QUE NO ES UNO DE SUS 3 (05-dic-2026, segunda pasada de Fabrizio, regla 4): por algo que lo distinga en lo
 *  que se mira. Su metro, salvo que sea la estación de la vista; si no, sus m² (con la comuna si la vista no es esa comuna); sin m², su
 *  precio. Nunca «el de Las Condes» dentro de Las Condes. Lo fija el tier FRANCO-BASE (§19). */
/** DÓNDE QUEDA UN DEPTO, SIN LO QUE YA ESTÁ EN PANTALLA (06-dic-2026, encargo de Fabrizio, punto 3): ni la comuna de la zona que se mira
 *  («el 1, en Ñuñoa» mirando Ñuñoa), ni su estación, ni lo que ya dice el nombre con que se lo nombra (`dicho`: «el de Irarrázaval» ya
 *  dice la estación). Puede quedar vacío. Lo fija el tier FRANCO-BASE (§24). */
export function dondeQueda(c: Pick<Candidato, "lat" | "lng" | "comuna">, lugar: Pick<Lugar, "tipo" | "nombre"> | null, dicho = ""): string {
  const metro = metroCercano(c.lat, c.lng)?.nombre ?? null;
  const comuna = (lugar?.tipo === "comuna" && lugar.nombre === c.comuna) || dicho.includes(c.comuna) ? null : `en ${c.comuna}`;
  const estacion = metro && !(lugar?.tipo === "estacion" && lugar.nombre === metro) && !dicho.includes(metro) ? `cerca del metro ${metro}` : null;
  return [comuna, estacion].filter(Boolean).join(", ");
}
export function nombreDistinto(c: Pick<Candidato, "lat" | "lng" | "comuna" | "m2" | "precioUF">, lugar: Pick<Lugar, "tipo" | "nombre"> | null): string {
  const metro = metroCercano(c.lat, c.lng)?.nombre ?? null;
  if (metro && !(lugar?.tipo === "estacion" && lugar.nombre === metro)) return `el de ${metro}`;
  const comuna = lugar?.tipo === "comuna" && lugar.nombre === c.comuna ? "" : ` en ${c.comuna}`;
  return c.m2 ? `el de ${miles(c.m2)} m²${comuna}` : `el de UF ${miles(c.precioUF)}${comuna}`;
}
