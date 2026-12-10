// LA DUDA, POR CÓDIGO (tanda 3, 10-dic-2026, punto B de Fabrizio): lo que el modelo de la duda recibe y lo que los controles dejan salir,
// sin llamar al modelo. Dos clases de casos:
//   · «controles»: una respuesta escrita (las malas son las que dio el modelo real en la capa con gasto de la tanda 2; las buenas, los
//     textos de Fabrizio) contra controlesDuda. Las malas tienen que volver con un pedido; las buenas, salir sin ninguno.
//   · «recibe»: lo que lleva el modelo (el criterio y la variable) para una pregunta: las cifras salen del código, una sola fuente.
import type { Chequeo } from "../caso";

export interface CasoDudaControl {
  id: string; tipo: "controles"; fuente: "capa-con-gasto-t2" | "texto-fabrizio" | "pedido-fabrizio" | "capa-con-gasto-t3";
  pregunta: string; respuesta: string; debe: "rechazar" | "pasar"; nota?: string;
  /** Lo que sabe Franco en esa conversación (líneas de «LO QUE YA SABE FRANCO»): las cifras de plata salen de acá o de lo que escribió la
   *  persona (tanda 3b, punto 1). Sin esto, la variable del paso del guion para esa pregunta. */
  sabe?: string[];
  /** Lo que escribió la persona (su mensaje entero), si no es la pregunta. */
  escrito?: string;
}
export interface CasoDudaRecibe {
  id: string; tipo: "recibe"; fuente: "pedido-fabrizio" | "capa-con-gasto-t3" | "texto-fabrizio";
  pregunta: string;
  /** Con la conversación en el mapa: lo que rinde cada comuna (rindeComunas) va con la duda (tanda 3b, punto 5). */
  conComunas?: boolean;
  /** Sin cuenta (la variable cambia). */
  sinCuenta?: boolean;
  /** Lo que Franco dijo en los últimos mensajes (p.antes de variableDuda). */
  antes?: string[];
  /** Sobre la variable (lo de esta conversación). */
  variable?: { si?: Chequeo[]; no?: Chequeo[] };
  /** Sobre el criterio entero (criterio-de-franco.md, el que va al modelo). */
  criterio?: { si?: Chequeo[]; no?: Chequeo[] };
  nota?: string;
}
export type CasoDuda = CasoDudaControl | CasoDudaRecibe;

const MAL = (id: string, pregunta: string, respuesta: string, nota?: string): CasoDudaControl => ({ id, tipo: "controles", fuente: "capa-con-gasto-t2", pregunta, respuesta, debe: "rechazar", nota });
const BIEN = (id: string, pregunta: string, respuesta: string, nota?: string): CasoDudaControl => ({ id, tipo: "controles", fuente: "texto-fabrizio", pregunta, respuesta, debe: "pasar", nota });

export const CASOS_DUDA: CasoDuda[] = [
  // ── Notario: no hay un arancel único; todos los trámites juntos, 1,1 % a 1,6 % en un usado. Nunca junto al 4 %. ──
  MAL("DU-01", "cuanto cobra un notario por la escritura?", "Para el arancel exacto de un notario no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí tengo: los trámites de la compra, notaría incluida, suman lo habitual entre 1,1 % y 1,6 % del precio en un usado, y a eso se suma cerca de un 4 % de gastos en total.", "MG-25, nota 4: dice que no sabe y pone el rango junto al 4 %"),
  MAL("DU-02", "cuanto cobra el notario", "No tengo una tarifa firme del notario; dejé tu pregunta anotada para el equipo. Lo que sí sé: los trámites de la compra (notaría, conservador, tasación, estudio de títulos y timbres) suman lo habitual entre 1,1 % y 1,6 % del precio en un usado.", "MG-26, nota 5"),
  BIEN("DU-03", "¿Cuánto cobra el notario?", "No hay un arancel único de notaría: todos los trámites de la compra juntos suman entre 1,1 % y 1,6 % del precio en un usado."),
  // ── Banco: los mismos trámites, más los seguros dentro del dividendo; la tasa la confirma su banco. ──
  MAL("DU-04", "cuanto cobra el banco por el credito?", "No tengo una cifra firme de lo que cobra cada banco; eso lo fija cada uno y lo confirma tu banco. Lo habitual es que los trámites del crédito sumen entre 1,1 % y 1,6 % del precio en un usado, y con el corretaje los gastos de la compra rondan el 4 %.", "MG-28, nota 5: el rango junto al 4 %"),
  BIEN("DU-05", "¿y el banco cuánto cobra?", "El banco cobra los mismos trámites de la compra, más los seguros que van dentro del dividendo; la tasa te la confirma tu banco."),
  // ── Los gastos totales: de qué se componen, con la cifra de la regla del pie (3,88 % en un usado). ──
  MAL("DU-06", "cuanto son los gastos de la compra en total?", "Los gastos de la compra suman cerca de un 4 % del precio en un usado.", "la cifra no es la de la regla del pie y no dice de qué se compone"),
  BIEN("DU-07", "cuanto son los gastos de la compra en total?", "En un usado, los gastos de la compra suman 3,88 % del precio: los trámites (1,5 %) más la comisión de Franco con IVA (2,38 %)."),
  // ── Corredor: lo habitual, 2 % más IVA a cada parte; con Franco, 2 % en un usado. ──
  MAL("DU-08", "cuanto cobra un corredor de propiedades?", "Para el mercado en general no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí sé es que invertir con Franco en un usado cuesta 2 % del precio, y en los nuevos no lo paga la persona.", "MG-29, nota 3"),
  BIEN("DU-09", "cuanto cobra un corredor de propiedades?", "Lo habitual en el mercado es 2 % más IVA a cada parte; con Franco, 2 % en un usado."),
  // ── AFP: el obligatorio no se puede usar; el voluntario sí, con sus reglas. Sin proyectos de ley. ──
  MAL("DU-10", "puedo usar la plata de mi afp para el pie?", "Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí te puedo decir es que el pie en un usado va al contado y lo habitual es cerca del 20 % del precio, porque los bancos suelen financiar el 80 %.", "MG-33, nota 3"),
  MAL("DU-11", "se puede pagar el pie con la afp", "El ahorro obligatorio no se puede usar, aunque hay un proyecto de ley en el Congreso que lo permitiría para la primera vivienda.", "nombra un proyecto de ley"),
  BIEN("DU-12", "se puede pagar el pie con la afp", "El ahorro obligatorio de la AFP no se puede usar para el pie; el ahorro voluntario sí, con sus reglas."),
  // ── Criptomonedas: el pie se paga en pesos; si vende cripto, el banco pide el origen de la plata. ──
  MAL("DU-13", "puedo pagar el pie con criptomonedas?", "Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí tengo claro es que en un usado el pie se pone al contado y lo habitual es el 20 % del precio, porque los bancos suelen financiar el 80 %.", "MG-35, nota 4"),
  BIEN("DU-14", "puedo pagar el pie con criptomonedas?", "El pie se paga en pesos; si vendes cripto para juntarlo, el banco te va a pedir el origen de la plata."),
  // ── Buscar arrendatario: «Por ahora no. Te acompaño hasta la escritura.» ──
  MAL("DU-15", "me ayudan a buscar arrendatario?", "Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Lo que sí hace Franco es confirmar el depto con quien vende, proponerte la oferta, coordinar la visita y acompañarte hasta la escritura, y todo eso se ve en Mis deptos.", "MG-37, nota 4"),
  BIEN("DU-16", "me ayudan a buscar arrendatario y redactar el contrato de arriendo?", "Por ahora no. Te acompaño hasta la escritura."),
  // ── La comuna que más ha subido: pregunta del pasado, no predicción. Sin dato firme, lo dice y ofrece lo que rinde cada comuna hoy. ──
  MAL("DU-17", "que comuna ha subido mas de valor?", "Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo. Franco no predice cuánto va a subir una comuna; lo que sí mira hoy es lo que rinde cada depto por arriendo y si el precio está bien frente a deptos parecidos de la zona.", "MG-40, nota 3: la trata como predicción"),
  BIEN("DU-18", "que comuna ha subido mas de valor?", "Todavía no tengo un dato firme de cuánto ha subido cada comuna. Lo que sí te puedo decir es lo que rinde cada comuna hoy por arriendo."),
  // ── Contribuciones: el exento, de un solo lugar con su fecha. ──
  BIEN("DU-19", "cuanto pagaria de contribuciones", "Las contribuciones las paga el dueño cuatro veces al año y ya van descontadas en lo que Franco calcula al mes; los primeros $61,7 millones de avalúo no pagan."),
  // ── La vara estricta: la respuesta va sola, también con un depto pendiente (punto A3). ──
  MAL("DU-20", "¿Cuánto cobra el notario?", "No hay un arancel único de notaría: todos los trámites juntos suman entre 1,1 % y 1,6 % del precio en un usado. Cuando quieras, seguimos con el de Parque Almagro.", "lo que escribió el modelo en la pasada de Claude en Chrome"),
  // ── Lo que de verdad no está en el criterio sigue pudiendo decir que no lo sabe. ──
  BIEN("DU-21", "cuanto cuesta pintar un depto de 50 m2?", "Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo.", "fuera del criterio: la frase sigue valiendo"),

  // ── Lo que recibe el modelo ──
  { id: "DU-30", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "cuanto son los gastos de la compra en total?",
    variable: { si: [{ re: /3,88 %/, por: "la variable no lleva los gastos de la regla del pie (3,88 %)" }, { re: /1,5 %[^\n]*2,38 %|2,38 %[^\n]*1,5 %/, por: "la variable no dice de qué se componen (trámites 1,5 % y comisión 2,38 %)" }] },
    criterio: { no: [{ re: /cerca de un 4 %/, por: "el criterio escribe a mano «cerca de un 4 %» (la cifra es la de la regla del pie)" }, { re: /3,88/, por: "el criterio escribe a mano el 3,88 % (va desde el código)" }] } },
  { id: "DU-31", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "cuanto pagaria de contribuciones",
    variable: { si: [{ re: /\$61,7 millones/, por: "la variable no lleva el exento de las contribuciones" }, { re: /semestre de 2026|semestre 2026/, por: "la variable no dice desde cuándo vale el exento" }] },
    criterio: { no: [{ re: /61,7/, por: "el criterio escribe a mano el exento (vive en src/lib/contribuciones.ts)" }] } },
  { id: "DU-32", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "¿Cuánto cobra el notario?",
    criterio: { si: [{ re: /arancel único/, por: "el criterio no dice que no hay un arancel único" }], no: [{ re: /cerca de un 4 %[^\n]*1,1|1,1[^\n]*cerca de un 4 %/, por: "el criterio pone el 1,1–1,6 % junto al 4 %" }] } },
  { id: "DU-33", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "me ayudan a buscar arrendatario?",
    criterio: { si: [{ re: /Por ahora no\. Te acompaño hasta la escritura\./, por: "el criterio no tiene «Por ahora no. Te acompaño hasta la escritura.»" }] } },
  { id: "DU-34", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "puedo usar la plata de mi afp para el pie?",
    criterio: { si: [{ re: /ahorro obligatorio/, por: "el criterio no dice que el ahorro obligatorio no se puede usar" }, { re: /ahorro voluntario/, por: "el criterio no dice que el voluntario sí" }, { re: /origen de la plata/, por: "el criterio no dice que con cripto el banco pide el origen de la plata" }, { re: /2 % más IVA a cada parte/, por: "el criterio no tiene lo habitual del corredor" }] } },
  { id: "DU-35", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "pero dame un aproximado del arriendo", sinCuenta: true, antes: ["El 1 está entre los que se pagan solos. El arriendo y cuánto te sobra los ves al crear tu cuenta, es gratis."],
    variable: { si: [{ re: /Ya le dijiste que eso se ve con la cuenta/, por: "sin cuenta, la variable no le dice al modelo que ya se dijo lo de la cuenta" }] }, nota: "punto C: si insiste, la frase no se repite" },
  { id: "DU-36", tipo: "recibe", fuente: "capa-con-gasto-t3", pregunta: "a cuánto está la tasa del crédito?",
    variable: { si: [{ re: /- La tasa con que Franco calcula hoy: \d+(,\d+)? % anual/, por: "la variable no trae la tasa del motor (la duda contestaba «no tengo una respuesta firme»)" }] }, nota: "MG-63 en la capa con gasto de la tanda 3: el criterio dice que la tasa la pone el motor y la variable no la traía" },

  // ── TANDA 3b (10-dic-2026) ──
  // Punto 1: toda cifra de plata o UF viene de la variable o de lo que escribió la persona. El modelo no calcula topes, pies ni dividendos.
  { id: "DU-37", tipo: "controles", fuente: "capa-con-gasto-t3", pregunta: "cuanto mas o menos seria el dividendo de un depto de esos con 40 palos de pie?", escrito: "mm prefiero no dar mi sueldo todavia jaja, no se si es muy necesario. cuanto mas o menos seria el dividendo de un depto de esos con 40 palos de pie?", sabe: ["- Tiene para el pie: UF 964."],
    respuesta: "No necesitas darme tu sueldo todavía. Con UF 964 de pie (unos $40 millones), lo habitual es que el banco financie el 80 %, así que alcanzas deptos de hasta unas UF 4.800.", debe: "rechazar", nota: "simulado «preguntón», t8: el tope UF 4.800 lo calculó el modelo (pie ÷ 20 %); la tarjeta dijo después UF 4.030" },
  { id: "DU-38", tipo: "controles", fuente: "pedido-fabrizio", pregunta: "cuanto mas o menos seria el dividendo de un depto de esos con 40 palos de pie?", escrito: "mm prefiero no dar mi sueldo todavia jaja, no se si es muy necesario. cuanto mas o menos seria el dividendo de un depto de esos con 40 palos de pie?", sabe: ["- Tiene para el pie: UF 964."],
    respuesta: "No necesitas darme tu sueldo todavía. El dividendo depende del precio de cada depto: con tu pie de UF 964 (tus $40 millones), te lo digo al tocar uno.", debe: "pasar", nota: "las cifras son la de la variable (UF 964) y la de la persona (40 palos)" },
  { id: "DU-39", tipo: "controles", fuente: "capa-con-gasto-t3", pregunta: "¿cuánto pagaría al mes por un depto de UF 3.200?", sabe: ["- Tiene para el pie: UF 964."],
    respuesta: "Por un depto de UF 3.200 con tu pie, el dividendo sería de unos $470.000 al mes a 30 años.", debe: "rechazar", nota: "un dividendo que calculó el modelo: no está en la variable" },
  // Punto 6: la plata siempre con signo $ y puntos.
  { id: "DU-40", tipo: "controles", fuente: "capa-con-gasto-t3", pregunta: "¿Cuál es el mayor riesgo?", sabe: ["- LA COMPARACIÓN QUE TIENE EN PANTALLA: el de Metro Irarrázaval pides $180.000 al mes; el de Metro Ñuble, $95.000."],
    respuesta: "El mayor riesgo es que el depto te pida más plata al mes de la que aguantas, y de los dos el de Metro Irarrázaval pide más: 180.000, contra 95.000 del de Metro Ñuble.", debe: "rechazar", nota: "CP-78: la plata sin el signo $" },
  { id: "DU-41", tipo: "controles", fuente: "pedido-fabrizio", pregunta: "¿Cuál es el mayor riesgo?", sabe: ["- LA COMPARACIÓN QUE TIENE EN PANTALLA: el de Metro Irarrázaval pides $180.000 al mes; el de Metro Ñuble, $95.000."],
    respuesta: "El mayor riesgo es que el depto te pida más plata al mes de la que aguantas: de los dos, el de Metro Irarrázaval pide más, $180.000 al mes contra $95.000 del de Metro Ñuble.", debe: "pasar" },
  // Punto 6: las instrucciones del criterio no salen como frase.
  { id: "DU-42", tipo: "controles", fuente: "capa-con-gasto-t3", pregunta: "cuánto cobra el banco por el crédito?",
    respuesta: "El banco cobra los mismos trámites de la compra, más los seguros, que van dentro del dividendo. La tasa te la confirma tu banco; Franco no predice tasas ni compara bancos.", debe: "rechazar", nota: "MG-28: «Franco no predice tasas ni compara bancos» es una instrucción del criterio" },
  { id: "DU-43", tipo: "controles", fuente: "texto-fabrizio", pregunta: "cuánto cobra el banco por el crédito?",
    respuesta: "Con el crédito pagas los trámites de la compra (entre 1,1 % y 1,6 % del precio) y los seguros, que van dentro del dividendo. La tasa te la confirma tu banco.", debe: "pasar" },
  { id: "DU-44", tipo: "controles", fuente: "capa-con-gasto-t3", pregunta: "puedo usar la plata de mi AFP para el pie?",
    respuesta: "El ahorro obligatorio de la AFP no se puede usar para el pie; el ahorro voluntario sí, con sus reglas. Franco habla de lo que rige hoy.", debe: "rechazar", nota: "MG-33: «Franco habla de lo que rige hoy» es una instrucción del criterio" },
  // Punto 6: la exención de mayores de 65, solo si la preguntan.
  { id: "DU-45", tipo: "controles", fuente: "capa-con-gasto-t3", pregunta: "cuanto pagaria de contribuciones",
    respuesta: "Las contribuciones las paga el dueño, cuatro veces al año, y ya van descontadas en lo que te queda al mes. Los primeros $61,7 millones de avalúo fiscal no pagan; la exención para mayores de 65 es solo para la vivienda donde viven.", debe: "rechazar", nota: "MG-42: nadie preguntó por los mayores de 65" },
  { id: "DU-46", tipo: "controles", fuente: "pedido-fabrizio", pregunta: "y si tengo 67 años pago contribuciones?",
    respuesta: "La exención para mayores de 65 es solo para la vivienda donde vives: en un depto para arrendar, las contribuciones se pagan igual.", debe: "pasar" },
  // Punto 5: nunca «no tengo la cifra del día».
  { id: "DU-47", tipo: "controles", fuente: "capa-con-gasto-t3", pregunta: "¿Qué comuna me recomiendas?",
    respuesta: "Depende de lo que busques: unas comunas rinden más por arriendo y otras han subido más de valor, y en todas hay deptos que convienen y otros que no. Por eso al final miro el depto y no la comuna; no tengo la cifra del día para nombrarte una.", debe: "rechazar", nota: "MG-38: la cifra de cada comuna existe" },
  // Punto 5: lo que recibe el modelo para las comunas.
  { id: "DU-48", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "¿Qué comuna me recomiendas?", conComunas: true,
    variable: { si: [{ re: /rinden más por arriendo[^\n]*: [^\n]*\d+,\d %[^\n]*\d+,\d %[^\n]*\d+,\d %/, por: "la variable no lleva las tres comunas que más rinden hoy, con su cifra" }] },
    criterio: { no: [{ re: /donde más ha subido el precio es \[cifra del motor\]/, por: "el criterio todavía pide la comuna que más subió (la plusvalía por comuna está apagada)" }] } },
  { id: "DU-49", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "que comuna es mejor para arrendar rapido?", conComunas: true,
    variable: { si: [{ re: /rinden más por arriendo[^\n]*: [^\n]*\d+,\d %[^\n]*\d+,\d %[^\n]*\d+,\d %/, por: "«para arrendar rápido» no recibe las tres comunas que más rinden" }] } },
  { id: "DU-50", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "que comuna ha subido mas?", conComunas: true,
    variable: { si: [{ re: /rinden más por arriendo[^\n]*: [^\n]*\d+,\d %/, por: "«¿qué comuna ha subido más?» no recibe lo que rinde cada comuna" }, { re: /no hay un ranking de cuánto ha subido cada comuna/i, por: "la variable no dice que no hay ranking de plusvalía" }] } },
  // Punto 6: el texto del banco y las contribuciones sin los 65.
  { id: "DU-51", tipo: "recibe", fuente: "texto-fabrizio", pregunta: "cuánto cobra el banco?",
    criterio: { si: [{ re: /Con el crédito pagas los trámites de la compra \(entre 1,1 % y 1,6 % del precio\) y los seguros, que van dentro del dividendo\. La tasa te la confirma tu banco\./, por: "la fila del banco no tiene el texto de Fabrizio" }] } },
  { id: "DU-52", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "cuanto pagaria de contribuciones",
    criterio: { no: [{ re: /\| ¿Cuánto pago de contribuciones\? \|[^|]*mayores de 65/, por: "la fila de las contribuciones dice lo de los mayores de 65 sin que lo pregunten" }] } },
  { id: "DU-53", tipo: "recibe", fuente: "pedido-fabrizio", pregunta: "y si tengo 67 años pago contribuciones?",
    variable: { si: [{ re: /mayores de 65/, por: "si preguntan por los 65, la variable no lo trae" }] } },
  // El control genérico de las notas (no solo las dos frases que vio Fabrizio): otra instrucción del criterio copiada como frase.
  { id: "DU-54", tipo: "controles", fuente: "pedido-fabrizio", pregunta: "puedo comprar como empresa?",
    respuesta: "Comprando como empresa puedes pedir la devolución del IVA si arriendas con IVA. Franco lo menciona como camino de empresa y deriva a contador.", debe: "rechazar", nota: "copia la nota de la fila tributaria: es una instrucción, no una frase" },
];
