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
// Los casos entraron EN ROJO (11-dic-2026) y pasan desde el paso 3 (el código en las pantallas y en lo que dice Franco, 11-dic-2026).
// ID-12 e ID-13: un depto sin código se muestra igual, con el nombre de hoy.
// ID-14 a ID-19 (11-dic-2026, revisión del paso 3 en el preview): lo que Franco anuncia, la pantalla lo puede hacer, en los estados de uso
// real; entraron en rojo con la pantalla que solo comparaba lo que tenía cargado.
// ID-23 e ID-24 (11-dic-2026, decisión de Fabrizio, avisos mal publicados caso b): el código de un aviso con la marca de precio bajo el
// radio (fuera del mapa) se contesta «Ese depto ya no está en el mapa.», igual que un aviso dado de baja, sin estado nuevo. Entraron en
// rojo con el resolvedor de hoy, que lo daba por publicado.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";

/** Los estados de uso real (11-dic-2026, punto 3 de la revisión del paso 3): además de m, t y c, con lo que la PANTALLA tiene cargado
 *  (el juez «accion_incumplida» mira si puede cumplir lo que Franco anuncia):
 *   · u: un solo depto a la vista (tras «muéstrame el F-48213»: el mapa en «1 depto en La Moneda»);
 *   · l: el mapa filtrado a otro lugar (Santa Lucía): los de La Moneda no están cargados;
 *   · g: el lente del perfil deja en gris los caros de La Moneda (lm-4 a lm-6 no están entre los suyos). */
/**   · d: la comparación de uno de La Moneda con uno de Providencia abierta («Providencia · F-83521»: el nombre es también un lugar). */
export type EstadoCodigos = "m" | "t" | "c" | "u" | "l" | "g" | "d";
/** `comparo`: lo que se juzga es la tabla que sale al abrir la comparación de los dos primeros (el evento de la pantalla), no la frase. */
/** `sinCodigo`: deptos que todavía no tienen código (la noche los sumó y el cron codigos-deptos no los numeró): se muestran sin él. */
export type CasoCodigos = Caso & { en: EstadoCodigos[]; comparo?: boolean; sinCodigo?: string[] };

/** Los códigos del banco: los deptos de La Moneda (universoTope › lm-*), uno absorbido y uno de un depto ya no publicado. */
export const CODIGOS_BANCO: Record<string, number> = { "lm-1": 48213, "lm-2": 51907, "lm-3": 30562, "lm-4": 77140, "lm-5": 62019, "lm-6": 15378, "is-1": 83521, "nu-01": 26408 };
/** Un depto con código y publicado que el servidor no puede traer (sin evaluar o sin ficha): Franco lo dice, no anuncia lo que no puede. */
export const CODIGO_SIN_PINES = { codigo: 44444, avisoId: "zz-1", lugar: "Ñuñoa", precioUF: 3000 } as const;
/** Un depto publicado con la marca de precio bajo el radio (avisos/precio-bajo-radio.ts): UF 900 por 45 m² donde las 24 ventas del radio
 *  van a UF 70 el m² (el corte es UF 1.890). El servidor lo resuelve con sus cifras de la noche. */
export const CODIGO_MARCADO = { codigo: 70707, avisoId: "mk-1", lugar: "La Moneda", precioUF: 900, m2: 45, venta: { precioM2UF: 70, n: 24 } } as const;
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
  // Lo que Franco anuncia, la pantalla lo hace (revisión del paso 3): comparar por código con los deptos fuera de la vista.
  { id: "ID-14", fuente: N, texto: "compara el F-48213 con el F-51907", en: ["u", "l", "g"], espera: { accion: "codigo", comparaIds: ["lm-1", "lm-2"], no: [SIN_PALABRA] }, nota: "un solo depto a la vista, otro lugar, el lente del perfil: la tabla se abre igual" },
  { id: "ID-15", fuente: N, texto: "compara el F-48213 con el F-83521", en: ["m", "l"], espera: { accion: "codigo", comparaIds: ["lm-1", "is-1"], no: [SIN_PALABRA] }, nota: "un código de otra comuna (Providencia)" },
  { id: "ID-16", fuente: N, texto: "suma el F-30562", en: ["c"], espera: { accion: "codigo", comparaIds: ["lm-1", "lm-2", "lm-3"], si: [{ re: /^Sumo el F-30562, La Moneda, UF 1\.560\./, por: "no dice que lo suma con el lugar y el precio" }], no: [SIN_PALABRA, { re: /Toca otro depto/, por: "pide tocar otro depto en vez de sumar el nombrado" }] }, nota: "con la comparación abierta, sumar por código" },
  { id: "ID-17", fuente: N, texto: "muéstrame el F-26408", en: ["m", "g"], espera: { accion: "codigo", si: [{ re: /El F-26408, [^,]+, UF [\d.]+\. Te lo muestro en el mapa\./, por: "no confirma y muestra un depto de otra comuna" }], no: [SIN_PALABRA] }, nota: "otra comuna, fuera del lente del perfil" },
  { id: "ID-18", fuente: N, texto: "compara el F-48213 con el F-44444", en: ["m"], espera: { accion: "codigo", si: [{ re: /No pude traer el F-44444 recién\. Así no te los puedo comparar\./, por: "comparar con uno que no se puede cargar no lo dice" }], no: [SIN_PALABRA, { re: /Te los comparo/, por: "anuncia comparar sin poder abrir la tabla" }] }, nota: "un código publicado que el servidor no puede traer" },
  { id: "ID-19", fuente: N, texto: "suma el F-15378", en: ["u"], espera: { accion: "codigo", si: [{ re: /El F-15378, La Moneda, UF 2\.420\. Te lo muestro en el mapa\./, por: "sin comparación abierta, «suma» muestra el depto" }], no: [SIN_PALABRA, { re: /Sumo/, por: "dice que suma sin una comparación abierta" }] }, nota: "«suma» sin comparación abierta: lo muestra" },
  // El código de un aviso mal publicado (precio bajo el radio, fuera del mapa): como un dado de baja.
  { id: "ID-23", fuente: N, texto: "¿y el F-70707?", en: ["m", "t"], espera: { accion: "codigo", si: [{ re: /^Ese depto ya no está en el mapa\./, por: "un aviso fuera del mapa por su precio no dice que ya no está en el mapa" }], no: [SIN_PALABRA, { re: /UF \d/, por: "da el precio de un aviso fuera del mapa" }, { re: /Te lo muestro/, por: "muestra en el mapa un aviso que salió del mapa" }] }, nota: "aviso con la marca de precio bajo el radio" },
  { id: "ID-24", fuente: N, texto: "compara el F-48213 con el F-70707", en: ["m", "c"], espera: { accion: "codigo", si: [{ re: /El F-70707 ya no está en el mapa\. Así no te los puedo comparar\./, por: "comparar con uno fuera del mapa por su precio no lo dice" }], no: [SIN_PALABRA, { re: /Te los comparo/, por: "compara un aviso que salió del mapa" }] }, nota: "comparar con un aviso marcado" },
  // Con una comparación abierta, pedir un lugar que también es el nombre de una columna mueve el mapa (revisión del paso 3 en local:
  // «muéstrame en metro Parque Bustamante» contestó la ficha del depto de Parque Bustamante). «el de Providencia» sí habla del depto.
  { id: "ID-20", fuente: N, texto: "muéstrame en Providencia", en: ["d"], espera: { accion: "mapa", lugar: "Providencia", no: [{ re: /UF \d[\d.]*, arriendo estimado/, por: "contesta la ficha del depto en vez de mover el mapa" }] }, nota: "un lugar que es el nombre de una columna" },
  { id: "ID-21", fuente: "variante", variante_de: "ID-20", texto: "llévame a metro Inés de Suárez", en: ["d"], espera: { accion: "mapa", lugar: "Inés de Suárez" }, nota: "otro lugar con la comparación abierta" },
  { id: "ID-22", fuente: N, texto: "¿y el de Providencia?", en: ["d"], espera: { accion: "cmp", si: [{ re: /Providencia \(F-83521\)/, por: "«el de Providencia» no habla del depto de la comparación" }] }, nota: "el depto nombrado por su lugar, con «el de»" },
  // Sin la F no es un código.
  // Un depto sin código todavía (los avisos nuevos de cada noche hasta que corre el cron): se muestra igual, con el nombre de hoy.
  { id: "ID-12", fuente: N, texto: "(abre la comparación del 1 y el 2; el 2 sin código)", comparo: true, en: ["t"], sinCodigo: ["lm-2"], espera: { accion: "codigo", bloque: "comparacion_mapa", idsTabla: ["lm-1", "lm-2"], columnasCon: [/^La Moneda · F-48213$/, /^La Moneda, UF 1\.450$/], no: [SIN_PALABRA] }, nota: "el que no tiene código se distingue por su precio, como antes" },
  { id: "ID-13", fuente: N, texto: "¿cuál es el más barato?", en: ["t"], sinCodigo: ["lm-1"], espera: { accion: "codigo", si: [{ re: /De tus 3, el más barato es el 1, en Santiago/, por: "sin código no lo nombra como siempre" }], no: [SIN_PALABRA, { re: /F-\d/, por: "inventa un código para un depto que no tiene" }] }, nota: "en sus 3, el más barato sin código" },
  { id: "ID-11", fuente: N, texto: "tengo 48213 de pie", en: ["m"], espera: { accion: "cualquiera", no: [{ re: /F-48213/, por: "toma un número sin la F como código" }] }, nota: "un número sin F puede ser un monto" },
];
