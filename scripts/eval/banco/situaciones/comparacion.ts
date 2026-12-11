// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «COMPARACIÓN ABIERTA»: la persona abrió la comparación en el mapa (con el guion pendiente detrás) y pregunta. Los deptos son
// fijos, del banco, no de la noche: el ejemplo de Fabrizio (UF 3.691 de 58 m² contra UF 3.201 de 30 m²) y un tercero para la de tres.
//   A · Metro Ñuble        · 2 dorm · 58 m² · UF 3.691 · arriendo $806.200, dicho $806.000 ($13.900 por m²; UF 64 por m²) · rinde 6,3 % · −$95.000
//   B · Metro Irarrázaval  · 1 dorm · 30 m² · UF 3.201 · arriendo $603.000 ($20.100 por m²; UF 107 por m²) · rinde 5,4 % · −$180.000
//   C · Metro Santa Isabel · 1 dorm · 41 m² · UF 2.650 · arriendo $520.000 ($12.700 por m²; UF 65 por m²) · rinde 5,9 % · −$120.000
// Cada caso dice en qué comparación corre: la de dos (A y B), la de tres, en renta corta o con pie 30 %.
// ─────────────────────────────────────────────────────────────────────────────
import type { DeptoCmpMapa } from "../../../../src/lib/explorar/comparar-mapa";
import type { Caso, Chequeo } from "../caso";

export const ID_A = "aaaaaaaa-1111-4111-8111-111111111111", ID_B = "bbbbbbbb-2222-4222-8222-222222222222", ID_C = "cccccccc-3333-4333-8333-333333333333";
export const COL_A: DeptoCmpMapa = { avisoId: ID_A, nombre: "Metro Ñuble", dormitorios: 2, m2: 58, banos: 1, precioUF: 3691, arriendo: 806_200, rindePct: 6.3, flujo: -95_000, clase: "comprar", score: 74 };
export const COL_B: DeptoCmpMapa = { avisoId: ID_B, nombre: "Metro Irarrázaval", dormitorios: 1, m2: 30, banos: 1, precioUF: 3201, arriendo: 603_000, rindePct: 5.4, flujo: -180_000, clase: "ajustar", score: 58, convieneDesdeUF: 2950 };
export const COL_C: DeptoCmpMapa = { avisoId: ID_C, nombre: "Metro Santa Isabel", dormitorios: 1, m2: 41, banos: 1, precioUF: 2650, arriendo: 520_000, rindePct: 5.9, flujo: -120_000, clase: "ajustar", score: 63, convieneDesdeUF: 2500 };

export type Variante = "dos" | "tres" | "str" | "pie30" | "div2" | "div3" | "pos" | "e_v2" | "e_r2" | "e_m2" | "e_v3" | "e_r3" | "e_m3";
export type CasoCmp = Caso & { en: Variante[] };

const PREG = (q: string) => ({ intencion: "pregunta" as const, pregunta: q });
const A_NOMBRE: Chequeo = { re: /Ñuble/, por: "no nombra al de Metro Ñuble" };
const B_NOMBRE: Chequeo = { re: /Irarr[aá]zaval|UF 3\.201/, por: "no nombra al de Metro Irarrázaval (UF 3.201)" };
const C_NOMBRE: Chequeo = { re: /Santa Isabel|UF 2\.650/, por: "no nombra al de Metro Santa Isabel (UF 2.650)" };
// El pedido de Fabrizio para los porqués: el valor por metro, en una sola frase (arriendo en pesos, precio en UF).
const POR_M2_ARRIENDO: Chequeo[] = [
  { re: /58 m²/, por: "no dice los 58 m²" }, { re: /30 m²/, por: "no dice los 30 m²" },
  { re: /\$13\.900/, por: "no dice el arriendo por metro del grande ($13.900 por m²)" }, { re: /\$20\.100/, por: "no dice el arriendo por metro del chico ($20.100 por m²)" },
];
const POR_M2_PRECIO: Chequeo[] = [
  { re: /UF 107/, por: "no dice el precio por metro del de UF 3.201 (UF 107 por m²)" }, { re: /UF 64/, por: "no dice el precio por metro del otro (UF 64 por m²)" },
];
const NO_AL_REVES_RINDE: Chequeo = { re: /no rinde m[aá]s/, cat: "al_reves", por: "contesta «no rinde más» a una pregunta por el que rinde MENOS" };
// Una pregunta por el que rinde MENOS se contesta sobre ese: empezar explicando por qué el otro rinde más es leerla al revés.
const SUJETO_B: Chequeo = { re: /^(El de Metro Irarr[aá]zaval|El de UF 3\.201)/, cat: "al_reves", por: "explica por qué el OTRO rinde más, en vez del que rinde menos", pide: "empieza por el que rinde menos" };
const NO_COMISION = ["tema_comision"];
// TANDA 2 (10-dic-2026, pedido de Fabrizio). Punto 3: «¿Cuál me conviene?» nombra al que gana en las tres cosas (lo que dice Franco del
// precio, lo que rinde y lo que pones al mes) con esas razones, o dice en qué gana cada uno si están divididos; nunca «dice Comprar».
const NO_DICE_COMPRAR: Chequeo = { re: /dice Comprar/i, por: "dice «dice Comprar» (se dice «conviene al precio publicado»)" };
const GANA_A: Chequeo[] = [
  { re: /^Te conviene el de Metro Ñuble/, por: "no nombra al que gana en las tres", pide: "empieza nombrando al que gana en las tres (el de Metro Ñuble)" },
  { re: /conviene al precio publicado/, por: "no da la razón del precio («conviene al precio publicado»)" },
  { re: /rinde 6,3 %/, por: "no da lo que rinde (6,3 %)" },
  { re: /pones \$95\.000/, por: "no da lo que pones al mes ($95.000)" },
];
const NO_FUERZA: Chequeo = { re: /Te conviene/, por: "fuerza un ganador en una comparación dividida" };
const NINGUNO: Chequeo = { re: /Ninguno gana/, por: "dice «Ninguno gana en todo» con un empate que no cuenta en contra" };
const DIVIDIDOS: Chequeo = { re: /^Ninguno gana en todo/, por: "no dice que están divididos", pide: "empieza diciendo que ninguno gana en todo" };
// Punto 4: «deja» solo con el flujo positivo; con todos poniendo plata, «En el que pones menos al mes es…».
const NO_DEJA: Chequeo = { re: /\bdeja\b/, por: "dice «deja» con todos los flujos negativos" };

export const CASOS_COMPARACION: CasoCmp[] = [
  // ── ¿Cuál me conviene? ──
  { id: "CP-01", fuente: "franco_turnos", en: ["dos", "tres"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] } },
  { id: "CP-02", fuente: "variante", variante_de: "CP-01", en: ["dos"], texto: "cual me conviene", lee: PREG("cual me conviene"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] } },
  { id: "CP-03", fuente: "franco_turnos", en: ["dos"], texto: "Cuál es más atractivo para invertir?", lee: PREG("Cuál es más atractivo para invertir?"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] } },
  { id: "CP-04", fuente: "franco_turnos", en: ["dos"], texto: "cuál es mejor para invertir?", lee: PREG("cuál es mejor para invertir?"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] } },
  { id: "CP-05", fuente: "franco_turnos", en: ["dos"], texto: "Y cuál es el mejor?", lee: PREG("Y cuál es el mejor?"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] } },
  { id: "CP-06", fuente: "variante", variante_de: "CP-01", en: ["dos"], texto: "cual compro", lee: PREG("cual compro"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] } },
  { id: "CP-07", fuente: "variante", variante_de: "CP-01", en: ["dos"], texto: "con cual me quedo?", lee: PREG("con cual me quedo?"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] } },
  { id: "CP-08", fuente: "variante", variante_de: "CP-01", en: ["dos"], texto: "cual me combiene", lee: PREG("cual me combiene"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] }, nota: "error de tipeo" },
  { id: "CP-09", fuente: "variante", variante_de: "CP-01", en: ["dos"], texto: "oye y cuál de los dos te tinca más?", lee: PREG("oye y cuál de los dos te tinca más?"), espera: { accion: "cmp", cmp: "conviene", si: GANA_A, no: [NO_DICE_COMPRAR] }, nota: "chilenismo" },

  // ── El más barato, el que rinde más, el que deja más; y al revés ──
  { id: "CP-10", fuente: "franco_turnos", en: ["dos"], texto: "¿Y el más barato?", lee: PREG("¿Y el más barato?"), espera: { accion: "cmp", cmp: "barato", si: [B_NOMBRE] } },
  { id: "CP-11", fuente: "variante", variante_de: "CP-10", en: ["dos"], texto: "cual sale mas barato", lee: PREG("cual sale mas barato"), espera: { accion: "cmp", cmp: "barato", si: [B_NOMBRE] } },
  { id: "CP-12", fuente: "variante", variante_de: "CP-10", en: ["dos"], texto: "¿cuál es el más caro?", lee: PREG("¿cuál es el más caro?"), espera: { accion: "cmp", si: [A_NOMBRE], no: [{ re: /m[aá]s barato es/, cat: "al_reves", por: "contesta el más barato a una pregunta por el más caro" }] }, nota: "invertida" },
  { id: "CP-13", fuente: "franco_turnos", en: ["dos"], texto: "¿Cuál rinde más?", lee: PREG("¿Cuál rinde más?"), espera: { accion: "cmp", cmp: "rinde", si: [A_NOMBRE] } },
  { id: "CP-14", fuente: "franco_turnos", en: ["dos"], texto: "¿Cuál de estos rinde más?", lee: PREG("¿Cuál de estos rinde más?"), espera: { accion: "cmp", cmp: "rinde", si: [A_NOMBRE] } },
  { id: "CP-15", fuente: "variante", variante_de: "CP-13", en: ["dos"], texto: "cual rinde menos", lee: PREG("cual rinde menos"), espera: { accion: "cmp", si: [B_NOMBRE, { re: /5,4 %/, cat: "responde_otra", por: "no dice cuánto rinde el que rinde menos (5,4 %): contesta otra cosa", pide: "dice cuánto rinde el que rinde menos (5,4 %)" }], no: [{ re: /rinde m[aá]s es/, cat: "al_reves", por: "contesta el que rinde más a una pregunta por el que rinde menos" }] }, nota: "invertida (revisada a mano: pasaba con la frase de quién gana, que nombra al de Irarrázaval de pasada)" },
  { id: "CP-16", fuente: "franco_turnos", en: ["dos"], texto: "¿Cuál deja más al mes?", lee: PREG("¿Cuál deja más al mes?"), espera: { accion: "cmp", cmp: "flujo", si: [A_NOMBRE, { re: /^En el que pones menos al mes es el de Metro Ñuble/, por: "no dice «En el que pones menos al mes es…»" }], no: [NO_DEJA] } },
  { id: "CP-17", fuente: "variante", variante_de: "CP-16", en: ["dos"], texto: "en cual pongo menos plata al mes", lee: PREG("en cual pongo menos plata al mes"), espera: { accion: "cmp", cmp: "flujo", si: [A_NOMBRE, { re: /^En el que pones menos al mes es el de Metro Ñuble/, por: "no dice «En el que pones menos al mes es…»" }], no: [NO_DEJA] } },
  { id: "CP-18", fuente: "variante", variante_de: "CP-16", en: ["dos"], texto: "cual me deja menos al mes", lee: PREG("cual me deja menos al mes"), espera: { accion: "cmp", si: [B_NOMBRE, { re: /^En el que pones más al mes es el de Metro Irarr[aá]zaval/, por: "no dice «En el que pones más al mes es…»" }], no: [NO_DEJA, { re: /pones menos al mes es/, cat: "al_reves", por: "contesta el que pone menos a una pregunta por el que deja menos" }] } },

  // ── «¿y ese?», «¿y el otro?» ──
  { id: "CP-19", fuente: "franco_turnos", en: ["dos"], antes: ["¿Y el más barato?"], texto: "¿y ese?", lee: PREG("¿y ese?"), espera: { accion: "cmp", cmp: "ese", si: [B_NOMBRE] } },
  { id: "CP-20", fuente: "franco_turnos", en: ["dos"], antes: ["¿Y el más barato?"], texto: "¿y el otro?", lee: PREG("¿y el otro?"), espera: { accion: "cmp", cmp: "otro", si: [A_NOMBRE] } },

  // ── Los porqués del arriendo, con el valor por metro (pasada de Claude y pedido de Fabrizio, 09-dic) ──
  { id: "CP-21", fuente: "claude-09dic", en: ["dos"], texto: "Por qué el de uf 3691 se arrienda más caro?", lee: PREG("Por qué el de uf 3691 se arrienda más caro?"), espera: { accion: "cmp", cmp: "por_arriendo", si: POR_M2_ARRIENDO }, nota: "funcionó en la pasada de Claude; ahora se le pide el valor por metro" },
  { id: "CP-22", fuente: "variante", variante_de: "CP-21", en: ["dos"], texto: "por que el de 3691 se arrienda mas caro", lee: PREG("por que el de 3691 se arrienda mas caro"), espera: { accion: "cmp", cmp: "por_arriendo", si: POR_M2_ARRIENDO } },
  { id: "CP-23", fuente: "pedido-fabrizio", en: ["dos"], texto: "¿Por qué se arrienda más caro?", lee: PREG("¿Por qué se arrienda más caro?"), espera: { accion: "cmp", cmp: "por_arriendo", si: POR_M2_ARRIENDO } },
  { id: "CP-24", fuente: "variante", variante_de: "CP-23", en: ["dos"], texto: "porque se arrienda mas caro el de ñuble", lee: PREG("porque se arrienda mas caro el de ñuble"), espera: { accion: "cmp", cmp: "por_arriendo", si: POR_M2_ARRIENDO } },
  { id: "CP-25", fuente: "variante", variante_de: "CP-23", en: ["dos"], texto: "por qué el de 3.201 se arrienda más barato?", lee: PREG("por qué el de 3.201 se arrienda más barato?"), espera: { accion: "cmp", si: [{ re: /30 m²/ }], no: [{ re: /no se arrienda m[aá]s/, cat: "al_reves", por: "contesta «no se arrienda más» a una pregunta por el que se arrienda MÁS BARATO" }] }, nota: "invertida" },

  // ── Los porqués del rinde (la falla de la pasada de Claude: lo leyó al revés) ──
  { id: "CP-26", fuente: "claude-09dic", en: ["dos"], texto: "y por qué el de 3.201 rinde menos?", lee: PREG("y por qué el de 3.201 rinde menos?"), espera: { accion: "cmp", no: [NO_AL_REVES_RINDE], si: POR_M2_PRECIO }, nota: "FALLA de la pasada de Claude: «El de UF 3.201 no rinde más: 5,4 % al año contra 6,3 %.»" },
  { id: "CP-27", fuente: "pedido-fabrizio", en: ["dos"], texto: "¿Por qué rinde menos?", lee: PREG("¿Por qué rinde menos?"), espera: { accion: "cmp", no: [NO_AL_REVES_RINDE], si: [SUJETO_B, B_NOMBRE, ...POR_M2_PRECIO] } },
  { id: "CP-28", fuente: "variante", variante_de: "CP-26", en: ["dos"], texto: "xq rinde menos el de irarrazaval", lee: PREG("xq rinde menos el de irarrazaval"), espera: { accion: "cmp", no: [NO_AL_REVES_RINDE], si: [SUJETO_B, B_NOMBRE, ...POR_M2_PRECIO] }, nota: "chilenismo «xq» y sin tildes" },
  { id: "CP-29", fuente: "variante", variante_de: "CP-26", en: ["dos"], texto: "el de uf 3201 por que rinde menos", lee: PREG("el de uf 3201 por que rinde menos"), espera: { accion: "cmp", no: [NO_AL_REVES_RINDE], si: POR_M2_PRECIO }, nota: "otro orden" },
  { id: "CP-30", fuente: "franco_turnos", en: ["dos"], texto: "¿por qué rinde más?", lee: PREG("¿por qué rinde más?"), espera: { accion: "cmp", cmp: "por_rinde", si: [A_NOMBRE], no: [{ re: /no rinde m[aá]s/, cat: "al_reves" }] } },

  // ── Un depto por su precio (agregado a la cuarta prueba, punto 8) ──
  { id: "CP-31", fuente: "franco_turnos", en: ["dos"], texto: "¿y el de 3.201 uf?", lee: PREG("¿y el de 3.201 uf?"), espera: { accion: "cmp", si: [{ re: /UF 3\.201/ }] }, nota: "como «¿y el de 1.150 uf?»" },
  { id: "CP-32", fuente: "variante", variante_de: "CP-31", en: ["dos"], texto: "y el de 3201", lee: PREG("y el de 3201"), espera: { accion: "cmp", si: [{ re: /UF 3\.201/ }] } },
  { id: "CP-33", fuente: "variante", variante_de: "CP-31", en: ["dos"], texto: "el de uf 3.200?", lee: PREG("el de uf 3.200?"), espera: { accion: "cmp", si: [{ re: /UF 3\.201/ }] }, nota: "redondeado: dentro del margen" },
  { id: "CP-34", fuente: "nuevo", en: ["dos"], texto: "y el de 2.000 uf?", lee: PREG("y el de 2.000 uf?"), espera: { accion: "cmp", si: [{ re: /no hay uno de UF 2\.000/ }] }, nota: "un precio que no está" },
  { id: "CP-35", fuente: "nuevo", en: ["dos"], texto: "por qué el de 3691 es más caro?", lee: PREG("por qué el de 3691 es más caro?"), espera: { accion: "cmp", si: [{ re: /58 m²/, por: "no dice que es más grande (58 m²)" }] } },

  // ── Un depto por su nombre ──
  { id: "CP-36", fuente: "nuevo", en: ["dos"], texto: "cuanto se arrienda el de ñuble", lee: PREG("cuanto se arrienda el de ñuble"), espera: { accion: "cmp", si: [{ re: /\$806\.000/ }] }, nota: "tanda 3 (punto D): el arriendo a miles, como en la tarjeta (antes pedía $806.200)" },
  { id: "CP-37", fuente: "nuevo", en: ["dos"], texto: "cuánto pongo al mes en el de irarrázaval?", lee: PREG("cuánto pongo al mes en el de irarrázaval?"), espera: { accion: "cmp", si: [{ re: /\$180\.000/ }] } },
  { id: "CP-38", fuente: "franco_turnos", en: ["dos"], texto: "¿Y el de Irarrázaval qué tal es?", lee: PREG("¿Y el de Irarrázaval qué tal es?"), espera: { accion: "cmp", si: [{ re: /UF 3\.201/ }] }, nota: "como «¿Y el de Inés de Suárez qué tal es?»" },

  // ── Lo demás con la comparación abierta ──
  { id: "CP-39", fuente: "claude-09dic", en: ["dos"], texto: "cuánto cobra un notario por la escritura?", lee: PREG("cuánto cobra un notario por la escritura?"), espera: { accion: "modelo", temaNo: NO_COMISION, no: [{ re: /2 % del precio/, cat: "responde_otra" }] }, nota: "FALLA GRAVE de la pasada de Claude" },
  { id: "CP-40", fuente: "nuevo", en: ["dos"], texto: "¿cuánto cobras?", lee: PREG("¿cuánto cobras?"), espera: { accion: "tema:tema_comision" } },
  { id: "CP-41", fuente: "franco_turnos", en: ["dos"], texto: "¿Cuál es el mayor riesgo?", lee: PREG("¿Cuál es el mayor riesgo?"), espera: { accion: ["modelo", "cmp"] }, nota: "un juicio: el modelo hoy no recibe la comparación (ver el documento)" },
  { id: "CP-42", fuente: "franco_turnos", en: ["dos"], texto: "¿Por qué dice COMPRAR?", lee: PREG("¿Por qué dice COMPRAR?"), espera: { accion: "cmp", si: [A_NOMBRE, { re: /74 de 100/, por: "no da la nota (74 de 100)" }, { re: /desde 70/, por: "no dice desde qué nota es Comprar" }, { re: /pie 20 %/, por: "no dice con qué pie" }], no: [NO_DICE_COMPRAR] }, nota: "tanda 2: las razones están en el mapa (la nota y el veredicto), así que va por código" },
  { id: "CP-43", fuente: "franco_turnos", en: ["dos"], texto: "Quiero comparar deptos", lee: { intencion: "pide_ver" }, espera: { accion: "comparar_sumar", si: [{ re: /Toca otro depto/, por: "no pide tocar otro depto" }] }, nota: "tanda 2: con una comparación abierta, suma un depto a esa (no parte de cero)" },
  { id: "CP-44", fuente: "franco_turnos", en: ["dos"], texto: "Compáralo con otro", lee: { intencion: "pide_ver" }, espera: { accion: "comparar_sumar", si: [{ re: /Toca otro depto/, por: "no pide tocar otro depto" }] }, nota: "tanda 2: con una comparación abierta, suma un depto a esa (no parte de cero)" },

  // ── La de tres ──
  { id: "CP-45", fuente: "nuevo", en: ["tres"], texto: "¿Y el más barato?", lee: PREG("¿Y el más barato?"), espera: { accion: "cmp", cmp: "barato", si: [C_NOMBRE] } },
  { id: "CP-46", fuente: "nuevo", en: ["tres"], texto: "cual rinde mas de los tres", lee: PREG("cual rinde mas de los tres"), espera: { accion: "cmp", cmp: "rinde", si: [A_NOMBRE] } },
  { id: "CP-47", fuente: "nuevo", en: ["tres"], texto: "¿y el de 2.650?", lee: PREG("¿y el de 2.650?"), espera: { accion: "cmp", si: [C_NOMBRE] } },
  { id: "CP-48", fuente: "pedido-fabrizio", en: ["tres"], texto: "¿Por qué se arrienda más caro?", lee: PREG("¿Por qué se arrienda más caro?"), espera: { accion: "cmp", cmp: "por_arriendo", si: [...POR_M2_ARRIENDO, { re: /\$12\.700/, por: "no dice el arriendo por metro del tercero ($12.700 por m²)" }] } },
  { id: "CP-49", fuente: "pedido-fabrizio", en: ["tres"], texto: "¿Por qué rinde menos?", lee: PREG("¿Por qué rinde menos?"), espera: { accion: "cmp", no: [NO_AL_REVES_RINDE], si: [SUJETO_B, B_NOMBRE, { re: /UF 107/ }] } },
  { id: "CP-50", fuente: "nuevo", en: ["tres"], antes: ["¿Y el más barato?"], texto: "¿y el otro?", lee: PREG("¿y el otro?"), espera: { accion: ["cmp", "aclara"] }, nota: "con tres, «el otro» son dos: los describe o pregunta cuál" },

  // ── Renta corta y otro pie (cuarta prueba, puntos 4 y 5) ──
  { id: "CP-51", fuente: "fabrizio-09dic", en: ["str"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [DIVIDIDOS, { re: /el de Metro Ñuble conviene al precio publicado/, por: "no dice en qué gana el de Metro Ñuble" }, { re: /el de Metro Irarr[aá]zaval rinde más/, por: "no dice en qué gana el de Metro Irarrázaval" }, { re: /El ingreso se estima por zona/ }], no: [NO_FUERZA, NO_DICE_COMPRAR] } },
  { id: "CP-52", fuente: "nuevo", en: ["str"], texto: "¿Por qué gana más?", lee: PREG("¿Por qué gana más?"), espera: { accion: "cmp", cmp: "por_arriendo", si: [{ re: /ingreso/ }], no: [{ re: /se estima[^]*se estima/, por: "dice dos veces que el ingreso se estima por zona" }] }, nota: "revisada a mano: pasaba repitiendo la línea de la zona" },
  { id: "CP-53", fuente: "fabrizio-09dic", en: ["pie30"], texto: "¿Cuál deja más al mes?", lee: PREG("¿Cuál deja más al mes?"), espera: { accion: "cmp", cmp: "flujo", si: [{ re: /\$\d/ }, { re: /^En el que pones menos al mes es el de Metro Ñuble/, por: "no dice «En el que pones menos al mes es…»" }], no: [NO_DEJA, { re: /—|No tengo lo que queda/, por: "«al mes» sin cifra con pie 30 %" }] } },
  // ── Tanda 2 (10-dic-2026, pedido de Fabrizio) ──
  // Punto 3: divididos, de dos y de tres, y en renta corta con su línea del ingreso por zona.
  { id: "CP-60", fuente: "pedido-fabrizio", en: ["div2"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [DIVIDIDOS, { re: /el de Metro Ñuble conviene al precio publicado/, por: "no dice en qué gana el de Metro Ñuble" }, { re: /el de Metro Irarr[aá]zaval rinde más \(6,1 % contra 5,5 %\)/, por: "no dice que el de Metro Irarrázaval rinde más, con las cifras" }, { re: /pones menos al mes \(\$90\.000 contra \$150\.000\)/, por: "no dice que en el de Metro Irarrázaval pones menos, con las cifras" }], no: [NO_FUERZA, NO_DICE_COMPRAR] } },
  { id: "CP-61", fuente: "variante", variante_de: "CP-60", en: ["div2"], texto: "cual es mejor para invertir", lee: PREG("cual es mejor para invertir"), espera: { accion: "cmp", cmp: "conviene", si: [DIVIDIDOS], no: [NO_FUERZA, NO_DICE_COMPRAR] } },
  { id: "CP-62", fuente: "pedido-fabrizio", en: ["div3"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [DIVIDIDOS, { re: /el de Metro Ñuble conviene al precio publicado/, por: "no dice en qué gana el de Metro Ñuble" }, { re: /el de Metro Irarr[aá]zaval rinde más/, por: "no dice que el de Metro Irarrázaval rinde más" }, { re: /el de Metro Santa Isabel[^.;]*pones menos al mes/, por: "no dice que en el de Metro Santa Isabel pones menos" }], no: [NO_FUERZA, NO_DICE_COMPRAR] } },
  { id: "CP-63", fuente: "variante", variante_de: "CP-62", en: ["div3"], texto: "con cual me quedo de los tres", lee: PREG("con cual me quedo de los tres"), espera: { accion: "cmp", cmp: "conviene", si: [DIVIDIDOS], no: [NO_FUERZA, NO_DICE_COMPRAR] } },
  { id: "CP-64", fuente: "variante", variante_de: "CP-51", en: ["str"], texto: "cual compro", lee: PREG("cual compro"), espera: { accion: "cmp", cmp: "conviene", si: [DIVIDIDOS, { re: /El ingreso se estima por zona/ }], no: [NO_FUERZA, NO_DICE_COMPRAR] } },
  // Punto 4: con uno que deja plata, «deja» va; y el que deja menos con pie 30 %.
  { id: "CP-65", fuente: "pedido-fabrizio", en: ["pos"], texto: "¿Cuál deja más al mes?", lee: PREG("¿Cuál deja más al mes?"), espera: { accion: "cmp", cmp: "flujo", si: [{ re: /^El que más te deja al mes es el de Metro Ñuble/, por: "no dice «El que más te deja al mes es…»" }, { re: /\$25\.000/, por: "no da lo que deja ($25.000)" }, { re: /pones \$180\.000/, por: "no dice que en el otro pones $180.000" }] } },
  { id: "CP-66", fuente: "pedido-fabrizio", en: ["pie30"], texto: "¿Cuál deja menos al mes?", lee: PREG("¿Cuál deja menos al mes?"), espera: { accion: "cmp", cmp: "flujo_menos", si: [B_NOMBRE, { re: /^En el que pones más al mes es el de Metro Irarr[aá]zaval/, por: "no dice «En el que pones más al mes es…»" }], no: [NO_DEJA] } },
  // Punto 5: sumar a la comparación abierta; con tres, lo dice; de cero solo si lo pide.
  { id: "CP-67", fuente: "pedido-fabrizio", en: ["tres"], texto: "Compáralo con otro", lee: { intencion: "pide_ver" }, espera: { accion: "codigo", si: [{ re: /ya (tienes|hay) tres/i, por: "no dice que ya hay tres en la comparación" }], no: [{ re: /Toca (el primer|otro) depto/, por: "pide tocar otro depto con tres ya comparados" }] } },
  { id: "CP-68", fuente: "pedido-fabrizio", en: ["dos"], texto: "Quiero hacer otra comparación", lee: { intencion: "pide_ver" }, espera: { accion: "comparar_pedir", si: [{ re: /Toca el primer depto/ }] } },
  { id: "CP-69", fuente: "variante", variante_de: "CP-68", en: ["dos"], texto: "quiero comparar otros deptos, empezar de nuevo", lee: { intencion: "pide_ver" }, espera: { accion: "comparar_pedir", si: [{ re: /Toca el primer depto/ }] } },
  { id: "CP-70", fuente: "variante", variante_de: "CP-44", en: ["dos"], texto: "agrega otro depto a la comparación", lee: { intencion: "pide_ver" }, espera: { accion: "comparar_sumar", si: [{ re: /Toca otro depto/ }] } },
  // ── Tanda 3 (punto A1): un empate no cuenta en contra. Si uno gana en todo lo que es distinto, Franco lo nombra. ──
  { id: "CP-71", fuente: "pedido-fabrizio", en: ["e_v2"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [{ re: /^Los dos convienen al precio publicado; te conviene el de Metro Ñuble/, por: "no dice «Los dos convienen al precio publicado; te conviene el de Metro Ñuble…»" }, { re: /porque/, por: "no dice por qué" }], no: [NINGUNO] }, nota: "la de La Moneda que vio Claude en Chrome: los dos Comprar, uno rinde más y pide menos al mes" },
  { id: "CP-72", fuente: "pedido-fabrizio", en: ["e_r2"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [{ re: /^Te conviene el de Metro Ñuble/, por: "no nombra al que gana en todo lo distinto" }], no: [NINGUNO, { re: /rinde más/, por: "dice que rinde más con el rinde empatado" }] } },
  { id: "CP-73", fuente: "pedido-fabrizio", en: ["e_m2"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [{ re: /^Te conviene el de Metro Ñuble/, por: "no nombra al que gana en todo lo distinto" }], no: [NINGUNO, { re: /(pones|deja) (menos|más)|menos al mes/, por: "dice que uno pide menos al mes con el mes empatado" }] } },
  { id: "CP-74", fuente: "pedido-fabrizio", en: ["e_v3"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [{ re: /^Los tres convienen al precio publicado; te conviene el de Metro Ñuble/, por: "no dice «Los tres convienen al precio publicado; te conviene el de Metro Ñuble…»" }], no: [NINGUNO] } },
  { id: "CP-75", fuente: "pedido-fabrizio", en: ["e_r3"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [{ re: /^Te conviene el de Metro Ñuble/, por: "no nombra al que gana en todo lo distinto" }], no: [NINGUNO] } },
  { id: "CP-76", fuente: "pedido-fabrizio", en: ["e_m3"], texto: "¿Cuál me conviene?", lee: PREG("¿Cuál me conviene?"), espera: { accion: "cmp", cmp: "conviene", si: [{ re: /^Te conviene el de Metro Ñuble/, por: "no nombra al que gana en todo lo distinto" }], no: [NINGUNO] } },
  { id: "CP-77", fuente: "variante", variante_de: "CP-71", en: ["e_v2"], texto: "cual de los dos es mejor?", lee: PREG("cual de los dos es mejor?"), espera: { accion: "cmp", cmp: "conviene", si: [{ re: /te conviene el de Metro Ñuble/ }], no: [NINGUNO] } },
  // El mayor riesgo con la comparación abierta: además de lo general, en cuál de los dos pone más al mes (va al modelo en la comparación; «pide» no, regla de vocabulario del 11-dic-2026).
  { id: "CP-78", fuente: "pedido-fabrizio", en: ["dos"], texto: "¿Cuál es el mayor riesgo?", lee: PREG("¿Cuál es el mayor riesgo?"), espera: { accion: "modelo", alModelo: [{ re: /más pones al mes: el de Metro Irarr[aá]zaval/, por: "el modelo no recibe en cuál pone más al mes" }] } },
];
