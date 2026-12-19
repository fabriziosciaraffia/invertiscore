// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «EL GUION QUE VUELVE» (paso 6, 19-dic-2026; la fase 0 del mismo día y las reglas de Fabrizio). A mitad del guion, la persona
// pide otra cosa y la conversación pasa al modo libre con preguntas por hacer. Antes, lo pendiente se perdía en cinco caminos; ahora Franco
// responde primero lo que le preguntaron, completo, y después lo retoma con el botón «Seguir con las preguntas»: una sola vez por pregunta,
// nunca en un turno con su propia pregunta, sus botones o su campo, y nunca si la persona dijo que no. Un caso por camino (RG-01 a RG-05),
// la variante tocando «No tengo» y los que no deben retomar (RG-06 a RG-09). Corre con turnos de verdad (`decidir`), sin modelo.
//   · RG-01 (camino A): aporte pendiente · «Muéstrame en metro Manquehue» (no le alcanza) → escribe «no tengo deudas» → «ok».
//   · RG-01b (camino A'): igual, tocando «No tengo».
//   · RG-02 (camino B): aporte pendiente · «Muéstrame en Ñuñoa» (le alcanza) → «muéstrame los 3».
//   · RG-03 (camino C): aporte pendiente · «¿hasta cuánto me alcanza?» → «sí» → «muéstrame los 3».
//   · RG-04 (camino D): financiamiento pendiente · «¿Cuánto cobras?» → «Muéstrame en Ñuñoa» → «muéstrame los 3».
//   · RG-05 (camino E): deudas pendiente · «Muéstrame en Ñuñoa» → toca «Muéstrame los 3».
//   · RG-06: dice que no al dato (financiamiento · «no») → nunca lo retoma.
//   · RG-07: deja pasar el retome y vuelve a cambiar de tema → no insiste, ni en ese turno ni después.
//   · RG-08: una comparación de dos comunas en medio → no retoma sobre la comparación.
//   · RG-09: contesta el retome escribiendo el dato → el guion sigue con la pregunta que viene, en el mismo turno.
//   · RG-10: sin pie (dice «0» al pie) → el guion termina por el camino sin pie: no se retoma.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export const SIT_GUION_VUELVE = "El guion que vuelve";

export const CASOS_GUION_VUELVE: Caso[] = [
  { id: "RG-01", fuente: "pedido-fabrizio", texto: "(aporte pendiente) «Muéstrame en metro Manquehue» → «no tengo deudas» → «ok»", espera: { accion: "cualquiera" }, nota: "camino A: lo retoma con «Me quedan 3 preguntas…» y «Seguir con las preguntas», que pregunta el aporte" },
  { id: "RG-01b", fuente: "pedido-fabrizio", texto: "(aporte pendiente) «Muéstrame en metro Manquehue» → toca «No tengo» → «ok»", espera: { accion: "cualquiera" }, nota: "camino A': igual que RG-01" },
  { id: "RG-02", fuente: "pedido-fabrizio", texto: "(aporte pendiente) «Muéstrame en Ñuñoa» → «muéstrame los 3»", espera: { accion: "cualquiera" }, nota: "camino B: sus 3 y, después, «Seguir con las preguntas»" },
  { id: "RG-03", fuente: "pedido-fabrizio", texto: "(aporte pendiente) «¿hasta cuánto me alcanza?» → «sí» → «muéstrame los 3»", espera: { accion: "cualquiera" }, nota: "camino C: espera a que la respuesta no deje su propia pregunta" },
  { id: "RG-04", fuente: "pedido-fabrizio", texto: "(financiamiento pendiente) «¿Cuánto cobras?» → «Muéstrame en Ñuñoa» → «muéstrame los 3»", espera: { accion: "cualquiera" }, nota: "camino D: ignoró el botón del tema y pidió un lugar; lo retoma tras sus 3" },
  { id: "RG-05", fuente: "pedido-fabrizio", texto: "(deudas pendiente) «Muéstrame en Ñuñoa» → toca «Muéstrame los 3»", espera: { accion: "cualquiera" }, nota: "camino E: un botón de la respuesta; lo retoma tras sus 3" },
  { id: "RG-06", fuente: "pedido-fabrizio", texto: "(financiamiento pendiente) «no» → «Muéstrame en Ñuñoa» → «muéstrame los 3»", espera: { accion: "cualquiera" }, nota: "dijo que no: nunca lo retoma" },
  { id: "RG-07", fuente: "pedido-fabrizio", texto: "(aporte pendiente) «Muéstrame en Ñuñoa» → «muéstrame los 3» → «¿y en Providencia?» → «muéstrame los 3»", espera: { accion: "cualquiera" }, nota: "lo retoma una vez; si la persona cambia de tema, no insiste" },
  { id: "RG-08", fuente: "pedido-fabrizio", texto: "(aporte pendiente) «Muéstrame en Ñuñoa» → «compara Ñuñoa con Providencia» → «¿y cuál rinde más?»", espera: { accion: "cualquiera" }, nota: "nunca en medio de una comparación" },
  { id: "RG-10", fuente: "pedido-fabrizio", texto: "(pie pendiente) «0» → «Muéstrame en Ñuñoa» → «ok» → «gracias»", espera: { accion: "cualquiera" }, nota: "sin pie el guion termina: no se retoma" },
  { id: "RG-09", fuente: "pedido-fabrizio", texto: "(aporte pendiente) «Muéstrame en Ñuñoa» → «muéstrame los 3» → «$100.000»", espera: { accion: "cualquiera" }, nota: "contesta el retome escribiendo: el guion sigue con el financiamiento" },
];
