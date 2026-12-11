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
import { CASOS_PERFIL } from "./perfil-completo";

export type EstadoLente = "lente" | "leones" | "filtrado";
export type CasoLente = Caso & { en: EstadoLente[]; repetir?: boolean };

const PREGUNTA = (q: string) => ({ intencion: "pregunta" as const, pregunta: q });
const VER = (lugar: string) => ({ intencion: "pide_ver" as const, lugar });
const F = "iphone-10dic" as const;
const OFERTA = "Inés de Suárez";
const TOPE = { re: /llegas hasta UF 1\.590/, por: "no dice hasta dónde llega con su perfil" };
const QUEDAN = { re: /\d/, por: "no dice cuántos quedan" };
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
  { id: "LF-28", fuente: F, texto: "ya, muéstramelo porfa", lee: { intencion: "acepta" }, en: ["leones"], espera: { accion: "mapa", lugar: OFERTA } },
];

/** C: la oferta pendiente cruzada con los pedidos del mapa (los mismos que el perfil completo copia del mapa): ninguno es un sí. */
const cruzados: CasoLente[] = CASOS_PERFIL.filter((c) => c.fuente === "variante" && !/In[eé]s de Su[aá]rez/i.test(c.texto)).map((c, i) => ({
  ...c, id: `LO-${String(i + 1).padStart(2, "0")}`, variante_de: c.id, en: ["leones"] as EstadoLente[], espera: { ...c.espera, noVa: OFERTA },
}));

export const CASOS_LENTE: CasoLente[] = [...propios, ...cruzados];
