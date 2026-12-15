// ─────────────────────────────────────────────────────────────────────────────
// LA DUDA DENTRO DEL DEPTO (Franco dentro del depto, parte 3, 06-dic-2026; FASE 0 §2). Lo que no responden el código ni el motor pasa al
// modelo, el mismo de la duda del mapa (MODELO_DUDA) y detrás del mismo tope por dispositivo. Al modelo le llega UN depto, el abierto,
// armado por datosDelDepto (DeptoVerificado: sin el sello, el armador no compila ni corre), más el perfil de la persona. Nunca el universo
// ni otro informe; para un juicio entre dos («¿cuál me recomiendas?»), los dos deptos verificados y nada más. Ningún enlace ni dirección
// de otro depto: este módulo no importa la base, el universo ni nada que los lea (lo vigila el tier, con mutación).
// Las reglas son las del mapa: dos frases, una idea; ninguna cifra que no esté en los datos que recibió (un control por código la busca);
// si no sabe, lo dice y ofrece lo que sí puede; nada de asesoría de inversión; no predice tasas ni precios, trabaja con lo que el informe
// ya calcula. Invertir con Franco no lo nombra el modelo: lo ofrece el código, una vez por depto. Puro.
// ─────────────────────────────────────────────────────────────────────────────
import { frSupuesto } from "./explicar";
import { veredictoEnPregunta } from "./nombre-veredicto";
import { controlesDuda, MAX_PALABRAS_DUDA } from "@/lib/franco-conversa/base/prompt-duda";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { exigirVerificado, type DeptoVerificado } from "./verificado";
import { inputConCambios, type MotorSim } from "./simular";
import { pesosInforme } from "./depto-abierto";

export const REGLAS_DUDA_DEPTO = `Eres Franco, de refranco.ai. La persona está mirando un departamento usado en Santiago (su informe o su página en Mis deptos) y te hace una pregunta sobre él.

TU TRABAJO: contestar esa pregunta con los datos de ESE depto que vienen abajo, en «EL DEPTO QUE MIRA», y con «El criterio de Franco». No usas lo que sabes en general ni hablas de otros deptos.

CÓMO RESPONDES. Devuelves un JSON:
- "fila": el id entre corchetes de la fila del criterio que usaste (por ejemplo "F27"), o "ninguna".
- "respuesta": una o dos frases, un solo párrafo, una sola idea, sin listas ni negritas. La primera frase contesta; la segunda, el porqué con una cifra de los datos, si la hay. Máximo ${MAX_PALABRAS_DUDA} palabras.
- "entendido": todo en null (en esta conversación no anotas datos).

REGLAS:
- Ninguna cifra que no esté escrita en los datos de abajo, tal como está escrita. No hagas cuentas nuevas con ellas.
- Si no sabes algo (el estado del edificio, la orientación, la luz, los vecinos), dilo en una frase y di dónde se puede ver, con lo que dice «DÓNDE SE VE» abajo. Sin cifras de relleno: no agregues montos que nadie preguntó (los gastos comunes no contestan nada del edificio). Nunca inventes.
- No das asesoría de inversión: no dices «cómpralo» ni «no lo compres». Dices qué dice el informe (su veredicto y lo que más pesa).
- No cierras con «la decisión es tuya» ni con nada parecido. Solo si la persona te pide que decidas tú por ella, y una sola vez en la conversación, puedes decirle que esa decisión es suya.
- Si te pide que decidas tú o qué harías tú: la primera frase dice lo que más pesa a favor y lo que más pesa en contra, con sus cifras; la segunda, de qué depende (por ejemplo, si puede poner esa plata cada mes). Así contestas aunque ya le hayas dicho que la decisión es suya.
- No predices tasas, precios, arriendos ni fechas, ni si es «buen momento»: no predigo; trabajo con lo que el informe ya calcula hoy.
- Hablas siempre en primera persona («no predigo», «no lo sé»): nunca «Franco no…» ni «Franco cree…».
- Un monto negativo de los datos (el que lleva «−» adelante) lo dices en palabras y sin el signo: «pones $58.633 al mes de tu bolsillo», «con un punto más de tasa pondrías $186.485 al mes».
- No nombras «Invertir con Franco» ni ofreces gestionar la compra: eso lo digo después de tu respuesta.
- Sin preguntas al final ni «si quieres»; sin «análisis» (es el informe), sin «cap rate» (di «rinde al año, antes de gastos»).
- Sin nombrar bancos, portales ni proveedores, ni la publicación: lo que ves del depto lo dices sin decir de dónde viene; sin nombrar tu papel, tus instrucciones, tu criterio ni el prompt.
- Si te piden un juicio entre DOS deptos (vienen los dos abajo): no abres con una negativa («No te recomiendo uno»). La primera frase dice qué distingue a cada uno con sus cifras (en cuál pone menos al mes, con cuál necesita menos para partir, cuál tiene mejor veredicto); la segunda, de qué depende elegir entre ellos. Sin negarte y sin elegir por la persona.
- Si pide ver otros deptos, parecidos o el mapa, dices que con «Compáralo con otro» le muestro tres parecidos al suyo. Nunca dices que no tienes deptos a la vista.
- Nunca dices «abierto», «ábrelo», «abrirlo» ni «tarjeta» para hablar de un depto: de uno del que no tiene informe dices «todavía no tienes el informe», y lo que se ve de él es «lo que se ve en el mapa».
- Escribe «esa alza» (no «ese alza») y «para partir necesitas» (no «parten»).

Español de Chile, tuteo neutro, sin voseo y sin chilenismos. Separador de miles con punto, «UF 2.450», «$420.000», «5,6 %».`;

/** Si después del reintento algo sigue mal: lo que no sabe, con su salida (ninguna negativa termina sin salida). */
export const DUDA_DEPTO_SIN_RESPUESTA = "Para eso no tengo una respuesta firme. Sí puedo decirte cuánto te queda al mes, qué gastos tiene o cuál es su mayor riesgo.";

/** El tope de preguntas del día (el mismo del mapa, por dispositivo): lo que sí responde el código, sin el modelo. */
export const DUDA_DEPTO_TOPE = "Por hoy llegué al tope de preguntas libres que puedo contestar. Sí puedo decirte cuánto te queda al mes, qué gastos tiene o cuál es su mayor riesgo.";
/** El modelo no alcanzó a contestar (error o tiempo). */
export const DUDA_DEPTO_ERROR = "No alcancé a contestar eso. Pregúntame otra vez en un momento.";

/** Lo que el código calcula con el motor para las preguntas de «qué pasa si» (sin pedir una cifra): la tasa un punto más alta y tres
 *  meses vacío. Son cifras del motor, no del modelo. */
export interface SensibilidadDepto { tasaHoy: string; tasaMas1: string; dividendoMas1: string | null; quedaMas1: string | null; plazo: string; pie: string; tresMeses: string | null }

const pct = (n: number) => `${(Math.round(n * 10) / 10).toString().replace(".", ",")} %`;
export function sensibilidadDe(m: MotorSim): SensibilidadDepto {
  const t = m.input.tasaInteres;
  const c = m.correr(inputConCambios({ tasa: { pct: t + 1, pre: false } }, m));
  const arr = m.input.arriendo;
  return {
    tasaHoy: pct(t), tasaMas1: pct(t + 1), dividendoMas1: c.depto.cifras.dividendo, quedaMas1: c.depto.cifras.queda,
    plazo: `${m.input.plazoCredito} años`, pie: `${pct(m.input.piePct)} (UF ${miles(Math.round((m.input.precio * m.input.piePct) / 100))})`,
    tresMeses: arr > 0 ? pesosInforme(arr * 3) : null,
  };
}

/** C8 (parte 4, 07-dic-2026) y H (rediseño 08-dic-2026): dónde se ve lo que no está en los datos: en la visita, que coordina Franco.
 *  Nunca la publicación (Franco no la entrega ni la nombra). Lo arma el código: el modelo solo lo repite. Con el depto firmado la visita
 *  no se ofrece con «si inviertes conmigo» (la ronda en vivo del 07-dic-2026 lo dijo así de un depto firmado). */
export function dondeSeVe(d: Pick<DeptoVerificado, "invertir" | "firmado">): string {
  const v = d.firmado ? "en la visita, que coordino yo" : d.invertir ? "en la visita, que coordino yo si inviertes conmigo" : "en la visita al depto";
  return `DÓNDE SE VE lo que no está en los datos: ${v}.`;
}

/** Lo que se sabe de la persona (lo dicho en la conversación o lo guardado en su perfil): solo cifras suyas, nada de su cuenta. */
export interface PerfilDuda { rentaCLP?: number | null; pieUF?: number | null; edad?: number | null; topeUF?: number | null }

function bloqueDepto(rotulo: string, d: DeptoVerificado, s: SensibilidadDepto | null): string {
  const c = d.cifras, l: string[] = [];
  // A3 (parte 4): el precio es el de las cifras; si el publicado de hoy es otro, también.
  const pub = d.publicadoUF != null && d.precioUF != null && Math.round(d.publicadoUF) !== Math.round(d.precioUF) ? `; hoy se publica en UF ${miles(Math.round(d.publicadoUF))}` : "";
  l.push(`${rotulo}: ${d.lugar}${d.precioUF != null ? `, con precio UF ${miles(Math.round(d.precioUF))} (el de las cifras)${pub}` : ""}.`);
  // El nombre que muestra la pantalla (tanda 7, punto 7): el modelo lo repite tal cual, así que nunca recibe el valor guardado.
  // Con la regla (tanda 7): el nivel con «conviene»; el puntaje, solo si pregunta por su crédito.
  if (d.veredicto && d.regla) {
    l.push(`- Lo que dice el informe: «${d.regla.frase}». Dilo con esas palabras («conviene», «conviene desde UF …», «no conviene»), sin el nombre del nivel como verbo.`);
    if (d.regla.score != null) l.push(`- El Franco Score es de su crédito (pie ${d.regla.piePct} % a ${d.regla.plazo} años): ${d.regla.score} de 100. Dalo solo si pregunta por su crédito o por el puntaje.`);
  } else if (d.veredicto) l.push(`- Veredicto del informe, como lo muestra la pantalla: «${veredictoEnPregunta(d.veredicto)}»${d.score != null ? `, ${d.score} de 100` : ""}.`);
  if (c.arriendo) l.push(`- Se arrienda en ${c.arriendo} al mes (estimado con deptos parecidos de la zona).`);
  if (c.dividendo) l.push(`- Dividendo: ${c.dividendo} al mes.`);
  if (c.gastos) l.push(`- Gastos del mes, además del dividendo: ${c.gastos.total} (${c.gastos.filas.map((f) => `${f.k} ${f.v}`).join(", ")}).`);
  if (c.queda) l.push(d.cifras.quedaNeg ? `- Cada mes pone ${c.queda.replace(/^[+−-]/, "")} de su bolsillo.` : `- Le queda ${c.queda.replace(/^[+−-]/, "")} al mes.`);
  if (c.rinde) l.push(`- Rinde ${c.rinde.replace(/\s?%$/, " %")} al año, antes de gastos.`);
  if (c.partir) l.push(`- Para partir: ${c.partir.total} (pie ${c.partir.pie}, gastos de compra ${c.partir.gastosCompra}${c.partir.puestaAPunto ? `, puesta a punto ${c.partir.puestaAPunto}` : ""}).`);
  if (d.aFavor) l.push(`- Lo que más pesa a favor: ${d.aFavor}.`);
  if (d.enContra) l.push(`- Lo que más pesa en contra: ${d.enContra}.`);
  // Tanda 4 (B): los supuestos con las cifras del informe (las mismas frases que dice el código, explicar.ts › frSupuesto); sin ellos, el de antes.
  const sup = d.supuestos ? (["vacancia", "gastos_comunes", "contribuciones", "administracion", "seguros", "alza_arriendo", "plusvalia"] as const).map((k) => frSupuesto(d, k)).filter((x): x is string => !!x) : [];
  if (sup.length) for (const x of sup) l.push(`- ${x}`);
  else l.push("- El cálculo supone el depto vacío un 5 % del año, unos 18 días, con sus gastos comunes; ese supuesto es fijo.");
  if (s) {
    l.push(`- El crédito: tasa ${s.tasaHoy}, a ${s.plazo}, con pie de ${s.pie}.`);
    if (s.dividendoMas1) l.push(`- Si la tasa fuera ${s.tasaMas1} (un punto más), el dividendo sería ${s.dividendoMas1}${s.quedaMas1 ? ` y lo del mes quedaría en ${s.quedaMas1}` : ""}.`);
    if (s.tresMeses) l.push(`- Si queda vacío tres meses seguidos, deja de recibir tres arriendos: ${s.tresMeses}.`);
  }
  if (d.loQueVe.length) l.push(`- Lo que ve Franco del depto (dilo sin nombrar de dónde viene): ${d.loQueVe.map((x) => x.trim().replace(/([^.?!])$/, "$1.")).join(" ")}`);
  else l.push("- Lo que ve Franco: todavía no revisa este depto en detalle (no sabe nada del edificio, la orientación ni el estado).");
  return l.join("\n");
}

/** LO QUE EL MODELO RECIBE. Solo deptos sellados por datosDelDepto: sin el sello, lanza (y no compila). */
export function variableDudaDepto(p: { depto: DeptoVerificado; perfil: PerfilDuda; pregunta: string; sensibilidad?: SensibilidadDepto | null; otro?: DeptoVerificado | null; antes?: readonly string[] }): string {
  exigirVerificado(p.depto);
  if (p.otro != null) exigirVerificado(p.otro);
  const per: string[] = [];
  if (p.perfil.rentaCLP != null) per.push(`- Recibe al mes, líquido: $${miles(p.perfil.rentaCLP)}.`);
  if (p.perfil.pieUF != null) per.push(`- Tiene para el pie: UF ${miles(p.perfil.pieUF)}.`);
  if (p.perfil.edad != null) per.push(`- Edad: ${p.perfil.edad} años.`);
  if (p.perfil.topeUF != null) per.push(`- Le alcanza para deptos de hasta UF ${miles(p.perfil.topeUF)}.`);
  return [
    bloqueDepto(p.otro ? "EL DEPTO QUE MIRA (este)" : "EL DEPTO QUE MIRA", p.depto, p.sensibilidad ?? null),
    p.otro ? `\n${bloqueDepto("EL OTRO DEPTO, DEL QUE TAMBIÉN TIENE INFORME", p.otro, null)}` : "",
    `\n${dondeSeVe(p.depto)}`,
    `\nLA PERSONA:\n${per.length ? per.join("\n") : "- No dio datos todavía."}`,
    p.antes?.length ? `\nLO QUE FRANCO YA DIJO (no lo repitas):\n${p.antes.map((t) => `- «${t}»`).join("\n")}` : "",
    `\nLA PREGUNTA: «${p.pregunta}»`,
  ].filter(Boolean).join("\n");
}

// ── LOS CONTROLES POR CÓDIGO ─────────────────────────────────────────────────
const sinEsp = (t: string) => t.replace(/[\s  ]+/g, "");
/** Las cifras de una respuesta: montos en pesos, UF, porcentajes, años, meses y días, y números de miles. */
export function cifrasDe(t: string): string[] {
  const re = /\$\s?\d[\d.]*|UF\s?\d[\d.]*(?:,\d+)?|\d+(?:,\d+)?\s?%|\b\d+\s(?:años|meses|días)\b|\b\d{1,3}(?:\.\d{3})+\b/gi;
  return Array.from(t.matchAll(re), (m) => m[0].replace(/[.,]$/, ""));
}
/** Las cifras que el modelo dijo y que no están en los datos que recibió (ni en la pregunta). */
export function cifrasFuera(respuesta: string, datos: string, pregunta = ""): string[] {
  const base = sinEsp(`${datos} ${pregunta}`).toLowerCase();
  return cifrasDe(respuesta).filter((c) => !base.includes(sinEsp(c).toLowerCase()));
}
const INVERTIR = /invertir con franco|gestiono la compra|gestionar la compra/i;
const ASESORIA = /\b(c[oó]mpralo|no lo compres|te recomiendo (comprar|que compres)|deber[ií]as comprar|compra este)\b/i;
// El final de palabra va con (?![a-záéíóúñ]) y no con \b: en JavaScript la «á» de «subirá» no es carácter de palabra, y «subirá.» no
// cortaba (encontrado por el tier §9.5 el 07-dic-2026 con «no lo sé,»).
const FIN = "(?![a-záéíóúüñ])";
const PREDICE = new RegExp(String.raw`\b(va(n)? a (subir|bajar)|subir[aá]n?|bajar[aá]n?|es (un )?buen momento|no es (un )?buen momento)${FIN}`, "i");
/** C7: la muletilla. */
export const DECISION_TUYA = new RegExp(String.raw`\b(la )?decisi[oó]n (es|queda|final es) (tuya|de ti)${FIN}|\bdecides t[uú]${FIN}|\bt[uú] decides${FIN}|\bla decides t[uú]${FIN}`, "i");
/** C7: ¿la persona le pide a Franco que decida por ella? Solo entonces cabe decirle (una vez) que esa decisión es suya. */
export function pideDecidir(texto: string): boolean {
  const t = ` ${texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ")} `;
  return / decide (tu|por mi)| decidelo | elige tu | eligelo tu | escoge tu | que harias (tu )?| tu que harias | que comprarias | cual comprarias | cual elegirias | dime cual (compro|elijo)| decidir por mi /.test(t);
}
/** C8: una respuesta que dice que no sabe. */
const NO_SABE = new RegExp(String.raw`\bno (lo )?s[eé]${FIN}|\bno tengo (ese|esa|eso|informaci|datos?)|\bno lo dice${FIN}|\bno aparece${FIN}|\bno lo veo${FIN}`, "i");
/** C9: el juicio no abre con una negativa. */
// Parte 4b (A1): también «No decido por ti» y «No decido yo» (la ronda de simulados abrió así la segunda vez que pidió decidir).
const ABRE_NEGANDO = /^\s*(no te (recomiendo|puedo recomendar)|no puedo (recomendarte|recomendar|elegir|decidir)|no (te )?elijo|no decido( (por ti|yo|por usted))?)\b/i;
/** C10: primera persona y redacción. */
const TERCERA = /\bFranco (no |nunca |s[oó]lo )?(predice|calcula|cree|piensa|sabe|dice|recomienda|trabaja|ve)\b/i;
const REDACCION = /\bese alza\b|\bparten\b/i;
/** Un monto negativo con el signo metido en la frase («serían −$186.485»): va en palabras, «pondrías $186.485 al mes» (parte 4b,
 *  07-dic-2026, Fabrizio). Cualquier «−$» o «-$» en la prosa: en una respuesta escrita no hay celdas donde el signo sea la forma. */
export const NEGATIVO_EN_FRASE = /[−-]\s?\$\s?\d/;

/** Los del mapa, más los del depto: ninguna cifra fuera de los datos, ni Invertir con Franco, ni asesoría, ni predicciones; y los de la
 *  parte 4: la muletilla (solo si pidió que decidiera por ella, y una vez: `decidir`), sin relleno cuando no sabe, el juicio sin abrir con
 *  una negativa, primera persona y la redacción. */
export function controlesDudaDepto(datos: string, o: { decidir?: boolean } = {}) {
  return (t: string, pregunta: string): string[] => {
    const out = controlesDuda(t, pregunta);
    const fuera = cifrasFuera(t, datos, pregunta);
    if (fuera.length) out.push(`Estas cifras no están en los datos: ${fuera.join(", ")}. Usa solo las que vienen escritas abajo.`);
    if (INVERTIR.test(t)) out.push("No nombres Invertir con Franco ni ofrezcas gestionar la compra: eso lo digo después de tu respuesta.");
    if (ASESORIA.test(t)) out.push("No digas que lo compre o que no lo compre: di qué dice el informe.");
    if (PREDICE.test(t)) out.push("No predigas precios, tasas ni si es buen momento: no predigo; di lo que el informe calcula hoy.");
    if (DECISION_TUYA.test(t) && !o.decidir) out.push("No cierres con «la decisión es tuya» ni nada parecido: termina con lo que dicen las cifras o de qué depende.");
    if (NO_SABE.test(t) && cifrasDe(t).length) out.push("Si no lo sabes, dilo y di dónde se ve, sin cifras de relleno que nadie preguntó.");
    if (ABRE_NEGANDO.test(t)) out.push("No abras con una negativa: abre con lo que distingue a cada uno y cierra con de qué depende.");
    if (TERCERA.test(t)) out.push("Habla en primera persona («no predigo», «no lo sé»), nunca «Franco …».");
    if (REDACCION.test(t)) out.push("Escribe «esa alza» y «para partir necesitas».");
    if (NEGATIVO_EN_FRASE.test(t)) out.push("Un monto negativo va en palabras y sin el signo: «pondrías $186.485 al mes», «pones $58.633 de tu bolsillo».");
    return out;
  };
}
