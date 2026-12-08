// El nombre del veredicto como lo escribe el archivo aprobado de Franco en el depto (08-dic-2026): «Comprar», «Ajusta supuestos», «Buscar
// otra». Se deriva del valor guardado (COMPRAR, AJUSTA SUPUESTOS, BUSCAR OTRA) en minúsculas con la primera mayúscula, sin escribir los
// nombres: las etiquetas de la app viven solo en veredicto-etiqueta.ts (tier ETIQUETA), y el archivo usa el nombre del veredicto, no
// esa etiqueta. Módulo puro: lo usan la conversación y el carrusel del cliente.
export const nombreVeredicto = (v: string): string => (v ? v.charAt(0) + v.slice(1).toLowerCase() : v);
