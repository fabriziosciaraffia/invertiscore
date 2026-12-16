// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «COMPARACIÓN DE DOS ZONAS ABIERTA» (tanda 8 del recorrido de la página, 11-dic-2026; láminas 18 y 18a). La regla:
// · comparar dos comunas responde en tres piezas —la frase corta, la tabla (el mismo bloque de la comparación de deptos) y una línea de
//   conclusión que dice en qué gana cada una sin elegir— con «Ver A» y «Ver B», y el mapa encuadra las dos con su borde;
// · sobre la comparación abierta, Franco contesta por código («¿cuál rinde más?», «¿en cuál me alcanzan más?», «¿y el precio?»);
// · cualquier otro pedido la cierra;
// · una respuesta sin botones propios no arrastra los del turno anterior (punto B2), y «Comparar» con una comparación de deptos abierta
//   dice de dónde viene: «Ya estás comparando dos. Toca otro depto en el mapa y lo sumo.» (agregado de Fabrizio, punto B).
// Universo: universo.ts › universoZonas (La Florida y Macul como en la lámina; San Miguel y San Joaquín, idénticas). Estados, con cuenta:
//   · p0 / s0: con el perfil (tope UF 1.590) o sin él, todavía sin comparar;
//   · p / s: con la comparación de La Florida y Macul abierta (el turno anterior);
//   · pd: la comparación de comunas, y después una comparación de dos deptos abierta en la pantalla.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";
import type { Ficha } from "../../../../src/lib/franco-conversa/base/ficha";
import { LECTURAS_REALES_ZONAS } from "./zonas-lecturas";

export type EstadoZonas = "p0" | "s0" | "p" | "s" | "pd";
export type CasoZonas = Caso & { en: EstadoZonas[]; leePor?: Partial<Record<EstadoZonas, Partial<Ficha> | null>> };

const F = "pedido-fabrizio" as const;
const PREGUNTA = (q: string) => ({ intencion: "pregunta" as const, pregunta: q });
const LF_MC: [string, string] = ["La Florida", "Macul"];
// ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 2): «Rinde» y «Rinde al año» del mapa y de Comparar pasan a «Rinde al año (bruto)» (RINDE_BRUTO); la tarjeta lleva la cifra sola («5,8 %»).
const FILAS_P = ["Convienen", "Te alcanzan", "Precio típico", "Rinde al año (bruto)"];
const FILAS_S = ["Convienen", "Precio típico", "Rinde al año (bruto)"];
const FRASE = { re: /^Estas son las dos comunas, lado a lado\./, por: "no abre con la frase corta de la lámina" };
const SIN_RECOMENDAR = { re: /te recomiendo|yo eleg|yo me quedo|elige |mejor opci[oó]n/i, por: "elige comuna por la persona" };
const VIEJOS = /^Ver (La Florida|Macul)$/;

const propios: CasoZonas[] = [
  // A1-A5: las tres piezas, la tabla con el perfil y sin él, los botones y el mapa.
  { id: "CZ2-01", fuente: F, texto: "compara La Florida con Macul", en: ["p0"], espera: { accion: "codigo", bloque: "comparacion_mapa", tablaZonas: { columnas: LF_MC, filas: FILAS_P, nota: /^Con tu perfil: llegas hasta UF 1\.590\.$/, mejor: { "Rinde al año (bruto)": 0, "Precio típico": -1 } }, mapaZonas: LF_MC, zonasAbierta: true, si: [FRASE, { re: /Rinde un poco más La Florida, y en las dos te alcanzan todos los que convienen\./, por: "no dice la conclusión de la lámina" }], no: [SIN_RECOMENDAR], boton: /^Ver La Florida$/ }, nota: "A1-A5: lámina 18 (con perfil)" },
  { id: "CZ2-02", fuente: F, texto: "compara La Florida con Macul", en: ["s0"], espera: { accion: "codigo", bloque: "comparacion_mapa", tablaZonas: { columnas: LF_MC, filas: FILAS_S, nota: null }, mapaZonas: LF_MC, zonasAbierta: true, si: [FRASE, { re: /Rinde un poco más La Florida\./, por: "no dice en qué gana" }], no: [SIN_RECOMENDAR, { re: /alcanz/, por: "habla de lo que le alcanza sin perfil" }], boton: /^Ver Macul$/ }, nota: "A2: sin perfil no hay fila «Te alcanzan» ni pie" },
  { id: "CZ2-03", fuente: F, texto: "¿San Miguel o San Joaquín?", en: ["p0", "s0"], espera: { accion: "codigo", bloque: "comparacion_mapa", mapaZonas: ["San Miguel", "San Joaquín"], si: [{ re: /[Rr]inden y cuestan casi lo mismo/, por: "un empate no dice que están parejas" }], no: [SIN_RECOMENDAR, { re: /(rinde|cuesta) (un poco )?(más|menos) (en )?(San Miguel|San Joaquín)/, por: "un empate cuenta como victoria" }] }, nota: "A3: empatadas" },
  { id: "CZ2-04", fuente: F, texto: "compara Ñuñoa con La Florida", en: ["s0"], espera: { accion: "codigo", bloque: "comparacion_mapa", si: [{ re: /[Rr]inde (un poco )?más Ñuñoa y el típico cuesta (un poco )?menos en La Florida/, por: "divididas: no dice en qué gana cada una" }], no: [SIN_RECOMENDAR] }, nota: "A3: divididas, sin perfil" },
  { id: "CZ2-05", fuente: F, texto: "compara Ñuñoa con La Florida", en: ["p0"], espera: { accion: "codigo", bloque: "comparacion_mapa", si: [{ re: /[Tt]e alcanzan más en La Florida/, por: "no dice dónde le alcanzan más" }], no: [SIN_RECOMENDAR] }, nota: "A3: con perfil, en Ñuñoa no le alcanza ninguno" },
  // A7: una comuna con una estación (el borde de la estación es su círculo), y tres lugares.
  { id: "CZ2-06", fuente: F, texto: "compara Manquehue con Ñuñoa", en: ["s0"], espera: { accion: "codigo", bloque: "comparacion_mapa", tablaZonas: { columnas: ["Manquehue", "Ñuñoa"], filas: FILAS_S, nota: null }, mapaZonas: ["Manquehue", "Ñuñoa"], si: [{ re: /^Estas son las dos zonas, lado a lado\./, por: "con una estación no son «dos comunas»" }] }, nota: "A7: una estación y una comuna" },
  { id: "CZ2-07", fuente: F, texto: "compara La Florida, Macul y Ñuñoa", en: ["p0"], espera: { accion: "codigo", bloque: "comparacion_mapa", tablaZonas: { columnas: LF_MC, filas: FILAS_P, nota: /llegas hasta UF 1\.590/ }, si: [{ re: /Comparo las dos primeras: La Florida y Macul\./, por: "con tres lugares no dice que compara los dos primeros" }] }, nota: "A7: tres lugares" },
  { id: "CZ2-08", fuente: "variante", texto: "compara La Florida con Macul y con Ñuñoa", en: ["p0"], espera: { accion: "codigo", tablaZonas: { columnas: LF_MC, filas: FILAS_P, nota: /llegas hasta UF 1\.590/ }, si: [{ re: /Comparo las dos primeras: La Florida y Macul\./, por: "con tres lugares no dice que compara los dos primeros" }] }, nota: "A7" },
  // A6: sobre la tabla abierta.
  { id: "CZ2-10", fuente: F, texto: "¿cuál rinde más?", lee: PREGUNTA("¿cuál rinde más?"), en: ["p", "s"], espera: { accion: "codigo", zonasAbierta: true, si: [{ re: /^Rinde un poco más La Florida: 5,7 % al año, contra 5,6 % en Macul\.$/, por: "no contesta con las cifras de la tabla" }], no: [SIN_RECOMENDAR] }, nota: "A6" },
  { id: "CZ2-11", fuente: F, texto: "¿en cuál me alcanzan más?", lee: PREGUNTA("¿en cuál me alcanzan más?"), en: ["p"], espera: { accion: "codigo", zonasAbierta: true, si: [{ re: /^En las dos te alcanzan todos los que convienen: 9 en La Florida y 9 en Macul\.$/, por: "no contesta con las cifras de la tabla" }] }, nota: "A6" },
  { id: "CZ2-12", fuente: F, texto: "¿en cuál me alcanzan más?", lee: PREGUNTA("¿en cuál me alcanzan más?"), en: ["s"], espera: { accion: "codigo", zonasAbierta: true, si: [{ re: /necesito tu renta y tu pie/, por: "sin perfil no dice qué le falta" }], no: [{ re: /\d+ en La Florida/, por: "inventa cuántos le alcanzan sin perfil" }] }, nota: "A6, sin perfil" },
  { id: "CZ2-13", fuente: F, texto: "¿y el precio?", lee: PREGUNTA("¿y el precio?"), en: ["p", "s"], espera: { accion: "codigo", zonasAbierta: true, si: [{ re: /^El típico cuesta lo mismo en las dos: UF 1\.480\.$/, por: "no contesta con el precio típico de la tabla" }] }, nota: "A6" },
  { id: "CZ2-14", fuente: "nuevo", texto: "¿cuántos convienen en cada una?", lee: PREGUNTA("¿cuántos convienen en cada una?"), en: ["p"], espera: { accion: "codigo", zonasAbierta: true, si: [{ re: /^Convienen los mismos en las dos: 9\.$/, por: "no contesta con la tabla" }] }, nota: "A6" },
  { id: "CZ2-15", fuente: "nuevo", texto: "¿cuál me recomiendas?", lee: PREGUNTA("¿cuál me recomiendas?"), en: ["p"], espera: { accion: "codigo", zonasAbierta: true, si: [{ re: /Rinde un poco más La Florida/, por: "no repite en qué gana cada una" }], no: [SIN_RECOMENDAR] }, nota: "A3: no elige comuna" },
  // A8: cualquier pedido que no es de esta comparación la cierra.
  { id: "CZ2-20", fuente: F, texto: "muéstrame Ñuñoa", lee: { intencion: "pide_ver", lugar: "Ñuñoa" }, en: ["p", "s"], espera: { accion: "mapa", lugar: "Ñuñoa", zonasAbierta: false, sinBoton: VIEJOS }, nota: "A8" },
  { id: "CZ2-21", fuente: F, texto: "¿cuánto cobra un notario?", lee: PREGUNTA("¿cuánto cobra un notario?"), en: ["p", "s"], espera: { accion: "modelo", zonasAbierta: false, sinBoton: VIEJOS }, nota: "A8 y B2: la duda va sola, sin «Ver La Florida»" },
  // B2: una respuesta sin botones propios no arrastra los del turno anterior (la captura de Fabrizio).
  { id: "CZ2-22", fuente: F, texto: "¿qué perfil tengo guardado?", lee: PREGUNTA("¿qué perfil tengo guardado?"), en: ["p"], espera: { accion: "cualquiera", zonasAbierta: false, sinBoton: VIEJOS }, nota: "B2: seguían «Ver Macul» y «Ver Ñuñoa»" },
  // Agregado de Fabrizio (punto B): «Comparar» con una comparación de deptos abierta después de la de comunas.
  { id: "CZ2-30", fuente: F, texto: "Comparar", en: ["pd"], espera: { accion: "comparar_sumar", si: [{ re: /^Ya estás comparando dos\. Toca otro depto en el mapa y lo sumo\.$/, por: "no dice de dónde viene" }], sinBoton: VIEJOS }, nota: "Agregado al punto B: quedaban «Ver Santiago» y «Ver Providencia»" },
];

/** Las lecturas reales de la corrida pagada (zonas-lecturas.ts): mandan sobre el lector simulado. */
export const CASOS_ZONAS: CasoZonas[] = propios.map((c) => {
  const r = LECTURAS_REALES_ZONAS[c.id];
  return r ? { ...c, leePor: { ...r, ...c.leePor } } : c;
});
