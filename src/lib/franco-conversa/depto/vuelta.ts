// ─────────────────────────────────────────────────────────────────────────────
// LA VUELTA AL MAPA (Franco dentro del depto, parte 4, 07-dic-2026; G2). Al volver al mapa desde un depto, Franco lo recuerda y lo dice
// UNA vez: «¿Seguimos con el de …?», con un botón que vuelve a ese depto (con lo que simuló ahí, que sigue en la conversación). Lo
// simulado que no se guardó no cambia el mapa: vive en `simDepto`, no en el perfil ni en el tope. Puro: lo usa la pantalla del mapa
// (conversacion.tsx) y lo fija el tier FRANCO-DEPTO.
// ─────────────────────────────────────────────────────────────────────────────
import type { EstadoConversacion } from "@/lib/franco-conversa/base/estado";

export const VUELTA_COPY = {
  pregunta: (nombre: string) => `¿Seguimos con el de ${nombre}?`,
  simulado: "Lo que simulaste ahí no cambió el mapa.",
  boton: "Volver a él",
} as const;
export const OPC_VOLVER_DEPTO = "volver_depto";

/** A dónde vuelve el botón: el informe o su página en Mis deptos. */
export function hrefVuelta(clave: string): string | null {
  const m = /^(analisis|aviso):([0-9a-f-]{36})$/i.exec(clave);
  if (!m) return null;
  return m[1].toLowerCase() === "analisis" ? `/analisis/${m[2]}` : `/invierte/depto/${m[2]}`;
}

/** ¿Toca decirlo? Solo en el mapa, viniendo de ese depto, y una vez por depto. Devuelve el texto y el estado ya marcado. */
export function vueltaAlMapa(estado: EstadoConversacion | null, venia: string | null | undefined): { texto: string; estado: EstadoConversacion } | null {
  const v = estado?.vueltaDepto;
  if (!estado || !v || !venia || v.clave !== venia || v.dicha || !hrefVuelta(v.clave)) return null;
  const texto = v.simulado ? `${VUELTA_COPY.pregunta(v.nombre)} ${VUELTA_COPY.simulado}` : VUELTA_COPY.pregunta(v.nombre);
  return { texto, estado: { ...estado, vueltaDepto: { ...v, dicha: true } } };
}
