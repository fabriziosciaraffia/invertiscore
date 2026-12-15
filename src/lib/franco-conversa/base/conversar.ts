// ─────────────────────────────────────────────────────────────────────────────
// LA CONVERSACIÓN ENTRE LA PANTALLA Y EL SERVIDOR (base de la conversación, parte 2, 03-dic-2026; FASE 0 §2b y duda 11). La pantalla
// manda el estado y lo que hizo la persona; el servidor corre `decidir` y devuelve el estado nuevo, los mensajes de Franco ya escritos
// (plantillas del código y, si hubo una duda, la respuesta del modelo en su lugar), las opciones, el campo y las acciones del mapa.
// La pantalla nunca inventa un paso. Lo que viaja se valida acá: forma, largos y tipos. Puro. Lo fija el tier FRANCO-BASE §8.
// ─────────────────────────────────────────────────────────────────────────────
import { validarComando, type Comando } from "./comandos";
import type { Decision } from "./decidir";
import { estadoInicial, SUMADOS, MOTIVOS_HOJA_CUENTA, type MotivoHojaCuenta, type SumadoFirma, type ClaveDato, type EstadoConversacion, type Evento, type Opcion } from "./estado";
import { lineaSupuestos, textoDe, type Parte } from "./plantillas";
import { simValida, type FilaSim } from "../depto/simular";
import type { FilaCmp } from "../depto/comparar";

export const MAX_TEXTO_EVENTO = 300;
export const MAX_BYTES_ESTADO = 24_000;

/** Un mensaje de Franco en pantalla: texto, o la tarjeta destacada del tope (con su línea chica de supuestos). */
export type MensajeFranco =
  | { tipo: "texto"; texto: string; duda?: boolean }
  | { tipo: "tarjeta"; tope: "estimado" | "afinado"; uf: number; texto: string; supuestos: string }
  /** FRANCO DENTRO DEL DEPTO, PARTE 2 (lámina 12b): la tarjeta de antes y después de una simulación, con la frase que va debajo. */
  | { tipo: "simulacion"; titulo: string; filas: FilaSim[]; chip: string | null; texto: string }
  /** PARTE 3: las mismas cifras de dos deptos lado a lado, por código, con la frase que va debajo. */
  | { tipo: "comparacion"; titulo: string; columnas: [string, string]; filas: FilaCmp[]; texto: string }
  /** TERCERA PRUEBA DEL RECORRIDO (09-dic-2026): la comparación del mapa guardada en la conversación, con dos o tres columnas, las mismas
   *  filas y la frase de la vista (comparar-mapa-charla.ts), y los ids para «Abrir la comparación». */
  // `zonas` (tanda 8, lámina 18): la comparación de dos comunas, en el mismo bloque; sin ids de deptos, y «Abrir la comparación» vuelve a
  // encuadrar las dos en el mapa.
  | { tipo: "comparacion_mapa"; columnas: string[]; filas: Array<{ k: string; v: string[]; mejor: number }>; texto: string; nota: string; ids: string[]; zonas?: Array<{ tipo: "comuna" | "estacion"; nombre: string }> };

export interface RespuestaConversar {
  estado: EstadoConversacion;
  mensajes: MensajeFranco[];
  opciones: Opcion[];
  campo: ClaveDato | null;
  acciones: Comando[];
  nada: boolean;
  /** Los segundos del punto muerto (config `franco_punto_muerto_s`, 40 si no está). */
  puntoMuertoS: number;
  /** Sin respuesta firme a la duda: la pantalla muestra «Escribir al equipo». */
  contacto?: boolean;
  /** Franco pidió elegir en el mapa: el próximo toque en el mapa es la zona (la comuna donde cayó). */
  esperaMapa: boolean;
  /** Las sugerencias de preguntas bajo el último mensaje de Franco (sugerencias.ts): hasta tres. */
  sugerencias: string[];
  /** Franco dentro del depto (parte 1): los enlaces bajo el mensaje («Invertir con Franco», Mis deptos, el mapa). */
  enlaces?: Array<{ tipo: "invertir" | "publicacion" | "mis_deptos" | "mapa" | "otro" | "parecido"; texto: string; href: string; nota?: string;
    /** Lámina 15b (tanda 0 del recorrido): la tarjeta de un parecido del mapa. */ tarjeta?: { avisoId: string; lugar: string; dato: string; rinde: string | null } }>;
}

/** Las tres salen como la tarjeta destacada: el estimado, el afinado del modo libre y el resultado del guion (que también es afinado). */
const TARJETAS = new Set(["tarjeta_estimado", "tarjeta_afinado", "tarjeta_guion"]);

/** UNA IDEA POR MENSAJE (05-dic-2026, segunda pasada de Fabrizio, ajuste 6): ninguna burbuja pasa de dos frases. */
export const MAX_FRASES = 2;
/** Las frases de un texto: corta tras «.», «?» o «!» seguidos de espacio y de lo que abre una frase (mayúscula, número, «¿», «$»). «UF 3.020»
 *  y «%.» no cortan donde no deben. */
export const frasesDe = (t: string): string[] => t.split(/(?<=[.?!])\s+(?=[¿¡«"(A-ZÁÉÍÓÚÑ0-9$])/).map((x) => x.trim()).filter(Boolean);
/** Un texto en trozos de dos frases como máximo. */
const trozos = (t: string): string[] => { const fs = frasesDe(t); const out: string[] = []; for (let i = 0; i < fs.length; i += MAX_FRASES) out.push(fs.slice(i, i + MAX_FRASES).join(" ")); return out; };

/** Las partes de la decisión como mensajes: los textos seguidos van en una burbuja mientras quepan en dos frases (ajuste 6); una parte o la
 *  respuesta del modelo más larga se parte en trozos de dos. La tarjeta del tope, aparte y destacada. Lo fija el tier FRANCO-BASE (§19). */
export function mensajesDe(partes: readonly Parte[], turno: number, duda: (pregunta: string) => string): MensajeFranco[] {
  const out: MensajeFranco[] = [];
  let buf: string[] = [];
  let nf = 0;
  const cerrar = () => { if (buf.length) out.push({ tipo: "texto", texto: buf.join(" ") }); buf = []; nf = 0; };
  const sumar = (t: string) => {
    for (const x of trozos(t)) {
      const k = frasesDe(x).length;
      if (buf.length && nf + k > MAX_FRASES) cerrar();
      buf.push(x); nf += k;
    }
  };
  for (const parte of partes) {
    if (parte.p === "duda") {
      cerrar();
      for (const x of trozos(duda(parte.pregunta).trim())) out.push({ tipo: "texto", texto: x, duda: true });
      continue;
    }
    if (parte.p === "depto_sim") {
      cerrar();
      const d = (parte.d ?? {}) as { titulo?: string; filas?: FilaSim[]; chip?: string | null };
      out.push({ tipo: "simulacion", titulo: String(d.titulo ?? ""), filas: Array.isArray(d.filas) ? d.filas : [], chip: d.chip ?? null, texto: textoDe(parte, turno) });
      continue;
    }
    if (parte.p === "depto_cmp") {
      cerrar();
      const d = (parte.d ?? {}) as { titulo?: string; columnas?: [string, string]; filas?: FilaCmp[] };
      out.push({ tipo: "comparacion", titulo: String(d.titulo ?? ""), columnas: Array.isArray(d.columnas) && d.columnas.length === 2 ? [String(d.columnas[0]), String(d.columnas[1])] : ["", ""], filas: Array.isArray(d.filas) ? d.filas : [], texto: textoDe(parte, turno) });
      continue;
    }
    if (parte.p === "zonas_tabla") {
      cerrar();
      const d = (parte.d ?? {}) as { columnas?: string[]; filas?: Array<{ k: string; v: string[]; mejor: number }>; nota?: string; zonas?: Array<{ tipo: "comuna" | "estacion"; nombre: string }> };
      out.push({ tipo: "comparacion_mapa", columnas: Array.isArray(d.columnas) ? d.columnas : [], filas: Array.isArray(d.filas) ? d.filas : [], texto: textoDe(parte, turno), nota: String(d.nota ?? ""), ids: [], zonas: Array.isArray(d.zonas) ? d.zonas : [] });
      continue;
    }
    if (TARJETAS.has(parte.p)) {
      cerrar();
      const d = (parte.d ?? {}) as { uf?: number; supuestos?: string[] };
      // Solo el estimado lleva la línea chica de lo que Franco supuso; el afinado y el del guion salen de lo que dijo la persona.
      out.push({ tipo: "tarjeta", tope: parte.p === "tarjeta_estimado" ? "estimado" : "afinado", uf: Number(d.uf ?? 0), texto: textoDe(parte, turno), supuestos: parte.p === "tarjeta_estimado" ? lineaSupuestos(d.supuestos ?? []) : "" });
      continue;
    }
    sumar(textoDe(parte, turno));
  }
  cerrar();
  return out;
}

/** El texto de lo que Franco dice después de la duda (para que el modelo no lo repita). */
export function despuesDeLaDuda(partes: readonly Parte[], turno: number): string {
  const i = partes.findIndex((x) => x.p === "duda");
  return partes.slice(i + 1).filter((x) => x.p !== "duda").map((x) => textoDe(x, turno)).join(" ");
}

export function armarRespuesta(p: { estado: EstadoConversacion; decision: Decision; duda: (pregunta: string) => string; puntoMuertoS: number; contacto?: boolean }): RespuestaConversar {
  const d = p.decision;
  // Las cifras que Franco dijo ya quedan en el estado (decidir, Familia 4).
  return {
    estado: p.estado, mensajes: mensajesDe(d.partes, p.estado.turno, p.duda), opciones: d.opciones, campo: d.campo,
    acciones: d.acciones.filter(validarComando), nada: d.nada, puntoMuertoS: p.puntoMuertoS, esperaMapa: d.partes.some((x) => x.p === "donde_mapa"), sugerencias: d.sugerencias ?? [], ...(p.contacto ? { contacto: true } : {}),
  };
}

// ── LO QUE LLEGA DE LA PANTALLA ──────────────────────────────────────────────
const esObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const esTxt = (x: unknown, max: number): x is string => typeof x === "string" && x.length <= max;

/** Los análisis que le quedan, como los manda la pantalla: un entero creíble, o null (sin cuenta, con plan o sin dato: no se dice). */
export const creditosDe = (x: unknown): number | null => (typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 9999 ? x : null);

/** El evento, o null. El texto se corta a MAX_TEXTO_EVENTO. */
export function eventoValido(x: unknown): Evento | null {
  if (!esObj(x)) return null;
  switch (x.tipo) {
    case "empezar": case "cuenta": case "en_depto": case "comparo": return { tipo: x.tipo };
    case "firma": return { tipo: "firma", ...(esTxt(x.id, 80) && x.id ? { id: x.id } : {}), ...((SUMADOS as readonly unknown[]).includes(x.sumado) ? { sumado: x.sumado as SumadoFirma } : {}) };
    case "dice": return typeof x.texto === "string" && x.texto.trim().length > 0 ? { tipo: "dice", texto: x.texto.slice(0, MAX_TEXTO_EVENTO), ...(x.guiado === true ? { guiado: true } : {}) } : null;
    case "toca": return esTxt(x.id, 120) && x.id ? { tipo: "toca", id: x.id } : null;
    case "abre": return esTxt(x.id, 80) && x.id ? { tipo: "abre", id: x.id } : null;
    case "abrio": return esTxt(x.id, 80) && x.id ? { tipo: "abrio", id: x.id } : null;
    case "cerro": return x.hoja === "cuenta" ? { tipo: "cerro", hoja: "cuenta", ...(esTxt(x.id, 80) && x.id ? { id: x.id } : {}), ...((MOTIVOS_HOJA_CUENTA as readonly unknown[]).includes(x.motivo) ? { motivo: x.motivo as MotivoHojaCuenta } : {}) } : null;
    case "mapa": {
      const ev: Evento = { tipo: "mapa" };
      if (esTxt(x.lugar, 60)) ev.lugar = x.lugar;
      return ev;
    }
    case "quieto": return typeof x.s === "number" && Number.isFinite(x.s) && x.s >= 0 ? { tipo: "quieto", s: Math.min(x.s, 3600), escribiendo: x.escribiendo === true, moviendo: x.moviendo === true } : null;
    case "avanzar": {
      const dp = x.depto;
      return esObj(dp) && esTxt(dp.id, 80) && dp.id ? { tipo: "avanzar", depto: { id: dp.id, nuevo: dp.nuevo === true } } : null;
    }
    default: return null;
  }
}

/** El estado que manda la pantalla, o uno nuevo si no se puede leer. La cuenta la pone el servidor, nunca la pantalla. */
export function estadoValido(x: unknown, cuenta: boolean): EstadoConversacion {
  const nuevo = estadoInicial({ cuenta });
  if (!esObj(x) || x.v !== 1) return nuevo;
  try { if (JSON.stringify(x).length > MAX_BYTES_ESTADO) return nuevo; } catch { return nuevo; }
  const m = x.mirando;
  const ok = (x.modo === "libre" || x.modo === "guion") && [1, 2, 3, 4, 5].includes(x.peldano as number) && [1, 2, 3, 4, 5].includes(x.peldanoMax as number)
    && esObj(x.perfil) && esObj(m) && Array.isArray(m.tarjetasAbiertas) && Array.isArray(m.tres) && esObj(m.filtro) && Array.isArray(x.opciones)
    && esObj(x.propuestas) && typeof x.noAlDato === "boolean" && typeof x.afinarOfrecido === "boolean" && Array.isArray(x.alternativasPropuestas)
    && typeof x.infoSeguidas === "number" && typeof x.turno === "number" && Number.isFinite(x.turno)
    && Object.values(x.perfil).every((d) => esObj(d) && (typeof d.valor === "number" || esTxt(d.valor, 60)));
  if (!ok) return nuevo;
  const est = { ...(x as unknown as EstadoConversacion), cuenta };
  // Las sugerencias ya preguntadas: claves cortas, o nada.
  if (est.preguntadas !== undefined && !(Array.isArray(est.preguntadas) && est.preguntadas.length <= 24 && est.preguntadas.every((k) => esTxt(k, 80)))) delete est.preguntadas;
  // Los deptos donde ya saludó (Franco dentro del depto): claves cortas, o nada.
  if (est.deptosSaludados !== undefined && !(Array.isArray(est.deptosSaludados) && est.deptosSaludados.length <= 24 && est.deptosSaludados.every((k) => esTxt(k, 80)))) delete est.deptosSaludados;
  if (est.bienvenidaVigente != null && !esTxt(est.bienvenidaVigente, 80)) delete est.bienvenidaVigente;
  // Lo simulado en el depto y el monto que Franco pidió ahí: validados, o nada.
  if (est.simDepto != null) { const s = simValida(est.simDepto); if (s) est.simDepto = s; else delete est.simDepto; }
  if (est.deptoPide != null) { const dp = est.deptoPide as unknown as Record<string, unknown>; if (!(esTxt(dp.clave, 80) && (dp.dato === "renta" || dp.dato === "pie" || dp.dato === "sim_pie"))) delete est.deptoPide; }
  // Los botones de comparar, el par comparado y lo de «Deshacer» (parte 4): claves cortas y números, o nada. El dueño de cada depto lo
  // vuelve a verificar datosDelDepto al abrirlo.
  const clv = (k: unknown) => esTxt(k, 80) && /^(analisis|aviso):[0-9a-f-]{36}$/i.test(k);
  if (est.deptoCmp != null) { const c = est.deptoCmp as unknown as Record<string, unknown>; if (!(esTxt(c.clave, 80) && Array.isArray(c.otros) && c.otros.length <= 4 && c.otros.every(clv) && (c.pideOtro === undefined || typeof c.pideOtro === "boolean"))) delete est.deptoCmp; }
  if (est.parecidosVistos != null) { const v = est.parecidosVistos as unknown as Record<string, unknown>; if (!(esTxt(v.clave, 80) && Array.isArray(v.ids) && v.ids.length <= 24 && v.ids.every(clv))) delete est.parecidosVistos; }
  if (est.deptoPar != null) { const p = est.deptoPar as unknown as Record<string, unknown>; if (!(esTxt(p.clave, 80) && clv(p.otro) && (p.tarjeta === undefined || typeof p.tarjeta === "boolean"))) delete est.deptoPar; }
  if (est.temasDichos != null) { const t = est.temasDichos as unknown as Record<string, unknown>; if (!(esTxt(t.clave, 80) && Array.isArray(t.temas) && t.temas.length <= 16 && t.temas.every((k) => esTxt(k, 20)))) delete est.temasDichos; }
  if (est.deshacer != null) {
    const dh = est.deshacer as unknown as Record<string, unknown>;
    const a = dh.antes as Record<string, unknown> | undefined;
    if (!(esTxt(dh.clave, 80) && esObj(a) && Object.keys(a).length <= 3 && Object.entries(a).every(([k, v]) => ["pie", "plazo", "tasaPre"].includes(k) && (v === null || (typeof v === "number" && Number.isFinite(v)))))) delete est.deshacer;
  }
  if (est.decisionDicha !== undefined && typeof est.decisionDicha !== "boolean") delete est.decisionDicha;
  if (est.decidirPedido !== undefined && typeof est.decidirPedido !== "boolean") delete est.decidirPedido;
  if (est.vueltaDepto != null) { const v = est.vueltaDepto as unknown as Record<string, unknown>; if (!(clv(v.clave) && esTxt(v.nombre, 60) && typeof v.simulado === "boolean" && (v.dicha === undefined || typeof v.dicha === "boolean"))) delete est.vueltaDepto; }
  if (est.cmpMapa != null) { const c = est.cmpMapa as unknown as Record<string, unknown>; if (!(Array.isArray(c.ids) && c.ids.length >= 2 && c.ids.length <= 3 && c.ids.every((i) => esTxt(i, 40) && /^[0-9a-f-]{36}$/i.test(i)) && typeof c.turno === "number" && (c.ultimo === null || (esTxt(c.ultimo, 40) && (c.ids as string[]).includes(c.ultimo as string))) && (c.nombres === undefined || (Array.isArray(c.nombres) && c.nombres.length === c.ids.length && c.nombres.every((x) => esTxt(x, 60)))))) delete est.cmpMapa; }
  if (est.cmpZonas != null) {
    const c = est.cmpZonas as unknown as Record<string, unknown>;
    const nulNum = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x));
    const zona = (z: unknown) => { const o = z as Record<string, unknown> | null; return !!o && esTxt(o.nombre, 60) && (o.tipo === "comuna" || o.tipo === "estacion") && typeof o.convienen === "number" && nulNum(o.alcanzan) && nulNum(o.precio) && nulNum(o.rinde); };
    if (!(Array.isArray(c.zonas) && c.zonas.length === 2 && c.zonas.every(zona) && typeof c.turno === "number" && typeof c.comunas === "boolean")) delete est.cmpZonas;
  }
  if (est.guionRetomado != null && !esTxt(est.guionRetomado, 20)) delete est.guionRetomado;
  if (est.perfilLeido !== undefined && typeof est.perfilLeido !== "boolean") delete est.perfilLeido;
  if (est.perfilSello !== undefined && !(est.perfilSello === "" || (typeof est.perfilSello === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(est.perfilSello)))) delete est.perfilSello;
  if (est.perfilPend != null) {
    const pp = est.perfilPend as unknown as Record<string, unknown>;
    const v = pp.valores as Record<string, unknown> | undefined;
    if (!(esTxt(pp.clave, 80) && esObj(v) && Object.keys(v).length >= 1 && Object.keys(v).length <= 3 && Object.entries(v).every(([k, x]) => ["pie", "plazo", "tasaPre"].includes(k) && typeof x === "number" && Number.isFinite(x)))) delete est.perfilPend;
  }
  return est;
}
