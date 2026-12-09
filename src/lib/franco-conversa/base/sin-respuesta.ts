// «DEJÉ TU PREGUNTA ANOTADA» SALE SOLA (el recorrido de la página, agregado a la cuarta prueba de Fabrizio, punto 10; 09-dic-2026): queda
// para lo que de verdad no tiene respuesta, como única burbuja del turno, sin botones ni sugerencias. Lo usa la ruta del chat del mapa y lo
// prueba FRANCO-BASE §31.
import { armarRespuesta, type RespuestaConversar } from "./conversar";
import type { Decision } from "./decidir";
import type { EstadoConversacion } from "./estado";
import { DUDA_SIN_RESPUESTA } from "./prompt-duda";

export function soloSinRespuesta(estado: EstadoConversacion, decision: Decision, parteDuda: Extract<Decision["partes"][number], { p: "duda" }>, puntoMuertoS: number): RespuestaConversar {
  return armarRespuesta({ estado, decision: { ...decision, partes: [parteDuda], opciones: [], campo: null, acciones: [], sugerencias: [] }, duda: () => DUDA_SIN_RESPUESTA, puntoMuertoS, contacto: true });
}
