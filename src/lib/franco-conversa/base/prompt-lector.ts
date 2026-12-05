// ─────────────────────────────────────────────────────────────────────────────
// EL PROMPT DEL LECTOR (05-dic-2026, encargo de Fabrizio «el modelo lee cada frase escrita, el código decide»). El modelo recibe lo mínimo
// —la frase, la última pregunta abierta, lo último que dijo Franco, lo que hay en pantalla y los datos ya anotados— y devuelve la ficha
// cerrada de `ficha.ts`. No decide nada ni redacta nada: lee. Módulo PURO (sin red).
// ─────────────────────────────────────────────────────────────────────────────
import type { EstadoConversacion, PreguntaAbierta } from "./estado";
import { CLAVES_FICHA, INTENCIONES, UNIDADES } from "./ficha";

export const MODELO_LECTOR = "claude-haiku-5-5";

export const ESQUEMA_FICHA = {
  type: "object",
  additionalProperties: false,
  required: ["intencion", "datos", "tipo_renta", "compra", "corrige", "lugar", "dormitorios", "depto", "eco", "al_contado", "pregunta"],
  properties: {
    intencion: { type: "string", enum: [...INTENCIONES] },
    datos: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["clave", "valor", "unidad"],
        properties: { clave: { type: "string", enum: [...CLAVES_FICHA] }, valor: { type: "number" }, unidad: { type: "string", enum: [...UNIDADES] } },
      },
    },
    tipo_renta: { anyOf: [{ type: "string", enum: ["contrato", "boletas"] }, { type: "null" }] },
    compra: { anyOf: [{ type: "string", enum: ["solo", "dos"] }, { type: "null" }] },
    corrige: { type: "array", items: { type: "string", enum: [...CLAVES_FICHA] } },
    lugar: { anyOf: [{ type: "string" }, { type: "null" }] },
    dormitorios: { anyOf: [{ type: "array", items: { type: "integer" } }, { type: "null" }] },
    depto: { anyOf: [{ type: "integer" }, { type: "null" }] },
    eco: { type: "boolean" },
    al_contado: { type: "boolean" },
    pregunta: { anyOf: [{ type: "string" }, { type: "null" }] },
  },
} as const;

export const REGLAS_LECTOR = `Lees UNA frase que una persona le escribió a Franco, un asesor que ayuda a encontrar un depto usado para invertir en el Gran Santiago, y devuelves una ficha en JSON. No respondes a la persona ni decides qué hacer: solo dices qué dijo.

CAMPOS
- intencion: lo principal que hace la frase. pide_ver (quiere ver deptos, una zona, un filtro), da_datos (da datos suyos), corrige (dice que un dato que dio antes estaba mal y lo cambia), pregunta (hace una pregunta), acusa_recibo (ok, gracias, entendido, repite lo que Franco dijo), acepta (sí a lo que Franco le ofreció), rechaza (no a lo que Franco le ofreció, o no quiere dar un dato), elige_depto (se refiere a uno de los deptos de la pantalla para verlo), quiere_invertir (quiere comprar o que Franco le gestione un depto), se_despide, otra.
- datos: solo los datos de la persona que la frase AFIRMA, cada uno con su clave, su valor y su unidad:
  · renta: lo que gana al mes, líquido (si compra con alguien y dice el total de los dos, «ganamos 3,5», es la renta total y compra = dos).
  · renta2: lo que gana la otra persona con la que compra («ella gana 1,2», «mi señora 1,5»); entonces renta es solo lo suyo. Si lo último que dijo Franco habla de la renta de la otra persona y la frase da un monto sin decir de quién es («la correcta es 1.200.000», «súmala»), ese monto es renta2.
  · pie: lo que tiene ahorrado para el pie o para invertir («tengo 40 de pie», «80 palos disponibles», «80 millones cash»).
  · deudas: lo que paga al mes en otras deudas («no tengo deudas» = 0).
  · edad: sus años.
  · preaprobacion: el crédito que el banco ya le preaprobó.
  · tope_precio: el precio máximo de los deptos que quiere ver («muéstrame hasta UF 2.100», «deptos hasta 4.540»).
- Unidades y montos: escribe el valor completo. «2 palos», «2 millones», «2,8» o «2.8» hablando de sueldo o de pie son 2.000.000 o 2.800.000 pesos; «800 lucas» son 800.000 pesos; «unas 1.085 UF» son 1085 en uf; la edad va en años. Si dice UF, la unidad es uf; si no, pesos (salvo la edad). Un sueldo de un solo dígito o con decimales («gano 2,5», «ganando 1.9») son millones de pesos, y un pie de dos cifras sin unidad («tengo 40 de pie», «30 de pie») son millones de pesos (40.000.000).
- Si Franco acaba de preguntar un dato y la frase empieza con la respuesta suelta («36.», «29», «0, no tengo»), ese es el dato preguntado.
- NO son datos (no van en datos): porcentajes («cap rate sobre 5 %», «el 2 %»), cantidades de deptos, de dormitorios o de meses («tengo 2 deptos», «1 mes al año»), montos negados («8 palos no los tengo»), ejemplos o supuestos («en un depto de 100 palos serían 2 millones»), y las cifras que Franco dijo y la persona cita, repite o cuestiona («me dijiste 2.740», «esos 679», «me tienes con 5 años»: eso es una queja sobre lo anotado, no un dato nuevo, salvo que en la misma frase dé el valor bueno).
- Un dato dicho dentro de una pregunta también lo afirma: «gano 1.900.000 líquidos pero no tengo nada ahorrado para el pie, ¿igual puedo invertir?» = renta 1.900.000 pesos y pie 0 pesos.
- Un dato que la persona vuelve a afirmar igual que antes («te dije 45 palos de pie») sí va en datos, con su valor.
- tipo_renta: contrato o boletas, si lo dice. compra: solo o dos (con pareja o con alguien), si lo dice.
- corrige: las claves que la persona dice que estaban mal y cambia («no, 2,4», «perdón, 2,2», «ella gana 1,2, no 1,5»). Si solo repite un dato o se queja sin dar otro valor, va vacío.
- lugar: la comuna, el barrio, la estación de metro o la ciudad donde quiere buscar, escrita como se llama («stgo» = Santiago, «Viña» = Viña del Mar). null si no pide buscar en un lugar; cuando nombra una calle o una estación para referirse a un depto de la pantalla («el de Cumming»), eso es depto, no lugar. Si pregunta cuál de dos zonas conviene («¿Ñuñoa o Providencia?»), es una pregunta y lugar es null.
- dormitorios: los dormitorios que pide filtrar o pregunta si hay («2 dorm» = [2]; «¿y de 1 dormitorio?», «¿ni de 1 dormitorio hay?» = [1]); null si no pide.
- depto: el número (1, 2 o 3) del depto de la pantalla al que se refiere, por su número («el 1», «el primero») o por su nombre o su estación según la lista de la pantalla. null si no se refiere a uno de esos.
- eco: true si repite, como acuse o como pregunta, una cifra que Franco acaba de decir («ya ok, 1.917 UF entonces», «¿eso es lo que me prestan? ¿1.920 UF?»). Esa cifra no va en datos.
- al_contado: true si dice que compra sin crédito (al contado, cash, «no voy a pedir crédito»). Un «sin crédito» que habla de una cifra («el cap rate sin crédito», «la rentabilidad sin considerar crédito») no es comprar al contado: false.
- pregunta: si hace una o más preguntas, el texto de lo que pregunta, breve y en sus palabras; null si no pregunta nada (un pedido como «muéstrame…» no es pregunta, ni un saludo como «hola», ni lo que quiere o busca: «quiero algo de 2 dormitorios cerca del metro Salvador» es pregunta null).

Los datos anotados y lo que dijo Franco son contexto para entender la frase: no los copies a la ficha. La ficha dice solo lo que dice ESTA frase: si la frase no nombra el tipo de renta, los dormitorios o un lugar, esos campos van en null aunque estén anotados.

Responde solo el JSON.`;

const PREGUNTA: Record<string, string> = {
  renta: "cuánto recibe al mes, líquido", pie: "cuánto tiene para el pie", edad: "su edad", deudas: "cuánto paga al mes en otras deudas",
  tipoRenta: "cómo recibe sus ingresos (contrato o boletas)", compra: "si compra solo o con alguien", donde: "dónde buscar", preaprobado: "si tiene preaprobación del banco",
  financiamiento: "cuánto le financia el banco", experiencia: "si es su primera inversión",
};
export function preguntaAbiertaEnPalabras(pa: PreguntaAbierta | null): string {
  if (!pa) return "ninguna";
  if (pa.tipo === "dato" || pa.tipo === "aclarar") return `Franco le preguntó ${PREGUNTA[pa.clave] ?? pa.clave}`;
  if (pa.tipo === "propuesta") return "Franco le ofreció algo (ver deptos, ver uno, avanzar) y espera un sí o un no";
  if (pa.tipo === "alternativa") return `Franco le ofreció buscar en ${pa.lugar}`;
  if (pa.tipo === "afinar") return "Franco le preguntó si busca algo en especial";
  return "Franco le ofreció avisarle de deptos nuevos";
}

/** Lo que cambia por frase (va después del bloque fijo, que queda en caché). */
export function variableLector(p: { frase: string; preguntaAbierta: PreguntaAbierta | null; franco: string[]; pantalla: string[]; perfil: Record<string, unknown> }): string {
  const anotados = Object.entries(p.perfil).filter(([, v]) => v != null && v !== "").map(([k, v]) => `${k}: ${typeof v === "number" ? v.toLocaleString("es-CL") : v}`).join("; ");
  return [
    `<pregunta_abierta>${preguntaAbiertaEnPalabras(p.preguntaAbierta)}</pregunta_abierta>`,
    `<franco_dijo>${p.franco.join(" / ").slice(-900) || "(nada)"}</franco_dijo>`,
    `<pantalla>${p.pantalla.join(" ").slice(0, 700) || "(nada)"}</pantalla>`,
    `<datos_anotados>${anotados || "(ninguno)"} (renta, renta2 y deudas en pesos; pie y preaprobado en UF)</datos_anotados>`,
    `<frase>${p.frase}</frase>`,
  ].join("\n");
}

export const perfilDelEstado = (e: EstadoConversacion) => Object.fromEntries(Object.entries(e.perfil).map(([k, v]) => [k, v?.valor]));

/** Los parámetros de la llamada (los mismos en la ruta y en el examen). */
export function paramsLector(modelo: string, variable: string) {
  return {
    model: modelo, max_tokens: 400,
    // Sin pensar: es una lectura corta y el tiempo cuenta. Haiku 5.5 acepta «disabled»; Sonnet 5.5 lo rechaza y se apaga con «between_tools».
    thinking: modelo.includes("haiku") ? { type: "disabled" } : { type: "between_tools" },
    output_config: { format: { type: "json_schema", schema: ESQUEMA_FICHA } },
    system: [{ type: "text", text: REGLAS_LECTOR, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: variable }],
  };
}
