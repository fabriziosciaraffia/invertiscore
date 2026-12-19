// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «LO QUE HARÍA FRANCO» (lámina 23, parte A, 19-dic-2026). La recomendación de Mi perfil y la del chat a «¿qué harías tú?»
// contra el universo del banco: la misma persona recibe la misma frase y las mismas razones en los dos lados, cada razón con su dato, y
// cuando nada separa no se inventa. El juez es código: la página como la arma el servidor (mi-perfil-armar.ts) y el chat de verdad
// (decidir.ts), sembrado con la misma fila y con las comunas que la ruta pone en el contexto.
//   · LH-01: busca en Ñuñoa, Las Condes y Santiago y pondría $110.000 → la frase y sus razones, iguales en Mi perfil y en el chat.
//   · LH-02: «¿por dónde parto?», donde convenga → no recomienda una comuna: la línea informativa, «Elegir dónde buscar» y Franco pregunta
//     dónde (revisión de Claude, 19-dic-2026).
//   · LH-05: Ñuñoa, con pocos → la segunda forma: sumar la vecina de precio parecido (Macul), nunca la grande de otro precio (Santiago).
//   · LH-03: nada separa (una comuna, una tipología, todos calzan con su aporte) → sin bloque en Mi perfil; Franco lo dice sin inventar.
//   · LH-04: sin datos → Franco pide primero lo que falta para el tope; no recomienda nada.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export const SIT_HARIA = "Lo que haría Franco";

export const CASOS_HARIA: Caso[] = [
  { id: "LH-01", fuente: "pedido-fabrizio", texto: "¿qué harías tú?", espera: { accion: "cualquiera" }, nota: "busca en Ñuñoa, Las Condes y Santiago y pondría $110.000: la misma frase y las mismas razones en Mi perfil y en el chat, cada razón con su dato" },
  { id: "LH-02", fuente: "pedido-fabrizio", texto: "¿por dónde parto?", espera: { accion: "cualquiera" }, nota: "donde convenga: no recomienda una comuna por rinde; la línea informativa con las que más rinden, «Elegir dónde buscar» y Franco pregunta dónde" },
  { id: "LH-03", fuente: "pedido-fabrizio", texto: "¿qué harías tú en mi lugar?", espera: { accion: "cualquiera" }, nota: "nada separa: Mi perfil sin el bloque y Franco lo dice sin inventar una recomendación" },
  { id: "LH-04", fuente: "pedido-fabrizio", texto: "¿qué harías tú?", espera: { accion: "cualquiera" }, nota: "sin datos: Franco pide primero lo que falta para saber hasta cuánto le alcanza; no recomienda nada" },
  { id: "LH-05", fuente: "pedido-fabrizio", texto: "¿qué harías tú?", espera: { accion: "cualquiera" }, nota: "Ñuñoa con pocos que convienen: recomienda sumar la vecina de precio por m² parecido (Macul) y no la grande de otro precio (Santiago), con cuántos hay y cuántos pasan a ser, igual en Mi perfil y en el chat" },
];
