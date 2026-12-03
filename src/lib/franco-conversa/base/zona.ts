// ─────────────────────────────────────────────────────────────────────────────
// LAS CIFRAS DE UNA ZONA (base de la conversación, parte 1, 03-dic-2026). El cálculo puro de la etapa 1 del operador (`operador.ts` de
// la rama claude/franco-operador-e1), traído sin las herramientas del modelo: ahora lo llama `decidir`, no el modelo.
//   · LOS LUGARES: estaciones (lista del repo) y comunas (los límites del mapa). Una comuna del Gran Santiago fuera del mapa sale como
//     «fuera»; una ciudad de otra región («Iquique»), como «otra_ciudad». Ni barrios ni calles.
//   · UNA ZONA: cuántos convienen, cuántos le alcanzan (Comprar a su plazo bajo su tope), lo que rinde el típico y el precio mediano.
//   · LA ALTERNATIVA: una vecina (misma línea a ≤ 8 estaciones, o comuna a ≤ 7 km), con el mismo filtro de la persona. Con tope, solo si
//     la pedida tiene menos de 3 que le alcanzan y la vecina tiene 3 o más y rinde igual o más (o el doble y 0,3 puntos más). Sin tope,
//     solo cuando la pedida no tiene ninguno que convenga. Nunca dos veces la misma.
// Lo fija el tier FRANCO-BASE.
// ─────────────────────────────────────────────────────────────────────────────
import { METRO_STATIONS } from "@/lib/metro-stations";
import { METRO_MAX_M, metroCercano } from "@/lib/explorar/lugar";
import type { DatosComunas } from "@/lib/explorar/capas-referencia";
import { capRate, CAP_RATE_MAX_MEDIANAS, distanciaM } from "@/lib/asesoria/tres";
import type { Candidato, PlazoMascara } from "@/lib/asesoria/aporte";
import capa from "../../../../public/explorar/capa-comunas.v1.json";
import { MAX_IDS_COMANDO, type Comando, type FiltroZona, type LugarVista } from "./comandos";

/** «Cerca de una estación» = a menos de 1 km, lo mismo que «Cerca del metro» del chat. */
export const RADIO_ESTACION_M = METRO_MAX_M;
/** Bajo esto, la zona tiene «pocos» y Franco mira una vecina. */
export const UMBRAL_POCOS = 3;
/** Mínimo de deptos para decir lo que rinde el típico de una zona. */
export const MIN_RINDE_ZONA = 8;
export const PASO_RINDE_PROPONER = 0.3;
export const PARADAS_VECINAS = 8;
export const KM_COMUNA_VECINA = 7;

const COMUNAS = capa as unknown as DatosComunas;
/** Comunas del Gran Santiago que el mapa no cubre. */
export const COMUNAS_FUERA = ["San Bernardo", "Lo Espejo", "Pedro Aguirre Cerda", "Lo Prado", "Cerro Navia", "La Pintana", "El Bosque", "San Ramón", "La Granja", "Pirque", "Padre Hurtado", "Peñaflor", "Colina", "Lampa", "Calera de Tango", "Buin", "Talagante", "San José de Maipo"] as const;
/** Ciudades de otras regiones: Franco dice que hoy busca solo en Santiago. */
export const CIUDADES_FUERA = ["Arica", "Iquique", "Alto Hospicio", "Antofagasta", "Calama", "Copiapó", "La Serena", "Coquimbo", "Valparaíso", "Viña del Mar", "Concón", "Quilpué", "Villa Alemana", "Rancagua", "Talca", "Curicó", "Chillán", "Concepción", "Talcahuano", "Los Ángeles", "Temuco", "Pucón", "Valdivia", "Osorno", "Puerto Montt", "Puerto Varas", "Coyhaique", "Punta Arenas", "Regiones", "región"] as const;

export const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contiene = (q: string, n: string) => new RegExp(`(^|[^a-z0-9])${escapar(n)}($|[^a-z0-9])`).test(q);
const HABLA_DE_METRO = /(^|[^a-z0-9])(metro|estacion|linea|l\d)($|[^a-z0-9])/;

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

const lugarEstacion = (e: EstacionAgrupada): Lugar => ({ tipo: "estacion", nombre: e.nombre, lat: e.lat, lng: e.lng, operando: e.operando });
const lugarComuna = (c: { n: string; e: [number, number] }): Lugar => ({ tipo: "comuna", nombre: c.n, lat: c.e[0], lng: c.e[1] });

/** Busca una estación o una comuna en una frase. El nombre más largo gana; si es a la vez estación y comuna («Ñuñoa»), manda la
 *  estación solo si el resto de la frase habla del metro. */
export function buscarLugar(texto: string): BusquedaLugar | null {
  const q = normal(texto ?? "");
  if (q.length < 2) return null;
  const comuna = COMUNAS.comunas.filter((c) => contiene(q, normal(c.n))).sort((a, b) => b.n.length - a.n.length)[0] ?? null;
  const estacion = ESTACIONES.filter((e) => contiene(q, normal(e.nombre))).sort((a, b) => b.nombre.length - a.nombre.length)[0] ?? null;
  const resto = (n: string) => q.replace(new RegExp(`(^|[^a-z0-9])${escapar(normal(n))}($|[^a-z0-9])`), " ");
  if (estacion && comuna) {
    if (normal(estacion.nombre).length > normal(comuna.n).length && normal(estacion.nombre).includes(normal(comuna.n))) return { lugar: lugarEstacion(estacion) };
    if (normal(comuna.n).length > normal(estacion.nombre).length) return { lugar: lugarComuna(comuna) };
    return HABLA_DE_METRO.test(resto(estacion.nombre)) ? { lugar: lugarEstacion(estacion) } : { lugar: lugarComuna(comuna) };
  }
  if (comuna) return { lugar: lugarComuna(comuna) };
  if (estacion) return { lugar: lugarEstacion(estacion) };
  const fuera = COMUNAS_FUERA.find((c) => contiene(q, normal(c)));
  if (fuera) return { motivo: "fuera", nombre: fuera };
  const ciudad = CIUDADES_FUERA.find((c) => contiene(q, normal(c)));
  if (ciudad) return { motivo: "otra_ciudad", nombre: ciudad };
  return null;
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
  /** Los que se muestran: los que le alcanzan, o los que convienen sin tope. SOLO para el comando del mapa. */
  ids: string[];
  porDormitorios: Record<number, number>;
  sePaganSolos: number;
  mostrados: Candidato[];
}
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
export const dormDe = (c: Pick<Candidato, "dormitorios">) => Math.min(Math.max(0, Math.round(c.dormitorios)), 4);

/** Las cifras de una zona con el perfil y un filtro. `lugar` null = todo el mapa. */
export function medirZona(universo: readonly Candidato[], lugar: Lugar | null, perfil: PerfilZona | null, filtro: FiltroZona, uf: number): Zona {
  const plazo = perfil?.plazo ?? 30;
  const pasa = (c: Candidato) => (!filtro.dormitorios?.length || filtro.dormitorios.includes(dormDe(c)))
    && (filtro.maxUF == null || c.precioUF <= filtro.maxUF)
    && (!filtro.solos || (c.flujo[plazo] ?? -1) >= 0);
  const enZona = universo.filter((c) => (!lugar || enLugar(c, lugar)) && pasa(c));
  const alcanzan = perfil ? enZona.filter((c) => c.comprar[perfil.plazo] && c.precioUF <= perfil.topeUF) : null;
  const mostrados = alcanzan ?? enZona;
  const caps = enZona.map((c) => capRate(c, uf)).filter((k): k is number => k != null && k <= CAP_RATE_MAX_MEDIANAS);
  const porDormitorios: Record<number, number> = {};
  for (const c of mostrados) porDormitorios[dormDe(c)] = (porDormitorios[dormDe(c)] ?? 0) + 1;
  return {
    lugar, filtro, convienen: enZona.length, leAlcanzan: alcanzan ? alcanzan.length : null,
    rindePct: caps.length >= MIN_RINDE_ZONA ? Math.round(mediana(caps) * 1000) / 10 : null,
    precioMedianoUF: enZona.length ? Math.round(mediana(enZona.map((c) => c.precioUF))) : null,
    ids: mostrados.map((c) => c.id), porDormitorios, sePaganSolos: mostrados.filter((c) => (c.flujo[plazo] ?? -1) >= 0).length, mostrados,
  };
}

/** Las vecinas de un lugar, de la más cercana a la más lejana: estaciones de su línea a ≤ 8 paradas; comunas a ≤ 7 km. */
export function vecinas(l: Lugar): Lugar[] {
  if (l.tipo === "estacion") {
    const e = ESTACIONES.find((x) => x.nombre === l.nombre);
    if (!e || !e.operando) return [];
    const linea = POR_LINEA.get(e.linea) ?? [];
    return linea.filter((x) => x.nombre !== e.nombre && Math.abs(x.pos - e.pos) <= PARADAS_VECINAS)
      .sort((a, b) => Math.abs(a.pos - e.pos) - Math.abs(b.pos - e.pos))
      .map((x) => ESTACIONES.find((y) => y.nombre === x.nombre)).filter((x): x is EstacionAgrupada => !!x && x.operando).map(lugarEstacion);
  }
  return COMUNAS.comunas.filter((c) => c.n !== l.nombre).map((c) => ({ c, d: distanciaM({ lat: c.e[0], lng: c.e[1] }, l) }))
    .filter((x) => x.d <= KM_COMUNA_VECINA * 1000).sort((a, b) => a.d - b.d).map((x) => lugarComuna(x.c));
}

export const nDe = (z: Zona) => z.leAlcanzan ?? z.convienen;

/** ¿Hay otra zona que proponer? Una sola vecina, con el filtro de la persona; nunca una que ya se propuso. */
export function alternativa(universo: readonly Candidato[], pedida: Zona, perfil: PerfilZona | null, uf: number, yaPropuestas: readonly string[]): Zona | null {
  if (!pedida.lugar) return null;
  const nPed = nDe(pedida);
  if (!perfil && nPed > 0) return null;
  for (const v of vecinas(pedida.lugar)) {
    if (yaPropuestas.includes(v.nombre)) continue;
    const z = medirZona(universo, v, perfil, pedida.filtro, uf);
    if (!perfil) { if (z.convienen >= UMBRAL_POCOS) return z; continue; }
    if (z.rindePct == null) continue;
    const gana = nPed < UMBRAL_POCOS
      ? nDe(z) >= UMBRAL_POCOS && (pedida.rindePct == null || z.rindePct >= pedida.rindePct)
      : pedida.rindePct != null && nDe(z) >= 2 * nPed && z.rindePct >= pedida.rindePct + PASO_RINDE_PROPONER;
    if (gana) return z;
  }
  return null;
}

const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
export const DORM_TXT = (d: number, n = 2) => (d === 0 ? (n === 1 ? "estudio" : "estudios") : d >= 4 ? "4 o más dormitorios" : `${d} ${d === 1 ? "dormitorio" : "dormitorios"}`);

/** «cerca de Manuel Montt», «en Providencia», con el filtro adelante: «de 2 dormitorios cerca de Manquehue». */
export function etiquetaZona(l: Lugar | null, f: FiltroZona): string {
  const dorm = f.dormitorios?.length === 1 ? `de ${DORM_TXT(f.dormitorios[0], 1)} ` : f.dormitorios?.length ? `de ${f.dormitorios.map((d) => DORM_TXT(d, 1).replace(/ dormitorios?$/, "")).join(" o ")} dormitorios ` : "";
  const donde = !l ? "en todo el mapa" : l.tipo === "estacion" ? `cerca de ${l.nombre}` : `en ${l.nombre}`;
  const solos = f.solos ? " que se pagan solos" : "";
  const max = f.maxUF != null ? ` bajo UF ${miles(f.maxUF)}` : "";
  return `${dorm}${donde}${solos}${max}`.replace(/\s+/g, " ").trim();
}
/** Solo el lugar: «cerca de Manquehue», «en Ñuñoa». */
export const dondeDe = (l: Lugar | null) => (!l ? "en todo el mapa" : l.tipo === "estacion" ? `cerca de ${l.nombre}` : `en ${l.nombre}`);
const lugarVista = (l: Lugar | null): LugarVista | null => (l ? { tipo: l.tipo, nombre: l.nombre, lat: l.lat, lng: l.lng, radioM: l.tipo === "estacion" ? RADIO_ESTACION_M : null } : null);
export const comandoMostrar = (z: Zona): Comando => ({ tipo: "mostrar", ids: z.ids.slice(0, MAX_IDS_COMANDO), n: z.ids.length, etiqueta: etiquetaZona(z.lugar, z.filtro), lugar: lugarVista(z.lugar), filtro: z.filtro });

/** Los dos tipos de dormitorio más comunes de lo que se muestra (para ofrecer afinar), de menor a mayor. Vacío si hay uno solo. */
export function dormitoriosParaAfinar(z: Zona): number[] {
  const tipos = Object.entries(z.porDormitorios).map(([d, n]) => ({ d: Number(d), n })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.d - b.d);
  return tipos.length >= 2 ? tipos.slice(0, 2).map((t) => t.d).sort((a, b) => a - b) : [];
}

/** Cómo se nombra un depto en la conversación: la estación más cercana a menos de 1 km, o su comuna. */
export function nombreDelDepto(c: Pick<Candidato, "lat" | "lng" | "comuna">): string {
  return metroCercano(c.lat, c.lng)?.nombre ?? c.comuna;
}
