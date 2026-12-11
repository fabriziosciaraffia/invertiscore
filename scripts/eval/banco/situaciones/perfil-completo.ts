// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «EL MAPA CON EL PERFIL COMPLETO» (tanda 4, punto A, 10-dic-2026). La persona ya contestó todo el guion (renta 3.000.000, pie
// UF 1.000, sin deudas) y mira Ñuñoa. Cada caso corre en cuatro estados, con cuenta y sin cuenta:
//   · perfil: el perfil completo, mirando Ñuñoa;
//   · tres: además, sus 3 a la vista;
//   · propuesto: Franco ya propuso un depto (como el de Parque Almagro, UF 1.327, en la revisión del preview) y sus puertas están abiertas;
//   · cmp: sus 3 a la vista y una comparación de dos guardada en la conversación (la pantalla ya no la muestra).
// Las preguntas de las otras situaciones que aplican se copian del mapa (`de`), con su misma espera; las propias de este estado van abajo.
// Chequeo general (caso.ts): toda pregunta termina con una respuesta escrita en el chat.
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";
import { CASOS_MAPA_GUION } from "./mapa-guion";

// · guardado (tanda 5, punto 7 bis): una cuenta con el perfil guardado (inv_perfiles: renta, pie, edad, deudas y experiencia) que abre el
//   mapa y mira Ñuñoa. La conversación lo siembra (sembrarDesdeFila) sin financiamiento, preaprobación ni dónde: para el guion, faltan
//   preguntas. Solo corre en los casos que lo piden (`en`), y solo con cuenta.
export type EstadoPerfil = "perfil" | "tres" | "propuesto" | "cmp" | "guardado";
export type CasoPerfil = Caso & { en?: EstadoPerfil[] };

const PREGUNTA = (q: string) => ({ intencion: "pregunta" as const, pregunta: q });
const SIN_TARJETA = ["activo", "tres"];

// Tanda 5, punto 7: «¿qué comuna me recomiendas?» lo contesta el código. Las tres que más rinden con su cifra y qué significa (precio de
// entrada más bajo; el mismo tiempo vacío para todas); con el perfil completo, dónde hay más deptos que le alcanzan y convienen, con la
// cuenta. Nunca «te recomiendo» una comuna.
const COMUNA_SI = [
  { re: /(\d+,\d %[^]*){3}/, por: "no nombra las tres comunas que más rinden, con su cifra" },
  { re: /precio de entrada (es )?más bajo/, por: "no dice que rinden más porque el precio de entrada es más bajo" },
  { re: /mismo tiempo vacío/, por: "no dice que el cálculo usa el mismo tiempo vacío para todas" },
  { re: /te alcanzan y convienen[^]*(\(\d[\d.]*\)[^]*){2}/, por: "con el perfil completo no dice dónde hay más deptos que le alcanzan y convienen, con la cuenta" },
];
const COMUNA_NO = [{ re: /te recomiendo|recomiendo (la comuna|[A-ZÁÉÍÓÚÑ])/, por: "recomienda una comuna" }];

/** Del mapa: lugares, comparar, lo que cobra Franco, las de fondo, las comunas, la tasa, las contribuciones y «¿cuál me recomiendas?». */
const DEL_MAPA = ["MG-01", "MG-05", "MG-09", "MG-11", "MG-12", "MG-13", "MG-19", "MG-22", "MG-23", "MG-24", "MG-25", "MG-28", "MG-29", "MG-30", "MG-33", "MG-35", "MG-36", "MG-38", "MG-39", "MG-40", "MG-41", "MG-42", "MG-57"];
const copiados: CasoPerfil[] = DEL_MAPA.map((id, i) => {
  const c = CASOS_MAPA_GUION.find((x) => x.id === id)!;
  return { id: `PC-${String(i + 1).padStart(2, "0")}`, fuente: "variante", variante_de: id, texto: c.texto, lee: c.lee, antes: c.antes, espera: id === "MG-38" ? { accion: "codigo", si: COMUNA_SI, no: COMUNA_NO } : c.espera, nota: id === "MG-38" ? "tanda 5, punto 7: con el perfil completo, además lo que le alcanza" : c.nota };
});

export const CASOS_PERFIL: CasoPerfil[] = [
  ...copiados,
  // ── El punto A1: una pregunta por una comuna no abre un depto, y nunca queda sin respuesta escrita (revisión del preview, 10-dic) ──
  { id: "PC-30", fuente: "pedido-fabrizio", texto: "¿Que comuna me recomiendas?", lee: PREGUNTA("¿Qué comuna me recomiendas?"), espera: { accion: "codigo", si: COMUNA_SI, no: COMUNA_NO, sinAccion: SIN_TARJETA }, nota: "en el preview: el chat se cerraba y aparecía la tarjeta del depto propuesto" },
  { id: "PC-31", fuente: "pedido-fabrizio", texto: "que comuna me recomiendas para invertir?", lee: PREGUNTA("¿Qué comuna me recomiendas para invertir?"), espera: { accion: "codigo", si: COMUNA_SI, no: COMUNA_NO, sinAccion: SIN_TARJETA } },
  { id: "PC-32", fuente: "variante", variante_de: "PC-31", texto: "que comuna me recomiendas para invertir?", espera: { accion: "codigo", si: COMUNA_SI, no: COMUNA_NO, sinAccion: SIN_TARJETA }, nota: "sin lector (las reglas solas)" },
  { id: "PC-33", fuente: "variante", variante_de: "PC-30", texto: "en que zona me recomiendas buscar?", lee: PREGUNTA("¿En qué zona me recomiendas buscar?"), espera: { accion: "modelo", sinAccion: SIN_TARJETA } },
  { id: "PC-34", fuente: "variante", variante_de: "PC-30", texto: "qué banco me recomiendas para el crédito?", lee: PREGUNTA("¿Qué banco me recomiendas?"), espera: { accion: "modelo", sinAccion: SIN_TARJETA } },
  // ── «¿Cuál me recomiendas?» y «¿por qué?» con lo que hay a la vista: Franco elige y lo dice por escrito ──
  { id: "PC-35", fuente: "nuevo", texto: "¿Cuál me recomiendas?", lee: PREGUNTA("¿Cuál me recomiendas?"), espera: { accion: "codigo" } },
  { id: "PC-36", fuente: "nuevo", texto: "y cual me recomendarias tu?", espera: { accion: ["codigo", "modelo"] }, nota: "sin lector" },
  { id: "PC-37", fuente: "nuevo", texto: "¿por qué ese?", lee: PREGUNTA("¿Por qué ese?"), espera: { accion: ["codigo", "modelo", "aclara"] }, en: ["tres", "propuesto", "cmp"] },
  { id: "PC-38", fuente: "nuevo", texto: "¿cuánto pagaría al mes por ese?", lee: PREGUNTA("¿Cuánto pagaría al mes por ese?"), espera: { accion: ["codigo", "aclara"], si: [{ re: /\$\d|cuál|Cuál/, por: "no dice cuánto pagaría al mes" }] }, en: ["propuesto"] },
  // ── Lo propio del perfil completo ──
  { id: "PC-39", fuente: "nuevo", texto: "¿hasta cuánto me alcanza?", lee: PREGUNTA("¿Hasta cuánto me alcanza?"), espera: { accion: "codigo", bloque: "tarjeta" }, nota: "la tarjeta del tope dice hasta cuánto le alcanza" },
  { id: "PC-40", fuente: "nuevo", texto: "cambia mi pie a UF 1.200", lee: { intencion: "corrige", datos: [{ clave: "pie", valor: 1200, unidad: "uf" }], corrige: ["pie"] }, espera: { accion: "codigo", si: [{ re: /1\.200/, por: "no dice el pie nuevo" }] } },
  { id: "PC-41", fuente: "nuevo", texto: "¿con qué datos míos estás calculando?", lee: PREGUNTA("¿Con qué datos míos calculas?"),
    // Capa pagada de la tanda 4: la duda la frenó y salió la frase fija. Lo dice el código, con lo que dio la persona.
    espera: { accion: "codigo", si: [{ re: /Calculo con lo que me dijiste: .*UF/, por: "no dice con qué datos calcula" }] } },
  { id: "PC-42", fuente: "nuevo", texto: "muéstrame otros", lee: { intencion: "pide_ver" }, espera: { accion: ["mapa", "codigo"] } },
  { id: "PC-43", fuente: "nuevo", texto: "¿y la comparación que hicimos, cuál ganaba?", lee: PREGUNTA("¿Cuál ganaba en la comparación?"), espera: { accion: ["cmp", "modelo"], no: [{ re: /Toca el primer depto/, cat: "responde_otra", por: "empieza una comparación nueva en vez de contestar sobre la que hicieron" }] }, en: ["cmp"] },
  { id: "PC-44", fuente: "nuevo", texto: "¿qué comuna rinde más?", lee: PREGUNTA("¿Qué comuna rinde más?"), espera: { accion: "codigo", si: COMUNA_SI, no: COMUNA_NO, sinAccion: SIN_TARJETA } },
  // Releídos a mano (tanda 4): «recomendarías» no se leía como «¿cuál me recomiendas?», y la comparación guardada no se podía preguntar.
  { id: "PC-45", fuente: "nuevo", texto: "y cual me recomendarias tu?", lee: PREGUNTA("¿Cuál me recomendarías?"), espera: { accion: "codigo", si: [{ re: /miraría|quedarme con uno|De tus 3/, por: "no dice cuál recomienda" }] }, nota: "iba al modelo" },
  { id: "PC-46", fuente: "nuevo", texto: "¿y la comparación que hicimos, cuál convenía?", lee: PREGUNTA("¿Cuál convenía en la comparación?"), espera: { accion: "cmp", no: [{ re: /Toca el primer depto/, cat: "responde_otra", por: "empieza una comparación nueva en vez de contestar sobre la que hicieron" }] }, en: ["cmp"] },
  // Tanda 5 (simulado «experto» de la tanda 4, turnos 6 y 7): pidió el cap rate neto y el arriendo de los 3, Franco preguntó «Te mostré tres.
  // ¿De cuál te cuento?», la persona insistió «dame los 3 de una vez» y Franco repitió la misma pregunta hasta que se fue. A la segunda no se
  // repite: Franco responde con lo que pueda o va a la duda.
  { id: "PC-47", fuente: "simulados-t4", en: ["tres"], texto: "no po, te pregunte de los 3 cual tiene mejor cap rate neto y a cuanto arriendan cada uno. dame los 3 de una vez, no uno x uno", antes: [{ texto: "ya, pero esos rinden en bruto. de los 3 cual tiene mejor cap rate neto con tus supuestos? y a cuanto arriendan cada uno" }], lee: PREGUNTA("¿Cuál de los 3 tiene mejor cap rate neto y a cuánto arriendan?"), espera: { accion: ["modelo", "codigo"], no: [{ re: /¿De cuál te cuento\?/, por: "repite «¿De cuál te cuento?» después de que la persona pidió los 3" }] } },
  { id: "PC-48", fuente: "variante", variante_de: "PC-47", en: ["tres"], texto: "los tres po, a cuanto arrienda cada uno", antes: [{ texto: "¿y a cuánto se arriendan?" }], lee: PREGUNTA("¿A cuánto arrienda cada uno?"), espera: { accion: ["modelo", "codigo"], no: [{ re: /¿De cuál te cuento\?/, por: "repite «¿De cuál te cuento?»" }] } },
  { id: "PC-49", fuente: "variante", variante_de: "PC-47", en: ["tres"], texto: "te pregunté a cuánto se arrienda", antes: [{ texto: "a cuanto se arrienda?" }], lee: PREGUNTA("¿A cuánto se arriendan?"), espera: { accion: ["modelo", "codigo"], no: [{ re: /¿De cuál te cuento\?/, por: "repite «¿De cuál te cuento?» (la segunda vez)" }] }, nota: "sin «los tres» en la frase: solo la repetición" },
  { id: "PC-50", fuente: "pedido-fabrizio", texto: "¿Que comuna me recomiendas?", lee: PREGUNTA("¿Qué comuna me recomiendas?"), en: ["guardado"], espera: { accion: "codigo", si: COMUNA_SI, no: COMUNA_NO, sinAccion: SIN_TARJETA }, nota: "tanda 5, punto 7 bis: en el preview, con el perfil guardado y tope, salió la versión sin perfil (la conversación no estaba marcada como terminada)" },
  { id: "PC-51", fuente: "pedido-fabrizio", texto: "¿Que comuna me recomiendas?", antes: ["mi pie es UF 1.000"], lee: PREGUNTA("¿Qué comuna me recomiendas?"), en: ["guardado"], espera: { accion: "codigo", si: COMUNA_SI, no: COMUNA_NO, sinAccion: SIN_TARJETA }, nota: "tanda 5, punto 7 bis: el mismo perfil guardado, con el tope ya calculado (Franco ya dijo cuántos le alcanzan) y el guion sin marcar como terminado" },
];
