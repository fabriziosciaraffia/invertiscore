// El nombre del veredicto como lo escribe el archivo aprobado de Franco en el depto (08-dic-2026): «Comprar», «Ajusta supuestos», «Buscar
// otra». Se deriva del valor guardado (COMPRAR, AJUSTA SUPUESTOS, BUSCAR OTRA) en minúsculas con la primera mayúscula, sin escribir los
// nombres: las etiquetas de la app viven solo en veredicto-etiqueta.ts (tier ETIQUETA), y el archivo usa el nombre del veredicto, no
// esa etiqueta. Módulo puro: lo usan la conversación y el carrusel del cliente.
import { etiquetaVeredicto } from "@/lib/veredicto-etiqueta";

export const nombreVeredicto = (v: string): string => (v ? v.charAt(0) + v.slice(1).toLowerCase() : v);

/** EL VEREDICTO DENTRO DE LO QUE LA PERSONA TOCA (tanda 6b, punto 5: la sugerencia decía «¿Por qué dice AJUSTA SUPUESTOS?»): la etiqueta
 *  que muestra la pantalla (veredicto-etiqueta.ts, forma «frase»), en minúsculas, nunca el valor guardado: «¿Por qué dice ajustar?». Toda
 *  sugerencia, botón o frase que ofrece explicar el veredicto se arma aquí. */
export const veredictoEnPregunta = (v: string): string => etiquetaVeredicto(v, "frase").toLowerCase();
export const preguntaPorQue = (v: string): string => `¿Por qué dice ${veredictoEnPregunta(v)}?`;
