// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «COMPARACIÓN ABIERTA CON LA REGLA DE COMPRAR» (tanda 4, 14-dic-2026; diseño §F, «Casos nuevos del banco»). Por código, sin el
// modelo: corre en el QUICK dentro del tier REGLA-COMPRAR §11 (la parte del modelo, en la corrida pagada que decide Fabrizio). Los deptos son
// los de la comparación de siempre (situaciones/comparacion.ts) con lo que la noche guarda para la regla:
//   A · Metro Ñuble        · Comprar      · gana 5,8 % al año si sube 1 % · pones $95.000
//   B · Metro Irarrázaval  · Ajustar      · tendría que subir 1,6 %, lo esperable en su comuna 0,9 % · conviene desde UF 2.950
//   C · Metro Santa Isabel · No conviene  · un Ajustar con más de 15 % de rebaja (tendría que subir 2,4 %)
//   D · Metro Franklin     · No conviene  · tendría que subir 4,3 %
//   E · Padre Hurtado      · Ajustar      · su comuna sin ventas reales del SII: Franco supone 1 %
//   F · Metro Ñuble (bis)  · Comprar      · el mismo con nota 86 en vez de 72: «¿cuál me conviene?» no mira la nota
// ─────────────────────────────────────────────────────────────────────────────
import type { DeptoCmpMapa, ReglaCmp } from "../../../../src/lib/explorar/comparar-mapa";
import { COL_A, COL_B, COL_C } from "./comparacion";

const r = (x: Partial<ReglaCmp>): ReglaCmp => ({ tirG1: null, gEmpate: null, gEsperable: 0.85, frenoConDato: true, sobre15: false, ...x });
export const GAN_SIN_PERFIL = { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 9.29, g3: 14.35, g5: 18.55 }, flujo: -95_000, piePct: 20, plazo: 30, delPerfil: false };
export const GAN_PERFIL = { depto: { g1: 5.79, g3: 7.79, g5: 9.78 }, plata: { g1: 11.02, g3: 18.4, g5: 24.9 }, flujo: -120_400, piePct: 10, plazo: 25, delPerfil: true };

export const R_A: DeptoCmpMapa = { ...COL_A, score: null, regla: r({ tirG1: 5.79, gEmpate: 0.2, ganancias: GAN_SIN_PERFIL }) };
export const R_B: DeptoCmpMapa = { ...COL_B, score: null, regla: r({ tirG1: 4.1, gEmpate: 1.6 }) };
export const R_C: DeptoCmpMapa = { ...COL_C, score: null, clase: "no", convieneDesdeUF: undefined, regla: r({ tirG1: 3.2, gEmpate: 2.4, sobre15: true }) };
export const R_D: DeptoCmpMapa = { avisoId: "dddddddd-4444-4444-8444-444444444444", nombre: "Metro Franklin", dormitorios: 2, m2: 50, banos: 1, precioUF: 3400, arriendo: 560_000, rindePct: 4.9, flujo: -260_000, clase: "no", score: null, regla: r({ tirG1: 2.1, gEmpate: 4.3 }) };
export const R_E: DeptoCmpMapa = { avisoId: "eeeeeeee-5555-4555-8555-555555555555", nombre: "Padre Hurtado", dormitorios: 2, m2: 52, banos: 1, precioUF: 2300, arriendo: 430_000, rindePct: 6.0, flujo: -70_000, clase: "ajustar", score: null, convieneDesdeUF: 2210, regla: r({ tirG1: 4.4, gEmpate: 1.4, gEsperable: 1, frenoConDato: false }) };
/** Dos Comprar: con la nota de hoy el de nota 86 ganaría; con la regla gana con el que pones menos al mes (el de nota 72). */
export const R_F72: DeptoCmpMapa = { ...R_A, score: null, flujo: -60_000 };
export const R_F86: DeptoCmpMapa = { ...R_A, avisoId: "ffffffff-6666-4666-8666-666666666666", nombre: "Metro Los Leones", score: null, flujo: -140_000 };
export const NOTAS_F = { [R_F72.avisoId]: 72, [R_F86.avisoId]: 86 } as const;

export interface CasoRegla { id: string; cols: DeptoCmpMapa[]; texto: string; si: RegExp[]; no: RegExp[]; tabla?: boolean; nota?: string }
const SIN_NOTA = [/\bnota\b/i, /\bpuntaje\b/i, /de 100\b/, /\bpiden?\b/];

export const CASOS_REGLA: CasoRegla[] = [
  { id: "RC-01", cols: [R_A, R_B], texto: "¿por qué conviene el de Ñuble?", si: [/^El de Metro Ñuble conviene al precio publicado porque deja ganancia aunque el depto suba poco de valor: 5,8 % al año si sube solo 1 %\.$/], no: SIN_NOTA, nota: "Comprar: cita la ganancia con 1 %, sin la nota" },
  { id: "RC-02", cols: [R_A, R_B], texto: "¿Por qué no conviene el de Irarrázaval?", si: [/tendría que subir 1,6 % al año, y en esta comuna lo esperable es 0,9 %/, /Conviene desde UF 2\.950\./], no: SIN_NOTA, nota: "Ajustar con precio objetivo" },
  { id: "RC-03", cols: [R_A, R_C], texto: "¿por qué no llega el de Santa Isabel?", si: [/tendría que subir 2,4 % al año/, /Ni con 15 % menos llega\./], no: [...SIN_NOTA, /Conviene desde/], nota: "Ajustar con rebaja sobre 15 %: no inventa un precio" },
  { id: "RC-04", cols: [R_A, R_D], texto: "por que no conviene el de Franklin", si: [/^El de Metro Franklin no conviene a ese precio: para convenir, el depto tendría que subir 4,3 % al año, y en esta comuna lo esperable es 0,9 %\.$/], no: SIN_NOTA, nota: "No conviene: el g de empate contra lo esperable" },
  { id: "RC-05", cols: [R_A, R_E], texto: "¿por qué no conviene el de Padre Hurtado?", si: [/tendría que subir 1,4 % al año; Franco supone 1 % al año, porque no tiene ventas reales de esta comuna\./], no: [...SIN_NOTA, /lo esperable es/], nota: "Comuna sin el dato del SII" },
  { id: "RC-06", cols: [R_F72, R_F86], texto: "¿Cuál me conviene?", si: [/^El de Metro Ñuble, con el que pones menos al mes/], no: [...SIN_NOTA, /Los Leones, con el que/], nota: "Dos Comprar: por lo que se pone al mes, no por la nota (86 contra 72)" },
  { id: "RC-07", cols: [R_A, R_B], texto: "¿Cuál me conviene?", si: [/^El de Metro Ñuble conviene al precio publicado; el de Metro Irarrázaval, desde UF 2\.950\.$/], no: SIN_NOTA, nota: "Primero el nivel" },
  { id: "RC-08", cols: [R_A, R_B], texto: "muéstrame las ganancias", si: [], no: [], tabla: true, nota: "La tabla, sin perfil" },
  { id: "RC-09", cols: [{ ...R_A, regla: { ...R_A.regla!, ganancias: GAN_PERFIL } }, R_B], texto: "¿cuánto gana si sube de valor?", si: [], no: [], tabla: true, nota: "La tabla, con el pie y el plazo del perfil" },
];
