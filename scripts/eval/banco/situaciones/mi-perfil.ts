// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «MI PERFIL» (15-dic-2026; láminas 16, 16a y 16b, paso 4 del recorrido). Lo que ve la persona en Mi perfil de inversión, sin
// conversar, contra el universo del banco: el juez es la página como la arma el servidor (lib/asesoria/mi-perfil-armar.ts, desde el
// paso 6, láminas 22 a 22e, 18-dic-2026) y sus textos (mi-perfil-pagina.ts), y en MP-01 y MP-03 también lo que Franco contesta de verdad a
// «¿hasta cuánto me alcanza?» con esa fila sembrada.
//   · MP-01: a medias, como la deja la conversación nueva (sin aporte ni tipo de perfil) → entra con el tope de Franco y cuántos convienen
//     dentro; la fila «Si el arriendo no cubre, pones» dice «Falta».
//   · MP-02: completo, con aporte → la fila dice «Hasta $110.000» y la línea de los 3 lo repite; ninguno de los 3 pide poner más que eso.
//   · MP-03: con preaprobación aprobada y vigente → el tope es el de topeConAprobada (lo mismo que guarda la conversación), sin «Para
//     afinar», y el camino queda en el paso 4.
//   · MP-04: un pie que no alcanza para el más barato que conviene → «Hoy todavía no te alcanza», con el precio desde (el mínimo de los que
//     convienen a 30 años).
//   · MP-05: un pie que deja el tope en ~75 % del más barato → los caminos de «Qué te falta» llegan, y el del pie pide lo justo.
//   · MP-06: el aporte desde la página → entero, de $0 al tope técnico de $5.000.000 (paso 6, 18-dic-2026; antes $300.000).
// AFINAR (paso 5, lámina 16b, 15-dic-2026; filas desde el paso 6): las tres, con las cuentas de la página y la conversación de verdad en los dos sentidos.
//   · MP-07: sin afinar → tres filas con «Agregar» y su línea neutra (qué dato es y para qué sirve); ninguna promete «baja» o «sube».
//   · MP-08: deudas que no cambian el tope (lo limita el pie) → «Tu tope no cambia: lo que limita es tu pie, no tu renta»; Franco, después de la página, da el mismo tope.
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
  { id: "MP-02", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con todo, y pondría $110.000 al mes)", espera: { accion: "cualquiera" }, nota: "la fila dice «Hasta $110.000»; los 3 dentro de eso y la línea de los 3 lo dice (paso 6, 18-dic-2026)" },
  { id: "MP-03", fuente: "pedido-fabrizio", texto: "(abre Mi perfil con una preaprobación aprobada y vigente)", espera: { accion: "cualquiera" }, nota: "el tope de la preaprobación, el mismo del guardado; sin «Para afinar»; los pasos 1 a 3 con visto" },
  { id: "MP-04", fuente: "pedido-fabrizio", texto: "(abre Mi perfil y su pie no alcanza a ningún depto que conviene)", espera: { accion: "cualquiera" }, nota: "«Hoy todavía no te alcanza», con el precio desde el que parten los que convienen; sin los 3 (paso 6, 22e)" },
  { id: "MP-05", fuente: "pedido-fabrizio", texto: "(mira «Qué te falta» cuando todavía no le alcanza)", espera: { accion: "cualquiera" }, nota: "cada camino llega de verdad al precio; el del pie, por la misma regla del tope y sin pedir de más (paso 6, 22e; «Lo que mejora tu resultado» salió)" },
  { id: "MP-06", fuente: "pedido-fabrizio", texto: "(agrega lo que pondría al mes desde la página)", espera: { accion: "cualquiera" }, nota: "entero, hasta el tope técnico de $5.000.000; más no se guarda" },
  { id: "MP-07", fuente: "pedido-fabrizio", texto: "(mira «Afinar mi perfil» sin haber afinado nada)", espera: { accion: "cualquiera" }, nota: "tres tarjetas con la línea neutra; ninguna promete" },
  { id: "MP-08", fuente: "pedido-fabrizio", texto: "(afina sus deudas, $250.000, y su tope lo limita el pie)", espera: { accion: "cualquiera" }, nota: "«Tu tope no cambia»; Franco da el mismo tope" },
  { id: "MP-09", fuente: "pedido-fabrizio", texto: "(con Franco abierto, afina en la página sus deudas, $500.000, y vuelve a preguntarle hasta cuánto le alcanza)", espera: { accion: "cualquiera" }, nota: "«Tu tope baja de UF X a UF Y»; Franco dice esa cifra y su guardado no pisa las deudas" },
  { id: "MP-10", fuente: "pedido-fabrizio", texto: "(le dice a Franco que complementa renta con $1.000.000 con contrato; después marca «Compro solo» en la página)", espera: { accion: "cualquiera" }, nota: "la página lo dice y «Tu tope sube de UF X a UF Y»; «Compro solo» lo borra y Franco lo sabe" },
  { id: "MP-11", fuente: "pedido-fabrizio", texto: "(le dice a Franco que tiene 54 años)", espera: { accion: "cualquiera" }, nota: "«Tu edad · 54 años», «Tu tope baja de UF X a UF Y», crédito a 20 años" },
  { id: "MP-12", fuente: "pedido-fabrizio", texto: "(en el chat, a «¿cuánto pondrías al mes como máximo?», escribe $80.000)", espera: { accion: "cualquiera" }, nota: "la fila guarda $80.000, sale de los pendientes, la página dice «Hasta $80.000» y el chat sembrado no lo vuelve a preguntar" },
  { id: "MP-13", fuente: "pedido-fabrizio", texto: "(en el chat toca «Nada: que se pague solo»)", espera: { accion: "cualquiera" }, nota: "$0 es un dato: «Nada: que se pague solo» en la página, no «Falta»" },
  { id: "MP-14", fuente: "pedido-fabrizio", texto: "(dice en el chat que pondría hasta $100.000 al mes, «Me da igual» dónde, y pide los 3)", espera: { accion: "cualquiera" }, nota: "los 3 del chat son los mismos de Mi perfil y ninguno exige poner más que el aporte; si ninguno calza, Franco lo dice (19-dic-2026)" },
  { id: "MP-15", fuente: "pedido-fabrizio", texto: "(«Me da igual» dónde y pide los 3, en un universo donde un depto es de fiar sobre todo el universo y no sobre lo que le alcanza)", espera: { accion: "cualquiera" }, nota: "los 3 del chat se eligen sobre todo el universo, como Mi perfil, no sobre lo que muestra el mapa (19-dic-2026)" },
];
