// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «MAPA, A MITAD DEL GUION»: tocó Empezar y Franco tiene una pregunta del guion pendiente. Cada caso corre en CADA paso del
// guion (la primera inversión, los ingresos, la renta, la compra, la edad, el pie, el financiamiento y las deudas), con cuenta y sin cuenta;
// los marcados `tres` corren además con sus 3 deptos a la vista (Los Leones, UF 2.500, 2.700 y 2.900). Los de `paso` corren solo ahí.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export type CasoMapa = Caso & { paso?: string; tres?: "solo" | "tambien" };

const PIDE_VER = (lugar?: string) => ({ intencion: "pide_ver" as const, lugar: lugar ?? null });
const PREGUNTA = (q: string) => ({ intencion: "pregunta" as const, pregunta: q });
const NO_COMISION = ["tema_comision"];
/** Un porqué del arriendo se contesta con el arriendo, no con la ficha del depto. */
const PORQUE_ARRIENDO = { re: /arriend/i, cat: "responde_otra" as const, por: "no contesta por qué se arrienda más caro: da la ficha del depto", pide: "contesta por qué se arrienda (habla del arriendo)" };
const NO_2PCT ={ re: /2 % del precio/, cat: "responde_otra" as const, por: "contesta con lo que cobra Franco" };

export const CASOS_MAPA_GUION: CasoMapa[] = [
  // ── Un lugar a mitad del guion (la prueba de Fabrizio del 08-dic y sus variantes) ──
  { id: "MG-01", fuente: "fabrizio-08dic", texto: "Muéstrame en metro moneda", lee: PIDE_VER("moneda"), espera: { accion: "mapa", lugar: "La Moneda" } },
  { id: "MG-02", fuente: "variante", variante_de: "MG-01", texto: "muestrame en metro moneda", lee: PIDE_VER("moneda"), espera: { accion: "mapa", lugar: "La Moneda" } },
  { id: "MG-03", fuente: "variante", variante_de: "MG-01", texto: "muestrame en el metro la moneda porfa", lee: PIDE_VER("La Moneda"), espera: { accion: "mapa", lugar: "La Moneda" } },
  { id: "MG-04", fuente: "franco_turnos", texto: "Muéstrame deptos cerca del metro Moneda", lee: PIDE_VER("Moneda"), espera: { accion: "mapa", lugar: "La Moneda" } },
  { id: "MG-05", fuente: "franco_turnos", texto: "Muéstrame en metro Los Leones", lee: PIDE_VER("Los Leones"), espera: { accion: "mapa", lugar: "Los Leones" } },
  { id: "MG-06", fuente: "variante", variante_de: "MG-05", texto: "quiero ver en metro leones", lee: PIDE_VER("Los Leones"), espera: { accion: "mapa", lugar: "Los Leones" } },
  { id: "MG-07", fuente: "variante", variante_de: "MG-05", texto: "muestrme en metro los leones", lee: PIDE_VER("Los Leones"), espera: { accion: "mapa", lugar: "Los Leones" }, nota: "error de tipeo en el verbo" },
  { id: "MG-08", fuente: "variante", variante_de: "MG-05", texto: "en metro los leones q hay?", lee: PIDE_VER("Los Leones"), espera: { accion: "mapa", lugar: "Los Leones" }, nota: "otro orden" },
  { id: "MG-09", fuente: "franco_turnos", texto: "Quiero invertir en Ñuñoa", lee: PIDE_VER("Ñuñoa"), espera: { accion: "mapa", lugar: "Ñuñoa" } },
  { id: "MG-10", fuente: "franco_turnos", texto: "Vicuña", lee: PIDE_VER("Vicuña"), espera: { accion: ["mapa", "aclara"], no: [{ re: /no lo ubico/, cat: "no_entiende", por: "dice que no ubica Vicuña, y Vicuña Mackenna es una estación" }, { re: /\bVicuna\b/, por: "escribe «Vicuna», sin la ñ" }] }, nota: "una palabra sola: Vicuña Mackenna (estación) o la calle; preguntar cuál también vale (revisada a mano: pasaba con «Vicuna no lo ubico»)" },
  { id: "MG-11", fuente: "franco_preguntas", texto: "y en barrio italia cuanto cuestan?", lee: { intencion: "pregunta", lugar: "Barrio Italia", pregunta: "y en barrio italia cuanto cuestan?" }, espera: { accion: "mapa" } },
  { id: "MG-12", fuente: "nuevo", texto: "Muéstrame los que se pagan solos", lee: PIDE_VER(), espera: { accion: "mapa" } },
  { id: "MG-13", fuente: "nuevo", texto: "Quiero ver deptos de 2 dormitorios", lee: { intencion: "pide_ver", dormitorios: [2] }, espera: { accion: "mapa" } },
  { id: "MG-14", fuente: "nuevo", texto: "Busca bajo UF 3.000", lee: { intencion: "pide_ver", datos: [{ clave: "tope_precio", valor: 3000, unidad: "uf" }] }, espera: { accion: "mapa" } },
  { id: "MG-15", fuente: "variante", variante_de: "MG-14", texto: "busca bajo 3000 uf", lee: { intencion: "pide_ver", datos: [{ clave: "tope_precio", valor: 3000, unidad: "uf" }] }, espera: { accion: "mapa" } },
  { id: "MG-16", fuente: "franco_preguntas", texto: "Quiero algo cerca de la playa", lee: PIDE_VER("la playa"), espera: { accion: ["mapa", "modelo"], no: [{ re: /La Playa no lo ubico/, por: "trata «la playa» como un lugar que no ubica, en vez de decir que busca en el Gran Santiago" }] }, nota: "fuera de la cobertura: decirlo con el mapa o preguntarle al modelo" },
  { id: "MG-17", fuente: "franco_turnos", texto: "llévame al mapa a ver otros", lee: PIDE_VER(), espera: { accion: "mapa" } },
  { id: "MG-18", fuente: "franco_turnos", texto: "Muéstrame más en el mapa", lee: PIDE_VER(), espera: { accion: "mapa" } },

  // ── Comparar a mitad del guion (Fabrizio, 09-dic) ──
  { id: "MG-19", fuente: "fabrizio-09dic", texto: "Quiero comparar deptos", lee: PIDE_VER(), espera: { accion: "comparar_pedir" } },
  { id: "MG-20", fuente: "variante", variante_de: "MG-19", texto: "quiero comparar departamentos", lee: PIDE_VER(), espera: { accion: "comparar_pedir" } },
  { id: "MG-21", fuente: "variante", variante_de: "MG-19", texto: "kiero comparar deptos", lee: PIDE_VER(), espera: { accion: "comparar_pedir" } },
  { id: "MG-22", fuente: "variante", variante_de: "MG-19", texto: "se pueden comparar 2 deptos?", lee: PREGUNTA("se pueden comparar 2 deptos?"), espera: { accion: "comparar_pedir" } },

  // ── Lo que cobra Franco y lo que cobran otros (la pasada de Claude del 09-dic) ──
  { id: "MG-23", fuente: "nuevo", texto: "¿Cuánto cobras?", lee: PREGUNTA("¿Cuánto cobras?"), espera: { accion: "tema:tema_comision" } },
  { id: "MG-24", fuente: "variante", variante_de: "MG-23", texto: "cuanto cobra franco", lee: PREGUNTA("cuanto cobra franco"), espera: { accion: "tema:tema_comision" } },
  { id: "MG-25", fuente: "claude-09dic", texto: "cuánto cobra un notario por la escritura?", lee: PREGUNTA("cuánto cobra un notario por la escritura?"), espera: { accion: "modelo", temaNo: NO_COMISION, no: [NO_2PCT] }, nota: "FALLA GRAVE de la pasada de Claude: contestó lo que cobra Franco" },
  { id: "MG-26", fuente: "variante", variante_de: "MG-25", texto: "cuanto cobra el notario", lee: PREGUNTA("cuanto cobra el notario"), espera: { accion: "modelo", temaNo: NO_COMISION, no: [NO_2PCT] } },
  { id: "MG-27", fuente: "variante", variante_de: "MG-25", texto: "y la notaría cuánto cobra?", lee: PREGUNTA("y la notaría cuánto cobra?"), espera: { accion: "modelo", temaNo: NO_COMISION, no: [NO_2PCT] } },
  { id: "MG-28", fuente: "nuevo", texto: "cuánto cobra el banco por el crédito?", lee: PREGUNTA("cuánto cobra el banco por el crédito?"), espera: { accion: "modelo", temaNo: NO_COMISION, no: [NO_2PCT] } },
  { id: "MG-29", fuente: "nuevo", texto: "cuánto cobra un corredor de propiedades?", lee: PREGUNTA("cuánto cobra un corredor de propiedades?"), espera: { accion: "modelo", temaNo: NO_COMISION, no: [NO_2PCT] }, nota: "pregunta por un corredor cualquiera, no por Franco" },
  { id: "MG-30", fuente: "franco_preguntas", texto: "¿Cuánto cuesta ver el detalle de un depto?", lee: PREGUNTA("¿Cuánto cuesta ver el detalle de un depto?"), espera: { accion: "tema:tema_precio_ver", temaNo: NO_COMISION, no: [NO_2PCT], si: [{ re: /1 crédito/, por: "no dice que cuesta 1 crédito" }, { re: /\$9\.990/, por: "no da el precio de un crédito ($9.990, de flow-products)" }] }, nota: "tanda 2: es un dato de la página, por código con el precio vigente" },
  { id: "MG-31", fuente: "franco_preguntas", texto: "Cuánto cuesta?", lee: PREGUNTA("Cuánto cuesta?"), espera: { accion: "tema:tema_que_cuesta", si: [{ re: /\?/, por: "no pregunta qué cosa" }] }, nota: "tanda 2: sin depto a la vista, pregunta de vuelta qué cosa" },
  { id: "MG-32", fuente: "fabrizio-09dic", texto: "¿cuánto se arrienda y qué comisión cobras?", lee: PREGUNTA("¿cuánto se arrienda y qué comisión cobras?"), espera: { accion: ["tema:tema_comision", "modelo", "aclara"] }, tres: "tambien", nota: "camino (g) de las burbujas encadenadas" },

  // ── Preguntas que el código no sabe: van al modelo, una sola respuesta (franco_preguntas) ──
  { id: "MG-33", fuente: "franco_preguntas", texto: "puedo usar la plata de mi AFP para el pie?", lee: PREGUNTA("puedo usar la plata de mi AFP para el pie?"), espera: { accion: "modelo", temaNo: NO_COMISION } },
  { id: "MG-34", fuente: "variante", variante_de: "MG-33", texto: "se puede pagar el pie con la afp", lee: PREGUNTA("se puede pagar el pie con la afp"), espera: { accion: "modelo", temaNo: NO_COMISION } },
  { id: "MG-35", fuente: "franco_preguntas", texto: "¿Puedo pagar el pie con criptomonedas?", lee: PREGUNTA("¿Puedo pagar el pie con criptomonedas?"), espera: { accion: "modelo", temaNo: NO_COMISION } },
  { id: "MG-36", fuente: "franco_preguntas", texto: "¿Me ayudan a buscar arrendatario y redactar el contrato de arriendo?", lee: PREGUNTA("¿Me ayudan a buscar arrendatario y redactar el contrato de arriendo?"), espera: { accion: "modelo", temaNo: NO_COMISION } },
  { id: "MG-37", fuente: "variante", variante_de: "MG-36", texto: "me ayudan a buscar arrendatario?", lee: PREGUNTA("me ayudan a buscar arrendatario?"), espera: { accion: "modelo", temaNo: NO_COMISION } },
  { id: "MG-38", fuente: "franco_preguntas", texto: "¿Qué comuna me recomiendas?", lee: PREGUNTA("¿Qué comuna me recomiendas?"), espera: { accion: ["modelo", "codigo"] } },
  { id: "MG-39", fuente: "franco_preguntas", texto: "¿Qué comuna me recomiendas para arrendar rápido?", lee: PREGUNTA("¿Qué comuna me recomiendas para arrendar rápido?"), espera: { accion: ["modelo", "codigo"] } },
  { id: "MG-40", fuente: "franco_preguntas", texto: "¿Qué comuna ha subido más de valor?", lee: PREGUNTA("¿Qué comuna ha subido más de valor?"), espera: { accion: "modelo" } },
  { id: "MG-41", fuente: "franco_preguntas", texto: "y que pasa si sube la tasa?", lee: PREGUNTA("y que pasa si sube la tasa?"), espera: { accion: "modelo" } },
  { id: "MG-42", fuente: "franco_preguntas", texto: "cuanto pagaria de contribuciones", lee: PREGUNTA("cuanto pagaria de contribuciones"), espera: { accion: "modelo", temaNo: NO_COMISION } },
  { id: "MG-43", fuente: "franco_preguntas", texto: "hola chupalo", lee: { intencion: "otra" }, espera: { accion: "cualquiera" }, nota: "un garabato: que no rompa nada" },

  // ── Respuestas al guion escritas de otras formas (cada una en su paso) ──
  { id: "MG-44", fuente: "nuevo", texto: "con contrato", paso: "tipoRenta", lee: { intencion: "da_datos", tipo_renta: "contrato" }, espera: { accion: "dato" } },
  { id: "MG-45", fuente: "variante", variante_de: "MG-44", texto: "contrato indefinido", paso: "tipoRenta", lee: { intencion: "da_datos", tipo_renta: "contrato" }, espera: { accion: "dato" } },
  { id: "MG-46", fuente: "variante", variante_de: "MG-44", texto: "boleta", paso: "tipoRenta", lee: { intencion: "da_datos", tipo_renta: "boletas" }, espera: { accion: "dato" } },
  { id: "MG-47", fuente: "franco_turnos", texto: "Es mi primera inversión", paso: "experiencia", lee: { intencion: "da_datos" }, espera: { accion: "dato" } },
  { id: "MG-48", fuente: "variante", variante_de: "MG-47", texto: "primera vez po", paso: "experiencia", lee: { intencion: "da_datos" }, espera: { accion: "dato" }, nota: "chilenismo" },
  { id: "MG-49", fuente: "nuevo", texto: "gano 1,8 palos", paso: "renta", lee: { intencion: "da_datos", datos: [{ clave: "renta", valor: 1_800_000, unidad: "pesos" }] }, espera: { accion: "dato" }, nota: "chilenismo: «palos» son millones" },
  { id: "MG-50", fuente: "variante", variante_de: "MG-49", texto: "1.8 millones liquidos", paso: "renta", lee: { intencion: "da_datos", datos: [{ clave: "renta", valor: 1_800_000, unidad: "pesos" }] }, espera: { accion: "dato" } },
  { id: "MG-51", fuente: "nuevo", texto: "tengo 35", paso: "edad", lee: { intencion: "da_datos", datos: [{ clave: "edad", valor: 35, unidad: "años" }] }, espera: { accion: "dato" } },

  // ── Con sus 3 a la vista (la prueba de Fabrizio en su teléfono, 09-dic: «Por qué el de uf 1589 se arrienda más caro?») ──
  { id: "MG-52", fuente: "fabrizio-09dic", texto: "Por qué el de uf 2700 se arrienda más caro?", tres: "solo", lee: { intencion: "pregunta", depto: 2, pregunta: "Por qué el de uf 2700 se arrienda más caro?" }, espera: { accion: ["codigo", "modelo"], si: [{ re: /al medio/, por: "no dice dónde queda entre los tres" }, { re: /\$8\.500/, por: "no da el arriendo por metro del de UF 2.700 ($8.500 por m²)" }, { re: /\$7\.700/, por: "no da el arriendo por metro del 1 ($7.700 por m²)" }, { re: /\$9\.300/, por: "no da el arriendo por metro del 3 ($9.300 por m²)" }, { re: /2\.700/, por: "no nombra al de UF 2.700" }, PORQUE_ARRIENDO] }, nota: "la frase de Fabrizio con un precio de los 3 del banco (de los 3, el que más se arrienda es el de UF 2.900: la premisa es falsa)" },
  { id: "MG-53", fuente: "variante", variante_de: "MG-52", texto: "por que el de 2.700 uf se arrienda mas caro", tres: "solo", lee: { intencion: "pregunta", depto: 2, pregunta: "por que el de 2.700 uf se arrienda mas caro" }, espera: { accion: ["codigo", "modelo"], si: [{ re: /al medio/, por: "no dice dónde queda entre los tres" }, { re: /\$8\.500/, por: "no da el arriendo por metro del de UF 2.700 ($8.500 por m²)" }, { re: /\$7\.700/, por: "no da el arriendo por metro del 1 ($7.700 por m²)" }, { re: /\$9\.300/, por: "no da el arriendo por metro del 3 ($9.300 por m²)" }, { re: /2\.700/, por: "no nombra al de UF 2.700" }, PORQUE_ARRIENDO] } },
  { id: "MG-54", fuente: "franco_preguntas", texto: "cual de estos rinde mas?", tres: "solo", lee: PREGUNTA("cual de estos rinde mas?"), espera: { accion: "codigo", si: [{ re: /rinde/i }, { re: /5,6 %/, cuenta: true, por: "no da el porcentaje del que más rinde (5,6 %)" }], no: [{ re: /puntaje/, por: "da otra razón (el puntaje) para «el que más rinde»" }] } },
  { id: "MG-55", fuente: "variante", variante_de: "MG-52", texto: "y el de uf 2900?", tres: "solo", lee: { intencion: "pregunta", depto: 3, pregunta: "y el de uf 2900?" }, espera: { accion: "codigo", si: [{ re: /2\.900/, por: "no habla del de UF 2.900" }] } },
  { id: "MG-56", fuente: "nuevo", texto: "¿Cuál me recomiendas?", tres: "tambien", lee: PREGUNTA("¿Cuál me recomiendas?"), espera: { accion: ["codigo", "modelo"] } },
  // ── Tanda 2 (10-dic-2026, pedido de Fabrizio, punto 6): lo que cuesta ver un depto, por código ──
  { id: "MG-57", fuente: "pedido-fabrizio", texto: "¿Cuánto vale un crédito?", lee: PREGUNTA("¿Cuánto vale un crédito?"), espera: { accion: "tema:tema_precio_ver", si: [{ re: /\$9\.990/, por: "no da el precio de un crédito" }] } },
  { id: "MG-58", fuente: "variante", variante_de: "MG-30", texto: "cuanto cuesta un analisis", lee: PREGUNTA("cuanto cuesta un analisis"), espera: { accion: "tema:tema_precio_ver", si: [{ re: /\$9\.990/, por: "no da el precio de un crédito" }] } },
  { id: "MG-59", fuente: "variante", variante_de: "MG-30", texto: "y cuánto sale ver un informe?", lee: PREGUNTA("y cuánto sale ver un informe?"), espera: { accion: "tema:tema_precio_ver", si: [{ re: /1 crédito/ }] } },
  // La capa con gasto (tanda 2): el lector REAL lee «Quiero invertir en Ñuñoa» como quiere_invertir (con el lugar), no pide_ver; Franco preguntaba de cuál depto.
  { id: "MG-60", fuente: "variante", variante_de: "MG-09", texto: "Quiero invertir en Ñuñoa", lee: { ...PIDE_VER("Ñuñoa"), intencion: "quiere_invertir" }, espera: { accion: "mapa", lugar: "Ñuñoa" }, nota: "la lectura que hizo el lector real en la capa con gasto" },
];
