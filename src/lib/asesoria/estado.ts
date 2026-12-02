// ─────────────────────────────────────────────────────────────────────────────
// EL ESTADO DE LA ASESORÍA (27-nov-2026): vive en sessionStorage —las respuestas no salen del navegador sin cuenta— y se adopta al
// crear la cuenta (POST /api/asesoria/perfil). Al adoptarlo: COPIAR PRIMERO, BORRAR DESPUÉS (regla del repo): el estado se queda
// hasta que el servidor confirma el perfil, y entonces pasa a «perfil» con lo que devolvió.
// ─────────────────────────────────────────────────────────────────────────────
import type { Aporte } from "./aporte";
import { numerosValidos, type Experiencia, type Numeros, type ObjetivoAsesoria } from "./capacidad";

export const CLAVE_ESTADO = "franco_asesoria";
export const VERSION_ESTADO = 1;

/** Los pasos, en el orden del recorrido (P0 a P7 de las láminas; P4, usado o proyecto, va escondido tras PROYECTOS_VISIBLE). */
export const PASOS = ["gancho", "objetivo", "numeros", "formula", "proyecto", "aporte", "donde", "lupa", "cierre", "perfil"] as const;
export type Paso = (typeof PASOS)[number];

/** P4 (usado o proyecto) está construido pero escondido: hoy la asesoría es solo de usados. */
export const PROYECTOS_VISIBLE = false;

/** La barra: «Qué buscas» (experiencia y objetivo) · «Hasta dónde llegas» (números y aporte) · «Dónde» (dónde y lupa). Cada
 *  segmento con su avance 0, 0,5 o 1. */
export function avanceBarra(paso: Paso): [number, number, number] {
  switch (paso) {
    case "gancho": return [0, 0, 0];
    case "objetivo": return [0.5, 0, 0];
    case "numeros": case "formula": return [1, 0.5, 0];
    case "proyecto": case "aporte": return [1, 0.5, 0];
    case "donde": return [1, 1, 0.5];
    case "lupa": return [1, 1, 0.5];
    default: return [1, 1, 1];
  }
}

// «Cerca de mi pega» se retiró el 27-nov-2026 (C6, decisión de Fabrizio): el chip, el radio de 3 km y el toque en el mapa.
// «Me da igual» (v2, 02-dic-2026): «todas», sin comunas; inv_perfiles lo guarda como «convenga» sin comunas (sin cambio de esquema).
export type ModoDonde = "comunas" | "metro" | "rinde" | "todas";
export interface Donde { modo: ModoDonde; comunas: string[] }
export type Lupa = "si" | "no" | "prefiero";

export interface EstadoAsesoria {
  v: typeof VERSION_ESTADO;
  paso: Paso;
  /** La burbuja cerrada: queda chica con «Retomar». */
  cerrada: boolean;
  experiencia: Experiencia | null;
  objetivo: ObjetivoAsesoria | null;
  numeros: Partial<Numeros>;
  aporte: Aporte | null;
  donde: Donde | null;
  lupa: Lupa | null;
  /** «Avísame» de los deptos nuevos (27-nov-2026): una salida, no una pregunta; true si lo tocó. */
  interesNuevos?: boolean | null;
  /** De qué cuenta es el recorrido (una huella del correo, no el correo): null mientras no tiene cuenta. Si la sesión cambia, se borra. */
  cuenta?: string | null;
  /** Tocó «Ver lo que encontré» sin cuenta y se abrió la hoja de crear cuenta (cuarta vuelta): al volver con ella, sigue al perfil. */
  registroPedido?: boolean | null;
  /** «Seguir» en la buena noticia (tercera vuelta, 27-nov-2026): no se filtra por aporte; quedan todos los que le alcanzan. */
  aporteLibre?: boolean | null;
  /** Cerrada la hoja, la persona quitó el filtro de su perfil desde el botón Filtros (F22): el mapa vuelve entero hasta «Retomar». */
  sinFiltro?: boolean | null;
  /** «Ajustar mis números» desde Mi perfil de inversión (asesoría e2): números, fórmula y aporte, y se guarda conservando dónde y la lupa. */
  ajuste?: boolean | null;
  /** Eligiendo en el mapa (v2, lámina 04): el chat plegado con las comunas o los de cerca del metro, hasta «Listo». */
  eligiendo?: "comunas" | "metro" | null;
  /** Lo que se ve (v2): el chat abierto, el chat plegado sobre el mapa (lámina 04 y 06) o los 3 mejores (lámina 07). */
  vista?: "chat" | "mapa" | "tres" | null;
  /** Lo que escribió la persona en cada pregunta de monto (v2.1, punto 2): su burbuja lo muestra tal cual, en su moneda. */
  dichos?: Partial<Record<string, string>> | null;
}

export const ESTADO_INICIAL: EstadoAsesoria = {
  v: VERSION_ESTADO, paso: "gancho", cerrada: false, experiencia: null, objetivo: null, numeros: {}, aporte: null, donde: null, lupa: null, interesNuevos: null,
};

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;

export function leerEstado(a: Almacen): EstadoAsesoria | null {
  try {
    const s = a?.getItem(CLAVE_ESTADO);
    if (!s) return null;
    const e = JSON.parse(s) as Partial<EstadoAsesoria>;
    if (e.v !== VERSION_ESTADO || !e.paso || !(PASOS as readonly string[]).includes(e.paso)) return null;
    // Un estado guardado con «Cerca de mi pega» (retirado): vuelve a preguntar dónde.
    const donde = e.donde && (["comunas", "metro", "rinde", "todas"] as string[]).includes(e.donde.modo) ? { modo: e.donde.modo, comunas: e.donde.comunas ?? [] } : null;
    return { ...ESTADO_INICIAL, ...e, donde } as EstadoAsesoria;
  } catch {
    return null;
  }
}

export function guardarEstado(a: Almacen, e: EstadoAsesoria): void {
  try { a?.setItem(CLAVE_ESTADO, JSON.stringify(e)); } catch { /* sin almacenamiento, el recorrido sigue en memoria */ }
}

/** LA HUELLA DE LA CUENTA (antes del merge, 27-nov-2026): para saber de quién es el estado guardado sin dejar el correo en el navegador.
 *  FNV-1a de 32 bits: no es secreto, solo distingue cuentas en esta pestaña. */
export function huellaCuenta(correo: string): string {
  let h = 0x811c9dc5;
  const t = correo.trim().toLowerCase();
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `c${h.toString(36)}`;
}

/** EL ESTADO NO SE HEREDA (antes del merge, 27-nov-2026): con la renta, la edad, el pie y las comunas de una persona, en un computador
 *  compartido la siguiente heredaba sus números. Un estado de otra cuenta —o de una cuenta, ya sin sesión— se descarta (null); uno sin
 *  cuenta que ahora la tiene queda con ella (es la misma persona que acaba de registrarse). */
export function estadoParaCuenta(e: EstadoAsesoria | null, cuenta: string | null): EstadoAsesoria | null {
  if (!e) return null;
  if (e.cuenta && e.cuenta !== cuenta) return null;
  if (!e.cuenta && cuenta) return { ...e, cuenta };
  return e;
}

/** LO QUE SE DIJO FUERA DEL GUION (v2.2, parte C): las dudas y sus respuestas, y los 3 mejores, se conservan al recargar como el resto
 *  de la conversación (en la misma pestaña). No se guarda una respuesta a medias (ni su pregunta) ni lo de un cambio sin terminar; y
 *  como el estado, no lo hereda otra cuenta. */
export const CLAVE_HILO = "franco_asesoria_hilo";
export interface ExtraGuardado { id: number; quien: string; estado?: string; cambio?: boolean; charla?: boolean }
export interface HiloGuardado { cuenta: string | null; extras: ExtraGuardado[]; tres: string[] | null }

export function guardarHilo(a: Almacen, h: HiloGuardado): void {
  const xs = h.extras.filter((x) => !x.cambio);
  const fuera = new Set<number>();
  xs.forEach((x, i) => {
    if (x.estado !== "escribiendo") return;
    fuera.add(x.id);
    const antes = xs[i - 1];
    if (antes && antes.quien === "yo" && antes.charla) fuera.add(antes.id);
  });
  try { a?.setItem(CLAVE_HILO, JSON.stringify({ cuenta: h.cuenta, extras: xs.filter((x) => !fuera.has(x.id)), tres: h.tres })); } catch { /* sin almacenamiento, sigue en memoria */ }
}

export function leerHilo(a: Almacen, cuenta: string | null): HiloGuardado | null {
  try {
    const s = a?.getItem(CLAVE_HILO);
    if (!s) return null;
    const h = JSON.parse(s) as Partial<HiloGuardado>;
    if (h.cuenta && h.cuenta !== cuenta) return null;
    const extras = Array.isArray(h.extras) ? h.extras.filter((x) => x && typeof x.id === "number" && typeof x.quien === "string") : [];
    const tres = Array.isArray(h.tres) && h.tres.every((x) => typeof x === "string") ? h.tres : null;
    return { cuenta: cuenta ?? null, extras, tres };
  } catch {
    return null;
  }
}

/** Lo que viaja al crear el perfil (con cuenta): las respuestas, nunca el estado de la pantalla. */
export function pedidoPerfil(e: EstadoAsesoria): Record<string, unknown> {
  return { experiencia: e.experiencia, objetivo: e.objetivo, numeros: e.numeros, aporte: e.aporte, aporteLibre: e.aporteLibre === true, donde: e.donde, lupa: e.lupa, interesNuevos: e.interesNuevos === true, ajuste: e.ajuste === true };
}

/** ¿Está todo para crear el perfil? */
export const listoParaPerfil = (e: EstadoAsesoria): boolean =>
  // Los números válidos, no «6 claves» (parte C, 01-dic-2026): con los montos o la cuota son más, y el perfil nunca se guardaba.
  !!e.experiencia && !!e.objetivo && e.aporte != null && !!e.donde && !!e.lupa && numerosValidos(e.numeros);
