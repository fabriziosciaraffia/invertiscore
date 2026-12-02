// ─────────────────────────────────────────────────────────────────────────────
// FRANCO OPERADOR, ETAPA 1: EL MAPA Y DÓNDE SE BUSCA (02-dic-2026; FASE 0 en docs/franco-operador/fase0.md, decisiones de Fabrizio).
// Las herramientas que el modelo pide con tool use y el servidor corre. Puro: el universo (los Comprar de la noche, el mismo de las
// tarjetas) y el perfil llegan de afuera.
//   · LOS LUGARES: estaciones (lista del repo) y comunas (los límites del mapa). Ni barrios ni otras referencias: Franco lo dice y
//     ofrece la estación o la comuna más cercana. Una comuna de Santiago fuera del mapa sale como «fuera», no como desconocida.
//   · UNA ZONA: cuántos convienen (Comprar a 30 años), cuántos le alcanzan (Comprar a SU plazo bajo SU tope: la cuenta del contador
//     del mapa), lo que rinde el depto típico y el precio mediano. Sin tope todavía (guion a medias), solo los que convienen.
//   · LA ALTERNATIVA: UNA vecina (misma línea a ≤ 8 estaciones, o comuna a ≤ 7 km), solo si la pedida tiene menos de 3 o la vecina
//     tiene el doble y rinde 0,3 puntos más; nunca dos veces la misma ni dos veces al mismo pedido en el hilo. Franco no veta.
//   · LO RESERVADO: lo que vuelve al modelo son agregados de zona; los ids van solo en los comandos para el mapa, y ninguna cifra de
//     un depto (arriendo, flujo, rinde de uno) sale de acá.
// Lo fija el tier FRANCO-OPERADOR.
// ─────────────────────────────────────────────────────────────────────────────
import { METRO_STATIONS } from "@/lib/metro-stations";
import { METRO_MAX_M } from "@/lib/explorar/lugar";
import type { DatosComunas } from "@/lib/explorar/capas-referencia";
import { capRate, CAP_RATE_MAX_MEDIANAS, distanciaM } from "@/lib/asesoria/tres";
import type { Candidato } from "@/lib/asesoria/aporte";
import capa from "../../../public/explorar/capa-comunas.v1.json";
import { lineaMostrar, MAX_IDS_COMANDO, type Comando, type FiltroZona, type FilaComparacion, type LugarVista, type OpcionComando } from "./operador-comandos";

export * from "./operador-comandos";

export const MAX_VUELTAS_HERRAMIENTA = 3;
export const TOPE_COSTO_DIA_USD = 0.5;
/** «Cerca de una estación» = a menos de 1 km, lo mismo que «Cerca del metro» del chat (explorar/lugar.ts › METRO_MAX_M). */
export const RADIO_ESTACION_M = METRO_MAX_M;
/** Bajo esto, la zona tiene «pocos» y Franco mira una vecina (el mismo umbral de «encontré 2»). */
export const UMBRAL_POCOS = 3;
/** Mínimo de deptos para decir lo que rinde el típico de una zona. */
export const MIN_RINDE_ZONA = 8;
export const PASO_RINDE_PROPONER = 0.3;
export const PARADAS_VECINAS = 8;
export const KM_COMUNA_VECINA = 7;

const COMUNAS = capa as unknown as DatosComunas & { comunas: Array<{ n: string; e: [number, number] }> };
/** Comunas del Gran Santiago que el mapa no cubre: Franco dice que quedan fuera, no que no las conoce. */
export const COMUNAS_FUERA = ["San Bernardo", "Lo Espejo", "Pedro Aguirre Cerda", "Lo Prado", "Cerro Navia", "La Pintana", "El Bosque", "San Ramón", "La Granja", "Pirque", "Padre Hurtado", "Peñaflor", "Colina", "Lampa", "Calera de Tango", "Buin", "Talagante", "San José de Maipo"] as const;

const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contiene = (q: string, n: string) => new RegExp(`(^|[^a-z0-9])${escapar(n)}($|[^a-z0-9])`).test(q);
const HABLA_DE_METRO = /(^|[^a-z0-9])(metro|estacion|linea|l\d)($|[^a-z0-9])/;
const nombreLinea = (l: string) => `Línea ${l.replace(/^L/, "")}`;

export type Lugar =
  | { tipo: "estacion"; nombre: string; lat: number; lng: number; operando: boolean; lineas: string[]; lineasFuturas: string[] }
  | { tipo: "comuna"; nombre: string; lat: number; lng: number };
export type BusquedaLugar = { lugar: Lugar; motivo?: undefined } | { lugar?: undefined; motivo: "no_conozco" | "fuera" | "vacio" | "linea"; nombre?: string; operando?: boolean };

interface EstacionAgrupada { nombre: string; lat: number; lng: number; operando: boolean; lineas: string[]; lineasFuturas: string[]; linea: string; pos: number }
const ESTACIONES: EstacionAgrupada[] = (() => {
  const porLinea = new Map<string, number>();
  const m = new Map<string, EstacionAgrupada>();
  for (const s of METRO_STATIONS) {
    const pos = porLinea.get(s.line) ?? 0;
    porLinea.set(s.line, pos + 1);
    const ya = m.get(s.name) ?? { nombre: s.name, lat: s.lat, lng: s.lng, operando: false, lineas: [], lineasFuturas: [], linea: s.line, pos };
    if (s.status === "active") { if (!ya.operando) { ya.linea = s.line; ya.pos = pos; } ya.operando = true; ya.lineas.push(nombreLinea(s.line)); } else ya.lineasFuturas.push(nombreLinea(s.line));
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

const lugarEstacion = (e: EstacionAgrupada): Lugar => ({ tipo: "estacion", nombre: e.nombre, lat: e.lat, lng: e.lng, operando: e.operando, lineas: e.lineas, lineasFuturas: e.lineasFuturas });
const lugarComuna = (c: { n: string; e: [number, number] }): Lugar => ({ tipo: "comuna", nombre: c.n, lat: c.e[0], lng: c.e[1] });

/** Busca una estación o una comuna en lo que escribió la persona (o el modelo). El nombre más largo gana; si es a la vez estación y
 *  comuna («Ñuñoa», «Estación Central»), manda la estación solo si el resto de la frase habla del metro. */
export function buscarLugar(texto: string): BusquedaLugar {
  const q = normal(texto ?? "");
  if (q.length < 2) return { motivo: "vacio" };
  const comuna = COMUNAS.comunas.filter((c) => contiene(q, normal(c.n))).sort((a, b) => b.n.length - a.n.length)[0] ?? null;
  const estaciones = ESTACIONES.filter((e) => contiene(q, normal(e.nombre))).sort((a, b) => b.nombre.length - a.nombre.length);
  const estacion = estaciones[0] ?? null;
  const resto = (n: string) => q.replace(new RegExp(`(^|[^a-z0-9])${escapar(normal(n))}($|[^a-z0-9])`), " ");
  if (estacion && comuna) {
    if (normal(estacion.nombre).length > normal(comuna.n).length && normal(estacion.nombre).includes(normal(comuna.n))) return { lugar: lugarEstacion(estacion) };
    if (normal(comuna.n).length > normal(estacion.nombre).length) return { lugar: lugarComuna(comuna) };
    return HABLA_DE_METRO.test(resto(estacion.nombre)) ? { lugar: lugarEstacion(estacion) } : { lugar: lugarComuna(comuna) };
  }
  if (comuna) return { lugar: lugarComuna(comuna) };
  if (estacion) return { lugar: lugarEstacion(estacion) };
  // UNA LÍNEA ENTERA («la Línea 7», «L4A»): no se busca por línea; se dice si opera (las 7, 8 y 9 todavía no).
  const ml = /(^|[^a-z0-9])(?:linea|l)\s*(\d+a?)($|[^a-z0-9])/.exec(q);
  if (ml) {
    const id = `L${ml[2].toUpperCase()}`;
    const deLinea = METRO_STATIONS.filter((x) => x.line === id);
    if (deLinea.length) return { motivo: "linea", nombre: nombreLinea(id), operando: deLinea.some((x) => x.status === "active") };
  }
  const fuera = COMUNAS_FUERA.find((c) => contiene(q, normal(c)));
  if (fuera) return { motivo: "fuera", nombre: fuera };
  return { motivo: "no_conozco" };
}

/** ¿El depto está en el lugar? Estación: a menos de 1 km. Comuna: la comuna del aviso. */
export const enLugar = (c: Pick<Candidato, "lat" | "lng" | "comuna">, l: Lugar): boolean =>
  l.tipo === "estacion" ? distanciaM(c, l) <= RADIO_ESTACION_M : c.comuna === l.nombre;

export interface PerfilZona { topeUF: number; plazo: 30 | 25 | 20 | 15 }
export interface Zona {
  lugar: Lugar | null;
  filtro: FiltroZona;
  convienen: number;
  /** null sin tope (guion a medias): no se inventa. */
  leAlcanzan: number | null;
  rindePct: number | null;
  precioMedianoUF: number | null;
  /** Los que se muestran: los que le alcanzan, o los que convienen sin tope. SOLO para el comando del mapa. */
  ids: string[];
  porDormitorios: Record<number, number>;
  sePaganSolos: number;
  /** Los candidatos de lo que se muestra (para armar las opciones de afinar). */
  mostrados: Candidato[];
}
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const dormDe = (c: Pick<Candidato, "dormitorios">) => Math.min(Math.max(0, Math.round(c.dormitorios)), 4);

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
    precioMedianoUF: mostrados.length ? Math.round(mediana(mostrados.map((c) => c.precioUF))) : null,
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

export interface PropuestaHilo { pedido: string; alternativa: string }
export interface Alternativa { pedida: Zona; propuesta: Zona | null; motivo: "propone" | "no_hay_mejor" | "ya_propuso" | "sin_tope" }
const nDe = (z: Zona) => z.leAlcanzan ?? z.convienen;

/** ¿Propone otra zona? Una sola, vecina, con cifras; nunca la misma dos veces ni dos veces al mismo pedido en el hilo. */
export function alternativa(universo: readonly Candidato[], lugar: Lugar, perfil: PerfilZona | null, uf: number, propuestas: readonly PropuestaHilo[]): Alternativa {
  const pedida = medirZona(universo, lugar, perfil, {}, uf);
  if (propuestas.some((p) => p.pedido === lugar.nombre)) return { pedida, propuesta: null, motivo: "ya_propuso" };
  // Sin su tope no se propone otra zona: la comparación es de los que le alcanzan (lámina 09), y «convienen» no le dice eso.
  if (!perfil) return { pedida, propuesta: null, motivo: "sin_tope" };
  const nPed = nDe(pedida);
  for (const v of vecinas(lugar)) {
    if (propuestas.some((p) => p.alternativa === v.nombre)) continue;
    const z = medirZona(universo, v, perfil, {}, uf);
    if (z.rindePct == null) continue;
    const gana = nPed < UMBRAL_POCOS
      ? nDe(z) >= UMBRAL_POCOS && (pedida.rindePct == null || z.rindePct >= pedida.rindePct)
      : pedida.rindePct != null && nDe(z) >= 2 * nPed && z.rindePct >= pedida.rindePct + PASO_RINDE_PROPONER;
    if (gana) return { pedida, propuesta: z, motivo: "propone" };
  }
  return { pedida, propuesta: null, motivo: "no_hay_mejor" };
}

// ── LAS HERRAMIENTAS ─────────────────────────────────────────────────────────
const pct = (x: number) => `${String(x).replace(".", ",")} %`;
const miles = (n: number) => Math.round(n).toLocaleString("es-CL");
const DORM_TXT = (d: number, n = 2) => (d === 0 ? (n === 1 ? "estudio" : "estudios") : d >= 4 ? "4 o más dormitorios" : `${d} ${d === 1 ? "dormitorio" : "dormitorios"}`);

/** «cerca de Manuel Montt», «en Providencia», con el filtro adelante: «de 1 dormitorio cerca de Manuel Montt». */
export function etiquetaZona(l: Lugar | null, f: FiltroZona): string {
  const dorm = f.dormitorios?.length === 1 ? `de ${DORM_TXT(f.dormitorios[0], 1)} ` : f.dormitorios?.length ? `de ${f.dormitorios.map((d) => DORM_TXT(d, 1).replace(/ dormitorios?$/, "")).join(" o ")} dormitorios ` : "";
  const donde = !l ? "en todo el mapa" : l.tipo === "estacion" ? `cerca de ${l.nombre}` : `en ${l.nombre}`;
  const solos = f.solos ? " que se pagan solos" : "";
  const max = f.maxUF != null ? ` bajo UF ${miles(f.maxUF)}` : "";
  return `${dorm}${donde}${solos}${max}`.replace(/\s+/g, " ").trim();
}
const lugarVista = (l: Lugar | null): LugarVista | null => (l ? { tipo: l.tipo, nombre: l.nombre, lat: l.lat, lng: l.lng, radioM: l.tipo === "estacion" ? RADIO_ESTACION_M : null } : null);
export const comandoMostrar = (z: Zona): Comando => ({ tipo: "mostrar", ids: z.ids.slice(0, MAX_IDS_COMANDO), n: z.ids.length, etiqueta: etiquetaZona(z.lugar, z.filtro), lugar: lugarVista(z.lugar), filtro: z.filtro, nombre: z.lugar?.nombre });

/** Después de mostrar: hasta dos opciones para afinar, cada una un subconjunto de lo que se muestra. Por dormitorios si hay dos tipos
 *  o más; si no, «Que se paguen solos» cuando hay algunos (no todos). */
export function opcionesAfinar(z: Zona, perfil: PerfilZona | null, uf: number): OpcionComando[] {
  if (z.ids.length < 2) return [];
  const universo = z.mostrados;
  if (!z.filtro.dormitorios?.length) {
    const tipos = Object.entries(z.porDormitorios).map(([d, n]) => ({ d: Number(d), n })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.d - b.d);
    if (tipos.length >= 2) return tipos.slice(0, 2).sort((a, b) => a.d - b.d).map((t) => {
      const sub = medirZona(universo, z.lugar, perfil, { ...z.filtro, dormitorios: [t.d] }, uf);
      return { texto: DORM_TXT(t.d, 1).replace(/^estudio$/, "Estudio").replace(/^(\d)/, "$1"), comando: comandoMostrar(sub) };
    });
  }
  if (!z.filtro.solos && z.sePaganSolos > 0 && z.sePaganSolos < z.ids.length) {
    const sub = medirZona(universo, z.lugar, perfil, { ...z.filtro, solos: true }, uf);
    return [{ texto: "Que se paguen solos", comando: comandoMostrar(sub) }];
  }
  return [];
}

export interface CtxHerramientas {
  universo: readonly Candidato[];
  uf: number;
  perfil: PerfilZona | null;
  /** Lo que falta del guion para saber su tope (en palabras: «pie», «renta»). */
  faltan: string[];
  /** Lo que muestra ahora la vista de Franco (el lugar en palabras, que se vuelve a buscar acá: nada de coordenadas del navegador). */
  vista: { lugar: string | null; filtro: FiltroZona } | null;
  propuestas: readonly PropuestaHilo[];
  guionCompleto: boolean;
  /** Las preguntas del guion ya respondidas (claves de recorrido.ts). */
  respondidas: readonly string[];
  tresVistos: boolean;
  sinCuenta?: boolean;
}
export interface ResultadoHerramienta { paraModelo: string; comando?: Comando; afinar?: OpcionComando[]; alternativa?: Alternativa; comparacion?: Zona[] }

const al = (o: Record<string, unknown>) => JSON.stringify(o);
function sobreLugar(t: unknown): { lugar: Lugar } | { error: string } {
  const r = buscarLugar(String(t ?? ""));
  if (r.lugar) return { lugar: r.lugar };
  if (r.motivo === "linea") return { error: r.operando ? `No busco por una línea entera: pide una estación de la ${r.nombre} o una comuna, y ofrécelo como opción.` : `La ${r.nombre} todavía no opera: no tiene deptos que mostrar. Dilo así en la primera frase, sin fechas de apertura, y ofrece buscar por una estación que sí opera o por una comuna.` };
  if (r.motivo === "fuera") return { error: `${r.nombre} queda fuera de las comunas donde busco hoy. Esa es tu primera frase, tal cual y sin cifras antes; después ofrece la comuna del mapa más cercana como opción.` };
  return { error: "No busco por barrios, calles ni otras referencias: solo por estación de metro o comuna. Dilo y ofrece como opción la estación o la comuna más cercana que conozcas por su nombre; no la busques hasta que la elija." };
}
function filtroDe(x: Record<string, unknown>): FiltroZona {
  const f: FiltroZona = {};
  if (Array.isArray(x.dormitorios)) { const ds = x.dormitorios.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 4); if (ds.length) f.dormitorios = Array.from(new Set(ds)).sort(); }
  if (x.solos === true) f.solos = true;
  if (typeof x.max_uf === "number" && x.max_uf > 0) f.maxUF = Math.round(x.max_uf);
  return f;
}
function cifrasZona(z: Zona, ctx: CtxHerramientas): Record<string, unknown> {
  const filtro = Object.keys(z.filtro).length ? etiquetaZona(null, z.filtro).replace(/ ?en todo el mapa ?/, " ").trim() || null : null;
  return {
    lugar: z.lugar ? `${z.lugar.tipo === "estacion" ? "estación" : "comuna"} ${z.lugar.nombre}` : "todo el mapa", ...(filtro ? { filtro } : {}),
    convienen_sin_mirar_su_tope: z.convienen,
    le_alcanzan: z.leAlcanzan ?? `no se sabe todavía: faltan ${ctx.faltan.join(", ") || "sus números"}`,
    rinde_al_anio_el_tipico: z.rindePct != null ? pct(z.rindePct) : "sin deptos suficientes para decirlo",
    precio_mediano: z.precioMedianoUF != null ? `UF ${miles(z.precioMedianoUF)}` : null,
    de_lo_que_se_mostraria: Object.entries(z.porDormitorios).map(([d, n]) => `${n} de ${DORM_TXT(Number(d), n)}`).join(", ") || "nada",
    se_pagan_solos: z.sePaganSolos,
  };
}

/** Corre una herramienta. `paraModelo` es lo único que vuelve al modelo (sin ids ni cifras de un depto). */
export function ejecutarHerramienta(nombre: string, input: Record<string, unknown>, ctx: CtxHerramientas): ResultadoHerramienta {
  const x = input ?? {};
  switch (nombre) {
    case "buscar_lugar": {
      const r = sobreLugar(x.texto);
      if ("error" in r) return { paraModelo: al({ resultado: r.error }) };
      const l = r.lugar;
      return { paraModelo: al(l.tipo === "estacion"
        ? { tipo: "estación", nombre: l.nombre, en_operacion: l.operando, lineas: l.lineas.join(" y ") || null, lineas_que_no_llegan_todavia: l.lineasFuturas.join(" y ") || null }
        : { tipo: "comuna", nombre: l.nombre }) };
    }
    case "contar_zona": case "mover_mapa": {
      const r = sobreLugar(x.lugar);
      if ("error" in r) return { paraModelo: al({ resultado: r.error }) };
      if (r.lugar.tipo === "estacion" && !r.lugar.operando) return { paraModelo: al({ resultado: `La estación ${r.lugar.nombre} todavía no abre (${r.lugar.lineasFuturas.join(" y ")}): no busco deptos ahí y no digas fechas.` }) };
      const z = medirZona(ctx.universo, r.lugar, ctx.perfil, filtroDe(x), ctx.uf);
      if (nombre === "contar_zona") return { paraModelo: al(cifrasZona(z, ctx)) };
      if (!z.ids.length) return { paraModelo: al({ ...cifrasZona(z, ctx), mapa: "no hay deptos que mostrar ahí: el mapa no se movió. Dilo y, si sirve, usa alternativas." }) };
      return { paraModelo: al({ ...cifrasZona(z, ctx), mapa: `el mapa ya muestra ${z.ids.length}; la pantalla dice lo que hiciste y pregunta para afinar: tú no lo repitas` }), comando: comandoMostrar(z), afinar: opcionesAfinar(z, ctx.perfil, ctx.uf) };
    }
    case "comparar_zonas": {
      const ls = (Array.isArray(x.lugares) ? x.lugares : []).slice(0, 3).map(sobreLugar);
      const err = ls.find((l): l is { error: string } => "error" in l);
      if (err || ls.length < 2) return { paraModelo: al({ resultado: err?.error ?? "Compara dos o tres lugares." }) };
      const zs = ls.map((l) => medirZona(ctx.universo, (l as { lugar: Lugar }).lugar, ctx.perfil, {}, ctx.uf));
      return { paraModelo: al({ zonas: zs.map((z) => cifrasZona(z, ctx)) }), comparacion: zs };
    }
    case "alternativas": {
      const r = sobreLugar(x.lugar);
      if ("error" in r) return { paraModelo: al({ resultado: r.error }) };
      const a = alternativa(ctx.universo, r.lugar, ctx.perfil, ctx.uf, ctx.propuestas);
      const base = { pedida: cifrasZona(a.pedida, ctx) };
      if (a.motivo === "ya_propuso") return { paraModelo: al({ ...base, propuesta: "ya le propusiste otra zona para este lugar en esta conversación: no insistas" }) };
      if (!a.propuesta) return { paraModelo: al({ ...base, propuesta: "ninguna vecina gana por cantidad y por lo que rinde: no propongas otra zona" }) };
      return { paraModelo: al({ ...base, propuesta: cifrasZona(a.propuesta, ctx), como_decirlo: "El hecho con las cifras de las dos y una pregunta («¿Te los muestro?») en el campo propuesta. No vetes la pedida." }), alternativa: a };
    }
    case "filtrar": {
      if (x.estacionamiento != null && !Array.isArray(x.dormitorios) && x.solos == null && x.max_uf == null) return { paraModelo: al({ resultado: "No tengo el dato de estacionamiento de los deptos: dilo así, sin filtrar." }) };
      let lugar: Lugar | null = null;
      if (ctx.vista?.lugar) { const r = buscarLugar(ctx.vista.lugar); lugar = r.lugar ?? null; }
      const f = { ...(ctx.vista?.filtro ?? {}), ...filtroDe(x) };
      const z = medirZona(ctx.universo, lugar, ctx.perfil, f, ctx.uf);
      const nota = x.estacionamiento != null ? { estacionamiento: "sin dato: no se filtró por estacionamiento; dilo" } : {};
      if (!z.ids.length) return { paraModelo: al({ ...cifrasZona(z, ctx), ...nota, mapa: "con ese filtro no queda ninguno: el mapa no cambió. Dilo." }) };
      return { paraModelo: al({ ...cifrasZona(z, ctx), ...nota, mapa: `el mapa ya muestra ${z.ids.length}; la pantalla lo dice: tú no lo repitas` }), comando: comandoMostrar(z), afinar: opcionesAfinar(z, ctx.perfil, ctx.uf) };
    }
    case "mostrar_tres":
      if (!ctx.guionCompleto) return { paraModelo: al({ resultado: `Los 3 mejores salen con su perfil completo: faltan ${ctx.faltan.join(", ") || "algunas respuestas"}. Dilo y sigue.` }) };
      return { paraModelo: al({ resultado: "La pantalla muestra sus 3 mejores, numerados en el mapa. No los describas con cifras." }), comando: { tipo: "tres" } };
    case "llevar_a": {
      if (x.accion === "ver_depto") {
        const cual = Number(x.cual);
        if (!ctx.tresVistos || ![1, 2, 3].includes(cual)) return { paraModelo: al({ resultado: "Para ver un depto, que lo toque en el mapa o en sus 3 mejores: no hay botón que poner." }) };
        return { paraModelo: al({ resultado: "Queda el botón «Ver este depto»: lo aprieta la persona." }), comando: { tipo: "boton", accion: "ver_depto", cual: cual as 1 | 2 | 3, texto: "Ver este depto" } };
      }
      if (x.accion === "crear_cuenta" && ctx.sinCuenta !== false) return { paraModelo: al({ resultado: "Queda el botón «Crear cuenta»: lo aprieta la persona." }), comando: { tipo: "boton", accion: "crear_cuenta", texto: "Crear cuenta" } };
      return { paraModelo: al({ resultado: "Eso no lo hago desde el chat: no compro créditos, no firmo ni ofrezco." }) };
    }
    case "anotar": {
      const campo = String(x.campo ?? "");
      if (!(["renta", "edad", "pie", "deudas"] as const).includes(campo as "pie")) return { paraModelo: al({ resultado: "Eso no se anota desde una frase." }) };
      if (ctx.respondidas.includes(campo)) return { paraModelo: al({ resultado: `Ya respondió ${campo}: no la cambies desde una frase; si quiere cambiarla, es con «Cambiar algo».` }) };
      const v = Number(x.valor), unidad = x.unidad === "UF" ? "UF" : "$";
      const ok = Number.isFinite(v) && v >= 0 && (campo !== "renta" || (v >= 200_000 && v <= 100_000_000)) && (campo !== "edad" || (v >= 18 && v <= 85));
      if (!ok || (campo === "edad" && unidad === "UF") || (campo !== "pie" && unidad === "UF")) return { paraModelo: al({ resultado: "Ese monto no se puede anotar así: no lo anotes." }) };
      const texto = campo === "edad" ? `${Math.round(v)} años` : unidad === "UF" ? `UF ${miles(v)}` : `$${miles(v)}`;
      const clave = campo as "renta" | "edad" | "pie" | "deudas";
      return { paraModelo: al({ resultado: `Anotado: ${campo} ${texto}. Dilo en una frase corta («Anoto tu ${campo === "pie" ? "pie" : campo === "renta" ? "renta" : campo === "edad" ? "edad" : "deuda"}: ${texto}.») y sigue.` }), comando: { tipo: "anotar", clave, valor: v, unidad, texto } };
    }
    default:
      return { paraModelo: al({ resultado: "Esa herramienta no existe." }) };
  }
}

/** La fila de la comparación (lámina 09): «Manquehue · te alcanza · 1». */
export function filaComparacion(z: Zona, destacada: boolean): FilaComparacion {
  const n = nDe(z);
  const verbo = z.leAlcanzan != null ? (n === 1 ? "te alcanza" : "te alcanzan") : n === 1 ? "conviene" : "convienen";
  return { nombre: z.lugar?.nombre ?? "Todo el mapa", verbo, n, destacada };
}
/** Las dos opciones de la propuesta: ver la alternativa (principal) y ver la pedida («Ver el de Manquehue»), si tiene algo. */
export function opcionesPropuesta(a: Alternativa, perfil: PerfilZona | null = null, uf = 0): OpcionComando[] {
  if (!a.propuesta) return [];
  const np = nDe(a.pedida), nombre = a.pedida.lugar?.nombre ?? "";
  // Cada opción lleva sus opciones para afinar, como mover_mapa (lámina 10: «1 dormitorio», «2 dormitorios» bajo «¿Qué buscas?»).
  const out: OpcionComando[] = [{ texto: `Ver ${a.propuesta.lugar?.nombre ?? ""}`, comando: comandoMostrar(a.propuesta), principal: true, afinar: opcionesAfinar(a.propuesta, perfil, uf) }];
  if (np > 0) out.push({ texto: np === 1 ? `Ver el de ${nombre}` : `Ver los de ${nombre}`, comando: comandoMostrar(a.pedida), afinar: opcionesAfinar(a.pedida, perfil, uf) });
  return out;
}
export { lineaMostrar as lineaDeMostrar };

const PROP_FILTRO = {
  dormitorios: { type: "array", items: { type: "integer" }, description: "Dormitorios que quiere: 0 = estudio, 4 = 4 o más." },
  solos: { type: "boolean", description: "true si quiere solo los que se pagan solos (el arriendo cubre el dividendo y los gastos a su plazo)." },
  max_uf: { type: "number", description: "Precio máximo en UF (si lo dijo en pesos, conviértelo con la UF de hoy)." },
} as const;
/** Las herramientas de la etapa 1, para el modelo. */
export const HERRAMIENTAS = [
  { name: "buscar_lugar", description: "Busca una estación de metro o una comuna por su nombre. Dice si la estación está en operación. No conoce barrios ni otras referencias.", input_schema: { type: "object", properties: { texto: { type: "string" } }, required: ["texto"], additionalProperties: false } },
  { name: "contar_zona", description: "Cuenta en un lugar (estación o comuna) los deptos que convienen, cuántos le alcanzan con su tope, lo que rinde el típico y el precio mediano. No mueve el mapa.", input_schema: { type: "object", properties: { lugar: { type: "string" }, ...PROP_FILTRO }, required: ["lugar"], additionalProperties: false } },
  { name: "comparar_zonas", description: "Compara dos o tres lugares (los que nombró la persona) con las mismas cifras de contar_zona.", input_schema: { type: "object", properties: { lugares: { type: "array", items: { type: "string" } } }, required: ["lugares"], additionalProperties: false } },
  { name: "alternativas", description: "Mira si una zona vecina le conviene más que el lugar pedido (más deptos que le alcanzan y que rinden igual o más). Devuelve como mucho una.", input_schema: { type: "object", properties: { lugar: { type: "string" } }, required: ["lugar"], additionalProperties: false } },
  { name: "mover_mapa", description: "Muestra en el mapa los deptos de un lugar (los que le alcanzan; sin tope todavía, los que convienen). Úsala cuando la persona pide ver algo y el lugar tiene deptos.", input_schema: { type: "object", properties: { lugar: { type: "string" }, ...PROP_FILTRO }, required: ["lugar"], additionalProperties: false } },
  { name: "filtrar", description: "Filtra lo que muestra el mapa ahora por dormitorios, que se paguen solos o precio máximo. Estacionamiento no tiene dato.", input_schema: { type: "object", properties: { ...PROP_FILTRO, estacionamiento: { type: "boolean" } }, additionalProperties: false } },
  { name: "mostrar_tres", description: "Muestra en el mapa sus 3 mejores deptos. Solo con su perfil completo.", input_schema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "llevar_a", description: "Pone un botón: «Ver este depto» (uno de sus 3 mejores: cual 1, 2 o 3) o «Crear cuenta». Nunca ejecuta nada.", input_schema: { type: "object", properties: { accion: { type: "string", enum: ["ver_depto", "crear_cuenta"] }, cual: { type: "integer" } }, required: ["accion"], additionalProperties: false } },
  { name: "anotar", description: "Anota una respuesta del guion que la persona dijo en su frase y que todavía no había respondido: renta (pesos al mes), edad (años), pie (pesos o UF) o deudas (pesos al mes).", input_schema: { type: "object", properties: { campo: { type: "string", enum: ["renta", "edad", "pie", "deudas"] }, valor: { type: "number" }, unidad: { type: "string", enum: ["$", "UF"] } }, required: ["campo", "valor", "unidad"], additionalProperties: false } },
] as const;
