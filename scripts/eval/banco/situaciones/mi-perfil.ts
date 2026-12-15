// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «MI PERFIL» (17-dic-2026; láminas 16, 16a y 16b, paso 4 del recorrido). Lo que ve la persona en Mi perfil de inversión, sin
// conversar, contra el universo del banco: el juez son las cuentas de la página (lib/asesoria/mi-perfil-cuentas.ts) y sus textos
// (mi-perfil-pagina.ts), y en MP-01 y MP-03 también lo que Franco contesta de verdad a «¿hasta cuánto me alcanza?» con esa fila sembrada.
//   · MP-01: a medias, como la deja la conversación nueva (sin aporte ni tipo de perfil) → entra; el tope de la página es el de Franco;
//     el chip «Pondrías al mes» dice «Agregar».
//   · MP-02: completo, con aporte → «Pondrías $110.000»; los 3 no le piden poner más que eso; el ejemplo caro lo compara con lo que pone.
//   · MP-03: con preaprobación aprobada y vigente → el tope es el de topeConAprobada (lo mismo que guarda la conversación) y la razón lo dice.
//   · MP-04: sin deptos que calcen (tope bajo el más barato) → «Hoy no hay deptos que calcen con tu perfil.», cero dentro y un solo botón.
//   · MP-05: «Lo que mejora tu resultado» con un pie libre de la conversación (UF 963) → UF 100 más pasa por la misma regla del tope.
//   · MP-06: el aporte desde la página → de $0 a $300.000, entero; $300.001 no se guarda.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export const SIT_MI_PERFIL = "Mi perfil";

export const CASOS_MI_PERFIL: Caso[] = [
  { id: "MP-01", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con el perfil a medias que dejó la conversación)", espera: { accion: "cualquiera" }, nota: "entra; el tope es el mismo que dice Franco, de inmediato y sin preguntar si compra solo; «Pondrías al mes · Agregar»" },
  { id: "MP-02", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con todo, y pondría $110.000 al mes)", espera: { accion: "cualquiera" }, nota: "«Pondrías $110.000»; los 3 dentro de eso; el caro comparado con lo que pone" },
  { id: "MP-03", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con una preaprobación aprobada y vigente)", espera: { accion: "cualquiera" }, nota: "el tope de la preaprobación, el mismo del guardado; la razón lo dice" },
  { id: "MP-04", fuente: "pedido-fabrizio", texto: "(abre Mi perfil y ningún depto calza con su tope)", espera: { accion: "cualquiera" }, nota: "«Hoy no hay deptos que calcen con tu perfil.»; cero dentro" },
  { id: "MP-05", fuente: "pedido-fabrizio", texto: "(mira «Lo que mejora tu resultado» con el pie que dijo en la conversación)", espera: { accion: "cualquiera" }, nota: "UF 100 más de pie por la misma regla del tope; los deptos que suma" },
  { id: "MP-06", fuente: "pedido-fabrizio", texto: "(agrega lo que pondría al mes desde la página)", espera: { accion: "cualquiera" }, nota: "de $0 a $300.000, entero; más no se guarda" },
];
