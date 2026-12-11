// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// SUGERENCIAS DE PREGUNTAS (06-dic-2026, encargo de Fabrizio; láminas 11-sugerencia-mapa, 11b-sugerencia-tres y 11c-sugerencias-chat-
// abierto). Que la persona vea lo que le puede pedir a Franco: líneas de texto azul con flecha bajo el último mensaje de Franco, nunca
// píldoras. Con el chat plegado, una; con el chat abierto, hasta tres.
//
// · Escritas a mano, en este solo archivo, por estado de la conversación.
// · Salen solo cuando Franco no espera respuesta: sin opciones ni campo del monto. Las dos puertas de un depto no cuentan como espera: van
//   en su tarjeta (puertas.ts › sinPuertasRepetidas).
// · Cambian con lo que hay en pantalla y desaparecen las ya preguntadas.
// · Tocar una la manda como mensaje de la persona: la respuesta es la misma que la frase escrita. Cada una tiene su guion en el código:
//   nunca el modelo, nunca el respaldo, siempre con un paso. Lo fija el tier FRANCO-BASE (§25).
// · La primera vez que Franco muestra un resultado dice una vez, en una frase, lo que puede hacer (CAPACIDADES).
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

import { normal } from "./zona";

/** Lo que hay en pantalla, para elegir las sugerencias. */
export type EstadoSugerencias = "depto" | "tres" | "sin_pie" | "zona_tope" | "zona_mirar" | "mapa";

/** `{vecina}` se reemplaza por la comuna o estación vecina con deptos que convienen; sin vecina, esa sugerencia no sale. */
export const SUGERENCIAS: Readonly<Record<EstadoSugerencias, readonly string[]>> = {
  zona_tope: ["¿Cuánto rinden aquí?", "Compárala con {vecina}", "¿Cuál me recomiendas?"],
  zona_mirar: ["¿Cuánto me alcanza?", "¿Cuánto rinden aquí?"],
  tres: ["¿Por qué el 1?", "¿Cuánto pagaría al mes por el 2?", "Compárame los tres"],
  depto: ["¿Cuánto sería el dividendo?", "¿Qué pasa después de firmar?", "¿Cuánto cobra Franco?"],
  sin_pie: ["¿Con cuánto pie me alcanza?", "¿Dónde me alcanza?"],
  mapa: ["¿Cómo se calcula si un depto conviene?"],
};

/** Una vez por conversación, la primera vez que muestra un resultado. */
export const CAPACIDADES = "Puedo mostrarte otra zona, comparar comunas o decirte cuánto pagarías al mes.";

/** Con el chat plegado, una; con el chat abierto, hasta tres. */
export const SUGERENCIAS_PLEGADO = 1;
export const SUGERENCIAS_ABIERTO = 3;

/** La forma con que se recuerda lo que la persona ya preguntó (sin tildes, signos ni mayúsculas). */
export const claveSugerencia = (t: string): string => normal(t).replace(/[¿?¡!.,;:]/g, "").replace(/\s+/g, " ").trim();

/** LA COMUNA DE SANTIAGO SE DICE «SANTIAGO CENTRO» TAMBIÉN EN LA SUGERENCIA (13-dic-2026, corrida pagada «banco-comunas»): mirando Ñuñoa,
 *  Franco sugería «Compárala con Santiago», el lector real la leía como pide_ver · lugar «Santiago» (copia el nombre tal como está escrito,
 *  21 de 22 veces en la corrida) y Franco preguntaba «¿Toda la ciudad o la comuna de Santiago?» en vez de comparar. Lo mismo que `dondeDe`. */
const vecinaDicha = (v: string | null): string => (v === "Santiago" ? "Santiago Centro" : v ?? "");

export function sugerenciasDe(x: { estado: EstadoSugerencias | null; vecina: string | null; hayRecomendado: boolean; preguntadas: readonly string[] }): string[] {
  if (!x.estado) return [];
  const ya = new Set(x.preguntadas);
  return SUGERENCIAS[x.estado]
    .filter((s) => (s.includes("{vecina}") ? !!x.vecina : true) && (s !== "¿Cuál me recomiendas?" || x.hayRecomendado))
    .map((s) => s.replace("{vecina}", vecinaDicha(x.vecina)))
    .filter((s) => !ya.has(claveSugerencia(s)))
    .slice(0, SUGERENCIAS_ABIERTO);
}

/** ¿Lo que escribió la persona es una de las sugerencias (tocada o escrita igual)? Entonces queda como ya preguntada. */
export function esSugerencia(texto: string): boolean {
  const k = claveSugerencia(texto);
  return Object.values(SUGERENCIAS).some((ss) => ss.some((s) => (s.includes("{vecina}") ? k.startsWith(claveSugerencia(s.replace("{vecina}", ""))) : claveSugerencia(s) === k)));
}
