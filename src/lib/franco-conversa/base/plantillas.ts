// ─────────────────────────────────────────────────────────────────────────────
// LO QUE DICE FRANCO CUANDO DECIDE EL CÓDIGO (base de la conversación, parte 1, 03-dic-2026; decisión de Fabrizio sobre la duda 1).
// Todo lo que sale de una decisión lo escribe el código con estas plantillas; el modelo solo contesta dudas (la parte «duda», que acá
// no tiene texto). Los mensajes que más se repiten (acuses, pedir un dato, proponer) tienen dos o tres variantes, y el código elige
// una de forma ESTABLE (por la plantilla y el número de turno): la misma conversación dice siempre lo mismo y las pruebas no cambian.
// Voz: tuteo chileno, sin voseo ni las palabras de la doctrina (voz.ts: nada de «dale»); «rinde» es verbo; «complementar renta»; nada «a firme».
// `paso`: el mensaje termina con el paso que sigue (una pregunta, una propuesta, una hoja o la puerta abierta con la barra a la vista).
// Lo fija el tier FRANCO-BASE.
// ─────────────────────────────────────────────────────────────────────────────

import { arriendoDicho } from "../../explorar/comparar-mapa";
import { CAPACIDADES } from "./sugerencias";
import { CARTEL_COPY, precioTxt } from "./comandos";
import { FLOW_PRODUCTS } from "../../flow-products";
import { PLAN_ANALISIS_MES, PLAN_PRECIO_CLP } from "../../planes";
import { TRES_PRECIO_CLP } from "../../tres-analisis";
import { fmtCLP } from "../../pricing";

/* eslint-disable @typescript-eslint/no-explicit-any */
type D = Record<string, any>;
interface Plantilla { paso: boolean; variantes: ReadonlyArray<(d: D) => string> }

export const miles = (n: number): string => Math.round(n).toLocaleString("es-CL");
export const pct = (x: number): string => `${(Math.round(x * 10) / 10).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
/** «cerca de Manquehue» → «Cerca de Manquehue». */
export const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
const lista = (xs: readonly string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
/** El número con su verbo, en singular cuando es uno (corrección 6 de la pasada del 03-dic-2026): «te alcanza 1», «te alcanzan 4». */
// UNA SOLA CUENTA (revisión de Fabrizio, 04-dic-2026): el número que Franco dice es el de los que convienen y le alcanzan, y lo dice así
// siempre: «te alcanzan 3.238 de los que convienen». Nunca «te alcanzan 3.238» a secas, que suena a todos los avisos del mapa.
export const alc = (n: number) => (n === 1 ? "te alcanza 1 de los que convienen" : `te alcanzan ${miles(n)} de los que convienen`);
/** LA FRASE DE LAS DOS PUERTAS (lámina 07c, cambiada por Fabrizio el 04-dic-2026: «Lo gestiono yo por ti» no se entendía). La explicación
 *  larga va la primera vez; después, la pregunta corta con los dos botones. */
export const PREGUNTA_PUERTAS = "¿Quieres verlo primero, o invertir en este con Franco?";
// Texto de Fabrizio (06-dic-2026, prueba en el teléfono). Es el de los usados: el universo de la conversación no trae nuevos
// (asesoria_candidatos excluye condicion = 'nuevo'), cuyo flujo todavía no está definido.
export const EXPLICA_INVERTIR = "Yo gestiono la compra para que cierres en las mejores condiciones.";
/** El filtro en el conteo: los dormitorios (si `conDorm`), «que se pagan solos» y el precio máximo. */
const filtroConteo = (d: D, conDorm: boolean): string =>
  `${conDorm && d.dorm ? ` ${d.dorm}` : ""}${d.solos ? (conDorm ? (d.n === 1 ? " que se paga solo" : " que se pagan solos") : (d.n === 1 ? " y se paga solo" : " y se pagan solos")) : ""}${d.rindeMin ? `${conDorm || !d.solos ? (d.n === 1 ? " que rinde" : " que rinden") : (d.n === 1 ? " y rinde" : " y rinden")} más de ${String(d.rindeMin).replace(".", ",")} %` : ""}${precioTxt({ minUF: (d.minUF as number | null) ?? undefined, maxUF: (d.maxUF as number | null) ?? undefined })}`;
const conv = (n: number) => (n === 1 ? "conviene 1" : `convienen ${miles(n)}`);
/** «¿Cuánto rinden aquí?» con menos de MIN_RINDE_ZONA deptos con rinde (12-dic-2026): no hay cifra típica, y se dice. Va en minúscula para
 *  sumarse a la frase del precio; sola, con mayúscula. */
export const POCOS_RINDE = "son muy pocos para decir cuánto rinde el típico";
const losMuestro = (n: number) => (n === 1 ? "¿Te lo muestro?" : "¿Te los muestro?");
/** «con tu perfil llegas hasta UF 3.760 y ninguno te alcanza»; con el tope en cero, sin «UF 0» (paso 6 del recorrido, punto 7). */
const llegasHasta = (tope: unknown) => (Number(tope) > 0 ? `con tu perfil llegas hasta UF ${miles(Number(tope))} y ninguno te alcanza` : "con tu perfil de hoy no te alcanza para un crédito");
/** «que se pagan solos» → «que se paga solo» cuando es uno. */
const etiq = (e: string, n: number) => (n === 1 ? String(e ?? "").replace("que se pagan solos", "que se paga solo").replace("que rinden más de", "que rinde más de") : String(e ?? ""));
/** La zona como sujeto de una frase: «en Providencia que se pagan solos» → «en Providencia, entre los que se pagan solos,». */
const zonaFrase = (e: string) => String(e ?? "").replace(/ que se pagan solos/, ", entre los que se pagan solos,").replace(/ que rinden más de ([\d,]+ %)( en bruto)?/, ", entre los que rinden más de $1$2,").replace(/ bajo UF ([\d.]+)/, ", bajo UF $1,").replace(/,,/g, ",");
/** Los análisis que le quedan, si tiene cuenta y se sabe (null: sin cuenta, con plan o sin dato → no se dice). */
const creditosTxt = (n: unknown): string =>
  typeof n !== "number" || !Number.isFinite(n) ? "" : n <= 0 ? " Ya no te quedan análisis: al tocarlo ves cómo conseguir más." : n === 1 ? " Te queda 1 análisis." : ` Te quedan ${miles(n)} análisis.`;
const p = (paso: boolean, ...variantes: Array<(d: D) => string>): Plantilla => ({ paso, variantes });
/** La pregunta del guion sin su explicación ni su «Para partir:» (para retomarla en dos frases como mucho). */
const preguntaSola = (t: string): string => { const q = (t.match(/[^.?!]*\?/)?.[0] ?? t).trim().replace(/^Para partir:\s*/, ""); return q.charAt(0) === "¿" ? `¿${q.charAt(1).toUpperCase()}${q.slice(2)}` : q.charAt(0).toUpperCase() + q.slice(1); };

/** Las preguntas del guion de quien toca «Empezar»: los textos de hoy (src/lib/asesoria/recorrido.ts › PREGUNTAS), sin variantes. */
export const GUION_TEXTO = {
  experiencia: "Para partir: ¿es tu primera inversión?",
  tipoRenta: "¿Cómo recibes tus ingresos?",
  renta: "¿Cuánto recibes al mes, líquido? Con eso veo cuánto te presta el banco.",
  compra: "¿Compras solo o complementas renta con alguien? Complementar renta sube lo que te prestan.",
  renta2: "¿Cuánto recibe al mes, líquido, la persona que complementa renta?",
  tipoRenta2: "¿Y cómo recibe sus ingresos?",
  edad: "¿Qué edad tienes? Mientras más joven, a más años presta el banco.",
  pie: "¿Cuánto tienes hoy para el pie? Lo habitual es entre 10 % y 20 % del precio.",
  aporte: "Si el arriendo no cubre el dividendo y los gastos, ¿cuánto pondrías al mes como máximo?",
  financiamiento: "¿Cuánto te financia el banco? Lo habitual es 80 %; algunos llegan a 85 % o 90 %.",
  deudas: "¿Cuánto pagas al mes en otras deudas? Si no tienes, escribe 0.",
  preaprobado: "¿Tienes preaprobación del banco?",
  donde: "¿Dónde buscamos?",
} as const;

/** «Volvamos a…»: solo cuando la duda era sobre la misma pregunta que Franco estaba haciendo (los textos de hoy). */
export const REENCAUCE_TEXTO: Record<string, string> = {
  experiencia: "Volvamos a lo de tu experiencia: ¿es tu primera inversión?",
  tipoRenta: "Volvamos a tus ingresos: ¿contrato, boletas o las dos?",
  renta: "Volvamos a tu renta: ¿cuánto recibes al mes, líquido?",
  compra: "Volvamos a lo de complementar renta: ¿compras solo o con alguien?",
  renta2: "Volvamos a la otra renta: ¿cuánto recibe al mes, líquido?",
  tipoRenta2: "Volvamos a la otra renta: ¿cómo recibe sus ingresos?",
  edad: "Volvamos a tu edad: ¿cuántos años tienes?",
  pie: "Volvamos a lo del pie: ¿cuánto tienes hoy?",
  aporte: "Volvamos a lo que pondrías al mes: ¿cuánto, como máximo?",
  financiamiento: "Volvamos a lo del financiamiento: ¿cuánto te financia el banco?",
  deudas: "Volvamos a tus deudas: ¿cuánto pagas al mes en otras deudas?",
  preaprobado: "Volvamos a la preaprobación: ¿la tienes?",
  donde: "Volvamos a la búsqueda: ¿dónde buscamos?",
};

export const PLANTILLAS = {
  // ── Acuses: lo que Franco dice de la respuesta antes del paso siguiente ──
  acuse_anotado: p(false, () => "Anotado.", () => "Listo, anotado."),
  acuse_preaprobado: p(false, (d) => `Anotado, preaprobación por UF ${miles(Number(d.uf))}.`),
  acuse_tipo_renta: p(false, (d) => `Anotado, ${d.tipo}.`, (d) => `Bien, ${d.tipo}.`),
  // Tanda 5: el pie dicho en pesos (palos, millones, lucas) se repite en pesos, con la UF al lado.
  acuse_pie_uf: p(false, (d) => (Number(d.uf) <= 0 ? "Anotado: sin pie por ahora." : d.clp ? `Tu pie: $${miles(Number(d.clp))}, unas UF ${miles(d.uf)}.` : `Tu pie: unas UF ${miles(d.uf)}.`),
    (d) => (Number(d.uf) <= 0 ? "Anotado: sin pie por ahora." : d.clp ? `Anotado tu pie: $${miles(Number(d.clp))}, unas UF ${miles(d.uf)}.` : `Anotado tu pie: unas UF ${miles(d.uf)}.`)),
  acuse_monto: p(false, (d) => `Anoto ${d.monto}.`),
  acuse_sin_deudas: p(false, () => "Bien, sin otras deudas."),
  // El aporte (paso 6, 18-dic-2026): cero es que se pague solo; si no, el monto a miles, como lo escribió.
  acuse_aporte: p(false, (d) => (Number(d.clp) <= 0 ? "Anotado: que se pague solo." : `Anotado: hasta $${miles(Number(d.clp))} al mes.`)),
  acuse_revisa_monto: p(false, () => "Revisa el monto."),
  acuse_experiencia: p(false, (d) => (d.primera ? "Bien, partimos de cero." : "Bien, ya sabes cómo es.")),
  acuse_financiamiento_nose: p(false, () => "Uso 80 % de financiamiento, que es lo habitual."),
  /** Repitió una cifra que Franco acaba de decir (Familia 4): un acuse, el perfil no cambia. */
  acuse_eco: p(false, (d) => `Así es, cerca de ${d.valor}.`),
  // Una o varias correcciones del turno (items), o una sola con dato y valor (la confirmación de un dato que contradice).
  /** Un dato que no es el que Franco preguntó (06-dic-2026): se dice, y la pregunta pendiente sigue. */
  acuse_fuera_turno: p(false, (d) => `Anoto ${lista(corregidos(d).map((x) => `${x.v} como ${x.n}`))}.`),
  acuse_corrige: p(false, (d) => `Corrijo ${lista(corregidos(d).map((x) => `${x.n}: ${x.v}`))}.`, (d) => `Listo, cambio ${lista(corregidos(d).map((x) => `${x.n} a ${x.v}`))}.`),

  // ── Pedir un dato (modo libre) ──
  intro_dos_datos: p(false, () => "Para decirte cuáles te alcanzan necesito dos datos.", () => "Para decirte cuáles te alcanzan me faltan tu renta y tu pie."),
  intro_afinar: p(false, () => "Para afinarlo me faltan dos datos más.", () => "Para afinarlo necesito dos datos más."),
  pedir_renta: p(true, () => "¿Cuánto recibes al mes, líquido?", () => "¿Cuánto recibes al mes, líquido? Con eso veo cuánto te presta el banco."),
  pedir_pie: p(true, () => "¿Y cuánto tienes hoy para el pie?", () => "¿Cuánto tienes hoy para el pie?"),
  pedir_edad: p(true, () => "¿Qué edad tienes?", () => "¿Cuántos años tienes?"),
  pedir_deudas: p(true, () => "¿Pagas deudas al mes?", () => "¿Pagas alguna deuda al mes?"),
  pedir_pie_otro: p(true, () => "¿Cuánto podrías juntar para el pie?"),
  pedir_deudas_monto: p(true, () => "¿Cuánto pagas al mes en deudas?"),
  pedir_tipo_renta: p(true, () => "Te alcanza justo. Para confirmarlo: ¿recibes tus ingresos con contrato, con boletas o las dos?"),
  /** Con el pie en cero ya dicho, el monto suelto se pregunta con su contexto (Familia 4), nunca «¿Son X o Y?» a secas. */
  aclarar_monto: p(true, (d) => (d.pieCero ? `Me dijiste que no tienes pie. ¿Ese monto es lo que podrías juntar: ${d.a} o ${d.b}?` : `¿Son ${d.a} o ${d.b}?`)),
  /** La pregunta del guion, tal como hoy. */
  guion: p(true, (d) => GUION_TEXTO[d.clave as keyof typeof GUION_TEXTO]),
  guion_corto: p(true, (d) => `Cuando quieras, me dices ${d.que} y sigo.`),
  reencauce: p(true, (d) => d.sinPie ? "Cuando juntes algo de pie, dime cuánto y te muestro cuáles te alcanzan. Si me dices cuánto puedes apartar al mes, te digo en cuánto tiempo lo juntas." : REENCAUCE_TEXTO[d.clave]),

  // ── El tope ──
  /** Lo que supuso va DENTRO de la tarjeta, en una línea chica (`lineaSupuestos`); el mensaje dice solo que es un estimado. */
  // Las dos cifras (Familia 2, 04-dic-2026): lo que prestaría el banco y hasta qué precio llega con su pie. La edad no se nombra.
  // EL TOPE EN CERO (paso 6 del recorrido, punto 7, 15-dic-2026): ninguna tarjeta dice «hasta UF 0»; dice que hoy no alcanza para un
  // crédito, con las palabras del cartel del mapa (comandos.ts › CARTEL_COPY.sinCreditoChat). Lo fija el tier VOCABULARIO.
  tarjeta_estimado: p(false, (d) => !(Number(d.uf) > 0) ? `${CARTEL_COPY.sinCreditoChat} Es un estimado.` : `Con esos datos, ${d.credito ? `el banco te prestaría cerca de UF ${miles(d.credito)} y ` : ""}te alcanza para deptos de hasta cerca de UF ${miles(d.uf)}. Es un estimado.`),
  tarjeta_afinado: p(false, (d) => !(Number(d.uf) > 0) ? CARTEL_COPY.sinCreditoChat : d.pre ? `Con tu preaprobación de UF ${miles(d.credito)} y tu pie, te alcanza para deptos de hasta UF ${miles(d.uf)}.` : `Con eso lo afiné: ${d.credito ? `el banco te prestaría cerca de UF ${miles(d.credito)} y ` : ""}te alcanza para deptos de hasta UF ${miles(d.uf)}.`),
  tarjeta_guion: p(false, (d) => !(Number(d.uf) > 0) ? CARTEL_COPY.sinCreditoChat : (d.credito ? `El banco te prestaría cerca de UF ${miles(d.credito)}: te alcanza para deptos de hasta UF ${miles(d.uf)}.` : `Te alcanza para deptos de hasta UF ${miles(d.uf)}.`)),
  /** Sin pie: los usados piden el pie al contado. Si hay nuevos con pie en cuotas en la vista, ofrece mostrarlos ahora; si no hay ahí
   *  pero sí en otra zona, ofrece esa; si no hay en ninguna, lo dice sin prometer un aviso. */
  sin_pie_nuevos: p(true, (d) => `Sin pie, los usados no te alcanzan porque en un usado el pie se paga al contado, pero ${d.donde} hay ${miles(d.n)} nuevos con pie en cuotas. ¿Te los muestro?`),
  sin_pie_nuevos_otra: p(true, (d) => `Sin pie, los usados no te alcanzan porque en un usado el pie se paga al contado; ${d.donde} no hay nuevos con pie en cuotas, pero ${d.otra} hay ${miles(d.n)}. ¿Te los muestro?`),
  nuevos_mostrados: p(true, (d) => `Te muestro los ${miles(d.n)}. Toca uno para ver su pie en cuotas, o pregúntame por cualquiera.`),
  // yaNuevos: los nuevos ya se ofrecieron (y no los quiso): no se dice que no hay.
  sin_pie: p(true, (d) => `Sin pie, los usados no te alcanzan: en un usado el pie se paga al contado${d.yaNuevos ? "" : ", y hoy no tengo nuevos con pie en cuotas en el mapa"}. Si juntas algo de pie, te digo cuáles te alcanzan${d.aviso ? "; o te aviso cuando entre algo que te alcance, con tu cuenta" : ""}.`),
  /** Sin pie y sin nuevos (corrección final de la pasada): el pie mínimo con que le alcanza algo, y dos salidas con un paso. */
  // tras: la respuesta a su duda ya dijo lo del pie al contado (ronda 8: salía dos veces en el mismo turno).
  // Dos frases como máximo (segunda pasada, ajuste 6): lo del pie al contado va en su propio mensaje (sin_pie_contado).
  sin_pie_minimo: p(true, (d) => `Con unas UF ${miles(d.uf)} de pie${d.pesos ? ` (cerca de $${miles(d.pesos)})` : ""} ya ${alc(d.n)} ${d.donde}. ${d.aviso ? "¿Podrías juntar eso, o prefieres que te avise cuando entre algo que te alcance?" : "¿Podrías juntar eso?"}`),
  sin_pie_contado: p(false, (d) => (d.yaNuevos ? "Para un usado, el pie va al contado." : "Sin pie, los usados no te alcanzan: en un usado el pie se paga al contado, y hoy no tengo nuevos con pie en cuotas en el mapa.")),
  /** Sin pie y sin renta: pide la renta para decirle con cuánto pie le alcanza. */
  ahorro_meses: p(true, (d) => `Apartando $${miles(Number(d.ahorro))} al mes, ${d.conPie ? `juntas lo que te falta para UF ${miles(Number(d.uf))} de pie` : `juntas UF ${miles(Number(d.uf))} de pie`} (${d.conPie ? "te faltan" : "son"} cerca de $${miles(Number(d.pesos))}) en unos ${miles(Number(d.meses))} meses, sin contar lo que suban los precios. Cuando los tengas, dime y te muestro cuáles te alcanzan.`),
  ahorro_anio: p(true, (d) => `Apartando $${miles(Number(d.ahorro))} al mes, en un año juntas cerca de $${miles(Number(d.anio))}.${d.sinRenta ? " Para decirte con cuánto pie te alcanza algo, ¿cuánto recibes al mes, líquido?" : " Cuando tengas algo de pie, dime cuánto y te muestro cuáles te alcanzan."}`),
  sin_pie_despues: p(true, () => "Si más adelante juntas algo de pie, dime cuánto y te digo cuáles te alcanzan."),
  sin_pie_renta: p(true, () => "Sin pie, los usados no te alcanzan: en un usado el pie se paga al contado. Dime cuánto recibes al mes, líquido, y te digo con cuánto pie te alcanza."),

  // ── Mostrar en el mapa ──
  // El conteo dice el filtro que la persona pidió en la misma frase (detalle 3 del 03-dic-2026): «Cerca de Manquehue hay 14 de 2
  // dormitorios que convienen», «En Providencia convienen 2 que se pagan solos».
  mostrar_zona: p(false, (d) => `${cap(d.donde)} ${conv(d.n)}${filtroConteo(d, true)}.`, (d) => `${cap(d.donde)} hay ${miles(d.n)}${d.dorm ? ` ${d.dorm}` : ""} que ${d.n === 1 ? "conviene" : "convienen"}${filtroConteo(d, false)}.`),
  // Con tope (`alcanzan`), el número es el del mapa: los que le alcanzan; con ninguno, solo el precio típico de la zona.
  mostrar_zona_precio: p(false, (d) => {
    // Sin rinde de los que le alcanzan (12-dic-2026, punto 3): el de los que convienen, marcado, o que son muy pocos; en la misma frase del
    // precio, para no pasar de dos frases.
    const sinRinde = d.rinde == null && d.rindeConv != null ? `; los que convienen aquí rinden ${pct(d.rindeConv)} al año por arriendo, antes de gastos` : d.rinde == null && d.pocosRinde ? `; ${POCOS_RINDE}` : "";
    const precio = `${d.precio != null ? ` El depto típico cuesta UF ${miles(d.precio)}` : ""}${d.precio != null && d.rinde != null ? ` y rinde ${pct(d.rinde)} al año por arriendo, antes de gastos.` : d.precio != null ? `${sinRinde}.` : ""}`;
    const tipico = `el depto típico cuesta UF ${miles(d.precio)}${d.rinde != null ? ` y rinde ${pct(d.rinde)} al año por arriendo, antes de gastos` : ""}`;
    if (d.alcanzan && d.soloPrecio) return `${cap(d.lugar)}, ${tipico}.`;
    // Los que le alcanzan no llegan a un rinde típico (punto 3, 12-dic-2026): el rinde es el de los que convienen, y lo dice.
    // Y si preguntó cuánto rinden y no hay con qué decirlo (menos de MIN_RINDE_ZONA con rinde), lo dice: la pregunta no queda sin respuesta.
    const sobreConv = d.precio != null || d.rinde != null ? "" : d.rindeConv != null ? ` Los que convienen aquí rinden ${pct(d.rindeConv)} al año por arriendo, antes de gastos.` : d.pocosRinde ? ` ${cap(POCOS_RINDE)}.` : "";
    if (d.alcanzan && d.n > 0) return `${cap(zonaFrase(d.donde))} ${alc(d.n)}.${precio}${sobreConv}`;
    if (d.alcanzan) return `${cap(zonaFrase(d.donde))} no te alcanza ninguno de los que convienen${d.precio != null ? `: ${tipico}` : ""}.${sobreConv}`;
    return `${cap(d.donde)} ${conv(d.n)}${filtroConteo(d, true)}.${precio}${d.precio == null && d.rinde == null && d.pocosRinde ? ` ${cap(POCOS_RINDE)}.` : ""}`;
  }),
  mostrar_filtrado: p(false, (d) => `${d.n === 1 ? "Queda" : "Quedan"} ${miles(d.n)} ${etiq(d.etiqueta, d.n)}.`),
  // Con los que no le alcanzan en gris (tanda 6, lámina 17b): cuántos convienen, cuántos le alcanzan y que el resto se ve en gris.
  mostrar_alcanzan: p(false, (d) => (d.convienen != null && d.convienen > d.n
    ? `${cap(zonaFrase(d.donde))} ${conv(d.convienen)} y ${d.n === 1 ? "te alcanza 1" : `te alcanzan ${miles(d.n)}`}. ${d.convienen - d.n === 1 ? "El otro se ve en gris" : `Los otros ${miles(d.convienen - d.n)} se ven en gris`}.`
    : `${cap(zonaFrase(d.donde))} ${alc(d.n)}.`)),
  mostrar_alcanzan_alt: p(false, (d) => (d.n === 1 ? "Te lo muestro." : `Te muestro los ${miles(d.n)}.`)),
  /** Pocos que le alcanzan y no hay 3 que proponer (corrección 1): abrir el que Franco miraría, o quitar el filtro. Nunca un punto muerto. */
  // Nunca «¿Te lo abro?»: abrir un depto gasta un análisis y lo toca la persona (punto 7 del 04-dic-2026).
  // Con su razón y su cifra (punto 1 del 04-dic-2026): «De los 4 que te alcanzan, yo miraría primero el de Manuel Montt: es el más barato
  // (UF 2.900) y se paga solo. ¿Lo quieres ver?».
  // Las dos puertas (04-dic-2026): la recomendación va sola y la pregunta («¿Quieres verlo primero, o lo gestiono yo por ti?») en su
  // propio mensaje (dos_puertas); tras una duda, la frase corta lleva la pregunta.
  // FRANCO YA NO ELIGE POR SU CUENTA (05-dic-2026, segunda pasada de Fabrizio): «pocos_abrir» recomendaba «el más barato» con sus dos
  // puertas pegado a cada conteo. Al mostrar una zona, una sola pregunta (regla 1); un depto, solo si lo pide (regla 2).
  /** Más de 200: no recomienda; pregunta por zona o dormitorios para acotar. */
  acotar: p(true, (d) => (d.zona && d.dorm ? "Son muchos para elegir bien. ¿Lo acotamos por zona o por dormitorios?" : d.dorm ? "Son muchos para elegir bien. ¿Cuántos dormitorios buscas?" : "Son muchos para elegir bien. ¿En qué zona buscamos?")),
  /** Con 3 o menos, sus tarjetas: todos, sin recomendar ninguno. */
  pocos: p(true, (d) => `${d.dicho ? "" : `${cap(zonaFrase(d.donde))} ${alc(d.n)}. `}${d.n === 1 ? "Tócalo para verlo, o pregúntame lo que quieras." : `Te muestro ${d.n === 2 ? "los dos" : "los 3"}: toca uno para verlo, o pregúntame por cualquiera.`}`),
  /** 4 o 5: ya están todos en el mapa. */
  pocos_mapa: p(true, (d) => `${d.dicho ? "" : `${cap(zonaFrase(d.donde))} ${alc(d.n)}. `}Están todos en el mapa: toca uno y te cuento de ese.`),
  /** El respaldo con sus deptos a la vista: elige la persona. */
  elige_tu: p(true, (d) => (d.uno ? (d.corto ? "¿Te cuento de ese?" : "Tócalo para verlo, o pregúntame lo que quieras.") : d.corto ? "¿Te cuento de alguno?" : "Toca uno para verlo, o pregúntame por cualquiera."), (d) => (d.uno ? "Tócalo para verlo, o pregúntame lo que quieras." : "Toca el que quieras ver, o pregúntame por cualquiera.")),
  /** El respaldo sin deptos a la vista, ya hecho el paso de la zona. */
  toca_punto: p(true, () => "Toca cualquier punto del mapa y te cuento de ese depto."),
  /** Sin un depto sobre la mesa (ajuste 10): a cuál se refiere. */
  cual_depto: p(true, (d) => d.sinZona
    ? "Todavía no te muestro deptos, así que no sé a cuál te refieres. ¿En qué zona buscamos?"
    : d.tipo === "n" && d.n != null
      ? `Todavía no te muestro mis 3, así que no sé cuál es el ${d.n}. ¿Te los muestro?`
      : d.tipo === "invertir"
        ? "Para invertir con Franco, primero elige un depto: toca uno en el mapa y te cuento de ese."
        : `Toca uno en el mapa: ¿de cuál${d.total > 1 && d.total <= 5 ? ` de los ${d.total}` : ""} te cuento?`),
  /** «¿Cuál me recomiendas?» sin sus 3 a la vista (regla 2): el recomendado, con el criterio de los 3 (regla 3). */
  recomienda: p(true, (d) => `Yo miraría ${d.ref}, a UF ${miles(d.precio)}: ${d.razon}.`),
  /** Sin recomendado (06-dic-2026, punto 1): ninguno tiene un arriendo de fiar bajo el tope de rinde de los 3. */
  sin_recomendado: p(true, (d) => `De ${Number(d.n) === 1 ? "este" : `estos ${miles(Number(d.n))}`} no elijo uno: no tengo arriendos con base firme para comparar lo que rinden. Toca ${Number(d.n) === 1 ? "el punto" : "cualquiera"} en el mapa y te cuento de ese.`),
  // Las opciones son del último mensaje y de su depto (05-dic-2026): tras una respuesta sobre otra cosa, la línea que vuelve a ese depto.
  /** «¿Por qué el 2?» después de mirar otra zona (ronda 12): vuelve a los 3 que había mostrado y lo explica. */
  vuelve_tres: p(false, (d) => `Vuelvo a los 3 ${d.donde}.`),
  // Dos zonas lado a lado (05-dic-2026, punto 4): las cifras del código y la pregunta de cuál muestra.
  compara_zonas: p(false, (d) => {
    const zs = (d.zonas ?? []) as Array<{ donde: string; convienen: number; alcanzan: number | null; precio: number | null; rinde: number | null }>;
    const dorm = d.dorm != null ? ` de ${d.dorm === 1 ? "1 dormitorio" : `${d.dorm} dormitorios`}` : "";
    const una = (z: (typeof zs)[number]) => {
      const D = z.donde[0].toUpperCase() + z.donde.slice(1);
      if (!z.convienen) return `${D}${dorm} hoy no hay ninguno que convenga.`;

      // Una frase por zona (segunda pasada, ajuste 6: dos frases por mensaje como máximo).
      const tip = z.precio != null ? `; el típico cuesta UF ${miles(z.precio)}${z.rinde != null ? ` y rinde ${pct(z.rinde)} al año por arriendo, antes de gastos` : ""}` : "";
      return `${D}${dorm} ${z.alcanzan === 0 ? `no te alcanza ninguno de los ${miles(z.convienen)} que convienen` : z.alcanzan != null ? `te alcanzan ${miles(z.alcanzan)} de los ${miles(z.convienen)} que convienen` : `convienen ${miles(z.convienen)}`}${tip}.`;
    };
    return zs.map(una).join(" ");
  }),
  santiago_cual: p(true, () => "¿Toda la ciudad o la comuna de Santiago, el centro?", () => "¿Te muestro toda la ciudad o solo la comuna de Santiago?"),
  // «Comparar» a secas con una zona a la vista (tanda 7, punto 1): los botones «Dos deptos» y «Dos comunas».
  que_comparar: p(true, () => "¿Qué quieres comparar?", () => "¿Qué comparo?"),
  con_cual_zona: p(true, (d) => `¿Con cuál comparo ${d.donde}?`),
  cuales_zonas: p(true, () => "¿Qué dos comunas comparo? Dímelas, por ejemplo «Ñuñoa y Macul»."),
  cual_zona: p(true, () => "¿Cuál te muestro?", () => "¿Cuál de las dos te muestro?"),
  // Dos comunas lado a lado (tanda 8, lámina 18): los textos los arma comparar-zonas.ts; la tabla sale como el bloque «comparacion_mapa».
  zonas_tres: p(false, (d) => String(d.texto ?? "")),
  zonas_tabla: p(false, (d) => String(d.texto ?? "")),
  zonas_conclusion: p(true, (d) => String(d.texto ?? "")),
  zonas_resp: p(true, (d) => String(d.texto ?? "")),
  // `ref`: lo que lo distingue en la vista (zona › nombreDistinto; regla 4 de la segunda pasada): nunca «el de Las Condes» en Las Condes.
  el_mas_barato: p(true, (d) => `El más barato de los ${miles(Number(d.n))} ${d.donde} es ${d.ref}${d.m2 ? `, de ${miles(Number(d.m2))} m²` : ""}, a UF ${miles(Number(d.precio))}. ${PREGUNTA_PUERTAS}`),
  dos_puertas: p(true, (d) => (d.larga ? `${PREGUNTA_PUERTAS} ${EXPLICA_INVERTIR}` : PREGUNTA_PUERTAS)),
  ofrece_invertir: p(true, (d) => `Para invertir en ${d.ref} con Franco, firmas la orden de visita. No tiene costo para ti y no te obliga a comprar.`),
  ofrecer_afinar: p(true, () => "¿Buscas algo en particular?", () => "¿Buscas algo en especial?"),
  ofrecer_filtros: p(true, () => "¿Filtro por otra cosa?"),
  filtro_mas_adelante: p(false, (d) => `Por ${d.que} todavía no puedo filtrar: ese detalle lo reviso cuando avanzas con un depto. Ahí leo su publicación completa y te lo confirmo.`),
  donde_mapa: p(true, (d) => `Mueve el mapa a la zona que quieras y te digo cuántos ${d.sinTope ? "convienen" : "te alcanzan"} ahí.`, (d) => `Lleva el mapa a la zona que te guste y te digo cuántos ${d.sinTope ? "convienen" : "te alcanzan"}.`),
  pedir_estacion: p(true, () => "¿Cerca de qué estación?"),

  // ── Lo que no hay ──
  // «La costa no la tengo», «La Serena no la tengo» (tanda contra el banco, 10-dic-2026: salía «La costa no lo tengo»).
  fuera_otra_ciudad: p(true, (d) => `${d.nombre} ${/^(la|las) /i.test(String(d.nombre)) ? "no la tengo" : "no lo tengo"}: hoy busco solo en Santiago. ¿Te muestro alguna comuna o estación de acá?`),
  fuera_comuna: p(true, (d) => `${d.nombre} queda fuera de las comunas donde busco hoy. ¿Te muestro alguna comuna o estación cercana?`),
  no_conozco_lugar: p(true, (d) => `${d.nombre ? `${cap(d.nombre)} no lo ubico` : "Ese lugar no lo ubico"}: busco por estación de metro o por comuna. ¿Cerca de qué estación o en qué comuna queda?`),
  /** Un barrio conocido (corrección 2): el no primero y la salida, la estación más cercana y su comuna. */
  barrio: p(true, (d) => `Busco por estación de metro o por comuna, no por barrio: ${d.barrio} queda ${lista([d.estacion ? `cerca de ${d.estacion}` : "", d.comuna ? `en ${d.comuna}` : ""].filter(Boolean))}. ¿Te muestro ${d.estacion && d.comuna ? "alguna" : d.estacion ? "esa estación" : "esa comuna"}?`),
  zona_vacia_alternativa: p(true, (d) => `${cap(d.donde)} hoy no hay ninguno que convenga; ${d.vecina}${d.distancia ? `, ${d.distancia},` : ""} ${conv(d.n)}. ${losMuestro(d.n)}`),
  zona_vacia: p(true, (d) => `${cap(d.donde)} hoy no hay ninguno que convenga. ¿Te muestro dónde más conviene?`),
  // EL MOTIVO, CON EL TOPE (tanda 6, lámina 17): cuántos convienen, hasta dónde llega con su perfil y que ninguno le alcanza; después la
  // estación más cercana donde sí, en su propia frase (la burbuja del mapa muestra esa: corta y entera).
  no_alcanza_alternativa: p(true, (d) => `${cap(zonaFrase(d.etiqueta))} ${conv(d.convienen)}, pero ${llegasHasta(d.tope)}; ${d.vecina}, ${d.distancia}, ${d.n === 1 ? "te alcanza 1" : `te alcanzan ${miles(d.n)}`}${d.parecido ? (d.n === 1 ? " y rinde parecido" : " y rinden parecido") : ""}. ${losMuestro(d.n)}`),
  no_alcanza: p(true, (d) => `${cap(zonaFrase(d.etiqueta))} ${conv(d.convienen)}, pero ${llegasHasta(d.tope)}, y cerca no hay otra zona donde te alcance. ¿Te muestro dónde te alcanzan en todo el mapa?`),
  /** «Limpia los filtros» (tanda 6, B1): qué hizo y cuántos quedan. */
  filtros_limpios: p(true, (d) => `Listo: quité el lugar y los filtros. En todo Santiago ${conv(d.n)}${d.alcanzan != null ? ` y ${d.alcanzan === 1 ? "te alcanza 1" : `te alcanzan ${miles(d.alcanzan)}`}` : ""}.`),
  /** El lente apagado (tanda 6, A6): todos en color, el perfil guardado y la forma de volver (el botón). */
  lente_fuera: p(true, (d) => `Te muestro todos los que convienen ${d.donde}, te alcancen o no: ${miles(d.n)}${d.alcanzan ? `, y ${d.alcanzan === 1 ? "te alcanza 1" : `te alcanzan ${miles(d.alcanzan)}`}` : ""}. Tu perfil sigue guardado.`),
  // «Muéstrame los 30» (tanda 7, punto 5): sin perfil, todos; con otra cifra, las dos cuentas que tiene.
  los_n: p(true, (d) => (d.n === 1 ? `Te muestro el que conviene ${d.donde}. Tócalo para verlo.` : `Te muestro los ${miles(d.n)} que convienen ${d.donde}. Toca el que quieras ver.`)),
  los_n_otra: p(true, (d) => `${cap(zonaFrase(d.donde))} convienen ${miles(d.convienen)}${d.alcanzan != null ? ` y te ${d.alcanzan === 1 ? "alcanza 1" : `alcanzan ${miles(d.alcanzan)}`}` : ""}; no tengo un grupo de ${miles(d.n)}.${d.alcanzan != null ? " ¿Cuáles te muestro?" : ""}`),
  lente_dentro: p(true, (d) => `Listo, vuelvo a tu perfil: ${d.donde} ${d.n === 1 ? "te alcanza 1" : `te alcanzan ${miles(d.n)}`}${d.convienen > d.n ? ` de los ${miles(d.convienen)} que convienen` : ""}.`),
  lente_sin_perfil: p(true, () => "Ya ves todos los que convienen: sin tu perfil no separo los que te alcanzan."),
  /** «Cambiar mi perfil» (tanda 6, A5): lo que tiene guardado y qué cambia. */
  /** El dato que cambia desde «Cambiar mi perfil» (ya lo tiene: no es pedirlo de nuevo). */
  cambiar_dato: p(true, (d) => (d.clave === "renta" ? "¿Cuánto recibes ahora al mes, líquido?" : "¿Cuánto pie tienes ahora?")),
  perfil_hoy: p(true, (d) => `Hoy tengo: ${d.pie != null ? `pie UF ${miles(d.pie)}` : "sin pie"} y ${d.renta != null ? `renta $${miles(d.renta)}` : "sin renta"}. ¿Qué cambio?`),
  /** Sin ninguno con el tope estimado, antes de pedir los datos que faltan (segunda pasada, ajuste 9). */
  no_alcanza_estimado: p(false, (d) => `${cap(zonaFrase(d.etiqueta))}, con el estimado no veo ninguno que te alcance. Para confirmarlo necesito ${d.faltan === 1 ? "un dato más" : d.faltan === 3 ? "tres datos más" : "dos datos más"}.`),
  /** Retomar la propuesta abierta después de contestar una duda (corrección 4), sin «Volvamos». */
  retomar_alternativa: p(true, (d) => `¿Te muestro los de ${d.lugar}?`),
  /** Tras una duda, cuando lo último abierto son opciones sin pregunta guardada (un barrio, un «no» con salida): solo una pregunta
   *  corta y las mismas opciones, nunca el mensaje entero de nuevo (detalle 1 del 03-dic-2026). */
  // Los botones que quedan pueden ser la cuenta o «Seguir mirando» (ronda 7: «¿Cuál de estas te muestro?» bajo «Crear mi cuenta»).
  /** D (tercera prueba del recorrido, 09-dic-2026): después de atender otro pedido a mitad del guion, Franco retoma su pregunta UNA vez. */
  // Una sola parte con la pregunta adentro: la pregunta sola se dijo el turno anterior y noRepetir la sacaría.
  retoma_guion: p(true, (d) => `Sigamos con lo de antes. ${preguntaSola(GUION_TEXTO[d.clave as keyof typeof GUION_TEXTO])}`),
  retomar_corto: p(true, () => "¿Con cuál seguimos?", () => "¿Cómo seguimos?"),
  // No repetir el mismo texto en turnos seguidos (decidir › noRepetir): lo reconoce en una línea.
  ya_dicho: p(true, (d) => (d.pideCuenta && d.solo ? "Ese número es de cada depto y no te lo doy acá. Lo que sí te digo: está entre los que se pagan solos, el arriendo cubre el dividendo y los gastos." : d.pideCuenta ? "Ese número es de cada depto y no te lo doy acá: se calcula con sus datos." : d.conPaso ? "Eso es lo que tengo por ahora; si buscas otro dato, dime cuál." : "Eso es lo que tengo por ahora. ¿Qué dato te falta? Dímelo y te lo busco.")),

  // ── Proponer el peldaño siguiente ──
  proponer_2: p(true, (d) => `Con eso ${alc(d.n)} ${d.donde}. ${losMuestro(d.n)}`, (d) => `${cap(alc(d.n))} ${d.donde}. ${d.n === 1 ? "¿Te lo muestro en el mapa?" : "¿Te los muestro en el mapa?"}`),
  // La propuesta de los 3 lleva su razón desde el principio (punto 1 del 04-dic-2026): de cuántos salen y qué es cada uno.
  // Una sola pregunta (segunda pasada, regla 1): el conteo lo dice el mensaje del mapa; las razones, al mostrarlos o si pregunta por qué.
  proponer_3: p(true, (d) => `${d.dicho ? "" : `${d.alcanzan ? cap(alc(d.n)) : `Hay ${miles(d.n)} que convienen`}${d.donde ? ` ${d.donde}` : ""}. `}¿Te muestro los 3 que miraría primero?`, (d) => `${d.dicho ? "" : `${d.alcanzan ? cap(alc(d.n)) : `Hay ${miles(d.n)} que convienen`}${d.donde ? ` ${d.donde}` : ""}. `}¿Quieres ver los 3 que yo miraría primero?`),
  /** «¿Por qué esos?» con los 3 ofrecidos y todavía sin mostrar: el porqué, y la misma pregunta. */
  explica_tres_antes: p(true, (d) => `Porque de los ${miles(d.n)} que ${d.alcanzan ? "te alcanzan" : "convienen"} son los que yo miraría primero: ${lista(d.razones)}, para que compares. ¿Te los muestro?`),
  tres: p(true, (d) => `${d.total ? `Estos son 3 de los ${miles(d.total)}` : "Estos son"}${d.razones?.length ? `: ${lista(d.razones)}` : ""}. Toca uno para verlo, o pregúntame por cualquiera.`),
  tres_rinde: p(true, (d) => `Estos son los 3 que más rinden por arriendo ${d.donde}${d.pcts?.length ? ` (${lista(d.pcts.map((x: number) => pct(x)))} al año, antes de gastos)` : ""}, sin contar los de más de ${pct(d.tope)}, que suelen tener un arriendo dudoso.${d.sinTope ? " Todavía no sé cuáles te alcanzan: para eso necesito tu renta y tu pie." : " Toca uno para verlo, o pregúntame por cualquiera."}`),
  /** «¿Qué harías tú?» (lámina 23): la frase de «Lo que haría Franco» de Mi perfil y sus razones, cada una con su dato, tal como las dice
   *  la página. Las burbujas son de dos frases (conversar.ts › mensajesDe): la frase va sola y cada razón en la suya. Sin nada sólido, lo
   *  dice: no inventa una recomendación. */
  haria: p(false, (d) => [d.frase, ...(d.razones as string[])].join(" ")),
  // Sin la cifra: el paso que sigue («Con eso te alcanzan N… ¿Te los muestro?») ya la dice.
  haria_nada: p(false, () => "Con tu perfil no veo una diferencia clara entre tipos de depto ni comunas como para partir por uno."),
  /** Le alcanzan deptos en la vista, pero ninguno se paga con lo que dijo que pondría al mes (paso 6, 19-dic-2026). */
  tres_sin_aporte: p(true, (d) => (Number(d.clp) <= 0
    ? "De los que te alcanzan, ninguno se paga solo. Si pones algo al mes, o miramos otra zona, aparecen."
    : `De los que te alcanzan, todos te exigen más de $${miles(Number(d.clp))} al mes. Si pones algo más, o miramos otra zona, aparecen.`)),
  tres_sin_tope: p(true, (d) => `Estos son 3 de los que convienen, sin saber aún cuáles te alcanzan${d.razones?.length ? `: ${lista(d.razones)}` : ""}. Toca uno para verlo, o pregúntame por cualquiera.`),
  /** «¿Por qué ese?» (puntos 1 y 2 del 04-dic-2026): lo explica el código con la razón de la propuesta. La pregunta abierta sigue. */
  explica_uno: p(true, (d) => `${d.total ? `De los ${miles(d.total)} que ${d.alcanzan ? "te alcanzan" : "convienen"}, ${d.ref}` : cap(d.ref)} ${lista(d.razones)}.${d.sinCifra ? " La cifra la ves al crear tu cuenta." : ""}${d.cierre ? ` ${d.cierre}` : ""}`),
  explica_tres: p(true, (d) => `${d.total ? `De los ${miles(d.total)} que ${d.alcanzan ? "te alcanzan" : "convienen"}, te mostré` : "Te mostré"} estos ${d.n === 1 ? "uno" : miles(d.n)}: ${lista(d.razones)}. Toca uno para verlo, o pregúntame por cualquiera.`),
  // `ref`: «el 2» si los 3 comparten metro o comuna, «el de Manquehue» si no (punto 6 del 04-dic-2026).
  // La recomendación del punto muerto (segunda pasada, regla 2): una vez, con el criterio de los 3, sin sus puertas.
  proponer_4: p(true, (d) => `Si tuviera que elegir uno, miraría ${d.ref}: ${d.razon}. ¿Te cuento de ese?`, (d) => `Si me pides uno, yo miraría ${d.ref}: ${d.razon}. ¿Te cuento de ese?`),
  /** Abrir un depto gasta un análisis: siempre lo toca la persona (punto 7 del 04-dic-2026). Franco nunca dice «Te lo abro». */
  toca_ver: p(true, (d) => `Toca Ver este depto para verlo.${creditosTxt(d.creditos)}`),
  /** Lo que la tarjeta le muestra de uno de sus 3, y por qué lo eligió (punto 5): nunca «no tengo ese detalle». */
  // Dos frases (segunda pasada, ajuste 6): qué es y dónde está; y lo que se arrienda con por qué lo escogió.
  // Con su código (el identificador, 11-dic-2026): «De tus 3, el más barato es el 1, el de La Moneda (F-48213): …» o «El 1, el de La
  // Moneda (F-48213): …»; el código va junto al lugar, que reemplaza a «en Santiago».
  tres_detalle: p(true, (d) => `${d.lead ? `${d.lead}${d.conCodigo ? `, ${d.conCodigo}` : d.donde ? `, ${d.donde}` : ""}` : `${cap(d.ref)}${d.conCodigo ? `, ${d.conCodigo}` : d.donde ? ` está ${d.donde}` : ""}`}: ${d.tipologia}${d.m2 ? ` de ${miles(d.m2)} m²` : ""}, a UF ${miles(d.precio)}. ${d.arriendo != null ? `Se arrienda en unos $${miles(arriendoDicho(Number(d.arriendo)))}${d.flujo != null ? ` y ${d.flujo >= 0 ? `te deja $${miles(d.flujo)} al mes` : `pones $${miles(-d.flujo)} al mes`}` : ""}${d.cmp || d.razon ? ";" : "."}` : ""}${d.cmp ? (d.arriendo != null ? ` ${d.cmp}.` : `${cap(d.cmp)}.`) : d.razon ? (d.arriendo != null ? ` lo escogí porque ${d.razon}.` : `Lo escogí porque ${d.razon}.`) : ""}`.trimEnd()),
  /** Preguntó por un número que no está entre sus 3. */
  tres_cual: p(true, (d) => `Te mostré ${d.n === 1 ? "uno" : d.n === 2 ? "dos" : "tres"}. ¿De cuál te cuento?`),
  /** «Muéstrame todo», «saca la zona» (punto 4): lo mismo que «Volver al mapa». */
  // otraVez (ronda 12, experto): la misma frase salía dos veces, palabra por palabra; la segunda dice lo mismo de otra forma.
  volver_mapa: p(true, (d) => (d.otraVez
    ? `De vuelta en todo el mapa (${d.n === 1 ? "conviene 1" : `convienen ${miles(d.n)}`}). ${d.tope ? "¿Te muestro dónde te alcanzan?" : "¿En qué comuna buscamos?"}`
    : `Listo, vuelves a todo el mapa: en toda la ciudad ${d.n === 1 ? "conviene 1" : `convienen ${miles(d.n)}`}. ${d.tope ? "¿Te muestro dónde te alcanzan?" : "¿Dónde buscamos?"}`)),
  // Una línea corta: que lo abrió y la oferta (el botón dice «Quiero avanzar con este»). `ref`: «el 2», «el de Ñuñoa».
  proponer_5: p(true, (d) => `Abriste ${d.ref ?? "este depto"}: ¿quieres invertir en este con Franco?${d.larga ? ` ${EXPLICA_INVERTIR}` : ""}`, (d) => `Ya abriste ${d.ref ?? "este depto"}: ¿quieres invertir en este con Franco?${d.larga ? ` ${EXPLICA_INVERTIR}` : ""}`),

  // ── El no y la puerta abierta ──
  no_al_estimado: p(true, (d) => `Bueno, sigo con el estimado. ${d.donde ? cap(d.donde) : "Aquí"} no te alcanza ninguno: ¿te muestro dónde sí?`),
  puerta_datos: p(true, (d) => `Bueno, te dejo ${d.lugar ? `${d.lugar} en el mapa` : "el mapa a la vista"}. Cuando quieras saber cuáles te alcanzan, me dices.`),
  dividendo_tres: p(true, (d) => {
    const fs = (d.filas ?? []) as Array<{ n: number; clp: number }>;
    if (!fs.length) return "¿De cuál de tus 3 te cuento?";
    const lista = fs.map((f) => `el ${f.n}, unos $${miles(f.clp)}`).join("; ");
    return `El dividendo aproximado al mes: ${lista}${d.base ? `, ${d.base}` : ""}.${d.cuenta ? "" : " Lo que te queda al mes, con el arriendo y los gastos, lo ves al crear tu cuenta."} ¿De cuál te cuento más?`;
  }),
  compara_tres: p(true, (d) => {
    const fs = (d.filas ?? []) as Array<{ n: number; tipologia: string; m2: number | null; precio: number; clp: number }>;
    if (fs.length < 2) return "¿Cuáles quieres que compare?";
    const lado = fs.map((f) => `el ${f.n}, ${f.tipologia}${f.m2 ? ` y ${miles(f.m2)} m²` : ""}, a UF ${miles(f.precio)} (dividendo aproximado de $${miles(f.clp)})`).join("; ");
    return `Lado a lado${d.base ? `, ${d.base}` : ""}: ${lado}. ¿De cuál te cuento más?`;
  }),
  seguir_mirando: p(true, () => "Listo. Toca cualquier punto del mapa y te cuento de ese depto, o dime otra zona y la busco."),
  cuenta_lista: p(true, () => "Listo, tu cuenta quedó creada. Mientras, puedes seguir mirando: toca un punto del mapa y te cuento de ese depto."),
  puerta_propuesta: p(true, () => "Bueno. Cuando quieras seguimos.", () => "Claro, sigo cuando me digas."),
  ofrecer_aviso: p(true, (d) => `${d.reloj ? "" : "Claro. "}¿Te aviso si baja de precio o si entra algo mejor para ti?`),
  hoja_cuenta: p(true, (d) => (d.tres === false ? "Crea tu cuenta y guardo tu perfil. Te escribo cuando haya novedades." : "Crea tu cuenta y guardo tu perfil y tus 3 deptos. Te escribo cuando haya novedades.")),
  // Cerró la hoja de la cuenta sin crearla: qué no puede hacer sin ella, y las dos salidas en los botones.
  cerro_cuenta: p(true, (d) => (d.otraVez ? "Bueno, la cuenta queda para cuando quieras. Mientras, sigue mirando el mapa." : d.motivo === "invertir" ? "Para invertir en ese depto con Franco necesito tu cuenta. ¿La creamos o sigues mirando?"
    : d.motivo === "ver" ? "Sin cuenta no puedo abrirte ese depto. ¿La creamos o sigues mirando?"
    : "Sin cuenta no puedo guardar tu perfil ni avisarte. ¿La creamos o sigues mirando?")),
  despedida: p(true, () => "Cuando quieras, aquí estoy."),
  /** EL GUION QUE VUELVE (19-dic-2026): en vez de «Cuando quieras, aquí estoy», cuando quedaron preguntas del guion por hacer. Va con el
   *  botón «Seguir con las preguntas». */
  retoma_pendiente: p(true, (d) => (Number(d.n) === 1 ? "Me queda 1 pregunta para afinar lo que te alcanza." : `Me quedan ${miles(Number(d.n))} preguntas para afinar lo que te alcanza.`)),
  /** «No me interesa ninguno» tras los 3 (06-dic-2026): el no se anota y la puerta queda abierta, sin insistir. */
  ninguno_tres: p(true, () => "Anotado, ninguno de estos. Cuando quieras, buscamos otros."),

  // ── Avanzar con un depto ──
  // La hoja de la firma (lámina B) dice el resto: aquí, una línea.
  avanzar_usado: p(true, (d) => d.cuenta === false ? "Primero creas tu cuenta y después firmas la orden de visita. No tiene costo para ti." : "Para invertir en este con Franco, firmas la orden de visita. No tiene costo para ti y no te obliga a comprar."),
  avanzar_falta_perfil: p(false, () => "Para invertir en este depto con Franco necesito saber si te alcanza."),
  // Firmó (lámina B): una línea, con lo que pasó con Mis deptos. Los detalles del depto se abren solos y sin costo.
  listo_mis_deptos: p(true, (d) => d.sumado === "maximo" ? `Listo, firmaste. Ya tienes el máximo de deptos en Mis deptos: para sumar ${d.ref ?? "este"}, deja uno desde ahí.` : d.sumado === "fuera" ? `Listo, firmaste; ${d.ref ?? "este depto"} queda sobre lo que te alcanza, así que no lo sumé a Mis deptos. Sus detalles se están abriendo, sin costo.` : d.sumado === "otro" ? "Listo, firmaste la orden. Los detalles del depto se están abriendo, sin costo." : `Listo, ${d.ref ?? "el depto"} quedó en Mis deptos. Sus detalles se están abriendo, sin costo.`),
  // ── Montos (Familia 4, 04-dic-2026): un monto sin etiqueta no pisa un dato ya dado sin preguntar ──
  confirmar_rango: p(true, (d) => (d.clave === "pie" ? `¿Son UF ${miles(Number(d.valor))} para el pie?` : d.clave === "deudas" ? `¿Esos $${miles(Number(d.valor))} son lo que pagas al mes en deudas o lo que debes en total?` : `¿Son $${miles(Number(d.valor))} al mes, líquido?`)),
  confirmar_dato: p(true, (d) => `Entiendo ${d.valor} como tu ${d.dato}, ¿es así?`),
  confirmar_no: p(false, (d) => `Bueno, dejo tu ${d.dato} en ${d.valor}.`),
  /** Con preaprobación basta el monto (Familia 2): el pie que necesita para llegar al precio que le permite, y si lo tiene. */
  preaprobado_pie: p(true, (d) => `${d.conElla ? "Con ella" : `Con tu preaprobación de UF ${miles(d.credito)}`} llegas a deptos de hasta UF ${miles(d.precio)} si tienes cerca de UF ${miles(d.pie)} para el pie y los gastos de la compra. ¿Lo tienes?`),
  /** Dos comunas en una frase (Familia 2): todavía una zona a la vez, y la otra en un botón. */
  una_zona: p(false, (d) => `Todavía no muestro dos zonas a la vez: te dejo ${d.a} y ${d.b} queda en el botón.`),

  // ── LO QUE FRANCO SABE RESPONDER CON DATOS (Familia 2, 04-dic-2026, decisión de Fabrizio): lo contesta el código, no el modelo ──
  /** De un depto: lo que muestra su tarjeta (metros, tipología, precio), el dividendo aproximado (precio publicado, su pie, su plazo y la
   *  tasa del día), lo que le queda al mes SOLO si ya lo ve en la tarjeta, y el estado (lo revisa al invertir). */
  depto_datos: p(false, (d) => [
    d.ficha ? `${cap(d.ref)} es ${d.ficha}.` : "",
    // Sin cuenta, lo público va junto (tanda 3, punto C de Fabrizio): el precio y el dividendo en una frase.
    d.dividendo && d.precioUF ? `${cap(d.ref)} cuesta UF ${miles(Number(d.precioUF))} y el dividendo sería de unos $${miles(d.dividendo)} al mes, aproximado: ${d.base}.` :
    d.dividendo ? `El dividendo${d.ficha ? "" : ` ${String(d.ref).replace(/^el /, "del ")}`} sería de unos $${miles(d.dividendo)} al mes, aproximado: ${d.base}.` : "",
    d.flujo != null ? (d.flujo >= 0 ? `Te deja unos $${miles(d.flujo)} al mes a favor: el arriendo paga el dividendo y los gastos, y te sobra eso.` : `Pones unos $${miles(-d.flujo)} al mes de tu bolsillo: el arriendo no alcanza para el dividendo y los gastos.`) : "",
    d.arriendo ? `El arriendo estimado es de unos $${miles(arriendoDicho(Number(d.arriendo)))} al mes.` : "",
    d.rinde != null ? `${d.ficha || d.dividendo || d.arriendo ? "Rinde" : `${cap(d.ref)} rinde`} ${pct(d.rinde)} al año por arriendo, antes de gastos.` : "",
    d.solo ? `${d.ficha || d.dividendo ? "Está" : `${cap(d.ref)} está`} entre los que se pagan solos: el arriendo cubre el dividendo y los gastos.` : "",
    d.solo ? (d.flujoCuenta === "arriendo" ? "El arriendo y cuánto te sobra los ves al crear tu cuenta, es gratis." : d.flujoCuenta === "rinde" ? "Lo que rinde y cuánto te sobra los ves al crear tu cuenta, es gratis." : d.flujoCuenta ? "Cuánto te sobra lo ves al crear tu cuenta, es gratis." : "") :
    d.flujoCuenta === "arriendo" ? "El arriendo y lo que te queda al mes los ves al crear tu cuenta, es gratis." : d.flujoCuenta === "rinde" ? "Lo que rinde y lo que te queda al mes los ves al crear tu cuenta, es gratis." : d.flujoCuenta ? "Lo que te queda al mes lo ves al crear tu cuenta, es gratis." : "",
    d.estado ? "El estado lo veo cuando inviertes con Franco: reviso todas sus fotos y lo que dice quien lo vende, y te digo qué mirar en la visita." : "",
    d.razon ? `Lo escogí porque ${d.razon}.` : "",
  ].filter(Boolean).join(" ")),
  // Tanda 4, punto C: sin «con el pie basta» (no es cierto) y sin volver a pedirla en el mismo turno.
  tema_sin_renta: p(false, () => "Para decirte hasta cuánto te alcanza necesito saber cuánto ganas: el banco presta según la renta, y con el pie solo no lo puedo calcular. Si prefieres no decirlo todavía, sigo con lo que falta y miras el mapa igual; me lo dices cuando quieras."),
  // Tanda 4 (capa pagada, PC-41): lo que dio la persona y el tope que sale de ahí, sin que lo calcule el modelo.
  tema_mis_datos: p(false, (d) => {
    const xs = [d.renta != null ? `recibes $${miles(Number(d.renta))} líquidos al mes` : "", d.pie != null ? `tienes UF ${miles(Number(d.pie))} para el pie` : "",
      d.edad != null ? `tienes ${d.edad} años` : "", d.deudas ? `pagas $${miles(Number(d.deudas))} al mes en deudas` : ""].filter(Boolean);
    const lista = xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0] ?? "";
    return `Calculo con lo que me dijiste: ${lista}.${d.tope != null ? ` Con eso te alcanza hasta UF ${miles(Number(d.tope))}${d.plazo ? `, a ${d.plazo} años` : ""}.` : ""} Si algo cambió, dímelo y lo corrijo.`;
  }),
  tema_comision: p(false, () => "Si inviertes con Franco en un usado, cobro 2 % del precio. En los nuevos varía según la inmobiliaria y no lo pagas tú."),
  // Tanda 2 del banco (punto 6): lo que cuesta ver un depto, con los precios de donde ya viven (flow-products, planes, tres-analisis).
  tema_precio_ver: p(false, (d) => `Ver el detalle de un depto cuesta 1 crédito. Un crédito suelto vale ${fmtCLP(FLOW_PRODUCTS.single.amount)}; 3 cuestan ${fmtCLP(TRES_PRECIO_CLP)}, y el Plan Franco trae ${PLAN_ANALISIS_MES} al mes por ${fmtCLP(PLAN_PRECIO_CLP)}.${!d.cuenta ? " Al crear tu cuenta, el primero va de regalo." : typeof d.creditos === "number" ? (d.creditos > 0 ? ` Hoy te ${d.creditos === 1 ? "queda 1" : `quedan ${miles(d.creditos)}`}.` : " Hoy no te quedan: lo compras al verlo.") : ""}`),
  tema_que_cuesta: p(false, () => "¿Qué quieres saber: cuánto cuesta ver el detalle de un depto, o cuánto cuestan los deptos de una zona?"),
  tema_despues_firma: p(false, () => "Después de firmar, confirmo el depto con quien vende, te propongo la oferta, coordino la visita y te acompaño hasta la escritura. Todo lo ves en Mis deptos."),
  // Lo que el motor supone (verificado en el código, 05-dic-2026: `respuestasDeAviso` no fija la vacancia y `buildLtrPayload` pone 5 %;
  // `calcFlujoDesglose` cobra los gastos comunes solo en esos días). Antes decía «un mes vacío al año», que no era cierto.
  tema_vacancia: p(false, () => "El cálculo supone el depto vacío un 5 % del año, unos 18 días; en esos días los gastos comunes los pagas tú."),
  // Rinde en bruto (decisión de Fabrizio, 05-dic-2026): `capRate` = arriendo de un año / precio publicado.
  tema_rinde: p(false, () => "Cuando te digo cuánto rinde un depto al año por arriendo, hablo en bruto: el arriendo de un año dividido por el precio publicado, antes de gastos. Lo que te queda después de los gastos es lo que te deja al mes."),
  // Lo que descuenta el flujo al mes del motor (`calcFlujoDesglose`, con las respuestas de `respuestasDeAviso`): sin administración.
  tema_gastos: p(false, () => "Lo que te queda al mes ya descuenta la cuota del crédito, las contribuciones, la mantención, un 5 % del año con el depto vacío (con sus gastos comunes) y el corretaje y los arreglos cuando cambia el arrendatario. No descuenta administración: supone que lo arriendas tú."),
  capacidades: p(true, () => CAPACIDADES),
  /** «¿Hasta cuánto me alcanza?» con la pregunta del tope pendiente (prioridad cero, 09-dic-2026): para qué la necesita. */
  tope_falta: p(true, () => "Para decirte hasta cuánto te alcanza necesito que me respondas eso primero.", () => "Con esa respuesta te digo hasta cuánto te alcanza."),
  /** Lo que el código no atendió en medio del guion (prioridad cero, 09-dic-2026): nunca se contesta solo con la pregunta pendiente. */
  no_entendi: p(false, (d) => (d.pide ? "Eso todavía no lo hago desde acá. Puedo mostrarte deptos cerca de un metro o en una comuna, filtrarlos por precio o dormitorios, o elegirte 3." : "No te entendí bien."),
    (d) => (d.pide ? "Eso no lo sé hacer todavía. Te busco deptos cerca de un metro o en una comuna, los filtro por precio o dormitorios, o te elijo 3." : "No alcancé a entenderte.")),
  tema_conviene: p(false, () => "Que un depto convenga quiere decir que le doy Comprar con pie 20 % y crédito a 30 años: su nota de 1 a 100 llega a 70, o el arriendo lo paga solo sin estar caro para su zona. Y en ningún caso tiene señales graves, como perder mucha plata todos los meses."),
  tema_cuenta: p(false, () => "Para ver un depto creas tu cuenta: es gratis y el primero va de regalo. Para mirar el mapa y conversar conmigo no necesitas cuenta."),
  /** Al mostrar una zona sin tope (06-dic-2026, decisión de Fabrizio). */
  ofrecer_alcance: p(true, () => "¿Te digo cuáles te alcanzan?"),
  mapa_libre: p(true, (d) => (d.yaOfrecido ? "Listo, mira con calma." : "Ahí tienes el mapa con los que convienen. Cuando quieras saber cuáles te alcanzan, me dices.")),
  tres_ya: p(true, () => "Son los 3 de arriba: toca uno para verlo, o pregúntame por cualquiera."),
  tema_firma_costo: p(false, () => "Firmar la orden para invertir con Franco no cuesta nada y no gasta análisis. Si compras, cobro 2 % del precio en un usado."),
  /** «¿Qué comuna me recomiendas?» (tanda 5, punto 7): las tres que más rinden con su cifra y qué significa; con el perfil completo, dónde
   *  hay más deptos que le alcanzan y convienen. Nunca «te recomiendo» una comuna. */
  comuna_recomienda: p(true, (d) => {
    const y = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
    const tres = (d.tres as Array<{ comuna: string; pct: string }> | undefined) ?? [];
    const al = (d.alcanzan as Array<{ comuna: string; n: number }> | null | undefined) ?? null;
    const rinde = `Las que más rinden hoy por arriendo son ${y(tres.map((x) => `${x.comuna} (${x.pct})`))}: la mediana de los deptos que convienen, al año y antes de gastos. Rinden más porque el precio de entrada es más bajo, y el cálculo usa el mismo tiempo vacío para todas las comunas.`;
    const perfil = al == null ? "En todas hay deptos que convienen y otros que no: por eso miro depto por depto."
      : al.length ? `Con tu perfil, donde más deptos te alcanzan y convienen es en ${y(al.map((x) => `${x.comuna} (${miles(x.n)})`))}.`
      : "Con tu perfil, hoy no te alcanza ninguno de los que convienen.";
    return `${rinde} ${perfil}`;
  }),
  tema_contado: p(false, () => "Por ahora calculo con crédito hipotecario; al contado todavía no. Tomo tu monto como pie, y puedo mostrarte los que convienen hasta el precio que me digas."),
  tema_estado: p(false, () => "El estado lo veo cuando inviertes con Franco: reviso todas sus fotos y lo que dice quien lo vende, y te digo qué mirar en la visita."),
  // UF a pesos con la UF del día (decidir › montosEnPesos): las UF que nombró o las que Franco acaba de decir.
  tema_pesos: p(false, (d) => {
    const ms = (d.montos ?? []) as Array<{ uf: number; clp: number }>;
    const hoy = `$${miles(d.uf)}`;
    if (!ms.length) return `Hoy la UF está en ${hoy}. Dime cuántas UF y te las paso a pesos.`;
    const uno = (m: { uf: number; clp: number }) => `UF ${miles(m.uf)} son unos $${miles(redondeoPesos(m.clp))}`;
    if (ms.length === 1) return `Con la UF de hoy (${hoy}), ${uno(ms[0])}.`;
    const partes = [uno(ms[0]), ...ms.slice(1).map((m) => `UF ${miles(m.uf)}, unos $${miles(redondeoPesos(m.clp))}`)];
    return `Con la UF de hoy (${hoy}): ${partes.slice(0, -1).join("; ")} y ${partes[partes.length - 1]}.`;
  }),
  /** Después de la firma, sin nada más que proponer: Mis deptos o seguir mirando. */
  tras_firma: p(true, () => "¿Vamos a Mis deptos, o sigues mirando?"),
  consentimiento: p(true, () => "Para ver las unidades y sus precios, la inmobiliaria necesita registrarte con tu nombre, RUT, correo y WhatsApp. ¿Te registro?"),
  unidades: p(true, () => "Listo, estas son las unidades que te alcanzan en este proyecto. Toca una para verla."),
  /** FRANCO DENTRO DEL DEPTO (parte 1, 06-dic-2026): el texto ya armado por depto/responder.ts con las cifras de la pantalla. */
  depto: p(false, (d) => String(d.texto ?? "")),
  /** La simulación (parte 2): la tarjeta de antes y después; el texto es la frase de abajo. */
  depto_sim: p(false, (d) => String(d.texto ?? "")),
  /** Parte 3: la comparación lado a lado entre dos deptos abiertos (o con la tarjeta del otro). */
  depto_cmp: p(false, (d) => String(d.texto ?? "")),
  por_que_tres: p(false, (d) => String(d.texto ?? "")),
} as const satisfies Record<string, Plantilla>;

export type IdPlantilla = keyof typeof PLANTILLAS;
export type Parte = { p: IdPlantilla; d?: D } | { p: "duda"; pregunta: string; sobre: string | null };

/** Qué variante dice este turno: estable (la plantilla y el turno), nunca al azar. */
export function variante(id: string, turno: number, n: number): number {
  if (n <= 1) return 0;
  let h = 2166136261;
  for (const ch of `${id}:${turno}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0) % n;
}

/** Las correcciones de un acuse: la lista del turno o el par dato/valor. */
function corregidos(d: D): Array<{ n: string; v: string }> {
  return Array.isArray(d.items) && d.items.length ? (d.items as Array<{ n: string; v: string }>) : [{ n: `tu ${d.dato}`, v: String(d.valor) }];
}

/** El texto de una parte. La duda no tiene texto acá: la escribe el modelo (parte 2); sin él, `duda` la reemplaza. */
/** LAS CIFRAS QUE DIJO FRANCO (Familia 4, 04-dic-2026): las de UF y de pesos de sus textos, para leer «1.917 UF entonces» como un acuse y
 *  no como un dato nuevo. Las de este turno primero y las de antes después, hasta 16. */
/** Los pesos de una conversión, redondeados a una cifra que se pueda decir: a la centena de mil desde 10 millones, a la decena de mil
 *  desde un millón, a la luca bajo eso. */
export const redondeoPesos = (n: number): number => { const k = n >= 10_000_000 ? 100_000 : n >= 1_000_000 ? 10_000 : 1_000; return Math.round(n / k) * k; };
/** Las UF que dicen unos textos de Franco («UF 1.917»), sin repetir, en orden. */
export function ufDeTextos(textos: readonly string[]): number[] {
  const out: number[] = [];
  for (const t of textos) for (const x of Array.from(t.matchAll(/UF\s?(\d{1,3}(?:\.\d{3})+|\d+)/g))) { const n = Number(x[1].replace(/\./g, "")); if (n > 0 && !out.includes(n)) out.push(n); }
  return out;
}
export function cifrasDeTextos(textos: readonly string[], antes: readonly number[] = []): number[] {
  const nuevas: number[] = [];
  for (const t of textos) for (const x of Array.from(t.matchAll(/(?:UF\s?|\$)\s?(\d{1,3}(?:\.\d{3})+|\d+)/g))) { const n = Number(x[1].replace(/\./g, "")); if (n > 0) nuevas.push(n); }
  return Array.from(new Set([...nuevas, ...antes])).slice(0, 16);
}

export function textoDe(parte: Parte, turno: number, duda: (pregunta: string) => string = () => "«respuesta del modelo»"): string {
  if (parte.p === "duda") return duda(parte.pregunta);
  const pl = PLANTILLAS[parte.p];
  return pl.variantes[variante(parte.p, turno, pl.variantes.length)](parte.d ?? {});
}
/** La línea chica de la tarjeta del tope: lo que Franco supuso («Supuse 30 años, sin deudas, con contrato y 80 % de financiamiento.»). */
export const lineaSupuestos = (supuestos: readonly string[]): string => (supuestos.length ? `Supuse ${lista(supuestos)}.` : "");
export const terminaConPaso = (parte: Parte | undefined): boolean => !!parte && parte.p !== "duda" && PLANTILLAS[parte.p].paso;

/** EL PERFIL DE LA HOJA DE CUENTA (pasada del 03-dic-2026, punto 5): tras «Sí, avísame» la hoja muestra lo que la persona dio en la
 *  conversación —el tope, el lugar y el filtro—, nunca el bloque vacío. Si no dio nada, devuelve "" y la hoja no dibuja el bloque. */
export function resumenDeConversacion(e: {
  tope: { uf: number } | null;
  mirando: { lugar: { tipo: "estacion" | "comuna"; nombre: string } | null; filtro: { dormitorios?: number[]; solos?: boolean; minUF?: number; maxUF?: number } };
}): string {
  const l = e.mirando.lugar, f = e.mirando.filtro;
  const dorm = f.dormitorios?.length ? f.dormitorios.map((d) => (d === 0 ? "estudio" : d >= 4 ? "4 o más" : String(d))).join(" o ") : null;
  return [
    e.tope && e.tope.uf > 0 ? `Hasta UF ${miles(e.tope.uf)}` : null,
    l ? (l.tipo === "estacion" ? `Cerca de ${l.nombre}` : l.nombre) : null,
    dorm ? `${dorm} ${dorm === "1" ? "dormitorio" : dorm === "estudio" ? "" : "dormitorios"}`.trim() : null,
    f.solos ? "Que se paguen solos" : null,
  ].filter(Boolean).join(" · ");
}
