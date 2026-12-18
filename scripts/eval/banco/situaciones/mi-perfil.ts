// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «MI PERFIL» (15-dic-2026; láminas 16, 16a y 16b, paso 4 del recorrido). Lo que ve la persona en Mi perfil de inversión, sin
// conversar, contra el universo del banco: el juez son las cuentas de la página (lib/asesoria/mi-perfil-cuentas.ts) y sus textos
// (mi-perfil-pagina.ts), y en MP-01 y MP-03 también lo que Franco contesta de verdad a «¿hasta cuánto me alcanza?» con esa fila sembrada.
//   · MP-01: a medias, como la deja la conversación nueva (sin aporte ni tipo de perfil) → entra; el tope de la página es el de Franco;
//     el chip «Pondrías al mes» dice «Agregar».
//   · MP-02: completo, con aporte → «Pondrías $110.000»; los 3 no le piden poner más que eso; el ejemplo caro lo compara con lo que pone.
//   · MP-03: con preaprobación aprobada y vigente → el tope es el de topeConAprobada (lo mismo que guarda la conversación) y la razón lo dice.
//   · MP-04: sin deptos que calcen (tope bajo el más barato) → «Hoy no hay deptos que calcen con tu perfil.», cero dentro y un solo botón.
//   · MP-05: «Lo que mejora tu resultado» con un pie libre de la conversación (UF 963) → UF 100 más pasa por la misma regla del tope.
//   · MP-06: el aporte desde la página → entero, de $0 al tope técnico de $5.000.000 (paso 6, 18-dic-2026; antes $300.000).
// AFINAR (paso 5, lámina 16b, 15-dic-2026): las tres tarjetas, con las cuentas de la página y la conversación de verdad en los dos sentidos.
//   · MP-07: sin afinar → tres tarjetas con su línea neutra (qué dato es y para qué sirve); ninguna promete «baja» o «sube».
//   · MP-08: deudas que no cambian el tope (lo limita el pie) → «Tu tope no cambia»; Franco, después de la página, da el mismo tope.
//   · MP-09: deudas que lo bajan, afinadas en la PÁGINA con la conversación ya abierta → «Tu tope baja de UF X a UF Y»; en su turno siguiente
//     Franco da esa misma cifra, y el guardado de la conversación no vuelve a poner las deudas de antes.
//   · MP-10: complementar renta dicho a FRANCO (el guion de verdad) → la página dice «$1.000.000 con contrato» y «Tu tope sube de UF X a UF Y»;
//     después «Compro solo» en la página borra la segunda renta y Franco lo sabe.
//   · MP-11: la edad dicha a FRANCO (54 años) → la página dice «Tu edad · 54 años», «Tu tope baja de UF X a UF Y» y el crédito a 20 años.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export const SIT_MI_PERFIL = "Mi perfil";

export const CASOS_MI_PERFIL: Caso[] = [
  { id: "MP-01", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con el perfil a medias que dejó la conversación)", espera: { accion: "cualquiera" }, nota: "entra; el tope es el mismo que dice Franco, de inmediato y sin preguntar si compra solo; «Pondrías al mes · Agregar»" },
  { id: "MP-02", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con todo, y pondría $110.000 al mes)", espera: { accion: "cualquiera" }, nota: "«Pondrías $110.000»; los 3 dentro de eso; el caro comparado con lo que pone" },
  { id: "MP-03", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con una preaprobación aprobada y vigente)", espera: { accion: "cualquiera" }, nota: "el tope de la preaprobación, el mismo del guardado; la razón lo dice" },
  { id: "MP-04", fuente: "pedido-fabrizio", texto: "(abre Mi perfil y ningún depto calza con su tope)", espera: { accion: "cualquiera" }, nota: "«Hoy no hay deptos que calcen con tu perfil.»; cero dentro" },
  { id: "MP-05", fuente: "pedido-fabrizio", texto: "(mira «Lo que mejora tu resultado» con el pie que dijo en la conversación)", espera: { accion: "cualquiera" }, nota: "UF 100 más de pie por la misma regla del tope; los deptos que suma" },
  { id: "MP-06", fuente: "pedido-fabrizio", texto: "(agrega lo que pondría al mes desde la página)", espera: { accion: "cualquiera" }, nota: "entero, hasta el tope técnico de $5.000.000; más no se guarda" },
  { id: "MP-07", fuente: "pedido-fabrizio", texto: "(mira «Afinar mi perfil» sin haber afinado nada)", espera: { accion: "cualquiera" }, nota: "tres tarjetas con la línea neutra; ninguna promete" },
  { id: "MP-08", fuente: "pedido-fabrizio", texto: "(afina sus deudas, $250.000, y su tope lo limita el pie)", espera: { accion: "cualquiera" }, nota: "«Tu tope no cambia»; Franco da el mismo tope" },
  { id: "MP-09", fuente: "pedido-fabrizio", texto: "(con Franco abierto, afina en la página sus deudas, $500.000, y vuelve a preguntarle hasta cuánto le alcanza)", espera: { accion: "cualquiera" }, nota: "«Tu tope baja de UF X a UF Y»; Franco dice esa cifra y su guardado no pisa las deudas" },
  { id: "MP-10", fuente: "pedido-fabrizio", texto: "(le dice a Franco que complementa renta con $1.000.000 con contrato; después marca «Compro solo» en la página)", espera: { accion: "cualquiera" }, nota: "la página lo dice y «Tu tope sube de UF X a UF Y»; «Compro solo» lo borra y Franco lo sabe" },
  { id: "MP-11", fuente: "pedido-fabrizio", texto: "(le dice a Franco que tiene 54 años)", espera: { accion: "cualquiera" }, nota: "«Tu edad · 54 años», «Tu tope baja de UF X a UF Y», crédito a 20 años" },
];
