// ─────────────────────────────────────────────────────────────────────────────
// LEER LO QUE DICE LA PERSONA, CON CÓDIGO (base de la conversación, parte 1, 03-dic-2026; FASE 0 §3a). Una frase puede traer varias
// cosas: «Con contrato. Oye, y en Ñuñoa cuánto cuestan?» = tipo de renta + lugar + una pregunta que responden las cifras de la zona.
// Lo que el código no entiende queda como DUDA (la contesta el modelo en la parte 2, que además podrá llenar estas mismas casillas; el
// paso siguiente nunca lo elige el modelo). Puro. Lo fija el tier FRANCO-BASE.
//   · Montos: «3 millones», «2,5 palos», «$800.000», «UF 850», «30 de pie», un número solo cuando Franco preguntó ese dato.
//   · El pie sin unidad es AMBIGUO solo si las dos lecturas son creíbles (entre 100 y 500: «300» puede ser $300.000.000 o UF 300); «30»
//     es 30 millones (UF 30 no es un pie) y «800» es UF 800 (800 millones no lo es).
//   · Una frase con «?» o que empieza preguntando nunca anota un dato («¿Da lo mismo si es con boletas?» no anota boletas).
// ─────────────────────────────────────────────────────────────────────────────
import type { TipoRenta } from "@/lib/tope/regla";
import type { FiltroZona } from "./comandos";
import type { ClaveDato, EstadoConversacion, Opcion } from "./estado";
import { preguntaCmp, type PorQue } from "./comparar-mapa-charla";
import { buscarBarrio, buscarLugar, normal, santiagoDe, type Lugar } from "./zona";
import { miles } from "./plantillas";
import { deptoPorPrecio, nombrarPorPrecio, precioNombrado } from "./depto-por-precio";

export interface Clasificacion {
  /** Tocó (o escribió tal cual) una de las opciones en pantalla. */
  opcion?: Opcion;
  datos: { renta?: number; pieUF?: number; edad?: number; deudasCLP?: number; tipoRenta?: TipoRenta; compra?: "solo" | "dos"; renta2?: number; preaprobadoUF?: number; aporteCLP?: number };
  /** Lo que el código sabe responder sin el modelo (Familia 2, 04-dic-2026). */
  temas?: TemaGeneral[];
  /** Una pregunta sobre un depto de la pantalla (Familia 2): cuál (id por su nombre, o su número) y qué quiere saber. */
  /** `todos`: pregunta lo mismo de sus 3 a la vez («¿cuánto sale al mes el 1 y el 2?», «¿y los otros?»). */
  sobreDepto?: { id?: string; n?: number; temas: TemaDepto[]; todos?: true };
  /** Repitió una cifra que Franco acaba de decir (Familia 4): un acuse, no un dato nuevo. La cifra, escrita. */
  eco?: string;
  /** Un monto sin etiqueta que pisaría un dato ya dado (Familia 4): se confirma antes. */
  confirmar?: { clave: "pie" | "renta" | "edad" | "deudas"; valor: number };
  /** Nombró dos zonas a la vez («Santiago centro o Ñuñoa»; Familia 2): la segunda va en un botón. */
  otroLugar?: string;
  /** Habló de un barrio (corrección 2 de la pasada del 03-dic-2026): uno conocido, con su estación y su comuna, o uno que no conoce. */
  barrio?: NonNullable<ReturnType<typeof buscarBarrio>>;
  /** El pie se dijo en pesos (el acuse lo traduce a UF). */
  piePesos?: boolean;
  /** El pie tal como lo dijo, en pesos (tanda 5: «80 palos» se anotaba como «unas UF 1.927»): el acuse lo repite en pesos. */
  pieCLP?: number;
  /** Corrige un dato que ya había dado. */
  corrige?: ClaveDato[];
  ambiguo?: { clave: "pie"; opciones: [Opcion, Opcion]; /** Con el pie en cero ya dicho: se pregunta con ese contexto. */ pieCero?: boolean };
  lugar?: Lugar;
  lugarFuera?: { nombre: string; motivo: "fuera" | "otra_ciudad" };
  filtro?: FiltroZona;
  /** Un filtro que no existe (estacionamiento, bodega…): la palabra. */
  sinDato?: string;
  /** Pregunta por la zona que responden sus cifras (precio, lo que rinde, cuántos). */
  preguntaZona?: "precio" | "rinde" | "cuantos";
  si?: boolean;
  no?: boolean;
  /** Los datos que dice que no dará todavía (tanda 3b, punto 3): «no te doy mi sueldo, pero tengo 40 millones de pie» trae una negativa y un
   *  dato; los dos se anotan. */
  niega?: ClaveDato[];
  cierre?: boolean;
  /** «No me interesa ninguno» con los 3 a la vista: un no y un cierre (06-dic-2026). */
  ningunoTres?: boolean;
  pideTope?: boolean;
  /** «¿Qué harías tú?», «¿por dónde parto?» (lámina 23, 19-dic-2026): lo que haría Franco con su perfil, la misma frase de Mi perfil. */
  pideHaria?: true;
  pideTres?: boolean;
  /** «Los 3 que más rinden», «top 3 por cap rate» (06-dic-2026, decisión de Fabrizio, ronda 13 experto): los 3 de mayor rinde de lo que muestra el mapa. */
  tresRinde?: boolean;
  /** Salir de la zona («muéstrame todo», «vuelve al mapa», «saca la zona»): lo mismo que el botón «Volver al mapa» (punto 4, 04-dic-2026). */
  salirZona?: boolean;
  /** «¿Por qué ese?», «¿por qué esos 3?» (punto 1 del 04-dic-2026): lo explica el código, con la razón de la propuesta. */
  porQue?: "uno" | "tres";
  /** «¿Por qué el 1?»: cuál de sus 3 (las dos puertas, lámina 07c). */
  porQueN?: number;
  /** «¿Por qué el de UF 2.700 se arrienda más caro?» sobre sus 3: el porqué por metro (tanda contra el banco, 10-dic-2026). */
  porQueTres?: { q: PorQue; id: string | null; porPrecio: boolean };
  /** «Quiero invertir en el 2», «lo quiero», «cómo lo compro» (las dos puertas, 04-dic-2026): la puerta 2, con su botón. */
  invertir?: { n?: number };
  /** «¿Por qué el 2?», «¿por qué ese?», «lo quiero» sin un depto sobre la mesa (segunda pasada de Fabrizio, ajuste 10): Franco pregunta a
   *  cuál se refiere u ofrece mostrar los 3; nunca lo lee como otra cosa (el 2 % de comisión) ni se lo pasa al modelo. */
  cualDepto?: { tipo: "n" | "porque" | "invertir"; n?: number };
  /** «Muéstrame todos», «quiero verlos todos» (punto 3): lo mismo que el botón «Verlos todos en el mapa». */
  verTodos?: boolean;
  /** «Limpia (todos) los filtros», «quita los filtros» (tanda 6, B1): sin lugar ni filtros, todo Santiago. */
  quitarFiltros?: true;
  /** El lente del perfil (tanda 6): «muéstrame todos», «sin mi perfil», «los que no me alcanzan también» = fuera (todos en color, el
   *  perfil sigue guardado); «solo los que me alcanzan» = dentro. */
  lente?: "fuera" | "dentro";
  /** «Cambiar mi perfil» (tanda 6, A5): Franco dice lo que tiene guardado y pregunta qué cambia. */
  cambiarPerfil?: true;
  /** Pregunta por uno de sus 3 («háblame del 1», «y el 2 qué tal») o por cuál gana en algo («cuál tiene mejor flujo»; punto 5). */
  sobreTres?: { n: number } | { criterio: CriterioTres };
  /** «¿Cuál es el más barato de esos 53?» sin sus 3 en pantalla: el más barato de lo que muestra el mapa (ronda 7, 05-dic-2026). */
  masBarato?: true;
  /** «Compárame los tres» (sugerencia de sus 3, 06-dic-2026): lado a lado, con lo que dicen sus tarjetas. */
  comparaTres?: true;
  /** «¿Con cuánto pie me alcanza?»: el pie más chico con que le alcanza algo (decidir › pieMinimo). */
  pidePieMinimo?: true;
  /** «¿Dónde me alcanza?»: el mapa entero con lo que le alcanza (como la opción «Dónde me alcanza»). */
  dondeAlcanza?: true;
  /** «¿Cuál me recomiendas?» sin sus 3 a la vista (segunda pasada de Fabrizio, regla 2): lo pidió, así que Franco elige uno. */
  recomienda?: true;
  /** «¿Ñuñoa o Providencia?»: dos zonas que compara. Lo contesta el código con las cifras de las dos (punto 4, 05-dic-2026). */
  comparaZonas?: Lugar[];
  /** «Comparar» a secas con una zona a la vista y sin depto (tanda 7, punto 1): Franco pregunta qué compara, dos deptos o dos comunas. */
  queComparar?: true;
  /** «Muéstrame los 30», «quiero ver los 30» (tanda 7, punto 5): una cuenta; si es la que Franco acaba de decir, es pedir esos. */
  verLosN?: number;
  /** Lo que puede apartar al mes para juntar el pie («si aparto 300 lucas al mes, ¿cuánto me demoro?»), en pesos: no es renta ni pie. */
  ahorroMes?: number;
  /** «Muéstrame Santiago» suelto: ¿toda la ciudad o la comuna? Franco pregunta con dos botones (punto 5, 05-dic-2026). */
  santiagoDuda?: true;
  duda?: { texto: string; sobre: ClaveDato | null };
}
export type CriterioTres = "flujo" | "precio" | "rinde" | "m2" | "recomienda";
export type TemaGeneral = "comision" | "despues_firma" | "vacancia" | "cuenta" | "estado" | "contado" | "firma_costo" | "pesos" | "rinde" | "gastos" | "conviene" | "precio_ver" | "que_cuesta" | "sin_renta" | "mis_datos";
export type TemaDepto = "dividendo" | "mes" | "arriendo" | "rinde" | "ficha" | "estado" | "porque";

// ── LO QUE FRANCO SABE RESPONDER CON DATOS (Familia 2, 04-dic-2026, decisión de Fabrizio) ─────────────────────────────────────────
const T_COMISION = /\bcomision\b|cuanto cobra[sn]?\b|\bcobra[sn]? algo|(sale|saldria|cuesta|costaria) (todo )?con franco|(hay|tengo) que pagar (algo|a franco)|cuanto (ganas|gana franco)/;
const T_FIRMA = /\b(ya firme|despues de firmar|cuando firme|si firmo|que (pasa|sigue|viene) (ahora|despues|luego)|y ahora que|y ahora como|como sigo|como sigue|quien me contacta|me van a contactar|cuando me contacta\w*)\b/;
// «No voy a pedir crédito», «80 millones cash», «esa tarjeta no me aplica» (clientes simulados, ronda 4): sin crédito no hay
// preaprobación; el monto que acompaña no es un crédito, y Franco dice que calcula con crédito hipotecario.
const T_CONTADO = /al contado|\bcash\b|sin credito|no (voy a |quiero |pienso |necesito )?(pedir|sacar|usar|necesito) (un |el |ningun )?credito|no (pido|necesito|quiero) credito|(tarjeta|preaprobacion|tope)[^.]*no me aplica|no necesito preaprobacion/;
// «¿La firma de la orden cuesta algo?» (ronda 6): Franco contestaba con los precios de los créditos, que son de ver un depto.
const T_FIRMA_COSTO = /\bfirma\w*\b[^.]*\b(cuesta|cobra\w*|pagar|pago|gratis|vale)\b|\b(cuesta|cobra\w*|pago)\b[^.]*\bfirma\w*\b|invertir con franco[^.]*\b(cuesta|cobra\w*|pagar)\b/;
const T_VACANCIA = /vacancia|mes(es)? vaci|desocupad|sin arrendatario/;
const T_CUENTA = /(tengo|hay|necesito|debo) que (crear|hacer|abrir|tener) (una |la )?cuenta|necesito (una |la )?cuenta|(pide|piden|requiere) (una |la )?cuenta|sin (crear (una |la )?)?cuenta|crear (una |la )?cuenta si o si|pide (una )?cuenta|sin registrarme|tengo que registrarme/;
const T_ESTADO = /\b(en que estado|que estado|estado (del|de ese|de este|de el) depto|como esta (el|ese|este) depto|remodelad\w*|terminaciones)\b/;
// Pide pasar UF a pesos (clientes simulados, ronda 6: «¿y eso en pesos cuánto sería?» recibía «no tengo el valor de la UF de hoy»):
// «en pesos», «a pesos», «cuántos pesos», «en plata», con algo que lo vuelva pedido (cuánto, una pregunta, pásalo, equivale, serían).
// «Lo tengo en pesos» o «gano 2 millones de pesos» no lo piden.
const T_CERO = /\b(?:sale|salen|muestra|muestran|aparece|aparecen|hay)\b.{0,25}\b(?:0|cero|nada|ninguno?)\b|\bno (?:me )?(?:sale|salen|aparece|aparecen|muestra)\w* nada\b|\bmapa (?:esta )?vacio\b|\bpor que (?:no hay|no sale|no aparece|0|cero)\b/;
/** Lo que queda de una pregunta al quitarle el lugar, si no dice nada más que el lugar. */
export const SOLO_LUGAR = /^(?:\s|\b(?:bueno|ya|ok|oye|y|pero|entonces|en|por|cerca|de|del|la|el|metro|estacion|comuna|que tal|como|esta|es|sector|zona)\b)*$/;
const T_PESOS = /\b(en|a) pesos\b|\bcuantos pesos\b|\ben plata\b/;
const T_PESOS_PIDE = /\bcuanto\b|\?|\bpasa(me|lo|las|los|r)?\b|\bconvert\w*|\bequival\w*|\bserian?\b|\bson como\b|\bcomo cuanto\b/;
// Rinde en bruto y qué gastos descuenta el flujo (05-dic-2026, decisión de Fabrizio): «¿el cap rate es neto o bruto?», «¿qué gastos
// considera?», «¿incluye las contribuciones?».
// «¿Qué es el cap rate?» (ronda 11, cambia-tema) pide la definición, no la cifra de un depto: antes respondía «lo ves al crear tu cuenta».
const QUE_ES_RINDE = /\bque (es|significa|seria) (el |la |lo de )?(cap ?rate|rentabilidad|retorno)\b/;
const T_RINDE = /\b(neto o bruto|bruto o neto)\b|\bque (es|significa|seria) (el |la |lo de )?(cap ?rate|rentabilidad|retorno)\b|\b(rinde|cap ?rate|rentabilidad)\b.*\b(neto|bruto|antes de gastos|despues de gastos)\b|\bcomo (calculas|sacas|se calcula) (el |la |lo que )?(rinde|cap ?rate|rentabilidad)/;
// «¿Cuánto cuestan las contribuciones?» no es esto (no pregunta qué descuenta el cálculo): va a la duda.
const T_GASTOS = /\b(que|cuales) gastos\b|\b(incluye|considera|descuenta|contempla)\w*\b.*\b(gastos|contribuciones)\b|\b(gastos|contribuciones)\b.*\b(incluye|considera|descuenta|contempla)\w*/;
// «¿Cómo se calcula si un depto conviene?» (sugerencia del mapa sin zona, 06-dic-2026): qué quiere decir que convenga, con la frase
// aprobada por Fabrizio el 30-oct-2026 (goal «convienen» explicado).
const T_CONVIENE = /\bcomo (se calcula|calculas|sabes|decides|defines|se define|se decide) (si |que |cuando |cual(es)? )?(un depto |los deptos |algo |uno )?(conviene|convienen|convenga)\b|\bque (significa|quiere decir) (que )?(un depto )?(conviene|convenga|convienen)\b/;
// DE QUIÉN SE HABLA (el recorrido de la página, tanda contra el banco, 10-dic-2026): «cuánto cobra» llevaba siempre a la comisión de Franco,
// aunque preguntara por un notario, el banco o un corredor («¿cuánto cobra un notario por la escritura?» → «cobro 2 % del precio»). Si la
// frase nombra a otro que cobra y no a Franco, no es la comisión ni el costo de la firma: va a la duda, que contesta desde el criterio o dice
// que no tiene una respuesta firme. Lo fija el banco de preguntas (MG-25 a MG-29, CP-39).
const OTRO_QUE_COBRA = /\b(notari\w*|banco\w*|corredor\w*|abogad\w*|conservador\w*|inmobiliaria\w*|tasador\w*|tasacion\w*|arquitect\w*|administrador\w*|administracion|gestor\w*|contador\w*|sii|municipalidad|arrendatario\w*|dueno\w*|vendedor\w*|el estado)\b/;
const NOMBRA_A_FRANCO = /\bfranco\b|\b(tu|tus|ustedes|uds|te|cobras|cobran ustedes)\b/;
/** La frase pregunta lo que cobra otro (un notario, el banco, un corredor), no Franco. */
export const cobraOtro = (t: string): boolean => OTRO_QUE_COBRA.test(t) && !NOMBRA_A_FRANCO.test(t);
/** Las palabras de cada botón de las preguntas que solo tienen botones (la experiencia). El botón tiene que estar en pantalla. */
const PALABRAS_OPCION: Record<string, RegExp> = {
  "g:experiencia:primera": /\b(primer[ao]?|primera vez|nunca|ninguno|ningun depto|no tengo (ninguno|deptos?|departamentos?|propiedades|nada)|recien (empiezo|parto)|nuevo en esto)\b/,
  "g:experiencia:varios": /\b(varios|algunos|tengo (2|3|4|5|6|dos|tres|cuatro|cinco|mas de uno))\b/,
  "g:experiencia:uno": /\b(ya tengo uno|tengo uno|tengo 1|uno solo|solo uno|tengo un (depto|departamento))\b/,
};
function opcionConOtrasPalabras(t: string, e: EstadoConversacion): Opcion | null {
  if (e.preguntaAbierta?.tipo !== "dato" || e.preguntaAbierta.clave !== "experiencia") return null;
  const hits = e.opciones.filter((o) => PALABRAS_OPCION[o.id]?.test(t));
  return hits.length === 1 ? hits[0] : null;
}
// LO QUE CUESTA VER UN DEPTO (tanda 2 del banco, punto 6, decisión de Fabrizio): un dato de la página, por código con el precio vigente.
const T_PRECIO_VER = /\b(cuanto|que precio|precio)\b.*\b(cuesta|cuestan|vale|valen|sale|salen|cobran?)\b.*\b(ver|detalle|informe|informes|analisis|credito|creditos)\b|\b(cuanto|que) (cuesta|vale|sale)n? (un|el|cada|los) (credito|analisis|informe)s?\b|precio (de|del) (un |los |cada )?(credito|analisis|informe)/;
// ¿HACE FALTA LA RENTA? (tanda 4, punto C: el preguntón de la corrida 3b). La duda contestaba «con el pie basta» y en el turno siguiente
// el guion pedía el sueldo. El tope necesita la renta (el banco presta según lo que ganas): lo dice el código, y no la vuelve a pedir.
const T_SIN_RENTA = /\b(necesitas|necesitai|hace falta|es necesario|tengo que (dar|decir)\w*|te tengo que (dar|decir)|pides?|piden|requiere\w*)\b[^.]{0,20}\b(mi |el |la )?(sueldo|renta|ingresos?)\b|\bcon (el|mi) pie (no mas|nomas|solo|basta\w*|alcanza\w*|sirve)\b|\bsolo con (el|mi) pie\b|\bsin (dar|darte|decir|decirte) (mi |el |la )?(sueldo|renta|ingresos?)\b/;
// «¿Cuánto cuesta?» a secas, sin depto a la vista: pregunta qué cosa.
const T_QUE_CUESTA = /^(y )?(cuanto (cuesta|vale|sale|cobran)|que precio tiene|cual es el precio)$/;
function temasGenerales(t: string, e: EstadoConversacion): TemaGeneral[] {
  const out: TemaGeneral[] = [];
  const otro = cobraOtro(t);
  // «Crédito» también es el hipotecario: con el banco, la tasa o el dividendo a la vista no es el precio de ver un depto (MG-28).
  if (T_PRECIO_VER.test(t) && !/\b(bancos?|hipotecari\w*|dividendo|tasa|notari\w*|corredor\w*|pie)\b/.test(t)) return ["precio_ver"];
  if (T_QUE_CUESTA.test(t.replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ").trim()) && !e.mirando.tres.length && !e.mirando.deptoAbierto) return ["que_cuesta"];
  if (T_COMISION.test(t) && !otro) out.push("comision");
  // «¿Por qué necesitas el sueldo, para qué lo usas?» pide el porqué y va a la duda con lo demás que pregunte (P21).
  if (T_SIN_RENTA.test(t) && !/\b(por ?que|para que)\b/.test(t) && !(e.perfil.renta as { valor?: number } | undefined)?.valor && !e.tope) out.push("sin_renta");
  // «¿Con qué datos míos estás calculando?» (tanda 4, capa pagada: la duda lo frenó y salió la frase fija): lo dice el código, con lo que dio.
  if (/\b(que|cuales) datos (mios|tienes|tuyos|mis)|\bcon que (datos|numeros|cifras)\b|\bque (sabes|tienes) de mi\b|\bmis datos\b/.test(t) && (e.perfil.renta?.valor != null || e.perfil.pie?.valor != null)) out.push("mis_datos");
  if (T_FIRMA.test(t) && (/firm/.test(t) || (e.mirando.firmados?.length ?? 0) > 0)) out.push("despues_firma");
  if (T_VACANCIA.test(t)) out.push("vacancia");
  if (T_CUENTA.test(t)) out.push("cuenta");
  if (T_ESTADO.test(t)) out.push("estado");
  if (T_PESOS.test(t) && T_PESOS_PIDE.test(t)) out.push("pesos");
  if (T_RINDE.test(t)) out.push("rinde");
  if (T_GASTOS.test(t)) out.push("gastos");
  if (T_CONVIENE.test(t)) out.push("conviene");
  if (T_FIRMA_COSTO.test(t) && !otro) { out.push("firma_costo"); const i = out.indexOf("comision"); if (i >= 0) out.splice(i, 1); }
  return out;
}
const TD_DIVIDENDO = /\bdividendo/;
const TD_MES = /\b(queda|quedaria|sale|saldria|cuesta|costaria|pago|pagaria|pagar|pondria|pongo|poner|deja|dejaria|pide|pediria)\b.*\b(al mes|mensual\w*)\b|de mi bolsillo|aporte mensual|\bflujo\b|\bcubre\b.*\bdividendo\b|\bdividendo\b.*\bcubre\b|\bse paga solo\b|\b(?:sale|salir|saldria|pongo|poner|pondria) plata\b|\bqueda plata\b/;
// «¿Y el arriendo cuánto saldría?», «¿cuánto se arrienda?» (clientes simulados, ronda 4): el arriendo de un depto, con la cuenta.
const TD_ARRIENDO = /\barriendo\b.*\b(cuanto|sale|saldria|daria|seria)\b|\b(cuanto|en cuanto) (se )?(arrienda|arrendaria)\b|cuanto (me )?(da|daria) de arriendo|cuanto arriendo|arriendo (saca|da|daria|genera)|cuanto (es|seria|sale|saldria) (el|su) arriendo|\b(aproximado|aprox|mas o menos)\b.*\barriendo\b|\barriendo\b.*\b(aproximado|aprox|mas o menos)\b/;
// «¿Cuánto rinde el 1?», «¿qué rentabilidad tiene?», «¿y el cap rate?»: lo que rinde ese depto, en bruto.
const TD_RINDE = /\bcuanto rinde\b|\bque rinde\b|\brentabilidad\b|\bcap ?rate\b|\bretorno\b/;
const TD_FICHA = /cuantos metros|\bm2\b|metros cuadrados|\btamano\b|que tan grande|cuantos dorm\w*|cuantas piezas|\bcomo es\b/;
const TD_PORQUE = /por ?que conviene|por ?que (lo )?(elegiste|escogiste)|que tiene de bueno/;
const LOS_TRES = /\blos (3|tres)\b|\bcada uno\b|\blos otros\b|\bel (1|uno) y (el )?(2|dos)\b|\bel (2|dos) y (el )?(3|tres)\b|\bel (1|uno) y (el )?(3|tres)\b/;
function temasDepto(t: string): TemaDepto[] {
  const out: TemaDepto[] = [];
  if (TD_FICHA.test(t)) out.push("ficha");
  if (TD_DIVIDENDO.test(t)) out.push("dividendo");
  if (TD_MES.test(t) && !T_COMISION.test(t)) out.push("mes");
  if (TD_ARRIENDO.test(t)) out.push("arriendo");
  if (TD_RINDE.test(t) && !QUE_ES_RINDE.test(t)) out.push("rinde");
  if (T_ESTADO.test(t)) out.push("estado");
  if (TD_PORQUE.test(t)) out.push("porque");
  return out;
}
const DEMOSTRATIVO = /\b(ese|este|esa|esta|el) (depto|departamento)\b|\b(ese|este|esa|esta)\b/;
/** Un depto de la pantalla nombrado por su metro o su nombre: «el de Cumming», «ese de Manuel Montt», «ese depto de Pedro de Valdivia». */
function deptoPorNombre(t: string, deptos: ReadonlyArray<{ id: string; nombres: string[] }>): string | undefined {
  for (const d of deptos) for (const n of d.nombres) {
    const nn = normal(n).replace(/[.!?,;]+/g, " ").replace(/\s+/g, " ").trim();
    if (!nn) continue;
    const esc = nn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b(?:el|ese|este|del|al|ese depto|el depto|este depto|el departamento|ese departamento)\\s+(?:de|del|en|cerca de)\\s+(?:la\\s+)?${esc}\\b`).test(t)) return d.id;
  }
  return undefined;
}

/** «Muéstrame todo», «todos los que convienen en Santiago», «vuelve al mapa», «saca la zona». */
// VER EL MAPA SIN UN LUGAR (el recorrido de la página, tanda contra el banco, 10-dic-2026): «llévame al mapa a ver otros» y «Muéstrame más en
// el mapa» recibían «Eso todavía no lo hago»: SALIR_ZONA era una lista de frases fijas. Un pedido de ver (llévame, muéstrame, ver, abre) con
// «el mapa», o ver «más» u «otros» sin decir de qué depto, es volver a todo el mapa. Lo fija el banco de preguntas (MG-17, MG-18).
/** «¿Qué harías tú (en mi lugar)?», «¿por dónde parto?», «¿por dónde empezarías?», «¿qué me aconsejas?» (lámina 23). Sin «cuál»: «¿cuál
 *  harías tú?» es elegir uno de sus deptos (los 3 o el recomendado), no por dónde partir. */
export const HARIA = /\b(que harias( tu)?|tu que harias|que haria franco|que me aconsejas( tu)?|por donde (parto|partiria|parte|partir|empiezo|empezaria|empezar|comienzo|comenzaria|comenzar|deberia (partir|empezar|comenzar)))\b/;
const PIDE_MAPA = /\b(llevame|lleva|llevar|ir|vamos|abre|abreme|abrir|mostrar|muestrame|muestra|muestreme|ver|veo|quiero ver|ensename|volver|vuelve|vuelvo)\b[^.?]{0,24}\b(el|al|en el|del) mapa\b|\b(muestrame|muestreme|mostrar|quiero ver|ensename|dame|ver|veamos)\b (mas|otros|otras)( (deptos|departamentos|opciones|alternativas))?\s*$/;
const SALIR_ZONA = /\b(muestrame todo$|muestrame todos los que convienen$|muestrame todo el mapa|todos los que convienen|vuelve al mapa|volver al mapa|vuelvo al mapa|volvamos al mapa|sac(a|ar|ame) la zona|quit(a|ar|ame) la zona|sin zona|todo el mapa|todo santiago)\b/;
/** «Muéstrame todos», «muéstrame todos los de ahí», «quiero verlos todos», «muéstramelos todos» (punto 3 del 04-dic-2026). */
const QUITAR_FILTROS = /^(?:ya |ok |bueno |oye |porfa |por favor )?(?:limpia|limpiar|limpiame|limpies|quita|quitar|quitame|quites|saca|sacar|sacame|borra|borrar|borrame|elimina|eliminar|resetea|resetear|reinicia)(?: (?:todos|todo))?(?: (?:los|el|mis|tus))? filtros?(?: (?:del mapa|del menu|porfa|por favor|todos|po))*$|^sin (?:ningun )?filtros?$|^(?:ver |muestrame )?todo santiago sin filtros$/;
const CAMBIAR_PERFIL = /^(?:quiero |puedo |necesito )?(?:cambiar|modificar|editar|actualizar|corregir|cambia|cambiemos) (?:mi|el) perfil$/;
const LENTE_FUERA = /\b(?:sin (?:mi|el) perfil|ignora (?:mi|el) perfil|aunque no me alcance[n]?|(?:tambien )?los que no me alcanzan(?: tambien)?|todos en color|todos aunque no me alcancen|muestrame todos los que convienen aunque)\b/;
const TODOS_EN = /^(?:y |ya |ok |bueno |entonces |pero )?(?:muestrame|muestramelos|ensename|ensenamelos|quiero ver|quiero verlos|puedo ver|ver|verlos|dejame ver|mejor muestrame)(?: a)? (?:todos|todas|todo)(?: los deptos?| los departamentos?| los que (?:convienen|hay))? (?:en|de|del|cerca de|cerca del|por|alrededor de) (.+)$/;
const VER_LOS_N = /^(?:y |ya |ok |bueno |entonces |pero )?(?:muestrame|muestramelos|ensename|ensenamelos|quiero ver|quiero verlos|puedo ver|ver|verlos|dejame ver|mejor muestrame|dame)(?: a)? (?:los|las|esos|esas|estos|estas)(?: todos)? (\d{1,4}|dos|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|treinta|cuarenta|cincuenta)(?: deptos?| departamentos?| que convienen)?(?: en el mapa)?$/;
const CUENTA_EN_PALABRAS: Record<string, number> = { dos: 2, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50 };
const LENTE_DENTRO = /^(?:muestrame |ver |dejame )?solo (?:los|lo) que me alcanza[n]?$/;
const VER_TODOS = /^(?:y |ya |ok |bueno |entonces )?(?:todos esos|todos ellos|esos todos|(?:muestrame|muestramelos|ensename|ensenamelos|quiero ver|quiero verlos|puedo ver|puedo verlos|ver|verlos|dejame ver|mejor muestrame|mejor muestramelos)(?: a)? todos(?: esos| ellos)?(?: los (?:de (?:ahi|aca|alli|esa zona|la zona|este lugar)|que hay(?: ahi)?|que me alcanzan))?(?: en el mapa)?|todos en el mapa|verlos todos en el mapa)(?: (?:por favor|porfa|porfavor))?$/;
/** «¿Por qué ese?», «¿por qué esos 3?», «¿por qué lo eliges?», «¿por qué me recomiendas ese?» (punto 1 del 04-dic-2026). */
const POR_QUE = /^(?:y |pero |ok |ya |oye )?(?:por ?que|como|en que te basas para) (?:(?:me )?(?:lo |los |la |las )?(?:eliges|elegiste|escogiste|escoges|recomiendas|recomendaste|propones|propusiste|sugieres|sugeriste|mostraste|muestras|elegiste a)(?: (?:ese|este|esos|estos|esa|esas)(?: 3| tres)?)?|(?:ese|este|esa|esos|estos|esas)(?: 3| tres)?(?: depto| departamento|s)?(?: y no (?:otro|otros|el otro|los otros))?)(?: depto| departamento)?$/;
/** «El 1», «del 2», «el tercero»: uno de sus 3 por su número, sin una unidad detrás («el 2 dormitorios» no). */
const N_TRES = /(?:^|\b)(?:y )?(?:el|del|al|sobre el)\s+(?:depto |departamento )?(1|2|3|uno|dos|tres|primero|segundo|tercero|numero (?:1|2|3))\b(?!\s*(?:dorm|pieza|habitac|millon|palo|uf\b|mil\b|lucas|%|ano|m2|metros))/;
// «¿Por qué el 1?» (lámina 07c): la razón de uno de sus 3.
const POR_QUE_N = /^(?:y |pero |ok |ya |oye )?por ?que (?:el|ese|este) (?:numero )?(1|2|3|uno|dos|tres|primero|segundo|tercero)(?: depto)?$/;
// LA PUERTA 2 EN PALABRAS (las dos puertas, 04-dic-2026): «quiero invertir en el 2», «lo quiero», «cómo lo compro». Nunca abre nada solo:
// Franco ofrece «Invertir con Franco» y lo toca la persona. «Lo quiero ver» es la puerta 1 (está en SI).
const INVERTIR = /^(?:(?:ya|ok|bueno|entonces|dale|si) )?(?:quiero invertir(?: en (?:el|ese|este|esa|esta)(?: (?:depto|departamento|numero [123]|[123]|primero|segundo|tercero|uno|dos|tres))?)?|lo quiero|me lo quedo|me quedo con (?:el|ese|este)(?: [123]| depto| primero| segundo| tercero)?|lo compro|como lo compro|como (?:compro|puedo comprar) (?:ese|este|el [123])(?: depto)?|quiero comprarlo|quiero comprar (?:ese|este|el [123])(?: depto)?|gestionalo(?: tu)?|lo gestionas tu|quiero que lo gestiones|invierte por mi|quiero avanzar(?: con (?:este|ese|el [123]))?)(?: (?:por favor|porfa))?$/;
const NUM_TRES: Record<string, number> = { 1: 1, 2: 2, 3: 3, uno: 1, dos: 2, tres: 3, primero: 1, segundo: 2, tercero: 3 };
function criterioTres(t: string): CriterioTres | null {
  // UNA PREGUNTA POR UNA COMUNA NO PIDE UN DEPTO (tanda 4, punto A1, reproducido en el preview con el perfil completo): «¿qué comuna me
  // recomiendas?» con un depto propuesto antes abría su tarjeta y no decía nada. Lo que se recomienda es una comuna, una zona o un banco.
  if (/\b(comunas?|zonas?|barrios?|sector(es)?|bancos?)\b/.test(t)) return null;
  if (!/\bcual\b|\bde (los|tus|mis) (3|tres)\b|recomienda|recomiendes|recomendar\w*/.test(t)) return null;
  if (/mejor flujo|mas flujo|flujo (mas alto|mejor)|pide menos|pongo menos|pone menos|menos (tengo que )?pon|se paga solo/.test(t)) return "flujo";
  if (/mas barato|menor precio|cuesta menos|vale menos|mas economico/.test(t)) return "precio";
  if (/rinde mas|mas rinde|mas rentable|mejor rentabilidad|mejor rinde|mejor arriendo|se arrienda mas/.test(t)) return "rinde";
  if (/mas grande|mas metros|mas m2|mas amplio|mas espacio/.test(t)) return "m2";
  // «¿Y cuál me recomiendas?» con los 3 en pantalla (clientes simulados, ronda 4): Franco elige uno; antes repetía las 3 tarjetas.
  if (/recomienda|recomiendes|recomendar\w*|cual (elegirias|escogerias|te quedarias|comprarias|tomarias|eliges|escoges)|cual es (el )?mejor|cual (me )?conviene( mas)?$/.test(t)) return "recomienda";
  return null;
}

/** LOS 3 QUE MÁS RINDEN (06-dic-2026, decisión de Fabrizio): «los 3 que más rinden», «los más rentables», «top 3 por cap rate». No «rinden más
 *  de 5 %», que es el filtro. Lo fija el tier FRANCO-BASE §28. */
export const TRES_RINDE = /\b(?:los|top|mejores)(?: (?:3|tres))?(?: deptos?| departamentos?)? (?:que mas rinden|que rinden mas(?! de)|mas rentables|con (?:mayor|mejor|mas) (?:cap rate|rentabilidad|rendimiento|renta))\b|\btop (?:3|tres)\b.*\b(?:rinden|rinde|cap rate|rentab\w*|renta bruta)\b/;
const PREGUNTA = /^(cuant[oa]s?|como|que|cual(es)?|por ?que|donde|cuando|da lo mismo|sirve|conviene|es verdad|puedo|se puede|hay|tengo que|necesito|y si)\b/;
/** Comparar lugares (clientes simulados, 04-dic-2026): «¿entre Ñuñoa y Providencia cuál conviene más?», «Ñuñoa vs Providencia?» o «¿Ñuñoa o
 *  Macul, cuál rinde más?» es una pregunta, no «muéstrame el último lugar nombrado»: el mapa no se mueve y la contesta la duda. Hace falta
 *  una pregunta, dos lugares distintos y una palabra de comparación. */
const COMPARA = /\b(cual(es)?|conviene|mejor|vs|versus|entre|diferencia|compar\w*)\b/;
/** Lo que queda de una comparación sin los lugares («cuál rinde más», «cuál conviene más para arrendar»): no es otra pregunta. */
const COMPARA_RESTO = /^(?:\s|\b(?:y|o|u|pero|ya|entre|vs|versus|cual|cuales|conviene|convienen|mas|mejor|rinde|rinden|para|arrendar|invertir|comprar|de|la|el|las|los|dos|zonas?|comunas?|te parece|me recomiendas|recomiendas|lo)\b)*$/;
/** Los dos lugares que compara, en el orden en que los dijo; null si no compara. «¿Ñuñoa o Providencia?» sin palabra de comparación
 *  también compara (05-dic-2026, pasada de Fabrizio, punto 4): dos lugares unidos por «o» en una pregunta. */
const COMPARA_TRES = /compar\w*\b.*\b(los (3|tres|dos|2)|estos|esos|ellos|cada uno|entre si)\b|^compar\w*(melos|los)$/;
const A_SECAS_CMP = /^(?:y |ya |bueno |oye )?(?:quiero |puedo |podemos |me gustaria |vamos a )?compar\w*$/;
const COMPARA_CON = /^(?:y |ya |bueno |oye )?compar\w*\s*(?:la |lo |las |los )?(?:con|contra|a)?\s*/;
const COMPARA_CON_ENTERO = /^(?:y |ya |bueno |oye )?compar\w*\s*(?:con|contra|a)?\s*/;
function lugaresComparados(sinPunt: string, conO = false, actual: Lugar | null = null): Lugar[] | null {
  // LOS DOS LUGARES DE LA FRASE MANDAN SOBRE LA ZONA A LA VISTA (12-dic-2026, prueba de Fabrizio): «compara Las Condes con La Reina»
  // mirando Ñuñoa comparaba Ñuñoa con La Reina, porque el atajo de abajo se comía «las » y se quedaba con el último lugar.
  if (COMPARA.test(sinPunt) || COMPARA_CON.test(sinPunt) || (conO && /\bo\b/.test(sinPunt))) {
    const ls = sinPunt.split(/\b(?:y|o|vs|versus|contra|con)\b/).map((t) => buscarLugar(t.trim())?.lugar).filter((l): l is Lugar => !!l);
    const distintos = ls.filter((l, i) => ls.findIndex((x) => x.nombre === l.nombre) === i);
    // Hasta tres: con tres, Franco compara los dos primeros y lo dice (tanda 8, punto A7).
    if (distintos.length >= 2) return distintos.slice(0, 3);
  }
  // «Compárala con Providencia» (sugerencia de la zona, 06-dic-2026): un solo lugar más la zona que se mira. El nombre entero primero
  // («compara las condes» no es «condes»).
  if (actual && COMPARA_CON.test(sinPunt)) {
    const otro = buscarLugar(sinPunt.replace(COMPARA_CON_ENTERO, ""))?.lugar ?? buscarLugar(sinPunt.replace(COMPARA_CON, ""))?.lugar;
    if (otro && otro.nombre !== actual.nombre) return [actual, otro];
  }
  return null;
}
/** «Las Condes o La Reina», sin signo de pregunta (12-dic-2026): la frase es SOLO dos lugares separados por «o», cada lado el nombre entero
 *  (con «en», «metro» o «estación» delante, a lo más). «busco en Providencia o Ñuñoa» es una búsqueda, no una comparación (guion P34). */
function dosLugaresConO(sinPunt: string): boolean {
  const m = sinPunt.replace(/[¿?¡!.,;]/g, " ").replace(/\s+/g, " ").trim().match(/^(?:(?:y|ya|entonces) )?(.+?) o (.+)$/);
  if (!m) return false;
  const soloElNombre = (t: string) => {
    const l = buscarLugar(t)?.lugar;
    return !!l && [t, t.replace(/^(?:en (?:el )?)?(?:metro |estacion )?/, "")].includes(normal(l.nombre));
  };
  return soloElNombre(m[1]) && soloElNombre(m[2]);
}
/** Varias preguntas en una frase van juntas a la duda (antes quedaba solo la última). */
/** Un saludo suelto («hola», «buenas tardes», «hola Franco»). No es una pregunta: con datos en la misma frase, Franco decía «Para eso no
 *  tengo una respuesta firme; dejé tu pregunta anotada» sin que nadie preguntara nada (05-dic-2026, pasada de Fabrizio, punto 3). */
export const SALUDO = /^(?:(?:hola+|holi+|buenas tardes|buenas noches|buenos dias|buen dia|buenas|hey|que tal|como estas|como esta|saludos|franco)(?: |$))+$/;
const sumarDuda = (d: Clasificacion["duda"], c0: string, limpia: string): NonNullable<Clasificacion["duda"]> =>
  d ? { texto: `${d.texto} ${c0.trim()}`, sobre: d.sobre ?? sobreQue(limpia) } : { texto: c0.trim(), sobre: sobreQue(limpia) };
// «Ábrelo», «veámoslo», «quiero verlo» también son un sí (a ver el depto; abrirlo igual lo toca la persona, punto 7 del 04-dic-2026).
const SI = /^(si|ya|dale|ok|okay|bueno|claro|perfecto|ya po|de una|hagamoslo|vamos|me tinca|abrelo|abramoslo|veamoslo|veamos|quiero verlo|lo quiero ver|muestramelo|si,? (por favor|dale|muestrame|avisame|registrame|abrelo|veamoslo))\b/;
const NO = /^(no\b|no por ahora|ahora no|mejor no|todavia no|despues|luego|prefiero (mirar|ver|seguir)|lo voy a pensar|lo pienso|dejame pensarlo|no gracias)/;
const CIERRE = /^((ok|okay|vale|listo|ya|bueno|perfecto)[ ,!.]*)?(muchas )?gracias[ !.]*$|^(ok|okay|vale|listo)[ !.]*$|^lo voy a pensar|^lo pienso/;
const SIN_DATO = /\b(estacionamientos?|bodegas?|terrazas?|piscinas?|mascotas?|amoblad[oa]s?|piso alto|con vista|ascensor|quincho)\b/;
// «No entiendo, antes me dijiste 2.740» no corrige nada (clientes simulados, ronda 5: quedaba «Listo, cambio tu pie a UF 2.740»).
const CORRIGE = /^(no[, ](?!(?:entiendo|comprendo|se\b|cacho|me queda claro|me cuadra|calza))|perdon|me equivoque|en realidad|corrijo|mejor dicho|error)/;

interface Monto { n: number; mult: number; uf: boolean; sinUnidad: boolean }
/** El primer monto de una cláusula (sin decidir todavía a qué dato va). */
/** LO QUE APARTA AL MES (05-dic-2026, ronda 10 de simulados, sin-pie): «si aparto como 300 lucas al mes, ¿cuánto me demoro?» se leía
 *  como su renta (las reglas) o como un pie de UF 7 (el lector), y Franco preguntaba «¿Son UF 7 para el pie?» dos veces. */
export const AHORRO_MES = /\b(aparto|apartar|apartando|aparta|ahorro|ahorrar|ahorrando|ahorra|junto|juntar|juntando|junta|guardo|guardar|guardando)\b[^.?!]{0,40}\b(al mes|mensual\w*|cada mes|por mes)\b|\b(al mes|cada mes|por mes)\b[^.?!]{0,30}\b(aparto|ahorro|junto|guardo)\b/;
function montoEn(c0: string): Monto | null {
  // «Cap rate sobre 5%», «pie de 20 %» (clientes simulados, ronda 5): un porcentaje no es un monto; se leía como deudas de $5.000 o un pie
  // de UF 120.
  // «Ya tengo 2 deptos arrendados y 80 palos para el 3ro» (ronda 6): una cantidad de deptos o de piezas tampoco es un monto.
  const c = c0.replace(/\d[\d.,]*\s*(%|por ?ciento)/g, " ").replace(/\b\d{1,2}\s*(deptos?|departamentos?|dormitorios?|dorm|piezas?|habitaciones?|propiedades|m2|metros)\b/g, " ");
  const m = c.match(/(uf\s*)?\$?\s*(\d[\d.,]*)\s*(millones|millon|mm|palos|palo|mil|lucas|luca|uf)?\b/);
  if (!m) return null;
  const crudo = m[2].replace(/[.,]$/, "");
  const multTxt = m[3] ?? "";
  const mult = /^(millones|millon|mm|palos|palo)$/.test(multTxt) ? 1_000_000 : /^(mil|lucas|luca)$/.test(multTxt) ? 1000 : 1;
  let n: number;
  if (mult > 1 && !/^\d{1,3}(\.\d{3})+$/.test(crudo)) n = Number(crudo.replace(",", "."));
  // «1.9» sin unidad es 1,9, no 19 (clientes simulados, 04-dic-2026, ronda 3: «ganando 1.9» quedaba como $19.000.000, o como pie de UF
  // 458): los miles llevan tres cifras después del punto; uno con una o dos es decimal.
  else if (/^\d{1,2}\.\d{1,2}$/.test(crudo)) n = Number(crudo);
  else n = Number(crudo.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const uf = !!m[1] || multTxt === "uf";
  return { n, mult, uf, sinUnidad: mult === 1 && !uf && !/\$/.test(m[0]) };
}
const pesosDe = (m: Monto, uf: number) => (m.uf ? m.n * uf : m.n * m.mult);

/** La renta en pesos: «3» = 3 millones; «1500» = $1.500.000 (lucas); el resto, tal cual. */
function rentaDe(m: Monto, uf: number): number {
  if (!m.sinUnidad) return Math.round(pesosDe(m, uf));
  if (m.n <= 50) return Math.round(m.n * 1_000_000);
  if (m.n < 20_000) return Math.round(m.n * 1000);
  return Math.round(m.n);
}
function deudasDe(m: Monto, uf: number): number {
  if (!m.sinUnidad) return Math.round(pesosDe(m, uf));
  return m.n > 0 && m.n < 1000 ? Math.round(m.n * 1000) : Math.round(m.n);
}
/** El pie en UF, o las dos lecturas si son creíbles las dos. */
function pieDe(m: Monto, uf: number): { uf: number; pesos: boolean; clp?: number } | { a: number; b: number } {
  if (m.uf) return { uf: Math.round(m.n), pesos: false };
  if (!m.sinUnidad) return { uf: Math.round((m.n * m.mult) / uf), pesos: true, clp: Math.round(m.n * m.mult) };
  if (m.n >= 1_000_000) return { uf: Math.round(m.n / uf), pesos: true, clp: Math.round(m.n) };
  const comoMillones = m.n <= 500, comoUF = m.n >= 100 && m.n <= 20_000;
  if (comoMillones && comoUF) return { a: Math.round(m.n * 1_000_000), b: Math.round(m.n) };
  if (comoMillones) return { uf: Math.round((m.n * 1_000_000) / uf), pesos: true, clp: Math.round(m.n * 1_000_000) };
  return { uf: Math.round(m.n), pesos: false };
}

/** De qué dato habla una duda (para decidir si va «Volvamos a…»). */
function sobreQue(c: string): ClaveDato | null {
  if (/boleta|contrato|honorario|ingreso|independiente/.test(c)) return "tipoRenta";
  if (/sueldo|renta|liquido|gano|recibo/.test(c)) return "renta";
  if (/\bpie\b|ahorro/.test(c)) return "pie";
  if (/edad|anos tengo|\bvieja?\b|joven/.test(c)) return "edad";
  if (/deuda|credito de consumo|tarjeta/.test(c)) return "deudas";
  if (/financ|banco presta|porcentaje/.test(c)) return "financiamiento";
  if (/preaprob/.test(c)) return "preaprobado";
  if (/primera|experiencia/.test(c)) return "experiencia";
  if (/complement|pareja|conyuge/.test(c)) return "compra";
  return null;
}

/** Parte la frase en cláusulas: por oraciones, «oye», y comas o «y» antes de otro dato. */
function clausulas(t: string): string[] {
  // «gano 2.500.000, pie 30 millones» (clientes simulados, 04-dic-2026): la coma separa también antes de «pie», «ganas», «sueldo» o un
  // monto; si no, el primer monto quedaba como pie y el segundo se perdía. «Entre 2.000 y 3.000 UF» no se parte (06-dic-2026): es un rango.
  return t.split(/(?<=[.!?;])\s+|\s*\boye\b[,]?\s*|\s*,\s*(?=(?:y\s+)?(?:en|cerca|tengo|gano|ganas|recibo|pago|sin|no tengo|con|de|pie|el pie|sueldo|renta|son)\b)|\s*,\s+(?=\d)|(?<!\bentre\s+(?:uf\s*)?\d[\d.]*(?:\s*uf)?)\s+y\s+(?=(?:no\s+tengo|tengo|gano|recibo|pago|sin|pie|el pie|\d))/)
    .map((x) => x.trim()).filter(Boolean);
}

/** Los montos dichos con palabras (pasada del 03-dic-2026): «un palo y medio» → «1,5 palos», «dos millones» → «2 millones», «medio palo»
 *  → «0,5 palos». Solo con palos o millones: «un depto» no es un número. */
const CIENTOS: Record<string, number> = { cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
const PALABRA_NUMERO: Record<string, number> = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
export function numerosEnPalabras(t: string): string {
  return t
    // «80M», «80mm», «1800k» (tanda 5): la letra pegada al número es la unidad. La «m» sola, salvo que la frase hable de tamaño (metros).
    .replace(/\b(\d[\d.,]*)k\b/g, "$1 lucas")
    .replace(/\b(\d[\d.,]*)m\b/g, (x, n: string) => (/\b(m2|metros?|dorm\w*|superficie|tamano|piezas?)\b/.test(t) ? x : `${n} millones`))
    // «Un palo ochocientos», «dos palos quinientos», «un palo 200» (tanda 5): los cientos que siguen a los palos son miles.
    .replace(/\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\d+) (palos?|millon(?:es)?) (cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos|[1-9]\d{2})\b(?! (?:mil|lucas|uf))/g,
      (_, n: string, u: string, c: string) => `${String((PALABRA_NUMERO[n] ?? Number(n)) + (CIENTOS[c] ?? Number(c)) / 1000).replace(".", ",")} ${u}`)
    .replace(/\bmedio (palo|millon)\b/g, "0,5 $1")
    .replace(/\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\d+) (palos?|millon(?:es)?)( y medio)?\b/g, (_, n: string, u: string, medio?: string) => {
      const v = (PALABRA_NUMERO[n] ?? Number(n)) + (medio ? 0.5 : 0);
      return `${String(v).replace(".", ",")} ${u}`;
    })
    .replace(/(^|[^\d,]) ?\b(palo|millon) y medio\b/g, "$1 1,5 $2");
}

/** El precio dicho como rango: piso, techo o los dos. Null si la frase no dice un precio. Lo usan las reglas (y por ellas, el lector). */
const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const NUM_PRECIO = String.raw`(?:(?:las|los|unas?|unos?)\s*)?(?:uf\s*)?(\d[\d.]*)(?!\d|\s*(?:%|por ?ciento|[.,]\d|millon|mill|palo|luca|dorm|pieza|m2|metro))\s*(?:uf)?`;
const PISO = String.raw`(?:mas de|sobre|desde|minimo(?: de)?|arriba de|por encima de|mayor(?:es)? (?:a|que|de)|de al menos|al menos)`;
const TECHO = String.raw`(?:hasta|maximo(?: de)?|menos de|bajo|por debajo de|menor(?:es)? (?:a|que|de)|no mas de)`;
export function leerRangoPrecio(texto: string, limpia: string): { minUF?: number; maxUF?: number } | null {
  const t = sinTildes(texto.toLowerCase());
  const aN = (s: string) => Number(s.replace(/\.+$/, "").replace(/\./g, ""));
  const conUF = /\buf\b/.test(t);
  const pide = /\b(depto|deptos|departamento|muestra\w*|precio|cuesten|valgan|solo los|los de)\b/.test(limpia);
  const ok = (n: number) => n >= 300 && n <= 60_000 && (conUF || (pide && n >= 500 && n <= 20_000));
  const en = t.match(new RegExp(String.raw`\bentre\s*${NUM_PRECIO}\s*(?:y|a|-)\s*${NUM_PRECIO}`));
  if (en) {
    const a = aN(en[1]), b = aN(en[2]);
    if (ok(a) && ok(b) && a !== b) return { minUF: Math.min(a, b), maxUF: Math.max(a, b) };
  }
  const out: { minUF?: number; maxUF?: number } = {};
  const mn = t.match(new RegExp(String.raw`\b${PISO}\s*${NUM_PRECIO}`));
  const mx = t.match(new RegExp(String.raw`\b${TECHO}\s*${NUM_PRECIO}`));
  if (mn && ok(aN(mn[1]))) out.minUF = aN(mn[1]);
  if (mx && ok(aN(mx[1]))) out.maxUF = aN(mx[1]);
  if (out.minUF != null && out.maxUF != null && out.minUF >= out.maxUF) delete out.minUF;
  return out.minUF != null || out.maxUF != null ? out : null;
}
/** «No te doy mi sueldo», «prefiero no decirte mi edad», «sin darte mis deudas»: los datos que la frase dice que no dará todavía. */
const NIEGA = String.raw`\b(?:no te (?:doy|digo|voy a (?:dar|decir))|no (?:quiero|se si quiero) (?:dar|decir)(?:te)?|prefiero no (?:dar|decir)(?:te)?|sin (?:dar|decir)(?:te)?)\b(?: (?:todavia|aun|por ahora))?`;
const NIEGA_DATO: Array<[ClaveDato, RegExp]> = [
  ["renta", new RegExp(`${NIEGA} (?:mi |el |la )?(?:sueldo|renta|ingresos?|lo que gano|cuanto gano)\\b`)],
  ["edad", new RegExp(`${NIEGA} (?:mi |la )?edad\\b`)],
  ["deudas", new RegExp(`${NIEGA} (?:mis |las )?deudas?\\b`)],
];
export function datosQueNiega(sinPunt: string): ClaveDato[] {
  return NIEGA_DATO.filter(([, re]) => re.test(sinPunt)).map(([k]) => k);
}
/** «Nada», «cero», «que se pague solo», «no pondría nada», «ni un peso» como respuesta a la pregunta del aporte (el texto ya normalizado). */
const APORTE_NADA = /^(?:no|nada|cero|0|\$ ?0|ni un peso|ninguno|ninguna|no pondria nada|no pongo nada|nada de nada|nada que se pague solo|que se pague solo|que se pague sol[oa]|se paga solo|que se pague sola|nada se paga solo|no nada)$/;
export function clasificar(texto0: string, e: EstadoConversacion, uf: number, deptos: ReadonlyArray<{ id: string; nombres: string[]; precioUF?: number }> = []): Clasificacion {
  // UN DEPTO A LA VISTA NOMBRADO POR SU PRECIO (agregado a la cuarta prueba del recorrido, punto 8): «el de uf 1589» pasa a ser «el de
  // <su nombre>», así lo lee como un depto y no como un monto (un pie de UF 1.589).
  const pn = precioNombrado(texto0, true);
  const porPrecio = pn ? deptoPorPrecio(pn.uf, deptos.filter((d): d is typeof d & { precioUF: number } => d.precioUF != null && d.nombres.length > 0)) : null;
  const texto = pn && porPrecio ? nombrarPorPrecio(texto0, pn.trozo, porPrecio.nombres[0]) : texto0;
  const out: Clasificacion = { datos: {} };
  const todo = numerosEnPalabras(normal(texto).replace(/[¿¡]/g, ""));
  const sinPunt = todo.replace(/[.!?,;]+/g, " ").replace(/\s+/g, " ").trim();
  const niega = datosQueNiega(sinPunt);
  if (niega.length) out.niega = niega;
  // 1 · Una opción en pantalla, escrita tal cual («2 dormitorios», «Ver Los Leones», «No tengo»).
  const op = e.opciones.find((o) => normal(o.texto).replace(/[.!?,;]+/g, " ").replace(/\s+/g, " ").trim() === sinPunt);
  if (op) { out.opcion = op; return out; }
  // 1 bis · LA RESPUESTA A UNA PREGUNTA DE BOTONES, ESCRITA CON OTRAS PALABRAS (el recorrido de la página, tanda contra el banco, 10-dic-2026):
  // «Es mi primera inversión» o «primera vez po» a «¿Es tu primera inversión?» recibían «No te entendí bien», porque una pregunta que solo
  // tiene botones se tomaba solo con el texto exacto del botón. Lo fija el banco de preguntas (MG-47, MG-48).
  const opEscrita = opcionConOtrasPalabras(sinPunt, e);
  if (opEscrita) { out.opcion = opEscrita; return out; }
  // 1 ter · «NADA» AL APORTE (paso 6, el aporte en el chat, 18-dic-2026): a «¿cuánto pondrías al mes como máximo?», «nada», «cero», «que se
  // pague solo» o «no pondría nada» es $0 (el botón «Nada: que se pague solo» escrito con otras palabras), antes de que «se paga solo»
  // se lea como el tema del flujo. Lo fija el banco (AP-xx).
  if (e.preguntaAbierta?.tipo === "dato" && e.preguntaAbierta.clave === "aporte" && APORTE_NADA.test(sinPunt)) { out.datos.aporteCLP = 0; return out; }
  // Lo que Franco acaba de proponer se explica (punto 1), y pedir verlos todos nunca va al modelo (punto 3).
  const algoPropuesto = e.mirando.tres.length > 0 || e.preguntaAbierta?.tipo === "propuesta" || !!e.mirando.deptoAbierto;
  const pq = sinPunt.match(POR_QUE);
  if (pq && algoPropuesto) { out.porQue = /\b(esos|estos|esas|los|tres|3)\b/.test(sinPunt) ? "tres" : "uno"; out.duda = { texto: texto.trim(), sobre: null }; return out; }
  const pqn = sinPunt.match(POR_QUE_N);
  if (pqn && e.mirando.tres.length > 0) { out.porQue = "uno"; out.porQueN = NUM_TRES[pqn[1]]; out.duda = { texto: texto.trim(), sobre: null }; return out; }
  if (pqn) { out.cualDepto = { tipo: "n", n: NUM_TRES[pqn[1]] }; return out; }
  if (pq && !/\b(esos|estos|esas|los|tres|3)\b/.test(sinPunt)) { out.cualDepto = { tipo: "porque" }; return out; }
  // EL PERFIL ES UN LENTE (tanda 6): limpiar los filtros, ver todos sin el perfil, cambiar el perfil. Antes que «ver todos» (punto 3):
  // con tope y sin sus 3 a la vista, «muéstrame todos» es apagar el lente.
  if (QUITAR_FILTROS.test(sinPunt)) { out.quitarFiltros = true; return out; }
  if (CAMBIAR_PERFIL.test(sinPunt)) { out.cambiarPerfil = true; return out; }
  if (LENTE_DENTRO.test(sinPunt)) { out.lente = "dentro"; return out; }
  // «MUÉSTRAME TODOS EN TOBALABA» (tanda 7, punto 4): con un lugar en la misma frase, va al lugar y sin el lente (todos en color). Antes la
  // frase no calzaba con «ver todos» (anclada al final) y salía como «muéstrame Tobalaba», con los grises.
  {
    const te = sinPunt.match(TODOS_EN);
    const l = te ? buscarLugar(te[1])?.lugar : null;
    if (l && e.tope) { out.lugar = l; out.lente = "fuera"; return out; }
  }
  // «Muéstrame los 30», «quiero ver esos 30» (tanda 7, punto 5, grave: no tenía respuesta escrita). `decidir` lo compara con lo que acaba
  // de decir. «Los 3» son sus 3 (pideTres), no una cuenta.
  {
    const ln = sinPunt.match(VER_LOS_N);
    const nn = ln ? (CUENTA_EN_PALABRAS[ln[1]] ?? Number(ln[1])) : null;
    if (nn != null && nn !== 3) { out.verLosN = nn; return out; }
  }
  if (LENTE_FUERA.test(sinPunt) || (e.tope && !e.mirando.tres.length && VER_TODOS.test(sinPunt))) { out.lente = "fuera"; return out; }
  if (VER_TODOS.test(sinPunt)) { out.verTodos = true; return out; }
  if (algoPropuesto && INVERTIR.test(sinPunt)) { const n = sinPunt.match(/\b(?:el|numero) ([123]|uno|dos|tres|primero|segundo|tercero)\b/); out.invertir = n ? { n: NUM_TRES[n[1]] } : {}; return out; }
  if (INVERTIR.test(sinPunt)) { out.cualDepto = { tipo: "invertir" }; return out; }
  // UNA PREGUNTA SOBRE UN DEPTO DE LA PANTALLA (Familia 2): por su nombre («el de Cumming»; antes que su número: «yo quería el de Cumming,
  // no el 1»), por su número con algo que saber («y el 1 cuánto me queda al mes?») o con «ese» y algo que saber. Lo contesta el código.
  // EL PORQUÉ SOBRE SUS 3 (tanda contra el banco, 10-dic-2026): «¿por qué el de UF 2.700 se arrienda más caro?» recibía la ficha del depto.
  // Es la misma pregunta que en la comparación, y se contesta igual: por tamaño y por metro, corrigiendo la premisa si no se cumple.
  if (e.mirando.tres.length > 1) {
    const pqc = preguntaCmp(texto);
    if (pqc && pqc.startsWith("por_")) {
      const ntd0 = sinPunt.match(N_TRES);
      const id = porPrecio?.id ?? deptoPorNombre(sinPunt, deptos) ?? (ntd0 ? e.mirando.tres[NUM_TRES[ntd0[1].replace("numero ", "")] - 1] ?? null : null);
      out.porQueTres = { q: pqc as PorQue, id, porPrecio: !!porPrecio };
      return out;
    }
  }
  {
    const td = temasDepto(sinPunt);
    // Por su precio manda el depto del precio (dos de sus 3 pueden llamarse igual: el mismo metro).
    const porNombre = porPrecio?.id ?? deptoPorNombre(sinPunt, deptos);
    const ntd = e.mirando.tres.length > 0 ? sinPunt.replace(/\bno (?:el|del) [123]\b/g, " ").match(N_TRES) : null;
    const hayDepto = e.mirando.tres.length > 0 || !!e.mirando.deptoAbierto || (e.preguntaAbierta?.tipo === "propuesta" && !!e.preguntaAbierta.id);
    // «¿Cuál tiene mejor flujo?» compara sus 3 (sobreTres), no pregunta por uno.
    const comparaTres = e.mirando.tres.length > 0 && !!criterioTres(sinPunt);
    if (porNombre || (ntd && td.length) || (!comparaTres && hayDepto && td.length && (DEMOSTRATIVO.test(sinPunt) || td.some((x) => x !== "ficha") || !!e.mirando.deptoAbierto))) {
      out.sobreDepto = { ...(porNombre ? { id: porNombre } : ntd ? { n: NUM_TRES[ntd[1].replace("numero ", "")] } : {}), temas: td };
      // Lo mismo de sus 3 (ronda 11, pregunton): «¿cuánto sale al mes el 1 y el 2?» recibía tres veces el dividendo del 3.
      if (e.mirando.tres.length > 1 && (td.includes("dividendo") || td.includes("mes")) && LOS_TRES.test(sinPunt)) out.sobreDepto = { temas: td, todos: true };
      const tg = temasGenerales(sinPunt, e).filter((x) => !(x === "estado" && td.includes("estado")) && !(x === "cuenta" && (td.includes("mes") || td.includes("arriendo") || td.includes("rinde")) && !e.cuenta));
      if (tg.length) out.temas = tg;
      return out;
    }
  }
  // DOS ZONAS QUE COMPARA (punto 4, 05-dic-2026): antes que sus 3 («¿Providencia o Ñuñoa, cuál conviene?» no es el criterio de los 3).
  {
    // La frase sigue: otra pregunta en ella («y las contribuciones cuánto son») va a la duda; lo que compara, no.
    // «La Florida, Macul y Ñuñoa»: la coma separa lugares como la «y» (tanda 8, punto A7).
    const conComas = todo.replace(/[,;]+/g, " y ").replace(/[.!?]+/g, " ").replace(/\s+/g, " ").trim();
    const cz = /\?/.test(todo) || PREGUNTA.test(sinPunt) || COMPARA_CON.test(sinPunt) || dosLugaresConO(sinPunt) ? lugaresComparados(conComas, true, e.mirando.lugar) : null;
    if (cz) out.comparaZonas = cz;
  }
  if (!out.comparaZonas && A_SECAS_CMP.test(sinPunt) && e.mirando.lugar && !e.mirando.deptoAbierto && !e.mirando.tres.length) { out.queComparar = true; return out; }
  // Uno de sus 3 (punto 5): solo con los 3 en pantalla. Antes que el sí («ya, y el 2?»), que «los 3» («cuál de los 3 es más barato») y que la duda.
  if (e.mirando.tres.length > 1 && !out.comparaZonas && COMPARA_TRES.test(sinPunt)) { out.comparaTres = true; return out; }
  if (e.mirando.tres.length > 0 && !out.comparaZonas) {
    const nt = sinPunt.match(N_TRES);
    if (nt) { out.sobreTres = { n: NUM_TRES[nt[1].replace("numero ", "")] }; return out; }
    const cr = criterioTres(sinPunt);
    if (cr) { out.sobreTres = { criterio: cr }; return out; }
  } else if ((e.mirando.lugar || e.peldano >= 2) && /\bcual\b/.test(sinPunt) && /mas barato|menor precio|cuesta menos|vale menos|mas economico/.test(sinPunt)) { out.masBarato = true; return out; }
  else if ((e.mirando.lugar || e.peldano >= 2) && !out.comparaZonas && !/\bcuales\b|\b(los|unos) (3|tres)\b/.test(sinPunt) && criterioTres(sinPunt) === "recomienda") { out.recomienda = true; return out; }
  const abierta = e.preguntaAbierta;
  const esperaSiNo = abierta != null && abierta.tipo !== "dato" && abierta.tipo !== "aclarar";
  // 2 · Sí, no y cierre (frases cortas).
  const corta = sinPunt.split(" ").length <= 6;
  // NO DESPUÉS DE LOS 3 (06-dic-2026, pasada de Fabrizio): «no me interesa ninguno, gracias» recibía «Son muchos para elegir bien. ¿Lo
  // acotamos…?». Con los 3 a la vista, decir que ninguno le interesa es un no y un cierre: se anota en una frase y la puerta queda abierta.
  if (e.mirando.tres.length && !/\?/.test(texto) && /\b(ningun[oa]s?|ni uno)\b/.test(sinPunt) && /\b(interes\w*|gust\w*|convenc\w*|sirv\w*|quiero|tinca\w*)\b/.test(sinPunt)) { out.ningunoTres = true; return out; }
  if (esperaSiNo && /^(ok|okay|vale|listo|bueno|perfecto)$/.test(sinPunt)) { out.si = true; return out; }
  if (corta && CIERRE.test(sinPunt) && !(esperaSiNo && /^lo (voy a pensar|pienso)/.test(sinPunt))) { out.cierre = true; return out; }
  if (corta && NO.test(sinPunt) && !montoEn(sinPunt) && !/deuda|\bpie\b|renta|sueldo|contrato|boleta/.test(sinPunt) && !(abierta?.tipo === "dato" && abierta.clave === "deudas" && /^no( tengo)?$/.test(sinPunt))) { out.no = true; return out; }
  if (corta && SI.test(sinPunt) && !/gracias/.test(sinPunt) && !montoEn(sinPunt) && !buscarLugar(sinPunt)) { out.si = true; return out; }

  // «Solo quiero ver el mapa» (clientes simulados, ronda 5): es un no a lo que se preguntaba, aunque la frase sea larga.
  if (/\b(solo quiero (ver|mirar)|quiero (ver|mirar) (el mapa|nomas|no mas|solamente)|prefiero (ver|mirar) (el mapa|solo|nomas))\b/.test(sinPunt) && !montoEn(sinPunt) && !buscarLugar(sinPunt)) { out.no = true; return out; }
  // Salir de la zona (punto 4), con un filtro en la misma frase si lo trae («muéstrame todos los de 2 dormitorios»).
  if (SALIR_ZONA.test(sinPunt) || PIDE_MAPA.test(sinPunt)) out.salirZona = true;

  // «¿Con cuánto pie me alcanza?» y «¿Dónde me alcanza?» (sugerencias de sin pie, 06-dic-2026).
  if (/\bcon cuanto (de )?pie\b|\bcuanto (de )?pie (necesito|me falta|hace falta|tendria que (tener|juntar)|debo juntar)\b/.test(sinPunt)) { out.pidePieMinimo = true; return out; }
  if (/\bdonde (si )?me alcanza|\ben (que|cual(es)?) (zona|comuna|parte|sector)s? (si )?me alcanza|\bdonde (si )?(hay|encuentro) (algo|deptos?) que me alcance/.test(sinPunt)) { out.dondeAlcanza = true; return out; }
  // «Muéstrame los que me alcanzan solo con el pie» (tanda 4, punto C): sin la renta no hay tope; lo dice el código antes de pedirla otra vez.
  if (T_SIN_RENTA.test(sinPunt) && !/\b(por ?que|para que)\b/.test(sinPunt) && !(e.perfil.renta as { valor?: number } | undefined)?.valor && !e.tope) { out.temas = ["sin_renta"]; return out; }
  // «¿Qué harías tú?», «¿por dónde parto?» (lámina 23): lo que haría Franco con su perfil. Antes que el tope y los 3, que no lo son.
  if (HARIA.test(sinPunt)) { out.pideHaria = true; return out; }
  if (/cuanto me alcanza|hasta cuanto|cuanto me prestan|cuanto me presta(ria)?\b|cuanto (me )?prestaria|cuanto me da el banco|que me alcanza|cuanto puedo (comprar|pagar|gastar)|cual es mi tope|para cuanto me alcanza/.test(sinPunt)) { out.pideTope = true; return out; }
  if (/\b(los (3|tres)|cual(es)? mirarias|cual(es)? me recomiendas|recomiendame)\b/.test(sinPunt)) out.pideTres = true;
  if (TRES_RINDE.test(sinPunt)) {
    out.pideTres = true; out.tresRinde = true;
    // «En toda la ciudad» mirando una comuna (06-dic-2026): los 3 de toda la ciudad, no los de la comuna que se mira.
    if (/\b(toda la ciudad|la ciudad entera|todo el mapa|todos lados|cualquier parte)\b/.test(sinPunt)) out.salirZona = true;
  }

  // «¿Cómo se calcula si un depto conviene?»: la frase entera, porque las cláusulas la parten en el «si».
  if (T_CONVIENE.test(sinPunt)) { out.temas = ["conviene"]; return out; }
  // «Me equivoqué, tengo 40 de pie»: la corrección vale para toda la frase, aunque la palabra quede en otra cláusula.
  const corrigiendo = CORRIGE.test(sinPunt);
  const comparando = !!out.comparaZonas;
  // Repetir lo que Franco acaba de decir (Familia 4): la cifra, comparada en UF y en pesos.
  const cifras = e.cifras ?? [];
  const esEco = (v: number) => v > 0 && cifras.some((x) => Math.abs(x - v) <= Math.max(1, v * 0.005));
  let gracias = false;
  for (const c0 of clausulas(todo)) {
    const c = c0.replace(/[¿¡]/g, "").trim();
    const limpia = c.replace(/[.!?,;]+/g, " ").replace(/\s+/g, " ").trim();
    if (!limpia || SALUDO.test(normal(limpia))) continue;
    // «En Ñuñoa, cerca del metro»: la segunda cláusula ya es el filtro de la comuna (no una duda).
    if (out.filtro?.cercaMetro && /^(y )?cerca (del|de un|de una|de la|al) (metro|estacion)$/.test(normal(limpia))) continue;
    const esPregunta = /\?/.test(c) || PREGUNTA.test(limpia);
    let usada = false;
    // Lugar y filtro (valen también dentro de una pregunta: «en Ñuñoa cuánto cuestan?»).
    const bl = buscarLugar(limpia);
    if (comparando && (bl?.lugar || COMPARA_RESTO.test(limpia))) continue;
    // «Santiago»: toda la ciudad, la comuna o la duda (punto 5). Toda la ciudad es salir de la zona; la duda, preguntar.
    const stgo = bl?.lugar?.tipo === "comuna" && bl.lugar.nombre === "Santiago" ? santiagoDe(todo) : null;
    if (stgo === "ciudad") { out.salirZona = true; usada = true; }
    else if (stgo === "duda") { out.santiagoDuda = true; usada = true; }
    else if (bl?.lugar) {
      out.lugar = bl.lugar; usada = true;
      // «En Ñuñoa cerca del metro» (06-dic-2026, pasada de Fabrizio): la comuna, con el filtro de cerca de cualquier metro.
      if (bl.lugar.tipo === "comuna" && /\bcerca (del|de un|de una|de la|al) (metro|estacion)\b|\bcerca de (metro|estaciones)\b/.test(normal(todo))) out.filtro = { ...out.filtro, cercaMetro: true };
      // Dos zonas a la vez («Santiago centro o Ñuñoa»): la primera se muestra y la otra queda en un botón.
      const otros = limpia.split(/\b(?:o|y|u)\b|\//).map((t) => buscarLugar(t.trim())?.lugar).filter((l): l is Lugar => !!l);
      const distintos = otros.filter((l, i) => otros.findIndex((x) => x.nombre === l.nombre) === i);
      if (distintos.length >= 2) { out.lugar = distintos[0]; out.otroLugar = distintos[1].nombre; }
    }
    else if (!bl) { const br = buscarBarrio(limpia); if (br) { out.barrio = br; usada = true; } }
    else if (bl?.motivo === "fuera" || bl?.motivo === "otra_ciudad") { out.lugarFuera = { nombre: bl.nombre!, motivo: bl.motivo }; usada = true; }
    const md = limpia.match(/\b(\d)\s*(dorm\w*|piezas?|habitacion\w*)/);
    // Quitar el filtro de dormitorios con palabras (clientes simulados, 04-dic-2026): «¿y si quito lo de 2 dormitorios?», «sin filtro de
    // dormitorios». Antes se leía como «de 2 dormitorios» otra vez.
    if (/\b(quit\w*|saca\w*|sin)\b.*\b(dorm\w*|piezas?)\b/.test(limpia)) { out.filtro = { ...out.filtro, dormitorios: [] }; usada = true; }
    else if (md) { out.filtro = { ...out.filtro, dormitorios: [Math.min(4, Number(md[1]))] }; usada = true; }
    else if (/\bestudios?\b/.test(limpia) && !/estudio de titulos/.test(limpia)) { out.filtro = { ...out.filtro, dormitorios: [0] }; usada = true; }
    if (/se pag\w* sol|se pague solo|flujo positivo/.test(limpia)) { out.filtro = { ...out.filtro, solos: true }; usada = true; }
    // El tope de precio se lee con los puntos de miles (clientes simulados, 04-dic-2026): `limpia` los borra, y «bajo 2.300 UF» quedaba
    // como «bajo UF 2», con el 2.300 tomado además como pie («Corrijo tu pie: UF 2.300»).
    // «Muéstrame los deptos hasta 4.540» (clientes simulados, ronda 5): sin «UF», una cifra de precio de depto (500 a 20.000) también es el tope;
    // antes quedaba como pie («Corrijo tu pie: UF 4.540»).
    // MÍNIMO Y MÁXIMO (06-dic-2026, pasada de Fabrizio): «solo los de más de UF 1.980» se leía como tope máximo. Más de, sobre, desde,
    // mínimo → el piso; menos de, hasta, bajo, máximo → el techo; «entre X e Y», los dos. Nunca un porcentaje (eso es el rinde).
    const rp = leerRangoPrecio(c, limpia);
    if (rp) { out.filtro = { ...out.filtro, ...rp }; usada = true; }
    // Que rindan más de X % (05-dic-2026, decisión de Fabrizio): el piso de rinde, en bruto, va como filtro del mapa. Con los decimales
    // («5,5 %»), así que se lee del texto con su puntuación.
    const cn = c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const rm = cn.match(/\b(?:rind\w*|rentab\w*|cap ?rate|retorno)\b[^0-9%]{0,30}?\b(?:mas de|sobre|mayor(?:es)? (?:a|que|de)|al menos|minimo(?: de)?|arriba de|por encima de|desde)\s*(?:un |el )?(\d{1,2}(?:[.,]\d)?)\s*(?:%|por ?ciento)/)
      ?? cn.match(/\b(?:mas de|sobre|mayor(?:es)? (?:a|que|de)|al menos|arriba de|desde)\s*(?:un |el )?(\d{1,2}(?:[.,]\d)?)\s*(?:%|por ?ciento)\s*(?:de |al ano |anual )?(?:rentab\w*|rinde|retorno|cap ?rate|por arriendo)/);
    const rmV = rm ? Number(rm[1].replace(",", ".")) : 0;
    if (rm && rmV >= 1 && rmV <= 20) { out.filtro = { ...out.filtro, rindeMin: rmV }; usada = true; }
    // Una cláusula que es solo un filtro («que se paguen solos», «¿y si quito lo de 2 dormitorios?») no es una duda aunque empiece como
    // pregunta: el filtro es la respuesta. Tampoco «¿no me muestras los otros?» dicho junto a ese filtro.
    const soloFiltro = usada && !bl?.lugar && !out.barrio;
    const pideVerOtros = !usada && !!out.filtro && /\bmuestra\w*\b.*\b(otros|todos|demas|mas)\b/.test(limpia);
    if (pideVerOtros) continue;
    const sd = limpia.match(SIN_DATO);
    if (sd) { out.sinDato = sd[1].replace(/s$/, ""); usada = true; }
    // «¿Por qué el mapa me sale con 0?», «¿en Tobalaba no hay nada?» (ronda 7, 05-dic-2026: iba a la duda y salía «dejé tu pregunta
    // anotada»): lo contesta el código con el lugar que se mira, con el conteo y el precio típico de la zona.
    if (T_CERO.test(limpia) && e.mirando.lugar && (out.lugar || /\b(mapa|deptos?)\b/.test(limpia))) { out.lugar = out.lugar ?? e.mirando.lugar; out.preguntaZona = "cuantos"; continue; }
    // «¿Cuánto rinden aquí?» (sugerencia de la zona, 06-dic-2026): «aquí» es la zona que se mira.
    if (esPregunta && !out.lugar && e.mirando.lugar && /\b(aqui|aca|por aqui|por aca|en esta (zona|comuna)|en este sector)\b/.test(limpia)) out.lugar = e.mirando.lugar;
    if (esPregunta && (out.lugar || usada)) {
      if (/cuest|precio|vale|valen|cobran/.test(limpia)) { out.preguntaZona = "precio"; continue; }
      if (/rinde|rentab|renta el|arriend/.test(limpia)) { out.preguntaZona = "rinde"; continue; }
      if (/cuantos|hay/.test(limpia)) { out.preguntaZona = "cuantos"; continue; }
    }
    // «¿Y en Maipú?», «bueno, ¿y cerca del metro Tobalaba?» (ronda 8, fuera: iba también a la duda, que decía «para Maipú no tengo cifras
    // firmes» antes de que el código mostrara Maipú): una pregunta que solo nombra un lugar la contesta el mapa.
    if (esPregunta && bl?.lugar && SOLO_LUGAR.test(limpia.replace(normal(bl.lugar.nombre), " "))) continue;
    // Un monto con su palabra dentro de una pregunta también es un dato (clientes simulados, 04-dic-2026): «¿con 2 millones al mes y 20
    // palos de pie me alcanza algo?» perdía el pie. Lo hipotético («¿y si tuviera 30 de pie?») sigue siendo solo una pregunta.
    const mAhorro = AHORRO_MES.test(limpia) ? montoEn(c.toLowerCase()) : null;
    if (mAhorro) { out.ahorroMes = rentaDe(mAhorro, uf); continue; }
    const datoEnPregunta = esPregunta && !!montoEn(c.toLowerCase()) && /\b(pie|gano|ganamos|recibo|sueldo|liquido|al mes)\b/.test(limpia) && !/\bsi (tuviera|tuviese|junto|juntara|ahorro|ahorrara|ganara|subo)\b/.test(limpia);
    // Lo que el código sabe responder (Familia 2) no va al modelo.
    const tg = temasGenerales(limpia, e);
    if (tg.length) { out.temas = Array.from(new Set([...(out.temas ?? []), ...tg])); if (!datoEnPregunta) continue; }
    else if (esPregunta && !soloFiltro) { out.duda = sumarDuda(out.duda, c0, limpia); if (!datoEnPregunta) continue; }
    else if (esPregunta) continue;

    // Datos (solo en frases que no preguntan).
    const contado = T_CONTADO.test(limpia);
    if (contado) out.temas = Array.from(new Set([...(out.temas ?? []), "contado" as const]));
    const pide = abierta?.tipo === "dato" ? abierta.clave : abierta?.tipo === "aclarar" ? abierta.clave : null;
    if (/\bcontrato\b/.test(limpia) && /\bboletas?\b|honorarios/.test(limpia)) { out.datos.tipoRenta = "ambas"; usada = true; }
    else if (/\bcontrato\b/.test(limpia)) { out.datos.tipoRenta = "contrato"; usada = true; }
    else if (/\bboletas?\b|honorarios/.test(limpia)) { out.datos.tipoRenta = "boletas"; usada = true; }
    else if (pide === "tipoRenta" && /las dos|ambas/.test(limpia)) { out.datos.tipoRenta = "ambas"; usada = true; }
    if (/\b(no tengo pie|sin pie|no tengo (nada )?(ahorrado|ahorros|para el pie)|(no tengo )?nada de pie|pie (es )?cero|cero (de )?pie)\b/.test(limpia)
      || ((pide === "pie" || (e.perfil.pie as { valor?: number } | undefined)?.valor === 0) && /^(no tengo nada|nada|tengo cero|cero|no tengo|ni un peso)\b/.test(limpia))) { out.datos.pieUF = 0; usada = true; continue; }
    // «Ni 200 ni 458» (clientes simulados, ronda 3): los montos negados no son datos.
    if (/\bni\s+(uf\s*)?\$?\s*\d/.test(limpia)) { usada = true; continue; }
    // «En un depto de 100 palos serían 2» (clientes simulados, ronda 5): un ejemplo no es un dato; quedaba como renta de $100.000.000.
    if (montoEn(c.toLowerCase()) && /\b(en un depto de|un depto de|por ejemplo|serian|seria como|si (un|el) depto (vale|cuesta))\b/.test(limpia) && /\d[\d.,]*\s*(palmas|palos|millones|uf|lucas)\b/.test(limpia) && !/\b(gano|recibo|tengo|pie)\b/.test(limpia)) { out.duda = sumarDuda(out.duda, c0, limpia); usada = true; continue; }
    // «Antes me dijiste 2.740 y ahora 1.917» (clientes simulados, ronda 5): una cifra que la persona le cita a Franco es una pregunta, no un dato.
    if (montoEn(c.toLowerCase()) && /\b(me dijiste|dijiste|me diste|me pusiste|decia|la tarjeta|tu tarjeta|esa tarjeta)\b/.test(limpia) && !/\b(gano|recibo|tengo|mi pie es)\b/.test(limpia)) { out.duda = sumarDuda(out.duda, c0, limpia); usada = true; continue; }
    // «No los tengo», «no tengo 40 millones» (clientes simulados, ronda 4): un monto negado tampoco es un dato.
    if (montoEn(c.toLowerCase()) && /\bno (los|las|lo) tengo\b|\bno tengo (uf |\$ ?)?\d|\bno (gano|recibo|junto) (uf |\$ ?)?\d/.test(limpia)) { usada = true; continue; }
    const anos = limpia.match(/\b(\d{2})\s*anos\b/);
    if (anos && !/plazo|credito|hace/.test(limpia)) { out.datos.edad = Number(anos[1]); usada = true; continue; }
    if (/no tengo deudas|sin deudas|no pago deudas|ninguna deuda/.test(limpia) || (pide === "deudas" && /^(no|no tengo|ninguna|nada|0|cero)$/.test(limpia))) { out.datos.deudasCLP = 0; usada = true; continue; }
    // Complementar renta (agregado del 03-dic-2026): «con mi pareja», «complemento renta», «ganamos» (las dos rentas juntas), «compro solo».
    // «En total» con los dos ya complementando (clientes simulados, 04-dic-2026): es la renta de los dos, como «ganamos».
    const enTotal = /\ben total\b/.test(limpia) && e.perfil.compra?.valor === "dos";
    const juntos = /\bganamos\b|\brecibimos\b|entre (los|las) dos/.test(limpia) || enTotal;
    if (juntos || /\b(con mi (pareja|senora|esposa?|marido|polol[oa]|novi[oa]|conyuge|socio|hermano|hermana)|complemento renta|complementamos|complementar renta)\b/.test(limpia)) { out.datos.compra = "dos"; usada = true; }
    // «Solo compro» (clientes simulados, 04-dic-2026, ronda 3): se iba a la duda y el guion volvía a preguntar.
    else if (/\b(compro sol[oa]|sol[oa] compro|yo sol[oa]|sol[oa] yo)\b/.test(limpia)) { out.datos.compra = "solo"; usada = true; }
    // El monto de un tope de precio no es un dato del perfil.
    if (rp) continue;
    const m = montoEn(c.toLowerCase());
    // «La renta es 3,2 en total. ella 1,2 y yo 2» (clientes simulados, 04-dic-2026): cuando la frase da el total, los montos de cada uno
    // no lo pisan.
    if (m && /\ben total\b/.test(sinPunt) && !/\ben total\b/.test(limpia)) { usada = true; continue; }
    // La preaprobación del banco no es el pie (clientes simulados, 04-dic-2026): «me preaprobó un crédito por UF 4.000» quedaba como pie.
    // El monto de una preaprobación va a la duda, que lo toma como referencia; el pie se pregunta aparte.
    // Con preaprobación basta el monto (Familia 2, decisión de Fabrizio): queda como el crédito, y la renta no se pide.
    // Sin crédito, o la cifra que Franco acaba de decir («esa tarjeta de UF 3.710 no me aplica»), no es una preaprobación: la tarjeta crecía
    // turno a turno (clientes simulados, ronda 4).
    const ufDe = m ? (m.uf ? m.n : Math.round(pesosDe(m, uf) / uf)) : 0;
    if (m && /\b(pre ?aprob\w*|aprobad[oa]|tarjeta)\b/.test(limpia) && (contado || esEco(ufDe))) { usada = true; continue; }
    if (m && !contado && /\b(pre ?aprob\w*|me aprob\w*|aprobad[oa]|credito (hipotecario )?(de|por) (uf |\$ ?)?\d)/.test(limpia) && !/\bpie\b/.test(limpia)) { out.datos.preaprobadoUF = Math.round(m.uf ? m.n : pesosDe(m, uf) / uf); usada = true; continue; }
    if (m) {
      let clave: ClaveDato | null = null;
      // `porPista`: la clave salió de una pista débil (UF → pie; un monto grande en pesos), no de una palabra ni de la pregunta abierta.
      let porPista = false;
      // `porPalabra`: la cláusula nombra el dato («pie», «gano», «deuda»). Sin palabra, la clave sale de la pregunta abierta o de una pista.
      let porPalabra = true;
      // EL APORTE (18-dic-2026): con su pregunta abierta, un monto es lo que pondría al mes, salvo que nombre otro dato.
      if (pide === "aporte" && !/deuda|credito de consumo|tarjeta|\bpie\b|\bgan(o|as|a|amos)\b|sueldo|liquid/.test(limpia)) clave = "aporte";
      else if (/deuda|credito de consumo|tarjeta|pago .*al mes/.test(limpia)) clave = "deudas";
      else if (/\bpie\b|ahorr|para invertir|disponible/.test(limpia) || contado) clave = "pie";
      else if (enTotal) clave = "renta";
      else if (pide === "renta2" && !juntos) clave = "renta2";
      // «Ella gana 1,2», «mi señora gana 900 lucas» con la compra complementada (clientes simulados, ronda 4): la segunda renta, no la suya.
      else if ((e.perfil.compra?.valor === "dos" || out.datos.compra === "dos") && !juntos && /\b(ella|el|mi (senora|esposa?|marido|pareja|polol[oa]|novi[oa]|conyuge|socio|hermano|hermana))\b[^.]*\b(gana|recibe)\b|\b(gana|recibe) (ella|el)\b/.test(limpia)) clave = "renta2";
      // «Ganas», «ganando», «gana» (clientes simulados, 04-dic-2026, ronda 3): «ganando 1.9» con el pie pendiente quedaba como pie.
      else if (/\bgan(o|as|a|ando|amos)\b|recibimos|recibo|sueldo|renta|liquid|ingres/.test(limpia)) clave = "renta";
      else porPalabra = false;
      if (porPalabra) { /* la palabra decide */ }
      else if (corrigiendo && e.ultimoDato && ["renta", "pie", "deudas", "edad"].includes(e.ultimoDato)) clave = e.ultimoDato;
      else if (pide === "edad" && m.sinUnidad && m.n >= 18 && m.n <= 90) clave = "edad";
      else if (pide === "renta" || pide === "pie" || pide === "deudas") clave = pide;
      // Con el pie en cero ya dicho, un número suelto («200») se lee como el pie que podría juntar y se pregunta con ese contexto (Familia 4).
      else if (m.sinUnidad && (e.perfil.pie as { valor?: number } | undefined)?.valor === 0) { clave = "pie"; porPista = true; }
      // Un monto en UF sin otra pista es el pie (la renta no se dice en UF): «UF 1.500» mientras Franco pregunta si compra solo.
      else if (m.uf) { clave = "pie"; porPista = true; }
      // Un monto en pesos con su unidad («3 millones», «25 palos») sin otra pista: bajo 10 millones es la renta del mes, desde ahí el pie.
      // Antes se iba al modelo como duda (03-dic-2026).
      else if (!m.sinUnidad && m.n * m.mult >= 300_000) { clave = m.n * m.mult < 10_000_000 ? "renta" : "pie"; porPista = true; }
      // EL ECO (Familia 4): «ya ok, 1.917 UF entonces» repite lo que Franco dijo; sin una palabra que lo haga dato, no cambia el perfil.
      // UNA CLÁUSULA SIN PALABRA NO PISA LO QUE EL MISMO MENSAJE YA DIJO (clientes simulados, ronda 5): «4.500.000 líquido. pero contesta lo
      // del cap rate de esos 679» dejaba la renta en $679.000. Esa cláusula es la pregunta, no el dato.
      // Con la renta ya dicha en el mismo mensaje, un monto grande con su unidad («y 80 palos para el 3ro», ronda 6) es el pie.
      if (clave === "renta" && !porPalabra && out.datos.renta != null && !m.sinUnidad && m.n * m.mult >= 10_000_000 && out.datos.pieUF == null) { clave = "pie"; porPista = true; }
      const yaDicho = clave === "renta" ? out.datos.renta : clave === "pie" ? out.datos.pieUF : clave === "deudas" ? out.datos.deudasCLP : clave === "edad" ? out.datos.edad : undefined;
      if (clave && !porPalabra && yaDicho != null) { out.duda = sumarDuda(out.duda, c0, limpia); usada = true; continue; }
      if (clave && porPista && (esEco(m.uf ? m.n : pesosDe(m, uf)) || esEco(Math.round(pesosDe(m, uf) / uf)))) {
        out.eco = m.uf ? `UF ${miles(m.n)}` : `$${miles(pesosDe(m, uf))}`; usada = true; continue;
      }
      if (clave === "edad") out.datos.edad = Math.round(m.n);
      else if (clave === "renta") { out.datos.renta = rentaDe(m, uf); if (juntos) out.datos.renta2 = 0; }
      else if (clave === "renta2") out.datos.renta2 = rentaDe(m, uf);
      else if (clave === "deudas") out.datos.deudasCLP = deudasDe(m, uf);
      else if (clave === "aporte") out.datos.aporteCLP = deudasDe(m, uf);
      else if (clave === "pie") {
        const r0 = pieDe(m, uf);
        // Ambiguo, pero Franco acaba de decir una de las dos lecturas: esa (Familia 4). Con el pie en cero ya dicho, no se pregunta «¿Son
        // $200.000.000 o UF 200?» sin contexto: el monto no es un pie.
        const pieCero = (e.perfil.pie as { valor?: number } | undefined)?.valor === 0 || out.datos.pieUF === 0;
        const r = "a" in r0 ? (esEco(r0.b) ? { uf: r0.b, pesos: false } : esEco(r0.a) ? { uf: Math.round(r0.a / uf), pesos: true, clp: r0.a } : r0) : r0;
        if ("a" in r) out.ambiguo = { clave: "pie", opciones: [{ id: `pie:$:${r.a}`, texto: `$${miles(r.a)}` }, { id: `pie:UF:${r.b}`, texto: `UF ${miles(r.b)}` }], ...(pieCero ? { pieCero: true } : {}) };
        else { out.datos.pieUF = r.uf; out.piePesos = r.pesos; if (r.pesos && r.clp) out.pieCLP = r.clp; }
      }
      // UN MONTO SIN ETIQUETA NO PISA UN DATO YA DADO (Familia 4): «Entiendo UF 1.917 como tu pie, ¿es así?».
      if (porPista && !corrigiendo && (clave === "pie" || clave === "renta")) {
        const antes = (e.perfil[clave] as { valor?: number } | undefined)?.valor;
        const nuevo = clave === "pie" ? out.datos.pieUF : out.datos.renta;
        if (typeof antes === "number" && antes > 0 && nuevo != null && Math.abs(nuevo - antes) > Math.max(1, antes * 0.005)) {
          out.confirmar = { clave, valor: nuevo };
          if (clave === "pie") { delete out.datos.pieUF; delete out.piePesos; delete out.pieCLP; } else delete out.datos.renta;
          usada = true; continue;
        }
      }
      if (clave) {
        usada = true;
        // Un pie que estaba en cero («no tengo pie») y llega con monto no se corrige: es el pie que podría juntar (sin_pie_minimo).
        const sinPieAntes = clave === "pie" && (e.perfil.pie as { valor?: number } | null | undefined)?.valor === 0;
        if (e.perfil[clave] != null && !sinPieAntes && (corrigiendo || clave === e.ultimoDato)) out.corrige = [...(out.corrige ?? []), clave];
      }
    }
    if (!usada && /^((ok|ya|bueno|listo|perfecto) )?(muchas )?gracias( po)?$/.test(limpia)) { gracias = true; continue; }
    // «Muéstrame los 3 de nuevo» ya es el pedido de los 3: no es además una duda.
    if (!usada && out.pideTres && /^(muestrame|muestramelos|ensename|ver|quiero ver|dame|pasame)\b[^?]*\blos (3|tres)\b( de nuevo| otra vez)?$/.test(limpia)) continue;
    // «Ya ok, me convenciste jaja» (ronda 6): un acuse no es una duda; con la renta en la misma frase, el modelo volvía a pedirla.
    if (!usada && /^((ya|ok|bueno|listo|dale) )*(me convenciste|entiendo|entendido|tiene sentido|ya veo|jaj\w*|jej\w*)( (jaj\w*|jej\w*))?$/.test(limpia)) continue;
    if (!usada && !/^(y|oye|ya|bueno|uf{2,}|mm+|eh+|pucha|a ver|mira|mejor|ok|perdon|me equivoque|en realidad|corrijo|mejor dicho|error|no)$/.test(limpia) && !esPregunta) out.duda = sumarDuda(out.duda, c0, limpia);
  }
  // «…o con el pie basta? es que prefiero no darlo aún» (tanda 4, punto C): el resto dice que no quiere darla todavía; no es otra duda.
  if (out.temas?.includes("sin_renta") && out.duda && /\b(prefiero|no quiero|no (lo |la )?(doy|dar|darlo|darla)|aun no|todavia no|despues|mas adelante|por ahora)\b/.test(normal(out.duda.texto))) delete out.duda;
  // «¿Y eso en pesos cuánto sería? el préstamo»: el resto corto sin pregunta es a qué se refiere la conversión, no otra duda.
  if (out.temas?.includes("pesos") && out.duda && !/\?/.test(out.duda.texto) && out.duda.texto.trim().split(/\s+/).length <= 4) delete out.duda;
  // «Ya ok, 1.917 UF entonces. Gracias»: con nada más que el acuse y el gracias, es un cierre.
  if (gracias && !out.duda && !Object.keys(out.datos).length && !out.lugar && !out.filtro && !out.temas && !out.confirmar && !out.ambiguo) out.cierre = true;
  // Salir de la zona no es una duda, y «en Santiago» ahí es toda la ciudad, no la comuna.
  if (out.salirZona) {
    delete out.duda; delete out.preguntaZona;
    if (out.lugar?.tipo === "comuna" && out.lugar.nombre === "Santiago" && !/santiago centro/.test(sinPunt)) delete out.lugar;
    if (out.lugar) delete out.salirZona;
  }
  return out;
}
