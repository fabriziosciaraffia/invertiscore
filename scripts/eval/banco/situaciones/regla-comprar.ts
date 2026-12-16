// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «COMPARACIÓN ABIERTA CON LA REGLA DE COMPRAR» (tanda 4, 14-dic-2026; diseño §F, «Casos nuevos del banco»). Por código, sin el
// modelo: corre en el QUICK dentro del tier REGLA-COMPRAR §11 (la parte del modelo, en la corrida pagada que decide Fabrizio). Los deptos son
// los de la comparación de siempre (situaciones/comparacion.ts) con lo que la noche guarda para la regla:
//   A · Metro Ñuble        · Comprar      · gana 5,8 % al año si sube 1 % · pones $95.000
//   B · Metro Irarrázaval  · Ajustar      · tendría que subir 1,6 %, lo esperable en su comuna 0,9 % · conviene desde UF 2.950
//   C · Metro Santa Isabel · No conviene  · un Ajustar con más de 15 % de rebaja (tendría que subir 2,4 %)
//   D · Metro Franklin     · No conviene  · tendría que subir 4,3 %
//   E · Padre Hurtado      · Ajustar      · su comuna sin ventas reales del SII: «supongo 1 %» (Franco en primera persona)
//   F · Metro Ñuble (bis)  · Comprar      · el mismo con nota 86 en vez de 72: «¿cuál me conviene?» no mira la nota
// «¿Cuál me conviene?» ELIGE (corrección A1, 14-dic-2026): niveles distintos (RC-07), mismo nivel (RC-06) y ninguno conviene (RC-10, RC-11).
// La tabla usa el pie y el plazo de la tarjeta de comparación (corrección A2): RC-08 a 30 años y RC-09 con la vista a 20 años.
// ─────────────────────────────────────────────────────────────────────────────
import type { DeptoCmpMapa, ReglaCmp } from "../../../../src/lib/explorar/comparar-mapa";
import { COL_A, COL_B, COL_C } from "./comparacion";

const r = (x: Partial<ReglaCmp>): ReglaCmp => ({ tirG1: null, gEmpate: null, gEsperable: 0.85, frenoConDato: true, sobre15: false, ...x });
/** Lo que la tabla muestra, calculado con el pie y el plazo de la vista (los de la tarjeta). */
export const GAN_30 = { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 9.29, g3: 14.35, g5: 18.55 } };
export const GAN_20 = { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 8.61, g3: 13.2, g5: 17.1 } };

export const R_A: DeptoCmpMapa = { ...COL_A, score: null, regla: r({ tirG1: 5.79, gEmpate: 0.2, ganancias: GAN_30 }) };
export const R_B: DeptoCmpMapa = { ...COL_B, score: null, regla: r({ tirG1: 4.1, gEmpate: 1.6 }) };
export const R_C: DeptoCmpMapa = { ...COL_C, score: null, clase: "no", convieneDesdeUF: undefined, regla: r({ tirG1: 3.2, gEmpate: 2.4, sobre15: true }) };
export const R_D: DeptoCmpMapa = { avisoId: "dddddddd-4444-4444-8444-444444444444", nombre: "Metro Franklin", dormitorios: 2, m2: 50, banos: 1, precioUF: 3400, arriendo: 560_000, rindePct: 4.9, flujo: -260_000, clase: "no", score: null, regla: r({ tirG1: 2.1, gEmpate: 4.3 }) };
export const R_E: DeptoCmpMapa = { avisoId: "eeeeeeee-5555-4555-8555-555555555555", nombre: "Padre Hurtado", dormitorios: 2, m2: 52, banos: 1, precioUF: 2300, arriendo: 430_000, rindePct: 6.0, flujo: -70_000, clase: "ajustar", score: null, convieneDesdeUF: 2210, regla: r({ tirG1: 4.4, gEmpate: 1.4, gEsperable: 1, frenoConDato: false }) };
/** Dos Comprar: con la nota de hoy el de nota 86 ganaría; con la regla gana con el que pones menos al mes (el de nota 72). */
export const R_F72: DeptoCmpMapa = { ...R_A, score: null, flujo: -60_000 };
export const R_F86: DeptoCmpMapa = { ...R_A, avisoId: "ffffffff-6666-4666-8666-666666666666", nombre: "Metro Los Leones", score: null, flujo: -140_000 };
export const NOTAS_F = { [R_F72.avisoId]: 72, [R_F86.avisoId]: 86 } as const;
/** EL MARGEN EN EL ARRIENDO (15-dic-2026): G y H son Comprar sin el margen y Ajustar con él («conviene por poco»); a H le sobra plata al mes
 *  (el caso de Las Condes de la FASE 0); I convenía sin el margen y con él tendría que bajar más de 15 %. */
export const R_G: DeptoCmpMapa = { avisoId: "99999999-7777-4777-8777-777777777777", nombre: "Metro Zapadores", dormitorios: 2, m2: 55, banos: 2, precioUF: 7491, arriendo: 1_150_000, rindePct: 4.4, flujo: -420_000, clase: "ajustar", score: null, convieneDesdeUF: 7300, rebajaPct: 2.5, regla: r({ tirG1: 4.9, gEmpate: 1.1, gEsperable: 1, nivelSinMargen: "Comprar" }) };
export const R_H: DeptoCmpMapa = { avisoId: "88888888-8888-4888-8888-888888888888", nombre: "Metro Manquehue", dormitorios: 3, m2: 120, banos: 3, precioUF: 16781, arriendo: 3_616_000, rindePct: 6.5, flujo: 169_544, clase: "ajustar", score: null, convieneDesdeUF: 16345, rebajaPct: 2.6, regla: r({ tirG1: 5.2, gEmpate: 1.31, gEsperable: 1, nivelSinMargen: "Comprar" }) };
export const R_I: DeptoCmpMapa = { avisoId: "77777777-9999-4999-8999-999999999999", nombre: "Metro Rojas Magallanes", dormitorios: 2, m2: 50, banos: 1, precioUF: 2900, arriendo: 470_000, rindePct: 5.0, flujo: -150_000, clase: "no", score: null, regla: r({ tirG1: 3.6, gEmpate: 2.2, sobre15: true, nivelSinMargen: "Ajustar" }) };

export interface CasoRegla { id: string; cols: DeptoCmpMapa[]; texto: string; si: RegExp[]; no: RegExp[]; tabla?: boolean; nota?: string; cond?: { pie: number; plazo: number } }
const SIN_NOTA = [/\bnota\b/i, /\bpuntaje\b/i, /de 100\b/, /\bpiden?\b/];

export const CASOS_REGLA: CasoRegla[] = [
  { id: "RC-01", cols: [R_A, R_B], texto: "¿por qué conviene el de Ñuble?", si: [/^El de Metro Ñuble conviene al precio publicado porque deja ganancia aunque el depto suba poco de valor: 5,8 % al año si sube solo 1 %\.$/], no: SIN_NOTA, nota: "Comprar: cita la ganancia con 1 %, sin la nota" },
  { id: "RC-02", cols: [R_A, R_B], texto: "¿Por qué no conviene el de Irarrázaval?", si: [/tendría que subir 1,6 % al año, y en esta comuna lo esperable es 0,9 %/, /Conviene desde UF 2\.950\./], no: SIN_NOTA, nota: "Ajustar con precio objetivo" },
  { id: "RC-03", cols: [R_A, R_C], texto: "¿por qué no llega el de Santa Isabel?", si: [/tendría que subir 2,4 % al año/, /Ni con 15 % menos llega\./], no: [...SIN_NOTA, /Conviene desde/], nota: "Ajustar con rebaja sobre 15 %: no inventa un precio" },
  { id: "RC-04", cols: [R_A, R_D], texto: "por que no conviene el de Franklin", si: [/^El de Metro Franklin no conviene a ese precio: para convenir, el depto tendría que subir 4,3 % al año, y en esta comuna lo esperable es 0,9 %\.$/], no: SIN_NOTA, nota: "No conviene: el g de empate contra lo esperable" },
  { id: "RC-05", cols: [R_A, R_E], texto: "¿por qué no conviene el de Padre Hurtado?", si: [/tendría que subir 1,4 % al año; supongo 1 % al año, porque no tengo ventas reales de esta comuna\./], no: [...SIN_NOTA, /lo esperable es/], nota: "Comuna sin el dato del SII" },
  { id: "RC-06", cols: [R_F72, R_F86], texto: "¿Cuál me conviene?", si: [/^Los dos convienen al precio publicado\. Te conviene el de Metro Ñuble, con el que pones menos al mes: \$60\.000, contra \$140\.000 en el de Metro Los Leones\.$/], no: [...SIN_NOTA, /Te conviene el de Metro Los Leones/], nota: "Dos Comprar: elige por lo que se pone al mes, no por la nota (86 contra 72)" },
  { id: "RC-07", cols: [R_A, R_B], texto: "¿Cuál me conviene?", si: [/^Te conviene el de Metro Ñuble: conviene al precio publicado\. El de Metro Irarrázaval, solo desde UF 2\.950\.$/], no: SIN_NOTA, nota: "Niveles distintos: elige primero, después por qué" },
  { id: "RC-08", cols: [R_A, R_B], texto: "muéstrame las ganancias", si: [], no: [], tabla: true, cond: { pie: 20, plazo: 30 }, nota: "La tabla, con la condición de la tarjeta (30 años)" },
  { id: "RC-09", cols: [{ ...R_A, flujo: -131_000, regla: { ...R_A.regla!, ganancias: GAN_20 } }, R_B], texto: "¿cuánto gana si sube de valor?", si: [], no: [], tabla: true, cond: { pie: 20, plazo: 20 }, nota: "La tabla, con la vista a 20 años" },
  { id: "RC-10", cols: [R_B, R_E], texto: "¿Cuál me conviene?", si: [/^Ninguno de los dos conviene al precio publicado: el de Metro Irarrázaval, solo desde UF 2\.950, y el de Padre Hurtado, solo desde UF 2\.210\.$/], no: [...SIN_NOTA, /Te conviene/], nota: "Ninguno conviene al precio publicado: no elige a la fuerza" },
  { id: "RC-11", cols: [R_C, R_D], texto: "cual me conviene", si: [/^Ninguno de los dos conviene a su precio, ni con 15 % menos\.$/], no: [...SIN_NOTA, /Te conviene/], nota: "Ninguno conviene ni con rebaja" },
  { id: "RC-12", cols: [R_A, R_D], texto: "¿cuál me conviene más?", si: [/^Te conviene el de Metro Ñuble: conviene al precio publicado\. El de Metro Franklin no conviene a ese precio\.$/], no: SIN_NOTA, nota: "Comprar contra No conviene" },
  { id: "RC-13", cols: [R_A, R_G], texto: "¿por qué no conviene el de Zapadores?", si: [/^El de Metro Zapadores conviene por poco: si el arriendo sale algo más bajo, deja de convenir\. Con holgura, conviene desde UF 7\.300\.$/], no: [...SIN_NOTA, /10 %/, /margen/i, /asesor[ií]a/i], nota: "El margen: conviene por poco, con su precio con holgura" },
  { id: "RC-14", cols: [R_A, R_H], texto: "¿por qué no conviene el de Manquehue si me sobra plata?", si: [/^Con el de Metro Manquehue te sobran \$170\.000 al mes, pero conviene por poco: si el arriendo sale algo más bajo, deja de convenir\. Con holgura, conviene desde UF 16\.345\.$/], no: [...SIN_NOTA, /10 %/, /margen/i], nota: "El margen: le sobra plata y queda en Ajustar" },
  { id: "RC-15", cols: [R_A, R_I], texto: "¿por qué no conviene el de Rojas Magallanes?", si: [/tendría que subir 2,2 % al año/, /Para convenir con holgura, el precio tendría que bajar más de 15 %\.$/], no: [...SIN_NOTA, /Conviene desde/, /Ni con 15 % menos/], nota: "El margen: convenía sin él y con él pasa del 15 %" },
];

// ── FRANCO DENTRO DEL DEPTO CON LA REGLA (tanda 7, 15-dic-2026, decisión de Fabrizio) ────────────────────────────────────────────────
// En el informe (o en Mis deptos con su informe) creado con la regla, Franco lee el NIVEL y lo dice con «conviene»; el Franco Score es de su
// crédito y lo da solo si la persona pregunta por eso. Por código (dudas-codigo.ts › respuestaConviene, responder.ts › respuestaPuntaje):
// corre en el QUICK, en el tier REGLA-COMPRAR §19.
export interface CasoDeptoRegla { id: string; pregunta: "conviene" | "puntaje" | "plusvalia"; regla: { frase: string; score: number | null; piePct: number; plazo: number; esperable?: string }; si: RegExp[]; no: RegExp[]; nota: string }
const SIN_NIVEL_VERBO = [/\bdice (comprar|ajustar|ajusta supuestos|buscar otr[oa])\b/i, /\bpasa a (comprar|ajustar)\b/i];
export const CASOS_DEPTO_REGLA: CasoDeptoRegla[] = [
  { id: "RD-01", pregunta: "conviene", regla: { frase: "conviene", score: 74, piePct: 20, plazo: 30 }, si: [/^El informe dice que conviene\./], no: [...SIN_NOTA, ...SIN_NIVEL_VERBO], nota: "Comprar: «conviene», sin el puntaje" },
  { id: "RD-02", pregunta: "conviene", regla: { frase: "conviene desde UF 3.680", score: 61, piePct: 20, plazo: 30 }, si: [/^El informe dice que conviene desde UF 3\.680\./], no: [...SIN_NOTA, ...SIN_NIVEL_VERBO], nota: "Ajustar: el precio desde el que conviene" },
  { id: "RD-03", pregunta: "conviene", regla: { frase: "conviene por poco", score: 70, piePct: 20, plazo: 30 }, si: [/^El informe dice que conviene por poco\./], no: [...SIN_NOTA, ...SIN_NIVEL_VERBO], nota: "Por poco" },
  { id: "RD-04", pregunta: "conviene", regla: { frase: "no conviene", score: 48, piePct: 20, plazo: 30 }, si: [/^El informe dice que no conviene\./], no: [...SIN_NOTA, ...SIN_NIVEL_VERBO], nota: "No conviene" },
  { id: "RD-05", pregunta: "puntaje", regla: { frase: "conviene desde UF 3.680", score: 61, piePct: 20, plazo: 30 }, si: [/^Con tu crédito, pie 20 % a 30 años, el Franco Score es 61 de 100\.$/], no: [], nota: "Pregunta el puntaje: lo da, como de su crédito" },
  // LA VALORIZACIÓN HISTÓRICA (16-dic-2026, decisión de Fabrizio): con la regla, la plusvalía se responde con lo esperable en la comuna y que
  // es una estimación conservadora; ni lo que la comuna viene subiendo ni el 3 % como contraste, ni de dónde sale lo esperable. Corre en §23.
  { id: "RD-07", pregunta: "plusvalia", regla: { frase: "conviene desde UF 3.680", score: 61, piePct: 20, plazo: 30, esperable: "0,4 %" }, si: [/^Lo esperable en Santiago es que suba 0,4 % al año sobre la UF, y con eso Franco decide si conviene\. Es una estimación conservadora\.$/], no: [/viene subiendo/, /valoriz/i, /3 %/, /ventas/i, /\bSII\b/], nota: "La plusvalía: lo esperable, conservador" },
  { id: "RD-06", pregunta: "puntaje", regla: { frase: "conviene", score: 74, piePct: 10, plazo: 25 }, si: [/pie 10 % a 25 años/, /74 de 100/], no: [], nota: "Con otro pie y plazo: los del informe" },
];
