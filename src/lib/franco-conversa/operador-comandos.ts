// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO LE PIDE AL MAPA (Franco operador, etapa 1, 02-dic-2026). Los comandos que viajan del servidor a la pantalla y los textos
// de la vista que arma Franco. Liviano y puro: lo importan la pantalla (asesoria.tsx) y el servidor (operador.ts). Nivel 1 = mostrar
// (inmediato, no cambia el perfil); lo que gasta o compromete nunca es un comando que se ejecute solo: es un botón (`boton`).
// Lo fija el tier FRANCO-OPERADOR §5.
// ─────────────────────────────────────────────────────────────────────────────

/** El lugar de una vista, para el círculo de la estación y el chip. Las coordenadas salen del servidor (la lista del repo). */
export interface LugarVista { tipo: "estacion" | "comuna"; nombre: string; lat: number; lng: number; radioM: number | null }
/** El filtro que se aplicó hablando: dormitorios, «que se paguen solos» y un precio máximo. Estacionamiento no: no hay dato. */
export interface FiltroZona { dormitorios?: number[]; solos?: boolean; maxUF?: number }

export const MAX_IDS_COMANDO = 3000;

export type Comando =
  /** Mostrar en el mapa: estos deptos (los que le alcanzan en la zona, o los que convienen si todavía no hay tope). */
  | { tipo: "mostrar"; ids: string[]; n: number; etiqueta: string; lugar: LugarVista | null; filtro?: FiltroZona; nombre?: string }
  /** Los 3 mejores de su perfil (la pantalla los pide como con el botón). */
  | { tipo: "tres" }
  /** Anotar una respuesta del guion que todavía no estaba respondida (el acuse lo dice Franco). */
  | { tipo: "anotar"; clave: "renta" | "edad" | "pie" | "deudas"; valor: number; unidad: "$" | "UF"; texto: string }
  /** Un botón: lo aprieta la persona. `cual`: cuál de los 3 mejores. */
  | { tipo: "boton"; accion: "ver_depto" | "crear_cuenta"; cual?: 1 | 2 | 3; texto: string };

/** Una opción con su comando: al tocarla, la pantalla lo aplica sin preguntarle al modelo. */
export interface OpcionComando { texto: string; comando: Comando; principal?: boolean; /** Las opciones para afinar lo que muestra (una opción de la propuesta; 02-dic-2026). */ afinar?: OpcionComando[] }
/** La comparación de dos zonas (lámina 09): una fila por zona, la destacada con fondo. */
export interface FilaComparacion { nombre: string; verbo: string; n: number; destacada: boolean }

const esNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const esTxt = (x: unknown, max = 120): x is string => typeof x === "string" && x.length > 0 && x.length <= max;

/** ¿Es un comando que la pantalla puede aplicar? Todo lo que llega del servidor pasa por acá. */
export function validarComando(x: unknown): x is Comando {
  const c = x as Record<string, unknown> | null;
  if (!c || typeof c !== "object") return false;
  switch (c.tipo) {
    case "mostrar": {
      if (!Array.isArray(c.ids) || c.ids.length > MAX_IDS_COMANDO || !c.ids.every((i) => esTxt(i, 80))) return false;
      if (!esNum(c.n) || !esTxt(c.etiqueta)) return false;
      const l = c.lugar as Record<string, unknown> | null | undefined;
      if (l != null && (!(l.tipo === "estacion" || l.tipo === "comuna") || !esTxt(l.nombre, 60) || !esNum(l.lat) || !esNum(l.lng))) return false;
      return true;
    }
    case "tres": return true;
    case "anotar": return (c.clave === "renta" || c.clave === "edad" || c.clave === "pie" || c.clave === "deudas") && esNum(c.valor) && (c.unidad === "$" || c.unidad === "UF") && esTxt(c.texto, 60);
    case "boton": return (c.accion === "ver_depto" || c.accion === "crear_cuenta") && esTxt(c.texto, 40) && (c.cual == null || c.cual === 1 || c.cual === 2 || c.cual === 3);
    default: return false;
  }
}

/** Lo que hizo Franco, en la barra del teléfono (lámina 10): «Te muestro los 13 cerca de Manuel Montt.» */
export function lineaMostrar(n: number, etiqueta: string): string {
  if (n === 1) return `Te muestro el único ${etiqueta}.`;
  return `Te muestro los ${n.toLocaleString("es-CL")} ${etiqueta}.`;
}
/** El chip de arriba del mapa: «**13 deptos** cerca de Manuel Montt». */
export function chipVista(n: number, etiqueta: string): { fuerte: string; resto: string } {
  return { fuerte: `${n.toLocaleString("es-CL")} ${n === 1 ? "depto" : "deptos"}`, resto: etiqueta };
}

export const VISTA_FRANCO_COPY = {
  /** «← Volver a mis 63 deptos»; sin perfil todavía, al mapa. */
  volver: (n: number | null) => (n != null && n > 0 ? `← Volver a mis ${n.toLocaleString("es-CL")} deptos` : "← Volver al mapa"),
  pregunta: "¿Qué buscas?",
  buscando: "Franco está buscando…",
  volverAlChat: "Volver al chat",
} as const;
