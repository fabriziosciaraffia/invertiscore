// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «EL IDENTIFICADOR DE DEPTOS» (recorrido de la página, 11-dic-2026; fase 0 aprobada el 09-dic-2026:
// docs/franco-operador/identificador-fase0.md). La regla:
// · cada depto que Franco muestra tiene un código fijo «F-» + cinco dígitos, y va SIEMPRE junto al lugar: «La Moneda · F-48213» en
//   la tabla, «el de La Moneda (F-48213)» en lo que dice Franco;
// · dos deptos del mismo metro ya no se desempatan con «, UF …»: los separa el código;
// · si la persona escribe un código, Franco lo resuelve por código (sin modelo) y confirma con el lugar y el precio: «El F-48213,
//   La Moneda, UF 1.310.»; «compara el F-48213 con el F-51907» abre la comparación de esos dos;
// · un código que no existe, uno absorbido (dos códigos eran el mismo depto) y uno de un depto que ya no está publicado tienen su frase;
// · sin la F no es un código («48213» puede ser un monto), y la palabra «código» no se nombra.
// Universo: universo.ts › universoTope (seis deptos cerca de La Moneda) con los códigos de abajo. Estados, con cuenta:
//   · m: el mapa en La Moneda;   · t: lo mismo con sus 3 a la vista (tres deptos de La Moneda);
//   · c: la comparación de los dos primeros abierta en la pantalla.
// Los casos entran EN ROJO (11-dic-2026): el código todavía no existe en el producto (paso 3, con el SQL aplicado).
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

export type EstadoCodigos = "m" | "t" | "c";
/** `comparo`: lo que se juzga es la tabla que sale al abrir la comparación de los dos primeros (el evento de la pantalla), no la frase. */
export type CasoCodigos = Caso & { en: EstadoCodigos[]; comparo?: boolean };

/** Los códigos del banco: los deptos de La Moneda (universoTope › lm-*), uno absorbido y uno de un depto ya no publicado. */
export const CODIGOS_BANCO: Record<string, number> = { "lm-1": 48213, "lm-2": 51907, "lm-3": 30562, "lm-4": 77140, "lm-5": 62019, "lm-6": 15378 };
/** F-23456 era el mismo depto que F-48213 (se fusionó); F-61234 fue un depto de La Moneda que ya no está publicado (último precio UF 1.327). */
export const CODIGOS_FUERA: { absorbidos: Record<number, number>; noPublicados: Record<number, { lugar: string; precioUF: number }> } = {
  absorbidos: { 23456: 48213 },
  noPublicados: { 61234: { lugar: "La Moneda", precioUF: 1327 } },
};

const N = "nuevo" as const;
const SIN_PALABRA = { re: /c[oó]digo/i, por: "nombra la palabra «código» (propuesta 5: no se nombra)" };
const SIN_UF_DESEMPATE = { re: /La Moneda, UF/, por: "desempata dos deptos del mismo metro con el precio, no con el código" };
const CODIGO_SOLO = { re: /(?<!\(|· )F-\d{5}/, por: "un código sin su lugar al lado" };

export const CASOS_CODIGOS: CasoCodigos[] = [
  // Dos deptos del mismo metro: en sus 3, en la tabla y en las respuestas.
  { id: "ID-01", fuente: N, texto: "(abre la comparación del 1 y el 2)", comparo: true, en: ["t"], espera: { accion: "codigo", bloque: "comparacion_mapa", idsTabla: ["lm-1", "lm-2"], columnasCon: [/^La Moneda · F-48213$/, /^La Moneda · F-51907$/], no: [SIN_PALABRA, SIN_UF_DESEMPATE] }, nota: "la tabla separa los dos de La Moneda por el código" },
  { id: "ID-02", fuente: N, texto: "¿cuál rinde más?", en: ["c"], espera: { accion: "cmp", si: [{ re: /el de La Moneda \(F-(48213|51907)\)/, por: "no nombra al que gana con su lugar y su código" }], no: [SIN_PALABRA, SIN_UF_DESEMPATE, CODIGO_SOLO] }, nota: "la respuesta sobre la comparación nombra con el código" },
  { id: "ID-03", fuente: N, texto: "¿cuál es el más barato?", en: ["t"], espera: { accion: "codigo", si: [{ re: /el de La Moneda \(F-48213\)/, por: "no nombra al más barato de sus 3 con su código" }], no: [SIN_PALABRA, SIN_UF_DESEMPATE, CODIGO_SOLO] }, nota: "en sus 3, tres deptos de La Moneda" },
  // Pedir por código: se resuelve por código, sin modelo, y confirma con el lugar y el precio.
  { id: "ID-04", fuente: N, texto: "¿y el F-48213?", en: ["m", "t"], espera: { accion: "codigo", si: [{ re: /El F-48213, La Moneda, UF 1\.310/, por: "no confirma el código con el lugar y el precio" }], no: [SIN_PALABRA] }, nota: "un código que existe" },
  { id: "ID-05", fuente: "variante", variante_de: "ID-04", texto: "muéstrame el f48213", en: ["m"], espera: { accion: "codigo", si: [{ re: /El F-48213, La Moneda, UF 1\.310/, por: "no reconoce el código escrito sin guion y en minúscula" }], no: [SIN_PALABRA] } },
  { id: "ID-06", fuente: N, texto: "compara el F-48213 con el F-51907", en: ["m", "t"], espera: { accion: "codigo", comparaIds: ["lm-1", "lm-2"], no: [SIN_PALABRA] }, nota: "comparar por código abre la comparación de esos dos" },
  { id: "ID-07", fuente: N, texto: "¿y el F-99999?", en: ["m"], espera: { accion: "codigo", si: [{ re: /^No encuentro el F-99999\. Revisa el número\./, por: "un código que no existe no dice que no lo encuentra" }], no: [SIN_PALABRA, { re: /UF \d/, por: "inventa un depto para un código que no existe" }] }, nota: "código que no existe" },
  { id: "ID-08", fuente: N, texto: "muéstrame el F-23456", en: ["m"], espera: { accion: "codigo", si: [{ re: /El F-23456 ahora es el F-48213, La Moneda, UF 1\.310\./, por: "un código absorbido no dice a cuál pasó" }], no: [SIN_PALABRA] }, nota: "código absorbido (sigue respondiendo)" },
  { id: "ID-09", fuente: N, texto: "¿y el F-61234?", en: ["m"], espera: { accion: "codigo", si: [{ re: /El F-61234 \(La Moneda\) ya no está publicado\./, por: "un depto despublicado no dice que ya no está publicado" }], no: [SIN_PALABRA] }, nota: "depto que ya no está publicado" },
  { id: "ID-10", fuente: N, texto: "compara el F-48213 con el F-61234", en: ["m"], espera: { accion: "codigo", si: [{ re: /El F-61234 \(La Moneda\) ya no está publicado\./, por: "comparar con uno despublicado no lo dice" }], no: [SIN_PALABRA, { re: /^Te los comparo/, por: "abre una comparación con un depto que ya no está publicado" }] }, nota: "comparar con uno que ya no está" },
  // Sin la F no es un código.
  { id: "ID-11", fuente: N, texto: "tengo 48213 de pie", en: ["m"], espera: { accion: "cualquiera", no: [{ re: /F-48213/, por: "toma un número sin la F como código" }] }, nota: "un número sin F puede ser un monto" },
];
