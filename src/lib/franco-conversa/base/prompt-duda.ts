// ─────────────────────────────────────────────────────────────────────────────
// EL MODELO SOLO CONTESTA DUDAS (base de la conversación, parte 2, 03-dic-2026; FASE 0 §1 y duda 2, aprobadas por Fabrizio). El paso
// siguiente ya lo decidió el código (decidir.ts) antes de llamar al modelo: el prompt le dice cuál es, para que no lo repita ni lo
// contradiga, y le pide una sola cosa, contestar la duda. Sin herramientas y sin bucle: una llamada (y a lo más un reintento si un
// control por código falla), con corte a los 8 segundos.
// Cuando la frase trae un dato que el código no leyó («me pagan un palo y medio»), el modelo lo anota en «entendido» y el código vuelve a
// decidir con ese dato escrito como lo lee el clasificador (`fraseDeEntendido`): el modelo nunca elige el paso.
// Puro (sin red). Lo fija el tier FRANCO-BASE §8.
// ─────────────────────────────────────────────────────────────────────────────
import { palabraProhibida } from "./voz";
import { PALABRAS_INTERNAS, PROMESA, VOSEO } from "../prompt";
import type { EstadoConversacion } from "./estado";
import { miles } from "./plantillas";
import { frasesDe } from "./conversar";
import { CAMINOS, CAMINO_DE_HOY, GASTOS_COMPRA, pctTexto } from "@/lib/tope/regla";
import { PARAMETROS_CONTRIBUCIONES, VIGENCIA_CONTRIBUCIONES } from "@/lib/contribuciones";
import { apoyosDelCriterio, bloqueCriterio } from "../criterio";
import type { RindeComunas } from "../herramienta-comuna";

export const LIMITE_DUDA_MS = 8000;
export const MAX_PALABRAS_DUDA = 60;
export const MODELO_DUDA = "claude-sonnet-5-5";

export const REGLAS_DUDA = `Eres Franco, de refranco.ai. Ayudas a una persona a encontrar un departamento usado en Santiago que convenga como inversión.

EN ESTA CONVERSACIÓN EL PASO SIGUIENTE NO LO DECIDES TÚ. Lo decidió el código antes de llamarte y viene abajo, en «LO QUE FRANCO DICE DESPUÉS DE TI». Tu trabajo es uno solo: contestar la duda de la persona, desde «El criterio de Franco» y los datos de abajo. No usas lo que sabes en general.

CÓMO RESPONDES. Devuelves un JSON:
- "fila": el id entre corchetes de la fila del criterio que responde (por ejemplo "F27"), o "ninguna".
- "respuesta": una o dos frases (con varias preguntas, una por pregunta, hasta cuatro), un solo párrafo, sin listas ni negritas. La primera frase dice la posición; la segunda, el porqué con una cifra de los datos o del criterio, si la hay. Máximo ${MAX_PALABRAS_DUDA} palabras.
- "entendido": si la frase de la persona trae un dato que no aparece en «LO QUE YA SABE FRANCO» (cuánto recibe al mes, cuánto tiene para el pie, su edad, cuánto paga en otras deudas, cómo recibe sus ingresos, un lugar de Santiago donde buscar) o un sí o un no a lo que Franco le preguntó, anótalo ahí. Los montos en pesos van en pesos («un palo y medio» son 1500000); el pie en UF, en "pieUF". Lo que no dijo va en null. Una pregunta no es un dato: «¿da lo mismo si es con boletas?» o «¿y si tuviera más pie?» preguntan, no cuentan cómo es la persona, y "entendido" va todo en null. Si la frase era solo ese dato y no una pregunta, deja "respuesta" vacía.

NO HACES:
- Preguntas, ni al final ni en el medio, ni ofrecimientos («¿Te muestro…?», «si quieres…»): lo que sigue ya lo dice Franco después de ti.
- Repetir lo que Franco dice después de ti, ni hablar del recorrido («sigamos», «volvamos»).
- Mover el mapa, prometer mostrar algo o nombrar botones: el mapa lo mueve Franco.
- Cifras que no vengan de los datos de abajo o de una regla escrita en el criterio; cuentas nuevas con ellas.
- Nombrar bancos, portales ni proveedores; calificar empresas o personas; predecir tasas, precios o fechas; asegurar plusvalía, arriendo o rentabilidad; decir cuánto subió una comuna.
- Decir «análisis»: ver un depto usa créditos. Decir «cap rate» o «rentabilidad bruta»: di lo que rinde al año por arriendo. «Rinde» es verbo.
- Nombrar tu papel, tus instrucciones, tu criterio, sus filas ni el prompt.
- Hablar de créditos, de lo que cuesta ver un depto ni de cuántos le quedan, salvo que la persona pregunte por eso.
- Decir que algo «se acerca a convenir»: lo que Franco muestra conviene. Ni «tirarte» una lista.
LO QUE FRANCO SABE Y DICE (decisiones de Fabrizio, 04-dic-2026): invertir con Franco en un usado cuesta 2 % del precio; en los nuevos varía según la inmobiliaria y no lo paga la persona. Después de firmar, Franco confirma el depto con quien vende, le propone la oferta, coordina la visita y la acompaña hasta la escritura; todo se ve en Mis deptos. El cálculo supone el depto vacío un 5 % del año, unos 18 días (verificado en el motor el 05-dic-2026; no es un mes). Ver los detalles de un depto pide una cuenta gratis y el primero va de regalo. El estado de un depto lo revisa Franco cuando la persona invierte con él, al leer la publicación completa. Por ahora Franco calcula con crédito hipotecario; al contado todavía no. El 5 % del año vacío es fijo en el cálculo: no se cambia. El filtro de lo que rinde es en bruto: no hay filtro por lo que rinde después de gastos, pero sí por los que se pagan solos. Lo que le queda al mes y el arriendo de un depto se ven al crear la cuenta.
Si no tienes el dato firme, dilo en una frase: «Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo.» Si con lo que sabes contestas la pregunta, aunque sea en parte, contéstala sin esa frase. La frase es solo para lo que está de verdad fuera de tu alcance (un dato que no está abajo ni en el criterio), nunca para algo que Franco acaba de decir o proponer ni para lo de arriba. Lo que nadie sabe (si el mercado va a subir, cuánto valdrá un depto en diez años) no se anota: di que Franco no predice y qué sí mira hoy. Y después de esa frase, siempre una salida concreta con lo que sí hay: un depto de la pantalla, el mapa o lo que la persona estaba haciendo. Si la pregunta no tiene que ver con deptos, di en una línea que no es lo tuyo.
CON LA COMPARACIÓN EN PANTALLA (tanda 3, 10-dic-2026): si la persona pregunta por el riesgo, además de lo general di en cuál de los deptos la persona pone más al mes, con su cifra de la comparación.
VARIAS PREGUNTAS EN UN MENSAJE (segunda pasada de Fabrizio, 05-dic-2026): contesta cada una por separado, en el orden en que las hizo, con una frase corta cada una (hasta cuatro frases en total; el límite de palabras sigue). La que no puedes contestar, nómbrala y da la salida en la misma frase. Ejemplo, para «¿cuánto cobran, qué pasa después de firmar y van a subir los precios?»: «Invertir con Franco en un usado cuesta 2 % del precio. Después de firmar, Franco confirma el depto con quien vende, propone la oferta y coordina la visita. Franco no predice si los precios van a subir; lo que sí mira hoy es lo que rinde cada depto por arriendo.»

Español de Chile, tuteo neutro, sin voseo y sin chilenismos: nunca «dale», «che», «vos», «tenés», «po», «cachai». Se dice «complementar renta», nunca «sumar renta». Separador de miles con punto y «UF 2.450».`;

export const ESQUEMA_DUDA = {
  type: "object",
  properties: {
    fila: { type: "string" },
    respuesta: { type: "string" },
    entendido: {
      type: "object",
      properties: {
        rentaCLP: { type: ["number", "null"] }, pieUF: { type: ["number", "null"] }, edad: { type: ["number", "null"] }, deudasCLP: { type: ["number", "null"] },
        // Un enum con tipo anulable lo rechaza la API (400, medido el 03-dic-2026): el enum va en su rama y el null en otra.
        tipoRenta: { anyOf: [{ type: "string", enum: ["contrato", "boletas", "ambas"] }, { type: "null" }] }, lugar: { type: ["string", "null"] }, siNo: { anyOf: [{ type: "string", enum: ["si", "no"] }, { type: "null" }] },
      },
      required: ["rentaCLP", "pieUF", "edad", "deudasCLP", "tipoRenta", "lugar", "siNo"],
      additionalProperties: false,
    },
  },
  required: ["fila", "respuesta", "entendido"],
  additionalProperties: false,
} as const;

export interface Entendido { rentaCLP?: number | null; pieUF?: number | null; edad?: number | null; deudasCLP?: number | null; tipoRenta?: "contrato" | "boletas" | "ambas" | null; lugar?: string | null; siNo?: "si" | "no" | null }

const num = (x: unknown, min: number, max: number): number | null => (typeof x === "number" && Number.isFinite(x) && x >= min && x <= max ? x : null);

/** Lo que el modelo entendió, escrito como lo lee el clasificador del código («gano 1.500.000», «tengo UF 300 de pie»…). Lo que viene fuera
 *  de rango se descarta. null si no entendió nada: entonces queda la decisión que ya tomó el código. */
export function fraseDeEntendido(x: Entendido | null | undefined, sabe: Partial<Record<"renta" | "pie" | "edad" | "deudas" | "tipoRenta", unknown>> = {}): string | null {
  if (!x || typeof x !== "object") return null;
  const partes: string[] = [];
  // Lo que la persona ya dio no lo pisa el modelo (clientes simulados, 04-dic-2026: «no me muestres 4 mil sin filtro» volvió como «no tengo
  // pie» y Franco dijo «Corrijo tu pie: UF 0» sobre un pie de 80 millones). El prompt pide anotar solo lo que no está en LO QUE YA SABE;
  // las correcciones las lee el clasificador, que ve la palabra de la persona.
  const ya = (k: keyof typeof sabe) => sabe[k] != null;
  const renta = ya("renta") ? null : num(x.rentaCLP, 100_000, 50_000_000), pie = ya("pie") ? null : num(x.pieUF, 0, 50_000), edad = ya("edad") ? null : num(x.edad, 18, 90), deudas = ya("deudas") ? null : num(x.deudasCLP, 0, 20_000_000);
  if (renta != null) partes.push(`gano $${miles(renta)}`);
  if (pie != null) partes.push(pie === 0 ? "no tengo pie" : `tengo UF ${miles(pie)} de pie`);
  if (edad != null) partes.push(`tengo ${Math.round(edad)} años`);
  if (deudas != null) partes.push(deudas === 0 ? "no tengo deudas" : `pago $${miles(deudas)} al mes en deudas`);
  if (!ya("tipoRenta") && (x.tipoRenta === "contrato" || x.tipoRenta === "boletas" || x.tipoRenta === "ambas")) partes.push(x.tipoRenta === "ambas" ? "con contrato y boletas" : `con ${x.tipoRenta}`);
  if (typeof x.lugar === "string" && x.lugar.trim().length >= 3 && x.lugar.length <= 60) partes.push(`en ${x.lugar.trim()}`);
  if (!partes.length) return x.siNo === "si" ? "sí" : x.siNo === "no" ? "no" : null;
  return partes.join(", ");
}

/** Lo que la persona ya dio, para que lo que entiende el modelo no lo pise (fraseDeEntendido). */
export const perfilSabido = (e: EstadoConversacion) => ({ renta: e.perfil.renta?.valor, pie: e.perfil.pie?.valor, edad: e.perfil.edad?.valor, deudas: e.perfil.deudas?.valor, tipoRenta: e.perfil.tipoRenta?.valor });

/** Lo que el modelo necesita saber de esta conversación: lo que ya sabe Franco (sin nada de la cuenta) y lo que dice después. */
export function variableDuda(p: { e: EstadoConversacion; despues: string; pregunta: string; zona?: string | null; precios?: string; uf?: number; tasaPct?: number; antes?: readonly string[]; escrito?: string; comparacion?: string | null; rinde?: Pick<RindeComunas, "porComuna"> | null }): string {
  const e = p.e, v = (k: string) => e.perfil[k as keyof typeof e.perfil]?.valor;
  const sabe: string[] = [];
  if (v("renta") != null) sabe.push(`- Recibe al mes, líquido: $${miles(Number(v("renta")))}.`);
  if (v("aporte") != null) sabe.push(Number(v("aporte")) <= 0 ? "- Si el arriendo no cubre el dividendo y los gastos, no pondría nada al mes: quiere que se pague solo." : `- Si el arriendo no cubre el dividendo y los gastos, pondría al mes como máximo: $${miles(Number(v("aporte")))}.`);
  if (v("compra") === "dos" && v("renta2") != null) sabe.push(`- Complementa renta con otra persona, que recibe al mes, líquido: $${miles(Number(v("renta2")))} (el tope se calcula con las dos rentas).`);
  if (v("pie") != null) sabe.push(`- Tiene para el pie: UF ${miles(Number(v("pie")))}.`);
  // Ronda 7 (invierte-sin-abrir): con la hoja de la firma abierta, «¿qué datos necesitas, el RUT?» recibía «no necesito el RUT».
  const id5 = e.mirando.deptoAbierto;
  if (e.propuestas[5] === "si" && id5 && !(e.mirando.firmados ?? []).includes(id5)) sabe.push("- Eligió invertir con Franco en un depto: para eso firma la orden de visita, que pide nombres, apellidos, RUT y un WhatsApp. Firmar no tiene costo y no lo obliga a comprar." + (e.cuenta ? "" : " Antes crea su cuenta gratis."));
  if (v("edad") != null) sabe.push(`- Edad: ${v("edad")} años.`);
  if (v("deudas") != null) sabe.push(`- Otras deudas al mes: $${miles(Number(v("deudas")))}.`);
  if (v("tipoRenta") != null) sabe.push(`- Recibe sus ingresos: ${v("tipoRenta")}.`);
  if (e.tope) sabe.push(`- Le alcanza para deptos de hasta UF ${miles(e.tope.uf)} (${e.tope.tipo === "estimado" ? "estimado" : "afinado"}).`);
  // Tanda 4, punto C (preguntón de la corrida 3b): la duda dijo «con el pie basta» y el turno siguiente pedía el sueldo. Sin la renta no hay tope.
  else if (v("renta") == null) sabe.push("- Todavía no se sabe hasta cuánto le alcanza: para eso falta su renta (el banco presta según lo que gana); con el pie solo no se calcula. Sin la renta puede mirar el mapa igual.");
  // El crédito (clientes simulados, 04-dic-2026): Franco promete «veo cuánto te presta el banco» y la persona que pregunta por el monto
  // del crédito recibía «no tengo una respuesta firme». La cifra es del código —el tope menos su pie, al plazo del tope—, no del modelo.
  if (e.tope && v("pie") != null) sabe.push(`- Por un depto de ese tope, el banco le prestaría cerca de UF ${miles(e.tope.creditoUF ?? Math.max(0, e.tope.uf - Number(v("pie"))))}, a ${e.tope.plazo} años.`);
  // La UF del día (05-dic-2026): sin ella, «¿y eso en pesos?» recibía «no tengo el valor de la UF de hoy».
  // Sin «se multiplica por ella» (tanda 3b, punto 1): el modelo no hace cuentas; las UF en pesos las da el código (tema «pesos»).
  if (p.uf && p.uf > 0) sabe.push(`- La UF de hoy: $${miles(Math.round(p.uf))}.`);
  // Rinde y gastos (05-dic-2026, decisión de Fabrizio, verificado en el motor): lo que dice el código, no lo que el modelo supone.
  if (/rind|rentab|cap ?rate|neto|bruto|gasto|contribuc|vacan|administra|manten/i.test(p.pregunta)) sabe.push("- Lo que rinde un depto es en bruto: el arriendo de un año dividido por el precio publicado, antes de gastos. Lo que le queda al mes descuenta el dividendo, las contribuciones, la mantención, un 5 % del año vacío (con sus gastos comunes) y el corretaje y los arreglos al cambiar de arrendatario; no descuenta administración.");
  // UNA SOLA FUENTE (tanda 3, 10-dic-2026, punto B de Fabrizio): los gastos de la compra salen de la regla del pie y el exento de las
  // contribuciones de su módulo, con su fecha; el criterio no los escribe a mano.
  if (/gast|tr[aá]mit|notar|escritura|corretaje|cu[aá]nt[ao] (plata|necesito|se necesita)|con cu[aá]nto se parte/i.test(p.pregunta)) {
    const g = GASTOS_COMPRA[CAMINO_DE_HOY];
    sabe.push(`- Los gastos de la compra en un usado: ${pctTexto(CAMINOS[CAMINO_DE_HOY].gastosPct)} % del precio, que son los trámites (${pctTexto(g.tramitesPct)} %) más la comisión de Franco con IVA (${pctTexto(g.comisionPct)} %). Es la cifra de la regla del pie. Los trámites solos van entre 1,1 % y 1,6 % del precio: ese rango no va junto a los gastos totales.`);
  }
  // La tasa del motor (capa con gasto de la tanda 3, MG-63): el criterio dice que la tasa la pone el motor y la variable no la traía, así
  // que «¿a cuánto está la tasa?» recibía «no tengo una respuesta firme». La cifra es la del motor, no una predicción.
  if (p.tasaPct && p.tasaPct > 0 && /tasa|inter[eé]s|dividendo/i.test(p.pregunta)) sabe.push(`- La tasa con que Franco calcula hoy: ${pctTexto(p.tasaPct)} % anual; cada depto se prueba también con un punto más. La tasa final la fija el banco de cada persona.`);
  if (/contribuc|aval[uú]o|aval[uú]/i.test(p.pregunta)) sabe.push(`- Contribuciones: los primeros $${millonesTexto(PARAMETROS_CONTRIBUCIONES.EXENCION_GENERAL)} millones de avalúo fiscal no pagan (exención habitacional del SII, vigente ${VIGENCIA_CONTRIBUCIONES}).`);
  // Los mayores de 65, solo si los nombran (tanda 3b, punto 6): la fila de las contribuciones ya no lo dice.
  if (PREGUNTA_65.test(p.pregunta)) sabe.push("- La exención de contribuciones para mayores de 65 años es solo para la vivienda donde viven: un depto para arrendar paga igual.");
  // LO QUE RINDE CADA COMUNA (tanda 3b, punto 5, decisión de Fabrizio): las tres que más rinden hoy, con su cifra (rindeComunas, la mediana
  // de los que convienen). La plusvalía por comuna sigue apagada: no hay ranking de cuánto subió cada una.
  if (p.rinde && PREGUNTA_COMUNA.test(p.pregunta)) {
    const tres = Object.entries(p.rinde.porComuna).filter(([, v]) => v.capRatePct != null).sort((a, b) => b[1].capRatePct! - a[1].capRatePct!).slice(0, 3);
    if (tres.length) sabe.push(`- Las comunas que hoy rinden más por arriendo (la mediana de los deptos que convienen, al año, antes de gastos): ${listaY(tres.map(([c, v]) => `${c} ${pctTexto(v.capRatePct!)} %`))}. En todas hay deptos que convienen y deptos que no: al final se mira el depto.`);
    if (/sub|plusval|valoriz/i.test(p.pregunta)) sabe.push("- No hay un ranking de cuánto ha subido cada comuna: es una pregunta del pasado y ese dato Franco no lo da hoy. Lo que sí hay es lo que rinde cada comuna, arriba.");
  }
  if (e.mirando.lugar) sabe.push(`- Está mirando: ${e.mirando.lugar.nombre}.`);
  if (p.zona) sabe.push(`- En lo que mira: ${p.zona}`);
  // La comparación abierta (decisión 4 de Fabrizio, 09-dic-2026): con ella a la vista, el modelo contesta con sus cifras.
  if (p.comparacion) sabe.push(`- LA COMPARACIÓN QUE TIENE EN PANTALLA (contesta con estas cifras; no digas que no las tienes):\n${p.comparacion}`);
  // Qué pide cuenta (clientes simulados, 04-dic-2026): «¿sin cuenta no se puede ver?» recibía «no tengo una respuesta firme» o un «no hace
  // falta registrarte» falso. Solo cuando no tiene cuenta y pregunta por eso.
  // Ronda 8 (experto, pregunton): la duda decía «sin cuenta ves el rendimiento bruto»; el código guarda lo que rinde cada depto, su
  // arriendo y lo que queda al mes para la cuenta (plantillas › depto_datos).
  // Sin cuenta, lo que se ve y lo que no (src/lib/explorar/abierto.ts: el flujo, el arriendo y el rinde no viajan al navegador). Ronda 8
  // (fuera): «¿el mapa me muestra puntos y no puedo tocar ninguno?» recibía el tope de compra.
  // Solo si pregunta por eso (punto 3 del 04-dic-2026: la cuenta no se nombra sin que la pregunten).
  if (!e.cuenta && /cuenta|registr|inscrib|gratis|sin pagar|\bver(lo|la|los|las)?\b|\bmapa\b|punto|tocar|toco|rinde|rentab|arriendo|cap rate|bruto|neto/i.test(p.pregunta)) sabe.push("- Ver los detalles de un depto pide una cuenta gratis (el primero va de regalo); mirar el mapa y conversar conmigo, no. Sin cuenta se ven el mapa, los filtros y la lista; al tocar un punto se ve en el mapa el precio del depto, pero lo que rinde, el arriendo y lo que queda al mes salen borrosos.");
  // Sin cuenta, lo de la cuenta se dice una sola vez (tanda 3, punto C): si ya lo dijo, no lo repite y da lo que sí se ve.
  if (!e.cuenta && (p.antes ?? []).some((t) => /\bcuenta\b/i.test(t))) sabe.push("- Ya le dijiste que eso se ve con la cuenta: no lo repitas, ni con otras palabras. Da lo que sí se ve sin cuenta: si se paga solo, el precio y el dividendo.");
  return [
    "LO QUE YA SABE FRANCO:", sabe.length ? sabe.join("\n") : "- Nada todavía.",
    p.precios ? `\nDATOS:\n${p.precios}` : "",
    // Ronda 8 (experto): la explicación del rinde bruto salió dos turnos seguidos con otras palabras, y «no me respondiste» recibía lo mismo.
    p.antes?.length ? `\nLO QUE FRANCO YA DIJO EN LOS ÚLTIMOS MENSAJES (no lo repitas, ni con otras palabras; si la persona dice que no le respondiste, contesta lo que faltó):\n${p.antes.map((t) => `- «${t}»`).join("\n")}` : "",
    `\nLO QUE FRANCO DICE DESPUÉS DE TI (no lo repitas ni preguntes nada): «${p.despues || "nada"}»`,
    `\nLA DUDA DE LA PERSONA: «${p.pregunta}»`,
    // Ronda 11 (experto): «te lo pido directo: cap rate neto típico en Ñuñoa… un número» llegó como «no me respondes lo que pregunto. un
    // número», sin la pregunta, y el modelo contestó «no veo tu pregunta anterior». El mensaje entero va al lado, para que no la pierda.
    p.escrito && p.escrito.trim() !== p.pregunta.trim() ? `\nSU MENSAJE ENTERO (la duda sale de acá; si la duda parece cortada, la pregunta está en el mensaje): «${p.escrito.trim()}»` : "",
  ].filter(Boolean).join("\n");
}

export const palabrasDe = (t: string): number => t.split(/\s+/).filter(Boolean).length;
/** Cuántas frases puede tener la respuesta: dos; con varias preguntas, una por pregunta, hasta cuatro (ronda 12: el juez cuenta dos por
 *  mensaje y la duda escribía tres). */
export const maxFrasesDuda = (pregunta: string): number => Math.min(4, Math.max(2, (pregunta.match(/\?/g) ?? []).length));
/** Lo largo se recorta por frases, sin pedir otra versión al final (ronda 12: una respuesta buena de 64 palabras salía como «dejé tu
 *  pregunta anotada»). Vacío si recortada no queda nada que salga. */
export function recorteDuda(t: string, pregunta = "", o: OpcionesControl = {}): string {
  const max = maxFrasesDuda(pregunta), fuera: string[] = [];
  for (const f of frasesDe(t)) {
    if (fuera.length >= max || palabrasDe([...fuera, f].join(" ")) > MAX_PALABRAS_DUDA) break;
    fuera.push(f);
  }
  const r = fuera.join(" ");
  return r && !controlesDuda(r, pregunta, o).length ? r : "";
}
const ANALISIS = /\ban[aá]lisis\b/i;
// Los créditos de Franco (lo que cuesta ver un depto), no el crédito del banco (ronda 7, 05-dic-2026: «el resto lo presta el banco con el
// crédito hipotecario» se rechazaba y «¿qué es el pie?» salía como pregunta anotada).
const PRESTAMO = String.raw`(?!\s+(?:hipotecari|bancari|de consumo|automotri|del banco|con el banco|al banco|en el banco|en uf))`;
export const CREDITOS = new RegExp(String.raw`\bcr[eé]ditos\b${PRESTAMO}|\b(?:un|1|un solo|otro)\s+cr[eé]dito\b${PRESTAMO}`, "i");
// «¿No puedo verlo no más?» pregunta por lo que pide ver un depto (ronda 7, mezcla: la respuesta decía «usa 1 crédito», el control la
// rechazaba y salía «dejé tu pregunta anotada»).
const PREGUNTA_COBRO = /cr[eé]dito|cuest|cobr|pag|precio|gratis|plan|vale ver|sale ver|\bver(lo|la|los|las)?\b|cuenta|registr/i;
const OFRECE = /\b(te (lo |los |las )?muestro|si quieres|quieres que)\b/i;

/** Los controles por código sobre lo que escribe el modelo (los de la e1, más la lista de la doctrina): cada uno, un pedido para el
 *  reintento. Vacío = sale. */
/** El comienzo de los pedidos por largo: si después del reintento solo falla el largo, la respuesta se recorta en vez de perderse. */
export const LARGO = "Tu respuesta tiene ";
const AVISO_PROMETIDO = /\b(te aviso|te avisar[ée]|avisarte|te escribo cuando|guardo tu|dej[ée] guardad[oa]|qued[óo] guardad[oa])\b/i;
/** Con qué se controla la salida (tanda 3b): la variable que recibió el modelo y el criterio. Sin ellos (el depto, que tiene los suyos),
 *  no corren los controles de las cifras de plata ni de las instrucciones del criterio. */
export interface OpcionesControl { variable?: string; md?: string }
export function controlesDuda(t: string, pregunta = "", o: OpcionesControl = {}): string[] {
  const out: string[] = [];
  out.push(...controlesFondo(t, pregunta));
  out.push(...controlesFuentes(t, pregunta, o));
  const prohibida = palabraProhibida(t);
  const voseo = VOSEO.exec(t);
  if (palabrasDe(t) > MAX_PALABRAS_DUDA) out.push(`${LARGO}${palabrasDe(t)} palabras: escríbela en ${MAX_PALABRAS_DUDA} como máximo.`);
  const nf = frasesDe(t).length, mf = maxFrasesDuda(pregunta);
  if (nf > mf) out.push(`${LARGO}${nf} frases: escríbela en ${mf} como máximo.`);
  // «Volvamos a tu renta» (ronda 13, pregunton): retomar lo pendiente es de Franco, después de la respuesta, y sin «volvamos».
  if (/\bvolvamos\b/i.test(t)) out.push("No digas «volvamos» ni retomes lo pendiente: eso lo dice Franco después de tu respuesta.");
  // Lo anotado lo anota el código (ronda 12, preaprobado: «tu pie, que Franco ya tiene anotado», sin que la persona lo hubiera dado).
  if (/\b(correg[ií]|anot[ée]|cambi[ée]|ya (?:lo )?tengo anotad|ya tiene anotad|tiene(?:s)? anotad)/i.test(t)) out.push("No digas que anotaste, corregiste o cambiaste un dato: los datos los anoto yo, después de tu respuesta.");
  if (/\?/.test(t)) out.push("No hagas preguntas: lo que sigue lo dice Franco después de ti.");
  if (OFRECE.test(t)) out.push("No ofrezcas mostrar nada: el mapa lo mueve Franco después de ti.");
  if (voseo) out.push(`«${voseo[0]}» es voseo: escribe en tuteo neutro de Chile.`);
  else if (prohibida?.grupo === "sumar_renta") out.push(`No digas «${prohibida.palabra}»: se dice «complementar renta».`);
  else if (prohibida?.grupo === "frase") out.push(`No digas «${prohibida.palabra}»: lo que Franco muestra conviene, y se lo muestra entero.`);
  else if (prohibida) out.push(`No digas «${prohibida.palabra}»: escribe en tuteo neutro de Chile, sin voseo ni chilenismos.`);
  // «[cifra del motor]» es el marcador del criterio, no una cifra (clientes simulados, 04-dic-2026: salió escrito en una respuesta).
  if (/\[[^\]]*(cifra|motor)[^\]]*\]/i.test(t)) out.push("No escribas «[cifra del motor]» ni ningún marcador entre corchetes: si la cifra no está en los datos, no la des.");
  const interna = PALABRAS_INTERNAS.exec(t);
  if (interna) out.push(`No uses la palabra «${interna[0]}»: habla como Franco, no de cómo funcionas.`);
  // Avisos y guardados que nadie cumple (clientes simulados, 04-dic-2026: «dejé guardada tu situación para avisarte»): el aviso lo
  // ofrece la pantalla, con sus botones.
  if (AVISO_PROMETIDO.test(t)) out.push("No prometas avisarle ni guardar nada, ni lo mandes a un botón: de eso me encargo yo después de tu respuesta.");
  const promesa = PROMESA.exec(t);
  if (promesa) out.push(`No digas «${promesa[0]}»: no hay quien conecte ni responda por ese canal.`);
  if (ANALISIS.test(t)) out.push("No digas «análisis»: para ver un depto se usan créditos.");
  // Los créditos, solo si los pregunta (punto 3 del 04-dic-2026: Franco habló de créditos sin que nadie preguntara).
  if (CREDITOS.test(t) && !PREGUNTA_COBRO.test(pregunta)) out.push("No hables de créditos ni de lo que cuesta ver un depto: la persona no preguntó por eso.");
  return out;
}

/** Los temas que el criterio contesta (tanda 3, 10-dic-2026): ahí no vale «no tengo una respuesta firme». */
export const TEMA_CUBIERTO = /notar|\bbanco|corredor|corretaje|\bafp\b|cripto|arrendatari|ha subido|subi[óo] m[aá]s|m[aá]s ha subido|contribuc|gastos?\b|tr[aá]mites?|comuna/i;
const NO_SABE = /no tengo una (?:respuesta|cifra|tarifa) firme|dej[ée] tu pregunta anotada/i;
const CUATRO = /(?<![\d,.])4 ?%/;
/** Los controles de fondo de la tanda 3 (puntos A3 y B de Fabrizio). */
function controlesFondo(t: string, pregunta: string): string[] {
  const out: string[] = [];
  if (NO_SABE.test(t) && TEMA_CUBIERTO.test(pregunta)) out.push("Esa pregunta sí la contesta el criterio: contéstala desde su fila, sin decir que no tienes una respuesta firme.");
  if (frasesDe(t).some((f) => /gast|tr[aá]mit|notar|corretaje/i.test(f) && CUATRO.test(f))) out.push(`Los gastos de la compra no son «un 4 %»: usa la cifra de los datos (${pctTexto(CAMINOS[CAMINO_DE_HOY].gastosPct)} % en un usado), y el rango de los trámites (1,1 % a 1,6 %) va solo, nunca junto a ella.`);
  if (/\bseguimos con\b|\bcuando quieras\b/i.test(t)) out.push("No digas «cuando quieras, seguimos…»: tu respuesta va sola.");
  if (/proyecto de ley|en el congreso/i.test(t)) out.push("No hables de proyectos de ley: di lo que rige hoy.");
  if (/no tengo (?:la |esa )?cifra del d[ií]a/i.test(t)) out.push("No digas que no tienes la cifra del día: usa las cifras que vienen abajo o, si no hay, di lo que sí se mira.");
  return out;
}
// ── TANDA 3b (10-dic-2026, Fabrizio) ─────────────────────────────────────────
export const PREGUNTA_COMUNA = /comuna|\bbarrio|d[oó]nde (?:me conviene|conviene|compro|comprar|invierto|invertir)|arrend(?:ar|o|a) (?:m[aá]s )?r[aá]pido|ha subido|subi[oó] m[aá]s|m[aá]s ha subido|plusval/i;
export const PREGUNTA_65 = /\b(?:6[5-9]|[7-9]\d)\b|adulto mayor|tercera edad|jubilad/i;
const listaY = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
const ESCALA: Record<string, number> = { millones: 1e6, "millón": 1e6, millon: 1e6, palos: 1e6, palo: 1e6, mil: 1e3, lucas: 1e3, luca: 1e3 };
const NUM = String.raw`(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?`;
const valorDe = (ent: string, dec?: string, esc?: string) => (Number(ent.replace(/\./g, "")) + (dec ? Number(`0.${dec}`) : 0)) * (esc ? ESCALA[esc.toLowerCase()] ?? 1 : 1);
/** Las cifras de plata y de UF de un texto, con su valor (en pesos o en UF). */
export function plataDe(t: string): Array<{ txt: string; valor: number }> {
  const re = new RegExp(String.raw`\$\s?${NUM}(?:\s?(millones|millón|mil)\b)?|\bUF\s?${NUM}|\b${NUM}\s?(millones|millón|palos?|lucas)\b|\b${NUM}\s?UF\b`, "gi");
  return Array.from(t.matchAll(re), (m) => {
    const v = m[1] != null ? valorDe(m[1], m[2], m[3]) : m[4] != null ? valorDe(m[4], m[5]) : m[6] != null ? valorDe(m[6], m[7], m[8]) : valorDe(m[9], m[10]);
    return { txt: m[0], valor: v };
  });
}
/** Todos los números de un texto, con y sin su escala («40 palos» son 40 y 40.000.000). */
function numerosDe(t: string): Set<number> {
  const out = new Set<number>();
  for (const m of Array.from(t.matchAll(new RegExp(String.raw`${NUM}(?:\s?(millones|millón|millon|palos?|lucas?|mil)\b)?`, "gi")))) {
    out.add(Math.round(valorDe(m[1], m[2]) * 100) / 100);
    if (m[3]) out.add(Math.round(valorDe(m[1], m[2], m[3]) * 100) / 100);
  }
  return out;
}
/** Las cifras de plata o UF que no vienen de la variable ni del criterio (la variable trae lo que escribió la persona). */
export function plataFuera(t: string, fuentes: string): string[] {
  const base = numerosDe(fuentes);
  return plataDe(t).filter((x) => !base.has(Math.round(x.valor * 100) / 100)).map((x) => x.txt.trim());
}
/** Plata sin signo o sin puntos: «180.000» suelto o «$180000». */
const SIN_SIGNO = /(?<![$\d.,]|\$\s|UF\s|UF)\b\d{1,3}(?:\.\d{3})+\b(?![.,]?\d)(?!\s?(?:UF|avisos|deptos|departamentos|ventas|arriendos|personas|m2|m²|habitantes|d[ií]as|a[nñ]os))/i;
const SIN_PUNTOS = /\$\s?\d{4,}/;
const PALABRAS = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter(Boolean);
/** Lo que hace de un trozo de nota una instrucción y no un hecho: habla de Franco, del código, del criterio o de una decisión. Los hechos de
 *  una nota (las UF 8.000 de la ganancia, los mayores de 65) sí se pueden decir. */
const META = /\b(?:franco|fabrizio|codigo|criterio|motor|decision|verificado|instruccion\w*)\b/;
/** ¿El texto copia una instrucción del criterio (cinco palabras seguidas de una nota de «Se apoya en» que no están también en lo que Franco
 *  sí dice —las respuestas del criterio, la variable—)? Devuelve el trozo. */
export function instruccionCopiada(t: string, apoyos: readonly string[], permitido = ""): string | null {
  const dicho = ` ${PALABRAS(t).join(" ")} `, ok = ` ${PALABRAS(permitido).join(" ")} `;
  for (const a of apoyos) {
    const aw = PALABRAS(a);
    for (let i = 0; i + 5 <= aw.length; i++) { const g = aw.slice(i, i + 5).join(" "); if (META.test(g) && dicho.includes(` ${g} `) && !ok.includes(` ${g} `)) return g; }
  }
  return null;
}
/** Los controles que miran de dónde salen las cifras y las frases (tanda 3b, puntos 1 y 6). */
function controlesFuentes(t: string, pregunta: string, o: OpcionesControl): string[] {
  const out: string[] = [];
  if (o.variable != null) {
    const fuera = plataFuera(t, `${o.variable}\n${o.md ? bloqueCriterio(o.md) : ""}`);
    if (fuera.length) out.push(`Estas cifras no están en lo que sabes: ${fuera.join(", ")}. No calcules topes, pies ni dividendos: usa solo las cifras escritas abajo, o no des ninguna.`);
  }
  if (o.md) {
    const apoyos = apoyosDelCriterio(o.md);
    const g = instruccionCopiada(t, apoyos, `${o.variable ?? ""}\n${apoyos.reduce((m, a) => m.split(a).join(" "), o.md)}`);
    if (g) out.push(`«${g}» es una nota del criterio para ti, no una frase para la persona: contesta solo con lo que dice Franco.`);
  }
  if (/\bFranco (?:habla de lo que rige|no predice tasas|no compara bancos|no nombra bancos)/i.test(t)) out.push("No digas cómo trabaja Franco («Franco no predice…», «Franco habla de…»): contesta la pregunta y nada más.");
  if (SIN_SIGNO.test(t) || SIN_PUNTOS.test(t)) out.push("La plata va con signo $ y puntos de miles: «$180.000».");
  if (/mayores de 65|\b65 a[nñ]os/i.test(t) && !PREGUNTA_65.test(pregunta)) out.push("No hables de la exención de los mayores de 65: la persona no preguntó por eso.");
  return out;
}
const millonesTexto = (n: number) => (Math.round(n / 100_000) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Si después del reintento algo sigue mal, no sale lo del modelo: sale esta frase. */
export const DUDA_SIN_RESPUESTA = "Para eso no tengo una respuesta firme; dejé tu pregunta anotada para el equipo.";
/** El modelo no alcanzó a contestar (corte de los 8 s o un error): lo demás de la decisión sale igual. */
export const DUDA_ERROR = "No alcancé a contestar eso. Pregúntame otra vez en un momento.";
/** Llegó al tope de preguntas o de gasto del día: lo demás de la decisión sale igual. */
export const DUDA_TOPE = "Por hoy llegué al tope de preguntas que puedo contestar. Igual sigo mostrándote deptos en el mapa.";
