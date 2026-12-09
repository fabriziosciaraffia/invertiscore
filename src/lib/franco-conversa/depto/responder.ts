// ─────────────────────────────────────────────────────────────────────────────
// LO QUE FRANCO RESPONDE DENTRO DEL DEPTO, PARTE 1 (06-dic-2026, encargo de Fabrizio; FASE 0 franco-en-el-depto). Por código, con
// plantilla y cero tokens: en el modo depto la ruta no llama al lector ni al modelo. Una idea por mensaje, dos frases como máximo;
// «Rinde X % al año, antes de gastos», nunca «cap rate»; nada de asesoría. Las cifras son las de `DeptoAbierto` (las de la pantalla).
// Lo de las partes 2 a 4 (simular con el motor, preguntas libres y comparar, ofertar) vive abajo; desde la parte 4 no queda tema sin respuesta.
// La conversación es UNA con la del mapa (mismo estado): este módulo solo suma lo del depto (saludado, sugerencias preguntadas, la
// puerta 2 ofrecida). Puro: lo fija el tier FRANCO-DEPTO.
// PARTE 3 (06-dic-2026): lo que no responden el código ni el motor pasa a LA DUDA (el modelo, con un solo depto: la ruta la contesta con
// prompt-duda-depto.ts); otro depto que no tiene abierto, solo su tarjeta y dos puertas; comparar, solo entre abiertos y por código; el
// juicio entre dos, al modelo con los dos informes. PARTE 4 (07-dic-2026): ofertar (ofertar.ts) y la vuelta al mapa; la frase de lo que
// «todavía no» se responde salió del código.
// ─────────────────────────────────────────────────────────────────────────────
import { perfilTope, type Decision } from "@/lib/franco-conversa/base/decidir";
import type { ClaveDato, EstadoConversacion, Evento, Opcion } from "@/lib/franco-conversa/base/estado";
import { calcularTope, type PerfilTope } from "@/lib/franco-conversa/base/tope";
import { leerMonto } from "@/lib/asesoria/recorrido";
import { claveSugerencia, esSugerencia } from "@/lib/franco-conversa/base/sugerencias";
import { normal } from "@/lib/franco-conversa/base/zona";
import { miles } from "@/lib/franco-conversa/base/plantillas";
import { INVERTIR_CON_FRANCO, NOTA_INVERTIR, YA_EN_MIS_DEPTOS } from "@/lib/franco-conversa/base/puertas";
import { conSignoInforme, pctInforme, pesosInforme, type DeptoAbierto, type TarjetaPublica } from "./depto-abierto";
import { YA_DICE } from "@/lib/explorar/lugar";
import { fraseSiguiente, type SiguienteFranco } from "./siguiente";
import { BIENVENIDA_COPY } from "./bienvenida";
import { B4_COPY, TEXTO_ETAPA } from "@/lib/invierte-v2/b4";
import { fraseOferta, OFERTAR_COPY } from "./ofertar";
import { CMP_COPY, datosTarjeta, avisoDeTarjeta, hrefElegirEnMapa, nombraOtro, nombreDelDepto, pideJuicio, pideMapa, pideVerParecidos, refiereAlPar, refierePar, tarjetaComparacion, type TarjetaCmp } from "./comparar";
import { DUDA_COPY, parSinDato, pedazos, preguntaConviene, preguntaFuturo, preguntaVisita, respuestaConviene, respuestaDecidirSimple, respuestaFuturo, respuestaPar, respuestaVisita, TEMAS_PAR } from "./dudas-codigo";
import { pideDecidir } from "./prompt-duda-depto";
import { ofreceInvertir, pasoParecidos, precioCambio, situacionDe, SITUACION_COPY } from "./situacion";
import { EXPLICAR_COPY, frArriendo, frConviene, frDividendo, frGastos, frMes, frPartir, frPorque, frRiesgo, frRinde, frSubeMenos, sugerenciasTras } from "./explicar";
import { fraseRetomarDepto, type RecuerdoDepto } from "@/lib/franco-conversa/memoria/recuerdo";
import { aplicarPedido, casoRaro, PIE_BANCOS_PCT, guardablesDelTurno, inputConCambios, leerPedidos, mismoCalculo, pieDeHoy, queGuardar, SIM_COPY, simVacia, tarjetaSim, valoresAGuardar, type KindSim, type MotorSim, type PedidoSim, type SimDeptoEstado, type TarjetaSim } from "./simular";

/** A4 (06-dic-2026): lo que sí puede decir, junto a una frase que no responde (nunca queda sola). */
export const PUEDO_DECIR = "Sí puedo decirte cuánto te queda al mes, qué gastos tiene o cuál es su mayor riesgo.";
/** El depto ya no se encuentra (borrado, o ya no es suyo): la salida, el mapa. */
export const SIN_DEPTO = "No encuentro ese depto. Puedes volver al mapa y buscarlo de nuevo.";
/** LA BIENVENIDA (rediseño, 08-dic-2026; bienvenida.ts): lo que Franco hace, según la situación. Quien firmó oye primero la etapa. */
export function bienvenidaDepto(d: Pick<DeptoAbierto, "firmado" | "siguiente">, simula: boolean): string {
  if (!d.firmado) return simula ? BIENVENIDA_COPY.abierto : BIENVENIDA_COPY.abiertoSinSimular;
  return `${etapaBienvenida(d.siguiente ?? null)} ${simula ? BIENVENIDA_COPY.firmado : BIENVENIDA_COPY.firmadoSinSimular}`;
}
/** La primera frase de la bienvenida de un depto firmado: cambia con la etapa (las palabras de su página). */
export function etapaBienvenida(s: SiguienteFranco | null): string {
  const E = BIENVENIDA_COPY.etapa;
  if (!s) return E.enMisDeptos;
  if (s.etapa === "no_avanza") return E.noAvanza;
  if (s.chip === B4_COPY.pausaChip) return E.pausa;
  if (s.chip === "Te toca a ti") return E.teToca;
  if (s.chip === "Franco está en eso") return E.loVeoYo;
  return `Este depto está en la etapa «${TEXTO_ETAPA[s.etapa] ?? s.etapa}».`;
}
/** Las tres sugerencias de la bienvenida, una de cada tipo (explicar, simular, comparar). Sin simulación posible, la segunda es lo que
 *  queda al mes (si se sabe); sin veredicto, la primera es el arriendo. */
export function sugerenciasBienvenida(d: Pick<DeptoAbierto, "veredicto"> & { cifras?: Pick<DeptoAbierto["cifras"], "queda"> }, simula: boolean): string[] {
  const explicar = d.veredicto ? `¿Por qué dice ${d.veredicto}?` : "¿Cuánto se arrienda?";
  const segunda = simula ? SUGERENCIA_PIE : d.cifras && d.cifras.queda == null ? null : SUGERENCIA_MES;
  return [explicar, ...(segunda ? [segunda] : []), BIENVENIDA_COPY.comparar];
}
/** Un depto que no es suyo: solo lo que se ve en el mapa. «Abierto», «ábrelo» y «su tarjeta» son palabras internas (09-dic-2026, Fabrizio:
 *  «"no lo tienes abierto" no se entiende»): a la persona se le dice «todavía no tienes el informe» y «lo que se ve en el mapa». */
export const SOLO_TARJETA = "De ese todavía no tienes el informe, así que te muestro lo que se ve en el mapa";
/** Lo mismo, cuando el mapa no trae ningún dato de ese depto. */
export const SIN_DATOS_MAPA = "De ese todavía no tienes el informe, y en el mapa no tengo sus datos.";
/** Sin datos fijos ni informe (Mis deptos): no se simula, y se dice UNA vez con lo que sí se responde (pasada de Chrome, falla 1). */
export const SIN_MOTOR_COMPLETO = `${SIM_COPY.sinMotor} Sí puedo decirte cuánto te queda al mes o qué gastos tiene.`;
export const SUGERENCIA_MES = "¿Cuánto me queda al mes?";

/** LAS TRES SUGERENCIAS (decisión de Fabrizio, 06-dic-2026: «Tres que ya responde»; parte 2: «¿Y si pongo más pie?» reemplaza a «¿Cuánto
 *  me queda al mes?»). La del veredicto lleva el del depto. */
export const SUGERENCIA_PIE = "¿Y si pongo más pie?";
/** Los temas cuya respuesta abre un paso natural (explicar.ts › sugerenciasTras). */
const TEMAS_CON_PASO = ["arriendo", "dividendo", "mes", "rinde", "gastos", "partir", "porque", "riesgo", "sube_menos", "conviene", "ofertar", "lo_que_ve", "donde", "puntaje"];
export function sugerenciasDepto(d: Pick<DeptoAbierto, "veredicto"> & { cifras?: Pick<DeptoAbierto["cifras"], "queda"> }, simula = true): string[] {
  // Sin motor (Mis deptos sin informe ni datos fijos), ninguna sugerencia que pida simular (pasada de Chrome, falla 1). Parte 4: se suma
  // «¿A qué precio conviene ofertar?», tercera (la del veredicto sale cuando se pregunta una de las otras).
  // Parte 4b: sin lo que queda al mes (Mis deptos sin informe ni datos fijos), tampoco se ofrece preguntarlo.
  const mes = simula ? [SUGERENCIA_PIE] : d.cifras && d.cifras.queda == null ? [] : [SUGERENCIA_MES];
  return ["¿Cuál es el mayor riesgo?", ...mes, OFERTAR_COPY.sugerencia, ...(d.veredicto ? [`¿Por qué dice ${d.veredicto}?`] : [])];
}
/** Un toque de sugerencia del depto, con cualquiera de los tres veredictos: la ruta no lo manda al lector (lo responden las reglas, a
 *  costo cero). `esSugerencia` solo conoce las del mapa; sin esto cada toque de «¿Y si pongo más pie?» pagaba una lectura de Haiku
 *  (lo cazó la revisión visual de la parte 2: 19 lecturas en un recorrido que no escribió una frase). */
export function esSugerenciaDepto(texto: string): boolean {
  const k = claveSugerencia(texto);
  return (["COMPRAR", "AJUSTA SUPUESTOS", "BUSCAR OTRA"] as const).some((v) => [...sugerenciasDepto({ veredicto: v }), SUGERENCIA_MES, BIENVENIDA_COPY.comparar, "¿Cuánto se arrienda?"].some((s) => claveSugerencia(s) === k));
}
/** ¿Esta frase la lee el lector de la simulación? Solo una frase ESCRITA (no un toque, ni el monto del campo guiado, ni una sugerencia,
 *  del mapa o del depto) que pide simular o que las reglas no ubican. La ruta le suma que haya llave y que el tope de costo lo deje. */
export function vaAlLectorSim(ev: Evento): boolean {
  if (ev.tipo !== "dice" || ev.guiado) return false;
  if (esSugerencia(ev.texto) || esSugerenciaDepto(ev.texto)) return false;
  if (leerPedidos(ev.texto).length > 0) return true;
  if (esDuda(ev.texto) || nombraOtro(ev.texto)) return false;
  const t = temaDepto(ev.texto);
  return t == null || t === "simular";
}

/** ¿VA A LA DUDA? Lo que el código no responde con una cifra: «qué pasa si» sin un número (vacío unos meses, sube la tasa), si conviene o es
 *  buen momento, el edificio o la orientación, y por qué rinde más que la comuna. Lo demás que las reglas no ubican también va (tema null). */
export function esDuda(texto: string): boolean {
  const t = ` ${normal(texto).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ")} `;
  // Ofertar lo responde el código (parte 4): «¿a qué precio conviene ofertar?» no es la duda de si conviene.
  if (temaDepto(texto) === "ofertar") return false;
  if (/ que pasa si | y si |si (queda|quedara) /.test(t) && / vaci| desocup|sin arrendatario|no (lo )?arriendo|no se arrienda|no (me )?paga|(sube|suben|subiera) (la |las )?tasa|(baja|bajan|bajara) (el |los )?(precio|arriendo)|se atrasa/.test(t) && !/\d/.test(t)) return true;
  if (/ (me )?conviene | buen momento | lo compro | comprarlo | me lo compro | deberia comprar | vale la pena /.test(t) && !/ por ?que /.test(t)) return true;
  if (/edificio|orientaci|luz natural|asolead|ruido|vecin|terminaciones|estado del depto/.test(t)) return true;
  if (/rinde mas que (la|el|su) (comuna|zona|barrio|promedio|sector)|mas que la comuna|sobre la comuna/.test(t)) return true;
  return false;
}

/** Lo que la barra muestra además de los mensajes: un enlace (la puerta 2, Mis deptos o el mapa; nunca la publicación). */
export interface EnlaceDepto { tipo: "invertir" | "mis_deptos" | "mapa" | "otro"; texto: string; href: string; nota?: string }

export type TemaDepto = "mapa" | "sube_menos" | "simular" | "ofertar" | "comparar" | "porque" | "riesgo" | "partir" | "gastos" | "rinde" | "dividendo" | "arriendo" | "mes" | "lo_que_ve" | "alcanza" | "donde" | "ahora" | "puntaje" | null;

/** EL TEMA DE LA FRASE. El orden importa: lo de las partes 2 a 4 va primero («¿y si pongo más pie?» no es «cuánto necesito de pie»). */
export function temaDepto(texto: string): TemaDepto {
  const t = ` ${normal(texto).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ")} `;
  // «¿Y si sube menos, cuánto cambia?» (lámina 13c): la plusvalía no se simula; lo responde el código con el escenario de venta.
  // PASADA DE CLAUDE (09-dic-2026, punto 1): ir al mapa a elegir otro y pedir parecidos van por código, antes que todo lo demás.
  if (pideMapa(texto)) return "mapa";
  if (pideVerParecidos(texto)) return "comparar";
  if (/ (sube|suba|subiera|sube de valor) menos | si no sube | plusvalia (menor|mas baja) /.test(t)) return "sube_menos";
  if (/ y si | que pasa si | si (pongo|pago|bajo|subo|cambio|fuera|tuviera) | (mas|menos) pie | otro plazo | a \d+ anos | otra tasa | simul/.test(t)) return "simular";
  if (/ofert|ofrez|ofrec|negoci|rebaj|contraofert|regate| a que precio (compro|lo compro|conviene|cierro)| cuanto (ofrezco|ofrecer|le ofrezco)/.test(t)) return "ofertar";
  if (/compar| el otro | otro depto | otros deptos | cual es mejor | mejor que | vs /.test(t)) return "comparar";
  if (/ por ?que | porque /.test(t) && /dice|comprar|buscar|ajust|veredicto|conviene|nota|puntaje|score/.test(t)) return "porque";
  // La tarjeta de la simulación no lleva el puntaje (decisión de Fabrizio, 06-dic-2026): si lo pregunta, Franco lo dice.
  if (/puntaje|score|que nota|cuanto saca|de 100/.test(t)) return "puntaje";
  if (/riesgo|peligro|debil|lo malo|en contra|problema|preocup/.test(t)) return "riesgo";
  if (/partir|para empezar|necesito para|cuanto necesito|plata (inicial|de entrada)|inversion inicial|cuanto pongo|dia 1| el pie /.test(t)) return "partir";
  if (/gasto|contribuc|mantenc|vacanc|comunes|costos/.test(t)) return "gastos";
  if (/rind|rentab|cap rate|retorno|porcentaje/.test(t)) return "rinde";
  if (/dividendo|cuota/.test(t)) return "dividendo";
  if (/queda al mes|me queda|sobra|flujo|al mes|mensual/.test(t)) return "mes";
  if (/arriend/.test(t)) return "arriendo";
  if (/que ve|ves | viste|lectura|que dice la publicacion|lo que ve franco/.test(t)) return "lo_que_ve";
  if (/alcanza|me da para|mi renta|mi sueldo|puedo comprar/.test(t)) return "alcanza";
  if (/donde|ubica|direcc|enlace|link|publicacion|aviso/.test(t)) return "donde";
  if (/que hago|y ahora|ahora que|siguiente paso|como sigo|invertir|avanzar|en que va|como va/.test(t)) return "ahora";
  return null;
}

/** El contexto del turno: lo arma el servidor (datosDelDepto); el navegador no pone nada acá. */
export interface CtxDepto {
  depto: DeptoAbierto | TarjetaPublica;
  /** El motor del informe para simular (datos-servidor.ts › motorDeSimulacion); null si el depto no tiene datos fijos. */
  motor?: MotorSim | null;
  /** Lo guardado en el perfil (inv_perfiles): la renta, el pie, la edad y el financiamiento que la conversación no sabe. */
  perfilGuardado?: PerfilTope | null;
  /** La tasa y la UF del tope (leerConfigGuia), las mismas del mapa. */
  mercado?: { tasaPct: number; uf: number } | null;
  /** Lo que leyó el lector de simulación en la frase (su ficha cerrada); null o ausente = leen las reglas. */
  pedidos?: PedidoSim[] | null;
  /** Parte 3: el otro depto que nombró, ya resuelto por el servidor entre sus abiertos y los del mapa que vio (nunca el universo):
   *  abierto (verificado por datosDelDepto) o solo su tarjeta. `varios`: los nombres para preguntar con cuál; `ninguno`: no hay otro. */
  otro?: { tipo: "uno"; depto: DeptoAbierto | TarjetaPublica } | { tipo: "botones"; opciones: Array<{ clave: string; texto: string; tarjeta?: Opcion["tarjeta"] }>; otro: boolean; texto: string } | { tipo: "ninguno" } | null;
  /** F (08-dic-2026): lo que el código recordó de este depto, si volvió después de 6 horas (memoria/recuerdo.ts). Solo en `en_depto`. */
  retomar?: RecuerdoDepto | null;
}

/** La duda que la ruta contesta con el modelo (parte 3). `conOtro`: un juicio entre los dos abiertos. La decisión ya trae las sugerencias y
 *  los enlaces que van después (Invertir con Franco, una vez por depto, tras una duda de si conviene). */
export interface DudaDepto { pregunta: string; conOtro: boolean }
export interface DecisionDepto { estado: EstadoConversacion; decision: Decision; enlaces: EnlaceDepto[]; duda?: DudaDepto }

const URL_MAPA = "/explorar";

/** A6 (parte 4b): cuando ya respondió todo lo que este depto tiene, la salida no repite: otra pregunta o el mapa. */
export const TODO_DICHO = "Puedes preguntarme otra cosa de este depto, o seguir mirando en el mapa.";
/** A8 (parte 4b): el riesgo, en primera persona como el resto (antes «El análisis no marca…»). */
export const RIESGO_NADA = "No veo nada en contra que pese más que el resto.";
/** «En el informe»: lo que la pantalla tiene que decir cuando falta el dato (en Mis deptos sin datos fijos del motor). */
const SIN_DATO = "Ese número todavía no lo tengo para este depto.";
/** LO QUE SÍ (parte 4b, 07-dic-2026): la salida de un «no lo tengo» nombra solo lo que este depto sí tiene. Con todas las cifras es
 *  `PUEDO_DECIR`; en Mis deptos sin informe ni datos fijos (solo arriendo y rentabilidad) no promete lo que queda al mes ni los gastos. */
/** PARTE 4b (A6): `dichos`, los temas que ya respondió en esta conversación (`temasDichos`): no los vuelve a ofrecer. */
export function loQueSi(d: Pick<DeptoAbierto, "cifras">, salvo: string | null, max = 3, conRiesgo = true, dichos: readonly string[] = []): string {
  const c = d.cifras;
  const xs: Array<[string, boolean]> = [["mes", c.queda != null && !!c.arriendo], ["gastos", !!c.gastos], ["riesgo", conRiesgo], ["arriendo", !!c.arriendo], ["rinde", !!c.rinde]];
  const dice: Record<string, string> = { mes: "cuánto te queda al mes", gastos: "qué gastos tiene", riesgo: "cuál es su mayor riesgo", arriendo: "en cuánto se arrienda", rinde: "cuánto rinde" };
  const ok = xs.filter(([k, si]) => si && k !== salvo && !dichos.includes(k)).map(([k]) => dice[k]).slice(0, max);
  return ok.length === 0 ? "" : `Sí puedo decirte ${ok.length === 1 ? ok[0] : `${ok.slice(0, -1).join(", ")} o ${ok[ok.length - 1]}`}.`;
}
const sinDatoBase = (d: Pick<DeptoAbierto, "cifras">, tema: string, dichos: readonly string[] = []) => [SIN_DATO, loQueSi(d, tema, 3, true, dichos)].filter(Boolean).join(" ");
/** Los temas ya respondidos en ESTE depto. */
export const dichosDe = (e: Pick<EstadoConversacion, "temasDichos">, d: Pick<DeptoAbierto, "clave">): string[] => (e.temasDichos && d.clave && e.temasDichos.clave === d.clave ? e.temasDichos.temas : []);
const TEMAS_QUE_SE_OFRECEN = ["mes", "gastos", "riesgo", "arriendo", "rinde"];
/** Anota un tema respondido (solo los que `loQueSi` ofrece). */
function anotarDicho(e: EstadoConversacion, d: Pick<DeptoAbierto, "clave">, tema: string): void {
  if (!TEMAS_QUE_SE_OFRECEN.includes(tema)) return;
  const antes = dichosDe(e, d);
  if (!antes.includes(tema)) e.temasDichos = { clave: d.clave, temas: [...antes, tema].slice(-16) };
}
/** La frase fija de la duda (cuando el modelo no da una respuesta firme), sin ofrecer lo que ya respondió (A6). */
export function sinRespuestaDuda(d: Pick<DeptoAbierto, "cifras" | "clave">, e: Pick<EstadoConversacion, "temasDichos">): string {
  const si = loQueSi(d, null, 3, true, dichosDe(e, d));
  return `Para eso no tengo una respuesta firme. ${si || TODO_DICHO}`;
}
/** Sin motor: con todas las cifras es `SIN_MOTOR_COMPLETO`; sin lo que queda al mes, nombra lo que sí hay. */
const sinMotor = (d: Pick<DeptoAbierto, "cifras">) => [SIM_COPY.sinMotor, loQueSi(d, null, 2, false) || loQueSi(d, null, 1)].join(" ");

/** La respuesta de un tema, sobre el depto abierto. Devuelve el texto y, si va, un enlace. */
export function respuestaDepto(tema: Exclude<TemaDepto, null>, d: DeptoAbierto, e: EstadoConversacion): { texto: string; enlaces: EnlaceDepto[]; ofrecio?: true; sugs?: string[] } {
  const c = d.cifras;
  const dichos = dichosDe(e, d);
  const sinDato = (dd: Pick<DeptoAbierto, "cifras">, tema: string) => sinDatoBase(dd, tema, dichos);
  // Las dos pantallas escriben el monto con signo, como el informe; en la frase va sin él.
  const quedaTxt = () => { if (c.queda == null) return null; const q = c.queda.replace(/^[+−-]/, ""); return d.cifras.quedaNeg ? `Cada mes pones ${q} de tu bolsillo.` : d.pantalla === "informe" ? `Te queda ${q} al mes.` : `Te sobran ${q} al mes.`; };
  switch (tema) {
    case "ofertar": {
      // PARTE 4: la frase del capítulo III (o el rango de su oferta, si invierte con Franco). Quien no invierte: Invertir con Franco, una vez.
      if (!d.oferta) return { texto: sinDato(d, "ofertar"), enlaces: [] };
      const texto = fraseOferta(d.oferta);
      const clave = d.avisoId ? `invertir:${d.avisoId}` : null;
      // En pausa (o sin confirmar): todavía no hay rango; lo que sí dice el informe (archivo aprobado › «El paso que sigue»).
      if (d.firmado && d.siguiente?.chip === B4_COPY.pausaChip) {
        const p = EXPLICAR_COPY.pausaOfertar(d.limiteInforme ?? null);
        return d.pantalla === "informe" && d.avisoId ? { texto: p, enlaces: [{ tipo: "mis_deptos", texto: "Ver mi depto", href: `/invierte/depto/${encodeURIComponent(d.avisoId)}` }] } : { texto: p, enlaces: [] };
      }
      if (d.oferta.tipo === "informe" && puedeInvertir(d) && clave && !e.ofrecido?.[clave]) {
        return { texto: `${texto} ${EXPLICAR_COPY.ofertarInvertir}`, ofrecio: true, enlaces: [{ tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: d.invertir, nota: NOTA_INVERTIR }] };
      }
      if (d.oferta.tipo !== "informe" && d.pantalla === "informe" && d.avisoId) return { texto, enlaces: [{ tipo: "mis_deptos", texto: "Ver mi depto", href: `/invierte/depto/${encodeURIComponent(d.avisoId)}` }] };
      return { texto, enlaces: [] };
    }
    case "simular":
      return { texto: QUE_SE_SIMULA, enlaces: [] };
    case "comparar":
      return { texto: CMP_COPY.sinOtro, enlaces: [{ tipo: "mapa", texto: CMP_COPY.elegirMapa, href: hrefMapaDe(d) }] };
    case "mapa":
      return { texto: CMP_COPY.alMapa, enlaces: [{ tipo: "mapa", texto: CMP_COPY.elegirMapa, href: hrefMapaDe(d) }] };
    case "arriendo":
      return { texto: frArriendo(d) ?? sinDato(d, "arriendo"), enlaces: [] };
    case "dividendo":
      return { texto: frDividendo(d) ?? sinDato(d, "dividendo"), enlaces: [] };
    case "mes": {
      // A1 (06-dic-2026) y rediseño (08-dic-2026): el dato primero y por qué, que cuadre a simple vista (arriendo − dividendo − gastos).
      const fm = frMes(d);
      if (fm) return { texto: fm, enlaces: [] };
      const qt = quedaTxt();
      if (!qt || !c.arriendo) return { texto: sinDato(d, "mes"), enlaces: [] };
      return { texto: `Se arrienda en ${c.arriendo}. ${qt}`, enlaces: [] };
    }
    case "rinde":
      return { texto: frRinde(d) ?? sinDato(d, "rinde"), enlaces: [] };
    case "partir":
      return { texto: frPartir(d) ?? sinDato(d, "partir"), enlaces: [] };
    case "gastos":
      return { texto: frGastos(d) ?? sinDato(d, "gastos"), enlaces: [] };
    case "riesgo":
      // Rediseño (08-dic-2026): el riesgo según el caso (explicar.ts › casoRiesgo; el umbral del riesgo menor). Sin lo que queda al mes, lo
      // que más pesa en contra en el motor.
      return { texto: frRiesgo(d) ?? (d.enContra ? `Lo que más pesa en contra es ${d.enContra}.` : RIESGO_NADA), enlaces: [] };
    case "sube_menos":
      return { texto: frSubeMenos(d) ?? sinDato(d, "sube_menos"), enlaces: [] };
    case "porque": {
      if (!d.veredicto) return { texto: sinDato(d, "porque"), enlaces: [] };
      const fp = frPorque(d);
      if (fp) return { texto: fp, enlaces: [] };
      const nota = d.score != null ? ` con ${d.score} de 100` : "";
      return { texto: `Dice ${d.veredicto}${nota}.`, enlaces: [] };
    }
    case "lo_que_ve":
      // Franco no nombra la fuente ni entrega la publicación (archivo aprobado › «Reglas»): dice lo que ve, o que todavía no lo revisa.
      if (d.loQueVe.length) return { texto: d.loQueVe.slice(0, 3).map((l) => l.trim().replace(/([^.?!])$/, "$1.")).join(" "), enlaces: [] };
      return { texto: d.avisoId ? EXPLICAR_COPY.todaviaNoReviso : EXPLICAR_COPY.traidoDeAfuera, enlaces: [] };
    case "puntaje":
      return { texto: d.score != null ? DONDE_Y_PUNTAJE.puntaje(d.score) : sinDato(d, "puntaje"), enlaces: [] };
    case "alcanza":
      // Nunca llega: «¿me alcanza?» lo responde `alcanza()` antes (con el tope, la salida y el campo guiado).
      return { texto: ALCANZA_COPY.pideRenta, enlaces: [] };
    case "donde": {
      // H (rediseño 08-dic-2026, archivo aprobado › «¿Dónde queda? · Todos»): la calle o el sector y el metro más cercano, sin enlace
      // (Franco no entrega la publicación). Si la persona quiere verlo, el paso es la visita, que coordina Franco.
      const v = respuestaVisita(d);
      return { texto: `${dondeQueda(d)} ${d.firmado ? DONDE_Y_PUNTAJE.verloFirmado : DONDE_Y_PUNTAJE.verloSinFirmar}`, enlaces: v.enlaces };
    }
    case "ahora": {
      // PARTE 3 (pasada de Chrome, falla 2): con la etapa real y quién tiene el turno, con las palabras de «Lo que sigue».
      const sit = situacionDe(d);
      if (d.firmado && d.siguiente) {
        const texto = fraseSiguiente(d.siguiente, d.pantalla);
        // En pausa o si no avanzó: la alternativa más parecida (archivo › «El depto está en pausa, o quien vende no avanzó»).
        const alt = pasoParecidos(sit) ? [EXPLICAR_COPY.parecidosSug] : undefined;
        return d.pantalla === "informe" && d.avisoId ? { texto, enlaces: [{ tipo: "mis_deptos", texto: "Ver mi depto", href: `/invierte/depto/${encodeURIComponent(d.avisoId)}` }] } : { texto, enlaces: [], sugs: alt };
      }
      if (d.firmado) {
        return d.pantalla === "informe" && d.avisoId
          ? { texto: `${YA_EN_MIS_DEPTOS}: la compra la llevo yo. Lo que te toca está en su página.`, enlaces: [{ tipo: "mis_deptos", texto: "Ver mi depto", href: `/invierte/depto/${encodeURIComponent(d.avisoId)}` }] }
          : { texto: `${YA_EN_MIS_DEPTOS}: la compra la llevo yo. Lo que te toca está en «Lo que sigue».`, enlaces: [] };
      }
      const clave = d.avisoId ? `invertir:${d.avisoId}` : null;
      // Traído de afuera: tiene informe pero no orden posible; parecidos del mapa que sí se gestionan.
      if (sit.principal === "de_afuera") return { texto: SITUACION_COPY.deAfueraAhora, enlaces: [], sugs: [EXPLICAR_COPY.parecidosSug] };
      // Buscar otra: no lo vende; explica y ofrece parecidos (archivo aprobado › «Situaciones que cambian la respuesta»).
      if (sit.cambios.includes("buscar_otra")) return { texto: EXPLICAR_COPY.ahoraBuscar, enlaces: [], sugs: [EXPLICAR_COPY.parecidosSug] };
      // «Invertir con Franco» se ofrece UNA vez (FASE 0): si ya se ofreció, el resto de las salidas.
      if (puedeInvertir(d) && clave && !e.ofrecido?.[clave]) {
        return { texto: EXPLICAR_COPY.ahoraSinFirmar, ofrecio: true, sugs: [EXPLICAR_COPY.parecidosSug],
          enlaces: [{ tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: d.invertir, nota: NOTA_INVERTIR }] };
      }
      return { texto: "Puedes preguntarme más de este, o seguir mirando otros en el mapa.", enlaces: [{ tipo: "mapa", texto: "Seguir mirando", href: URL_MAPA }] };
    }
  }
}

/** Lo de la tarjeta de un depto que no es suyo: nunca una cifra del informe. */
export function respuestaTarjeta(t: TarjetaPublica): string {
  const datos = datosTarjeta(t);
  return datos.length ? `${SOLO_TARJETA}: ${datos.join(", ")}.` : SIN_DATOS_MAPA;
}

function decision(texto: string | null, sugerencias: string[], extra?: { opciones?: Opcion[]; campo?: ClaveDato | null; sim?: TarjetaSim; cmp?: TarjetaCmp }): Decision {
  const partes: Decision["partes"] = !texto ? [] : extra?.sim ? [{ p: "depto_sim", d: { texto, titulo: extra.sim.titulo, filas: extra.sim.filas, chip: extra.sim.chip } }]
    : extra?.cmp ? [{ p: "depto_cmp", d: { texto, titulo: extra.cmp.titulo, columnas: extra.cmp.columnas, filas: extra.cmp.filas } }] : [{ p: "depto", d: { texto } }];
  return { partes, opciones: extra?.opciones ?? [], acciones: [], campo: extra?.campo ?? null, nada: false, modelo: false, clasificacion: null, sugerencias };
}

const OPC_GUARDAR: Opcion[] = [{ id: "sim_guardar_si", texto: SIM_COPY.guardarSi }, { id: "sim_guardar_no", texto: SIM_COPY.guardarNo }];
/** «¿Y si cambio algo?» sin decir qué: lo que se puede simular (dos frases). */
export const QUE_SE_SIMULA = "Puedo simular otro pie, precio, plazo o tasa, el subsidio o un arriendo distinto. Dime qué cambio y a cuánto.";

/** Lo que se sabe de la persona: lo guardado en su perfil y, encima, lo que dijo en la conversación. */
const juntoPerfil = (e: EstadoConversacion, ctx: CtxDepto): PerfilTope => ({ ...(ctx.perfilGuardado ?? {}), ...Object.fromEntries(Object.entries(perfilTope(e)).filter(([, v]) => v !== undefined)) });

/** ¿ME ALCANZA? (A3, 06-dic-2026): con la renta y el pie (lo dicho o lo guardado), el tope contra este depto; si falta uno, se pregunta
 *  ahí mismo con el campo guiado, sin pasar por el modelo. */
function alcanza(e: EstadoConversacion, d: DeptoAbierto, ctx: CtxDepto): { texto: string; campo: ClaveDato | null; enlaces?: EnlaceDepto[] } {
  const junto = juntoPerfil(e, ctx);
  const tope = ctx.mercado ? calcularTope(junto, ctx.mercado) : null;
  if (!tope) {
    const falta: "renta" | "pie" = junto.rentaCLP == null && junto.preaprobadoUF == null ? "renta" : "pie";
    e.deptoPide = { clave: d.clave, dato: falta };
    return { texto: falta === "renta" ? ALCANZA_COPY.pideRenta : ALCANZA_COPY.pidePie, campo: falta };
  }
  e.deptoPide = null;
  e.tope = tope;
  if (d.precioUF == null) return { texto: SIN_DATO, campo: null };
  if (d.precioUF <= tope.uf) return { texto: ALCANZA_COPY.si(tope.uf, d.precioUF), campo: null };
  // NO ALCANZA: una salida, una sola (decisión de Fabrizio, 06-dic-2026). Si con un poco más de pie (hasta el 10 % del precio) alcanza,
  // cuánto; si no, el mapa con su tope.
  const extra = ctx.mercado ? pieQueFalta(junto, ctx.mercado, d.precioUF) : null;
  if (extra != null) return { texto: `${ALCANZA_COPY.no(tope.uf, d.precioUF)} ${ALCANZA_COPY.conMasPie(extra)}`, campo: null };
  return { texto: `${ALCANZA_COPY.no(tope.uf, d.precioUF)} ${ALCANZA_COPY.alMapa}`, campo: null,
    enlaces: [{ tipo: "mapa", texto: ALCANZA_COPY.botonMapa, href: `${URL_MAPA}?h=${Math.floor(tope.uf)}` }] };
}
/** Cuánto pie más (de a UF 10) haría que alcance, si es hasta el 10 % del precio; null si haría falta más. */
export function pieQueFalta(junto: PerfilTope, mercado: { tasaPct: number; uf: number }, precioUF: number): number | null {
  const max = Math.ceil((precioUF * 0.1) / 10) * 10;
  for (let extra = 10; extra <= max; extra += 10) {
    const t = calcularTope({ ...junto, pieUF: (junto.pieUF ?? 0) + extra }, mercado);
    if (t && t.uf >= precioUF) return extra;
  }
  return null;
}
export const DONDE_Y_PUNTAJE = {
  verloFirmado: "Si quieres verlo, la visita la coordino yo.",
  verloSinFirmar: "Si quieres verlo, la visita la coordino yo cuando inviertes conmigo.",
  puntaje: (n: number) => `El informe le da ${n} de 100.`,
  puntajeSim: (n: number, base: number) => (n === base ? `Con tus cambios sigue en ${n} de 100, igual que el informe.` : `Con tus cambios saca ${n} de 100; el informe le da ${base}.`),
} as const;
/** H: «Queda en …». Con calle, la calle; sin ella, el barrio (o la avenida) del punto del aviso y la comuna; y el metro más cercano, si
 *  hay uno a menos de 1 km, redondeado a 50 m. Sin punto (un depto traído de afuera), la calle o la comuna. */
export function dondeQueda(d: Pick<DeptoAbierto, "lugar" | "conCalle" | "cerca">): string {
  const c = d.cerca ?? null;
  const barrio = c?.barrio ? (YA_DICE.test(c.barrio) ? c.barrio : `el sector ${c.barrio}`) : null;
  const donde = d.conCalle || !c ? d.lugar : barrio ? `${barrio}, ${d.lugar}` : c.avenida ? `${d.lugar}, cerca de ${c.avenida}` : d.lugar;
  const m = c?.metro ? Math.round(c.metro.m / 50) * 50 : null;
  const metro = c?.metro && m != null ? (m < 100 ? `, a pasos del metro ${c.metro.nombre}` : `, a ${miles(m)} m del metro ${c.metro.nombre}`) : "";
  return `Queda en ${donde}${metro}.`;
}

export const ALCANZA_COPY = {
  pideRenta: "Para saberlo necesito tu renta líquida. ¿Cuánto ganas al mes?",
  pidePie: "Y para saberlo me falta tu pie. ¿Cuánto tienes para el pie?",
  si: (tope: number, precio: number) => `Con tus datos te alcanza hasta UF ${miles(tope)}, así que este de UF ${miles(precio)} te alcanza.`,
  no: (tope: number, precio: number) => `Con tus datos te alcanza hasta UF ${miles(tope)} y este cuesta UF ${miles(precio)}, así que no te alcanza.`,
  conMasPie: (extra: number) => `Con UF ${miles(extra)} más de pie, sí.`,
  alMapa: "Te muestro los que sí te alcanzan.",
  botonMapa: "Dónde me alcanza",
} as const;

interface TurnoSim { texto: string; opciones?: Opcion[]; campo?: ClaveDato | null; sim?: TarjetaSim; enlaces?: EnlaceDepto[]; sugsTrasSim?: boolean }

/** SIMULAR (parte 2). `pedidos`: lo que pidió la persona (el lector o las reglas) o la propuesta que tocó. */
function simular(e: EstadoConversacion, d: DeptoAbierto, ctx: CtxDepto, pedidos: readonly PedidoSim[]): TurnoSim {
  const m = ctx.motor;
  if (!m) return { texto: sinMotor(d), sugsTrasSim: false };
  const enInforme = d.pantalla === "informe";
  let s: SimDeptoEstado = e.simDepto && e.simDepto.clave === d.clave ? e.simDepto : simVacia(d.clave);
  if (pedidos.some((p) => p.k === "original")) {
    if (!s.orden.length) return { texto: SIM_COPY.nadaQueVolver };
    e.simDepto = null;
    return { texto: enInforme ? SIM_COPY.original : SIM_COPY.originalDepto };
  }
  const reales = pedidos.filter((p): p is Exclude<PedidoSim, { k: "pie_sin_cifra" } | { k: "original" }> => p.k !== "pie_sin_cifra" && p.k !== "original");
  if (!reales.length) {
    // «¿Y si pongo más pie?» sin cifra: el pie de hoy y el campo guiado del pie (en pesos o en UF).
    e.deptoPide = { clave: d.clave, dato: "sim_pie" };
    return { texto: SIM_COPY.pidePie(pieDeHoy(s, m)), campo: "pie" };
  }
  // Con un acuerdo, el precio ya no está abierto (archivo › «Hay una oferta presentada o un acuerdo»): no se simula como si siguiera.
  if (reales.some((p) => p.k === "precio") && situacionDe(d).cambios.includes("acuerdo")) return { texto: SITUACION_COPY.acuerdoPrecio, sugsTrasSim: false };
  const persona = { edad: juntoPerfil(e, ctx).edad, financiamiento: juntoPerfil(e, ctx).financiamiento };
  const previos = s.orden.length;
  // UN CASO RARO NO SE SIMULA: se dice por qué y se propone el valor válido más cercano.
  let prueba = s;
  for (const p of reales) {
    const raro = casoRaro(p, prueba.cambios, m, persona);
    if (raro) {
      // Si lo válido más cercano es lo que ya se ve, se dice y no hay botón (simularlo no cambiaría nada).
      const igual = raro.propuesta && raro.propuesta.k !== "subsidio" && raro.propuesta.k !== "original" && raro.propuesta.k !== "pie_sin_cifra"
        && mismoCalculo(aplicarPedido(prueba, raro.propuesta, m).cambios, s.cambios, m);
      const propuesta = igual ? null : raro.propuesta;
      e.simDepto = { ...s, propuesta, ofrecido: [] };
      const texto = igual ? `${raro.texto} ${s.orden.length ? SIM_COPY.igualSim : enInforme ? SIM_COPY.igualInforme : SIM_COPY.igualDepto}` : raro.texto;
      return { texto, opciones: propuesta && raro.boton ? [{ id: "sim_prop", texto: raro.boton }] : [], sugsTrasSim: !propuesta };
    }
    prueba = aplicarPedido(prueba, p, m);
  }
  // Lo pedido es lo que ya se ve: sin tarjeta vacía.
  if (mismoCalculo(prueba.cambios, s.cambios, m)) return { texto: s.orden.length ? SIM_COPY.igualSim : enInforme ? SIM_COPY.igualInforme : SIM_COPY.igualDepto, sugsTrasSim: true };
  // Lo simulado cae en las cifras de base (p. ej., volver al precio publicado tras una rebaja): es volver al original.
  if (mismoCalculo(prueba.cambios, {}, m)) { e.simDepto = null; return { texto: enInforme ? SIM_COPY.vuelveBase : SIM_COPY.vuelveBaseDepto, sugsTrasSim: true }; }
  s = prueba;
  const corrida = m.correr(inputConCambios(s.cambios, m));
  const tarjeta = tarjetaSim(s, d, corrida, m);
  const guardar = guardablesDelTurno(reales);
  s = { ...s, ofrecido: guardar };
  e.simDepto = s;
  const t0 = previos > 0 ? (enInforme ? SIM_COPY.sumadoInforme : SIM_COPY.sumadoDepto) : (enInforme ? SIM_COPY.motorInforme : SIM_COPY.motorDepto);
  // Pie entre 10 y 20 %: se simula y se avisa (pocos bancos financian más del 80 %).
  const pieBajo = reales.some((p) => p.k === "pie") && inputConCambios(s.cambios, m).piePct < PIE_BANCOS_PCT - 0.05;
  const t1 = pieBajo ? t0.replace(/\.$/, `, ${SIM_COPY.pocosBancos}`) : t0;
  if (guardar.length) return { texto: `${t1} ¿Dejo ${queGuardar(guardar)} en tu perfil?`, opciones: OPC_GUARDAR, sim: tarjeta };
  // A1 (parte 3): si la simulación SUBE el arriendo, de dónde sale el de la pantalla (el informe lo estima con deptos parecidos).
  if (s.cambios.arriendo != null && s.cambios.arriendo > m.input.arriendo + 0.5) {
    const base = pesosInforme(m.input.arriendo);
    return { texto: `${t1} ${enInforme ? SIM_COPY.arriendoInforme(base) : SIM_COPY.arriendoDepto(base)}`, sim: tarjeta, sugsTrasSim: true };
  }
  // Tras simular un precio, «Invertir con Franco» UNA vez, si el depto no está firmado.
  const clave = d.avisoId ? `invertir:${d.avisoId}` : null;
  if (reales.some((p) => p.k === "precio") && puedeInvertir(d) && clave && !e.ofrecido?.[clave]) {
    e.ofrecido = { ...(e.ofrecido ?? {}), [clave]: "abierta" };
    return { texto: `${t1} ${SIM_COPY.ofertar}`, sim: tarjeta, enlaces: [{ tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: d.invertir, nota: NOTA_INVERTIR }] };
  }
  return { texto: t1, sim: tarjeta, sugsTrasSim: true };
}

/** «Sí, cámbialo»: escribe en la conversación (y la ruta, en el perfil) SOLO lo guardable que se ofreció. B4/B5 (parte 4): guarda lo de
 *  antes para «Deshacer» y dice el efecto en el tope, si lo mueve. */
function guardarSimulado(e: EstadoConversacion, d: DeptoAbierto, ctx: CtxDepto): { texto: string; deshacer: boolean } {
  const s = e.simDepto, m = ctx.motor;
  if (!s || !m || !s.ofrecido?.length) return { texto: SIM_COPY.noGuardado, deshacer: false };
  const v = valoresAGuardar(s, m);
  e.simDepto = { ...s, ofrecido: [] };
  const valores: Partial<Record<KPerfil, number>> = { ...(v.pieUF != null ? { pie: v.pieUF } : {}), ...(v.plazo != null ? { plazo: v.plazo } : {}), ...(v.tasaPre != null ? { tasaPre: v.tasaPre } : {}) };
  if (!Object.keys(valores).length) return { texto: SIM_COPY.noGuardado, deshacer: false };
  const efecto = escribirPerfil(e, d, ctx, valores, true);
  return { texto: [SIM_COPY.guardado(queGuardar(kindsDe(valores))), efecto].filter(Boolean).join(" "), deshacer: true };
}

// ── B4 Y B5 (parte 4, 07-dic-2026): DESHACER, CAMBIAR EL PERFIL CON PALABRAS Y EL EFECTO EN EL TOPE ─────────────────────────────────
type KPerfil = "pie" | "plazo" | "tasaPre";
const kindsDe = (v: Partial<Record<KPerfil, unknown>>): KindSim[] => (["pie", "plazo", "tasaPre"] as const).filter((k) => k in v).map((k) => (k === "tasaPre" ? "tasa" : k));
/** El valor que tiene hoy la persona (lo dicho en la conversación sobre lo guardado). Sin plazo, el de siempre (30 años). */
function valorPerfil(e: EstadoConversacion, ctx: CtxDepto, k: KPerfil): number | null {
  const j = juntoPerfil(e, ctx);
  if (k === "pie") return j.pieUF ?? null;
  if (k === "plazo") return j.plazoAnios ?? null;
  const t = e.perfil.tasaPre?.valor;
  return typeof t === "number" ? t : null;
}
export const PERFIL_COPY = {
  deshacer: "Deshacer",
  deshecho: "Listo, dejé tu perfil como estaba.",
  nadaQueDeshacer: "No tengo un cambio tuyo para volver atrás.",
  efecto: (que: string, despues: number, antes: number) => `Con ${que} te alcanza hasta UF ${miles(despues)}, antes UF ${miles(antes)}.`,
  pregunta: (que: string) => `¿Dejo ${que} en tu perfil?`,
  si: "Sí, cámbialo",
  no: "No, déjalo",
  sinCambio: (que: string) => `Tu perfil ya tiene ${que}.`,
} as const;
export const OPC_DESHACER: Opcion = { id: "dep_deshacer", texto: PERFIL_COPY.deshacer };
const OPC_PERFIL: Opcion[] = [{ id: "dep_perfil_si", texto: PERFIL_COPY.si }, { id: "dep_perfil_no", texto: PERFIL_COPY.no }];

/** Escribe los valores (null = no lo tenía: el plazo vuelve a 30 años, la tasa se borra), recalcula el tope y devuelve la frase del
 *  efecto si lo mueve. `guardaAntes`: deja lo de antes para «Deshacer» (no al deshacer). */
function escribirPerfil(e: EstadoConversacion, d: DeptoAbierto, ctx: CtxDepto, valores: Partial<Record<KPerfil, number | null>>, guardaAntes: boolean): string | null {
  const antes: Partial<Record<KPerfil, number | null>> = {};
  for (const k of Object.keys(valores) as KPerfil[]) antes[k] = valorPerfil(e, ctx, k);
  const topeAntes = ctx.mercado ? calcularTope(juntoPerfil(e, ctx), ctx.mercado) : null;
  const perfil = { ...e.perfil };
  for (const [k, v] of Object.entries(valores) as Array<[KPerfil, number | null]>) {
    const valor = v ?? (k === "plazo" ? PLAZO_SIN_DATO : null);
    if (valor == null) delete perfil[k];
    else perfil[k] = { valor, fuente: "dicho", turno: e.turno };
  }
  e.perfil = perfil;
  e.deshacer = guardaAntes ? { clave: d.clave, antes } : null;
  const topeDespues = ctx.mercado ? calcularTope(juntoPerfil(e, ctx), ctx.mercado) : null;
  if (topeDespues) e.tope = topeDespues;
  // El efecto, solo si el cambio mueve hasta dónde le alcanza (la tasa preaprobada no lo mueve: el tope usa la del mercado).
  if (topeAntes && topeDespues && Math.round(topeAntes.uf) !== Math.round(topeDespues.uf)) {
    const que = queGuardar(kindsDe(Object.fromEntries(Object.keys(valores).filter((k) => k !== "tasaPre").map((k) => [k, 1]))));
    return PERFIL_COPY.efecto(que || "eso", Math.round(topeDespues.uf), Math.round(topeAntes.uf));
  }
  return null;
}
/** El plazo de siempre (supuestos del tope) cuando no tenía uno guardado. */
const PLAZO_SIN_DATO = 30;

/** «Vuelve a dejar mi plazo en 30 años», «deja mi pie como estaba», «cambia mi tasa a 4,2 %»: un cambio del PERFIL (no una simulación).
 *  Devuelve los valores pedidos; `comoEstaba` sin cifra pide lo de antes del último cambio. null si la frase no lo pide. */
export function pedidoPerfil(texto: string): { k: KPerfil; valor: number | null; moneda?: "uf" | "pesos" } | null {
  const t = ` ${normal(texto).replace(/[¿?¡!;:()]/g, " ").replace(/\s+/g, " ")} `;
  const km = / mi (plazo|pie|tasa)/.exec(t);
  if (!km) return null;
  const pide = /(dej|vuelv|pon|cambi|guard|actualiz|restablec|regres|devuelv)[a-z]*/.test(t) || / como estaba | como antes | como lo tenia /.test(t);
  if (!pide) return null;
  const k: KPerfil = km[1] === "tasa" ? "tasaPre" : (km[1] as "pie" | "plazo");
  if (/ como estaba | como antes | como lo tenia | lo de antes /.test(t)) return { k, valor: null };
  if (k === "plazo") { const m = / (\d{1,2}) anos? /.exec(t); return m ? { k, valor: Number(m[1]) } : null; }
  if (k === "tasaPre") { const m = / (\d{1,2}(?:[.,]\d{1,2})?) ?(%|por ciento)/.exec(t); return m ? { k, valor: Number(m[1].replace(",", ".")) } : null; }
  const uf = / uf ?([\d.]+(?:,\d+)?) | ([\d.]+(?:,\d+)?) ?uf /.exec(t);
  if (uf) return { k, valor: Number((uf[1] ?? uf[2]).replace(/\./g, "").replace(",", ".")), moneda: "uf" };
  const mm = / \$? ?([\d.]+(?:,\d+)?) ?(millones|millon|palos) /.exec(t);
  if (mm) return { k, valor: Number(mm[1].replace(/\./g, "").replace(",", ".")) * 1e6, moneda: "pesos" };
  return null;
}
const queValor = (k: KPerfil, v: number) => (k === "plazo" ? `el plazo en ${v} años` : k === "pie" ? `el pie en UF ${miles(Math.round(v))}` : `la tasa en ${String(v).replace(".", ",")} %`);

/** EL CAMBIO DEL PERFIL CON PALABRAS: confirma antes de escribir. «Como estaba» toma lo de antes del último cambio guardado aquí. */
function cambioPerfil(e: EstadoConversacion, d: DeptoAbierto, ctx: CtxDepto, p: NonNullable<ReturnType<typeof pedidoPerfil>>): TurnoSim {
  let valor = p.valor;
  if (valor == null) {
    const a = e.deshacer?.clave === d.clave && p.k in (e.deshacer?.antes ?? {}) ? e.deshacer!.antes[p.k] : undefined;
    if (a === undefined) return { texto: PERFIL_COPY.nadaQueDeshacer, sugsTrasSim: false };
    valor = a ?? (p.k === "plazo" ? PLAZO_SIN_DATO : null);
    if (valor == null) return { texto: PERFIL_COPY.nadaQueDeshacer, sugsTrasSim: false };
  }
  if (p.moneda === "pesos") { const uf = ctx.motor?.uf ?? ctx.mercado?.uf ?? 0; if (!uf) return { texto: SIN_DATO, sugsTrasSim: false }; valor = Math.round(valor / uf); }
  const fuera = p.k === "plazo" ? valor < 5 || valor > 30 : p.k === "pie" ? valor <= 0 || valor > 1e5 : valor < 1 || valor > 15;
  if (fuera) return { texto: p.k === "plazo" ? "Los bancos prestan entre 5 y 30 años. ¿A cuántos lo dejo?" : p.k === "tasaPre" ? "Esa tasa no la da un banco. ¿Cuál te ofrecieron?" : "Ese pie no lo puedo dejar. ¿Cuánto tienes para el pie?", sugsTrasSim: false };
  if (valorPerfil(e, ctx, p.k) === valor) return { texto: PERFIL_COPY.sinCambio(queValor(p.k, valor)), sugsTrasSim: false };
  e.perfilPend = { clave: d.clave, valores: { [p.k]: valor } };
  return { texto: PERFIL_COPY.pregunta(queValor(p.k, valor)), opciones: OPC_PERFIL };
}

/** EL TURNO EN EL DEPTO. Puro. `en_depto`: la barra se montó (la primera vez por depto, el saludo); `dice`: una frase; `toca`: un botón
 *  de la simulación; el resto no dice nada (la barra del depto no manda el reloj quieto). */
export function decidirEnDepto(e0: EstadoConversacion, ev: Evento, ctx: CtxDepto): DecisionDepto {
  const r = decidirEnDeptoBase(e0, ev, ctx);
  // La publicación cambió de precio (archivo › «Lo dice antes de responder otra cosa de ese depto, y aclara con qué precio están hechas las
  // cifras»): una vez por depto, en su propia burbuja antes de la respuesta.
  const d = ctx.depto;
  if (ev.tipo !== "dice" || d.tipo !== "abierto" || r.decision.nada || !r.decision.partes.length) return r;
  const pc = precioCambio(d), k = `precio:${d.clave}`;
  if (!pc || r.estado.ofrecido?.[k]) return r;
  const estado = { ...r.estado, ofrecido: { ...(r.estado.ofrecido ?? {}), [k]: "abierta" as const } };
  return { ...r, estado, decision: { ...r.decision, partes: [{ p: "depto", d: { texto: SITUACION_COPY.precioCambio(pc.hoyUF, pc.cifrasUF) } }, ...r.decision.partes] } };
}
function decidirEnDeptoBase(e0: EstadoConversacion, ev: Evento, ctx: CtxDepto): DecisionDepto {
  const e: EstadoConversacion = { ...e0, turno: e0.turno + 1, ofrecido: { ...(e0.ofrecido ?? {}) }, preguntadas: [...(e0.preguntadas ?? [])], deptosSaludados: [...(e0.deptosSaludados ?? [])] };
  const d = ctx.depto;
  const bienvenidaVigente = e.bienvenidaVigente ?? null;
  if (ev.tipo !== "en_depto") e.bienvenidaVigente = null;
  if (d.tipo === "publica") {
    if (ev.tipo === "dice") return { estado: e, decision: decision(respuestaTarjeta(d), []), enlaces: puertasTarjeta(d) };
    return { estado: e, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  }
  const yaPreguntadas = new Set(e.preguntadas);
  // Las sugerencias que quedan; si ya tocó todas, vuelven las tres (ninguna respuesta deja la conversación sin salida).
  const simula = !!ctx.motor;
  const sugs = () => { const xs = sugerenciasDepto(d, simula).filter((s) => !yaPreguntadas.has(claveSugerencia(s))); return xs.length ? xs : sugerenciasDepto(d, simula); };
  const sugsSim = () => (e.simDepto?.clave === d.clave && e.simDepto.orden.length ? [SIM_COPY.volverOriginal, ...sugs()].slice(0, 3) : sugs());
  // REDISEÑO (08-dic-2026): tras una respuesta, el paso natural que abre ESA respuesta (explicar.ts › sugerenciasTras); se completa con
  // las del depto que quedan, sin repetir lo recién preguntado, hasta tres.
  const tras = (tema: string, dicho?: string): string[] => {
    const ya = (e.preguntadas ?? []).concat(dicho ? [claveSugerencia(dicho)] : []);
    const xs = sugerenciasTras(tema, d, simula).concat(sugs()).filter((s) => !ya.includes(claveSugerencia(s)));
    return xs.filter((s, i) => xs.indexOf(s) === i).slice(0, 3);
  };
  const conTurno = (t: TurnoSim): DecisionDepto => {
    const quieto = (t.opciones?.length ?? 0) > 0 || t.campo != null || (t.enlaces?.length ?? 0) > 0;
    return { estado: e, decision: decision(t.texto, quieto ? [] : t.sugsTrasSim === false ? sugs() : sugsSim(), { opciones: t.opciones, campo: t.campo ?? null, sim: t.sim }), enlaces: t.enlaces ?? [] };
  };
  // B4: tras guardar en el perfil, «Deshacer» junto a las sugerencias.
  const conDeshacer = (texto: string, con: boolean): DecisionDepto => ({ estado: e, decision: decision(texto, sugsSim(), { opciones: con ? [OPC_DESHACER] : [] }), enlaces: [] });
  if (ev.tipo === "en_depto") {
    // UN saludo por depto, en la pantalla que sea: el informe y la página de Mis deptos del mismo aviso cuentan como el mismo (pasada de
    // Chrome, falla 4). La clave es la del aviso cuando lo hay; la vieja (por pantalla) también cuenta, para las conversaciones de antes.
    const k = claveSaludo(d);
    // Si lo último que se dijo fue la bienvenida de OTRO depto (pasó de un depto a otro sin conversar), este vuelve a saludar: si no, bajo
    // la cabecera de este quedaría el estado del otro (revisión del 08-dic-2026: «Este depto está en pausa» bajo un depto sin firmar).
    const deOtro = bienvenidaVigente != null && bienvenidaVigente !== k;
    const saludado = !deOtro && (e.deptosSaludados!.includes(k) || e.deptosSaludados!.includes(d.clave));
    if (!saludado) { e.deptosSaludados = e.deptosSaludados!.includes(k) ? e.deptosSaludados : [...e.deptosSaludados!, k].slice(-24); e.bienvenidaVigente = k; }
    // Recargar con la bienvenida como última respuesta: vuelven SUS sugerencias (las etiquetas van bajo ella), no otras.
    const sigueBienvenida = saludado && bienvenidaVigente === k;
    // F (08-dic-2026): volvió otro día. Franco retoma en una frase armada por el código desde el recuerdo (nunca el modelo), y las
    // sugerencias siguen desde ahí: tras una simulación, «Volver al original» y las del depto; tras un tema, lo que abre ese tema.
    const frase = fraseRetomarDepto(ctx.retomar);
    if (frase && ctx.retomar) {
      e.bienvenidaVigente = null;
      const sigs = ctx.retomar.que === "sim" ? sugsSim() : ctx.retomar.que === "tema" ? tras(ctx.retomar.tema) : sugs();
      return { estado: e, decision: decision(saludado ? frase : `${bienvenidaDepto(d, simula)} ${frase}`, sigs), enlaces: [] };
    }
    return { estado: e, decision: decision(saludado ? null : bienvenidaDepto(d, simula), saludado && !sigueBienvenida ? sugs() : sugerenciasBienvenida(d, simula)), enlaces: [] };
  }
  if (ev.tipo === "toca") {
    if (ev.id === "sim_guardar_si") { const g = guardarSimulado(e, d, ctx); return conDeshacer(g.texto, g.deshacer); }
    // B4: «Deshacer» deja el perfil como estaba antes del último cambio guardado aquí (y dice el efecto en el tope).
    if (ev.id === OPC_DESHACER.id) {
      const dh = e.deshacer?.clave === d.clave ? e.deshacer : null;
      if (!dh) return conTurno({ texto: PERFIL_COPY.nadaQueDeshacer, sugsTrasSim: false });
      const efecto = escribirPerfil(e, d, ctx, dh.antes, false);
      return conTurno({ texto: [PERFIL_COPY.deshecho, efecto].filter(Boolean).join(" "), sugsTrasSim: true });
    }
    if (ev.id === "dep_perfil_si" || ev.id === "dep_perfil_no") {
      const pend = e.perfilPend?.clave === d.clave ? e.perfilPend : null;
      e.perfilPend = null;
      if (!pend || ev.id === "dep_perfil_no") return conTurno({ texto: SIM_COPY.noGuardado, sugsTrasSim: true });
      const efecto = escribirPerfil(e, d, ctx, pend.valores, true);
      return conDeshacer([SIM_COPY.guardado(queGuardar(kindsDe(pend.valores))), efecto].filter(Boolean).join(" "), true);
    }
    if (ev.id === "sim_guardar_no") { if (e.simDepto) e.simDepto = { ...e.simDepto, ofrecido: [] }; return conTurno({ texto: SIM_COPY.noGuardado, sugsTrasSim: true }); }
    if (ev.id === "sim_prop" && e.simDepto?.clave === d.clave && e.simDepto.propuesta) return conTurno(simular(e, d, ctx, [e.simDepto.propuesta]));
    // «Seguir con este» (lámina 12b): vuelve al depto abierto, con sus sugerencias.
    if (ev.id === OPC_SEGUIR.id) return conTurno({ texto: CMP_COPY.seguimos, sugsTrasSim: false });
    // A1 (parte 4): un botón de «¿Con cuál?» (la ruta ya abrió ese depto, verificado) o «Otro» (pide la comuna o el precio).
    if (ev.id === OPC_CMP_OTRO && e.deptoCmp?.clave === d.clave) {
      e.deptoCmp = { ...e.deptoCmp, pideOtro: true };
      return { estado: e, decision: decision(CMP_COPY.pideOtro, []), enlaces: [] };
    }
    if (/^dep_cmp_\d$/.test(ev.id) && ctx.otro?.tipo === "uno") { e.deptoCmp = null; return otroDepto(e, d, ctx.otro, "compáralo", sugs); }
    return { estado: e0, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  }
  if (ev.tipo !== "dice") return { estado: e0, decision: { ...decision(null, []), nada: true }, enlaces: [] };
  const k = claveSugerencia(ev.texto);
  // Cuenta como preguntada toda sugerencia que Franco pudo ofrecer: las del depto y las del paso natural de cada respuesta.
  const conocidas = TEMAS_CON_PASO.reduce((xs, t) => xs.concat(sugerenciasTras(t, d, simula)), sugerenciasDepto(d, simula));
  if (conocidas.some((s) => claveSugerencia(s) === k) && !yaPreguntadas.has(k)) { e.preguntadas = [...e.preguntadas!, k].slice(-24); yaPreguntadas.add(k); }
  // EL MONTO QUE FRANCO PIDIÓ CON EL CAMPO GUIADO (la renta o el pie para «¿Me alcanza?», o el pie a simular). Si no es un monto, se lee
  // como una frase más.
  const pide = e.deptoPide && e.deptoPide.clave === d.clave ? e.deptoPide : null;
  e.deptoPide = null;
  // Los botones de comparar valen un turno: lo que escriba después ya los resolvió la ruta (ctx.otro).
  const pideOtro = e.deptoCmp?.clave === d.clave && !!e.deptoCmp.pideOtro;
  e.deptoCmp = null;
  e.perfilPend = null;
  // B4: «vuelve a dejar mi plazo en 30 años», «deja mi pie como estaba»: un cambio del perfil, con su confirmación (antes que simular).
  const pp = pedidoPerfil(ev.texto);
  if (pp) return conTurno(cambioPerfil(e, d, ctx, pp));
  if (pide) {
    const mt = leerMonto(ev.texto, pide.dato === "renta" ? "$" : null);
    if (mt && mt.valor > 0) {
      const uf = ctx.motor?.uf ?? ctx.mercado?.uf ?? 0;
      if (pide.dato === "sim_pie") return conTurno(simular(e, d, ctx, [{ k: "pie", modo: "total", valor: mt.valor, forma: mt.unidad === "UF" ? "uf" : "pesos" }]));
      if (pide.dato === "renta") e.perfil = { ...e.perfil, renta: { valor: mt.unidad === "UF" && uf ? Math.round(mt.valor * uf) : mt.valor, fuente: "dicho", turno: e.turno } };
      else if (uf > 0) e.perfil = { ...e.perfil, pie: { valor: mt.unidad === "UF" ? mt.valor : Math.round(mt.valor / uf), fuente: "dicho", turno: e.turno } };
      e.ultimoDato = pide.dato === "renta" ? "renta" : "pie";
      const r = alcanza(e, d, ctx);
      return conTurno({ texto: r.texto, campo: r.campo, enlaces: r.enlaces, sugsTrasSim: false });
    }
  }
  // A3 (parte 4b): «¿gastos comunes o más pie?» son dos preguntas; sin un monto que simular, las dos van en orden (si no, simular se
  // quedaba con el mensaje entero y la otra se perdía).
  const dosAntes = temasDelMensaje(ev.texto);
  if (dosAntes.length === 2 && dosAntes.includes("simular") && !/\d/.test(ev.texto)) { const dos = dosTemas(e, d, ev.texto, simula, sugs); if (dos) return dos; }
  // SIMULAR: lo que leyó el lector (su ficha cerrada) o, de respaldo, las reglas.
  const pedidos = ctx.pedidos ?? leerPedidos(ev.texto);
  if (pedidos.length) return conTurno(simular(e, d, ctx, pedidos));
  if (claveSugerencia(ev.texto) === claveSugerencia(SIM_COPY.volverOriginal)) return conTurno(simular(e, d, ctx, [{ k: "original" }]));
  // OTRO DEPTO Y COMPARAR (parte 3): el servidor ya resolvió a cuál se refiere (ctx.otro), entre sus abiertos y los del mapa que vio.
  const tema0 = temaDepto(ev.texto);
  // A4 (parte 4b): justo después de comparar, «cuál», «los dos» o «cada uno» se refieren al par (la ruta ya lo abrió en ctx.otro).
  const alPar = e.deptoPar?.clave === d.clave && refiereAlPar(ev.texto);
  if (ctx.otro && (nombraOtro(ev.texto) || tema0 === "comparar" || refierePar(ev.texto) || alPar || pideOtro)) return otroDepto(e, d, ctx.otro, ev.texto, sugs);
  // PARTE 4b: lo que antes iba al modelo y ahora responde el código (¿me conviene?, la segunda vez que pide decidir, las tasas a futuro y
  // la visita), y dos preguntas en un mensaje.
  const porCodigo = dudaPorCodigo(e, d, ev.texto, simula, sugs);
  if (porCodigo) return porCodigo;
  const dos = dosTemas(e, d, ev.texto, simula, sugs);
  if (dos) return dos;
  // LA DUDA: lo que el código no responde con una cifra, y lo que las reglas no ubican. La contesta la ruta con el modelo.
  if (esDuda(ev.texto) || !tema0) {
    if (pideDecidir(ev.texto)) e.decidirPedido = true;
    return dudaDepto(e, d, ev.texto, false, sugs);
  }
  const tema = tema0;
  if (tema === "simular") return conTurno({ texto: simula ? QUE_SE_SIMULA : sinMotor(d), sugsTrasSim: false });
  if (tema === "alcanza") { const r = alcanza(e, d, ctx); return conTurno({ texto: r.texto, campo: r.campo, enlaces: r.enlaces, sugsTrasSim: false }); }
  // El puntaje con una simulación activa: el simulado y el del informe.
  if (tema === "puntaje" && ctx.motor && e.simDepto?.clave === d.clave && e.simDepto.orden.length) {
    const sim = ctx.motor.correr(inputConCambios(e.simDepto.cambios, ctx.motor)).score;
    if (sim != null && d.score != null) return conTurno({ texto: DONDE_Y_PUNTAJE.puntajeSim(sim, d.score), sugsTrasSim: true });
  }
  const r = respuestaDepto(tema, d, e);
  if (r.ofrecio && d.avisoId) e.ofrecido![`invertir:${d.avisoId}`] = "abierta";
  anotarDicho(e, d, tema);
  return { estado: e, decision: decision(r.texto, r.sugs ?? (r.enlaces.length ? [] : tras(tema))), enlaces: r.enlaces };
}

// ── PARTE 4b (07-dic-2026): LO QUE ANTES IBA AL MODELO ────────────────────────────
/** Invertir con Franco tras una pregunta de si conviene o de la visita: una vez por depto, nunca a quien ya firmó. */
/** D (rediseño 08-dic-2026): el paso sale de la situación. Invertir con Franco solo a quien abrió el informe de un depto del mapa sin
 *  firmar, y nunca en Buscar otra (situacion.ts › ofreceInvertir). */
const puedeInvertir = (d: DeptoAbierto): d is DeptoAbierto & { invertir: string } => !!d.invertir && ofreceInvertir(situacionDe(d));
function invertirUnaVez(e: EstadoConversacion, d: DeptoAbierto): EnlaceDepto[] {
  const clave = d.avisoId ? `invertir:${d.avisoId}` : null;
  if (!puedeInvertir(d) || !clave || e.ofrecido?.[clave]) return [];
  e.ofrecido = { ...(e.ofrecido ?? {}), [clave]: "abierta" };
  return [{ tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: d.invertir, nota: NOTA_INVERTIR }];
}

function dudaPorCodigo(e: EstadoConversacion, d: DeptoAbierto, texto: string, simula: boolean, sugs: () => string[]): DecisionDepto | null {
  const con = (t: string, enlaces: EnlaceDepto[] = []): DecisionDepto => ({ estado: e, decision: decision(t, enlaces.length ? [] : sugs()), enlaces });
  // A5: la segunda vez que pide que Franco decida, en simple y de qué depende (la primera la contesta el modelo, con su resguardo).
  if (pideDecidir(texto)) {
    const simple = e.decidirPedido ? respuestaDecidirSimple(d) : null;
    return simple ? con(simple) : null;
  }
  // A1 y rediseño (08-dic-2026): «¿Me conviene?» o «¿es un buen depto?», por caso y con la razón en la misma frase. La segunda vez
  // (anotado para la tanda: el modelo repetía el veredicto), en simple y de qué depende.
  if (preguntaConviene(texto)) {
    if (e.decidirPedido) { const simple = respuestaDecidirSimple(d); if (simple) return con(simple); }
    const t = frConviene(d) ?? respuestaConviene(d);
    if (t) {
      e.decidirPedido = true;
      // Buscar otra: Franco no lo vende (archivo aprobado › «Situaciones que cambian la respuesta»): sin Invertir con Franco, con parecidos.
      const enl = invertirUnaVez(e, d);
      const xs = sugerenciasTras("conviene", d, simula).concat(enl.length ? [] : sugs());
      return { estado: e, decision: decision(t, xs.filter((s, i) => xs.indexOf(s) === i).slice(0, enl.length ? 1 : 3)), enlaces: enl };
    }
  }
  const fut = preguntaFuturo(texto);
  if (fut) return con(respuestaFuturo(fut, simula, loQueSi(d, null, 2, false, dichosDe(e, d)) || loQueSi(d, null, 1)));
  // A7: la visita (sola). Con dos preguntas la contesta `dosTemas`, en su orden.
  if (preguntaVisita(texto) && pedazos(texto).length <= 1) { const v = respuestaVisita(d); return con(v.texto, [...v.enlaces, ...(d.firmado ? [] : invertirUnaVez(e, d))]); }
  return null;
}

/** A3: los temas de un mensaje con dos preguntas, en orden, hasta dos. Solo los que el código responde con una cifra o una frase fija. */
const TEMAS_DOS = ["arriendo", "rinde", "mes", "gastos", "dividendo", "partir", "riesgo", "puntaje", "donde", "simular", "visita"] as const;
type TemaDos = (typeof TEMAS_DOS)[number];
/** Lo que dice cuando una de las dos no tiene dato: corta, para que la otra respuesta no quede perdida. */
export const NO_TENGO_UNO: Record<string, string> = {
  mes: "Lo que te queda al mes todavía no lo tengo para este depto.",
  gastos: "Los gastos de este depto todavía no los tengo.",
  dividendo: "El dividendo de este depto todavía no lo tengo.",
  partir: "Lo que necesitas para partir todavía no lo tengo para este depto.",
  arriendo: "En cuánto se arrienda todavía no lo tengo.",
  rinde: "Cuánto rinde todavía no lo tengo.",
  puntaje: "El puntaje de este depto todavía no lo tengo.",
};
export function temasDelMensaje(texto: string): TemaDos[] {
  const xs: TemaDos[] = [];
  for (const p of pedazos(texto)) {
    const t: TemaDos | null = preguntaVisita(p) ? "visita" : ((TEMAS_DOS as readonly string[]).includes(temaDepto(p) ?? "") ? (temaDepto(p) as TemaDos) : null);
    if (t && !xs.includes(t)) xs.push(t);
  }
  return xs.slice(0, 2);
}
function dosTemas(e: EstadoConversacion, d: DeptoAbierto, texto: string, simula: boolean, sugs: () => string[]): DecisionDepto | null {
  const ts = temasDelMensaje(texto);
  if (ts.length < 2) return null;
  const textos: string[] = [];
  const enlaces: EnlaceDepto[] = [];
  for (const t of ts) {
    if (t === "visita") { const v = respuestaVisita(d); textos.push(v.texto); enlaces.push(...v.enlaces); continue; }
    if (t === "simular") { textos.push(simula ? QUE_SE_SIMULA : SIM_COPY.sinMotor); continue; }
    const r = respuestaDepto(t, d, e);
    textos.push(r.texto.startsWith(SIN_DATO) ? NO_TENGO_UNO[t] ?? SIN_DATO : r.texto);
    enlaces.push(...r.enlaces);
    if (!r.texto.startsWith(SIN_DATO)) anotarDicho(e, d, t);
  }
  const vistos = new Set<string>();
  const unicos = enlaces.filter((x) => (vistos.has(x.href) ? false : (vistos.add(x.href), true)));
  return { estado: e, decision: decision(textos.join(" "), unicos.length ? [] : sugs()), enlaces: unicos };
}

/** «Elegir otro en el mapa» de este depto: con su nombre (la calle o el metro, punto 5) y sus dormitorios (el filtro del mapa, punto 2). */
export const hrefMapaDe = (d: DeptoAbierto): string => hrefElegirEnMapa(d.clave, nombreDelDepto(d), claveSaludo(d), Date.now(), { dorm: d.dormitorios ?? null });

// ── G2 (parte 4): LA VUELTA AL MAPA ────────────────────────────────────────────
/** El depto donde quedó la conversación: su nombre y si dejó algo simulado sin guardar. Si ya lo dijo para ESTE depto, no lo repite. */
export function vueltaDe(d: DeptoAbierto, e: EstadoConversacion, antes: EstadoConversacion["vueltaDepto"] | null): NonNullable<EstadoConversacion["vueltaDepto"]> {
  const simulado = e.simDepto?.clave === d.clave && e.simDepto.orden.length > 0;
  const nombre = nombreDelDepto(d).slice(0, 60);
  return { clave: d.clave, nombre, simulado, dicha: antes?.clave === d.clave ? !!antes.dicha : false };
}

// ── PARTE 3: EL SALUDO POR AVISO, OTRO DEPTO, COMPARAR Y LA DUDA ─────────────
/** La clave del saludo: el aviso si lo hay (el informe y Mis deptos del mismo aviso son el mismo depto), si no la del depto. */
export const claveSaludo = (d: Pick<DeptoAbierto, "avisoId" | "clave">): string => (d.avisoId ? `aviso:${d.avisoId}` : d.clave);

/** «Seguir con este» (lámina 12b). La barra muestra las opciones `sim_` y `dep_`. */
export const OPC_SEGUIR: Opcion = { id: "dep_seguir", texto: CMP_COPY.seguirConEste };
/** A1 (parte 4): los botones de «¿Con cuál?» son `dep_cmp_0` a `dep_cmp_3`; el quinto, «Otro». */
export const OPC_CMP_OTRO = "dep_cmp_otro";

/** Las dos puertas de un depto que no tiene abierto (lámina 13e): «Ver ese depto» (su tarjeta en el mapa, con lo que cuesta abrirlo) e
 *  «Invertir con Franco» (sin costo: firmas la orden), cada una con su rótulo. «Seguir con este» va aparte (botón, en la decisión). */
export function puertasTarjeta(t: TarjetaPublica): EnlaceDepto[] {
  const id = avisoDeTarjeta(t);
  if (!id) return [];
  const ver: EnlaceDepto = { tipo: "otro", texto: CMP_COPY.verEse, href: `${URL_MAPA}?a=${encodeURIComponent(id)}`, ...(t.notaVer ? { nota: t.notaVer } : {}) };
  return t.invertir ? [ver, { tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: t.invertir, nota: NOTA_INVERTIR }] : [ver];
}

/** C8: las preguntas de lo que solo se ve en el depto o en su publicación. */
const SOLO_SE_VE = /edificio|orientaci|luz natural|asolead|ruido|vecin|terminaciones|estado del depto|ascensor|estacionamiento|bodega|piscina|conserje|vista /;
/** ¿La duda pregunta si conviene? Tras ella, Invertir con Franco una vez por depto (lo dice el código, nunca el modelo). */
const PREGUNTA_CONVIENE = / (me )?conviene | buen momento | lo compro | comprarlo | me lo compro | deberia comprar | vale la pena | cual (me )?recomiendas | recomiend/;
const conviene = (texto: string) => PREGUNTA_CONVIENE.test(` ${normal(texto).replace(/[¿?¡!.,;:]/g, " ").replace(/\s+/g, " ")} `);

function dudaDepto(e: EstadoConversacion, d: DeptoAbierto, texto: string, conOtro: boolean, sugs: () => string[]): DecisionDepto {
  const clave = d.avisoId ? `invertir:${d.avisoId}` : null;
  const enlaces: EnlaceDepto[] = [];
  if (conviene(texto) && puedeInvertir(d) && clave && !e.ofrecido?.[clave]) {
    e.ofrecido = { ...(e.ofrecido ?? {}), [clave]: "abierta" };
    enlaces.push({ tipo: "invertir", texto: INVERTIR_CON_FRANCO, href: d.invertir, nota: NOTA_INVERTIR });
  }
  // C8 (parte 4) y H (rediseño 08-dic-2026): lo que solo se ve en el depto (el edificio, la orientación, la luz, los vecinos) se ve en la
  // visita, que coordina Franco (lo dice «DÓNDE SE VE»). A quien firmó, el botón a «Lo que sigue». Nunca la publicación.
  if (SOLO_SE_VE.test(` ${normal(texto)} `) && d.firmado) enlaces.push(...respuestaVisita(d).enlaces);
  const dec: Decision = { ...decision(null, enlaces.length ? [] : sugs()), modelo: true };
  return { estado: e, decision: dec, enlaces, duda: { pregunta: texto, conOtro } };
}

/** LO QUE ESCRIBE EL MODELO, CON SU BOTÓN (pasada de Claude, 09-dic-2026, punto 1; regla general): si nombra el mapa, va «Elegir otro en
 *  el mapa», el botón que lleva y trae; y nunca dice que no tiene deptos a la vista (el mapa los tiene): esa frase se cambia por la del
 *  mapa, con su botón. Puro: lo aplica la ruta a la respuesta de la duda. */
const NIEGA_DEPTOS = /no tengo (otros |m[aá]s )?(deptos|departamentos|opciones)|no (veo|tengo) (otros|m[aá]s) (deptos|departamentos)|(deptos|departamentos|opciones) a la vista/i;
export function conBotonDelMapa(texto: string, d: DeptoAbierto, enlaces: readonly EnlaceDepto[]): { texto: string; enlaces: EnlaceDepto[] } {
  const niega = NIEGA_DEPTOS.test(texto);
  const t = niega ? CMP_COPY.alMapa : texto;
  const yaEsta = enlaces.some((x) => x.tipo === "mapa");
  if (yaEsta || !(niega || /\bmapa\b/i.test(t))) return { texto: t, enlaces: [...enlaces] };
  return { texto: t, enlaces: [...enlaces, { tipo: "mapa", texto: CMP_COPY.elegirMapa, href: hrefMapaDe(d) }] };
}

function otroDepto(e: EstadoConversacion, d: DeptoAbierto, otro: NonNullable<CtxDepto["otro"]>, texto: string, sugs: () => string[]): DecisionDepto {
  // E (archivo › «Comparar»): siempre al final, «Elegir otro en el mapa»; el que toque ahí vuelve a esta comparación.
  const alMapa: EnlaceDepto = { tipo: "mapa", texto: CMP_COPY.elegirMapa, href: hrefMapaDe(d) };
  // Ya mostró parecidos en este depto y no quedan más: lo dice y la salida es el mapa (punto 1, 09-dic-2026).
  const yaVio = e.parecidosVistos?.clave === d.clave && e.parecidosVistos.ids.length > 0;
  if (otro.tipo === "ninguno") return { estado: e, decision: decision(yaVio && pideVerParecidos(texto) ? CMP_COPY.sinMasParecidos : CMP_COPY.sinOtro, []), enlaces: [alMapa] };
  if (otro.tipo === "botones") {
    // Los parecidos que muestra quedan anotados: «otros parecidos» no los repite.
    if (otro.texto === CMP_COPY.parecidos) {
      const antes = yaVio ? e.parecidosVistos!.ids : [];
      const nuevos = otro.opciones.map((x) => x.clave).filter((k) => !antes.includes(k));
      e.parecidosVistos = { clave: d.clave, ids: [...antes, ...nuevos].slice(-24) };
    }
    // A1: cuatro como máximo y «Otro» si quedan más; la conversación recuerda a qué depto lleva cada uno. E: cada uno es una tarjeta.
    e.deptoCmp = { clave: d.clave, otros: otro.opciones.slice(0, 4).map((x) => x.clave) };
    const opciones: Opcion[] = [...otro.opciones.slice(0, 4).map((x, i) => ({ id: `dep_cmp_${i}`, texto: x.texto, ...(x.tarjeta ? { tarjeta: x.tarjeta } : {}) })), ...(otro.otro ? [{ id: OPC_CMP_OTRO, texto: CMP_COPY.otro }] : [])];
    return { estado: e, decision: decision(otro.texto, [], { opciones }), enlaces: [alMapa] };
  }
  const o = otro.depto;
  // A2: el par que se acaba de nombrar queda en la conversación; «¿cuál me recomiendas de los dos?» se refiere a él.
  const yaTarjeta = e.deptoPar?.clave === d.clave && e.deptoPar.otro === o.clave && !!e.deptoPar.tarjeta;
  e.deptoPar = { clave: d.clave, otro: o.clave, ...(yaTarjeta ? { tarjeta: true } : {}) };
  const quiereComparar = temaDepto(texto) === "comparar" || pideJuicio(texto);
  if (o.tipo === "publica") {
    // SOLO SU TARJETA (lámina 12b): «Ese no lo tienes abierto, así que solo te puedo decir lo de su tarjeta», con «Ver ese depto» y
    // «Seguir con este». Si pidió comparar, la comparación usa su tarjeta (el precio y la comuna) y lo dice.
    const opciones = [OPC_SEGUIR];
    if (quiereComparar) {
      // PASADA DE CLAUDE (08-dic-2026, punto 2): la columna del otro se titula con su metro (o su comuna), nunca con su precio; y la tabla
      // suma lo que muestra su tarjeta del mapa —con cuenta, el arriendo, lo que rinde, lo que queda al mes y el veredicto; sin cuenta,
      // solo el veredicto—, nunca más que la tarjeta.
      const nb = o.metro ? `metro ${o.metro}` : o.comuna && (!d.comuna || normal(o.comuna) !== normal(d.comuna)) ? o.comuna : o.comuna ?? "ese";
      const col = o.metro ? `Metro ${o.metro}` : CMP_COPY.elDe(nb);
      const fin2 = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
      const filas = [
        { k: "Precio", a: d.precioUF != null ? `UF ${miles(d.precioUF)}` : "—", b: o.precioUF != null ? `UF ${miles(o.precioUF)}` : "—" },
        ...(o.dormitorios != null ? [{ k: "Dormitorios", a: d.dormitorios != null ? (d.dormitorios <= 0 ? "estudio" : `${d.dormitorios}D`) : "—", b: o.dormitorios <= 0 ? "estudio" : `${o.dormitorios}D` }] : []),
        ...(o.m2 != null ? [{ k: "Superficie", a: d.m2 != null ? `${miles(Math.round(d.m2))} m²` : "—", b: `${miles(o.m2)} m²` }] : []),
        ...(o.cuenta && fin2(o.arriendo) ? [{ k: "Arriendo", a: d.cifras.arriendo ?? "—", b: pesosInforme(o.arriendo) }] : []),
        ...(o.cuenta && fin2(o.queda) ? [{ k: "Al mes", a: d.cifras.queda ?? "—", b: conSignoInforme(o.queda) }] : []),
        ...(o.cuenta && fin2(o.rindePct) ? [{ k: "Rinde al año", a: d.cifras.rinde ? d.cifras.rinde.replace(/ ?%$/, " %") : "—", b: pctInforme(o.rindePct).replace(/ ?%$/, " %") }] : []),
        ...(o.veredicto ? [{ k: "Veredicto", a: d.veredicto ?? "—", b: o.veredicto }] : []),
        ...(o.metro ? [] : [{ k: "Comuna", a: d.comuna ?? "—", b: o.comuna ?? "—" }]),
      ].filter((f) => f.a !== "—" || f.b !== "—");
      const cmp: TarjetaCmp = { titulo: CMP_COPY.titulo(nb), columnas: [CMP_COPY.este, col], filas };
      return { estado: e, decision: decision(CMP_COPY.soloTarjeta, [], { opciones, cmp }), enlaces: puertasTarjeta(o) };
    }
    return { estado: e, decision: decision(respuestaTarjeta(o), [], { opciones }), enlaces: puertasTarjeta(o) };
  }
  // A4 (parte 4b): lo que no está en los datos de ninguno de los dos (qué tan rápido se arrienda), dicho, con lo que sí compara.
  const sd = parSinDato(texto);
  if (sd !== false) return { estado: e, decision: decision(`${DUDA_COPY.parSinDato(sd)} ${DUDA_COPY.parOfrece}`, sugs()), enlaces: [] };
  // LOS DOS ABIERTOS: el juicio, al modelo con los dos informes.
  if (pideJuicio(texto)) return dudaDepto(e, d, texto, true, sugs);
  // A4: un tema que existe para los dos («¿cuál rinde más?», «en cuánto se arrienda cada uno»): el dato de los dos, en una frase.
  const temaPar = /\bdejan?\b/.test(normal(texto)) ? "mes" : temaDepto(texto.replace(/compar\w*/gi, " "));
  if (temaPar && (TEMAS_PAR as readonly string[]).includes(temaPar)) return { estado: e, decision: decision(respuestaPar(temaPar as (typeof TEMAS_PAR)[number], d, o), sugs()), enlaces: [] };
  // Si ya mostró la tarjeta del par y la persona aclara, no la repite (salvo que pida comparar otra vez).
  if (yaTarjeta && temaDepto(texto) !== "comparar") return { estado: e, decision: decision(DUDA_COPY.parYaMostrada, sugs()), enlaces: [] };
  const { tarjeta, texto: t } = tarjetaComparacion(d, o);
  e.deptoPar = { clave: d.clave, otro: o.clave, tarjeta: true };
  return { estado: e, decision: decision(t, sugs(), { cmp: tarjeta }), enlaces: [] };
}
