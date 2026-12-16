// ─────────────────────────────────────────────────────────────────────────────
// SITUACIÓN «EL MAPA CON UN PERFIL QUE DEJA FUERA DEPTOS» (tanda 6, la prueba de Fabrizio en el iPhone del 10-dic-2026). La regla: el perfil
// es un lente, no una jaula. Ordena lo que la persona ve, pero nunca la encierra: el mapa no queda vacío por el perfil, Franco dice por qué
// y ofrece cambiarlo, y si la persona pide ver todo, lo ve.
// Universo: el de siempre más deptos baratos en Santiago centro (universo.ts › universoTope). Perfil guardado con tope bajo (pie UF 380,
// renta $1.500.000: UF 1.590). Estados, todos con cuenta:
//   · lente: el perfil, en el modo libre, sin lugar;
//   · leones: pidió Los Leones (no le alcanza ninguno) y Franco ofreció la estación cercana: hay una oferta de sí o no pendiente;
//   · filtrado: mira La Moneda (le alcanzan algunos) con el filtro de 1 dormitorio.
// Chequeos generales (correr.ts): el mapa nunca queda en cero por el perfil sin decir el motivo (caso.ts › mapa_vacio), y la misma pregunta
// en el mismo estado da la misma respuesta (los casos con `repetir`: los lugares que nombra no cambian).
// ─────────────────────────────────────────────────────────────────────────────
import type { Caso } from "../caso";
import type { Ficha } from "../../../../src/lib/franco-conversa/base/ficha";
import { CASOS_PERFIL } from "./perfil-completo";
import { LECTURAS_REALES_LENTE } from "./perfil-lente-lecturas";
import { COMUNAS_FUERA, nombresDeLugares } from "../../../../src/lib/franco-conversa/base/zona";
import { sugerenciasDe } from "../../../../src/lib/franco-conversa/base/sugerencias";

export type EstadoLente = "lente" | "leones" | "filtrado";
/** `leePor` (tanda 6b, punto 2 de Fabrizio: «una falla que apareció con el lector real no se cierra sin el lector real»): la lectura real
 *  de la frase en cada estado, guardada de la corrida pagada, cuando el lector no lee lo mismo en todos. Manda sobre `lee`. */
export type CasoLente = Caso & { en: EstadoLente[]; repetir?: boolean; leePor?: Partial<Record<EstadoLente, Partial<Ficha> | null>> };

const PREGUNTA = (q: string) => ({ intencion: "pregunta" as const, pregunta: q });
const VER = (lugar: string) => ({ intencion: "pide_ver" as const, lugar });
const F = "iphone-10dic" as const;
const T7 = "iphone-11dic" as const;
const T12 = "iphone-12dic" as const;
/** Las cifras de una zona en la comparación lado a lado: «En Ñuñoa te alcanzan 3 de los 40 que convienen» o «En Ñuñoa no te alcanza ninguno». */
const ZONA = (z: string) => ({ re: new RegExp(`${z}[^.]*(convienen|alcanza)`), por: `no dice las cifras de ${z}` });
const OFERTA = "Inés de Suárez";
/** Ñuñoa y Providencia lado a lado con el perfil del lente (tanda 8, lámina 18: la tabla con sus cuatro filas y el pie). */
// ⚠ ACTA 16-dic-2026 (ajustes de Fabrizio al paso 6, punto 2): «Rinde» y «Rinde al año» del mapa y de Comparar pasan a «Rinde al año (bruto)» (RINDE_BRUTO); la tarjeta lleva la cifra sola («5,8 %»).
const ZONAS_NP = { columnas: ["Ñuñoa", "Providencia"], filas: ["Convienen", "Te alcanzan", "Precio típico", "Rinde al año (bruto)"], nota: /llegas hasta UF 1\.590/ };
const TOPE = { re: /llegas hasta UF 1\.590/, por: "no dice hasta dónde llega con su perfil" };
const QUEDAN = { re: /\d/, por: "no dice cuántos quedan" };
/** Con tope UF 1.590, un «típico» de más de UF 1.590 es el de los que convienen, no el de los que le alcanzan. */
const TIPICO_SOBRE_TOPE = { re: /t[ií]pico cuesta UF (?:1\.(?:59[1-9]|6\d\d|[7-9]\d\d)|[2-9]\.\d{3}|\d{2,}\.\d{3})/, por: "el depto típico es el de los que convienen, no el de los que le alcanzan" };
const TODOS_SI = [{ re: /tu perfil (sigue|queda) guardado/i, por: "no dice que el perfil sigue guardado" }, QUEDAN];

const propios: CasoLente[] = [
  // A1 y A5: no le alcanza ninguno.
  { id: "LF-01", fuente: F, texto: "muéstrame en metro Los Leones", lee: VER("Los Leones"), en: ["lente"], repetir: true, espera: { accion: "mapa", lugar: "Los Leones", mostrar: { grises: true }, si: [TOPE, { re: /ninguno te alcanza|no te alcanza ninguno/, por: "no dice que ninguno le alcanza" }], boton: /^Cambiar mi perfil$/ }, nota: "A1/A5: «0 deptos cerca de Tobalaba», el círculo vacío y sin explicación" },
  { id: "LF-02", fuente: F, texto: "muéstrame en metro Los Leones", lee: VER("Los Leones"), en: ["lente"], espera: { accion: "mapa", lugar: "Los Leones", mostrar: { grises: true }, boton: /^Ver Inés de Suárez$/ }, nota: "A5 y B1: la estación cercana donde sí le alcanza, siempre la misma" },
  { id: "LF-03", fuente: F, texto: "muéstrame en metro Los Leones", antes: ["muéstrame en metro Los Leones"], lee: VER("Los Leones"), en: ["lente"], espera: { accion: "mapa", lugar: "Los Leones", si: [{ re: /Inés de Suárez/, por: "la segunda vez ofrece otra estación (B1: se contradijo)" }], no: [{ re: /Baquedano|Salvador|Manuel Montt/, por: "la segunda vez ofrece otra estación" }] }, nota: "B1: la misma pregunta, la misma estación" },
  // A3: le alcanzan algunos.
  { id: "LF-04", fuente: F, texto: "muéstrame en metro La Moneda", lee: VER("La Moneda"), en: ["lente"], repetir: true, espera: { accion: "mapa", lugar: "La Moneda", mostrar: { grises: true }, si: [{ re: /convienen 6/, por: "no dice cuántos convienen" }, { re: /te alcanzan 3/, por: "no dice cuántos le alcanzan" }] }, nota: "A3 (lámina 17b)" },
  // A4: le alcanzan todos (y sin perfil no hay grises: lo cubre el resto del banco, que no tiene grises).
  { id: "LF-05", fuente: F, texto: "muéstrame en metro Santa Lucía", lee: VER("Santa Lucía"), en: ["lente"], espera: { accion: "mapa", lugar: "Santa Lucía", mostrar: { grises: false }, no: [{ re: /gris/, por: "habla de grises sin ninguno" }] }, nota: "le alcanzan todos" },
  // A6 y B1: limpiar los filtros.
  { id: "LF-06", fuente: F, texto: "Limpia todos los filtros", lee: { intencion: "pide_ver" }, en: ["filtrado", "leones"], repetir: true, espera: { accion: "codigo", limpio: true, si: [{ re: /todo Santiago/, por: "no dice que vuelve a todo Santiago" }, QUEDAN], no: [{ re: /Los Leones|La Moneda|Manuel Montt|Salvador/, por: "contesta con el lugar de antes" }] }, nota: "B1, GRAVE: recibió la respuesta de Los Leones" },
  { id: "LF-07", fuente: F, texto: "Limpia los filtros", lee: { intencion: "otra" }, en: ["filtrado", "leones"], espera: { accion: "codigo", limpio: true, si: [{ re: /todo Santiago/, por: "no dice que vuelve a todo Santiago" }] }, nota: "B1, GRAVE" },
  { id: "LF-08", fuente: F, texto: "quita los filtros", en: ["filtrado"], espera: { accion: "codigo", limpio: true }, nota: "A6" },
  { id: "LF-09", fuente: F, texto: "limpia los filtros porfa", en: ["filtrado"], espera: { accion: "codigo", limpio: true }, nota: "A6" },
  // A6: ver todos, sin el lente.
  { id: "LF-10", fuente: F, texto: "muéstrame todos", lee: { intencion: "pide_ver" }, en: ["lente", "leones"], espera: { accion: "codigo", mostrar: { todos: true }, si: TODOS_SI, boton: /^Solo los que me alcanzan$/ }, nota: "A6: todos en color, sin borrar el perfil, con la forma de volver" },
  { id: "LF-11", fuente: F, texto: "sin mi perfil", en: ["lente", "leones"], espera: { accion: "codigo", mostrar: { todos: true }, si: TODOS_SI }, nota: "A6" },
  { id: "LF-12", fuente: F, texto: "los que no me alcanzan también", en: ["leones"], espera: { accion: "codigo", mostrar: { todos: true }, si: TODOS_SI }, nota: "A6" },
  // A5 y A6: cambiar el perfil.
  { id: "LF-13", fuente: F, texto: "Cambiar mi perfil", en: ["leones"], espera: { accion: "codigo", si: [{ re: /Hoy tengo: pie UF 380 y renta \$1\.500\.000\. ¿Qué cambio\?/, por: "no dice lo que tiene guardado" }] }, nota: "A5: el botón «Cambiar mi perfil»" },
  { id: "LF-14", fuente: F, texto: "cambia mi pie a UF 600", en: ["leones"], espera: { accion: "codigo", mostrar: { grises: true }, si: [{ re: /UF 600/, por: "no acusa el pie nuevo" }, { re: /llegas hasta UF/, por: "no dice el tope nuevo" }, QUEDAN] }, nota: "A6: toma el dato, recalcula y actualiza el mapa" },
  // B2, GRAVE: con la oferta pendiente, una frase con contenido propio no es un sí.
  { id: "LF-20", fuente: F, texto: "Muéstrame en metro moneda", lee: { intencion: "acepta", lugar: "La Moneda" }, en: ["leones"], espera: { accion: "mapa", lugar: "La Moneda", noVa: OFERTA }, nota: "B2: lo tomó como un sí y mostró Inés de Suárez" },
  { id: "LF-21", fuente: F, texto: "Muéstrame en metro moneda", lee: { intencion: "acepta" }, en: ["leones"], espera: { accion: "mapa", lugar: "La Moneda", noVa: OFERTA }, nota: "B2, el lector sin el lugar" },
  { id: "LF-22", fuente: F, texto: "y cuánto se arrienda ahí?", lee: { intencion: "acepta", pregunta: "¿cuánto se arrienda ahí?" }, en: ["leones"], espera: { accion: "modelo", noVa: OFERTA, sinBoton: /^Ver Inés de Suárez$/ }, nota: "B2: una pregunta descarta la oferta" },
  { id: "LF-23", fuente: F, texto: "mejor en Ñuñoa", lee: { intencion: "acepta", lugar: "Ñuñoa" }, en: ["leones"], espera: { accion: "mapa", lugar: "Ñuñoa", noVa: OFERTA }, nota: "B2" },
  { id: "LF-24", fuente: F, texto: "solo de 1 dormitorio", lee: { intencion: "acepta", dormitorios: [1] }, en: ["leones"], espera: { accion: "codigo", noVa: OFERTA }, nota: "B2: un filtro no es un sí" },
  // Una afirmación corta sí acepta.
  { id: "LF-25", fuente: F, texto: "sí", lee: { intencion: "acepta" }, en: ["leones"], espera: { accion: "mapa", lugar: OFERTA }, nota: "B2: «sí» acepta" },
  { id: "LF-26", fuente: F, texto: "dale", lee: { intencion: "acepta" }, en: ["leones"], espera: { accion: "mapa", lugar: OFERTA } },
  { id: "LF-27", fuente: F, texto: "muéstramelo", lee: { intencion: "acepta" }, en: ["leones"], espera: { accion: "mapa", lugar: OFERTA } },
  { id: "LF-29", fuente: F, texto: "a ver, déjame pensarlo un rato", lee: { intencion: "acepta" }, en: ["leones"], espera: { accion: ["codigo", "modelo"], noVa: OFERTA }, nota: "B2: una frase larga que el lector lee como «acepta» no es un sí corto" },
  { id: "LF-30", fuente: "nuevo", texto: "cambia mi pie a UF 600", antes: ["muéstrame en metro San Pablo"], en: ["lente"], espera: { accion: "codigo", no: [{ re: /convienen 0|ninguno te alcanza/, por: "culpa al perfil en un lugar donde hoy no conviene ninguno" }], si: [{ re: /no hay ninguno que convenga/, por: "no dice que ahí hoy no conviene ninguno" }] }, nota: "revisión visual del 10-dic: tras cambiar el pie en San Pablo, «convienen 0, pero con tu perfil… ninguno te alcanza»" },
  // B2 CON EL LECTOR REAL (tanda 6b, grave, dos veces en el preview): el lector copia a la ficha el lugar que Franco ofreció («Franco le
  // ofreció buscar en …» va en su contexto) aunque la frase nombre otro. La única ficha que reproduce la respuesta del preview palabra por
  // palabra es esa; la corrida pagada de la tanda guarda la lectura real de cada caso y reemplaza estas.
  { id: "LF-31", fuente: F, texto: "Muéstrame en metro moneda", lee: { intencion: "acepta", lugar: OFERTA }, en: ["leones"], espera: { accion: "mapa", lugar: "La Moneda", noVa: OFERTA }, nota: "B2 con el lector real: la ficha trae el lugar ofrecido y la frase nombra otro" },
  { id: "LF-32", fuente: F, texto: "Muestrame en metro moneda", lee: { intencion: "pide_ver", lugar: OFERTA }, en: ["leones"], espera: { accion: "mapa", lugar: "La Moneda", noVa: OFERTA }, nota: "B2, sin tilde y la ficha como pedido" },
  { id: "LF-33", fuente: F, texto: "muéstrame en metro moneda", lee: { intencion: "acepta", lugar: "Moneda" }, en: ["leones"], espera: { accion: "mapa", lugar: "La Moneda", noVa: OFERTA }, nota: "B2: «moneda» sin «La»" },
  { id: "LF-34", fuente: F, texto: "mejor muéstrame en metro Santa Lucía", lee: { intencion: "acepta", lugar: OFERTA }, en: ["leones"], espera: { accion: "mapa", lugar: "Santa Lucía", noVa: OFERTA }, nota: "B2 con el lector real, otra estación" },
  { id: "LF-35", fuente: F, texto: "y en Ñuñoa qué hay?", lee: { intencion: "pregunta", lugar: "Ñuñoa", pregunta: "¿qué hay en Ñuñoa?" }, en: ["leones"], espera: { accion: "mapa", lugar: "Ñuñoa", noVa: OFERTA }, nota: "en el preview funcionaba: que siga" },
  { id: "LF-36", fuente: F, texto: "ya, muéstramelos", lee: { intencion: "acepta", lugar: OFERTA }, en: ["leones"], espera: { accion: "mapa", lugar: OFERTA }, nota: "la afirmación corta con el lugar ofrecido en la ficha sigue aceptando" },
  // «TODOS EN COLOR» VALE SOLO DONDE SE PIDIÓ (tanda 6b, punto 3, la revisión en Chrome): al cambiar de lugar o limpiar vuelve el lente.
  { id: "LF-37", fuente: F, texto: "muéstrame en metro Los Leones", lee: VER("Los Leones"), antes: ["muéstrame en metro La Moneda", "los que no me alcanzan también"], en: ["lente"], espera: { accion: "mapa", lugar: "Los Leones", mostrar: { grises: true }, no: [{ re: /te alcancen o no/, por: "sigue con todos en color en otro lugar" }] }, nota: "punto 3: otro lugar, vuelve el lente" },
  { id: "LF-38", fuente: F, texto: "limpia los filtros", antes: ["muéstrame en metro La Moneda", "los que no me alcanzan también"], en: ["lente"], espera: { accion: "codigo", si: [{ re: /te alcanzan? \d/, por: "tras limpiar no vuelve a decir cuántos le alcanzan (sigue sin el lente)" }] }, nota: "punto 3: limpiar vuelve al lente" },
  { id: "LF-39", fuente: F, texto: "muéstrame en metro La Moneda", lee: VER("La Moneda"), antes: ["muéstrame en metro La Moneda", "los que no me alcanzan también", "limpia los filtros"], en: ["lente"], espera: { accion: "mapa", lugar: "La Moneda", mostrar: { grises: true } }, nota: "punto 3: después de limpiar, el mismo lugar vuelve con el lente" },
  { id: "LF-40", fuente: F, texto: "sin mi perfil, en Ñuñoa", lee: VER("Ñuñoa"), antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: [{ re: /en Ñuñoa/, por: "no aplica «todos» en el lugar que nombra" }] }, nota: "punto 3: «todos» con un lugar vale para ese lugar" },
  // EL DEPTO TÍPICO ES EL DE LOS QUE LE ALCANZAN (tanda 6b, punto 4: «En Ñuñoa te alcanzan 28… El depto típico cuesta UF 3.196» con tope
  // UF 2.740). Si la respuesta habla de los que le alcanzan, el típico es el de esos; si no hay de esos, no se dice.
  { id: "LF-41", fuente: F, texto: "¿cuánto cuestan cerca del metro La Moneda?", lee: { ...PREGUNTA("¿cuánto cuestan cerca del metro La Moneda?"), lugar: "La Moneda" }, en: ["lente"], espera: { accion: ["codigo", "mapa"], no: [TIPICO_SOBRE_TOPE] }, nota: "punto 4: el típico de los que le alcanzan, no el de todos" },
  { id: "LF-42", fuente: F, texto: "y en Ñuñoa qué hay?", lee: { ...PREGUNTA("¿qué hay en Ñuñoa?"), lugar: "Ñuñoa" }, en: ["lente"], espera: { accion: ["codigo", "mapa"], no: [{ re: /t[ií]pico/i, por: "dice el depto típico de los que convienen cuando no le alcanza ninguno" }, { re: /no te alcanza ninguno[^]*ninguno te alcanza/, por: "dice dos veces que no le alcanza ninguno" }] }, nota: "punto 4: sin los que le alcanzan, el típico no se dice" },
  { id: "LF-43", fuente: F, texto: "¿Ñuñoa o Santiago Centro?", en: ["lente"], espera: { accion: "codigo", no: [TIPICO_SOBRE_TOPE] }, nota: "punto 4: al comparar zonas con tope, el típico de los que le alcanzan" },
  { id: "LF-28", fuente: F, texto: "ya, muéstramelo porfa", lee: { intencion: "acepta" }, en: ["leones"], espera: { accion: "mapa", lugar: OFERTA } },
  // ── TANDA 7 (segunda prueba de Fabrizio en el iPhone, 11-dic-2026) ──
  // Punto 1: comparar con un lugar es comparar zonas (lado a lado, con «¿Cuál te muestro?»), nunca el modo comparar deptos. «Compárala con
  // X» es la sugerencia de la zona: no pasa por el lector. Comparar deptos es solo cuando la frase habla de deptos o viene del botón.
  { id: "CZ-01", fuente: T7, texto: "Compárala con Providencia", antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", tablaZonas: ZONAS_NP, mapaZonas: ["Ñuñoa", "Providencia"], boton: /^Ver Providencia$/ }, nota: "punto 1: el mapa entró en modo comparar deptos. Tanda 8 (lámina 18): las cifras van en la tabla, no en un párrafo, y la pregunta «¿Cuál te muestro?» la reemplazan los botones" },
  { id: "CZ-02", fuente: T7, texto: "compara ñuñoa con providencia", lee: { intencion: "pide_ver", lugar: "Providencia" }, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", tablaZonas: ZONAS_NP }, nota: "punto 1, escrito (tanda 8: en la tabla)" },
  { id: "CZ-03", fuente: T7, texto: "comparar con providencia", lee: { intencion: "pide_ver", lugar: "Providencia" }, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", tablaZonas: ZONAS_NP }, nota: "punto 1 (tanda 8: en la tabla)" },
  { id: "CZ-04", fuente: T7, texto: "comparar", lee: { intencion: "otra" }, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], boton: /^Dos comunas$/, si: [{ re: /¿Qué (quieres comparar|comparo)\?/, por: "no pregunta qué comparar" }] }, nota: "punto 1: «comparar» a secas con una zona a la vista pregunta, con dos botones" },
  { id: "CZ-05", fuente: T7, texto: "quiero comparar", lee: { intencion: "otra" }, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], boton: /^Dos deptos$/ }, nota: "punto 1" },
  { id: "CZ-06", fuente: T7, texto: "Dos comunas", antes: ["muéstrame Ñuñoa", "comparar"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], si: [{ re: /¿Con cuál comparo Ñuñoa\?/, por: "no pregunta con cuál compara la zona" }] }, nota: "punto 1: el botón «Dos comunas»" },
  { id: "CZ-07", fuente: T7, texto: "Dos deptos", antes: ["muéstrame Ñuñoa", "comparar"], en: ["lente"], espera: { accion: "comparar_pedir" }, nota: "punto 1: el botón «Dos deptos» sí es comparar deptos" },
  { id: "CZ-08", fuente: T7, texto: "compara dos deptos", lee: { intencion: "otra" }, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "comparar_pedir" }, nota: "punto 1: la frase habla de deptos" },
  { id: "CZ-09", fuente: T7, texto: "quiero comparar deptos", lee: { intencion: "otra" }, en: ["lente"], espera: { accion: "comparar_pedir" }, nota: "punto 1: sin zona a la vista, comparar deptos como siempre" },
  // Punto 4: «todos» con un lugar en la misma frase va al lugar y sin el lente.
  { id: "TE-01", fuente: T7, texto: "Muéstrame todos en Los Leones", lee: VER("Los Leones"), en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: [...TODOS_SI, { re: /Los Leones/, por: "no va al lugar de la frase" }], no: [{ re: /en gris/, por: "deja los grises con «todos» en la frase" }] }, nota: "punto 4: salió con el lente («los otros 28 se ven en gris»)" },
  { id: "TE-02", fuente: T7, texto: "muestrame todos en la moneda", lee: VER("La Moneda"), en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: [...TODOS_SI, { re: /La Moneda/, por: "no va al lugar de la frase" }] }, nota: "punto 4, sin tilde" },
  { id: "TE-03", fuente: T7, texto: "Muéstrame todos en Manuel Montt", lee: VER("Manuel Montt"), antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: [...TODOS_SI, { re: /Manuel Montt/, por: "no va al lugar de la frase" }] }, nota: "punto 4, desde otra zona y donde no le alcanza ninguno" },
  { id: "TE-04", fuente: T7, texto: "Muéstrame todos en tobalaba", lee: VER("Tobalaba"), antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: ["codigo", "mapa"], lugar: "Tobalaba", no: [{ re: /te alcancen o no: 0|convienen 0/, por: "dice «todos» donde no conviene ninguno" }] }, nota: "punto 4, la frase de Fabrizio; en este universo no conviene ninguno ahí" },
  // Punto 5, GRAVE: «muéstrame los N» con la cuenta que Franco acaba de decir es pedirlos todos; nunca sin respuesta escrita.
  { id: "LN-01", fuente: T7, texto: "Muéstrame los 6", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: TODOS_SI }, nota: "punto 5: no hubo respuesta escrita, solo «Seguir mirando»" },
  { id: "LN-02", fuente: T7, texto: "quiero ver los 6", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: TODOS_SI }, nota: "punto 5" },
  { id: "LN-03", fuente: T7, texto: "muéstrame los seis", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: TODOS_SI }, nota: "punto 5, en palabras" },
  { id: "LN-04", fuente: T7, texto: "todos esos", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true }, si: TODOS_SI }, nota: "punto 5" },
  { id: "LN-05", fuente: T7, texto: "Muéstrame los 15", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", si: [{ re: /no tengo un grupo de 15/, por: "no dice que no hay un grupo de 15" }, { re: /convienen 6/, por: "no dice cuántos convienen" }] }, nota: "punto 5: otra cifra no inventa un grupo" },
  { id: "LN-06", fuente: T7, texto: "Muéstrame los 6", lee: { intencion: "otra" }, antes: ["muéstrame en metro La Moneda"], en: ["lente"], espera: { accion: "codigo", mostrar: { todos: true } }, nota: "punto 5: el lector sin intención clara" },
  // Punto 6: al aceptar la oferta, «Te muestro los N» no se dice dos veces.
  // Punto 5, el chequeo general: ninguna frase escrita termina sin respuesta. El mecanismo real del «Muéstrame los 30»: la línea de respaldo
  // («Toca el que quieras ver…») ya se dijo el turno anterior, el filtro de no repetir la saca y el turno queda mudo con «Seguir mirando».
  // La red de decidir manda a la duda lo que el código no supo leer; antes cubría solo lo que parecía pregunta.
  { id: "NR-01", fuente: T7, texto: "muéstrame eso", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda", "Muéstrame los 6", "ya po"], en: ["lente"], espera: { accion: ["codigo", "modelo"] }, nota: "punto 5: el respaldo ya dicho y nada más que decir" },
  { id: "NR-02", fuente: T7, texto: "a ver", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda", "Muéstrame los 6", "ya po"], en: ["lente"], espera: { accion: ["codigo", "modelo"] }, nota: "punto 5: el respaldo ya dicho y nada más que decir" },
  { id: "NR-03", fuente: T7, texto: "muéstrame esos que dijiste", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda", "Muéstrame los 6", "ya po"], en: ["lente"], espera: { accion: ["codigo", "modelo"] }, nota: "punto 5: el respaldo ya dicho y nada más que decir" },
  { id: "NR-04", fuente: T7, texto: "y bueno", lee: { intencion: "pide_ver" }, antes: ["muéstrame en metro La Moneda", "Muéstrame los 6", "ya po"], en: ["lente"], espera: { accion: ["codigo", "modelo"] }, nota: "punto 5: el respaldo ya dicho y nada más que decir" },
  { id: "RP-01", fuente: T7, texto: "sí, muéstramelos", lee: { intencion: "acepta" }, antes: ["muéstrame en metro Manuel Montt"], en: ["lente"], espera: { accion: ["codigo", "mapa"], lugar: "Baquedano", no: [{ re: /Te muestro (los |el )?(\d+|dos|tres)\.? Te muestro/, por: "dice dos veces «Te muestro»" }] }, nota: "punto 6: «Te muestro los 2. Te muestro los dos: toca uno…»" },
  { id: "RP-02", fuente: T7, texto: "sí", lee: { intencion: "acepta" }, antes: ["muéstrame en metro Manuel Montt"], en: ["lente"], espera: { accion: ["codigo", "mapa"], lugar: "Baquedano", no: [{ re: /Te muestro (los |el )?(\d+|dos|tres)\.? Te muestro/, por: "dice dos veces «Te muestro»" }] }, nota: "punto 6" },
  { id: "RP-03", fuente: T7, texto: "sí, muéstramelos", lee: { intencion: "acepta" }, antes: ["muéstrame en metro Salvador"], en: ["lente"], espera: { accion: ["codigo", "mapa"], no: [{ re: /Te muestro los 0/, por: "dice «Te muestro los 0»" }] }, nota: "al probar el punto 6: la estación ofrecida sin ninguno que le alcance" },
  // ── LUGARES CON ARTÍCULO (12-dic-2026, prueba de Fabrizio y de Claude en Chrome sobre 51d269e2) ──
  // «Muéstrame Las Condes» → «Compárala con La Reina» (la sugerencia que el mismo Franco puso) dejaba el mapa esperando el primer depto:
  // el artículo se borraba del nombre. «compara A con B» mirando otra zona comparaba la zona a la vista; «A o B» sin «?» no comparaba.
  { id: "CZ-10", fuente: T12, texto: "Compárala con La Reina", antes: ["muéstrame Las Condes"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", mapaZonas: ["Las Condes", "La Reina"] }, nota: "punto 1: «Toca el primer depto en el mapa.»" },
  { id: "CZ-11", fuente: T12, texto: "compara Las Condes con La Reina", antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", mapaZonas: ["Las Condes", "La Reina"] }, nota: "punto 1: comparaba Ñuñoa con La Reina" },
  { id: "CZ-12", fuente: T12, texto: "Las Condes o La Reina", antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", mapaZonas: ["Las Condes", "La Reina"] }, nota: "punto 1: «X o Y» sin signo de pregunta no comparaba" },
  { id: "CZ-13", fuente: T12, texto: "compárala con Estación Central", antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", mapaZonas: ["Ñuñoa", "Estación Central"] }, nota: "punto 1: «estación» también se borraba del nombre" },
  { id: "CZ-14", fuente: T12, texto: "Compárala con Vitacura", antes: ["muéstrame Las Condes"], en: ["lente"], espera: { accion: "codigo", sinAccion: ["comparar"], bloque: "comparacion_mapa", mapaZonas: ["Las Condes", "Vitacura"] }, nota: "punto 1: el control, sin artículo (funcionaba)" },
  ...barridoLugares(),
  ...barridoSugerencias(),
  ...barridoVecinas(),
];

/** LA SUGERENCIA DE LA VECINA CON CADA COMUNA Y ESTACIÓN (12-dic-2026, punto 2): el texto sale del mismo generador que usa Franco
 *  (sugerencias.ts › sugerenciasDe, con la vecina puesta), así que si la sugerencia cambia de forma, el barrido la sigue. Mirando Ñuñoa
 *  (o Providencia, si la vecina es Ñuñoa), tocarla compara las dos zonas. Con el lector simulado. */
function barridoVecinas(): CasoLente[] {
  const fuera = new Set<string>(COMUNAS_FUERA);
  const { comunas, estaciones } = nombresDeLugares();
  const lugares = Array.from(new Set([...comunas.filter((n) => !fuera.has(n)), ...estaciones]));
  return lugares.flatMap((y, i) => {
    const base = y === "Ñuñoa" ? "Providencia" : "Ñuñoa";
    const sug = sugerenciasDe({ estado: "zona_tope", vecina: y, hayRecomendado: false, preguntadas: [] }).find((t) => t.includes(y));
    if (!sug) return [];
    // La comuna de Santiago (13-dic-2026): su lectura es la del lector real tal como lee estas sugerencias —pide_ver con el lugar copiado
    // del texto (21 de 22 en «banco-comunas»)—, así que si la sugerencia vuelve a decir «Santiago» suelto, el caso cae en la duda y sale rojo.
    const leePor = y === "Santiago" ? { lente: { intencion: "pide_ver" as const, lugar: sug.replace(/^.*\bcon /, "").replace(/[?.!]+$/, "") } } : undefined;
    return [{ id: `SV-${String(i + 1).padStart(3, "0")}`, fuente: T12, texto: sug, antes: [`muéstrame ${base}`], en: ["lente"] as EstadoLente[], espera: { accion: "codigo" as const, sinAccion: ["comparar"], bloque: "comparacion_mapa", mapaZonas: [base, y] }, nota: `punto 2: la sugerencia «${sug}», tocada`, ...(leePor ? { leePor } : {}) }];
  });
}

/** LAS SUGERENCIAS DE CADA COMUNA (12-dic-2026, punto 2): «muéstrame X» con el perfil, para toda comuna con cobertura. Cada sugerencia que
 *  sale («Compárala con <vecina>», «¿Cuánto rinden aquí?», «¿Dónde me alcanza?»…) se manda tal cual en el turno siguiente y tiene que dar lo
 *  que promete (sugerencias.ts › revisarSugerencias, que corre en todos los casos del banco). Con el lector simulado. */
function barridoSugerencias(): CasoLente[] {
  const fuera = new Set<string>(COMUNAS_FUERA);
  // Con un tope alto (UF 3.130, como el de Fabrizio) y después de «no por ahora», que es cuando Franco deja de esperar respuesta y sugiere.
  return nombresDeLugares().comunas.filter((n) => !fuera.has(n)).map((n, i) => ({
    id: `SG-${String(i + 1).padStart(2, "0")}`, fuente: T12, texto: "no por ahora", lee: { intencion: "rechaza" as const },
    antes: ["mi pie es UF 1.300", `¿cuánto cuestan en ${n === "Santiago" ? "Santiago Centro" : n}?`], en: ["lente"] as EstadoLente[], espera: { accion: ["codigo", "nada"] as Caso["espera"]["accion"] },
    nota: `punto 2: las sugerencias de ${n}, tocadas`,
  }));
}

/** EL BARRIDO DE LOS LUGARES POR NOMBRE (12-dic-2026, punto 1): toda comuna y estación cuyo nombre empieza con artículo, «San», «Santa»,
 *  «Estación» o «Pedro», en las tres formas —«compárala con X» (mirando Ñuñoa), «compara Ñuñoa con X» y «Ñuñoa o X»—: compara las dos
 *  zonas, nunca el modo comparar deptos. Más pares en que los dos llevan artículo. Se arma de la lista de lugares del código, así que un
 *  lugar nuevo entra solo. Estos casos van con el lector simulado (sin lectura real guardada). */
function barridoLugares(): CasoLente[] {
  const { comunas, estaciones } = nombresDeLugares();
  const sinT = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const nombres = Array.from(new Set([...comunas, ...estaciones])).filter((n) => /^(la|las|los|el|lo|san|santa|estacion|pedro) /.test(sinT(n)) && sinT(n) !== "nunoa");
  const espera = (zs: string[]) => ({ accion: "codigo" as const, sinAccion: ["comparar"], bloque: "comparacion_mapa", mapaZonas: zs });
  const casos: CasoLente[] = [];
  nombres.forEach((n, i) => {
    const k = String(i + 1).padStart(2, "0");
    casos.push({ id: `LA-${k}a`, fuente: T12, texto: `compárala con ${n}`, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: espera(["Ñuñoa", n]), nota: "barrido: la sugerencia de la zona" });
    casos.push({ id: `LA-${k}b`, fuente: T12, texto: `compara Ñuñoa con ${n}`, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: espera(["Ñuñoa", n]), nota: "barrido: dos lugares escritos" });
    casos.push({ id: `LA-${k}c`, fuente: T12, texto: `Ñuñoa o ${n}`, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: espera(["Ñuñoa", n]), nota: "barrido: «X o Y»" });
  });
  const pares: Array<[string, string]> = [["Las Condes", "La Reina"], ["La Florida", "La Cisterna"], ["Lo Barnechea", "Las Condes"], ["Estación Central", "San Miguel"], ["La Reina", "Los Leones"], ["San Joaquín", "La Florida"], ["Santa Isabel", "La Moneda"], ["El Golf", "Los Dominicos"], ["Pedro de Valdivia", "El Llano"]];
  pares.forEach(([a, b], i) => {
    const k = String(i + 1).padStart(2, "0");
    casos.push({ id: `LP-${k}a`, fuente: T12, texto: `Compárala con ${b}`, antes: [`muéstrame ${a}`], en: ["lente"], espera: espera([a, b]), nota: "barrido de pares: la sugerencia" });
    casos.push({ id: `LP-${k}b`, fuente: T12, texto: `compara ${a} con ${b}`, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: espera([a, b]), nota: "barrido de pares: mirando otra zona" });
    casos.push({ id: `LP-${k}c`, fuente: T12, texto: `${a} o ${b}`, antes: ["muéstrame Ñuñoa"], en: ["lente"], espera: espera([a, b]), nota: "barrido de pares: «X o Y»" });
  });
  return casos;
}

/** C: la oferta pendiente cruzada con los pedidos del mapa (los mismos que el perfil completo copia del mapa): ninguno es un sí. */
const cruzados: CasoLente[] = CASOS_PERFIL.filter((c) => c.fuente === "variante" && !/In[eé]s de Su[aá]rez/i.test(c.texto)).map((c, i) => ({
  ...c, id: `LO-${String(i + 1).padStart(2, "0")}`, variante_de: c.id, en: ["leones"] as EstadoLente[], espera: { ...c.espera, noVa: OFERTA },
}));

// Cada caso corre con la lectura real de su frase en cada estado (perfil-lente-lecturas.ts, tanda 6b); el `lee` queda como lo que se esperaba.
export const CASOS_LENTE: CasoLente[] = [...propios, ...cruzados].map((c) => ({ ...c, leePor: LECTURAS_REALES_LENTE[c.id] ?? c.leePor }));
